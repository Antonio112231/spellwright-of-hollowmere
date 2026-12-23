// Spellwright of Hollowmere: team battles. Your team against another, in rounds, against rival wizards and friends.
const TEAMS=[{n:'Gold',c:'#f0c97a',hex:0xf0c97a},{n:'Violet',c:'#b48cff',hex:0xb48cff}];
const BOT_NAMES=['Ashwick','Morrow','Bramble','Quill','Fen','Thistle','Corvin','Sable','Wren','Juniper','Rook','Hazel'];
const ROUND_WIN=3;
let A=null; // the match, or null outside team battles
function arenaOn(){return!!(A&&level&&level.kind==='arena')}
function arenaFighting(){return arenaOn()&&A.phase==='fight'}
function arenaFrozen(){return arenaOn()&&(A.phase==='count'||A.phase==='over')}
// ---------- built-in arenas, with sculpted land ----------
const arenaStarts=(d)=>({start:{x:-d,z:0},start2:{x:d,z:0}});
const ARENAS=()=>[
 mapOf({name:'Mirror Isle',theme:'marsh',arena:true,...arenaStarts(22),
  ter:shapeTerrain((x,z)=>{const c=Math.hypot(x,z),pond=Math.min(Math.hypot(x,z-14),Math.hypot(x,z+14));let h=Math.max(0,3.2-c*.28);if(pond<6)h-=2.4*(1-pond/6);if(Math.abs(x)>17)h+=.8*Math.min(1,(Math.abs(x)-17)/3);return{h,p:pond<7?2:c<5?1:Math.abs(z)<2.2&&Math.abs(x)>6?4:0}}),
  props:[...ringProps('stone',6,8,.3,1.1),{t:'wall',x:-11,z:-6,s:1.2,r:.5},{t:'wall',x:-11,z:6,s:1.2,r:-.5},{t:'wall',x:11,z:-6,s:1.2,r:-.5},{t:'wall',x:11,z:6,s:1.2,r:.5},...scatter('rock',10,24,AR-3,201,.6,1.4),...scatter('mush',20,6,AR-2,203),...ringProps('lantern',8,AR-2.5,.2),{t:'rock',x:-3,z:-18,s:1.3,r:0},{t:'rock',x:3,z:18,s:1.3,r:0}]}),
 mapOf({name:'Twin Ruins',theme:'autumn',arena:true,...arenaStarts(24),
  ter:shapeTerrain((x,z)=>{const ax=Math.abs(x);let h=ax>18?2.2:ax>14?2.2*(ax-14)/4:0;h+=Math.sin(z*.25)*.4*(ax<12?1:0);return{h,p:ax>18?1:ax<3?4:0}}),
  props:[{t:'wall',x:-6,z:-8,s:1.4,r:0},{t:'wall',x:6,z:8,s:1.4,r:0},{t:'wall',x:-6,z:8,s:1.2,r:Math.PI/2},{t:'wall',x:6,z:-8,s:1.2,r:Math.PI/2},{t:'wall',x:0,z:0,s:1.5,r:Math.PI/2},
   ...ringProps('stone',4,14,.8,1.2),...scatter('oak',8,26,AR-3,211,.9,1.3),...scatter('rock',8,10,AR-4,213,.6,1.3),...scatter('bush',22,4,AR-2,217)]}),
 mapOf({name:'Frost Ring',theme:'frost',arena:true,...arenaStarts(20),
  ter:shapeTerrain((x,z)=>{const c=Math.hypot(x,z);const ridge=Math.max(0,1-Math.abs(c-13)/3)*2.6;const gap=Math.abs(z)<3?.15:1;return{h:ridge*gap-(c<5?1.6*(1-c/5):0),p:c<5?2:ridge>1?3:0}}),
  props:[...scatter('crystal',10,6,AR-4,221),...ringProps('stone',8,13,.4,1),...scatter('pine',10,22,AR-3,223,.9,1.4),...scatter('rock',8,17,AR-3,227,.6,1.4)]}),
 mapOf({name:'Ember Crater',theme:'ember',arena:true,...arenaStarts(23),
  ter:shapeTerrain((x,z)=>{const c=Math.hypot(x,z);let h=c<10?-1.5*(1-c/10):c>16?1.6*Math.min(1,(c-16)/6):0;return{h,p:c<10?6:c<12?1:0}}),
  props:[...ringProps('crystal',6,6,.5),...scatter('rock',22,12,AR-3,231,.7,1.9),...ringProps('stone',6,15,0,1.2)]}),
];
function arenaByName(n){return ARENAS().find(m=>m.name===n)||ARENAS()[0]}
function randomLook(i){const ks=Object.keys(COSTUMES),c=COSTUMES[ks[i%ks.length]];return{robe:c.robe,hat:c.hat,hs:c.hs,orb:c.orb}}
function myLook(){const p=st&&st.p;return p?{robe:p.robe,hat:p.hat,hs:p.hs,orb:p.orb}:{robe:'#3b5bd9',hat:'#24307a',hs:'pointy',orb:'#c3a6ff'}}
// a match against bots on this computer
function offlineArena(map,size,myTeam){
  size=Math.max(1,Math.min(4,size||3));const roster=[{id:'me',name:(typeof NET!=='undefined'&&NET.me&&NET.me.name)||'You',team:myTeam||0,me:true}];let b=0;
  for(const t of[0,1])for(let i=0;i<size-(t===(myTeam||0)?1:0);i++)roster.push({id:'bot'+b,name:BOT_NAMES[b%BOT_NAMES.length],team:t,bot:true,look:randomLook(b+3)}),b++;
  return{kind:'arena',name:map.name,map,roster,online:false,host:true,size};
}
function newActor(r){return{k:'rival',id:r.id,name:r.name,team:r.team,bot:!!r.bot,remote:r.remote??(!r.bot&&!r.me),look:r.look||randomLook(1),x:0,z:0,y:0,r:.5,hp:100,max:100,shield:0,face:0,
  slowT:0,blindT:0,stunT:0,burnT:0,poisonT:0,weakT:0,confT:0,frozenT:0,bubbleT:0,morphT:0,morph:'',wetT:0,invisT:0,cd:1,mesh:null,bar:null,keep:true,dead:false,sp:6,wx:0,wz:0,strafe:1,strafeT:0}}
