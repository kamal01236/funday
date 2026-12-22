const app = document.getElementById('app');
const $ = (s, el = document) => el.querySelector(s);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const n = (count, word) => `${count} ${word}${count === 1 ? '' : /(s|ch|sh|x)$/.test(word) ? 'es' : 's'}`;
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
      <div><h1>Pick a game. Share the code. Play.</h1><p>${games.length} quick games for your team. No sign-up: everyone joins from their own phone or laptop.</p></div>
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
  if (d.gone) return gone(d.why === 'time' ? 'The room closed: its time ran out. Start a new one to keep playing.' : 'You’re no longer in that room.');
  if (d.react) return float(d.react);
  S = d; S.until = d.timeLeft === null ? null : Date.now() + d.timeLeft;
  S.closeAt = d.closesIn == null ? null : Date.now() + d.closesIn; render();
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
      <div class="room"><main class="stage"><p class="clock" id="clock" hidden></p><div id="clip"></div><div id="photo"></div><div id="stage"></div><div id="controls"></div>
        <div class="reacts" role="group" aria-label="React">${S.reactions.map((r) => `<button type="button" data-do="react" data-id="${r}" aria-label="React ${r}">${r}</button>`).join('')}</div></main>
      <aside class="side" id="side"></aside></div><div class="floaters" aria-hidden="true"></div>`;
  }
  $('#offline').hidden = true;
  const fresh = ui.step !== S.step, first = ui.step === null;
  const scene = `${S.step.split('.')[0]}:${S.view?.phase}`, newScene = scene !== ui.scene;
  if (fresh) { ui = { step: S.step, scene }; for (const k of Object.keys(drafts)) if (!k.startsWith(`${S.step}|`)) delete drafts[k]; }
  setHTML($('#notice'), notice());
  setHTML($('#stage'), stage(g));
  paint();
  mountClip();
  mountPhoto();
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
/** So does the item on show, so live reactions never make it flicker. */
function mountPhoto() {
  const el = $('#photo'), x = S.playing && S.me.seated && S.game === 'swap' && S.view.phase !== 'end' ? S.view.item : null, key = x ? x.photo ?? 'gone' : '';
  if ((el.dataset.key ?? '') === key) return;
  el.dataset.key = key;
  el.innerHTML = x ? photo(x, 'unwrap') : '';
}
const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const redrawStage = () => { setHTML($('#stage'), stage(gameOf(S.game))); paint(); };
const span = (ms) => { const m = Math.round(ms / 60_000); return m % 60 ? n(m, 'minute') : n(m / 60, 'hour'); };
function notice() {
  let h = S.notice ? `<div class="banner">${esc(S.notice)}</div>` : '';
  if (S.hostAway && !S.me.host) h += '<div class="banner">The host is offline.<button class="btn" id="claim" data-do="claim">Become host</button></div>';
  if (S.closeAt) h += `<div class="banner" role="alert">This room closes in ${n(Math.max(1, Math.ceil((S.closeAt - Date.now()) / 60_000)), 'minute')}.<button class="btn" id="extend" data-do="extend">Keep playing (${span(S.extendBy)} more)</button></div>`;
  return h;
}
function side() {
  return `<h2>${n(S.players.length, 'player')}</h2><ul class="people">${S.players.map((p) => {
    const reading = S.view?.phase === 'intro';
    const tags = [p.id === S.me.id && 'you', p.host && 'host', !p.online && 'offline', !p.seated && (p.host && gameOf(S.game).hostSitsOut ? 'running it' : 'next game'), S.waiting && p.seated && (p.todo ? (reading ? 'reading…' : 'thinking…') : (reading ? 'ready' : 'done'))].filter(Boolean).join(', ');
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
  arts = [];
  if (!S.playing) return lobby(g);
  if (!S.me.seated && !(S.me.host && g.hostSitsOut)) return `${h2('You’re in the next game')}<p>This one started before you joined. Stay here and you’ll be dealt in when the host starts again.</p>`;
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
    <ul class="crowd" aria-label="Who’s here">${crowd}</ul>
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
  if (S?.closeAt) setHTML($('#notice'), notice()); // the closing countdown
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

const prizes = (items) => `<div class="list">${items.filter(([, a]) => a).map(([t, a, w]) => `<div class="award"><strong>${t}</strong><p>${esc(list(a.names))}</p><p class="hint">${w(a.count)}</p></div>`).join('')}</div>`;
const times = (c, one, many) => `${c} ${c === 1 ? one : many}`;
const won = (v) => h2(v.board[0]?.score ? `${champs(v.board)} won` : 'Nobody scored this time');
const clues = (rounds) => rounds.map((r, i) => (r.length ? `${rounds.length > 1 ? `<h3>Clues, round ${i + 1}</h3>` : ''}<ul class="clues">${r.map((c) => `<li><span>${esc(c.name)}</span><b>${esc(c.word)}</b></li>`).join('')}</ul>` : '')).join('');
const myWord = (v, big) => (v.blank ? (big ? '<div class="big">You’re the odd one out<b>Blend in</b></div>' : '<p class="twist">You’re the odd one out. Blend in.</p>')
  : v.word ? (big ? `<div class="big">Your word<b>${esc(v.word)}</b></div>` : `<p class="twist">Your word: ${esc(v.word)}</p>`) : '');

/* ---------- drawings (Draw It On) ---------- */
const INKS = [['#24143b', 'Ink'], ['#e5484d', 'Red'], ['#2f6fde', 'Blue'], ['#2a9d55', 'Green']], GRID = 200, MAX_POINTS = 1000;
let arts = []; // drawings on the current screen, painted after each render
const art = (strokes, label) => `<canvas class="art" width="320" height="320" data-art="${arts.push(strokes) - 1}" role="img" aria-label="${esc(label)}"></canvas>`;
const drawing = (s, label) => (s.art ? (s.art.length ? art(s.art, label) : '<p class="hint">The artist was busy.</p>') : `<blockquote class="quote">${esc(s.text)}</blockquote>`);
function sketchOn(cv, strokes) {
  const x = cv.getContext('2d'), k = cv.width / GRID, at = (v) => v * k + k / 2;
  x.fillStyle = '#fff'; x.fillRect(0, 0, cv.width, cv.height);
  x.lineCap = 'round'; x.lineJoin = 'round'; x.lineWidth = Math.max(2, cv.width / 110);
  for (const st of strokes ?? []) {
    x.strokeStyle = (INKS[st[0]] ?? INKS[0])[0];
    x.beginPath(); x.moveTo(at(st[1]), at(st[2]));
    if (st.length === 3) x.lineTo(at(st[1]) + 0.1, at(st[2]));
    for (let i = 3; i < st.length; i += 2) x.lineTo(at(st[i]), at(st[i + 1]));
    x.stroke();
  }
}
function paint() {
  document.querySelectorAll('canvas[data-art]').forEach((cv) => sketchOn(cv, arts[+cv.dataset.art]));
  paintCrop();
  const pad = $('#pad');
  if (pad) sketchOn(pad, ui.strokes);
}
const inkUsed = () => (ui.strokes ?? []).reduce((t, st) => t + (st.length - 1) / 2, 0);
const inkLeft = () => `${Math.max(0, Math.round(100 - (inkUsed() / MAX_POINTS) * 100))}% ink left`;
let pen = null;
const gridAt = (cv, e) => {
  const r = cv.getBoundingClientRect(), clamp = (v) => Math.max(0, Math.min(GRID - 1, Math.floor(v * GRID)));
  return [clamp((e.clientX - r.left) / r.width), clamp((e.clientY - r.top) / r.height)];
};
document.addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'pad') return;
  e.preventDefault();
  if (inkUsed() >= MAX_POINTS) return toast('You’re out of ink. Undo a line, or hand it in.');
  try { e.target.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
  pen = [ui.ink ?? 0, ...gridAt(e.target, e)];
  (ui.strokes ??= []).push(pen);
  paint();
});
document.addEventListener('pointermove', (e) => {
  if (!pen || e.target.id !== 'pad') return;
  const [x, y] = gridAt(e.target, e);
  if (Math.hypot(x - pen.at(-2), y - pen.at(-1)) < 2 || inkUsed() >= MAX_POINTS) return;
  pen.push(x, y);
  paint();
});
const lift = () => { if (!pen) return; pen = null; const m = $('#ink'); if (m) m.textContent = inkLeft(); };
document.addEventListener('pointerup', lift);
document.addEventListener('pointercancel', lift);

/* ---------- photos (Swap Shop) ---------- */
const photo = (x, cls = '') => (!x.photo ? '<p class="shot gone">📦<small>Photo deleted</small></p>' : `<img class="shot ${cls}" src="/api/rooms/${esc(code)}/photo/${esc(x.photo)}?key=${encodeURIComponent(S.me.photoKey)}" alt="${esc(x.name)}" width="800" height="800">`);
const SHOT = 800; // pixels each way, once cropped
/** Keep the photo over the frame. The slider goes from the whole photo to 4 times closer than filling the frame. */
function placeSnap() {
  const s = ui.snap, fit = SHOT / Math.max(s.img.width, s.img.height), fill = SHOT / Math.min(s.img.width, s.img.height);
  s.k = Math.min(fill * 4, Math.max(fit, s.k));
  const hold = (c, size) => { const spare = size * s.k - SHOT; return spare <= 0 ? SHOT / 2 : Math.min(SHOT / 2 + spare / 2, Math.max(SHOT / 2 - spare / 2, c)); };
  s.x = hold(s.x, s.img.width); s.y = hold(s.y, s.img.height);
  return { fit, fill };
}
function paintCrop() {
  const cv = $('#crop'), s = ui.snap;
  if (!cv || !s) return;
  const { fit, fill } = placeSnap(), x = cv.getContext('2d'), w = s.img.width * s.k, h = s.img.height * s.k;
  x.fillStyle = '#fff'; x.fillRect(0, 0, SHOT, SHOT);
  x.drawImage(s.img, s.x - w / 2, s.y - h / 2, w, h);
  $('#zoom').value = Math.round((Math.log(s.k / fit) / Math.log((fill * 4) / fit)) * 100);
}
async function loadSnap(file) {
  const step = S.step;
  let bmp;
  try { bmp = await createImageBitmap(file); } catch { return toast('That photo can’t be opened. Try another one, or take a new one.'); }
  // A smaller copy: phone photos are far bigger than the frame, and slow to drag around.
  const k = Math.min(1, 2000 / Math.max(bmp.width, bmp.height)), img = document.createElement('canvas');
  img.width = Math.max(1, Math.round(bmp.width * k)); img.height = Math.max(1, Math.round(bmp.height * k));
  img.getContext('2d').drawImage(bmp, 0, 0, img.width, img.height);
  bmp.close();
  if (S?.step !== step) return;
  ui.snap = { img, x: SHOT / 2, y: SHOT / 2, k: SHOT / Math.min(img.width, img.height) };
  redrawStage();
}
/** Send the cropped square. Drawing it on a canvas has already dropped hidden details, such as where it was taken. */
async function sendSnap() {
  let blob;
  for (const q of [0.85, 0.7, 0.5, 0.3]) { blob = await new Promise((ok) => $('#crop').toBlob(ok, 'image/jpeg', q)); if (blob && blob.size <= 300_000) break; }
  let res;
  try { res = await fetch(`/api/rooms/${code}/photo?token=${encodeURIComponent(token)}`, { method: 'POST', headers: { 'Content-Type': 'image/jpeg' }, body: blob }); }
  catch { throw new Error('Can’t reach the game. Check your connection.'); }
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error || 'The photo didn’t arrive. Try again.');
}
const moveSnap = (dx, dy) => { ui.snap.x += dx; ui.snap.y += dy; paintCrop(); };
const zoomSnap = (by) => { const s = ui.snap, old = s.k; s.k *= by; placeSnap(); const r = s.k / old; s.x = SHOT / 2 + (s.x - SHOT / 2) * r; s.y = SHOT / 2 + (s.y - SHOT / 2) * r; paintCrop(); };
const fingers = new Map(); // on the crop frame: one drags, two pinch
document.addEventListener('pointerdown', (e) => {
  if (e.target.id !== 'crop' || !ui.snap) return;
  try { e.target.setPointerCapture(e.pointerId); } catch { /* not a real pointer */ }
  fingers.set(e.pointerId, [e.clientX, e.clientY]);
});
document.addEventListener('pointermove', (e) => {
  const was = fingers.get(e.pointerId);
  if (!was || !ui.snap || !$('#crop')) return;
  const now = [e.clientX, e.clientY], other = [...fingers].find(([k]) => k !== e.pointerId)?.[1], k = SHOT / $('#crop').getBoundingClientRect().width;
  fingers.set(e.pointerId, now);
  if (other) { const gap = (p) => Math.hypot(p[0] - other[0], p[1] - other[1]) || 1; zoomSnap(gap(now) / gap(was)); } else moveSnap((now[0] - was[0]) * k, (now[1] - was[1]) * k);
});
for (const t of ['pointerup', 'pointercancel']) document.addEventListener(t, (e) => fingers.delete(e.pointerId));
document.addEventListener('keydown', (e) => {
  const d = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key];
  if (e.target.id !== 'crop' || !d || !ui.snap) return;
  e.preventDefault(); moveSnap(...d);
});
const pitchOf = (x) => `<blockquote class="quote">${esc(x.pitch)}</blockquote>`;
const tallies = (x) => `<ul class="chips" aria-label="Reactions">${x.counts.map((c) => `<li>${esc(c.label)} <strong>${c.count}</strong></li>`).join('')}</ul>`;
const wanters = (x, none) => `<p class="wants"><strong>${x.wants.length ? `Wanted by ${esc(list(x.wants))}` : none}</strong></p>`;
const remarks = (x, host) => (x.says.length ? `<ul class="chat">${x.says.map((s) => `<li><strong>${esc(s.name)}:</strong> ${esc(s.text)}${host ? ` <button class="link" id="hush-${x.k}-${s.id}" data-do="hush" data-id="${x.k}.${s.id}" aria-label="Remove ${esc(s.name)}’s comment">Remove</button>` : ''}</li>`).join('')}</ul>` : '');
const feedback = (x, host) => `${tallies(x)}${wanters(x, 'Nobody wants it yet')}${remarks(x, host)}`;
const pull = (v, k) => (v.host ? `<button class="link" id="pull-${k}" data-do="pull" data-id="${k}">Remove this item</button>` : '');

