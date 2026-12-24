// Battle of Wands: the island, the monsters and running spells.
const $=id=>document.getElementById(id);
const esc=t=>String(t).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone=o=>JSON.parse(JSON.stringify(o));

let AR=36; // island radius in metres (big arenas set their own)
const MON={
 grub:{n:'Mudgrub',hp:30,sp:3,dm:5,r:.9,col:0x6b5a3a},
 thorn:{n:'Thornling',hp:15,sp:6.5,dm:5,r:.6,col:0x9bbf3b},
 wisp:{n:'Gloomwisp',hp:25,sp:4,dm:8,r:.7,col:0xb48cff,ranged:1},
 brute:{n:'Bogbark brute',hp:90,sp:2.5,dm:15,r:1.3,col:0x4f3b2a},
 elder:{n:'Hollowbark Elder',hp:420,sp:2.2,dm:20,r:2.2,col:0x3c2a1f,boss:1},
 rival:{n:'Rival wizard',hp:100,sp:6,dm:9,r:.5,col:0x8a5cff,wizard:1},
};
// the level being played: its map holds the props, waves and rules
let level=null,demo=false;
const LW=()=>level.map.waves;
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);
const ang=(a,b)=>Math.atan2(b.z-a.z,b.x-a.x);
const angDiff=(a,b)=>{let d=b-a;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return Math.abs(d)};
const clampA=o=>{const d=Math.hypot(o.x,o.z),m=AR-(o.r||0);if(d>m){o.x*=m/d;o.z*=m/d}};

let spells=[],lastCol=0xc3a6ff,st,paused=true,keys={},aim={x:6,z:0},pad={x:0,y:0},yaw=-Math.PI/2,pitch=-.12,mouseDown=false;
function newGame(lv){
  if(st)clearScene();if(lv)level=lv;if(!level)level={kind:'stand',name:'Last stand',map:HOLLOWMERE()};const R=level.map.rules;
  st={p:{x:0,z:0,y:0,vy:0,r:.5,cos:'azure',robe:'#3b5bd9',hat:'#24307a',hs:'pointy',orb:'#c3a6ff',size:1,sizeTo:1,sizeT:0,glowT:0,glow:'#f2c230',sayT:0,say:'',sparkT:0,levT:0,hp:R.hp,max:R.hp,mana:R.mana,mmax:R.mana,face:0,shield:0,shieldT:0,speedT:0,invisT:0,hurtT:0,regenT:0,boost:0,boostT:0,stealT:0,stunT:0,slowT:0,frozenT:0,burnT:0,poisonT:0,blindT:0,confT:0,weakT:0,bubbleT:0,morphT:0,morph:'',wetT:0,team:0,dead:false,id:'me'},
    mons:[],pets:[],shots:[],orbs:[],runes:[],wards:[],threads:[],builds:[],fxs:[],rains:[],objs:[],portals:[],pwards:[],allies:[],
    wave:0,spawnQ:[],spawnT:0,state:'menu',t:0,baseMax:R.hp,blockers:mapBlockers(level.map)};
  st.p.x=level.map.start.x;st.p.z=level.map.start.z;useTerrain(level.map);st.solids=typeof solidsInit==='function'?solidsInit(level.map):[];
  if(typeof arenaSetup==='function')arenaSetup();
}

// ================= running spells =================
// Each running script is a thread (a generator) with its own spell spot, like a sprite.
// A cast group shares variables, lists and the "stop this whole spell" switch.
function newGroup(sp,depth){const g={sp,depth,stop:false,acts:0,vars:{},lists:{},t0:st.t};for(const v of sp.vars||[])g.vars[v]=0;for(const l of sp.lists||[])g.lists[l]=[];return g}
function spawnThread(gen,ctx){const th={gen,ctx,at:st.t,done:false};st.threads.push(th);stepThread(th);return th}
function stepThread(th){
  if(th.done)return;
  if(th.ctx.grp.stop||th.ctx.stop){th.done=true;return}
  let r;try{r=th.gen.next()}catch(e){th.done=true;console.warn('spell error',e);return}
  if(r.done){th.done=true;return}
  th.at=st.t+(r.value>0?r.value:1e-6);
}
function castSpell(i){
  if(paused||st.state!=='play')return;
  const sp=spells[i],p=st.p;if(!sp)return;
  if(p.dead||p.hp<=0)return;if(typeof arenaOn==='function'&&arenaOn()&&!arenaFighting())return;if(p.stunT>0||p.frozenT>0||p.bubbleT>0){num(p.x,2.2,p.z,p.bubbleT>0?'Trapped in a bubble':p.frozenT>0?'Frozen':'Stunned','#cfd6ff');return}if(p.morphT>0){num(p.x,1.2,p.z,'Ribbit','#9dff5a');return}
  updateAim();lastCol=spellColor(sp);handPulse=1;
  startSpell(sp,{x:p.x,z:p.z,dir:aim.dir??yaw},0,true);
  if(R3&&hands)try{bookShowSpell([hands.userData.book,wiz.userData.bk],sp,i)}catch(e){}
}
function updateAim(){
  const p=st.p,ey=1.6*p.size+p.y+groundY(p.x,p.z);let dx=Math.cos(yaw)*Math.cos(pitch),dy=Math.sin(pitch),dz=Math.sin(yaw)*Math.cos(pitch);
  if(typeof aimRay==='function'){const r=aimRay();if(r){dx=r[0];dy=r[1];dz=r[2]}}
  const fl=Math.max(.001,Math.hypot(dx,dz)),tm=Math.min(120,40/fl);let t=tm,hy=null;
  for(let k=.5;k<=tm;k+=.5){const x=p.x+dx*k,z=p.z+dz*k,y=ey+dy*k;
    if(y<=groundY(x,z)||(typeof solidAt==='function'&&solidAt(x,y,z))){t=k;hy=y;break}
    let hitA=false;for(const m of st.mons){if(m.hp<=0||m.dead||m.invisT>0)continue;if(Math.hypot(m.x-x,m.z-z)<(m.r||.5)+.25){const f=groundY(m.x,m.z)+(m.y||0);if(y>f-.2&&y<f+2.4){hitA=true;break}}}if(hitA){t=k;hy=y;break}}
  aim.x=p.x+dx*t;aim.z=p.z+dz*t;aim.y=hy!==null?Math.max(hy,groundY(aim.x,aim.z)):groundY(aim.x,aim.z);aim.dir=Math.atan2(dz,dx);
}
function startSpell(sp,o,depth,top){
  const p=st.p,c=spellCost(sp).total;
  if(depth>6){num(o.x,2,o.z,'Too many copies','#cfd6ff');return false}
  if(c>p.mana){num(p.x,2.2,p.z,'Not enough mana','#ff9d9d');return false}
  p.mana-=c;p.face=o.dir;
  const grp=newGroup(sp,depth);
  for(const s of sp.scripts){
    const h=s.list[0];if(!h||B[h.t].kind!=='hat'||h.t==='recv')continue;
    const body=s.list.slice(1),ctx={grp,x:o.x,z:o.z,dir:o.dir,targets:[],stop:false};
    if(h.t==='cast')spawnThread(runList(body,ctx),ctx);
    else if(h.t==='after'){const w=numIn(h,'s',ctx);spawnThread((function*(){yield w;if(top){ctx.x=p.x;ctx.z=p.z;ctx.dir=ang(p,aim)}yield* runList(body,ctx)})(),ctx);if(top)num(p.x,2.2,p.z,`${w}s…`,'#cfd6ff')}
    else if(h.t==='incoming'){if(st.pwards.length>=3)st.pwards.shift();st.pwards.push({body,grp,r:numIn(h,'r',ctx),t:30,cd:0});if(top)num(p.x,2.2,p.z,'Projectile ward ready','#cfd6ff')}
    else if(h.t==='rune'){const d=Math.min(dist(o,aim),14),a=ang(o,aim);st.runes.push({body,grp,x:o.x+Math.cos(a)*d,z:o.z+Math.sin(a)*d,t:30,col:spellColor(sp),mesh:null})}
    else{if(st.wards.length>=4)st.wards.shift();st.wards.push({body,grp,t:h.t,r:h.t==='near'?numIn(h,'r',ctx):5});if(top)num(p.x,2.2,p.z,{hurt:'Ward set',death:'Death ward set',near:'Watch ward set'}[h.t],'#cfd6ff')}
  }
  return true;
}
function broadcast(msg,ctx){
  const out=[],p=st.p;
  for(const s of ctx.grp.sp.scripts){const h=s.list[0];if(!h||h.t!=='recv'||h.v.m!==msg)continue;
    const c=scriptCost(s);if(c>p.mana){num(p.x,2.2,p.z,'Not enough mana','#ff9d9d');continue}
    p.mana-=c;const c2={grp:ctx.grp,x:ctx.x,z:ctx.z,dir:ctx.dir,targets:ctx.targets.slice(),stop:false};out.push(spawnThread(runList(s.list.slice(1),c2),c2))}
  return out;
}
function spellColor(sp){
  const s=JSON.stringify(sp.scripts||sp.body||sp);const has=t=>s.includes(`"t":"${t}"`);
  if(has('boom')||has('burn'))return 0xff8a3d;if(has('heal')||has('regen'))return 0x7dffb0;if(has('freeze')||has('slow'))return 0x8fe3ff;
  if(has('shock'))return 0xfff36b;if(has('poison'))return 0x9dff5a;if(has('dmg')||has('drain'))return 0xff6b9a;if(has('summon'))return 0xffe9a6;return 0xc3a6ff;
}
// ----- reading inputs -----
function toNum(v){if(typeof v==='number')return isFinite(v)?v:0;if(typeof v==='boolean')return v?1:0;if(typeof v==='string'){const n=parseFloat(v);return isFinite(n)?n:0}return 0}
function raw(b,k,ctx){return b.a&&b.a[k]?evalR(b.a[k],ctx):b.v[k]}
function numIn(b,k,ctx){const f=B[b.t].f[k];const n=toNum(raw(b,k,ctx));return Math.max(f.min??-1e6,Math.min(f.max??1e6,n))}
function posConst(k,ctx){const p=st.p;
  if(k==='me')return{x:p.x,z:p.z};if(k==='aim')return{x:aim.x,z:aim.z};
  if(k==='nearest'){const m=nearestMon(ctx,1e9);return m?{x:m.x,z:m.z}:{x:ctx.x,z:ctx.z}}
  if(k==='target'){const m=ctx.targets.find(m=>m.hp>0);return m?{x:m.x,z:m.z}:{x:ctx.x,z:ctx.z}}
  if(k==='it'){const o=ctx.obj;return o&&!o.gone?{x:o.x,z:o.z}:{x:ctx.x,z:ctx.z}}
  return{x:ctx.x,z:ctx.z}}
