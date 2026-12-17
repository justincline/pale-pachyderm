# White Elephant Manager: Implementation Spec

You are building this app from scratch in this folder; it is empty apart from this file. Every rule decision has already been made with the owner. Where this spec is silent, choose the simplest option and record it in `DECISIONS.md`. Do not ask the owner.

## 0. Summary

This is a local web app for running one white elephant gift exchange.

- **Admin view (`/admin`)**: a single operator sets up the event and enters every move from a laptop or tablet.
- **Display view (`/display`)**: a read-only screen shown on a TV for the room. It updates live.
- It runs on one laptop on the home network and needs no internet or hosting. There is no data from past games: the app holds one game, and a reset clears it.

## 1. Stack (fixed)

| Concern | Choice |
|---|---|
| Runtime | Node 26 (already installed). Use TypeScript everywhere. |
| Server | Express + Socket.IO, run with `tsx` |
| Storage | **`node:sqlite`** (`DatabaseSync`, built into Node). Do not use `better-sqlite3`, which needs a native build. DB file: `data/game.db` (gitignored). |
| Client | Vite + React + TypeScript. Plain CSS or CSS modules, no UI kit. |
| Tests | Vitest |
| Package layout | One `package.json` (no workspaces) |

Scripts:
- `npm run dev`: the server on :3000 and Vite on :5173, with `/api` and `/socket.io` proxied to :3000. Use `concurrently`.
- `npm run build`: build the client to `dist/`.
- `npm start`: serve the API, sockets and the built client from :3000 on `0.0.0.0`.
- `npm test`: Vitest.

At startup, print every LAN IPv4 address in this form:
```
Admin:   http://192.168.1.20:3000/admin
Display: http://192.168.1.20:3000/display
```

## 2. Architecture: an action log

State is **never** mutated in place. The game is defined by a frozen setup and an append-only list of actions. The current state is always computed:

```ts
state = actions.reduce(applyAction, initialState(setup))
```

- `shared/engine.ts` is **pure**: no I/O, no randomness, no Date.now. Server and client both import it.
- The server validates each action by running it through the engine (an invalid move throws), then appends it to the DB, rebuilds the state and broadcasts it.
- **Whoops (undo)** deletes the newest action row, rebuilds and broadcasts. It can be pressed repeatedly, back to the start of the game.
- Gift names and categories, player names and categories can be edited **outside** the log. These are display data and do not affect the rules.

## 3. Rules (final, confirmed with the owner)

### Flow
1. **Setup:** event name, players, categories and rule settings. Gifts are created automatically, one per player, numbered `#1..#N`, all wrapped.
2. **Shuffle:** random turn order (server-side, `crypto.randomInt` Fisher–Yates). It can be re-rolled any number of times before the game starts.
3. **Main phase:** players take turns in order. On their turn, the **active player** either:
   - **Opens** a wrapped gift. The turn ends and play moves to the next player in order.
   - **Steals** an opened gift from someone else. The robbed player becomes the active player straight away and must open or steal. The turn continues until someone opens a gift.
4. When every player holds a gift, the main phase ends.
5. **Redemption round** (if enabled): the **first player in turn order** chooses once:
   - **Swap**: trade their gift for any other player's unlocked gift.
   - **Keep**: keep the gift they have.

   Either choice **ends the game immediately**. No chain follows.
6. **Finished:** the leaderboard is shown.

### Settings (event setup, each with a one-line explanation in the UI)

| Key | Type | Default | Meaning |
|---|---|---|---|
| `lockAfterSteals` | int 1–10, or `null` (never locks) | **3** | A gift locks when its steal count reaches this number. The thief who makes that steal keeps it. |
| `stealBack` | `'allowed' \| 'notSameTurn' \| 'never'` | **`'notSameTurn'`** | Whether a robbed player can take back the gift just taken from them |
| `maxStealsPerTurn` | int 1–10, or `null` (unlimited) | **`null`** | Once this many steals have happened in one turn, the active player must open a gift |
| `redemptionRound` | boolean | **true** | First player gets a final swap-or-keep |

### Precise rule semantics
- A **steal** is legal when all of these are true:
  - the gift is opened
  - the gift is not locked
  - the gift is held by someone other than the active player
  - the gift is not in `blocked[activePlayerId]`
  - `stealsThisTurn < maxStealsPerTurn` (when that limit is set)
