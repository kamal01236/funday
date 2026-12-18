import { bump, fail, ranked, shuffle } from './util.js';
import { TIMER } from './timer.js';

export const MAX = 90; // seconds per clip
const THEMES = {
  any: 'Anything you love: a song, a joke, a film scene, a great line',
  song: 'The song you’ve had on repeat',
  scene: 'Your favourite film or TV scene',
  funny: 'The clip that always makes you laugh',
};
export const VIBES = { love: '🔥 Loved it', lol: '😂 Made me laugh', wow: '🤯 Didn’t see that coming', meh: '😴 Not for me' };

export const meta = {
  id: 'clips', name: 'Clip Club', min: 3, time: '2 min per clip',
  blurb: 'Everyone brings a YouTube clip. It plays on every screen. Whose is it?',
  rules: [
    'Everyone secretly picks a YouTube clip and sets a start and end time, up to 90 seconds.',
    'Add a line on why it’s great. It stays hidden until the reveal.',
    'Clips play one at a time on everyone’s screen, in a random order, without saying whose it is.',
    'Guess whose clip it is and say how it made you feel. When your own clip plays, fill it in anyway so nobody can tell. It doesn’t count.',
    'The host reveals the owner, who gets a moment to defend their pick.',
    'A right guess is 2 points. The owner gets 1 point for every “Loved it”.',
    'Keep track: the last clip is easier to guess than the first.',
    'At the end there are awards for the crowd favourite and the best mind reader.',
  ],
  options: [
    { key: 'theme', label: 'What to bring', values: Object.entries(THEMES), def: 'any' },
    TIMER,
  ],
  timed: { pick: 3 },
};
const POINTS = { right: 2, love: 1 };

/** The 11-character video id from a YouTube link, or a bare id. */
export function videoId(url) {
  const s = typeof url === 'string' ? url.trim() : '';
  if (/^[\w-]{11}$/.test(s)) return s;
  let u;
  try { u = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`); } catch { return null; }
  const host = u.hostname.replace(/^(www|m|music)\./, '');
  let id = null;
  if (host === 'youtu.be') id = u.pathname.slice(1, 12);
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    id = u.searchParams.get('v') ?? u.pathname.match(/^\/(?:embed|shorts|live|v)\/([\w-]{11})/)?.[1] ?? null;
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}
/** Seconds from "83", "1:23" or "1:02:03". */
export function seconds(v) {
  const s = String(v ?? '').trim();
  if (!/^\d{1,5}(:\d{1,2}){0,2}$/.test(s)) return null;
  return s.split(':').reduce((t, x) => t * 60 + +x, 0);
}

export const start = (ids, opts) => ({
  phase: 'pick', n: 1, theme: THEMES[opts.theme] ? opts.theme : 'any', order: ids,
  clips: {}, queue: [], cur: null, turn: 0, guesses: {}, scores: {}, loves: {}, right: {},
});

export function act(g, id, d) {
  if (g.phase === 'pick') {
    if (g.clips[id]) fail('Your clip is already in.');
    const vid = videoId(d.url);
    if (!vid) fail('That doesn’t look like a YouTube link. Copy it from the Share button on YouTube.');
    const from = seconds(d.from), to = seconds(d.to);
    if (from === null || to === null) fail('Write the times like 1:05 or 65.');
    if (to <= from) fail('The end time has to be after the start time.');
    if (to - from > MAX) fail(`Keep it to ${MAX} seconds. That’s ${to - from}.`);
    const why = typeof d.why === 'string' ? d.why.replace(/\s+/g, ' ').trim().slice(0, 140) : '';
    g.clips[id] = { vid, from, to, why };
  } else if (g.phase === 'play') {
    if (g.guesses[id]) fail('Your guess is already in.');
    if (typeof d.who !== 'string' || !Object.hasOwn(g.clips, d.who)) fail('Pick whose clip you think it is.');
    if (d.who === id) fail('You know it’s not yours.');
    if (!Object.hasOwn(VIBES, d.vibe)) fail('Say how it made you feel.');
    // the owner fills in the same form and is waited on like everyone else, so neither their screen nor the "done" list gives them away; their answer doesn't count
    g.guesses[id] = id === g.cur ? { ready: true } : { who: d.who, vibe: d.vibe };
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'pick') return ids.filter((i) => !g.clips[i]);
  if (g.phase === 'play') return ids.filter((i) => !g.guesses[i]);
  return null;
}
function deal(g, ids) {
  g.queue = g.queue.filter((i) => ids.includes(i));
  g.cur = g.queue.shift() ?? null;
  g.guesses = {};
  if (!g.cur) { g.phase = 'end'; return; }
  g.turn++; g.phase = 'play';
}
export function next(g, ids) {
  if (g.phase === 'pick') {
    if (Object.keys(g.clips).length < 2) fail('You need at least 2 clips to play.');
    g.queue = shuffle(ids.filter((i) => g.clips[i]));
    deal(g, ids);
  } else if (g.phase === 'play') {
    for (const [id, x] of Object.entries(g.guesses)) {
      if (id === g.cur) continue;
      if (x.who === g.cur) { bump(g.scores, id, POINTS.right); bump(g.right, id); }
      if (x.vibe === 'love') { bump(g.scores, g.cur, POINTS.love); bump(g.loves, g.cur); }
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
  if (g.phase === 'pick') return { phase: 'pick', theme: THEMES[g.theme], max: MAX, done: !!g.clips[id] };
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), favourite: award(g.loves, name), reader: award(g.right, name) };
  const c = g.clips[g.cur];
  const v = {
    phase: g.phase, turn: g.turn, of: g.turn + g.queue.length, clip: { vid: c.vid, from: c.from, to: c.to },
    you: g.cur === id, mine: g.guesses[id] ?? null, vibes: Object.entries(VIBES),
  };
  if (g.phase === 'play') {
    // everyone who brought a clip, except you: never says whose this one is
    v.suspects = g.order.filter((p) => g.clips[p] && p !== id).map((p) => ({ id: p, name: name(p) }));
    return v;
  }
  const tally = (k) => Object.entries(g.guesses).filter(([p, x]) => p !== g.cur && x.vibe === k).map(([p]) => name(p));
  Object.assign(v, {
    who: name(g.cur), why: c.why,
    guesses: Object.entries(g.guesses).filter(([p]) => p !== g.cur).map(([p, x]) => ({ name: name(p), guess: name(x.who), right: x.who === g.cur })),
    reactions: Object.keys(VIBES).map((k) => ({ label: VIBES[k], names: tally(k) })).filter((r) => r.names.length),
    board: ranked(g.scores, g.order, name),
    nextLabel: g.queue.some((i) => ids.includes(i)) ? 'Next clip' : 'Final scores',
  });
  return v;
}
