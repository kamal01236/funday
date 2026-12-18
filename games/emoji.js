import { award, bump, close, fail, pick, ranked, shuffle } from './util.js';

export const CATEGORIES = { films: 'Film', songs: 'Song', office: 'Office phrase' };
export const meta = {
  id: 'emoji', name: 'Emoji Riddles', min: 3, time: '45 s per riddle',
  blurb: 'Turn a film, song or office phrase into emojis. Everyone else races to crack it.',
  rules: [
    'Everyone gets a secret title: a film, a song or an office phrase. You can swap it once.',
    'Write it using emojis only, 1 to 8 of them. No letters or numbers.',
    'The riddles come up one at a time, with the riddler’s name. Everyone else types guesses until they get it.',
    'Small spelling slips are fine, and you can leave out “the”.',
    'First to crack it gets 3 points, the next two get 2, everyone after that gets 1.',
    'The riddler gets 2 points if at least one person, but not everyone, cracks it.',
    'At the end there are awards for the code breaker and the emoji artist.',
  ],
  options: [
    { key: 'category', label: 'Titles', values: [['mixed', 'A mix'], ['films', 'Films'], ['songs', 'Songs'], ['office', 'Office phrases']], def: 'mixed' },
    { key: 'timer', label: 'Time for each riddle', values: [['45', '45 seconds'], ['30', '30 seconds'], ['60', '1 minute'], ['90', '1½ minutes']], def: '45' },
  ],
  timed: { write: 3, guess: 1 },
};
const MAX_EMOJI = 8, MAX_TRIES = 30, RIDDLER = 2;
export const TITLES = {
  films: [
    'Titanic', 'Jurassic Park', 'The Lion King', 'Frozen', 'Finding Nemo', 'Toy Story', 'Harry Potter', 'Star Wars', 'Jaws',
    'The Matrix', 'Spider-Man', 'Batman', 'Avatar', 'Shrek', 'Ghostbusters', 'Back to the Future', 'Pirates of the Caribbean',
    'The Wizard of Oz', 'King Kong', 'Home Alone', 'Up', 'Cars', 'Ice Age', 'Kung Fu Panda', 'Beauty and the Beast',
    'Snow White', 'Inception', 'Gravity', 'Mission Impossible', 'The Jungle Book',
  ],
  songs: [
    'Let It Go', 'Shape of You', 'Bohemian Rhapsody', 'Hotel California', 'Yellow Submarine', 'Purple Rain', 'Happy',
    'Firework', 'Baby Shark', 'Jingle Bells', 'Happy Birthday', 'We Will Rock You', 'Thriller', 'Dancing Queen',
    'Rolling in the Deep', 'Umbrella', 'Diamonds', 'Roar', 'Wrecking Ball', 'Hey Jude', 'Imagine', 'Wonderwall',
    'Despacito', 'Gangnam Style', 'Uptown Funk', 'Blinding Lights', 'Single Ladies', 'Eye of the Tiger',
    'Twinkle Twinkle Little Star', 'Walking on Sunshine',
  ],
  office: [
    'Coffee break', 'Deadline', 'Work from home', 'Team lunch', 'Out of office', 'Reply all', 'Brainstorm', 'Pay day',
    'Fire drill', 'Night shift', 'Long weekend', 'Bug fix', 'Cloud computing', 'Inbox zero', 'Pizza party', 'Ice breaker',
    'Big picture', 'Low-hanging fruit', 'Think outside the box', 'Back to square one', 'Piece of cake', 'Under the weather',
    'Raining cats and dogs', 'Break a leg', 'Time is money', 'Early bird', 'Hit the ground running', 'On fire', 'Hot desk',
    'Burning the midnight oil',
  ],
};
/** Each grapheme must be an emoji: a pictograph, a flag letter or a keycap. Plain letters, digits and symbols are refused. */
const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
const EMOJI = /^[\p{Emoji}\p{Emoji_Component}\u200d\ufe0f\u20e3]+$/u, PICTO = /[\p{Extended_Pictographic}\p{Regional_Indicator}\u20e3]/u;
export function emojiOnly(s) {
  const parts = [...segmenter.segment(String(s ?? '').replace(/\s+/g, ''))].map((x) => x.segment);
  if (!parts.length) fail('Write your riddle in emojis.');
  if (!parts.every((p) => EMOJI.test(p) && PICTO.test(p))) fail('Emojis only: no letters, numbers or punctuation.');
  if (parts.length > MAX_EMOJI) fail(`Keep it to ${MAX_EMOJI} emojis. That’s ${parts.length}.`);
  return parts.join(' ');
}

