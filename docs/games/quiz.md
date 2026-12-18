# Host Quiz

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/quiz.js` | `#ff9aa8` | 3–30, counting the host | 30 s per question |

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

The right answer is sent only to the quizmaster before `reveal`: the host who started the quiz without a seat (`room.master`, [D-26](../platform/decisions.md)). Anyone who becomes host later, seated or a latecomer, never sees it. Questions not yet asked are never sent to players.

## Settings and content
- `questions` (text, long): one per line, `Question? | right answer | wrong | wrong | wrong`. Up to 30 questions and 4,000 characters. A secret setting ([D-25](../platform/decisions.md)): only the host sees it, while they aren't playing. If a line doesn't fit, Start fails and names the line; nothing else changes.
- `timer`: 15 s, 20 s (default), 30 s, 45 s, for `ask`
- Built-in content: none. With no questions, Start fails with a message saying what to write.

## Weak spots
- The host writing 10 questions in the lobby box is fiddly on a phone; it's easier on a laptop, pasted from notes.
- Questions about colleagues should be kind; the rules text should say so.
- With 2 players, the count per answer plus your own pick tells you the other player's pick. Accepted: it's shown only after the answer.
- If the quizmaster leaves or someone else becomes host, nobody sees the answers any more; the new host can still move the quiz on.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `quiz`. Items scoped `all games` or `room` affect this game too.
- None.

## Ideas
- Pairs with [B-07](../backlog.md#b-07), the scoreboard across games.
- Let the host play too, with a player writing the questions.
- A small built-in general-knowledge pack for when the host hasn’t prepared.
