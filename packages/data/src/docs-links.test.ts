import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

/**
 * CLAUDE.md tells every agent "read this first" and points at docs by path. A
 * renamed or deleted doc leaves a pointer to nothing, and the reader finds out
 * only after acting without it. Prose-only until now: this reads CLAUDE.md and
 * docs/*.md and fails on a relative markdown link whose target is missing, and
 * on a path in CLAUDE.md's "Where the rest is written down" table that is gone.
 */
const root = join(__dirname, '../../..');

const files = [
  'CLAUDE.md',
  ...readdirSync(join(root, 'docs'))
    .filter((f) => f.endsWith('.md'))
    .map((f) => `docs/${f}`),
];

const noFences = (s: string) => s.replace(/```[\s\S]*?```/g, '');

describe('documentation pointers', () => {
  it.each(files)('%s: every relative link resolves', (file) => {
    const text = noFences(readFileSync(join(root, file), 'utf8'));
    const missing: string[] = [];
    for (const m of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = (m[1] ?? '').split('#')[0];
      if (!target || /^[a-z][a-z0-9+.-]*:/i.test(target)) continue;
      if (!existsSync(join(root, dirname(file), target))) missing.push(target);
    }
    expect(missing).toEqual([]);
  });

  it('CLAUDE.md: every path in the "Where the rest is written down" table exists', () => {
    const text = readFileSync(join(root, 'CLAUDE.md'), 'utf8');
    const table = text.split('## Where the rest is written down')[1]?.split('\n## ')[0] ?? '';
    const paths = [...table.matchAll(/`([^`\s]+)`/g)]
      .map((m) => m[1] ?? '')
      .filter((p) => /[/.]/.test(p) && !p.startsWith('pnpm') && !p.startsWith('/'));
    expect(paths.length).toBeGreaterThan(3);
    expect(paths.filter((p) => !existsSync(join(root, p)))).toEqual([]);
  });
});
