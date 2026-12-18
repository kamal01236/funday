# Decisions

Why things are the way they are. Add a new entry when you make a choice someone might question later. Don't edit old entries: replace them with a new one and mark the old one "Replaced by D-xx".

| ID | Date | Decision |
|---|---|---|
| D-01 | 2026-12-11 | Run on a server, not purely in the browser |
| D-02 | 2026-12-11 | No dependencies and no build step |
| D-03 | 2026-12-11 | Server-sent events for live updates |
| D-04 | 2026-12-11 | No accounts: a name plus a token in the browser |
| D-05 | 2026-12-11 | Rooms saved as one JSON file |
| D-06 | 2026-12-11 | Gift draws are agreed before names are shown |
| D-07 | 2026-12-11 | Each game's rules live in its own module |
| D-08 | 2026-12-11 | WSL sharing forwards Windows' port to WSL's localhost |
| D-09 | 2026-12-14 | Reactions are broadcast once and never saved |
| D-10 | 2026-12-14 | The server runs the turn timer |
| D-11 | 2026-12-14 | Story votes reward every writer of the story |
| D-12 | 2026-12-14 | No timer in Secret Gift Swap |
| D-13 | 2026-12-14 | A "no" to the gift draw waits until everyone has answered |
| D-14 | 2026-12-14 | Gift draws aren't one big ring |
| D-15 | 2026-12-14 | Story sheets go round in a random order |
| D-16 | 2026-12-14 | The Santa chat switch hides messages but keeps them |
| D-17 | 2026-12-14 | Online, it runs on a free cloud VM behind Caddy |
| D-18 | 2026-12-14 | Rate limits are per address, generous, and kept in memory |
| D-21 | 2026-12-15 | On Fly.io the visitor's address comes from `Fly-Client-IP` |
| D-24 | 2026-12-18 | Every game opens with a shared rules screen |

### D-01 Run on a server
Secret gift pairs, lies and anonymous authors must not reach other players' browsers, where developer tools would show them. A server can send each player only their own view.

### D-02 No dependencies and no build step
The site has to run in the owner's WSL, which has Node 18 and no npm. Nothing to install also means nothing to update or audit. Revisit if a feature truly needs a library, for example QR codes ([B-02](backlog.md#b-02)).

### D-03 Server-sent events for live updates
Updates only go from server to browser; moves are ordinary POST requests. Server-sent events reconnect by themselves and need no library. WebSockets would add a dependency or a lot of code for no gain.

