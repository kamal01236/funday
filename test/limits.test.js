import test from 'node:test';
import assert from 'node:assert/strict';
import { allow, forget, addressOf, RULES } from '../limits.js';

test('an address is stopped after the limit, and allowed again in the next window', () => {
  const { max, ms } = RULES.create, t = 1_000_000;
  for (let i = 0; i < max; i++) assert.equal(allow('create', '10.0.0.1', t), true);
  assert.equal(allow('create', '10.0.0.1', t + 1), false);
  assert.equal(allow('create', '10.0.0.2', t + 1), true, 'other addresses are counted separately');
  assert.equal(allow('join', '10.0.0.1', t + 1), true, 'each rule is counted separately');
  forget(t + ms);
  assert.equal(allow('create', '10.0.0.1', t + ms), true);
});

test('the forwarded address is used only behind a trusted proxy, and only the entry the proxy added', () => {
  const req = { headers: { 'x-forwarded-for': '1.1.1.1, 2.2.2.2' }, socket: { remoteAddress: '127.0.0.1' } };
  assert.equal(addressOf(req, false), '127.0.0.1');
  assert.equal(addressOf(req, true), '2.2.2.2');
  assert.equal(addressOf({ headers: {}, socket: { remoteAddress: '127.0.0.1' } }, true), '127.0.0.1');
});
