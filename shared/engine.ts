// Pure rules engine: no I/O, no randomness, no clock. State is only ever derived from the action log.
import type { Action, GameState, Gift, OffLimitsReason, Setup, ValidMoves } from './types';

export { stats } from './stats';

export class EngineError extends Error {
  constructor(public code: string, message: string) {
    super(message);
    this.name = 'EngineError';
  }
}

function fail(code: string, message: string): never {
  throw new EngineError(code, message);
}

export function initialState(setup: Setup): GameState {
  return {
    settings: setup.settings,
    phase: 'playing',
    order: [...setup.players],
    turnIndex: 0,
    turnPlayerId: setup.players[0] ?? null,
    activePlayerId: setup.players[0] ?? null,
    stealsThisTurn: 0,
    blocked: {},
    gifts: Object.fromEntries(
      setup.gifts.map((g) => [g.id, { number: g.number, opened: false, holderId: null, stealCount: 0, locked: false }]),
    ),
    history: [],
  };
}

const heldBy = (state: GameState, playerId: string) =>
  Object.keys(state.gifts).find((id) => state.gifts[id].holderId === playerId);

const getGift = (state: GameState, giftId: string): Gift =>
  Object.hasOwn(state.gifts, giftId) ? state.gifts[giftId] : fail('notFound', 'No such gift.');

/** Why the active player cannot take this opened gift, or null if they can. Shared by steals and swaps. */
function refusal(state: GameState, giftId: string): OffLimitsReason | null {
  const gift = state.gifts[giftId];
  const me = state.activePlayerId!;
  const { maxStealsPerTurn } = state.settings;
  if (gift.holderId === me) return 'own';
  if (gift.locked) return 'locked';
  if (state.blocked[me]?.includes(giftId)) return 'noStealBack';
  if (state.phase === 'playing' && maxStealsPerTurn !== null && state.stealsThisTurn >= maxStealsPerTurn) {
    return 'chainLimit';
  }
  return null;
}

const REFUSALS: Record<OffLimitsReason, string> = {
  own: 'You cannot take your own gift.',
  locked: 'That gift is locked.',
  noStealBack: 'That gift was just taken from you; no steal-back.',
  chainLimit: 'The steal limit for this turn is reached; open a gift.',
};

function checkTake(state: GameState, giftId: string): Gift {
  const gift = getGift(state, giftId);
  if (!gift.opened) fail('wrapped', 'That gift is still wrapped.');
  const reason = refusal(state, giftId);
  if (reason) fail(reason, REFUSALS[reason]);
  return gift;
}

/** The taken gift in its new hands, with one more steal on it. */
function taken(state: GameState, gift: Gift, holderId: string): Gift {
  const { lockAfterSteals } = state.settings;
  const stealCount = gift.stealCount + 1;
  return {
    ...gift,
    holderId,
    stealCount,
    locked: gift.locked || (lockAfterSteals !== null && stealCount >= lockAfterSteals),
  };
}

function finish(state: GameState): GameState {
  return { ...state, phase: 'finished', activePlayerId: null, turnPlayerId: null, stealsThisTurn: 0 };
}

/** In a keep-swapping round a locked gift stays put, so its holder has no move either. */
function canSwap(state: GameState): boolean {
  const held = heldBy(state, state.activePlayerId!)!;
  return !state.gifts[held].locked && Object.keys(state.gifts).some((id) => refusal(state, id) === null);
}

function requirePhase(state: GameState, phase: 'playing' | 'redemption') {
  if (state.phase !== phase) fail('wrongPhase', `That move is only allowed while ${phase === 'playing' ? 'the main round is on' : 'in the redemption round'}.`);
}

