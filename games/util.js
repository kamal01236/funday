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
/** Text for comparing answers: lower case, no accents, punctuation or extra spaces, and no leading "the", "a" or "an". */
export const plain = (s) => String(s ?? '').normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim().replace(/^(the|a|an) /, '');
/** How many single-letter edits turn one text into the other. */
export function distance(a, b) {
  let row = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const nxt = [i];
    for (let j = 1; j <= b.length; j++) nxt[j] = Math.min(row[j] + 1, nxt[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = nxt;
  }
  return row[b.length];
}
/** Right if the same once made plain, or within 2 letters for answers longer than 6. */
export const close = (guess, answer) => {
  const g = plain(guess).replace(/ /g, ''), a = plain(answer).replace(/ /g, '');
  return !!g && (g === a || (a.length > 6 && distance(g, a) <= 2));
};
/** The people with the highest count, or null if nobody scored. */
export const award = (counts, name) => {
  const top = Math.max(0, ...Object.values(counts));
  return top ? { names: Object.keys(counts).filter((k) => counts[k] === top).map(name), count: top } : null;
};
/** Lines of the host's own content, split on a separator, keeping only lines with the right number of parts. */
export const lines = (s, max = 200) => String(s ?? '').split('\n').map((l) => l.trim().slice(0, max)).filter(Boolean);
