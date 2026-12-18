import { bump, fail, ranked, shuffle, text } from './util.js';
import { plan } from './story.js';

export const GRID = 200, MAX_POINTS = 1000, MAX_STROKES = 200, COLOURS = 4;
export const meta = {
  id: 'sketch', name: 'Draw It On', min: 4, time: '10–15 min',
  blurb: 'Write a phrase, draw the phrase, describe the drawing… and watch it drift.',
  rules: [
    'Everyone starts a chain by writing a phrase, or taking the one suggested.',
    'Chains pass on. Each turn you either draw the phrase in front of you, or describe the drawing in front of you.',
    'You only ever see the step just before yours. Nobody knows who did what until the end.',
    'The host shows each chain one step at a time. Once a chain is fully shown, give a star to your favourite step in it, not one of yours.',
    'Each star is 2 points to whoever drew or wrote that step.',
    'At the end there are awards for the artist of the day and the chain of the day.',
  ],
  options: [
    { key: 'steps', label: 'Steps per chain', values: [['4', '4 steps'], ['6', '6 steps'], ['8', '8 steps']], def: '6' },
    { key: 'timer', label: 'Time to draw', values: [['60', '1 minute'], ['90', '1½ minutes'], ['120', '2 minutes'], ['0', 'No timer']], def: '60' },
  ],
  timed: { start: 1, draw: 1, describe: 0.5 },
};
const STAR = 2, SKIPPED_TEXT = 'No idea, honestly.';
export const PHRASES = [
  'A meeting that should have been an email', 'The printer is on fire again', 'Coffee saves the day', 'Working from the beach',
  'A cat walks across the keyboard', 'Dancing at the office party', 'The lift is stuck', 'Monday morning traffic',
  'A rocket made of sticky notes', 'The Wi-Fi goes down', 'Lunch in the rain', 'A robot takes over the stand-up',
  'The boss on a skateboard', 'An alien joins the video call', 'A plant that needs a holiday', 'Fixing a bug at midnight',
  'Running late for the train', 'A birthday cake with too many candles', 'The fridge is empty', 'Building a sandcastle',
  'A dragon guarding the stationery cupboard', 'Pizza delivery to the wrong floor', 'A very long queue for coffee',
  'Juggling five deadlines', 'The team photo goes wrong', 'A penguin at a job interview', 'Sleeping at your desk',
  'Climbing the mountain of emails', 'The laptop battery dies', 'Sunday afternoon nap', 'Football in the car park',
  'A ghost in the meeting room', 'Superhero to the rescue', 'Lost in the new office', 'Celebrating a launch',
  'Hiding from a phone call', 'A snowman on holiday', 'Cooking a disaster', 'Walking the dog in a storm', 'A surprise farewell',
];
/** A drawing: strokes of [colour, x0, y0, x1, y1, …] on a GRID × GRID square. */
export function strokes(v) {
  if (!Array.isArray(v) || !v.length) fail('Draw something first.');
  if (v.length > MAX_STROKES) fail('That drawing has too many lines. Try a simpler one.');
  let points = 0;
  return v.map((s) => {
    if (!Array.isArray(s) || s.length < 3 || s.length % 2 === 0 || !s.every(Number.isInteger)) fail('That drawing didn’t come through. Try again.');
    if (s[0] < 0 || s[0] >= COLOURS || s.slice(1).some((x) => x < 0 || x >= GRID)) fail('That drawing didn’t come through. Try again.');
    if ((points += (s.length - 1) / 2) > MAX_POINTS) fail('That drawing is too detailed. Try fewer lines.');
    return [...s];
  });
}
const kindOf = (t) => (t === 0 ? 'start' : t % 2 ? 'draw' : 'describe');