function arenaSetup(){
  A=null;if(!level||level.kind!=='arena')return;
  const myR=level.roster.find(r=>r.me);st.p.team=myR?myR.team:0;st.p.name=myR?myR.name:'You';
  A={round:0,score:[0,0],phase:'wait',t:2,host:!!level.host,kills:{},feed:[],over:false};
  for(const r of level.roster){if(r.me)continue;const a=newActor(r);(r.team===st.p.team?st.allies:st.mons).push(a)}
  st.state=level.online?'play':'menu';paused=!level.online;
}
function teamSlot(id){const r=level.roster.find(x=>x.id===id),L=level.roster.filter(x=>x.team===r.team);return{team:r.team,i:L.indexOf(r),n:L.length}}
function spawnSpot(team,i,n){const s=team===0?level.map.start:(level.map.start2||{x:-level.map.start.x,z:-level.map.start.z});const face=Math.atan2(-s.z,-s.x),side=face+Math.PI/2,off=(i-(n-1)/2)*2.6;
  const o={x:s.x+Math.cos(side)*off,z:s.z+Math.sin(side)*off,r:.5};clampA(o);return{x:o.x,z:o.z,face}}
function resetMe(){const p=st.p,R=level.map.rules,sl=teamSlot(level.roster.find(r=>r.me).id),sp=spawnSpot(sl.team,sl.i,sl.n);
  Object.assign(p,{x:sp.x,z:sp.z,y:0,vy:0,hp:R.hp,max:R.hp,mana:R.mana,mmax:R.mana,shield:0,dead:false,stunT:0,slowT:0,frozenT:0,burnT:0,poisonT:0,blindT:0,confT:0,weakT:0,bubbleT:0,morphT:0,morph:'',wetT:0,invisT:0,levT:0,speedT:0,regenT:0,boost:0,boostT:0,stealT:0});
  yaw=sp.face;pitch=-.08;st.baseMax=R.hp}
function clearRound(){for(const k of['shots','orbs','runes','rains','objs','portals','pets','builds'])for(const o of st[k])dropMesh(o);
  st.shots=[];st.orbs=[];st.runes=[];st.rains=[];st.objs=[];st.portals=[];st.pets=[];st.builds=[];st.wards=[];st.pwards=[];st.threads=[]}
