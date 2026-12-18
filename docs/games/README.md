# Games

One sheet per game. **Each sheet is self-contained**: requirements, flow, scoring, secrets, settings, weak spots, decisions and open items. To work on one game, read its sheet and its module, and nothing else in this folder. Anything shared by every game (lobby, rules screen, timer, reactions, leaving) is in [../platform/rooms.md](../platform/rooms.md).

The code is the final word. If a sheet and the code disagree, fix the sheet.

## Live

| Game | Id | Colour | Players | Length | Host sets the pace in | Sheet |
|---|---|---|---|---|---|---|
| Story Gone Wrong | `story` | `#ff7a5c` | 3–30 | 10–15 min | read (line by line) | [story.md](story.md) |
| Secret Gift Swap | `gifts` | `#4ecb8d` | 3–30 | 10 min, plus the gifts | done | [gifts.md](gifts.md) |
| Truth or Lie | `truth` | `#84a0ff` | 3–30 | 2 min per player | tally, reveal | [truth.md](truth.md) |
| The Excuse Awards | `excuses` | `#ffc93c` | 3–30 | 3 min per round | result (award by award) | [excuses.md](excuses.md) |
| Clip Club | `clips` | `#f78fd0` | 3–30 | 2 min per clip | reveal | [clips.md](clips.md) |

## Proposed

Designed, not built. Each waits for the owner's approval; its backlog item has the size and order.

| Game | Id | In one line | Size | Backlog | Sheet |
|---|---|---|---|---|---|
| Odd One Out | `odd` | Everyone has the same secret word but one; clues, then a vote | M | [B-15](../backlog.md#b-15) | [odd.md](odd.md) |
| Fake Definitions | `define` | Write a fake meaning for a real word; vote for the real one | M | [B-16](../backlog.md#b-16) | [define.md](define.md) |
| Who Wrote That? | `who` | Answer personal prompts anonymously; guess the author | S | [B-17](../backlog.md#b-17) | [who.md](who.md) |
| Think Alike | `alike` | Pick what you think most of the team will pick | S | [B-18](../backlog.md#b-18) | [alike.md](alike.md) |
| Emoji Riddles | `emoji` | Turn a title into emojis; others race to crack it | M | [B-19](../backlog.md#b-19) | [emoji.md](emoji.md) |
| Host Quiz | `quiz` | The host's own quiz, timed, with a leaderboard | M | [B-20](../backlog.md#b-20) | [quiz.md](quiz.md) |
| Draw It On | `sketch` | Phrase, drawing, description, drawing… passed on | L | [B-21](../backlog.md#b-21) | [sketch.md](sketch.md) |

## Adding a game
Copy [_template.md](_template.md) to `<id>.md`, fill it in, add a row under "Proposed", and add a backlog item to build it. Once built, move the row to "Live" and set the sheet's status.

## Which existing game to copy
| Shape | Copy |
|---|---|
| Write, vote, score, in rounds | `excuses.js` |
| One player's item per turn, host-paced reveal | `truth.js` |
| An item per turn with a secret author, who acts too | `clips.js` |
| Pass it on, then read back | `story.js` |
| Private results, long-running, late joiners | `gifts.js` |
