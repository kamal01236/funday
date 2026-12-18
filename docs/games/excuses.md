# The Excuse Awards

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/excuses.js` | `#ffc93c` | 3–30 | 3 min per round |

**The fun:** everyone talking their way out of the same awkward work moment, under a wild-card rule, then a mini awards ceremony.

## Requirements
| # | Requirement | From |
|---|---|---|
| E1 | Make up excuses and award the best | Asked for |
| E2 | Different reasons or team contexts: built-in situations, plus the host's own | Asked for |
| E3 | Excuses are anonymous until the awards | Decided |
| E4 | Three awards per round: most believable, most creative, most likely to backfire | Decided |
| E5 | One point per vote, no voting for yourself, ties share the award; 1, 2, 3 or 5 rounds (default 3) | Decided |
| E6 | Optional wild-card rule each round; awards revealed one at a time; the host can rename awards | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `write` | Everyone writes one excuse that follows the round's wild card | Everyone has written, the timer runs out, or the host continues (needs at least 2 excuses) |
| `vote` | Everyone votes for each of 3 awards, not for their own excuse | Everyone has voted, or the timer runs out |
| `result` | — (the host reveals one award at a time, then the scores) | The host presses Next after the last award |
| `end` | — | — |

`write`, `vote` and `result` repeat for each round. If the timer runs out with fewer than 2 excuses, the game waits and tells the host to decide.

**Wild cards** (`CARDS` in `games/excuses.js`): one per round, none repeated. Two kinds are checked when you hand in: word limits (`words`) and "Start with “Technically…”" (`starts`). The rest are for the voters to judge.

**Awards:** by default Most believable, Most creative and Most likely to backfire; the host can rename them. Each vote is worth 1 point to the excuse's writer. A voter may give all three awards to the same excuse. Ties share the award.

**Situations:** the host's own come first, in the order typed, then the 14 built-in ones, shuffled.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| write | The situation and wild card | Others' excuses |
| vote | Every excuse, shuffled, with their own marked and disabled | Authors |
| result | The awards revealed so far, with winners' names and excuses; the scores once all are out | Awards not yet revealed, authors of excuses that didn't win, how each person voted |
| end | Points and awards per player | — |

## Settings
- `rounds`: 1, 2, 3 or 5 (default 3)
- `cards`: on (default) or off
- `timer`: no timer (default) up to 2 minutes, for `write` and `vote`
- `awards`: the three award names, separated by commas; a blank keeps the usual name
- `custom`: the host's own situations, one per line, up to 1,000 characters in total

## Weak spots
- With 3 players, each person has only 2 excuses to choose from.
- Excuses that didn't win stay anonymous forever. Some teams would like to see all the authors.
- With wild cards on, a word limit can make the "most creative" award hard to win.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `excuses`. Items scoped `all games` or `room` affect this game too.
- [B-08](../backlog.md#b-08) Host's own content in every game

## Ideas
- Packs of situations: remote work, client projects, team outings ([B-08](../backlog.md#b-08)).
- A "Read it in a dramatic voice" moment on the result screen.
- Let the host turn off individual wild cards.
