# Decisions: platform

Why the shared parts (server, rooms, hosting) are the way they are. A decision about one game lives in that game's sheet, under "Decisions"; the index below lists every decision and where it is.

**Adding one:** take the next free ID (below), add a row to the index, and write the entry here if it's about the platform, or in the game's sheet if it's about one game. Don't edit old entries: replace them with a new one and mark the old one "Replaced by D-xx".

**Next free ID: D-31**

| ID | Date | Decision | Where |
|---|---|---|---|
| D-01 | 2026-12-11 | Run on a server, not purely in the browser | here |
| D-02 | 2026-12-11 | No dependencies and no build step | here |
| D-03 | 2026-12-11 | Server-sent events for live updates | here |
| D-04 | 2026-12-11 | No accounts: a name plus a token in the browser | here |
| D-05 | 2026-12-11 | Rooms saved as one JSON file | here |
| D-06 | 2026-12-11 | Gift draws are agreed before names are shown | [gifts](../games/gifts.md#decisions) |
| D-07 | 2026-12-11 | Each game's rules live in its own module | here |
| D-08 | 2026-12-11 | WSL sharing forwards Windows' port to WSL's localhost | here |
| D-09 | 2026-12-14 | Reactions are broadcast once and never saved | here |
| D-10 | 2026-12-14 | The server runs the turn timer | here |
| D-11 | 2026-12-14 | Story votes reward every writer of the story | [story](../games/story.md#decisions) |
| D-12 | 2026-12-14 | No timer in Secret Gift Swap | [gifts](../games/gifts.md#decisions) |
| D-13 | 2026-12-14 | A "no" to the gift draw waits until everyone has answered | [gifts](../games/gifts.md#decisions) |
| D-14 | 2026-12-14 | Gift draws aren't one big ring | [gifts](../games/gifts.md#decisions) |
| D-15 | 2026-12-14 | Story sheets go round in a random order | [story](../games/story.md#decisions) |
| D-16 | 2026-12-14 | The Santa chat switch hides messages but keeps them | [gifts](../games/gifts.md#decisions) |
| D-17 | 2026-12-14 | Online, it runs on a free cloud VM behind Caddy | here |
| D-18 | 2026-12-14 | Rate limits are per address, generous, and kept in memory | here |
| D-19 | 2026-12-15 | Latecomers to a locked gift draw are spliced in, not redrawn | [gifts](../games/gifts.md#decisions) |
| D-20 | 2026-12-15 | One person per location uses a hashed address | [gifts](../games/gifts.md#decisions) |
| D-21 | 2026-12-17 | On Fly.io the visitor's address comes from `Fly-Client-IP` | here |
| D-22 | 2026-12-18 | Ads are off unless configured, and only on wide home screens | here |
| D-23 | 2026-12-18 | Deploys go through GitHub Actions | here |
| D-24 | 2026-12-18 | Every game opens with a shared rules screen | here |
| D-25 | 2026-12-18 | Secret settings reach only the host, and only while they aren't playing | here |
| D-26 | 2026-12-18 | A game can let the host run it without a seat | here |
| D-27 | 2026-12-18 | Draw It On: stars during the show, not a vote at the end | [sketch](../games/sketch.md#decisions) |
| D-28 | 2026-12-19 | Photos are kept briefly, in their own files | here |
| D-29 | 2026-12-19 | Rooms are deleted after 7 days | here |
| D-30 | 2026-12-22 | Rooms close 2 hours after they're created | here |

### D-01 Run on a server
Secret gift pairs, lies and anonymous authors must not reach other players' browsers, where developer tools would show them. A server can send each player only their own view.

### D-02 No dependencies and no build step
The site has to run in the owner's WSL, which has Node 18 and no npm. Nothing to install also means nothing to update or audit. Revisit if a feature truly needs a library, for example QR codes ([B-02](../backlog.md#b-02)).

### D-03 Server-sent events for live updates
Updates only go from server to browser; moves are ordinary POST requests. Server-sent events reconnect by themselves and need no library. WebSockets would add a dependency or a lot of code for no gain.

### D-04 No accounts
Joining has to take seconds at a team event. The cost: a cleared browser loses your seat ([B-03](../backlog.md#b-03)).

### D-05 Rooms saved as one JSON file
Simple, and enough for one office. It's written within half a second of a change, and on shutdown. Limits: it doesn't scale past one process, and secrets are readable by whoever runs the server.

### D-07 Each game's rules live in its own module
A game is one file with the same exports (`meta, start, act, waiting, next, view`). Rooms, joining, hosts and live updates are shared. A new game doesn't touch other games.

### D-08 WSL sharing forwards to localhost
WSL's own address changes when it restarts. Windows already relays localhost into WSL, so `make share` forwards the network address to `127.0.0.1` and keeps working after WSL restarts. The firewall rule is for the local network only.

### D-09 Reactions are broadcast once and never saved
They're for the moment. Saving them would bloat `rooms.json` and change nothing. They go through the normal `do` route as `type: 'react'`, are rate limited to one per player every 0.4 s, and carry the sender's name so nobody can spam anonymously.

### D-10 The server runs the turn timer
The deadline is a timestamp in the room, checked every second by `tick()` in `rooms.js`. A browser can't cheat it, and it survives refreshes and restarts. A timeout does exactly what the host's "Continue without them" does.

### D-17 Online, it runs on a free cloud VM behind Caddy
The owner wanted it online with no yearly charge, and without the changing addresses of trycloudflare. The app needs one long-running process (rooms are in memory, the timer ticks every second, updates are long-lived streams) and a disk that keeps `rooms.json` for days. Serverless hosts can't do that without a rewrite. Free web-service tiers that sleep when idle (such as Render's) wipe their disk on restart, which would lose a gift swap. An "always free" VM (Oracle Cloud, or Google Cloud's e2-micro) keeps running and keeps its disk. Caddy adds HTTPS with no setup, and a free subdomain (DuckDNS) avoids buying a domain. Rooms stay on disk in plain text: the VM belongs to the owner, and the data folder is readable only by the app's own user. That risk is accepted rather than adding encryption whose key would sit on the same machine.

### D-18 Rate limits are per address, generous, and kept in memory
They're there to stop floods on a public server, not to police players, and a whole office may share one address, so each limit is far above what a team does. Fixed windows in a plain map are enough for one process (see the known limit in [roadmap.md](../roadmap.md)). Forgetting the counts on restart is harmless.

### D-21 On Fly.io the visitor's address comes from `Fly-Client-IP`
Once deployed on Fly.io, every request reached the app from Fly's proxy, so all visitors shared one address. One person per location then let only the first player into a gift swap, which looked like everyone in India being blocked, and all visitors shared one set of rate limits. Fly's proxy sets `Fly-Client-IP` to the real visitor, so the server uses that header first. Behind another proxy (`TRUST_PROXY=1`) it takes the last `X-Forwarded-For` entry, the one that proxy added; earlier entries come from the visitor and could be faked. `Fly-Client-IP` is trusted as sent: on a host that isn't behind Fly's proxy, a visitor could set it to dodge the limits. Accepted for a team party game.

### D-22 Ads are off unless configured, and only on the home screen of wide screens
Google AdSense side rails are switched on by setting `ADSENSE_CLIENT` (and `ADSENSE_SLOT_LEFT` / `ADSENSE_SLOT_RIGHT`). Unset, the page and its strict Content Security Policy are unchanged. When set, only the HTML page gets a looser policy (Google's scripts, frames and inline styles), and the server answers `/ads.txt`. Ads load only on screens 1440px or wider, where the 1080px game column leaves empty sides, and only when the page was opened at `/`: a room address (`/ABCDE`) would otherwise send the room code to Google with the ad request. When ads are loaded, creating or joining a room does a full page load (not `pushState`), so the ad script is gone before the room code is in the address. Player tokens are never in the address, but they are in `localStorage`, which Google's script on the home page could read: an accepted risk while ads are on, until ads move to a sandboxed iframe on another origin.

### D-23 Deploys go through GitHub Actions
Each push to `main` runs `npm test` and then `flyctl deploy --strategy immediate`, using the `FLY_API_TOKEN` repository secret. The machine is replaced in place, since rooms live on one volume and the app must never run on two machines. A deploy cuts live updates for a few seconds; rooms survive on disk and clients reconnect. `fly.toml` is now in git so the pipeline can read it; it holds no secrets.

### D-24 Every game opens with a shared rules screen
The owner asked for the rules to be shown to everyone when the host starts a game. Starting now shows a rules screen first; players tap "I'm ready", and the game begins when all have. The host can press "Start now" so one slow reader doesn't hold up the room, and "Play again" shows the rules again, since it's a short read. The step is `<run>.ready` while it shows, so a double click on "Start now" can't skip the first turn, and the turn timer starts only when the game does. Players can also say which game they'd like next, with ♥ counts on the tickets; it's a hint to the host, not a vote, so the host still decides.

### D-25 Secret settings reach only the host, and only while they aren't playing
Every player gets the room's settings, to show them as chips on the rules screen. Some settings are answers: a host's own word pairs in Odd One Out, real meanings in Fake Definitions, the quiz questions. An option marked `secret: true` is left out of everyone's view except the host's, and the host sees it only in the lobby, or during a game they run without a seat (`room.master`, set at the start; `optsFor()` in `rooms.js`). Anyone who becomes host mid-game, seated or a latecomer, doesn't get it.

### D-26 A game can let the host run it without a seat
Host Quiz needs a quizmaster who knows the answers and isn't scored. A game sets `meta.hostSitsOut`; the host then gets no seat, so they're never waited for and never scored, and `view()` gets `isHost` to show them the answers. `room.master` records that host at the start; `isHost` is true only for them, so a latecomer who takes over as host isn't treated as the quizmaster. `meta.min` counts the host. The game's `start()` now runs before the room changes, so bad settings (such as an unreadable quiz line) leave the room as it was.

### D-28 Photos are kept briefly, in their own files
Swap Shop needs photos. They aren't in `rooms.json`, which is rewritten whole on every change. The owner asked for them to go as soon as a game ends, or after 24 hours. The final board shows them, so they stay 10 minutes after it appears, or until the host closes the game if that's sooner. Cropping happens in the browser, so the rest of the picture and its location never reach the server. A photo's address uses a key made from the player's token, not the token itself: people copy image addresses, and the token is their seat.

### D-29 Rooms are deleted after 7 days
The owner asked for 7 days instead of 30. A Secret Gift Swap with no moves for a week is deleted too, pairs included; `KEEP_DAYS` is there for that. The check also runs at startup, because a server that sleeps when idle may never reach the hourly one.

### D-30 Rooms close 2 hours after they're created
The owner asked for it so that tabs left open don't keep the Fly.io machine running: Fly stops the machine only once nobody is connected, and every open tab holds a connection. The clock starts when the room is created, not at the last move. In the last 10 minutes everyone sees a warning, and anyone can add an hour, so a group that's still playing isn't cut off when the host has stepped away. A second tap during the same warning adds nothing, so two people tapping at once don't add two hours. If nobody extends, the room is deleted, not just disconnected. That was the owner's choice, made knowing it affects Secret Gift Swap, which used to wait days for swap day and now has to finish within the room's time or be extended. `ROOM_HOURS` changes the limit. Rooms saved before this change get 2 hours from the first check after the server starts.
