// Rules and secrecy for Think Alike, Who Wrote That?, Odd One Out, Fake Definitions, Emoji Riddles, Host Quiz and Draw It On.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../rooms.js';
import { emojiOnly } from '../games/emoji.js';
import { strokes, MAX_POINTS } from '../games/sketch.js';
import { close } from '../games/util.js';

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
const byId = (ps, id) => ps.find((p) => p.id === id);

test('alike: no totals until everyone has picked; the most popular answer scores, ties included', () => {
  const { ps, host, act, see } = setup('alike', 4, { questions: '5', custom: 'Best snack? | Crisps | Fruit | Cake\nnot a question' });
  let v = see(ps[0]).view;
  assert.equal(v.q, 'Best snack?', 'the host’s own question comes first');
  assert.equal(v.of, 5);
  act(ps[0], { i: 0 }); act(ps[1], { i: 2 });
  act(ps[0], { i: 1 }); // can change until the question closes
  for (const p of ps) { v = see(p).view; assert.equal(v.phase, 'pick'); assert.equal(typeof v.opts[0], 'string'); assert.ok(!JSON.stringify(v).includes('count')); }
  assert.throws(() => act(ps[2], { i: 9 }), /Pick an answer/);
  act(ps[2], { i: 1 }); act(ps[3], { i: 2 }); // 1–2 tie: both count
  v = see(ps[0]).view;
  assert.equal(v.phase, 'reveal');
  assert.deepEqual(v.opts.map((o) => o.count), [0, 2, 2]);
  assert.deepEqual(v.board.map((r) => r.score), [2, 2, 2, 2]);
  for (let q = 0; q < 4; q++) { host('next'); for (const p of ps) act(p, { i: 0 }); }
  host('next');
  v = see(ps[0]).view;
  assert.equal(v.phase, 'end');
  assert.equal(v.hive.count, 5);
});

test('who: the writer guesses too, unchosen answers never show, and fooling people scores', () => {
  const { room, ps, host, act, see } = setup('who', 4, { count: '8' });
  const prompts = see(ps[0]).view.prompts;
  assert.equal(prompts.length, 3);
  assert.deepEqual(see(ps[1]).view.prompts, prompts, 'the same questions for everyone by default');
  assert.throws(() => act(ps[0], { answers: ['', ' ', ''] }), /at least one/);
  ps.forEach((p, i) => act(p, { answers: [0, 1, 2].map((k) => `secret${i}_${k}`) }));
  assert.equal(see(ps[0]).view.phase, 'guess');
  const shown = new Set();
  for (let t = 0; t < 8; t++) {
    const x = room.g.queue[room.g.cur], writer = byId(ps, x.by), views = ps.map((p) => see(p));
    shown.add(x.a);
    for (const s of views) {
      assert.equal(s.view.answer, x.a);
      assert.ok(!('you' in s.view) && !('who' in s.view), 'the guess screen never says whose it is');
      assert.equal(s.view.suspects.length, 3);
    }
    assert.ok(views[0].players.find((p) => p.id === writer.id).todo, 'the writer is waited for like everyone else');
    assert.throws(() => act(ps[1], { who: ps[1].id }), /who you think/);
    for (const p of ps) act(p, { who: (p === writer ? ps.find((q) => q !== p) : writer).id });
    const r = see(ps[0]).view;
    assert.equal(r.phase, 'reveal');
    assert.equal(r.who, writer.name);
    host('next');
  }
  const end = see(ps[0]).view;
  assert.equal(end.phase, 'end');
  assert.equal(end.board.reduce((s, r) => s + r.score, 0), 8 * 3 * 2, 'everyone right: 2 points × 3 guessers × 8 answers');
  const all = ps.flatMap((_, i) => [0, 1, 2].map((k) => `secret${i}_${k}`));
  assert.equal(shown.size, 8);
  assert.ok(new Set(room.g.queue.map((q) => q.by)).size === 4, 'everyone comes up before anyone comes up twice');
  for (const s of all.filter((a) => !shown.has(a))) noLeak(see(ps[1]), s);
});

