import tseslint from 'typescript-eslint';

// `tseslint.configs.recommended` is a flat-config array (base parser, ESLint's
// recommended overrides, then the TypeScript rules); merge them into one entry
// so the TypeScript file matcher can own all of it.
const recommendedRules = Object.assign(
  {},
  ...tseslint.configs.recommended.map((entry) => entry.rules ?? {}),
);

export default [
  {
    ignores: [
      'dist/**',
      'node_modules/**',
      '.pytest-tmp-*/**',
      '.pytest-basetemp/**',
      '.test-tmp/**',
      'var/**',
      'services/**/pytest-cache-files-*/**',
    ],
  },
  // SC-10: the previous config only declared a matcher for **/*.mjs, so `eslint .`
  // linted no TypeScript at all while `pnpm lint` reported success. TypeScript
  // syntax coverage now comes from typescript-eslint's parser plus its
  // non-type-checked recommended rules (type-aware rules would need project
  // service and make `pnpm lint` several times slower; tsc already owns types).
  {
    files: ['**/*.mjs'],
    rules: {},
  },
  {
    // `.mts` covers the two `scripts/*.d.mts` declaration files, which would
    // otherwise be the only TypeScript in the repo that ESLint never sees.
    files: ['**/*.ts', '**/*.mts'],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      ...recommendedRules,
      // Unused parameters are common in adapter/callback shapes; ignore those
      // that the author marked with a leading underscore, and report the rest.
      '@typescript-eslint/no-unused-vars': [
        'error',
        {
          args: 'after-used',
          argsIgnorePattern: '^_',
          varsIgnorePattern: '^_',
          caughtErrors: 'none',
          ignoreRestSiblings: true,
        },
      ],
    },
  },
];
