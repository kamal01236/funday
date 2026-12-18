import { award, bump, close, fail, lines, plain, ranked, shuffle, tally } from './util.js';
import { TIMER } from './timer.js';

export const meta = {
  id: 'odd', name: 'Odd One Out', min: 4, time: '3 min per round',
  blurb: 'Everyone has the same secret word, except one of you. Give a clue, then find the odd one.',
  rules: [
    'Everyone gets a secret word. One player gets a different but close word, like “tea” instead of “coffee”, and may not know it.',
    'Write a one-word clue about your word. Clues are shown together, with names.',
    'Be specific enough to prove you’re in, but vague enough not to give the word away.',
    'Talk it over, then vote for who you think is the odd one out. You can’t vote for yourself.',
    'Catch them: 2 points to everyone who voted for them. They escape: 3 points to them. A tie at the top lets them escape.',
    'In “blank” mode the odd one gets no word and knows it. If caught, they get one guess at the word to steal 3 points.',
    'A different player is odd each round.',
  ],
  options: [
    { key: 'mode', label: 'The odd one…', values: [['close', 'gets a close word and doesn’t know'], ['blank', 'gets no word and knows']], def: 'close' },
    { key: 'rounds', label: 'Rounds', values: [['1', '1 round'], ['2', '2 rounds'], ['3', '3 rounds'], ['5', '5 rounds']], def: '3' },
    { key: 'clues', label: 'Clues before the vote', values: [['1', 'One each'], ['2', 'Two each']], def: '1' },
    TIMER,
    { key: 'custom', label: 'Your own word pairs, one per line, like: coffee / tea (optional)', text: 1000, long: true, def: '', secret: true },
  ],
  timed: { clue: 1, vote: 1, steal: 1 },
};
const POINTS = { caught: 2, escaped: 3, stole: 3 };
export const PAIRS = [
  'coffee / tea', 'Monday / Friday', 'laptop / tablet', 'lift / stairs', 'pizza / burger', 'email / letter',
  'meeting / workshop', 'beach / pool', 'train / bus', 'cat / dog', 'pen / pencil', 'birthday / anniversary',
  'breakfast / brunch', 'football / cricket', 'umbrella / raincoat', 'guitar / violin', 'rice / noodles', 'cake / biscuit',
  'library / bookshop', 'moon / sun', 'river / lake', 'doctor / nurse', 'phone / radio', 'socks / gloves',
  'piano / keyboard', 'tiger / lion', 'chair / sofa', 'tomato / apple', 'snow / rain', 'cinema / theatre',
  'printer / scanner', 'deadline / holiday', 'boss / client', 'office / home', 'password / key', 'calendar / clock',
  'mango / banana', 'airport / station', 'bicycle / scooter', 'popcorn / crisps', 'spoon / fork', 'mountain / hill',
];
const pair = (line) => { const [a, b] = line.split('/').map((s) => s.trim().slice(0, 30)); return a && b && plain(a) !== plain(b) ? [a, b] : null; };

export function start(ids, opts) {
  const rounds = +opts.rounds || 3, own = lines(opts.custom, 80).map(pair).filter(Boolean);
  const words = [...own, ...shuffle(PAIRS).map(pair)].slice(0, rounds).map((p) => shuffle(p)); // either word can be the main one
  const g = {
    phase: 'clue', n: 1, order: shuffle(ids), mode: opts.mode === 'blank' ? 'blank' : 'close', rounds, round: 0,
    clueRounds: opts.clues === '2' ? 2 : 1, cr: 0, words, odds: shuffle(ids), odd: null,
    clues: [], votes: {}, guess: null, result: null, scores: {}, sharp: {}, sly: {},
  };
  deal(g, ids);
  return g;
}
const wordOf = (g, id) => (id === g.odd ? (g.mode === 'blank' ? null : g.words[g.round][1]) : g.words[g.round][0]);
/** Pick the next odd one: everyone gets a turn before anyone has a second. */
function deal(g, ids) {
  const fresh = g.odds.filter((i) => ids.includes(i));
  g.odd = fresh[0] ?? ids[0];
  g.odds = [...g.odds.filter((i) => i !== g.odd), g.odd];
  Object.assign(g, { phase: 'clue', cr: 0, clues: [{}], votes: {}, guess: null, result: null });
}

