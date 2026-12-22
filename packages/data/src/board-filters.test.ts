import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md: "Every board's filters are restated in full every time." That was
 * prose only, and it was broken by hand twice: 0009 rebuilt a view from memory
 * and dropped 0002's moderation filter (0010 put it back), and 0021 taught the
 * views `hidden_at is null` without the functions. 0027 lists the filters in a
 * comment; this reads the *latest* definition of each public all-time board and
 * fails if any of them is missing, so the next replacement is checked by the
 * build instead of by whoever happens to re-read the last one.
 */
const dir = join(__dirname, '../../../supabase/migrations');

const BOARDS = [
  'leaderboard_rating',
  'leaderboard_scout',
  'leaderboard_points',
  'leaderboard_perfect',
] as const;

// Every board, whatever it ranks.
const REQUIRED: [string, RegExp][] = [
  ['completed seasons only', /status\s*=\s*'completed'/],
  ['assisted seasons set no records', /assisted\s*=\s*false/],
  ['operator-voided seasons', /voided_at\s+is\s+null/],
  ['player-hidden seasons', /hidden_at\s+is\s+null/],
  ['gameday wheel is a different game', /gameday_key\s+is\s+null/],
  ['nothing unnamed', /handle\s+is\s+not\s+null/],
  ['moderation', /handle_status\s*=\s*'ok'/],
];

/** The body of the last `create [or replace] view public.<name>` in the migrations. */
function latestDefinition(name: string): { file: string; body: string } {
  const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
  let found: { file: string; body: string } | undefined;
  const start = new RegExp(`create\\s+(?:or\\s+replace\\s+)?view\\s+public\\.${name}\\b`, 'i');
  for (const file of files) {
    const sql = readFileSync(join(dir, file), 'utf8').replace(/--[^\n]*/g, '');
    const m = start.exec(sql);
    if (!m) continue;
    const rest = sql.slice(m.index);
    found = { file, body: rest.slice(0, rest.indexOf(';')) };
  }
  if (!found) throw new Error(`no migration defines ${name}`);
  return found;
}

describe('the latest definition of every public board restates every filter', () => {
  for (const board of BOARDS) {
    const { file, body } = latestDefinition(board);
    it.each(REQUIRED)(`${board} (${file}): %s`, (_what, re) => {
      expect(body).toMatch(re);
    });
  }

  it('the rating board is blind and the scout board is scout-only', () => {
    expect(latestDefinition('leaderboard_rating').body).toMatch(/blind\s*=\s*true/);
    expect(latestDefinition('leaderboard_scout').body).toMatch(/mode\s*=\s*'scout'/);
  });
});