function startRound(n){
  A.round=n;A.phase='count';A.t=3;clearRound();resetMe();
  for(const a of[...st.mons,...st.allies]){if(a.remote){a.dead=false;continue}const sl=teamSlot(a.id),sp=spawnSpot(sl.team,sl.i,sl.n);Object.assign(a,{x:sp.x,z:sp.z,face:sp.face,hp:100,max:100,dead:false,shield:0,cd:1.5+Math.random(),stunT:0,slowT:0,frozenT:0,burnT:0,poisonT:0,bubbleT:0,morphT:0,wetT:0,invisT:0,confT:0,blindT:0})}
  banner(`Round ${n}`);
}
function aliveTeam(t){let n=0;if(st.p.team===t&&!st.p.dead)n++;for(const a of[...st.mons,...st.allies])if(a.team===t&&a.hp>0&&!a.dead)n++;return n}
function arenaTick(dt){
  if(!arenaOn())return;A.t-=dt;
  if(!A.host){if(A.phase==='count'&&A.t<=0)A.phase='fight';return}
  if(A.phase==='wait'&&A.t<=0){startRound(1);netRound()}
  else if(A.phase==='count'&&A.t<=0){A.phase='fight';banner('Fight!');netRound()}
  else if(A.phase==='fight'){const g=aliveTeam(0),v=aliveTeam(1);if(!g||!v){const w=g?0:v?1:-1;if(w>=0)A.score[w]++;A.phase='end';A.t=3.2;A.lastWin=w;
      const myWin=w===st.p.team;banner(w<0?'Nobody is left standing':`${TEAMS[w].n} wins the round`);if(w>=0)FX.light(st.p.x,3,st.p.z,TEAMS[w].hex,3,.6,30);netRound()}}
  else if(A.phase==='end'&&A.t<=0){if(A.score[0]>=ROUND_WIN||A.score[1]>=ROUND_WIN){A.phase='over';A.t=1e9;netRound();matchOver()}else{startRound(A.round+1);netRound()}}
}
// a round message from the host, for everyone else
function applyRound(m){
  if(!arenaOn())return;const was=A.phase,wasRound=A.round;A.score=m.score;A.round=m.round;A.lastWin=m.win;
  if(m.phase==='count'&&(was!=='count'||wasRound!==m.round)){A.phase='count';A.t=m.t;clearRound();resetMe();banner(`Round ${m.round}`)}
  else if(m.phase==='fight'&&was!=='fight'){A.phase='fight';banner('Fight!')}
  else if(m.phase==='end'&&was!=='end'){A.phase='end';banner(m.win<0?'Nobody is left standing':`${TEAMS[m.win].n} wins the round`)}
  else if(m.phase==='over'&&was!=='over'){A.phase='over';matchOver()}
}
function matchOver(){
  const w=A.score[0]>A.score[1]?0:1,mine=w===st.p.team,kills=A.kills.me||0;
  st.state='won';paused=!level.online;
  showOv(mine?'Victory!':'Defeat',`${TEAMS[w].n} won ${Math.max(...A.score)} rounds to ${Math.min(...A.score)}. You knocked out ${kills} wizard${kills===1?'':'s'}.`,level.online?'Back to the party':'Play again');
}
function playerDown(src){
  const p=st.p;if(p.dead)return;p.dead=true;p.hp=0;p.shield=0;banner('You fell. Watch your team.');FX.burst(p.x,groundY(p.x,p.z)+1,p.z,0xc3a6ff,30);
  const by=src&&src.id?src.id:p.lastHitBy&&p.lastHitBy.id;feed(by,'me');if(typeof netNow==='function')netNow();
}
function actorDown(a,by){if(a.dead)return;a.dead=true;a.hp=0;feed(by&&by.id?by.id:by,a.id);if(a.morphMesh){scene.remove(a.morphMesh);a.morphMesh=null}if(a.bubbleMesh){scene.remove(a.bubbleMesh);a.bubbleMesh=null}}
function nameOf(id){if(id==='me')return st.p.name||'You';const a=[...st.mons,...st.allies].find(x=>x.id===id);return a?a.name:(id==='burn'||id==='poison'?'their wounds':'a spell')}
function feed(by,victim,fromNet){if(!A)return;if(!fromNet&&typeof NET!=='undefined'&&NET.live){const mid=x=>x==='me'?NET.me.id:x;NET.out.kf=NET.out.kf||[];NET.out.kf.push([by?mid(by):null,mid(victim)])}if(by)A.kills[by]=(A.kills[by]||0)+1;const t=by?`${nameOf(by)} knocked out ${nameOf(victim)}`:`${nameOf(victim)} fell`;A.feed.unshift({t,life:5});A.feed.length=Math.min(A.feed.length,5)}
// ---------- the rival wizards' minds ----------
const BOT_ELEM=[{col:0xff8a3d,el:'fire',fx:t=>{t.burnT=Math.max(t.burnT||0,2)}},{col:0x8fe3ff,el:'frost',fx:t=>{t.slowT=Math.max(t.slowT||0,1.5)}},{col:0xfff36b,el:'storm',fx:t=>{t.stunT=Math.max(t.stunT||0,.25)}}];
function wizardAI(m,dt,mates,foesIn){
  if(m.dead||m.hp<=0)return;for(const k of['shieldT','invisT'])m[k]=Math.max(0,(m[k]||0)-dt);if(m.shieldT<=0)m.shield=0;
  if(!arenaFighting()){m.face=m.face||0;return}
  if(m.stunT>0||m.frozenT>0||m.bubbleT>0)return;
  const foes=[...foesIn.filter(f=>f&&!f.dead&&f.hp>0&&!(f.invisT>0)),...(st.mons.includes(m)?st.pets.filter(q=>q.A.decoy):[])];
  let tgt=null,bd=1e9;for(const f of foes){const d=Math.hypot(f.x-m.x,f.z-m.z)*(f.A&&f.A.wizard?.8:1);if(d<bd){bd=d;tgt=f}}
  const speed=m.sp*(m.slowT>0?.5:1)*(m.morphT>0?.4:1);
  m.strafeT-=dt;if(m.strafeT<=0){m.strafeT=1.2+Math.random()*2;m.strafe=Math.random()<.5?-1:1}
  if(!tgt){const d=Math.hypot(m.x,m.z);if(d>4)move(m,Math.atan2(-m.z,-m.x),speed*.6,dt);clampA(m);return}
  const d=Math.hypot(tgt.x-m.x,tgt.z-m.z),a=Math.atan2(tgt.z-m.z,tgt.x-m.x);m.face=a;
  if(m.morphT>0){move(m,a+Math.PI,speed,dt);clampA(m);return}
  let mv=a+m.strafe*Math.PI/2;if(d>15)mv=a+m.strafe*.4;else if(d<8)mv=a+Math.PI-m.strafe*.5;
  const ox=m.x,oz=m.z;move(m,mv,speed,dt);clampA(m);for(const b of st.blockers)push(m,b);objBlock(m);m.vx=(m.x-ox)/Math.max(dt,1e-3);m.vz=(m.z-oz)/Math.max(dt,1e-3);
  m.cd-=dt;m.healCd=(m.healCd||0)-dt;m.shCd=(m.shCd||0)-dt;m.blinkCd=(m.blinkCd||0)-dt;
  if(m.hp<35&&m.healCd<=0){m.healCd=12;m.hp=Math.min(m.max,m.hp+25);FX.pillar(m.x,m.z,0x7dffb0,3);netFx('h',m.x,m.z);return}
  if(m.hp<60&&m.shCd<=0){m.shCd=10;m.shield=20;m.shieldT=6;FX.burst(m.x,groundY(m.x,m.z)+1.2,m.z,0x8fe3ff,16)}
  if(d<4.5&&m.blinkCd<=0){m.blinkCd=7;FX.burst(m.x,groundY(m.x,m.z)+1,m.z,0xc3a6ff,14);const k=a+Math.PI+(Math.random()-.5);m.x+=Math.cos(k)*8;m.z+=Math.sin(k)*8;clampA(m);FX.burst(m.x,groundY(m.x,m.z)+1,m.z,0xc3a6ff,14);return}
  if(m.cd<=0&&d<28){m.cd=1.1+Math.random()*.8;const E=BOT_ELEM[(Math.random()*3)|0],lead=d/22*(.6+Math.random()*.5),vx=(tgt.vx||0),vz=(tgt.vz||0);
    const ax=Math.atan2(tgt.z+vz*lead-m.z,tgt.x+vx*lead-m.x)+(Math.random()-.5)*.12;
    st.orbs.push({x:m.x+Math.cos(ax)*.8,z:m.z+Math.sin(ax)*.8,a:ax,dm:(m.weakT>0?4:8)+Math.round(Math.random()*3),life:1.6,team:m.team,col:E.col,from:m.id,src:m,spd:22,fx:E.fx,mesh:null,nid:netId()});
    FX.light(m.x,groundY(m.x,m.z)+1.6,m.z,E.col,1.5,.15,6)}
}
function alliesTick(dt){
  for(const a of st.allies){if(a.remote||a.hp<=0||a.dead)continue;
    for(const k of['slowT','blindT','stunT','burnT','poisonT','weakT','confT','frozenT','bubbleT','morphT','wetT'])a[k]=Math.max(0,(a[k]||0)-dt);if(a.morphT<=0)a.morph='';
    if(a.burnT>0)actorHurt(a,4*dt,'burn');if(a.poisonT>0)actorHurt(a,2*dt,'poison');
    if(a.hp>0)wizardAI(a,dt,[st.p,...st.allies],st.mons)}
}
// ---------- how other wizards look ----------
function makeActorMesh(look){const g=buildWizardFigure(),u=g.userData;
  const keep=new Set([u.robeM,u.hatM]);const cl=new Map();g.traverse(o=>{if(o.isMesh&&o.material){if(!keep.has(o.material)){if(!cl.has(o.material))cl.set(o.material,o.material.clone());o.material=cl.get(o.material)}o.castShadow=true}});
  u.robeM.color.set(look.robe||'#3b5bd9');u.hatM.color.set(look.hat||'#24307a');setHat(u,look.hs||'pointy');if(u.orb&&u.orb.material)u.orb.material.color.set(look.orb||'#c3a6ff');
  g.traverse(o=>{if(o.isMesh)o.material.transparent=true});scene.add(g);return g}