### D-04 No accounts
Joining has to take seconds at a team event. The cost: a cleared browser loses your seat ([B-03](backlog.md#b-03)).

### D-05 Rooms saved as one JSON file
Simple, and enough for one office. It's written within half a second of a change, and on shutdown. Limits: it doesn't scale past one process, and secrets are readable by whoever runs the server.

### D-06 Gift draws are agreed before names are shown
The brief said names are shown "if all agree". Showing names first would let a redraw reveal who someone had. Players agree on the gift they'd give, and see the name once the draw locks. **Open:** the owner hasn't confirmed this yet.

### D-07 Each game's rules live in its own module
A game is one file with the same exports (`meta, start, act, waiting, next, view`). Rooms, joining, hosts and live updates are shared. A new game doesn't touch other games.

### D-08 WSL sharing forwards to localhost
WSL's own address changes when it restarts. Windows already relays localhost into WSL, so `make share` forwards the network address to `127.0.0.1` and keeps working after WSL restarts. The firewall rule is for the local network only.

### D-09 Reactions are broadcast once and never saved
They're for the moment. Saving them would bloat `rooms.json` and change nothing. They go through the normal `do` route as `type: 'react'`, are rate limited to one per player every 0.4 s, and carry the sender's name so nobody can spam anonymously.

### D-10 The server runs the turn timer
The deadline is a timestamp in the room, checked every second by `tick()` in `rooms.js`. A browser can't cheat it, and it survives refreshes and restarts. A timeout does exactly what the host's "Continue without them" does.

### D-11 Story votes reward every writer
Stories are group work, so a story vote is 1 point to each person who wrote a line in it. The best-line vote (2 points) rewards individuals.

### D-12 No timer in Secret Gift Swap
Choosing gifts and agreeing to a draw shouldn't be rushed, and the swap can last days.

### D-13 A "no" to the gift draw waits until everyone has answered
Acting on a "no" straight away gave the redrawer away: everyone who had said yes showed as done, so the redrawer was one of the few still "thinking". Now every answer looks the same to others ("done"). The owner later asked for the host to control redraws: the host sees only the number of noes, and only once everyone has answered, so watching the count can't single anyone out. A redraw after the lock deletes the chat, since the old threads belong to old pairs.

### D-14 Gift draws aren't one big ring
In one ring, the person you give to is never your Santa. That narrows down who your Santa is, which matters now that you can message them. The draw is any arrangement where nobody gets themselves, so pairs can give to each other. With 3 players, the only possible draws are rings, so you can always work out your Santa. The rules and the chat say so.

### D-15 Story sheets go round in a random order
With a fixed rotation, the same person always wrote just before you, and lines by one author sat in a diagonal across the stories, so you could group lines by author before the end. Turn 1 is still your own story, and each later turn is a random matching (`plan()` in `games/story.js`) that never gives anyone the same sheet twice. Games saved before this keep the old rotation.

### D-16 The Santa chat switch hides messages but keeps them
The owner asked for the organiser to be able to turn the chat on and off. It's a game setting, and also a host button during the game, because a swap can run for days and the need may come up later. Turning it off hides the threads on the server (they aren't sent), rather than deleting them, so turning it back on loses nothing. Other games can offer mid-game switches by exporting `flip(g, key)` and listing them in `view().switches`.

### D-17 Online, it runs on a free cloud VM behind Caddy
The owner wanted it online with no yearly charge, and without the changing addresses of trycloudflare. The app needs one long-running process (rooms are in memory, the timer ticks every second, updates are long-lived streams) and a disk that keeps `rooms.json` for days. Serverless hosts can't do that without a rewrite. Free web-service tiers that sleep when idle (such as Render's) wipe their disk on restart, which would lose a gift swap. An "always free" VM (Oracle Cloud, or Google Cloud's e2-micro) keeps running and keeps its disk. Caddy adds HTTPS with no setup, and a free subdomain (DuckDNS) avoids buying a domain. Rooms stay on disk in plain text: the VM belongs to the owner, and the data folder is readable only by the app's own user. That risk is accepted rather than adding encryption whose key would sit on the same machine.

### D-18 Rate limits are per address, generous, and kept in memory
They're there to stop floods on a public server, not to police players, and a whole office may share one address, so each limit is far above what a team does. Fixed windows in a plain map are enough for one process (see the known limit in [roadmap.md](roadmap.md)). Forgetting the counts on restart is harmless.

### D-19 Latecomers to a locked gift draw are spliced in, not redrawn
Redrawing a locked swap would change everyone's recipient after they may have bought a gift. Instead one giver keeps their gift but gives it to the newcomer, and the newcomer takes over that giver's old recipient: at most two givers' recipients change, and no giver's gift does. Only givers who haven't chatted are moved, since an emptied thread would tell the recipient their Santa changed; if none is free, the newcomer waits. A 3-way move is used when possible so the moved giver can't infer the newcomer's pair.

### D-20 One person per location uses a hashed address, and skips same-machine visits
Asked for, to stop one person joining twice. Only a per-room salted hash is saved. Loopback is exempt so local testing works. People behind one office network or WSL port forwarding share an address and so only one of them can join: accepted, as the owner asked for it.

### D-21 On Fly.io the visitor's address comes from `Fly-Client-IP`
Once deployed on Fly.io, every request reached the app from Fly's proxy, so all visitors shared one address. One person per location then let only the first player into a gift swap, which looked like everyone in India being blocked, and all visitors shared one set of rate limits. Fly's proxy sets `Fly-Client-IP` to the real visitor, so the server uses that header first. Behind another proxy (`TRUST_PROXY=1`) it takes the last `X-Forwarded-For` entry, the one that proxy added; earlier entries come from the visitor and could be faked. `Fly-Client-IP` is trusted as sent: on a host that isn't behind Fly's proxy, a visitor could set it to dodge the limits. Accepted for a team party game.

### D-22 Ads are off unless configured, and only on the home screen of wide screens
Google AdSense side rails are switched on by setting `ADSENSE_CLIENT` (and `ADSENSE_SLOT_LEFT` / `ADSENSE_SLOT_RIGHT`). Unset, the page and its strict Content Security Policy are unchanged. When set, only the HTML page gets a looser policy (Google's scripts, frames and inline styles), and the server answers `/ads.txt`. Ads load only on screens 1440px or wider, where the 1080px game column leaves empty sides, and only when the page was opened at `/`: a room address (`/ABCDE`) would otherwise send the room code to Google with the ad request. When ads are loaded, creating or joining a room does a full page load (not `pushState`), so the ad script is gone before the room code is in the address. Player tokens are never in the address, but they are in `localStorage`, which Google's script on the home page could read: an accepted risk while ads are on, until ads move to a sandboxed iframe on another origin.

### D-23 Deploys go through GitHub Actions
Each push to `main` runs `npm test` and then `flyctl deploy --strategy immediate`, using the `FLY_API_TOKEN` repository secret. The machine is replaced in place, since rooms live on one volume and the app must never run on two machines. A deploy cuts live updates for a few seconds; rooms survive on disk and clients reconnect. `fly.toml` is now in git so the pipeline can read it; it holds no secrets.

### D-24 Every game opens with a shared rules screen
The owner asked for the rules to be shown to everyone when the host starts a game. Starting now shows a rules screen first; players tap "I'm ready", and the game begins when all have. The host can press "Start now" so one slow reader doesn't hold up the room, and "Play again" shows the rules again, since it's a short read. The step is `<run>.ready` while it shows, so a double click on "Start now" can't skip the first turn, and the turn timer starts only when the game does. Players can also say which game they'd like next, with ♥ counts on the tickets; it's a hint to the host, not a vote, so the host still decides.
