import type { CollectionSlug, PayloadRequest } from 'payload'

/**
 * Deletes the documents of `collection` whose `field` relationship points at
 * the document `id`, as part of deleting that document.
 *
 * It is meant to be called from a `beforeDelete` hook, not `afterDelete`. The
 * relationships it is used for are required, and the SQL adapters give every
 * relationship column a foreign key with ON DELETE SET NULL. Deleting the
 * parent row while a dependent row still exists therefore fails on the
 * column's NOT NULL constraint, on SQLite and on Postgres, before an
 * `afterDelete` hook gets to run. The dependents have to be gone first.
 *
 * `req` carries the transaction of the delete that is in progress, so on a
 * database with transactions the dependents come back if that delete fails.
 *
 * @throws when a dependent could not be deleted. A bulk `payload.delete`
 * reports such failures in `errors` instead of throwing. Ignoring them would
 * let the parent's delete go ahead, which leaves orphans on MongoDB, where
 * nothing else stops it.
 */
export const deleteDependents = async ({
  id,
  collection,
  field,
  req,
}: {
  collection: CollectionSlug
  field: string
  id: number | string
  req: PayloadRequest
}): Promise<void> => {
  const { errors } = await req.payload.delete({
    collection,
    depth: 0,
    req,
    where: { [field]: { equals: id } },
  })
  if (errors.length > 0) {
    throw new Error(
      `notifications plugin: could not delete ${errors.length} "${collection}" document(s) that belong to ${id}: ${errors.map((error) => error.message).join('; ')}`,
    )
  }
}

/**
 * Returns `hooks` with `hook` as its last entry, moved there if it was
 * already in the list.
 *
 * The clean-up hooks built on `deleteDependents` have to be the last
 * `beforeDelete` hook of their collection. A bulk `payload.delete` does not
 * roll back when one document fails: it lists the document in `errors` and
 * commits everything else, including what the hooks that ran before the
 * failure did for that document. A later hook that throws, for example one
 * of the host's that refuses the delete, would then leave the document in
 * place with its dependents already deleted. With the clean-up last, no
 * other hook runs between it and the delete itself.
 */
export const asLastHook = <T>(hooks: T[] | undefined, hook: T): T[] => [
  ...(hooks ?? []).filter((existing) => existing !== hook),
  hook,
]
