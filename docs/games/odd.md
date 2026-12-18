# Odd One Out

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Proposed ([B-15](../backlog.md#b-15)) | `games/odd.js` | `#3fd0c8` (check contrast) | 4–30 | 3 min per round |

**The fun:** everyone has the same secret word except one person, who has a close one and may not even know it. One-word clues, suspicious looks, then the vote.

## Requirements
| # | Requirement | From |
|---|---|---|
| O1 | Each round, everyone gets the same secret word except one player, who gets a close one (e.g. “coffee” / “tea”) | Decided |
| O2 | Everyone gives a one-word clue about their word; then everyone votes for who they think is odd | Decided |
| O3 | Clues are handed in at the same time and shown together, so 30 players don't wait for turns | Decided |
| O4 | The odd player wins the round if not caught; when caught in “blank” mode, they can still steal it by guessing the word | Decided |
| O5 | 1–5 rounds (default 3), a different odd player each round where possible | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `clue` | Everyone types one word about their word | Everyone has handed in, the timer runs out, or the host continues (needs at least 3 clues) |
| `talk` | — (all clues shown with names; the room discusses out loud) | The host presses “Vote now” |
| `vote` | Everyone votes for one player, not themselves | Everyone has voted, or the timer runs out |
| `steal` | Only in “blank” mode, and only if the odd player was caught: they type a guess at the word. Everyone else sees “They get one guess…” | They guess, or the timer runs out |
| `reveal` | — (both words, the odd player, the votes, the scores) | The host presses Next |
| `end` | — | — |

`clue` to `reveal` repeat for each round. With “Two clues” on, `clue` and `talk` run twice before the vote.

**Caught:** the odd player has the most votes. A tie at the top that includes the odd player counts as not caught.

**Clue check** (in `act()`): one word, letters only, up to 20 characters, and not the player's own word or a word containing it. The server knows each player's word, so it can check without leaking it.

## Scoring
- Odd player caught: +2 to everyone who voted for them.
- Odd player not caught: +3 to the odd player.
- Blank mode, caught, right guess: +3 to the odd player (the steal), and voters still get their +2.
- Awards at the end: **Sharpest eye** (most right votes) and **Smoothest liar** (most rounds survived as the odd one).

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| clue | Their own word (in close mode, with no hint that it may be different); in blank mode the odd player sees “You're the odd one: blend in” | Anyone else's word, who is odd, others' clues |
| talk | Every clue with its writer's name | Words, who is odd |
| vote | Clues, their own vote | Others' votes, who is odd |
| steal | Everyone: that the odd player was caught and gets one guess. The odd player: a box for the guess | The odd player: the main word, still |
| reveal | Both words, the odd player, every vote, scores | — |

`view()` must never send the other word or the odd player's id before `reveal`. Test it with `noLeak` in every phase.

## Settings and content
- `mode`: `close` (default: the odd player gets a close word and doesn't know) or `blank` (the odd player gets no word and knows)
- `rounds`: 1, 2, 3 or 5 (default 3)
- `clues`: one (default) or two clue rounds before the vote
- `timer`: none (default) up to 2 minutes, for `clue`, `vote` and `steal`
- `custom`: the host's own pairs, one per line as `word / close word`
- Built-in content: `PAIRS`, about 40 pairs from office life and everyday things (`coffee / tea`, `Monday / Friday`, `laptop / tablet`). Follow [content-style.md](../guides/content-style.md).

## Weak spots
- With 4 players, one wrong vote decides everything; the game is better with 6 or more.
- In close mode, a vague clue (“nice”) is safe for everyone, so rounds can be dull. The rules text should push for specific clues.
- A player who leaves mid-round as the odd one ends the round with no winner.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `odd`. Items scoped `all games` or `room` affect this game too.
- [B-15](../backlog.md#b-15) Build Odd One Out

## Open questions
- Two odd players when there are more than 10 people?
- Should the `talk` phase have its own timer, or is it always out loud?

## Build notes
- Copy `games/excuses.js` (rounds of write, vote, result).
- No platform changes needed.
- Tests: the other word and the odd id don't leak in `clue`, `talk`, `vote` or `steal`; clue validation; tie handling; someone leaving.

## Ideas
- A “double agent” round where the odd player knows the main word too and must lose on purpose.
