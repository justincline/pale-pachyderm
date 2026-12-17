# Final round: Keep swapping

## Intent
Some groups do not stop after the first player's one swap: the swapping carries on until someone keeps what they have. Offer that as a choice.

## Rules
- Setting `finalRound`: `'off' | 'once' | 'chain'`, default `'once'`. It replaces `redemptionRound` (true → once, false → off).
- `once` is unchanged, including that the first player may trade away a locked gift.
- `chain`:
  - The first player swaps or keeps. After a swap, the person who received the given gift chooses the same way.
  - The round ends when someone keeps, or as soon as the person choosing (the first player included) has nothing they may take.
  - Locked gifts do not move either way: they cannot be taken, and whoever holds one cannot swap.
  - A swap counts as a steal of the taken gift, so it can lock it.
  - The final round is one turn for steal-back: unless steal-back is "allowed", nobody can retake a gift they lost during the round.
  - The steals-per-turn limit does not apply.

## Approaches
1. One setting with three values (picked): no impossible combinations.
2. A second switch beside the redemption switch: smaller diff, but "off + keep swapping" means nothing.

## Not changing
Leaderboard counting, undo (replay of the action log), the One swap rules.
