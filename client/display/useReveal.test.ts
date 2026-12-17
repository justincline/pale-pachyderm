import { describe, expect, it } from 'vitest';
import { replay } from '../../shared/engine';
import { DEFAULT_SETTINGS, type Action } from '../../shared/types';
import { revealChange } from './useReveal';

const at = (actions: Action[]) =>
  replay({ settings: DEFAULT_SETTINGS, players: ['a', 'b'], gifts: [{ id: 'g1', number: 1 }, { id: 'g2', number: 2 }] }, actions);
const open = (giftId: string): Action => ({ type: 'OPEN', giftId, name: 'Mug', categoryId: 'c1' });
const before = [open('g1'), open('g2')];
const after: Action[] = [...before, { type: 'KEEP' }];

describe('revealChange', () => {
  it('starts the reveal when the display sees the game finish', () => {
    expect(revealChange(at(before), at(after), false)).toBe(0);
  });
  it('shows everything on a page load or reconnect', () => {
    expect(revealChange(undefined, at(after), false)).toBeNull();
    expect(revealChange(null, at(after), false)).toBeNull();
    expect(revealChange(at([open('g1')]), at(after), false)).toBeNull();
  });
  it('shows everything under reduced motion', () => {
    expect(revealChange(at(before), at(after), true)).toBeNull();
  });
  it('leaves a reveal running through a theme change, and resets after Whoops', () => {
    expect(revealChange(at(after), at(after), false)).toBeNull();
    expect(revealChange(at(after), at(before), false)).toBe(4);
  });
});
