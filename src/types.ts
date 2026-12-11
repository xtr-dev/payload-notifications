import type {CollectionConfig, Config, PayloadRequest} from 'payload'
import type {RequestOptions} from 'web-push'

/**
 * Web push subscription data structure
 */
export interface PushSubscription {
  endpoint: string
  keys: {
    auth: string
    p256dh: string
  }
}

/**
 * Notification channel configuration
 */
export interface NotificationChannel {
  /** Channel description */
  description?: string
  /** Unique channel identifier */
  id: string
  /** Display name for the channel */
  name: string
}

/**
 * Content of a push notification, as returned by `transformNotification`
 */
export interface PushNotificationContent {
  actions?: Array<{ action: string; icon?: string; title: string }>
  badge?: string
  body: string
  data?: any
  icon?: string
  image?: string
  requireInteraction?: boolean
  tag?: string
  title: string
}

/**
 * Web push configuration options
 */
export interface WebPushConfig {
  /** Automatically send push notifications when notifications are created */
  autoPush?: boolean
  /** Enable web push notifications */
  enabled?: boolean
  /**
   * Custom hook to find push subscriptions for a notification
   * This allows implementing anonymous notifications or custom recipient logic
   * If not provided, defaults to user-based subscriptions
   */
  findSubscriptions?: (notification: any, payload: any) => Promise<any[]>
  /**
   * Where a click on a push opens, used by the default transformer (ignored
   * when `transformNotification` is set). A function receives the
   * notification document. Defaults to `/`.
   */
  notificationUrl?: ((notification: any) => string) | string
  /** Custom push notification options */
  options?: RequestOptions
  /** Custom notification content transformer */
  transformNotification?: (notification: any) => PushNotificationContent
  /** VAPID private key for push notifications */
  vapidPrivateKey: string
  /** VAPID public key for push notifications */
  vapidPublicKey: string
  /** Contact email for VAPID */
  vapidSubject: string
}

/**
 * Main plugin configuration options
 */
export interface NotificationsPluginOptions {
  /** Notification channels configuration */
  channels: NotificationChannel[]
  /** Collection configuration */
  collectionOverrides?: {
    /** The `channel-subscriptions` collection that stores per-user channel opt-ins and opt-outs */
    channelSubscriptions?: (config: CollectionConfig) => CollectionConfig
    /** The `notification-reads` collection that stores per-user broadcast read receipts */
    notificationReads?: (config: CollectionConfig) => CollectionConfig
    notifications?: (config: CollectionConfig) => CollectionConfig
    pushSubscriptions?: (config: CollectionConfig) => CollectionConfig
  }
  /**
   * Decides whether the signed-in user of a request is an admin of all
   * notification data: someone who may read, create, update and delete every
   * notification and every row of the plugin's other collections. It replaces
   * the default rule everywhere the plugin checks for an admin (collection
   * access, the field-level update rule on `notifications`, and the hooks
   * that make a non-admin the owner of the rows they write).
   *
   * The default is a document of the `users` collection whose `role` is
   * exactly `'admin'`.
   *
   * It is called only when `req.user` is set, for users of every auth
   * collection. Check `req.user.collection` if only some collections may
   * hold admins.
   */
  isAdmin?: (args: { req: PayloadRequest }) => boolean | Promise<boolean>
  /**
   * Fields of the `notifications` collection that a recipient may update on
   * their own personal notification, in addition to the read state (`isRead`,
   * `readAt`). Every other field, including fields added through
   * `collectionOverrides.notifications`, can only be updated by admins
   * (see `isAdmin`) when access control applies (REST, GraphQL, and the
   * Local API with `overrideAccess: false`).
   *
   * Use dots for nested fields (`'preferences.pinned'`); a path covers
   * everything below it. `recipient` and `audience` cannot be listed, and a
   * path that matches no field throws when the config is built.
   */
  recipientEditableFields?: string[]
  /** Web push notification configuration */
  webPush?: WebPushConfig
}

/**
 * Plugin function type
 */
export type NotificationsPlugin = (options?: NotificationsPluginOptions) => (config: Config) => Config
