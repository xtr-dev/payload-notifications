import type { PayloadRequest } from 'payload'

import type { NotificationsPluginOptions } from './types.js'

/**
 * The slug of the auth collection whose documents receive notifications. It
 * is fixed: the `recipient` and `user` relationships of the plugin's
 * collections all point at it.
 */
export const USERS_SLUG = 'users'

/**
 * The id of the signed-in user when that user can own notification data, and
 * `null` otherwise (nobody signed in, or a user of another auth collection).
 *
 * Ids are only unique within one collection. A project with a second auth
 * collection (say `customers`) has a customer 1 and a user 1, so comparing
 * `req.user.id` with a `recipient` without looking at the collection would
 * show user 1's notifications to customer 1.
 *
 * Payload's authentication strategies always set `user.collection`, and on
 * Payload 3.94.2 the auth documents that `find`, `findByID`, `create` and
 * `login` return carry it too. A user that server code builds by hand and
 * passes to the Local API, such as `{ id }`, may lack it; such an object is
 * taken to be a `users` document, because the caller is trusted code.
 */
export const recipientUserId = (req: Pick<PayloadRequest, 'user'>): null | number | string => {
  const user = req.user as { collection?: string; id?: number | string } | null | undefined
  if (!user || user.id === undefined || user.id === null) { return null }
  if (user.collection !== undefined && user.collection !== USERS_SLUG) { return null }
  return user.id
}

/** The body of the 403 that the plugin's own endpoints send to a user of another auth collection. */
export const NOT_A_USERS_USER = {
  error: `Notifications belong to users of the "${USERS_SLUG}" collection`,
}

/**
 * The admin rule used when the `isAdmin` option is not set: a document of the
 * `users` collection whose `role` is exactly `'admin'`.
 *
 * @internal Exported for the unit tests; not reachable from a package entry point.
 */
export const defaultIsAdmin: NonNullable<NotificationsPluginOptions['isAdmin']> = ({ req }) =>
  recipientUserId(req) !== null && (req.user as { role?: unknown }).role === 'admin'

/** Answers "may this request manage all notification data?" for one plugin instance. */
export type AdminCheck = (req: PayloadRequest) => boolean | Promise<boolean>

/**
 * Builds the admin check that every access rule, field rule and hook of the
 * plugin shares, so the host's `isAdmin` option replaces the default in all
 * of them at once. A request without a user is never an admin, and the host's
 * function is not called for it.
 */
export const createAdminCheck = (options: Pick<NotificationsPluginOptions, 'isAdmin'>): AdminCheck => {
  const isAdmin = options.isAdmin ?? defaultIsAdmin
  return (req) => (req.user ? whenResolved(isAdmin({ req }), Boolean) : false)
}

/**
 * Applies `next` to a value that may or may not be a promise, and returns a
 * promise only if it was given one.
 *
 * The plugin's access functions use it so that they answer synchronously
 * unless the host's `isAdmin` is asynchronous. Host code that wraps one of
 * them in `collectionOverrides` and tests the result directly, such as
 * `base(args) === true`, would otherwise receive a promise, which is neither
 * `true` nor `false` but is truthy.
 */
export const whenResolved = <T, R>(value: Promise<T> | T, next: (value: T) => R): Promise<R> | R =>
  typeof (value as null | Promise<T>)?.then === 'function'
    ? Promise.resolve(value).then(next)
    : next(value as T)
