import { randomInt } from 'node:crypto';
import { fail, shuffle, text, tally } from './util.js';

export const meta = {
  id: 'gifts', late: true, onePerPlace: true, name: 'Secret Gift Swap', min: 3, time: '10 min, plus the gifts',
  blurb: 'Suggest gifts in secret, vote for the best, then draw who gives what to whom.',
  rules: [
    'The host names the occasion, like Secret Santa, Diwali or a farewell, and sets one budget for everyone.',
    'Everyone suggests up to 5 gifts within the budget. Nobody can see who suggested what.',
    'Then the host checks the list privately: they can fix, remove or add suggestions, and only the final list is shown to everyone for voting.',
    'Everyone must vote. You can vote for as many suggestions as there are people in the swap, which is also how many gifts make the final list, so you can back every gift you’d rank highly. Everyone sees the vote counts live, with the most popular gifts at the top, but never who voted for what. You can change your votes at any time until the draw, and so can anyone who joins late.',
    'When the draw happens, the top gifts at that moment make the final list, one per player. Everyone gets a different gift, so the draw waits until there are at least as many ideas as players. You can keep suggesting gifts while you pick, up to 5 each in all.',
    'Meanwhile, from the gifts, privately pick up to 3 gifts you’d like to get, and up to 3 you could give. You can add a note for whoever gives to you, like a size or “no chocolate”.',
    'The game matches everyone, fitting as many picks as it can. You see only the gift you’d be giving. Once everyone has answered, the host sees how many said no, never who, and decides whether to draw again or lock it. With few players the count can tell the host who said no. Only the host can draw again, as often as needed and even after the lock. A new draw gives everyone a different person where possible, deletes all Santa chat messages, and everyone agrees again.',
    'Once everyone agrees, the draw locks and you see the name of the person you’re giving to. Only you can see it. Nobody draws themselves.',
    'If the host has the Santa chat on, you can send anonymous messages to the person you’re giving to until the reveal, and they can reply to their Secret Santa. The host can turn it on or off at any time. With only 3 players, you can work out who your Santa is.',
    'Latecomers can join until the reveal. Before the draw locks they’re added to it. After it locks they pick their gifts and are slotted in: they give a gift nobody else is giving yet, and one or two givers who haven’t started chatting are given new recipients (their gift stays the same) and are told so. If every giver has already chatted, the newcomer waits and isn’t in this swap.',
    'One person per location: you can’t join the same swap twice from one network.',
    'After the gifts are handed over, the host can reveal the pairs. Only the host sees who gave to whom; everyone else still sees only their own gift.',
    'The room closes a set time after it was made (2 hours unless whoever runs the site changed it), pairs and chat included. Shortly before it closes, everyone is warned and anyone can tap “Keep playing” to add more time.',
  ],
  options: [
    { key: 'occasion', label: 'Occasion', text: 40, def: 'Secret Santa' },
    { key: 'budget', label: 'Budget for each gift', text: 40, def: '₹500' },
    { key: 'date', label: 'Swap day (optional)', text: 40, def: '' },
    { key: 'chat', label: 'Anonymous Santa chat', values: [['on', 'On: givers and receivers can message'], ['off', 'Off']], def: 'on' },
  ],
};
const IDEAS = 5, MAX = 3, CHAT = 30;

