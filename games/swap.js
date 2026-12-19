import { randomInt } from 'node:crypto';
import { award, bump, fail, ranked, shuffle, text } from './util.js';
import { TIMER } from './timer.js';

export const VIBES = { love: '❤️ Love it', nice: '👍 Nice', lol: '😂 Made me laugh', meh: '👎 Not for me' };
const POINTS = { right: 2, fooled: 1 };
const PITCHES = [
  'Barely used, like my gym membership.', 'My aunt gave me this. Please help.', 'It looked bigger online.',
  'Comes with a story I’ll only tell once.', 'Works perfectly, if you hit it twice.', 'Vintage. That means old.',
  'My family voted it out of the house.', 'One careful owner. One careless cat.',
];

export const meta = {
  id: 'swap', name: 'Swap Shop', min: 3, time: '1½ min per item',
  blurb: 'Everyone puts up a funny gift or something to share. Unwrap it, want it, guess whose it was.',
  rules: [
    'Take or choose a photo of one item, crop it, and write a sales pitch. Show only the item, with no people in the picture.',
    'Items arrive wrapped, one at a time, with only the pitch showing. The host unwraps them on everyone’s screen.',
    'React, comment and tap “I want it!”. Comments and “I want it!” show your name. Reactions show only as counts.',
    'When your own item comes up, play along so nobody can tell. You can even want it: that and your comment vanish once the answer is out.',
    'Once every item has been shown, guess who brought each one.',
    'The host plays the answers one by one. A right guess is 2 points. Owners get 1 point for each person they fooled.',
    'The final board shows who wants each item, or “No buyer found”, and the awards.',
    'Then the big swap: everyone who brought an item gets someone else’s, one they wanted if possible. Hand them over yourselves.',
    'Photos are deleted when the game is closed, 10 minutes after the final board appears, or after 24 hours, whichever comes first.',
  ],
  options: [
    { key: 'theme', label: 'Theme (optional)', text: 80, def: '' },
    TIMER,
  ],
  timed: { list: 3, look: 1, guess: 3 },
};

/* g.stock: items handed in, by owner, until the show starts. g.items: then the same items in random order.
   An item's `k` is its place in that order, so it says nothing about the owner. */
export const start = (ids, opts) => ({
  phase: 'list', n: 1, theme: String(opts.theme ?? '').trim(), order: ids, photos: {}, stock: {},
  items: [], brought: [], queue: [], cur: null, turn: 0, done: {}, picks: {}, scores: {}, right: {}, fooled: {}, takes: {},
});
const itemOf = (g, k) => g.items.find((x) => x.k === k);

/** The server saved a photo for this player; it replaces their last one. */
export const wantsPhoto = (g, id) => g.phase === 'list' && !g.stock[id];
export function photo(g, id, pid) { g.photos[id] = pid; }
/** Every photo the game still needs. The server deletes the rest. */
export const photos = (g) => [...Object.values(g.photos), ...g.items.map((x) => x.photo)].filter(Boolean);
/** Their time is up: the game goes on without pictures. */
export function dropPhotos(g) { g.photos = {}; for (const x of g.items) x.photo = null; }

export function act(g, id, d) {
  if (g.phase === 'list') {
    if (g.stock[id]) fail('Your item is already in.');
    if (!g.photos[id]) fail('Add a photo of your item first.');
    g.stock[id] = { name: text(d.name, 40, 'a name for your item'), pitch: text(d.pitch, 120, 'a sales pitch') };
  } else if (g.phase === 'look') {
    const x = itemOf(g, g.cur);
    if (d.vibe !== undefined) {
      if (typeof d.vibe !== 'string' || !Object.hasOwn(VIBES, d.vibe)) fail('Pick a reaction.');
      x.vibes[id] = d.vibe;
    } else if (d.want !== undefined) {
      x.wants = x.wants.filter((p) => p !== id);
      if (d.want === true) x.wants.push(id);
    } else if (d.say !== undefined) {
      const say = text(d.say, 120, 'a comment');
      x.says = [...x.says.filter((s) => s.by !== id), { by: id, text: say }];
    } else if (d.done === true) {
      if (!x.vibes[id]) fail('Pick a reaction first.');
      g.done[id] = true;
    } else fail('Pick a reaction.');
  } else if (g.phase === 'guess') {
    if (g.done[id]) fail('Your guesses are already in.');
    const picks = {};
    for (const x of g.items) {
      const who = d.picks && typeof d.picks === 'object' && Object.hasOwn(d.picks, x.k) ? d.picks[x.k] : '';
      if (who === '' || who === null || x.by === id) continue; // left blank, or their own
      if (!g.brought.includes(who) || who === id) fail('Pick someone who brought an item.');
      picks[x.k] = who;
    }
    g.picks[id] = picks; g.done[id] = true;
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'list') return ids.filter((i) => !g.stock[i]);
  if (g.phase === 'look' || g.phase === 'guess') return ids.filter((i) => !g.done[i]);
  return null;
}

