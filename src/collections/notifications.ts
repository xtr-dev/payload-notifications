import type { Access, CollectionBeforeDeleteHook, CollectionConfig, Field, Where } from 'payload'

import type { NotificationsPluginOptions } from '../types.js'

import { createAdminCheck, recipientUserId, whenResolved } from '../access.js'
import { asLastHook, deleteDependents } from '../utils/deleteDependents.js'
import { defaultNotificationTransformer } from '../utils/richTextExtractor.js'
import { WebPushManager } from '../utils/webPush.js'
import {
  applyBroadcastReadState,
  deriveAudience,
  keepReadAtInStep,
  markNotificationReadEndpoints,
} from './notification-audience.js'
import { NOTIFICATION_READS_SLUG } from './notification-reads.js'
import { restrictRecipientUpdates } from './recipient-field-access.js'

/**
 * Deletes a broadcast's read receipts along with it. This runs before the
 * delete because a receipt's `notification` is required: on SQLite and
 * Postgres the notification row cannot be deleted while a receipt still
 * points at it.
 */
const deleteReadReceipts: CollectionBeforeDeleteHook = ({ id, req }) =>
  deleteDependents({ id, collection: NOTIFICATION_READS_SLUG, field: 'notification', req })

/**
 * Creates the notifications collection configuration
 */
