import type {
  CollectionAfterOperationHook,
  CollectionBeforeChangeHook,
  CollectionBeforeValidateHook,
  Endpoint,
  PayloadRequest,
} from 'payload'

import { ValidationError } from 'payload'

import { NOT_A_USERS_USER, recipientUserId } from '../access.js'
import { NOTIFICATION_READS_SLUG } from './notification-reads.js'

/** Who can see a notification: its recipient only, or every user. */
export type NotificationAudience = 'broadcast' | 'user'

const relationId = (value: unknown): null | number | string => {
  if (value === null || value === undefined) { return null }
  if (typeof value === 'object' && 'id' in value) { return (value as { id: number | string }).id }
  return value as number | string
}

/**
 * Sets `audience` on create when the caller left it out: a notification with
 * a recipient is personal (`user`), one without is a `broadcast`. This keeps
 * `payload.create({ data: { title, message } })` creating a broadcast as it
 * did before the field existed. The audience is never derived on update, so a
 * personal notification whose recipient was later removed (for example
 * because the user was deleted) stays personal and hidden from other users.
 *
 * A broadcast with a recipient is rejected because it is ambiguous.
 */
export const deriveAudience: CollectionBeforeValidateHook = ({ data, operation, originalDoc, req }) => {
  if (!data) { return data }

  const recipient = relationId('recipient' in data ? data.recipient : originalDoc?.recipient)
  if (operation === 'create' && !data.audience) {
    data.audience = recipient === null ? 'broadcast' : 'user'
  }

  const audience = data.audience ?? originalDoc?.audience
  if (audience === 'broadcast' && recipient !== null) {
    throw new ValidationError({
      collection: 'notifications',
      errors: [{ message: 'A broadcast cannot have a recipient.', path: 'recipient' }],
      req,
    })
  }
  return data
}

/**
 * Keeps `readAt` consistent with `isRead` whenever a write sets `isRead`, so
 * a plain update (`PATCH { isRead: true }`, the admin panel checkbox, the
 * Local API) stores the same pair of values as the `/:id/read` endpoints:
 * a read notification has a `readAt`, an unread one has none.
 *
 * A `readAt` sent together with `isRead: true` is kept, and so is the stored
 * `readAt` of a notification that is already read, so repeating the update
 * does not move the time it was first read. A write that leaves `isRead` out
 * is not touched.
 */
export const keepReadAtInStep: CollectionBeforeChangeHook = ({ data, originalDoc }) => {
  if (!data) { return data }
  if (data.isRead === true) {
    const alreadyRead = Boolean(originalDoc?.isRead && originalDoc?.readAt)
    if (!data.readAt && !alreadyRead) {
      data.readAt = new Date().toISOString()
    }
  } else if (data.isRead === false) {
    data.readAt = null
  }
  return data
}

/**
 * Replaces isRead/readAt on broadcasts with the requesting user's own read
 * state from notification-reads, so `find`/`findByID` (REST, GraphQL and the
 * local API with a `user`) answer "has this user read it" instead of returning
 * the single flag stored on the shared broadcast row. Requests without a user
 * see the stored values. One receipt query is made per operation, not per doc.
 *
 * Because the values are computed after the query, `where: { isRead: ... }`
 * still filters broadcasts on the stored flag; query notification-reads to
 * filter broadcasts by a user's read state.
 */
