/**
 * React Server Component exports for the notifications plugin
 * Import from '@xtr-dev/payload-notifications/rsc'
 */

// Re-export types that are useful on the server side
export type {
  NotificationsPluginOptions,
  PushSubscription,
  WebPushConfig,
} from '../types.js'

export { WebPushManager } from '../utils/webPush.js'
