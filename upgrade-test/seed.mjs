// Runs with the old version installed: stores personal notifications and broadcasts, read
// and unread, read receipts, channel choices and push subscriptions, and records them as
// the old version reads them.
import { subscribeToChannel, unsubscribeFromChannel } from '@xtr-dev/payload-notifications'

import { snapshotOf } from './shared.mjs'

export const COLLECTIONS = ['notifications', 'notification-reads', 'channel-subscriptions', 'push-subscriptions']

/** A rich text value with one paragraph, as the Lexical editor stores it. */
export const textMessage = (text) => ({
  root: {
    type: 'root',
    children: [{ type: 'paragraph', children: [{ type: 'text', detail: 0, format: 0, mode: 'normal', style: '', text, version: 1 }], direction: 'ltr', format: '', indent: 0, textFormat: 0, version: 1 }],
    direction: 'ltr',
    format: '',
    indent: 0,
    version: 1,
  },
})

/** The notifications a user sees, with the read state that applies to that user. */
export const inboxOf = async (payload, user) =>
  (await payload.find({ collection: 'notifications', depth: 0, limit: 100, overrideAccess: false, sort: 'createdAt', user: { ...user, collection: 'users' } })).docs.map(
    ({ id, isRead, title }) => ({ id, isRead: Boolean(isRead), title }),
  )

export default async ({ payload, state }) => {
  const user = (email, role) => payload.create({ collection: 'users', data: { email, password: 'upgrade-test-password', role } })
  const admin = await user('admin@example.com', 'admin')
  const anna = await user('anna@example.com', 'user')
  const ben = await user('ben@example.com', 'user')
  const notify = (data) => payload.create({ collection: 'notifications', data })

  // Personal notifications: unread with a channel and the host's fields, read, and one
  // without a channel. One that only admins see (audience `user`, no recipient).
  await notify({ title: 'Your order shipped', archived: false, channel: 'orders', link: '/orders/1', message: textMessage('Order 1 is on its way.'), recipient: anna.id })
  const readOne = await notify({ title: 'Welcome', message: textMessage('Good to have you.'), recipient: anna.id })
  await payload.update({ id: readOne.id, collection: 'notifications', data: { isRead: true, readAt: '2026-06-01T10:00:00.000Z' } })
  await notify({ title: 'Password changed', archived: true, message: textMessage('Your password was changed.'), recipient: ben.id })
  await notify({ title: 'For admins', audience: 'user', message: textMessage('Only admins see this.') })
  // Broadcasts: one that Anna has read and Ben has not, and one in a channel.
  const maintenance = await notify({ title: 'Maintenance tonight', channel: 'general', message: textMessage('The site is down from 23:00.') })
  await notify({ title: 'Winter sale', channel: 'marketing', message: textMessage('Everything is cheaper.') })
  await payload.create({ collection: 'notification-reads', data: { notification: maintenance.id, readAt: '2026-06-02T08:30:00.000Z', user: anna.id } })

  // Channel choices: Anna opted out of marketing, Ben opted out of orders and back in.
  await unsubscribeFromChannel({ channel: 'marketing', payload, user: anna })
  await unsubscribeFromChannel({ channel: 'orders', payload, user: ben })
  await subscribeToChannel({ channel: 'orders', payload, user: ben })

  // Push subscriptions: an active one with channels and a user agent, and an inactive one.
  await payload.create({
    collection: 'push-subscriptions',
    data: { auth: 'c2VjcmV0LWF1dGgtMQ', channels: ['general', 'orders'], endpoint: 'https://push.example.com/send/anna-phone', p256dh: 'BPublicKeyOfAnnaPhone', user: anna.id, userAgent: 'Mozilla/5.0 (Android 16)' },
  })
  await payload.create({
    collection: 'push-subscriptions',
    data: { auth: 'c2VjcmV0LWF1dGgtMg', endpoint: 'https://push.example.com/send/ben-laptop', isActive: false, p256dh: 'BPublicKeyOfBenLaptop', user: ben.id },
  })

  state.snapshot = await snapshotOf(payload, COLLECTIONS)
  state.users = { admin, anna, ben }
  state.inbox = { admin: await inboxOf(payload, admin), anna: await inboxOf(payload, anna), ben: await inboxOf(payload, ben) }
  console.log(`Seeded ${COLLECTIONS.map((collection) => `${state.snapshot[collection].length} ${collection}`).join(', ')}`)
}
