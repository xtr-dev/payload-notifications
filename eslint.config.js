// @ts-check

import payloadEsLintConfig from '@payloadcms/eslint-config'

export default [
  // Next.js writes the dev app's compiled bundles to dev/.next. Linting those
  // generated files makes `pnpm lint` run for minutes, so the directory is
  // excluded wherever it appears. dist/ is the package's build output; without
  // the exclusion `pnpm lint` fails after `pnpm build`, because the compiled
  // files belong to no tsconfig. The scripts of the upgrade test are in no
  // tsconfig either: they run inside a host application that the test installs.
  // An object with only `ignores` applies globally.
  { ignores: ['**/.next/', 'dist/', 'upgrade-test/'] },
  ...payloadEsLintConfig,
  {
    rules: {
      'no-restricted-exports': 'off',
      // Deprecated upstream (jsx-a11y no longer recommends it): screen readers announce
      // emoji natively. It only flags decorative emoji in the dev app's demo pages.
      'jsx-a11y/accessible-emoji': 'off',
    },
  },
  {
    languageOptions: {
      parserOptions: {
        sourceType: 'module',
        ecmaVersion: 'latest',
        projectService: {
          maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 40,
          allowDefaultProject: ['scripts/*.ts', 'scripts/*.mjs', '*.js', '*.mjs', '*.spec.ts', 'src/*.spec.ts', 'src/*/*.spec.ts', '*.d.ts'],
        },
        // projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
]
