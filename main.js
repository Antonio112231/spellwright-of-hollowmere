// errors show on the page when the address ends in ?debug, for testing
const DBG=/[?&]debug/.test(location.search);function dbg(t){if(!DBG)return;let d=document.getElementById('dbg');if(!d){d=document.createElement('pre');d.id='dbg';d.style.cssText='position:fixed;left:0;bottom:0;max-height:40vh;overflow:auto;z-index:99;background:#300c;color:#fdd;font:11px monospace;margin:0;padding:6px;white-space:pre-wrap;max-width:70vw';document.body.appendChild(d)}d.textContent+=t+'\n';if(d.textContent.length>6000)d.textContent=d.textContent.slice(-5000);d.scrollTop=1e9}
if(window.__early){for(const t of __early)dbg('(at load) '+t);window.__early=null}addEventListener('error',e=>dbg('ERR '+e.message+' @'+(e.filename||'').split('/').pop()+':'+e.lineno));addEventListener('unhandledrejection',e=>dbg('REJ '+(e.reason&&e.reason.message||e.reason)));
// Spellwright of Hollowmere: spells list, key bindings, HUD, first-person input and the game loop.
const STORE='spellwright-v4';
function load(){try{const s=JSON.parse(localStorage.getItem(STORE));if(Array.isArray(s)&&s.length){const c=s.map(sanitizeSpell).filter(Boolean);if(c.length)return c}}catch(e){}return null}
function save(){try{localStorage.setItem(STORE,JSON.stringify(spells))}catch(e){}}

// ---------- key names and bindings ----------
const RESERVED={KeyW:'moving forward',KeyA:'moving left',KeyS:'moving back',KeyD:'moving right',Space:'jumping',KeyB:'the spellbook',KeyP:'pause',Escape:'leaving mouse look',ArrowUp:'moving',ArrowDown:'moving',ArrowLeft:'turning',ArrowRight:'turning',KeyV:'switching the camera view',ShiftLeft:'switching how you aim'};
function keyName(k){
  if(!k)return'none';
  const M={Mouse0:'Left click',Mouse1:'Middle click',Mouse2:'Right click',Mouse3:'Mouse back',Mouse4:'Mouse forward',ShiftLeft:'Left Shift',ShiftRight:'Right Shift',ControlLeft:'Left Ctrl',ControlRight:'Right Ctrl',AltLeft:'Left Alt',AltRight:'Right Alt',Backquote:'`',Minus:'-',Equal:'=',BracketLeft:'[',BracketRight:']',Backslash:'\\',Semicolon:';',Quote:"'",Comma:',',Period:'.',Slash:'/',Tab:'Tab',CapsLock:'Caps Lock',Enter:'Enter'};
  if(M[k])return M[k];if(k.startsWith('Key'))return k.slice(3);if(k.startsWith('Digit'))return k.slice(5);if(k.startsWith('Numpad'))return'Num '+k.slice(6);return k;
}
// returns a message, and moves the key from any other spell to this one
function bindKey(i,k){
  if(!k){spells[i].key='';return'Key cleared.'}
  if(RESERVED[k])return`${keyName(k)} is used for ${RESERVED[k]}. Pick another key.`;
  if(!validKey(k))return'That key can’t be used. Pick another one.';
  let msg=`${spells[i].name} now casts with ${keyName(k)}.`;
  spells.forEach((s,j)=>{if(j!==i&&s.key===k){s.key='';msg+=` ${s.name} no longer has a key.`}});
  spells[i].key=k;save();renderSlots();return msg;
}
function castByKey(k){const i=spells.findIndex(s=>s.key===k);if(i>=0){castSpell(i);return true}return false}

