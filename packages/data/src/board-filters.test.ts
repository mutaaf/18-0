import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md: "Every board's filters are restated in full every time." That was
 * prose, and it was broken twice: 0009 dropped 0002's moderation filter, and
 * 0021 dropped 0019's `gameday_key is null` and never taught the perfect board
 * about `hidden_at` (fixed by 0010, 0023, 0024). Only the e2e run against a live
 * stack noticed. This reads the migrations, takes the LAST definition of each
 * leaderboard view, and fails if a filter every board must carry is missing.
 */
const dir = join(__dirname, '../../../supabase/migrations');
const files = readdirSync(dir).filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();

const VIEWS = ['leaderboard_rating', 'leaderboard_scout', 'leaderboard_points', 'leaderboard_perfect'];
const FILTERS = [
  'g.status = \'completed\'',
  'g.assisted = false',
  'g.voided_at is null',
  'g.hidden_at is null',
  'g.gameday_key is null',
  'p.is_permanent = true',
  'p.handle is not null',
  'p.handle_status = \'ok\'',
];

/** The text of the newest `create [or replace] view public.<name>`, to its `;`. */
function latest(name: string): { file: string; body: string } | null {
  let found: { file: string; body: string } | null = null;
  const re = new RegExp(`create (?:or replace )?view public\\.${name}\\b`, 'gi');
  for (const f of files) {
    const sql = readFileSync(join(dir, f), 'utf8').replace(/--.*$/gm, '');
    let m: RegExpExecArray | null;
    while ((m = re.exec(sql))) {
      const end = sql.indexOf(';', m.index);
      found = { file: f, body: sql.slice(m.index, end) };
    }
  }
  return found;
}

describe('every leaderboard view keeps every filter in its latest restatement', () => {
  for (const name of VIEWS) {
    it(name, () => {
      const v = latest(name);
      expect(v, `${name} is defined nowhere`).not.toBeNull();
      const body = v!.body.replace(/\s+/g, ' ');
      const missing = FILTERS.filter((f) => !body.includes(f));
      expect(missing, `${v!.file} restates ${name} without these filters`).toEqual([]);
    });
  }
});