export const applyBroadcastReadState: CollectionAfterOperationHook = async ({ operation, req, result }) => {
  if (operation !== 'find' && operation !== 'findByID') { return result }
  // Receipts belong to `users` documents. For anyone else (nobody signed in,
  // or an admin from another auth collection) the stored values are returned.
  const userId = recipientUserId(req)
  if (userId === null || !result) { return result }

  const docs: any[] = operation === 'find' ? ((result as any).docs ?? []) : [result]
  const broadcasts = docs.filter((doc) => doc && doc.audience === 'broadcast' && doc.id !== undefined)
  if (broadcasts.length === 0) { return result }

  const { docs: receipts } = await req.payload.find({
    collection: NOTIFICATION_READS_SLUG,
    depth: 0,
    pagination: false,
    req,
    where: {
      and: [
        { user: { equals: userId } },
        { notification: { in: broadcasts.map((doc) => doc.id) } },
      ],
    },
  })
  const readAtByNotification = new Map<string, string>()
  for (const receipt of receipts as any[]) {
    readAtByNotification.set(String(relationId(receipt.notification)), receipt.readAt)
  }

  for (const doc of broadcasts) {
    const readAt = readAtByNotification.get(String(doc.id))
    doc.isRead = readAt !== undefined
    doc.readAt = readAt ?? null
  }
  return result
}

/**
 * Marks a notification read (`read: true`) or unread for the requesting user.
 * Personal notifications store this on the notification itself; broadcasts
 * store it as a notification-reads receipt for this user only.
 */
async function setReadState(req: PayloadRequest, read: boolean): Promise<Response> {
  if (!req.user) {
    return Response.json({ error: 'Authentication required' }, { status: 401 })
  }
  // Read state is stored per `users` document. A user of another auth
  // collection has none, and their id must not be used as if it were a
  // `users` id, so the request is refused whatever the user may read.
  const userId = recipientUserId(req)
  if (userId === null) {
    return Response.json(NOT_A_USERS_USER, { status: 403 })
  }
  const id = req.routeParams?.id as number | string | undefined
  if (id === undefined) {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }

  // Read with the user's own access, so a notification they cannot see is a 404.
  const notification: any = await req.payload.findByID({
    id,
    collection: 'notifications',
    depth: 0,
    disableErrors: true,
    overrideAccess: false,
    req,
  })
  if (!notification) {
    return Response.json({ error: 'Not found' }, { status: 404 })
  }

  if (notification.audience === 'broadcast') {
    const existing = await req.payload.find({
      collection: NOTIFICATION_READS_SLUG,
      depth: 0,
      limit: 1,
      req,
      where: {
        and: [
          { user: { equals: userId } },
          { notification: { equals: notification.id } },
        ],
      },
    })
    const receipt: any = existing.docs[0]
    if (read && !receipt) {
      const created: any = await req.payload.create({
        collection: NOTIFICATION_READS_SLUG,
        // The cast is for hosts' generated types, which narrow `user` to the
        // id type of their own database adapter.
        data: { notification: notification.id, readAt: new Date().toISOString(), user: userId as number },
        req,
      })
      return Response.json({ id: notification.id, isRead: true, readAt: created.readAt })
    }
    if (!read && receipt) {
      await req.payload.delete({ id: receipt.id, collection: NOTIFICATION_READS_SLUG, req })
    }
    return Response.json({
      id: notification.id,
      isRead: read,
      readAt: read ? receipt.readAt : null,
    })
  }

  // A personal notification's read flag belongs to its recipient, so even an
  // admin cannot mark someone else's notification read through this endpoint.
  if (String(relationId(notification.recipient)) !== String(userId)) {
    return Response.json({ error: 'Only the recipient can change the read state' }, { status: 403 })
  }
  const updated: any = await req.payload.update({
    id: notification.id,
    collection: 'notifications',
    // Only isRead is written: keepReadAtInStep sets readAt the first time the
    // notification is read and keeps it on a repeated request, so the stored
    // time stays the moment it was first read, as it does for a broadcast.
    data: { isRead: read },
    depth: 0,
    req,
  })
  return Response.json({ id: updated.id, isRead: updated.isRead, readAt: updated.readAt ?? null })
}

/**
 * `POST /api/notifications/:id/read` marks a notification read for the
 * signed-in user; `DELETE` on the same path marks it unread. Works for both
 * personal notifications and broadcasts.
 */
export const markNotificationReadEndpoints: Endpoint[] = [
  { handler: (req) => setReadState(req, true), method: 'post', path: '/:id/read' },
  { handler: (req) => setReadState(req, false), method: 'delete', path: '/:id/read' },
]
