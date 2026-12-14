import { bump, fail, pick, ranked, shuffle, text } from './util.js';
import { TIMER } from './timer.js';

export const meta = {
  id: 'truth', name: 'Truth or Lie', min: 3, time: '2 min per player',
  blurb: 'Hand in your truths and lies. The game picks three, and your team picks them apart.',
  rules: [
    'Everyone secretly writes truths and lies about themselves: at least 2 of each, up to 4.',
    'The game puts one person in the hot seat and picks three of their statements at random.',
    'In “two truths and a lie”, everyone else finds the lie. In “two lies and a truth”, they find the truth. “Surprise us” can change it each turn.',
    'A right guess is 2 points. Feeling bold? Say you’re sure: 3 points if you’re right, minus 1 if you’re wrong.',
    'The host first shows how everyone voted, then reveals the answer.',
    'The person in the hot seat gets 1 point for everyone they fool.',
    'Everyone who handed in a list gets one turn. Most points wins, and there are awards for the best lie detector and the best poker face.',
  ],
  options: [
    { key: 'mode', label: 'Which way round?', values: [['lie', 'Two truths and a lie'], ['truth', 'Two lies and a truth'], ['mix', 'Surprise us']], def: 'lie' },
    TIMER,
  ],
  timed: { fill: 3, guess: 1 },
};
const POINTS = { right: 2, sureRight: 3, sureWrong: -1, fooled: 1 };

export const start = (ids, opts) => ({
  phase: 'fill', n: 1, mode: opts.mode, order: ids, bank: {}, queue: [], cur: null, guesses: {}, scores: {}, right: {}, fooled: {}, turn: 0,
});

export function act(g, id, d) {
  if (g.phase === 'fill') {
    if (g.bank[id]) fail('You’ve already handed in your list.');
    const clean = (a) => (Array.isArray(a) ? a : []).slice(0, 4).filter((x) => typeof x === 'string' && x.trim()).map((x) => text(x, 140));
    const t = clean(d.truths), l = clean(d.lies);
    if (t.length < 2 || l.length < 2) fail('Write at least 2 truths and 2 lies.');
    g.bank[id] = { t, l };
  } else if (g.phase === 'guess') {
    if (id === g.cur.by) fail('You’re in the hot seat. Keep a straight face.');
    if (g.guesses[id]) fail('Your guess is already locked in.');
    if (![0, 1, 2].includes(d.i)) fail('Pick a statement.');
    g.guesses[id] = { i: d.i, sure: d.sure === true };
  } else fail('Nothing to guess right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'fill') return ids.filter((i) => !g.bank[i]);
  if (g.phase === 'guess') return ids.filter((i) => i !== g.cur.by && !g.guesses[i]);
  return null;
}
function deal(g, ids) {
  g.queue = g.queue.filter((i) => ids.includes(i));
  const by = g.queue.shift();
  if (!by) { g.phase = 'end'; return; }
  const find = g.mode === 'mix' ? pick(['lie', 'truth']) : g.mode;
  const { t, l } = g.bank[by], [two, one] = find === 'lie' ? [t, l] : [l, t];
  const cards = shuffle([...shuffle(two).slice(0, 2).map((s) => ({ s })), { s: pick(one), odd: true }]);
  g.cur = { by, find, items: cards.map((c) => c.s), odd: cards.findIndex((c) => c.odd) };
  g.guesses = {}; g.turn++; g.phase = 'guess';
}
export function next(g, ids) {
  if (g.phase === 'fill') {
    g.queue = shuffle(ids.filter((i) => g.bank[i]));
    if (!g.queue.length) fail('Nobody has handed in a list yet.');
    deal(g, ids);
  } else if (g.phase === 'guess') {
    g.phase = 'tally';
  } else if (g.phase === 'tally') {
    for (const [id, x] of Object.entries(g.guesses)) {
      if (x.i === g.cur.odd) { bump(g.scores, id, x.sure ? POINTS.sureRight : POINTS.right); bump(g.right, id); }
      else { bump(g.scores, id, x.sure ? POINTS.sureWrong : 0); bump(g.scores, g.cur.by, POINTS.fooled); bump(g.fooled, g.cur.by); }
    }
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') deal(g, ids);
  g.n++;
}
const award = (counts, name) => {
  const top = Math.max(0, ...Object.values(counts));
  return top ? { names: Object.keys(counts).filter((k) => counts[k] === top).map(name), count: top } : null;
};
export function view(g, id, ids, name) {
  if (g.phase === 'fill') return { phase: 'fill', done: !!g.bank[id] };
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), detector: award(g.right, name), poker: award(g.fooled, name) };
  const c = g.cur;
  const v = { phase: g.phase, who: name(c.by), you: c.by === id, find: c.find, items: c.items, turn: g.turn, of: g.turn + g.queue.length, mine: g.guesses[id] ?? null };
  if (g.phase !== 'guess') {
    v.guessers = c.items.map((_, i) => Object.keys(g.guesses).filter((p) => g.guesses[p].i === i).map((p) => ({ name: name(p), sure: g.guesses[p].sure })));
    v.nextLabel = 'Reveal the answer';
  }
  if (g.phase === 'reveal') {
    v.odd = c.odd;
    v.board = ranked(g.scores, g.order, name);
    v.nextLabel = g.queue.some((i) => ids.includes(i)) ? 'Next person' : 'Final scores';
  }
  return v;
}