- **On a steal:**
  - the gift moves to the thief
  - `stealCount++`
  - if `stealCount >= lockAfterSteals`, the gift locks
  - `stealsThisTurn++`
  - the victim becomes active
  - if `stealBack !== 'allowed'`, the gift is added to `blocked[victimId]`
- **On an open:**
  - the gift goes to the active player
  - the turn ends: `stealsThisTurn = 0`
  - if `stealBack === 'notSameTurn'`, clear all of `blocked`
  - advance `turnIndex`
- **`stealBack: 'never'`**: blocks persist for the whole game, including redemption.
- An **open** is legal when the gift is wrapped and the active player holds nothing. The active player in the main phase always holds nothing.
- **Invariant:** the number of wrapped gifts equals the number of players holding nothing. So an active player can always open a gift, and the game never gets stuck. Assert this in tests.
- **Redemption swap:**
  - The target gift must be opened, unlocked, held by someone else, and not blocked for player 1.
  - The gift player 1 is giving away **may** be locked. Locks only limit what can be taken.
  - The swap counts as a steal of the **target gift**: its `stealCount++`, it may lock, it counts as a steal for player 1 in "Top thief", and the other holder counts as robbed.
  - The gift player 1 gives away does **not** get a steal added.
  - If no legal target exists, the admin only sees "Keep".
- If `redemptionRound` is false, the game finishes when the last gift is opened.

### Actions

```ts
type Action =
  | { type: 'OPEN';  giftId: string; name: string; categoryId: string }
  | { type: 'STEAL'; giftId: string }
  | { type: 'SWAP';  giftId: string }            // redemption only
  | { type: 'KEEP' }                             // redemption only
  | { type: 'SKIP_PLAYER'; playerId: string }    // main phase; moves a player who hasn't had a turn to the end of the order (e.g. stepped out)
  | { type: 'END_GAME' }                         // admin escape hatch → finished
```

`OPEN` records the gift's name and category in the action, so a replay shows the details. Later edits made through `PATCH /api/gifts/:id` override what is displayed: keep a `giftOverrides` table and merge it in when the state is built.

`SKIP_PLAYER` is only legal for a player whose turn has not come yet. It is not legal for the current turn player or for anyone mid-chain.

## 4. Engine API (`shared/engine.ts`, `shared/types.ts`)

```ts
initialState(setup: Setup): GameState
applyAction(state: GameState, action: Action): GameState   // throws EngineError(code, message) if illegal
replay(setup: Setup, actions: Action[]): GameState
validMoves(state: GameState): {
  canOpen: string[];                                  // giftIds
  canSteal: string[];                                 // or swap targets in redemption
  offLimits: { giftId: string; reason: 'locked' | 'noStealBack' | 'chainLimit' | 'own' }[];
  canKeep: boolean;
}
stats(state: GameState): Leaderboard
```

`GameState` must include at least:
- `phase: 'playing' | 'redemption' | 'finished'`
- `order: string[]` (playerIds)
- `turnIndex`, `turnPlayerId`, `activePlayerId`, `stealsThisTurn`
- `blocked: Record<playerId, giftId[]>`
- `gifts: Record<giftId, { number; opened; name?; categoryId?; holderId: string | null; stealCount; locked }>`
- `history`: one entry per applied action, in a form ready to display. Example: `{ kind: 'steal', actor, victim, giftId, stealCountAfter, lockedNow }`. The display feed and the stats both come from this.

## 5. Leaderboard (`stats`)

1. 🏆 **Most stolen gift**: highest `stealCount`.
2. 🦹 **Top thief**: the player with the most steals made, swaps included.
3. 😭 **Most robbed**: the player stolen from the most times, swaps included.
4. 🛡️ **Untouched**: every gift whose `stealCount` is 0.

Then **"Who went home with what"**: every player in turn order, with their final gift's icon and name.

Rules for the awards:
- Ties: list everyone who tied.
- If the best value is 0, show "Nobody!" instead of a winner.

## 6. Persistence (SQLite)

```sql
event(id INTEGER PRIMARY KEY CHECK (id = 1), name TEXT, settings_json TEXT, status TEXT, created_at TEXT)
  -- status: 'setup' | 'playing' | 'redemption' | 'finished' (mirror of phase; setup when not started)
players(id TEXT PRIMARY KEY, name TEXT, turn_position INTEGER)
categories(id TEXT PRIMARY KEY, name TEXT, icon TEXT, sort INTEGER)
gifts(id TEXT PRIMARY KEY, number INTEGER)
gift_overrides(gift_id TEXT PRIMARY KEY, name TEXT, category_id TEXT)
actions(seq INTEGER PRIMARY KEY AUTOINCREMENT, payload_json TEXT, created_at TEXT)
```

