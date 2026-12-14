# Backlog

The single list of improvements. Pick from the top. When you finish an item, delete it and add a line under "Done" in [roadmap.md](roadmap.md). New ideas go at the bottom with a new ID; never reuse IDs.

**Priority:** P1 = before the next team event, P2 = soon, P3 = nice to have.
**Size:** S = under an hour, M = half a day, L = more.

| ID | Item | Priority | Size |
|---|---|---|---|
| [B-02](#b-02) | QR code in the lobby | P2 | S |
| [B-03](#b-03) | Way back in for someone who switches device | P1 | M |
| [B-04](#b-04) | Hosting so remote teammates can join | P1 | M |
| [B-07](#b-07) | Scoreboard across games | P3 | M |
| [B-08](#b-08) | Host's own content in every game | P2 | M |
| [B-10](#b-10) | Rate limits and HTTPS before going public | P1 if public | M |
| [B-11](#b-11) | Keep Story Gone Wrong short for big groups | P3 | M |
| [B-13](#b-13) | Accessibility review | P2 | S |
| [B-14](#b-14) | Playtest with 8 or more people | P1 | S |

---

### B-02
**QR code in the lobby,** so people in a meeting room can join with their phone camera.
- Done when: the lobby shows a QR code of the share link; it scans on iOS and Android; there's no new dependency, or there's a recorded reason for one in [decisions.md](decisions.md).

### B-03
**A way back in for someone who switches device.** At the moment, a lost browser token means a lost seat, including a Secret Santa match.
- Done when: a player can see a short personal recovery code in the room and use it on another device to take back their seat; the old device is signed out; tests prove nobody else can take over a seat.
- Notes: this touches secrecy, so run the secrecy-reviewer agent.

### B-04
**Hosting so remote teammates can join.** WSL plus `make share` only works on the same network.
- Done when: there's a documented route that's been tried, such as an internal VM or a container; it has HTTPS; data survives a restart.
- Needs: the owner's decision on where to host. See [roadmap.md](roadmap.md).

### B-07
**Scoreboard across games.** Points carry over across games in the same room.
- Done when: the lobby shows the total, and the host can reset it.

### B-08
**The host's own content in every game.** Openers and twists in Story Gone Wrong, like the situations already in Excuse Awards.
- Done when: the host can add content in the lobby, and it's used first; there's a length limit; [content-style.md](content-style.md) is followed for any new built-in content.

### B-10
**Rate limits and HTTPS before the site goes public.**
- Done when: creating rooms, joining and taking actions are rate limited by IP; there's HTTPS (through a proxy is fine); rooms stop being kept on disk in plain text, or the risk is accepted and recorded in [decisions.md](decisions.md).

### B-11
**Keep Story Gone Wrong short for big groups.**
- Done when: with more than 8 players, the game reads only the top stories aloud, after a first vote, or something similar that's been playtested.

### B-13
**Accessibility review.** Run `/design:accessibility-review` on the screenshots from `npm run e2e`, then fix what it finds.

### B-14
**Playtest with 8 or more people.** Use [playtest.md](playtest.md). File what comes out as new backlog items.
