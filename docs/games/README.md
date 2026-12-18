# Game design sheets

One sheet per game: how it plays, what's secret, what can be tuned, known weak spots, and ideas linked to the [backlog](../backlog.md). The code is the final word. If a sheet and the code disagree, fix the sheet.

| Game | Module | Colour | Players | Length | Host sets the pace in | Sheet |
|---|---|---|---|---|---|---|
| Story Gone Wrong | `games/story.js` | `#ff7a5c` | 3–30 | 10–15 min | read (line by line) | [story.md](story.md) |
| Secret Gift Swap | `games/gifts.js` | `#4ecb8d` | 3–30 | 10 min, plus the gifts | done | [gifts.md](gifts.md) |
| Truth or Lie | `games/truth.js` | `#84a0ff` | 3–30 | 2 min per player | tally, reveal | [truth.md](truth.md) |
| The Excuse Awards | `games/excuses.js` | `#ffc93c` | 3–30 | 3 min per round | result (award by award) | [excuses.md](excuses.md) |
| Clip Club | `games/clips.js` | `#f78fd0` | 3–30 | 2 min per clip | reveal | [clips.md](clips.md) |

## Shared by every game
- **Moving on:** a phase ends as soon as everyone still playing has acted. The host can always continue without the rest.
- **Timer:** Story, Truth, Excuses and Clip Club (picking only) have an optional turn timer (`games/timer.js`). Each game's `meta.timed` lists which phases it covers, and a multiplier for each. When it runs out, the game moves on as if the host had continued. The server keeps the deadline, so a refresh doesn't reset it.
- **Reactions:** anyone in the room can send 😂 😮 👏 🔥 💀 ❤️ at any time. They float up on everyone's screen with the sender's name, and are never saved.
- **Progress:** while people are acting, everyone sees "3 of 5 done".
- **Confetti** at every game's end, unless the device asks for reduced motion.
- **Leaving:** someone who leaves stops being waited for. If fewer than 2 players are left, the game ends, unless it's already over.
- **Late joiners** watch until the next game.
- **Points** reset with every game; there's no scoreboard across games yet ([B-07](../backlog.md#b-07)).
