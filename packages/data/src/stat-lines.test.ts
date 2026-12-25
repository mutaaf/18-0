import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { DATASET } from './index.js';
import { statLinesRevision } from './stat-lines.js';

/**
 * The published stat lines must describe the cards that ship.
 *
 * `stat-lines.json` is rebuilt by the dataset build alongside `dataset.json`.
 * The app compares one string -- the manifest's revision -- to the one stamped
 * into its bundle, and only fetches the table when they differ. If the builder
 * is re-run and only some of the three outputs are committed, an installed app
 * either never fetches a fix that exists or refetches 355 KB on every launch,
 * and neither shows in a typecheck or another test.
 */
const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '../../../apps/mobile/public');
const readPublic = (name: string) => readFileSync(resolve(PUBLIC, name), 'utf8');

describe('the published stat lines match the dataset', () => {
  const table = JSON.parse(readPublic('stat-lines.json')) as {
    revision: string;
    version: string;
    cards: Record<string, unknown>;
  };
  const manifest = JSON.parse(readPublic('stat-lines-manifest.json')) as {
    revision: string;
    version: string;
    cards: number;
    bytes: number;
  };

  it('stamps the revision of the cards it was built from', () => {
    expect(DATASET.statLinesRevision).toBe(statLinesRevision(DATASET.cards as unknown as Parameters<typeof statLinesRevision>[0]));
  });

  it('publishes the same revision in the table and the manifest', () => {
    expect(table.revision).toBe(DATASET.statLinesRevision);
    expect(manifest.revision).toBe(DATASET.statLinesRevision);
  });

  it('has a manifest that describes the table it sits beside', () => {
    expect(manifest.cards).toBe(Object.keys(table.cards).length);
    expect(manifest.bytes).toBe(Buffer.byteLength(readPublic('stat-lines.json')));
    expect(manifest.version).toBe(table.version);
  });

  it('has a line for exactly the cards in the dataset', () => {
    expect(Object.keys(table.cards).sort()).toEqual(DATASET.cards.map((c) => c.id).sort());
  });
});
