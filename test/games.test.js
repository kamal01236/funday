import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../rooms.js';
import { draw } from '../games/gifts.js';
import { plan } from '../games/story.js';

function setup(game, n, opts = {}) {
  const { room, player } = R.createRoom('P0', game);
  const ps = [player];
  for (let i = 1; i < n; i++) ps.push(R.join(room, 'P' + i));
  const host = (type, d = {}) => R.perform(room, player, { type, step: R.viewFor(room, player).step, ...d });
  const act = (p, data) => R.perform(room, p, { type: 'act', step: R.viewFor(room, p).step, data });
  const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
  for (const [key, value] of Object.entries(opts)) host('option', { key, value });
  host('start');
  host('next'); // past the rules screen
  return { room, ps, host, act, see };
}
const noLeak = (v, ...secrets) => secrets.forEach((s) => assert.ok(!JSON.stringify(v).includes(s), `leaked ${s}`));

test('story: only the last line shows and authors stay hidden until the end', () => {
  const { room, ps, host, act, see } = setup('story', 4, { turns: '4' });
  for (let t = 0; t < 4; t++) {
    for (const [i, p] of ps.entries()) {
      const v = see(p).view;
      assert.equal(v.turn, t + 1);
      if (t) { assert.match(v.prev, new RegExp(`^line${t - 1}`)); assert.notEqual(v.prev, `line${t - 1}by${i}`); assert.ok(v.twist); }
      if (t > 1) noLeak(v, `line${t - 2}`);
      act(p, { text: `line${t}by${i}` });
    }
  }
  assert.equal(see(ps[0]).view.phase, 'read');
  for (const s of room.g.sheets) assert.equal(new Set(s.lines.map((l) => l.by)).size, 4);
  assert.equal(see(ps[1]).view.lines.length, 1); // just the opener at first
  host('next');
  assert.equal(see(ps[1]).view.lines.length, 2);
  ps.forEach((p) => noLeak(see(p).view, ...ps.map((x) => x.id), ...ps.map((x) => `"${x.name}"`)));
  for (let i = 0; i < 4 * 5 - 1; i++) host('next'); // one line at a time, 4 stories
  for (const p of ps) {
    const v = see(p).view, own = v.stories.find((s) => s.yours).i, other = (own + 1) % 4;
    const mine = v.stories.flatMap((s) => s.lines.filter((l) => !l.ok).map((l) => [s.i, l.k]))[0];
    const good = v.stories.flatMap((s) => s.lines.filter((l) => l.ok).map((l) => [s.i, l.k]))[0];
    assert.equal(v.stories.flatMap((s) => s.lines).filter((l) => !l.ok).length, 4); // only my own lines are greyed out
    noLeak(v, ...ps.map((x) => x.id), ...ps.map((x) => `"${x.name}"`));
    assert.throws(() => act(p, { story: own, line: good }));
    assert.throws(() => act(p, { story: other }));
    assert.throws(() => act(p, { story: other, line: mine }));
    act(p, { story: other, line: good });
  }
  const end = see(ps[0]).view;
  assert.equal(end.phase, 'end');
  assert.equal(end.board.reduce((s, x) => s + x.score, 0), 4 * 4 + 4 * 2); // 4 story votes × 4 writers, 4 line votes × 2
  assert.ok(end.best.length >= 1);
});

test('gifts: anonymous from start to finish', () => {
  const { room, ps, host, act, see } = setup('gifts', 5, { budget: '₹700' });
  ps.forEach((p, i) => act(p, { ideas: [`gift${i}a`, `gift${i}b`] }));
  host('next'); // the host checks the list, then voting opens
  let v = see(ps[0]);
  assert.equal(v.view.phase, 'vote');
  assert.equal(v.view.gifts.length, 10);
  assert.ok(v.view.gifts.every((g) => Object.keys(g).join() === 'id,label,votes'));
  assert.throws(() => act(ps[0], { gifts: [1, 2, 3, 4, 5, 6] }), /up to 5/);
  ps.forEach((p) => act(p, { gifts: [3, 4] }));
  v = see(ps[0]);
  assert.equal(v.view.phase, 'pick');
  assert.equal(v.view.gifts.length, 10); assert.equal(v.view.listSize, 5);
  assert.deepEqual(new Set(v.view.gifts.slice(0, 2).map((g) => g.id)), new Set([3, 4]));
  const ids = v.view.gifts.slice(0, 5).map((g) => g.id);
  ps.forEach((p, i) => act(p, { want: [ids[i]], give: [ids[(i + 1) % 5]] }));
  v = see(ps[0]);
  assert.equal(v.view.phase, 'agree');
  assert.equal(v.view.to, undefined);
  ps.slice(0, 4).forEach((p) => act(p, { ok: true }));
  act(ps[4], { ok: false });
  assert.equal(see(ps[0]).view.noes, 1); // the host sees a count once all have answered
  assert.equal(see(ps[1]).view.noes, undefined);
  assert.equal(room.g.phase, 'agree'); // a no waits for the host
  assert.throws(() => act(ps[1], { ok: false }), /already answered/);
  const before = { ...room.g.match };
  host('again');
  v = see(ps[0]);
  assert.equal(v.view.done, false);
  assert.equal(v.view.redraws, 1);
  assert.ok(Object.keys(before).every((k) => before[k].to !== room.g.match[k].to)); // everyone's Santa changes
  ps.forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  const got = new Set();
  ps.forEach((p, i) => {
    const s = see(p).view;
    assert.equal(s.phase, 'done');
    assert.notEqual(s.to, 'P' + i);
    assert.ok(s.gift);
    got.add(s.to);
    ps.forEach((_, j) => { if ('P' + j !== s.to) noLeak(s, `"P${j}"`); });
  });
  assert.equal(got.size, 5);
  R.perform(room, ps[4], { type: 'leave' }); // leaving must not wreck a finished draw
  assert.equal(see(ps[0]).view.phase, 'done');
  host('next');
  assert.equal(see(ps[0]).view.pairs.length, 5);
  assert.equal(see(ps[1]).view.pairs.length, 1); // non-hosts see only their own pair
  assert.equal(see(ps[1]).view.pairs[0].from, ps[1].name);
});

