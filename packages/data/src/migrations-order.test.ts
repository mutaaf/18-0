import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md: "Migrations are append-only." Two migrations that claim the same
 * number, or a gap, mean someone renumbered or hand-merged history: the
 * Supabase CLI applies by filename, so a renumbered file that already ran on
 * the hosted database is silently skipped there and runs on a fresh one -- the
 * two databases then differ and nothing goes red. This pins the shape of the
 * history: NNNN_snake_case.sql, starting at 0001, no gaps, no repeats.
 */
const dir = join(__dirname, '../../../supabase/migrations');
const files = readdirSync(dir).filter((f) => !f.startsWith('.')).sort();

describe('supabase/migrations is an unbroken, append-only sequence', () => {
  it('holds only NNNN_name.sql files', () => {
    expect(files.filter((f) => !/^\d{4}_[a-z0-9_]+\.sql$/.test(f))).toEqual([]);
  });

  it('is numbered 0001..N with no gap and no repeat', () => {
    const numbers = files.map((f) => Number(f.slice(0, 4)));
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });
});
