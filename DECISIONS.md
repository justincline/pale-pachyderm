# Decisions

Choices made where PLAN.md was silent or ambiguous.

## Rules and engine
- A skipped player moves to the end of the order. Only players after the current turn can be skipped, so the first player (who gets the redemption round) never changes.
- `END_GAME` works in the main phase and redemption, not once finished. Whoops reverses it.
- Refusal reason when several apply: own, then locked, then no steal-back, then steal limit.
- The steal limit does not apply to the redemption swap.
- After an early end, wrapped gifts count as Untouched and show as "#N, still wrapped". Players without a gift show "No gift".
- Tied winners are listed in turn order (gifts in number order). An empty Untouched list shows "None!" rather than "Nobody!".
- `history` has `swap`, `keep`, `skip` and `end` entries as well as `open` and `steal`.

## Server
- Moves are rebuilt from their known fields before they are checked and saved. Gift names are trimmed and cut to 60 characters, like player names.
- Writes must be sent as `application/json` (415 otherwise). This forces a browser preflight, so other websites cannot send moves to the game.
- `lastAction` describes the newest move. The admin reads it just before Whoops to word the "Undid:" toast.
- Gift edits are only allowed on opened gifts. Opening a gift clears any older edit for that number, so a name from an undone open cannot reappear.
- A category used by any gift cannot be deleted, and at least one category must remain.
- `PUT /api/setup` accepts fewer than 2 players so the form can autosave; `POST /api/start` requires 2. Blank names become "Player N". The limit is 200 players.
- Writes to setup-only routes after the start return 409.
- `PORT` and `DB_PATH` environment variables override the defaults.

## Admin
- Setup is one scrolling page that saves automatically. Two devices editing setup at once will overwrite each other; use one.
- "Create players" resizes the list to N (capped at 100), keeping names already typed.
- Steal and swap ask for a one-tap confirmation. Keep does not; Whoops covers a mistap.
- The PIN is asked for on the first refused write, using the browser's prompt.

## Display
- Game sections shrink their text to fit the screen instead of scrolling.
- One extra dependency, `@fontsource-variable/bricolage-grotesque`, bundles the font so no internet is needed.
- Extra files beyond the planned layout: `shared/describe.ts` (move sentences), `shared/stats.ts`, `server/config.ts`, `components/Leaderboard.tsx`, `components/Sheet.tsx`, `display/useFit.ts`, `scripts/seed-demo.ts`.

## Themes (added after the original spec)
- Four themes: Evergreen (default), Frost, Confetti, Stone (muted). They hint at seasons by colour only: no holiday names or symbols. The choice is saved with the event and applies to the admin, the display and the home page.
- It is display data, not a rule: it can change mid-game, is outside the action log (Whoops does not touch it), and `PATCH /api/theme` sets it. A reset returns it to Evergreen. Themes saved under the earlier holiday names are carried over.
- To add a theme: one entry in `THEMES` (`shared/types.ts`) and one colour block in `client/styles.css`.

## Top 3 leaderboard (changes PLAN.md section 5)
- Most stolen gift, Top thief and Most robbed list the top 3 places, not only the winner.
- Ties share a place and use up the ones after it (two firsts are followed by third), so a big tie can fill the card on its own.
- Zero never places: with no steals the card says "Nobody!". Untouched is unchanged.

## Screen QR code
- **Show QR** offers two targets: the TV display, and the admin so the operator can run the game from a phone or tablet. It is not shown on the TV, where anyone in the room could scan it.
- On a phone the admin header's buttons wrap below the event name, which the extra button would otherwise squash.
- No copy button: the clipboard API needs HTTPS, so the address is selectable text instead.
- With no LAN address (or if the lookup fails), the code uses the address the page was opened on, and warns when that only works on this computer.
- New dependencies: `qrcode` (with `@types/qrcode` for development) builds the code in the browser, so no internet is needed.

## Sounds
- This changes PLAN.md, which left sound out (sections 9 and 13).
- Only the TV display makes sound; the admin is silent.
- Sounds are synthesized with Web Audio, so there are no audio files and the app works offline.
- The sound button sits in the display's header, beside the turn count, where it covers nothing (it moved there in the redesign).
- Off by default, since browsers block audio until someone clicks. The choice is remembered on that screen.
- Ending the game takes priority over every other sound.
- Whoops, Reset, skips, edits and moves missed while disconnected are silent.

## Categories (changes PLAN.md's seed list)
- A new or reset game starts with six. Thirteen more, or your own, come from **More categories…** on the setup screen, when opening a gift and when editing one. A saved game keeps what it has.
- Typing a name the game already has selects that category instead of adding a second one.
- Added categories are not part of the move log, so Whoops keeps them. Renaming and deleting stay on the setup screen.
- The lists are in `shared/categories.ts`.

## Name
- The app is called Pale Pachyderm (PLAN.md calls it White Elephant Manager). "White elephant" still names the game itself.
