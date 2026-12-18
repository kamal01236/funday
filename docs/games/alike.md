# Think Alike

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Proposed ([B-18](../backlog.md#b-18)) | `games/alike.js` | `#b8e35a` (check contrast) | 3–30 | 30 s per question |

**The fun:** you don't say what you think, you guess what everyone else thinks, then the reveal shows how well you know your team.

## Requirements
| # | Requirement | From |
|---|---|---|
| A1 | Each question has 2–4 options; everyone picks the one they think most of the team will pick | Decided |
| A2 | Picks are hidden until everyone has picked, then the split is shown | Decided |
| A3 | Matching the most popular option scores | Decided |
| A4 | Quick: 5–15 questions; works best with big groups | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `pick` | Everyone picks one option | Everyone has picked, the timer runs out, or the host continues (needs at least 2 picks) |
| `reveal` | — (the split as bars, who picked what, scores) | The host presses Next |
| `end` | — | — |

`pick` and `reveal` repeat for each question. A pick can be changed until the phase ends.

## Scoring
- Picked the most popular option: +2. If several options tie for most, all of them count.
- Picked the only option nobody else picked: 0, but the reveal calls it out (“Lone wolf”).
- Awards: **Hive mind** (most points) and **Lone wolf** (most picks nobody else made).

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| pick | The question, options, their own pick, “3 of 5 done” | Others' picks and any running totals |
| reveal | The split, who picked what, scores | — |

Running totals during `pick` would make it trivial, so the server sends none.

## Settings and content
- `questions`: 5, 10 (default) or 15
- `timer`: 20 s (default), 30 s, 45 s or none, for `pick`
- `custom`: the host's own questions, one per line as `Question? | option | option | option`
- Built-in content: `QUESTIONS`, about 50 light office and everyday questions (“Best length for a meeting? 15 min | 30 min | 45 min | No meeting”). Follow [content-style.md](../guides/content-style.md).

## Weak spots
- With 3 players, a 1–1–1 split means everyone ties and scores.
- Players may pick their own view out of habit. The heading on every question should say “What will most people pick?”.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `alike`. Items scoped `all games` or `room` affect this game too.
- [B-18](../backlog.md#b-18) Build Think Alike

## Open questions
- Add a second pick, “what do *you* think?”, to show the gap between the team's guess and its real view? It doubles the taps.

## Build notes
- The simplest game so far: one phase that repeats. Copy the vote part of `games/excuses.js`.
- No platform changes needed.
- Tests: no totals before everyone has picked; tie scoring; picks can change until the phase ends.

## Ideas
- Good warm-up before a longer game; suggest it first in the lobby.
