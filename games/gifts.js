import { randomInt } from 'node:crypto';
import { fail, shuffle, text, tally } from './util.js';

export const meta = {
  id: 'gifts', name: 'Secret Gift Swap', min: 3, time: '10 min, plus the gifts',
  blurb: 'Suggest gifts in secret, vote for the best, then draw who gives what to whom.',
  rules: [
    'The host sets one budget for everyone.',
    'Everyone suggests up to 3 gifts within the budget. Nobody can see who suggested what.',
    'Vote for up to 3 suggestions. They’re sorted by votes, and the top gifts make the final list, one per player. If there aren’t enough ideas, the most popular ones repeat.',
    'From the final list, privately pick up to 3 gifts you’d like to get, and any you could give. You can add a note for whoever gives to you, like a size or “no chocolate”.',
    'The game matches everyone, fitting as many picks as it can. You see only the gift you’d be giving. Once everyone has answered, if anyone said no, it draws again without saying who. After 3 redraws, only the host can lock it.',
    'Once everyone agrees, the draw locks and you see the name of the person you’re giving to. Only you can see it. Nobody draws themselves.',
    'If the host has the Santa chat on, you can send anonymous messages to the person you’re giving to until the reveal, and they can reply to their Secret Santa. The host can turn it on or off at any time. With only 3 players, you can work out who your Santa is.',
    'After the gifts are handed over, the host can reveal all the pairs.',
  ],
  options: [
    { key: 'budget', label: 'Budget for each gift', text: 40, def: '₹500' },
    { key: 'date', label: 'Swap day (optional)', text: 40, def: '' },
    { key: 'chat', label: 'Anonymous Santa chat', values: [['on', 'On: givers and receivers can message'], ['off', 'Off']], def: 'on' },
  ],
};
const MAX = 3, REDRAWS = 3, CHAT = 30;

export function start(ids, opts) {
  return {
    phase: 'ideas', n: 1, budget: opts.budget || meta.options[0].def, date: opts.date || '',
    ideas: [], handed: {}, votes: {}, picks: {}, pool: [], agreed: {}, match: {}, redraws: 0, chat: {}, chatOn: opts.chat !== 'off',
  };
}
const idList = (v, valid) => {
  const a = Array.isArray(v) ? [...new Set(v)] : [];
  if (a.some((x) => !valid.includes(x))) fail('That gift isn’t on the list.');
  return a.length ? a : fail('Pick at least one.');
};

/**
 * Any arrangement where nobody draws themselves, improved by random swaps. Not one big ring:
 * in a ring the person you give to is never your Santa, which narrows down who is. Pairs that
 * swap with each other are allowed, so your giftee is as likely to be your Santa as anyone.
 */
export function draw(ids, pool, picks) {
  const score = (to, gifts) => ids.reduce((sum, giver, i) => {
    const w = picks[to[i]]?.want.indexOf(gifts[i]) ?? -1;
    return sum + (picks[giver]?.give.includes(gifts[i]) ? 5 : 0) + (w >= 0 ? 5 - w : 0);
  }, 0);
  const selfFree = (to) => to.every((x, i) => x !== ids[i]);
  let best = null;
  for (let r = 0; r < 12; r++) {
    let to; do to = shuffle(ids); while (!selfFree(to));
    const gifts = shuffle(pool);
    let s = score(to, gifts);
    for (let k = 0; k < 400; k++) {
      const a = k % 2 ? to : gifts, i = randomInt(a.length), j = randomInt(a.length);
      [a[i], a[j]] = [a[j], a[i]];
      const t = a === to && (a[i] === ids[i] || a[j] === ids[j]) ? -1 : score(to, gifts);
      if (t >= s) s = t; else [a[i], a[j]] = [a[j], a[i]];
    }
    if (!best || s > best.s) best = { s, to, gifts };
  }
  return Object.fromEntries(ids.map((id, i) => [id, { to: best.to[i], gift: best.gifts[i] }]));
}
function redraw(g, ids) {
  // The list was sized when voting closed; refit it to whoever is still here.
  g.match = draw(ids, ids.map((_, i) => g.pool[i % g.pool.length]), g.picks);
  g.drawnFor = [...ids];
  g.agreed = {}; // id -> true (yes) or false (asked for a new draw)
}

