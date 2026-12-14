import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import {
  ROSTER_FIXTURES,
  fixtureRoster,
  RATING_MODEL_VERSION,
  scoreRoster,
  scoringConfigForVersion,
} from '../src/index.js';

/**
 * CLAUDE.md: "anything that changes a published score bumps `version`". That
 * was prose only: edit a weight, a gate or a regenerated calibration curve and
 * every test stayed green while seasons already played under the same version
 * string re-scored differently on the server than on the device that rated them.
 *
 * Each released version is pinned by a digest of its whole config and of what
 * it makes of every fixture roster. If this fails you changed a score:
 *   - on the CURRENT version: bump `version` in constants/config.ts, freeze the
 *     outgoing config in the registry (as 1.2.0 and 1.3.0 are), then add the new
 *     version here;
 *   - on a FROZEN version: you broke history. Revert.
 */
const digest = (v: unknown) => createHash('sha256').update(JSON.stringify(v)).digest('hex');

const PINS: Record<string, { config: string; fixtures: string }> = {
  '1.2.0': {
    config: '48035aab12333ef65a10c5bdbbe7bc3dda408a58b15db07b3d240aefe6be4863',
    fixtures: 'ebd5aa970676bb2de9f8882bb93090ae62706d30381e466dd935c8824c8ba61a',
  },
  '1.3.0': {
    config: '4b38059d5e04cef02ffef68cc0e58f4f9c6abe4a82e8da4bf3eadccf8d25930f',
    fixtures: '1b348e048e4a284c279c61eb6373534d897c74fa7ee4849bd99ccfcd4dbf5881',
  },
  '1.4.0': {
    config: '0f065ddb8077a5fd755fbfa33019d764c7299585fcde2ab0a8e4e9877e010135',
    fixtures: 'b11a1cf5e865478af7229805dc85cbbc7da559f3a5012d3875a96d7dcf5aca71',
  },
};

function measure(version: string) {
  const config = scoringConfigForVersion(version);
  const scored = ROSTER_FIXTURES.map((f) => {
    const r = scoreRoster(fixtureRoster(f), config);
    return [f.key, r.finalRating, r.record.wins, r.record.losses, r.ending.key];
  });
  return { config: digest(config), fixtures: digest(scored) };
}

describe('released rating models are pinned', () => {
  it.each(Object.keys(PINS))('%s still scores exactly as published', (version) => {
    expect(measure(version)).toEqual(PINS[version]);
  });

  it('the version being shipped is pinned, so bumping it cannot skip this file', () => {
    expect(Object.keys(PINS)).toContain(RATING_MODEL_VERSION);
  });
});