test('gifts: everyone gets a different gift; the draw waits for enough ideas; a leaver is never drawn', () => {
  const { room, ps, host, act, see } = setup('gifts', 5);
  act(ps[0], { ideas: ['mug'] });
  act(ps[1], { ideas: ['Mug'] });
  host('next');
  assert.equal(see(ps[0]).view.gifts.length, 1);
  host('next');
  host('next');
  host('kick', { id: ps[4].id });
  ps.slice(0, 4).forEach((p) => act(p, { gifts: [1] }));
  ps.slice(0, 4).forEach((p) => act(p, { want: [1], give: [1] }));
  assert.equal(see(ps[0]).view.phase, 'pick'); // only 1 idea for 4 people
  assert.equal(see(ps[0]).view.need, 3);
  assert.throws(() => host('next'), /at least 4 ideas/);
  act(ps[2], { ideas: ['pen', 'MUG', 'book'] });
  act(ps[3], { ideas: ['tea'] }); // enough now, and everyone has picked: the draw happens
  assert.equal(see(ps[0]).view.phase, 'agree');
  assert.equal(new Set(Object.values(room.g.match).map((m) => m.gift)).size, 4);
  host('kick', { id: ps[3].id }); // left while agreeing: redrawn without them
  ps.slice(0, 3).forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  const to = ps.slice(0, 3).map((p) => { const v = see(p).view; assert.equal(v.phase, 'done'); return v.to; });
  assert.deepEqual([...to].sort(), ['P0', 'P1', 'P2']);
});

test('gifts: a redraw never draws anyone themselves', () => {
  const ids = ['a', 'b', 'c', 'd', 'e'], picks = Object.fromEntries(ids.map((id, i) => [id, { want: [i + 1], give: [((i + 1) % 5) + 1] }]));
  for (let r = 0; r < 200; r++) {
    const first = draw(ids, [1, 2, 3, 4, 5], picks);
    const again = draw(ids, [1, 2, 3, 4, 5], picks, first);
    for (const id of ids) assert.notEqual(again[id].to, id);
  }
});

test('gifts: nobody draws themselves at any size, and compatible picks are honoured', () => {
  for (let n = 2; n <= 30; n++) {
    const ids = Array.from({ length: n }, (_, i) => 'p' + i);
    const m = draw(ids, ids.map((_, i) => i + 1), {});
    assert.equal(new Set(Object.values(m).map((x) => x.to)).size, n);
    assert.equal(new Set(Object.values(m).map((x) => x.gift)).size, n);
    for (const id of ids) assert.notEqual(m[id].to, id);
  }
  // Not always one ring: with 4 players, swapped pairs must turn up, or a giftee is never your Santa.
  const ids4 = ['a', 'b', 'c', 'd'];
  let swaps = 0;
  for (let r = 0; r < 200; r++) { const m = draw(ids4, [1, 2, 3, 4], {}); if (m[m.a.to].to === 'a') swaps++; }
  assert.ok(swaps > 20 && swaps < 120, `swapped pairs ${swaps}/200`);
  const m = draw(['a', 'b', 'c'], [1, 2, 3], { a: { want: [1], give: [2] }, b: { want: [2], give: [3] }, c: { want: [3], give: [1] } });
  assert.deepEqual({ ...m }, { a: { to: 'b', gift: 2 }, b: { to: 'c', gift: 3 }, c: { to: 'a', gift: 1 } });
});

