// Plays fixed, scripted games on a throwaway database and saves a picture of every screen to shots/<label>/.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { chromium, type Page } from 'playwright';
import { createApp } from '../server/routes';
import { DEFAULT_SETTINGS, THEMES, type Action, type BroadcastPayload } from '../shared/types';

const label = process.argv[2];
if (!label) throw new Error('Usage: npm run shots <label>');
const root = resolve(import.meta.dirname, '..');
const out = join(root, 'shots', label);
execFileSync('npx', ['vite', 'build'], { cwd: root, stdio: 'ignore' });
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const dir = mkdtempSync(join(tmpdir(), 'shots-'));
const app = createApp({ dbPath: join(dir, 'game.db') });
await new Promise<void>((done) => app.server.listen(0, done));
const base = `http://localhost:${(app.server.address() as AddressInfo).port}`;

async function send(method: string, path: string, body?: unknown): Promise<BroadcastPayload> {
  const res = await fetch(`${base}/api${path}`, {
    method,
    headers: { 'content-type': 'application/json' },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path}: ${res.status} ${await res.text()}`);
  return (await res.json()) as BroadcastPayload;
}

const NAMES = ['Jordan', 'Mia', 'Noah', 'Zoë', 'Ravi', 'Priya', 'Lee', 'Sam', 'Alex', 'Dana'];
const GIFTS = [
  'Bluetooth speaker', 'Crème brûlée torch', 'Fuzzy socks', 'Desk cactus', 'Hot sauce set',
  'Waffle maker', 'Llama mug', 'Jigsaw puzzle', 'Scented candle', 'Chocolate tower',
];
const LONG_PLAYERS = ['Bartholomew-Smythe Jones', 'Anastasia Konstantinova', 'Maximiliano Fernández', 'Zoë Featherstonehaugh', 'Christopher Vanderbilt', 'Persephone Oyelaran-Ng'];
const LONG_GIFTS = [
  'A very large and extremely soft weighted blanket, in navy',
  'Crème brûlée torch with six ramekins and a recipe booklet',
  'Commemorative plate featuring a surprisingly angry goose',
  'Supercalifragilisticexpialidocious-themed karaoke machine',
  'Jalapeño, habanero and ghost pepper hot sauce sampler box',
  'One thousand piece jigsaw puzzle of a single grey elephant',
];

const open = (n: number, names = GIFTS): Action =>
  ({ type: 'OPEN', giftId: `g${n}`, name: names[(n - 1) % names.length], categoryId: `c${((n - 1) % 6) + 1}` });
const steal = (n: number): Action => ({ type: 'STEAL', giftId: `g${n}` });

const act = async (...actions: Action[]) => {
  for (const action of actions) await send('POST', '/actions', action);
};

async function setup(players: string[], start = true) {
  await send('POST', '/reset', { confirm: 'RESET' });
  await send('PUT', '/setup', { name: 'Cline Family Exchange', settings: DEFAULT_SETTINGS, players: players.map((name) => ({ name })) });
  if (start) await send('POST', '/start');
}

const browser = await chromium.launch();
const viewport = async (width: number, height: number) => {
  const context = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', (e) => console.error('page error:', e.message));
  page.on('console', (m) => m.type() === 'error' && console.error('console:', m.text()));
  return page;
};
const tv = await viewport(1920, 1080);
const phone = await viewport(390, 844);
const small = await viewport(360, 500);

async function shot(page: Page, path: string, name: string, options: { full?: boolean; then?: () => Promise<unknown> } = {}) {
  await page.goto(base + path);
  await page.waitForSelector('#root > :not(.loading)');
  await page.evaluate(() => document.fonts.ready);
  await options.then?.();
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(out, `${name}.png`), fullPage: options.full });
  // The wall shrinks to fit: report how small its text ended up, against the 1.6vw floor.
  const small = await page.evaluate(() => {
    const el = document.querySelector('.wall .tag-text strong');
    return el ? parseFloat(getComputedStyle(el).fontSize) : null;
  });
  const finish = await page.evaluate(() => {
    const el = document.querySelector('.finished .leaderboard h2');
    return el ? parseFloat(getComputedStyle(el).fontSize) : null;
  });
  if (finish !== null && name.match(/finished/) && !name.startsWith('theme')) console.log(`${name}: smallest text ${((finish / 1920) * 100).toFixed(2)}vw`);
  if (small !== null && name.match(/^(tv-turn|big-wall|long-tv)$/)) console.log(`${name}: gift names at ${((small / 1920) * 100).toFixed(2)}vw`);
}

const themed = async (name: string) => {
  for (const { id } of THEMES) {
    await send('PATCH', '/theme', { theme: id });
    await shot(tv, '/display', `theme-${id}-${name}`);
  }
  await send('PATCH', '/theme', { theme: 'evergreen' });
};

await send('POST', '/reset', { confirm: 'RESET' });
await shot(phone, '/', 'home');

await setup(NAMES, false);
await shot(phone, '/admin', 'setup-phone', { full: true });
await shot(phone, '/admin', 'setup-phone-top');
await shot(phone, '/admin', 'setup-phone-rules', { then: () => phone.getByRole('combobox', { name: /^Redemption round/ }).evaluate((el) => el.scrollIntoView({ block: 'center' })) });
await shot(tv, '/display', 'tv-waiting');
await shot(phone, '/how-to', 'how-to', { full: true });

await send('POST', '/start');
await act(open(1), open(2), open(3), steal(1), open(4), open(5));
await shot(phone, '/admin', 'phone-turn');
await shot(phone, '/admin', 'phone-menu', { then: () => phone.getByRole('button', { name: 'Menu' }).click() });
await shot(phone, '/admin', 'phone-screens', {
  then: async () => {
    await phone.getByRole('button', { name: 'Menu' }).click();
    await phone.getByRole('button', { name: 'Screens' }).click();
  },
});
const openSheet = (page: Page) => async () => {
  await page.getByRole('button', { name: /^Open a gift/ }).first().click();
  await page.getByLabel('What is it?').fill('Scented candle');
};
await shot(phone, '/admin', 'phone-open-sheet', { then: openSheet(phone) });
await shot(small, '/admin', 'phone-360-open-sheet', { then: openSheet(small) });

await act(steal(1), steal(2)); // Priya takes the speaker, Zoë takes the torch: Mia is up.
await shot(phone, '/admin', 'phone-chain');
await shot(tv, '/display', 'tv-chain');
await act(open(6), steal(1)); // third steal locks the speaker
await shot(tv, '/display', 'tv-locked');
await act(open(7));
await shot(tv, '/display', 'tv-turn');
await themed('turn');
await act(open(8), open(9), open(10));
await shot(tv, '/display', 'tv-redemption');
await shot(phone, '/admin', 'phone-redemption');
await act({ type: 'SWAP', giftId: 'g2' });
await shot(tv, '/display', 'tv-finished');
await shot(phone, '/admin', 'phone-finished', { full: true });
await themed('finished');

await setup(NAMES);
await act(open(1), open(2), steal(1), open(3), { type: 'END_GAME' });
await shot(tv, '/display', 'tv-finished-early');

const thirty = Array.from({ length: 30 }, (_, i) => NAMES[i % 10] + (i >= 10 ? ` ${Math.floor(i / 10) + 1}` : ''));
await setup(thirty, false);
await shot(tv, '/display', 'big-waiting');
await send('POST', '/start');
for (let n = 1; n <= 30; n++) {
  await act(open(n));
  if (n % 6 === 3 && n < 30) await act(steal(n - 1), open(++n));
}
await shot(tv, '/display', 'big-wall');
await shot(phone, '/admin', 'big-phone', { full: true });
await act({ type: 'KEEP' });
await shot(tv, '/display', 'big-finished');

await setup(LONG_PLAYERS);
await act(open(1, LONG_GIFTS), open(2, LONG_GIFTS), steal(1), open(3, LONG_GIFTS), open(4, LONG_GIFTS), steal(2));
await shot(tv, '/display', 'long-tv');
await shot(phone, '/admin', 'long-phone');
await act(open(5, LONG_GIFTS), open(6, LONG_GIFTS), { type: 'KEEP' });
await shot(tv, '/display', 'long-finished');

await browser.close();
await app.close();
rmSync(dir, { recursive: true, force: true });
console.log(`Saved to shots/${label}/`);
