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
| `POST /api/rooms/:code/photo?token=` | Upload a JPEG for the game, only while it asks for one |
| `GET /api/rooms/:code/photo/:id?key=` | Open a photo, only while it's on that player's screen |
| `POST /api/rooms/:code/do` `{token, type, step, …}` | Host: `game option start next flip lobby kick` (`flip {key}` switches a game's mid-game setting, if the module exports `flip`; `game` and `start` also work from the results screen; `next` on the rules screen starts the game). Anyone: `act leave claim react ready wish` (`wish {game}` toggles) |

The live view also carries `timeLeft` (milliseconds, or null) and the reaction list. A reaction arrives as a separate message, `{react: {emoji, name}}`.

## Room state

`code, host, players[{id, token, name, left}], game, opts, run, seats[ids], g (game state or null), notice, touched, closesAt, warned, deadline, armed, intro, ready[ids], played[game ids], wish{playerId: game}`

`closesAt` is when the room closes, `warned` the `closesAt` that everyone was last warned about ([rooms.md](rooms.md#shared-by-every-game)). `deadline` is when the turn timer runs out (or null). `armed` is the step it was set for, so it's only set once per step.

Rooms are kept in memory and saved to `data/rooms.json` within half a second of a change. They're deleted after 7 days without a move (`KEEP_DAYS` changes it). The check runs at startup and every hour. Separately, `expire()` runs every second and deletes rooms past `closesAt`: the server sends their open streams `{gone: true, why: 'time'}` and ends them, so no connection is left to keep the machine awake. Deleting a room, whether it closed, went 7 days without a move or lost its last player, also clears what the server holds in memory about its players. The next save rewrites `rooms.json` without it, and the photo clean-up after that save deletes its folder in `data/photos/`.

## Photos

A game that takes photos exports `wantsPhoto(g, id)`, `photo(g, id, photoId)`, `photos(g)` and `dropPhotos(g)`. Swap Shop is the only one so far ([D-28](decisions.md#d-28-photos-are-kept-briefly-in-their-own-files)).

- The browser crops and shrinks the photo to an 800 × 800 JPEG, which also drops hidden details such as where it was taken. The server accepts only JPEGs up to 300 KB and 1200 pixels a side, and 200 MB in all.
- Files are in `data/photos/<room>/`. The game state holds only their long random ids.
- A photo opens only if its id is in that player's current view. The address carries a key that opens photos and nothing else, so sharing it doesn't give the seat away.
- `tidy()` deletes every file no game still uses, after each save. A game lets go of its photos when it's closed or replaced, 10 minutes after its results appear, or 24 hours after its first upload (`expirePhotos()` in `rooms.js`). A server that's asleep does this when it wakes.

## Privacy

- The token in the player's browser storage is their identity. Losing it means rejoining under a new name.
- Players, including the host, can't see others' secrets. **Whoever runs the server can**, by reading `data/rooms.json` and `data/photos/`.
- Anyone with a code can join, so codes shouldn't be posted publicly.
- Room settings marked `secret` are left out of every view except the host's, and during a game only the host who runs it without a seat (`room.master`; `optsFor()` in `rooms.js`, D-25).
- What each game keeps secret is in its sheet, under "What each player sees".

## Rate limits

`limits.js` counts requests per visitor address in fixed windows, in memory only ([D-18](decisions.md#d-18-rate-limits-are-per-address-generous-and-kept-in-memory)):

- 10 new rooms an hour
- 40 joins in 10 minutes
- 240 actions a minute
- 240 live-update connections or polls a minute
- 90 photo uploads in 10 minutes, and 3000 photos opened a minute

There's also a cap of 500 rooms on the server. Over a limit, the server answers 429 and the client retries as it does after any dropped connection. The limits are high because a whole office can share one address. How the visitor's address is found is in [hosting.md](hosting.md#visitor-address).

## Look and feel

Fairground tickets on a plum night. Each game owns one ticket colour, used for its ticket, room edge and selected choices. The colours are in the index in [../games/README.md](../games/README.md).

| Token | Value |
|---|---|
| Night / paper / ink | `#24143b` / `#ffffff` / `#24143b` |
| Game colours | One per game; dark ink must read on it at 4.5:1 or better |
| Headings | Slab serif: Rockwell, then fallbacks |
| Text | System sans |

Live updates redraw only the parts of the page that changed, and unsent text is kept, so nobody loses a half-written line.
