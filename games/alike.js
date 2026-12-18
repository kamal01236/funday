import { award, bump, fail, lines, ranked, shuffle } from './util.js';

export const meta = {
  id: 'alike', name: 'Think Alike', min: 3, time: '30 s per question',
  blurb: 'Don’t say what you think. Pick what most of your team will pick.',
  rules: [
    'Each question has a few answers. Pick the one you think most of the team will pick, not your own favourite.',
    'Nobody sees anyone’s pick until everyone has picked. You can change yours until then.',
    'Picking the most popular answer is 2 points. If answers tie for most, they all count.',
    'Picked something nobody else did? No points, but you’re a lone wolf.',
    'Most points at the end wins. There are awards for the hive mind and the lone wolf.',
  ],
  options: [
    { key: 'questions', label: 'Questions', values: [['5', '5 questions'], ['10', '10 questions'], ['15', '15 questions']], def: '10' },
    { key: 'timer', label: 'Time for each question', values: [['20', '20 seconds'], ['30', '30 seconds'], ['45', '45 seconds'], ['0', 'No timer']], def: '20' },
    { key: 'custom', label: 'Your own questions, one per line, like: Best snack? | Crisps | Fruit | Cake (optional)', text: 2000, long: true, def: '' },
  ],
  timed: { pick: 1 },
};
const POINTS = 2;
export const QUESTIONS = [
  'Best length for a meeting? | 15 minutes | 30 minutes | 45 minutes | No meeting at all',
  'Best day of the working week? | Monday | Wednesday | Thursday | Friday',
  'Camera on in video calls? | Always | Only when presenting | Only if others do | Never',
  'The perfect team outing? | Lunch | Bowling | Escape room | A day off instead',
  'Best time to start work? | 7 am | 9 am | 10 am | Whenever',
  'Most annoying office sound? | Loud typing | Phone calls | Chewing | The printer',
  'Best way to say thanks to a colleague? | Coffee | A message | Cake | Public praise',
  'The office kitchen’s biggest crime? | Unwashed mugs | Stolen lunch | Empty coffee | Strong smells',
  'Ideal number of tabs open? | Under 5 | 5 to 10 | 10 to 30 | I’ve lost count',
  'Best lunch at your desk? | Sandwich | Salad | Leftovers | Noodles',
  'Where do the best ideas come? | In the shower | On a walk | In meetings | At 3 am',
  'Best emoji to end a work chat? | 👍 | 🙏 | 😂 | 🎉',
  'Most useful office supply? | Sticky notes | A good pen | A notebook | Headphones',
  'Morning drink? | Coffee | Tea | Water | Juice',
  'How do you reply to an email you’ve ignored for a week? | “Sorry for the delay” | “Just seeing this” | Pretend it’s fresh | Never reply',
  'Best superpower at work? | Reading minds | Pausing time | Being in two places | Instant sleep',
  'The best kind of holiday? | Beach | Mountains | City | Staying home',
  'Pick a team mascot | A dog | A cat | A penguin | A dragon',
  'The best snack for a long meeting? | Biscuits | Fruit | Crisps | Chocolate',
  'Most overused office phrase? | “Let’s circle back” | “Quick call?” | “Per my last email” | “Any updates?”',
  'Phone on your desk? | Face up | Face down | In a drawer | What desk?',
  'Best background music for work? | None | Lo-fi | Film music | Anything loud',
  'The weekend starts on…? | Friday lunch | Friday 5 pm | Saturday morning | It never really does',
  'Favourite pizza topping? | Cheese only | Mushroom | Pepperoni | Pineapple',
  'Best way to learn something new? | A video | A book | Someone shows me | Just try it',
  'Best seat in a meeting room? | Near the door | Near the screen | Near the snacks | Online',
  'Tidiest kind of desk? | Clear and empty | Organised piles | Creative chaos | No desk, just a laptop',
  'What wins a team quiz? | General knowledge | Pop culture | Sport | Pure luck',
  'Best part of a work trip? | The hotel | The food | The new place | Coming home',
  'Most important thing in a new office? | Good coffee | Natural light | Quiet rooms | Fast Wi-Fi',
  'Ideal lunch break? | 30 minutes | 45 minutes | An hour | Lunch? At my desk',
  'Best way to celebrate a launch? | Cake | Team lunch | An early finish | Go straight to the next thing',
  'Which animal works hardest? | Ant | Bee | Beaver | Horse',
  'The best season? | Spring | Summer | Autumn | Winter',
  'The first thing you do at work? | Check email | Make a drink | Chat | Check the calendar',
  'Best excuse to leave a call early? | Another meeting | Bad connection | The doorbell | Just leave',
  'Most loved office perk? | Free snacks | Flexible hours | Working from home | Birthday off',
  'Favourite way to take notes? | Paper | Phone | Laptop | Memory',
  'Best board game night snack? | Popcorn | Nachos | Sweets | Fruit',
  'If the office had a pet, what should it be? | A goldfish | A cat | A tortoise | A parrot',
];

