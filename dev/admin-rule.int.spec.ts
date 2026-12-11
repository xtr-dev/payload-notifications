import type { Payload } from 'payload'

import { lexicalEditor } from '@payloadcms/richtext-lexical'
import { notificationsPlugin, unsubscribeFromChannel } from '@xtr-dev/payload-notifications'
import { buildConfig, getPayload } from 'payload'
import { afterAll, beforeAll, describe, expect, test, vi } from 'vitest'

import { createAndLogin, message, rest, testDatabase } from './helpers/testing.js'

const hostOnInit = vi.fn()

// A project that differs from the plugin's assumptions in two ways at once:
// it defines no auth collection, so Payload adds its default `users`
// collection after the plugin has run, and that collection has no `role`
// field, so the project tells the plugin who an admin is with `isAdmin`. The
// rule is asynchronous on purpose, as one that queries the database would be.
const config = buildConfig({
  collections: [],
  db: await testDatabase('admin-rule'),
  editor: lexicalEditor(),
  onInit: hostOnInit,
  plugins: [
    notificationsPlugin({
      channels: [{ id: 'general', name: 'General' }],
      collectionOverrides: {
        notifications: (collection) => ({
          ...collection,
          fields: [...collection.fields, { name: 'priority', type: 'text' }],
        }),
      },
      isAdmin: ({ req }) => Promise.resolve(Boolean(req.user?.email?.endsWith('@staff.example'))),
      webPush: {
        enabled: true,
        vapidPrivateKey: 'test-private-key',
        vapidPublicKey: 'test-public-key',
        vapidSubject: 'mailto:test@example.com',
      },
    }),
  ],
  secret: 'admin-rule-int-spec-secret',
  typescript: { autoGenerate: false },
})

let payload: Payload
let counter = 0
const signIn = (kind: 'member' | 'staff') =>
  createAndLogin(payload, 'users', { email: `${kind}-${Date.now()}-${counter++}@${kind}.example` })

const stored = (id: number | string) =>
  payload.findByID({ id, collection: 'notifications', depth: 0 }) as Promise<Record<string, any>>

beforeAll(async () => {
  payload = await getPayload({ config })
})

afterAll(async () => {
  await payload.db.destroy?.()
})