export function act(g, id, d, ids) {
  if (g.phase === 'clue') {
    if (g.clues[g.cr][id]) fail('Your clue is already in.');
    const w = typeof d.word === 'string' ? d.word.trim() : '';
    if (!/^[\p{L}'’-]{1,20}$/u.test(w)) fail('One word, letters only, up to 20.');
    const mine = wordOf(g, id);
    if (mine && plain(w).includes(plain(mine).replace(/ /g, ''))) fail('That gives your word away. Try another clue.');
    g.clues[g.cr][id] = w;
  } else if (g.phase === 'vote') {
    if (g.votes[id]) fail('Your vote is already in.');
    if (typeof d.who !== 'string' || !ids.includes(d.who)) fail('Pick a player.');
    if (d.who === id) fail('You can’t vote for yourself.');
    g.votes[id] = d.who;
  } else if (g.phase === 'steal') {
    if (id !== g.odd) fail('Only the player who was caught can guess now.');
    g.guess = typeof d.word === 'string' ? d.word.trim().slice(0, 30) : '';
    if (!g.guess) fail('Type your guess.');
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'clue') return ids.filter((i) => !g.clues[g.cr][i]);
  if (g.phase === 'vote') return ids.filter((i) => !g.votes[i]);
  if (g.phase === 'steal') return g.guess === null && ids.includes(g.odd) ? [g.odd] : [];
  return null;
}
function settle(g) {
  const t = tally(Object.values(g.votes)), top = Math.max(0, ...Object.values(t));
  const leaders = Object.keys(t).filter((k) => t[k] === top);
  const caught = top > 0 && leaders.length === 1 && leaders[0] === g.odd;
  if (caught) for (const [v, w] of Object.entries(g.votes)) if (w === g.odd) { bump(g.scores, v, POINTS.caught); bump(g.sharp, v); }
  if (!caught) { bump(g.scores, g.odd, POINTS.escaped); bump(g.sly, g.odd); }
  return { caught, accused: leaders };
}
export function next(g, ids) {
  if (g.phase === 'clue') {
    if (!Object.keys(g.clues[g.cr]).length) fail('Nobody has written a clue yet.');
    g.phase = 'talk';
  } else if (g.phase === 'talk') {
    if (++g.cr < g.clueRounds) { g.clues.push({}); g.phase = 'clue'; } else g.phase = 'vote';
  } else if (g.phase === 'vote') {
    g.result = settle(g);
    g.phase = g.result.caught && g.mode === 'blank' && ids.includes(g.odd) ? 'steal' : 'reveal';
  } else if (g.phase === 'steal') {
    g.result.stole = !!g.guess && close(g.guess, g.words[g.round][0]);
    if (g.result.stole) bump(g.scores, g.odd, POINTS.stole);
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') {
    if (++g.round >= g.rounds) g.phase = 'end'; else deal(g, ids);
  }
  g.n++;
}
/** If the odd one leaves mid-round, the round ends with no winner. */
export function left(g, ids) {
  if (['clue', 'talk', 'vote', 'steal'].includes(g.phase) && !ids.includes(g.odd)) {
    g.result = { caught: false, accused: [], gone: true };
    g.phase = 'reveal'; g.n++;
  }
}
export function view(g, id, ids, name) {
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), sharp: award(g.sharp, name), sly: award(g.sly, name) };
  const v = { phase: g.phase, round: g.round + 1, rounds: g.rounds, mode: g.mode };
  const seated = g.order.includes(id);
  // Your own word only. In close mode the odd one's screen looks exactly like everyone else's.
  if (g.phase !== 'reveal') Object.assign(v, seated ? { word: wordOf(g, id), blank: g.mode === 'blank' && id === g.odd } : { word: null, blank: false });
  const said = g.clues.map((c) => g.order.filter((p) => c[p]).map((p) => ({ name: name(p), word: c[p] })));
  if (g.phase === 'clue') return { ...v, clue: g.cr + 1, clues: g.clueRounds, done: !!g.clues[g.cr][id], said: said.slice(0, g.cr) };
  if (g.phase === 'talk') return { ...v, said, nextLabel: g.cr + 1 < g.clueRounds ? 'Next clue' : 'Vote now' };
  if (g.phase === 'vote') return { ...v, said, mine: g.votes[id] ?? null, players: g.order.filter((p) => ids.includes(p) && p !== id).map((p) => ({ id: p, name: name(p) })) };
  if (g.phase === 'steal') return { ...v, said, caught: name(g.odd), you: id === g.odd, word: id === g.odd ? null : v.word };
  const t = tally(Object.values(g.votes));
  return {
    ...v, said, main: g.words[g.round][0], other: g.mode === 'blank' ? null : g.words[g.round][1], odd: name(g.odd), you: id === g.odd,
    caught: g.result.caught, gone: !!g.result.gone, guess: g.guess, stole: !!g.result.stole,
    votes: g.order.filter((p) => t[p]).map((p) => ({ name: name(p), count: t[p], odd: p === g.odd, voters: g.order.filter((x) => g.votes[x] === p).map(name) })),
    board: ranked(g.scores, g.order, name),
    nextLabel: g.round + 1 < g.rounds ? 'Next round' : 'Final scores',
  };
}
