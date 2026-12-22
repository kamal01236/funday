import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GameError } from './games/util.js';
import * as R from './rooms.js';
import * as L from './limits.js';
import * as P from './photos.js';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || undefined;
const PUBLIC_URL = (process.env.PUBLIC_URL || '').replace(/\/+$/, ''); // the address teammates use, if not this one
const WSL = /microsoft/i.test(os.release()); // its own address can't be reached from other computers
const DATA = process.env.DATA_DIR || path.join(ROOT, 'data');
const SAVE = path.join(DATA, 'rooms.json');
const TRUST_PROXY = process.env.TRUST_PROXY === '1'; // behind a proxy on this machine, such as Caddy

// ---- saving: rooms survive a restart, so a gift draw isn't lost overnight
if (fs.existsSync(SAVE)) {
  try { for (const r of JSON.parse(fs.readFileSync(SAVE, 'utf8'))) R.rooms.set(r.code, r); }
  catch { fs.copyFileSync(SAVE, `${SAVE}.bad`); console.error('Could not read the saved rooms. Kept a copy as rooms.json.bad and started fresh.'); }
}
const tidy = () => P.tidy((code) => R.photosOf(R.rooms.get(code)));
function saveNow() {
  try {
    fs.mkdirSync(DATA, { recursive: true });
    fs.writeFileSync(`${SAVE}.tmp`, JSON.stringify([...R.rooms.values()]), { mode: 0o600 });
    fs.renameSync(`${SAVE}.tmp`, SAVE);
  } catch (e) { console.error('Could not save rooms:', e.message); return; }
  tidy(); // after saving, so a saved room never points at a deleted photo
}
let saveTimer = null;
const save = () => { saveTimer ??= setTimeout(() => { saveTimer = null; saveNow(); }, 500); };
// Also at startup: a server that sleeps when idle may never reach the hourly clean-up.
P.open(path.join(DATA, 'photos'));
R.sweep(); save();
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => { saveNow(); process.exit(0); });

// ---- live updates
// Event streams, plus long polls for browsers behind a proxy that holds streams back (Cloudflare quick tunnels do).
// A poll waits in the same list and is answered, then closed, by the next update.
const streams = new Map(); // code -> Set of { res, token, poll? }
const versions = new Map(); // code -> number that changes on every update, so a poll knows it missed one
const version = (code) => versions.get(code) ?? 0;
const send = (res, data) => res.write(`data: ${JSON.stringify(data)}\n\n`);
function deliver(s, data, code) {
  if (!s.poll) return send(s.res, data);
  streams.get(code)?.delete(s);
  json(s.res, 200, { v: version(code), data });
}
function broadcast(room) {
  const live = R.rooms.get(room.code) === room; // not deleted, and not a new room that got the same code
  if (live) versions.set(room.code, version(room.code) + 1); // a deleted room leaves no counter behind
  for (const s of [...(streams.get(room.code) ?? [])]) {
    const p = live && R.playerBy(room, s.token);
    if (p) deliver(s, R.viewFor(room, p), room.code);
    else if (s.poll) deliver(s, { gone: true, why: room.ended }, room.code);
    else { send(s.res, { gone: true, why: room.ended }); s.res.end(); }
  }
}
setInterval(() => { for (const set of streams.values()) for (const s of set) if (!s.poll) s.res.write(': ping\n\n'); }, 25_000).unref();
setInterval(() => { L.forget(); }, 600_000).unref();
setInterval(() => { R.sweep(); for (const c of versions.keys()) if (!R.rooms.has(c)) versions.delete(c); save(); }, 3600_000).unref();
setInterval(() => {
  const changed = R.tick(), { closed, warned } = R.expire();
  for (const room of [...changed, ...warned, ...closed]) broadcast(room); // a closed room's tabs are told, then disconnected
  for (const room of closed) versions.delete(room.code);
  if (changed.length || closed.length) save();
}, 1000).unref();
function shout(room, data) { for (const s of [...(streams.get(room.code) ?? [])]) deliver(s, data, room.code); }
// A polling player counts as online from their first poll until a few seconds after their last one ends.
const pollers = new Map(); // token -> { open: polls waiting, timer: marks them offline once none are }
function polled(room, p, token) {
  const q = pollers.get(token);
  if (!q) { pollers.set(token, { open: 1, timer: null }); R.connected(p.id); broadcast(room); return; }
  clearTimeout(q.timer); q.timer = null; q.open++;
}
function unpolled(room, p, token) {
  const q = pollers.get(token);
  if (!q || --q.open > 0) return;
  q.timer = setTimeout(() => { pollers.delete(token); R.disconnected(p.id); if (R.rooms.get(room.code) === room) broadcast(room); }, 8000);
}