test('odd: only your own word, clue checks, caught pays the voters, a tie lets the odd one escape', () => {
  const { room, ps, host, act, see } = setup('odd', 4, { rounds: '2', custom: 'Mango / Banana' });
  const g = room.g, odd = byId(ps, g.odd), main = g.words[0][0], other = g.words[0][1];
  assert.deepEqual([main, other].sort(), ['Banana', 'Mango']);
  for (const p of ps) {
    const v = see(p).view;
    assert.equal(v.word, p === odd ? other : main);
    assert.equal(v.blank, false);
    noLeak(see(p), p === odd ? main : other);
    noLeak(v, `"${g.odd}"`);
  }
  assert.throws(() => act(ps[0], { word: 'two words' }), /One word/);
  assert.throws(() => act(odd, { word: other.toLowerCase() + 's' }), /gives your word away/);
  ps.forEach((p, i) => act(p, { word: `clue${'abcd'[i]}` }));
  let v = see(ps[1]).view;
  assert.equal(v.phase, 'talk');
  assert.equal(v.said[0].length, 4);
  noLeak(v, `"${g.odd}"`, ps[1] === odd ? main : other);
  host('next');
  const others = ps.filter((p) => p !== odd);
  assert.throws(() => act(others[0], { who: others[0].id }), /yourself/);
  for (const p of others) act(p, { who: odd.id });
  act(odd, { who: others[0].id });
  v = see(ps[0]).view;
  assert.equal(v.phase, 'reveal');
  assert.equal(v.caught, true);
  assert.equal(v.odd, odd.name);
  assert.deepEqual(v.board.filter((r) => r.score === 2).length, 3);
  host('next');
  // round 2: a different odd one; a tie at the top lets them escape
  const odd2 = byId(ps, room.g.odd), before = room.g.scores[odd2.id] || 0;
  assert.notEqual(odd2, odd);
  for (const p of ps) act(p, { word: 'hint' });
  host('next');
  const rest = ps.filter((p) => p !== odd2);
  act(rest[0], { who: odd2.id }); act(rest[1], { who: rest[2].id }); act(rest[2], { who: rest[1].id }); act(odd2, { who: rest[0].id });
  v = see(ps[0]).view;
  assert.equal(v.caught, false);
  assert.equal(v.board.find((r) => r.id === odd2.id).score, before + 3);
  host('next');
  assert.equal(see(ps[0]).view.phase, 'end');
});

test('odd: in blank mode the odd one knows, and a caught odd one can steal with the right word', () => {
  const { room, ps, host, act, see } = setup('odd', 4, { mode: 'blank', rounds: '1' });
  const odd = byId(ps, room.g.odd), main = room.g.words[0][0];
  assert.equal(see(odd).view.word, null);
  assert.equal(see(odd).view.blank, true);
  noLeak(see(odd), main);
  for (const p of ps) act(p, { word: 'thing' });
  host('next');
  for (const p of ps) act(p, p === odd ? { who: ps.find((q) => q !== odd).id } : { who: odd.id });
  assert.equal(see(ps[0]).view.phase, 'steal');
  noLeak(see(odd), main);
  assert.throws(() => act(ps.find((q) => q !== odd), { word: main }), /Only the player/);
  act(odd, { word: main.toUpperCase() });
  const v = see(ps[0]).view;
  assert.equal(v.phase, 'reveal');
  assert.equal(v.stole, true);
  assert.equal(v.board.find((r) => r.id === odd.id).score, 3);
});

