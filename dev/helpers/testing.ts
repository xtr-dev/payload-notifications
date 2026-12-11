import type { DatabaseAdapterObj, Payload, SanitizedConfig } from 'payload'

import { sqliteAdapter } from '@payloadcms/db-sqlite'
import { rm } from 'fs/promises'
import { handleEndpoints } from 'payload'

/**
 * Loads a database adapter that is not a devDependency of this repo. The
 * specifier is passed as a variable so that TypeScript and vite do not try to
 * resolve a package that is only present when someone installed it to run
 * the suite on that database.
 */
const optionalAdapter = async (packageName: string): Promise<Record<string, any>> => {
  try {
    return await import(/* @vite-ignore */ packageName)
  } catch (error) {
    throw new Error(
      `TEST_DATABASE_URL needs ${packageName}, which is not installed. Add it without committing it: pnpm add -D ${packageName}@<the installed payload version>`,
      { cause: error },
    )
  }
}

/**
 * A database for one integration spec file, empty at the start of each run.
 * Every spec file that boots its own Payload config gets its own database,
 * because vitest runs spec files in parallel and two Payload instances
 * pushing different schemas into one database would corrupt each other.
 *
 * The default is a SQLite file per spec, which is what CI runs. Setting
 * `TEST_DATABASE_URL` to a `postgres://` or `mongodb://` URL runs the same
 * specs on that server instead, in a database named after the URL's database
 * plus the spec name. Query behaviour differs per adapter (Postgres stores
 * select options as enums, MongoDB distinguishes a missing field from an
 * empty array), so a query that passes on SQLite is not proof for the others.
 *
 * `sqliteTransactions` turns transactions on for the SQLite file. The SQLite
 * adapter runs without them unless `transactionOptions` is set, while
 * Postgres and a MongoDB replica set always have them, so a spec that tests
 * what a rolled-back operation leaves behind has to ask for them here to
 * test the same thing on the database CI uses.
 */
export const testDatabase = async (
  name: string,
  { sqliteTransactions = false }: { sqliteTransactions?: boolean } = {},
): Promise<DatabaseAdapterObj> => {
  const serverUrl = process.env.TEST_DATABASE_URL
  if (!serverUrl) {
    const path = `./dev/int-test-${name}.db`
    await Promise.all([path, `${path}-wal`, `${path}-shm`].map((file) => rm(file, { force: true })))
    return sqliteAdapter({
      client: { url: `file:${path}` },
      ...(sqliteTransactions ? { transactionOptions: {} } : {}),
    })
  }

  const url = new URL(serverUrl)
  const baseName = url.pathname.replace(/^\//, '') || 'payload_notifications_test'
  url.pathname = `/${baseName}_${name.replace(/\W/g, '_')}`
  // Both adapters empty the database when they connect if this is set, which
  // gives the same clean start as deleting the SQLite file. It is only set
  // here, for a database name derived for the spec, never for the dev server.
  process.env.PAYLOAD_DROP_DATABASE = 'true'

  if (url.protocol === 'postgres:' || url.protocol === 'postgresql:') {
    const { postgresAdapter } = await optionalAdapter('@payloadcms/db-postgres')
    return postgresAdapter({ pool: { connectionString: url.toString() } })
  }
  if (url.protocol === 'mongodb:' || url.protocol === 'mongodb+srv:') {
    const { mongooseAdapter } = await optionalAdapter('@payloadcms/db-mongodb')
    // Index creation is awaited during init. Without it the indexes are still
    // being built when the first test writes, and on a replica set those
    // writes run in transactions that fail on the lock the index build holds.
    return mongooseAdapter({ ensureIndexes: true, url: url.toString() })
  }
  throw new Error(`TEST_DATABASE_URL must be a postgres:// or mongodb:// URL, got ${url.protocol}//`)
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
