import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

var JUURI = join(import.meta.dirname, '..', '..');
var JSX = readFileSync(join(JUURI, 'src', 'components', 'Services.jsx'), 'utf8');

/**
 * Each service card loads /services/<key>.webp. A missing file fails
 * nowhere - the card just shows an empty box - so the keys are read out of
 * the component and each one is checked against public/.
 */
describe('services renders', () => {
  var keys = JSON.parse(JSX.match(/const KEYS = (\[[^\]]*\])/)[1].replace(/'/g, '"'));

  it('lists six services', () => {
    expect(keys).toHaveLength(6);
  });

  it.each(keys)('has public/services/%s.webp', (key) => {
    expect(existsSync(join(JUURI, 'public', 'services', key + '.webp'))).toBe(true);
  });
});
