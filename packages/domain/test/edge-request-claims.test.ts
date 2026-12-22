import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

/**
 * Invariant 2 -- "the client is never trusted with anything that reaches a
 * leaderboard" -- was prose only. `assisted`, `mode`, `gameday_key`, the score
 * and the record are server facts; they are read from the function's own rows.
 * The cheapest way for that to break is a convenient `body.mode` added to a
 * function "to save a query", which then reads like every other field.
 *
 * So every field a function reads off its request body is listed here. Adding
 * one fails this test and forces the question: is this something a
 * leaderboard reads? If it is not, add it below with the reason.
 */
const HERE = dirname(fileURLToPath(import.meta.url));
const FUNCTIONS = resolve(HERE, '../../../supabase/functions');

const ALLOWED: Record<string, Record<string, string>> = {
  'complete-game': {
    gameSessionId: 'which row to score; ownership is checked against user_id',
    idempotencyKey: 'compared with the stored key, never trusted as a result',
    modelVersion: 'advisory: recorded and reported back, never scored',
    datasetModelVersion: 'advisory: recorded and reported back, never scored',
  },
  respin: { gameSessionId: 'which row; ownership is checked' },
  select: {
    gameSessionId: 'which row; ownership is checked',
    slot: 'validated against the roster slots',
    cardId: 'looked up in season_cards; the server decides eligibility',
  },
  spin: {
    gameSessionId: 'which row; ownership is checked',
    assist: 'can only mark the session assisted (worse), never clear it',
  },
  'redeem-purchase': { signedTransaction: 'verified against Apple roots' },
};

const FORBIDDEN = /\b(assisted|mode|gameday_?[kK]ey|score|record|rating|wins|losses)\b/;

describe('Edge Functions read nothing a leaderboard uses from the request body', () => {
  for (const name of readdirSync(FUNCTIONS).filter((n) => !n.startsWith('_'))) {
    it(`${name} reads only listed body fields`, () => {
      const source = readFileSync(join(FUNCTIONS, name, 'index.ts'), 'utf8');
      const read = new Set([...source.matchAll(/\bbody\.([A-Za-z_]+)/g)].map((m) => m[1]!));
      const allowed = ALLOWED[name] ?? {};
      expect([...read].filter((f) => !(f in allowed))).toEqual([]);
      for (const f of Object.keys(allowed)) expect(f).not.toMatch(FORBIDDEN);
    });
  }
});
