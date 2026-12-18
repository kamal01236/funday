# Host Quiz

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Proposed ([B-20](../backlog.md#b-20)) | `games/quiz.js` | `#ff9aa8` (check contrast) | 2–30, plus the host | 30 s per question |

**The fun:** a quiz about your own team and company, written by the host, with a live leaderboard.

## Requirements
| # | Requirement | From |
|---|---|---|
| Q1 | The host writes the questions, each with one right answer and 1–3 wrong ones | Decided |
| Q2 | Everyone answers each question against a timer; faster right answers score more | Decided |
| Q3 | The host runs the quiz and doesn't play | Decided |
| Q4 | The scores after each question, and a podium at the end | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `ask` | Everyone except the host picks an answer; the host sees the question and how many have answered | Everyone has answered, or the timer runs out |
| `reveal` | — (the right answer, how many picked each, top 5) | The host presses Next |
| `end` | — | — |

`ask` and `reveal` repeat for each question. An answer can't be changed. The answers are shuffled per question (the same order for everyone).

## Scoring
- Right answer: +2, plus +1 if it was among the fastest third of right answers (the server times it).
- Awards: podium of the top 3; ties share a place.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| ask | The question, the answers, their own pick | The right answer, others' picks |
| ask (host) | The question, the right answer, “3 of 5 answered” | Who picked what |
| reveal | The right answer, the count per answer, top 5 and their own score | Who picked each wrong answer |

The right answer is sent only to the host before `reveal`. Questions not yet asked are never sent to players.

## Settings and content
- `questions` (text, long): one per line, `Question? | right answer | wrong | wrong | wrong`. Up to 30 questions and 4,000 characters. Lines that don't parse are shown to the host in the lobby before starting.
- `timer`: 15 s, 20 s (default), 30 s, 45 s, for `ask`
- Built-in content: none. With no questions, the game can't start, and the lobby says so.

## Weak spots
- The host writing 10 questions in the lobby box is fiddly on a phone; it's easier on a laptop, pasted from notes.
- Questions about colleagues should be kind; the rules text should say so.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `quiz`. Items scoped `all games` or `room` affect this game too.
- [B-20](../backlog.md#b-20) Build Host Quiz
- [B-22](../backlog.md#b-22) The host can sit out a game (needed first)

## Open questions
- Should the host be able to play too, with someone else writing the questions? That would need content from a player who isn't the host.
- A small built-in general-knowledge pack, for when the host hasn't prepared?

## Build notes
- Copy `games/truth.js` for the one-item-per-turn loop.
- Needs [B-22](../backlog.md#b-22): today every seated player is waited for, including the host.
- The server records the time of each answer (`Date.now()` stored as a number, not a `Date`).
- Tests: the right answer reaches only the host before `reveal`; later questions never leak; speed bonus; the host isn't waited for and doesn't score.

## Ideas
- Pairs with [B-07](../backlog.md#b-07), the scoreboard across games.
