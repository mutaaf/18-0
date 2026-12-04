import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md: "Nothing may truncate a reference table." `game_selections`
 * references `season_cards`; `game_spins` references `franchises` and `eras`,
 * so a `truncate ... cascade` on a reference table deletes every pick and spin
 * ever made. 0020 exists because the seed once did exactly that. This was prose
 * only; this test reads every SQL file the database is built from and fails on
 * a TRUNCATE *statement* (a `revoke truncate on ...` is the opposite and is
 * fine, and so is a comment that names the old mistake).
 */
const root = join(__dirname, '../../../supabase');

function sqlFiles(): string[] {
  const dirs = ['migrations', 'seed', 'tests'];
  return dirs.flatMap((d) =>
    readdirSync(join(root, d))
      .filter((f) => f.endsWith('.sql'))
      .map((f) => join(root, d, f)),
  );
}

/** Statements with `--` comments and string literals removed. */
function statements(sql: string): string[] {
  const noComments = sql.replace(/--[^\n]*/g, '');
  const noStrings = noComments.replace(/'(?:[^']|'')*'/g, "''");
  return noStrings.split(';').map((s) => s.trim());
}

describe('reference tables are never truncated', () => {
  it('finds the SQL it is meant to scan', () => {
    expect(sqlFiles().length).toBeGreaterThan(10);
  });

  it.each(sqlFiles().map((f) => [f.slice(root.length + 1), f]))(
    '%s has no TRUNCATE statement',
    (_name, file) => {
      const bad = statements(readFileSync(file, 'utf8')).filter((s) =>
        /^truncate\b/i.test(s),
      );
      expect(bad).toEqual([]);
    },
  );

  it('catches the form 0020 retired', () => {
    const old = '-- fine\ntruncate table season_cards, franchises cascade;';
    expect(statements(old).some((s) => /^truncate\b/i.test(s))).toBe(true);
    const ok = "revoke truncate on public.entitlements from anon; -- truncate table x;";
    expect(statements(ok).some((s) => /^truncate\b/i.test(s))).toBe(false);
  });
});