describe('the isAdmin option', () => {
  test('lets the host\'s admins create, read, update every field of, and delete notifications over REST', async () => {
    const staff = await signIn('staff')
    const member = await signIn('member')

    const created = await rest(config, 'POST', '/notifications', {
      body: { message: message('x'), priority: 'low', recipient: member.doc.id, title: 'Original' },
      token: staff.token,
    })
    expect(created.status).toBe(201)
    const id = created.json.doc.id

    expect((await rest(config, 'GET', `/notifications/${id}`, { token: staff.token })).status).toBe(200)

    // Fields outside the read state are guarded by a field-level rule that
    // is applied after the host's override. With a hard-coded role check the
    // request below returns 200 and changes nothing.
    const updated = await rest(config, 'PATCH', `/notifications/${id}`, {
      body: { priority: 'high', title: 'Changed by staff' },
      token: staff.token,
    })
    expect(updated.status).toBe(200)
    expect(await stored(id)).toMatchObject({ priority: 'high', title: 'Changed by staff' })

    expect((await rest(config, 'DELETE', `/notifications/${id}`, { token: staff.token })).status).toBe(200)
  })

  test('leaves everyone else an ordinary recipient', async () => {
    const member = await signIn('member')
    const other = await signIn('member')
    const mine = await payload.create({
      collection: 'notifications',
      data: { message: message('x'), recipient: member.doc.id as number, title: 'Mine' },
    })
    const theirs = await payload.create({
      collection: 'notifications',
      data: { message: message('x'), recipient: other.doc.id as number, title: 'Theirs' },
    })

    const created = await rest(config, 'POST', '/notifications', {
      body: { message: message('x'), title: 'From a member' },
      token: member.token,
    })
    expect(created.status).toBe(403)
    expect((await rest(config, 'GET', `/notifications/${theirs.id}`, { token: member.token })).status).toBe(404)
    expect((await rest(config, 'DELETE', `/notifications/${mine.id}`, { token: member.token })).status).toBe(403)

    const updated = await rest(config, 'PATCH', `/notifications/${mine.id}`, {
      body: { isRead: true, title: 'Changed by member' },
      token: member.token,
    })
    expect(updated.status).toBe(200)
    expect(await stored(mine.id)).toMatchObject({ isRead: true, title: 'Mine' })
  })

  test("applies to the other collections: an admin reads every user's rows, a member only their own", async () => {
    const staff = await signIn('staff')
    const member = await signIn('member')
    const other = await signIn('member')
    await unsubscribeFromChannel({ channel: 'general', payload, user: other.doc.id })

    const asStaff = await rest(config, 'GET', '/channel-subscriptions?depth=0', { token: staff.token })
    expect(asStaff.json.docs.map((doc: any) => String(doc.user))).toContain(String(other.doc.id))
    const asMember = await rest(config, 'GET', '/channel-subscriptions?depth=0', { token: member.token })
    expect(asMember.json.docs).toEqual([])

    // An admin may write a row for another user; a member's row is always their own.
    const byStaff = await rest(config, 'POST', '/push-subscriptions', {
      body: { auth: 'a', endpoint: 'https://push.example/by-staff', p256dh: 'p', user: other.doc.id },
      token: staff.token,
    })
    expect(byStaff.status).toBe(201)
    const byMember = await rest(config, 'POST', '/push-subscriptions?depth=0', {
      body: { auth: 'a', endpoint: 'https://push.example/by-member', p256dh: 'p', user: other.doc.id },
      token: member.token,
    })
    expect(byMember.status).toBe(201)
    expect(String(byMember.json.doc.user)).toBe(String(member.doc.id))
  })
})

describe("clean-up on user deletion with Payload's default users collection", () => {
  test('the host\'s own onInit still runs', () => {
    expect(hostOnInit).toHaveBeenCalledTimes(1)
  })

  test("deleting a user through Payload removes that user's notification data and nobody else's", async () => {
    const leaving = await signIn('member')
    const staying = await signIn('member')
    const broadcast = await payload.create({
      collection: 'notifications',
      data: { message: message('x'), title: 'Broadcast' },
    })
    for (const user of [leaving, staying]) {
      await payload.create({
        collection: 'notifications',
        data: { message: message('x'), recipient: user.doc.id as number, title: 'Personal' },
      })
      await payload.create({
        collection: 'notification-reads',
        data: { notification: broadcast.id, readAt: new Date().toISOString(), user: user.doc.id as number },
      })
      await payload.create({
        collection: 'push-subscriptions',
        data: { auth: 'a', endpoint: `https://push.example/cleanup-${user.doc.id}`, p256dh: 'p', user: user.doc.id as number },
      })
      await unsubscribeFromChannel({ channel: 'general', payload, user: user.doc.id })
    }

    await payload.delete({ id: leaving.doc.id, collection: 'users' })

    const owned: Array<[string, string]> = [
      ['notifications', 'recipient'],
      ['notification-reads', 'user'],
      ['push-subscriptions', 'user'],
      ['channel-subscriptions', 'user'],
    ]
    for (const [collection, field] of owned) {
      const count = (id: number | string) =>
        payload.count({ collection: collection as 'notifications', where: { [field]: { equals: id } } })
      expect((await count(leaving.doc.id)).totalDocs, `${collection} of the deleted user`).toBe(0)
      expect((await count(staying.doc.id)).totalDocs, `${collection} of the other user`).toBe(1)
    }
    // No personal notification was left behind without its recipient.
    const orphans = await payload.count({
      collection: 'notifications',
      where: { and: [{ audience: { equals: 'user' } }, { recipient: { exists: false } }] },
    })
    expect(orphans.totalDocs).toBe(0)
  })
})
