// Rooms: who is in, which game is on, and what each player may see.
import { createHash, randomBytes, randomInt } from 'node:crypto';
import * as story from './games/story.js';
import * as gifts from './games/gifts.js';
import * as truth from './games/truth.js';
import * as excuses from './games/excuses.js';
import * as clips from './games/clips.js';
import * as alike from './games/alike.js';
import * as who from './games/who.js';
import * as odd from './games/odd.js';
import * as define from './games/define.js';
import * as emoji from './games/emoji.js';
import * as quiz from './games/quiz.js';
import * as sketch from './games/sketch.js';
import * as swap from './games/swap.js';
import { fail, text } from './games/util.js';

export const games = { story, gifts, truth, excuses, clips, alike, who, odd, define, emoji, quiz, sketch, swap };
export const catalogue = Object.values(games).map((m) => m.meta);
export const rooms = new Map();

const REACTIONS = ['😂', '😮', '👏', '🔥', '💀', '❤️'], REACT_GAP_MS = 400;
const lastReact = new Map(); // playerId -> time of their last reaction
const MAX_PLAYERS = 30, AWAY_MS = 20_000;
const days = Number(process.env.KEEP_DAYS);
export const KEEP_DAYS = days > 0 ? days : 7; // rooms, and their photos, are deleted after this long without a move
const setting = (name, def) => { const v = Number(process.env[name]); return v > 0 ? v : def; };
/** A room closes this long after it's made, so tabs left open don't keep the server awake. In its last minutes anyone can add more time. */
export const ROOM_MS = setting('ROOM_HOURS', 2) * 3600_000, WARN_MS = setting('ROOM_WARN_MINUTES', 10) * 60_000, EXTEND_MS = setting('ROOM_EXTEND_HOURS', 1) * 3600_000;
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no look-alikes
const bootedAt = Date.now();
const online = new Map(); // playerId -> open connections
const leftAt = new Map(); // playerId -> when they went offline

const gameOf = (id) => (Object.hasOwn(games, id) ? games[id] : fail('Pick a game.'));
const defaults = (id) => Object.fromEntries(gameOf(id).meta.options.map((o) => [o.key, o.def]));
const find = (room, id) => room.players.find((p) => p.id === id);
const nameIn = (room) => (id) => find(room, id)?.name ?? 'Someone';
const here = (room) => room.players.filter((p) => !p.left);
const active = (room) => room.seats.filter((id) => here(room).some((p) => p.id === id));
const isOver = (room) => ['done', 'end'].includes(room.g?.phase);
// While everyone reads the rules (room.intro), the step is `<run>.ready`, so a click from that screen can't move the game itself.
const stepOf = (room) => `${room.run}.${room.intro ? 'ready' : room.g?.n ?? 0}`;

/** A one-way fingerprint of the visitor's network, so the address itself is never saved. Same-machine visits don't count. */
const LOOPBACK = /^(::1|127\.|::ffff:127\.)/;
const placeOf = (room, addr) => (!addr || LOOPBACK.test(addr) ? '' : createHash('sha256').update(`${room.code}|${addr}`).digest('base64url').slice(0, 16));

