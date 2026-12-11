import type { PayloadRequest } from 'payload'

import { describe, expect, test, vi } from 'vitest'

import { deleteDependents } from './deleteDependents.js'

const requestWhoseDeleteReturns = (errors: Array<{ id: number; message: string }>) => {
  const deleteMany = vi.fn().mockResolvedValue({ docs: [], errors })
  return { deleteMany, req: { payload: { delete: deleteMany } } as unknown as PayloadRequest }
}

describe('deleteDependents', () => {
  test('deletes by the relationship field, on the request of the delete in progress', async () => {
    const { deleteMany, req } = requestWhoseDeleteReturns([])

    await deleteDependents({ id: 7, collection: 'notification-reads', field: 'notification', req })

    expect(deleteMany).toHaveBeenCalledWith({
      collection: 'notification-reads',
      depth: 0,
      req,
      where: { notification: { equals: 7 } },
    })
  })

  test('throws when a dependent could not be deleted, so the parent is not deleted either', async () => {
    const { req } = requestWhoseDeleteReturns([{ id: 3, message: 'hook refused' }])

    await expect(
      deleteDependents({ id: 7, collection: 'notification-reads', field: 'notification', req }),
    ).rejects.toThrow('could not delete 1 "notification-reads" document(s) that belong to 7: hook refused')
  })
})
