# Clip Club

**The fun:** hearing everyone's favourite song, joke or film scene, guessing whose it is, and making them defend it.

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `pick` | Everyone hands in a YouTube link, a start and end time (90 seconds at most), and an optional "why it's great" | Everyone has handed in, the timer runs out (3 × the setting), or the host continues (needs at least 2 clips) |
| `play` | Everyone except the owner guesses whose clip it is and picks a reaction; the owner fills in the same form (ignored), so neither their screen nor the "done" list gives them away | Everyone has guessed, or the host continues |
| `reveal` | — (the host moves on; the owner defends their pick out loud) | The host presses Next |
| `end` | — | — |

`play` and `reveal` repeat for each clip, in random order. A guess can't be changed. If the owner leaves before their turn, their clip is skipped.

**Scoring** (`POINTS` in `games/clips.js`): right guess +2; the owner gets +1 for every "Loved it". Awards: **Crowd favourite** (most "Loved it") and **Best mind reader** (most right guesses).

**Links:** `videoId()` accepts youtube.com/watch, youtu.be, shorts, embed, live and a bare 11-character id. Times are `65`, `1:05` or `1:01:05`. Only the id and the times are stored, never the link as typed.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| pick | Their own form | Anyone's clip |
| play | The current clip, everyone who brought a clip except themselves, their own guess; the owner sees "This one's yours" | Whose clip it is, others' guesses, the "why" |
| reveal | Owner, "why", every guess and reaction, scores | — |

## Client
The video lives in `#clip`, outside `#stage`, so tapping a guess doesn't restart it. It is remounted only when the step or clip changes, or on "Play again". CSP allows frames from `https://www.youtube-nocookie.com` only; the iframe sends a referrer, which YouTube needs.

## Weak spots
- Autoplay with sound is often blocked on phones: players tap play. Devices aren't in sync to the second.
- Some videos don't allow embedding; the player shows YouTube's error. Nothing checks this at hand-in.
- With 3 players, the guess is 50/50.
- Owners are revealed one by one, so later clips are easier to guess and the last one is a giveaway for anyone keeping track.
