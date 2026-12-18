# Architecture

Read this to change the server, the API, room state, privacy or the look of the site. Hosting and deploys are in [hosting.md](hosting.md); room and lobby behaviour in [rooms.md](rooms.md).

## Overview

One Node process (version 18 or later) with no dependencies. The browser sends moves as POST requests and receives its own view of the game over server-sent events.

```
browser ── POST /do ──► server.js ─► rooms.js ─► games/<id>.js
   ▲                        │            │
   └── live view (SSE) ─────┘◄─ viewFor(room, player)
```

**Why a server:** Secret Santa matches and lies must not reach other players' browsers, where developer tools would show them. The server filters every update per player.

**Why server-sent events:** updates only flow one way, browsers reconnect by themselves, and no library is needed.

A game is one module, `games/<id>.js`, with the exports listed in the `add-game` skill (`.claude/skills/add-game/SKILL.md`). Rooms, joining, hosts and live updates are shared ([D-07](decisions.md#d-07-each-games-rules-live-in-its-own-module)).

## API

| Route | Purpose |
|---|---|
| `GET /api/games` | Game list with rules and settings; a network address to share when opened on localhost |
| `POST /api/rooms` `{name, game}` | Create. Returns `{code, token}` |
| `GET /api/rooms/:code` | Does it exist, and which game |
| `POST /api/rooms/:code/join` `{name}` | Join. Returns `{code, token}` |
| `GET /api/rooms/:code/events?token=` | Live view |
| `POST /api/rooms/:code/do` `{token, type, step, …}` | Host: `game option start next flip lobby kick` (`flip {key}` switches a game's mid-game setting, if the module exports `flip`; `game` and `start` also work from the results screen; `next` on the rules screen starts the game). Anyone: `act leave claim react ready wish` (`wish {game}` toggles) |

The live view also carries `timeLeft` (milliseconds, or null) and the reaction list. A reaction arrives as a separate message, `{react: {emoji, name}}`.

## Room state

`code, host, players[{id, token, name, left}], game, opts, run, seats[ids], g (game state or null), notice, touched, deadline, armed, intro, ready[ids], played[game ids], wish{playerId: game}`

`deadline` is when the turn timer runs out (or null). `armed` is the step it was set for, so it's only set once per step.

Rooms are kept in memory and saved to `data/rooms.json` within half a second of a change. They're deleted after 30 days without activity.

## Privacy

- The token in the player's browser storage is their identity. Losing it means rejoining under a new name.
- Players, including the host, can't see others' secrets. **Whoever runs the server can**, by reading `data/rooms.json`.
- Anyone with a code can join, so codes shouldn't be posted publicly.
- Room settings marked `secret` are left out of every view except the host's, and during a game only the host who runs it without a seat (`room.master`; `optsFor()` in `rooms.js`, D-25).
- What each game keeps secret is in its sheet, under "What each player sees".

## Rate limits

`limits.js` counts requests per visitor address in fixed windows, in memory only ([D-18](decisions.md#d-18-rate-limits-are-per-address-generous-and-kept-in-memory)):

- 30 new rooms an hour
- 120 joins in 10 minutes
- 600 actions a minute
- 600 live-update connections or polls a minute

There's also a cap of 5000 rooms on the server. Over a limit, the server answers 429 and the client retries as it does after any dropped connection. The limits are high because a whole office can share one address. How the visitor's address is found is in [hosting.md](hosting.md#visitor-address).

## Look and feel

Fairground tickets on a plum night. Each game owns one ticket colour, used for its ticket, room edge and selected choices. The colours are in the index in [../games/README.md](../games/README.md).

| Token | Value |
|---|---|
| Night / paper / ink | `#24143b` / `#ffffff` / `#24143b` |
| Game colours | One per game; dark ink must read on it at 4.5:1 or better |
| Headings | Slab serif: Rockwell, then fallbacks |
| Text | System sans |

Live updates redraw only the parts of the page that changed, and unsent text is kept, so nobody loses a half-written line.