export function createRoom(name, gameId, addr = '') {
  gameOf(gameId);
  const who = text(name, 20, 'your name');
  let code;
  do code = Array.from({ length: 5 }, () => LETTERS[randomInt(LETTERS.length)]).join(''); while (rooms.has(code));
  const room = { code, host: null, players: [], game: gameId, opts: defaults(gameId), run: 0, seats: [], g: null, notice: '', touched: Date.now(), closesAt: Date.now() + ROOM_MS, played: [], wish: {} };
  const player = addPlayer(room, who);
  player.place = placeOf(room, addr);
  room.host = player.id;
  rooms.set(code, room);
  return { room, player };
}
function addPlayer(room, name) {
  const p = { id: randomBytes(6).toString('hex'), token: randomBytes(18).toString('base64url'), name, left: false };
  room.players.push(p);
  return p;
}
export const getRoom = (code) => rooms.get(String(code).toUpperCase());
export const playerBy = (room, token) => room.players.find((p) => !p.left && p.token === token);
export function join(room, name, addr = '') {
  const who = text(name, 20, 'your name'), place = placeOf(room, addr);
  if (place && gameOf(room.game).meta.onePerPlace && here(room).some((p) => p.place === place)) fail('Someone has already joined this game from your location. Open it on the device and browser you joined with.');
  if (here(room).length >= MAX_PLAYERS) fail(`This room is full (${MAX_PLAYERS} players).`);
  if (room.players.some((p) => p.name.toLowerCase() === who.toLowerCase())) fail('Someone here already has that name. Try another.');
  room.touched = Date.now();
  const p = addPlayer(room, who);
  p.place = place;
  // Games that allow it seat latecomers straight away.
  const m = games[room.game];
  if (room.g && m.meta.late && m.joined?.(room.g, p.id)) room.seats.push(p.id);
  return p;
}
export function connected(id) { online.set(id, (online.get(id) || 0) + 1); leftAt.delete(id); }
export function disconnected(id) {
  if (!online.has(id)) return; // their room is gone
  const n = (online.get(id) || 1) - 1;
  if (n > 0) online.set(id, n); else { online.delete(id); leftAt.set(id, Date.now()); }
}
/** Delete a room and everything kept about its players. Its photos go with the next save. */
function drop(room) {
  rooms.delete(room.code);
  for (const p of room.players) { online.delete(p.id); leftAt.delete(p.id); lastReact.delete(p.id); }
}
export function sweep() { for (const r of rooms.values()) if (Date.now() - r.touched > KEEP_DAYS * 864e5) drop(r); }

/** Photos: a game that takes them exports wantsPhoto(), photo(), photos() and dropPhotos(). */
export function checkPhoto(room, p) {
  if (!room.g || room.intro || !active(room).includes(p.id) || !games[room.game].wantsPhoto?.(room.g, p.id)) fail('This game isn’t asking for a photo right now.');
}
export function setPhoto(room, p, id) {
  checkPhoto(room, p);
  if (!photosOf(room).length) { room.photoAt = Date.now(); room.photoEnd = null; } // this game's first photo
  games[room.game].photo(room.g, p.id, id);
  room.touched = Date.now();
}
/** Photos go 10 minutes after the results appear, so the final board can still be read, and after 24 hours whatever happens. */
const PHOTO_MS = 24 * 3600_000, BOARD_MS = 600_000;
function expirePhotos(room, now) {
  if (!photosOf(room).length) return false;
  if (room.g.phase === 'end') room.photoEnd ??= now;
  if (now < (room.photoAt ?? 0) + PHOTO_MS && !(room.photoEnd && now >= room.photoEnd + BOARD_MS)) return false;
  games[room.game].dropPhotos(room.g);
  return true;
}
export const photosOf = (room) => (room?.g && games[room.game].photos?.(room.g)) || [];
/** A key that opens photos and nothing else. A copied photo address would otherwise hand over the player's token, and so their seat. */
export const photoKey = (p) => createHash('sha256').update(`photo|${p.token}`).digest('base64url');
export const playerByPhotoKey = (room, key) => here(room).find((p) => photoKey(p) === key);
/** A player may open a photo only while it's on their own screen. */
export const seesPhoto = (room, p, id) => photosOf(room).includes(id) && JSON.stringify(viewFor(room, p).view).includes(`"${id}"`);

/** Start the turn timer when a new timed step begins; clear it otherwise. */
function arm(room) {
  const step = stepOf(room);
  if (room.armed === step) return;
  room.armed = step;
  const factor = room.g && games[room.game].meta.timed?.[room.g.phase], secs = +(room.opts.timer || 0);
  const live = !room.intro && factor && secs && games[room.game].waiting(room.g, active(room))?.length;
  room.deadline = live ? Date.now() + secs * factor * 1000 : null;
}
/** Rooms whose timer has run out move on as if the host pressed continue. Returns the rooms that changed. */
export function tick(now = Date.now()) {
  const changed = [];
  for (const room of rooms.values()) {
    const faded = expirePhotos(room, now);
    if (!room.deadline || room.deadline > now) { if (faded) changed.push(room); continue; }
    room.deadline = null;
    try { games[room.game].next(room.g, active(room)); settle(room); }
    catch (e) { room.notice = `Time’s up, but the game can’t move on: ${e.message} The host decides.`; }
    arm(room); changed.push(room);
  }
  return changed;
}
/** Rooms past their time are deleted; rooms entering their last 10 minutes are returned once so everyone sees the warning. */
export function expire(now = Date.now()) {
  const closed = [], warned = [];
  for (const room of rooms.values()) {
    room.closesAt ??= now + ROOM_MS; // saved before rooms had a closing time
    if (now >= room.closesAt) { room.ended = 'time'; drop(room); closed.push(room); }
    else if (now >= room.closesAt - WARN_MS && room.warned !== room.closesAt) { room.warned = room.closesAt; warned.push(room); }
  }
  return { closed, warned };
}
const closesIn = (room) => (room.closesAt && room.closesAt - Date.now() <= WARN_MS ? Math.max(0, room.closesAt - Date.now()) : null);
/** A reaction is shown to everyone once and never saved. */
export function react(room, player, emoji) {
  if (!REACTIONS.includes(emoji)) fail('Unknown reaction.');
  if (Date.now() - (lastReact.get(player.id) ?? 0) < REACT_GAP_MS) return null;
  lastReact.set(player.id, Date.now());
  return { emoji, name: player.name };
}

