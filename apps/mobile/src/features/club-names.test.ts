import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { SIM_FRANCHISES } from '@17-0/domain/sim';

/**
 * CLAUDE.md: "No club names, marks, logos or colours. Franchises are identified
 * by city." The rule was prose; only the What's New copy was scanned for it.
 * This reads everything the app ships as text -- source, screens and the
 * bundled store copy -- for a club nickname written the way a club writes it
 * (capitalised, whole word), so a stray "Cowboys" in a tooltip or a share
 * string turns the build red instead of reaching the store.
 */
const MOBILE = join(__dirname, '..', '..');
const NICKNAMES = SIM_FRANCHISES.map((f) => f.displayName.split(' ').pop() ?? '').filter(Boolean);
const PATTERN = new RegExp(`\\b(${NICKNAMES.join('|')})\\b`);

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (name === 'node_modules') return [];
    if (statSync(path).isDirectory()) return files(path);
    return /\.(tsx?|json)$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

describe('no club names ship in the app', () => {
  const scanned = [...files(join(MOBILE, 'src')), ...files(join(MOBILE, 'app')), ...files(join(MOBILE, 'store'))];

  it('finds the files it is meant to scan', () => {
    expect(scanned.length).toBeGreaterThan(50);
    expect(NICKNAMES.length).toBe(32);
  });

  it('has no club nickname in any of them', () => {
    const hits = scanned.flatMap((file) => {
      const m = PATTERN.exec(readFileSync(file, 'utf8'));
      return m ? [`${file.slice(MOBILE.length + 1)}: ${m[1]}`] : [];
    });
    expect(hits).toEqual([]);
  });
});
