// Plays all thirteen games in a real browser with three players (four for the games that need them). Needs Node 22+ and Edge or Chrome.
// Run: npm run e2e. Screenshots go to SHOTS, or a temporary folder.
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

if (typeof WebSocket === 'undefined') { console.error('The browser test needs Node 22 or later.'); process.exit(1); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const browser = process.env.BROWSER_PATH || [
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((f) => fs.existsSync(f));
if (!browser) { console.error('No browser found. Set BROWSER_PATH.'); process.exit(1); }
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'funday-'));
const D = process.env.SHOTS || tmp;
fs.mkdirSync(D, { recursive: true });
const URL0 = 'http://localhost:3977';
const srv = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT: '3977', HOST: '', TRUST_PROXY: '1', DATA_DIR: path.join(tmp, 'data') }, stdio: 'inherit' });
const ed = spawn(browser, ['--headless=new', '--remote-debugging-port=9377', `--user-data-dir=${path.join(tmp, 'browser')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;for(let i=0;i<60&&!ver;i++){await sleep(300);try{ver=await(await fetch('http://127.0.0.1:9377/json/version')).json()}catch{}}
const ws=new WebSocket(ver.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const[a,b]=pend.get(m.id);m.error?b(new Error(JSON.stringify(m.error))):a(m.result)}
 else if(m.method==='Runtime.exceptionThrown')console.log('EXC',m.params.exceptionDetails.exception?.description);
 else if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!m.params.entry.url?.endsWith('/join'))console.log('LOG',m.params.entry.text,m.params.entry.url);
 else if(m.method==='Page.javascriptDialogOpening'){console.log('dialog:',m.params.message);cdp('Page.handleJavaScriptDialog',{accept:true},m.sessionId)}};
const cdp=(method,params={},sessionId)=>new Promise((a,b)=>{const i=++id,late=setTimeout(()=>b(new Error('the browser stopped answering: '+method)),30000);pend.set(i,[(v)=>{clearTimeout(late);a(v)},(e)=>{clearTimeout(late);b(e)}]);ws.send(JSON.stringify({id:i,method,params,sessionId}))});
let pages=0; // each browser gets its own address, like teammates at home, so together they don't hit the limit for one address
async function page(w,h){const{browserContextId}=await cdp('Target.createBrowserContext');const{targetId}=await cdp('Target.createTarget',{url:'about:blank',browserContextId});const{sessionId:s}=await cdp('Target.attachToTarget',{targetId,flatten:true});
 for(const m of['Page.enable','Runtime.enable','Log.enable'])await cdp(m,{},s);await cdp('Network.enable',{},s);await cdp('Network.setExtraHTTPHeaders',{headers:{'X-Forwarded-For':`10.0.0.${++pages}`}},s);await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500},s);
 const P={ev:async x=>{const r=await cdp('Runtime.evaluate',{expression:x,awaitPromise:true,returnByValue:true,userGesture:true},s);if(r.exceptionDetails)throw new Error(x+' '+r.exceptionDetails.exception?.description);return r.result.value},
 go:u=>cdp('Page.navigate',{url:u},s),
 wait:async(sel,t=8000)=>{for(let e=Date.now()+t;Date.now()<e;){if(await P.ev(`!!document.querySelector(${JSON.stringify(sel)})`).catch(()=>0))return;await sleep(50)}throw new Error('no '+sel+': '+await P.ev('document.body.innerText'))},
 click:async sel=>{await P.wait(sel+':not(:disabled)');await P.ev(`document.querySelector(${JSON.stringify(sel+':not(:disabled)')}).click()`);await sleep(120)},
 text:async t=>{for(let i=0;i<100;i++){if((await P.ev('document.body.innerText')).includes(t))return;await sleep(50)}throw new Error('no text '+t+': '+await P.ev('document.body.innerText'))},
 set:(sel,v)=>P.ev(`(()=>{const f=document.querySelector(${JSON.stringify(sel)});f.value=${JSON.stringify(v)};for(const e of['input','change'])f.dispatchEvent(new Event(e,{bubbles:true}))})()`),
 shot:async n=>{await sleep(400);const ov=await P.ev('document.documentElement.scrollWidth>innerWidth');if(ov)console.log('OVERFLOW',n);const r=await cdp('Page.captureScreenshot',{captureBeyondViewport:true},s);fs.writeFileSync(`${D}/${n}.png`,Buffer.from(r.data,'base64'))}};return P}
let passed=false;
try{
 const a=await page(1200,900),b=await page(390,844),c=await page(390,844),ps=[a,b,c];
 const ready=async(shots)=>{for(const p of ps){await p.wait('#ready');if(shots&&p===b)await b.shot('rules-m');if(shots&&p===a)await a.shot('rules')}for(const p of ps)await p.click('#ready')};
 await a.go(URL0);await a.wait('.ticket');await a.shot('home');await b.go(URL0);await b.wait('.ticket');await b.shot('home-m');
 await a.click('.ticket[data-game=story] .btn');await a.set('#name','Asha');await a.click('dialog .main');await a.wait('#start');
 const code=await a.ev('location.pathname.slice(1)');console.log('room',code);
 await b.set('#code',code.toLowerCase());await b.click('.stub .btn');await b.wait('dialog');await b.set('#name','asha');await b.click('dialog .main');await b.text('already has that name');await b.set('#name','Ravi');await b.click('dialog .main');await b.wait('#stage h2');
 await c.go(URL0+'/'+code.toLowerCase());await c.wait('dialog');await c.shot('join-m');await c.set('#name','<b>Meera</b>');await c.click('dialog .main');await c.wait('#stage h2');
 await a.text('3 players');await b.click('#wish-truth');await c.click('#wish-truth');await a.text('♥ 2');await a.shot('lobby');await b.shot('lobby-m');
 // story
 await a.set('#opt-timer','120');await a.click('#start');await ready(true);await b.text('left');
 for(let t=1;t<=3;t++){for(const p of ps)await p.text(`Line ${t} of 3`);
  if(t==2){await c.set('#line','half typed');await a.set('#line','x');await a.shot('story')}
  for(const[i,p]of ps.entries()){await p.set('#line',`Then person ${i} did silly thing number ${t}.`);await p.click('form .main');if(t==2&&i==0){const v=await c.ev('document.querySelector("#line").value');if(v!=='half typed')console.log('DRAFT LOST',v)}}}
 await b.text('Read it out loud');await a.click('#next');await a.click('#next');await b.text('more line');await b.shot('read-m');
 for(let i=0;i<40&&await a.ev('!!document.querySelector("#next")');i++)await a.click('#next');
 for(const p of ps){await p.click('[data-do=storyvote]');await p.click('[data-do=bestline]');if(p ===b)await b.shot('storyvote-m');await p.click('#castStory')}
 await a.text('Line of the day');await sleep(3200);
 await b.click('[data-do=react][data-id="😂"]');await c.click('[data-do=react][data-id="🔥"]');await a.wait('.floater');await a.shot('storyend');await a.click('#lobby');
 // gifts
 await a.click('#game-gifts');await a.wait('#opt-budget');await a.set('#opt-budget','₹800');await a.click('#start');await b.wait('#ready');await a.click('#go');
 for(const[i,p]of ps.entries()){await p.wait('#idea1');await p.set('#idea1','Desk plant '+i);await p.set('#idea2','Fancy mug '+i);await p.click('form .main')}
 await a.text('Check the suggestions');await a.set('#add','Board game');await a.click('[data-form=add] .main');await a.wait('input[value="Board game"]');await a.shot('review');await a.click('#next');
 for(const p of ps){await p.wait('#giftvote-1');await p.click('#giftvote-1');await p.click('#giftvote-2');if(p ===b)await b.shot('giftvote-m');await p.click('#castGifts')}
 for(const p of ps){await p.wait('.gift');await p.click('[data-do=want]');await p.click('[data-do=give]');await p.set('#note','Size M, no chocolate');if(p ===b)await b.shot('pick-m');if(p ===a)await a.shot('pick');await p.click('#sendPicks')}
 await b.wait('#again');await b.click('#again');await b.text('You asked for a new draw');for(const p of [a,c]){await p.wait('#agree');await p.click('#agree')}
 await a.text('asked for a new draw');await a.click('#redraw');await a.text('drawn again');await a.shot('agree');
 for(const p of ps){await p.wait('#agree');await p.click('#agree')}
 await a.wait('#next');await a.click('#next');
 for(const p of ps)await p.text('secret gifter');await b.shot('done-m');await a.shot('done');
 await a.set('#say-giftee','Hello from your Santa');await a.click('[data-to=giftee] .main');
 const got=[];for(const p of [b,c]){for(let i=0;i<40;i++){if((await p.ev('document.body.innerText')).includes('Hello from your Santa'))break;await sleep(50)}if((await p.ev('document.body.innerText')).includes('Hello from your Santa'))got.push(p)}
 if(got.length!==1)throw new Error('santa message reached '+got.length+' people');
 await got[0].set('#say-santa','Thank you!');await got[0].click('[data-to=santa] .main');await a.text('Thank you!');await a.text('Size M');await a.shot('done-chat');await got[0].shot('santa-chat-m');
 await a.click('#flip-chat');await got[0].text('turned the Santa chat off');await got[0].shot('chat-off-m');if((await got[0].ev('document.body.innerText')).includes('Thank you!'))throw new Error('chat shown while off');await a.click('#flip-chat');await got[0].text('Thank you!');
 await b.go(URL0+'/'+code);await b.text('secret gifter');
 await a.click('#next');await a.text('Who gave what');await a.click('#lobby');
 // truth
 await a.click('#game-truth');await a.wait('#opt-mode');await a.set('#opt-mode','mix');await a.click('#start');await ready();
 for(const p of ps){await p.wait('#truth1');if(p ===a)await a.shot('fill');for(const k of['truth','lie'])for(const n of[1,2,3])await p.set(`#${k}${n}`,`A ${k} statement ${n}`);await p.click('form .main')}
 for(let t=0;t<3;t++){for(const p of ps){await p.wait('#stage h2');await p.text('urn '+(t+1));if(await p.ev('!!document.querySelector("[data-do=guess]")')){if(t==0&&!await p.ev('!!document.querySelector("[aria-pressed=true]")')){await p.click('[data-do=sure]');await p.shot('guess')}await p.click('[data-do=guess]')}}
  await a.text('Reveal the answer');if(t==0)await a.shot('tally');await a.click('#next');await a.wait('.answer.odd');if(t==0)await a.shot('reveal');await a.click('#next')}
 await a.text('won');await b.click('#wish-excuses');await a.text('♥ 1');await a.shot('truthend');await b.shot('truthend-m');
 // excuses, picked from the results screen
 await a.click('#game-excuses');await a.wait('#opt-rounds');await a.set('#opt-rounds','1');await a.set('#opt-custom','The demo broke & nobody told <i>Bob</i>');await a.click('#start');await ready();
 for(const[i,p]of ps.entries()){await p.wait('#line');if(p ===b)await b.shot('excuse-m');await p.set('#line','Technically <script>dog</script> '+i+' ate it');await p.click('form .main')}
 for(const p of ps){await p.wait('[data-do=award0]');for(const k of[0,1,2])await p.click(`[data-do=award${k}]`);if(p ===a)await a.shot('evote');await p.click('#castAwards')}
 await a.text('2 more awards');await a.click('#next');await a.click('#next');await a.text('Final scores');await a.shot('awards');await a.click('#next');await a.text('Excuse Champion');await a.shot('champ');
 await a.click('#lobby');
 // clips
 await a.click('#game-clips');await a.wait('#opt-theme');await a.click('#start');await ready();
 for(const[i,p]of ps.entries()){await p.wait('#url');if(p ===b)await b.shot('clip-m');await p.set('#url','https://youtu.be/dQw4w9WgXcQ');await p.set('#from','0:'+(10+i));await p.set('#to','0:40');await p.set('#why','It <b>slaps</b> '+i);await p.click('form .main')}
 for(let t=0;t<3;t++){for(const p of ps){await p.text('Clip '+(t+1)+' of');if(await p.ev('!!document.querySelector("[data-do=suspect]")')){await p.click('[data-do=suspect]');await p.click('[data-do=vibe]');if(t==0)await p.shot('clipguess');await p.click('#castClip')}}
  await a.text('s clip');if(t==0)await a.shot('clipreveal');await a.click('#next')}
 await a.text('won');await a.shot('clipend');
 // a fourth player for the games that need 4
 const d=await page(390,844);await d.go(URL0+'/'+code);await d.wait('dialog');await d.set('#name','Dev');await d.click('dialog .main');await d.wait('#stage h2');ps.push(d);await a.text('4 players');
 const drawOn=(p)=>p.ev(`(()=>{const c=document.querySelector('#pad'),r=c.getBoundingClientRect(),ev=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{clientX:r.left+x,clientY:r.top+y,bubbles:true,pointerId:7}));ev('pointerdown',30,30);for(let i=1;i<12;i++)ev('pointermove',30+i*15,30+i*10);ev('pointerup',210,150)})()`);
 // think alike
 await a.click('#game-alike');await a.wait('#opt-questions');await a.set('#opt-questions','5');await a.set('#opt-timer','0');await a.click('#start');await ready();
 for(let q=0;q<5;q++){for(const p of ps){await p.text(`Question ${q+1} of 5`);if(q==0&&p===b)await b.shot('alike-m');await p.click('[data-do=alike]')}await a.text('most picked');if(q==0)await a.shot('alike-reveal');await a.click('#next')}
 await a.text('Hive mind');await a.shot('alikeend');
 // who wrote that
 await a.click('#game-who');await a.wait('#opt-count');await a.set('#opt-count','8');await a.click('#start');await ready();
 for(const[i,p]of ps.entries()){await p.wait('#ans0');if(p===b)await b.shot('who-m');for(const k of[0,1,2])await p.set(`#ans${k}`,`Answer <i>${i}</i> number ${k}`);await p.click('form .main')}
 for(let t=0;t<8;t++){for(const p of ps){await p.text(`Answer ${t+1} of 8`);await p.click('[data-do=author]')}if(t==0)await c.shot('who-guess-m');await a.text('Scores');if(t==0)await a.shot('who-reveal');await a.click('#next')}
 await a.text('What’s next?');await a.shot('whoend');
 // odd one out
 await a.click('#game-odd');await a.wait('#opt-mode');await a.set('#opt-rounds','1');await a.click('#start');await ready();
 for(const[i,p]of ps.entries()){await p.wait('#clue');if(p===b)await b.shot('odd-m');await p.set('#clue','qwz'+'abcd'[i]);await p.click('form .main')}
 await a.text('Who doesn’t fit?');await a.shot('odd-talk');await a.click('#next');
 for(const p of ps){await p.wait('[data-do=accuse]');await p.click('[data-do=accuse]')}
 await a.text('Votes');await a.shot('odd-reveal');await a.click('#next');await a.text('What’s next?');
 // fake definitions
 await a.click('#game-define');await a.wait('#opt-rounds');await a.set('#opt-rounds','1');await a.click('#start');await ready();
 for(const[i,p]of ps.entries()){await p.wait('#line');if(p===b)await b.shot('define-m');await p.set('#line',`A small fish that only swims on ${['Monday','Tuesday','Friday','Sunday'][i]}s`);await p.click('form .main')}
 for(const p of ps){await p.wait('[data-do=meaning]');if(p===a)await a.shot('define-vote');await p.click('[data-do=meaning]')}
 await a.text('really means');await a.shot('define-reveal');await a.click('#next');await a.text('What’s next?');
 // emoji riddles
 await a.click('#game-emoji');await a.wait('#opt-category');await a.set('#opt-timer','90');await a.click('#start');await ready();
 for(const p of ps){await p.wait('#riddle');if(p===a){await a.click('#swap');await a.wait('#riddle')}if(p===b)await b.shot('emoji-m');await p.set('#riddle','abc');await p.click('form .main');await p.text('Emojis only');await p.set('#riddle','🎬 🍿');await p.click('form .main')}
 for(let t=0;t<4;t++){for(const p of ps){await p.text(`Riddle ${t+1} of`);if(await p.ev('!!document.querySelector("#crack")')){await p.set('#crack','surely not this');await p.click('[data-form=crack] .main');await p.text('Not it')}}
  if(t==0)await c.shot('emoji-guess-m');await a.click('#skip');await a.text('It was');if(t==0)await a.shot('emoji-reveal');await a.click('#next')}
 await a.text('What’s next?');
 // host quiz: the host runs it and doesn't play
 await a.click('#game-quiz');await a.wait('#opt-questions');await a.set('#opt-questions','Capital of France? | Paris | Rome | Oslo\nLargest planet? | Jupiter | Mars');await a.set('#opt-timer','45');await a.click('#start');
 for(const p of [b,c,d]){await p.wait('#ready');await p.click('#ready')}
 await a.text('Only you can see the right answer');await a.text('running it');await a.shot('quiz-master');if((await b.ev('document.body.innerText')).includes('Right:'))throw new Error('quiz answer shown to a player');
 for(let q=0;q<2;q++){for(const p of [b,c,d]){await p.wait('[data-do=answer]');if(q==0&&p===b)await b.shot('quiz-m');await p.click('[data-do=answer]')}await a.text('Top');if(q==0)await b.shot('quiz-reveal-m');await a.click('#next')}
 await a.text('What’s next?');await a.shot('quizend');
 // draw it on
 await a.click('#game-sketch');await a.wait('#opt-steps');await a.set('#opt-steps','4');await a.set('#opt-timer','0');await a.click('#start');await ready();
 for(const p of ps){await p.wait('#useIdea');await p.click('#useIdea')}
 for(const p of ps){await p.wait('#pad');await drawOn(p);if(p===b)await b.shot('sketch-draw-m');await p.click('#sendArt')}
 for(const p of ps){await p.wait('canvas.art');await p.wait('#line');if(p===c)await c.shot('sketch-describe-m');await p.set('#line','A sad duck on fire');await p.click('form .main')}
 for(const p of ps){await p.wait('#pad');await drawOn(p);await p.click('#sendArt')}
 for(let k=0;k<4;k++){await a.text(`Chain ${k+1} of 4`);for(let i=0;i<3;i++)await a.click('#next');for(const p of ps)if(await p.ev('!!document.querySelector("[data-do=star]")'))await p.click('[data-do=star]');if(k==0)await a.shot('sketch-show');await a.click('#next')}
 await a.text('What’s next?');await a.shot('sketchend');
 // swap shop, with photos drawn in the page
 await a.click('#game-swap');await a.wait('#opt-theme');await a.set('#opt-theme','Worst gift <b>ever</b>');await a.click('#start');await ready();
 const snap=(p,i)=>p.ev(`(async()=>{const c=document.createElement('canvas');c.width=1600;c.height=1000;const x=c.getContext('2d');x.fillStyle='hsl(${i*90} 60% 70%)';x.fillRect(0,0,1600,1000);x.font='500px serif';x.fillText(['🐟','🧣','☂️','🤖'][${i}],550,700);const b=await new Promise(r=>c.toBlob(r,'image/png')),d=new DataTransfer();d.items.add(new File([b],'x.png',{type:'image/png'}));const f=document.querySelector('#file');f.files=d.files;f.dispatchEvent(new Event('change',{bubbles:true}))})()`);
 for(const[i,p]of ps.entries()){await p.wait('#file');if(p===b)await b.shot('swap-pick-m');await snap(p,i);await p.wait('#crop');
  await p.ev(`(()=>{const c=document.querySelector('#crop'),ev=(t,x,y)=>c.dispatchEvent(new PointerEvent(t,{clientX:x,clientY:y,bubbles:true,pointerId:3}));ev('pointerdown',100,100);ev('pointermove',130,100);ev('pointerup',130,100);const z=document.querySelector('#zoom');z.value=45;z.dispatchEvent(new Event('input',{bubbles:true}))})()`);
  await p.set('#itemname',['Singing fish','Scarf <i>deluxe</i>','Broken umbrella','Robot'][i]);await p.set('#pitch','Barely used, honest. '+i);if(p===b)await b.shot('swap-crop-m');if(p===a)await a.shot('swap-crop');await p.click('form .main');if(p===a){await a.text('Your item is wrapped');await a.shot('swap-mine')}}
 const shown=(p,q)=>p.ev(`(async()=>{const l=[...document.querySelectorAll('${q}')];for(let i=0;i<60&&!l.every(x=>x.complete);i++)await new Promise(r=>setTimeout(r,50));return l.every(x=>x.naturalWidth===800)?l.length:0})()`);
 for(let t=0;t<4;t++){await b.text(`Item ${t+1} of 4`);await b.wait('.parcel');if(t==0)await b.shot('swap-wrapped-m');if(await b.ev("!!document.querySelector('.shot')"))throw new Error('photo sent while wrapped');await a.click('#next');
  for(const p of ps)await p.wait('#photo .shot');if(!await shown(b,'#photo .shot'))throw new Error('photo did not load');
  await c.set('#remark','half typed');await b.click('#itemvibe-lol');await a.text('Made me laugh 1');if(await c.ev("document.querySelector('#remark').value")!=='half typed')throw new Error('comment draft lost');
  if(t<3){await b.click('#wantit-now');await c.click('#wantit-now');await a.text('Wanted by')}await b.set('#remark','I had one <u>once</u>');await b.click('[data-form=remark] .main');await a.text('I had one <u>once</u>');
  for(const p of [a,c,d])await p.click('#itemvibe-love');if(t==0){await a.shot('swap-look');await b.shot('swap-look-m')}for(const p of ps)await p.click('#lookDone');
  await a.text('Whose could it be?');if(t==0)await a.shot('swap-seen');await a.click('#next')}
 for(const p of ps){await p.wait('#castOwners');await p.ev("for(const id of [...document.querySelectorAll('[data-owner]')].map(s=>s.id)){const s=document.getElementById(id);s.selectedIndex=1;s.dispatchEvent(new Event('change',{bubbles:true}))}");if(p===a){if(await shown(a,'.thing .shot')!==4)throw new Error('photos missing on the guess screen');await a.shot('swap-guess')}if(p===b)await b.shot('swap-guess-m');await p.click('#castOwners')}
 for(let t=0;t<4;t++){await a.text('The team thinks');if(t==0)await a.shot('swap-drumroll');await a.click('#next');await a.text('It was');if(t==0)await b.shot('swap-answer-m');await a.click('#next')}
 await a.text('The final board');if(await shown(a,'.thing .shot')!==4)throw new Error('photos missing on the final board');await a.shot('swapend');await b.shot('swapend-m');
 await a.click('#rematch');await b.wait('#ready');await a.text('Get ready');await a.click('#end');await a.wait('#game-story');await a.ev('document.querySelector("[data-do=kick]").click()');await sleep(800);console.log('kicked b sees:',(await b.ev('document.body.innerText')).slice(0,30),'| c:',(await c.ev('document.body.innerText')).slice(0,30));
 passed=true;console.log('E2E OK. Screenshots: '+D);
}catch(e){console.log('FAIL',e.message)}
await Promise.race([cdp('Browser.close').catch(()=>{}),sleep(5000)]);ed.kill();srv.kill();process.exit(passed?0:1);
