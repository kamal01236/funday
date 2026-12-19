// Swap Shop: rules and secrecy, photo files, and the clean-up of old rooms.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import * as R from '../rooms.js';
import * as P from '../photos.js';
import { bigSwap } from '../games/swap.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'funday-test-'));
/** The smallest header that says "JPEG, this big". */
const jpeg = (w = 800, h = 800, pad = 0) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 11, 8, h >> 8, h & 255, w >> 8, w & 255, 1, 1, 0x11, 0]), Buffer.alloc(pad + 4)]);

function setup(n, opts = {}) {
  const { room, player } = R.createRoom('P0', 'swap');
  const ps = [player];
  for (let i = 1; i < n; i++) ps.push(R.join(room, 'P' + i));
  const host = (type, d = {}) => R.perform(room, player, { type, step: R.viewFor(room, player).step, ...d });
  const act = (p, data) => R.perform(room, p, { type: 'act', step: R.viewFor(room, p).step, data });
  const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
  const cut = (data) => host('curate', { data });
  for (const [key, value] of Object.entries(opts)) host('option', { key, value });
  host('start'); host('next');
  return { room, ps, host, act, see, cut };
}
const handIn = ({ room, act }, p, i) => { R.setPhoto(room, p, `photo_${i}`); act(p, { name: `name_${i}`, pitch: `pitch_${i}` }); };
const noLeak = (v, ...secrets) => secrets.forEach((s) => assert.ok(!JSON.stringify(v).includes(s), `leaked ${s}`));
const cur = (g) => g.items.find((x) => x.k === g.cur);

