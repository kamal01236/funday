const app = document.getElementById('app');
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const n = (count, word) => `${count} ${word}${count === 1 ? '' : 's'}`;
const store = {
  get: (k) => { try { return localStorage.getItem(`funday:${k}`); } catch { return null; } },
  set: (k, v) => { try { v === null ? localStorage.removeItem(`funday:${k}`) : localStorage.setItem(`funday:${k}`, v); } catch { /* private mode */ } },
};

let games = [], share = '';
let S = null;          // latest state from the server
let token = null, code = null, stream = null;
let ui = { step: null }; // this player's unsent picks, reset each step
let drafts = {};       // unsent text, so a live update never wipes what you're typing

let toastTimer;
function toast(msg) {
  clearTimeout(toastTimer);
  $('#toast').textContent = msg;
  toastTimer = setTimeout(() => { $('#toast').textContent = ''; }, 5000);
}
async function api(path, data) {
  let res;
  try {
    res = await fetch(`/api${path}`, data ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data) } : {});
  } catch { throw new Error('Can’t reach the game. Check your connection.'); }
  const out = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(out.error || 'Something went wrong. Try again.'), { status: res.status });
  return out;
}
let queue = Promise.resolve(); // one at a time, so a setting always lands before Start
function doIt(type, extra = {}) {
  const url = `/rooms/${code}/do`, body = { token, type, step: S?.step, ...extra };
  return (queue = queue.then(async () => {
    try { await api(url, body); return true; } catch (e) { toast(e.message); return false; }
  }));
}
const act = (data) => doIt('act', { data });
const gameOf = (id) => games.find((g) => g.id === id);
const rules = (g) => `<ol class="rules">${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>`;
const brand = '<a class="brand" href="/"><img src="/icon.svg" alt="">Fun Day</a>';

/* ---------- home and joining ---------- */
function home(msg) {
  stream?.close(); S = null; code = null;
  document.body.removeAttribute('data-game');
  document.title = 'Fun Day: team games';
  app.innerHTML = `<header class="top">${brand}</header><main>
    <div class="hero">
      <div><h1>Pick a game. Share the code. Play.</h1><p>Five quick games for your team. No sign-up: everyone joins from their own phone or laptop.</p><p class="later">Not sure yet? <button class="btn night" data-do="create" data-id="">Open a room</button> and choose together.</p></div>
      <form class="stub" data-form="find"><label for="code">Got a code?</label><input id="code" maxlength="5" autocomplete="off" autocapitalize="characters" spellcheck="false" required><button class="btn main">Join game</button></form>
    </div>
    <div class="tickets">${games.map((g) => `<article class="ticket" data-game="${g.id}"><div><h2>${esc(g.name)}</h2><p>${esc(g.blurb)}</p><p class="meta">${g.min}+ players, ${esc(g.time)}</p><details><summary>How to play</summary>${rules(g)}</details></div><div class="tear"><button class="btn main" data-do="create" data-id="${g.id}" aria-label="Start ${esc(g.name)}">Start</button></div></article>`).join('')}</div>
  </main>`;
  if (msg) toast(msg);
}
/** Ask for a name, then create or join. */
function askName({ title, text, button, game, submit, cancel }) {
  const d = document.createElement('dialog');
  if (game) d.dataset.game = game;
  d.setAttribute('aria-labelledby', 'ask');
  d.innerHTML = `<form><h2 id="ask">${esc(title)}</h2><p>${esc(text)}</p><div class="field"><label for="name">Your name</label><input id="name" maxlength="20" autocomplete="nickname" required value="${esc(store.get('name') || '')}"></div><p class="err" role="alert"></p><div class="row"><button class="btn main">${esc(button)}</button><button type="button" class="btn">Cancel</button></div></form>`;
  document.body.append(d);
  let ok = false;
  $('form', d).addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('#name', d).value.trim(), go = $('.main', d);
    go.disabled = true;
    try {
      const r = await submit(name);
      ok = true; store.set('name', name); store.set(r.code, r.token); d.close();
      if (window.fundayAds) return location.assign(`/${r.code}`); // full load drops the ad script (D-22)
      history.pushState({}, '', `/${r.code}`); enter(r.code, r.token);
    } catch (err) { $('.err', d).textContent = err.message; go.disabled = false; }
  });
  $('[type=button]', d).onclick = () => d.close();
  d.addEventListener('close', () => { d.remove(); if (!ok) cancel?.(); });
  d.showModal();
}
async function open() {
  const c = location.pathname.slice(1).toUpperCase();
  document.querySelectorAll('dialog').forEach((d) => d.remove());
  if (!c) return home();
  const t = store.get(c);
  if (t) return enter(c, t);
  let room;
  try { room = await api(`/rooms/${encodeURIComponent(c)}`); }
  catch (e) { history.replaceState({}, '', '/'); return home(e.message); }
  home();
  const back = () => { history.replaceState({}, '', '/'); };
  askName({
    title: `Join room ${room.code}`, game: room.game, button: 'Join', cancel: back,
    text: room.playing ? `A game of ${gameOf(room.game).name} is going. You’ll join the next one.` : `Up next: ${gameOf(room.game).name}. The host can still change it.`,
    submit: (name) => api(`/rooms/${room.code}/join`, { name }),
  });
}
function enter(c, t) {
  stream?.close();
  code = c; token = t; S = null; ui = { step: null }; drafts = {};
  app.innerHTML = `<header class="top">${brand}</header><p>Joining…</p>`;
  connect();
}
function receive(d) {
  if (d.gone) return gone('You’re no longer in that room.');
  if (d.react) return float(d.react);
  S = d; S.until = d.timeLeft === null ? null : Date.now() + d.timeLeft; render();
}
let polling = false; // some proxies (Cloudflare quick tunnels) hold the event stream back, so ask for updates instead
function connect() {
  if (polling) return poll();
  const es = stream = new EventSource(`/api/rooms/${code}/events?token=${encodeURIComponent(token)}`);
  let heard = false; // the server sends the room at once, so silence means the stream is being held back
  setTimeout(() => { if (!heard && es === stream && es.readyState === EventSource.OPEN) { es.close(); polling = true; connect(); } }, 5000);
  es.onmessage = (e) => { heard = true; receive(JSON.parse(e.data)); };
  es.onerror = async () => {
    const off = $('#offline'); if (off) off.hidden = false;
    if (es.readyState !== EventSource.CLOSED) return; // the browser is already retrying
    try { await api(`/rooms/${code}`); } catch (e) { if (e.status === 404 && es === stream) return gone('That room has closed.'); }
    setTimeout(() => { if (es === stream && code) connect(); }, 3000);
  };
}
function poll() {
  const me = stream = { close() { me.closed = true; } };
  (async function loop(v) {
    while (!me.closed) {
      try {
        const r = await api(`/rooms/${code}/poll?token=${encodeURIComponent(token)}${v === undefined ? '' : `&v=${v}`}`);
        if (me.closed) return;
        v = r.v; receive(r.data);
      } catch (e) {
        if (me.closed) return;
        const off = $('#offline'); if (off) off.hidden = false;
        if (e.status === 404) return gone('That room has closed.');
        await new Promise((ok) => setTimeout(ok, 3000)); v = undefined;
      }
    }
  })();
}
function gone(msg) { store.set(code, null); history.replaceState({}, '', '/'); home(msg); }