function toLobby(room, notice = '') {
  room.g = null; room.seats = []; room.master = null; room.notice = notice; room.run++; room.intro = false; room.ready = [];
  room.players = room.players.filter((p) => !p.left);
}
/** Keep moving while nobody is left to wait for. */
function settle(room) {
  if (!room.g) return;
  if (active(room).length < 2 && !isOver(room)) return toLobby(room, 'Too many people left, so the game ended.');
  if (room.intro) {
    if (!active(room).every((id) => room.ready.includes(id))) return;
    room.intro = false; // everyone has read the rules
  }
  const m = games[room.game];
  while (m.waiting(room.g, active(room))?.length === 0) m.next(room.g, active(room));
}
function remove(room, id) {
  const p = here(room).find((x) => x.id === id) ?? fail('That person has already left.');
  if (room.g) p.left = true; else room.players = room.players.filter((x) => x !== p);
  if (room.host === id) room.host = (here(room).find((x) => online.has(x.id)) ?? here(room)[0])?.id ?? null;
  if (!room.host) { drop(room); return; }
  if (room.g && active(room).length >= 2) games[room.game].left?.(room.g, active(room));
  settle(room);
}

const hostOnly = {
  game(room, d) {
    gameOf(d.game);
    if (room.g && room.g.phase !== 'end') fail('Finish this game first.');
    if (room.g) toLobby(room); // picked from the results screen
    if (room.game !== d.game) { room.game = d.game; room.opts = defaults(d.game); } // the same ticket again keeps its settings
    room.notice = '';
  },
  option(room, d) {
    if (room.g) fail('Finish this game first.');
    const o = gameOf(room.game).meta.options.find((x) => x.key === d.key) ?? fail('Unknown setting.');
    const v = String(d.value ?? '');
    if (o.values && !o.values.some(([k]) => k === v)) fail('Unknown setting.');
    room.opts[o.key] = o.values ? v : v.slice(0, o.text);
  },
  start(room, d) {
    if (d.step && d.step !== stepOf(room)) return; // double click
    if (room.g && room.g.phase !== 'end') fail('The game has already started.');
    const m = gameOf(room.game), ids = here(room).map((p) => p.id);
    if (ids.length < m.meta.min) fail(`You need at least ${m.meta.min} players${m.meta.hostSitsOut ? ', counting you' : ''}.`);
    // Some games are run by the host, who then has no seat: never waited for, never scored (B-22).
    const seats = m.meta.hostSitsOut ? ids.filter((id) => id !== room.host) : ids;
    const g = m.start([...seats], room.opts); // first, so bad settings change nothing
    if (room.g) toLobby(room); // "Play again" from the results screen
    room.seats = seats; room.run++; room.notice = ''; room.wish = {};
    room.played = [...new Set([...(room.played ?? []), room.game])];
    room.g = g;
    room.master = m.meta.hostSitsOut ? room.host : null; // the quizmaster: only they may see answers, even if someone else becomes host
    room.intro = true; room.ready = []; // everyone reads the rules first
  },
  next(room, d) {
    if (!room.g || room.g.phase === 'end' || d.step !== stepOf(room)) return; // stale or double click
    if (room.intro) { room.intro = false; return settle(room); } // start without waiting for everyone
    games[room.game].next(room.g, active(room));
    settle(room);
  },
  flip(room, d) {
    const m = games[room.game];
    if (!room.g || room.g.phase === 'end' || !m.flip) fail('That can’t be changed now.');
    m.flip(room.g, String(d.key ?? ''));
  },
  curate(room, d) {
    const m = games[room.game];
    if (!room.g || !m.curate) fail('That can’t be changed now.');
    m.curate(room.g, d.data && typeof d.data === 'object' ? d.data : {});
  },
  again(room, d) {
    const m = games[room.game];
    if (!room.g || !m.again) fail('That can’t be done now.');
    if (d.step !== stepOf(room)) fail('The game has moved on.');
    m.again(room.g, active(room));
    settle(room);
  },
  lobby(room) { if (room.g) toLobby(room); },
  kick(room, d) { if (d.id === room.host) fail('You can’t remove yourself.'); remove(room, d.id); },
};
const anyone = {
  ready(room, d, p) {
    if (!room.intro || d.step !== stepOf(room)) return; // the game has already begun
    if (!active(room).includes(p.id)) fail('You’ll be in the next game.');
    if (!room.ready.includes(p.id)) room.ready.push(p.id);
    settle(room);
  },
  wish(room, d, p) {
    gameOf(d.game);
    if (room.g && room.g.phase !== 'end') fail('Finish this game first.');
    room.wish ??= {};
    if (room.wish[p.id] === d.game) delete room.wish[p.id]; else room.wish[p.id] = d.game;
  },
  act(room, d, p) {
    if (!room.g) fail('The game hasn’t started.');
    if (room.intro) fail('The game starts once everyone is ready.');
    if (!active(room).includes(p.id)) fail('You’ll be in the next game.');
    if (d.step !== stepOf(room)) fail('The game has moved on.');
    games[room.game].act(room.g, p.id, d.data && typeof d.data === 'object' ? d.data : {}, active(room));
    settle(room);
  },
  leave(room, d, p) { remove(room, p.id); },
  extend(room) {
    if (closesIn(room) === null) return; // someone else already did
    room.closesAt = Math.max(room.closesAt, Date.now()) + EXTEND_MS;
  },
  claim(room, d, p) {
    if (online.has(room.host)) fail('The host is back.');
    if (Date.now() - (leftAt.get(room.host) ?? bootedAt) < AWAY_MS) fail('Give the host a few more seconds.');
    room.host = p.id;
  },
};
export function perform(room, player, d) {
  if (Object.hasOwn(hostOnly, d.type)) {
    if (room.host !== player.id) fail('Only the host can do that.');
    hostOnly[d.type](room, d);
  } else if (Object.hasOwn(anyone, d.type)) anyone[d.type](room, d, player);
  else fail('Unknown action.');
  arm(room);
  room.touched = Date.now();
}