test('swap: items stay hidden until unwrapped, owners until their answer, and reactions are only counts', () => {
  const t = setup(4), { room, ps, host, act, see } = t, g = () => room.g;
  assert.throws(() => act(ps[0], { name: 'x', pitch: 'y' }), /photo/);
  ps.slice(0, 3).forEach((p, i) => handIn(t, p, i));
  for (const p of ps) ps.slice(0, 3).forEach((q, i) => { if (p !== q) { noLeak(see(p).view, `photo_${i}`, `name_${i}`, `pitch_${i}`); assert.ok(!R.seesPhoto(room, p, `photo_${i}`)); } });
  assert.ok(R.seesPhoto(room, ps[0], 'photo_0'));
  assert.throws(() => R.setPhoto(room, ps[0], 'again'), /asking for a photo/);
  handIn(t, ps[3], 3);
  for (let turn = 0; turn < 4; turn++) {
    const x = cur(g()), owner = ps.find((p) => p.id === x.by), others = ps.filter((p) => p !== owner);
    for (const p of ps) { noLeak(see(p).view, 'photo_', 'name_'); assert.equal(see(p).view.pitch, x.pitch); assert.ok(!R.seesPhoto(room, p, x.photo)); }
    host('next');
    act(owner, { vibe: 'lol' }); act(owner, { want: true }); act(owner, { say: 'ownerbluff' });
    act(others[0], { vibe: 'meh' }); act(others[0], { want: true }); act(others[0], { want: false });
    const step = see(ps[0]).step;
    assert.throws(() => act(others[1], { done: true }), /reaction first/);
    assert.throws(() => act(others[1], { vibe: 'constructor' }), /Pick a reaction/);
    for (const p of others) {
      const v = see(p).view;
      assert.ok(R.seesPhoto(room, p, x.photo));
      assert.equal(v.you, false);
      assert.deepEqual(v.item.wants, [owner.name]);
      assert.deepEqual(Object.keys(v.item).sort(), ['counts', 'k', 'name', 'photo', 'pitch', 'says', 'wants']);
      assert.ok(v.item.counts.every((c) => Object.keys(c).length === 3), 'counts, not names');
      noLeak(v, 'owner"', '"by"');
      g().items.filter((y) => y !== x).forEach((y) => noLeak(v, y.photo));
    }
    assert.equal(see(ps[0]).step, step, 'live reactions don’t change the step, so drafts survive');
    for (const p of others) { act(p, { vibe: 'love' }); act(p, { done: true }); }
    assert.equal(g().phase, 'look', 'the owner is waited for like everyone else');
    act(owner, { done: true });
    assert.equal(g().phase, 'seen');
    for (const p of others) { assert.equal(see(p).view.you, false); noLeak(see(p).view, 'owner"'); }
    host('next');
  }
  assert.equal(g().phase, 'guess');
  for (const p of ps) assert.deepEqual(see(p).view.items.map((i) => i.yours), g().items.map((i) => i.by === p.id));
  // P0 is always right; everyone else always blames the wrong person
  for (const p of ps) {
    const picks = {};
    for (const x of g().items) if (x.by !== p.id) picks[x.k] = p === ps[0] ? x.by : ps.find((q) => q !== p && q.id !== x.by).id;
    assert.throws(() => act(p, { picks: { [g().items.find((x) => x.by !== p.id).k]: p.id } }), /someone who brought/);
    act(p, { picks });
    if (p === ps[0]) ps.slice(1).forEach((q) => assert.deepEqual(see(q).view.mine, {}));
  }
  for (let turn = 0; turn < 4; turn++) {
    const x = cur(g()), before = see(ps[0]).view.item.counts;
    for (const p of ps.filter((q) => q.id !== x.by)) { const v = see(p).view; assert.equal(v.phase, 'drumroll'); assert.equal(v.you, false); assert.ok(!('owner' in v) && !('board' in v) && !('guesses' in v)); }
    host('next');
    const v = see(ps[0]).view;
    assert.equal(v.owner, ps.find((p) => p.id === x.by).name);
    assert.deepEqual(v.item.wants, [], 'the bluff is gone');
    assert.deepEqual(v.item.counts, before, 'a count that dropped would show the owner’s reaction');
    noLeak(v, 'ownerbluff');
    host('next');
  }
  const end = see(ps[0]).view;
  assert.equal(end.phase, 'end');
  assert.equal(end.detective.count, 3);
  assert.equal(end.board.find((r) => r.name === 'P0').score, 3 * 2 + 3, 'three right, and fooled three');
  assert.equal(end.board.find((r) => r.name === 'P1').score, 2, 'fooled two; P0 was right');
  assert.equal(end.wanted, null, 'only owners wanted anything');
  assert.equal(end.legend.names.length, 4);
  for (const x of end.items) { assert.notEqual(x.owner, x.to); assert.ok(x.to); }
});

test('swap: the host can remove items and comments, only the host, and it doesn’t name the owner', () => {
  const t = setup(4), { room, ps, host, act, see, cut } = t;
  ps.forEach((p, i) => handIn(t, p, i));
  host('next');
  act(ps[1], { say: 'rude' });
  assert.throws(() => R.perform(room, ps[1], { type: 'curate', data: { op: 'item', k: room.g.cur } }), /Only the host/);
  cut({ op: 'say', k: room.g.cur, by: ps[1].id });
  assert.deepEqual(see(ps[0]).view.item.says, []);
  const gone = cur(room.g);
  cut({ op: 'item', k: gone.k });
  assert.equal(room.g.phase, 'wrapped');
  assert.ok(!R.photosOf(room).includes(gone.photo));
  while (room.g.phase !== 'guess') host('next');
  const other = ps.find((p) => p.id !== gone.by);
  assert.ok(see(other).view.suspects.some((s) => s.id === gone.by));
  for (const x of [...room.g.items]) cut({ op: 'item', k: x.k });
  assert.equal(room.g.phase, 'end', 'nothing left to guess');
  assert.equal(see(ps[0]).view.items.length, 0);
});

