import { describe, expect, it } from 'vitest';
import { applyAction, EngineError, initialState, replay, stats, validMoves } from './engine';
import { DEFAULT_SETTINGS, type Action, type GameState, type Settings, type Setup } from './types';

const ids = (prefix: string, n: number) => Array.from({ length: n }, (_, i) => `${prefix}${i + 1}`);

function setup(n: number, settings: Partial<Settings> = {}): Setup {
  return {
    settings: { ...DEFAULT_SETTINGS, ...settings },
    players: ids('p', n),
    gifts: ids('g', n).map((id, i) => ({ id, number: i + 1 })),
  };
}

const open = (giftId: string): Action => ({ type: 'OPEN', giftId, name: `Name ${giftId}`, categoryId: 'c1' });
const steal = (giftId: string): Action => ({ type: 'STEAL', giftId });
const swap = (giftId: string): Action => ({ type: 'SWAP', giftId });
const keep: Action = { type: 'KEEP' };

const play = (s: Setup, ...actions: Action[]) => replay(s, actions);

function errorCode(state: GameState, action: Action): string {
  try {
    applyAction(state, action);
  } catch (e) {
    if (e instanceof EngineError) return e.code;
    throw e;
  }
  return 'NO_ERROR';
}

describe('flow', () => {
  it('3 players all open: redemption, then KEEP finishes', () => {
    const s = setup(3);
    let state = play(s, open('g1'), open('g2'), open('g3'));
    expect(state.phase).toBe('redemption');
    expect(state.activePlayerId).toBe('p1');
    expect(validMoves(state).canKeep).toBe(true);
    state = applyAction(state, keep);
    expect(state.phase).toBe('finished');
    expect(state.activePlayerId).toBeNull();
    expect(state.gifts.g1.holderId).toBe('p1');
    expect(state.gifts.g1.name).toBe('Name g1');
    expect(state.gifts.g1.categoryId).toBe('c1');
  });

  it('redemption off: finishes after the last open', () => {
    const state = play(setup(3, { finalRound: 'off' }), open('g1'), open('g2'), open('g3'));
    expect(state.phase).toBe('finished');
  });

  it('steal moves the gift, victim becomes active, turn does not advance until an open', () => {
    let state = play(setup(3), open('g1'), steal('g1'));
    expect(state.gifts.g1.holderId).toBe('p2');
    expect(state.activePlayerId).toBe('p1');
    expect(state.turnPlayerId).toBe('p2');
    expect(state.turnIndex).toBe(1);
    expect(state.stealsThisTurn).toBe(1);
    expect(state.history.at(-1)).toEqual({
      kind: 'steal', actor: 'p2', victim: 'p1', giftId: 'g1', stealCountAfter: 1, lockedNow: false,
    });
    state = applyAction(state, open('g2'));
    expect(state.turnIndex).toBe(2);
    expect(state.activePlayerId).toBe('p3');
    expect(state.stealsThisTurn).toBe(0);
  });
});

describe('locks', () => {
  it('the 3rd steal locks; a 4th throws locked', () => {
    const s = setup(5);
    let state = play(s, open('g1'), steal('g1'), open('g2'), steal('g1'), open('g3'), steal('g1'));
    expect(state.gifts.g1).toMatchObject({ stealCount: 3, locked: true, holderId: 'p4' });
    expect(state.history.at(-1)).toMatchObject({ lockedNow: true });
    state = applyAction(state, open('g4'));
    expect(errorCode(state, steal('g1'))).toBe('locked');
    expect(validMoves(state).offLimits).toContainEqual({ giftId: 'g1', reason: 'locked' });
  });

  it('null never locks, even after 10 steals', () => {
    const s = setup(3, { lockAfterSteals: null, stealBack: 'allowed' });
    const state = play(s, open('g1'), ...Array.from({ length: 10 }, () => steal('g1')));
    expect(state.gifts.g1).toMatchObject({ stealCount: 10, locked: false });
  });
});

