import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * Every `useAnimatedStyle` in the app animates transform and opacity only.
 *
 * `performance.test.ts` holds this for `Pressable.tsx`, which was where it
 * broke first. The rule is the app's, though (docs/apple-tv.md, "Performance"):
 * Reanimated takes the synchronous, commit-free path only when every prop a
 * style animates is on its list, and one layout prop -- a width, a margin, a
 * `top`, a `height` -- sends the view, and the screen with it, back to a
 * shadow-tree commit per frame. The simulator renders on a Mac and never shows
 * it; an Apple TV HD does, as a remote that lags. So any animated style, in
 * any file a TV can reach, is held to the same list.
 */
const ROOT = resolve(__dirname, '../../..');
const ALLOWED = new Set(['transform', 'opacity']);

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === 'node_modules' ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** The text of each object literal a `useAnimatedStyle` callback returns, found by matching braces. */
function animatedBodies(text: string): string[] {
  const out: string[] = [];
  for (const m of text.matchAll(/useAnimatedStyle\(\s*\(\)\s*=>/g)) {
    let i = m.index! + m[0].length;
    while (/\s/.test(text[i]!)) i++;
    if (text[i] === '(') i++;
    // A block body (`{ ...; return {` ) is read from its `return`.
    let start = i;
    if (text[i] === '{') {
      const block = matchBrace(text, i);
      const inner = text.slice(i, block + 1);
      const ret = inner.search(/return\s*\(?\s*\{/);
      if (ret === -1) {
        out.push(inner);
        continue;
      }
      start = i + inner.indexOf('{', ret);
    }
    out.push(text.slice(start, matchBrace(text, start) + 1));
  }
  return out;
}

function matchBrace(text: string, open: number): number {
  let depth = 0;
  for (let i = open; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return i;
  }
  throw new Error('unbalanced braces');
}

/** Top-level keys only: what is inside a transform entry or a nested call is not a prop. */
function topKeys(body: string): string[] {
  let depth = 0;
  let top = '';
  for (const ch of body.slice(1, -1)) {
    if ('{[('.includes(ch)) depth++;
    else if ('}])'.includes(ch)) depth--;
    else if (depth === 0) top += ch;
    if (depth > 0 && '{[('.includes(ch)) top += ' ';
  }
  return [...top.matchAll(/(?:^|,)\s*(\w+)\s*:/g)].map((m) => m[1]!);
}

describe('animated styles (docs/apple-tv.md, "Performance")', () => {
  const files = [...sources(join(ROOT, 'app')), ...sources(join(ROOT, 'src'))];
  const found = files.flatMap((path) =>
    animatedBodies(readFileSync(path, 'utf8')).map((body) => ({ path: relative(ROOT, path), body })),
  );

  it('finds the animated styles it is meant to police', () => {
    expect(found.length).toBeGreaterThan(15);
  });

  it('animate transform and opacity only', () => {
    const offenders = found.flatMap(({ path, body }) =>
      topKeys(body)
        .filter((key) => !ALLOWED.has(key))
        .map((key) => `${path}: ${key}`),
    );
    expect(offenders).toEqual([]);
  });
});
