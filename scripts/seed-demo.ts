// Wipes the game and leaves an 8-player game started, ready to rehearse.
import { DB_PATH, PIN, PORT } from '../server/config';
import { openDb } from '../server/db';
import { Store } from '../server/state';
import { DEFAULT_SETTINGS } from '../shared/types';

const reset = { confirm: 'RESET' };
const setup = {
  name: 'Rehearsal Party',
  settings: DEFAULT_SETTINGS,
  players: ['Alex', 'Sam', 'Jordan', 'Priya', 'Lee', 'Mia', 'Noah', 'Zoe'].map((name) => ({ name })),
};

const base = `http://localhost:${PORT}`;
const running = await fetch(`${base}/api/state`).then((r) => r.ok, () => false);

if (running) {
  // Go through the server so its memory and every open screen update too.
  const send = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(`${base}/api${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...(PIN ? { 'x-admin-pin': PIN } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  };
  await send('POST', '/reset', reset);
  await send('PUT', '/setup', setup);
  await send('POST', '/shuffle');
  await send('POST', '/start');
} else {
  const store = new Store(openDb(DB_PATH));
  store.reset(reset);
  store.setup(setup);
  store.shuffle();
  store.start();
}

console.log(`Demo game started with 8 players (${running ? `via ${base}` : DB_PATH}).`);
