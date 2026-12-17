import { randomInt, randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { describeEntry } from '../shared/describe';
import { applyAction, replay, stats, validMoves } from '../shared/engine';
import { THEMES, type Action, type BroadcastPayload, type Category, type GameState, type Player, type Settings, type Status, type ThemeId } from '../shared/types';
import { seed, transaction } from './db';

export class HttpError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

const bad = (message: string) => new HttpError(400, 'invalid', message);
const conflict = (code: string, message: string) => new HttpError(409, code, message);
const missing = (what: string) => new HttpError(404, 'notFound', `No such ${what}.`);

function text(value: unknown, field: string, max = 60): string {
  if (typeof value !== 'string' || !value.trim()) throw bad(`${field} is required.`);
  return value.trim().slice(0, max);
}

function parseSettings(input: unknown): Settings {
  const s = (input ?? {}) as Partial<Settings>;
  const limit = (v: unknown) => v === null || (Number.isInteger(v) && (v as number) >= 1 && (v as number) <= 10);
  if (!limit(s.lockAfterSteals)) throw bad('lockAfterSteals must be 1–10 or null.');
  if (!limit(s.maxStealsPerTurn)) throw bad('maxStealsPerTurn must be 1–10 or null.');
  if (!['allowed', 'notSameTurn', 'never'].includes(s.stealBack as string)) throw bad('Unknown stealBack value.');
  if (typeof s.redemptionRound !== 'boolean') throw bad('redemptionRound must be true or false.');
  return {
    lockAfterSteals: s.lockAfterSteals!,
    stealBack: s.stealBack!,
    maxStealsPerTurn: s.maxStealsPerTurn!,
    redemptionRound: s.redemptionRound,
  };
}

/** Rebuilds a move from its known fields, so nothing else from the request is checked or saved. */
function parseAction(input: unknown): Action {
  const a = (input ?? {}) as Record<string, unknown>;
  const id = (field: string) => {
    const value = a[field];
    if (typeof value !== 'string' || !value) throw bad(`${field} is required.`);
    return value;
  };
  switch (a.type) {
    case 'OPEN':
      return { type: a.type, giftId: id('giftId'), name: text(a.name, 'Gift name', 60), categoryId: id('categoryId') };
    case 'STEAL':
    case 'SWAP':
      return { type: a.type, giftId: id('giftId') };
    case 'SKIP_PLAYER':
      return { type: a.type, playerId: id('playerId') };
    case 'KEEP':
    case 'END_GAME':
      return { type: a.type };
    default:
      throw bad('Unknown move.');
  }
}

interface EventRow { name: string; settings_json: string; status: Status; theme: ThemeId }
interface OverrideRow { gift_id: string; name: string | null; category_id: string | null }

/** Holds the current game in memory and rebuilds it from the database after every change. */
export class Store {
  private game: GameState | null = null;

  constructor(private db: DatabaseSync) {
    this.rebuild();
  }

  private event() {
    return this.db.prepare('SELECT name, settings_json, status, theme FROM event').get() as unknown as EventRow;
  }
  private players() {
    return this.db.prepare('SELECT id, name FROM players ORDER BY turn_position').all() as unknown as Player[];
  }
  private categories() {
    return this.db.prepare('SELECT id, name, icon FROM categories ORDER BY sort').all() as unknown as Category[];
  }
  private actions(): Action[] {
    const rows = this.db.prepare('SELECT payload_json FROM actions ORDER BY seq').all() as { payload_json: string }[];
    return rows.map((r) => JSON.parse(r.payload_json));
  }

  private rebuild() {
    const event = this.event();
    if (event.status === 'setup') {
      this.game = null;
      return;
    }
    const gifts = this.db.prepare('SELECT id, number FROM gifts ORDER BY number').all() as { id: string; number: number }[];
    this.game = replay(
      { settings: JSON.parse(event.settings_json), players: this.players().map((p) => p.id), gifts },
      this.actions(),
    );
    this.db.prepare('UPDATE event SET status = ?').run(this.game.phase);
  }

  /** The game with display-only edits merged in. */
  private view(): GameState | null {
    if (!this.game) return null;
    const gifts = { ...this.game.gifts };
    for (const o of this.db.prepare('SELECT * FROM gift_overrides').all() as unknown as OverrideRow[]) {
      const gift = gifts[o.gift_id];
      if (!gift?.opened) continue;
      gifts[o.gift_id] = { ...gift, name: o.name ?? gift.name, categoryId: o.category_id ?? gift.categoryId };
    }
    return { ...this.game, gifts };
  }

  payload(): BroadcastPayload {
    const event = this.event();
    const players = this.players();
    const game = this.view();
    const last = game?.history.at(-1);
    return {
      status: game?.phase ?? 'setup',
      event: { name: event.name, settings: JSON.parse(event.settings_json), theme: event.theme },
      players,
      categories: this.categories(),
      game,
      validMoves: game && validMoves(game),
      leaderboard: game && stats(game),
      lastAction: game && last ? describeEntry(last, game, players) : null,
    };
  }

  private requireSetup() {
    if (this.game) throw conflict('started', 'The game has already started.');
  }

  private requireGame() {
    if (!this.game) throw conflict('notStarted', 'The game has not started.');
    return this.game;
  }

  setup(body: any) {
    this.requireSetup();
    const name = text(body?.name, 'Event name', 80);
    const settings = parseSettings(body?.settings);
    if (!Array.isArray(body?.players) || body.players.length > 200) throw bad('players must be a list.');
    const existing = new Set(this.players().map((p) => p.id));
    const players: Player[] = body.players.map((p: any, i: number) => {
      // delete() so a repeated id cannot be claimed twice.
      const id = typeof p?.id === 'string' && existing.delete(p.id) ? p.id : randomUUID();
      return { id, name: typeof p?.name === 'string' && p.name.trim() ? p.name.trim().slice(0, 60) : `Player ${i + 1}` };
    });
    transaction(this.db, () => {
      this.db.prepare('UPDATE event SET name = ?, settings_json = ?').run(name, JSON.stringify(settings));
      this.db.exec('DELETE FROM players');
      const insert = this.db.prepare('INSERT INTO players VALUES (?, ?, ?)');
      players.forEach((p, i) => insert.run(p.id, p.name, i));
    });
  }

  setTheme(body: any) {
    if (!THEMES.some((t) => t.id === body?.theme)) throw bad('Unknown theme.');
    this.db.prepare('UPDATE event SET theme = ?').run(body.theme);
  }

  shuffle() {
    this.requireSetup();
    const ids = this.players().map((p) => p.id);
    for (let i = ids.length - 1; i > 0; i--) {
      const j = randomInt(i + 1);
      [ids[i], ids[j]] = [ids[j], ids[i]];
    }
    const update = this.db.prepare('UPDATE players SET turn_position = ? WHERE id = ?');
    transaction(this.db, () => ids.forEach((id, i) => update.run(i, id)));
  }

  start() {
    this.requireSetup();
    const count = this.players().length;
    if (count < 2) throw conflict('tooFewPlayers', 'Add at least 2 players.');
    transaction(this.db, () => {
      const insert = this.db.prepare('INSERT INTO gifts VALUES (?, ?)');
      for (let n = 1; n <= count; n++) insert.run(`g${n}`, n);
      this.db.prepare("UPDATE event SET status = 'playing'").run();
    });
    this.rebuild();
  }

  act(body: any) {
    const game = this.requireGame();
    const action = parseAction(body);
    applyAction(game, action); // throws if illegal
    if (action.type === 'OPEN' && !this.categories().some((c) => c.id === action.categoryId)) {
      throw bad('No such category.');
    }
    transaction(this.db, () => {
      if (action.type === 'OPEN') this.db.prepare('DELETE FROM gift_overrides WHERE gift_id = ?').run(action.giftId);
      this.db.prepare('INSERT INTO actions(payload_json, created_at) VALUES (?, ?)').run(JSON.stringify(action), new Date().toISOString());
    });
    this.rebuild();
  }

  undo() {
    const { changes } = this.db.prepare('DELETE FROM actions WHERE seq = (SELECT MAX(seq) FROM actions)').run();
    if (!changes) throw conflict('nothingToUndo', 'Nothing to undo.');
    this.rebuild();
  }

  editGift(id: string, body: any) {
    const gift = this.requireGame().gifts[id];
    if (!gift) throw missing('gift');
    if (!gift.opened) throw bad('Only opened gifts can be edited.');
    const name = body?.name === undefined ? null : text(body.name, 'Gift name');
    const categoryId = body?.categoryId === undefined ? null : String(body.categoryId);
    if (categoryId !== null && !this.categories().some((c) => c.id === categoryId)) throw bad('No such category.');
    this.db.prepare(`
      INSERT INTO gift_overrides VALUES (?, ?, ?)
      ON CONFLICT(gift_id) DO UPDATE SET name = COALESCE(excluded.name, name), category_id = COALESCE(excluded.category_id, category_id)
    `).run(id, name, categoryId);
  }

  editPlayer(id: string, body: any) {
    const { changes } = this.db.prepare('UPDATE players SET name = ? WHERE id = ?').run(text(body?.name, 'Player name'), id);
    if (!changes) throw missing('player');
  }

  addCategory(body: any) {
    const name = text(body?.name, 'Category name', 24);
    const icon = text(body?.icon, 'Emoji', 16);
    this.db.prepare('INSERT INTO categories VALUES (?, ?, ?, (SELECT COALESCE(MAX(sort), 0) + 1 FROM categories))')
      .run(randomUUID(), name, icon);
  }

  editCategory(id: string, body: any) {
    const name = body?.name === undefined ? null : text(body.name, 'Category name', 24);
    const icon = body?.icon === undefined ? null : text(body.icon, 'Emoji', 16);
    const { changes } = this.db.prepare('UPDATE categories SET name = COALESCE(?, name), icon = COALESCE(?, icon) WHERE id = ?')
      .run(name, icon, id);
    if (!changes) throw missing('category');
  }

  deleteCategory(id: string) {
    const categories = this.categories();
    if (!categories.some((c) => c.id === id)) throw missing('category');
    if (categories.length === 1) throw conflict('lastCategory', 'Keep at least one category.');
    const used =
      this.actions().some((a) => a.type === 'OPEN' && a.categoryId === id) ||
      this.db.prepare('SELECT 1 FROM gift_overrides WHERE category_id = ?').get(id);
    if (used) throw conflict('categoryInUse', 'A gift uses that category.');
    this.db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  }

  reset(body: any) {
    if (body?.confirm !== 'RESET') throw bad('Send { "confirm": "RESET" } to reset.');
    transaction(this.db, () => {
      for (const table of ['event', 'players', 'categories', 'gifts', 'gift_overrides', 'actions']) {
        this.db.exec(`DELETE FROM ${table}`);
      }
      seed(this.db);
    });
    this.rebuild();
  }
}
