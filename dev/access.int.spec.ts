import type { Payload } from 'payload'

import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { notificationsPlugin, unsubscribeFromChannel } from '@xtr-dev/payload-notifications'
import { buildConfig, getPayload } from 'payload'
import { afterAll, beforeAll, describe, expect, test } from 'vitest'

import { createAndLogin, message, rest, testDatabase } from './helpers/testing.js'

// A project with two auth collections: `users`, which the plugin targets, and
// `customers`, which has nothing to do with notifications. Ids are unique per
// collection only, so a customer can have the id of a user, and nothing stops
// `customers` from having a `role` field of its own. Neither may give a
// customer a user's notification data.
const config = buildConfig({
  collections: [
    {
      slug: 'users',
      auth: true,
      fields: [{ name: 'role', type: 'select', defaultValue: 'member', options: ['admin', 'member'], required: true }],
    },
    {
      slug: 'customers',
      auth: true,
      fields: [{ name: 'role', type: 'text' }],
    },
  ],
  db: await testDatabase('access'),
  editor: lexicalEditor(),
  plugins: [
    notificationsPlugin({
      channels: [
        { id: 'general', name: 'General' },
        { id: 'marketing', name: 'Marketing' },
      ],
      webPush: {
        enabled: true,
        vapidPrivateKey: 'test-private-key',
        vapidPublicKey: 'test-public-key',
        vapidSubject: 'mailto:test@example.com',
      },
    }),
  ],
  secret: 'access-int-spec-secret',
  typescript: { autoGenerate: false },
})

let payload: Payload

type Account = Awaited<ReturnType<typeof createAndLogin>>
/** An ordinary user with notification data of their own. */
let member: Account
/** A customer whose id equals the member's id. */
let twin: Account
/** A customer whose `role` is 'admin'. */
let customerAdmin: Account

let personal: { id: number | string }
let broadcast: { id: number | string }
const memberEndpoint = 'https://push.example/member-device'

/**
 * Signs in a customer with the same id as `user`. On SQL adapters ids are
 * serial per table, so customers are created until the counter reaches the
 * user's id. MongoDB generates a new ObjectId per document, so there the
 * stored customer is re-inserted under the user's `_id`.
 */
const createCustomerWithIdOf = async (user: { id: number | string }): Promise<Account> => {
  if (payload.db.name === 'mongoose') {
    const account = await createAndLogin(payload, 'customers')
    const models = (payload.db as any).collections
    const userRow = await models.users.collection.findOne({ email: (user as any).email })
    const customerRow = await models.customers.collection.findOne({ email: account.doc.email })
    await models.customers.collection.deleteOne({ _id: customerRow._id })
    await models.customers.collection.insertOne({ ...customerRow, _id: userRow._id })
    // The first token names the deleted document, so sign in again.
    const { token } = await payload.login({
      collection: 'customers' as 'users',
      data: { email: account.doc.email, password: 'test' },
    })
    return { doc: { ...account.doc, id: user.id }, token: token! }
  }
  for (let attempt = 0; attempt < 50; attempt++) {
    const account = await createAndLogin(payload, 'customers')
    if (String(account.doc.id) === String(user.id)) { return account }
    if (Number(account.doc.id) > Number(user.id)) { break }
  }
  throw new Error(`could not create a customer with id ${user.id}`)
}

const storedNotification = (id: number | string) =>
  payload.findByID({ id, collection: 'notifications', depth: 0 }) as Promise<Record<string, any>>

