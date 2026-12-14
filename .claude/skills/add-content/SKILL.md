---
name: add-content
description: Write or change Fun Day's built-in content, such as Story Gone Wrong openers and twists or Excuse Awards situations. Use for "add more situations", "new twists" or "make the openers funnier".
---

# Add game content

| Content | Where |
|---|---|
| Story openers | `OPENERS` in `games/story.js` |
| Story twists | `TWISTS` in `games/story.js` |
| Excuse situations | `SITUATIONS` in `games/excuses.js` |

1. Read `docs/content-style.md`. Every item must pass its built-in content rules: recognisable office life, nothing about who people are, safe to say out loud at work, and the right length.
2. Read the existing list and avoid near-repeats.
3. Write about twice as many as asked, then keep the best. Show the owner the new items before adding them, unless they said to go ahead.
4. Keep the list's punctuation: curly quotes and apostrophes, and a full stop at the end of openers and situations but not twists.
5. Update the counts in `docs/games/story.md` or `docs/games/excuses.md`.
6. Run `npm test`.
