# Secret Gift Swap

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/gifts.js` | `#4ecb8d` | 3–30 | 10 min, plus the gifts |

**The fun:** online Secret Santa where the team chooses the gifts, and nobody, not even the host, knows the pairs until the reveal. Givers and receivers can chat anonymously until then.

## Requirements
| # | Requirement | From |
|---|---|---|
| G1 | Fixed amount per gift (default ₹500) | Asked for |
| G2 | The team types gift ideas anonymously (up to 3 each) | Asked for |
| G3 | Then a vote (up to 3 each), and gifts are sorted by the result | Asked for |
| G4 | The final list is the top gifts, one per player; with too few ideas the draw waits for more (see G20) | Decided |
| G5 | Each player privately picks what they want (up to 3) and what they can give | Asked for |
| G6 | Gifts and people are matched at random, fitting picks where possible; nobody draws themselves | Asked for (picks), decided (matching) |
| G7 | Everyone must agree before names are shown; once everyone has answered, the host sees how many said no, never who, and only the host can redraw | Asked for |
| G8 | The host can lock the draw without people who haven't answered | Decided |
| G9 | Each giver then sees only their own recipient, like online Secret Santa | Asked for |
| G10 | The host can reveal all pairs after swap day; only the host sees them, other players see only their own pair (15 December) | Asked for |
| G11 | Each player can leave a note for their Secret Santa, such as a size | Decided |
| G12 | Givers and receivers can message each other anonymously until the reveal | Decided |
| G15 | The organiser (host) can turn the Santa chat on or off, as a setting and at any time during the game (14 December) | Asked for |
| G16 | People can join a running swap until the reveal and pick what they'd like and could give; they're added to the draw, and the host sees them at the reveal (15 December) | Asked for |
| G17 | One person per location (network address) can join a swap; the message says "location", never IP (15 December) | Asked for |
| G18 | Up to 5 ideas each; the host sets how many votes each person has; live vote totals, most votes on top; votes can change until the draw, also by latecomers; then up to 3 to like and up to 3 to give (15 December) | Asked for |
| G19 | The host names the occasion (default Secret Santa) (15 December) | Asked for |
| G20 | Every member receives a different gift (15 December); this replaces "popular ones repeat" in G4 | Asked for |
| G21 | Voting is required; each person may vote for up to as many gifts as there are players (the final list's size), replacing the host's fixed vote count from G18 (15 December) | Asked for |
| G22 | Before voting, the host (organizer) checks the suggestions privately and can add, edit or remove them; only the finalized list is shown to everyone to vote on (15 December) | Asked for |
| G13 | Only the host redraws, with no limit, also after the lock. A redraw changes everyone's recipient where possible and clears the Santa chat | Asked for |
| G14 | The draw doesn't give away your Secret Santa (with 4 or more players; with 3 you can always work it out, and the game says so) | Decided |


**Open question:** the gift is shown at the agree step and names only afterwards, so a redraw never exposes a name. The brief could also mean names are shown first and then agreed.

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `ideas` | Everyone suggests 1–5 gifts | Everyone has handed in, or the host continues (needs at least 1 idea) |
| `review` | Only the host: sees the suggestions (labels only) and can fix, remove or add them (`curate()`, a host-only action). Everyone else waits and sees nothing | The host presses “Show the list and start voting” (needs at least 1 gift) |
| `vote` | Everyone votes for up to as many gifts as there are players (the size of the final list), seeing live totals sorted most votes first. Votes can be changed | Everyone has voted |
| `pick` | Votes stay open (latecomers vote too), and voting is **required**: picks are refused until you've voted, and anyone who hasn't voted counts as not done. Everyone picks, from all ideas, up to 3 they'd like and up to 3 they could give, and may add a note; picks can be changed | Everyone has picked, or the host continues. **The final list is fixed now**: the top *players* gifts by votes at that moment |
| `agree` | Everyone sees the gift they'd give, then agrees or asks for a new draw. Answers can't be changed | Once all have answered, the host sees the count of noes and either draws again or locks it. It never locks by itself, so players can't tell whether anyone said no. With few players the count can name who said no |
| `done` | Each giver sees their gift, recipient and the recipient's note. Givers and receivers can message each other anonymously, if the host has the chat on | The host reveals the pairs to themselves only, after a warning |
| `end` | Everyone sees every pair | — |

There's no timer: the swap shouldn't be rushed.

**Everyone gets a different gift.** The draw needs at least as many ideas as players: until then `pick` doesn't end, everyone shows as "thinking", and the host's continue is refused. Anyone can add ideas during `pick` (and latecomers before they're drawn), up to 5 per person over the whole game (`g.count`). Each latecomer adds the most-voted unused idea to the list (`extend()`), preferring one they could give; if none is left, they must suggest one first.

**Final list:** the top *players* gifts by votes when the draw happens (end of `pick`), ties in the order shuffled when voting closed. Picks of gifts that didn't make the list score nothing. 

**Matching** (`draw()` in `games/gifts.js`): each player gets a random receiver other than themselves. It isn't one big ring: in a ring your giftee is never your Santa, which narrows down who is. Random swaps (never giving anyone themselves) then improve the score: 5 if the giver said they could give the gift, plus 5, 4 or 3 if it was the receiver's first, second or third choice. The best of 12 × 400 attempts is kept. It's tested up to 30 players.

**Chat:** one thread per pair, stored in `g.chat` under the giver's id, at most 30 messages of 200 characters. Each message records only whether the Santa sent it, never a name.

## Late joiners
Anyone can join until the reveal (`meta.late`, `joined()` in `games/gifts.js`), and is seated straight away.
- During `ideas`, `vote` or `pick` they just play that phase.
- During `agree` they first see the pick screen (marked `late`); handing in picks redraws everyone, answers reset. Their pending pick holds the phase open.
- During `done` they pick, then are spliced in (`splice()`). Only givers with no chat yet are moved, so no recipient's thread changes. With two such givers A and C: A gives their gift to the newcomer, C gives theirs to A's old recipient, the newcomer gives a new, unused gift to C's old recipient. A and C are told they have a new recipient, but neither can work out the newcomer's pair. With only one free giver it's a 2-way splice and that giver can work it out (accepted). With none, the newcomer goes on a waiting list and isn't matched.
- At the reveal, only the host sees every pair, latecomers included; other players see only their own pair (`view()` gets `isHost` from `rooms.js`). Joining is closed at `end`.

**One person per location** (`meta.onePerPlace`): a join is refused if someone still in the room joined from the same network address. The room stores only a salted hash of the address (`place`), never the address, and never sends it to clients. The message says "location", not IP. Visits from the same machine (loopback) aren't limited, so local testing works. The address comes from `Fly-Client-IP` on Fly.io, so players aren't all seen as Fly's proxy (D-21). Behind WSL port forwarding or an office network, everyone may share one address: then only one person can join.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| ideas | Nothing | Anyone's ideas |
| review | Host: all suggestions, without authors. Others: nothing | Who suggested what |
| vote | All ideas with live vote totals, most votes first; their own votes | Who suggested what, who voted for what |
| pick | All ideas with live totals, which are on the list for now; their own votes and picks | Others' votes, picks and notes |
| agree | Only the gift they'd give and their own answer; the host also gets the number of noes once all have answered | Who it's for, who said no (a no shows as "done", like a yes, and acts only once everyone has answered) |
| done | Their gift, recipient and that person's note; the thread with their recipient and the thread with their own Santa, only while the chat is on | Who their Santa is, anyone else's pair, notes or messages |
| end | Host: all pairs. Others: own pair only | Notes and messages, ever |

## Edge cases
- If someone leaves during `agree`, the draw is redone without them. If they leave after `done`, nothing changes, and their pair still shows at the reveal.
- **"End game" deletes the draw and the chats.** The host is warned first.
- Matches are tied to a browser. Clearing browser data or switching device means losing the match ([B-03](../backlog.md#b-03)).

## Settings
- `occasion`: free text, default "Secret Santa" (blank means the default). Shown above every screen's heading and at the reveal
- `budget`: free text, default "₹500"
- `date`: free text, optional
- `chat`: on (default) or off. The host can also switch it any time before the reveal, with "Turn Santa chat off/on" (`flip()`). While it's off, the server refuses messages and sends no threads; they're kept and come back when it's turned on again.

## Weak spots
- Near-duplicate ideas ("mug" and "coffee mug") both stay on the list. Only exact duplicates, ignoring case, are merged.
- You can vote for your own idea.
- Live totals plus the "done" list: in a small group, watching a total change just as someone turns "done" hints at what they voted for. Accepted, as live counts were asked for.
- Votes moving after someone has picked can push their picks off the final list.
- With 3 players, every draw is a ring, so everyone can work out their Santa. The chat says so.
- The scoring prefers fitting picks over hiding the shape of the draw, so with strong picks, pairs that swap are a little more or less likely than by chance.
- A redraw may give you the same gift again.
- Only the host redraws (`again`), with no limit, in `agree` or after the lock in `done`. Every redraw tries to give each giver a different recipient than before (not possible with 2 players), deletes all Santa chat, clears the moved and waiting-list marks, and returns to `agree`.
- Nothing tells you a new message arrived unless you're looking at the page.

## Decisions
Decisions about this game only. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

### D-06 Gift draws are agreed before names are shown
The brief said names are shown "if all agree". Showing names first would let a redraw reveal who someone had. Players agree on the gift they'd give, and see the name once the draw locks. **Open:** the owner hasn't confirmed this yet.

### D-12 No timer in Secret Gift Swap
Choosing gifts and agreeing to a draw shouldn't be rushed, and the swap can last days.

Since 22 December 2026 every room, this one included, closes 2 hours after it's created unless players extend it ([D-30](../platform/decisions.md#d-30-rooms-close-2-hours-after-theyre-created)). A swap that waits for a later swap day needs someone to tap "Keep playing" at each warning, or a longer `ROOM_HOURS`. Whether to exempt this game is an open question in the [roadmap](../roadmap.md#to-decide).

### D-13 A "no" to the gift draw waits until everyone has answered
Acting on a "no" straight away gave the redrawer away: everyone who had said yes showed as done, so the redrawer was one of the few still "thinking". Now every answer looks the same to others ("done"). The owner later asked for the host to control redraws: the host sees only the number of noes, and only once everyone has answered, so watching the count can't single anyone out. A redraw after the lock deletes the chat, since the old threads belong to old pairs.

### D-14 Gift draws aren't one big ring
In one ring, the person you give to is never your Santa. That narrows down who your Santa is, which matters now that you can message them. The draw is any arrangement where nobody gets themselves, so pairs can give to each other. With 3 players, the only possible draws are rings, so you can always work out your Santa. The rules and the chat say so.

### D-16 The Santa chat switch hides messages but keeps them
The owner asked for the organiser to be able to turn the chat on and off. It's a game setting, and also a host button during the game, because a swap can run for days and the need may come up later. Turning it off hides the threads on the server (they aren't sent), rather than deleting them, so turning it back on loses nothing. Other games can offer mid-game switches by exporting `flip(g, key)` and listing them in `view().switches`.

### D-19 Latecomers to a locked gift draw are spliced in, not redrawn
Redrawing a locked swap would change everyone's recipient after they may have bought a gift. Instead one giver keeps their gift but gives it to the newcomer, and the newcomer takes over that giver's old recipient: at most two givers' recipients change, and no giver's gift does. Only givers who haven't chatted are moved, since an emptied thread would tell the recipient their Santa changed; if none is free, the newcomer waits. A 3-way move is used when possible so the moved giver can't infer the newcomer's pair.

### D-20 One person per location uses a hashed address, and skips same-machine visits
Asked for, to stop one person joining twice. Only a per-room salted hash is saved. Loopback is exempt so local testing works. People behind one office network or WSL port forwarding share an address and so only one of them can join: accepted, as the owner asked for it.

## Open items
From the [backlog](../backlog.md), scope `gifts`. Items scoped `all games` or `room` affect this game too.
- [B-03](../backlog.md#b-03) Way back in for someone who switches device (a lost seat loses a Santa match)

## Ideas
- A countdown to swap day on the `done` screen.
- A "new message" badge in the page title.
