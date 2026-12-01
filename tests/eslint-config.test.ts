import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ESLint } from 'eslint';
import { describe, expect, it } from 'vitest';
// @ts-expect-error - the flat config is plain ESM with no type declarations
import flatConfig from '../eslint.config.mjs';

// SC-10: `pnpm lint` used to report success while linting zero TypeScript files,
// because the config only declared `{ files: ['**/*.mjs'] }`. The shape checks
// below catch that regression cheaply; the probe below catches the case where the
// shape survives but the coverage does not (a broad ignore, a changed lint
// script, a rule set that no longer reports anything).
type FlatConfigEntry = {
  files?: string[];
  languageOptions?: { parser?: { meta?: { name?: string } } };
  plugins?: Record<string, unknown>;
  rules?: Record<string, unknown>;
};

const entries = flatConfig as FlatConfigEntry[];
const repoRoot = fileURLToPath(new URL('..', import.meta.url));

describe('eslint flat config', () => {
  it('covers TypeScript files with the TypeScript parser', () => {
    const tsEntries = entries.filter(
      (entry) =>
        Array.isArray(entry.files) &&
        (entry.files.includes('**/*.ts') || entry.files.includes('**/*.mts')),
    );
    expect(tsEntries.length).toBeGreaterThan(0);
    const parser = tsEntries[0].languageOptions?.parser;
    expect(parser?.meta?.name).toBe('typescript-eslint/parser');
    expect(tsEntries[0].plugins).toHaveProperty('@typescript-eslint');
  });

  it('keeps at least one TypeScript rule enabled, not just the parser', () => {
    const tsRules = Object.assign(
      {},
      ...entries
        .filter(
          (entry) =>
            Array.isArray(entry.files) &&
            entry.files.some((glob) => glob.endsWith('/*.ts')),
        )
        .map((entry) => entry.rules ?? {}),
    );
    const enabled = Object.entries(tsRules).filter(
      ([name, value]) =>
        name.startsWith('@typescript-eslint/') &&
        value !== 'off' &&
        value !== 0,
    );
    expect(enabled.length).toBeGreaterThan(10);
  });

  it('reports unused variables instead of leaving them to nobody', () => {
    const tsRules = Object.assign(
      {},
      ...entries
        .filter(
          (entry) =>
            Array.isArray(entry.files) &&
            entry.files.some((glob) => glob.endsWith('/*.ts')),
        )
        .map((entry) => entry.rules ?? {}),
    );
    expect(tsRules['@typescript-eslint/no-unused-vars']).toBeDefined();
    expect(tsRules['@typescript-eslint/no-unused-vars']).not.toBe('off');
  });

  it('actually reports a real problem when linting a TypeScript path', async () => {
    // The probe lives under a covered path but is never written to disk, so this
    // asserts the end-to-end path (config resolution + ignores + rule set) that
    // the shape assertions above cannot see.
    const eslint = new ESLint({ cwd: repoRoot });
    const [result] = await eslint.lintText(
      'const unusedVariable = 1;\nexport const used = 2;\n',
      { filePath: 'apps/web/src/__lint_probe.ts' },
    );
    expect(
      result.messages.some(
        (message) =>
          message.ruleId === '@typescript-eslint/no-unused-vars' &&
          message.severity === 2,
      ),
    ).toBe(true);
  });

  it('keeps the lint script pointed at the whole repository', () => {
    const manifest = JSON.parse(
      readFileSync(new URL('../package.json', import.meta.url), 'utf8'),
    ) as { scripts?: Record<string, string> };
    expect(manifest.scripts?.lint).toBe('eslint .');
  });
});
