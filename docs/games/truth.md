# Truth or Lie

**The fun:** finding out which wild fact about a colleague is real, betting on it, and watching the votes before the answer.

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `fill` | Everyone writes 2–4 truths and 2–4 lies | Everyone has handed in, the timer runs out (3 × the setting), or the host continues (needs at least 1 list) |
| `guess` | Everyone except the person in the hot seat picks a statement, and can bet that they're sure | Everyone has guessed, or the timer runs out |
| `tally` | — (the host moves on) | The host reveals the answer |
| `reveal` | — (the host moves on) | The host presses Next |
| `end` | — | — |

`guess`, `tally` and `reveal` repeat for each person who handed in a list, in random order. A guess can't be changed.

**Dealing a turn:** for "find the lie", 2 random truths plus 1 random lie, shuffled. For "find the truth", the other way round. "Surprise us" picks one of the two at random each turn.

**Scoring** (`POINTS` in `games/truth.js`):
| | Normal | Sure |
|---|---|---|
| Right | +2 | +3 |
| Wrong | 0 | −1 |

The person in the hot seat gets 1 point for every wrong guess. At the end: **Lie detector** (most right guesses) and **Best poker face** (most people fooled). Ties share an award.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| fill | Their own form | Anyone's lists |
| guess | Three statements, whose they are, what to find, their own guess | Which one is odd, others' guesses |
| tally | Who guessed which statement, and who was sure | Which one is odd, the scores |
| reveal | The answer, the guesses, the scores | Unused statements, ever |

## Settings
- `mode`: `lie` (default), `truth` or `mix`
- `timer`: no timer (default) up to 2 minutes, for `guess`; `fill` gets three times as long

## Weak spots
- Players who didn't hand in a list don't get a hot-seat turn, but still guess and score.
- The person in the hot seat has nothing to do on their phone while others guess.
- Statements aren't checked for quality, so "I am a human" works as a truth.

## Ideas
- A "Guess who" mode: statements are shown without a name, and players guess both who wrote them and which is the lie.
- Let the person in the hot seat add one sentence of defence before the reveal.
