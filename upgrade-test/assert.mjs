// Runs with the build installed, on the database the old version filled. It runs twice;
// the second time (`run` is 2) it only reads.
import assert from 'node:assert/strict'

import { listChannelSubscriptions, setChannelSubscription } from '@xtr-dev/payload-notifications'

import { COLLECTIONS, inboxOf, textMessage } from './seed.mjs'
import { assertSnapshotUnchanged } from './shared.mjs'

/** The channel ids a user is subscribed to. */
const subscribedChannels = async (payload, user) =>
  (await listChannelSubscriptions({ payload, user })).filter((channel) => channel.subscribed).map((channel) => channel.id).sort()

export default async ({ payload, run, state }) => {
  const { admin, anna, ben } = state.users
  if (run !== 1) {
    assert.deepEqual(await inboxOf(payload, anna), state.inbox.anna)
    assert.deepEqual(await subscribedChannels(payload, anna), ['general', 'marketing', 'orders'])
    // Push subscriptions were not written to since the seed.
    await assertSnapshotUnchanged(payload, { 'push-subscriptions': state.snapshot['push-subscriptions'] })
    return
  }
  // Every document of the old version reads as that version read it, and every user sees
  // the same notifications with the same read state as before the upgrade.
  const count = await assertSnapshotUnchanged(payload, state.snapshot)
  assert.equal(count, COLLECTIONS.reduce((total, collection) => total + state.snapshot[collection].length, 0))
  console.log(`${count} documents of the old version read the same with the build`)
  for (const [name, user] of Object.entries({ admin, anna, ben })) {
    assert.deepEqual(await inboxOf(payload, user), state.inbox[name], `the inbox of ${name}`)
  }
  assert.deepEqual(state.inbox.anna.map((entry) => [entry.title, entry.isRead]), [
    ['Your order shipped', false], ['Welcome', true], ['Maintenance tonight', true], ['Winter sale', false],
  ])
  assert.deepEqual(await subscribedChannels(payload, anna), ['general', 'orders'])
  assert.deepEqual(await subscribedChannels(payload, ben), ['general', 'marketing', 'orders'])

  // Writes of each kind on the old data: a personal notification becomes read, a broadcast
  // gets a read receipt from the user who had none, a channel choice is reversed.
  const shipped = state.snapshot.notifications.find((candidate) => candidate.title === 'Your order shipped')
  const nowRead = await payload.update({ id: shipped.id, collection: 'notifications', data: { isRead: true } })
  assert.equal(nowRead.isRead, true)
  assert.ok(nowRead.readAt, 'readAt is set when a notification becomes read')
  const maintenance = state.snapshot.notifications.find((candidate) => candidate.title === 'Maintenance tonight')
  await payload.create({ collection: 'notification-reads', data: { notification: maintenance.id, user: ben.id } })
  assert.equal((await inboxOf(payload, ben)).find((entry) => entry.id === maintenance.id).isRead, true)
  assert.equal((await setChannelSubscription({ channel: 'marketing', payload, subscribed: true, user: anna })).subscribed, true)

  // New documents in each collection, and deletes.
  const created = await payload.create({ collection: 'notifications', data: { title: 'After the upgrade', channel: 'orders', link: '/orders/2', message: textMessage('Sent by the build.'), recipient: anna.id } })
  assert.equal(created.audience, 'user')
  const subscription = await payload.create({ collection: 'push-subscriptions', data: { auth: 'c2VjcmV0LWF1dGgtMw', endpoint: 'https://push.example.com/send/anna-laptop', p256dh: 'BPublicKeyOfAnnaLaptop', user: anna.id } })
  await payload.delete({ id: subscription.id, collection: 'push-subscriptions' })
  const sale = state.snapshot.notifications.find((candidate) => candidate.title === 'Winter sale')
  await payload.delete({ id: sale.id, collection: 'notifications' })
  state.inbox.anna = await inboxOf(payload, anna)
  assert.deepEqual(state.inbox.anna.map((entry) => [entry.title, entry.isRead]), [
    ['Your order shipped', true], ['Welcome', true], ['Maintenance tonight', true], ['After the upgrade', false],
  ])
}
