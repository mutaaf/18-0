import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';

// Invariant 1 (CLAUDE.md): a rating is the same on every device, forever, and
// the Edge Function recomputes it from the same bundle. The rule was prose
// only; a clock, a random number, an environment read or a network call in the
// scoring path would make the server's recomputation disagree with the
// client's preview, and nothing would go red. The sim/cli scripts are offline
// tooling that never ships in the bundle, so they may time themselves.
const SRC = join(__dirname, '..', 'src');

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.ts$/.test(name) && !/\.test\.ts$/.test(name) ? [path] : [];
  });
}

const FORBIDDEN: [string, RegExp][] = [
  ['Math.random', /Math\s*\.\s*random\b/],
  ['Date.now / new Date()', /Date\s*\.\s*now\b|new\s+Date\s*\(/],
  ['performance.now', /performance\s*\.\s*now\b/],
  ['process / env', /\bprocess\s*\.\s*(env|hrtime)\b/],
  ['network', /\bfetch\s*\(|XMLHttpRequest|WebSocket/],
  ['locale-dependent formatting', /toLocale\w*\s*\(|Intl\s*\./],
];

describe('the scoring model is pure', () => {
  const files = sources(SRC).filter((f) => !relative(SRC, f).startsWith(join('sim', 'cli')));

  it('scans the model sources', () => {
    expect(files.length).toBeGreaterThan(10);
  });

  it.each(FORBIDDEN)('uses no %s', (_label, pattern) => {
    const offenders = files.filter((file) => {
      // Strip comments so a sentence like "No Math.random anywhere" can stand.
      const code = readFileSync(file, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
      return pattern.test(code);
    });
    expect(offenders.map((f) => relative(SRC, f))).toEqual([]);
  });
});
