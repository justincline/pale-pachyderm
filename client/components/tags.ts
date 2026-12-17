import type { Gift, OffLimitsReason, StealBack } from '../../shared/types';

/** The words stamped on a tag that cannot be taken. */
export function stampFor(gift: Gift, reason: OffLimitsReason | undefined, stealBack: StealBack): string | undefined {
  if (gift.locked) return '🔒 Locked';
  if (reason === 'noStealBack') return stealBack === 'never' ? 'No steal-back' : 'Not yet';
  if (reason === 'chainLimit') return 'Steal limit';
  return undefined;
}

/** Degrees between -2 and 2, fixed by gift number so a tag never wobbles between renders. */
export const tiltFor = (number: number) => (((number * 7) % 9) - 4) / 2;

/** Hooks per row on the TV. It depends only on how many gifts there are, so a hook never moves. */
export const columnsFor = (gifts: number) => Math.min(9, Math.max(4, Math.ceil(Math.sqrt(gifts * 1.8))));