Seed categories, used on first run and after a reset:
🎁 Gift Card · 😂 Gag · 🍷 Drinks · 🍫 Food · 🏠 Home · 🎮 Games · 👕 Wearable · 🔧 Gadget · ✨ Nice · ❓ Other

The server keeps the current `GameState` in memory. It rebuilds it from the DB at boot and after every change, so restarting the server mid-game restores the game exactly.

## 7. HTTP + socket contract

The server answers every write with the full broadcast payload. It also emits `state` to all sockets after every change. The display only listens.

```
GET    /api/state                     → BroadcastPayload
PUT    /api/setup                     { name, settings, players: [{id?, name}] }   (setup only)
POST   /api/categories                { name, icon }        PATCH/DELETE /api/categories/:id
POST   /api/shuffle                   (setup only) randomizes turn_position
POST   /api/start                     (setup only, ≥2 players) creates gifts, status → playing
POST   /api/actions                   Action → 400 { code, message } if illegal
POST   /api/undo                      → 409 if no actions
PATCH  /api/gifts/:id                 { name?, categoryId? }
PATCH  /api/players/:id               { name }
POST   /api/reset                     { confirm: "RESET" } → wipes DB, back to setup

socket event 'state': BroadcastPayload = {
  status, event: { name, settings }, players, categories,
  game: GameState | null, validMoves | null, leaderboard | null,
  lastAction: string | null      // human-readable, for the undo toast
}
```

Optional: if the `ADMIN_PIN` environment variable is set, every write must include the header `x-admin-pin`. The admin UI asks for the PIN once and stores it in `localStorage`. The display never needs it.

## 8. Admin UI (`/admin`)

It must work on a laptop and on a phone or tablet, with tap targets of at least 44px.

**Setup (one scrollable page or a short wizard):**
1. Event name.
2. Rule settings, defaults filled in, each with a one-line explanation.
3. Players:
   - a number field creates "Player 1..N"
   - every name can be edited inline
   - add and remove rows
   - minimum of 2 players
4. Categories: an emoji field and a short-name field; add, edit and delete.
5. Turn order:
   - a **Shuffle** button
   - the resulting numbered list
   - **Start game**, with a confirmation that lists the player count and the settings

**Play screen:**
- **Banner:**
  - "**Alex's turn**" (turn 7 of 18)
  - during a chain: "**Sam was robbed — Sam's move**", with the steals made this turn if `maxStealsPerTurn` is set
- **Open a gift:**
  - a grid of wrapped numbers
  - tap one, then a sheet appears with a name field (required, autofocused) and category chips (required)
  - Save sends `OPEN`
- **Steal:**
  - opened gifts are listed with icon, name, holder and steal dots (`●●○`)
  - legal gifts are tappable and send `STEAL` after a one-tap confirmation ("Alex steals Speaker from Sam?")
  - off-limits gifts are greyed out, with the reason as a label
- **Redemption phase:** "**Redemption — Jordan (first player)**", with a list of swap targets and a big **Keep my gift** button.
- **WHOOPS button:**
  - always visible and fixed in a corner
  - disabled when there are no actions
  - after an undo, show a toast: "Undid: Sam stole Speaker from Alex"
- **Overflow menu:**
  - edit any gift's name or category
  - rename a player
  - skip a player (moves them to the end of the order)
  - end game now
  - reset everything (type RESET to confirm)
- A link that opens `/display` in a new tab.

## 9. Display UI (`/display`)

A TV in a room: design for 1920×1080 seen from about 3 meters. Use a dark festive theme, very high contrast, and size text in `vw` or `clamp`. There are no interactive controls. The socket reconnects automatically, and a small "reconnecting…" dot shows while disconnected.

The display must answer four questions at a glance: **who is going, what can be stolen, where every gift is, and what is off limits.**