const screens = {
  swap: {
    list(v) {
      if (v.mine) return `${h2('Your item is wrapped')}<p>Nobody knows it’s yours. Keep a straight face.</p><div class="thing">${photo(v.mine)}<div><h3>${esc(v.mine.name)}</h3>${pitchOf(v.mine)}</div></div>`;
      const main = ui.snap ? '' : 'main';
      const pick = `<div class="row"><label class="btn ${main} cam">Take a photo<input class="sr" type="file" id="camera" accept="image/*" capture="environment" data-photo></label><label class="btn ${main}">${ui.snap ? 'Choose another photo' : 'Choose a photo'}<input class="sr" type="file" id="file" accept="image/*" data-photo></label></div>`;
      const me = Math.max(0, S.players.findIndex((p) => p.id === S.me.id));
      return `${h2('Put something up for swap', v.theme ? `Theme: ${esc(v.theme)}` : '')}<p>A funny gift, an old toy, a jacket you never wear. Show only the item, with no people in the picture.</p>
        ${ui.snap ? `<canvas id="crop" class="pad" width="${SHOT}" height="${SHOT}" tabindex="0" role="img" aria-label="Your photo. Use the arrow keys to move it."></canvas><div class="field zoom"><label for="zoom">Zoom</label><input id="zoom" type="range" min="0" max="100"></div><p class="hint">Drag the photo and zoom in until only your item shows.</p>` : ''}${pick}
        ${ui.snap ? `<form data-form="item"><div class="field"><label for="itemname">What is it?</label><input id="itemname" data-draft maxlength="40" autocomplete="off" required placeholder="Singing fish"></div>
        <div class="field"><label for="pitch">Your sales pitch (shown before it’s unwrapped, so don’t say what it is)</label><input id="pitch" data-draft maxlength="120" autocomplete="off" required placeholder="${esc(v.pitches[me % v.pitches.length])}"></div>
        <div class="row"><button class="btn main">Wrap it up</button></div></form>` : ''}`;
    },
    wrapped: (v) => `${h2('What could it be?', `Item ${v.turn} of ${v.of}`)}<div class="parcel" aria-hidden="true">🎁</div>${pitchOf(v)}${v.you ? '<p class="hint">This one’s yours. Play along.</p>' : '<p class="hint">Guess out loud.</p>'}${pull(v, v.k)}`,
    look(v) {
      const x = v.item, m = v.mine;
      return `${h2(esc(x.name), `Item ${v.turn} of ${v.of}`)}${pitchOf(x)}${v.you ? '<p class="hint">This one’s yours. Join in so nobody can tell.</p>' : ''}
        <div class="vibes" role="group" aria-label="Your reaction">${x.counts.map((c) => pickBtn('itemvibe', c.key, m.vibe === c.key, `${esc(c.label)} <strong>${c.count}</strong>`)).join('')}</div>
        <div class="row">${pickBtn('wantit', 'now', m.want, m.want ? '🙋 You want it!' : '🙋 I want it!')}</div>${wanters(x, 'Nobody wants it yet')}
        <form data-form="remark"><div class="field"><label for="remark">${m.said ? 'Change your comment' : 'Comment (everyone sees your name)'}</label><input id="remark" data-draft maxlength="120" autocomplete="off" required></div><div class="row"><button class="btn main">Post</button></div></form>${remarks(x, v.host)}
        <div class="row">${m.done ? '<p><strong>You’re done.</strong> You can still change your mind until everyone is.</p>' : `<button class="btn main" id="lookDone" data-do="lookDone" ${m.vibe ? '' : 'disabled'}>${m.vibe ? 'I’m done' : 'Pick a reaction first'}</button>`}${pull(v, x.k)}</div>`;
    },
    seen: (v) => `${h2(esc(v.item.name), `Item ${v.turn} of ${v.of}`)}${pitchOf(v.item)}${feedback(v.item, v.host)}<p class="twist">Whose could it be? You’ll guess at the end.</p>${pull(v, v.item.k)}`,
    guess(v) {
      const picks = v.done ? v.mine : (ui.owners ??= {}), used = Object.values(picks);
      return `${h2(v.done ? 'Your guesses are in' : 'Whose is whose?')}<p>${v.done ? 'The answers come once everyone has guessed.' : 'Pick an owner for each item. Reactions and comments are your clues. Leave one blank if you have no idea.'}</p>
        <div class="list">${v.items.map((x) => `<div class="thing">${photo(x)}<div><h3>${esc(x.name)}</h3>${x.yours ? '<p class="hint">This one’s yours.</p>' : v.done ? `<p>Your guess: <strong>${esc(v.suspects.find((p) => p.id === picks[x.k])?.name ?? 'none')}</strong></p>` : `<label for="owner-${x.k}">Who brought it?</label><select id="owner-${x.k}" data-owner="${x.k}"><option value="">No idea</option>${v.suspects.map((p) => `<option value="${p.id}" ${picks[x.k] === p.id ? 'selected' : ''}>${esc(p.name)}${used.includes(p.id) && picks[x.k] !== p.id ? ' (picked already)' : ''}</option>`).join('')}</select>`}
          ${pitchOf(x)}${feedback(x, v.host)}${pull(v, x.k)}</div></div>`).join('')}</div>
        ${v.done ? '' : '<div class="row"><button class="btn main" id="castOwners" data-do="castOwners">Lock in my guesses</button></div>'}`;
    },
    drumroll: (v) => `${h2('Whose was it?', `Answer ${v.turn} of ${v.of}`)}<p>${esc(v.item.name)}</p><h3>The team thinks…</h3><div class="list">${v.votes.map((x) => `<div class="answer"><strong>${esc(x.name)}</strong><small>${n(x.count, 'vote')}</small></div>`).join('') || '<p class="hint">Nobody dared to guess.</p>'}</div>${v.you ? '<p class="hint">It’s yours. Say nothing.</p>' : ''}${pull(v, v.item.k)}`,
    answer: (v) => `${h2(`It was ${esc(v.owner)}’s!`, `Answer ${v.turn} of ${v.of}`)}<p class="twist">${v.you ? 'Your turn: tell everyone the story behind it.' : `${esc(v.owner)}, tell us the story.`}</p>
      <div class="list">${v.guesses.map((x) => `<div class="answer ${x.right ? 'odd' : ''}">${esc(x.name)} guessed ${esc(x.guess)}${x.right ? ' <strong>(right)</strong>' : ''}</div>`).join('') || '<p class="hint">No guesses</p>'}</div>${feedback(v.item)}<h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${won(v)}${board(v.board)}<h3>The final board</h3><div class="list">${v.items.map((x) => `<div class="thing">${photo(x)}<div><p class="verdict v${Math.min(2, x.wants.length)}">${['😅 No buyer found', '✅ Sold!', '🔥 Bidding war'][Math.min(2, x.wants.length)]}</p><h3>${esc(x.name)}</h3><p class="hint">Brought by ${esc(x.owner)}</p>${wanters(x, 'Nobody wanted it')}${tallies(x)}${remarks(x)}
      ${x.to ? `<p class="takes ${x.toYou ? 'mine' : ''}">🎁 ${x.wished ? `Goes home with ${x.toYou ? 'you' : esc(x.to)}` : `Surprise! It’s ${x.toYou ? 'yours' : `${esc(x.to)}’s`} now`}</p>` : ''}</div></div>`).join('')}</div>
      <h3>Awards</h3>${prizes([['Most wanted', v.wanted, (c) => `Wanted by ${c}`], ['Crowd favourite', v.favourite, (c) => `❤️ ${c}`], ['Biggest laugh', v.laugh, (c) => `😂 ${c}`], ['Unsellable legend', v.legend, (c) => (c ? `No buyers, but 😂 ${c}` : 'No buyers at all')], ['Best detective', v.detective, (c) => n(c, 'right guess')], ['Best disguise', v.disguise, (c) => `Fooled people ${times(c, 'time', 'times')}`]])}
      <p class="hint">The swap is a suggestion: hand the items over yourselves. Photos are deleted 10 minutes after this board appears, or sooner if the host closes the game.</p>`,
  },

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

  alike: {
    pick: (v) => `${h2(esc(v.q), `Question ${v.at} of ${v.of}`)}<p>What will <strong>most people</strong> pick? ${v.mine === null ? '' : 'You can change your pick until everyone is in.'}</p><div class="list" role="group" aria-label="Answers">${v.opts.map((o, i) => pickBtn('alike', i, v.mine === i, esc(o))).join('')}</div>`,
    reveal: (v) => `${h2(esc(v.q), `Question ${v.at} of ${v.of}`)}<div class="list">${v.opts.map((o, i) => `<div class="answer ${o.top ? 'odd' : ''}"><strong>${esc(o.text)}</strong>${o.top ? ' (most picked)' : ''}<small>${o.count ? `${n(o.count, 'pick')}: ${esc(list(o.names))}` : 'Nobody'}${v.mine === i ? ' · your pick' : ''}</small></div>`).join('')}</div><h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${won(v)}${board(v.board)}${prizes([['Hive mind', v.hive, (c) => `Went with the crowd ${c === 1 ? 'once' : `${c} times`}`], ['Lone wolf', v.lone, (c) => n(c, 'solo pick')]])}`,
  },

  who: {
    answer: (v) => (v.done ? `${h2('Your answers are in')}<p>Nobody can see which ones are yours.</p>` : `${h2('Tell us about yourself')}<p>Short and true. Skip any you like, but answer at least one. Nobody sees who wrote what.</p>
      <form data-form="who">${v.prompts.map((q, i) => `<div class="field"><label for="ans${i}">${esc(q)}</label><input id="ans${i}" data-draft maxlength="140" autocomplete="off"></div>`).join('')}<div class="row"><button class="btn main">Hand in my answers</button></div></form>`),
    guess: (v) => `${h2('Who wrote this?', `Answer ${v.turn} of ${v.of}`)}<p class="hint">${esc(v.prompt)}</p><blockquote class="quote">${esc(v.answer)}</blockquote>
      ${v.mine ? sent('Guess locked in.') : `<p class="hint">If it’s yours, pick someone anyway so nobody can tell.</p><div class="list" role="group" aria-label="Who wrote it">${v.suspects.map((p) => pickBtn('author', p.id, false, esc(p.name))).join('')}</div>`}`,
    reveal: (v) => `${h2(v.you ? 'You wrote this one' : `${esc(v.who)} wrote it`, `Answer ${v.turn} of ${v.of}`)}<p class="hint">${esc(v.prompt)}</p><blockquote class="quote">${esc(v.answer)}</blockquote>
      <div class="list">${v.guesses.map((x) => `<div class="answer ${x.right ? 'odd' : ''}">${esc(x.name)} guessed ${esc(x.guess)}${x.right ? ' <strong>(right)</strong>' : ''}</div>`).join('') || '<p class="hint">No guesses</p>'}</div><h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${won(v)}${board(v.board)}${prizes([['Mind reader', v.reader, (c) => n(c, 'right guess')], ['Dark horse', v.horse, (c) => `${times(c, 'person', 'people')} fooled`]])}`,
  },

  odd: {
    clue: (v) => `${h2(v.done ? 'Your clue is in' : 'Give a one-word clue', `Round ${v.round} of ${v.rounds}${v.clues > 1 ? ` · clue ${v.clue} of ${v.clues}` : ''}`)}${myWord(v, true)}${clues(v.said)}
      ${v.done ? '<p>Clues show once everyone has given one.</p>' : '<form data-form="clue"><div class="field"><label for="clue">Your clue (one word)</label><input id="clue" data-draft maxlength="20" autocomplete="off" autocapitalize="off" spellcheck="false"></div><div class="row"><button class="btn main">Hand in my clue</button></div></form>'}`,
    talk: (v) => `${h2('Who doesn’t fit?', `Round ${v.round} of ${v.rounds}`)}${myWord(v)}${clues(v.said)}<p>Talk it over out loud.${v.mode === 'close' ? ' Careful: the odd one may not know it’s them.' : ''}</p>`,
    vote: (v) => `${h2('Who’s the odd one out?', `Round ${v.round} of ${v.rounds}`)}${myWord(v)}${clues(v.said)}
      ${v.mine ? sent('Your vote is in.') : `<div class="list" role="group" aria-label="Vote">${v.players.map((p) => pickBtn('accuse', p.id, false, esc(p.name))).join('')}</div>`}`,
    steal: (v) => `${h2(`${esc(v.caught)} was caught`, `Round ${v.round} of ${v.rounds}`)}${v.you ? `<p>You’re the odd one, and they caught you. Guess the word to steal 3 points.</p>
      <form data-form="steal"><div class="field"><label for="steal">The word is…</label><input id="steal" data-draft maxlength="30" autocomplete="off"></div><div class="row"><button class="btn main">Guess</button></div></form>` : `${myWord(v)}<p>${esc(v.caught)} gets one guess at the word to steal 3 points…</p>`}`,
    reveal: (v) => `${h2(v.gone ? `${esc(v.odd)} left, so nobody wins this round` : v.caught ? (v.stole ? `Caught, but ${esc(v.odd)} stole it` : `Caught! It was ${esc(v.odd)}`) : `${esc(v.odd)} got away with it`, `Round ${v.round} of ${v.rounds}`)}
      <div class="big">The word was<b>${esc(v.main)}</b>${v.other ? `${v.you ? 'You' : esc(v.odd)} had<b>${esc(v.other)}</b>` : ''}</div>${v.guess !== null ? `<p>${esc(v.odd)} guessed “${esc(v.guess)}”: ${v.stole ? 'right!' : 'wrong.'}</p>` : ''}
      ${clues(v.said)}<h3>Votes</h3><div class="list">${v.votes.map((x) => `<div class="answer ${x.odd ? 'odd' : ''}"><strong>${esc(x.name)}</strong>: ${n(x.count, 'vote')}<small>From ${esc(list(x.voters))}</small></div>`).join('') || '<p class="hint">No votes</p>'}</div><h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${won(v)}${board(v.board)}${prizes([['Sharpest eye', v.sharp, (c) => n(c, 'right vote')], ['Smoothest liar', v.sly, (c) => n(c, 'escape')]])}`,
  },

  define: {
    write: (v) => `${h2(`What does “${esc(v.word)}” mean?`, `Word ${v.round} of ${v.rounds}`)}${v.done ? '<p><strong>Your meaning is in.</strong> Nobody will know it’s yours until the reveal.</p>' : `<p>Write a fake meaning that sounds real. Short and confident works best.</p>${writeBox('Your fake meaning', 'A small, round…')}`}`,
    vote: (v) => `${h2(`Which is the real meaning of “${esc(v.word)}”?`, `Word ${v.round} of ${v.rounds}`)}${v.mine !== null ? sent('Your vote is in.') : `<p class="hint">Your own fake isn’t on your list.</p><div class="list" role="group" aria-label="Meanings">${v.choices.map((c) => pickBtn('meaning', c.i, false, esc(c.text))).join('')}</div>`}`,
    reveal: (v) => `${h2(`“${esc(v.word)}” really means…`, `Word ${v.round} of ${v.rounds}`)}<div class="list">${v.choices.map((c) => `<div class="answer ${c.real ? 'odd' : ''}">${c.real ? '<strong>Real:</strong> ' : ''}${esc(c.text)}<small>${c.real ? '' : `Fake by ${c.yours ? 'you' : esc(c.by)}. `}${c.voters.length ? `Picked by ${esc(list(c.voters))}` : 'Nobody picked it'}</small></div>`).join('')}</div><h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${won(v)}${board(v.board)}${prizes([['Walking dictionary', v.dictionary, (c) => n(c, 'real meaning') + ' found'], ['Silver tongue', v.tongue, (c) => `${times(c, 'person', 'people')} fooled`]])}`,
  },

  emoji: {
    write: (v) => (v.done ? `${h2('Your riddle is in')}<p>Get ready to crack everyone else’s.</p>` : `${h2('Write it in emojis', `Your ${esc(v.cat.toLowerCase())}`)}<div class="big">Your title<b>${esc(v.title)}</b></div>${v.canSwap ? '<div class="row"><button class="btn" id="swap" data-do="swap">Swap it (once)</button></div>' : ''}
      <form data-form="riddle"><div class="field"><label for="riddle">Your riddle: 1 to ${v.max} emojis, nothing else</label><input id="riddle" class="emo" data-draft maxlength="80" autocomplete="off" placeholder="🚢🧊💔"></div><div class="row"><button class="btn main">Hand in my riddle</button></div></form>`),
    guess: (v) => `${h2(v.you ? 'Your riddle is up' : `Crack ${esc(v.by)}’s riddle`, `Riddle ${v.turn} of ${v.of} · ${esc(v.cat)}`)}<p class="riddle">${esc(v.riddle)}</p>
      ${v.you ? '<p>Sit back and watch them squirm.</p>' : v.cracked ? sent('You cracked it!') : `<form data-form="crack"><div class="field"><label for="crack">Your guess</label><input id="crack" data-draft maxlength="60" autocomplete="off"></div><div class="row"><button class="btn main">Guess</button></div></form>${v.tries.length ? `<p class="hint">Not it: ${esc(v.tries.slice(-5).join(', '))}</p>` : ''}`}
      ${v.solved.length ? `<p><strong>Cracked by:</strong> ${esc(list(v.solved))}</p>` : ''}`,
    reveal: (v) => `${h2(`It was “${esc(v.answer)}”`, `Riddle ${v.turn} of ${v.of} · ${esc(v.cat)}`)}<p class="riddle">${esc(v.riddle)}</p><p>${v.solved.length ? `Cracked by ${esc(list(v.solved))}, in that order.` : 'Nobody cracked it.'}${v.scored ? ` ${v.you ? 'You get' : `${esc(v.by)} gets`} 2 points.` : ''}</p><h3>Scores</h3>${board(v.board)}`,
    end: (v) => `${won(v)}${board(v.board)}${prizes([['Code breaker', v.breaker, (c) => `${n(c, 'point')} from guessing`], ['Emoji artist', v.artist, (c) => `${n(c, 'riddle')} that scored`]])}`,
  },

  quiz: {
    ask: (v) => `${h2(esc(v.q), `Question ${v.at} of ${v.of}`)}${v.master ? `<p>Only you can see the right answer. Read the question out if you like.</p><div class="list">${v.answers.map((a, i) => `<div class="answer ${i === v.right ? 'odd' : ''}">${i === v.right ? '<strong>Right:</strong> ' : ''}${esc(a)}</div>`).join('')}</div>`
      : `${v.mine !== null ? sent('Answer locked in.') : '<p>Quick! Faster right answers score more.</p>'}<div class="list" role="group" aria-label="Answers">${v.answers.map((a, i) => pickBtn('answer', i, v.mine === i, esc(a), v.mine !== null)).join('')}</div>`}`,
    reveal: (v) => `${h2(esc(v.q), `Question ${v.at} of ${v.of}`)}<div class="list">${v.answers.map((a, i) => `<div class="answer ${i === v.right ? 'odd' : ''}">${i === v.right ? '<strong>Right:</strong> ' : ''}${esc(a)}<small>${n(v.counts[i], 'pick')}${v.mine === i ? ' · your answer' : ''}</small></div>`).join('')}</div>
      <h3>Top ${v.top.length}</h3>${board(v.top)}${v.me ? `<p class="hint">You’re in place ${v.me.place} with ${n(v.me.score, 'point')}.</p>` : ''}`,
    end: (v) => `${won(v)}${v.board.some((r) => r.score) ? `<ol class="podium">${v.board.filter((r) => r.score).slice(0, 3).map((r) => `<li><b>${esc(r.name)}</b>${n(r.score, 'point')}</li>`).join('')}</ol>` : ''}${board(v.board)}`,
  },

  sketch: {
    start: (v) => (v.done ? `${h2('Your phrase is in', `Step 1 of ${v.turns}`)}<p>It’s about to be drawn by someone else…</p>` : `${h2('Start a chain', `Step 1 of ${v.turns}`)}<p>Write something to draw. Or take our idea:</p><p class="twist">${esc(v.idea)}</p><div class="row"><button class="btn" id="useIdea" data-do="useIdea">Use this idea</button></div>${writeBox('Your phrase', 'A dragon at the photocopier')}`),
    draw: (v) => (v.done ? `${h2('Your drawing is in', `Step ${v.turn} of ${v.turns}`)}<p>Passing it on…</p>` : `${h2('Draw this', `Step ${v.turn} of ${v.turns}`)}<blockquote class="quote">${esc(v.prompt)}</blockquote>
      <canvas id="pad" class="pad" width="600" height="600" aria-label="Drawing area. Draw with your finger or mouse."></canvas>
      <div class="row" role="group" aria-label="Colour">${INKS.map(([, label], i) => pickBtn('ink', i, (ui.ink ?? 0) === i, `<span class="swatch s${i}" aria-hidden="true"></span>${label}`)).join('')}</div>
      <div class="row"><button class="btn" id="undo" data-do="undo">Undo</button><button class="btn" id="wipe" data-do="wipe">Clear</button><span class="hint" id="ink">${inkLeft()}</span></div>
      <div class="row"><button class="btn main" id="sendArt" data-do="sendArt">Hand in my drawing</button></div>`),
    describe: (v) => (v.done ? `${h2('Your description is in', `Step ${v.turn} of ${v.turns}`)}<p>Passing it on…</p>` : `${h2('What is this?', `Step ${v.turn} of ${v.turns}`)}${art(v.art, 'The drawing to describe')}${writeBox('Describe the drawing', 'It’s a…')}`),
    show: (v) => `${h2(`Chain ${v.at} of ${v.of}`, 'Show and tell')}<ol class="chain">${v.steps.map((st) => `<li>${drawing(st, 'A drawing')}${v.full && !st.yours && !st.skipped ? pickBtn('star', st.k, v.star === st.k, v.star === st.k ? '⭐ Your star' : '☆ Give my star') : st.yours && v.full ? '<p class="hint">Yours</p>' : ''}</li>`).join('')}</ol>
      ${v.full ? '<p class="hint">One star per chain, not for your own step. You can move it until the host moves on.</p>' : `<p class="hint">${n(v.left, 'more step')} to come…</p>`}`,
    end: (v) => `${won(v)}${board(v.board)}${v.artists.length ? `<h3>Artist of the day</h3><div class="gallery">${v.artists.map((a) => `<figure>${art(a.art, `Drawing by ${a.by}`)}<figcaption>${esc(a.by)}, ${n(a.stars, 'star')}</figcaption></figure>`).join('')}</div>` : ''}
      ${v.chains.map((c) => `<h3>Chain of the day: ${n(c.stars, 'star')}</h3><ol class="chain">${c.steps.map((st) => `<li>${drawing(st, st.by ? `Drawing by ${st.by}` : 'A drawing')}<p class="hint">${esc(st.by || 'Skipped')}</p></li>`).join('')}</ol>`).join('')}`,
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
  extend: () => doIt('extend'),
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
  alike: (id) => act({ i: +id }),
  author: (id) => act({ who: id }),
  accuse: (id) => act({ who: id }),
  meaning: (id) => act({ i: +id }),
  swap: () => act({ swap: true }),
  answer: (id) => act({ i: +id }),
  useIdea: () => act({ text: S.view.idea }),
  ink(id) { ui.ink = +id; redrawStage(); },
  undo() { ui.strokes?.pop(); redrawStage(); },
  wipe() { if (ui.strokes?.length && confirm('Clear your drawing?')) { ui.strokes = []; redrawStage(); } },
  sendArt: () => (ui.strokes?.length ? act({ strokes: ui.strokes }) : toast('Draw something first.')),
  star: (id) => act({ k: +id }),
  itemvibe: (id) => act({ vibe: id }),
  wantit: () => act({ want: !S.view.mine.want }),
  lookDone: () => act({ done: true }),
  castOwners: () => act({ picks: ui.owners ?? {} }),
  pull: (k) => confirm('Remove this item and its photo for everyone?') && doIt('curate', { data: { op: 'item', k: +k } }),
  hush(id) { const [k, by] = id.split('.'); if (confirm('Remove this comment?')) doIt('curate', { data: { op: 'say', k: +k, by } }); },
};
for (const k of [0, 1, 2]) clicks[`award${k}`] = (id) => { (ui.awards ??= [])[k] = +id; redrawStage(); };

document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-do]');
  if (b && !b.disabled) clicks[b.dataset.do]?.(b.dataset.id);
});
document.addEventListener('input', (e) => { if (S && e.target.matches('[data-draft]')) drafts[`${S.step}|${e.target.id}`] = e.target.value; });
document.addEventListener('change', (e) => {
  const { opt: key, owner } = e.target.dataset;
  if (key) doIt('option', { key, value: e.target.value });
  if (owner) { (ui.owners ??= {})[owner] = e.target.value; redrawStage(); }
  if (e.target.matches('[data-photo]') && e.target.files[0]) loadSnap(e.target.files[0]);
});
document.addEventListener('input', (e) => {
  if (e.target.id !== 'zoom' || !ui.snap) return;
  const { fit, fill } = placeSnap();
  zoomSnap((fit * ((fill * 4) / fit) ** (e.target.value / 100)) / ui.snap.k);
});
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
  if (kind === 'item') {
    const data = { name: val('itemname'), pitch: val('pitch') };
    try { await sendSnap(); } catch (err) { toast(err.message); btn.disabled = false; return; }
    if (!await act(data)) btn.disabled = false;
    return;
  }
  if (kind === 'remark') {
    const ok = await act({ say: val('remark') }), box = $('#remark'), post = $('[data-form=remark] .main');
    if (ok) { delete drafts[`${S.step}|remark`]; if (box) box.value = ''; }
    if (post) post.disabled = false;
    return;
  }
  if (kind === 'crack') { // a wrong guess keeps the form, so clear it for the next try
    await act({ text: val('crack') });
    delete drafts[`${S.step}|crack`];
    const box = $('#crack'); if (box) { box.value = ''; box.focus(); }
    btn.disabled = false;
    return;
  }
  const forms = {
    clip: () => ({ url: val('url'), from: val('from'), to: val('to'), why: val('why') }),
    line: () => ({ text: val('line') }),
    ideas: () => ({ ideas: [1, 2, 3, 4, 5].map((i) => val(`idea${i}`)) }),
    truths: () => ({ truths: [1, 2, 3, 4].map((i) => val(`truth${i}`)), lies: [1, 2, 3, 4].map((i) => val(`lie${i}`)) }),
    who: () => ({ answers: [0, 1, 2].map((i) => val(`ans${i}`)) }),
    clue: () => ({ word: val('clue') }),
    steal: () => ({ word: val('steal') }),
    riddle: () => ({ riddle: val('riddle') }),
  };
  const data = (forms[kind] ?? forms.truths)();
  if (!await act(data)) btn.disabled = false;
});
addEventListener('popstate', open);

try { ({ games, share } = await api('/games')); await open(); }
catch (e) { app.textContent = e.message; }