/** Everyone gets someone else's item, and as many as possible get one they wanted. */
export function bigSwap(items) {
  const who = items.map((x) => x.by), n = items.length;
  if (n < 2) return {};
  const value = (i, to) => (who[i] === items[to].by ? -1000 : items[to].wants.includes(who[i]) ? 1 : 0);
  let best = null;
  for (let r = 0; r < 20; r++) {
    const to = shuffle([...items.keys()]);
    for (let t = 0; t < n * 60; t++) {
      const i = randomInt(n), j = randomInt(n);
      if (value(i, to[j]) + value(j, to[i]) >= value(i, to[i]) + value(j, to[j])) [to[i], to[j]] = [to[j], to[i]];
    }
    const s = to.reduce((sum, x, i) => sum + value(i, x), 0);
    if (!best || s > best.s) best = { s, to };
  }
  // Never possible to lose to chance: if someone still holds their own item, a plain rotation is always fair.
  const to = best.s < 0 ? who.map((_, i) => (i + 1) % n) : best.to;
  return Object.fromEntries(who.map((id, i) => [id, items[to[i]].k]));
}
function finish(g) { g.phase = 'end'; g.cur = null; g.takes = bigSwap(g.items); }
/** The next wrapped item, or the guessing once all have been shown. */
function nextItem(g) {
  g.cur = g.queue.shift() ?? null; g.done = {};
  if (g.cur !== null) { g.phase = 'wrapped'; g.turn++; } else if (g.items.length) g.phase = 'guess'; else finish(g);
}
/** The next answer, or the results. */
function nextAnswer(g) {
  g.cur = g.queue.shift() ?? null;
  if (g.cur !== null) { g.phase = 'drumroll'; g.turn++; } else finish(g);
}
export function next(g, ids) {
  if (g.phase === 'list') {
    const owners = shuffle(ids.filter((i) => g.stock[i]));
    if (owners.length < 2) fail('You need at least 2 items to play.');
    g.items = owners.map((by, k) => ({ k, by, ...g.stock[by], photo: g.photos[by] ?? null, vibes: {}, wants: [], says: [] }));
    g.brought = g.order.filter((i) => owners.includes(i));
    g.stock = {}; g.photos = {};
    g.queue = g.items.map((x) => x.k);
    nextItem(g);
  } else if (g.phase === 'wrapped') g.phase = 'look';
  else if (g.phase === 'look') g.phase = 'seen';
  else if (g.phase === 'seen') nextItem(g);
  else if (g.phase === 'guess') {
    g.queue = shuffle(g.items.map((x) => x.k)); g.turn = 0;
    nextAnswer(g);
  } else if (g.phase === 'drumroll') {
    const x = itemOf(g, g.cur);
    for (const [id, picks] of Object.entries(g.picks)) {
      if (id === x.by || !picks[x.k]) continue;
      if (picks[x.k] === x.by) { bump(g.scores, id, POINTS.right); bump(g.right, id); } else { bump(g.scores, x.by, POINTS.fooled); bump(g.fooled, x.by); }
    }
    // The owner only played along. Their reaction stays in the counts: taking it out now would show which one it was.
    x.wants = x.wants.filter((p) => p !== x.by); x.says = x.says.filter((s) => s.by !== x.by);
    g.phase = 'answer';
  } else if (g.phase === 'answer') nextAnswer(g);
  g.n++;
}

/** Take items out; if the one on screen goes, move on. */
function drop(g, gone) {
  const cur = g.cur, showing = ['wrapped', 'look', 'seen'].includes(g.phase);
  g.items = g.items.filter((x) => !gone(x));
  g.queue = g.queue.filter((k) => itemOf(g, k));
  if (cur !== null && !itemOf(g, cur)) { (showing ? nextItem : nextAnswer)(g); g.n++; } else if (g.phase === 'guess' && !g.items.length) { finish(g); g.n++; }
}
export function left(g, ids) {
  if (g.phase === 'end') return; // the swap stays as drawn
  if (g.phase === 'list') { for (const m of [g.photos, g.stock]) for (const i of Object.keys(m)) if (!ids.includes(i)) delete m[i]; return; }
  g.brought = g.brought.filter((i) => ids.includes(i));
  drop(g, (x) => !ids.includes(x.by));
}
/** The host removes an item or a comment. The owner stays among the suspects, so removing an item doesn't say whose it was. */
export function curate(g, d) {
  const x = ['list', 'end'].includes(g.phase) ? null : itemOf(g, d.k);
  if (!x || (g.phase !== 'guess' && x.k !== g.cur)) fail('That can’t be removed now.');
  if (d.op === 'item') drop(g, (y) => y === x);
  else if (d.op === 'say') x.says = x.says.filter((s) => s.by !== d.by);
  else fail('That can’t be removed now.');
}

