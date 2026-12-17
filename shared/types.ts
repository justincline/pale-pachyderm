export type StealBack = 'allowed' | 'notSameTurn' | 'never';

/** After the last open: nothing, one swap-or-keep, or swaps passed on until someone keeps. */
export type FinalRound = 'off' | 'once' | 'chain';

export interface Settings {
  lockAfterSteals: number | null;
  stealBack: StealBack;
  maxStealsPerTurn: number | null;
  finalRound: FinalRound;
}

export const DEFAULT_SETTINGS: Settings = {
  lockAfterSteals: 3,
  stealBack: 'notSameTurn',
  maxStealsPerTurn: null,
  finalRound: 'once',
};

/** Display-only look. Not a rule, so it can change at any time. */
export const THEMES = [
  { id: 'evergreen', name: 'Evergreen' },
  { id: 'frost', name: 'Frost' },
  { id: 'confetti', name: 'Confetti' },
  { id: 'stone', name: 'Stone' },
] as const;

export type ThemeId = (typeof THEMES)[number]['id'];

export interface Setup {
  settings: Settings;
  /** Player ids in starting turn order. */
  players: string[];
  gifts: { id: string; number: number }[];
}

export type Action =
  | { type: 'OPEN'; giftId: string; name: string; categoryId: string }
  | { type: 'STEAL'; giftId: string }
  | { type: 'SWAP'; giftId: string }
  | { type: 'KEEP' }
  | { type: 'SKIP_PLAYER'; playerId: string }
  | { type: 'END_GAME' };

export interface Gift {
  number: number;
  opened: boolean;
  name?: string;
  categoryId?: string;
  holderId: string | null;
  stealCount: number;
  locked: boolean;
}

export type HistoryEntry =
  | { kind: 'open'; actor: string; giftId: string }
  | { kind: 'steal'; actor: string; victim: string; giftId: string; stealCountAfter: number; lockedNow: boolean }
  | { kind: 'swap'; actor: string; victim: string; giftId: string; givenGiftId: string; stealCountAfter: number; lockedNow: boolean }
  | { kind: 'keep'; actor: string; giftId: string }
  | { kind: 'skip'; actor: string }
  | { kind: 'end' };

export type Phase = 'playing' | 'redemption' | 'finished';

export interface GameState {
  settings: Settings;
  phase: Phase;
  order: string[];
  turnIndex: number;
  turnPlayerId: string | null;
  activePlayerId: string | null;
  stealsThisTurn: number;
  blocked: Record<string, string[]>;
  gifts: Record<string, Gift>;
  history: HistoryEntry[];
}

export type OffLimitsReason = 'locked' | 'noStealBack' | 'chainLimit' | 'own';

export interface ValidMoves {
  canOpen: string[];
  /** Steal targets, or swap targets during redemption. */
  canSteal: string[];
  offLimits: { giftId: string; reason: OffLimitsReason }[];
  canKeep: boolean;
}

export interface Place {
  /** 1, 2 or 3. Ties share a rank and use up the places after it (1, 1, 3). */
  rank: number;
  value: number;
  ids: string[];
}

/** The top 3 places, best first. Empty when nobody scored. */
export type Award = Place[];

export interface Leaderboard {
  mostStolen: Award;
  topThief: Award;
  mostRobbed: Award;
  untouched: string[];
  takeHome: { playerId: string; giftId: string | null }[];
}

export interface Player {
  id: string;
  name: string;
}

export interface Category {
  id: string;
  name: string;
  icon: string;
}

export type Status = 'setup' | Phase;

export interface BroadcastPayload {
  status: Status;
  event: { name: string; settings: Settings; theme: ThemeId };
  players: Player[];
  categories: Category[];
  game: GameState | null;
  validMoves: ValidMoves | null;
  leaderboard: Leaderboard | null;
  lastAction: string | null;
}
