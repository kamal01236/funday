# Story Gone Wrong

**The fun:** stories go off the rails because nobody can see more than one line back, then the host reveals them line by line.

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `write` (repeats for each line) | Everyone writes one line | Everyone has written, the timer runs out, or the host continues |
| `read` | The host reveals each story one line at a time | The last line of the last story is shown and the host presses Next |
| `vote` | Everyone votes for the best story (not the one they started) and the best line (not one of theirs) | Everyone has voted, or the timer runs out |
| `end` | — | — |

- Line 1 is always on your own story. After that, `plan()` picks a random sheet for everyone each turn, never one they've written on, so the order says nothing about who wrote what ([D-15](../decisions.md)). Games saved before this use the old rotation, seat *(i + t) mod players*.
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

## Ideas
- Let the host add openers and twists ([B-08](../backlog.md#b-08)).
- A final round where everyone writes a title for the story.
- A "Reveal the rest" button for the host.
