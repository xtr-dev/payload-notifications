import type { Payload } from 'payload'

import { afterEach, describe, expect, test, vi } from 'vitest'

import { subscriptionReceivesChannel, WebPushManager } from './webPush.js'

describe('subscriptionReceivesChannel', () => {
  test.each([
    ['is missing', {}],
    ['is undefined', { channels: undefined }],
    ['is null', { channels: null }],
    ['is empty', { channels: [] }],
  ])('a subscription whose channels %s receives every channel', (_case, subscription) => {
    expect(subscriptionReceivesChannel(subscription, 'orders')).toBe(true)
    expect(subscriptionReceivesChannel(subscription, 'marketing')).toBe(true)
  })

  test('a subscription that lists channels receives only those', () => {
    const subscription = { channels: ['orders', 'general'] }
    expect(subscriptionReceivesChannel(subscription, 'orders')).toBe(true)
    expect(subscriptionReceivesChannel(subscription, 'general')).toBe(true)
    expect(subscriptionReceivesChannel(subscription, 'marketing')).toBe(false)
  })

  test('a push without a channel goes to every subscription', () => {
    expect(subscriptionReceivesChannel({ channels: ['orders'] }, undefined)).toBe(true)
    expect(subscriptionReceivesChannel({ channels: ['orders'] }, null)).toBe(true)
    expect(subscriptionReceivesChannel({}, undefined)).toBe(true)
  })

  test("a channel that happens to be called 'all' is a channel like any other", () => {
    expect(subscriptionReceivesChannel({ channels: ['all'] }, 'orders')).toBe(false)
    expect(subscriptionReceivesChannel({ channels: ['all'] }, 'all')).toBe(true)
  })
})

describe('WebPushManager.sendToRecipient channel filter', () => {
  afterEach(() => {
    vi.restoreAllMocks()
  })

  const config = {
    enabled: true,
    vapidPrivateKey: 'private-key',
    vapidPublicKey: 'public-key',
    vapidSubject: 'mailto:test@example.com',
  }

  const device = (name: string, channels?: null | string[]) => ({
    id: name,
    auth: 'a',
    channels,
    endpoint: `https://push.example/${name}`,
    p256dh: 'p',
  })

  // What each adapter can hand back for one recipient: no `channels` key or
  // null (a document written before the field existed, or by hand), an empty
  // array (how a browser subscribed to everything is stored) and real lists.
  const devices = [
    device('unset'),
    device('null', null),
    device('empty', []),
    device('orders', ['orders']),
    device('general-orders', ['general', 'orders']),
  ]

  const setup = () => {
    const sentTo: string[] = []
    vi.spyOn(WebPushManager.prototype, 'sendNotification').mockImplementation((subscription) => {
      sentTo.push(subscription.endpoint.replace('https://push.example/', ''))
      return Promise.resolve({} as never)
    })
    // No channel-subscriptions collection is registered on this stand-in, so
    // the per-user opt-out check passes and only the device filter is tested.
    const find = vi.fn((_args: Record<string, unknown>) => Promise.resolve({ docs: devices }))
    const manager = new WebPushManager(config, { collections: {}, find } as unknown as Payload)
    return { find, manager, sentTo }
  }

  test('sends to devices that list the channel and to devices without channels', async () => {
    const { manager, sentTo } = setup()
    await manager.sendToRecipient(1, 'Title', 'Body', { channel: 'general' })
    expect(sentTo.sort()).toEqual(['empty', 'general-orders', 'null', 'unset'])
  })

  test('sends to every device when the push has no channel', async () => {
    const { manager, sentTo } = setup()
    await manager.sendToRecipient(1, 'Title', 'Body')
    expect(sentTo).toHaveLength(devices.length)
  })

  test('asks the database for all of the recipient\'s active devices and does not filter on channels there', async () => {
    const { find, manager } = setup()
    await manager.sendToRecipient(1, 'Title', 'Body', { channel: 'general' })

    expect(find).toHaveBeenCalledOnce()
    const query = find.mock.calls[0][0]
    expect(query.pagination).toBe(false)
    expect(query.where).toEqual({
      and: [{ isActive: { equals: true } }, { user: { equals: 1 } }],
    })
  })
})
