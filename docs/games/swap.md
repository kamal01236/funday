# Swap Shop

| Status | Module | Colour | Players | Length |
|---|---|---|---|---|
| Live | `games/swap.js` | `#d8b08c` | 3–30 | 1½ min per item, plus 5 min |

**The fun:** a wrapped gift appears on everyone's screen, the host unwraps it, and the whole team fights over something ridiculous, then finds out whose it was.

## Requirements
| # | Requirement | From |
|---|---|---|
| W1 | Each player puts up one item: a funny gift, or something they'd like to share, such as a toy or clothes | Asked for |
| W2 | The photo comes from the phone's camera or from saved photos, and is cropped to the item before it's sent | Asked for |
| W3 | Photos are deleted when the game is closed, 10 minutes after the final board appears, or 24 hours after the first upload, whichever comes first (19 December) | Asked for, the 10 minutes decided |
| W4 | Everyone sees the same item at the same time, one by one, at the host's pace (19 December) | Asked for |
| W5 | One reaction per item: ❤️ Love it, 👍 Nice, 😂 Made me laugh, 👎 Not for me | Asked for, set decided |
| W6 | Players can leave a short comment on each item | Asked for |
| W7 | “I want it!” shows interest, with no limit on how many items | Asked for, limit decided |
| W8 | Everyone sees each item's reaction counts, comments and who wants it, live (19 December) | Asked for, live decided |
| W9 | Each item has a name and a one-line sales pitch | Decided |
| W10 | Each item arrives wrapped, showing only its pitch, until the host unwraps it | Decided |
| W11 | Whose item it is stays secret until its answer is played | Decided |
| W13 | Once all items have been shown, everyone guesses who owns each one (19 December) | Asked for |
| W14 | The host then plays the answers one by one in random order, with everyone's guesses (19 December) | Asked for |
| W15 | A right guess scores 2; the owner scores 1 for each person they fooled | Decided |
| W16 | The end lists every item with everyone who wants it, or “No buyer found” (19 December) | Asked for |
| W17 | Items get awards too, including a funny one for items nobody wants (19 December) | Asked for, details decided |
| W12 | At the end comes the big swap: everyone who brought an item gets someone else's, one they wanted where possible | Decided |

## Flow
| Phase | Who acts | Ends when |
|---|---|---|
| `list` | Everyone adds a photo, crops it, names the item and writes a pitch | Everyone has handed in, the timer runs out (3 × the setting), or the host continues (needs at least 2 items) |
| `wrapped` | — (a gift box and the pitch; people guess out loud) | The host presses Unwrap |
| `look` | Everyone picks a reaction, and may comment and tap “I want it!”. Counts, comments and names appear live | Everyone has pressed “I'm done” (after reacting), the timer runs out, or the host continues |
| `seen` | — (the final counts and comments, still without the owner) | The host presses Next |
| `guess` | Everyone sees all the items with their feedback on one screen and picks an owner for each one except their own. Items can be left blank | Everyone has handed in, the timer runs out (3 × the setting), or the host continues |
| `drumroll` | — (an item comes back with how many votes each name got; people argue out loud) | The host presses “Show the owner” |
| `answer` | — (the owner, who guessed right, the points; the owner tells the item's story) | The host presses Next |
| `end` | — (the final board, the awards, then the big swap) | — |

`wrapped`, `look` and `seen` repeat for each item, in random order. After `guess`, `drumroll` and `answer` repeat for each item, in a new random order.

**Why guess all at once:** if each owner were revealed before the next guess, the last items would be giveaways. This way every guess is made with the same knowledge, and only one extra screen is needed however big the group is. The same name can be picked for more than one item, but the screen marks names already used.

**The owner plays along:** during `look` they get the same form as everyone else, so the “done” list doesn't give them away. They can even bluff by wanting their own item. Their comment and “I want it!” are removed when their answer is played, and never count towards awards or the big swap. Their reaction stays in the counts: a count that dropped at that moment would show which one it was.

**The final board:** every item, most wanted first, with its photo, owner, feedback, the names of everyone who wants it, and a stamp:
- nobody wants it: **No buyer found**
- one person: **Sold!**
- two or more: **Bidding war**

**The big swap:** a random draw where nobody gets their own item, improved by random exchanges so that as many people as possible get one they wanted, as in `draw()` in `games/gifts.js`. Each item on the board then shows who takes it home. An item that goes to someone who hadn't asked for it is marked “Surprise! It's yours now”. It's a suggestion: people hand the items over themselves.

## Scoring
`POINTS` in the module: right guess +2; the owner gets +1 for each person who guessed someone else. Blank guesses score nothing for anyone. Scores are shown at each `answer` and at the end.

Awards for people: **Best detective** (most right guesses) and **Best disguise** (fooled the most people). Awards for items: **Most wanted** (most “I want it!”), **Crowd favourite** (most ❤️), **Biggest laugh** (most 😂) and **Unsellable legend** (nobody wants it; if there are several, the one with the most 😂). Ties are shared, and an award nobody earned is left out.

## What each player sees
| Phase | Can see | Can't see |
|---|---|---|
| list | Their own photo and text | Anyone else's item |
| wrapped | The current item's pitch; the owner sees “This one's yours” | Its name, photo, photo address and owner; which items come next |
| look | The photo and name, reaction counts, comments with names, and who wants it | Who owns it; who gave which reaction |
| seen | The same | The same |
| guess | Every item with its feedback; their own guesses | Any owner but their own; others' guesses |
| drumroll | The item, and how many votes each name got | The owner; who guessed what |
| answer | The owner, every guess for this item, scores | Who gave which reaction; the owners of items still to come |
| end | Every item with its owner, feedback, who wants it and its stamp; scores, awards, and who gets what | Who gave which reaction |

## Photos
How uploads work, where they're kept and who can open one is in [platform/architecture.md](../platform/architecture.md#photos). The player drags, pinches or zooms the photo inside a square; only that square is sent. Computers get no camera button: they choose a file.

## Settings and content
- `theme`: free text, optional, such as “The worst gift you ever got” or “Something from your childhood”
- `timer`: the shared turn timer
- Built-in content: a few example pitches in the module

## Weak spots
- **Big groups take long:** 30 items is about 45 minutes. The turn timer helps.
- **Public 👎 counts and unkind comments.** Reactions are counts only, comments carry names, and the host can remove an item or comment.
- **Reactions can be worked out.** Counts are live and the side list shows who is done, so someone watching closely can tell what the last person picked. Accepted, as live counts were asked for; the rules promise counts only, not secrecy.
- **Offices sharing one address:** every tap counts towards the 240 actions a minute in `limits.js`. A very busy group of 30 on one network could reach it.
- **Unsuitable photos.** Nothing checks them. The host can remove an item, and the rules ask for the item only, with no people in the picture.
- With 3 players, the guess is 50/50.
- Someone without an item at hand: any saved photo works, and the host can continue without them. They still react, but aren't in the big swap.
- If the host removes an item, its owner can be worked out at the end, as the person with no item.
- If an owner leaves, their item and photo are removed, with the guesses for it, and it's skipped. If they leave at `end`, the swap stays as drawn.

## Decisions
None yet. IDs are shared with [platform decisions](../platform/decisions.md), which has the next free ID.

## Open items
From the [backlog](../backlog.md), scope `swap`. Items scoped `all games` or `room` affect this game too.
- None.

## Ideas
- Guess the price: the closest wins.
- A tug of war when several people want an item: each gives one reason, and the room votes.
