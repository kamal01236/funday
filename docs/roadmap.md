# Status and next steps

Last updated 14 December 2026 (game improvements).

## Done
- Four games, playable from start to finish
- Rooms: code and link, host controls, late joiners, reconnecting, host takeover, saving across restarts
- Tests for rules and secrecy; a browser test that plays all four games with three players
- Make commands for running in WSL
- Every game: emoji reactions, optional turn timer (Story, Truth, Excuses), progress bar, confetti
- Story Gone Wrong: line-by-line reveal, best-line vote, scores
- Secret Gift Swap: wishlist notes, anonymous Santa chat, at most 3 redraws
- Truth or Lie: "I'm sure" bets, a vote tally before the answer, Lie detector and Best poker face awards
- Excuse Awards: wild cards, award-by-award reveal, renameable awards
- Secret Gift Swap: the host can turn the Santa chat on or off
- Privacy review of the new features: a "no" to the gift draw stays anonymous, draws don't give away your Santa, story order doesn't group lines by author
- Docs for carrying on: game sheets, backlog, decisions, testing, playtest and writing guides; Claude skills and a secrecy-review agent

## Not tested yet
- `make share`, which needs Windows admin, and joining from a second computer
- More than 5 players in a live game (the draw itself is tested up to 30)
- Safari and Firefox
- The new features with a real group: is the timer the right length? Do reactions distract?

## Known limits
- **One server process.** Rooms are in its memory, so it can't be spread across several.
- **No rate limiting.** Fine on an office network; add it, along with HTTPS, before going on the public internet.
- **Lost browser data means a lost seat**, including that player's Secret Santa match.
- **WSL may shut down when idle.** Keep a WSL terminal open while playing.

## To decide
- Secret Gift Swap: agree before or after names are shown? (See the open question in [requirements.md](requirements.md).)
- Where should it be hosted so remote teammates can join? ([B-04](backlog.md#b-04))

## Next
Improvements, with priorities and finish lines, are in [backlog.md](backlog.md).
