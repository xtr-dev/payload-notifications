import type { Payload } from 'payload'

import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { notificationsPlugin } from '@xtr-dev/payload-notifications'
import { buildConfig, getPayload } from 'payload'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { message, testDatabase } from './helpers/testing.js'

// Which collection's delete should fail after the document has been removed.
// The afterDelete hooks below throw for it, which is how these tests make a
// delete fail late: every clean-up has run by then, so a transaction that
// rolls back has to bring the cleaned-up documents back as well.
let failDeleteOf: 'notifications' | 'users' | null = null
const failWhenAskedTo = (collection: 'notifications' | 'users') => () => {
  if (failDeleteOf === collection) {
    throw new Error(`${collection} delete failed on purpose`)
  }
}

// Makes a beforeDelete hook that the host added to notifications refuse the
// delete, the way a host's own rule ("this one is still pinned") would.
let refuseNotificationDelete = false

const config = buildConfig({
  collections: [
    {
      slug: 'users',
      auth: true,
      fields: [],
      hooks: { afterDelete: [failWhenAskedTo('users')] },
    },
  ],
  // The rollback tests need transactions, which SQLite only has on request.
  db: await testDatabase('delete-cleanup', { sqliteTransactions: true }),
  editor: lexicalEditor(),
  plugins: [
    notificationsPlugin({
      channels: [{ id: 'general', name: 'General' }],
      collectionOverrides: {
        notifications: (collection) => ({
          ...collection,
          hooks: {
            ...collection.hooks,
            afterDelete: [...(collection.hooks?.afterDelete ?? []), failWhenAskedTo('notifications')],
            beforeDelete: [
              ...(collection.hooks?.beforeDelete ?? []),
              () => {
                if (refuseNotificationDelete) {
                  throw new Error('notification delete refused on purpose')
                }
              },
            ],
          },
        }),
      },
    }),
  ],
  secret: 'delete-cleanup-int-spec-secret',
  typescript: { autoGenerate: false },
})

let payload: Payload
let counter = 0

const createUser = () =>
  payload.create({
    collection: 'users',
    // The generated types describe the dev app's users, which have a role.
    data: { email: `member-${Date.now()}-${counter++}@example.com`, password: 'test' } as any,
  })

const createBroadcast = (title: string) =>
  payload.create({ collection: 'notifications', data: { message: message(title), title } })

const markRead = (notification: number | string, user: number | string) =>
  payload.create({
    collection: 'notification-reads',
    // Ids are numbers in the generated types and strings on MongoDB.
    data: { notification, readAt: new Date().toISOString(), user } as any,
  })

const receiptsOf = async (notification: number | string) =>
  (await payload.count({ collection: 'notification-reads', where: { notification: { equals: notification } } })).totalDocs

const exists = async (collection: 'notifications' | 'users', id: number | string) =>
  (await payload.count({ collection, where: { id: { equals: id } } })).totalDocs === 1

/** Whether an operation that throws is rolled back on this database. */
const hasTransactions = async (): Promise<boolean> => {
  const transaction = await payload.db.beginTransaction()
  if (!transaction) {return false}
  await payload.db.rollbackTransaction(transaction)
  return true
}

beforeAll(async () => {
  payload = await getPayload({ config })
})

