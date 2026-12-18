# Draw It On

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Proposed ([B-21](../backlog.md#b-21)) | `games/sketch.js` | `#e8d36b` (check contrast) | 4–30 | 10–15 min |

**The fun:** a phrase becomes a drawing, the drawing becomes a description, and by the end “the quarterly review” has turned into “a sad duck on fire”.

## Requirements
| # | Requirement | From |
|---|---|---|
| K1 | Each player starts a chain with a phrase | Decided |
| K2 | Chains pass on; turns alternate between drawing the last phrase and describing the last drawing | Decided |
| K3 | Each player sees only the step just before theirs | Decided |
| K4 | At the end the host shows each chain step by step | Decided |
| K5 | A vote for the best chain and best drawing | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `start` | Everyone writes a phrase, or takes a built-in one | Everyone has handed in, the timer runs out, or the host continues |
| `draw` / `describe` (alternating) | Everyone draws the phrase in front of them, or describes the drawing in front of them | Everyone has handed in, the timer runs out, or the host continues |
| `show` | The host reveals each chain one step at a time | The last step of the last chain is shown and the host presses Next |
| `vote` | Everyone votes for the best chain (not their own) and best drawing (not their own) | Everyone has voted, or the timer runs out |
| `end` | — | — |

Steps per chain: 4, 6 (default) or 8, never more than the number of players. Chains are passed with the same random plan as Story Gone Wrong (`plan()` in `games/story.js`; [D-15](story.md#decisions)). A skipped drawing becomes a blank canvas labelled “The artist was busy”; a skipped description becomes “No idea, honestly”.

**Drawings are stored as strokes, not pictures:** a list of lines, each a colour index and a list of points rounded to a 256 × 256 grid, at most 4,000 points per drawing. That keeps a 30-player game well under 1 MB in `rooms.json`, and it's plain JSON. The client draws on a `<canvas>`; there's no inline script or style, so the Content Security Policy needs no change.

## Scoring
- A vote for a chain is 1 point to everyone in it.
- A vote for a drawing is 2 points to its artist.
- Awards: **Chain of the day** and **Artist of the day**.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| start | Their own phrase | Others' phrases |
| draw / describe | Only the step just before theirs, without its author | Anything earlier in the chain, authors |
| show | The current chain up to the step revealed, without authors | Authors |
| vote | Every chain in full; their own steps greyed out | Authors of the others |
| end | Every step with its author, votes, scores | — |

## Settings and content
- `steps`: 4, 6 (default) or 8
- `timer`: 60 s (default), 90 s, 2 min or none, for `draw`; `describe` gets half
- Built-in content: `PHRASES`, about 40 drawable office phrases (“A meeting that should have been an email”). Follow [content-style.md](../guides/content-style.md).

## Weak spots
- Drawing with a finger on a phone is rough; that's part of the joke, but the canvas must not scroll the page while drawing.
- Biggest build so far: a drawing tool, stroke validation and rendering in four places.
- Reading 30 chains aloud is long, the same problem as [B-11](../backlog.md#b-11).

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `sketch`. Items scoped `all games` or `room` affect this game too.
- [B-21](../backlog.md#b-21) Build Draw It On

## Open questions
- Colours and an undo button, or one black pen to keep it quick?

## Build notes
- Copy `games/story.js` (pass it on, host reveal, vote).
- Client: a small drawing component in `public/app.js` with pointer events; draw strokes from JSON for every view.
- Validate strokes in `act()`: types, ranges, point count, colour index.
- Tests: earlier steps and authors don't leak; stroke validation rejects bad input; size of a full 30-player game's state.

## Ideas
- Export a finished chain as an image to share in the team chat.
