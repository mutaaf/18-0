import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * The seed SQL is the server's copy of the dataset, and nothing regenerates it.
 *
 * `dataset.test.ts` compares only the model-version stamp, so a dataset rebuilt
 * with different ratings, a retired card or a changed spin weight and *not*
 * followed by `seed:sql` still passed: the client previewed one pool while the
 * server scored another, and the only symptom was a preview that stopped
 * agreeing with its result (`version_mismatch` does not fire, the stamp matches).
 * Same shape as the edge bundle, so the same check: run the generator, compare
 * the bytes. The command is read from package.json so this cannot drift from it.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = resolve(HERE, '..');
const SEED = resolve(PKG, '../../supabase/seed/0001_dataset.sql');

describe('the seed SQL is the dataset, not a copy of it that drifted', () => {
  it('matches what seed:sql produces from the current dataset', () => {
    const script: string = JSON.parse(readFileSync(join(PKG, 'package.json'), 'utf8')).scripts[
      'seed:sql'
    ];
    expect(script).toMatch(/^tsx /);
    const out = execFileSync(
      join(PKG, '../../node_modules/.bin/tsx'),
      script.replace(/^tsx /, '').split(' '),
      { cwd: PKG, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    if (out !== readFileSync(SEED, 'utf8')) {
      throw new Error(
        'supabase/seed/0001_dataset.sql is out of date with packages/data/generated.\n' +
          'The server would score a different card pool than the client previews. Regenerate it:\n' +
          '  pnpm --silent --filter @17-0/data seed:sql > supabase/seed/0001_dataset.sql',
      );
    }
  }, 60_000);
});
