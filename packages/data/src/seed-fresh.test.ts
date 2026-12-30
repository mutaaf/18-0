import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * `supabase/seed/0001_dataset.sql` is a build output, and the server scores
 * every ranked game from the rows it loads. dataset.test.ts compares only the
 * model-version stamp, so a dataset rebuilt without re-running `seed:sql` (or a
 * seed edited by hand) left the bundle and the database disagreeing about a
 * card's rating with every check green -- exactly the `version_mismatch` /
 * previews-differ-from-results split the backlog warns about. Regenerate it
 * in-process and compare byte for byte.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const PKG = resolve(HERE, '..');
const SEED = resolve(PKG, '../../supabase/seed/0001_dataset.sql');

describe('the committed seed SQL', () => {
  it('is exactly what seed:sql emits from the shipped dataset', () => {
    const fresh = execFileSync(
      process.execPath,
      ['--import', 'tsx', 'src/cli/seed-sql.ts'],
      { cwd: PKG, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 },
    );
    // Not toBe(): a failing diff of 860 KB would bury the message.
    const same = fresh === readFileSync(SEED, 'utf8');
    expect(
      same,
      'supabase/seed/0001_dataset.sql is stale or hand-edited: run `pnpm --silent --filter @17-0/data seed:sql > supabase/seed/0001_dataset.sql`',
    ).toBe(true);
  });
});