for (const mode of ['lie', 'truth', 'mix']) {
  test(`truth or lie (${mode}): right mix, answer hidden, scoring`, () => {
    const { room, ps, host, act, see } = setup('truth', 3, { mode });
    assert.throws(() => act(ps[0], { truths: ['a'], lies: ['b', 'c'] }));
    ps.forEach((p) => act(p, { truths: ['T1', 'T2', 'T3'], lies: ['L1', 'L2'] }));
    for (let t = 0; t < 3; t++) {
      const { by, odd } = room.g.cur, seat = ps.find((p) => p.id === by), others = ps.filter((p) => p.id !== by);
      const v = see(others[0]).view;
      assert.equal(v.odd, undefined);
      assert.equal(v.items.filter((x) => x[0] === 'L').length, v.find === 'lie' ? 1 : 2);
      if (mode !== 'mix') assert.equal(v.find, mode);
      assert.equal(v.items[odd][0], v.find === 'lie' ? 'L' : 'T');
      assert.throws(() => act(seat, { i: 0 }));
      act(others[0], { i: odd });
      assert.equal(see(others[1]).view.guessers, undefined); // nobody sees other guesses while guessing
      assert.throws(() => act(others[0], { i: odd }));
      act(others[1], { i: (odd + 1) % 3 });
      const tl = see(seat).view;
      assert.equal(tl.phase, 'tally');
      assert.equal(tl.odd, undefined);
      assert.equal(tl.board, undefined);
      assert.equal(see(others[0]).view.odd, undefined); // nor does a guesser
      host('next');
      const r = see(seat).view;
      assert.equal(r.phase, 'reveal');
      assert.equal(r.odd, odd);
      host('next');
    }
    const end = see(ps[0]).view;
    assert.equal(end.board.reduce((s, x) => s + x.score, 0), 9);
    assert.ok(end.detector.count >= 1 && end.detector.names.length >= 1);
    assert.equal(end.poker.count, 1);
  });
}

test('excuses: own situation first, anonymous vote, no self-votes, points', () => {
  const { ps, host, act, see } = setup('excuses', 3, { rounds: '2', cards: 'off', custom: 'Own one\n\n' });
  assert.equal(see(ps[0]).view.situation, 'Own one');
  for (let r = 0; r < 2; r++) {
    ps.forEach((p, i) => act(p, { text: 'excuse' + i }));
    ps.forEach((p) => {
      const v = see(p).view;
      assert.equal(v.phase, 'vote');
      noLeak(v, 'P0', 'P1', 'P2');
      const own = v.excuses.find((e) => e.yours).i, o = (own + 1) % 3;
      assert.throws(() => act(p, { votes: [own, o, o] }));
      act(p, { votes: [o, o, o] });
    });
    const res = see(ps[0]).view;
    assert.equal(res.phase, 'result');
    assert.equal(res.awards.length, 1);
    assert.equal(res.board, null);
    host('next');
    host('next');
    assert.ok(see(ps[0]).view.board);
    host('next');
  }
  const v = see(ps[0]).view;
  assert.equal(v.phase, 'end');
  assert.deepEqual(v.board.map((x) => x.score), [6, 6, 6]);
});

test('rooms: host-only actions, stale clicks, late joiners, names, tokens', () => {
  const { room, ps, host, act, see } = setup('excuses', 3, { cards: 'off' });
  assert.throws(() => R.perform(room, ps[1], { type: 'next' }));
  assert.throws(() => R.perform(room, ps[1], { type: 'toString' }));
  assert.throws(() => R.createRoom('x', 'constructor'));
  assert.throws(() => R.join(room, 'p1'));
  const late = R.join(room, 'Late');
  assert.equal(see(late).me.seated, false);
  assert.throws(() => act(late, { text: 'x' }));
  act(ps[0], { text: 'a' });
  act(ps[1], { text: 'b' });
  const step = see(ps[0]).step;
  host('next', { step });
  host('next', { step }); // double click
  assert.equal(see(ps[0]).view.phase, 'vote');
  for (const p of ps) noLeak(see(p), ...ps.map((x) => x.token));
  host('lobby');
  host('start');
  assert.equal(see(late).me.seated, true);
});

test('rooms: people leaving ends the game, then closes the room', () => {
  const { room, ps, see } = setup('story', 3);
  R.perform(room, ps[0], { type: 'leave' });
  assert.equal(see(ps[1]).me.host, true);
  R.perform(room, ps[2], { type: 'leave' });
  assert.equal(see(ps[1]).playing, false);
  R.perform(room, ps[1], { type: 'leave' });
  assert.equal(R.getRoom(room.code), undefined);
});

test('truth or lie: being sure pays 3 when right and costs 1 when wrong', () => {
  const { room, ps, host, act, see } = setup('truth', 3);
  ps.forEach((p) => act(p, { truths: ['T1', 'T2'], lies: ['L1', 'L2'] }));
  const { by, odd } = room.g.cur, [a, b] = ps.filter((p) => p.id !== by);
  act(a, { i: odd, sure: true });
  act(b, { i: (odd + 1) % 3, sure: true });
  assert.deepEqual(see(a).view.guessers.flat().map((g) => g.sure), [true, true]);
  host('next');
  const score = Object.fromEntries(see(a).view.board.map((x) => [x.id, x.score]));
  assert.deepEqual([score[a.id], score[b.id], score[by]], [3, -1, 1]);
});

