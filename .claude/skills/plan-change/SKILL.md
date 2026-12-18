---
name: plan-change
description: Turn a suggested change, request or new game idea for Fun Day into scoped backlog items and place them in the build order, without building anything. Use for "I want…", "what if every game…", "plan this", "add this to the backlog", "suggest games", or a list of ideas to sequence.
---

# Plan a change

The owner suggests; this skill files and orders. Don't change code.

1. **Read only `docs/backlog.md`** first. Check the change isn't already an item; if it is, update that item instead.
2. **Work out the scope** from the request: `room`, `platform`, `all games`, or the game ids it touches. If unsure which games are affected, read `docs/games/README.md` (the index), not the sheets.
3. **Read only the docs the scope names** (see the table in `docs/backlog.md`), to check it fits and to find what it depends on. For `all games`, read `docs/platform/rooms.md` and, only if needed, the "Flow" of each sheet.
4. **Split it** if one part could ship alone: one item per independent change, and one item per new game.
5. **Write each item** with the next free ID (and bump it): a row in the table (scope, status `proposed`, priority, size, depends on) and a section with a bold one-line summary, “Done when”, and notes on secrecy or content if they apply.
6. **For a new game,** also copy `docs/games/_template.md` to `docs/games/<id>.md`, fill it in with status Proposed, and add a row under "Proposed" in `docs/games/README.md`.
7. **For a game-specific item,** add its ID under "Open items" in that game's sheet.
8. **Place it in the build order** using the ordering rules in the backlog. Say why if it jumps ahead of anything.
9. **Report** in a few lines: the items, their scope, where they sit in the order, and any question the owner must answer before it can be `ready`.
