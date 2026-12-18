// Plays all five games in a real browser with three players. Needs Node 22+ and Edge or Chrome.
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
const srv = spawn(process.execPath, [path.join(ROOT, 'server.js')], { env: { ...process.env, PORT: '3977', HOST: '', DATA_DIR: path.join(tmp, 'data') }, stdio: 'inherit' });
const ed = spawn(browser, ['--headless=new', '--remote-debugging-port=9377', `--user-data-dir=${path.join(tmp, 'browser')}`, '--no-first-run', 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let ver;for(let i=0;i<60&&!ver;i++){await sleep(300);try{ver=await(await fetch('http://127.0.0.1:9377/json/version')).json()}catch{}}
const ws=new WebSocket(ver.webSocketDebuggerUrl);await new Promise(r=>ws.onopen=r);
let id=0;const pend=new Map();
ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id){const[a,b]=pend.get(m.id);m.error?b(new Error(JSON.stringify(m.error))):a(m.result)}
 else if(m.method==='Runtime.exceptionThrown')console.log('EXC',m.params.exceptionDetails.exception?.description);
 else if(m.method==='Log.entryAdded'&&m.params.entry.level==='error'&&!m.params.entry.url?.endsWith('/join'))console.log('LOG',m.params.entry.text,m.params.entry.url);
 else if(m.method==='Page.javascriptDialogOpening'){console.log('dialog:',m.params.message);cdp('Page.handleJavaScriptDialog',{accept:true},m.sessionId)}};
const cdp=(method,params={},sessionId)=>new Promise((a,b)=>{const i=++id;pend.set(i,[a,b]);ws.send(JSON.stringify({id:i,method,params,sessionId}))});
async function page(w,h){const{browserContextId}=await cdp('Target.createBrowserContext');const{targetId}=await cdp('Target.createTarget',{url:'about:blank',browserContextId});const{sessionId:s}=await cdp('Target.attachToTarget',{targetId,flatten:true});
 for(const m of['Page.enable','Runtime.enable','Log.enable'])await cdp(m,{},s);await cdp('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:1,mobile:w<500},s);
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
 await a.click('#rematch');await b.wait('#ready');await a.text('Get ready');await a.click('#end');await a.wait('#game-story');await a.ev('document.querySelector("[data-do=kick]").click()');await sleep(800);console.log('kicked b sees:',(await b.ev('document.body.innerText')).slice(0,30),'| c:',(await c.ev('document.body.innerText')).slice(0,30));
 passed=true;console.log('E2E OK. Screenshots: '+D);
}catch(e){console.log('FAIL',e.message)}
await cdp('Browser.close').catch(()=>{});ed.kill();srv.kill();process.exit(passed?0:1);
