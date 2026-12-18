---
name: improve-game
description: Change how an existing Fun Day game plays, such as rules, scoring, phases, settings or screens, or work on an item from docs/backlog.md. Use for "make X better", "change the rules of…", "fix this in the gift game" or "do B-05".
---

# Improve a game

1. **Know the game.** Read its sheet in `docs/games/<id>.md` (requirements, flow, secrets, decisions and open items are all there) and its module in `games/<id>.js`. Don't read other games' sheets. For a backlog item, read its entry in `docs/backlog.md` and use its "Done when" as the goal; if its scope is `room` or `all games`, also read `docs/platform/rooms.md`.
2. **Agree the change** if it alters rules players know, scoring or anything secret: say what will change in one or two sentences, and ask if it isn't clear from the request.
3. **Change the server first** (`games/<id>.js`, and `rooms.js` only if it's shared). Follow the rules in CLAUDE.md: plain JSON state, bump `g.n` on phase changes, validate in `act()`, and send only what each player may know in `view()`.
4. **Then the screen** in `public/app.js` (`screens.<id>`), following `docs/guides/content-style.md`.
5. **Test.** Extend `test/games.test.js`: the new behaviour, bad input, and `noLeak` for anything secret. Run `npm test`, then `npm run e2e`, and look at the screenshots of changed screens. If a secret changed, ask the `secrecy-reviewer` agent to review it.
6. **Update the docs, all of these:**
   - `meta.rules` in the module, which players read
   - `docs/games/<id>.md`: Flow, What each player sees, Settings, and Requirements if behaviour from the brief changed
   - a decision someone might question: take the next free ID from `docs/platform/decisions.md`, add it to its index, and write the entry under "Decisions" in the game's sheet
   - shared behaviour: `docs/platform/rooms.md` instead
   - `docs/backlog.md`: delete the finished item (and its line under "Open items" in the sheet), and add a line under "Done" in `docs/roadmap.md`
7. Tell the owner to run `make restart` (if deployed) or restart `make start`.
