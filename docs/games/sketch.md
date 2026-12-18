# Draw It On

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/sketch.js` | `#e8d36b` | 4–30 | 10–15 min |

**The fun:** a phrase becomes a drawing, the drawing becomes a description, and by the end “the quarterly review” has turned into “a sad duck on fire”.

## Requirements
| # | Requirement | From |
|---|---|---|
| K1 | Each player starts a chain with a phrase | Decided |
| K2 | Chains pass on; turns alternate between drawing the last phrase and describing the last drawing | Decided |
| K3 | Each player sees only the step just before theirs | Decided |
| K4 | At the end the host shows each chain step by step | Decided |
| K5 | Once a chain is fully shown, everyone can give one star to a step in it (not their own) | Decided ([D-27](#decisions)) |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `start` | Everyone writes a phrase, or takes a built-in one | Everyone has handed in, the timer runs out, or the host continues |
| `draw` / `describe` (alternating) | Everyone draws the phrase in front of them, or describes the drawing in front of them | Everyone has handed in, the timer runs out, or the host continues |
| `show` | The host reveals each chain one step at a time. Once a chain is fully shown, everyone can give one star to a step in it, not their own; it can be moved until the host moves on | The last step of the last chain is shown and the host presses Next |
| `end` | — | — |

Steps per chain: 4, 6 (default) or 8, never more than the number of players. Chains are passed with the same random plan as Story Gone Wrong (`plan()` in `games/story.js`; [D-15](story.md#decisions)). A skipped drawing becomes a blank canvas labelled “The artist was busy”; a skipped description becomes “No idea, honestly”.

**Drawings are stored as strokes, not pictures:** `[colour, x0, y0, x1, y1, …]` on a 200 × 200 grid, 4 colours, at most 200 strokes and 1,000 points per drawing (`strokes()` in `games/sketch.js`). One drawing is at most about 8 KB, under the server's 20 KB request limit; a 30-player game with 8 steps stays under 1 MB in `rooms.json`. The pad shows how much ink is left. The client draws on a `<canvas>`; there's no inline script or style, so the Content Security Policy needs no change.

## Scoring
- Each star is 2 points to whoever drew or wrote that step. Stars are counted at the end.
- Awards: **Artist of the day** (the drawing or drawings with the most stars) and **Chain of the day** (the chain with the most stars, shown in full with authors).

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| start | Their own phrase | Others' phrases |
| draw / describe | Only the step just before theirs, without its author | Anything earlier in the chain, authors |
| show | The current chain up to the step revealed, without authors; which steps are their own; their own star | Authors, others' stars |
| end | Scores, the top drawings and the top chain with authors | Other chains (not sent, to keep the update small) |

## Settings and content
- `steps`: 4, 6 (default) or 8
- `timer`: 60 s (default), 90 s, 2 min or none, for `start` and `draw`; `describe` gets half
- Built-in content: `PHRASES`, 40 drawable phrases (“A meeting that should have been an email”). Follow [content-style.md](../guides/content-style.md).

## Weak spots
- Drawing with a finger on a phone is rough; that's part of the joke, but the canvas must not scroll the page while drawing.
- Stars are optional, so a quiet room can end with no scores.
- A skipped step shows as skipped. If the host moved on while the waiting list named someone, people can guess that step was theirs. Accepted.
- Reading 30 chains aloud is long, the same problem as [B-11](../backlog.md#b-11).

## Decisions
Decisions about this game only. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

### D-27 Stars during the show, not a vote at the end
The server sends every player their whole view on every change. A vote screen with every chain's drawings would be about 100 KB per player per update, sent again each time anyone voted. Giving stars while each chain is shown sends only that chain. Stars can be moved, and are counted at the end.

## Open items
From the [backlog](../backlog.md), scope `sketch`. Items scoped `all games` or `room` affect this game too.
- None.

## Ideas
- Export a finished chain as an image to share in the team chat.