function actorLabel(a,team){const d=document.createElement('div');d.className='plate'+(team===st.p.team?' mate':' foe');d.innerHTML=`<b></b><span class="hpb2"><i></i><s></s></span>`;$('labels').appendChild(d);return d}
function renderActor(a,dt){
  if(!a.mesh){a.mesh=makeActorMesh(a.look||{});a.bar=actorLabel(a,a.team)}
  const g=a.mesh,dead=a.dead||a.hp<=0,gy=groundY(a.x,a.z);a.rx=a.rx??a.x;a.rz=a.rz??a.z;
  g.visible=!dead;a.bar.style.display=dead?'none':'';if(dead){if(a.morphMesh){scene.remove(a.morphMesh);a.morphMesh=null}return}
  g.position.set(a.x,gy+(a.y||0)+(a.bubbleT>0?1.4:0),a.z);g.rotation.y=Math.PI/2-(a.face||0);g.scale.setScalar(a.size||1);
  const inv=a.invisT>0,op=inv?(a.team===st.p.team?.35:.06):1;g.traverse(o=>{if(o.isMesh)o.material.opacity=op});
  const u=g.userData;u.robeM.color.set(a.hurtT>0?'#ff8a8a':(a.look&&a.look.robe)||'#3b5bd9');
  if(a.look&&u.hs!==(a.look.hs||'pointy'))setHat(u,a.look.hs||'pointy');if(a.look){u.hatM.color.set(a.look.hat||'#24307a')}
  morphShow(g,a,a.x,gy,a.z,a.face||0);
  const s=toScreen(a.x,gy+2.5*(a.size||1)+(a.bubbleT>0?1.4:0),a.z);const vis=s.vis&&!(inv&&a.team!==st.p.team);a.bar.style.display=vis?'':'none';
  if(vis){a.bar.style.left=s.x+'px';a.bar.style.top=s.y+'px';a.bar.firstChild.textContent=a.name;const hb=a.bar.querySelector('i'),sb=a.bar.querySelector('s');hb.style.width=Math.max(0,a.hp/(a.max||100)*100)+'%';sb.style.width=Math.min(100,(a.shield||0)/(a.max||100)*100)+'%'}
  if(a.say&&a.sayT>0){a.sayT-=dt}
}
function renderAllies(dt){for(const a of st.allies)renderActor(a,dt)}
function renderDecoy(q){if(!q.mesh){q.mesh=makeActorMesh(myLook())}const g=q.mesh;g.position.set(q.x,groundY(q.x,q.z),q.z);g.rotation.y=Math.PI/2-(q.face||0);const k=Math.min(1,q.life*2);g.traverse(o=>{if(o.isMesh)o.material.opacity=.9*k})}
// after you fall: watch a teammate who is still fighting
let specAng=0;
function spectateCam(dt){if(!arenaOn())return false;specAng+=dt*.3;const mate=st.allies.find(a=>a.hp>0&&!a.dead);const c=mate||{x:0,z:0};const R=mate?7:26,h=mate?4:16,gy=groundY(c.x,c.z);
  camera.position.set(c.x+Math.cos(specAng)*R,gy+h,c.z+Math.sin(specAng)*R);camTo.set(c.x,gy+1.4,c.z);camera.lookAt(camTo);return true}
// ---------- the score along the top ----------
function arenaHud(){
  if(!arenaOn())return false;const s=A.score;
  $('wavet').innerHTML=`<span style="color:${TEAMS[0].c}">${TEAMS[0].n} ${s[0]}</span> · Round ${Math.max(1,A.round)} · <span style="color:${TEAMS[1].c}">${s[1]} ${TEAMS[1].n}</span>`+(A.phase==='count'?` · ${Math.max(1,Math.ceil(A.t))}`:'')+` · first to ${ROUND_WIN}`;
  const f=$('feed');if(f){A.feed.forEach(x=>x.life-=1/60);A.feed=A.feed.filter(x=>x.life>0);f.innerHTML=A.feed.map(x=>`<div>${esc(x.t)}</div>`).join('')}
  return true;
}
