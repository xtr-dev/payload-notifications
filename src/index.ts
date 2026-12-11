import type { CollectionBeforeDeleteHook, CollectionConfig, Config, Payload } from 'payload'

import type { NotificationsPlugin, NotificationsPluginOptions } from './types.js'

import { USERS_SLUG } from './access.js'
import { createChannelSubscriptionsCollection } from './collections/channel-subscriptions.js'
import { createNotificationReadsCollection, NOTIFICATION_READS_SLUG } from './collections/notification-reads.js'
import { createNotificationsCollection } from './collections/notifications.js'
import { createPushSubscriptionsCollection } from './collections/push-subscriptions.js'
import { createPushNotificationEndpoints } from './endpoints/push-notifications.js'
import { CHANNEL_SUBSCRIPTIONS_SLUG } from './utils/channelSubscriptions.js'

/**
 * Deletes a user's personal notifications, broadcast read receipts, push
 * subscriptions and channel subscriptions before the user is deleted. Runs before the delete so the
 * rows can still be found by their user id (SQL adapters set the relationship
 * to null when the user row goes away), and in the same transaction via `req`.
 */
const deleteUserNotificationData: CollectionBeforeDeleteHook = async ({ id, req }) => {
  const owned: Array<[string, string]> = [
    ['notifications', 'recipient'],
    [NOTIFICATION_READS_SLUG, 'user'],
    ['push-subscriptions', 'user'],
    [CHANNEL_SUBSCRIPTIONS_SLUG, 'user'],
  ]
  for (const [collection, field] of owned) {
    await req.payload.delete({
      collection: collection as 'notifications',
      req,
      where: { [field]: { equals: id } },
    })
  }
}

/**
 * Makes sure the initialized `users` collection runs the clean-up hook, and
 * adds it when the plugin could not attach it to the config (see the caller).
 *
 * @throws when there is no `users` collection. Without it a deleted user
 * would silently leave their notification data behind.
 */
const attachUserCleanup = (payload: Payload): void => {
  const users = payload.collections[USERS_SLUG as 'users']?.config
  if (!users) {
    throw new Error(
      `notifications plugin: no "${USERS_SLUG}" collection is registered, so a deleted user's notifications, read receipts and subscriptions cannot be cleaned up. Add an auth collection with the slug "${USERS_SLUG}".`,
    )
  }
  const beforeDelete = (users.hooks.beforeDelete ??= [])
  if (!beforeDelete.includes(deleteUserNotificationData)) {
    beforeDelete.push(deleteUserNotificationData)
  }
}

const defaultOptions: NotificationsPluginOptions = {
  channels: [
    {
      id: 'default',
      name: 'Default',
      description: 'Default channel',
    }
  ]
}

/**
 * PayloadCMS Notifications Plugin
 *
 * Adds a configurable notifications collection with support for:
 * - Title and rich text message content
 * - Personal notifications (with a recipient) and broadcasts (audience: 'broadcast')
 * - Read/unread status tracking, per user for broadcasts
 * - Per-user channel subscriptions (opt-out) in the `channel-subscriptions` collection
 * - Channel-based targeting via the `channels` option (a built-in `default` channel when called without options)
 * - Optional web push delivery via `webPush`
 * - Collection config overrides via `collectionOverrides`
 *
 * @param options Plugin configuration options
 * @returns Configured PayloadCMS plugin
 */
export const notificationsPlugin: NotificationsPlugin = (options = defaultOptions) => {
  return (config: Config): Config => {
    // Create the notifications collection with provided options
    const notificationsCollection = createNotificationsCollection(options)

    // The push-subscriptions collection is registered whether or not web push
    // is enabled. Registering it only when enabled made the generated types and
    // database schema depend on the VAPID keys being present: environments
    // without them (CI, `payload generate:types`, local dev) generated types
    // without `push-subscriptions`, and host code that references the
    // collection then failed to type-check. Only the endpoints and the sending
    // of pushes are gated on `webPush.enabled`.
    // The users collection gets a beforeDelete hook that removes the user's
    // notification data along with them.
    const collections = (config.collections || []).map((collection): CollectionConfig =>
      collection.slug === USERS_SLUG
        ? {
            ...collection,
            hooks: {
              ...collection.hooks,
              beforeDelete: [...(collection.hooks?.beforeDelete ?? []), deleteUserNotificationData],
            },
          }
        : collection,
    )
    const newCollections = [
      ...collections,
      notificationsCollection,
      createPushSubscriptionsCollection(options),
      createNotificationReadsCollection(options),
      createChannelSubscriptionsCollection(options),
    ]

    // The subscribe/unsubscribe/VAPID-key endpoints only exist when web push is
    // enabled, so a host without VAPID keys exposes no push API.
    const endpoints = config.endpoints || []
    const pushEndpoints = options.webPush?.enabled
      ? createPushNotificationEndpoints(options)
      : []

    // The `users` collection is not always in `config.collections` at this
    // point. Payload adds its default `users` collection while sanitizing the
    // config, which happens after every plugin has run, and a plugin listed
    // later can add or replace the collection too. The hook is therefore
    // attached a second time when Payload initializes, on the collection
    // Payload actually ended up with. This runs after the host's own onInit.
    //
    // One case is not covered: Payload does not call onInit again when it
    // reloads a changed config in a running dev server, so a project that
    // relies on the default `users` collection loses the hook after such a
    // reload until the server restarts. A `users` collection in the host's
    // `collections` array gets the hook from the map above on every build.
    const onInit: Config['onInit'] = async (payload) => {
      await config.onInit?.(payload)
      attachUserCleanup(payload)
    }

    return {
      ...config,
      collections: newCollections,
      endpoints: [
        ...endpoints,
        ...pushEndpoints,
      ],
      onInit,
    }
  }
}

// Export types for consumers
export type { NotificationAudience } from './collections/notification-audience.js'
export type {
  NotificationChannel,
  NotificationsPluginOptions,
  PushNotificationContent,
  WebPushConfig,
} from './types.js'

// Per-user channel subscriptions (server-side helpers)
export {
  CHANNEL_SUBSCRIPTIONS_SLUG,
  getUnsubscribedChannels,
  isSubscribedToChannel,
  listChannelSubscriptions,
  setChannelSubscription,
  subscribedChannelsWhere,
  subscribeToChannel,
  UnknownChannelError,
  unsubscribeFromChannel,
} from './utils/channelSubscriptions.js'
export type { ChannelSubscriptionState, ChannelSubscriptionUser } from './utils/channelSubscriptions.js'

// Default export
export default notificationsPlugin