export function applyAction(state: GameState, action: Action): GameState {
  switch (action.type) {
    case 'OPEN': {
      requirePhase(state, 'playing');
      const gift = getGift(state, action.giftId);
      const me = state.activePlayerId!;
      if (gift.opened) fail('notWrapped', 'That gift is already open.');
      if (heldBy(state, me)) fail('alreadyHolding', 'The active player already holds a gift.');
      if (typeof action.name !== 'string' || !action.name.trim()) fail('invalid', 'A gift name is required.');
      if (typeof action.categoryId !== 'string' || !action.categoryId) fail('invalid', 'A category is required.');

      const gifts = {
        ...state.gifts,
        [action.giftId]: { ...gift, opened: true, holderId: me, name: action.name.trim(), categoryId: action.categoryId },
      };
      const next: GameState = {
        ...state,
        gifts,
        stealsThisTurn: 0,
        blocked: state.settings.stealBack === 'notSameTurn' ? {} : state.blocked,
        history: [...state.history, { kind: 'open', actor: me, giftId: action.giftId }],
      };
      if (Object.values(gifts).every((g) => g.opened)) {
        const { finalRound } = state.settings;
        if (finalRound === 'off') return finish(next);
        const first = state.order[0];
        const last: GameState = { ...next, phase: 'redemption', turnIndex: 0, turnPlayerId: first, activePlayerId: first };
        return finalRound === 'chain' && !canSwap(last) ? finish(last) : last;
      }
      const turnIndex = state.turnIndex + 1;
      return { ...next, turnIndex, turnPlayerId: state.order[turnIndex], activePlayerId: state.order[turnIndex] };
    }

    case 'STEAL': {
      requirePhase(state, 'playing');
      const gift = checkTake(state, action.giftId);
      const me = state.activePlayerId!;
      const victim = gift.holderId!;
      const after = taken(state, gift, me);
      const blocked =
        state.settings.stealBack === 'allowed'
          ? state.blocked
          : { ...state.blocked, [victim]: [...(state.blocked[victim] ?? []), action.giftId] };
      return {
        ...state,
        gifts: { ...state.gifts, [action.giftId]: after },
        blocked,
        stealsThisTurn: state.stealsThisTurn + 1,
        activePlayerId: victim,
        history: [
          ...state.history,
          { kind: 'steal', actor: me, victim, giftId: action.giftId, stealCountAfter: after.stealCount, lockedNow: after.locked && !gift.locked },
        ],
      };
    }

    case 'SWAP': {
      requirePhase(state, 'redemption');
      const gift = checkTake(state, action.giftId);
      const me = state.activePlayerId!;
      const victim = gift.holderId!;
      const givenGiftId = heldBy(state, me)!;
      const after = taken(state, gift, me);
      const swapped: GameState = {
        ...state,
        gifts: {
          ...state.gifts,
          [action.giftId]: after,
          [givenGiftId]: { ...state.gifts[givenGiftId], holderId: victim },
        },
        history: [
          ...state.history,
          { kind: 'swap', actor: me, victim, giftId: action.giftId, givenGiftId, stealCountAfter: after.stealCount, lockedNow: after.locked && !gift.locked },
        ],
      };
      if (state.settings.finalRound !== 'chain') return finish(swapped);
      // The whole round counts as one turn for steal-back.
      const blocked =
        state.settings.stealBack === 'allowed'
          ? state.blocked
          : { ...state.blocked, [victim]: [...(state.blocked[victim] ?? []), action.giftId] };
      const passed: GameState = { ...swapped, blocked, activePlayerId: victim };
      return canSwap(passed) ? passed : finish(passed);
    }

    case 'KEEP': {
      requirePhase(state, 'redemption');
      const me = state.activePlayerId!;
      return finish({ ...state, history: [...state.history, { kind: 'keep', actor: me, giftId: heldBy(state, me)! }] });
    }

    case 'SKIP_PLAYER': {
      requirePhase(state, 'playing');
      const index = state.order.indexOf(action.playerId);
      if (index === -1) fail('notFound', 'No such player.');
      if (index <= state.turnIndex) fail('hadTurn', 'Only a player who has not had a turn can be skipped.');
      const order = [...state.order.filter((id) => id !== action.playerId), action.playerId];
      return { ...state, order, history: [...state.history, { kind: 'skip', actor: action.playerId }] };
    }

    case 'END_GAME': {
      if (state.phase === 'finished') fail('wrongPhase', 'The game is already over.');
      return finish({ ...state, history: [...state.history, { kind: 'end' }] });
    }

    default:
      return fail('invalid', 'Unknown action.');
  }
}

export function replay(setup: Setup, actions: Action[]): GameState {
  return actions.reduce(applyAction, initialState(setup));
}

export function validMoves(state: GameState): ValidMoves {
  const moves: ValidMoves = { canOpen: [], canSteal: [], offLimits: [], canKeep: state.phase === 'redemption' };
  if (state.phase === 'finished') return moves;
  const ids = Object.keys(state.gifts).sort((a, b) => state.gifts[a].number - state.gifts[b].number);
  for (const giftId of ids) {
    if (!state.gifts[giftId].opened) {
      if (state.phase === 'playing') moves.canOpen.push(giftId);
      continue;
    }
    const reason = refusal(state, giftId);
    if (reason) moves.offLimits.push({ giftId, reason });
    else moves.canSteal.push(giftId);
  }
  return moves;
}
