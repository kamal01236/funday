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
| Think Alike | `alike` | `#b8e35a` | 3–30 | 30 s per question | reveal | [alike.md](alike.md) |
| Who Wrote That? | `who` | `#ffb27a` | 3–30 | 1 min per answer | reveal | [who.md](who.md) |
| Odd One Out | `odd` | `#3fd0c8` | 4–30 | 3 min per round | talk, reveal | [odd.md](odd.md) |
| Fake Definitions | `define` | `#c3a6ff` | 3–30 | 3 min per word | reveal | [define.md](define.md) |
| Emoji Riddles | `emoji` | `#6fd3ff` | 3–30 | 45 s per riddle | reveal | [emoji.md](emoji.md) |
| Host Quiz | `quiz` | `#ff9aa8` | 3–30, counting the host | 30 s per question | reveal (the host runs it and doesn't play) | [quiz.md](quiz.md) |
| Draw It On | `sketch` | `#e8d36b` | 4–30 | 10–15 min | show (step by step) | [sketch.md](sketch.md) |
| Swap Shop | `swap` | `#d8b08c` | 3–30 | 1½ min per item, plus 5 min | wrapped, seen, drumroll, answer | [swap.md](swap.md) |

## Proposed

Designed, not built. None right now.

## Adding a game
Copy [_template.md](_template.md) to `<id>.md`, fill it in, add a row under "Proposed", and add a backlog item to build it. Once built, move the row to "Live" and set the sheet's status.

## Which existing game to copy
| Shape | Copy |
|---|---|
| Write, vote, score, in rounds | `excuses.js` |
| One player's item per turn, host-paced reveal | `truth.js` |
| An item per turn with a secret author, who acts too | `clips.js` |
| Pass it on, then read back | `story.js` (`sketch.js` for drawings) |
| One question at a time, everyone answers, host-paced reveal | `alike.js`, `quiz.js` |
| Host runs it without playing | `quiz.js` (`meta.hostSitsOut`) |
| Photos from players | `swap.js` |
| Private results, long-running, late joiners | `gifts.js` |
