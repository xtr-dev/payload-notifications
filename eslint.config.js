// @ts-check

import payloadEsLintConfig from '@payloadcms/eslint-config'

export const defaultESLintIgnores = [
  '**/.temp',
  '**/.*', // ignore all dotfiles
  '**/.git',
  '**/.hg',
  '**/.pnp.*',
  '**/.svn',
  '**/playwright.config.ts',
  '**/vitest.config.js',
  '**/tsconfig.tsbuildinfo',
  '**/README.md',
  '**/eslint.config.js',
  '**/payload-types.ts',
  '**/dist/',
  '**/.yarn/',
  '**/build/',
  '**/node_modules/',
  '**/temp/',
]

export default [
  // Next.js writes the dev app's compiled bundles to dev/.next. Linting those
  // generated files makes `pnpm lint` run for minutes, so the directory is
  // excluded wherever it appears. An object with only `ignores` applies globally.
  { ignores: ['**/.next/'] },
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
