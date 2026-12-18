import { bump, fail, ranked, shuffle } from './util.js';

export const meta = {
  id: 'quiz', name: 'Host Quiz', min: 3, time: '30 s per question', hostSitsOut: true,
  blurb: 'Your own quiz about your team or company. The host asks, everyone races.',
  rules: [
    'The host writes the questions and runs the quiz. They don’t play.',
    'Each question has a few answers. Pick the right one before the time runs out. You can’t change it.',
    'A right answer is 2 points. The fastest third of right answers get 1 more.',
    'After each question you see the right answer, how many picked each one, and the top 5.',
    'Most points at the end wins.',
  ],
  options: [
    { key: 'questions', label: 'Your questions, one per line: Question? | right answer | wrong answer | wrong answer (up to 3 wrong)', text: 4000, long: true, def: '', secret: true },
    { key: 'timer', label: 'Time for each question', values: [['20', '20 seconds'], ['15', '15 seconds'], ['30', '30 seconds'], ['45', '45 seconds']], def: '20' },
  ],
  timed: { ask: 1 },
};
const POINTS = { right: 2, fast: 1 }, MAX_Q = 30, TOP = 5;

/** Parses the host's questions; fails with the line number of the first that doesn't fit. */
export function parse(textIn) {
  const out = [];
  String(textIn ?? '').split('\n').forEach((raw, k) => {
    const line = raw.trim();
    if (!line) return;
    const [q, right, ...wrong] = line.split('|').map((s) => s.trim().slice(0, 140)).filter(Boolean);
    if (!q || !right || wrong.length < 1 || wrong.length > 3) fail(`Line ${k + 1} of the questions doesn’t fit. Write it like: Question? | right answer | wrong answer`);
    out.push({ q, right, wrong });
  });
  if (!out.length) fail('Write some questions in the settings first, one per line: Question? | right answer | wrong answer');
  if (out.length > MAX_Q) fail(`Up to ${MAX_Q} questions. You have ${out.length}.`);
  return out;
}

export function start(ids, opts) {
  const qs = parse(opts.questions).map(({ q, right, wrong }) => {
    const answers = shuffle([right, ...wrong]);
    return { q, answers, right: answers.indexOf(right) };
  });
  return { phase: 'ask', n: 1, order: ids, qs, at: 0, picks: {}, scores: {}, last: null };
}
export function act(g, id, d) {
  if (g.phase !== 'ask') fail('Nothing to answer right now.');
  if (g.picks[id]) fail('Your answer is locked in.');
  if (!Number.isInteger(d.i) || !g.qs[g.at].answers[d.i]) fail('Pick an answer.');
  g.picks[id] = { i: d.i, t: Date.now() }; // a number, so the state stays plain JSON
}
export const waiting = (g, ids) => (g.phase === 'ask' ? ids.filter((i) => !g.picks[i]) : null);

export function next(g) {
  if (g.phase === 'ask') {
    const q = g.qs[g.at];
    const right = Object.entries(g.picks).filter(([, p]) => p.i === q.right).sort((a, b) => a[1].t - b[1].t).map(([id]) => id);
    const fast = Math.ceil(right.length / 3);
    right.forEach((id, k) => bump(g.scores, id, POINTS.right + (k < fast ? POINTS.fast : 0)));
    g.last = { counts: q.answers.map((_, i) => Object.values(g.picks).filter((p) => p.i === i).length), picks: Object.fromEntries(Object.entries(g.picks).map(([id, p]) => [id, p.i])) };
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') {
    if (++g.at >= g.qs.length) g.phase = 'end';
    else Object.assign(g, { phase: 'ask', picks: {}, last: null });
  }
  g.n++;
}
/** The quizmaster is the host without a seat. Only they see the right answer before the reveal; a player who takes over as host is still seated and sees nothing extra. */
export function view(g, id, ids, name, isHost) {
  const master = !!isHost && !g.order.includes(id);
  const board = ranked(g.scores, g.order, name);
  if (g.phase === 'end') return { phase: 'end', board, master };
  const q = g.qs[g.at], v = { phase: g.phase, at: g.at + 1, of: g.qs.length, q: q.q, answers: q.answers, master };
  if (g.phase === 'ask') return { ...v, mine: g.picks[id]?.i ?? null, ...(master ? { right: q.right } : {}) };
  const me = board.findIndex((r) => r.id === id);
  return {
    ...v, right: q.right, counts: g.last.counts, mine: g.last.picks[id] ?? null,
    top: board.slice(0, TOP), me: me >= TOP ? { place: me + 1, score: board[me].score } : null,
    nextLabel: g.at + 1 < g.qs.length ? 'Next question' : 'Final scores',
  };
}
