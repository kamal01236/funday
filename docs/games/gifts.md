# Secret Gift Swap

**The fun:** online Secret Santa where the team chooses the gifts, and nobody, not even the host, knows the pairs until the reveal. Givers and receivers can chat anonymously until then.

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `ideas` | Everyone suggests 1–3 gifts | Everyone has handed in, or the host continues (needs at least 1 idea) |
| `vote` | Everyone votes for 1–3 gifts | Everyone has voted |
| `pick` | Everyone picks up to 3 they'd like and at least 1 they could give, and may add a note | Everyone has picked |
| `agree` | Everyone sees the gift they'd give, then agrees or asks for a new draw (at most 3 redraws). Answers can't be changed | Everyone has answered: all yes locks it, any no draws again. Or the host locks it |
| `done` | Each giver sees their gift, recipient and the recipient's note. Givers and receivers can message each other anonymously, if the host has the chat on | The host reveals all pairs, after a warning |
| `end` | Everyone sees every pair | — |

There's no timer: the swap shouldn't be rushed.

**Final list:** the top *players* gifts by votes, ties in random order. If there are fewer ideas than players, the list repeats from the top when matching.

**Matching** (`draw()` in `games/gifts.js`): each player gets a random receiver other than themselves. It isn't one big ring: in a ring your giftee is never your Santa, which narrows down who is. Random swaps (never giving anyone themselves) then improve the score: 5 if the giver said they could give the gift, plus 5, 4 or 3 if it was the receiver's first, second or third choice. The best of 12 × 400 attempts is kept. It's tested up to 30 players.

**Chat:** one thread per pair, stored in `g.chat` under the giver's id, at most 30 messages of 200 characters. Each message records only whether the Santa sent it, never a name.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| ideas | Nothing | Anyone's ideas |
| vote | All ideas, shuffled | Who suggested what, vote counts |
| pick | The final list with vote counts | Others' picks and notes |
| agree | Only the gift they'd give, whether they can still redraw, and their own answer | Who it's for, who said no (a no shows as "done", like a yes, and acts only once everyone has answered) |
| done | Their gift, recipient and that person's note; the thread with their recipient and the thread with their own Santa, only while the chat is on | Who their Santa is, anyone else's pair, notes or messages |
| end | All pairs | Notes and messages, ever |

## Edge cases
- If someone leaves during `agree`, the draw is redone without them. If they leave after `done`, nothing changes, and their pair still shows at the reveal.
- **"End game" deletes the draw and the chats.** The host is warned first.
- Matches are tied to a browser. Clearing browser data or switching device means losing the match ([B-03](../backlog.md#b-03)).

## Settings
- `budget`: free text, default "₹500"
- `date`: free text, optional
- `chat`: on (default) or off. The host can also switch it any time before the reveal, with "Turn Santa chat off/on" (`flip()`). While it's off, the server refuses messages and sends no threads; they're kept and come back when it's turned on again.

## Weak spots
- Near-duplicate ideas ("mug" and "coffee mug") both stay on the list. Only exact duplicates, ignoring case, are merged.
- You can vote for your own idea.
- With 3 players, every draw is a ring, so everyone can work out their Santa. The chat says so.
- The scoring prefers fitting picks over hiding the shape of the draw, so with strong picks, pairs that swap are a little more or less likely than by chance.
- A redraw may give you the same gift again.
- Nothing tells you a new message arrived unless you're looking at the page.

## Ideas
- A countdown to swap day on the `done` screen.
- Let the host merge near-duplicate ideas before voting.
- A "new message" badge in the page title.