function asPos(v,ctx){if(v&&typeof v==='object'&&isFinite(v.x)&&isFinite(v.z))return{x:v.x,z:v.z};return{x:ctx.x,z:ctx.z}}
function posIn(b,k,ctx){if(b.a&&b.a[k])return asPos(evalR(b.a[k],ctx),ctx);return posConst(b.v[k],ctx)}
function boolIn(b,k,ctx){return b.a&&b.a[k]?!!evalR(b.a[k],ctx):false}
function eqv(a,b){const na=parseFloat(a),nb=parseFloat(b);if(isFinite(na)&&isFinite(nb)&&typeof a!=='object'&&typeof b!=='object')return na===nb;return String(a).toLowerCase()===String(b).toLowerCase()}
function evalR(r,ctx){
  const p=st.p,N=k=>toNum(raw(r,k,ctx)),P=k=>posIn(r,k,ctx),Bo=k=>boolIn(r,k,ctx),g=ctx.grp;
  switch(r.t){
    case'here':return{x:ctx.x,z:ctx.z};case'me':return{x:p.x,z:p.z};case'aimp':return{x:aim.x,z:aim.z};
    case'nearest':return posConst('nearest',ctx);case'tpos':return posConst('target',ctx);
    case'xy':return{x:N('x'),z:N('z')};
    case'rspot':{const o=P('p'),rr=Math.max(0,Math.min(40,N('r'))),a=Math.random()*6.283,d=Math.sqrt(Math.random())*rr;return{x:o.x+Math.cos(a)*d,z:o.z+Math.sin(a)*d}}
    case'sx':return rd(ctx.x);case'sz':return rd(ctx.z);case'sdir':return Math.round(ctx.dir*180/Math.PI);
    case'xof':return rd(P('p').x);case'zof':return rd(P('p').z);
    case'dist':return rd(dist(ctx,P('p')));
    case'count':{const rr=N('r');return st.mons.filter(m=>m.hp>0&&dist(m,ctx)<rr+m.r).length}
    case'thp':{const m=ctx.targets.find(m=>m.hp>0);return m?Math.ceil(m.hp):0}
    case'levq':return p.levT>0;case'mycos':return(COSTUMES[p.cos]||{}).n||p.cos;case'mysize':return Math.round(p.size*100);
    case'myhp':return Math.ceil(p.hp);case'mymana':return Math.floor(p.mana);case'timer':return rd(st.t-g.t0);
    case'found':return ctx.targets.some(m=>m.hp>0);case'isboss':return ctx.targets.some(m=>m.hp>0&&MON[m.k].boss);
    case'anynear':{const rr=N('r');return st.mons.some(m=>m.hp>0&&dist(m,ctx)<rr+m.r)}
    case'key':return!!keys[r.v.k];case'mdown':return mouseDown;
    case'add':return N('a')+N('b');case'sub':return N('a')-N('b');case'mul':return N('a')*N('b');case'div':{const d=N('b');return d?N('a')/d:0}
    case'rand':{const a=N('a'),b=N('b'),lo=Math.min(a,b),hi=Math.max(a,b);return Number.isInteger(a)&&Number.isInteger(b)?lo+Math.floor(Math.random()*(hi-lo+1)):lo+Math.random()*(hi-lo)}
    case'gt':return N('a')>N('b');case'lt':return N('a')<N('b');case'eq':return eqv(raw(r,'a',ctx),raw(r,'b',ctx));
    case'and':return Bo('a')&&Bo('b');case'or':return Bo('a')||Bo('b');case'not':return!Bo('a');
    case'mod':{const b=N('b');return b?((N('a')%b)+b)%b:0}case'round':return Math.round(N('a'));
    case'fn':{const a=N('a');return({abs:Math.abs(a),sqrt:Math.sqrt(Math.max(0,a)),floor:Math.floor(a),ceiling:Math.ceil(a),sin:rd(Math.sin(a*Math.PI/180)*1000)/1000,cos:rd(Math.cos(a*Math.PI/180)*1000)/1000})[r.v.f]??0}
    case'getv':return g.vars[r.v.v]??0;
    case'litem':{const L=g.lists[r.v.l]||[];const i=Math.round(N('i'));return L[i-1]??''}
    case'llen':return(g.lists[r.v.l]||[]).length;
    case'itpos':return posConst('it',ctx);
    case'itnear':{const o=ctx.obj;if(!o||o.gone)return false;const rr=N('r');return st.mons.some(m=>m.hp>0&&!m.ghostOnly&&Math.hypot(m.x-o.x,m.z-o.z)<rr+m.r)}
  }
  return 0;
}
// ----- running blocks -----
function* runList(list,ctx){
  for(const b of list){
    if(ctx.grp.stop||ctx.stop)return;
    if(++ctx.grp.acts>800){ctx.grp.stop=true;return}
    yield* runBlock(b,ctx);
  }
}
function trail(ctx,col){burst3(ctx.x,1,ctx.z,col||0xc3a6ff,1)}
function clampSpot(ctx){const p=st.p,d=Math.hypot(ctx.x-p.x,ctx.z-p.z);if(d>60){ctx.x=p.x+(ctx.x-p.x)*60/d;ctx.z=p.z+(ctx.z-p.z)*60/d}const o={x:ctx.x,z:ctx.z};clampA(o);ctx.x=o.x;ctx.z=o.z}
function* runBlock(b,ctx){
  const d=B[b.t],N=k=>numIn(b,k,ctx),P=k=>posIn(b,k,ctx),C=k=>boolIn(b,k,ctx),g=ctx.grp;
  switch(b.t){
    case'wait':{const s=N('s');yield s>0?s:0;return}
    case'repeat':{const n=b.a&&b.a.n?Math.max(0,Math.min(10,Math.round(N('n')))):Math.max(1,Math.min(50,Math.round(N('n'))));
      for(let i=0;i<n;i++){yield* runList(b.in,ctx);if(ctx.stop||g.stop)return;yield 0}return}
    case'forever':for(let i=0;i<20;i++){yield* runList(b.in,ctx);if(ctx.stop||g.stop)return;yield 0}return;
    case'until':for(let i=0;i<20&&!C('c');i++){yield* runList(b.in,ctx);if(ctx.stop||g.stop)return;yield 0}return;
    case'iff':if(C('c'))yield* runList(b.in,ctx);return;
    case'ifelse':yield* runList(C('c')?b.in:b.else,ctx);return;
    case'waituntil':{const t0=st.t;while(!C('c')&&st.t-t0<30)yield 0;return}
    case'orbit':{const o=ctx.obj;if(!o||o.gone)return;const s=N('s'),R=N('r'),t0=st.t;const c0=P('p');o.state='orbit';o.oc=b.v.p;o.ocx=c0.x;o.ocz=c0.z;o.orad=R;o.oang=Math.atan2(o.z-c0.z,o.x-c0.x);o.ospd=7/Math.max(1,R);o.grp=ctx.grp;
      while(st.t-t0<s&&!o.gone){yield 0}if(!o.gone&&o.state==='orbit'){o.state='held'}return}
    case'moveit':{const o=ctx.obj;if(!o||o.gone)return;const s=N('s'),to=P('p'),x0=o.x,z0=o.z,t0=st.t;o.state='held';while(st.t-t0<s&&!o.gone){const f=(st.t-t0)/s;o.x=x0+(to.x-x0)*f;o.z=z0+(to.z-z0)*f;yield 0}if(!o.gone){o.x=to.x;o.z=to.z}return}
    case'stop':if(b.v.k==='all')g.stop=true;else ctx.stop=true;return;
    case'glide':{const s=N('s'),to=P('p'),x0=ctx.x,z0=ctx.z,t0=st.t;
      while(st.t-t0<s){const f=(st.t-t0)/s;ctx.x=x0+(to.x-x0)*f;ctx.z=z0+(to.z-z0)*f;trail(ctx);yield 0}
      ctx.x=to.x;ctx.z=to.z;clampSpot(ctx);return}
    case'bcastw':{const ths=broadcast(b.v.m,ctx);const t0=st.t;while(ths.some(t=>!t.done)&&st.t-t0<30)yield 0;return}
    case'foreach':{const rr=N('r');const ms=st.mons.filter(m=>m.hp>0&&dist(m,ctx)<rr+m.r).sort((a,c)=>dist(a,ctx)-dist(c,ctx)).slice(0,5);
      for(const m of ms){const c2={...ctx,x:m.x,z:m.z,targets:[m]};yield* runList(b.in,c2);if(g.stop)return}return}
  }
  if(hasPricedRep(b)){const p=st.p,est=d.c(Nfor(b),b.v),real=d.c(k=>numIn(b,k,ctx),b.v),extra=rd(real-est);
    if(extra>0){if(p.mana<extra){num(ctx.x,2,ctx.z,'Out of mana','#ff9d9d');return}p.mana-=extra}}
  if(d.kind==='c')shape(b,ctx);else act(b,ctx);
}
function shape(b,ctx){
  const p=st.p,N=k=>numIn(b,k,ctx),col=spellColor(b.in);
  const sub=(x,z,targets)=>{const c2={...ctx,x,z,targets,stop:false};spawnThread(runList(b.in,c2),c2)};
  switch(b.t){
    case'burst':{const R=3+Math.round(N('a'));fxRing(ctx.x,ctx.z,R,col);sub(ctx.x,ctx.z,st.mons.filter(m=>m.hp>0&&dist(m,ctx)<R+m.r));break}
    case'bolt':st.shots.push(shotStart({b,ctx,x:ctx.x,z:ctx.z,a:ctx.dir,left:N('r'),area:Math.round(N('a')),homing:b.v.h==='homing',col,mesh:null,spd:28}));break;
    case'cone':{const R=N('r'),half=.62;fxArc(ctx.x,ctx.z,ctx.dir,R,half,col);
      sub(ctx.x+Math.cos(ctx.dir)*R*.6,ctx.z+Math.sin(ctx.dir)*R*.6,st.mons.filter(m=>m.hp>0&&dist(m,ctx)<R+m.r&&angDiff(ctx.dir,ang(ctx,m))<half+.15));break}
    case'slash':{const R=3.5,half=1.2;fxArc(ctx.x,ctx.z,ctx.dir,R,half,col);
      sub(ctx.x+Math.cos(ctx.dir)*2,ctx.z+Math.sin(ctx.dir)*2,st.mons.filter(m=>m.hp>0&&dist(m,ctx)<R+m.r&&angDiff(ctx.dir,ang(ctx,m))<half+.2));break}
    case'rain':{const t=posIn(b,'p',ctx),o={x:t.x,z:t.z,r:0};const dd=Math.hypot(o.x-p.x,o.z-p.z);if(dd>40){o.x=p.x+(o.x-p.x)*40/dd;o.z=p.z+(o.z-p.z)*40/dd}clampA(o);
      st.rains.push({b,ctx,x:o.x,z:o.z,y:16,area:Math.round(N('a')),col,mesh:null});break}
    case'zap':{const R=N('r');let best=null,bd=R;for(const m of st.mons){if(m.hp<=0)continue;const d=dist(m,ctx);if(d<bd+m.r){bd=d;best=m}}
      if(best){fxZap(ctx.x,ctx.z,best.x,best.z);sub(best.x,best.z,[best])}break}
    case'spread':{const R=Math.round(N('a'));fxRing(ctx.x,ctx.z,R,col);sub(ctx.x,ctx.z,st.mons.filter(m=>m.hp>0&&dist(m,ctx)<R+m.r));break}
    case'myproj':{const d=designByName(b.v.d,'projectile');if(!d){num(ctx.x,2,ctx.z,'That projectile isn’t in your workshop','#cfd6ff');break}
      const q=P('p'),S=d.stats,a=Math.hypot(q.x-ctx.x,q.z-ctx.z)>.3?ang(ctx,q):ctx.dir,z=designSize(d);
      st.shots.push(shotStart({b,ctx,x:ctx.x,z:ctx.z,a,left:S.range,area:0,homing:S.homing>0,hom:S.homing,col:designCol(d),design:d,spd:S.speed,grav:S.arc*2.2,bounce:S.bounce,pierce:S.pierce,trail:d.special==='none'?'':d.special,hr:Math.max(0,Math.min(1,z.rad*.45-.2)),mesh:null}));break}
    case'launch':{const o=ctx.obj;if(!o||o.gone){num(ctx.x,2,ctx.z,'Nothing to launch','#cfd6ff');break}const t=posIn(b,'p',ctx);objLaunch(o,t,{b,ctx,col});break}
    case'drop':{const o=ctx.obj;if(!o||o.gone)break;o.state='fall';o.vy=0;o.onhit={b,ctx,col};break}
    case'shatter':{const o=ctx.obj;if(!o||o.gone)break;objShatter(o,Math.round(N('n')),{b,ctx,col});ctx.obj=null;break}
    case'seek':{const o=ctx.obj;if(!o||o.gone)break;o.state='seek';o.seekT=N('s');o.onhit={b,ctx,col};o.hitT={};ctx.obj=null;break}
  }
}
function land(s,hitM){
  let targets=hitM?[hitM]:[];
  if(s.area){fxRing(s.x,s.z,s.area,s.col);for(const m of st.mons)if(m.hp>0&&!targets.includes(m)&&dist(m,s)<s.area+m.r)targets.push(m)}
  const c2={...s.ctx,x:s.x,z:s.z,targets,stop:false};spawnThread(runList(s.b.in,c2),c2);
}
const STATK=['stunT','slowT','frozenT','burnT','poisonT','blindT','confT','weakT','bubbleT','morphT','wetT'];
// spells on someone in another player's game send what changed to that player
function act(b,ctx){
  const rem=ctx.targets.filter(m=>m.remote&&m.hp>0);
  if(!rem.length){act0(b,ctx);return}
  const snap=rem.map(m=>{const o={x:m.x,z:m.z,morph:m.morph};for(const k of STATK)o[k]=m[k]||0;return o});
  act0(b,ctx);
  rem.forEach((m,i)=>{const o=snap[i],ch={};let any=false;for(const k of STATK)if((m[k]||0)>o[k]+.01){ch[k]=Math.round(m[k]*10)/10;any=true}
    if(m.morph!==o.morph){ch.morph=m.morph;any=true}const dx=m.x-o.x,dz=m.z-o.z;
    if(any||Math.abs(dx)+Math.abs(dz)>.05)netStatus(m,ch,dx,dz)});
}
function act0(b,ctx){
  const p=st.p,N=k=>numIn(b,k,ctx),P=k=>posIn(b,k,ctx),T=ctx.targets.filter(m=>m.hp>0),g=ctx.grp;
  switch(b.t){
    case'bcast':broadcast(b.v.m,ctx);break;
    case'goto':{const q=P('p');ctx.x=q.x;ctx.z=q.z;clampSpot(ctx);trail(ctx);break}
    case'gotoxy':ctx.x=N('x');ctx.z=N('z');clampSpot(ctx);trail(ctx);break;
    case'move':{const n=N('n');ctx.x+=Math.cos(ctx.dir)*n;ctx.z+=Math.sin(ctx.dir)*n;clampSpot(ctx);trail(ctx);break}
    case'turn':ctx.dir+=N('n')*Math.PI/180;break;
    case'point':{const q=P('p');if(Math.hypot(q.x-ctx.x,q.z-ctx.z)>.01)ctx.dir=ang(ctx,q);break}
    case'pointdir':ctx.dir=N('n')*Math.PI/180;break;
    case'chx':ctx.x+=N('n');clampSpot(ctx);trail(ctx);break;
    case'chz':ctx.z+=N('n');clampSpot(ctx);trail(ctx);break;
    case'levitate':p.levT=Math.max(p.levT,N('s'));break;
    case'dash':{const n=N('n');for(let i=0;i<8;i++)burst3(p.x+Math.cos(yaw)*n*i/8,1,p.z+Math.sin(yaw)*n*i/8,0xc3a6ff,2);p.x+=Math.cos(yaw)*n;p.z+=Math.sin(yaw)*n;clampA(p);break}
    case'leap':if(p.levT<=0)p.vy=Math.sqrt(2*18*N('n'));break;
    case'costume':wearCostume(b.v.k);break;
    case'nextcos':{const ks=Object.keys(COSTUMES);wearCostume(ks[(ks.indexOf(p.cos)+1)%ks.length]);break}
    case'robecol':p.robe=COLOR_HEX[b.v.k]||p.robe;break;
    case'hatcol':p.hat=COLOR_HEX[b.v.k]||p.hat;break;
    case'hatstyle':p.hs=HATS_STYLES[b.v.k]?b.v.k:p.hs;break;
    case'orbcol':p.orb=COLOR_HEX[b.v.k]||p.orb;lastCol=parseInt(p.orb.slice(1),16);break;
    case'size':p.sizeTo=N('n')/100;p.sizeT=N('s');break;
    case'glow':p.glow=COLOR_HEX[b.v.k]||p.glow;p.glowT=Math.max(p.glowT,N('s'));break;
    case'say':p.say=String(raw(b,'t',ctx)??'').slice(0,60);p.sayT=N('s');break;
    case'sparkle':p.sparkT=Math.max(p.sparkT,N('s'));break;
    case'csummon':if(typeof DEMO_OFF!=='undefined')break;{const dz=designByName(b.v.d,'creature');if(!dz){num(ctx.x,2,ctx.z,'No such design','#cfd6ff');break}
      const A=designAnimal(dz),n=Math.round(N('n')),q=P('p');let made=0;
      for(let j=0;j<n;j++){if(st.pets.length>=30)break;const a=(st.pets.length+j)*2.4,r=1+j*.4;
        const pet={A,k:'custom',x:q.x+Math.cos(a)*r,z:q.z+Math.sin(a)*r,r:A.r,hp:A.hp,life:A.life,cd:0,mesh:null};clampA(pet);st.pets.push(pet);made++}
      burst3(q.x,1,q.z,0xfff6c8,18);break}
    case'cbuild':if(typeof DEMO_OFF!=='undefined')break;{const dz=designByName(b.v.d,'structure');if(!dz){num(ctx.x,2,ctx.z,'No such design','#cfd6ff');break}
      const q=P('p'),o={x:q.x,z:q.z};clampA(o);const z=designSize(dz);
      st.builds.push({k:'custom',design:dz,x:o.x,z:o.z,r:Math.max(.5,z.rad),hp:dz.stats.hp,t:dz.stats.life,cd:0,rot:-ctx.dir+Math.PI/2});
      burst3(o.x,1,o.z,0xffe9a6,18);break}
    case'blink':{const q=P('p');burst3(p.x,1,p.z,0xc3a6ff,14);p.x=q.x;p.z=q.z;clampA(p);burst3(p.x,1,p.z,0xc3a6ff,14);break}
    case'target1':{const R=N('r');let best=null,bd=R;for(const m of st.mons){if(m.hp<=0)continue;const d=dist(m,ctx);if(d<bd+m.r){bd=d;best=m}}ctx.targets=best?[best]:[];break}
    case'targetall':{const R=N('r');ctx.targets=st.mons.filter(m=>m.hp>0&&dist(m,ctx)<R+m.r);fxRing(ctx.x,ctx.z,R,0xffffff);break}
    case'dmg':for(const m of T)hurt(m,N('n'));break;
    case'drain':{let tot=0;const n=N('n');for(const m of T){hurt(m,n);tot+=n}if(tot)healMe(Math.round(tot/2));break}
    case'boom':{fxBoom(ctx.x,ctx.z,3);for(const m of st.mons)if(m.hp>0&&dist(m,ctx)<3+m.r)hurt(m,20);break}
    case'shock':for(const m of T){m.stunT=Math.max(m.stunT,.6);hurt(m,4);
      st.mons.filter(n=>n!==m&&n.hp>0&&dist(n,m)<6).slice(0,2).forEach(n=>{hurt(n,6);n.stunT=Math.max(n.stunT,.4);fxZap(m.x,m.z,n.x,n.z)})}break;
    case'burn':for(const m of T)m.burnT=Math.max(m.burnT,N('s'));break;
    case'poison':for(const m of T)m.poisonT=Math.max(m.poisonT,N('s'));break;
    case'slow':for(const m of T)m.slowT=Math.max(m.slowT,N('s'));break;
    case'blind':for(const m of T)m.blindT=Math.max(m.blindT,N('s'));break;
    case'flash':{const s=N('s');for(const m of T){m.stunT=Math.max(m.stunT,s);m.blindT=Math.max(m.blindT,s)}screenFlash();break}
    case'knock':{const n=N('n');for(const m of T){const from=dist(m,ctx)<.05?p:ctx,k=ang(from,m),f=MON[m.k].boss?n*.3:n;m.x+=Math.cos(k)*f;m.z+=Math.sin(k)*f;clampA(m)}break}
    case'pull':{const n=N('n');for(const m of T){const k=ang(m,ctx),d=Math.min(n*(MON[m.k].boss?.3:1),dist(m,ctx));m.x+=Math.cos(k)*d;m.z+=Math.sin(k)*d}break}
    case'freeze':{const s=N('s');for(const m of T){m.stunT=Math.max(m.stunT,s);m.frozenT=s;m.slowT=Math.max(m.slowT,s+2)}break}
    case'stun':for(const m of T)m.stunT=Math.max(m.stunT,N('s'));break;
    case'weaken':for(const m of T)m.weakT=Math.max(m.weakT,N('s'));break;
    case'confuse':for(const m of T)m.confT=Math.max(m.confT,N('s'));break;
    case'heal':healMe(N('n'));break;
    case'regen':p.regenT=Math.max(p.regenT,N('s'));break;
    case'hpboost':{const n=N('n');p.boost=n;p.boostT=15;p.max=st.baseMax+n;healMe(n);break}
    case'speed':p.speedT=Math.max(p.speedT,N('s'));break;
    case'shield':p.shield=Math.max(p.shield,N('n'));p.shieldT=8;break;
    case'invis':p.invisT=Math.max(p.invisT,N('s'));break;
    case'lifesteal':p.stealT=Math.max(p.stealT,N('s'));break;
    case'summon':{const A=ANIMALS[b.v.a],n=Math.round(N('n')),q=P('p');let made=0;
      for(let j=0;j<n;j++){if(st.pets.length>=30)break;const a=(st.pets.length+j)*2.4,r=1+j*.3;
        const pet={A,k:b.v.a,x:q.x+Math.cos(a)*r,z:q.z+Math.sin(a)*r,r:A.r,hp:A.hp,life:A.life,cd:0,charged:false,mesh:null};clampA(pet);st.pets.push(pet);made++}
      if(made<n)num(q.x,2,q.z,'Too many animals','#cfd6ff');burst3(q.x,1,q.z,0xfff6c8,14);break}
    case'build':{const q=P('p');build(b.v.b,q.x,q.z,ctx.dir);break}
    case'clone':startSpell(g.sp,{x:ctx.x,z:ctx.z,dir:ctx.dir},g.depth+1,false);break;
    case'runslot':{const sp=spells.find(x=>x.name===b.v.k);if(sp)startSpell(sp,{x:ctx.x,z:ctx.z,dir:ctx.dir},g.depth+1,false);break}
    case'setv':g.vars[b.v.v]=raw(b,'n',ctx);break;
    case'chv':g.vars[b.v.v]=toNum(g.vars[b.v.v])+toNum(raw(b,'n',ctx));break;
    case'ladd':{const L=g.lists[b.v.l]||(g.lists[b.v.l]=[]);if(L.length<200)L.push(raw(b,'n',ctx));break}
    case'laddm':{const L=g.lists[b.v.l]||(g.lists[b.v.l]=[]);const R=N('r');for(const m of st.mons)if(m.hp>0&&dist(m,ctx)<R+m.r&&L.length<200)L.push({x:m.x,z:m.z});break}
    case'lclear':g.lists[b.v.l]=[];break;
    case'conj':{const q=P('p');const o=makeObj(b.v.k,q.x,groundY(q.x,q.z)+N('h')+(b.v.k==='wall'?0:.6),q.z,ctx);if(o){o.rot=-ctx.dir+Math.PI/2;ctx.obj=o}break}
    case'grab':{const o=objGrab(ctx,N('r'));if(o)ctx.obj=o;break}
    case'hold':{const o=ctx.obj;if(o&&!o.gone){o.state='frozen';o.vx=o.vz=o.vy=0;FX.burst(o.x,o.y,o.z,0xbff4ff,10)}break}
    case'bubble':{const s=N('s');for(const m of T){m.bubbleT=Math.max(m.bubbleT||0,s);m.stunT=Math.max(m.stunT||0,s);m.wetT=Math.max(m.wetT||0,s+5);FX.splash(m.x,groundY(m.x,m.z)+1,m.z)}break}
    case'soak':{const s=N('s');for(const m of T){m.wetT=Math.max(m.wetT||0,s);FX.splash(m.x,groundY(m.x,m.z)+1.2,m.z)}break}
    case'electrify':{const n=N('n'),done=new Set();for(const m of T){if(done.has(m))continue;done.add(m);const wet=(m.wetT||0)>0,gy=groundY(m.x,m.z);
        fxLightning(ctx.x,groundY(ctx.x,ctx.z)+(dist(ctx,m)<.5?8:1.4),ctx.z,m.x,gy+1,m.z,0xfff36b,wet?1.6:1);hurt(m,wet?n*2:n);m.stunT=Math.max(m.stunT||0,wet?.8:.3);
        if(wet)for(const o of st.mons)if(o!==m&&o.hp>0&&!done.has(o)&&(o.wetT||0)>0&&dist(o,m)<8){done.add(o);fxLightning(m.x,gy+1,m.z,o.x,groundY(o.x,o.z)+1,o.z,0x9fe8ff,1);hurt(o,n);o.stunT=Math.max(o.stunT||0,.5)}}
      if(T.length)fxShake(.15);break}
    case'portals':{const c=P('p'),d=N('d'),a=ang(p,c)+Math.PI/2;const A={x:c.x-Math.cos(a)*d/2,z:c.z-Math.sin(a)*d/2},Bp={x:c.x+Math.cos(a)*d/2,z:c.z+Math.sin(a)*d/2};clampA(A);clampA(Bp);
      st.portals.push({ax:A.x,az:A.z,bx:Bp.x,bz:Bp.z,t:N('s'),r:1.3,col:0x2bb0b8,nid:netId()});if(st.portals.length>4)st.portals.shift();
      ctx.dir=ang(ctx,A);FX.pillar(A.x,A.z,0x2bb0b8,3);FX.pillar(Bp.x,Bp.z,0xff8a3d,3);break}
    case'decoys':{const n=Math.round(N('n')),s=N('s');for(let j=0;j<n;j++){if(st.pets.length>=30)break;const a=j/n*6.283+Math.random(),r=1.5+Math.random()*1.5;
        const pet={A:{n:'copy of me',hp:25,dm:0,cd:1,sp:6.5,life:s,r:.5,decoy:1,wizard:1},k:'decoy',x:p.x+Math.cos(a)*r,z:p.z+Math.sin(a)*r,r:.5,hp:25,life:s,cd:0,face:yaw,wa:a,mesh:null};clampA(pet);st.pets.push(pet);FX.burst(pet.x,1.2,pet.z,0xc3a6ff,8)}
      FX.pillar(p.x,p.z,0xc3a6ff,3);break}
    case'morph':{const s=N('s');for(const m of T){m.morphT=Math.max(m.morphT||0,s);m.morph=b.v.k;FX.burst(m.x,1,m.z,0x9dff5a,16);FX.light(m.x,1.5,m.z,0x9dff5a,2,.3,6)}break}
    case'deflect':{const q=ctx.proj;if(q){q.life=0;q.done=1;q.gone=1;if(q.remoteKey)netBlockProj(q);FX.impact(q.x,(q.y||1.3),q.z,'arcane',.7)}break}
  }
}
function wearCostume(k){const c=COSTUMES[k];if(!c)return;const p=st.p;p.cos=k;p.robe=c.robe;p.hat=c.hat;p.hs=c.hs;p.orb=c.orb;lastCol=parseInt(c.orb.slice(1),16);burst3(p.x,1.2,p.z,lastCol,20)}
function healMe(n){const p=st.p;if(p.dead)return;p.hp=Math.min(p.max,p.hp+n);num(p.x,2.2,p.z,`+${Math.round(n)}`,'#7dffb0');burst3(p.x,1,p.z,0x7dffb0,10)}
function build(k,x,z,a){
  const o={x,z};clampA(o);
  if(k==='wall'){const pa=a+Math.PI/2;for(let i=-2;i<=2;i++){const q={k,x:o.x+Math.cos(pa)*i*1.8,z:o.z+Math.sin(pa)*i*1.8,r:.9,t:15};clampA(q);st.builds.push(q)}}
  else st.builds.push({k,x:o.x,z:o.z,r:k==='hedge'?3:.7,t:k==='hedge'?10:12,cd:0});
  if(st.builds.length>60)st.builds.splice(0,st.builds.length-60);
}
function hurt(m,d,by){if(m.hp<=0||d<=0)return;if(st.p.weakT>0&&!by)d*=.5;
  num(m.x,groundY(m.x,m.z)+(m.k==='rival'?2.4:m.r*2+1),m.z,`-${Math.round(d)}`,'#ffd6a0');
  if(st.p.stealT>0&&!by)st.p.hp=Math.min(st.p.max,st.p.hp+d*.3);
  if(m.remote){netHit(m,d);return}
  m.hp-=d;m.hurtT=.2;
  if(m.hp<=0){FX.burst(m.x,groundY(m.x,m.z)+.8,m.z,MON[m.k].col,24);if(MON[m.k].wizard&&typeof actorDown==='function')actorDown(m,by||'me')}}
