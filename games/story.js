import { bump, fail, ranked, shuffle, text, tally } from './util.js';
import { TIMER } from './timer.js';

export const meta = {
  id: 'story', name: 'Story Gone Wrong', min: 3, time: '10–15 min',
  blurb: 'Write a line, pass it on. Nobody sees more than the last sentence.',
  rules: [
    'Everyone starts a different story from a given opening line.',
    'Each turn the stories pass to the next person, who sees only the line just before theirs.',
    'From the second turn on, you also get a twist that your line has to include.',
    'On the last turn, finish the story.',
    'The host reveals the stories one line at a time. Read them out loud.',
    'Vote for the best story (not the one you started) and the best single line (not one of yours).',
    'Each vote for a story is 1 point to everyone who wrote in it. Each vote for a line is 2 points to its writer.',
  ],
  options: [
    { key: 'turns', label: 'Lines per story', values: [['3', '3 lines'], ['4', '4 lines'], ['5', '5 lines'], ['6', '6 lines']], def: '4' },
    TIMER,
  ],
  timed: { write: 1, vote: 1 },
};
const OPENERS = [
  'The Monday stand-up was going fine until the CEO joined by accident.',
  'Nobody knew who had ordered four hundred samosas to the office.',
  'The new intern had a secret, and it was in the server room.',
  'At 5:59 pm on Friday, someone clicked “Deploy to production”.',
  'The office lift stopped between floors, and then it started talking.',
  'Priority one: the coffee machine had resigned.',
  'The team outing bus took one wrong turn and never really came back.',
  'It was only when the client laughed that we knew something was wrong.',
  'Someone had replied all. Someone had replied all to everyone on Earth.',
  'The office plant had been watching us for years.',
  'HR called an urgent meeting titled “The Goat”.',
  'We found a door on the third floor that wasn’t there yesterday.',
];
const TWISTS = [
  'a very angry pigeon', 'someone’s mother-in-law', 'the wrong Wi-Fi password', 'a wedding band', 'a single left shoe',
  'an unmuted microphone', 'a suspicious biryani', 'time travel', 'a karaoke machine', 'a cricket commentator', 'a secret twin',
  'the annual appraisal', 'a runaway office chair', 'a fortune teller', 'a goat in a tie', 'an expired visa', 'a dramatic slow clap',
  'a printer that knows too much', 'one hundred balloons', 'a password on a sticky note', 'sudden rain indoors', 'a fake moustache',
];
const BLANK = '…and then, for reasons nobody can explain, nothing happened.';

export function start(ids, opts) {
  const order = shuffle(ids), openers = shuffle(OPENERS);
  return {
    phase: 'write', n: 1, turn: 0, turns: Math.min(+opts.turns, ids.length), order, twists: {}, now: {},
    votes: {}, lineVotes: {}, show: 0, shown: 1, scores: {},
    sheets: order.map((by, i) => ({ by, opener: openers[i % openers.length], lines: [] })),
    plan: plan(order.length, Math.min(+opts.turns, ids.length)),
  };
}
/**
 * plan[turn][seat] = the sheet that seat writes on. Turn 0 is your own story; after that each
 * turn is a random matching that never gives anyone a sheet twice. A fixed rotation would let
 * readers group lines by author from where they sit in the stories.
 */
export function plan(n, turns) {
  const rows = [[...Array(n).keys()]], used = rows[0].map((s) => new Set([s]));
  for (let t = 1; t < turns; t++) {
    const owner = Array(n).fill(-1);
    const tryFit = (seat, seen) => {
      for (const sheet of shuffle([...Array(n).keys()])) {
        if (used[seat].has(sheet) || seen.has(sheet)) continue;
        seen.add(sheet);
        if (owner[sheet] < 0 || tryFit(owner[sheet], seen)) { owner[sheet] = seat; return true; }
      }
      return false;
    };
    for (const seat of shuffle([...Array(n).keys()])) tryFit(seat, new Set());
    const row = Array(n);
    owner.forEach((seat, sheet) => { row[seat] = sheet; used[seat].add(sheet); });
    rows.push(row);
  }
  return rows;
}
// Games saved before the plan existed keep the old rotation.
const sheetFor = (g, id) => g.plan ? g.plan[g.turn][g.order.indexOf(id)] : (g.order.indexOf(id) + g.turn) % g.order.length;
const dealTwists = (g) => {
  const deck = shuffle(TWISTS);
  g.twists = Object.fromEntries(g.order.map((id, i) => [id, deck[i % deck.length]]));
};
/** Lines this player may vote for: written by someone else. */
const votable = (g, id, s, l) => { const by = g.sheets[s]?.lines[l]?.by; return !!by && by !== id; };