export function act(g, id, d, ids) {
  if (g.phase === 'ideas') {
    if (g.handed[id]) fail('You’ve already handed in your ideas.');
    const list = (Array.isArray(d.ideas) ? d.ideas : []).slice(0, MAX).filter((x) => typeof x === 'string' && x.trim()).map((x) => text(x, 80));
    if (!list.length) fail('Suggest at least one gift.');
    for (const label of list) if (!g.ideas.some((x) => x.label.toLowerCase() === label.toLowerCase())) g.ideas.push({ id: 0, label });
    g.handed[id] = true;
  } else if (g.phase === 'vote') {
    const v = idList(d.gifts, g.ideas.map((x) => x.id));
    if (v.length > MAX) fail('You can vote for up to 3 gifts.');
    g.votes[id] = v;
  } else if (g.phase === 'pick') {
    const want = idList(d.want, g.pool), give = idList(d.give, g.pool);
    if (want.length > MAX) fail('You can ask for up to 3 gifts.');
    const note = typeof d.note === 'string' ? d.note.replace(/\s+/g, ' ').trim().slice(0, 140) : '';
    g.picks[id] = { want, give, note };
  } else if (g.phase === 'agree') {
    // Answers are only acted on once everyone has answered, so the waiting list shows who has
    // answered and never who said no.
    if (id in g.agreed) fail('You’ve already answered.');
    if (d.ok !== true && g.redraws >= REDRAWS) fail('That’s the last draw. The host decides now.');
    g.agreed[id] = d.ok === true;
    if (ids.every((i) => i in g.agreed) && ids.some((i) => !g.agreed[i])) { g.redraws++; g.n++; redraw(g, ids); }
  } else if (g.phase === 'done') {
    if (!chatOn(g)) fail('The host has turned the chat off.');
    // Anonymous notes between a giver and the person they give to; one thread per pair.
    const giver = d.to === 'giftee' ? id : d.to === 'santa' ? santaOf(g, id) : null;
    if (!giver || !g.match[giver]) fail('There’s nobody to send that to.');
    const thread = (g.chat[giver] ||= []);
    if (thread.length >= CHAT) fail('This conversation is full.');
    thread.push({ santa: giver === id, text: text(d.say, 200, 'a message') });
  } else fail('The draw is locked.');
}
// Games saved before the setting existed have the chat on.
const chatOn = (g) => g.chatOn !== false;
/** Host switches that can change mid-game. Messages are kept while the chat is off. */
export function flip(g, key) {
  if (key !== 'chat') fail('Unknown setting.');
  g.chatOn = !chatOn(g);
}
const santaOf = (g, id) => Object.keys(g.match).find((k) => g.match[k].to === id);
export function waiting(g, ids) {
  if (g.phase === 'agree') return ids.filter((i) => !(i in g.agreed));
  const key = { ideas: 'handed', vote: 'votes', pick: 'picks' }[g.phase];
  return key ? ids.filter((i) => !g[key][i]) : null;
}
/** Someone left: an unlocked draw that includes them has to be done again. */
export function left(g, ids) {
  if (g.phase === 'agree' && g.drawnFor.some((id) => !ids.includes(id))) { g.n++; redraw(g, ids); }
}
export function next(g, ids) {
  if (g.phase === 'ideas') {
    if (!g.ideas.length) fail('You need at least one gift idea first.');
    // Shuffled and renumbered, so the order says nothing about who suggested what.
    g.ideas = shuffle(g.ideas).map((x, i) => ({ id: i + 1, label: x.label }));
    g.phase = 'vote';
  } else if (g.phase === 'vote') {
    const t = tally(Object.values(g.votes).flat());
    g.ideas = shuffle(g.ideas).map((x) => ({ ...x, votes: t[x.id] || 0 })).sort((a, b) => b.votes - a.votes);
    g.pool = g.ideas.slice(0, ids.length).map((x) => x.id);
    g.phase = 'pick';
  } else if (g.phase === 'pick') { redraw(g, ids); g.phase = 'agree'; }
  else if (g.phase === 'agree') g.phase = 'done';
  else if (g.phase === 'done') g.phase = 'end';
  g.n++;
}
export function view(g, id, ids, name) {
  const label = (i) => g.ideas.find((x) => x.id === i)?.label ?? '';
  const m = g.match[id], v = { phase: g.phase, budget: g.budget, date: g.date, chatOn: chatOn(g) };
  if (g.phase !== 'end') v.switches = [{ key: 'chat', on: chatOn(g), label: 'Santa chat' }];
  if (g.phase === 'ideas') v.done = !!g.handed[id];
  if (g.phase === 'vote') { v.done = !!g.votes[id]; v.gifts = g.ideas; }
  if (g.phase === 'pick') { v.done = !!g.picks[id]; v.gifts = g.pool.map((i) => g.ideas.find((x) => x.id === i)); }
  if (g.phase === 'agree') { v.done = id in g.agreed; v.saidNo = g.agreed[id] === false; v.gift = m ? label(m.gift) : ''; v.redraws = g.redraws; v.canRedraw = g.redraws < REDRAWS; }
  if (g.phase === 'done') {
    const s = santaOf(g, id), mine = (giver) => (g.chat[giver] || []).map((x) => ({ me: x.santa === (giver === id), text: x.text }));
    if (m) Object.assign(v, { gift: label(m.gift), to: name(m.to), note: g.picks[m.to]?.note || '' });
    if (m && chatOn(g)) v.toThem = mine(id);
    if (s && chatOn(g)) v.fromSanta = mine(s);
    v.few = Object.keys(g.match).length < 4; // with 3 players, everyone can work out their Santa
    v.nextLabel = 'Reveal all the pairs';
    v.confirm = 'Show everyone who gave to whom? Only do this after the gifts are handed over.';
  }
  if (g.phase === 'end') v.pairs = Object.entries(g.match).map(([from, x]) => ({ from: name(from), to: name(x.to), gift: label(x.gift) }));
  return v;
}
