# Pale Pachyderm

A local web app for running one white elephant gift exchange. One person enters moves on a laptop, tablet or phone; a TV shows the room what is going on. Everything runs on one machine on your home network.

Instructions for running the game, including the rules, are in the app at `/how-to` (linked from the setup screen and the ⋯ menu).

## Run it

Needs Node 26.

```sh
npm install      # once
npm run build    # once, and after any code change
npm start
```

The server prints the addresses to use, for example:

```
Admin:   http://192.168.1.20:3000/admin
Display: http://192.168.1.20:3000/display
```

Open **Admin** on the device you run the game from, and **Display** in a browser on the TV (or a laptop plugged into it; press full screen). Both devices must be on the same network. On macOS, allow incoming connections if asked.

To require a PIN for changes: `ADMIN_PIN=1234 npm start`. The display never needs it.

`PORT` and `DB_PATH` can be set the same way.

## On the night

1. Set the event name, theme (Evergreen, Frost, Confetti or Stone; changeable later from the ⋯ menu), rules, players and categories. Changes save as you go. The game starts with six categories; add more from **More categories…**, here or while opening a gift.
2. **Shuffle** as often as you like, then **Start game**.
3. Tap a wrapped number to open a gift, or tap an opened gift to steal it.
4. **Whoops** takes back the last move, as many times as you need.
5. The **⋯** menu edits gifts, renames or skips players, ends the game early, or resets.

The game is saved in `data/game.db` after every move. If the server stops, run `npm start` again and it carries on where it was.

At the end, the screen shows the top 3 for Most stolen gift, Top thief and Most robbed, the gifts never stolen, and who went home with what.

## Put it on the TV

- **MacBook and HDMI cable (most reliable):** set the TV to extend the screen in System Settings → Displays, open the admin page, click **⋯ → Screens → Open the display in a new window**, drag that window to the TV and press ⌃⌘F. No Wi-Fi needed if you run the game from the MacBook.
- **Apple TV:** it has no browser. From the Mac, use Control Center → Screen Mirroring as an extended display, then as above.
- **Smart TV browser:** open the Display address on the same Wi-Fi. Older TV browsers may not work, so test first.
- **Smart TV, tablet or phone:** on the admin page, tap **⋯ → Screens** and scan the code, or type the address shown under the code.
- For sound, click the speaker button at the top right of the display once. Browsers keep pages silent until you do.

Keep the Mac from sleeping with `caffeinate -dis npm start`, plugged in with the lid open.

## If something goes wrong

- **A phone or TV can't connect:** use the printed address (not `localhost`), put both on the same network and allow incoming connections. Guest Wi-Fi often blocks this; a phone hotspot works.
- **The app stopped:** run `npm start` again. Every move is saved.
- **Blank screen after an update:** reload the page.

## Rehearse

```sh
npm run seed:demo
```

This **erases the current game** and starts an 8-player one. It works whether or not the server is running. Reset from the ⋯ menu when you are done.

## Develop

| Command | What it does |
|---|---|
| `npm run dev` | Server on :3000, Vite on :5173 (use the :5173 URLs) |
| `npm test` | Engine, server and client logic tests |
| `npm run typecheck` | TypeScript check |

The rules live in `shared/engine.ts`, which is pure. State is always `actions.reduce(applyAction, initialState(setup))`.