// ---------- HUD ----------
function hud(){
  const p=st.p;
  $('hpfill').style.width=Math.max(0,p.hp/p.max*100)+'%';$('hpnum').textContent=`${Math.max(0,Math.ceil(p.hp))} / ${p.max}`;
  $('shfill').style.width=Math.min(100,p.shield/p.max*100)+'%';
  $('mpfill').style.width=(p.mana/p.mmax*100)+'%';$('mpnum').textContent=`${Math.floor(p.mana)} / ${p.mmax}`;
  const left=st.mons.length+st.spawnQ.length;const NW=LW().length;if(!arenaHud())$('wavet').textContent=`${esc(level.name)} · Wave ${Math.min(st.wave+1,NW)} of ${NW}`+(left&&st.state==='play'?` · ${left} monsters left`:'')+(st.wards.length?` · ${st.wards.length} ward${st.wards.length>1?'s':''} set`:'');
  document.querySelectorAll('#slots .slot').forEach(el=>{const s=spells[+el.dataset.i];if(s)el.classList.toggle('poor',spellCost(s).total>p.mana)});
  if(bannerT<=0)$('banner').style.opacity=0;
}
function renderSlots(){
  $('slots').innerHTML=spells.map((s,i)=>`<button class="slot" data-i="${i}" title="${esc(s.name)}"><kbd>${esc(keyName(s.key))}</kbd><b>${esc(s.name)}</b><span>${spellCost(s).total} mana</span></button>`).join('');
}
$('slots').addEventListener('click',e=>{const b=e.target.closest('.slot');if(b)openBook(+b.dataset.i)});

function showOv(h,p,btn){$('ovhome').textContent=level&&level.online?'Leave the match':'Main menu';$('ovh').textContent=h;$('ovp').textContent=p;$('ovgo').textContent=btn;$('ov').hidden=false;$('ovedit').hidden=!(level&&level.kind==='custom');if(document.pointerLockElement)document.exitPointerLock?.()}
$('ovgo').onclick=()=>{
  if(level&&level.kind==='arena'&&st.state==='won'){if(level.online){netLeaveMatch(true);return}playLevel(offlineArena(level.map,level.size,0,level.mode));return}
  if(level&&level.kind==='arena'&&st.state==='menu'){st.state='play';paused=false;$('ov').hidden=true;lockMouse();return}
  if(st.state==='won'&&campNext()){playLevel(campLevel(campNext()));return}
  $('ov').hidden=true;
  if(st.state==='menu'||st.state==='between')startWave();
  else if(st.state==='won'||st.state==='lost'){newGame(level);startWave()}
  else if(st.state==='paused'){st.state='play';paused=false}
  else if(level&&level.online&&st.state==='play'){}
  lockMouse();
};
$('ovhome').onclick=()=>{if(level&&level.online&&typeof netLeaveMatch==='function'){netLeaveMatch(false);return}goHome()};
$('ovedit').onclick=()=>{if(!level||level.kind!=='custom')return;if(level.fromMaker){$('ov').hidden=true;demo=false;makerOn=true;$('maker').hidden=false;level={kind:'maker',name:MK.map.name,map:MK.map};newGame(level);TER=MK.T||TER;st.state='menu';paused=true;resizeMaker();setMakerView(MK.view);return}openMaker(level.mine>=0?level.mine:null,level.mine>=0?null:level.map)};
function pauseGame(){if(st.state!=='play'||demo)return;if(level&&level.online){showOv('Menu','The match keeps going while this is open.','Back to the fight');$('ovhome').textContent='Leave the match';return}st.state='paused';paused=true;showOv('Paused',`The island waits for you. Aiming: ${aimMode==='hold'?'hold right-click to turn':'aim where you look'}. Press Left Shift in the game to switch.`,'Resume')}
$('pausebtn').onclick=pauseGame;
function win(){st.state='won';paused=true;
  if(level.kind==='campaign'){camp.done[level.id]=true;saveCamp(camp);const nx=campNext();showOv(`${level.name}: cleared`,nx?`Well cast. The next island, ${nx.name}, is open.`:'You beat the Hollowbark Elder and finished the campaign. Hollowmere is safe.',nx?'Next level':'Play again')}
  else if(level.kind==='custom')showOv(`${level.name}: cleared`,'Every wave is beaten. Try it with stranger, cheaper spells, or change the map.','Play again');
  else showOv('Hollowmere is safe','The Elder sinks back into the bog and the island glows again. Your code did it. Try again with stranger, cheaper spells?','Play again')}
function lose(){st.state='lost';paused=true;st.p.hp=0;showOv('The bog takes you',`You fell on wave ${st.wave+1}. Tip: put an “if my health < 40” block inside a “when I take damage” script to heal or teleport away in time.`,'Try again')}