const feedback = (x, name) => ({
  counts: Object.entries(VIBES).map(([key, label]) => ({ key, label, count: Object.values(x.vibes).filter((v) => v === key).length })),
  wants: x.wants.map(name), says: x.says.map((s) => ({ id: s.by, name: name(s.by), text: s.text })),
});
const show = (x, name) => ({ k: x.k, name: x.name, pitch: x.pitch, photo: x.photo, ...feedback(x, name) });

export function view(g, id, ids, name, isHost) {
  if (g.phase === 'list') {
    const mine = g.stock[id];
    return { phase: 'list', theme: g.theme, pitches: PITCHES, mine: mine ? { ...mine, photo: g.photos[id] ?? null } : null };
  }
  if (g.phase === 'guess') {
    return {
      phase: 'guess', items: g.items.map((x) => ({ ...show(x, name), yours: x.by === id })), done: !!g.done[id], host: !!isHost,
      suspects: g.brought.filter((p) => p !== id).map((p) => ({ id: p, name: name(p) })), mine: g.picks[id] ?? {},
    };
  }
  const x = itemOf(g, g.cur), v = { phase: g.phase, turn: g.turn, of: g.turn + g.queue.length, host: !!isHost };
  if (g.phase === 'wrapped') return { ...v, k: x.k, pitch: x.pitch, you: x.by === id, nextLabel: 'Unwrap it' };
  if (g.phase === 'look' || g.phase === 'seen') {
    Object.assign(v, { item: show(x, name), you: x.by === id });
    if (g.phase === 'look') v.mine = { vibe: x.vibes[id] ?? null, want: x.wants.includes(id), said: x.says.some((s) => s.by === id), done: !!g.done[id] };
    else v.nextLabel = g.queue.length ? 'Next item' : 'Guess the owners';
    return v;
  }
  if (g.phase === 'drumroll' || g.phase === 'answer') {
    const votes = Object.entries(g.picks).filter(([p, picks]) => p !== x.by && picks[x.k]).map(([p, picks]) => ({ p, who: picks[x.k] }));
    v.item = show(x, name);
    if (g.phase === 'drumroll') {
      const t = {};
      for (const y of votes) bump(t, y.who);
      return { ...v, you: x.by === id, nextLabel: 'Show the owner', votes: Object.entries(t).map(([p, count]) => ({ name: name(p), count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)) };
    }
    return {
      ...v, owner: name(x.by), you: x.by === id, guesses: votes.map((y) => ({ name: name(y.p), guess: name(y.who), right: y.who === x.by })),
      board: ranked(g.scores, g.order, name), nextLabel: g.queue.length ? 'Next answer' : 'See the final board',
    };
  }
  const count = (f) => Object.fromEntries(g.items.map((y) => [y.k, f(y)]));
  const reacted = (key) => (y) => Object.values(y.vibes).filter((z) => z === key).length, item = (k) => itemOf(g, +k).name;
  const unsold = g.items.filter((y) => !y.wants.length), laughs = Math.max(0, ...unsold.map(reacted('lol')));
  return {
    phase: 'end', board: ranked(g.scores, g.order, name),
    detective: award(g.right, name), disguise: award(g.fooled, name),
    wanted: award(count((y) => y.wants.length), item), favourite: award(count(reacted('love')), item), laugh: award(count(reacted('lol')), item),
    legend: unsold.length ? { names: unsold.filter((y) => reacted('lol')(y) === laughs).map((y) => y.name), count: laughs } : null,
    items: [...g.items].sort((a, b) => b.wants.length - a.wants.length || reacted('love')(b) - reacted('love')(a)).map((y) => {
      const to = Object.keys(g.takes).find((p) => g.takes[p] === y.k);
      return { ...show(y, name), owner: name(y.by), to: to ? name(to) : null, toYou: to === id, wished: !!to && y.wants.includes(to) };
    }),
  };
}