export function start(ids, opts) {
  const order = shuffle(ids), steps = Math.min(+opts.steps || 6, ids.length), ideas = shuffle(PHRASES);
  return {
    phase: 'start', n: 1, order, steps, turn: 0, plan: plan(order.length, steps),
    ideas: Object.fromEntries(order.map((id, i) => [id, ideas[i % ideas.length]])),
    chains: order.map((by) => ({ by, steps: [] })), now: {}, show: 0, shown: 1, stars: [], scores: {},
  };
}
const chainFor = (g, id) => g.chains[g.plan[g.turn][g.order.indexOf(id)]];
export function act(g, id, d) {
  if (['start', 'draw', 'describe'].includes(g.phase)) {
    if (!g.order.includes(id)) fail('You’ll be in the next game.');
    if (g.now[id]) fail('Yours is already in.');
    g.now[id] = g.phase === 'draw' ? { art: strokes(d.strokes) } : { text: text(d.text, 100, g.phase === 'start' ? 'a phrase' : 'what you see') };
  } else if (g.phase === 'show') {
    const c = g.chains[g.show];
    if (g.shown < c.steps.length) fail('Wait until the whole chain is shown.');
    const k = d.k, step = Number.isInteger(k) && c.steps[k];
    if (!step || !step.by) fail('Pick a step to give your star to.');
    if (step.by === id) fail('You can’t star your own step.');
    (g.stars[g.show] ??= {})[id] = k; // one star per chain; it can be moved
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (['start', 'draw', 'describe'].includes(g.phase)) return ids.filter((i) => g.order.includes(i) && !g.now[i]);
  return null;
}
export function next(g) {
  if (['start', 'draw', 'describe'].includes(g.phase)) {
    for (const id of g.order) {
      const got = g.now[id], kind = kindOf(g.turn);
      const step = got ? { by: id, ...got } : kind === 'start' ? { by: null, text: g.ideas[id] } : kind === 'draw' ? { by: null, art: [] } : { by: null, text: SKIPPED_TEXT };
      chainFor(g, id).steps.push(step);
    }
    g.now = {};
    if (++g.turn < g.steps) g.phase = kindOf(g.turn);
    else Object.assign(g, { phase: 'show', show: 0, shown: 1 });
  } else if (g.phase === 'show') {
    if (g.shown < g.chains[g.show].steps.length) g.shown++;
    else if (++g.show < g.chains.length) g.shown = 1;
    else {
      for (const [s, votes] of g.stars.entries()) for (const k of Object.values(votes ?? {})) bump(g.scores, g.chains[s].steps[k].by, STAR);
      g.phase = 'end';
    }
  }
  g.n++;
}
const starsOn = (g, s) => { const out = {}; for (const k of Object.values(g.stars[s] ?? {})) bump(out, k); return out; };
export function view(g, id, ids, name) {
  if (['start', 'draw', 'describe'].includes(g.phase)) {
    const v = { phase: g.phase, turn: g.turn + 1, turns: g.steps, done: !!g.now[id] };
    if (!g.order.includes(id)) return v;
    if (g.phase === 'start') return { ...v, idea: g.ideas[id] };
    const prev = chainFor(g, id).steps.at(-1); // only the step just before yours, without its author
    return g.phase === 'draw' ? { ...v, prompt: prev.text } : { ...v, art: prev.art };
  }
  if (g.phase === 'show') {
    const c = g.chains[g.show], full = g.shown >= c.steps.length, last = g.show + 1 >= g.chains.length;
    return {
      phase: 'show', at: g.show + 1, of: g.chains.length, left: c.steps.length - g.shown, full,
      steps: c.steps.slice(0, g.shown).map((s, k) => ({ k, text: s.text, art: s.art, yours: s.by === id, skipped: !s.by })),
      star: g.stars[g.show]?.[id] ?? null,
      nextLabel: !full ? 'Show the next step' : last ? 'Final scores' : 'Next chain',
    };
  }
  // The end: authors are out. Send only the winners' drawings, not every chain.
  const art = [];
  g.chains.forEach((c, s) => { const t = starsOn(g, s); c.steps.forEach((x, k) => { if (x.art?.length && t[k]) art.push({ art: x.art, by: name(x.by), stars: t[k] }); }); });
  const topArt = Math.max(0, ...art.map((a) => a.stars));
  const totals = g.chains.map((c, s) => Object.values(starsOn(g, s)).reduce((a, b) => a + b, 0));
  const topChain = Math.max(0, ...totals);
  return {
    phase: 'end', board: ranked(g.scores, g.order, name),
    artists: topArt ? art.filter((a) => a.stars === topArt).slice(0, 3) : [],
    chains: topChain ? g.chains.filter((_, s) => totals[s] === topChain).slice(0, 2).map((c) => ({
      stars: topChain, steps: c.steps.map((x) => ({ text: x.text, art: x.art, by: x.by ? name(x.by) : '' })),
    })) : [],
  };
}