function hurtPlayer(d,src){
  const p=st.p;if(st.state!=='play'||p.dead||demo)return;if(typeof arenaOn==='function'&&arenaOn()&&!arenaFighting())return;
  if(p.shield>0){const a=Math.min(p.shield,d);p.shield-=a;d-=a}
  if(d<=0)return;
  p.hp-=d;p.hurtT=.25;if(src&&src.id)p.lastHitBy=src;num(p.x,groundY(p.x,p.z)+2.2,p.z,`-${Math.round(d)}`,'#ff6b6b');FX.shake(Math.min(.3,d*.015));
  const dir=src?ang(p,src):p.face,tg=src&&src.hp>0&&MON[src.k]?[src]:[];
  if(p.hp>0){const wi=st.wards.findIndex(w=>w.t==='hurt');if(wi>=0){const w=st.wards.splice(wi,1)[0];fireWard(w,dir,tg)}}
  if(p.hp<=0){const di=st.wards.findIndex(w=>w.t==='death');
    if(di>=0){const w=st.wards.splice(di,1)[0];p.hp=1;banner('Death ward!');fireWard(w,dir,tg)}else if(typeof arenaOn==='function'&&arenaOn())playerDown(src);else lose()}
}
function hurtPlayerTick(d){const p=st.p;if(p.dead||demo)return;p.tickAcc=(p.tickAcc||0)+d;if(p.tickAcc>=1){const n=Math.floor(p.tickAcc);p.tickAcc-=n;hurtPlayer(n,p.lastHitBy||null)}}
// damage to someone in the fight that isn't me: a remote player gets a message, a bot here takes it
function actorHurt(a,d,by){if(!a||a.hp<=0)return;if(a===st.p){hurtPlayer(d,null);return}if(a.remote){netHit(a,d,d<1,by);return}if(a.shield>0){const s=Math.min(a.shield,d);a.shield-=s;d-=s;if(d<=0)return}a.hp-=d;a.hurtT=.2;if(d>=1)num(a.x,groundY(a.x,a.z)+2.4,a.z,`-${Math.round(d)}`,'#ffd6a0');if(a.hp<=0){FX.burst(a.x,groundY(a.x,a.z)+.8,a.z,0x8a5cff,24);if(typeof actorDown==='function')actorDown(a,by)}}
function fireWard(w,dir,tg){const p=st.p,ctx={grp:w.grp,x:p.x,z:p.z,dir,targets:tg,stop:false};w.grp.stop=false;spawnThread(runList(w.body,ctx),ctx)}

