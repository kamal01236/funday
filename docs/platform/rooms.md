# Rooms, lobby and what every game shares

Read this to work on anything that isn't one game's rules: joining, the lobby, the host's powers, the rules screen, "What's next?", or a feature that every game gets. A single game's rules are in its sheet in [../games/](../games/).

Source: the project owner's brief, 11 December 2026, plus later requests (dated). "Asked for" is from the owner. "Decided" fills a gap and can be changed.

## Requirements

| # | Requirement | From |
|---|---|---|
| S1 | A visitor picks a game, starts it, and gets a code and link to share | Asked for |
| S2 | Others join with the code or link | Asked for |
| S3 | Each game has defined rules, shown to players: in the lobby, and on a rules screen everyone sees before each game starts (18 December) | Asked for, rules screen decided |
| S4 | No accounts; players enter only a name | Decided |
| S5 | Whoever creates the room is host: they choose settings, start, continue without slow players, and remove people | Decided |
| S6 | The same room can play one game after another. Games are picked from small tickets in the lobby and on the results screen; players can say what they'd like to play next (18 December) | Decided |
| S7 | 3 to 30 players; late joiners wait for the next game | Decided |
| S8 | If the host is offline for 20 seconds, anyone can take over | Decided |
| S9 | Works on phones and laptops | Decided |
| S10 | Emoji reactions for everyone, an optional turn timer, progress, confetti: "more interactive and fun" (14 December) | Asked for, details decided |
| S11 | A room closes 2 hours after it's created. Everyone is warned before then and can extend it; otherwise the room is deleted and every open tab is disconnected (22 December) | Asked for; 10-minute warning, anyone extends by 1 hour, decided with the owner |

## A game's life

0. In the lobby the host picks a game from small tickets; everyone sees the pick, its settings and its rules. Other players can tap a ticket to say they'd like to play it (`wish`, shown as ♥ counts, cleared when a game starts).
1. The host starts. `start()` builds the state and the current players get seats. First comes a rules screen (`room.intro`, step `<run>.ready`, view `{phase: 'intro', ready}`): each player taps "I'm ready" and the game begins once all have, or when the host presses "Start now". Moves and the turn timer wait until then ([D-24](decisions.md#d-24-every-game-opens-with-a-shared-rules-screen)).
2. A player moves. `act()` validates and records it.
3. If `waiting()` is empty, `next()` runs at once. If it's `null`, the host presses the button.
4. Every connected player gets a fresh `view()`.
5. Phase `end` shows results, then "What's next?": the host can play the same game again (straight to the rules screen, same settings), pick another ticket (back to the lobby with it chosen), or go back to the lobby. Everyone else can tap a ticket to say what they'd like next. Played games carry a "Played" stamp (`room.played`).

`step` is `<run>.<n>`: which game in this room, and which step of it. Moves carry the step they were made in, so late or double clicks are rejected.

Each game's phases are in its sheet, under "Flow".

## Shared by every game
- **Moving on:** a phase ends as soon as everyone still playing has acted. The host can always continue without the rest.
- **Timer:** optional turn timer (`games/timer.js`) in games that list phases in `meta.timed`, with a multiplier for each. When it runs out, the game moves on as if the host had continued. The server keeps the deadline, so a refresh doesn't reset it ([D-10](decisions.md#d-10-the-server-runs-the-turn-timer)).
- **Reactions:** anyone in the room can send 😂 😮 👏 🔥 💀 ❤️ at any time. They float up on everyone's screen with the sender's name, and are never saved ([D-09](decisions.md#d-09-reactions-are-broadcast-once-and-never-saved)).
- **Progress:** while people are acting, everyone sees "3 of 5 done". If a game keeps an author secret, the author must still act (as in Clip Club), or the "done" list gives them away.
- **Confetti** at every game's end, unless the device asks for reduced motion.
- **Leaving:** someone who leaves stops being waited for. If fewer than 2 players are left, the game ends, unless it's already over.
- **Late joiners** watch until the next game, unless the game sets `meta.late` (Secret Gift Swap).
- **Host sits out:** a game can set `meta.hostSitsOut` (Host Quiz). The host then has no seat: never waited for, never scored, still has every host button, and the side list says “running it” ([D-26](decisions.md)).
- **Secret settings:** an option marked `secret: true` (a host's own answers) reaches only the host in the lobby, and during a game only the host who runs it without playing (`room.master`), never someone who becomes host later ([D-25](decisions.md)).
- **Mid-game switches:** a game can export `flip(g, key)` and list switches in `view().switches`; the host sees a button for each.
- **Closing time:** a room closes 2 hours after it's created (`room.closesAt`). In the last 10 minutes everyone sees a countdown and a "Keep playing" button; one tap from anyone adds an hour for the whole room. All three times are settings ([hosting.md](hosting.md#how-long-data-is-kept)). If nobody taps, the room and its game are deleted, and every open tab is told why and sent home. This applies to every game, Secret Gift Swap included ([D-30](decisions.md#d-30-rooms-close-2-hours-after-theyre-created)).
- **Points** reset with every game; there's no scoreboard across games yet ([B-07](../backlog.md#b-07)).
