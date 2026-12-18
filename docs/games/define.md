# Fake Definitions

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Proposed ([B-16](../backlog.md#b-16)) | `games/define.js` | `#c3a6ff` (check contrast) | 3–30 | 3 min per word |

**The fun:** writing a meaning so believable that colleagues pick it over the real one, then seeing who fell for whose.

## Requirements
| # | Requirement | From |
|---|---|---|
| F1 | Each round shows a real but little-known word | Decided |
| F2 | Everyone writes a fake meaning; fakes are anonymous until the reveal | Decided |
| F3 | The fakes and the real meaning are shown together, shuffled, and everyone votes for the one they think is real | Decided |
| F4 | Points for finding the real meaning and for each vote your fake gets | Decided |
| F5 | 1–5 rounds (default 3); the host can add their own words | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `write` | Everyone writes a fake meaning (up to 120 characters) | Everyone has handed in, the timer runs out, or the host continues (needs at least 2) |
| `vote` | Everyone picks the meaning they think is real; their own fake isn't on their list | Everyone has voted, or the timer runs out |
| `reveal` | — (the real meaning, then each fake with its author and who fell for it) | The host presses Next |
| `end` | — | — |

`write`, `vote` and `reveal` repeat for each round, with a word not used before in this room's game.

**Too close to the truth:** if a fake matches the real meaning (same words, ignoring case and punctuation), the writer is asked to try again. Near-misses aren't detected; that's part of the fun.

**Each player's list** is the real meaning plus everyone else's fakes, in one shuffled order for the round, with their own left out. The order must not follow hand-in order.

## Scoring
- Right pick: +2.
- Each player who picks your fake: +1 to you.
- Awards: **Dictionary** (most right picks) and **Silver tongue** (most votes for their fakes).

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| write | The word, their own fake | Others' fakes, the real meaning |
| vote | The real meaning and others' fakes, shuffled, unlabelled; their own pick | Which one is real, authors, others' votes |
| reveal | Which is real, every author and every vote, scores | — |

## Settings and content
- `rounds`: 1, 2, 3 or 5 (default 3)
- `timer`: none (default) up to 2 minutes, for `write` and `vote`
- `custom`: the host's own words, one per line as `word: real meaning`, used first
- Built-in content: `WORDS`, about 40 real, little-known English words with short, accurate meanings, checked against a dictionary. Nothing rude or that could embarrass someone. Follow [content-style.md](../guides/content-style.md).

## Weak spots
- Someone who knows the word wins easily. They can still play by writing a fake.
- Phone autocorrect can turn the shown word into another, which hints at the meaning. That's accepted.
- With 3 players, the list has only 3 choices.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `define`. Items scoped `all games` or `room` affect this game too.
- [B-16](../backlog.md#b-16) Build Fake Definitions

## Open questions
- Office jargon pack (“synergy”, “deliverable”) as a second content set, where the real meaning is a funny corporate one?

## Build notes
- Copy `games/excuses.js` (write, vote, reveal per round, host's own content first).
- No platform changes needed.
- Tests: the real meaning and authors don't leak before `reveal`; a player's own fake isn't on their list; list order isn't hand-in order; scoring.

## Ideas
- A “Bluff bonus”: a fake that gets more votes than the real meaning scores double.