/* ---------- room ---------- */
const link = () => `${share || location.origin}/${S.code}`;
function setHTML(el, html) { // touch the page only when something changed
  if (el._html === html) return;
  const a = document.activeElement, id = el.contains(a) && a.id, sel = id && 'selectionStart' in a ? [a.selectionStart, a.selectionEnd] : null;
  el.innerHTML = el._html = html;
  for (const f of el.querySelectorAll('[data-draft]')) f.value = drafts[`${S.step}|${f.id}`] ?? f.value;
  if (id) { const f = document.getElementById(id); f?.focus({ preventScroll: true }); if (sel && f?.setSelectionRange) try { f.setSelectionRange(...sel); } catch { /* not a text box */ } }
}
function render() {
  const g = gameOf(S.game);
  document.body.dataset.game = S.game;
  document.title = `${g.name}, room ${S.code}`;
  if (!$('#stage')) {
    app.innerHTML = `<header class="top">${brand}<div class="code"><span>Join code</span><b>${esc(S.code)}</b><button class="btn night" data-do="copy">Copy link</button></div></header>
      <div class="banner" id="offline" hidden>Connection lost. Reconnecting…</div><div id="notice"></div>
      <div class="room"><main class="stage"><p class="clock" id="clock" hidden></p><div id="clip"></div><div id="stage"></div><div id="controls"></div>
        <div class="reacts" role="group" aria-label="React">${S.reactions.map((r) => `<button type="button" data-do="react" data-id="${r}" aria-label="React ${r}">${r}</button>`).join('')}</div></main>
      <aside class="side" id="side"></aside></div><div class="floaters" aria-hidden="true"></div>`;
  }
  $('#offline').hidden = true;
  const fresh = ui.step !== S.step, first = ui.step === null;
  const scene = `${S.step.split('.')[0]}:${S.view?.phase}`, newScene = scene !== ui.scene;
  if (fresh) { ui = { step: S.step, scene }; for (const k of Object.keys(drafts)) if (!k.startsWith(`${S.step}|`)) delete drafts[k]; }
  setHTML($('#notice'), notice());
  setHTML($('#stage'), stage(g));
  mountClip();
  setHTML($('#controls'), controls(g));
  setHTML($('#side'), side());
  tickClock();
  if (newScene) document.querySelectorAll('.confetto').forEach((c) => c.remove()); // the party's over
  if (fresh && !first && S.view?.phase === 'end') confetti();
  if (newScene && !first) {
    const st = $('#stage');
    st.classList.remove('enter'); void st.offsetWidth; st.classList.add('enter');
    $('h2', st)?.focus({ preventScroll: true });
    if (st.getBoundingClientRect().top < 0) st.scrollIntoView();
  }
}
/** The video sits outside #stage, so picking a guess never restarts it. */
function mountClip(again) {
  const el = $('#clip'), c = S.playing && S.me.seated ? S.view?.clip : null;
  const src = c ? `https://www.youtube-nocookie.com/embed/${encodeURIComponent(c.vid)}?start=${c.from}&end=${c.to}&autoplay=1&rel=0&playsinline=1` : '';
  const key = src && `${S.step}|${src}`;
  if (!again && el.dataset.key === (key || '')) return;
  el.dataset.key = key || '';
  el.innerHTML = src ? `<iframe src="${esc(src)}" title="The clip" allow="autoplay; encrypted-media; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>` : '';
}
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const redrawStage = () => setHTML($('#stage'), stage(gameOf(S.game)));
function notice() {
  let h = S.notice ? `<div class="banner">${esc(S.notice)}</div>` : '';
  if (S.hostAway && !S.me.host) h += '<div class="banner">The host is offline.<button class="btn" id="claim" data-do="claim">Become host</button></div>';
  return h;
}
function side() {
  return `<h2>${n(S.players.length, 'player')}</h2><ul class="people">${S.players.map((p) => {
    const reading = S.view?.phase === 'intro';
    const tags = [p.id === S.me.id && 'you', p.host && 'host', !p.online && 'offline', !p.seated && 'next game', S.waiting && p.seated && (p.todo ? (reading ? 'reading…' : 'thinking…') : (reading ? 'ready' : 'done'))].filter(Boolean).join(', ');
    return `<li class="${p.online ? '' : 'off'}">${avatar(p)}<span>${esc(p.name)}</span><span class="tag">${tags}</span>${S.me.host && p.id !== S.me.id ? `<button data-do="kick" data-id="${p.id}" id="kick-${p.id}" aria-label="Remove ${esc(p.name)}">Remove</button>` : ''}</li>`;
  }).join('')}</ul><button class="link" id="leave" data-do="leave">Leave room</button>`;
}
function controls(g) {
  const host = S.me.host, v = S.view;
  if (!S.playing) {
    const short = g.min - S.players.length;
    if (!host) return '<p>Waiting for the host to start.</p>';
    return `${short > 0 ? `<p>${n(short, 'more player')} needed. Share the code or link above.</p>` : ''}<div class="row"><button class="btn main" id="start" data-do="start" ${short > 0 ? 'disabled' : ''}>Start game</button></div>`;
  }
  if (v.phase === 'end') {
    if (host) return `<h3>What’s next?</h3><div class="row"><button class="btn main" id="rematch" data-do="start">Play ${esc(g.name)} again</button><button class="link" id="lobby" data-do="lobby">Back to lobby</button></div><p class="hint">Or pick another game. You can change its settings before it starts.</p>${minis('Pick the next game')}`;
    return `<h3>What’s next?</h3><p>The host picks. Tap a ticket to say what you’d like to play next.</p>${minis('Say what you’d like to play next')}`;
  }
  const todo = S.players.filter((p) => p.todo).map((p) => (p.id === S.me.id ? 'you' : p.name));
  const seated = S.players.filter((p) => p.seated).length, doneCount = seated - todo.length;
  const word = v.phase === 'intro' ? 'ready' : 'done';
  const bar = S.waiting ? `<div class="progress" role="progressbar" aria-label="${word === 'ready' ? 'Ready' : 'Done'}" aria-valuemin="0" aria-valuemax="${seated}" aria-valuenow="${doneCount}"><span class="w${Math.round((doneCount / seated) * 20) * 5}"></span></div><p class="hint">${doneCount} of ${seated} ${word}</p>` : '';
  const waitFor = `Waiting for ${esc(todo.length > 5 ? `${todo.length} people` : list(todo))}.`;
  if (v.phase === 'intro') {
    const mine = S.me.seated && !v.ready ? '<button class="btn main" id="ready" data-do="ready">I’m ready</button>' : '';
    return `${bar}<p>${S.me.seated ? (v.ready ? 'You’re ready. ' : 'Read the rules, then tap “I’m ready”. ') : ''}The game begins when everyone is ready${host ? ', or when you start it' : ''}. ${todo.length ? waitFor : ''}</p>
      <div class="row">${mine}${host ? `<button class="btn" id="go" data-do="next">Start now</button><button class="link" id="end" data-do="end">End game</button>` : ''}</div>`;
  }
  const status = S.waiting ? `${bar}${waitFor}` : v.phase === 'done' ? 'The draw is locked.' : host ? 'You set the pace.' : 'Waiting for the host.';
  const flips = host ? (v.switches ?? []).map((x) => `<button class="btn" id="flip-${x.key}" data-do="flip" data-id="${x.key}" aria-pressed="${x.on}">Turn ${esc(x.label)} ${x.on ? 'off' : 'on'}</button>`).join('') : '';
  const noes = host && v.noes !== undefined ? `<p>${v.noes ? `${esc(n(v.noes, 'player'))} asked for a new draw. Draw again, or lock it as it is.` : 'Everyone agreed.'}</p>` : '';
  const again = host && v.canRedraw ? `<button class="btn" id="redraw" data-do="redraw">Draw again${v.phase === 'done' ? ' (clears the Santa chat)' : ''}</button>` : '';
  return `${noes}<p>${status}</p>${host ? `<div class="row">${flips}${again}${S.waiting ? '<button class="btn" id="skip" data-do="skip">Continue without them</button>' : `<button class="btn ${v.phase === 'done' ? '' : 'main'}" id="next" data-do="next">${esc(v.nextLabel)}</button>`}<button class="link" id="end" data-do="end">End game</button></div>` : ''}`;
}
const h2 = (t, kicker) => `${kicker ? `<p class="kicker">${kicker}</p>` : ''}<h2 tabindex="-1">${t}</h2>`;
const sent = (msg) => `<p><strong>${msg}</strong></p>`;
const board = (rows, extra) => `<div class="scroll"><table class="board"><thead><tr><th scope="col">Player</th>${extra ? '<th scope="col">Awards</th>' : ''}<th scope="col">Points</th></tr></thead><tbody>${rows.map((r) => `<tr class="${r.score && r.score === rows[0].score ? 'first' : ''}"><td>${esc(r.name)}</td>${extra ? `<td>${extra(r)}</td>` : ''}<td>${r.score}</td></tr>`).join('')}</tbody></table></div>`;
const champs = (rows) => (rows[0]?.score ? `${esc(list(rows.filter((r) => r.score === rows[0].score).map((r) => r.name)))}` : 'Nobody');
const pickBtn = (kind, id, on, label, dis) => `<button type="button" class="pickme" id="${kind}-${id}" data-do="${kind}" data-id="${id}" aria-pressed="${!!on}" ${dis ? 'disabled' : ''}>${label}</button>`;