test('gifts: notes, chat and host redraws stay between the right people', () => {
  const { room, ps, host, act, see } = setup('gifts', 4);
  ps.forEach((p, i) => act(p, { ideas: [`idea${i}`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p) => act(p, { gifts: [1] }));
  const ids = see(ps[0]).view.gifts.map((g) => g.id);
  ps.forEach((p, i) => act(p, { want: [ids[0]], give: ids.slice(0, 3), note: `size ${i}` }));
  const notes = ps.map((_, i) => `size ${i}`);
  ps.forEach((p) => noLeak(see(p), ...notes)); // notes stay hidden while agreeing
  for (let r = 0; r < 4; r++) { ps.forEach((p, i) => act(p, { ok: i !== r })); host('again'); }
  assert.equal(see(ps[0]).view.redraws, 4); // no limit for the host
  assert.equal(see(ps[0]).view.canRedraw, true);
  assert.equal(see(ps[1]).view.canRedraw, undefined);
  assert.throws(() => R.perform(room, ps[1], { type: 'again', step: see(ps[1]).step }));
  ps.forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  const giver = ps[0], to = ps.find((p) => p.name === see(giver).view.to);
  assert.equal(see(giver).view.note, `size ${ps.indexOf(to)}`);
  act(giver, { to: 'giftee', say: 'secret hello' });
  act(to, { to: 'santa', say: 'thanks!' });
  assert.deepEqual(see(giver).view.toThem.map((m) => m.me), [true, false]);
  assert.deepEqual(see(to).view.fromSanta.map((m) => [m.me, m.text]), [[false, 'secret hello'], [true, 'thanks!']]);
  noLeak({ ...see(to).view, to: null }, giver.name, giver.id); // their own giftee may be the giver, by chance
  for (const p of ps.filter((x) => x !== giver && x !== to)) noLeak(see(p).view.fromSanta, 'secret hello', 'thanks!');
  for (const p of ps.filter((x) => x !== giver && x !== to)) noLeak(see(p).view.toThem, 'secret hello', 'thanks!');
  for (const p of ps.filter((x) => x !== giver)) noLeak(see(p), `size ${ps.indexOf(to)}"`);
  assert.throws(() => act(giver, { to: 'santa', say: '' }));
  assert.throws(() => act(giver, { to: 'nobody', say: 'x' }));
  host('again'); // a redraw after the lock clears the chat and asks everyone again
  assert.equal(room.g.phase, 'agree');
  assert.deepEqual(room.g.chat, {});
  ps.forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  assert.deepEqual(see(giver).view.toThem, []);
  ps.forEach((p) => noLeak(see(p), 'secret hello', 'thanks!'));
  host('next');
  ps.forEach((p) => noLeak(see(p), 'secret hello', 'thanks!', ...notes));
  assert.equal(room.g.phase, 'end');
});

test('excuses: wild cards are enforced and award names can be changed', () => {
  const { room, ps, act, see } = setup('excuses', 3, { rounds: '1', awards: 'Best lie, , Worst idea' });
  room.g.cards = [{ text: 'Use 6 words at most.', words: 6 }];
  assert.equal(see(ps[0]).view.card, 'Use 6 words at most.');
  assert.throws(() => act(ps[0], { text: 'one two three four five six seven' }), /6 words at most/);
  act(ps[0], { text: 'one two three' });
  room.g.cards = [{ text: 'Start with “Technically…”', starts: 'technically' }];
  assert.throws(() => act(ps[1], { text: 'Well, the dog' }));
  act(ps[1], { text: '“Technically, the dog did it.”' });
  act(ps[2], { text: 'technically fine' });
  assert.deepEqual(room.g.awards, ['Best lie', 'Most creative', 'Worst idea']);
});

test('timer: moves on when time runs out, and only in timed phases', () => {
  const { room, ps, act, see } = setup('excuses', 3, { timer: '60', cards: 'off' });
  assert.ok(see(ps[0]).timeLeft > 59_000);
  act(ps[0], { text: 'a' });
  act(ps[1], { text: 'b' });
  assert.equal(R.tick(Date.now() + 59_000).length, 0);
  assert.equal(R.tick(Date.now() + 61_000).length, 1);
  assert.equal(see(ps[0]).view.phase, 'vote');
  assert.ok(see(ps[0]).timeLeft > 59_000); // a fresh clock for the vote
  ps.forEach((p) => { const v = see(p).view, o = v.excuses.find((e) => !e.yours).i; act(p, { votes: [o, o, o] }); });
  assert.equal(see(ps[0]).view.phase, 'result');
  assert.equal(see(ps[0]).timeLeft, null);
  assert.equal(room.deadline, null);
});

test('timer: a timeout that can’t move on leaves it to the host', () => {
  const { room, ps, see } = setup('excuses', 3, { timer: '60' });
  assert.equal(R.tick(Date.now() + 61_000).length, 1);
  assert.equal(see(ps[0]).view.phase, 'write');
  assert.match(room.notice, /host decides/);
  assert.equal(room.deadline, null);
});

test('reactions: only known emoji, and not too fast', () => {
  const { room, ps } = setup('story', 3);
  assert.throws(() => R.react(room, ps[0], '<b>'));
  assert.deepEqual(R.react(room, ps[0], '🔥'), { emoji: '🔥', name: 'P0' });
  assert.equal(R.react(room, ps[0], '🔥'), null);
});

test('gifts: nobody can tell who asked for a new draw', () => {
  const { ps, host, act, see } = setup('gifts', 4);
  ps.forEach((p, i) => act(p, { ideas: [`idea${i}`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p) => act(p, { gifts: [1] }));
  const ids = see(ps[0]).view.gifts.map((g) => g.id);
  ps.forEach((p) => act(p, { want: [ids[0]], give: ids.slice(0, 3) }));
  const others = (p) => ps.filter((x) => x !== p).map((x) => see(x));
  act(ps[1], { ok: true });
  // What everyone else would see if P2 said yes: the same, with P2 marked as done.
  const asIfYes = others(ps[2]).map((v) => ({ ...v, players: v.players.map((x) => x.id === ps[2].id ? { ...x, todo: false } : x) }));
  act(ps[2], { ok: false });
  assert.deepEqual(others(ps[2]), asIfYes); // a no looks exactly like a yes to everyone else
  assert.equal(see(ps[2]).view.saidNo, true);
  assert.throws(() => act(ps[2], { ok: true }), /already answered/);
  act(ps[0], { ok: true });
  assert.equal(see(ps[0]).view.redraws, 0); // still waiting for P3
  act(ps[3], { ok: true });
  assert.equal(see(ps[0]).view.noes, 1);
  assert.ok(others(ps[0]).every((v) => v.view.noes === undefined));
  host('again');
  const v = see(ps[0]);
  assert.equal(v.view.redraws, 1);
  assert.ok(v.players.every((p) => p.todo));
});

test('story: each turn is a fresh random sheet, never one you wrote on', () => {
  for (let n = 3; n <= 12; n++) {
    const rows = plan(n, Math.min(6, n));
    assert.deepEqual(rows[0], [...Array(n).keys()]);
    for (const row of rows) assert.equal(new Set(row).size, n);
    for (let seat = 0; seat < n; seat++) assert.equal(new Set(rows.map((r) => r[seat])).size, rows.length);
  }
  // Not a fixed rotation: the gap between your sheet and the next writer's changes.
  const shapes = new Set();
  for (let r = 0; r < 30; r++) { const rows = plan(6, 4); shapes.add(rows.slice(1).map((row) => (row[0] - row[1] + 6) % 6).join()); }
  assert.ok(shapes.size > 3);
});

test('gifts: the host can switch the Santa chat off and on', () => {
  const { room, ps, host, act, see } = setup('gifts', 4, { chat: 'off' });
  ps.forEach((p, i) => act(p, { ideas: [`idea${i}`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p) => act(p, { gifts: [1] }));
  const ids = see(ps[0]).view.gifts.map((g) => g.id);
  ps.forEach((p) => act(p, { want: [ids[0]], give: ids.slice(0, 3) }));
  ps.forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  const giver = ps[1], to = ps.find((p) => p.name === see(giver).view.to);
  assert.equal(see(giver).view.chatOn, false);
  assert.equal(see(giver).view.toThem, undefined);
  assert.throws(() => act(giver, { to: 'giftee', say: 'hi' }), /turned the chat off/);
  assert.throws(() => R.perform(room, giver, { type: 'flip', key: 'chat' }), /Only the host/);
  host('flip', { key: 'chat' });
  act(giver, { to: 'giftee', say: 'hello there' });
  assert.equal(see(to).view.fromSanta.at(-1).text, 'hello there');
  host('flip', { key: 'chat' });
  noLeak(see(to).view, 'hello there'); // hidden while off
  assert.throws(() => act(to, { to: 'santa', say: 'x' }));
  host('flip', { key: 'chat' });
  assert.equal(see(to).view.fromSanta.length, 1); // kept, and back again
  assert.throws(() => host('flip', { key: 'budget' }), /Unknown setting/);
  host('next');
  assert.throws(() => host('flip', { key: 'chat' }), /can’t be changed now/);
});

test('gifts: latecomers join an unlocked draw, or are slotted into a locked one', () => {
  const { room, ps, host, act, see } = setup('gifts', 3);
  ps.forEach((p, i) => act(p, { ideas: [`g${i}a`, `g${i}b`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p) => act(p, { gifts: [1] }));
  const pool = see(ps[0]).view.gifts.map((g) => g.id);
  ps.forEach((p) => act(p, { want: [pool[0]], give: [pool[1]] }));
  assert.equal(room.g.phase, 'agree');
  const late1 = R.join(room, 'Late1');
  let v = see(late1);
  assert.ok(v.me.seated);
  assert.equal(v.view.phase, 'pick'); assert.ok(v.view.late);
  noLeak(v.view, 'to', 'match');
  act(late1, { want: [pool[0]], give: [pool[0]], note: 'blue' });
  assert.equal(Object.keys(room.g.match).length, 4);
  [...ps, late1].forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  assert.equal(room.g.phase, 'done');
  const before = JSON.parse(JSON.stringify(room.g.match));
  const late2 = R.join(room, 'Late2');
  v = see(late2); assert.ok(v.view.late);
  act(late2, { want: [pool[1]], give: [pool[0]] });
  const m = room.g.match, ids = Object.keys(m);
  assert.equal(ids.length, 5);
  assert.ok(ids.every((g) => m[g].to !== g));
  assert.deepEqual(new Set(ids.map((g) => m[g].to)), new Set(ids)); // everyone receives exactly once
  assert.equal(new Set(ids.map((g) => m[g].gift)).size, 5); // and every gift is different
  const moved = ids.filter((g) => before[g] && before[g].to !== m[g].to);
  assert.equal(moved.length, 2);
  const others = [...ps, late1].filter((p) => !moved.includes(p.id));
  others.forEach((p) => noLeak(see(p).view, 'moved'));
  const mover = [...ps, late1].find((p) => p.id === moved[0]);
  assert.ok(see(mover).view.moved);
  host('next');
  assert.equal(see(late2).view.pairs.length, 1);
});

test('gifts: one person per location, but not for same-machine visits', () => {
  const { room } = R.createRoom('Host', 'gifts', '10.0.0.1');
  R.join(room, 'A', '10.0.0.2');
  assert.throws(() => R.join(room, 'B', '10.0.0.2'), /already joined this game from your location/);
  assert.throws(() => R.join(room, 'C', '10.0.0.1'), /location/);
  R.join(room, 'D', '127.0.0.1'); R.join(room, 'E', '127.0.0.1');
  const v = JSON.stringify(R.viewFor(room, room.players[0]));
  noLeak(v, '10.0.0', 'place');
  const { room: story } = R.createRoom('H', 'story', '10.0.0.3');
  R.join(story, 'X', '10.0.0.3'); // other games don't limit
});

test('gifts: a latecomer waits if every giver has already chatted', () => {
  const { room, ps, host, act, see } = setup('gifts', 3, { budget: '1' });
  ps.forEach((p, i) => act(p, { ideas: [`x${i}`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p) => act(p, { gifts: [1] }));
  const pool = see(ps[0]).view.gifts.map((g) => g.id);
  ps.forEach((p) => act(p, { want: [pool[0]], give: [pool[0]] }));
  ps.forEach((p) => act(p, { ok: true })); host('next'); // the host locks it
  ps.forEach((p) => act(p, { to: 'giftee', say: 'hi' }));
  const before = ps.map((p) => JSON.stringify(see(p).view));
  const late = R.join(room, 'Late');
  assert.throws(() => act(late, { want: [pool[0]], give: [pool[0]] }), /Suggest a new gift/);
  act(late, { ideas: ['spare'] });
  act(late, { want: [pool[0]], give: [pool[0]] });
  assert.ok(see(late).view.waitlist);
  assert.deepEqual(ps.map((p) => JSON.stringify(see(p).view)), before);
  assert.throws(() => act(late, { to: 'giftee', say: 'x' }));
});

test('gifts: 5 ideas, host-set vote count, live totals without voters, 3 to give', () => {
  const { ps, host, act, see } = setup('gifts', 3);
  assert.throws(() => act(ps[0], { ideas: ['a', 'b', 'c', 'd', 'e', 'f'] }), /up to 5/);
  act(ps[0], { ideas: ['a', 'b', 'c', 'd', 'e'] });
  ps.slice(1).forEach((p, i) => act(p, { ideas: [`z${i}`] }));
  host('next'); // the host checks the list, then voting opens
  let v = see(ps[0]).view;
  assert.equal(v.gifts.length, 7); assert.equal(v.maxVotes, 3);
  assert.throws(() => act(ps[0], { gifts: [1, 2, 3, 4] }), /up to 3/);
  act(ps[0], { gifts: [5, 6] });
  act(ps[0], { gifts: [6, 7] }); // changed their mind
  v = see(ps[1]).view;
  assert.deepEqual(v.gifts.slice(0, 2).map((g) => g.votes), [1, 1]);
  assert.deepEqual(v.mine, []);
  noLeak(v, ps[0].id);
  act(ps[1], { gifts: [7] }); act(ps[2], { gifts: [7] });
  v = see(ps[0]).view;
  assert.equal(v.phase, 'pick');
  assert.throws(() => act(ps[0], { want: [v.gifts[0].id], give: v.gifts.map((g) => g.id).concat(99) }));
});

test('gifts: votes stay open while picking, also for latecomers, and decide the list at the draw', () => {
  const { room, ps, host, act, see } = setup('gifts', 3);
  ps.forEach((p, i) => act(p, { ideas: [`a${i}`, `b${i}`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p) => act(p, { gifts: [1] }));
  assert.equal(room.g.phase, 'pick');
  const late = R.join(room, 'Late');
  assert.ok(see(late).me.seated);
  [...ps, late].forEach((p) => act(p, { gifts: [6] })); // everyone changes their mind
  let v = see(ps[0]).view;
  assert.equal(v.gifts[0].id, 6); assert.equal(v.gifts[0].votes, 4); assert.equal(v.listSize, 4);
  noLeak(v, late.id);
  [...ps, late].forEach((p) => act(p, { want: [6], give: [6] }));
  assert.equal(room.g.phase, 'agree');
  assert.equal(room.g.pool[0], 6); assert.equal(room.g.pool.length, 4);
  assert.throws(() => act(ps[0], { gifts: [1] }));
});

test('gifts: while picking, each player sees only their own votes, picks and note', () => {
  const { ps, host, act, see } = setup('gifts', 4);
  ps.forEach((p, i) => act(p, { ideas: [`i${i}`] }));
  host('next'); // the host checks the list, then voting opens
  ps.forEach((p, i) => act(p, { gifts: [i + 1] }));
  act(ps[0], { gifts: [2] });
  ps.slice(0, 3).forEach((p, i) => act(p, { want: [i + 1], give: [((i + 1) % 4) + 1], note: `secretnote${i}` }));
  ps.forEach((p, i) => {
    const v = see(p).view;
    assert.equal(v.phase, 'pick');
    ps.forEach((_, j) => { if (j !== i) noLeak(v, `secretnote${j}`); });
    if (i < 3) { assert.deepEqual(v.want, [i + 1]); assert.deepEqual(v.give, [((i + 1) % 4) + 1]); }
    assert.ok(v.gifts.every((g) => Object.keys(g).join() === 'id,label,votes'));
  });
});

test('gifts: the occasion is shown to everyone, with Secret Santa as the default', () => {
  const a = setup('gifts', 3, { occasion: 'Diwali <b>' });
  assert.equal(a.see(a.ps[1]).view.occasion, 'Diwali <b>');
  const b = setup('gifts', 3, { occasion: '  ' });
  assert.equal(b.see(b.ps[0]).view.occasion, 'Secret Santa');
});

test('gifts: votes allowed match the number of players, and voting is required before picks count', () => {
  const { room, ps, host, act, see } = setup('gifts', 4);
  ps.forEach((p, i) => act(p, { ideas: [`a${i}`, `b${i}`] }));
  host('next'); // the host checks the list, then voting opens
  assert.equal(see(ps[0]).view.maxVotes, 4);
  act(ps[0], { gifts: [1, 2, 3, 4] });
  assert.throws(() => act(ps[1], { gifts: [1, 2, 3, 4, 5] }), /up to 4/);
  ps.slice(1, 3).forEach((p) => act(p, { gifts: [1] }));
  host('next'); // the host closes the first round before ps[3] has voted
  assert.equal(room.g.phase, 'pick');
  assert.throws(() => act(ps[3], { want: [1], give: [2] }), /Vote first/);
  ps.slice(0, 3).forEach((p) => act(p, { want: [1], give: [2] }));
  assert.equal(room.g.phase, 'pick'); // still waiting for ps[3]'s vote
  assert.ok(see(ps[0]).players.find((p) => p.id === ps[3].id).todo);
  act(ps[3], { gifts: [2] });
  act(ps[3], { want: [1], give: [2] });
  assert.equal(room.g.phase, 'agree');
});

test('gifts: the host fixes, removes and adds suggestions before anyone votes', () => {
  const { room, ps, host, act, see } = setup('gifts', 3);
  ps.forEach((p, i) => act(p, { ideas: [`ok${i}`, i ? `bad${i}` : 'mugg'] }));
  assert.equal(see(ps[0]).view.phase, 'review');
  assert.equal(see(ps[1]).view.gifts, undefined); // only the host sees the list before it's final
  noLeak(see(ps[1]).view, 'ok', 'bad', 'mugg');
  assert.throws(() => act(ps[1], { gifts: [1] }), /checking the list/);
  const cur = (data) => host('curate', { data }), id = (l) => see(ps[0]).view.gifts.find((x) => x.label === l).id;
  assert.throws(() => R.perform(room, ps[1], { type: 'curate', data: { op: 'remove', id: 1 } }), /Only the host/);
  cur({ op: 'edit', id: id('mugg'), label: 'Mug' });
  for (const l of ['bad1', 'bad2']) cur({ op: 'remove', id: id(l) });
  assert.throws(() => cur({ op: 'add', label: 'MUG' }), /already on the list/);
  cur({ op: 'add', label: 'Plant' });
  assert.ok(see(ps[0]).view.gifts.every((g) => Object.keys(g).join() === 'id,label'));
  host('next');
  assert.throws(() => cur({ op: 'add', label: 'Late' }), /before voting/);
  const v = see(ps[1]).view;
  assert.equal(v.phase, 'vote');
  assert.deepEqual(v.gifts.map((g) => g.label).sort(), ['Mug', 'Plant', 'ok0', 'ok1', 'ok2']);
});

test('clips: links and times are checked, owners stay hidden until the reveal, points', async () => {
  const { videoId, seconds } = await import('../games/clips.js');
  for (const u of ['https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=42', 'youtu.be/dQw4w9WgXcQ?si=x', 'https://m.youtube.com/shorts/dQw4w9WgXcQ', 'dQw4w9WgXcQ'])
    assert.equal(videoId(u), 'dQw4w9WgXcQ', u);
  for (const u of ['https://evil.com/watch?v=dQw4w9WgXcQ', 'javascript:alert(1)', '', 'https://youtube.com/watch?v=short']) assert.equal(videoId(u), null, u);
  assert.equal(seconds('1:05'), 65); assert.equal(seconds('90'), 90); assert.equal(seconds('1:x'), null);

  const { room, ps, host, act, see } = setup('clips', 3);
  const vids = ['aaaaaaaaaa0', 'aaaaaaaaaa1', 'aaaaaaaaaa2'];
  assert.throws(() => act(ps[0], { url: 'https://vimeo.com/1', from: '0', to: '10' }), /YouTube/);
  assert.throws(() => act(ps[0], { url: vids[0], from: '0:10', to: '0:05' }), /after/);
  assert.throws(() => act(ps[0], { url: vids[0], from: '0', to: '1:31' }), /90/);
  act(ps[0], { url: vids[0], from: '0:10', to: '1:00', why: 'secretwhy0' });
  for (const p of ps.slice(1)) noLeak(see(p).view, vids[0], 'secretwhy0');
  ps.slice(1).forEach((p, j) => { const i = j + 1; act(p, { url: `https://youtu.be/${vids[i]}`, from: '0:10', to: '1:00', why: `secretwhy${i}` }); });
  for (let t = 0; t < 3; t++) {
    const owner = room.g.cur, oi = ps.findIndex((p) => p.id === owner);
    const views = ps.map((p) => see(p).view);
    for (const [k, p] of ps.entries()) {
      const v = views[k];
      assert.equal(v.phase, 'play');
      assert.equal(v.clip.vid, vids[oi]);
      noLeak(v, 'secretwhy', ...vids.filter((_, i) => i !== oi));
      if (p.id === owner) { assert.equal(v.you, true); act(p, { who: v.suspects[0].id, vibe: 'meh' }); assert.throws(() => act(p, { who: v.suspects[0].id, vibe: 'meh' })); continue; }
      assert.ok(see(p).players.find((x) => x.id === owner).todo || room.g.guesses[owner], 'owner shows as done before acting');
      assert.ok(!('you' in v) || v.you === false);
      assert.ok(!v.suspects.some((s) => s.id === p.id));
      noLeak({ ...v, suspects: null }, owner);
      assert.throws(() => act(p, { who: owner, vibe: 'nope' }));
      assert.throws(() => act(p, { who: 'nobody', vibe: 'love' }));
      act(p, { who: owner, vibe: 'love' });
    }
    const r = see(ps[0]).view;
    assert.equal(r.phase, 'reveal');
    assert.equal(r.why, `secretwhy${oi}`);
    host('next');
  }
  const v = see(ps[0]).view;
  assert.equal(v.phase, 'end');
  assert.deepEqual(v.board.map((x) => x.score), [6, 6, 6]); // 2 right guesses × 2 + 2 loves
  assert.equal(v.favourite.count, 2);
});

test('rooms: everyone reads the rules before the game begins', () => {
  const { room, player } = R.createRoom('P0', 'story');
  const ps = [player, R.join(room, 'P1'), R.join(room, 'P2')];
  const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
  const as = (p, type, d = {}) => R.perform(room, p, { type, step: see(p).step, ...d });
  as(ps[0], 'option', { key: 'timer', value: '60' });
  const lobbyStep = see(ps[0]).step;
  as(ps[0], 'start');
  const step = see(ps[1]).step;
  assert.equal(see(ps[1]).view.phase, 'intro');
  assert.equal(room.deadline, null, 'the turn timer waits for the rules');
  assert.throws(() => as(ps[1], 'act', { data: { text: 'too soon' } }), /everyone is ready/);
  as(ps[0], 'start', { step: lobbyStep }); // a double click on Start does nothing
  assert.equal(see(ps[0]).view.phase, 'intro');
  as(ps[1], 'ready');
  assert.equal(see(ps[1]).view.ready, true);
  assert.deepEqual(see(ps[0]).players.filter((p) => p.todo).map((p) => p.name), ['P0', 'P2']);
  as(ps[0], 'ready'); as(ps[2], 'ready');
  assert.equal(see(ps[1]).view.phase, 'write');
  assert.ok(room.deadline, 'the timer starts with the first turn');
  R.perform(room, ps[1], { type: 'ready', step }); // late tap is ignored
  assert.equal(see(ps[1]).view.phase, 'write');
  // the host can begin without waiting
  as(ps[0], 'lobby'); as(ps[0], 'start');
  assert.throws(() => as(ps[1], 'next'), /Only the host/);
  as(ps[0], 'next');
  assert.equal(see(ps[2]).view.phase, 'write');
});

test('rooms: from the results, play again or pick the next game; players can say what they want', () => {
  const { room, player } = R.createRoom('P0', 'truth');
  const ps = [player, R.join(room, 'P1'), R.join(room, 'P2')];
  const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
  const as = (p, type, d = {}) => R.perform(room, p, { type, step: see(p).step, ...d });
  as(ps[1], 'wish', { game: 'story' });
  as(ps[2], 'wish', { game: 'story' });
  as(ps[2], 'wish', { game: 'story' }); // tap again to take it back
  assert.deepEqual(see(ps[0]).players.map((p) => p.wish), [null, 'story', null]);
  assert.throws(() => as(ps[1], 'wish', { game: 'toString' }));
  assert.throws(() => as(ps[1], 'game', { game: 'story' }), /Only the host/);
  as(ps[0], 'option', { key: 'mode', value: 'mix' });
  as(ps[0], 'game', { game: 'truth' }); // same ticket keeps its settings
  assert.equal(see(ps[1]).opts.mode, 'mix');
  as(ps[0], 'start'); as(ps[0], 'next');
  assert.deepEqual(see(ps[1]).played, ['truth']);
  assert.ok(see(ps[0]).players.every((p) => p.wish === null), 'wishes clear when a game starts');
  assert.throws(() => as(ps[1], 'wish', { game: 'story' }), /Finish this game/);
  assert.throws(() => as(ps[0], 'game', { game: 'story' }), /Finish this game/);
  assert.throws(() => as(ps[0], 'start'), /already started/);
  room.g.phase = 'end'; // jump to the results
  as(ps[1], 'wish', { game: 'excuses' });
  const run = room.run;
  as(ps[0], 'start'); // play again
  assert.equal(see(ps[1]).view.phase, 'intro');
  assert.equal(see(ps[1]).opts.mode, 'mix');
  assert.ok(room.run > run);
  room.g.phase = 'end';
  as(ps[0], 'game', { game: 'excuses' });
  assert.equal(see(ps[1]).playing, false);
  assert.equal(see(ps[1]).game, 'excuses');
  assert.deepEqual(see(ps[2]).played, ['truth']);
});