test('define: your own fake is off your list, the real one is unmarked, and fooling people scores', () => {
  const { room, ps, host, act, see } = setup('define', 3, { rounds: '1', custom: 'groak: to watch people eat, hoping to be offered some' });
  assert.equal(see(ps[0]).view.word, 'groak');
  assert.throws(() => act(ps[0], { text: 'To watch people eat, hoping to be offered some!' }), /too close/);
  ps.forEach((p, i) => act(p, { text: `fake${i}` }));
  for (const [i, p] of ps.entries()) {
    const v = see(p).view;
    assert.equal(v.choices.length, 3);
    noLeak(v, `fake${i}`, 'real', '"by"', ...ps.map((x) => x.id));
  }
  const real = room.g.ballot.findIndex((b) => b.by === null);
  const fake1 = room.g.ballot.findIndex((b) => b.by === ps[1].id);
  assert.throws(() => act(ps[1], { i: fake1 }), /your own/);
  act(ps[0], { i: real }); act(ps[1], { i: real }); act(ps[2], { i: fake1 });
  const v = see(ps[0]).view;
  assert.equal(v.phase, 'reveal');
  assert.equal(v.choices[0].real, true);
  assert.deepEqual(v.board.map((r) => [r.name, r.score]), [['P1', 3], ['P0', 2], ['P2', 0]]);
  host('next');
  assert.equal(see(ps[0]).view.dictionary.count, 1);
});

test('emoji: emojis only, the answer stays hidden, wrong guesses stay private, close spellings count', () => {
  assert.equal(emojiOnly('🚢 🧊💔'), '🚢 🧊 💔');
  assert.equal(emojiOnly('👩‍🚀🇮🇳1️⃣'), '👩‍🚀 🇮🇳 1️⃣');
  for (const bad of ['ship', '🚢1', '🚢!', '', '🚢🚢🚢🚢🚢🚢🚢🚢🚢']) assert.throws(() => emojiOnly(bad));
  assert.ok(close('the lion kng', 'The Lion King'));
  assert.ok(close('Jaws', 'jaws'));
  assert.ok(!close('Jaw', 'Jaws'), 'short answers must be exact');
  const { room, ps, host, act, see } = setup('emoji', 3);
  for (const [i, p] of ps.entries()) {
    const v = see(p).view;
    assert.ok(v.title && v.canSwap);
    if (i === 0) { const before = v.title; act(p, { swap: true }); assert.equal(see(p).view.canSwap, false); assert.throws(() => act(p, { swap: true }), /already swapped/); assert.ok(see(p).view.title !== before || room.g.pool.length === 1); }
    for (const q of ps) if (q !== p) noLeak(see(q), room.g.titles[p.id].t);
    act(p, { riddle: '🙂🎉' });
  }
  for (let t = 0; t < 3; t++) {
    const cur = byId(ps, room.g.cur), answer = room.g.titles[cur.id].t, [first, second] = ps.filter((p) => p !== cur);
    assert.throws(() => act(cur, { text: answer }), /your riddle/);
    act(first, { text: 'definitely wrong' });
    assert.deepEqual(see(first).view.tries, ['definitely wrong']);
    noLeak(see(second), 'definitely wrong');
    for (const p of ps) noLeak(see(p).view, answer);
    act(first, { text: answer.toLowerCase() });
    assert.deepEqual(see(second).view.solved, [first.name]);
    noLeak(see(second).view, answer);
    act(second, { text: answer });
    const v = see(ps[0]).view;
    assert.equal(v.phase, 'reveal', 'moves on once everyone has cracked it');
    assert.equal(v.answer, answer);
    assert.equal(v.scored, false, 'cracked by everyone: the riddler gets nothing');
    host('next');
  }
  const end = see(ps[0]).view;
  assert.equal(end.phase, 'end');
  assert.equal(end.board.reduce((s, r) => s + r.score, 0), 3 * (3 + 2));
});