// ================= the world each frame =================
function nearestMon(o,max){let b=null,bd=max||1e9;for(const m of st.mons){if(m.hp<=0)continue;const d=dist(o,m);if(d<bd){bd=d;b=m}}return b}
function startWave(){
  const w=LW()[st.wave];st.spawnQ=[];
  for(const [k,n] of w.list)for(let i=0;i<n;i++)st.spawnQ.push(k);
  st.spawnQ.sort(()=>Math.random()-.5);
  if(st.spawnQ.includes('elder')){st.spawnQ=st.spawnQ.filter(k=>k!=='elder');st.spawnQ.unshift('elder')}
  st.spawnT=.5;st.state='play';paused=false;if(!demo)banner(`Wave ${st.wave+1}: ${w.name}`);
}
function spawn(k,x,z){
  const d=MON[k],a=Math.random()*Math.PI*2,sp=level.map.spawns,g=sp.length?sp[Math.random()*sp.length|0]:null;
  if(x===undefined&&g){x=g.x+(Math.random()-.5)*3;z=g.z+(Math.random()-.5)*3}
  st.mons.push({k,x:x??Math.cos(a)*(AR-1),z:z??Math.sin(a)*(AR-1),r:d.r,hp:d.hp,max:d.hp,sp:d.sp,cd:1,slowT:0,blindT:0,stunT:0,burnT:0,poisonT:0,weakT:0,confT:0,frozenT:0,wx:0,wz:0,shootT:2,sumT:6,mesh:null,bar:null});
}
function wanderTo(m){if(Math.hypot(m.wx-m.x,m.wz-m.z)<2){const a=Math.random()*6.28,r=Math.random()*AR*.8;m.wx=Math.cos(a)*r;m.wz=Math.sin(a)*r}return{x:m.wx,z:m.wz,wander:1}}
function move(o,a,s,dt){o.x+=Math.cos(a)*s*dt;o.z+=Math.sin(a)*s*dt}
function push(o,b){const d=dist(o,b),need=o.r+b.r;if(d<need&&d>0){const k=ang(b,o);o.x=b.x+Math.cos(k)*need;o.z=b.z+Math.sin(k)*need}}
function hurtTick(m,d,by){if(m.hp<=0)return;if(st.p.stealT>0&&!by)st.p.hp=Math.min(st.p.max,st.p.hp+d*.3);if(m.remote){netHit(m,d,true);return}m.hp-=d;if(m.hp<=0){FX.burst(m.x,groundY(m.x,m.z)+.8,m.z,MON[m.k].col,18);if(MON[m.k].wizard&&typeof actorDown==='function')actorDown(m,by||'me')}}
// the fight that plays behind the home screen
let demoT=0,demoAng=0;
function demoTick(dt){const p=st.p;p.hp=p.max;p.mana=p.mmax;demoT-=dt;
  if(st.spawnQ.length<2&&st.mons.length<7)st.spawnQ.push(['grub','thorn','grub','wisp','thorn','brute'][Math.random()*6|0]);
  const m=nearestMon(p,40);if(m){yaw=ang(p,m);pitch=-.05;if(demoT<=0){demoT=1.1+Math.random()*.8;const ok=spells.map((s,i)=>i).filter(i=>{const c=spellCost(spells[i]).total;return c<=p.mana&&c>0});if(ok.length)castSpell(ok[Math.random()*ok.length|0])}}}
// a body is at the right height to be hit by something flying at height y
function vOK(y,m){const f=groundY(m.x,m.z)+(m.y||0);return y>f-.45&&y<f+2.4*(m.size||1)+(m.r>1?m.r:0)}
// a new bolt starts at the caster's hand and heads for the spot you aim at, up or down
function shotStart(s){const p=st.p,c=s.ctx,mine=Math.hypot(c.x-p.x,c.z-p.z)<.8;s.y=(mine?groundY(p.x,p.z)+p.y:groundY(s.x,s.z))+1.3;
  if(mine&&aim&&angDiff(s.a,ang(p,aim))<.2){const d=Math.max(1,Math.hypot(aim.x-s.x,aim.z-s.z)),ty=aim.y+(aim.y<=groundY(aim.x,aim.z)+.05?1:0);s.vy=Math.max(-14,Math.min(14,(ty-s.y)/(d/(s.spd||28))))+(s.grav?.5*s.grav*d/(s.spd||28):0)}
  else if(s.grav)s.vy=0;
  if(typeof applyPath==='function')applyPath(s);return s}
// move a bolt one step; false when it ran into the ground or a wall and is finished
function shotMove(s,dt,step){
  if(s.path&&typeof pathStep==='function')pathStep(s,dt);
  else{s.x+=Math.cos(s.a)*step;s.z+=Math.sin(s.a)*step;
    if(s.vy!==undefined){if(s.grav)s.vy-=s.grav*dt;s.y+=s.vy*dt;if(s.y<groundY(s.x,s.z)+.12){if(s.bounce>0){s.bounce--;s.y=groundY(s.x,s.z)+.13;s.vy=Math.abs(s.vy)*.65+2;FX.impact(s.x,s.y,s.z,s.trail||elemOfCol(s.col),.6)}else{s.done=1;land(s,null);return false}}}
    else{s.y=Math.max(s.y,groundY(s.x,s.z)+.9);if(s.y>groundY(s.x,s.z)+1.4)s.y-=dt*1.5}}
  s.left-=step;
  if(typeof shotHitsSolid==='function'&&shotHitsSolid(s,s.y,25)){if(s.bounce>0){s.bounce--;s.x-=Math.cos(s.a)*step*1.5;s.z-=Math.sin(s.a)*step*1.5;s.a+=Math.PI+(Math.random()-.5)*.6;FX.impact(s.x,s.y,s.z,s.trail||elemOfCol(s.col),.6);return true}s.done=1;land(s,null);return false}
  return true}
function update(dt){
  st.t+=dt;const p=st.p;
  for(const k of['stunT','slowT','frozenT','blindT','confT','weakT','bubbleT','morphT','wetT'])p[k]=Math.max(0,(p[k]||0)-dt);
  if(p.burnT>0){p.burnT-=dt;hurtPlayerTick(4*dt)}if(p.poisonT>0){p.poisonT-=dt;hurtPlayerTick(2*dt)}if(p.morphT<=0)p.morph='';
  const held=p.dead||p.stunT>0||p.frozenT>0||p.bubbleT>0||(typeof arenaFrozen==='function'&&arenaFrozen());
  let fx=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-pad.y,rx=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0)+pad.x;
  if(keys.ArrowLeft&&!keys.KeyA){yaw-=2*dt;rx-=1}if(keys.ArrowRight&&!keys.KeyD){yaw+=2*dt;rx-=1}
  if(p.confT>0){fx=-fx;rx=-rx}if(held){fx=0;rx=0}
  const l=Math.hypot(fx,rx);if(l>1){fx/=l;rx/=l}
  const g0=groundY(p.x,p.z),wet=inWater(p.x,p.z)&&p.y<.3&&p.levT<=0;
  const sp=7*(p.speedT>0?1.7:1)*(p.slowT>0?.5:1)*(p.morphT>0?.55:1)*(wet?.6:1),fwx=Math.cos(yaw),fwz=Math.sin(yaw),rtx=Math.cos(yaw+Math.PI/2),rtz=Math.sin(yaw+Math.PI/2);
  const ox=p.x,oz=p.z;p.x+=(fwx*fx+rtx*rx)*sp*dt;p.z+=(fwz*fx+rtz*rx)*sp*dt;
  {const g1=groundY(p.x,p.z);if(g1-g0>Math.max(.6,sp*dt*1.4)&&p.y<g1-g0){p.x=ox;p.z=oz}}
  clampA(p);for(const b of st.blockers)push(p,b);if(typeof objBlock==='function')objBlock(p);
  const gS=groundY(p.x,p.z);if(typeof solidPush==='function'&&!p.fly)solidPush(p,gS+p.y,1.8*p.size);const gN=groundY(p.x,p.z),fl=p.fly?-50:Math.max(0,(typeof solidFloor==='function'?solidFloor(p.x,p.z,gN+p.y,p.r):-1e9)-gN);p.floor=fl;
  p.moving=l>.1;p.vx=(p.x-ox)/Math.max(dt,1e-3);p.vz=(p.z-oz)/Math.max(dt,1e-3);
  if(p.fly){p.vy=0;p.y+=((keys.Space?1:0)-(keys.ShiftLeft||keys.KeyC?1:0))*10*dt;p.y=Math.max(WATER_Y-gN,Math.min(60,p.y))}
  else if(p.bubbleT>0){p.vy=0;p.y+=(fl+2.2-p.y)*Math.min(1,dt*3)}
  else if(p.levT>0){p.levT-=dt;p.vy=0;p.y+=(fl+2.6-p.y)*Math.min(1,dt*3);if(Math.random()<.5)burst3(p.x,p.y+.2+groundY(p.x,p.z),p.z,0xc3e6ff,1)}
  else{if(keys.Space&&p.y<=fl+.03&&!held){p.vy=p.morphT>0?8:6.5}p.vy-=18*dt;p.y=Math.max(fl,p.y+p.vy*dt);if(p.y<=fl)p.vy=Math.max(0,p.vy)}
  if(!p.dead&&!p.fly&&p.y<=fl+.05&&fl<.05&&typeof onLava==='function'&&onLava(p.x,p.z)&&!(p.levT>0)){p.burnT=Math.max(p.burnT,1.2);if(Math.random()<.3)burst3(p.x,groundY(p.x,p.z)+.2,p.z,0xff7a2a,2)}
  if(wet)p.wetT=Math.max(p.wetT,1.5);
  if(p.sizeT>0){p.sizeT-=dt;if(p.sizeT<=0)p.sizeTo=1}p.size+=(p.sizeTo-p.size)*Math.min(1,dt*5);p.r=.5*p.size;
  p.glowT=Math.max(0,p.glowT-dt);p.sayT=Math.max(0,p.sayT-dt);p.sparkT=Math.max(0,p.sparkT-dt);
  if(p.sparkT>0)burst3(p.x+(Math.random()-.5),.3+Math.random(),p.z+(Math.random()-.5),[0xfff36b,0xff9bd0,0x8fe3ff][Math.random()*3|0],1);
  updateAim();
  for(const b of st.builds)if(b.k==='wall'||b.k==='tower'||b.k==='totem'||(b.k==='custom'&&b.design.special==='wall'))push(p,b);
  p.face=yaw;
  p.mana=Math.min(p.mmax,p.mana+level.map.rules.regen*dt);if(demo)demoTick(dt);
  for(const k of['shieldT','speedT','invisT','hurtT','regenT','boostT','stealT'])p[k]=Math.max(0,p[k]-dt);
  if(p.shieldT<=0)p.shield=0;
  if(p.regenT>0)p.hp=Math.min(p.max,p.hp+3*dt);
  if(p.boost&&p.boostT<=0){p.boost=0;p.max=st.baseMax;p.hp=Math.min(p.hp,p.max)}
  if(st.spawnQ.length){st.spawnT-=dt;if(st.spawnT<=0){spawn(st.spawnQ.shift());st.spawnT=.9}}
  if(typeof arenaTick==='function')arenaTick(dt);
  if(typeof objTick==='function')objTick(dt);
  // spell threads
  const now=st.threads.slice();for(const th of now)if(!th.done&&th.at<=st.t)stepThread(th);
  st.threads=st.threads.filter(t=>!t.done);if(st.threads.length>300)st.threads.splice(0,st.threads.length-300);
  // bolts
  for(const s of st.shots){
    if(s.homing&&!s.path){const t=nearestMon(s,30);if(t){const w=ang(s,t),k=(s.hom?s.hom*.7:5)*dt;let d=w-s.a;while(d>Math.PI)d-=6.283;while(d<-Math.PI)d+=6.283;s.a+=Math.max(-k,Math.min(k,d));if(s.vy!==undefined&&!s.grav){const ty=groundY(t.x,t.z)+(t.y||0)+1.1;s.vy+=(Math.max(-8,Math.min(8,(ty-s.y)*2))-s.vy)*Math.min(1,dt*2)}}}
    const step=(s.spd||28)*dt;if(!shotMove(s,dt,step))continue;
    if(typeof portalPass==='function')portalPass(s);
    const hit=st.mons.find(m=>m.hp>0&&dist(m,s)<m.r+.4+(s.hr||0)&&vOK(s.y,m)&&!(s.hitT&&s.hitT.get(m)>st.t));
    const wallHit=typeof objHitWall==='function'&&objHitWall(s);
    if(hit&&s.looped){s.hitT=s.hitT||new Map();s.hitT.set(hit,st.t+.6);land(s,hit)}
    else if(hit&&s.pierce>0){s.pierce--;s.hitT=s.hitT||new Map();s.hitT.set(hit,st.t+5);land(s,hit)}
    else if(hit){s.done=1;land(s,hit)}else if(wallHit||(s.left<=0&&!s.looped)||Math.hypot(s.x,s.z)>AR+4||(s.looped&&s.loopEnd<st.t)){s.done=1;land(s,null)}
  }
  st.shots=st.shots.filter(s=>!s.done);
  for(const r of st.rains){r.y-=30*dt;if(r.y<=0){r.done=1;const R=2+r.area;fxBoomSmall(r.x,r.z,R,r.col);const c2={...r.ctx,x:r.x,z:r.z,targets:st.mons.filter(m=>m.hp>0&&dist(m,r)<R+m.r),stop:false};spawnThread(runList(r.b.in,c2),c2)}}
  st.rains=st.rains.filter(r=>!r.done);
  for(const r of st.runes){r.t-=dt;const m=st.mons.find(m=>m.hp>0&&dist(m,r)<m.r+.9);if(m){r.t=0;const c2={grp:r.grp,x:r.x,z:r.z,dir:ang(p,r),targets:[m],stop:false};spawnThread(runList(r.body,c2),c2)}}
  st.runes=st.runes.filter(r=>r.t>0);
  for(let i=st.wards.length-1;i>=0;i--){const w=st.wards[i];if(w.t!=='near')continue;const m=st.mons.find(m=>m.hp>0&&dist(m,p)<w.r+m.r);if(m){st.wards.splice(i,1);fireWard(w,ang(p,m),[m])}}
  // buildings
  for(const b of st.builds){b.t-=dt;
    if(b.k==='hedge')for(const m of st.mons)if(m.hp>0&&dist(m,b)<b.r+m.r){m.slowT=Math.max(m.slowT,.3);hurtTick(m,3*dt)}
    if(b.k==='tower'){b.cd-=dt;const t=nearestMon(b,18);if(t&&b.cd<=0){b.cd=1;fxZap(b.x,b.z,t.x,t.z,3.2);hurt(t,4)}}
    if(b.k==='totem'&&dist(b,p)<6)p.hp=Math.min(p.max,p.hp+3*dt);
    if(b.k==='custom'){const d=b.design,s=d.stats;
      if(d.special==='spikes')for(const m of st.mons)if(m.hp>0&&dist(m,b)<b.r+m.r+.3)hurtTick(m,s.dmg*dt);
      if(d.special==='turret'){b.cd-=dt;const t=nearestMon(b,Math.max(3,s.range));if(t&&b.cd<=0&&s.dmg>0){b.cd=1;fxZap(b.x,b.z,t.x,t.z,designSize(d).top);hurt(t,s.dmg)}}
      if(d.special==='healer'&&dist(b,p)<Math.max(3,s.range))p.hp=Math.min(p.max,p.hp+3*dt);
      if(d.special==='chill')for(const m of st.mons)if(m.hp>0&&dist(m,b)<Math.max(3,s.range))m.slowT=Math.max(m.slowT,.3);
    }
  }
  st.builds=st.builds.filter(b=>b.t>0&&(b.hp===undefined||b.hp>0));
  // monsters
  const decoys=st.pets.filter(q=>q.A.decoy);
  for(const m of st.mons){
    if(m.hp<=0)continue;const d=MON[m.k];
    if(m.remote){m.hurtT=Math.max(0,(m.hurtT||0)-dt);continue}
    for(const k of['slowT','blindT','stunT','burnT','poisonT','weakT','confT','frozenT','bubbleT','morphT','wetT'])m[k]=Math.max(0,(m[k]||0)-dt);
    if(m.morphT<=0)m.morph='';m.hurtT=Math.max(0,(m.hurtT||0)-dt);
    if(d.wizard){if(m.burnT>0)hurtTick(m,4*dt,'burn');if(m.poisonT>0)hurtTick(m,2*dt,'poison');if(m.hp>0)wizardAI(m,dt,st.mons,[p,...st.allies]);continue}
    if(m.burnT>0)hurtTick(m,4*dt);if(m.poisonT>0)hurtTick(m,2*dt);
    if(m.hp<=0)continue;
    m.cd-=dt;let tgt=null;
    if(m.blindT>0)tgt=wanderTo(m);
    else if(m.confT>0){tgt=st.mons.filter(n=>n!==m&&n.hp>0).sort((a,b)=>dist(m,a)-dist(m,b))[0]||wanderTo(m)}
    else{
      const cands=[...(p.invisT>0||p.dead?[]:[{o:p,w:1}]),...st.allies.filter(a=>a.hp>0&&!(a.invisT>0)).map(a=>({o:a,w:1})),...decoys.map(q=>({o:q,w:.5})),...st.pets.filter(q=>!q.A.decoy&&!(q.A.flier&&!d.ranged)).map(q=>({o:q,w:1.4})),...st.builds.filter(b=>b.k==='tower'||b.k==='totem'||b.k==='custom').map(b=>({o:b,w:b.design&&b.design.special==='beacon'?.3:1.6}))];
      let bd=1e9;for(const c of cands){const dd=dist(m,c.o)*c.w;if(dd<bd){bd=dd;tgt=c.o}}
      if(!tgt)tgt=wanderTo(m);
    }
    if(m.stunT>0||m.bubbleT>0)continue;
    const speed=m.sp*(m.slowT>0?.4:1)*(m.morphT>0?.4:1),dd=dist(m,tgt),a=ang(m,tgt),dmg=(m.weakT>0?.5:1)*d.dm;
    if(d.ranged&&!tgt.wander&&!m.confT){
      if(dd>12)move(m,a,speed,dt);
      m.shootT-=dt;if(m.shootT<=0&&dd<26&&!(m.morphT>0)){m.shootT=2.2;st.orbs.push({x:m.x,z:m.z,a,dm:dmg,life:3,team:1,col:0xb48cff,mesh:null,nid:netId()})}
    }else if(dd>m.r+(tgt.r||.5)-.1)move(m,a,speed,dt);
    else if(!tgt.wander&&m.cd<=0&&!(m.morphT>0)){m.cd=1.2;
      if(tgt===p){if(p.y<1.2)hurtPlayer(dmg,m)}
      else if(st.allies.includes(tgt)){actorHurt(tgt,dmg,m)}
      else if(st.mons.includes(tgt))hurt(tgt,dmg);
      else if(st.pets.includes(tgt)){tgt.hp-=dmg;burst3(tgt.x,.6,tgt.z,0xffffff,5)}
      else{tgt.hp=(tgt.hp??40)-dmg;burst3(tgt.x,.6,tgt.z,0xffffff,5)}}
    if(d.boss){m.sumT-=dt;if(m.sumT<=0){m.sumT=8;spawn('thorn',m.x+2,m.z);spawn('thorn',m.x-2,m.z);banner('The Elder calls its thornlings')}}
    for(const b of st.builds)if(b.k==='wall'||(b.k==='custom'&&b.design.special==='wall'))push(m,b);
    clampA(m);for(const b of st.blockers)push(m,b);
  }
  for(let i=0;i<st.mons.length;i++)for(let j=i+1;j<st.mons.length;j++){const a=st.mons[i],b=st.mons[j];if(a.remote||b.remote)continue;const d=dist(a,b),need=a.r+b.r;if(d>0&&d<need){const o=(need-d)/2,k=ang(a,b);a.x-=Math.cos(k)*o;a.z-=Math.sin(k)*o;b.x+=Math.cos(k)*o;b.z+=Math.sin(k)*o}}
  st.mons=st.mons.filter(m=>m.hp>0||m.keep||(dropMesh(m),false));
  if(typeof alliesTick==='function')alliesTick(dt);
  if(p.dead)p.hp=0;
  for(const o of st.orbs){const spd=o.spd||11;o.x+=Math.cos(o.a)*spd*dt;o.z+=Math.sin(o.a)*spd*dt;o.life-=dt;if(typeof portalPass==='function')portalPass(o);
    if(o.y===undefined)o.y=groundY(o.x,o.z)+1.4;o.y+=(o.vy||0)*dt;if(o.y<groundY(o.x,o.z)+.15){o.life=0;FX.impact(o.x,groundY(o.x,o.z)+.2,o.z,elemOfCol(o.col||0xb48cff),.6);continue}
    if(typeof shotHitsSolid==='function'&&shotHitsSolid(o,o.y,8)){o.life=0;FX.impact(o.x,o.y,o.z,elemOfCol(o.col||0xb48cff),.7);continue}
    const hr=o.from?.65:.4;if(o.team===p.team){const m=st.mons.find(m=>m.hp>0&&dist(o,m)<m.r+hr&&vOK(o.y,m));if(m){o.life=0;actorHurt(m,o.dm,o.from);if(o.fx)o.fx(m);FX.impact(o.x,groundY(o.x,o.z)+1.3,o.z,elemOfCol(o.col),.7)}continue}
    if(!p.dead&&dist(o,p)<p.r+hr&&vOK(o.y,p)&&p.invisT<=0&&!(o.hitT>st.t)){o.life=0;hurtPlayer(o.dm,o.src||null);if(o.fx)o.fx(p);FX.impact(o.x,groundY(o.x,o.z)+1.3,o.z,elemOfCol(o.col||0xb48cff),.7)}
    for(const a of st.allies)if(o.life>0&&a.hp>0&&dist(o,a)<a.r+hr&&vOK(o.y,a)){o.life=0;actorHurt(a,o.dm,o.from);if(o.fx)o.fx(a)}
    for(const q of st.pets)if(o.life>0&&dist(o,q)<q.r+.4){o.life=0;q.hp-=o.dm}
    if(o.life>0&&typeof objHitWall==='function'&&objHitWall(o))o.life=0;
    for(const b of st.builds)if(o.life>0&&b.k==='wall'&&dist(o,b)<b.r+.3)o.life=0}
  st.orbs=st.orbs.filter(o=>o.life>0||(dropMesh(o),false));
  // animals
  for(const q of st.pets){q.life-=dt;q.cd-=dt;const A=q.A;if(A.wizard){decoyTick(q,dt);continue}const t=nearestMon(q,A.ranged?14:60);
    if(t){const a=ang(q,t),d=dist(q,t);q.face=a;
      const reach=A.range||14;
      if(A.ranged){if(d>reach*.6)move(q,a,A.sp,dt);if(q.cd<=0&&d<reach){q.cd=A.cd;fxZap(q.x,q.z,t.x,t.z,1.5);hurt(t,A.dm);if(A.chill)t.slowT=Math.max(t.slowT,2)}}
      else if(d>q.r+t.r)move(q,a,A.sp*(A.charge&&!q.charged&&d<8?1.8:1),dt);
      else if(q.cd<=0&&A.dm>0){q.cd=A.cd;hurt(t,A.charge&&!q.charged?A.dm*2:A.dm);q.charged=true;if(A.chill)t.slowT=Math.max(t.slowT,2)}}
    if(A.healer&&dist(q,p)<4)p.hp=Math.min(p.max,p.hp+2*dt);
    else if(dist(q,p)>3){q.face=ang(q,p);move(q,q.face,A.sp*.6,dt)}
    clampA(q);for(const b of st.blockers)push(q,b)}
  for(const q of st.pets)if(q.hp<=0&&q.A.explode&&!q.boomed){q.boomed=1;fxBoom(q.x,q.z,3);for(const m of st.mons)if(m.hp>0&&dist(m,q)<3+m.r)hurt(m,20)}
  st.pets=st.pets.filter(q=>(q.hp>0&&q.life>0)||(dropMesh(q),false));
  if(st.state==='play'&&!demo&&!st.spawnQ.length&&!st.mons.length&&!(typeof arenaOn==='function'&&arenaOn())){
    st.wave++;
    if(st.wave>=LW().length)win();
    else{st.state='between';paused=true;p.hp=Math.min(p.max,p.hp+40);p.mmax+=20;p.mana=p.mmax;st.wards=[];st.threads=[];
      showOv('Wave cleared',`The island is quiet for now. You recover 40 health and your mana pool grows to ${p.mmax}. Tinker with your spells before wave ${st.wave+1}: ${LW()[st.wave].name}.`,'Next wave')}
  }
}

