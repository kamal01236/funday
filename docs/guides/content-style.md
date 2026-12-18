# Writing for Fun Day

The rules for every word players see: rules text, buttons, messages, and the built-in openers, twists and situations.

## Voice
- Playful, but always clear. A joke must never hide what to do.
- Talk to the player as "you". Short sentences, everyday words.
- British spelling ("organised"), curly quotes and apostrophes (’ “ ”), and an en dash for ranges (3–6).

## Screens
- Each heading says what's happening or what to do: "Write your truths and lies", not "Phase 1".
- Buttons say what they do: "Hand in my list", "Reveal all the pairs". Avoid "OK" and "Submit".
- Errors say what to do next: "Write at least 2 truths and 2 lies."
- Always say what's anonymous and when that ends. Players trust the game more when they know.
- Before anything that can't be undone, ask first and say what will be lost.

## Built-in content
Openers and twists (`games/story.js`), situations (`games/excuses.js`), and the content lists planned in the proposed games' sheets.
- **Office life anyone recognises:** meetings, deploys, lunch, outings, appraisals. The team is international, so avoid in-jokes that need one country's culture to get.
- **Punch at situations, not people:** nothing about appearance, age, gender, religion, health, nationality, caste or anyone's job security.
- **Safe to say out loud at work,** with a manager in the room.
- **The right length:** an opener or situation is one sentence of 140 characters or fewer; a twist is 2–5 words that can follow "Your line has to include".
- **Leave room for the player:** a situation should open up excuses, not settle the outcome.

## Checklist for a change
- [ ] Rules text (`meta.rules`) matches what the code does
- [ ] The game's sheet in [games/](../games/README.md) is updated, including its Requirements
- [ ] It reads well on a 390-pixel-wide phone (check the `npm run e2e` screenshots)
