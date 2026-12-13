import path from 'path'
import { loadEnv } from 'payload/node'
import { fileURLToPath } from 'url'
import tsconfigPaths from 'vite-tsconfig-paths'
import { defineConfig } from 'vitest/config'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

export default defineConfig(() => {
  loadEnv(path.resolve(dirname, './dev'))

  return {
    plugins: [
      tsconfigPaths({
        ignoreConfigErrors: true,
      }),
    ],
    test: {
      // vitest 5 clears every mock's recorded calls before each test by default. These
      // suites start Payload once in beforeAll and assert afterwards on what was called
      // during that start, so the calls have to survive until the test reads them.
      clearMocks: false,
      environment: 'node',
      hookTimeout: 30_000,
      // src/**/*.spec.ts are the unit tests selected by `pnpm test:unit`
      // (`vitest run src`); without them in include the positional filter
      // finds no files and the script exits 1.
      include: ['dev/int.spec.ts', 'dev/*.int.spec.ts', 'src/**/*.spec.ts'],
      testTimeout: 30_000,
    },
  }
})