/** Everything one player is allowed to see. */
/** Settings marked `secret` (the host's own answers or word pairs) reach only the host in the lobby, and during a game only the host who runs it without playing. */
const optsFor = (room, me, ids) => {
  const sees = room.host === me.id && (!room.g || room.master === me.id);
  return sees ? room.opts : Object.fromEntries(Object.entries(room.opts).filter(([k]) => !games[room.game].meta.options.find((o) => o.key === k)?.secret));
};
export function viewFor(room, me) {
  const m = games[room.game], ids = active(room);
  const wait = !room.g ? null : room.intro ? ids.filter((id) => !room.ready.includes(id)) : m.waiting(room.g, ids);
  return {
    code: room.code, game: room.game, opts: optsFor(room, me, ids), notice: room.notice, step: stepOf(room), playing: !!room.g,
    me: { id: me.id, host: room.host === me.id, seated: ids.includes(me.id), photoKey: photoKey(me) },
    hostAway: !online.has(room.host), waiting: !!wait, reactions: REACTIONS, played: room.played ?? [],
    timeLeft: room.deadline ? Math.max(0, room.deadline - Date.now()) : null, closesIn: closesIn(room), extendBy: EXTEND_MS,
    players: here(room).map((p) => ({ id: p.id, name: p.name, host: p.id === room.host, online: online.has(p.id), seated: !room.g || ids.includes(p.id), todo: !!wait?.includes(p.id), wish: room.wish?.[p.id] ?? null })),
    view: !room.g ? null : room.intro ? { phase: 'intro', ready: room.ready.includes(me.id) } : m.view(room.g, me.id, ids, nameIn(room), m.meta.hostSitsOut ? room.host === me.id && room.master === me.id : room.host === me.id),
  };
}