describe('steal-back', () => {
  it('notSameTurn: blocked within the turn, allowed after an open', () => {
    let state = play(setup(4), open('g1'), steal('g1'));
    expect(errorCode(state, steal('g1'))).toBe('noStealBack');
    expect(validMoves(state).offLimits).toContainEqual({ giftId: 'g1', reason: 'noStealBack' });
    state = applyAction(state, open('g2'));
    state = applyAction(state, steal('g2'));
    // p1 is robbed of g2 now and may take back g1, lost in an earlier turn.
    expect(state.activePlayerId).toBe('p1');
    expect(errorCode(state, steal('g1'))).toBe('NO_ERROR');
  });

  it('never: the block persists into later turns and redemption', () => {
    const s = setup(3, { stealBack: 'never' });
    // p2 steals g1 from p1; p1 opens g2. p3 steals g2, so p1 is active again.
    const later = play(s, open('g1'), steal('g1'), open('g2'), steal('g2'));
    expect(later.activePlayerId).toBe('p1');
    expect(errorCode(later, steal('g1'))).toBe('noStealBack');
    const redemption = play(s, open('g1'), steal('g1'), open('g2'), open('g3'));
    expect(redemption.phase).toBe('redemption');
    expect(errorCode(redemption, swap('g1'))).toBe('noStealBack');
    expect(validMoves(redemption).canSteal).toEqual(['g3']);
  });

  it('allowed: an immediate steal-back works', () => {
    const state = play(setup(3, { stealBack: 'allowed' }), open('g1'), steal('g1'), steal('g1'));
    expect(state.gifts.g1.holderId).toBe('p1');
    expect(state.activePlayerId).toBe('p2');
  });
});

describe('chain limit', () => {
  it('maxStealsPerTurn = 1: the victim can only open', () => {
    const state = play(setup(4, { maxStealsPerTurn: 1 }), open('g1'), open('g2'), steal('g1'));
    expect(validMoves(state).canSteal).toEqual([]);
    expect(validMoves(state).offLimits).toContainEqual({ giftId: 'g2', reason: 'chainLimit' });
    expect(errorCode(state, steal('g2'))).toBe('chainLimit');
    expect(validMoves(state).canOpen).toEqual(['g3', 'g4']);
  });
});

describe('redemption swap', () => {
  const s = setup(3);
  const allOpen = [open('g1'), open('g2'), open('g3')];

  it('trades the gifts, counts a steal on the target only, and finishes', () => {
    const state = play(s, ...allOpen, swap('g3'));
    expect(state.phase).toBe('finished');
    expect(state.gifts.g3).toMatchObject({ holderId: 'p1', stealCount: 1 });
    expect(state.gifts.g1).toMatchObject({ holderId: 'p3', stealCount: 0 });
    expect(state.history.at(-1)).toMatchObject({ kind: 'swap', actor: 'p1', victim: 'p3', givenGiftId: 'g1' });
  });

  it('may lock the target', () => {
    const state = play(setup(3, { lockAfterSteals: 1 }), ...allOpen, swap('g3'));
    expect(state.gifts.g3.locked).toBe(true);
  });

  it('player 1 can give away a locked gift', () => {
    // p3 steals g1 from p1, then p1 steals g2 from p2; both lock. p2 opens g3.
    const state = play(setup(3, { lockAfterSteals: 1 }), open('g1'), open('g2'), steal('g1'), steal('g2'), open('g3'));
    expect(state.phase).toBe('redemption');
    expect(state.gifts.g2).toMatchObject({ holderId: 'p1', locked: true });
    const done = applyAction(state, swap('g3'));
    expect(done.gifts.g2.holderId).toBe('p2');
    expect(done.gifts.g3.holderId).toBe('p1');
    expect(done.gifts.g2.stealCount).toBe(1);
  });

  it('a locked target throws', () => {
    const state = play(setup(3, { lockAfterSteals: 1 }), open('g1'), open('g2'), steal('g2'), open('g3'));
    expect(state.phase).toBe('redemption');
    expect(errorCode(state, swap('g2'))).toBe('locked');
  });
});

describe('keep swapping', () => {
  const chain = (n: number, settings: Partial<Settings> = {}) => setup(n, { finalRound: 'chain', ...settings });
  const allOpen = (n: number) => ids('g', n).map(open);

  it('passes the choice to whoever received the gift, until someone keeps', () => {
    let state = play(chain(4), ...allOpen(4), swap('g3'));
    expect(state).toMatchObject({ phase: 'redemption', activePlayerId: 'p3' });
    expect(state.gifts.g1.holderId).toBe('p3');
    state = applyAction(state, swap('g4'));
    expect(state).toMatchObject({ phase: 'redemption', activePlayerId: 'p4' });
    state = applyAction(state, keep);
    expect(state.phase).toBe('finished');
    expect(state.history.at(-1)).toEqual({ kind: 'keep', actor: 'p4', giftId: 'g1' });
  });

  it('nobody can retake a gift lost in the round unless steal-back is allowed', () => {
    for (const stealBack of ['notSameTurn', 'never'] as const) {
      const state = play(chain(3, { stealBack }), ...allOpen(3), swap('g3'));
      expect(errorCode(state, swap('g3'))).toBe('noStealBack');
    }
    const state = play(chain(3, { stealBack: 'allowed' }), ...allOpen(3), swap('g3'));
    expect(errorCode(state, swap('g3'))).toBe('NO_ERROR');
  });

  it('ends by itself when the next person has nothing to take', () => {
    const state = play(chain(2), ...allOpen(2), swap('g2'));
    expect(state).toMatchObject({ phase: 'finished', activePlayerId: null });
  });

  it('a first player holding a locked gift has no final round', () => {
    const state = play(chain(3, { lockAfterSteals: 1 }), open('g1'), open('g2'), steal('g1'), steal('g2'), open('g3'));
    expect(state.phase).toBe('finished');
    expect(state.gifts.g2.holderId).toBe('p1');
  });
});