```
┌──────────────────────────────────────────────────────────────┐
│  🎄 Event Name                                  Turn 7 / 18  │
│            NOW UP:  ALEX                                     │
│            (Sam just stole from Alex — Alex picks again!)    │
│            Up next: Jordan · Priya · Lee                     │
├──────────────────────────────────────────────────────────────┤
│  UP FOR GRABS                                                │
│  [😂 Bacon Socks · Jordan · ●○○]  [🍷 Wine Set · Priya · ●●○] │
│  OFF LIMITS                                                  │
│  [🔒 Lego Set · Mia · LOCKED]  [🚫 Speaker · Sam · no steal-back]│
│  STILL WRAPPED   🎁8 🎁9 🎁11 🎁14                            │
├──────────────────────────────────────────────────────────────┤
│  ▸ Sam stole the Speaker from Alex (2/3)                     │
└──────────────────────────────────────────────────────────────┘
```

- "Up for grabs" and "Off limits" come from `validMoves` for the **current active player**.
- The gift the active player holds (if any) is not listed in either section.
- With `lockAfterSteals = null`, show the steal count as a number instead of dots.
- The feed shows the last 3 history entries; the newest is highlighted.
- Animations: keep them short (≤600ms), for example a card pulse on a steal, a lock snap, a wrapped tile flipping. No sound.
- **Setup status:** "Getting ready…" with the event name and the player list.
- **Redemption:** a full-width banner "REDEMPTION ROUND — Jordan: swap or keep?" with all swappable gifts.
- **Finished:** the leaderboard, with the four awards as large cards and the "who went home with what" grid below.

## 10. Project layout

```
shared/   types.ts  engine.ts  stats.ts  engine.test.ts
server/   index.ts  db.ts  routes.ts  state.ts (rebuild + broadcast)  lan.ts
client/   index.html  main.tsx  App.tsx (routes /admin, /display)
          admin/…  display/…  components/ (GiftCard, StealDots, CategoryChip, Banner)  api.ts  useGameState.ts
data/     (gitignored)
README.md   DECISIONS.md
```

## 11. Required tests (`shared/engine.test.ts`)

Every scenario starts from a fixed setup; there is no randomness in the engine.

1. A 3-player game where everyone opens: phase moves to redemption, then `KEEP` finishes it.
2. The redemption-round setting off: the game finishes after the last open.
3. A steal moves the gift, makes the victim active and does not advance the turn. The next `OPEN` advances the turn.
4. Lock: with `lockAfterSteals = 3`, the 3rd steal locks the gift. A 4th steal attempt throws `locked`.
5. `lockAfterSteals = null`: never locks after 10 steals.
6. `notSameTurn`: the victim can't steal the gift back in the same turn, but can after an open.
7. `never`: the block persists into later turns and redemption. `allowed`: an immediate steal-back works.
8. `maxStealsPerTurn = 1`: after 1 steal, the active player's `canSteal` is empty and a STEAL throws `chainLimit`.
9. Redemption swap:
   - the gifts trade
   - the target's `stealCount++` and it may lock
   - a locked gift of player 1's own can be given away
   - a locked target throws
   - the game finishes
10. Illegal moves throw:
    - opening when it's not allowed
    - stealing a wrapped gift
    - stealing your own gift
    - SWAP or KEEP outside redemption
11. The invariant (wrapped count equals empty-handed players) holds after every action in a long random-play test. A seeded PRNG in the test file is fine.
12. Undo: `replay(setup, actions.slice(0, -1))` gives the same result as the state before the last action.
13. Stats:
    - ties are listed together
    - zero-steal games show "Nobody!"
    - swaps count for thief and robbed

Also include a light server test for the HTTP layer: start, an action, undo, an illegal action returning 400, and a restart that keeps the same state.

## 12. Milestones and acceptance criteria

1. **Engine:** all tests above pass.
2. **Server:** setup → start → actions → undo works with curl, the state survives a restart, and the LAN URLs print at startup.
3. **Admin setup:** a full game can be configured and started from a phone-sized viewport.
4. **Admin play:** a full game can be played, including chains, locks, the redemption swap and repeated whoops.
5. **Display:** stays in sync with the admin within 1s across two browsers, and is readable at 1080p.
6. **Leaderboard + polish:** finished screen, animations, README with run instructions.
7. **Rehearsal:** run `npm run seed:demo`, which resets the game and creates an 8-player started game, then play it through with no console errors.

## 13. Out of scope

Guest phone interaction, voting, multiple events or history, photos, purchaser tracking, timers, sound, auth beyond the optional PIN, and cloud deployment.