test('quiz: the host runs it without a seat, and only the host sees the answer before the reveal', () => {
  const { room, player } = R.createRoom('Host', 'quiz');
  const ps = [R.join(room, 'P1'), R.join(room, 'P2'), R.join(room, 'P3')];
  const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
  const as = (p, type, d = {}) => R.perform(room, p, { type, step: see(p).step, ...d });
  assert.throws(() => as(player, 'start'), /Write some questions/);
  as(player, 'option', { key: 'questions', value: 'Capital of France? | Paris | Rome | Oslo\nbroken line' });
  assert.throws(() => as(player, 'start'), /Line 2/);
  assert.equal(room.g, null, 'bad questions change nothing');
  assert.equal(room.run, 0);
  as(player, 'option', { key: 'questions', value: 'Capital of France? | Paris | Rome | Oslo\nLargest planet? | Jupiter | Mars' });
  as(player, 'start'); as(player, 'next');
  assert.deepEqual(room.seats, ps.map((p) => p.id));
  const hv = see(player);
  assert.equal(hv.me.seated, false);
  assert.equal(hv.view.master, true);
  assert.equal(hv.view.answers[hv.view.right], 'Paris');
  for (const p of ps) { const v = see(p); assert.ok(!('right' in v.view)); noLeak(v, 'Jupiter', 'Mars'); }
  assert.throws(() => as(player, 'act', { data: { i: 0 } }), /next game/);
  const paris = room.g.qs[0].right;
  as(ps[2], 'act', { data: { i: paris } });
  as(ps[0], 'act', { data: { i: paris } });
  assert.throws(() => as(ps[0], 'act', { data: { i: (paris + 1) % 3 } }), /locked in/);
  as(ps[1], 'act', { data: { i: (paris + 1) % 3 } }); // everyone seated has answered; the host isn't waited for
  let v = see(ps[1]).view;
  assert.equal(v.phase, 'reveal');
  assert.equal(v.right, paris);
  assert.deepEqual(v.top.map((r) => [r.name, r.score]), [['P3', 3], ['P1', 2], ['P2', 0]], 'fastest third of right answers gets 1 more');
  as(player, 'next');
  // a player who takes over as host is still seated and still can't see the answer
  room.host = ps[0].id;
  v = see(ps[0]);
  assert.equal(v.view.master, false);
  assert.ok(!('right' in v.view));
  assert.equal(v.view.q, 'Largest planet?');
  assert.ok(!('questions' in v.opts), 'the host’s questions never reach a seated player');
  noLeak(v, 'Paris', 'Oslo');
});

test('sketch: drawings are checked, you see only the step before yours, stars score at the end', () => {
  assert.throws(() => strokes([]), /Draw something/);
  assert.throws(() => strokes([[0, 10]]), /didn’t come through/);
  assert.throws(() => strokes([[9, 1, 1]]), /didn’t come through/);
  assert.throws(() => strokes([[0, 1, 500]]), /didn’t come through/);
  assert.throws(() => strokes([[0, ...Array(MAX_POINTS * 2 + 2).fill(1)]]), /too detailed/);
  const { room, ps, host, act, see } = setup('sketch', 4, { steps: '4' });
  const dot = (i) => [[i, 10 + i, 20, 30, 40]];
  ps.forEach((p, i) => { assert.ok(see(p).view.idea); act(p, { text: `phrase${i}` }); });
  for (const [i, p] of ps.entries()) {
    const v = see(p).view;
    assert.equal(v.phase, 'draw');
    assert.match(v.prompt, /^phrase\d$/);
    assert.notEqual(v.prompt, `phrase${i}`, 'never your own chain twice');
    act(p, { strokes: dot(i % 4) });
  }
  for (const p of ps) {
    const v = see(p).view;
    assert.equal(v.phase, 'describe');
    assert.ok(Array.isArray(v.art));
    noLeak(v, 'phrase', ...ps.map((x) => x.id));
    act(p, { text: 'a blob' });
  }
  for (const p of ps) { const v = see(p).view; assert.equal(v.phase, 'draw'); noLeak(v, 'phrase'); act(p, { strokes: dot(0) }); }
  let v = see(ps[0]).view;
  assert.equal(v.phase, 'show');
  assert.equal(v.steps.length, 1);
  noLeak(v, ...ps.map((x) => x.id), ...ps.map((x) => `"${x.name}"`));
  assert.throws(() => act(ps[1], { k: 0 }), /whole chain/);
  host('next'); host('next'); host('next');
  v = see(ps[1]).view;
  assert.equal(v.full, true);
  const mine = v.steps.find((s) => s.yours).k, other = v.steps.find((s) => !s.yours && !s.skipped).k;
  assert.throws(() => act(ps[1], { k: mine }), /your own/);
  act(ps[1], { k: other });
  for (let i = 0; i < 3 * 4 + 1; i++) host('next');
  v = see(ps[0]).view;
  assert.equal(v.phase, 'end');
  assert.equal(v.board.reduce((s, r) => s + r.score, 0), 2);
  assert.equal(v.chains.length, 1);
  assert.ok(v.chains[0].steps.every((s) => s.by));
  assert.ok(JSON.stringify(room.g).length < 50_000);
});