export function start(ids, opts) {
  const cats = Object.hasOwn(TITLES, opts.category) ? [opts.category] : Object.keys(TITLES);
  const pool = shuffle(cats.flatMap((c) => TITLES[c].map((t) => ({ cat: c, t }))));
  const titles = Object.fromEntries(ids.map((id, i) => [id, pool[i % pool.length]]));
  return {
    phase: 'write', n: 1, order: ids, pool, titles, swapped: {}, riddles: {},
    queue: [], cur: null, turn: 0, of: 0, solved: [], tries: {}, scores: {}, cracked: {}, artist: {},
  };
}
export function act(g, id, d) {
  if (g.phase === 'write') {
    if (g.riddles[id]) fail('Your riddle is already in.');
    if (d.swap) {
      if (g.swapped[id]) fail('You’ve already swapped once.');
      const held = new Set(Object.values(g.titles).map((x) => x.t)), free = g.pool.filter((x) => !held.has(x.t));
      if (!free.length) fail('There’s no other title to swap to.');
      g.titles[id] = pick(free); g.swapped[id] = true; // never one somebody else holds
      return;
    }
    g.riddles[id] = emojiOnly(d.riddle);
  } else if (g.phase === 'guess') {
    if (id === g.cur) fail('It’s your riddle. Sit back and watch.');
    if (g.solved.includes(id)) fail('You’ve already cracked it.');
    const t = typeof d.text === 'string' ? d.text.trim().slice(0, 60) : '';
    if (!t) fail('Type a guess.');
    if (close(t, g.titles[g.cur].t)) { g.solved.push(id); return; }
    const mine = (g.tries[id] ??= []);
    if (mine.length >= MAX_TRIES) fail('That’s a lot of guesses. Wait for the answer.');
    mine.push(t);
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'write') return ids.filter((i) => !g.riddles[i]);
  if (g.phase === 'guess') return ids.filter((i) => i !== g.cur && !g.solved.includes(i));
  return null;
}
function deal(g, ids) {
  g.queue = g.queue.filter((i) => ids.includes(i));
  g.cur = g.queue.shift() ?? null;
  g.solved = []; g.tries = {};
  if (!g.cur) { g.phase = 'end'; return; }
  g.turn++; g.phase = 'guess';
}
export function next(g, ids) {
  if (g.phase === 'write') {
    if (Object.keys(g.riddles).length < 2) fail('You need at least 2 riddles to play.');
    g.queue = shuffle(ids.filter((i) => g.riddles[i])); g.of = g.queue.length;
    deal(g, ids);
  } else if (g.phase === 'guess') {
    g.solved.forEach((id, k) => { const p = k === 0 ? 3 : k < 3 ? 2 : 1; bump(g.scores, id, p); bump(g.cracked, id, p); });
    const guessers = ids.filter((i) => i !== g.cur).length;
    if (g.solved.length && g.solved.length < guessers) { bump(g.scores, g.cur, RIDDLER); bump(g.artist, g.cur); }
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') deal(g, ids);
  g.n++;
}
export function view(g, id, ids, name) {
  if (g.phase === 'write') {
    const mine = g.titles[id];
    return { phase: 'write', title: mine?.t ?? '', cat: mine ? CATEGORIES[mine.cat] : '', canSwap: !g.swapped[id], max: MAX_EMOJI, done: !!g.riddles[id] };
  }
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), breaker: award(g.cracked, name), artist: award(g.artist, name) };
  const v = { phase: g.phase, turn: g.turn, of: g.of, riddle: g.riddles[g.cur], cat: CATEGORIES[g.titles[g.cur].cat], by: name(g.cur), you: g.cur === id, solved: g.solved.map(name) };
  if (g.phase === 'guess') return { ...v, cracked: g.solved.includes(id), tries: g.tries[id] ?? [] }; // only your own wrong guesses, and never the answer
  return {
    ...v, answer: g.titles[g.cur].t, scored: !!g.solved.length && g.solved.length < ids.filter((i) => i !== g.cur).length,
    board: ranked(g.scores, g.order, name), nextLabel: g.queue.some((i) => ids.includes(i)) ? 'Next riddle' : 'Final scores',
  };
}
