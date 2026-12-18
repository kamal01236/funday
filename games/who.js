import { award, bump, fail, lines, ranked, shuffle } from './util.js';
import { TIMER } from './timer.js';

export const meta = {
  id: 'who', name: 'Who Wrote That?', min: 3, time: '1 min per answer',
  blurb: 'Answer a few questions about yourself. Then guess who wrote what.',
  rules: [
    'Everyone answers 3 short questions about themselves. You can skip one or two, but answer at least one.',
    'Answers are shown one at a time, without a name. Guess who wrote each one.',
    'When it’s your own answer, guess anyway so nobody can tell it’s yours. It doesn’t count.',
    'A right guess is 2 points. The writer gets 1 point for everyone who guessed wrong.',
    'The host reveals the writer after each answer. With a big group, only some answers come up.',
    'At the end there are awards for the best mind reader and the dark horse.',
  ],
  options: [
    { key: 'count', label: 'Answers to guess', values: [['8', '8 answers'], ['12', '12 answers'], ['20', '20 answers'], ['all', 'All of them']], def: '12' },
    { key: 'prompts', label: 'Questions', values: [['same', 'The same 3 for everyone'], ['mixed', 'Different for each person']], def: 'same' },
    TIMER,
    { key: 'custom', label: 'Your own questions, one per line (optional)', text: 1000, long: true, def: '' },
  ],
  timed: { answer: 3, guess: 1 },
};
const POINTS = { right: 2, fooled: 1 }, ASK = 3;
export const PROMPTS = [
  'A food I secretly love', 'My first job', 'A skill nobody here knows I have', 'The best trip I’ve ever taken',
  'A film I can watch again and again', 'Something I was obsessed with as a child', 'My most-used emoji, and why',
  'A song that always gets me dancing', 'The weirdest thing I’ve eaten', 'A place I’d love to visit',
  'My go-to karaoke song', 'Something I’m surprisingly bad at', 'The best advice I’ve been given',
  'A hobby I picked up and dropped', 'My dream job as a ten-year-old', 'Something that always makes me laugh',
  'A small thing that makes my day', 'The app I open the most', 'My guilty-pleasure TV show',
  'A famous person I’ve met, or nearly met', 'The best gift I’ve ever had', 'A word I always spell wrong',
  'My favourite way to spend a Sunday', 'A strange talent I have', 'The last thing that made me proud',
  'A smell that takes me back', 'My most useless fact', 'A rule I always break', 'Something I collect, or used to',
  'The worst haircut I’ve ever had',
];

export function start(ids, opts) {
  const own = lines(opts.custom, 140), pool = [...own, ...shuffle(PROMPTS)];
  const same = pool.slice(0, ASK), mixed = opts.prompts === 'mixed';
  // Mixed: shuffle the deck and the seating, so nobody can tell from the host's list or the join order who got which question.
  const deck = shuffle(Array.from({ length: ids.length * ASK }, (_, k) => pool[k % pool.length]));
  const prompts = Object.fromEntries(shuffle(ids).map((id, i) => [id, mixed ? deck.slice(i * ASK, i * ASK + ASK) : same]));
  return {
    phase: 'answer', n: 1, order: ids, prompts, count: opts.count === 'all' ? 0 : +opts.count || 12,
    answers: {}, queue: [], cur: null, turn: 0, of: 0, guesses: {}, scores: {}, right: {}, fooled: {},
  };
}
export function act(g, id, d) {
  if (g.phase === 'answer') {
    if (g.answers[id]) fail('Your answers are already in.');
    const given = (Array.isArray(d.answers) ? d.answers : []).slice(0, ASK)
      .map((a, i) => ({ q: g.prompts[id]?.[i], a: typeof a === 'string' ? a.replace(/\s+/g, ' ').trim().slice(0, 140) : '' }))
      .filter((x) => x.q && x.a);
    if (!given.length) fail('Answer at least one question.');
    g.answers[id] = given;
  } else if (g.phase === 'guess') {
    if (g.guesses[id]) fail('Your guess is already in.');
    if (typeof d.who !== 'string' || !g.answers[d.who] || d.who === id) fail('Pick who you think wrote it.');
    // The writer guesses too, so neither their screen nor the "done" list gives them away. It doesn't count.
    g.guesses[id] = id === g.queue[g.cur].by ? { ready: true } : { who: d.who };
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'answer') return ids.filter((i) => !g.answers[i]);
  if (g.phase === 'guess') return ids.filter((i) => !g.guesses[i]);
  return null;
}
/** Everyone who answered comes up once before anyone comes up twice. */
function choose(g, ids) {
  const mine = Object.fromEntries(Object.entries(g.answers).filter(([id]) => ids.includes(id)).map(([id, a]) => [id, shuffle(a)]));
  const out = [];
  for (let r = 0; r < ASK; r++) out.push(...shuffle(Object.keys(mine).filter((id) => mine[id][r])).map((by) => ({ by, ...mine[by][r] })));
  return shuffle(g.count ? out.slice(0, g.count) : out); // fair in who comes up, but the position says nothing
}
function deal(g, ids) {
  g.guesses = {};
  while (++g.cur < g.queue.length && !ids.includes(g.queue[g.cur].by)); // skip writers who left
  g.phase = g.cur < g.queue.length ? 'guess' : 'end';
  if (g.phase === 'guess') g.turn++;
}
export function next(g, ids) {
  if (g.phase === 'answer') {
    if (Object.keys(g.answers).filter((i) => ids.includes(i)).length < 2) fail('You need answers from at least 2 people.');
    g.queue = choose(g, ids); g.of = g.queue.length; g.cur = -1;
    deal(g, ids);
  } else if (g.phase === 'guess') {
    const by = g.queue[g.cur].by;
    for (const [id, x] of Object.entries(g.guesses)) {
      if (id === by) continue;
      if (x.who === by) { bump(g.scores, id, POINTS.right); bump(g.right, id); }
      else { bump(g.scores, by, POINTS.fooled); bump(g.fooled, by); }
    }
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') deal(g, ids);
  g.n++;
}
export function view(g, id, ids, name) {
  if (g.phase === 'answer') return { phase: 'answer', prompts: g.prompts[id] ?? [], done: !!g.answers[id] };
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), reader: award(g.right, name), horse: award(g.fooled, name) };
  const x = g.queue[g.cur], v = { phase: g.phase, turn: g.turn, of: g.of, prompt: x.q, answer: x.a };
  if (g.phase === 'guess') {
    // The same shape for the writer as for everyone else: never says whose it is.
    return { ...v, mine: !!g.guesses[id], suspects: g.order.filter((p) => g.answers[p] && p !== id).map((p) => ({ id: p, name: name(p) })) };
  }
  return {
    ...v, who: name(x.by), you: x.by === id,
    guesses: Object.entries(g.guesses).filter(([p]) => p !== x.by).map(([p, y]) => ({ name: name(p), guess: name(y.who), right: y.who === x.by })),
    board: ranked(g.scores, g.order, name),
    nextLabel: g.queue.slice(g.cur + 1).some((q) => ids.includes(q.by)) ? 'Next answer' : 'Final scores',
  };
}
