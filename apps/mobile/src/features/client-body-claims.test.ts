import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Invariant 2, client half. `packages/domain/test/edge-request-claims.test.ts`
 * proves the functions *read* nothing a leaderboard uses from the body; this
 * proves the app does not *send* it. `submitCompletion` once posted `assisted`,
 * the selections and the spins to `complete-game` -- the old trust-the-client
 * design, left behind as dead code after the server began scoring from its own
 * rows. Dead code that asserts a leaderboard fact is one import away from live.
 *
 * Every call that reaches an Edge Function must be `invoke(<fn>, { ... })` in
 * `features/ranked.ts` (or a reviewed exception below), and the keys of its
 * body literal may not name a server fact. `assist` is allowed: it can only
 * mark a session assisted, never clear it.
 */
const SRC = join(process.cwd(), 'src');
const FORBIDDEN = ['assisted', 'mode', 'gameday_key', 'gamedayKey', 'score', 'record', 'rating', 'finalRating', 'wins', 'losses'];

/** Files that may call `functions.invoke` directly, and why. */
const DIRECT = new Set([
  'features/ranked.ts', // the one wrapper: timeouts, request id, error mapping
  'features/respins/server.ts', // redeem-purchase: a signed Apple transaction
  'services/supabase.ts', // delete-account: an empty body
]);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((e) => {
    const full = join(dir, e);
    if (statSync(full).isDirectory()) return files(full);
    return /\.(ts|tsx)$/.test(e) && !/\.test\./.test(e) ? [full] : [];
  });
}

/** The text of the `{ ... }` literal starting at `open`, braces balanced. */
function literal(source: string, open: number): string {
  let depth = 0;
  for (let i = open; i < source.length; i++) {
    if (source[i] === '{') depth++;
    else if (source[i] === '}' && --depth === 0) return source.slice(open, i + 1);
  }
  return source.slice(open);
}

describe('the app sends no leaderboard fact to an Edge Function', () => {
  const all = files(SRC).map((f) => ({ rel: relative(SRC, f), source: readFileSync(f, 'utf8') }));

  it('only reviewed files call functions.invoke', () => {
    const callers = all.filter((f) => /\.functions\s*\.invoke\(/.test(f.source)).map((f) => f.rel);
    expect(callers.filter((r) => !DIRECT.has(r))).toEqual([]);
  });

  // Generics nest (`invoke<{ spin: Omit<X, 'y'> }>(`), so the type argument is
  // matched lazily up to `>(` rather than to the first `>`.
  const CALL = /(?:\binvoke(?:<[\s\S]*?>)?|functions\.invoke)\(\s*(?:'[a-z-]+'|fn)\s*,\s*(?=\{)/g;

  it('no invoke body literal names a server fact', () => {
    const offenders: string[] = [];
    let checked = 0;
    for (const { rel, source } of all) {
      for (const m of source.matchAll(CALL)) {
        checked++;
        const body = literal(source, m.index! + m[0].length);
        for (const key of body.matchAll(/(?:^|[{,\s])([A-Za-z_]+)\s*[:,}]/g)) {
          if (FORBIDDEN.includes(key[1]!)) offenders.push(`${rel}: ${key[1]}`);
        }
      }
    }
    expect(offenders).toEqual([]);
    // spin, select, complete-game and the wrapper's own pass-through at least.
    expect(checked).toBeGreaterThanOrEqual(3);
  });

  it('sees the bodies it is meant to check', () => {
    const ranked = all.find((f) => f.rel === 'features/ranked.ts')!.source;
    expect(ranked).toMatch(/invoke<[^\n]*>\(\s*'spin'/);
  });
});