// ================= 3D =================
const T=window.THREE;let R3=null;
let renderer,scene,camera,ray,plane,wiz,hands,fpScene,fpRig,staffLight,partSys,parts=[],water,waterBase,glowLight,sky,camMode='first';
const MAXP=900;
function noise2(x,z){return Math.sin(x*.21+Math.sin(z*.17)*1.7)*.5+Math.sin(z*.23+x*.11)*.35+Math.sin((x+z)*.09)*.6}
function skyTexture(){
  const c=document.createElement('canvas');c.width=8;c.height=256;const g=c.getContext('2d');if(!g)return null;
  const gr=g.createLinearGradient(0,0,0,256);gr.addColorStop(0,'#0b1430');gr.addColorStop(.42,'#24365e');gr.addColorStop(.52,'#4f5f86');gr.addColorStop(.56,'#c98a6b');gr.addColorStop(.6,'#2a3a4a');gr.addColorStop(1,'#14222a');
  g.fillStyle=gr;g.fillRect(0,0,8,256);const t=new T.CanvasTexture(c);return t;
}
function initGL(){
  const cv=$('cv');
  if(!T)throw new Error('three missing');
  // ?stubgl runs everything except the drawing itself, for testing in browsers without 3D
  renderer=/[?&]stubgl/.test(location.search)?{setPixelRatio(){},shadowMap:{},setSize(){},render(){},clear(){},clearDepth(){},compile(){},domElement:cv,capabilities:{}}:new T.WebGLRenderer({canvas:cv,antialias:true});
  renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio||1));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=.95;
  scene=new T.Scene();scene.background=new T.Color(0x1b2a44);scene.fog=new T.FogExp2(0x2a3a55,.014);
  camera=new T.PerspectiveCamera(65,16/9,.05,400);
  ray=new T.Raycaster();plane=new T.Plane(new T.Vector3(0,1,0),0);
  let seed=11;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  // sky dome, stars and a big pale moon (their colours come from the map's theme)
  sky=new T.Mesh(new T.SphereGeometry(300,32,16),new T.MeshBasicMaterial({side:T.BackSide,fog:false,depthWrite:false}));scene.add(sky);
  const sg=new T.BufferGeometry(),sp=[];for(let i=0;i<900;i++){const a=r()*6.283,e=.08+r()*1.3,R=280;sp.push(Math.cos(a)*Math.cos(e)*R,Math.sin(e)*R,Math.sin(a)*Math.cos(e)*R)}
  sg.setAttribute('position',new T.Float32BufferAttribute(sp,3));W3.stars=new T.Points(sg,new T.PointsMaterial({color:0xfff6e0,size:1.4,sizeAttenuation:false,fog:false,transparent:true,opacity:.9}));scene.add(W3.stars);
  W3.moon=new T.Mesh(new T.SphereGeometry(9,24,16),new T.MeshBasicMaterial({color:0xfff2d6,fog:false}));W3.moon.position.set(-120,110,-180);scene.add(W3.moon);
  const halo=new T.Mesh(new T.SphereGeometry(16,24,16),new T.MeshBasicMaterial({color:0xffe9b8,transparent:true,opacity:.12,fog:false,depthWrite:false}));W3.moon.add(halo);
  W3.hemi=new T.HemisphereLight(0x9fb8ff,0x2a3b22,.7);scene.add(W3.hemi);
  const sun=new T.DirectionalLight(0xd6e2ff,1.1);sun.position.set(-40,60,-30);sun.castShadow=true;W3.sun=sun;
  sun.shadow.mapSize.set(2048,2048);const sc=sun.shadow.camera;sc.left=-46;sc.right=46;sc.top=46;sc.bottom=-46;sc.far=160;sun.shadow.bias=-.0005;scene.add(sun);
  W3.rim=new T.DirectionalLight(0xffa36b,.45);W3.rim.position.set(50,12,60);scene.add(W3.rim);
  // a fixed set of small lights for lanterns and crystals (a fixed count keeps shaders from rebuilding)
  W3.lamps=[];for(let i=0;i<5;i++){const l=new T.PointLight(0xffb45c,0,10,2);scene.add(l);W3.lamps.push(l)}
  const wg=new T.PlaneGeometry(320,320,70,70);wg.rotateX(-Math.PI/2);waterBase=wg.attributes.position.array.slice();
  water=new T.Mesh(wg,new T.MeshStandardMaterial({color:0x1d4f58,roughness:.15,metalness:.35,transparent:true,opacity:.92}));water.position.y=-.35;scene.add(water);
  // particles: soft round sprites
  const pg=new T.BufferGeometry();pg.setAttribute('position',new T.BufferAttribute(new Float32Array(MAXP*3),3));pg.setAttribute('color',new T.BufferAttribute(new Float32Array(MAXP*3),3));
  const dot=document.createElement('canvas');dot.width=dot.height=32;const dc=dot.getContext('2d');if(dc){const gr=dc.createRadialGradient(16,16,0,16,16,16);gr.addColorStop(0,'#fff');gr.addColorStop(.4,'rgba(255,255,255,.8)');gr.addColorStop(1,'rgba(255,255,255,0)');dc.fillStyle=gr;dc.fillRect(0,0,32,32)}
  partSys=new T.Points(pg,new T.PointsMaterial({size:.22,map:dc?new T.CanvasTexture(dot):null,vertexColors:true,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending}));partSys.frustumCulled=false;scene.add(partSys);
  FX.init(scene);
  for(let i=0;i<70;i++)parts.push({x:(r()-.5)*AR*1.8,y:.5+r()*4,z:(r()-.5)*AR*1.8,vx:0,vy:0,vz:0,c:new T.Color(r()<.7?0xffe9a6:0x9fe8ff),life:1e9,fly:r()*6});
  // you: hands for first person, a full wizard for third person
  hands=makeHands();fpScene=new T.Scene();fpRig=new T.Group();fpRig.add(hands);fpScene.add(fpRig);scene.add(camera);
  fpScene.add(new T.HemisphereLight(0xd6e0ff,0x40382a,.85));const fl=new T.DirectionalLight(0xfff1dc,.9);fl.position.set(-2,4,3);fpScene.add(fl);
  staffLight=new T.PointLight(0xc3a6ff,.8,6,2);scene.add(staffLight);renderer.autoClear=false;
  wiz=makeWizard();wiz.visible=false;scene.add(wiz);
  glowLight=new T.PointLight(0xf2c230,0,9,2);scene.add(glowLight);
  buildWorld(HOLLOWMERE());
  for(const k of Object.keys(MON).filter(k=>!MON[k].wizard))monTemplate(k);
  // compile the shaders now, so the first monster of each kind doesn't stall the game
  {const warm=new T.Group();warm.position.set(0,-50,0);for(const k of Object.keys(MON).filter(k=>!MON[k].wizard))warm.add(TPL['mon_'+k].g);scene.add(warm);try{renderer.compile(scene,camera);renderer.compile(fpScene,camera)}catch(e){}for(const k of Object.keys(MON).filter(k=>!MON[k].wizard))warm.remove(TPL['mon_'+k].g);scene.remove(warm)}
  R3=true;
}
// ---------- the island, built from a map ----------
const W3={g:null,key:'',blockers:[]};
function skyTex(cols){const c=document.createElement('canvas');c.width=8;c.height=256;const g=c.getContext('2d');if(!g)return null;
  const gr=g.createLinearGradient(0,0,0,256),at=[0,.42,.52,.56,.6,1];cols.forEach((k,i)=>gr.addColorStop(at[i],k));g.fillStyle=gr;g.fillRect(0,0,8,256);return new T.CanvasTexture(c)}
