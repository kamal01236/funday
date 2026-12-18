# Emoji Riddles

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Proposed ([B-19](../backlog.md#b-19)) | `games/emoji.js` | `#6fd3ff` (check contrast) | 3–30 | 45 s per riddle |

**The fun:** squeezing a film, song or office phrase into a few emojis, then watching the room race to crack it.

## Requirements
| # | Requirement | From |
|---|---|---|
| R1 | Each player gets a secret title and writes it in emojis only | Decided |
| R2 | Riddles are shown one at a time; everyone else types guesses | Decided |
| R3 | Faster right guesses score more; the riddler scores when their riddle is solved, but not by everyone | Decided |
| R4 | Close spellings count as right | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `write` | Everyone gets a title (they can swap it once) and writes it in 1–8 emojis | Everyone has handed in, the timer runs out (3 × the setting), or the host continues (needs at least 2 riddles) |
| `guess` | Everyone except the riddler types guesses, as many as they like, until one is right | Everyone except the riddler has solved it, or the timer runs out |
| `reveal` | — (the answer, who solved it and in what order, scores) | The host presses Next |
| `end` | — | — |

`guess` and `reveal` repeat for each riddle. The riddler is named (“Priya's riddle”): authors aren't secret here, so the riddler simply waits.

**Emoji only** (in `act()`): the riddle may contain only emoji and spaces (`\p{Extended_Pictographic}`, joiners and variation selectors), 1–8 emoji.

**Matching a guess:** lower case, strip punctuation and leading “the/a/an”, then right if it equals the answer or is within 2 letters of it (edit distance) for answers longer than 6 letters. A wrong guess is shown only to the person who typed it.

## Scoring
- Right guess: +3 for the first solver, +2 for the next two, +1 for the rest.
- Riddler: +2 if at least one person, but not everyone, solved it.
- Awards: **Code breaker** (most points from guessing) and **Emoji artist** (most riddles that scored).

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| write | Their own title and riddle | Others' titles and riddles |
| guess | The riddle, its category and riddler, their own guesses, who has solved it (names, not answers) | The answer, others' guesses |
| reveal | The answer, solvers in order, scores | — |

## Settings and content
- `category`: films, songs, office phrases, or mixed (default)
- `timer`: 45 s (default), 30 s, 60 s, 90 s, for `guess`; `write` gets three times as long
- Built-in content: `TITLES`, about 30 per category, well known internationally. Follow [content-style.md](../guides/content-style.md).

## Weak spots
- Films and songs differ by country; the team is international. “Office phrases” avoids that.
- Close-spelling matching can accept a wrong answer that's spelled like the right one. Accepted.
- Older phones show some emoji as boxes.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `emoji`. Items scoped `all games` or `room` affect this game too.
- [B-19](../backlog.md#b-19) Build Emoji Riddles

## Open questions
- Should players write their own titles instead of being dealt one? It's more fun, but harder to keep fair.

## Build notes
- Copy `games/truth.js` (one player's item per turn, host-paced reveal).
- First game where a phase ends by itself for a player once they're right: `waiting()` returns players who haven't solved it yet.
- Needs a small edit-distance helper in `games/util.js`.
- Tests: the answer doesn't leak in `guess`, including in other players' “solved” entries; wrong guesses reach only their author; emoji-only check.

## Ideas
- A hint button that costs the riddler a point and reveals the first letter.
