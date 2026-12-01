import { describe, expect, it } from 'vitest';
// @ts-expect-error - the flat config is plain ESM with no type declarations
import flatConfig from '../eslint.config.mjs';

// SC-10: `pnpm lint` used to report success while linting zero TypeScript files —
// the config only declared `{ files: ['**/*.mjs'] }`. This test fails if the
// TypeScript entry disappears again, which is the only way that regression can
// come back unnoticed.
type FlatConfigEntry = {
  files?: string[];
  languageOptions?: { parser?: { meta?: { name?: string } } };
  plugins?: Record<string, unknown>;
  rules?: Record<string, unknown>;
};

const entries = flatConfig as FlatConfigEntry[];

describe('eslint flat config', () => {
  it('covers TypeScript files with the TypeScript parser', () => {
    const tsEntries = entries.filter(
      (entry) => Array.isArray(entry.files) && entry.files.includes('**/*.ts'),
    );
    expect(tsEntries.length).toBeGreaterThan(0);
    const parser = tsEntries[0].languageOptions?.parser;
    expect(parser?.meta?.name).toBe('typescript-eslint/parser');
    expect(tsEntries[0].plugins).toHaveProperty('@typescript-eslint');
  });

  it('keeps at least one TypeScript rule enabled, not just the parser', () => {
    const tsEntry = entries.find(
      (entry) => Array.isArray(entry.files) && entry.files.includes('**/*.ts'),
    );
    const enabled = Object.entries(tsEntry?.rules ?? {}).filter(
      ([, value]) => value !== 'off' && value !== 0,
    );
    expect(enabled.length).toBeGreaterThan(10);
  });

  it('reports unused variables instead of leaving them to nobody', () => {
    const tsEntry = entries.find(
      (entry) => Array.isArray(entry.files) && entry.files.includes('**/*.ts'),
    );
    expect(tsEntry?.rules?.['@typescript-eslint/no-unused-vars']).toBeDefined();
    expect(tsEntry?.rules?.['@typescript-eslint/no-unused-vars']).not.toBe(
      'off',
    );
  });
});