beforeEach(() => {
  failDeleteOf = null
  refuseNotificationDelete = false
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('deleting a broadcast that users have marked read', () => {
  test('by id removes the broadcast and its read receipts', async () => {
    const [first, second] = [await createUser(), await createUser()]
    const broadcast = await createBroadcast('Maintenance tonight')
    const kept = await createBroadcast('Still relevant')
    await markRead(broadcast.id, first.id)
    await markRead(broadcast.id, second.id)
    await markRead(kept.id, first.id)

    await payload.delete({ id: broadcast.id, collection: 'notifications' })

    expect(await exists('notifications', broadcast.id)).toBe(false)
    expect(await receiptsOf(broadcast.id)).toBe(0)
    // Receipts of other broadcasts are not part of the clean-up.
    expect(await receiptsOf(kept.id)).toBe(1)
  })

  test('in bulk removes every matched broadcast and its read receipts', async () => {
    const reader = await createUser()
    const broadcasts = [await createBroadcast('Old one'), await createBroadcast('Old two')]
    const kept = await createBroadcast('Recent')
    for (const { id } of [...broadcasts, kept]) {
      await markRead(id, reader.id)
    }

    const result = await payload.delete({
      collection: 'notifications',
      where: { id: { in: broadcasts.map(({ id }) => id) } },
    })

    expect(result.errors).toEqual([])
    expect(result.docs).toHaveLength(2)
    for (const { id } of broadcasts) {
      expect(await exists('notifications', id)).toBe(false)
      expect(await receiptsOf(id)).toBe(0)
    }
    expect(await exists('notifications', kept.id)).toBe(true)
    expect(await receiptsOf(kept.id)).toBe(1)
  })

  test('keeps the read receipts when the delete fails and is rolled back', async ({ skip }) => {
    if (!(await hasTransactions())) {skip()}
    const reader = await createUser()
    const broadcast = await createBroadcast('Cannot be deleted')
    await markRead(broadcast.id, reader.id)

    failDeleteOf = 'notifications'
    await expect(payload.delete({ id: broadcast.id, collection: 'notifications' })).rejects.toThrow(
      'failed on purpose',
    )

    expect(await exists('notifications', broadcast.id)).toBe(true)
    expect(await receiptsOf(broadcast.id)).toBe(1)
  })

  // A bulk delete commits what was done for a document before its delete
  // failed, with or without transactions, so this holds on every database
  // only if the receipts are not touched before the host's hook has agreed.
  test("keeps the read receipts when one of the host's hooks refuses a bulk delete", async () => {
    const reader = await createUser()
    const broadcast = await createBroadcast('Refused')
    await markRead(broadcast.id, reader.id)

    refuseNotificationDelete = true
    const result = await payload.delete({
      collection: 'notifications',
      where: { id: { equals: broadcast.id } },
    })

    expect(result.errors).toHaveLength(1)
    expect(await exists('notifications', broadcast.id)).toBe(true)
    expect(await receiptsOf(broadcast.id)).toBe(1)
  })
})

describe('deleting a user', () => {
  const createUserWithData = async () => {
    const user = await createUser()
    const personal = await payload.create({
      collection: 'notifications',
      data: { message: message('Yours'), recipient: user.id, title: 'Yours' },
    })
    const broadcast = await createBroadcast('For everyone')
    await markRead(broadcast.id, user.id)
    await payload.create({
      collection: 'push-subscriptions',
      data: { auth: 'auth', endpoint: `https://push.example/${counter++}`, p256dh: 'key', user: user.id },
    })
    await payload.create({
      collection: 'channel-subscriptions',
      data: { channel: 'general', subscribed: false, user: user.id },
    })
    return { broadcast, personal, user }
  }

  const owned = async (user: number | string) => ({
    channelSubscriptions: (await payload.count({ collection: 'channel-subscriptions', where: { user: { equals: user } } })).totalDocs,
    notifications: (await payload.count({ collection: 'notifications', where: { recipient: { equals: user } } })).totalDocs,
    pushSubscriptions: (await payload.count({ collection: 'push-subscriptions', where: { user: { equals: user } } })).totalDocs,
    receipts: (await payload.count({ collection: 'notification-reads', where: { user: { equals: user } } })).totalDocs,
  })

  test('removes their notifications, read receipts and subscriptions, and leaves broadcasts alone', async () => {
    const { broadcast, user } = await createUserWithData()

    await payload.delete({ id: user.id, collection: 'users' })

    expect(await exists('users', user.id)).toBe(false)
    expect(await owned(user.id)).toEqual({ channelSubscriptions: 0, notifications: 0, pushSubscriptions: 0, receipts: 0 })
    expect(await exists('notifications', broadcast.id)).toBe(true)
  })

  test('in bulk removes the data of every matched user', async () => {
    const [first, second] = [await createUserWithData(), await createUserWithData()]

    const result = await payload.delete({
      collection: 'users',
      where: { id: { in: [first.user.id, second.user.id] } },
    })

    expect(result.errors).toEqual([])
    for (const { user } of [first, second]) {
      expect(await owned(user.id)).toEqual({ channelSubscriptions: 0, notifications: 0, pushSubscriptions: 0, receipts: 0 })
    }
  })

  test('keeps their data when the delete fails and is rolled back', async ({ skip }) => {
    if (!(await hasTransactions())) {skip()}
    const { user } = await createUserWithData()

    failDeleteOf = 'users'
    await expect(payload.delete({ id: user.id, collection: 'users' })).rejects.toThrow('failed on purpose')

    expect(await exists('users', user.id)).toBe(true)
    expect(await owned(user.id)).toEqual({ channelSubscriptions: 1, notifications: 1, pushSubscriptions: 1, receipts: 1 })
  })
})