beforeAll(async () => {
  payload = await getPayload({ config })

  member = await createAndLogin(payload, 'users', { role: 'member' })
  twin = await createCustomerWithIdOf(member.doc)
  customerAdmin = await createAndLogin(payload, 'customers', { role: 'admin' })

  personal = await payload.create({
    collection: 'notifications',
    data: { channel: 'general', message: message('For the member only'), recipient: member.doc.id as number, title: 'Personal' },
  })
  broadcast = await payload.create({
    collection: 'notifications',
    data: { message: message('For every user'), title: 'Broadcast' },
  })
  await unsubscribeFromChannel({ channel: 'marketing', payload, user: member.doc.id })
  await payload.create({
    collection: 'push-subscriptions',
    data: { auth: 'auth', endpoint: memberEndpoint, isActive: true, p256dh: 'p256dh', user: member.doc.id as number },
  })
  await payload.create({
    collection: 'notification-reads',
    data: { notification: broadcast.id as number, readAt: new Date().toISOString(), user: member.doc.id as number },
  })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('a signed-in user of another auth collection', () => {
  test('the test customer really has the id of the user', () => {
    expect(String(twin.doc.id)).toBe(String(member.doc.id))
    expect(customerAdmin.doc.role).toBe('admin')
  })

  test.each([
    ['with the id of a user', () => twin],
    ["with role 'admin'", () => customerAdmin],
  ])('%s cannot read notifications or the rows of the other three collections', async (_label, account) => {
    const { token } = account()
    for (const collection of ['notifications', 'notification-reads', 'channel-subscriptions', 'push-subscriptions']) {
      const list = await rest(config, 'GET', `/${collection}`, { token })
      expect(list.status, `GET /${collection}`).toBe(403)
    }
    expect((await rest(config, 'GET', `/notifications/${personal.id}`, { token })).status).toBe(403)
    // Even a broadcast: "every signed-in user" means every user of `users`.
    expect((await rest(config, 'GET', `/notifications/${broadcast.id}`, { token })).status).toBe(403)
  })

  test("with role 'admin' cannot create, update or delete notifications", async () => {
    const { token } = customerAdmin
    const created = await rest(config, 'POST', '/notifications', {
      body: { message: message('x'), title: 'From a customer' },
      token,
    })
    expect(created.status).toBe(403)

    const updated = await rest(config, 'PATCH', `/notifications/${personal.id}`, { body: { title: 'Changed' }, token })
    expect(updated.status).toBe(403)
    const deleted = await rest(config, 'DELETE', `/notifications/${personal.id}`, { token })
    expect(deleted.status).toBe(403)

    expect((await storedNotification(personal.id)).title).toBe('Personal')
  })

  test('with the id of a user cannot change that user\'s read state', async () => {
    const { token } = twin
    expect((await rest(config, 'PATCH', `/notifications/${personal.id}`, { body: { isRead: true }, token })).status).toBe(403)
    expect((await rest(config, 'POST', `/notifications/${personal.id}/read`, { token })).status).toBe(403)
    expect((await storedNotification(personal.id)).isRead).toBe(false)

    // Marking the broadcast unread would delete the member's receipt.
    expect((await rest(config, 'DELETE', `/notifications/${broadcast.id}/read`, { token })).status).toBe(403)
    const receipts = await payload.count({
      collection: 'notification-reads',
      where: { user: { equals: member.doc.id } },
    })
    expect(receipts.totalDocs).toBe(1)
  })

  test("with the id of a user cannot see or change that user's channel subscriptions", async () => {
    const { token } = twin
    expect((await rest(config, 'GET', '/channel-subscriptions/me', { token })).status).toBe(403)
    expect((await rest(config, 'DELETE', '/channel-subscriptions/me/general', { token })).status).toBe(403)
    expect((await rest(config, 'POST', '/channel-subscriptions/me/marketing', { token })).status).toBe(403)
    const created = await rest(config, 'POST', '/channel-subscriptions', {
      body: { channel: 'general', subscribed: false },
      token,
    })
    expect(created.status).toBe(403)

    const { docs } = await payload.find({
      collection: 'channel-subscriptions',
      depth: 0,
      where: { user: { equals: member.doc.id } },
    })
    expect(docs.map(({ channel, subscribed }) => ({ channel, subscribed }))).toEqual([
      { channel: 'marketing', subscribed: false },
    ])
  })

  test("with the id of a user cannot register a browser for that user's pushes, or deactivate theirs", async () => {
    const { token } = twin
    const subscribed = await rest(config, 'POST', '/push-notifications/subscribe', {
      body: {
        channels: [],
        subscription: { endpoint: 'https://push.example/customer-device', keys: { auth: 'a', p256dh: 'p' } },
        userAgent: 'test',
      },
      token,
    })
    expect(subscribed.status).toBe(403)
    const direct = await rest(config, 'POST', '/push-subscriptions', {
      body: { auth: 'a', endpoint: 'https://push.example/customer-device-2', p256dh: 'p' },
      token,
    })
    expect(direct.status).toBe(403)
    const unsubscribed = await rest(config, 'POST', '/push-notifications/unsubscribe', {
      body: { endpoint: memberEndpoint },
      token,
    })
    expect(unsubscribed.status).toBe(403)

    const { docs } = await payload.find({ collection: 'push-subscriptions', depth: 0 })
    expect(docs.map(({ endpoint, isActive }) => ({ endpoint, isActive }))).toEqual([
      { endpoint: memberEndpoint, isActive: true },
    ])
  })

  test('is refused by the Local API too when access control is on', async () => {
    await expect(
      payload.find({
        collection: 'notifications',
        overrideAccess: false,
        user: { ...twin.doc, collection: 'customers' } as any,
      }),
    ).rejects.toThrow()
  })
})

describe('the user the customer was mistaken for', () => {
  test('still reads their own notification and the broadcast, with their own read state', async () => {
    const list = await rest(config, 'GET', '/notifications?sort=createdAt&depth=0', { token: member.token })
    expect(list.status).toBe(200)
    expect(list.json.docs.map(({ isRead, title }: any) => ({ isRead, title }))).toEqual([
      { isRead: false, title: 'Personal' },
      { isRead: true, title: 'Broadcast' },
    ])
    const channels = await rest(config, 'GET', '/channel-subscriptions/me', { token: member.token })
    expect(channels.json.channels.map(({ id, subscribed }: any) => ({ id, subscribed }))).toEqual([
      { id: 'general', subscribed: true },
      { id: 'marketing', subscribed: false },
    ])
  })
})

describe('readAt follows isRead on a plain update', () => {
  test('a recipient who PATCHes isRead gets the same stored state as from the read endpoints', async () => {
    const notification = await payload.create({
      collection: 'notifications',
      data: { message: message('x'), recipient: member.doc.id as number, title: 'Read by PATCH' },
    })
    expect((await storedNotification(notification.id)).readAt ?? null).toBeNull()

    const read = await rest(config, 'PATCH', `/notifications/${notification.id}`, {
      body: { isRead: true },
      token: member.token,
    })
    expect(read.status).toBe(200)
    const afterRead = await storedNotification(notification.id)
    expect(afterRead.isRead).toBe(true)
    expect(Number.isNaN(Date.parse(afterRead.readAt))).toBe(false)

    // Repeating the update does not move the time it was first read.
    await rest(config, 'PATCH', `/notifications/${notification.id}`, { body: { isRead: true }, token: member.token })
    expect((await storedNotification(notification.id)).readAt).toBe(afterRead.readAt)

    const unread = await rest(config, 'PATCH', `/notifications/${notification.id}`, {
      body: { isRead: false },
      token: member.token,
    })
    expect(unread.status).toBe(200)
    const afterUnread = await storedNotification(notification.id)
    expect(afterUnread.isRead).toBe(false)
    expect(afterUnread.readAt ?? null).toBeNull()

    // The endpoints store the same pair of values.
    await rest(config, 'POST', `/notifications/${notification.id}/read`, { token: member.token })
    expect((await storedNotification(notification.id)).readAt).toBeTruthy()
    await rest(config, 'DELETE', `/notifications/${notification.id}/read`, { token: member.token })
    expect((await storedNotification(notification.id)).readAt ?? null).toBeNull()
  })

  test('a repeated POST to the read endpoint keeps the first readAt of a personal notification', async () => {
    const notification = await payload.create({
      collection: 'notifications',
      data: { message: message('x'), recipient: member.doc.id as number, title: 'Read twice' },
    })
    const first = await rest(config, 'POST', `/notifications/${notification.id}/read`, { token: member.token })
    const firstBody = first.json
    expect(firstBody.readAt).toBeTruthy()
    // Wait so that a newly written readAt would differ from the first one.
    await new Promise((resolve) => setTimeout(resolve, 20))
    const second = await rest(config, 'POST', `/notifications/${notification.id}/read`, { token: member.token })
    expect(second.json.readAt).toBe(firstBody.readAt)
    expect((await storedNotification(notification.id)).readAt).toBe(firstBody.readAt)
  })
})

// The help texts under Recipient and Channel are what an editor in the admin panel has to go on
// when composing a notification, so they must describe what the plugin does: an opt-out does
// not keep a notification out of the user's list, and a notification without a recipient is a
// broadcast.
describe('the admin descriptions of Recipient and Channel', () => {
  const description = (name: string) => {
    const field = payload.collections.notifications.config.fields.find(
      (candidate) => 'name' in candidate && candidate.name === name,
    ) as { admin?: { description?: unknown } } | undefined
    return String(field?.admin?.description)
  }

  test('Channel does not promise that only subscribers receive the notification', async () => {
    // The member opted out of `marketing` before this notification was sent
    const promotion = await payload.create({
      collection: 'notifications',
      data: { channel: 'marketing', message: message('Autumn sale'), recipient: member.doc.id as number, title: 'Promotion' },
    })
    const listed = await rest(config, 'GET', '/notifications?depth=0&limit=100', { token: member.token })
    expect(listed.json.docs.map((doc: any) => doc.id)).toContain(promotion.id)

    expect(description('channel')).not.toMatch(/only subscribers/i)
    expect(description('channel')).toMatch(/opt(ed)? out/i)
    expect(description('channel')).toMatch(/inbox/i)
  })

  test('Recipient says that leaving it empty makes a broadcast', async () => {
    const withoutRecipient = await payload.create({
      collection: 'notifications',
      data: { message: message('No recipient'), title: 'Without recipient' },
    })
    expect(withoutRecipient.audience).toBe('broadcast')

    expect(description('recipient')).not.toMatch(/custom recipient fields/i)
    expect(description('recipient')).toMatch(/broadcast/i)
  })
})
