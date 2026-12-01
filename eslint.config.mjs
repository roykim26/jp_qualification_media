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
    files: ['**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      ecmaVersion: 2022,
      sourceType: 'module',
    },
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: {
      ...recommendedRules,
      // The codebase intentionally documents argument shapes for readability and
      // relies on tsc for unused-symbol checks.
      '@typescript-eslint/no-unused-vars': 'off',
    },
  },
];