function stage(g) {
  if (!S.playing) return lobby(g);
  if (!S.me.seated) return `${h2('You’re in the next game')}<p>This one started before you joined. Stay here and you’ll be dealt in when the host starts again.</p>`;
  if (S.view.phase === 'intro') return intro(g);
  return screens[S.game][S.view.phase](S.view);
}
/** Everyone reads the rules together before the first turn. */
const intro = (g) => `${h2('How to play', `Get ready: ${esc(g.name)}`)}<p>${esc(g.blurb)}</p>
  <ol class="steps" role="list">${g.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>${settings(g)}`;
/** The host's choices, as read-only chips. */
function settings(g) {
  const chips = g.options.map((o) => {
    const v = S.opts[o.key], shown = o.values ? o.values.find(([k]) => k === v)?.[1] : v;
    return shown && !o.long ? `<li><strong>${esc(o.label.replace(' (optional)', ''))}:</strong> ${esc(shown)}</li>` : '';
  }).join('');
  return chips ? `<ul class="chips" aria-label="Settings">${chips}</ul>` : '';
}
const avatar = (p) => `<span class="av a${Math.max(0, S.players.findIndex((x) => x.id === p.id)) % 5}" aria-hidden="true">${esc((Array.from(p.name.trim())[0] ?? '?').toUpperCase())}</span>`;
/** Small game tickets: the host picks with them; everyone else says what they'd like to play. */
function minis(label) {
  const host = S.me.host, over = S.playing, myWish = S.players.find((p) => p.id === S.me.id)?.wish;
  return `<div class="minis" role="group" aria-label="${esc(label)}">${games.map((x) => {
    const fans = S.players.filter((p) => p.wish === x.id).map((p) => p.name), here = x.id === S.game;
    const pressed = host ? !over && here : myWish === x.id;
    const stamp = here ? (over ? 'Just played' : 'Up next') : S.played.includes(x.id) ? 'Played' : '';
    const want = fans.length ? `<span class="want${myWish === x.id ? ' mine' : ''}" title="${esc(list(fans))}"><span aria-hidden="true">♥ ${fans.length}</span><span class="sr">, ${esc(myWish === x.id ? (fans.length > 1 ? `you and ${n(fans.length - 1, 'other')} want this` : 'you want this') : `${list(fans)} ${fans.length > 1 ? 'want' : 'wants'} this`)}</span></span>` : '';
    return `<button type="button" class="mini${here && !over ? ' picked' : ''}" data-game="${x.id}" id="${host ? 'game' : 'wish'}-${x.id}" data-do="${host ? 'game' : 'wish'}" data-id="${x.id}" aria-pressed="${pressed}"><span class="face"><span class="name">${esc(x.name)}</span><span class="meta">${x.min}+ players · ${esc(x.time)}</span><span class="tab">${stamp ? `<span class="stamp">${stamp}</span>` : ''}${want}</span></span></button>`;
  }).join('')}</div>`;
}
function lobby(g) {
  const host = S.me.host, switched = ui.game && ui.game !== g.id;
  const first = !ui.seen; ui.seen ??= []; ui.game = g.id;
  const opt = (o) => {
    const v = S.opts[o.key], id = `opt-${o.key}`, at = `id="${id}" data-opt="${o.key}"`;
    const box = o.values ? `<select ${at}>${o.values.map(([k, l]) => `<option value="${k}" ${k === v ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : o.long ? `<textarea ${at} maxlength="${o.text}">${esc(v)}</textarea>` : `<input ${at} maxlength="${o.text}" value="${esc(v)}">`;
    return `<div class="field"><label for="${id}">${esc(o.label)}</label>${box}</div>`;
  };
  const crowd = S.players.map((p) => {
    const fresh = !first && !ui.seen.includes(p.id);
    if (!ui.seen.includes(p.id)) ui.seen.push(p.id);
    return `<li class="${fresh ? 'pop' : ''} ${p.online ? '' : 'off'}">${avatar(p)}<span>${esc(p.name)}${p.id === S.me.id ? ' (you)' : ''}</span></li>`;
  }).join('');
  const short = g.min - S.players.length;
  return `${h2(host ? 'Pick a game' : `Up next: ${esc(g.name)}`, `Room ${esc(S.code)} · ${n(S.players.length, 'player')} in`)}
    <ul class="crowd" aria-label="Who’s here">${crowd}<li><button type="button" class="invite" data-do="copy"><span class="av" aria-hidden="true">+</span><span>Invite</span></button></li></ul>
    <p>${host ? 'Tap a ticket to choose. Everyone sees your choice and its rules.' : 'The host chooses. Tap a ticket to say what you’d like to play.'}</p>
    ${minis(host ? 'Choose a game' : 'Say what you’d like to play')}
    <section class="chosen${switched ? ' new' : ''}" aria-labelledby="chosen"><h3 id="chosen">${esc(g.name)}</h3><p>${esc(g.blurb)}</p><p class="hint">${g.min}+ players · ${esc(g.time)}${short > 0 ? ` · ${n(short, 'more player')} needed` : ''}</p>
      ${host ? g.options.map(opt).join('') : settings(g)}
      <h4>How to play</h4>${rules(g)}</section>`;
}

const guessed = (who) => (who.length ? `Guessed by ${esc(list(who.map((w) => w.name + (w.sure ? ' (sure)' : ''))))}` : 'No guesses');
function chat(to, title, hint, msgs, placeholder) {
  return `<h3>${title}</h3><p class="hint">${hint}</p>${msgs.length ? `<ul class="chat">${msgs.map((m) => `<li class="${m.me ? 'me' : ''}"><span class="sr">${m.me ? 'You' : to === 'santa' ? 'Secret Santa' : 'Them'}: </span>${esc(m.text)}</li>`).join('')}</ul>` : ''}
    <form data-form="chat" data-to="${to}"><label class="sr" for="say-${to}">Message</label><textarea id="say-${to}" data-draft maxlength="200" rows="2" placeholder="${placeholder}"></textarea><div class="row"><button class="btn main">Send</button></div></form>`;
}
/* ---------- the timer, reactions and confetti ---------- */
function tickClock() {
  const el = $('#clock');
  if (!el) return;
  const left = S?.until ? Math.max(0, Math.ceil((S.until - Date.now()) / 1000)) : null;
  el.hidden = left === null;
  if (left === null) return;
  const text = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left`;
  if (el.textContent !== text) el.textContent = text;
  el.classList.toggle('hurry', left <= 10);
}
setInterval(tickClock, 250);
const calm = matchMedia('(prefers-reduced-motion: reduce)');
function float({ emoji, name }) {
  const layer = $('.floaters');
  if (!layer || layer.childElementCount > 40) return;
  const b = document.createElement('span');
  b.className = 'floater';
  b.textContent = emoji;
  b.dataset.who = name;
  b.classList.add(`x${Math.floor(Math.random() * 9)}`);
  layer.append(b);
  setTimeout(() => b.remove(), calm.matches ? 1500 : 2600);
}
function confetti() {
  if (calm.matches) return;
  const layer = $('.floaters');
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = `confetto x${i % 9} c${i % 4} d${i % 5}`;
    layer.append(c);
    setTimeout(() => c.remove(), 3200);
  }
}
const tale = (lines) => `<div class="tale">${lines.map((l) => `<p>${esc(l)}</p>`).join('')}</div>`;
const writeBox = (label, placeholder) => `<form data-form="line"><div class="field"><label for="line">${label}</label><textarea id="line" data-draft maxlength="280" placeholder="${placeholder}"></textarea></div><div class="row"><button class="btn main">Hand it in</button></div></form>`;

const screens = {
  story: {
    write(v) {
      const k = `Line ${v.turn} of ${v.turns}`;
      if (v.done) return `${h2('Your line is in', k)}<p>The stories move on when everyone has written theirs.</p>`;
      return `${h2(v.turn === 1 ? 'Here’s how your story starts' : v.turn === v.turns ? 'Finish this story' : 'What happens next?', k)}
        <blockquote class="quote">${esc(v.prev)}</blockquote>
        ${v.twist ? `<p class="twist">Your line has to include ${esc(v.twist)}</p>` : ''}
        ${writeBox('Your line', 'Suddenly…')}`;
    },
    read: (v) => `${h2('Read it out loud', `Story ${v.at} of ${v.of}`)}<div class="tale">${v.lines.map((l, i) => `<p class="${i === v.lines.length - 1 && i ? 'new' : ''}">${esc(l)}</p>`).join('')}</div>${v.left ? `<p class="hint">${n(v.left, 'more line')} to come…</p>` : '<p class="hint">The end.</p>'}`,
    vote(v) {
      if (v.mine !== null) return `${h2('Your votes are in')}<p>Points and authors are coming up.</p>`;
      const line = ui.line ?? '';
      const any = v.stories.some((s) => s.lines.some((l) => l.ok));
      return `${h2('Which story went most wonderfully wrong?')}<div class="list">${v.stories.map((s) => pickBtn('storyvote', s.i, ui.story === s.i, `${esc(s.opener)} ${s.lines.map((l) => esc(l.text)).join(' ')}${s.yours ? '<br><small>You started this one</small>' : ''}`, s.yours)).join('')}</div>
        ${any ? `<h3>And the best single line?</h3><p class="hint">Lines you wrote are greyed out.</p>${v.stories.map((s) => `<div class="list">${s.lines.map((l) => pickBtn('bestline', `${s.i}.${l.k}`, line === `${s.i}.${l.k}`, esc(l.text), !l.ok)).join('')}</div>`).join('')}` : ''}
        <div class="row"><button class="btn main" id="castStory" data-do="castStory" ${ui.story === undefined || (any && !line) ? 'disabled' : ''}>Vote</button></div>`;
    },
    end: (v) => `${h2(v.board[0]?.score ? `${champs(v.board)} won` : 'And the winner is…')}${board(v.board)}
      ${v.best.length ? `<h3>Line of the day</h3>${v.best.map((b) => `<div class="award"><p>“${esc(b.text)}”</p><p class="hint">${esc(b.by)}, ${n(b.votes, 'vote')}</p></div>`).join('')}` : ''}
      ${v.stories.map((s) => `<h3>${s.votes && s.votes === v.stories[0].votes ? 'Story of the day: ' : ''}${n(s.votes, 'vote')}</h3><div class="tale small"><p>${esc(s.opener)}</p>${s.lines.map((l) => `<p>${esc(l.text)}${l.by ? ` <small>${esc(l.by)}${l.votes ? `, ${n(l.votes, 'line vote')}` : ''}</small>` : ''}</p>`).join('')}</div>`).join('')}`,
  },

  gifts: {
    ideas: (v) => (v.done ? `${h2('Your ideas are in')}<p>Nobody can see which ones are yours.</p>` : `${h2('What would make a good gift?', `${esc(v.occasion)} · Budget: ${esc(v.budget)}`)}<p>Suggest up to 5. Nobody will see they came from you.</p><form data-form="ideas">${[1, 2, 3, 4, 5].map((i) => `<div class="field"><label for="idea${i}">Gift idea ${i}${i > 1 ? ' (optional)' : ''}</label><input id="idea${i}" data-draft maxlength="80" autocomplete="off"></div>`).join('')}<div class="row"><button class="btn main">Hand in ideas</button></div></form>`),
    review: (v) => (!v.gifts ? `${h2('The host is checking the suggestions')}<p>They can fix or remove anything that doesn’t fit, then everyone votes on the final list.</p>` : `${h2('Check the suggestions', `${esc(v.occasion)} · Budget: ${esc(v.budget)}`)}<p>Only you see this. Fix typos, remove anything off-budget or unsuitable, and add gifts if needed. Everyone votes on the list once you start voting.</p>
      <ul class="list">${v.gifts.map((x) => `<li><form data-form="fix" data-id="${x.id}" class="row"><label class="sr" for="fix${x.id}">Gift</label><input id="fix${x.id}" value="${esc(x.label)}" maxlength="80" autocomplete="off"><button class="btn main">Save</button><button type="button" class="btn" id="drop-${x.id}" data-do="drop" data-id="${x.id}">Remove</button></form></li>`).join('')}</ul>
      <form data-form="add" class="field"><label for="add">Add a gift</label><input id="add" data-draft maxlength="80" autocomplete="off"><div class="row"><button class="btn main">Add gift</button></div></form>`),
    vote(v) {
      ui.votes ??= [...v.mine];
      const on = ui.votes, same = on.length === v.mine.length && on.every((x) => v.mine.includes(x));
      return `${h2('Vote for the best gifts', `${esc(v.occasion)} · Budget: ${esc(v.budget)}`)}<p>Voting is required. You have up to ${n(v.maxVotes, 'vote')}, one for each gift on the final list. Live counts, most popular first. Nobody sees who voted for what.</p>${v.done ? '<p class="hint">Your votes are in. You can still change them until everyone has voted.</p>' : ''}<div class="list">${v.gifts.map((x) => pickBtn('giftvote', x.id, on.includes(x.id), `${esc(x.label)} <span class="hint">${n(x.votes, 'vote')}</span>`)).join('')}</div><div class="row"><button class="btn main" id="castGifts" data-do="castGifts" ${on.length && !same ? '' : 'disabled'}>${v.done ? 'Change my votes' : 'Vote'}</button></div>`;
    },
    pick(v) {
      if (v.late) {
        const want = ui.want ?? [], give = ui.give ?? [];
        return `${h2('Welcome! Pick your gifts to join the swap', `${esc(v.occasion)} · Budget: ${esc(v.budget)}`)}<p>The draw has started. Everyone gets a different gift, so you’ll give one that nobody else is giving yet, preferably one you mark “I could give this”. Pick up to 3 you’d like and up to 3 you could give (at least one of each). Nobody else sees this.</p>${v.spare ? '' : '<p class="twist">Every gift on the list is taken. Suggest a new one below first.</p>'}
          <ul class="list">${v.gifts.map((x) => `<li class="gift"><div>${esc(x.label)}<br><span class="hint">${n(x.votes, 'vote')}</span></div><div class="opts">${pickBtn('want', x.id, want.includes(x.id), want.includes(x.id) ? `I’d like this: choice ${want.indexOf(x.id) + 1}` : 'I’d like this')}${pickBtn('give', x.id, give.includes(x.id), 'I could give this')}</div></li>`).join('')}</ul>
          ${v.ideasLeft > 0 ? `<form data-form="more" class="field"><label for="more">Suggest another gift (${v.ideasLeft} left)</label><input id="more" data-draft maxlength="80" autocomplete="off"><div class="row"><button class="btn main">Add gift</button></div></form>` : ''}
          <div class="field"><label for="note">A note for whoever gives to you (optional)</label><p class="hint">Like a size, a colour, or “no chocolate”. Only your Secret Santa sees it.</p><input id="note" data-draft maxlength="140" autocomplete="off"></div>
          <div class="row"><button class="btn main" id="sendPicks" data-do="sendPicks" ${want.length && give.length ? '' : 'disabled'}>Hand in picks</button></div>`;
      }
      ui.votes ??= [...v.mine]; ui.want ??= [...(v.want ?? [])]; ui.give ??= [...(v.give ?? [])];
      const on = ui.votes, want = ui.want, give = ui.give;
      const sameVotes = on.length === v.mine.length && on.every((x) => v.mine.includes(x));
      return `${h2('Vote, and pick what you’d like and could give', `${esc(v.occasion)} · Budget: ${esc(v.budget)}`)}<p>Counts are live, most votes first. Votes stay open until the draw: the top ${v.listSize} at that moment make the final list. Nobody sees who voted or picked what.</p>${v.need ? `<p class="twist">Everyone gets a different gift, so the draw needs ${n(v.need, 'more idea')}. Suggest some below.</p>` : ''}
        ${v.voted ? '' : '<p class="twist">Voting is required: vote for at least one gift and save your votes before handing in picks.</p>'}${v.done ? '<p class="hint">Your picks are in. You can still change them, and your votes, until the draw.</p>' : ''}
        <ul class="list">${v.gifts.map((x, i) => `<li class="gift${i < v.listSize ? '' : ' out'}"><div>${esc(x.label)}<br><span class="hint">${n(x.votes, 'vote')}${i < v.listSize ? ', on the list for now' : ''}</span></div><div class="opts">${pickBtn('giftvote', x.id, on.includes(x.id), on.includes(x.id) ? 'My vote' : 'Vote')}${pickBtn('want', x.id, want.includes(x.id), want.includes(x.id) ? `I’d like this: choice ${want.indexOf(x.id) + 1}` : 'I’d like this')}${pickBtn('give', x.id, give.includes(x.id), 'I could give this')}</div></li>`).join('')}</ul>
        <div class="row"><button class="btn" id="castGifts" data-do="castGifts" ${on.length && !sameVotes ? '' : 'disabled'}>Save my votes (${on.length} of ${v.maxVotes})</button></div>
        ${v.ideasLeft > 0 ? `<form data-form="more" class="field"><label for="more">Suggest another gift (${v.ideasLeft} left)</label><input id="more" data-draft maxlength="80" autocomplete="off"><div class="row"><button class="btn main">Add gift</button></div></form>` : ''}
          <div class="field"><label for="note">A note for whoever gives to you (optional)</label><p class="hint">Like a size, a colour, or “no chocolate”. Only your Secret Santa sees it.</p><input id="note" data-draft maxlength="140" autocomplete="off"></div>
        <div class="row"><button class="btn main" id="sendPicks" data-do="sendPicks" ${want.length && give.length && v.voted ? '' : 'disabled'}>${v.done ? 'Update my picks' : 'Hand in picks'}</button></div>`;
    },
    agree: (v) => `${h2(v.redraws ? 'The gifts were drawn again' : 'The gifts are drawn')}${v.redraws ? '<p>The host drew again, so the pairs are new and everyone needs to agree again.</p>' : ''}<div class="big">You’d be giving<b>${esc(v.gift)}</b></div>${v.done ? sent(v.saidNo ? 'You asked for a new draw. Once everyone has answered, the host sees how many said no, never who, and decides.' : 'You’ve agreed. Names appear once the host locks the draw.') : '<p>Once everyone has answered, the host sees how many asked for a new draw, never who, and decides whether to draw again or lock it.</p><div class="row"><button class="btn main" id="agree" data-do="agree">I agree</button><button class="btn" id="again" data-do="again">No, ask for a new draw</button></div>'}`,
    done: (v) => `${v.to ? `${h2('You’re a secret gifter')}<div class="big">Give<b>${esc(v.gift)}</b>to<b>${esc(v.to)}</b></div>${v.moved ? '<p class="twist">Someone joined late, so you’re now giving to a different person. Your gift stays the same, and your old recipient still has a Secret Santa.</p>' : ''}${v.note ? `<p class="twist">Their note: ${esc(v.note)}</p>` : ''}<p>Keep it secret. It’s for ${esc(v.occasion)}, the budget is ${esc(v.budget)}${v.date ? ` and swap day is ${esc(v.date)}` : ''}. You can come back to this link on this device to check.</p>
      ${v.chatOn ? '' : '<p class="hint">The host has turned the Santa chat off.</p>'}
      ${!v.toThem ? '' : chat('giftee', `Message ${esc(v.to)} anonymously`, 'They’ll see it as from their Secret Santa.', v.toThem, 'Ask what they like, or drop a hint…')}` : (v.waitlist ? `${h2('You’re on the waiting list')}<p>Everyone in the draw has already started chatting with their giftee, so you can’t be slotted in without someone noticing. You’ll see all the pairs at the reveal.</p>` : h2('The draw is locked'))}
      ${v.fromSanta ? chat('santa', 'Your Secret Santa', v.few ? 'Someone is getting you a gift. They can read what you write here. With only 3 players, you can probably work out who it is.' : 'Someone is getting you a gift. They can read what you write here, but you won’t find out who they are until the reveal.', v.fromSanta, 'Say thanks, or drop a hint…') : ''}`,
    end: (v) => `${h2(v.host ? 'Who gave what to whom' : 'The pairs are with the host', esc(v.occasion))}${v.host ? '<p>Only you can see this list.</p>' : '<p>Only the host can see who gave to whom. Here’s your part.</p>'}<div class="scroll"><table class="board"><thead><tr><th scope="col">From</th><th scope="col">Gift</th><th scope="col">To</th></tr></thead><tbody>${v.pairs.map((p) => `<tr><td>${esc(p.from)}</td><td>${esc(p.gift)}</td><td>${esc(p.to)}</td></tr>`).join('')}</tbody></table></div>`,
  },

  truth: {
    fill(v) {
      if (v.done) return `${h2('Your list is in')}<p>Practise your poker face.</p>`;
      const col = (key, title, hint) => `<div><h3>${title}</h3><p class="hint">${hint}</p>${[1, 2, 3, 4].map((i) => `<div class="field"><label for="${key}${i}">${title.slice(0, -1)} ${i}${i > 2 ? ' (optional)' : ''}</label><input id="${key}${i}" data-draft maxlength="140" autocomplete="off"></div>`).join('')}</div>`;
      return `${h2('Write your truths and lies')}<p>Make your lies believable and your truths surprising.</p><form data-form="truths"><div class="two">${col('truth', 'Truths', 'Strange but real.')}${col('lie', 'Lies', 'Sound real, but aren’t.')}</div><div class="row"><button class="btn main">Hand in my list</button></div></form>`;
    },
    guess(v) {
      const k = `Turn ${v.turn} of ${v.of}`, what = v.find, locked = v.mine !== null;
      const items = v.items.map((t, i) => (v.you ? `<div class="answer">${esc(t)}</div>` : pickBtn('guess', i, v.mine?.i === i, esc(t), locked))).join('');
      return `${h2(v.you ? 'You’re in the hot seat' : `Which one is ${esc(v.who)}’s ${what}?`, k)}<p>${v.you ? `Read these out and keep a straight face. Everyone’s looking for the ${what}.` : what === 'lie' ? 'Two are true and one is a lie. Find the lie.' : 'Two are lies and one is true. Find the truth.'}</p>
        ${locked ? sent(v.mine.sure ? 'Locked in, and you’re sure. Bold.' : 'Guess locked in.') : v.you ? '' : `<p>${pickBtn('sure', 'bet', ui.sure, ui.sure ? 'I’m sure: 3 points if right, minus 1 if wrong' : 'Feeling sure? Tap to bet: 3 points if right, minus 1 if wrong')}</p>`}
        <div class="list">${items}</div>`;
    },
    tally: (v) => `${h2('Here’s how you voted', `${esc(v.who)}, turn ${v.turn} of ${v.of}`)}<p>${esc(v.who)}, now’s the time for your best poker face.</p><div class="list">${v.items.map((t, i) => `<div class="answer">${esc(t)}<small>${guessed(v.guessers[i])}</small></div>`).join('')}</div>`,
    reveal: (v) => `${h2(v.find === 'lie' ? 'Here’s the lie' : 'Here’s the truth', `${esc(v.who)}, turn ${v.turn} of ${v.of}`)}<div class="list">${v.items.map((t, i) => `<div class="answer ${i === v.odd ? 'odd' : ''}"><strong>${(i === v.odd) === (v.find === 'lie') ? 'Lie' : 'Truth'}:</strong> ${esc(t)}<small>${guessed(v.guessers[i])}</small></div>`).join('')}</div><h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${h2(`${champs(v.board)} won`)}${board(v.board)}<div class="list">${[['Lie detector', v.detector, (c) => n(c, 'right guess')], ['Best poker face', v.poker, (c) => `${c} ${c === 1 ? 'person' : 'people'} fooled`]].filter(([, a]) => a).map(([t, a, w]) => `<div class="award"><strong>${t}</strong><p>${esc(list(a.names))}</p><p class="hint">${w(a.count)}</p></div>`).join('')}</div>`,
  },

  clips: {
    pick: (v) => (v.done ? `${h2('Your clip is in')}<p>Nobody knows it’s yours. Yet.</p>` : `${h2('Bring a clip', esc(v.theme))}<p>Paste a YouTube link and choose the best bit, up to ${v.max} seconds. Nobody sees it until it plays.</p>
      <form data-form="clip"><div class="field"><label for="url">YouTube link</label><input id="url" data-draft maxlength="200" autocomplete="off" inputmode="url" placeholder="https://youtu.be/…"></div>
      <div class="two"><div class="field"><label for="from">Start at</label><input id="from" data-draft maxlength="8" autocomplete="off" placeholder="0:30"></div><div class="field"><label for="to">End at</label><input id="to" data-draft maxlength="8" autocomplete="off" placeholder="1:45"></div></div>
      <div class="field"><label for="why">Why it’s great (optional, shown at the reveal)</label><input id="why" data-draft maxlength="140" autocomplete="off"></div>
      <div class="row"><button class="btn main">Hand in my clip</button></div></form>`),
    play(v) {
      const k = `Clip ${v.turn} of ${v.of} · ${clock(v.clip.from)} to ${clock(v.clip.to)}`, replay = '<div class="row"><button class="btn" id="replay" data-do="replay">Play again</button></div>';
      if (v.mine) return `${h2('Guess locked in', k)}${replay}<p>Waiting for the others.</p>`;
      return `${h2('Whose clip is this?', k)}${replay}${v.you ? '<p class="hint">It’s yours. Fill this in anyway so nobody can tell; it doesn’t count.</p>' : ''}<div class="list" role="group" aria-label="Whose clip">${v.suspects.map((p) => pickBtn('suspect', p.id, ui.who === p.id, esc(p.name))).join('')}</div>
        <h3>How did it make you feel?</h3><div class="list" role="group" aria-label="Reaction">${v.vibes.map(([key, label]) => pickBtn('vibe', key, ui.vibe === key, esc(label))).join('')}</div>
        <div class="row"><button class="btn main" id="castClip" data-do="castClip" ${ui.who && ui.vibe ? '' : 'disabled'}>Lock in</button></div>`;
    },
    reveal: (v) => `${h2(`It was ${esc(v.who)}’s clip`, `Clip ${v.turn} of ${v.of}`)}${v.why ? `<blockquote class="quote">${esc(v.why)}</blockquote>` : ''}<p class="twist">${v.you ? 'Your turn: tell everyone why this clip is great.' : `${esc(v.who)}, defend your pick. Everyone else: argue.`}</p>
      <div class="list">${v.guesses.map((x) => `<div class="answer ${x.right ? 'odd' : ''}">${esc(x.name)} guessed ${esc(x.guess)}${x.right ? ' <strong>(right)</strong>' : ''}</div>`).join('') || '<p class="hint">No guesses</p>'}</div>
      ${v.reactions.map((r) => `<p><strong>${esc(r.label)}:</strong> ${esc(list(r.names))}</p>`).join('')}<h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${h2(`${champs(v.board)} won`)}${board(v.board)}<div class="list">${[['Crowd favourite', v.favourite, (c) => n(c, '“Loved it”')], ['Best mind reader', v.reader, (c) => n(c, 'right guess')]].filter(([, a]) => a).map(([t, a, w]) => `<div class="award"><strong>${t}</strong><p>${esc(list(a.names))}</p><p class="hint">${w(a.count)}</p></div>`).join('')}</div>`,
  },

  excuses: {
    write: (v) => `${h2(esc(v.situation), `Round ${v.round} of ${v.rounds}`)}${v.card ? `<p class="twist">Wild card: ${esc(v.card)}</p>` : ''}${v.done ? '<p><strong>Your excuse is in.</strong> Nobody will know it’s yours until the awards.</p>' : writeBox('What’s your excuse?', 'You won’t believe this, but…')}`,
    vote(v) {
      if (v.done) return `${h2('Your votes are in', `Round ${v.round} of ${v.rounds}`)}<p>The awards are coming up.</p>`;
      const on = ui.awards ?? [];
      return `${h2(esc(v.situation), `Round ${v.round} of ${v.rounds}`)}${v.awards.map((a, k) => `<h3>${esc(a)}</h3><div class="list" role="group" aria-label="${esc(a)}">${v.excuses.map((e) => pickBtn(`award${k}`, e.i, on[k] === e.i, esc(e.text) + (e.yours ? ' <small>(yours)</small>' : ''), e.yours)).join('')}</div>`).join('')}<div class="row"><button class="btn main" id="castAwards" data-do="castAwards" ${v.awards.every((_, k) => on[k] !== undefined) ? '' : 'disabled'}>Vote</button></div>`;
    },
    result: (v) => `${h2('The awards go to…', `Round ${v.round} of ${v.rounds}`)}<p>${esc(v.situation)}</p><div class="list">${v.awards.map((a, i) => `<div class="award ${i === v.awards.length - 1 ? 'new' : ''}"><strong>${esc(a.label)}</strong>${a.winners.map((w) => `<p>“${esc(w.text)}”</p><p class="hint">${esc(w.name)}, ${n(w.votes, 'vote')}</p>`).join('') || '<p class="hint">No votes</p>'}</div>`).join('')}</div>${v.board ? `<h3>Scores</h3>${board(v.board)}` : `<p class="hint">${n(v.of - v.awards.length, 'more award')} to come…</p>`}`,
    end: (v) => `${h2(v.board[0]?.score ? `Excuse Champion: ${champs(v.board)}` : 'No champion this time')}${board(v.board, (r) => Object.entries(r.trophies).map(([a, c]) => esc(a) + (c > 1 ? ` ×${c}` : '')).join('<br>') || 'None')}`,
  },
};

/* ---------- clicks, typing, forms ---------- */
function toggle(key, id, max) {
  const a = (ui[key] ??= []), i = a.indexOf(id);
  if (i >= 0) a.splice(i, 1);
  else if (a.length >= max) return toast(`You can pick up to ${max}. Tap one to unpick it first.`);
  else a.push(id);
  redrawStage();
}
async function copy() {
  const url = link();
  try { await navigator.clipboard.writeText(url); }
  catch { // plain http on a local network has no clipboard API
    const t = Object.assign(document.createElement('textarea'), { value: url });
    document.body.append(t); t.select();
    const ok = document.execCommand('copy'); t.remove();
    if (!ok) return toast(`Share this link: ${url}`);
  }
  toast(/\/\/(localhost|127\.)/.test(url) ? 'Link copied, but it only works on this computer. Teammates need the app’s network address.' : `Link copied: ${url}`);
}
/** Leaving the gift swap's results deletes the pairs, so ask first. */
const keepPairs = () => S.game !== 'gifts' || S.view?.phase !== 'end' || confirm('Start something new? This deletes the gift pairs, and nobody will be able to check who they’re giving to.');
const clicks = {
  create(id) {
    const g = gameOf(id);
    if (!g) return askName({ title: 'Open a room', text: 'You’ll be the host. Share the code, then pick a game once your team is in.', button: 'Open room', submit: (name) => api('/rooms', { name, game: games[0].id }) });
    askName({ title: g.name, game: id, text: 'You’ll be the host. We’ll give you a code to share.', button: 'Create room', submit: (name) => api('/rooms', { name, game: id }) });
  },
  copy,
  start: () => keepPairs() && doIt('start'),
  game: (id) => keepPairs() && doIt('game', { game: id }),
  wish: (id) => doIt('wish', { game: id }),
  ready: () => doIt('ready'),
  next: () => (!S.view.confirm || confirm(S.view.confirm)) && doIt('next'),
  skip: () => confirm(S.view.phase === 'agree' ? 'Lock the draw without everyone agreeing?' : 'Continue without the people who haven’t finished?') && doIt('next'),
  end: () => confirm(S.view.phase === 'done' ? 'End the game? This deletes the draw, and nobody will be able to check who they’re giving to.' : 'End this game for everyone?') && doIt('lobby'),
  lobby: () => doIt('lobby'),
  flip: (key) => doIt('flip', { key }),
  claim: () => doIt('claim'),
  kick(id) { const p = S.players.find((x) => x.id === id); if (p && confirm(`Remove ${p.name} from the room?`)) doIt('kick', { id }); },
  leave: () => confirm('Leave this room? You won’t be able to pick up where you left off.') && doIt('leave'),
  storyvote(id) { ui.story = +id; redrawStage(); },
  bestline(id) { ui.line = id; redrawStage(); },
  castStory: () => act({ story: ui.story, line: ui.line ? ui.line.split('.').map(Number) : null }),
  sure() { ui.sure = !ui.sure; redrawStage(); },
  react: (e) => fetch(`/api/rooms/${code}/do`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token, type: 'react', emoji: e }) }).catch(() => {}),
  giftvote: (id) => toggle('votes', +id, S.view.maxVotes || 99),
  castGifts: () => act({ gifts: ui.votes }),
  drop: (id) => confirm('Remove this suggestion?') && doIt('curate', { data: { op: 'remove', id: +id } }),
  want: (id) => toggle('want', +id, 3),
  give: (id) => toggle('give', +id, 3),
  sendPicks: () => act({ want: ui.want, give: ui.give, note: $('#note')?.value ?? '' }),
  agree: () => act({ ok: true }),
  again: () => act({ ok: false }),
  redraw: () => confirm(S.view.phase === 'done' ? 'Draw again? Everyone gets a new person, and all Santa chat messages are deleted.' : 'Draw again? Everyone gets a new person.') && doIt('again'),
  guess: (id) => act({ i: +id, sure: !!ui.sure }),
  castAwards: () => act({ votes: ui.awards }),
  suspect(id) { ui.who = id; redrawStage(); },
  vibe(id) { ui.vibe = id; redrawStage(); },
  castClip: () => act({ who: ui.who, vibe: ui.vibe }),
  replay: () => mountClip(true),
};
for (const k of [0, 1, 2]) clicks[`award${k}`] = (id) => { (ui.awards ??= [])[k] = +id; redrawStage(); };

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b && !b.disabled) clicks[b.dataset.do]?.(b.dataset.id);
});
document.addEventListener('input', (e) => { if (S && e.target.matches('[data-draft]')) drafts[`${S.step}|${e.target.id}`] = e.target.value; });
document.addEventListener('change', (e) => { const key = e.target.dataset.opt; if (key) doIt('option', { key, value: e.target.value }); });
document.addEventListener('submit', async (e) => {
  const f = e.target, kind = f.dataset.form;
  if (!kind) return;
  e.preventDefault();
  const val = (id) => $(`#${id}`, f)?.value ?? '';
  if (kind === 'find') {
    const c = val('code').trim().toUpperCase();
    try { await api(`/rooms/${encodeURIComponent(c)}`); if (window.fundayAds) return location.assign(`/${c}`); history.pushState({}, '', `/${c}`); open(); } catch (err) { toast(err.message); }
    return;
  }
  const btn = $('.main', f);
  btn.disabled = true;
  if (kind === 'chat') {
    const box = $('textarea', f);
    if (await act({ to: f.dataset.to, say: box.value })) { delete drafts[`${S.step}|${box.id}`]; box.value = ''; }
    btn.disabled = false;
    return;
  }
  if (kind === 'fix' || kind === 'add') {
    const box = $('input', f), data = kind === 'add' ? { op: 'add', label: box.value } : { op: 'edit', id: +f.dataset.id, label: box.value };
    if (kind === 'add') delete drafts[`${S.step}|add`];
    if (await doIt('curate', { data }) && kind === 'add') box.value = '';
    btn.disabled = false;
    return;
  }
  if (kind === 'more') {
    const box = $('#more', f);
    if (await act({ ideas: [box.value] })) { delete drafts[`${S.step}|more`]; box.value = ''; }
    btn.disabled = false;
    return;
  }
  const data = kind === 'clip' ? { url: val('url'), from: val('from'), to: val('to'), why: val('why') } : kind === 'line' ? { text: val('line') } : kind === 'ideas' ? { ideas: [1, 2, 3, 4, 5].map((i) => val(`idea${i}`)) } : { truths: [1, 2, 3, 4].map((i) => val(`truth${i}`)), lies: [1, 2, 3, 4].map((i) => val(`lie${i}`)) };
  if (!await act(data)) btn.disabled = false;
});
addEventListener('popstate', open);

try { ({ games, share } = await api('/games')); await open(); }
catch (e) { app.textContent = e.message; }
