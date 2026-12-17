import { describe, expect, it } from 'vitest';
import { columnsFor, stampFor, tiltFor } from './tags';

const gift = (locked = false) => ({ number: 1, opened: true, holderId: 'a', stealCount: 0, locked });

describe('tags', () => {
  it('stamps why a gift cannot be taken', () => {
    expect(stampFor(gift(), undefined, 'notSameTurn')).toBeUndefined();
    expect(stampFor(gift(), 'own', 'notSameTurn')).toBeUndefined();
    expect(stampFor(gift(), 'noStealBack', 'notSameTurn')).toBe('Not yet');
    expect(stampFor(gift(), 'noStealBack', 'never')).toBe('No steal-back');
    expect(stampFor(gift(), 'chainLimit', 'notSameTurn')).toBe('Steal limit');
  });
  it('always stamps a locked gift as locked', () => {
    for (const reason of [undefined, 'own', 'locked', 'chainLimit'] as const) {
      expect(stampFor(gift(true), reason, 'allowed')).toBe('🔒 Locked');
    }
  });
  it('tilts a tag by its number only, within 2 degrees', () => {
    for (let n = 1; n <= 100; n++) expect(Math.abs(tiltFor(n))).toBeLessThanOrEqual(2);
    expect(tiltFor(7)).toBe(tiltFor(7));
    expect(new Set([1, 2, 3, 4, 5].map(tiltFor)).size).toBeGreaterThan(2);
  });
  it('picks columns from the number of gifts, so hooks stay put all game', () => {
    expect([2, 6, 10, 16, 30, 100].map(columnsFor)).toEqual([4, 4, 5, 6, 8, 9]);
  });
});
