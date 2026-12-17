import { describe, expect, it } from 'vitest';
import { replay } from '../../shared/engine';
import { DEFAULT_SETTINGS, type Action } from '../../shared/types';
import { soundFor } from './soundFor';

const setup = (settings = {}) => ({
  settings: { ...DEFAULT_SETTINGS, ...settings },
  players: ['a', 'b', 'c'],
  gifts: [1, 2, 3].map((n) => ({ id: `g${n}`, number: n })),
});
const OPEN = (giftId: string) => ({ type: 'OPEN', giftId, name: 'Mug', categoryId: 'c1' }) as const;
const at = (actions: Action[], s = setup()) => replay(s, actions);

describe('soundFor', () => {
  it('is silent on the first state the page sees, even mid-game', () => {
    expect(soundFor(undefined, at([OPEN('g1')]))).toBeNull();
    expect(soundFor(undefined, null)).toBeNull();
  });
  it('plays start when the game starts', () => expect(soundFor(null, at([]))).toBe('start'));
  it('plays open for an open', () => expect(soundFor(at([]), at([OPEN('g1')]))).toBe('open'));
  it('plays steal, or lock when the steal locks the gift', () => {
    const before = [OPEN('g1')];
    expect(soundFor(at(before), at([...before, { type: 'STEAL', giftId: 'g1' }]))).toBe('steal');
    const s = setup({ lockAfterSteals: 1 });
    expect(soundFor(at(before, s), at([...before, { type: 'STEAL', giftId: 'g1' }], s))).toBe('lock');
  });
  it('plays finish when the game ends, whatever ended it', () => {
    const all = [OPEN('g1'), OPEN('g2'), OPEN('g3')];
    expect(soundFor(at(all.slice(0, 2)), at(all))).toBe('open'); // redemption follows
    expect(soundFor(at(all), at([...all, { type: 'KEEP' }]))).toBe('finish');
    expect(soundFor(at(all), at([...all, { type: 'SWAP', giftId: 'g2' }]))).toBe('finish');
    const chain = setup({ finalRound: 'chain' });
    expect(soundFor(at(all, chain), at([...all, { type: 'SWAP', giftId: 'g2' }], chain))).toBe('steal');
    const noRedemption = setup({ finalRound: 'off' });
    expect(soundFor(at(all.slice(0, 2), noRedemption), at(all, noRedemption))).toBe('finish');
    expect(soundFor(at([OPEN('g1')]), at([OPEN('g1'), { type: 'END_GAME' }]))).toBe('finish');
  });
  it('is silent for Whoops, Reset, skips, unchanged state and jumps of several moves', () => {
    const one = at([OPEN('g1')]);
    expect(soundFor(one, at([]))).toBeNull(); // Whoops
    expect(soundFor(one, null)).toBeNull(); // Reset
    expect(soundFor(one, one)).toBeNull(); // theme change or gift edit
    expect(soundFor(at([]), at([{ type: 'SKIP_PLAYER', playerId: 'c' }]))).toBeNull();
    expect(soundFor(at([]), at([OPEN('g1'), OPEN('g2')]))).toBeNull(); // reconnect after missing moves
  });
});
