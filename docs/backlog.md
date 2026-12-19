# Backlog

The single list of planned work: fixes, improvements and new games. [roadmap.md](roadmap.md) says what's done; this says what's next and in what order.

## Suggesting a change
Say it in plain words, such as “every game should have a 10-second countdown before voting” or “Story and Excuses need a skip button”. Claude (skill `plan-change`) turns it into an item: works out the scope, writes a “Done when”, finds what it depends on, and proposes where it goes in the build order. Nothing is built until you approve it.

## How to read it
- **Scope**, what the change touches, and so which docs to read:

  | Scope | Means | Docs |
  |---|---|---|
  | `room` | Lobby, joining, host powers, rules screen, results screen | [platform/rooms.md](platform/rooms.md) |
  | `platform` | Server, hosting, tests, tooling | [platform/architecture.md](platform/architecture.md), [platform/hosting.md](platform/hosting.md) |
  | `all games` | Something every game must do or show | [platform/rooms.md](platform/rooms.md), then each game's sheet |
  | a game id, such as `story` or `story, excuses` | Only those games | Their sheets in [games/](games/README.md) |

- **Status:** `ready` (agreed, can be built), `proposed` (waiting for the owner), `blocked` (waits for something outside the code).
- **Priority:** P1 = before the next team event, P2 = soon, P3 = nice to have.
- **Size:** S = under an hour, M = half a day, L = more.

## Items

**Next free ID: B-25**

| ID | Item | Scope | Status | Priority | Size | Depends on |
|---|---|---|---|---|---|---|
| [B-02](#b-02) | QR code in the lobby | `room` | ready | P2 | S | — |
| [B-03](#b-03) | Way back in for someone who switches device | `room`, `gifts` | ready | P1 | M | — |
| [B-04](#b-04) | Hosting so remote teammates can join | `platform` | blocked (owner) | P1 | M | — |
| [B-07](#b-07) | Scoreboard across games | `room`, `all games` | ready | P3 | M | — |
| [B-08](#b-08) | Host's own content in every game | `all games` | ready | P2 | M | — |
| [B-11](#b-11) | Keep Story Gone Wrong short for big groups | `story` | ready | P3 | M | B-14 |
| [B-13](#b-13) | Accessibility review | `all games` | ready | P2 | S | — |
| [B-14](#b-14) | Playtest with 8 or more people | `all games` | blocked (owner) | P1 | S | — |

## Build order

A proposal; the owner reorders it. Within a wave, top first.

1. **Before the next team event:** B-03, B-04, B-14.
2. **Soon:** B-02, B-13, B-08.
3. **Later:** B-07, B-11.

**Ordering rules**
- An item that changes what every game must do (`all games`) goes before new games when it's wanted soon, so new games are built once instead of changed later. B-07 (scoreboard) touches all thirteen games.
- An item goes after anything in its “Depends on”.
- Each new game is its own item, so one can be built, played and judged before the next.

---

### B-02
**QR code in the lobby,** so people in a meeting room can join with their phone camera.
- Done when: the lobby shows a QR code of the share link; it scans on iOS and Android; there's no new dependency, or there's a recorded reason for one in [platform/decisions.md](platform/decisions.md).

### B-03
**A way back in for someone who switches device.** At the moment, a lost browser token means a lost seat, including a Secret Santa match.
- Done when: a player can see a short personal recovery code in the room and use it on another device to take back their seat; the old device is signed out; tests prove nobody else can take over a seat.
- Notes: this touches secrecy, so run the secrecy-reviewer agent.

### B-04
**Hosting so remote teammates can join.** WSL plus `make share` only works on the same network.
- Done when: there's a documented route that's been tried, such as an internal VM or a container; it has HTTPS; data survives a restart.
- Chosen: a free cloud VM (Oracle Cloud Always Free, or Google Cloud e2-micro) with Caddy and a free DuckDNS subdomain. See [D-17](platform/decisions.md). `tools/server-setup.sh` does the server side, and README.md has the steps.
- Left to do: the owner creates the VM and the subdomain and runs the script; then play a game from outside the office network, restart the server, and check that the room is still there.

### B-07
**Scoreboard across games.** Points carry over across games in the same room.
- Done when: the lobby shows the total, and the host can reset it.
- Notes: every game must then report its final points the same way, so it touches every module.

### B-08
**The host's own content in every game.** Openers and twists in Story Gone Wrong, like the situations already in Excuse Awards.
- Done when: the host can add content in the lobby, and it's used first; there's a length limit; [guides/content-style.md](guides/content-style.md) is followed for any new built-in content.
- Notes: Story Gone Wrong is the one game left without a `custom` setting; Excuse Awards, Think Alike, Who Wrote That?, Odd One Out and Fake Definitions have one.

### B-11
**Keep Story Gone Wrong short for big groups.**
- Done when: with more than 8 players, the game reads only the top stories aloud, after a first vote, or something similar that's been playtested.

### B-13
**Accessibility review.** Run `/design:accessibility-review` on the screenshots from `npm run e2e`, then fix what it finds.

### B-14
**Playtest with 8 or more people.** Use [guides/playtest.md](guides/playtest.md). File what comes out as new backlog items.