test('swap: a leaver’s item goes, in every phase, and slow people don’t block the game', () => {
  for (const at of ['list', 'wrapped', 'look', 'seen', 'guess', 'drumroll', 'answer', 'end']) {
    const t = setup(4), { room, ps, host } = t;
    ps.forEach((p, i) => { if (at !== 'list' || i) handIn(t, p, i); });
    while (room.g.phase !== at) host('next');
    const p = ps.slice(1).find((q) => q.id === cur(room.g)?.by) ?? ps[1], photos = R.photosOf(room).length;
    R.perform(room, p, { type: 'leave' });
    assert.equal(R.photosOf(room).length, at === 'end' ? photos : photos - 1, at);
    if (at === 'list') handIn(t, ps[0], 0);
    for (let i = 0; i < 60 && room.g.phase !== 'end'; i++) host('next');
    assert.equal(see(t, ps[0]).phase, 'end', at);
  }
});
const see = (t, p) => JSON.parse(JSON.stringify(R.viewFor(t.room, p).view));

test('swap: photos go 10 minutes after the final board appears, or after 24 hours, and the game carries on', () => {
  const t = setup(3), { room, ps, host } = t, now = Date.now(), MIN = 60_000;
  ps.forEach((p, i) => handIn(t, p, i));
  assert.deepEqual(R.tick(now + 23 * 60 * MIN), []);
  assert.equal(R.photosOf(room).length, 3);
  while (room.g.phase !== 'end') host('next');
  R.tick(now); R.tick(now + 9 * MIN);
  assert.equal(R.photosOf(room).length, 3, 'still there to look at');
  assert.deepEqual(R.tick(now + 10 * MIN), [room], 'everyone gets the update');
  assert.deepEqual(R.photosOf(room), []);
  assert.equal(see(t, ps[0]).items.length, 3, 'the board stays, without pictures');
  for (const at of ['list', 'look', 'guess']) { // a game left half-way
    const u = setup(3);
    u.ps.forEach((p, i) => { if (at !== 'list' || i) handIn(u, p, i); });
    while (u.room.g.phase !== at) u.host('next');
    R.tick(Date.now() + 24 * 60 * MIN);
    assert.deepEqual(R.photosOf(u.room), [], at);
    for (let i = 0; i < 40 && u.room.g.phase !== 'end'; i++) u.host('next');
    assert.equal(see(u, u.ps[0]).phase, 'end', at);
  }
});

test('swap: the big swap never returns your own item, and grants wishes when it can', () => {
  for (let n = 2; n <= 30; n++) {
    const items = Array.from({ length: n }, (_, k) => ({ k, by: `p${k}`, wants: [] })), takes = bigSwap(items);
    assert.equal(new Set(Object.values(takes)).size, n);
    items.forEach((x) => assert.notEqual(takes[x.by], x.k));
  }
  const items = Array.from({ length: 6 }, (_, k) => ({ k, by: `p${k}`, wants: [`p${(k + 5) % 6}`] }));
  assert.deepEqual(bigSwap(items), { p0: 1, p1: 2, p2: 3, p3: 4, p4: 5, p5: 0 });
  assert.deepEqual(bigSwap(items.slice(0, 1)), {});
});

test('photos: only small JPEGs, and files go once no game needs them', () => {
  const dir = path.join(tmp(), 'photos');
  P.open(dir);
  assert.throws(() => P.add('ABCDE', Buffer.from('<svg onload=alert(1)>')), /can’t be read/);
  assert.throws(() => P.add('ABCDE', jpeg(9000, 9000)), /too big/);
  assert.throws(() => P.add('ABCDE', jpeg(800, 800, P.MAX_BYTES)), /too big/);
  const a = P.add('ABCDE', jpeg()), b = P.add('ABCDE', jpeg());
  assert.equal(P.read('ABCDE', '../../rooms'), null);
  P.open(dir); // a restart finds them again
  P.tidy(() => [a]);
  assert.ok(P.read('ABCDE', a)); assert.equal(P.read('ABCDE', b), null);
  P.tidy(() => []);
  assert.deepEqual(fs.readdirSync(dir), []);
});