describe('illegal moves', () => {
  const s = setup(3);
  const start = initialState(s);
  const afterOne = play(s, open('g1'));

  it('opening when not allowed', () => {
    expect(errorCode(afterOne, open('g1'))).toBe('notWrapped');
    expect(errorCode(afterOne, open('nope'))).toBe('notFound');
    expect(errorCode(play(s, open('g1'), open('g2'), open('g3')), open('g1'))).toBe('wrongPhase');
    expect(errorCode(start, { type: 'OPEN', giftId: 'g1', name: '  ', categoryId: 'c1' })).toBe('invalid');
    expect(errorCode(start, { type: 'OPEN', giftId: 'g1', name: 'x', categoryId: '' })).toBe('invalid');
  });

  it('stealing a wrapped gift', () => {
    expect(errorCode(start, steal('g1'))).toBe('wrapped');
  });

  it('stealing your own gift', () => {
    const redemption = play(s, open('g1'), open('g2'), open('g3'));
    expect(errorCode(redemption, swap('g1'))).toBe('own');
    // In the main phase the active player holds nothing, so force it to check STEAL.
    const holding: GameState = { ...afterOne, activePlayerId: 'p1' };
    expect(errorCode(holding, steal('g1'))).toBe('own');
    expect(errorCode(holding, open('g2'))).toBe('alreadyHolding');
  });

  it('SWAP or KEEP outside redemption', () => {
    expect(errorCode(afterOne, swap('g1'))).toBe('wrongPhase');
    expect(errorCode(afterOne, keep)).toBe('wrongPhase');
  });

  it('anything after the game finishes, and unknown actions', () => {
    const done = play(s, { type: 'END_GAME' });
    expect(done.phase).toBe('finished');
    expect(errorCode(done, open('g1'))).toBe('wrongPhase');
    expect(errorCode(done, { type: 'END_GAME' })).toBe('wrongPhase');
    expect(errorCode(start, { type: 'BOGUS' } as unknown as Action)).toBe('invalid');
  });
});

describe('skip player', () => {
  it('moves a player who has not had a turn to the end', () => {
    const state = play(setup(4), { type: 'SKIP_PLAYER', playerId: 'p2' });
    expect(state.order).toEqual(['p1', 'p3', 'p4', 'p2']);
    expect(state.activePlayerId).toBe('p1');
    expect(state.history.at(-1)).toEqual({ kind: 'skip', actor: 'p2' });
  });

  it('rejects the current player, past players and chain victims', () => {
    const state = play(setup(4), open('g1'), open('g2'), steal('g1'));
    for (const playerId of ['p3', 'p2', 'p1']) {
      expect(errorCode(state, { type: 'SKIP_PLAYER', playerId })).toBe('hadTurn');
    }
    expect(errorCode(state, { type: 'SKIP_PLAYER', playerId: 'nope' })).toBe('notFound');
  });
});

