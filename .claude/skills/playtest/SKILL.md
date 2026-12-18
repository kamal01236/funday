---
name: playtest
description: Check that Fun Day still plays end to end and looks right, or turn notes from a real playtest into backlog items. Use for "check everything works", "run the games", "review the screens", or when given feedback from a game session.
---

# Playtest

## Automated play-through
1. Run `npm test`, then `npm run e2e` (on Windows, with Node 22+). Report any failure with its output.
2. Open the screenshot folder printed at the end. Look at each screen and check for:
   - text that's clipped, overlapping or spilling sideways at phone width (`*-m.png`)
   - a screen that doesn't say what to do next
   - a selected state that's hard to see
   - player text that shows raw HTML, which is expected, versus text that was run as HTML, which is a bug
3. Report what you found, newest problem first, with the screenshot name.

## Notes from a real session
1. Add an entry to the log in `docs/guides/playtest.md`, using its template.
2. Turn each problem or request into a backlog item, as the `plan-change` skill does: a new ID, a scope, a priority (a bug that stopped a game is P1), a size, and a "Done when".
3. Add the backlog IDs to the log entry.
4. Tell the owner which new P1 items there are.