test('secrets: a latecomer who becomes host never sees quiz answers or the host’s secret settings', () => {
  const { room, player } = R.createRoom('Host', 'quiz');
  const ps = [R.join(room, 'P1'), R.join(room, 'P2')];
  const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
  const as = (p, type, d = {}) => R.perform(room, p, { type, step: see(p).step, ...d });
  as(player, 'option', { key: 'questions', value: 'Q1? | SECRET_RIGHT | W1\nQ2? | SECRET_TWO | W2' });
  assert.equal(see(player).opts.questions.includes('SECRET_RIGHT'), true, 'the host sees their questions in the lobby');
  noLeak(see(ps[0]).opts, 'SECRET');
  as(player, 'start'); as(player, 'next');
  const late = R.join(room, 'Late');
  room.host = late.id; // takes over while the quizmaster is offline
  const v = see(late);
  assert.equal(v.view.master, false);
  assert.ok(!('right' in v.view));
  noLeak(v.opts, 'SECRET'); // the answers of question 1 are on screen for everyone, but not which is right
  noLeak(v, 'SECRET_TWO', 'Q2?');
  room.host = player.id;
  assert.equal(see(player).view.master, true, 'the quizmaster gets it back on returning');
});

test('secrets: the host’s own pairs and meanings never reach players, in the lobby or in the game', () => {
  for (const [game, custom, secret] of [['odd', 'Mango / SECRETWORD', 'SECRETWORD'], ['define', 'groak: SECRET MEANING', 'SECRET MEANING']]) {
    const { room, player } = R.createRoom('Host', game);
    const ps = [player, ...['P1', 'P2', 'P3'].map((n) => R.join(room, n))];
    const see = (p) => JSON.parse(JSON.stringify(R.viewFor(room, p)));
    R.perform(room, player, { type: 'option', step: see(player).step, key: 'custom', value: custom });
    noLeak(see(ps[1]), secret);
    R.perform(room, player, { type: 'start', step: see(player).step });
    noLeak(see(ps[1]).opts, secret);
    noLeak(see(player).opts, secret); // the host plays, so not even during the game
  }
});

test('who: in mixed mode the host’s own questions don’t follow the join order', () => {
  let firstGotFirst = 0;
  for (let i = 0; i < 40; i++) {
    const { room, ps } = setup('who', 4, { prompts: 'mixed', custom: 'c1\nc2\nc3\nc4\nc5\nc6' });
    if (room.g.prompts[ps[0].id].join() === 'c1,c2,c3') firstGotFirst++;
  }
  assert.ok(firstGotFirst < 10, 'the first to join doesn’t reliably get the first lines');
});

test('emoji: a swap never deals a title someone else holds', () => {
  for (let i = 0; i < 20; i++) {
    const { room, ps, act } = setup('emoji', 6, { category: 'films' });
    act(ps[0], { swap: true });
    const titles = Object.values(room.g.titles).map((x) => x.t);
    assert.equal(new Set(titles).size, titles.length);
  }
});
