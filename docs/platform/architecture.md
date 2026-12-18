# Design

## Architecture

One Node process (version 18 or later) with no dependencies. The browser sends moves as POST requests and receives its own view of the game over server-sent events.

```
browser ── POST /do ──► server.js ─► rooms.js ─► games/<id>.js
   ▲                        │            │
   └── live view (SSE) ─────┘◄─ viewFor(room, player)
```

**Why a server:** Secret Santa matches and lies must not reach other players' browsers, where developer tools would show them. The server filters every update per player.

**Why server-sent events:** updates only flow one way, browsers reconnect by themselves, and no library is needed.

## A game's life

0. In the lobby the host picks a game from small tickets; everyone sees the pick, its settings and its rules. Other players can tap a ticket to say they'd like to play it (`wish`, shown as ♥ counts, cleared when a game starts).
1. The host starts. `start()` builds the state and the current players get seats. First comes a rules screen (`room.intro`, step `<run>.ready`, view `{phase: 'intro', ready}`): each player taps "I'm ready" and the game begins once all have, or when the host presses "Start now". Moves and the turn timer wait until then.
2. A player moves. `act()` validates and records it.
3. If `waiting()` is empty, `next()` runs at once. If it's `null`, the host presses the button.
4. Every connected player gets a fresh `view()`.
5. Phase `end` shows results, then "What's next?": the host can play the same game again (straight to the rules screen, same settings), pick another ticket (back to the lobby with it chosen), or go back to the lobby. Everyone else can tap a ticket to say what they'd like next. Played games carry a "Played" stamp (`room.played`).

| Game | Phases (**bold**: the host moves it on) |
|---|---|
| story | write × turns, **read** × lines × stories, vote, end |
| gifts | ideas, vote, pick, agree (the host sees how many said no and decides whether to redraw), **done**, end |
| truth | fill, then (guess, **tally**, **reveal**) × players, end |
| excuses | (write, vote, **result** × 3 awards) × rounds, end |

`step` is `<run>.<n>`: which game in this room, and which step of it. Moves carry the step they were made in, so late or double clicks are rejected.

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
- Gift ideas are stored without an author and shuffled before anyone sees them.
- Players, including the host, can't see others' secrets. **Whoever runs the server can**, by reading `data/rooms.json`.
- Anyone with a code can join, so codes shouldn't be posted publicly.

## Gift matching

Each player is given a random receiver, anyone but themselves (not one big ring, which would hint at who your Santa is). Random swaps of receivers and gifts, never giving anyone themselves, then improve the score: 5 for a gift the giver offered, and 5, 4 or 3 for the receiver's first, second or third choice. The best of 12 attempts is kept.

## Running in WSL

The `Makefile` runs the app directly, or as a systemd user service with `make deploy`. `HOST`, `PORT` and `PUBLIC_URL` configure the server. `make fly` puts it on Fly.io instead: one machine at most (`--ha=false`, scaled to 1), built from the `Dockerfile`, which Fly stops when no one is connected and starts again on the next visit (a few seconds). Each address is limited to 10 new rooms an hour, 40 joins in 10 minutes and 240 actions or live-update requests a minute; the server holds at most 500 rooms, with rooms saved on a volume at `/data`.

WSL's own address can't be reached from other computers. `make share` forwards the port on Windows' network address to localhost, which WSL relays, and adds a firewall rule for the local subnet only. It saves the address in `.share.mk` so copied links use it.

## Running online

`tools/server-setup.sh <domain>` sets up a fresh Ubuntu 24.04 server, such as a free-tier Oracle Cloud or Google Cloud VM:

- Node and Caddy come from Ubuntu's own packages.
- The app runs as a system service under its own `funday` user. It listens on `127.0.0.1` only, keeps rooms in `/var/lib/funday` (readable by that user only), and can't write anywhere else.
- Caddy serves the domain over HTTPS with free certificates and passes requests on to the app. Event streams go through it unbuffered.
- `TRUST_PROXY=1` tells the server to take the visitor's address from the first `X-Forwarded-For` entry.

The visitor's address (`addressOf` in `limits.js`, used for rate limits and one person per location) is, in order: the `Fly-Client-IP` header when present (Fly.io's proxy sets it to the real visitor), else the first `X-Forwarded-For` entry when `TRUST_PROXY=1`, else the connection's own address. On Fly.io every connection comes from Fly's proxy, so without that header all visitors looked like one address (see D-21).

A free subdomain (for example from DuckDNS) avoids paying for a domain. Running the script again after `git pull` updates the app.

### Ads and deploys
Ads: set `fly secrets set ADSENSE_CLIENT=ca-pub-… ADSENSE_SLOT_LEFT=… ADSENSE_SLOT_RIGHT=…` (see D-22). `public/ads.js` adds the rails; the server adds the meta tags, the looser policy and `/ads.txt`.
Deploys: `.github/workflows/deploy.yml` tests and deploys every push to `main`, or by hand from the Actions tab (see D-23). Add the token from `fly tokens create deploy -a funday` as the `FLY_API_TOKEN` repository secret.

## Rate limits

`limits.js` counts requests per visitor address in fixed windows, in memory only:

- 30 new rooms an hour
- 120 joins in 10 minutes
- 600 actions a minute
- 600 live-update connections or polls a minute

There's also a cap of 5000 rooms on the server. Over a limit, the server answers 429 and the client retries as it does after any dropped connection. The limits are high because a whole office can share one address.

## Look and feel

Fairground tickets on a plum night. Each game owns one ticket colour, used for its ticket, room edge and selected choices.

| Token | Value |
|---|---|
| Night / paper / ink | `#24143b` / `#ffffff` / `#24143b` |
| Story / gifts / truth / excuses | `#ff7a5c` / `#4ecb8d` / `#84a0ff` / `#ffc93c` |
| Headings | Slab serif: Rockwell, then fallbacks |
| Text | System sans |

Live updates redraw only the parts of the page that changed, and unsent text is kept, so nobody loses a half-written line.