// ---------- first-person mouse ----------
const cv=$('cv');let lockOK=null,drag3=null;
// two ways to aim: the mouse always turns you (locked), or you hold right-click to turn and aim with the free pointer
let aimMode=(()=>{try{return localStorage.getItem('sw-aim')==='hold'?'hold':'lock'}catch(e){return'lock'}})(),ptr=null,turn3=null;
function setAimMode(m){aimMode=m==='hold'?'hold':'lock';try{localStorage.setItem('sw-aim',aimMode)}catch(e){}document.body.classList.toggle('aimfree',aimMode==='hold');
  if(aimMode==='hold'&&document.pointerLockElement)document.exitPointerLock?.();if(st&&st.state==='play'){banner(aimMode==='hold'?'Hold right-click to turn. Spells go where the pointer is.':'Aim where you look');if(aimMode==='lock'&&!paused)lockMouse()}showLookHint()}
document.body.classList.toggle('aimfree',aimMode==='hold');
// the direction from your eyes to whatever the free pointer is over
function aimRay(){
  if(aimMode!=='hold'||!ptr||demo||!R3||!camera)return null;const r=cv.getBoundingClientRect();if(!r.width)return null;
  const v=new THREE.Vector3((ptr.x-r.left)/r.width*2-1,-(ptr.y-r.top)/r.height*2+1,.5).unproject(camera).sub(camera.position).normalize(),o=camera.position;
  let hx=o.x+v.x*120,hy=o.y+v.y*120,hz=o.z+v.z*120;
  for(let k=.5;k<=120;k+=.5){const x=o.x+v.x*k,y=o.y+v.y*k,z=o.z+v.z*k;if(y<=groundY(x,z)||(typeof solidAt==='function'&&solidAt(x,y,z))){hx=x;hy=y;hz=z;break}
    let hit=false;for(const m of st.mons){if(m.hp<=0||m.dead)continue;if(Math.hypot(m.x-x,m.z-z)<(m.r||.5)+.2){const f=groundY(m.x,m.z)+(m.y||0);if(y>f&&y<f+2.3){hit=true;break}}}if(hit){hx=x;hy=y;hz=z;break}}
  const p=st.p,ey=1.6*p.size+p.y+groundY(p.x,p.z),dx=hx-p.x,dy=hy-ey,dz=hz-p.z,l=Math.hypot(dx,dy,dz)||1;return[dx/l,dy/l,dz/l]}