export function start(ids, opts) {
  return {
    phase: 'ideas', n: 1, occasion: (opts.occasion || '').trim() || 'Secret Santa', budget: opts.budget || '₹500', date: opts.date || '',
    ideas: [], handed: {}, votes: {}, picks: {}, pool: [], agreed: {}, match: {}, redraws: 0, chat: {}, late: {}, moved: {}, waitlist: {}, chatOn: opts.chat !== 'off',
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
export function draw(ids, pool, picks, prev = {}) {
  // A redraw must change who gives to whom: keeping an old pair costs more than any gift fit gains.
  const score = (to, gifts) => ids.reduce((sum, giver, i) => {
    const w = picks[to[i]]?.want.indexOf(gifts[i]) ?? -1;
    return sum + (picks[giver]?.give.includes(gifts[i]) ? 5 : 0) + (w >= 0 ? 5 - w : 0) - (prev[giver]?.to === to[i] ? 1000 : 0);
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
      // Never accept giving someone themselves. (It once scored -1, which beat the -1000s of a redraw, so a redraw could draw you yourself.)
      const t = a === to && (a[i] === ids[i] || a[j] === ids[j]) ? -Infinity : score(to, gifts);
      if (t >= s) s = t; else [a[i], a[j]] = [a[j], a[i]];
    }
    if (!best || s > best.s) best = { s, to, gifts };
  }
  return Object.fromEntries(ids.map((id, i) => [id, { to: best.to[i], gift: best.gifts[i] }]));
}
/** Live totals only, never who voted for what. Most votes first; ties keep the shuffled order. */
const ranked = (g) => {
  const t = tally(Object.values(g.votes).flat());
  return g.ideas.map((x) => ({ id: x.id, label: x.label, votes: t[x.id] || 0 })).sort((a, b) => b.votes - a.votes);
};
const late = (g) => g.late || {};
/** Up to 5 ideas per person over the whole game; exact duplicates (ignoring case) are merged. */
function addIdeas(g, id, raw) {
  const list = (Array.isArray(raw) ? raw : []).filter((x) => typeof x === 'string' && x.trim()).map((x) => text(x, 80));
  if (!list.length) fail('Suggest at least one gift.');
  const used = (g.count ||= {})[id] || 0;
  if (used + list.length > IDEAS) fail(`You can suggest up to ${IDEAS} gifts${used ? `, and you’ve suggested ${used}` : ''}.`);
  g.count[id] = used + list.length;
  // Ideas get their numbers when voting opens; ones added later get the next free number.
  const next = () => (g.phase === 'ideas' ? 0 : Math.max(0, ...g.ideas.map((x) => x.id)) + 1);
  for (const label of list) if (!g.ideas.some((x) => x.label.toLowerCase() === label.toLowerCase())) g.ideas.push({ id: next(), label });
}
/** Every member gets a different gift: add the most-voted unused idea to the list, preferring one the newcomer could give. */
function extend(g, id) {
  const spare = ranked(g).filter((x) => !g.pool.includes(x.id));
  if (!spare.length) fail('Everyone gets a different gift, and every idea is taken. Suggest a new gift first.');
  const pick = spare.find((x) => g.picks[id]?.give.includes(x.id)) ?? spare[0];
  g.pool.push(pick.id);
  return pick.id;
}
const ready = (g, ids) => ids.filter((i) => !late(g)[i]);
/** Someone joined mid-game. Until voting closes they just play; after that they owe picks first. */
export function joined(g, id) {
  if (g.phase === 'end') return false;
  if (['pick', 'ideas', 'review', 'vote'].includes(g.phase)) return true;
  (g.late ||= {})[id] = true;
  return true;
}
/**
 * Slot a latecomer into a locked draw. Only givers with no chat yet are moved, so no recipient's thread
 * changes. With two such givers A and C, A gives their gift to the newcomer, C gives theirs to A's old
 * recipient, and the newcomer gives C's gift to C's old recipient: neither A nor C can tell the newcomer's pair.
 * Returns false if nobody can be moved; the newcomer then waits.
 */
function splice(g, id) {
  g.moved ||= {}; g.waitlist ||= {};
  const p = g.picks[id];
  const free = shuffle(Object.keys(g.match).filter((a) => !g.chat[a]?.length));
  if (!free.length) return false;
  const gift = extend(g, id); // a gift nobody else is giving
  const fit = (a) => (p.want.includes(g.match[a].gift) ? 1 : 0);
  free.sort((x, y) => fit(y) - fit(x));
  const a = free[0], A = g.match[a];
  const c = free.slice(1).find((x) => x !== A.to); // C takes A's old recipient, so it mustn't be C
  if (c) {
    const C = g.match[c];
    g.match[id] = { to: C.to, gift };
    g.match[c] = { to: A.to, gift: C.gift };
    g.moved[c] = true;
  } else g.match[id] = { to: A.to, gift };
  g.match[a] = { to: id, gift: A.gift };
  g.moved[a] = true;
  return true;
}
function redraw(g, ids) {
  ids = ready(g, ids);
  // The list was sized when voting closed; refit it to whoever is still here (waiting-list people included).
  for (const id of ids) if (g.pool.length < ids.length && ranked(g).some((x) => !g.pool.includes(x.id))) extend(g, id);
  if (g.pool.length < ids.length) fail('Everyone gets a different gift, and every idea is taken. Suggest a new gift first.');
  g.match = draw(ids, g.pool.slice(0, ids.length), g.picks, g.match);
  g.chat = {}; g.moved = {}; g.waitlist = {}; // new pairs: old messages would point at the wrong people
  g.drawnFor = [...ids];
  g.agreed = {}; // id -> true (yes) or false (asked for a new draw)
}

/** Host only, before voting: fix, remove or add suggestions so only a clean list is shown to everyone. */
export function curate(g, d) {
  if (g.phase !== 'review') fail('The list can only be changed before voting.');
  const find = () => g.ideas.find((x) => x.id === d.id) ?? fail('That gift isn’t on the list.');
  const clash = (label, self) => { if (g.ideas.some((x) => x !== self && x.label.toLowerCase() === label.toLowerCase())) fail('That gift is already on the list.'); };
  if (d.op === 'remove') g.ideas = g.ideas.filter((x) => x !== find());
  else if (d.op === 'edit') { const x = find(), label = text(d.label, 80, 'a gift'); clash(label, x); x.label = label; }
  else if (d.op === 'add') { const label = text(d.label, 80, 'a gift'); clash(label); g.ideas.push({ id: Math.max(0, ...g.ideas.map((x) => x.id)) + 1, label }); }
  else fail('Unknown change.');
}

export function act(g, id, d, ids) {
  if (g.phase === 'review') fail('The host is checking the list. Voting opens soon.');
  if (g.phase === 'ideas') {
    if (g.handed[id]) fail('You’ve already handed in your ideas.');
    addIdeas(g, id, d.ideas);
    g.handed[id] = true;
  } else if ('ideas' in d && (g.phase === 'pick' || late(g)[id])) {
    addIdeas(g, id, d.ideas);
  } else if (g.phase === 'vote' || (g.phase === 'pick' && 'gifts' in d)) {
    const v = idList(d.gifts, g.ideas.map((x) => x.id));
    const most = ids.length; // one vote per gift on the final list
    if (v.length > most) fail(`You can vote for up to ${most} gifts.`);
    g.votes[id] = v;
  } else if (g.phase === 'pick' || late(g)[id]) {
    if (g.phase === 'pick' && !g.votes[id]) fail('Vote first: voting is required.');
    const valid = g.ideas.map((x) => x.id);
    const want = idList(d.want, valid), give = idList(d.give, valid);
    if (want.length > MAX) fail('You can ask for up to 3 gifts.');
    if (give.length > MAX) fail('You can offer up to 3 gifts.');
    const note = typeof d.note === 'string' ? d.note.replace(/\s+/g, ' ').trim().slice(0, 140) : '';
    if (late(g)[id] && !ranked(g).some((x) => !g.pool.includes(x.id))) fail('Everyone gets a different gift, and every idea is taken. Suggest a new gift first.');
    g.picks[id] = { want, give, note };
    if (late(g)[id]) {
      delete g.late[id];
      g.n++;
      if (g.phase === 'agree') { extend(g, id); redraw(g, ids); } else if (!splice(g, id)) (g.waitlist ||= {})[id] = true;
    }
  } else if (g.phase === 'agree') {
    // Only the host redraws. The host sees how many said no once everyone has answered, so the
    // waiting list shows who has answered and never who said no.
    if (typeof d.ok !== 'boolean') fail('Voting is closed: the gifts are drawn.');
    if (id in g.agreed) fail('You’ve already answered.');
    g.agreed[id] = d.ok === true;
  } else if (g.phase === 'done') {
    if (g.waitlist?.[id]) fail('You’re not in the draw yet.');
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
/** Host only: draw everyone again with new recipients. After the lock this clears the chat and asks everyone again. */
export function again(g, ids) {
  if (!['agree', 'done'].includes(g.phase)) fail('There’s no draw to redo.');
  redraw(g, ids);
  g.phase = 'agree'; g.redraws = (g.redraws || 0) + 1; g.n++;
}
const santaOf = (g, id) => Object.keys(g.match).find((k) => g.match[k].to === id);
export function waiting(g, ids) {
  if (g.phase === 'agree') {
    const todo = ready(g, ids).filter((i) => !(i in g.agreed));
    // Once all have answered the host always decides, even if all said yes: an automatic lock
    // would tell everyone who said yes that someone else said no.
    return todo.length ? todo : null;
  }
  if (g.phase === 'done' || g.phase === 'review') return null; // review waits for the host
  // Too few ideas for everyone to get a different one: the draw waits for more, so nobody counts as done.
  if (g.phase === 'pick' && g.ideas.length < ids.length) return ids;
  if (g.phase === 'pick') return ids.filter((i) => !g.picks[i] || !g.votes[i]);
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
    g.phase = 'review';
  } else if (g.phase === 'review') {
    if (!g.ideas.length) fail('Add at least one gift first.');
    g.ideas = shuffle(g.ideas); // added ones don't sit at the end
    g.phase = 'vote';
  } else if (g.phase === 'vote') {
    g.ideas = shuffle(g.ideas); // tie order for the rest of the game
    g.phase = 'pick';
  } else if (g.phase === 'pick') {
    // Votes stay open until now, so the final list is fixed only at the draw.
    if (g.ideas.length < ids.length) fail(`Everyone gets a different gift, so you need at least ${ids.length} ideas. There are ${g.ideas.length}: add more first.`);
    g.ideas = ranked(g); g.pool = g.ideas.slice(0, ids.length).map((x) => x.id);
    redraw(g, ids); g.phase = 'agree';
  }
  else if (g.phase === 'agree') g.phase = 'done';
  else if (g.phase === 'done') g.phase = 'end';
  g.n++;
}
export function view(g, id, ids, name, isHost = false) {
  const label = (i) => g.ideas.find((x) => x.id === i)?.label ?? '';
  const m = g.match[id], v = { phase: g.phase, occasion: g.occasion || 'Secret Santa', budget: g.budget, date: g.date, chatOn: chatOn(g) };
  if (g.phase !== 'end') v.switches = [{ key: 'chat', on: chatOn(g), label: 'Santa chat' }];
  if (g.phase === 'ideas') v.done = !!g.handed[id];
  if (g.phase === 'review') {
    v.nextLabel = 'Show the list and start voting';
    if (isHost) v.gifts = g.ideas.map((x) => ({ id: x.id, label: x.label })); // labels only, never who suggested them
  }
  if (g.phase === 'vote') {
    v.done = !!g.votes[id]; v.mine = g.votes[id] || []; v.maxVotes = ids.length; v.gifts = ranked(g);
  }
  if (late(g)[id] && ['agree', 'done'].includes(g.phase)) {
    return { ...v, phase: 'pick', late: true, done: false, gifts: ranked(g), spare: ranked(g).filter((x) => !g.pool.includes(x.id)).length, ideasLeft: IDEAS - (g.count?.[id] || 0) };
  }
  if (g.phase === 'done' && g.moved?.[id]) v.moved = true;
  if (g.phase === 'done' && g.waitlist?.[id]) v.waitlist = true;
  if (g.phase === 'pick') {
    Object.assign(v, { ideasLeft: IDEAS - (g.count?.[id] || 0), need: Math.max(0, ids.length - g.ideas.length), done: !!g.picks[id], mine: g.votes[id] || [], maxVotes: ids.length, voted: !!g.votes[id], gifts: ranked(g), listSize: ids.length });
    if (g.picks[id]) Object.assign(v, { want: g.picks[id].want, give: g.picks[id].give });
  }
  if (g.phase === 'agree') { v.done = id in g.agreed; v.saidNo = g.agreed[id] === false; v.gift = m ? label(m.gift) : ''; v.redraws = g.redraws;
    const all = ready(g, ids).every((i) => i in g.agreed);
    if (isHost && all) v.noes = ready(g, ids).filter((i) => g.agreed[i] === false).length; // a count, and only once all have answered
    if (isHost) v.nextLabel = 'Lock the draw';
  }
  if (isHost && ['agree', 'done'].includes(g.phase)) v.canRedraw = true;
  if (g.phase === 'done') {
    const s = santaOf(g, id), mine = (giver) => (g.chat[giver] || []).map((x) => ({ me: x.santa === (giver === id), text: x.text }));
    if (m) Object.assign(v, { gift: label(m.gift), to: name(m.to), note: g.picks[m.to]?.note || '' });
    if (m && chatOn(g)) v.toThem = mine(id);
    if (s && chatOn(g)) v.fromSanta = mine(s);
    v.few = Object.keys(g.match).length < 4; // with 3 players, everyone can work out their Santa
    v.nextLabel = 'Reveal the pairs to me';
    v.confirm = 'See who gave to whom? Only you, the host, will see the pairs. Do this after the gifts are handed over.';
  }
  if (g.phase === 'end') {
    // Only the host sees every pair; everyone else sees just the gift they gave.
    v.host = isHost;
    v.pairs = Object.entries(g.match).filter(([from]) => isHost || from === id).map(([from, x]) => ({ from: name(from), to: name(x.to), gift: label(x.gift) }));
  }
  return v;
}
