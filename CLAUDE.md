# Fun Day

Team party games in the browser. A visitor starts a game, shares a 5-character code or link, and everyone plays live from their own device. No accounts.

## Read first
- [docs/requirements.md](docs/requirements.md): what was asked for, game rules, and how unclear points were interpreted
- [docs/design.md](docs/design.md): architecture, API, state, privacy model, visual design
- [docs/roadmap.md](docs/roadmap.md): what's done, known limits, what's next
- [docs/backlog.md](docs/backlog.md): the list of improvements, each with a "Done when"
- [docs/games/](docs/games/): one design sheet per game: flow, secrets, settings, weak spots
- [docs/decisions.md](docs/decisions.md): why things are the way they are
- [docs/testing.md](docs/testing.md), [docs/playtest.md](docs/playtest.md), [docs/content-style.md](docs/content-style.md)

## Commands
- `make`: list the WSL commands (`make start`, `make deploy`, `make share`…). Calls Node directly, because the owner's WSL has no Linux npm
- `npm start`: run on http://localhost:3000 (`PORT` and `DATA_DIR` can be overridden)
- `npm test`: game rules and secrecy tests
- `npm run e2e`: plays all four games in headless Edge or Chrome with three players (`BROWSER_PATH` overrides the browser, `SHOTS` sets the screenshot folder)

The app runs on Node 18 (the version in the owner's WSL). The e2e script needs Node 22 or later and runs on Windows.

No dependencies and no build step. Restart the server after changing server code or adding files to `public/`; edits to existing `public/` files only need a page refresh.

## Where things live
- `server.js`: HTTP, live updates (server-sent events), saving to `data/rooms.json`
- `rooms.js`: players, host powers, starting and advancing games
- `limits.js`: rate limits per visitor address
- `games/*.js`: one module per game; rules text and settings are in its `meta`
- `Makefile`, `tools/wsl-share.ps1`: running in WSL
- `tools/server-setup.sh`: putting it online on an Ubuntu cloud server with HTTPS
- `tools/e2e.mjs`: the browser test
- `public/app.js`: the whole client; `screens[game][phase]` renders each screen

## Rules to keep
1. **Secrets stay on the server.** A module's `view()` may only return what that one player may know. Never send a secret and hide it in the client. Any new secret needs a test that it doesn't leak.
2. **Game state is plain JSON** (no Set, Map, Date or class), because rooms are saved to disk.
3. **Bump `g.n` on every phase or turn change.** It makes up `step`, which rejects stale clicks and resets unsent picks in the client.
4. **Validate all player input in the game's `act()`**, using `fail('message')` for errors players should see.
5. **Escape all player text in the client** with `esc()`. Content Security Policy blocks inline scripts and `style="..."`.
6. **Keep rules text and code in step.** Players read `meta.rules`; if behaviour changes, update it and docs/requirements.md.
7. Stay dependency-free unless there's a strong reason not to.

8. **Keep the docs in step.** When behaviour changes, update the game's sheet in docs/games/, and the backlog and roadmap.

## Skills and agents
- `add-game`: a new game
- `improve-game`: change an existing game, or work on a backlog item
- `add-content`: openers, twists and situations
- `playtest`: play-through and screen review, or turning session notes into backlog items
- Agent `secrecy-reviewer`: run after changing what any player can see

All Claude files for this project live in `.claude/` here, including memory (`.claude/memory/MEMORY.md`). Don't write to the user-level `~/.claude`.
