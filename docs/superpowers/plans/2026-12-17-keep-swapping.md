# Keep swapping Implementation Plan

**Goal:** A final round where swapping carries on until someone keeps.
**Spec:** docs/superpowers/specs/2026-12-17-keep-swapping-design.md
**Architecture:** `Settings.redemptionRound: boolean` becomes `finalRound: 'off' | 'once' | 'chain'`. The phase stays `redemption`; in `chain`, SWAP makes the victim active instead of finishing.

## Review Focus
- A saved game with the old switch: opens as `once`/`off` and replays the same.
- First player holds a locked gift in `chain`: the game finishes, nothing moves.
- Two players, default steal-back: one swap, then it ends.
- Whoops after an automatic finish: back to the previous chooser.
- Locks off and steal-back allowed: swapping can go on; Keep always ends it.

## Tasks
1. Engine and types: tests in shared/engine.test.ts first, then shared/types.ts and shared/engine.ts.
2. Server: validate `finalRound`, upgrade stored settings (server/db.ts); tests in server/server.test.ts.
3. Screens and sound: swap sound test first, then Setup, Play, Display, HowTo.
4. DECISIONS.md, typecheck, tests, build, then check it in a browser.
