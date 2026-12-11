import type { PayloadRequest } from 'payload'

import { describe, expect, test, vi } from 'vitest'

import { createAdminCheck, defaultIsAdmin, recipientUserId } from './access.js'
import { createChannelSubscriptionsCollection } from './collections/channel-subscriptions.js'
import { keepReadAtInStep } from './collections/notification-audience.js'
import { createNotificationReadsCollection } from './collections/notification-reads.js'
import { createNotificationsCollection } from './collections/notifications.js'
import { createPushSubscriptionsCollection } from './collections/push-subscriptions.js'

const req = (user?: Record<string, unknown>) => ({ user }) as unknown as PayloadRequest

describe('recipientUserId', () => {
  test('is the id of a users document, with or without the collection property', () => {
    expect(recipientUserId(req({ id: 7, collection: 'users' }))).toBe(7)
    // What server code gets from payload.find and passes as `user`.
    expect(recipientUserId(req({ id: 'abc' }))).toBe('abc')
  })

  test('is null for a user of another auth collection, and when nobody is signed in', () => {
    expect(recipientUserId(req({ id: 7, collection: 'customers' }))).toBeNull()
    expect(recipientUserId(req())).toBeNull()
  })
})

describe('the default admin rule', () => {
  test('needs both the users collection and role admin', () => {
    expect(defaultIsAdmin({ req: req({ id: 1, collection: 'users', role: 'admin' }) })).toBe(true)
    expect(defaultIsAdmin({ req: req({ id: 1, role: 'admin' }) })).toBe(true)
    expect(defaultIsAdmin({ req: req({ id: 1, collection: 'users', role: 'member' }) })).toBe(false)
    expect(defaultIsAdmin({ req: req({ id: 1, collection: 'customers', role: 'admin' }) })).toBe(false)
  })
})

describe('createAdminCheck', () => {
  test('never calls the host function without a signed-in user', () => {
    const isAdmin = vi.fn(() => true)
    expect(createAdminCheck({ isAdmin })(req())).toBe(false)
    expect(isAdmin).not.toHaveBeenCalled()
  })

  test('is synchronous for a synchronous rule and resolves an asynchronous one', async () => {
    expect(createAdminCheck({ isAdmin: () => true })(req({ id: 1 }))).toBe(true)
    const pending = createAdminCheck({ isAdmin: () => Promise.resolve(true) })(req({ id: 1 }))
    expect(pending).toBeInstanceOf(Promise)
    expect(await pending).toBe(true)
  })
})

// Every collection of the plugin, called the way Payload calls access
// functions, for the three kinds of signed-in user that matter.
describe.each([
  ['notifications', createNotificationsCollection],
  ['notification-reads', createNotificationReadsCollection],
  ['channel-subscriptions', createChannelSubscriptionsCollection],
  ['push-subscriptions', createPushSubscriptionsCollection],
] as const)('%s access', (_slug, createCollection) => {
  const webPush = { enabled: true, vapidPrivateKey: 'k', vapidPublicKey: 'k', vapidSubject: 'mailto:a@b.c' }
  const channels = [{ id: 'general', name: 'General' }]
  type AccessFn = (args: { req: PayloadRequest }) => unknown
  const accessOf = (options: Parameters<typeof createCollection>[0]) =>
    createCollection(options).access as Record<'create' | 'delete' | 'read' | 'update', AccessFn>

  test('a user of another auth collection gets nothing, whatever their id and role', () => {
    const access = accessOf({ channels, webPush })
    const impostor = req({ id: 1, collection: 'customers', role: 'admin' })
    for (const operation of ['create', 'delete', 'read', 'update'] as const) {
      expect(access[operation]({ req: impostor }), operation).toBe(false)
    }
  })

  test('the isAdmin option replaces the role check in every operation', async () => {
    const access = accessOf({
      channels,
      isAdmin: ({ req }) => Promise.resolve((req.user as { staff?: boolean }).staff === true),
      webPush,
    })
    for (const operation of ['create', 'delete', 'read', 'update'] as const) {
      expect(await access[operation]({ req: req({ id: 1, collection: 'users', staff: true }) }), operation).toBe(true)
      // role: 'admin' means nothing once the host has its own rule. Create
      // is left out because an ordinary user may create their own rows in
      // three of the four collections.
      if (operation !== 'create') {
        expect(await access[operation]({ req: req({ id: 2, collection: 'users', role: 'admin' }) }), operation).not.toBe(true)
      }
      // The host decides for every auth collection, not only `users`.
      expect(await access[operation]({ req: req({ id: 3, collection: 'staff', staff: true }) }), operation).toBe(true)
    }
  })
})

describe('ownership hooks refuse a non-admin of another auth collection', () => {
  const channels = [{ id: 'general', name: 'General' }]
  const impostor = req({ id: 1, collection: 'customers' })
  const hookOf = (collection: { hooks?: { beforeChange?: unknown[] } }) =>
    collection.hooks!.beforeChange![0] as (args: unknown) => Promise<unknown>

  test.each([
    ['notification-reads', createNotificationReadsCollection({ channels })],
    ['channel-subscriptions', createChannelSubscriptionsCollection({ channels })],
    ['push-subscriptions', createPushSubscriptionsCollection({ channels })],
  ] as const)('%s', async (_slug, collection) => {
    // Storing the row under id 1 would hand it to user 1 of `users`.
    await expect(
      Promise.resolve().then(() => hookOf(collection)({ data: { user: 99 }, operation: 'create', req: { ...impostor, t: (key: string) => key } })),
    ).rejects.toThrow()
  })
})

describe('keepReadAtInStep', () => {
  const run = (data: Record<string, unknown>, originalDoc?: Record<string, unknown>) =>
    (keepReadAtInStep as (args: unknown) => Record<string, unknown>)({ data, originalDoc })

  test('sets readAt when a notification becomes read', () => {
    const result = run({ isRead: true }, { isRead: false, readAt: null })
    expect(Number.isNaN(Date.parse(result.readAt as string))).toBe(false)
  })

  test('keeps a readAt that was sent, and the stored one when already read', () => {
    expect(run({ isRead: true, readAt: '2026-01-01T00:00:00.000Z' }).readAt).toBe('2026-01-01T00:00:00.000Z')
    expect(run({ isRead: true }, { isRead: true, readAt: '2026-01-01T00:00:00.000Z' })).toEqual({ isRead: true })
  })

  test('clears readAt when a notification becomes unread', () => {
    expect(run({ isRead: false, readAt: '2026-01-01T00:00:00.000Z' }).readAt).toBeNull()
  })

  test('leaves a write that does not mention isRead alone', () => {
    expect(run({ title: 'x' })).toEqual({ title: 'x' })
  })
})