function applyTheme(th){
  scene.background=new T.Color(th.bg);scene.fog.color.setHex(th.fog);scene.fog.density=th.fogD;
  const tx=skyTex(th.sky);if(sky.material.map)sky.material.map.dispose();sky.material.map=tx;sky.material.needsUpdate=true;
  W3.stars.visible=!!th.stars;W3.moon.visible=!!th.stars;
  W3.hemi.color.setHex(th.hemi[0]);W3.hemi.groundColor.setHex(th.hemi[1]);W3.hemi.intensity=th.hemi[2];
  W3.sun.color.setHex(th.sun[0]);W3.sun.intensity=th.sun[1];W3.rim.color.setHex(th.rim[0]);W3.rim.intensity=th.rim[1];
  water.material.color.setHex(th.water);water.material.emissive=new T.Color(th===THEMES.ember?0x5a1a04:0);renderer.toneMappingExposure=th.exp;
}
function propMesh(q,cache){
  const k=q.t;let o;
  if(k==='pine'||k==='oak'){const key=k+((Math.abs(q.x*7+q.z*3)|0)%3);o=(cache[key]||(cache[key]=k==='pine'?makePine(1+(key.slice(-1)|0)):makeBroadTree(1+(key.slice(-1)|0)))).clone();o.scale.setScalar(q.s*.75)}
  else if(k==='rock')o=makeRock(Math.abs(q.x*13+q.z*7|0)%5,q.s);
  else if(k==='stone'){o=makeStandingStone(Math.abs(q.x*5+q.z|0)%6);o.scale.setScalar(q.s)}
  else if(k==='wall'){o=makeWallSeg(Math.abs(q.x+q.z*3|0)%4);o.scale.setScalar(q.s)}
  else if(k==='crystal'){o=makeCrystal(Math.abs(q.x*3+q.z*11|0)%4);o.scale.setScalar(q.s)}
  else if(k==='mush'){let s=Math.abs(q.x*31+q.z*17)|0;o=makeMushroomCluster(()=>((s=(s*16807+7)%2147483647)/2147483647));o.scale.setScalar(q.s)}
  else if(k==='lantern'){o=makeLanternPost();o.scale.setScalar(q.s)}
  else{o=makeBush(Math.abs(q.x*7+q.z*5|0)%3);o.scale.setScalar(q.s)}
  o.position.set(q.x,(k==='rock'?q.s*.15:0)+groundY(q.x,q.z),q.z);o.rotation.y=q.r||0;return o;
}
// solid things block you and the monsters
function mapBlockers(m){const L=[];for(const q of m.props){const P=PROPS[q.t];
  if(q.t==='wall'){const c=Math.cos(q.r||0),s=Math.sin(q.r||0);for(let i=-2;i<=2;i++)L.push({x:q.x+c*i*.9*q.s,z:q.z-s*i*.9*q.s,r:.55*q.s})}
  else if(P.r>0)L.push({x:q.x,z:q.z,r:P.r*q.s*(q.t==='rock'?.9:1)})}return L}
function buildWorld(m){
  const th=THEMES[m.theme]||THEMES.marsh;LEAFPAL=th.leaf;applyTheme(th);useTerrain(m);
  if(W3.g){scene.remove(W3.g);W3.g.traverse(o=>{if(o.geometry&&!o.geometry.userData.shared)o.geometry.dispose()})}
  if(W3.sun&&W3.sun.shadow){const sc=W3.sun.shadow.camera,e=AR+10;sc.left=-e;sc.right=e;sc.top=e;sc.bottom=-e;sc.updateProjectionMatrix()}
  const G=new T.Group();W3.g=G;scene.add(G);let seed=11;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  const cA=new T.Color(th.ground[0]),cB=new T.Color(th.ground[1]),cMoss=new T.Color(th.ground[2]),cPath=new T.Color(th.path),cSand=new T.Color(th.sand),tmp=new T.Color();
  const rings=90,segs=160,gp=[],gc=[],gi=[];W3.islandRings=rings;W3.islandSegs=segs;
  if(TER.land){buildLand(m,th,G,r);return finishWorld(m,th,G,r,cA,cB,cMoss)}
  for(let ri=0;ri<=rings;ri++){const d=(AR+5)*ri/rings;for(let si=0;si<=segs;si++){const a=si/segs*Math.PI*2,x=Math.cos(a)*d,z=Math.sin(a)*d;
    const y=(d<AR-1?0:-(d-(AR-1))*.22)+groundY(x,z);gp.push(x,y,z);
    const n=noise2(x,z);tmp.copy(cA).lerp(cB,(n+1.5)/3);if(n>.6)tmp.lerp(cMoss,.5);
    {const pi=paintAt(x,z),fd=terrainFade(x,z);if(pi&&TPAINT[pi].c)tmp.lerp(new T.Color(TPAINT[pi].c),.85*fd);const h=groundY(x,z);if(h>3)tmp.lerp(new T.Color(0x8a8478),Math.min(.5,(h-3)*.1));if(h<WATER_Y-.1)tmp.lerp(new T.Color(th.sand),.6)}
    if(m.name==='Hollowmere'&&Math.abs(Math.sin(a*3+.4))<.07&&d>7&&d<AR-3)tmp.lerp(cPath,.75);
    if(d>AR-1.5)tmp.lerp(cSand,Math.min(1,(d-AR+1.5)/3));gc.push(tmp.r,tmp.g,tmp.b)}}
  for(let ri=0;ri<rings;ri++)for(let si=0;si<segs;si++){const a=ri*(segs+1)+si,b=a+segs+1;gi.push(a,a+1,b,b,a+1,b+1)}
  const isl=new T.BufferGeometry();isl.setAttribute('position',new T.Float32BufferAttribute(gp,3));isl.setAttribute('color',new T.Float32BufferAttribute(gc,3));isl.setIndex(gi);isl.computeVertexNormals();
  const island=new T.Mesh(isl,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));island.receiveShadow=true;G.add(island);W3.island=island;
  const cliff=new T.Mesh(new T.CylinderGeometry(AR+5,AR+2,3,96,1,true),mat('stone',0x5a4a36,{rep:[30,1]}));cliff.position.y=-2.35;G.add(cliff);
  finishWorld(m,th,G,r,cA,cB,cMoss)}
