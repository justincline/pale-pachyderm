# Decisions

Choices made where PLAN.md was silent or ambiguous.

## Rules and engine
- A skipped player moves to the end of the order. Only players after the current turn can be skipped, so the first player (who gets the redemption round) never changes.
- `END_GAME` works in the main phase and redemption, not once finished. Whoops reverses it.
- Refusal reason when several apply: own, then locked, then no steal-back, then steal limit.
- The steal limit does not apply to the redemption swap.
- After an early end, wrapped gifts count as Untouched and show as "A wrapped gift". Players without a gift show "No gift".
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

## Redesign
Screen by screen (before and after shots: `npm run shots <label>`):
- **TV during play:** a narrow stage (who is up, the move just made, who is next, the last moves) beside a wall of tags, because the gifts are what the room watches. The separate "Up for grabs" and "Off limits" sections are gone: a gift that cannot be taken is dimmed and stamped where it hangs. This changes PLAN.md section 9.
- **TV waiting:** the event name, numbered name tags in turn order and the house rules, so the room has something to read.
- **TV finished:** winners set large, take-home as "To ..." tags, and a reveal (most robbed, top thief, most stolen, then the rest) only when the screen watched the game end.
- **Phone during play:** a one-row header, gifts in number order so rows never jump, and a bottom bar that says what Whoops will undo.
- **Phone setup:** one numbered player list that is the turn order, a switch for redemption, smaller category rows, Start game in the bottom bar.
- **Menu:** "Screens" replaces the Open display and Show QR header buttons. How to moved into the menu on setup.
- **Home and how-to:** unchanged apart from the shared colours and weights.

Choices the redesign plan left open:
- Every gift number has its own hook from the start, empty until opened, so opening #3 never moves when #1 is opened later. Hooks per row depend only on the number of gifts.
- Stamps: "Locked", "Not yet" (no steal-back this turn), "No steal-back" (when steal-back is never allowed), "Steal limit". In redemption the first player's own gift has a red ring.
- Handwriting face: Kalam 700 passed at quarter size on the long-names and 30-gift walls. Patrick Hand failed: its thin strokes fade.
- Category icons are left off TV tags (mirror check). Very long words are set a little smaller so they are not split.
- Big games: over 20 gifts the stage narrows and hooks tighten; over 16 players the finish screen shows a count instead of the untouched names.
- While a robbery is on the stage, that move is left out of the feed so it is not said twice.
- The sound button moved to the TV header.
- Mirror check, one thing removed per screen: tag icons (TV play), the rule above house rules (waiting), award top rules (finish), "their move" line (phone play), the player count (setup), the "Or scan" line (Screens).
- Known gap: 30 players, or six 60-character gift names all tied, put the finish screen's smallest text at about 1.4 to 1.5vw, under the 1.6vw floor.
- After a review: the finish heading "Untouched" is now "Never stolen", the undo text may take two lines, and player names on big walls are set at 1.6vw or more.
- Dev-only dependency `playwright` takes the screenshots; new runtime dependency `@fontsource/kalam` bundles the face.

## Keep swapping
- The redemption switch became Off, One swap or Keep swapping (`finalRound`). Saved games carry over.
- In Keep swapping, locked gifts move in neither direction, the whole round is one turn for steal-back, and it ends by itself when the person choosing has nothing they may take. One swap is unchanged.

## Name
- The app is called Pale Pachyderm (PLAN.md calls it White Elephant Manager). "White elephant" still names the game itself.

- Gifts keep a number inside the app (order, and which colours and shape a box gets), but it is never shown. Players choose from a table, so nothing needs matching.
