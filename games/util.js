import { randomInt } from 'node:crypto';

/* Every game module exports: meta, start, act, waiting, next, view.
   waiting() returns the ids still to act (empty = move on), or null when the host sets the pace.
   Game state must be plain JSON, because rooms are saved to disk. */

export class GameError extends Error {}
export const fail = (msg) => { throw new GameError(msg); };
export const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = randomInt(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
};
export const pick = (list) => list[randomInt(list.length)];
/** Clean a piece of player text; fails when empty. */
export const text = (v, max, what = 'some text') => {
  const s = typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, max) : '';
  return s || fail(`Please enter ${what} first.`);
};
export const bump = (obj, key, by = 1) => { obj[key] = (obj[key] || 0) + by; };
export const tally = (votes) => { const t = {}; for (const v of votes) bump(t, v); return t; };
export const ranked = (scores, ids, name) =>
  ids.map((id) => ({ id, name: name(id), score: scores[id] || 0 })).sort((a, b) => b.score - a.score);