function finishWorld(m,th,G,r,cA,cB,cMoss){
  // grass, coloured by the theme; none grows under walls or rocks
  const bl=mapBlockers(m),sl=(m.solids||[]).filter(o=>!(o.y>0)),free=(x,z)=>!bl.some(b=>Math.hypot(x-b.x,z-b.z)<b.r)&&!sl.some(o=>Math.hypot(x-o.x,z-o.z)<Math.max(o.w,o.d)/2)&&!inWater(x,z)&&paintAt(x,z)!==1&&paintAt(x,z)!==3&&paintAt(x,z)!==6;
  const blade=bladeGeo(),dm=new T.Object3D(),gcol=new T.Color(),N=Math.min(TER.land?14000:10000,Math.round(5200*(AR/36)**2));
  const grass=new T.InstancedMesh(blade,new T.MeshStandardMaterial({color:0xffffff,roughness:1,vertexColors:true,side:T.DoubleSide}),N);let gi2=0;
  for(let i=0;i<N*1.3&&gi2<N;i++){const a=r()*6.283,d=Math.sqrt(r())*(AR-1.5),x=Math.cos(a)*d,z=Math.sin(a)*d;if(!free(x,z))continue;dm.position.set(x,groundY(x,z),z);dm.rotation.set((r()-.5)*.5,r()*6.28,(r()-.5)*.5);dm.scale.set(.8+r()*.6,.6+r()*1.2,1);dm.updateMatrix();grass.setMatrixAt(gi2,dm.matrix);
    gcol.setHSL(th.grass[0]+r()*(th.grass[1]-th.grass[0]),th.grass[2]+r()*.2,th.grass[3]+r()*.16);grass.setColorAt(gi2,gcol);gi2++}
  grass.count=gi2;grass.receiveShadow=true;G.add(grass);
  const flowerCols=th===THEMES.frost?[0xffffff,0xbfe6ff,0xd8ccff]:th===THEMES.ember?[0xff7a2a,0xffb03a,0xff4a1a]:[0xffd23f,0xff9bd0,0xb8a6ff,0xffffff,0xff7a5a];
  for(const fc of flowerCols){const fl=new T.InstancedMesh(new T.IcosahedronGeometry(.08,0),new T.MeshStandardMaterial({color:fc,emissive:fc,emissiveIntensity:.15}),90);
    for(let i=0;i<90;i++){const a=r()*6.283,d=4+Math.sqrt(r())*(AR-6);{const fx=Math.cos(a)*d,fz=Math.sin(a)*d;dm.position.set(fx,.32+groundY(fx,fz)-(free(fx,fz)?0:5),fz)}dm.rotation.set(0,0,0);dm.scale.setScalar(.8+r()*.6);dm.updateMatrix();fl.setMatrixAt(i,dm.matrix)}G.add(fl)}
  if(!TER.land){const reeds=new T.InstancedMesh(new T.CylinderGeometry(.03,.05,1.8,4),new T.MeshStandardMaterial({color:th===THEMES.frost?0xb8c8c0:th===THEMES.ember?0x3a2a1a:0x7f9a3e}),420);
  for(let i=0;i<420;i++){const a=r()*6.28,d=AR-.5+r()*4;dm.position.set(Math.cos(a)*d,.4-(d>AR?(d-AR)*.25:0),Math.sin(a)*d);dm.rotation.set((r()-.5)*.35,0,(r()-.5)*.35);dm.scale.set(1,.6+r()*.8,1);dm.updateMatrix();reeds.setMatrixAt(i,dm.matrix)}
  G.add(reeds)}
  // trees around the shore and everything the map places
  const cache=W3.cache&&W3.cacheKey===th.leaf?W3.cache:(W3.cache={},W3.cacheKey=th.leaf,W3.cache);
  const kinds=[0,1,2].map(i=>cache['pine'+i]||(cache['pine'+i]=makePine(1+i))).concat([0,1,2].map(i=>cache['oak'+i]||(cache['oak'+i]=makeBroadTree(1+i))));
  const ring=new T.Group();
  if(TER.land){// woods on the high ground all round, thinning out on the steep and rocky parts
    const bare=th===THEMES.ember;for(let i=0,n=0;i<900&&n<(bare?60:170);i++){const a=r()*6.283,d=AR+2+Math.pow(r(),.8)*46,x=Math.cos(a)*d,z=Math.sin(a)*d,y=groundY(x,z);
      const sl=Math.abs(groundY(x+1.5,z)-groundY(x-1.5,z))+Math.abs(groundY(x,z+1.5)-groundY(x,z-1.5));if(sl>2.6||y>24)continue;
      const k=th===THEMES.frost||r()<.6?(r()*3|0):3+(r()*3|0);const g=kinds[k].clone();g.position.set(x,y-.2,z);g.rotation.y=r()*6.28;g.scale.setScalar((.8+r()*.8)*(bare?.8:1));ring.add(g);n++}}
  else for(let i=0;i<36;i++){const a=i/36*6.28+r()*.15,d=AR+5+r()*16;const k=r()<.6?(r()*3|0):3+(r()*3|0);const g=kinds[k].clone();g.position.set(Math.cos(a)*d,-.6,Math.sin(a)*d);g.rotation.y=r()*6.28;g.scale.setScalar(.8+r()*.7);ring.add(g)}
  G.add(mergeGroup(ring));
  const props=new T.Group(),lampAt=[];for(const q of m.props){props.add(propMesh(q,cache));if(q.t==='lantern'||q.t==='crystal')lampAt.push(q)}
  G.add(mergeGroup(props));
  W3.lamps.forEach((l,i)=>{const q=i===0?{t:'centre',x:0,z:0}:lampAt[Math.floor((i-1)*lampAt.length/4)];if(!q||(i>0&&!lampAt.length)){l.intensity=0;return}
    if(q.t==='centre'){l.color.setHex(0x8fd0ff);l.intensity=m.props.some(p=>p.t==='stone'&&Math.hypot(p.x,p.z)<10)?.7:0;l.position.set(0,2,0);l.distance=16}
    else{l.color.setHex(q.t==='crystal'?0x8fd0ff:0xffb45c);l.intensity=.9;l.position.set(q.x+(q.t==='lantern'?Math.cos(-(q.r||0))*.48*q.s:0),(q.t==='lantern'?2.1*q.s:1.4*q.s)+groundY(q.x,q.z),q.z+(q.t==='lantern'?Math.sin(-(q.r||0))*.48*q.s:0));l.distance=10}});
  W3.blockers=bl;
}
// the land of a big arena: one sheet of ground that runs on past the edge and up into hills
function buildLand(m,th,G,r){
  const n=TER.n,sp=TER.span,c=TER.cell,H=TER.h,pos=new Float32Array(n*n*3),col=new Float32Array(n*n*3),idx=new Uint32Array((n-1)*(n-1)*6);
  const cA=new T.Color(th.ground[0]),cB=new T.Color(th.ground[1]),cMoss=new T.Color(th.ground[2]),rock=new T.Color(th===THEMES.ember?0x4a3e38:th===THEMES.frost?0x8e98a2:0x7a7468),tmp=new T.Color(),pc=TPAINT.map(q=>q.c?new T.Color(q.c):null),sand=new T.Color(th.sand);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,x=-sp+i*c,z=-sp+j*c,y=H[k];pos[k*3]=x;pos[k*3+1]=y;pos[k*3+2]=z;
    const nz=noise2(x,z);tmp.copy(cA).lerp(cB,(nz+1.5)/3);if(nz>.6)tmp.lerp(cMoss,.5);
    const sl=(Math.abs(H[j*n+Math.min(n-1,i+1)]-H[j*n+Math.max(0,i-1)])+Math.abs(H[Math.min(n-1,j+1)*n+i]-H[Math.max(0,j-1)*n+i]))/(2*c);
    const pi=TER.p[k];if(pi&&pc[pi])tmp.lerp(pc[pi],.85);
    if(sl>.45)tmp.lerp(rock,Math.min(.85,(sl-.45)*1.4));if(y>9)tmp.lerp(th===THEMES.ember?rock:new T.Color(0xeef2f6),Math.min(.7,(y-9)*.06));
    if(y<WATER_Y-.05)tmp.lerp(sand,.6);
    const d=Math.hypot(x,z);if(d>AR+30)tmp.multiplyScalar(Math.max(.55,1-(d-AR-30)*.012));
    col[k*3]=tmp.r;col[k*3+1]=tmp.g;col[k*3+2]=tmp.b}
  let q=0;for(let j=0;j<n-1;j++)for(let i=0;i<n-1;i++){const a=j*n+i,b=a+n;idx[q++]=a;idx[q++]=b;idx[q++]=a+1;idx[q++]=a+1;idx[q++]=b;idx[q++]=b+1}
  const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('color',new T.BufferAttribute(col,3));g.setIndex(new T.BufferAttribute(idx,1));g.computeVertexNormals();
  const land=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,roughness:.95}));land.receiveShadow=true;G.add(land);W3.island=land;
  // boulders and stones scattered over the hills past the edge, so the high ground looks lived-in
  const bg=new T.DodecahedronGeometry(1,1),bm=new T.InstancedMesh(bg,mat('stone',th===THEMES.frost?0x9aa4ae:th===THEMES.ember?0x3e3430:0x857d70),140),dm=new T.Object3D();let bn=0;
  for(let i=0;i<400&&bn<140;i++){const a=r()*6.283,d=AR-1+r()*44,x=Math.cos(a)*d,z=Math.sin(a)*d;if(d<AR+1&&r()<.6)continue;const s=.5+r()*(d>AR+8?2.6:1.1);
    dm.position.set(x,groundY(x,z)-s*.35,z);dm.rotation.set(r()*3,r()*3,r()*3);dm.scale.set(s*(.8+r()*.5),s*(.55+r()*.4),s*(.8+r()*.5));dm.updateMatrix();bm.setMatrixAt(bn++,dm.matrix)}
  bm.count=bn;bm.castShadow=true;bm.receiveShadow=true;G.add(bm);
}
const std=(c,o)=>new T.MeshStandardMaterial(Object.assign({color:c,roughness:.8,flatShading:true},o||{}));
function shadowAll(g){g.traverse(o=>{if(o.isMesh)o.castShadow=true});return g}
let handPulse=0;
function makeHands(){
  const g=new T.Group(),own=(k,c,o)=>mat(k,c,Object.assign({},o||{},{shared:false})),skin=own('skin',0xf0cfae),robe=own('cloth',0x3b5bd9,{rep:[2,1]}),trim=own('metal',0xe0a94a,{rough:.4}),wood=own('wood',0x8a5a33,{rep:[1,8]});
  const add=(geo,m,x,y,z)=>{const o=new T.Mesh(geo,m);if(x!==undefined)o.position.set(x,y,z);g.add(o);return o};
  // right arm: sleeve, cuff and a hand wrapped round the staff
  add(varTube([[.42,-.62,-.26],[.35,-.46,-.44],[.305,-.375,-.565]],t=>.09-.025*t,10,14),robe);
  const cuff=add(new T.TorusGeometry(.064,.013,8,22),trim,.305,-.375,-.565);cuff.lookAt(.37,-.5,-.36);
  const palm=add(new T.SphereGeometry(.04,16,12),skin,.296,-.335,-.612);palm.scale.set(.85,1.15,.8);
  for(let f=0;f<4;f++){const y=-.312-f*.017;add(varTube([[.312,y,-.606],[.326,y-.003,-.632],[.309,y-.005,-.655],[.288,y-.004,-.644]],.0082,8,6),skin)}
  add(varTube([[.28,-.33,-.6],[.272,-.312,-.628],[.283,-.305,-.648]],t=>.01-.002*t,6,6),skin);
  const sp=[];for(let i=0;i<=10;i++){const f=i/10;sp.push([.27+.04*f+Math.sin(f*9)*.004,-.56+.48*f,-.58-.14*f+Math.cos(f*8)*.004])}
  add(varTube(sp,t=>.0135-.003*t,40,8),wood);
  for(const y of[-.44,-.2])add(new T.TorusGeometry(.016,.004,6,14),trim,.27+.04*((y+.56)/.48),y,-.58-.14*((y+.56)/.48)).rotation.x=Math.PI/2+.3;
  const op=[.31,-.03,-.735];for(let k=0;k<4;k++){const a=k/4*6.283+.4;add(varTube([[.31,-.085,-.72],[.31+Math.cos(a)*.03,-.055,-.735+Math.sin(a)*.03],[.31+Math.cos(a)*.022,-.012,-.735+Math.sin(a)*.022]],t=>.0055-.003*t,8,5),wood)}
  const orb=add(new T.SphereGeometry(.034,18,14),new T.MeshBasicMaterial({color:0xc3a6ff}),...op);
  const orbHalo=add(new T.SphereGeometry(.055,16,12),new T.MeshBasicMaterial({color:0xc3a6ff,transparent:true,opacity:.3,depthWrite:false}),...op);
  const light=new T.PointLight(0xc3a6ff,.7,1.5);light.position.set(...op);g.add(light);
  // left arm holding the spellbook
  add(varTube([[-.44,-.64,-.26],[-.37,-.5,-.42],[-.31,-.42,-.53]],t=>.09-.025*t,10,14),robe);
  const cuffL=add(new T.TorusGeometry(.064,.013,8,22),trim,-.31,-.42,-.53);cuffL.lookAt(-.38,-.55,-.34);
  const pl=add(new T.SphereGeometry(.04,16,12),skin,-.29,-.39,-.57);pl.scale.set(1.1,.8,1);
  const book=makeSpellbook();g.add(book.g);
  g.traverse(o=>{if(o.isMesh&&o.material&&!o.material.userData.own){o.material=o.material.clone();o.material.userData.own=1}});
  g.userData={orb,orbHalo,light,robe,book};return g;
}
function makeWizard(){
  const g=buildWizardFigure(),u=g.userData;
  const bk=makeSpellbook();bk.g.scale.setScalar(2.4);bk.g.position.set(-.78,1.0,.3);bk.g.rotation.set(-1.15,.25,.1);g.add(bk.g);u.bk=bk;
  const bubble=document.createElement('div');bubble.className='say';bubble.hidden=true;$('labels').appendChild(bubble);u.bubble=bubble;
  const keep=new Set([u.robeM,u.hatM]);const cl=new Map();
  g.traverse(o=>{if(o.isMesh&&o.material){if(!keep.has(o.material)){if(!cl.has(o.material))cl.set(o.material,o.material.clone());o.material=cl.get(o.material)}o.castShadow=true}});
  return g;
}
function setHat(u,style){if(u.hs===style)return;u.hs=style;buildHat(u,style);u.hatG.traverse(o=>{if(o.isMesh)o.castShadow=true})}
// each kind of model is built once, then copied; copies share shapes but get their own colour materials
const TPL={};
function shareGeo(g){g.traverse(o=>{if(o.geometry)o.geometry.userData.shared=1});return g}
function monTemplate(k){let t=TPL['mon_'+k];if(t)return t;const d=MON[k],eyeM=new T.MeshStandardMaterial({color:k==='wisp'?0x2a145a:0xffe14d,emissive:k==='wisp'?0x000000:0xffc21a,emissiveIntensity:k==='wisp'?0:1.2,roughness:.3});
  const o=buildMonster(k,d.col,eyeM);t=TPL['mon_'+k]={g:shareGeo(mergeGroup(o.g)),m:o.m,eyeM};return t}
