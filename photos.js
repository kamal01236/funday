// Photos players upload during a game. Files live beside the saved rooms, never inside them, and only while the game needs them.
import fs from 'node:fs';
import path from 'node:path';
import { randomBytes } from 'node:crypto';
import { fail } from './games/util.js';

export const MAX_BYTES = 300_000, MAX_SIDE = 1200, MAX_TOTAL = 200_000_000; // one photo, its longest side, every photo on the server

const held = new Map(); // room code -> Map(photo id -> bytes)
let dir = null, total = 0;
const fileOf = (code, id) => path.join(dir, code, `${id}.jpg`);

/** Width and height of a JPEG, or null if it isn't one. */
export function jpegSize(b) {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const m = b[i + 1];
    if (m === 0xff) { i++; continue; } // padding
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
    const len = b.readUInt16BE(i + 2);
    if (len < 2 || m === 0xda) return null;
    i += 2 + len;
  }
  return null;
}

/** Find what an earlier run left behind. Call once at startup, then tidy(). */
export function open(folder) {
  dir = folder; held.clear(); total = 0;
  if (!fs.existsSync(dir)) return;
  for (const code of fs.readdirSync(dir)) {
    const set = new Map();
    for (const f of fs.readdirSync(path.join(dir, code))) {
      const { size } = fs.statSync(path.join(dir, code, f));
      set.set(path.basename(f, '.jpg'), size); total += size;
    }
    held.set(code, set);
  }
}
/** Save a photo and return its id: long and random, so it can't be guessed. */
export function add(code, bytes) {
  const size = jpegSize(bytes);
  if (!size || !size.w || !size.h) fail('That photo can’t be read. Try another one.');
  if (bytes.length > MAX_BYTES || Math.max(size.w, size.h) > MAX_SIDE) fail('That photo is too big. Try another one.');
  if (total + bytes.length > MAX_TOTAL) fail('The server has no room for more photos right now. Try again later.');
  const id = randomBytes(18).toString('base64url');
  fs.mkdirSync(path.join(dir, code), { recursive: true });
  fs.writeFileSync(fileOf(code, id), bytes, { mode: 0o600 });
  if (!held.has(code)) held.set(code, new Map());
  held.get(code).set(id, bytes.length); total += bytes.length;
  return id;
}
export const read = (code, id) => (held.get(code)?.has(id) ? fs.readFileSync(fileOf(code, id)) : null);

/** Delete every photo no game still uses. `used(code)` gives the ids a room needs. */
export function tidy(used) {
  for (const [code, set] of held) {
    const keep = new Set(used(code));
    for (const [id, size] of set) {
      if (keep.has(id)) continue;
      try { fs.rmSync(fileOf(code, id), { force: true }); } catch (e) { console.error('Could not delete a photo:', e.message); continue; }
      set.delete(id); total -= size;
    }
    if (!set.size) { held.delete(code); fs.rmSync(path.join(dir, code), { recursive: true, force: true }); }
  }
}
