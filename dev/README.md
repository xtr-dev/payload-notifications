# Development app

A Next.js + Payload app for working on `@xtr-dev/payload-notifications`. It uses SQLite (`dev.db` in the repo root, or `DATABASE_URI`) and seeds itself on start.

## Run

```bash
pnpm install
cp dev/.env.example dev/.env   # optional: VAPID keys and secret
pnpm dev
```

- Admin: http://localhost:3000/admin, sign in as `dev@payloadcms.com` / `test` (admin). A second user, `customer@example.com` / `test`, has the `customer` role.
- Push demo: http://localhost:3000/demo

The seed creates a few notifications on the `general`, `orders` and `products` channels.

## Web push

Generate keys with `npx web-push generate-vapid-keys` and set `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY` in `dev/.env`. The config enables `webPush` with `autoPush` and `notificationUrl`, so the default transformer's pushes link to the notification in the admin panel. The worker at `/sw.js` is served by `dev/app/sw.js/route.ts` from `serviceWorkerCode` in `src/exports/client.ts`, the same code the package publishes as `@xtr-dev/payload-notifications/sw.js`.

To try it, open `/demo`, enable notifications, then create a notification in the admin with the subscribed user as recipient.

## Tests

`pnpm test:int` runs the unit specs in `src/` and the integration specs `dev/int.spec.ts` and `dev/*.int.spec.ts`. Each integration spec gets a scratch SQLite database of its own (`dev/int-test-<spec>.db`), deleted at the start of the run.

### On Postgres or MongoDB

CI runs these specs on SQLite only. To run the same specs on another database, install its adapter in your checkout without committing it, and set `TEST_DATABASE_URL`:

```bash
pnpm add -D @payloadcms/db-postgres@3.94.2   # or @payloadcms/db-mongodb, same version as payload
docker run -d --rm -p 127.0.0.1:55432:5432 -e POSTGRES_PASSWORD=postgres postgres:16
TEST_DATABASE_URL=postgres://postgres:postgres@127.0.0.1:55432/notifications pnpm test:int
```

```bash
TEST_DATABASE_URL='mongodb://127.0.0.1:27017/notifications?replicaSet=rs0' pnpm test:int
```

Each spec uses a database of its own, named after the one in the URL plus the spec name (`notifications_dev`, `notifications_access`, ...), and **empties it when it connects**. Point the URL at a server you use for tests only. The suite has been run this way on Postgres 16 and on MongoDB 7 as a single-node replica set.

### Upgrade test

`pnpm test:upgrade` builds the plugin and runs the upgrade test that the xtr-dev plugins share. A host application gets the last published version of the plugin, which creates the schema and stores notifications, read receipts, channel choices and push subscriptions (`upgrade-test/seed.mjs`). The build then replaces that version, the schema is brought up to date, and `upgrade-test/assert.mjs` reads every document back, checks each user's inbox and writes to each collection.

```bash
pnpm test:upgrade                              # SQLite, with migrations and with schema push
pnpm test:upgrade --mode migrations            # one mode: migrations or push
DATABASE_ADAPTER=mongodb pnpm test:upgrade     # starts an in-memory replica set
DATABASE_ADAPTER=postgres pnpm test:upgrade    # starts a Postgres container with Docker
```

With `DATABASE_URI` the Postgres run uses that server and creates databases of its own on it, named `upgrade_test_…`. A failure names the phase it happened in. CI runs the test as the `Upgrade` jobs, one per database and mode. [The runner's README](https://github.com/xtr-dev/.github/blob/main/upgrade-test/README.md) describes the phases and the files in `upgrade-test/`.