/** "Question? | answer | answer …" with 2–4 answers. */
const parse = (line) => {
  const [q, ...opts] = line.split('|').map((s) => s.trim()).filter(Boolean);
  return q && opts.length >= 2 && opts.length <= 4 ? { q: q.slice(0, 140), opts: opts.map((o) => o.slice(0, 60)) } : null;
};

export function start(ids, opts) {
  const own = lines(opts.custom, 400).map(parse).filter(Boolean);
  const count = +opts.questions || 10;
  return {
    phase: 'pick', n: 1, order: ids, at: 0,
    qs: [...own, ...shuffle(QUESTIONS).map(parse)].slice(0, count),
    picks: {}, last: null, scores: {}, hits: {}, lone: {},
  };
}
export function act(g, id, d) {
  if (g.phase !== 'pick') fail('Nothing to pick right now.');
  if (!Number.isInteger(d.i) || !g.qs[g.at].opts[d.i]) fail('Pick an answer.');
  g.picks[id] = d.i; // can be changed until the question closes
}
export const waiting = (g, ids) => (g.phase === 'pick' ? ids.filter((i) => g.picks[i] === undefined) : null);

export function next(g) {
  if (g.phase === 'pick') {
    const counts = g.qs[g.at].opts.map((_, i) => Object.values(g.picks).filter((p) => p === i).length);
    const top = Math.max(...counts), picked = Object.keys(g.picks).length;
    for (const [id, i] of Object.entries(g.picks)) {
      if (top && counts[i] === top) { bump(g.scores, id, POINTS); bump(g.hits, id); }
      else if (counts[i] === 1 && picked > 2) bump(g.lone, id);
    }
    g.last = { counts, top, picks: { ...g.picks } };
    g.phase = 'reveal';
  } else if (g.phase === 'reveal') {
    if (++g.at >= g.qs.length) g.phase = 'end';
    else Object.assign(g, { phase: 'pick', picks: {}, last: null });
  }
  g.n++;
}
export function view(g, id, ids, name) {
  if (g.phase === 'end') return { phase: 'end', board: ranked(g.scores, g.order, name), hive: award(g.hits, name), lone: award(g.lone, name) };
  const q = g.qs[g.at], v = { phase: g.phase, at: g.at + 1, of: g.qs.length, q: q.q };
  if (g.phase === 'pick') return { ...v, opts: q.opts, mine: g.picks[id] ?? null }; // no totals until everyone has picked
  const { counts, top, picks } = g.last;
  return {
    ...v, mine: picks[id] ?? null, board: ranked(g.scores, g.order, name),
    opts: q.opts.map((text, i) => ({ text, count: counts[i], top: !!top && counts[i] === top, names: g.order.filter((p) => picks[p] === i).map(name) })),
    nextLabel: g.at + 1 < g.qs.length ? 'Next question' : 'Final scores',
  };
}
