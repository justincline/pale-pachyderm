import { mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { io as connect } from 'socket.io-client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, type BroadcastPayload } from '../shared/types';
import { createApp } from './routes';

let dir: string;
let app: ReturnType<typeof createApp>;
let base: string;

async function boot(pin?: string) {
  app = createApp({ dbPath: join(dir, 'game.db'), pin });
  await new Promise<void>((resolve) => app.server.listen(0, resolve));
  base = `http://localhost:${(app.server.address() as AddressInfo).port}`;
}

async function call(method: string, path: string, body?: unknown, headers: Record<string, string> = {}) {
  const res = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', ...headers },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return { status: res.status, body: (await res.json()) as any };
}

const state = async () => (await call('GET', '/api/state')).body as BroadcastPayload;

async function startGame() {
  await call('PUT', '/api/setup', {
    name: 'Test Party',
    settings: DEFAULT_SETTINGS,
    players: [{ name: 'Alex' }, { name: 'Sam' }, { name: 'Jordan' }],
  });
  return (await call('POST', '/api/start')).body as BroadcastPayload;
}

const open = (giftId: string, categoryId: string, name = 'Speaker') => ({ type: 'OPEN', giftId, name, categoryId });

beforeEach(async () => {
  dir = mkdtempSync(join(tmpdir(), 'we-'));
  await boot();
});
afterEach(async () => {
  await app.close();
  rmSync(dir, { recursive: true, force: true });
});

describe('server', () => {
  it('starts in setup with seeded categories', async () => {
    const s = await state();
    expect(s.status).toBe('setup');
    expect(s.event.name).toBe('Pale Pachyderm');
    expect(s.game).toBeNull();
    expect(s.categories.map((c) => c.name)).toEqual(
      ['Gift Card', 'Drinks', 'Food', 'Home', 'Gag', 'Other'],
    );
  });

  it('start, action, illegal action 400, undo, restart keeps the same state', async () => {
    let s = await startGame();
    expect(s.status).toBe('playing');
    expect(Object.keys(s.game!.gifts)).toHaveLength(3);
    const cat = s.categories[0].id;

    expect((await call('POST', '/api/undo')).status).toBe(409);
    await call('POST', '/api/actions', open('g1', cat));
    const illegal = await call('POST', '/api/actions', { type: 'STEAL', giftId: 'g2' });
    expect(illegal).toMatchObject({ status: 400, body: { code: 'wrapped' } });
    expect((await call('POST', '/api/actions', open('g2', 'nope'))).status).toBe(400);

    s = (await call('POST', '/api/actions', { type: 'STEAL', giftId: 'g1' })).body;
    expect(s.lastAction).toBe('Sam stole the Speaker from Alex (1/3)');
    s = (await call('POST', '/api/undo')).body;
    expect(s.lastAction).toBe('Alex opened #1: Speaker');
    expect(s.game!.gifts.g1.stealCount).toBe(0);

    await call('PATCH', '/api/gifts/g1', { name: 'Big Speaker' });
    const before = await state();
    expect(before.game!.gifts.g1.name).toBe('Big Speaker');
    await app.close();
    await boot();
    expect(await state()).toEqual(before);
  });

  it('a re-opened gift does not keep an override from before the undo', async () => {
    const s = await startGame();
    const cat = s.categories[0].id;
    await call('POST', '/api/actions', open('g1', cat, 'Mug'));
    await call('PATCH', '/api/gifts/g1', { name: 'Fancy Mug' });
    await call('POST', '/api/undo');
    const after = (await call('POST', '/api/actions', open('g1', cat, 'Socks'))).body as BroadcastPayload;
    expect(after.game!.gifts.g1.name).toBe('Socks');
  });

  it('will not edit a wrapped gift or delete a category in use', async () => {
    const s = await startGame();
    const cat = s.categories[0].id;
    expect((await call('PATCH', '/api/gifts/g1', { name: 'x' })).status).toBe(400);
    await call('POST', '/api/actions', open('g1', cat));
    expect((await call('DELETE', `/api/categories/${cat}`)).status).toBe(409);
    expect((await call('DELETE', `/api/categories/${s.categories[1].id}`)).status).toBe(200);
  });

  it('guards setup routes and reset', async () => {
    expect((await call('POST', '/api/start')).status).toBe(409);
    await startGame();
    expect((await call('POST', '/api/shuffle')).status).toBe(409);
    expect((await call('PUT', '/api/setup', { name: 'x', settings: DEFAULT_SETTINGS, players: [] })).status).toBe(409);
    expect((await call('POST', '/api/reset', {})).status).toBe(400);
    const s = (await call('POST', '/api/reset', { confirm: 'RESET' })).body as BroadcastPayload;
    expect(s.status).toBe('setup');
    expect(s.players).toEqual([]);
  });

  it('theme: defaults to evergreen, changes during play, survives a restart, rejects unknown', async () => {
    expect((await state()).event.theme).toBe('evergreen');
    await startGame();
    expect((await call('PATCH', '/api/theme', { theme: 'frost' })).body.event.theme).toBe('frost');
    expect((await call('PATCH', '/api/theme', { theme: 'beige' })).status).toBe(400);
    await app.close();
    await boot();
    expect((await state()).event.theme).toBe('frost');
  });

  it('keeps a game saved before themes existed', async () => {
    await startGame();
    await app.close();
    const old = new DatabaseSync(join(dir, 'game.db'));
    old.exec('ALTER TABLE event DROP COLUMN theme');
    old.close();
    await boot();
    const s = await state();
    expect(s.status).toBe('playing');
    expect(s.event.theme).toBe('evergreen');
  });

  it.each([['christmas', 'evergreen'], ['hanukkah', 'frost']])('carries a saved %s theme over to %s, and resets to evergreen', async (old, renamed) => {
    await app.close();
    const db = new DatabaseSync(join(dir, 'game.db'));
    // As an earlier version left it: old value, and 'christmas' as the column default.
    db.exec("ALTER TABLE event DROP COLUMN theme; ALTER TABLE event ADD COLUMN theme TEXT NOT NULL DEFAULT 'christmas'");
    db.prepare('UPDATE event SET theme = ?').run(old);
    db.close();
    await boot();
    expect((await state()).event.theme).toBe(renamed);
    expect((await call('POST', '/api/reset', { confirm: 'RESET' })).body.event.theme).toBe('evergreen');
  });

  it('rejects bad settings', async () => {
    const bad = { ...DEFAULT_SETTINGS, lockAfterSteals: 11 };
    expect((await call('PUT', '/api/setup', { name: 'x', settings: bad, players: [] })).status).toBe(400);
  });

  it('rejects an unknown final round', async () => {
    const bad = { ...DEFAULT_SETTINGS, finalRound: 'forever' };
    expect((await call('PUT', '/api/setup', { name: 'x', settings: bad, players: [] })).status).toBe(400);
  });

  it.each([[true, 'once'], [false, 'off']])('carries a saved redemption switch (%s) over to %s', async (redemptionRound, finalRound) => {
    await startGame();
    await app.close();
    const db = new DatabaseSync(join(dir, 'game.db'));
    const { finalRound: _, ...rest } = DEFAULT_SETTINGS;
    db.prepare('UPDATE event SET settings_json = ?').run(JSON.stringify({ ...rest, redemptionRound }));
    db.close();
    await boot();
    expect((await state()).event.settings).toEqual({ ...DEFAULT_SETTINGS, finalRound });
  });

  it('pushes state on connect and after every change', async () => {
    const socket = connect(base, { transports: ['websocket'] });
    const received: BroadcastPayload[] = [];
    const next = () => new Promise<void>((resolve) => socket.once('state', () => resolve()));
    socket.on('state', (p) => received.push(p));
    await next();
    const changed = next();
    await call('POST', '/api/categories', { name: 'Books', icon: '📚' });
    await changed;
    expect(received.at(-1)!.categories.at(-1)!.name).toBe('Books');
    socket.close();
  });

  it('requires the PIN on writes only when one is set', async () => {
    await app.close();
    await boot('1234');
    expect((await call('GET', '/api/state')).status).toBe(200);
    expect((await call('POST', '/api/shuffle')).status).toBe(401);
    expect((await call('POST', '/api/shuffle', undefined, { 'x-admin-pin': '1234' })).status).toBe(200);
  });

  it('refuses writes that are not JSON, so other sites cannot send them', async () => {
    await startGame();
    await call('POST', '/api/actions', open('g1', 'c1'));
    const before = await state();
    for (const headers of [{}, { 'content-type': 'text/plain' }, { 'content-type': 'application/x-www-form-urlencoded' }] as Record<string, string>[]) {
      const res = await fetch(base + '/api/undo', { method: 'POST', headers });
      expect(res.status).toBe(415);
      expect(((await res.json()) as { code: string }).code).toBe('contentType');
    }
    expect((await state()).game!.history).toEqual(before.game!.history);
  });

  it('accepts JSON writes with no body and with a charset', async () => {
    await startGame();
    await call('POST', '/api/actions', open('g1', 'c1'));
    expect((await call('POST', '/api/undo')).status).toBe(200); // header, no body
    const res = await fetch(base + '/api/actions', {
      method: 'POST',
      headers: { 'content-type': 'Application/JSON; charset=utf-8' },
      body: JSON.stringify(open('g1', 'c1')),
    });
    expect(res.status).toBe(200);
  });

  const storedActions = () => {
    const db = new DatabaseSync(join(dir, 'game.db'));
    const rows = db.prepare('SELECT payload_json FROM actions ORDER BY seq').all() as { payload_json: string }[];
    db.close();
    return rows.map((r) => JSON.parse(r.payload_json));
  };

  it('stores only the fields a move needs, with the gift name trimmed to 60 characters', async () => {
    await startGame();
    const long = '  ' + 'x'.repeat(100) + '  ';
    expect((await call('POST', '/api/actions', { ...open('g1', 'c1', long), evil: '<script>', extra: { a: 1 } })).status).toBe(200);
    expect((await call('POST', '/api/actions', { type: 'STEAL', giftId: 'g1', junk: true })).status).toBe(200);
    expect(storedActions()).toEqual([
      { type: 'OPEN', giftId: 'g1', name: 'x'.repeat(60), categoryId: 'c1' },
      { type: 'STEAL', giftId: 'g1' },
    ]);
    expect((await state()).game!.gifts.g1.name).toBe('x'.repeat(60));
  });

  it('rejects malformed moves with 400', async () => {
    await startGame();
    for (const body of [[], 'OPEN', { type: 'DANCE' }, { type: 'STEAL' }, { type: 'STEAL', giftId: 7 },
      { type: 'SKIP_PLAYER' }, open('g1', 'c1', '   ')]) {
      const res = await call('POST', '/api/actions', body);
      expect(res.status).toBe(400);
    }
    expect(storedActions()).toEqual([]);
  });

  it('lists LAN addresses without needing the PIN', async () => {
    await app.close();
    await boot('1234');
    const res = await call('GET', '/api/addresses');
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.hosts)).toBe(true);
    expect(res.body.hosts.every((h: unknown) => typeof h === 'string' && !String(h).startsWith('127.'))).toBe(true);
  });

  it('adds a category during play, and Whoops keeps it', async () => {
    await startGame();
    const added = (await call('POST', '/api/categories', { name: 'Books', icon: '📚' })).body as BroadcastPayload;
    const books = added.categories.at(-1)!;
    expect((await call('POST', '/api/actions', open('g1', books.id))).status).toBe(200);
    const undone = (await call('POST', '/api/undo')).body as BroadcastPayload;
    expect(undone.categories.at(-1)).toEqual(books);
  });
});
