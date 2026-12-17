# Secret Gift Swap

**The fun:** online Secret Santa where the team chooses the gifts, and nobody, not even the host, knows the pairs until the reveal. Givers and receivers can chat anonymously until then.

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

## Ideas
- A countdown to swap day on the `done` screen.
- A "new message" badge in the page title.
