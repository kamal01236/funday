import { award, bump, fail, lines, plain, ranked, shuffle, text } from './util.js';
import { TIMER } from './timer.js';

export const meta = {
  id: 'define', name: 'Fake Definitions', min: 3, time: '3 min per word',
  blurb: 'A real but strange word. Everyone writes a fake meaning. Can you spot the real one?',
  rules: [
    'Each round shows a real English word that few people know.',
    'Write a fake meaning that sounds real. Nobody sees who wrote what until the reveal.',
    'Then all the fakes and the real meaning are shown together. Vote for the one you think is real. Your own fake isn’t on your list.',
    'Picking the real meaning is 2 points. Every vote for your fake is 1 point to you.',
    'At the end there are awards for the walking dictionary and the silver tongue.',
  ],
  options: [
    { key: 'rounds', label: 'Rounds', values: [['1', '1 word'], ['2', '2 words'], ['3', '3 words'], ['5', '5 words']], def: '3' },
    TIMER,
    { key: 'custom', label: 'Your own words, one per line, like: groak: to watch people eat, hoping to be offered some (optional)', text: 1500, long: true, def: '', secret: true },
  ],
  timed: { write: 1, vote: 1 },
};
const POINTS = { right: 2, fooled: 1 };
/** Real words and their real meanings. Keep each meaning accurate and short. */
export const WORDS = [
  ['defenestration', 'The act of throwing someone or something out of a window.'],
  ['petrichor', 'The pleasant, earthy smell of rain falling on dry ground.'],
  ['borborygmus', 'A rumbling or gurgling noise made by the stomach or intestines.'],
  ['absquatulate', 'To leave suddenly, without saying goodbye.'],
  ['snollygoster', 'A clever but dishonest person, especially a politician.'],
  ['gardyloo', 'A warning shout once used in Edinburgh before throwing waste out of a window.'],
  ['collywobbles', 'Stomach ache, or a nervous feeling in the stomach.'],
  ['lollygag', 'To waste time doing nothing much; to dawdle.'],
  ['bumfuzzle', 'To confuse or fluster someone.'],
  ['cattywampus', 'Crooked or askew; not lined up properly.'],
  ['flibbertigibbet', 'A silly, flighty person who talks too much.'],
  ['ultracrepidarian', 'Someone who gives opinions on things they know nothing about.'],
  ['quidnunc', 'A person who always wants to know the latest news and gossip.'],
  ['erinaceous', 'Of or like a hedgehog.'],
  ['pandiculation', 'Stretching and yawning at the same time, as when waking up.'],
  ['wabbit', 'Scottish for tired out and a little unwell.'],
  ['apricity', 'The warmth of the sun on a cold winter’s day.'],
  ['sesquipedalian', 'Fond of using long words; also, a very long word.'],
  ['nudiustertian', 'To do with the day before yesterday.'],
  ['groak', 'To watch people eat in silence, hoping they’ll offer you some.'],
  ['jentacular', 'To do with breakfast.'],
  ['fudgel', 'To pretend to be working when you’re not doing anything.'],
  ['grandiloquent', 'Using grand, showy language to impress people.'],
  ['mumpsimus', 'Someone who sticks to an old mistake even after being shown it’s wrong.'],
  ['psithurism', 'The rustling sound of wind in the leaves.'],
  ['scurryfunge', 'A rush to tidy the house just before visitors arrive.'],
  ['lucubration', 'Long, hard study, especially late at night.'],
  ['velleity', 'A wish so faint that you never do anything about it.'],
  ['widdershins', 'Anticlockwise; in the opposite direction to the sun’s path.'],
  ['zugzwang', 'In chess, a position where any move you make leaves you worse off.'],
  ['gongoozler', 'A person who likes watching boats go by on a canal.'],
  ['overmorrow', 'The day after tomorrow.'],
  ['interrobang', 'A punctuation mark that combines a question mark and an exclamation mark (‽).'],
  ['tmesis', 'Splitting a word by putting another word in the middle, as in “abso-blooming-lutely”.'],
  ['logomachy', 'An argument about the meaning of words.'],
  ['bibliopole', 'A person who buys and sells books, especially rare ones.'],
  ['agelast', 'A person who never laughs.'],
  ['brabble', 'To argue noisily about something unimportant.'],
  ['hobbledehoy', 'A clumsy, awkward young person.'],
  ['philtrum', 'The small groove between the nose and the upper lip.'],
];
/** "word: meaning" */
const entry = (line) => { const i = line.indexOf(':'); const w = line.slice(0, i).trim().slice(0, 40), m = line.slice(i + 1).trim().slice(0, 160); return i > 0 && w && m ? [w, m] : null; };