function tplGroup(key,make){let t=TPL[key];if(!t)t=TPL[key]=shareGeo(mergeGroup(make()));return t.clone()}
function makeMon(m){
  const d=MON[m.k],t=monTemplate(m.k),g=t.g.clone(),mm=t.m.clone(),eyeM=t.eyeM.clone();
  g.traverse(o=>{if(o.material===t.m)o.material=mm;else if(o.material===t.eyeM)o.material=eyeM});
  g.userData={mat:mm,eyeM};scene.add(g);
  const bar=document.createElement('div');bar.className='hpb'+(d.boss?' boss':'');bar.innerHTML='<i></i>';$('labels').appendChild(bar);m.bar=bar;
  return g;
}
function makePet(q){
  if(q.A.custom){const g=tplGroup('des_'+JSON.stringify(q.A.custom.parts),()=>meshFromParts(q.A.custom.parts));if(q.A.flier)g.position.y=1;scene.add(g);return g}
  const g=tplGroup('pet_'+q.k,()=>buildAnimal(q.k,q.A));scene.add(g);return g;
}
function makeBuild(b){
  if(b.k==='custom'){const g=tplGroup('des_'+JSON.stringify(b.design.parts),()=>meshFromParts(b.design.parts));g.position.set(b.x,0,b.z);g.rotation.y=b.rot||0;scene.add(g);return g}
  const g=b.k==='hedge'?mergeGroup(buildStructure(b.k,b.r)):tplGroup('bld_'+b.k,()=>buildStructure(b.k,b.r));g.position.set(b.x,0,b.z);scene.add(g);return g;
}
const orbGeo=()=>new T.SphereGeometry(.28,12,10);
// a bright core with a soft halo, for bolts and orbs
function glowOrb(col,r){const g=new T.Group();const core=new T.Mesh(new T.SphereGeometry(r*.55,12,10),new T.MeshBasicMaterial({color:0xffffff}));const halo=new T.Mesh(new T.SphereGeometry(r*1.3,14,12),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));g.add(core,halo);g.userData.halo=halo;scene.add(g);return g}
function dropMesh(o){if(o.mesh&&scene){scene.remove(o.mesh);o.mesh.traverse(c=>{if(c.geometry&&!c.geometry.userData.shared)c.geometry.dispose()})}o.mesh=null;if(o.bar){o.bar.remove();o.bar=null}}
function clearScene(){if(typeof dropSolids==='function')dropSolids();if(typeof dropModes==='function')dropModes();for(const k of['mons','pets','shots','orbs','runes','builds','rains','fxs','objs','portals','allies'])for(const o of st[k]||[])dropMesh(o);$('labels').querySelectorAll('.num').forEach(n=>n.remove());nums.length=0}
function fxRing(x,z,r,col){netFx('r',x,z,r,col);if(!R3)return;FX.ring(x,z,r,col,.45);const y=groundY(x,z);for(let i=0;i<Math.min(28,r*5);i++){const a=i/(r*5)*6.283;fxP({x:x+Math.cos(a)*r*.3,y:y+.3,z:z+Math.sin(a)*r*.3,vx:Math.cos(a)*r*2.2,vy:.5,vz:Math.sin(a)*r*2.2,life:.4,s0:.35,s1:.05,c0:0xffffff,c1:col,drag:3})}}
function fxArc(x,z,dir,r,half,col){netFx('a',x,z,dir,r,half,col);if(!R3)return;const el=elemOfCol(col),E=ELEM[el],y=groundY(x,z)+1.2;for(let i=0;i<40;i++){const a=dir+(Math.random()*2-1)*half,sp=r*(1.4+Math.random()*1.4);fxP({x,y,z,vx:Math.cos(a)*sp,vy:(Math.random()-.5)*2,vz:Math.sin(a)*sp,life:.45,s0:.5,s1:.1,c0:E.a,c1:E.b,drag:2.5})}FX.light(x+Math.cos(dir)*2,y,z+Math.sin(dir)*2,E.b,2,.3,r+4);const m=new T.Mesh(new T.CircleGeometry(r,32,-half,half*2),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.rotation.z=-dir;m.position.set(x,groundY(x,z)+.1,z);scene.add(m);st.fxs.push({mesh:m,t:.35,T:.35})}
function fxBoom(x,z,r){netFx('b',x,z,r);if(typeof solidsBlast==='function'&&!(typeof NET!=='undefined'&&NET.replaying))solidsBlast(x,z,r,45);if(!R3)return;const y=groundY(x,z);const m=new T.Mesh(new T.SphereGeometry(r,24,16),new T.MeshBasicMaterial({color:0xffb45c,transparent:true,opacity:.55,depthWrite:false,blending:T.AdditiveBlending}));m.position.set(x,y+.5,z);scene.add(m);st.fxs.push({mesh:m,t:.35,T:.35,grow:1});FX.explode(x,y+.4,z,r,'fire')}
function fxBoomSmall(x,z,r,col){netFx('s',x,z,r,col);if(typeof solidsBlast==='function'&&!(typeof NET!=='undefined'&&NET.replaying))solidsBlast(x,z,r*.6,15);if(!R3)return;const el=elemOfCol(col);FX.impact(x,groundY(x,z)+.4,z,el,Math.max(.8,r*.45));if(el==='fire')FX.shake(.08)}
function fxZap(x1,z1,x2,z2,h){fxLightning(x1,groundY(x1,z1)+(h||1.2),z1,x2,groundY(x2,z2)+1.1,z2,0xfff36b,.8)}
function fxLightning(x1,y1,z1,x2,y2,z2,col,w){netFx('l',x1,y1,z1,x2,y2,z2,col,w);if(!R3)return;FX.lightning(x1,y1,z1,x2,y2,z2,col,w)}
function fxShake(a){if(R3)FX.shake(a)}
function burst3(x,y,z,col,n){if(n>=6)netFx('p',x,y,z,col,n);if(!R3)return;FX.burst(x,y,z,col,n)}
function screenFlash(){if(R3)FX.light(st.p.x,2,st.p.z,0xffffff,4,.3,20);const f=$('flash');f.style.transition='none';f.style.opacity=.9;requestAnimationFrame(()=>{f.style.transition='opacity .6s';f.style.opacity=0})}
const nums=[];
function num(x,y,z,t,c){const d=document.createElement('div');d.className='num';d.textContent=t;d.style.color=c;$('labels').appendChild(d);nums.push({x,y,z,el:d,life:1});if(nums.length>60){const o=nums.shift();o.el.remove()}}
let bannerT=0;function banner(t){$('banner').textContent=t;$('banner').style.opacity=1;bannerT=2.4}
const V=T?new T.Vector3():null,camTo=T?new T.Vector3():null;
function toScreen(x,y,z){const cv=$('cv');V.set(x,y,z).project(camera);return{x:(V.x+1)/2*cv.clientWidth,y:(1-V.y)/2*cv.clientHeight,vis:V.z<1}}
const live=new Set();
function sweep(){const now=new Set();for(const k of['mons','pets','shots','orbs','runes','builds','rains','objs','portals','allies'])for(const o of st[k])now.add(o);for(const o of live)if(!now.has(o))dropMesh(o);live.clear();for(const o of now)live.add(o)}
function render(dt){
  const p=st.p,u=hands.userData,w=wiz.userData;
  const gy=groundY(p.x,p.z),bob=p.moving&&p.y<=0?Math.sin(st.t*10)*.04:0,eye=(p.morphT>0?.5:1.6*p.size)+p.y+bob+gy;
  const fx=Math.cos(yaw)*Math.cos(pitch),fy=Math.sin(pitch),fz=Math.sin(yaw)*Math.cos(pitch);
  if(typeof makerCam==='function'&&makerCam(dt)){}
  else if(demo){demoAng+=dt*.06;const R2=15;camera.position.set(Math.cos(demoAng)*R2,5.2+groundY(Math.cos(demoAng)*R2,Math.sin(demoAng)*R2),Math.sin(demoAng)*R2);camTo.set(p.x*.4,1.4+gy,p.z*.4);camera.lookAt(camTo)}
  else if(p.dead&&typeof spectateCam==='function'&&spectateCam(dt)){}
  else if(camMode==='third'){
    const back=5.5*Math.max(.8,p.size);camera.position.set(p.x-Math.cos(yaw)*back,eye+1.4-fy*2,p.z-Math.sin(yaw)*back);
    camTo.set(p.x+fx*6,eye+fy*6,p.z+fz*6);camera.lookAt(camTo);
  }else{camera.position.set(p.x,eye,p.z);camTo.set(p.x+fx,eye+fy,p.z+fz);camera.lookAt(camTo)}
  const spect=p.dead||(typeof makerOn!=='undefined'&&makerOn);hands.visible=camMode!=='third'&&!demo&&!spect&&!(p.morphT>0);wiz.visible=(camMode==='third'||demo)&&!spect;
  // first-person hands take the costume colours
  u.orb.material.color.setHex(lastCol);u.orbHalo.material.color.setHex(lastCol);u.light.color.setHex(lastCol);u.robe.color.set(p.robe);
  staffLight.color.setHex(lastCol);staffLight.position.set(camera.position.x+Math.cos(yaw+.5)*.6,camera.position.y-.1,camera.position.z+Math.sin(yaw+.5)*.6);staffLight.intensity=camMode==='third'?0:.45;
  sbookAnimate(dt);const bk=u.book;bookTick(bk,dt);const bo=bk.open;bk.g.position.set(-.46+bo*.3,-.33+bo*.14,-.6-bo*.1);bk.g.rotation.set(-.95+bo*.7,.55-bo*.45,.25-bo*.25);bk.g.scale.setScalar(1-bo*.12);bookTick(w.bk,dt);const wo=w.bk.open;w.bk.g.position.set(-.48-wo*.4,.95+wo*.95,.15-wo*.5);w.bk.g.rotation.set(-.2*wo,-Math.PI/2+wo*Math.PI*1.5,0);
  handPulse=Math.max(0,handPulse-dt*4);hands.position.set(0,Math.sin(st.t*2)*.01+bob*.3,-handPulse*.12);hands.rotation.x=handPulse*.25;hands.rotation.y=0;hands.rotation.z=0;if(typeof throwPose==='function')throwPose(hands,dt);
  u.orb.scale.setScalar(1+handPulse*.8);u.orbHalo.scale.setScalar(1+Math.sin(st.t*4)*.15+handPulse);
  const inv=p.invisT>0;hands.traverse(o=>{if(o.material&&o.isMesh){o.material.transparent=true;o.material.opacity=inv?.3:(o===u.orbHalo?.3:1)}});
  // third-person wizard
  wiz.position.set(p.x,p.y+gy,p.z);wiz.rotation.y=Math.PI/2-yaw;wiz.scale.setScalar(p.size);if(typeof morphShow==='function')morphShow(wiz,p,p.x,p.y+gy,p.z,yaw);
  w.robeM.color.set(p.hurtT>0?'#ff8a8a':p.robe);w.hatM.color.set(p.hat);setHat(w,p.hs);w.orb.material.color.setHex(lastCol);
  wiz.traverse(o=>{if(o.material&&o.isMesh){o.material.transparent=inv;o.material.opacity=inv?.3:1}});
  // speech bubble
  if(p.sayT>0&&p.say){const s=toScreen(p.x,p.y+2.6*p.size,p.z);const b=w.bubble;b.hidden=false;b.textContent=p.say;
    if(camMode==='third'&&s.vis){b.classList.remove('fp');b.style.left=s.x+'px';b.style.top=s.y+'px'}else{b.classList.add('fp');b.style.left='';b.style.top=''}}
  else w.bubble.hidden=true;
  // glow
  glowLight.intensity=p.glowT>0?2.2:0;glowLight.color.set(p.glow);glowLight.position.set(p.x,p.y+1.4+gy,p.z);
  $('tint').style.background=p.blindT>0?'radial-gradient(circle,#0000 10%,#000e 55%)':p.bubbleT>0?'radial-gradient(circle,#3aa8ff22 40%,#3aa8ff77)':p.frozenT>0?'radial-gradient(circle,#0000 40%,#bff4ff66)':p.dead?'#0006':'none';
  $('tint').style.boxShadow=p.morphT>0?'inset 0 0 90px 30px #4dff3a77':p.stunT>0?'inset 0 0 70px 20px #fff36b66':p.burnT>0?'inset 0 0 70px 20px #ff5a1a66':p.poisonT>0?'inset 0 0 70px 20px #4dff3a55':p.wetT>0&&!p.shield?'inset 0 0 50px 10px #3aa8ff44':p.shield>0?'inset 0 0 60px 20px #8fe3ff88':p.hurtT>0?'inset 0 0 80px 30px #ff3b3b99':p.glowT>0?`inset 0 0 70px 10px ${p.glow}55`:p.levT>0?'inset 0 -40px 80px -20px #c3e6ff66':'none';
  // water waves
  if(water){const a=water.geometry.attributes.position,arr=a.array,t=st.t;for(let i=0;i<arr.length;i+=3){const x=waterBase[i],z=waterBase[i+2];arr[i+1]=Math.sin(x*.18+t*1.3)*.08+Math.cos(z*.21+t*1.1)*.08}a.needsUpdate=true;if((st.t*10|0)%3===0)water.geometry.computeVertexNormals()}
  for(const m of st.mons){if(MON[m.k].wizard){renderActor(m,dt);continue}if(!m.mesh)m.mesh=makeMon(m);const g=m.mesh;const mg=groundY(m.x,m.z);g.position.set(m.x,mg+(m.k==='wisp'?Math.sin(st.t*3+m.x)*.3:0)+(m.bubbleT>0?1.6:0),m.z);
    g.rotation.y=Math.PI/2-(m.confT>0?st.t*3:ang(m,p));if(typeof morphShow==='function')morphShow(g,m,m.x,mg,m.z,ang(m,p));
    const ud=g.userData;const e=m.frozenT>0?0x5ad7ff:m.burnT>0?0xff5a1a:m.poisonT>0?0x4dff3a:m.slowT>0?0x2a6aff:m.confT>0?0xff4dd2:m.weakT>0?0x777777:(m.k==='wisp'?0x7a4cff:0);
    ud.mat.emissive.setHex(e);ud.mat.emissiveIntensity=e?.6:0;ud.eyeM.emissiveIntensity=m.blindT>0?0:(m.k==='wisp'?0:1.2);
    if(m.k==='grub')g.scale.set(1,1+Math.sin(st.t*6+m.x)*.05,1);
    g.rotation.z=m.stunT>0?Math.sin(st.t*20)*.05:0;
    const s=toScreen(m.x,mg+m.r*2+(m.k==='elder'?4.2:m.k==='brute'?2.6:m.k==='wisp'?1.6:.9),m.z);m.bar.style.left=s.x+'px';m.bar.style.top=s.y+'px';m.bar.style.display=s.vis?'':'none';m.bar.firstChild.style.width=Math.max(0,m.hp/m.max*100)+'%'}
  for(const q of st.pets){if(q.A.wizard){renderDecoy(q,dt);continue}if(!q.mesh)q.mesh=makePet(q);q.mesh.position.x=q.x;q.mesh.position.z=q.z;const qg=groundY(q.x,q.z);q.mesh.position.y=qg;
    if(q.k==='bee'||q.k==='owl'||q.A.flier)q.mesh.position.y=qg+(q.A.flier?1.2:1)+Math.sin(st.t*8+q.x)*.2;else if(q.A.custom)q.mesh.position.y=qg+Math.abs(Math.sin(st.t*8+q.x))*.08;
    q.mesh.rotation.y=Math.PI/2-(q.face||0)}
  for(const s of st.shots){if(!s.mesh)s.mesh=s.design&&typeof designProjMesh==='function'?designProjMesh(s.design):projMesh(s.col,.34);s.mesh.position.set(s.x,s.y,s.z);if(s.design)spinDesign(s,dt);else animProj(s.mesh,s.fa??s.a,dt,s.vy);if(s.trail!=='')FX.trail(s.x,s.y,s.z,s.trail||elemOfCol(s.col),s.design?.8:1.15);if(elemOfCol(s.col)==='fire'&&!s.design&&Math.random()<.5)FX.trail(s.x,s.y,s.z,'fire',.6)}
  for(const r of st.rains){if(!r.mesh)r.mesh=glowOrb(r.col,.5);r.mesh.position.set(r.x,r.y+groundY(r.x,r.z),r.z);FX.trail(r.x,r.y+groundY(r.x,r.z)+.4,r.z,elemOfCol(r.col),1.6)}
  for(const o of st.orbs){if(!o.mesh)o.mesh=projMesh(o.col||0xb48cff,.27);animProj(o.mesh,o.a,dt,o.vy);o.mesh.position.set(o.x,o.y??groundY(o.x,o.z)+1.4,o.z);FX.trail(o.x,o.y??groundY(o.x,o.z)+1.4,o.z,elemOfCol(o.col||0xb48cff),.7)}
  for(const r of st.runes){if(!r.mesh){r.mesh=new T.Mesh(new T.RingGeometry(.6,.9,5),new T.MeshBasicMaterial({color:r.col,side:T.DoubleSide,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));r.mesh.rotation.x=-Math.PI/2;scene.add(r.mesh)}r.mesh.position.set(r.x,groundY(r.x,r.z)+.06,r.z);r.mesh.rotation.z=st.t}
  for(const b of st.builds){if(!b.mesh)b.mesh=makeBuild(b);b.mesh.position.y=groundY(b.x,b.z);b.mesh.scale.y=Math.max(.01,Math.min(1,b.t*2))}
  if(typeof renderSolids==='function')renderSolids(dt);if(typeof renderModes==='function')renderModes(dt);
  if(typeof renderObjs==='function')renderObjs(dt);if(typeof renderAllies==='function')renderAllies(dt);if(typeof netRender==='function')netRender(dt);
  sweep();
  for(const f of st.fxs){f.t-=dt;const k=Math.max(0,f.t/f.T);f.mesh.material.opacity=k*.8;if(f.grow)f.mesh.scale.setScalar(1.1-k*.4)}
  st.fxs=st.fxs.filter(f=>f.t>0||(dropMesh(f),false));
  const pos=partSys.geometry.attributes.position,colA=partSys.geometry.attributes.color;let n=0;
  for(let i=parts.length-1;i>=0;i--){const q=parts[i];q.life-=dt;if(q.life<=0){parts.splice(i,1);continue}
    if(q.fly!==undefined){q.fly+=dt;q.x+=Math.sin(q.fly*.7)*dt;q.y=1+Math.sin(q.fly)*1.2+1.5}else{q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=9*dt;if(q.y<.05){q.y=.05;q.vy*=-.3}}}
  for(const q of parts){if(n>=MAXP)break;pos.setXYZ(n,q.x,q.y,q.z);colA.setXYZ(n,q.c.r,q.c.g,q.c.b);n++}
  pos.needsUpdate=true;colA.needsUpdate=true;partSys.geometry.setDrawRange(0,n);
  for(let i=nums.length-1;i>=0;i--){const q=nums[i];q.life-=dt;q.y+=dt*1.2;if(q.life<=0){q.el.remove();nums.splice(i,1);continue}const s=toScreen(q.x,q.y,q.z);q.el.style.left=s.x+'px';q.el.style.top=s.y+'px';q.el.style.opacity=Math.min(1,q.life*2)}
  FX.update(dt,camera);if(FX.shakeA>0&&!demo){camera.position.x+=FX.shakeX;camera.position.y+=FX.shakeY}
  renderer.clear();renderer.render(scene,camera);
  if(hands.visible){fpRig.position.copy(camera.position);fpRig.quaternion.copy(camera.quaternion);renderer.clearDepth();renderer.render(fpScene,camera)}
}
function resize(){if(!renderer)return;const cv=$('cv'),w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}
