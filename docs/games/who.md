# Who Wrote That?

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/who.js` | `#ffb27a` | 3–30 | 1 min per answer |

**The fun:** learning surprising things about colleagues while trying to work out who wrote “I once got lost in my own office building”.

## Requirements
| # | Requirement | From |
|---|---|---|
| W1 | Everyone answers personal prompts anonymously | Decided |
| W2 | Answers are shown one at a time and everyone guesses who wrote each | Decided |
| W3 | Points for right guesses and for fooling people | Decided |
| W4 | With a big group, only some answers are guessed, so the game stays short | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `answer` | Everyone answers 3 prompts (each up to 140 characters); a prompt can be skipped, but at least 1 must be answered | Everyone has handed in, the timer runs out (3 × the setting), or the host continues (needs answers from at least 2 people) |
| `guess` | Everyone picks who they think wrote the answer on screen. **The author picks too** (any name; ignored), so the “done” list doesn't give them away | Everyone has guessed, or the timer runs out |
| `reveal` | — (the author, who guessed whom, scores) | The host presses Next |
| `end` | — | — |

`guess` and `reveal` repeat for each chosen answer. **Choosing answers:** one random answer from each writer first, then second answers, then third, up to the `count` setting; the chosen answers are then shuffled, so their position says nothing about the writer. In “different for each person” mode, the questions (the host's own first) are shuffled and dealt in random order, so the host's list and the join order don't show who answered what.

**Prompts** are dealt at random from `PROMPTS`, the same 3 for everyone so answers can be compared, or different per player (setting).

## Scoring
- Right guess: +2.
- Author: +1 for every wrong guess on their answer.
- Awards: **Mind reader** (most right guesses) and **Dark horse** (most people fooled).

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| answer | Their prompts and own answers | Anyone else's answers |
| guess | The answer and its prompt, the list of players who answered; the author sees the same screen (no “this is yours”) | The author, others' guesses, answers not yet shown |
| reveal | The author, every guess, scores | Answers that weren't chosen, ever |

The author's guess must be stored like anyone else's and never affect scores. `view()` for the author must be identical in shape to everyone else's.

## Settings and content
- `count`: how many answers to guess: 8, 12 (default), 20 or all
- `prompts`: `same` (default) or `mixed`
- `timer`: none (default) up to 2 minutes, for `guess`; `answer` gets three times as long
- `custom`: the host's own prompts, one per line
- Built-in content: `PROMPTS`, about 30 light personal prompts (“A food I secretly love”, “My first job”, “A skill nobody here knows I have”). Nothing about family, health, money, religion or relationships. Follow [content-style.md](../guides/content-style.md).

## Weak spots
- With “answers to guess” equal to the number of writers, each comes up exactly once, so the last answer can be worked out by elimination. The order is shuffled, so only the last one or two are given away.
- Close friends guess each other easily; new joiners can't guess anyone. Accepted: that's how the team gets to know each other.
- Writing style gives people away. The 140-character cap helps.
- Truth or Lie has a similar “who is this about” feel; play them on different days.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `who`. Items scoped `all games` or `room` affect this game too.
- None.

## Ideas
- A “Guess who” mode for Truth or Lie uses the same mechanic (see [truth.md](truth.md#ideas)).
- Let the writer add a one-line story at the reveal, like Clip Club’s “why it’s great”.
