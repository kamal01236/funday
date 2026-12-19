# Testing

| Command | Where | What it covers | Time |
|---|---|---|---|
| `npm test` or `make test` | Windows or WSL, Node 18+ | Game rules, scoring, secrecy, host powers, people leaving | < 1 s |
| `npm run e2e` | Windows, Node 22+, Edge or Chrome | Three browsers (four for Odd One Out and Draw It On) play all thirteen games through the real server, with screenshots | ~2 min |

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
| Think Alike (`test/more-games.test.js`, as are the six below) | No totals before everyone has picked; picks can change; ties at the top all score; the host's own questions first |
| Who Wrote That? | The writer guesses too and looks like everyone else; everyone comes up before anyone twice; unchosen answers never show; scoring |
| Odd One Out | Only your own word; clue checks; caught pays the voters; a tie lets the odd one escape; blank mode and the steal |
| Fake Definitions | Your own fake is off your list; the real one is unmarked; too-close fakes refused; scoring |
| Emoji Riddles | Emojis only; the answer stays hidden; wrong guesses stay private; close spellings; moves on when all have cracked it |
| Host Quiz | The host runs it without a seat; only the host sees the answer; bad question lines change nothing; speed bonus; a seated new host sees nothing extra |
| Draw It On | Drawings are checked; only the step before yours; no authors in the show; no starring your own step; stars score |
| Swap Shop (`test/swap.test.js`, as are the two below) | Items hidden until unwrapped; owners until their answer; reactions as counts; the owner's bluff; host removal; leavers in every phase; nobody gets their own item back |
| Photos | Only small JPEGs; opened only by those who may see them; gone after the game, after 10 minutes of results, or after 24 hours |
| Clean-up | Rooms go after 7 days, also at startup |
| Secret settings | The host's own answers (`secret` options) never reach a seated player |
| Rate limits (`test/limits.test.js`) | Stopped after the limit and let in again next window; addresses and rules counted apart; forwarded addresses trusted only behind a proxy |

## What the e2e test also checks
- Typing isn't lost when someone else's move updates your screen
- Player text with HTML in it is shown as text, not run
- A refresh keeps your seat and your secret
- No layout spills sideways at 390 pixels
- A removed player is sent back to the home page
- The timer shows, reactions float to other players, and a Santa message reaches exactly one person (this check sometimes fails on timing; rerun it)
- The quiz host sees the right answer and no player does; a non-emoji riddle is refused

## Not covered yet
- `make share` and joining from a second computer
- More than 4 players in the browser (more are covered by the rule tests)
- Drawing with a real finger: the browser test sends simulated pointer events
- Safari and Firefox
- Host takeover after the host goes offline
- Restarting the server mid-game (saving is exercised, but not reloaded)

## Writing a new test
- Use `setup(game, players, options)` from `test/games.test.js`. It returns `host()`, `act()` and `see()`.
- For every new secret, assert with `noLeak(view, secret)` that other players' views don't contain it.