test('rooms: deleted after 7 days without a move', () => {
  const { room: old } = R.createRoom('A', 'story'), { room: recent } = R.createRoom('B', 'story');
  old.touched -= 7.1 * 864e5; recent.touched -= 6.9 * 864e5;
  R.sweep();
  assert.ok(!R.rooms.has(old.code)); assert.ok(R.rooms.has(recent.code));
});

test('server: a photo goes up, opens only for those who may see it, and is deleted with the game', async () => {
  const dir = tmp(), shots = path.join(dir, 'photos');
  // left by an earlier run: a room that expired while the server was off
  const stale = { code: 'STALE', host: 'h', players: [{ id: 'h', token: 't', name: 'H', left: false }], game: 'story', opts: {}, run: 0, seats: [], g: null, touched: Date.now() - 8 * 864e5 };
  fs.writeFileSync(path.join(dir, 'rooms.json'), JSON.stringify([stale]));
  fs.mkdirSync(path.join(shots, 'STALE'), { recursive: true }); fs.writeFileSync(path.join(shots, 'STALE', 'old.jpg'), 'x');
  const until = async (ok, what) => { for (const end = Date.now() + 8000; Date.now() < end;) { try { if (ok()) return; } catch { /* mid-write */ } await new Promise((r) => setTimeout(r, 25)); } assert.fail(what); };
  const srv = spawn(process.execPath, [path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'server.js')], { env: { ...process.env, PORT: '0', HOST: '127.0.0.1', DATA_DIR: dir, KEEP_DAYS: '' }, stdio: ['ignore', 'pipe', 'inherit'] });
  try {
    const hello = await new Promise((ok, no) => { srv.stdout.once('data', (d) => ok(String(d))); srv.once('exit', () => no(new Error('the server stopped'))); });
    const url = `http://127.0.0.1:${hello.match(/localhost:(\d+)/)[1]}/api/rooms`;
    const post = async (p, d) => { const r = await fetch(url + p, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) }); return r.json(); };
    const { code, token } = await post('', { name: 'A', game: 'swap' }), b = await post(`/${code}/join`, { name: 'B' });
    await post(`/${code}/join`, { name: 'C' });
    const state = async (t) => (await (await fetch(`${url}/${code}/poll?token=${t}`)).json()).data;
    const go = async (type, d = {}) => post(`/${code}/do`, { token, type, step: (await state(token)).step, ...d });
    const send = (t, body = jpeg(), type = 'image/jpeg') => fetch(`${url}/${code}/photo?token=${t}`, { method: 'POST', headers: { 'Content-Type': type }, body });
    assert.equal((await send(token)).status, 400, 'not before the game');
    await go('start'); await go('next');
    assert.equal((await send('nobody')).status, 403);
    assert.equal((await send(token, jpeg(), 'text/html')).status, 400);
    assert.equal((await send(token)).status, 200);
    assert.equal((await send(token)).status, 200, 'a second one replaces the first');
    await go('act', { data: { name: 'fish', pitch: 'sings' } });
    const mineNow = await state(token), id = mineNow.view.mine.photo, key = mineNow.me.photoKey, open = (k) => fetch(`${url}/${code}/photo/${id}?key=${k}`);
    const mine = await open(key);
    assert.equal(mine.status, 200); assert.equal(mine.headers.get('content-type'), 'image/jpeg');
    assert.equal((await open((await state(b.token)).me.photoKey)).status, 404); assert.equal((await open('nobody')).status, 403); assert.equal((await open(token)).status, 403);
    assert.ok((await (await fetch(`${url}/${code}/poll?token=${key}`)).json()).data.gone, 'the photo key isn’t a way into the seat');
    await until(() => fs.readdirSync(shots).join() === code && fs.readdirSync(path.join(shots, code)).join() === `${id}.jpg`, 'the expired room’s photos and the replaced photo should go');
    await until(() => JSON.parse(fs.readFileSync(path.join(dir, 'rooms.json'), 'utf8')).map((r) => r.code).join() === code, 'the expired room should go at startup');
    await go('lobby');
    await until(() => !fs.readdirSync(shots).length, 'photos should go with the game');
  } finally { srv.kill(); }
});
