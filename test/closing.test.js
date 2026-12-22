import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../rooms.js';

const MIN = 60_000;
function make() {
  const { room, player } = R.createRoom('P0', 'story');
  const other = R.join(room, 'P1');
  return { room, player, other, see: (p) => R.viewFor(room, p) };
}

test('closing: a room warns in its last 10 minutes, once, and closes after 2 hours', () => {
  const { room, player, see } = make(), made = Date.now();
  assert.equal(see(player).closesIn, null, 'no warning yet');
  assert.deepEqual(R.expire(made + 109 * MIN), { closed: [], warned: [] });
  assert.deepEqual(R.expire(made + 111 * MIN).warned, [room]);
  assert.deepEqual(R.expire(made + 112 * MIN).warned, [], 'only once');
  room.closesAt = Date.now() + 5 * MIN;
  assert.ok(see(player).closesIn > 4 * MIN && see(player).closesIn <= 5 * MIN, 'everyone sees the countdown');
  const { closed } = R.expire(made + 121 * MIN);
  assert.deepEqual(closed, [room]);
  assert.equal(room.ended, 'time', 'so open tabs can say why');
  assert.ok(!R.rooms.has(room.code));
});

test('closing: anyone can add an hour during the warning, and a second tap adds nothing', () => {
  const { room, player, other, see } = make();
  const before = room.closesAt;
  R.perform(room, other, { type: 'extend' });
  assert.equal(room.closesAt, before, 'too early to extend');
  room.closesAt = Date.now() + 5 * MIN;
  const at = room.closesAt;
  R.perform(room, other, { type: 'extend' });
  assert.equal(room.closesAt, at + 60 * MIN);
  assert.equal(see(player).closesIn, null, 'the warning goes for everyone');
  R.perform(room, player, { type: 'extend' });
  assert.equal(room.closesAt, at + 60 * MIN, 'tapped at the same time');
  assert.deepEqual(R.expire(at + 30 * MIN).closed, []);
});

test('closing: rooms saved before there was a limit get 2 hours from now', () => {
  const { room } = make();
  delete room.closesAt;
  const now = Date.now();
  R.expire(now);
  assert.equal(room.closesAt, now + R.ROOM_MS);
});
