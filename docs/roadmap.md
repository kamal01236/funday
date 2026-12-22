# Status and next steps

Last updated 22 December 2026 (rooms close after 2 hours).

## Done
- Thirteen games, playable from start to finish (Clip Club added 18 December 2026; Think Alike, Who Wrote That?, Odd One Out, Fake Definitions, Emoji Riddles, Host Quiz and Draw It On added 18 December 2026, was B-15 to B-21; Swap Shop added 19 December 2026, was B-23 and B-24)
- Rooms: code and link, host controls, late joiners, reconnecting, host takeover, saving across restarts
- Secret Gift Swap: latecomers can join until the reveal and are added to the draw; one person per location (fixed on Fly.io, where everyone had looked like one location)
- Secret Gift Swap: 5 ideas each, host-set vote count, live vote totals open until the draw, up to 3 to give
- Secret Gift Swap: every member receives a different gift; ideas can be added while picking
- Secret Gift Swap: voting required, votes up to the number of players
- Secret Gift Swap: an occasion setting, default Secret Santa
- Secret Gift Swap: the host checks the suggestions (add, edit, remove) before they are shown to everyone for voting
- Tests for rules and secrecy; a browser test that plays all thirteen games with three or four players
- Make commands for running in WSL
- Every game: emoji reactions, optional turn timer (Story, Truth, Excuses), progress bar, confetti
- Story Gone Wrong: line-by-line reveal, best-line vote, scores
- Secret Gift Swap: wishlist notes, anonymous Santa chat, host-controlled redraws (new pairs, chat cleared)
- Truth or Lie: "I'm sure" bets, a vote tally before the answer, Lie detector and Best poker face awards
- Excuse Awards: wild cards, award-by-award reveal, renameable awards
- Secret Gift Swap: the host can turn the Santa chat on or off
- Rate limits by visitor address, and a cap on rooms (was B-10)
- `tools/server-setup.sh`: one command puts the app on a free cloud VM with HTTPS ([B-04](backlog.md#b-04) once tried)
- Privacy review of the new features: a "no" to the gift draw stays anonymous, draws don't give away your Santa, story order doesn't group lines by author
- Docs for carrying on: game sheets, backlog, decisions, testing, playtest and writing guides; Claude skills and a secrecy-review agent
- Gift swap: the reveal shows all pairs to the host only; other players see just their own pair (15 December 2026)

- Optional Google AdSense side rails on wide screens (D-22), and test-then-deploy to Fly.io from GitHub Actions (D-23)
- Room experience (18 December 2026): the lobby shows who's here as avatars and the games as small tickets (the host picks; others tap ♥ to say what they'd like); every game opens with a rules screen and "I'm ready" (D-24); the results end with "What's next?": play again or pick the next ticket
- The host can run a game without playing in it (`meta.hostSitsOut`, used by Host Quiz; was B-22, D-26); settings that hold answers reach only the host (D-25)
- Secret Gift Swap: a redraw could give someone themselves, about 1 in 8 times with 5 players. This was the test that failed now and then; fixed, with a test of 200 redraws (18 December 2026)

- Data is deleted sooner: rooms after 7 days without a move, Swap Shop photos when the game ends or after 24 hours (19 December 2026, D-28, D-29)
- Rooms close 2 hours after they're created, with a 10-minute warning that anyone can answer by adding an hour; then the room is deleted and every tab disconnected, so the Fly.io machine can stop (22 December 2026, D-30)

## Not tested yet
- Swap Shop on real phones: the camera, pinching to zoom, and iPhone photos
- The seven new games with a real group, and drawing with a finger on real phones (the browser test draws with simulated pointer events)
- `make share`, which needs Windows admin, and joining from a second computer
- `tools/server-setup.sh` on a real cloud server
- More than 5 players in a live game (the draw itself is tested up to 30)
- Safari and Firefox
- Clip Club with real videos: autoplay with sound may be blocked on some phones (players press play), and some videos refuse to be embedded
- The new features with a real group: is the timer the right length? Do reactions distract?

## Known limits
- **One server process.** Rooms are in its memory, so it can't be spread across several.
- **Anyone who finds the address can create rooms.** Rate limits stop floods, not visitors.
- **Lost browser data means a lost seat**, including that player's Secret Santa match.
- **Address headers are trusted as sent.** `Fly-Client-IP` and `X-Forwarded-For` can be faked where no proxy overwrites them, to get round rate limits or one person per location (D-21).
- **WSL may shut down when idle.** Keep a WSL terminal open while playing.
- **Fly.io sleeps when idle.** The machine stops once nobody is connected, so the first visit after a quiet spell waits a few seconds while it starts. Rooms survive on the volume until they close (2 hours, or more if extended). Limits per address: 10 new rooms an hour, 40 joins per 10 minutes, 240 actions a minute; 500 rooms in all.

## To decide
- Secret Gift Swap and the 2-hour room limit: a swap that waits days for swap day is now deleted unless someone keeps extending it. Exempt it, or let a swap pause instead of closing? (D-30)
- Secret Gift Swap: agree before or after names are shown? (See D-06 and the open question in [games/gifts.md](games/gifts.md#requirements).)

## Next
Planned work, with scope, priorities, finish lines and build order, is in [backlog.md](backlog.md).