function mulberry32(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomAction(state: GameState, rand: () => number): Action {
  const moves = validMoves(state);
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  if (state.phase === 'redemption') {
    return moves.canSteal.length && rand() < 0.7 ? swap(pick(moves.canSteal)) : keep;
  }
  const waiting = state.order.slice(state.turnIndex + 1);
  if (waiting.length && rand() < 0.05) return { type: 'SKIP_PLAYER', playerId: pick(waiting) };
  if (moves.canSteal.length && rand() < 0.65) return steal(pick(moves.canSteal));
  return open(pick(moves.canOpen));
}

function randomGame(seed: number): { s: Setup; actions: Action[] } {
  const rand = mulberry32(seed);
  const s = setup(2 + Math.floor(rand() * 12), {
    lockAfterSteals: rand() < 0.2 ? null : 1 + Math.floor(rand() * 4),
    stealBack: (['allowed', 'notSameTurn', 'never'] as const)[Math.floor(rand() * 3)],
    maxStealsPerTurn: rand() < 0.5 ? null : 1 + Math.floor(rand() * 3),
    finalRound: (['off', 'once', 'chain'] as const)[Math.floor(rand() * 3)],
  });
  const actions: Action[] = [];
  let state = initialState(s);
  // lockAfterSteals=null with stealBack=allowed can ping-pong, so cap the length.
  while (state.phase !== 'finished' && actions.length < 2000) {
    const action = randomAction(state, rand);
    actions.push(action);
    state = applyAction(state, action);
  }
  return { s, actions };
}

describe('random play', () => {
  it('wrapped gifts always equal empty-handed players and the game always ends', () => {
    for (let seed = 1; seed <= 300; seed++) {
      const { s, actions } = randomGame(seed);
      let state = initialState(s);
      for (const action of actions) {
        state = applyAction(state, action);
        const gifts = Object.values(state.gifts);
        const holders = gifts.filter((g) => g.holderId).map((g) => g.holderId);
        expect(new Set(holders).size).toBe(holders.length);
        expect(gifts.filter((g) => !g.opened).length).toBe(state.order.length - holders.length);
        if (state.phase === 'playing') {
          expect(holders).not.toContain(state.activePlayerId);
          expect(validMoves(state).canOpen.length).toBeGreaterThan(0);
        }
      }
      expect(state.phase).toBe('finished');
    }
  });

  it('undo: replaying all but the last action gives the previous state, without mutation', () => {
    const { s, actions } = randomGame(7);
    let state = initialState(s);
    for (let i = 0; i < actions.length; i++) {
      const snapshot = structuredClone(state);
      const next = applyAction(state, actions[i]);
      expect(state).toEqual(snapshot);
      expect(replay(s, actions.slice(0, i + 1).slice(0, -1))).toEqual(snapshot);
      state = next;
    }
  });
});

describe('stats', () => {
  it('zero-steal games have no winners and list every gift as untouched', () => {
    const board = stats(play(setup(3), open('g1'), open('g2'), open('g3'), keep));
    expect(board.mostStolen).toEqual([]);
    expect(board.topThief).toEqual([]);
    expect(board.mostRobbed).toEqual([]);
    expect(board.untouched).toEqual(['g1', 'g2', 'g3']);
    expect(board.takeHome).toEqual([
      { playerId: 'p1', giftId: 'g1' },
      { playerId: 'p2', giftId: 'g2' },
      { playerId: 'p3', giftId: 'g3' },
    ]);
  });

  it('lists ties together', () => {
    // p1 is robbed twice: by p2 (g1) and by p3 (g2).
    const board = stats(play(setup(4), open('g1'), steal('g1'), open('g2'), steal('g2'), open('g3'), open('g4'), keep));
    expect(board.mostStolen).toEqual([{ rank: 1, value: 1, ids: ['g1', 'g2'] }]);
    expect(board.topThief).toEqual([{ rank: 1, value: 1, ids: ['p2', 'p3'] }]);
    expect(board.mostRobbed).toEqual([{ rank: 1, value: 2, ids: ['p1'] }]);
    expect(board.untouched).toEqual(['g3', 'g4']);
  });

  it('counts swaps for thief and robbed', () => {
    const board = stats(play(setup(3), open('g1'), open('g2'), open('g3'), swap('g2')));
    expect(board.topThief).toEqual([{ rank: 1, value: 1, ids: ['p1'] }]);
    expect(board.mostRobbed).toEqual([{ rank: 1, value: 1, ids: ['p2'] }]);
    expect(board.mostStolen).toEqual([{ rank: 1, value: 1, ids: ['g2'] }]);
  });

  // Gifts g1..g4 stolen 3, 2, 1, 1 times and g5 never (locks off, steal-back on).
  const ladder = (counts: number[]) => {
    const s = setup(counts.length + 1, { lockAfterSteals: null, stealBack: 'allowed', finalRound: 'off' });
    const actions = counts.flatMap((n, i) => [open(`g${i + 1}`), ...Array.from({ length: n }, () => steal(`g${i + 1}`))]);
    // Each open leaves the next turn player empty-handed, so they can start the next round of steals.
    return stats(play(s, ...actions));
  };

  it('ranks the top 3 places, with ties sharing a place', () => {
    expect(ladder([3, 2, 1, 1]).mostStolen).toEqual([
      { rank: 1, value: 3, ids: ['g1'] },
      { rank: 2, value: 2, ids: ['g2'] },
      { rank: 3, value: 1, ids: ['g3', 'g4'] },
    ]);
  });

  it('a tie uses up places: two firsts are followed by third', () => {
    expect(ladder([2, 2, 1]).mostStolen).toEqual([
      { rank: 1, value: 2, ids: ['g1', 'g2'] },
      { rank: 3, value: 1, ids: ['g3'] },
    ]);
  });

  it('stops after third place', () => {
    expect(ladder([4, 3, 2, 1]).mostStolen.map((p) => p.ids)).toEqual([['g1'], ['g2'], ['g3']]);
  });

  it('shows no gift for players who never got one', () => {
    const board = stats(play(setup(2), open('g1'), { type: 'END_GAME' }));
    expect(board.takeHome).toEqual([
      { playerId: 'p1', giftId: 'g1' },
      { playerId: 'p2', giftId: null },
    ]);
  });
});
