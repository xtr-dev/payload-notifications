import type { Access, CollectionConfig } from 'payload'

import { Forbidden } from 'payload'

import type { NotificationsPluginOptions } from '../types.js'

import { createAdminCheck, recipientUserId, whenResolved } from '../access.js'

export const NOTIFICATION_READS_SLUG = 'notification-reads'

const relationId = (value: unknown): null | number | string => {
  if (value === null || value === undefined) { return null }
  if (typeof value === 'object' && 'id' in value) { return (value as { id: number | string }).id }
  return value as number | string
}

/**
 * Creates the collection that stores per-user read receipts for broadcasts.
 *
 * A broadcast is a single notification row shown to every user, so its own
 * isRead/readAt fields cannot say whether one particular user has read it.
 * Each row here records that one user has read one broadcast. The
 * notifications collection overlays these receipts onto isRead/readAt when a
 * signed-in user reads broadcasts, and the POST/DELETE
 * /api/notifications/:id/read endpoint creates and removes them.
 */
export function createNotificationReadsCollection(options: NotificationsPluginOptions): CollectionConfig {
  const isAdmin = createAdminCheck(options)

  // Receipts are owned by `users` documents, so a signed-in user of another
  // auth collection owns none, even when their id equals a `users` id.
  const ownOrAdmin: Access = ({ req }) =>
    whenResolved(isAdmin(req), (admin) => {
      if (admin) { return true }
      const userId = recipientUserId(req)
      return userId === null ? false : { user: { equals: userId } }
    })

  const config: CollectionConfig = {
    slug: NOTIFICATION_READS_SLUG,
    access: {
      read: ownOrAdmin,
      // Non-admins may only record their own reads of broadcasts they can
      // see; the beforeChange hook below enforces that.
      create: ({ req }) => recipientUserId(req) !== null || isAdmin(req),
      delete: ownOrAdmin,
      update: ({ req }) => isAdmin(req),
    },
    admin: {
      defaultColumns: ['notification', 'user', 'readAt'],
      description: 'Which user has read which broadcast. Personal notifications use their own Read flag.',
    },
    fields: [
      {
        name: 'notification',
        type: 'relationship',
        index: true,
        relationTo: 'notifications',
        required: true,
      },
      {
        name: 'user',
        type: 'relationship',
        index: true,
        relationTo: 'users',
        required: true,
      },
      {
        name: 'readAt',
        type: 'date',
        defaultValue: () => new Date().toISOString(),
        required: true,
      },
    ],
    hooks: {
      beforeChange: [
        async ({ data, operation, req }) => {
          if (operation !== 'create' || !req.user || (await isAdmin(req))) { return data }

          // A non-admin always records a read for themselves, and only for a
          // broadcast their notifications read access lets them see. A user
          // of another auth collection cannot be the `user` of a receipt, so
          // their write is refused instead of being stored under an id that
          // belongs to someone in `users`.
          const userId = recipientUserId(req)
          if (userId === null) { throw new Forbidden(req.t) }
          data.user = userId
          const notificationId = relationId(data.notification)
          const notification = notificationId === null
            ? null
            : await req.payload.findByID({
                id: notificationId,
                collection: 'notifications',
                depth: 0,
                disableErrors: true,
                overrideAccess: false,
                req,
              })
          if (!notification || (notification as any).audience !== 'broadcast') {
            throw new Forbidden(req.t)
          }
          return data
        },
      ],
    },
    // One receipt per user and broadcast.
    indexes: [{ fields: ['notification', 'user'], unique: true }],
    labels: {
      plural: 'Notification Reads',
      singular: 'Notification Read',
    },
    timestamps: true,
  }

  return options.collectionOverrides?.notificationReads
    ? options.collectionOverrides.notificationReads(config)
    : config
}
