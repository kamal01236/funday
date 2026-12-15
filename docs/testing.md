# Testing

| Command | Where | What it covers | Time |
|---|---|---|---|
| `npm test` or `make test` | Windows or WSL, Node 18+ | Game rules, scoring, secrecy, host powers, people leaving | < 1 s |
| `npm run e2e` | Windows, Node 22+, Edge or Chrome | Three browsers play all four games through the real server, with screenshots | ~40 s |

Run both before calling a change done. Look at the e2e screenshots for any screen you changed, at desktop and phone width. The folder is printed at the end; set `SHOTS=<folder>` to choose it.

## What `test/games.test.js` covers
| Area | Tests |
|---|---|
| Story Gone Wrong | Only the last line shows; nobody writes twice on a story; line-by-line reveal; no voting for your own story or line; scores |
| Secret Gift Swap | Anonymous ideas and votes; final list sorted by votes; redraws; nobody sees another's pair; nobody draws themselves (2–30 players); picks are fitted where possible; someone leaving before or after the draw; notes and chat reach only the right person; only the host redraws, new pairs and a cleared chat after a redraw, the no-count shown only to the host; a "no" looks exactly like a "yes" to everyone else; draws aren't always one ring; the host's chat switch |
| Truth or Lie | Right mix of statements for each mode; answer hidden while guessing and at the tally; no changing a guess; sure-bet scoring; awards |
| Excuse Awards | The host's situations come first; anonymous ballot; no voting for yourself; points; award-by-award reveal; wild cards enforced; renamed awards |
| Timer and reactions | A timeout moves on; a fresh clock for each timed step; none in untimed steps; a timeout that can't move on leaves it to the host; only known emoji, rate limited |
| Rooms | Host-only actions; unknown actions; duplicate names; late joiners; double clicks; tokens never sent to others; everyone leaving |
| Rate limits (`test/limits.test.js`) | Stopped after the limit and let in again next window; addresses and rules counted apart; forwarded addresses trusted only behind a proxy |

## What the e2e test also checks
- Typing isn't lost when someone else's move updates your screen
- Player text with HTML in it is shown as text, not run
- A refresh keeps your seat and your secret
- No layout spills sideways at 390 pixels
- A removed player is sent back to the home page
- The timer shows, reactions float to other players, and a Santa message reaches exactly one person

## Not covered yet
- `make share` and joining from a second computer
- More than 3 players in the browser (more are covered by the rule tests)
- Safari and Firefox
- Host takeover after the host goes offline
- Restarting the server mid-game (saving is exercised, but not reloaded)

## Writing a new test
- Use `setup(game, players, options)` from `test/games.test.js`. It returns `host()`, `act()` and `see()`.
- For every new secret, assert with `noLeak(view, secret)` that other players' views don't contain it.