// ---- http
/** This computer's address for teammates: skips dead links, and prefers real adapters over virtual ones. */
function lan() {
  const found = Object.entries(os.networkInterfaces()).flatMap(([name, list]) => list.map((i) => ({ ...i, virtual: /vethernet|virtual|vmware|wsl|docker|loopback/i.test(name) })))
    .filter((i) => i.family === 'IPv4' && !i.internal && !i.address.startsWith('169.254.'));
  return (found.find((i) => !i.virtual) ?? found[0])?.address;
}
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml' };
const HEADERS = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; frame-src https://www.youtube-nocookie.com; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'same-origin',
};
// Google AdSense side rails: off unless ADSENSE_CLIENT (ca-pub-…) is set. See D-22 in docs/platform/decisions.md.
const ADS = /^ca-pub-\d{10,20}$/.test(process.env.ADSENSE_CLIENT || '') ? {
  client: process.env.ADSENSE_CLIENT,
  left: (process.env.ADSENSE_SLOT_LEFT || '').replace(/\D/g, ''),
  right: (process.env.ADSENSE_SLOT_RIGHT || '').replace(/\D/g, ''),
} : null;
const G = 'https://*.google.com https://*.googlesyndication.com https://*.doubleclick.net https://*.adtrafficquality.google';
const AD_HEADERS = ADS && {
  ...HEADERS,
  'Content-Security-Policy': `default-src 'self'; script-src 'self' https://pagead2.googlesyndication.com ${G} https://*.gstatic.com; ` +
    `img-src 'self' data: https:; frame-src ${G} https://www.youtube-nocookie.com; connect-src 'self' ${G}; style-src 'self' 'unsafe-inline'; ` +
    `base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
  'Referrer-Policy': 'strict-origin-when-cross-origin',
};
const adsMeta = ADS ? `<meta name="ads-client" content="${ADS.client}"><meta name="ads-slots" content="${ADS.left},${ADS.right}">` : '';
const FILES = new Map(fs.readdirSync(path.join(ROOT, 'public')).map((f) => [`/${f}`, path.join(ROOT, 'public', f)]));
const json = (res, status, data) => {
  res.writeHead(status, { ...HEADERS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
};
async function body(req) {
  if (!/^application\/json/.test(req.headers['content-type'] || '')) throw new GameError('Expected JSON.');
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > 20_000) throw new GameError('That’s too long.'); parts.push(c); }
  let d;
  try { d = JSON.parse(Buffer.concat(parts).toString()); } catch { throw new GameError('Bad request.'); }
  return d && typeof d === 'object' && !Array.isArray(d) ? d : {};
}

async function photoBody(req) {
  if (!/^image\/jpeg/.test(req.headers['content-type'] || '')) throw new GameError('Send the photo as a JPEG.');
  const parts = []; let size = 0;
  for await (const c of req) { if ((size += c.length) > P.MAX_BYTES) throw new GameError('That photo is too big. Try another one.'); parts.push(c); }
  return Buffer.concat(parts);
}

const TOO_MANY = 'Too many requests from your network. Wait a minute and try again.';
async function route(req, res) {
  const url = new URL(req.url, 'http://x'), seg = url.pathname.split('/').filter(Boolean);
  if (seg[0] === 'api') {
    const who = L.addressOf(req, TRUST_PROXY);
    const limited = (rule) => !L.allow(rule, who);
    if (req.method === 'POST' && limited('post')) return json(res, 429, { error: TOO_MANY });
    if (seg[1] === 'games' && req.method === 'GET') {
      const local = /^(localhost|127\.0\.0\.1)(:|$)/.test(req.headers.host || ''), ip = lan();
      return json(res, 200, { games: R.catalogue, share: !local ? '' : PUBLIC_URL || (ip && !WSL ? `http://${ip}:${server.address().port}` : '') });
    }
    if (seg[1] !== 'rooms') return json(res, 404, { error: 'Not found.' });
    if (seg.length === 2 && req.method === 'POST') {
      if (limited('create')) return json(res, 429, { error: 'Too many new rooms from your network. Try again later.' });
      if (R.rooms.size >= L.MAX_ROOMS) return json(res, 503, { error: 'The server is full right now. Try again later.' });
      const d = await body(req);
      const { room, player } = R.createRoom(d.name, d.game, who);
      save();
      return json(res, 200, { code: room.code, token: player.token });
    }
    const room = R.getRoom(seg[2] ?? ''), NO_ROOM = 'We can’t find a room with that code. Check it and try again.';
    if (!room) return json(res, 404, { error: NO_ROOM });
    const closed = () => R.rooms.get(room.code) !== room; // it closed while the request arrived
    if (seg.length === 3 && req.method === 'GET') return json(res, 200, { code: room.code, game: room.game, playing: !!room.g });
    if ((seg[3] === 'events' || seg[3] === 'poll') && req.method === 'GET' && limited('watch')) return json(res, 429, { error: TOO_MANY });
    if (seg[3] === 'events' && req.method === 'GET') {
      const token = url.searchParams.get('token'), p = R.playerBy(room, token);
      res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-store', 'X-Accel-Buffering': 'no' });
      if (!p) { send(res, { gone: true }); return res.end(); }
      const s = { res, token }, set = streams.get(room.code) ?? new Set();
      streams.set(room.code, set); set.add(s);
      R.connected(p.id); broadcast(room);
      res.on('close', () => {
        set.delete(s);
        if (!set.size && streams.get(room.code) === set) streams.delete(room.code);
        R.disconnected(p.id); broadcast(room);
      });
      return;
    }
    if (seg[3] === 'poll' && req.method === 'GET') {
      const token = url.searchParams.get('token'), p = R.playerBy(room, token);
      if (!p) return json(res, 200, { v: 0, data: { gone: true } });
      polled(room, p, token);
      const s = { res, token, poll: true }, set = streams.get(room.code) ?? new Set();
      if (url.searchParams.get('v') !== String(version(room.code))) deliver(s, R.viewFor(room, p), room.code); // first poll, or it missed an update
      else {
        streams.set(room.code, set); set.add(s);
        const wait = setTimeout(() => deliver(s, R.viewFor(room, p), room.code), 20_000);
        res.on('close', () => { clearTimeout(wait); set.delete(s); if (!set.size && streams.get(room.code) === set) streams.delete(room.code); });
      }
      res.on('close', () => unpolled(room, p, token));
      return;
    }
    if (seg[3] === 'photo') {
      const p = req.method === 'GET' ? R.playerByPhotoKey(room, url.searchParams.get('key')) : R.playerBy(room, url.searchParams.get('token'));
      if (!p) return json(res, 403, { error: 'You’re no longer in this room.' });
      if (req.method === 'POST' && seg.length === 4) {
        if (limited('upload')) return json(res, 429, { error: TOO_MANY });
        R.checkPhoto(room, p);
        const bytes = await photoBody(req);
        if (closed()) return json(res, 404, { error: NO_ROOM });
        R.checkPhoto(room, p); // the game may have moved on while it arrived
        R.setPhoto(room, p, P.add(room.code, bytes));
        save();
        return json(res, 200, { ok: true });
      }
      if (req.method === 'GET' && seg.length === 5) {
        if (limited('look')) return json(res, 429, { error: TOO_MANY });
        const file = R.seesPhoto(room, p, seg[4]) && P.read(room.code, seg[4]);
        if (!file) return json(res, 404, { error: 'Not found.' });
        // Kept by this browser for an hour at most, so redrawing a screen doesn't fetch it again.
        res.writeHead(200, { ...HEADERS, 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=3600' });
        return res.end(file);
      }
      return json(res, 404, { error: 'Not found.' });
    }
    if (req.method === 'POST') {
      const d = await body(req);
      if (closed()) return json(res, 404, { error: NO_ROOM });
      if (seg[3] === 'join') {
        if (limited('join')) return json(res, 429, { error: TOO_MANY });
        const p = R.join(room, d.name, who);
        save(); broadcast(room);
        return json(res, 200, { code: room.code, token: p.token });
      }
      if (seg[3] === 'do') {
        const p = R.playerBy(room, d.token);
        if (!p) return json(res, 403, { error: 'You’re no longer in this room.' });
        if (d.type === 'react') { const r = R.react(room, p, d.emoji); if (r) shout(room, { react: r }); return json(res, 200, { ok: true }); }
        R.perform(room, p, d);
        save(); broadcast(room);
        return json(res, 200, { ok: true });
      }
    }
    return json(res, 404, { error: 'Not found.' });
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return json(res, 405, { error: 'Not allowed.' });
  const page = seg.length === 0 || (seg.length === 1 && !seg[0].includes('.'));
  const file = FILES.get(url.pathname) ?? (page ? FILES.get('/index.html') : null);
  if (ADS && url.pathname === '/ads.txt') {
    res.writeHead(200, { ...HEADERS, 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'max-age=86400' });
    return res.end(`google.com, ${ADS.client.replace('ca-', '')}, DIRECT, f08c47fec0942fa0\n`);
  }
  if (!file) return json(res, 404, { error: 'Not found.' });
  if (ADS && file === FILES.get('/index.html')) {
    res.writeHead(200, { ...AD_HEADERS, 'Content-Type': TYPES['.html'], 'Cache-Control': 'no-cache' });
    return res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(file, 'utf8').replace('</head>', `  ${adsMeta}\n</head>`));
  }
  res.writeHead(200, { ...HEADERS, 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream', 'Cache-Control': 'no-cache' });
  res.end(req.method === 'HEAD' ? undefined : fs.readFileSync(file));
}

const server = http.createServer((req, res) => {
  route(req, res).catch((e) => {
    const known = e instanceof GameError;
    if (!known) console.error(e);
    if (res.headersSent) res.end(); else json(res, known ? 400 : 500, { error: known ? e.message : 'Something went wrong. Try again.' });
  });
});
server.on('error', (e) => {
  console.error(e.code === 'EADDRINUSE' ? `Port ${PORT} is already in use. Stop what's using it, or pick another with PORT.` : e.message);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  const p = server.address().port, ip = lan(), near = PUBLIC_URL || (ip && !WSL ? `http://${ip}:${p}` : '');
  console.log(`Fun Day is running\n  On this computer:  http://localhost:${p}${near ? `\n  Same network:      ${near}` : ''}`);
});
