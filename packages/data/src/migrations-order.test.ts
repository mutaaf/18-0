import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md: "Migrations are append-only." Two branches cut from the same main
 * each add the next number, both go green on their own, and the second to land
 * is a duplicate version that `supabase db push` refuses (or, worse, a gap that
 * hides a file that was renamed after it shipped). Nothing checked the
 * sequence, so this reads the directory: every file is `NNNN_name.sql`, the
 * numbers are unique and run 0001..N with no hole.
 */
const dir = join(__dirname, '../../../supabase/migrations');
const files = readdirSync(dir).filter((f) => !f.startsWith('.')).sort();

describe('supabase/migrations is one unbroken sequence', () => {
  it('holds only NNNN_snake_case.sql files', () => {
    expect(files.filter((f) => !/^\d{4}_[a-z0-9_]+\.sql$/.test(f))).toEqual([]);
  });

  it('has no two files with the same number', () => {
    const seen = new Map<string, string>();
    const dupes: string[] = [];
    for (const f of files) {
      const n = f.slice(0, 4);
      if (seen.has(n)) dupes.push(`${seen.get(n)} / ${f}`);
      else seen.set(n, f);
    }
    expect(dupes).toEqual([]);
  });

  it('runs 0001 to the last with no gap', () => {
    const numbers = files.map((f) => Number(f.slice(0, 4)));
    expect(numbers).toEqual(numbers.map((_, i) => i + 1));
  });
});