export function act(g, id, d) {
  if (g.phase === 'write') {
    if (g.now[id]) fail('You’ve already handed in this line.');
    g.now[id] = text(d.text, 280, 'your line');
  } else if (g.phase === 'vote') {
    const s = Number.isInteger(d.story) && g.sheets[d.story];
    if (!s) fail('Pick a story.');
    if (s.by === id) fail('You can’t vote for the story you started.');
    const [ls, ll] = Array.isArray(d.line) ? d.line : [];
    const any = g.sheets.some((x, i) => x.lines.some((_, l) => votable(g, id, i, l)));
    if (any && !votable(g, id, ls, ll)) fail('Pick the best line too, one you didn’t write.');
    g.votes[id] = d.story;
    g.lineVotes[id] = any ? [ls, ll] : null;
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'write') return ids.filter((i) => !g.now[i]);
  if (g.phase === 'vote') return ids.filter((i) => g.votes[i] === undefined);
  return null;
}
function score(g) {
  for (const s of Object.values(g.votes)) for (const by of new Set(g.sheets[s].lines.map((l) => l.by).filter(Boolean))) bump(g.scores, by);
  for (const v of Object.values(g.lineVotes)) if (v) bump(g.scores, g.sheets[v[0]].lines[v[1]].by, 2);
}
export function next(g) {
  g.n++;
  if (g.phase === 'write') {
    for (const id of g.order) {
      g.sheets[sheetFor(g, id)].lines.push(g.now[id] ? { by: id, text: g.now[id] } : { by: null, text: BLANK });
    }
    g.now = {};
    if (++g.turn < g.turns) dealTwists(g); else g.phase = 'read';
  } else if (g.phase === 'read') {
    // One line at a time, then on to the next story.
    if (g.shown <= g.sheets[g.show].lines.length) g.shown++;
    else if (++g.show < g.sheets.length) g.shown = 1;
    else g.phase = 'vote';
  } else if (g.phase === 'vote') { score(g); g.phase = 'end'; }
}
export function view(g, id, ids, name) {
  const body = (s) => [s.opener, ...s.lines.map((l) => l.text)];
  if (g.phase === 'write') {
    const s = g.order.includes(id) ? g.sheets[sheetFor(g, id)] : null;
    return { phase: 'write', turn: g.turn + 1, turns: g.turns, prev: s ? s.lines.at(-1)?.text ?? s.opener : '', twist: g.twists[id] || '', done: !!g.now[id] };
  }
  if (g.phase === 'read') {
    const s = g.sheets[g.show], all = g.shown > s.lines.length, last = g.show + 1 >= g.sheets.length;
    return { phase: 'read', at: g.show + 1, of: g.sheets.length, lines: body(s).slice(0, g.shown), left: s.lines.length + 1 - g.shown,
      nextLabel: !all ? 'Reveal the next line' : last ? 'Start the vote' : 'Next story' };
  }
  if (g.phase === 'vote') {
    return {
      phase: 'vote', mine: g.votes[id] ?? null, mineLine: g.lineVotes[id] ?? null,
      stories: g.sheets.map((s, i) => ({ i, yours: s.by === id, opener: s.opener, lines: s.lines.map((l, k) => ({ k, text: l.text, ok: votable(g, id, i, k) })) })),
    };
  }
  const t = tally(Object.values(g.votes));
  const lt = tally(Object.values(g.lineVotes).filter(Boolean).map((v) => v.join('.')));
  const stories = g.sheets.map((s, i) => ({
    opener: s.opener, votes: t[i] || 0,
    lines: s.lines.map((l, k) => ({ text: l.text, by: l.by ? name(l.by) : '', votes: lt[`${i}.${k}`] || 0 })),
  })).sort((a, b) => b.votes - a.votes);
  const top = Math.max(0, ...Object.values(lt));
  const best = top ? Object.keys(lt).filter((k) => lt[k] === top).map((k) => { const [s, l] = k.split('.'); const x = g.sheets[s].lines[l]; return { text: x.text, by: name(x.by), votes: top }; }) : [];
  return { phase: 'end', stories, best, board: ranked(g.scores, g.order, name) };
}