export function createNotificationsCollection(options: NotificationsPluginOptions): CollectionConfig {
  const slug = 'notifications'
  const labels = {
    plural: 'Notifications',
    singular: 'Notification',
  }

  if (options.channels.length === 0) {
    throw new Error('No channels defined for notifications plugin')
  }

  const isAdmin = createAdminCheck(options)

  // Members read their own personal notifications and every broadcast. A
  // broadcast is identified by `audience: 'broadcast'`, never by an empty
  // recipient: the recipient relationship is set to null when the user is
  // deleted (ON DELETE SET NULL on SQL adapters), so "no recipient" would turn
  // a deleted user's personal notifications into broadcasts for everyone.
  // A signed-in user of another auth collection is not a member: recipients
  // are `users` documents, and that user's id may equal a `users` id.
  const ownOrBroadcast: Access = ({ req }) =>
    whenResolved(isAdmin(req), (admin) => {
      if (admin) {return true}
      const userId = recipientUserId(req)
      if (userId === null) {return false}
      const own: Where = { recipient: { equals: userId } }
      const broadcast: Where = { audience: { equals: 'broadcast' } }
      return { or: [own, broadcast] }
    })

  // Members update only their own personal notifications, and field access
  // (added by restrictRecipientUpdates at the end of this function) limits them
  // to isRead/readAt plus `recipientEditableFields`. A broadcast row is shared by everyone, so its
  // isRead/readAt cannot be a member's read state; members record broadcast
  // reads as notification-reads receipts (see POST /:id/read) instead.
  const ownPersonal: Access = ({ req }) =>
    whenResolved(isAdmin(req), (admin) => {
      if (admin) {return true}
      const userId = recipientUserId(req)
      return userId === null ? false : { recipient: { equals: userId } }
    })

  const access: CollectionConfig['access'] = {
    read: ownOrBroadcast,
    // Notifications are sent by the server (local API, which bypasses access)
    // or by admins. Letting any signed-in user create them would let one user
    // send messages to another from the site's own inbox.
    create: ({ req }) => isAdmin(req),
    delete: ({ req }) => isAdmin(req),
    update: ownPersonal,
  }

  // Build core fields
  const allFields: Field[] = [
    {
      name: 'title',
      type: 'text',
      admin: {
        description: 'The notification title that will be displayed to users',
      },
      label: 'Title',
      required: true,
    },
    {
      name: 'message',
      type: 'richText',
      admin: {
        description: 'The notification message content',
      },
      label: 'Message',
      required: true,
    },
    {
      name: 'recipient',
      type: 'relationship',
      admin: {
        description: 'The user this notification is for. Without a recipient the notification is a broadcast that every user can see, unless Audience is set to "Recipient only".',
      },
      label: 'Recipient',
      relationTo: 'users',
      required: false,
    },
    {
      name: 'audience',
      type: 'select',
      admin: {
        description: 'Who can see this notification. Left empty on create, it becomes "Broadcast" when there is no recipient and "Recipient only" otherwise.',
        position: 'sidebar',
      },
      index: true,
      label: 'Audience',
      options: [
        { label: 'Recipient only', value: 'user' },
        { label: 'Broadcast to everyone', value: 'broadcast' },
      ],
    },
    {
      name: 'channel',
      type: 'select',
      admin: {
        description: 'The category of this notification. By default a recipient who opted out of this channel gets no web push for it. The notification still appears in their inbox unless the site filters the inbox on opt-outs.',
        position: 'sidebar',
      },
      label: 'Channel',
      options: options.channels.map(channel => ({
        label: channel.name,
        value: channel.id,
      })),
      required: false,
    },
    {
      name: 'isRead',
      type: 'checkbox',
      admin: {
        description: 'Whether the recipient has read this notification. For broadcasts, reads return the requesting user\'s own read state.',
        position: 'sidebar',
      },
      defaultValue: false,
      label: 'Read',
    },
    {
      name: 'readAt',
      type: 'date',
      admin: {
        condition: (_: any, siblingData: any) => siblingData?.isRead,
        description: 'When this notification was marked as read',
        position: 'sidebar',
      },
      label: 'Read At',
    },
  ]

  const config: CollectionConfig = {
    slug,
    access,
    admin: {
      defaultColumns: ['title', 'audience', 'recipient', 'isRead', 'createdAt'],
      description: 'Manage user notifications and messaging',
      useAsTitle: 'title',
    },
    endpoints: markNotificationReadEndpoints,
    fields: allFields,
    hooks: {
      afterOperation: [applyBroadcastReadState],
      beforeChange: [keepReadAtInStep],
      beforeDelete: [deleteReadReceipts],
      beforeValidate: [deriveAudience],
    },
    labels,
    timestamps: true,
  }

  // Add hooks for automatic push notifications if web push is enabled
  if (options.webPush?.enabled && options.webPush.autoPush) {
    config.hooks = {
      ...config.hooks,
      afterChange: [
        async ({ doc, operation, req }) => {
          // Only send push notifications for new notifications
          if (operation !== 'create') {return}

          try {
            const webPushConfig = options.webPush!
            const pushManager = new WebPushManager(webPushConfig, req.payload)

            // Transform notification content using custom transformer or default
            const pushContent = webPushConfig.transformNotification
              ? webPushConfig.transformNotification(doc)
              : defaultNotificationTransformer(doc, { url: webPushConfig.notificationUrl })

            // The log lines of this hook carry ids and counts only. The title
            // and body are what the notification says to its recipient, and a
            // server log is read by people who should not see that.
            const logger = req.payload.logger
            logger.debug(`[Notifications Plugin] Sending push for notification ${doc.id}`)

            let results: Array<{ error?: any; success: boolean }> = []

            // Check if custom findSubscriptions hook is provided
            if (webPushConfig.findSubscriptions) {
              // Use custom hook to find subscriptions
              const subscriptions = await webPushConfig.findSubscriptions(doc, req.payload)

              if (!subscriptions || subscriptions.length === 0) {
                logger.debug(`[Notifications Plugin] findSubscriptions returned no subscriptions for notification ${doc.id}`)
                return
              }

              // Send notifications directly to the found subscriptions
              const notificationPayload = JSON.stringify({
                body: pushContent.body,
                title: pushContent.title,
                // No icon/badge fallback: the package ships no images, and an
                // absent value lets the service worker's ?icon=&badge= defaults apply.
                actions: pushContent.actions,
                badge: pushContent.badge,
                data: pushContent.data,
                icon: pushContent.icon,
                image: pushContent.image,
                requireInteraction: pushContent.requireInteraction || false,
                tag: pushContent.tag,
                timestamp: Date.now(),
              })

              results = await Promise.allSettled(
                subscriptions.map(async (sub: any) => {
                  try {
                    const pushSub = {
                      endpoint: sub.endpoint,
                      keys: {
                        auth: sub.auth,
                        p256dh: sub.p256dh,
                      },
                    }
                    await pushManager.sendNotification(pushSub, notificationPayload)
                    return { success: true }
                  } catch (error: any) {
                    // Handle expired/invalid subscriptions
                    if (error.statusCode === 410 || error.statusCode === 404) {
                      await req.payload.update({
                        id: sub.id,
                        collection: 'push-subscriptions',
                        data: { isActive: false },
                      })
                    }
                    return { error, success: false }
                  }
                })
              ).then(results =>
                results.map((result) =>
                  result.status === 'fulfilled'
                    ? result.value
                    : { error: result.reason, success: false }
                )
              )
            } else {
              // Use default behavior - send to recipient user (if recipient is provided)
              if (!doc.recipient) {
                logger.debug(`[Notifications Plugin] Notification ${doc.id} has no recipient and no findSubscriptions hook is set; no push sent`)
                return
              }

              let recipientId: number|string

              if (typeof doc.recipient === 'string' || typeof doc.recipient === 'number') {
                recipientId = doc.recipient
              } else if (doc.recipient?.id) {
                recipientId = doc.recipient.id
              } else {
                logger.warn(`[Notifications Plugin] Notification ${doc.id} has a recipient without an id; no push sent`)
                return
              }

              // Send push notification to the recipient user
              results = await pushManager.sendToRecipient(
                recipientId,
                pushContent.title,
                pushContent.body,
                {
                  actions: pushContent.actions,
                  badge: pushContent.badge,
                  channel: doc.channel,
                  data: pushContent.data,
                  icon: pushContent.icon,
                  image: pushContent.image,
                  recipientType: 'user',
                  requireInteraction: pushContent.requireInteraction,
                  tag: pushContent.tag,
                }
              )
            }

            const successful = results.filter(r => r.success).length
            const failed = results.filter(r => !r.success).length

            logger.debug(`[Notifications Plugin] Push for notification ${doc.id}: ${successful} sent, ${failed} failed`)

            if (failed > 0) {
              // Only the push service's status code and message are logged.
              // The error object itself holds the subscription endpoint, which
              // is a credential for pushing to that browser.
              const reasons = results
                .filter(r => !r.success)
                .map(r => `${r.error?.statusCode ?? 'no status'} ${r.error?.message ?? r.error}`)
              logger.warn(`[Notifications Plugin] ${failed} push(es) failed for notification ${doc.id}: ${reasons.join('; ')}`)
            }

          } catch (error) {
            // Not rethrown: the notification is stored and readable in the
            // inbox whether or not the push could be sent.
            req.payload.logger.error({ err: error, msg: `[Notifications Plugin] Error sending push for notification ${doc.id}` })
          }
        },
      ],
    }
  }

  const finalConfig = options.collectionOverrides?.notifications ?
    options.collectionOverrides.notifications(config) :
    config

  // Applied after the host's override so that fields the host added are
  // admin-only for updates too, unless listed in `recipientEditableFields`.
  // "Admin" here is the same check as in the collection access above, so a
  // host that sets the `isAdmin` option changes both together.
  return {
    ...finalConfig,
    fields: restrictRecipientUpdates(
      finalConfig.fields,
      options.recipientEditableFields ?? [],
      isAdmin,
    ),
    // Also applied after the host's override: the receipt clean-up has to
    // stay the last beforeDelete hook when the override adds hooks of its
    // own, and has to be there when the override replaces `hooks`.
    hooks: {
      ...finalConfig.hooks,
      beforeDelete: asLastHook(finalConfig.hooks?.beforeDelete, deleteReadReceipts),
    },
  }
}
