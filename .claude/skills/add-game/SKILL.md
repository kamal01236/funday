---
name: add-game
description: Add a new game to Fun Day, or add a phase or setting to an existing one. Use when asked for a new party game, round type, voting step or game option.
---

# Add a game

Agree the rules first: what each player does in each phase, what's secret, how scoring works, and what happens when someone is slow or leaves.

- If the game has a sheet in `docs/games/<id>.md` (status Proposed), that's the design: read it, the backlog item it names, and the sheet of the game it says to copy. Ask the owner its "Open questions" before building.
- If not, copy `docs/games/_template.md` to `docs/games/<id>.md` and fill it in first (or use the `plan-change` skill).
- Read `docs/platform/rooms.md` only if the game needs a platform change.

## 1. Server: `games/<id>.js`

Copy the closest existing game: `excuses.js` (write, vote, score), `truth.js` (one player at a time), `story.js` (pass it on), `gifts.js` (private results).

| Export | Job |
|---|---|
| `meta` | `id, name, min, time, blurb, rules[], options[]`. An option is a choice (`values: [[value, label]]`) or text (`text: maxLength`, `long: true` for multi-line). Each needs a `def`. |
| `start(ids, opts)` | Return the first state. Include `phase` and `n: 1`. Option values are strings. |
| `act(g, id, data, ids)` | One player's move. Validate everything; `fail('…')` on bad input. |
| `waiting(g, ids)` | Ids still to act. Empty means move on now. `null` means the host sets the pace. |
| `next(g, ids)` | Advance and bump `g.n`. Runs when everyone has acted, or when the host continues without them, so cope with missing moves. |
| `view(g, id, ids, name)` | What this one player may see, with `phase`. If the host sets the pace, include `nextLabel`; add `confirm` for a warning. |
| `left(g, ids)` | Optional. Someone left mid-game. |

- The last phase must be `end`.
- `waiting()` must never stay empty after `next()`, or the server loops forever.
- `ids` is whoever is still playing. People who left stay in saved state, so look up names with `name(id)`.

Register it in the `games` object in `rooms.js`.

## 2. Client
- `public/app.js`: add `screens.<id>` with one function per phase. Use `esc()` on all player text, `h2()` for the heading, `pickBtn()` for choices, `data-draft` on text boxes, and `data-do` with an entry in `clicks` for buttons. New forms need a case in the `submit` listener.
- `public/style.css`: add `[data-game=<id>] { --c: … }` with a colour that dark ink reads clearly on (4.5:1 or better).

## 3. Prove it
- `test/games.test.js`: a full play-through, an assertion that secrets don't leak mid-game, and bad input.
- `tools/e2e.mjs`: play it in the browser.
- Run `npm test` and `npm run e2e`, then look at the screenshots at desktop and phone width.
- Update the sheet: status Live, delete "Open questions" and "Build notes", and fix anything the build changed.
- `docs/games/README.md`: move the row from "Proposed" to "Live".
- `docs/backlog.md`: delete the item; `docs/roadmap.md`: add a line under "Done" and update the game count.
- `CLAUDE.md` and `docs/guides/testing.md` if the number of games in the e2e test changed.
