import type { DatabaseAdapterObj, Payload, SanitizedConfig } from 'payload'

import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { rm } from 'fs/promises'
import { handleEndpoints } from 'payload'

/**
 * A database for one integration spec file, empty at the start of each run.
 * Every spec file that boots its own Payload config gets its own SQLite file,
 * because vitest runs spec files in parallel and two Payload instances
 * pushing different schemas into one file would corrupt each other.
 */
export const testDatabase = async (name: string): Promise<DatabaseAdapterObj> => {
  const path = `./dev/int-test-${name}.db`
  await Promise.all([path, `${path}-wal`, `${path}-shm`].map((file) => rm(file, { force: true })))
  return sqliteAdapter({ client: { url: `file:${path}` } })
}

/** The smallest Lexical editor state with one paragraph of text. */
export const message = (text: string) => ({
  root: {
    type: 'root',
    children: [
      {
        type: 'paragraph',
        children: [{ type: 'text', text, version: 1 }],
        direction: 'ltr' as const,
        format: '' as const,
        indent: 0,
        version: 1,
      },
    ],
    direction: 'ltr' as const,
    format: '' as const,
    indent: 0,
    version: 1,
  },
})

/**
 * Sends a request through Payload's REST router, so authentication (the JWT
 * strategy, which is what sets `req.user.collection`), access control and the
 * plugin's endpoints all run as they do in a deployed app.
 */
export const rest = async (
  config: Promise<SanitizedConfig>,
  method: 'DELETE' | 'GET' | 'PATCH' | 'POST',
  path: string,
  { body, token }: { body?: unknown; token?: string } = {},
): Promise<{ json: any; status: number }> => {
  const response = await handleEndpoints({
    config,
    request: new Request(`http://localhost:3000/api${path}`, {
      body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        ...(token ? { Authorization: `JWT ${token}` } : {}),
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      method,
    }),
  })
  return { json: await response.json().catch(() => null), status: response.status }
}

/**
 * Creates a document in an auth collection and signs it in. `token` is a real
 * JWT for that collection.
 */
export const createAndLogin = async (
  payload: Payload,
  collection: string,
  data: Record<string, unknown> = {},
): Promise<{ doc: { id: number | string } & Record<string, any>; token: string }> => {
  const email = (data.email as string | undefined) ?? `${collection}-${Date.now()}-${Math.random().toString(36).slice(2)}@example.com`
  const doc = await payload.create({ collection: collection as 'users', data: { ...data, email, password: 'test' } as any })
  const { token } = await payload.login({ collection: collection as 'users', data: { email, password: 'test' } })
  return { doc: doc as any, token: token! }
}