cv.addEventListener('pointermove',e=>{ptr={x:e.clientX,y:e.clientY}});
function lockMouse(){
  if(st.state!=='play'||bookOpen||!cv.requestPointerLock||aimMode==='hold')return;
  try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{lockOK=false;showLookHint()})}catch(e){lockOK=false;showLookHint()}
}
function showLookHint(){$('lookhint').textContent=aimMode==='hold'?'Hold the right mouse button and drag to turn. Click to cast where the pointer is.':lockOK===false?'Drag with the mouse to look around. Click to cast.':'Click the view to look around with the mouse. Press Esc to free the mouse.';$('lookhint').hidden=st.state!=='play'||!!document.pointerLockElement}
document.addEventListener('pointerlockchange',()=>{if(document.pointerLockElement===cv)lockOK=true;else if(lockOK&&aimMode!=='hold'&&st.state==='play'&&!paused&&!bookOpen&&!demo&&!makerOn){if(level&&level.online){showLookHint()}else{st.state='paused';paused=true;showOv('Paused','The mouse is free. Click Resume to keep fighting.','Resume')}}showLookHint()});
document.addEventListener('pointerlockerror',()=>{lockOK=false;showLookHint()});
function look(dx,dy){yaw+=dx*.0025;pitch=Math.max(-1.35,Math.min(1.2,pitch-dy*.0025))}
let lockSkip=0;document.addEventListener('pointerlockchange',()=>{lockSkip=2});
document.addEventListener('mousemove',e=>{if(document.pointerLockElement!==cv)return;const dx=e.movementX||0,dy=e.movementY||0;if(lockSkip>0){lockSkip--;return}if(Math.abs(dx)>250||Math.abs(dy)>250)return;look(dx,dy)});
cv.addEventListener('pointerdown',e=>{
  if(st.state!=='play'||paused||demo)return;ptr={x:e.clientX,y:e.clientY};
  if(aimMode==='hold'&&e.pointerType==='mouse'){if(e.button===2){turn3={x:e.clientX,y:e.clientY,moved:false};cv.setPointerCapture?.(e.pointerId)}else{mouseDown=true;castByKey('Mouse'+e.button)}e.preventDefault();return}
  if(document.pointerLockElement===cv){mouseDown=true;castByKey('Mouse'+e.button);e.preventDefault();return}
  if(lockOK!==false&&e.pointerType==='mouse'){lockMouse();return}
  drag3={x:e.clientX,y:e.clientY,moved:false,b:e.button};cv.setPointerCapture?.(e.pointerId);mouseDown=true;
});
cv.addEventListener('pointermove',e=>{if(turn3){const dx=e.clientX-turn3.x,dy=e.clientY-turn3.y;if(Math.abs(dx)+Math.abs(dy)>3)turn3.moved=true;look(dx*1.6,dy*1.6);turn3.x=e.clientX;turn3.y=e.clientY;return}if(!drag3)return;const dx=e.clientX-drag3.x,dy=e.clientY-drag3.y;if(Math.abs(dx)+Math.abs(dy)>3)drag3.moved=true;look(dx*1.6,dy*1.6);drag3.x=e.clientX;drag3.y=e.clientY});
cv.addEventListener('pointerup',e=>{if(turn3&&e.button===2){if(!turn3.moved)castByKey('Mouse2');turn3=null;return}if(drag3&&!drag3.moved)castByKey('Mouse'+drag3.b);drag3=null});
addEventListener('pointerup',()=>{mouseDown=false});
cv.addEventListener('contextmenu',e=>e.preventDefault());
cv.addEventListener('auxclick',e=>e.preventDefault());

// ---------- keyboard ----------
addEventListener('keydown',e=>{
  if(bindWait!==null){e.preventDefault();finishBind(e.code==='Escape'?null:e.code,e.code==='Backspace'||e.code==='Delete');return}
  if(bookOpen){if(e.key==='Escape'&&!e.target.closest('.blocklyWidgetDiv,.blocklyDropDownDiv')){e.preventDefault();closeBook()}return}
  if(homeOn||makerOn){if(homeOn&&e.key==='Escape')showPanel(null);return}
  if(e.target.tagName==='INPUT'||e.target.tagName==='SELECT'||e.target.tagName==='TEXTAREA')return;
  if(st.state==='play'&&!paused&&(e.code==='Space'||e.code.startsWith('Arrow')||e.code==='Tab'))e.preventDefault();
  keys[e.code]=true;
  if(e.repeat)return;
  if(e.code==='KeyB'){e.preventDefault();openBook();return}
  if(typeof voiceKey==='function'&&voiceKey(e.code)){e.preventDefault();return}
  if(e.code==='KeyV'){camMode=camMode==='first'?'third':'first';banner(camMode==='first'?'Looking through your own eyes':'Watching yourself from behind');return}
  if(e.code==='KeyP'&&st.state==='play'){pauseGame();return}
  if(e.code==='ShiftLeft'&&st.state==='play'){setAimMode(aimMode==='hold'?'lock':'hold');return}
  if(e.code==='KeyG'&&level&&level.explore&&st.state==='play'){st.p.fly=!st.p.fly;st.p.vy=0;banner(st.p.fly?'Flying: Space to rise, C to sink':'Walking');return}
  if(!RESERVED[e.code]&&castByKey(e.code))e.preventDefault();
});
addEventListener('keyup',e=>{keys[e.code]=false});
addEventListener('blur',()=>{keys={}});
{const el=$('pad'),k=el.querySelector('i');let id=null;
 const set=e=>{const r=el.getBoundingClientRect(),dx=e.clientX-r.left-55,dy=e.clientY-r.top-55,l=Math.hypot(dx,dy),c=Math.min(l,40);pad.x=l?dx/l*c/40:0;pad.y=l?dy/l*c/40:0;k.style.transform=`translate(${pad.x*35}px,${pad.y*35}px)`};
 el.addEventListener('pointerdown',e=>{id=e.pointerId;el.setPointerCapture(id);set(e);e.stopPropagation()});
 el.addEventListener('pointermove',e=>{if(e.pointerId===id)set(e)});
 const end=()=>{id=null;pad.x=pad.y=0;k.style.transform=''};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)}