export function start(ids, opts) {
  const rounds = +opts.rounds || 3, own = lines(opts.custom, 200).map(entry).filter(Boolean);
  return {
    phase: 'write', n: 1, order: ids, round: 0, rounds, words: [...own, ...shuffle(WORDS)].slice(0, rounds),
    fakes: {}, ballot: [], votes: {}, scores: {}, right: {}, fooled: {},
  };
}
export function act(g, id, d) {
  if (g.phase === 'write') {
    if (g.fakes[id]) fail('Your meaning is already in.');
    const t = text(d.text, 160, 'a fake meaning');
    if (plain(t) === plain(g.words[g.round][1])) fail('That’s too close to the real meaning. Write a fake one.');
    g.fakes[id] = t;
  } else if (g.phase === 'vote') {
    if (g.votes[id] !== undefined) fail('Your vote is already in.');
    if (!Number.isInteger(d.i) || !g.ballot[d.i]) fail('Pick the meaning you think is real.');
    if (g.ballot[d.i].by === id) fail('You can’t vote for your own fake.');
    g.votes[id] = d.i;
  } else fail('Nothing to hand in right now.');
}
export function waiting(g, ids) {
  if (g.phase === 'write') return ids.filter((i) => !g.fakes[i]);
  if (g.phase === 'vote') return ids.filter((i) => g.votes[i] === undefined);
  return null;
}
export function next(g) {
  if (g.phase === 'write') {
    if (Object.keys(g.fakes).length < 2) fail('You need at least 2 fake meanings before voting.');
    // Shuffled, so the order says nothing about who handed in when. `by: null` is the real meaning.
    g.ballot = shuffle([{ by: null, text: g.words[g.round][1] }, ...Object.entries(g.fakes).map(([by, t]) => ({ by, text: t }))]);
    g.phase = 'vote';
  } else if (g.phase === 'vote') {
    for (const [id, i] of Object.entries(g.votes)) {
      const by = g.ballot[i].by;
      if (by === null) { bump(g.scores, id, POINTS.right); bump(g.right, id); } else { bump(g.scores, by, POINTS.fooled); bump(g.fooled, by); }
    }
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') {
    if (++g.round >= g.rounds) g.phase = 'end';
    else Object.assign(g, { phase: 'write', fakes: {}, ballot: [], votes: {} });
  }
  g.n++;
}
export function view(g, id, ids, name) {
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), dictionary: award(g.right, name), tongue: award(g.fooled, name) };
  const v = { phase: g.phase, round: g.round + 1, rounds: g.rounds, word: g.words[g.round][0] };
  if (g.phase === 'write') return { ...v, done: !!g.fakes[id] };
  if (g.phase === 'vote') {
    return { ...v, mine: g.votes[id] ?? null, choices: g.ballot.map((b, i) => ({ i, text: b.text, yours: b.by === id })).filter((c) => !c.yours).map(({ i, text: t }) => ({ i, text: t })) };
  }
  return {
    ...v, real: g.words[g.round][1], board: ranked(g.scores, g.order, name),
    choices: g.ballot.map((b, i) => ({
      text: b.text, real: b.by === null, by: b.by === null ? '' : name(b.by), yours: b.by === id,
      voters: g.order.filter((p) => g.votes[p] === i).map(name),
    })).sort((a, b) => b.real - a.real || b.voters.length - a.voters.length),
    nextLabel: g.round + 1 < g.rounds ? 'Next word' : 'Final scores',
  };
}
