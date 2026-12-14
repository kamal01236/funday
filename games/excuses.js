import { bump, fail, ranked, shuffle, tally, text } from './util.js';
import { TIMER } from './timer.js';

const AWARDS = ['Most believable', 'Most creative', 'Most likely to backfire'];
export const meta = {
  id: 'excuses', name: 'The Excuse Awards', min: 3, time: '3 min per round',
  blurb: 'One awkward situation, everyone’s best excuse, three awards.',
  rules: [
    'Each round gives everyone the same awkward situation.',
    'With wild cards on, each round also has a rule your excuse must follow, like “blame an animal” or “10 words at most”.',
    'Write your best excuse. Excuses stay anonymous during the vote.',
    'Vote for each of the three awards. You can’t vote for your own excuse.',
    'Each vote is worth 1 point to whoever wrote the excuse.',
    'The host reveals the awards one at a time. Whoever wins one is named; if it’s a tie, they share it.',
    'Most points at the end is the Excuse Champion. The host can add situations from your own team, and those come up first.',
  ],
  options: [
    { key: 'rounds', label: 'Rounds', values: [['1', '1 round'], ['2', '2 rounds'], ['3', '3 rounds'], ['5', '5 rounds']], def: '3' },
    { key: 'cards', label: 'Wild cards', values: [['on', 'On: a rule for each round'], ['off', 'Off']], def: 'on' },
    TIMER,
    { key: 'awards', label: 'The three awards, separated by commas', text: 120, def: AWARDS.join(', ') },
    { key: 'custom', label: 'Your own situations, one per line (optional)', text: 1000, long: true, def: '' },
  ],
  timed: { write: 1, vote: 1 },
};
const SITUATIONS = [
  'You joined the 9 am call at 9:40, and you were the one presenting.',
  'You’re on sick leave. Your manager has seen your beach photo.',
  'You pushed straight to main on a Friday evening.',
  'You replied all with a message meant for one person.',
  'You shared your screen, and it wasn’t the slides.',
  'Your task has been “almost done” for three weeks.',
  'You ate a lunch from the fridge that had someone else’s name on it.',
  'You fell asleep, on camera, in the client demo.',
  'You forgot to buy the farewell gift after collecting everyone’s money for it.',
  'You missed the team outing you organised.',
  'Your timesheet says 8 hours. Your laptop says 45 minutes.',
  'You called the client by the wrong name. For the whole project.',
  'You gave a ten-minute speech on mute and didn’t notice.',
  'You deleted the production database. The small one. Probably.',
];
/** Wild cards. `words` and `starts` are checked; the rest are up to the voters. */
export const CARDS = [
  { text: 'Blame an animal.' },
  { text: 'Use 10 words at most.', words: 10 },
  { text: 'Start with “Technically…”', starts: 'technically' },
  { text: 'Blame a family member.' },
  { text: 'Make it sound like a news headline.' },
  { text: 'Include a conspiracy theory.' },
  { text: 'Blame the weather.' },
  { text: 'Make it rhyme.' },
  { text: 'Mention a famous person.' },
  { text: 'Use 6 words at most.', words: 6 },
  { text: 'Blame a piece of technology by name.' },
  { text: 'Make yourself the hero of the story.' },
];
const words = (s) => s.split(/\s+/).filter(Boolean).length;

export function start(ids, opts) {
  const own = (opts.custom || '').split('\n').map((s) => s.trim().slice(0, 200)).filter(Boolean);
  const named = (opts.awards || '').split(',').map((s) => s.trim().slice(0, 40)); // a blank keeps that award's usual name
  const rounds = +opts.rounds;
  return {
    phase: 'write', n: 1, round: 0, rounds, order: ids, situations: [...own, ...shuffle(SITUATIONS)].slice(0, rounds),
    cards: opts.cards === 'off' ? [] : shuffle(CARDS).slice(0, rounds),
    awards: AWARDS.map((a, i) => named[i] || a), shown: 0,
    excuses: {}, ballot: [], votes: {}, winners: [], scores: {}, trophies: {},
  };
}
export function act(g, id, d) {
  if (g.phase === 'write') {
    if (g.excuses[id]) fail('Your excuse is already in.');
    const t = text(d.text, 280, 'your excuse'), card = g.cards[g.round];
    if (card?.words && words(t) > card.words) fail(`The wild card says ${card.words} words at most. That’s ${words(t)}.`);
    if (card?.starts && !t.toLowerCase().replace(/^[^a-z]+/, '').startsWith(card.starts)) fail('The wild card says to start with “Technically…”.');
    g.excuses[id] = t;
  } else if (g.phase === 'vote') {
    const v = Array.isArray(d.votes) ? d.votes : [];
    if (v.length !== g.awards.length || v.some((i) => !Number.isInteger(i) || !g.ballot[i])) fail('Vote for all three awards.');
    if (v.some((i) => g.ballot[i].by === id)) fail('You can’t vote for your own excuse.');
    g.votes[id] = v;
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'write') return ids.filter((i) => !g.excuses[i]);
  if (g.phase === 'vote') return ids.filter((i) => !g.votes[i]);
  return null;
}
export function next(g) {
  if (g.phase === 'write') {
    if (Object.keys(g.excuses).length < 2) fail('You need at least 2 excuses before voting.');
    g.ballot = shuffle(Object.entries(g.excuses)).map(([by, t]) => ({ by, text: t }));
    g.phase = 'vote';
  } else if (g.phase === 'vote') {
    const all = Object.values(g.votes);
    for (const i of all.flat()) bump(g.scores, g.ballot[i].by);
    g.winners = g.awards.map((_, a) => {
      const t = tally(all.map((v) => v[a])), top = Math.max(0, ...Object.values(t));
      return top ? Object.keys(t).filter((k) => t[k] === top).map((k) => ({ ...g.ballot[k], votes: top })) : [];
    });
    g.winners.forEach((ws, a) => ws.forEach((w) => bump((g.trophies[w.by] ||= {}), g.awards[a])));
    g.phase = 'result'; g.shown = 1;
  } else if (g.phase === 'result') {
    if (g.shown < g.awards.length) g.shown++;
    else if (++g.round >= g.rounds) g.phase = 'end';
    else Object.assign(g, { excuses: {}, ballot: [], votes: {}, winners: [], shown: 0, phase: 'write' });
  }
  g.n++;
}
export function view(g, id, ids, name) {
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name).map((r) => ({ ...r, trophies: g.trophies[r.id] || {} })) };
  const v = { phase: g.phase, round: g.round + 1, rounds: g.rounds, situation: g.situations[g.round], card: g.cards[g.round]?.text ?? '' };
  if (g.phase === 'write') v.done = !!g.excuses[id];
  if (g.phase === 'vote') Object.assign(v, { done: !!g.votes[id], awards: g.awards, excuses: g.ballot.map((e, i) => ({ i, text: e.text, yours: e.by === id })) });
  if (g.phase === 'result') {
    const all = g.shown >= g.awards.length;
    Object.assign(v, {
      of: g.awards.length,
      awards: g.awards.slice(0, g.shown).map((label, a) => ({ label, winners: g.winners[a].map((w) => ({ name: name(w.by), text: w.text, votes: w.votes })) })),
      board: all ? ranked(g.scores, g.order, name) : null,
      nextLabel: !all ? 'Next award' : g.round + 1 < g.rounds ? 'Next situation' : 'Final scores',
    });
  }
  return v;
}