// ---------- key binding capture (used by the spellbook) ----------
let bindWait=null,bindCb=null;
function startBind(i,cb){bindWait=i;bindCb=cb;setTimeout(()=>addEventListener('pointerdown',bindMouse,true),0)}
function bindMouse(e){if(bindWait===null)return;e.preventDefault();e.stopPropagation();if(e.target&&e.target.closest&&e.target.closest('#keybtn')&&e.button===0){finishBind(null,false);return}finishBind('Mouse'+e.button,false)}
function finishBind(code,clear){removeEventListener('pointerdown',bindMouse,true);const i=bindWait;bindWait=null;const msg=clear?bindKey(i,''):code?bindKey(i,code):'Kept the old key.';if(bindCb)bindCb(msg)}

// ---------- loop ----------
let last=0;
function frame(t){
  const dt=Math.min(.05,(t-last)/1000||0);last=t;
  if(!paused)update(dt);
  if(bannerT>0&&!paused)bannerT-=dt;
  if(R3&&!bookOpen)render(paused?0:dt);hud();
  $('lookhint').hidden=st.state!=='play'||paused||!!document.pointerLockElement||lockOK===true&&false;
  requestAnimationFrame(frame);
}
function defaultSpells(){
  const pick=[['Fireball','Mouse0'],['Storm volley','Mouse2'],['Mending light','KeyE'],['Disappear','KeyQ'],['Frost fan','KeyF'],['Sentry orb','KeyR']];
  return pick.map(([n,k])=>{const s=norm(clone(PRESETS[n]));s.key=k;return s});
}
function start(d){
  const hd=d&&Array.isArray(d.designs)?d.designs.map(sanitizeDesign).filter(Boolean):null;
  designs=(hd&&hd.length?hd:null)||loadDesigns()||DEFAULT_DESIGNS.map(sanitizeDesign);
  if(!designs.some(d=>d.kind==='projectile'))designs.push(...DEFAULT_PROJECTILES.map(sanitizeDesign));
  const fromHot=d&&Array.isArray(d.spells)?d.spells.map(sanitizeSpell).filter(Boolean):null;
  spells=(fromHot&&fromHot.length?fromHot:null)||load()||defaultSpells();
  spells.forEach(norm);
  newGame();renderSlots();
  let ok3=true;try{initGL();W3.key=mapKey(HOLLOWMERE());new ResizeObserver(resize).observe(cv);resize()}catch(err){R3=null;ok3=false;console.warn(err);dbg('3D: '+(err&&err.stack||err))}
  goHome();if(!ok3)showOv('3D could not start','Your browser could not start 3D graphics here. Try a recent desktop browser. You can still build spells in the spellbook.','Begin');
  requestAnimationFrame(frame);
  window.__game={get st(){return st},get spells(){return spells},get level(){return level},get demo(){return demo},set demo(v){demo=v},playLevel,goHome,campLevel,CAMPAIGN,openMaker,spellGlyphInfo,get myMaps(){return myMaps},get designs(){return designs},designCost,showWorkshop,get camMode(){return camMode},set camMode(v){camMode=v},spellCost,PRESETS,B,castSpell,castByKey,bindKey,update,render:dt=>R3&&render(dt),steer:(x,y)=>{pad.x=x;pad.y=y},face:(a,p)=>{yaw=a;if(p!==undefined)pitch=p},mk,encodeSpell,decodeSpell,openBook,closeBook,toJSON:typeof spellToWorkspace==='function'?spellToWorkspace:null,fromJSON:typeof workspaceToScripts==='function'?workspaceToScripts:null};
}
window.claude?.hot?.snapshot?.(()=>({spells,designs}));
window.claude?.hot?.ready?window.claude.hot.ready(start):start(window.claude?.hot?.data??{});
