# Story Gone Wrong

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/story.js` | `#ff7a5c` | 3–30 | 10–15 min |

**The fun:** stories go off the rails because nobody can see more than one line back, then the host reveals them line by line.

## Requirements
Asked for by name only, so all rules are decided.

1. Everyone starts a different story from a given opening line.
2. Each turn stories pass on; a player sees only the previous line.
3. From turn 2, each player gets a twist to include. It isn't checked by the game.
4. Lines per story: 3 to 6 (default 4), never more than the number of players. If the host skips someone, a filler line is added.
5. The host reveals stories one line at a time to read aloud.
6. Everyone votes for the best story (not the one they started) and best line (not their own).
7. A story vote is 1 point to each of its writers; a line vote is 2 points to its writer. Authors are revealed at the end.

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `write` (repeats for each line) | Everyone writes one line | Everyone has written, the timer runs out, or the host continues |
| `read` | The host reveals each story one line at a time | The last line of the last story is shown and the host presses Next |
| `vote` | Everyone votes for the best story (not the one they started) and the best line (not one of theirs) | Everyone has voted, or the timer runs out |
| `end` | — | — |

- Line 1 is always on your own story. After that, `plan()` picks a random sheet for everyone each turn, never one they've written on, so the order says nothing about who wrote what ([D-15](#decisions)). Games saved before this use the old rotation, seat *(i + t) mod players*.
- Lines per story = the setting (3–6), but never more than the number of players.
- A skipped player's line becomes: “…and then, for reasons nobody can explain, nothing happened.” Nobody can vote for it.
- `read` uses `show` (which story) and `shown` (how many lines of it, counting the opener).

## Scoring
- A vote for a story is 1 point to **everyone who wrote a line in it**.
- A vote for a line is 2 points to its writer.
- The end screen shows the scores, the line of the day, the story of the day, and every line with its author and line votes.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| write | The last line of the story in front of them, and their twist | Anything earlier, or who wrote it |
| read | The current story, up to the line just revealed | Authors |
| vote | Whole stories; which lines are their own (greyed out) | Who wrote the other lines |
| end | Every line with its author, the votes and the scores | — |

## Settings and content
- `turns`: 3, 4, 5 or 6 (default 4)
- `timer`: no timer (default), 45 s, 1, 1½ or 2 minutes, for `write` and `vote`
- `OPENERS`: 12 opening lines. `TWISTS`: 22 twists, dealt fresh every turn. With more than 22 players, twists repeat within a turn.

## Weak spots
- The twist is a suggestion; nothing checks that it was used.
- With 10 or more players, revealing every line takes many clicks ([B-11](../backlog.md#b-11)).
- The vote screen is long on a phone, because every line is a choice.

## Decisions
Decisions about this game only. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

### D-11 Story votes reward every writer
Stories are group work, so a story vote is 1 point to each person who wrote a line in it. The best-line vote (2 points) rewards individuals.

### D-15 Story sheets go round in a random order
With a fixed rotation, the same person always wrote just before you, and lines by one author sat in a diagonal across the stories, so you could group lines by author before the end. Turn 1 is still your own story, and each later turn is a random matching (`plan()` in `games/story.js`) that never gives anyone the same sheet twice. Games saved before this keep the old rotation.

## Open items
From the [backlog](../backlog.md), scope `story`. Items scoped `all games` or `room` affect this game too.
- [B-08](../backlog.md#b-08) Host's own content in every game
- [B-11](../backlog.md#b-11) Keep Story Gone Wrong short for big groups

## Ideas
- Let the host add openers and twists ([B-08](../backlog.md#b-08)).
- A final round where everyone writes a title for the story.
- A "Reveal the rest" button for the host.
