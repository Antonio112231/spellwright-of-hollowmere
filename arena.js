// Battle of Wands: team battles. Your team against another, in rounds, against rival wizards and friends.
const TEAMS=[{n:'Gold',c:'#f0c97a',hex:0xf0c97a},{n:'Violet',c:'#b48cff',hex:0xb48cff}];
const BOT_NAMES=['Ashwick','Morrow','Bramble','Quill','Fen','Thistle','Corvin','Sable','Wren','Juniper','Rook','Hazel'];
const ROUND_WIN=3;
let A=null; // the match, or null outside team battles
function arenaOn(){return!!(A&&level&&level.kind==='arena')}
function arenaFighting(){return arenaOn()&&A.phase==='fight'}
function respawnMode(){return!!(A&&A.mode!=='elim'&&A.mode!=='explore')}
function arenaFrozen(){return arenaOn()&&(A.phase==='count'||A.phase==='over')}
// ---------- built-in arenas, with sculpted land ----------
// demo: one arena to pick. Lookups still know every arena, so an online match led by a full-game player stays in sync.
const DEMO=true,DEMO_SPELLS=3;
const ARENAS=()=>BIG_ARENAS().slice(0,1);
function arenaByName(n){return BIG_ARENAS().find(m=>m.name===n)||ARENAS()[0]}
function randomLook(i){const ks=Object.keys(COSTUMES),c=COSTUMES[ks[i%ks.length]];return{robe:c.robe,hat:c.hat,hs:c.hs,orb:c.orb}}
function myLook(){const p=st&&st.p;return p?{robe:p.robe,hat:p.hat,hs:p.hs,orb:p.orb}:{robe:'#3b5bd9',hat:'#24307a',hs:'pointy',orb:'#c3a6ff'}}
// a match against bots on this computer
function offlineArena(map,size,myTeam){
  size=Math.max(1,Math.min(4,size||3));const roster=[{id:'me',name:(typeof NET!=='undefined'&&NET.me&&NET.me.name)||'You',team:myTeam||0,me:true}];let b=0;
  for(const t of[0,1])for(let i=0;i<size-(t===(myTeam||0)?1:0);i++)roster.push({id:'bot'+b,name:BOT_NAMES[b%BOT_NAMES.length],team:t,bot:true,look:randomLook(b+3)}),b++;
  return{kind:'arena',name:map.name,map,roster,online:false,host:true,size,mode:arguments[3]||'elim'};
}
function newActor(r){return{k:'rival',id:r.id,name:r.name,team:r.team,bot:!!r.bot,remote:r.remote??(!r.bot&&!r.me),look:r.look||randomLook(1),x:0,z:0,y:0,r:.5,hp:100,max:100,shield:0,face:0,
  slowT:0,blindT:0,stunT:0,burnT:0,poisonT:0,weakT:0,confT:0,frozenT:0,bubbleT:0,morphT:0,morph:'',wetT:0,invisT:0,cd:1,mesh:null,bar:null,keep:true,dead:false,sp:6,wx:0,wz:0,strafe:1,strafeT:0,vy:0}}
function arenaSetup(){
  A=null;if(!level||level.kind!=='arena')return;
  const myR=level.roster.find(r=>r.me);st.p.team=myR?myR.team:0;st.p.name=myR?myR.name:'You';
  const mode=level.explore?'explore':MODES[level.mode]?level.mode:'elim';
  A={round:0,score:[0,0],phase:mode==='explore'?'fight':'wait',t:2,host:!!level.host,kills:{},feed:[],over:false,mode,marks:[],cOwner:-1,tLeft:480,lost:[false,false],elimWin:-1,
    relics:[0,1].map(t=>{const s=t===0?level.map.start:level.map.start2;return{x:s.x,z:s.z,hx:s.x,hz:s.z,home:true,carrier:null}})};
  for(const r of level.roster){if(r.me)continue;const a=newActor(r);(r.team===st.p.team?st.allies:st.mons).push(a)}
  st.state=level.online?'play':'menu';paused=!level.online;st.p.fly=false;
}
function teamSlot(id){const r=level.roster.find(x=>x.id===id),L=level.roster.filter(x=>x.team===r.team);return{team:r.team,i:L.indexOf(r),n:L.length}}
function spawnSpot(team,i,n){const s=team===0?level.map.start:(level.map.start2||{x:-level.map.start.x,z:-level.map.start.z});const face=Math.atan2(-s.z,-s.x),side=face+Math.PI/2,off=(i-(n-1)/2)*2.6;
  const o={x:s.x+Math.cos(side)*off,z:s.z+Math.sin(side)*off,r:.5};clampA(o);return{x:o.x,z:o.z,face}}
function resetMe(){const p=st.p,R=level.map.rules,sl=teamSlot(level.roster.find(r=>r.me).id),sp=spawnSpot(sl.team,sl.i,sl.n);
  Object.assign(p,{x:sp.x,z:sp.z,y:0,vy:0,hp:R.hp,max:R.hp,mana:R.mana,mmax:R.mana,shield:0,dead:false,stunT:0,slowT:0,frozenT:0,burnT:0,poisonT:0,blindT:0,confT:0,weakT:0,bubbleT:0,morphT:0,morph:'',wetT:0,invisT:0,levT:0,speedT:0,regenT:0,boost:0,boostT:0,stealT:0});
  p.fly=false;p.backT=undefined;yaw=sp.face;pitch=-.08;st.baseMax=R.hp}
function clearRound(){for(const k of['shots','orbs','runes','rains','objs','portals','pets','builds'])for(const o of st[k])dropMesh(o);
  st.shots=[];st.orbs=[];st.runes=[];st.rains=[];st.objs=[];st.portals=[];st.pets=[];st.builds=[];st.wards=[];st.pwards=[];st.threads=[]}
function startRound(n){
  A.round=n;A.phase='count';A.t=3;clearRound();resetMe();if(typeof solidsReset==='function')solidsReset();A.relics.forEach(r=>{r.x=r.hx;r.z=r.hz;r.home=true;r.carrier=null;r.taken=false});A.lost=[false,false];A.elimWin=-1;
  for(const a of[...st.mons,...st.allies]){if(a.remote){a.dead=false;continue}const sl=teamSlot(a.id),sp=spawnSpot(sl.team,sl.i,sl.n);Object.assign(a,{x:sp.x,z:sp.z,face:sp.face,hp:100,max:100,dead:false,shield:0,cd:1.5+Math.random(),stunT:0,slowT:0,frozenT:0,burnT:0,poisonT:0,bubbleT:0,morphT:0,wetT:0,invisT:0,confT:0,blindT:0})}
  banner(respawnMode()?MODES[A.mode].n:`Round ${n}`);
}
function respawnActor(a){const sl=teamSlot(a.id),sp=spawnSpot(sl.team,sl.i,sl.n);Object.assign(a,{x:sp.x,z:sp.z,y:0,vy:0,face:sp.face,hp:100,max:100,dead:false,shield:0,cd:1.5,stunT:0,slowT:0,frozenT:0,burnT:0,poisonT:0,bubbleT:0,morphT:0,wetT:0,invisT:0,confT:0,blindT:0});FX.burst(a.x,groundY(a.x,a.z)+1,a.z,TEAMS[a.team].hex,20)}
function teamOfId(id){if(id==='me')return st.p.team;const a=[...st.mons,...st.allies].find(x=>x.id===id);return a?a.team:undefined}
function aliveTeam(t){let n=0;if(st.p.team===t&&!st.p.dead)n++;for(const a of[...st.mons,...st.allies])if(a.team===t&&a.hp>0&&!a.dead)n++;return n}
function arenaTick(dt){
  if(!arenaOn())return;A.t-=dt;if(A.mode==='explore')return;if(!A.host&&respawnMode()&&A.phase==='fight')A.tLeft-=dt;
  if(respawnMode()&&st.p.dead&&A.phase==='fight'&&!canComeBack(st.p.team))st.p.backT=undefined;
  else if(respawnMode()&&st.p.dead&&A.phase==='fight'){st.p.backT=(st.p.backT??RESPAWN)-dt;if(st.p.backT<=0){resetMe();banner('Back in the fight');FX.burst(st.p.x,groundY(st.p.x,st.p.z)+1,st.p.z,TEAMS[st.p.team].hex,24);if(typeof netNow==='function')netNow()}}
  if(!A.host){if(A.phase==='count'&&A.t<=0)A.phase='fight';return}
  if(A.phase==='wait'&&A.t<=0){startRound(1);netRound()}
  else if(A.phase==='count'&&A.t<=0){A.phase='fight';banner('Fight!');netRound()}
  else if(A.phase==='fight'){
    if(A.mode==='elim'){const g=aliveTeam(0),v=aliveTeam(1);if(!g||!v){const w=g?0:v?1:-1;if(w>=0)A.score[w]++;A.phase='end';A.t=3.2;A.lastWin=w;
      banner(w<0?'Nobody is left standing':`${TEAMS[w].n} wins the round`);if(w>=0)FX.light(st.p.x,3,st.p.z,TEAMS[w].hex,3,.6,30);netRound()}}
    else{for(const a of[...st.mons,...st.allies])if(a.bot&&!a.remote&&(a.dead||a.hp<=0)&&canComeBack(a.team)){a.backT=(a.backT??RESPAWN)-dt;if(a.backT<=0){a.backT=undefined;respawnActor(a)}}
      modeTick(dt)}}
  else if(A.phase==='end'&&A.t<=0){if(A.score[0]>=ROUND_WIN||A.score[1]>=ROUND_WIN){A.phase='over';A.t=1e9;netRound();matchOver()}else{startRound(A.round+1);netRound()}}
}
// in capture the flag a team whose flag was captured stays down
function canComeBack(t){return!(A&&A.mode==='flag'&&A.lost[t])}
// everyone in the match with a place on the field, for the circle and the relics
function fighters(){const L=[];if(!st.p.dead)L.push({id:'me',team:st.p.team,x:st.p.x,z:st.p.z});for(const a of[...st.mons,...st.allies])if(a.team!==undefined&&!a.dead&&a.hp>0)L.push({id:a.id,team:a.team,x:a.x,z:a.z});return L}
function modeTick(dt){
  const win=A.mode==='clash'?CLASH_WIN:A.mode==='circle'?CIRCLE_WIN:A.mode==='flag'?99:RELIC_WIN;A.tLeft-=dt;
  if(A.mode==='circle'){A.cT=(A.cT||0)+dt;if(A.cT>=.5){A.cT=0;const c=level.map.circle||{x:0,z:0,r:6},inn=[0,0];for(const f of fighters())if(Math.hypot(f.x-c.x,f.z-c.z)<c.r)inn[f.team]++;
    const was=A.cOwner;A.cOwner=inn[0]&&inn[1]?-2:inn[0]?0:inn[1]?1:-1;if(A.cOwner>=0)A.score[A.cOwner]+=1;if(A.cOwner!==was){if(A.cOwner>=0)banner(`${TEAMS[A.cOwner].n} holds the circle`);else if(A.cOwner===-2)banner('The circle is contested');netRound()}}}
  if(A.mode==='relic'){const F=fighters(),byId=id=>F.find(f=>f.id===id);
    for(let t=0;t<2;t++){const r=A.relics[t];
      if(r.carrier){const c=byId(r.carrier);if(!c){r.carrier=null;banner(`The ${TEAMS[t].n} relic was dropped`);netRound();continue}r.x=c.x;r.z=c.z;
        const mine=A.relics[c.team];if(Math.hypot(c.x-mine.hx,c.z-mine.hz)<3&&mine.home){A.score[c.team]++;r.carrier=null;r.home=true;r.x=r.hx;r.z=r.hz;banner(`${nameOf(c.id)} captured the ${TEAMS[t].n} relic`);FX.light(mine.hx,3,mine.hz,TEAMS[c.team].hex,3,.8,30);netRound()}continue}
      for(const f of F){if(Math.hypot(f.x-r.x,f.z-r.z)>1.8)continue;
        if(f.team!==t){r.carrier=f.id;r.home=false;banner(`${nameOf(f.id)} took the ${TEAMS[t].n} relic`);netRound();break}
        if(!r.home){r.home=true;r.x=r.hx;r.z=r.hz;banner(`The ${TEAMS[t].n} relic is back home`);netRound();break}}}}
  if(A.mode==='flag'){const F=fighters(),byId=id=>F.find(f=>f.id===id);
    for(let t=0;t<2;t++){const r=A.relics[t];if(r.taken)continue;
      if(r.carrier){const c=byId(r.carrier);if(!c){r.carrier=null;banner(`The ${TEAMS[t].n} flag was dropped`);netRound();continue}r.x=c.x;r.z=c.z;
        const mine=A.relics[c.team];if(Math.hypot(c.x-mine.hx,c.z-mine.hz)<3.2&&(mine.home||mine.taken)){A.score[c.team]++;r.carrier=null;r.taken=true;r.home=false;r.x=mine.hx+2;r.z=mine.hz+2;A.lost[t]=true;
          banner(`${nameOf(c.id)} captured the ${TEAMS[t].n} flag. ${TEAMS[t].n} can’t come back now`);FX.light(mine.hx,3,mine.hz,TEAMS[c.team].hex,3,.8,30);netRound()}continue}
      for(const f of F){if(Math.hypot(f.x-r.x,f.z-r.z)>1.8)continue;
        if(f.team!==t){r.carrier=f.id;r.home=false;banner(`${nameOf(f.id)} took the ${TEAMS[t].n} flag`);netRound();break}
        if(!r.home){r.home=true;r.x=r.hx;r.z=r.hz;banner(`The ${TEAMS[t].n} flag is back at its base`);netRound();break}}}
    for(let t=0;t<2;t++)if(A.lost[t]&&!aliveTeam(t)&&A.elimWin<0){A.elimWin=1-t;banner(`${TEAMS[t].n} has no one left`);A.phase='over';A.t=1e9;netRound();matchOver();return}}
  if(A.score[0]>=win||A.score[1]>=win||A.tLeft<=0){A.phase='over';A.t=1e9;netRound();matchOver()}
}
// a round message from the host, for everyone else
function applyRound(m){
  if(!arenaOn())return;const was=A.phase,wasRound=A.round;A.score=m.score;A.round=m.round;A.lastWin=m.win;if(m.co!==undefined){if(m.co!==A.cOwner&&m.co>=0)banner(`${TEAMS[m.co].n} holds the circle`);A.cOwner=m.co}if(m.tl!==undefined)A.tLeft=m.tl;
  if(Array.isArray(m.lost))A.lost=[!!m.lost[0],!!m.lost[1]];if(m.ew!==undefined)A.elimWin=m.ew;
  if(Array.isArray(m.rel))m.rel.forEach((q,t)=>{const r=A.relics[t];if(!r||!q)return;r.x=q[0];r.z=q[1];r.home=!!q[2];r.taken=!!q[4];r.carrier=q[3]?(typeof NET!=='undefined'&&NET.me&&q[3]===NET.me.id?'me':q[3]):null});
  if(m.phase==='count'&&(was!=='count'||wasRound!==m.round)){A.phase='count';A.t=m.t;clearRound();resetMe();if(typeof solidsReset==='function')solidsReset();banner(respawnMode()?MODES[A.mode].n:`Round ${m.round}`)}
  else if(m.phase==='fight'&&was!=='fight'){A.phase='fight';banner('Fight!')}
  else if(m.phase==='end'&&was!=='end'){A.phase='end';banner(m.win<0?'Nobody is left standing':`${TEAMS[m.win].n} wins the round`)}
  else if(m.phase==='over'&&was!=='over'){A.phase='over';matchOver()}
}
function matchOver(){
  if(A.mode==='flag'){const kills=A.kills.me||0,w=A.elimWin>=0?A.elimWin:A.score[0]===A.score[1]?-1:A.score[0]>A.score[1]?0:1;st.state='won';paused=!level.online;
    const why=A.elimWin>=0?`${TEAMS[w].n} captured the flag and knocked out every wizard left on ${TEAMS[1-w].n}.`:w<0?'Time ran out with the flags even.':`Time ran out. ${TEAMS[w].n} captured more flags.`;
    showOv(w<0?'A draw':w===st.p.team?'Victory!':'Defeat',`${why} You knocked out ${kills} wizard${kills===1?'':'s'}.`,level.online?'Back to the party':'Play again');return}
  const w=A.score[0]>A.score[1]?0:1,mine=w===st.p.team,kills=A.kills.me||0;
  st.state='won';paused=!level.online;
  const unit=A.mode==='elim'?'rounds':A.mode==='clash'?'knockouts':A.mode==='circle'?'points':'captures',tie=A.score[0]===A.score[1];
  showOv(tie?'A draw':mine?'Victory!':'Defeat',`${tie?'Both teams':TEAMS[w].n} ${tie?'ended on':'won with'} ${Math.max(...A.score)} ${unit}${tie?'':' to '+Math.min(...A.score)}. You knocked out ${kills} wizard${kills===1?'':'s'}.`,level.online?'Back to the party':'Play again');
}
function playerDown(src){
  const p=st.p;if(p.dead)return;p.dead=true;p.hp=0;p.shield=0;p.backT=RESPAWN;banner(respawnMode()&&canComeBack(p.team)?'You fell. You come back in a few seconds.':respawnMode()?'You fell, and your flag is gone, so you stay down. Watch your team.':'You fell. Watch your team.');FX.burst(p.x,groundY(p.x,p.z)+1,p.z,0xc3a6ff,30);
  const by=src&&src.id?src.id:p.lastHitBy&&p.lastHitBy.id;feed(by,'me');if(typeof netNow==='function')netNow();
}
function actorDown(a,by){if(a.dead)return;a.dead=true;a.hp=0;feed(by&&by.id?by.id:by,a.id);if(a.morphMesh){scene.remove(a.morphMesh);a.morphMesh=null}if(a.bubbleMesh){scene.remove(a.bubbleMesh);a.bubbleMesh=null}}
function nameOf(id){if(id==='me')return st.p.name||'You';const a=[...st.mons,...st.allies].find(x=>x.id===id);return a?a.name:(id==='burn'||id==='poison'?'their wounds':'a spell')}
function feed(by,victim,fromNet){if(!A)return;if(!fromNet&&typeof NET!=='undefined'&&NET.live){const mid=x=>x==='me'?NET.me.id:x;NET.out.kf=NET.out.kf||[];NET.out.kf.push([by?mid(by):null,mid(victim)])}if(by)A.kills[by]=(A.kills[by]||0)+1;if(A.host&&A.mode==='clash'&&A.phase==='fight'){const vt=teamOfId(victim);if(vt!==undefined){A.score[1-vt]++;if(typeof netRound==='function')netRound()}}const t=by?`${nameOf(by)} knocked out ${nameOf(victim)}`:`${nameOf(victim)} fell`;A.feed.unshift({t,life:5});A.feed.length=Math.min(A.feed.length,5)}
// ---------- the rival wizards' minds ----------
function botGoal(m){
  if(!A||A.phase!=='fight')return null;const L=level.map;
  if(A.mode==='circle'){const c=L.circle||{x:0,z:0,r:6};return Math.hypot(m.x-c.x,m.z-c.z)>c.r*.6?{x:c.x+Math.cos(m.strafe)*2,z:c.z+Math.sin(m.strafe)*2}:null}
  if(A.mode==='flag'){const mine=A.relics[m.team],theirs=A.relics[1-m.team];m.carry=theirs.carrier===m.id;
    if(m.carry)return{x:mine.hx,z:mine.hz};
    if(!mine.home&&!mine.carrier&&!mine.taken)return{x:mine.x,z:mine.z};
    if(mine.carrier){const c=fighters().find(f=>f.id===mine.carrier);if(c)return{x:c.x,z:c.z}}
    const role=(parseInt(String(m.id).replace(/\D/g,''))||0)%2;
    if(theirs.taken)return null;
    if(role===1&&mine.home)return Math.hypot(m.x-mine.hx,m.z-mine.hz)>8?{x:mine.hx,z:mine.hz}:null;
    if(theirs.carrier)return{x:mine.hx,z:mine.hz};return{x:theirs.x,z:theirs.z}}
  if(A.mode==='relic'){const mine=A.relics[m.team],theirs=A.relics[1-m.team];m.carry=theirs.carrier===m.id;
    if(m.carry)return{x:mine.hx,z:mine.hz};
    if(!mine.home&&!mine.carrier)return{x:mine.x,z:mine.z};
    const role=(parseInt(String(m.id).replace(/\D/g,''))||0)%2;
    if(role===1&&mine.home)return Math.hypot(m.x-mine.hx,m.z-mine.hz)>7?{x:mine.hx,z:mine.hz}:null;
    if(theirs.carrier)return{x:mine.hx,z:mine.hz};return{x:theirs.x,z:theirs.z}}
  return null}
const BOT_ELEM=[{col:0xff8a3d,el:'fire',fx:t=>{t.burnT=Math.max(t.burnT||0,2)}},{col:0x8fe3ff,el:'frost',fx:t=>{t.slowT=Math.max(t.slowT||0,1.5)}},{col:0xfff36b,el:'storm',fx:t=>{t.stunT=Math.max(t.stunT||0,.25)}}];
function wizardAI(m,dt,mates,foesIn){
  if(m.dead||m.hp<=0)return;for(const k of['shieldT','invisT'])m[k]=Math.max(0,(m[k]||0)-dt);if(m.shieldT<=0)m.shield=0;
  if(!arenaFighting()){m.face=m.face||0;return}
  if(m.stunT>0||m.frozenT>0||m.bubbleT>0)return;
  const foes=[...foesIn.filter(f=>f&&!f.dead&&f.hp>0&&!(f.invisT>0)),...(st.mons.includes(m)?st.pets.filter(q=>q.A.decoy):[])];
  let tgt=null,bd=1e9;for(const f of foes){const d=Math.hypot(f.x-m.x,f.z-m.z)*(f.A&&f.A.wizard?.8:1);if(d<bd){bd=d;tgt=f}}
  const speed=m.sp*(m.slowT>0?.5:1)*(m.morphT>0?.4:1);
  m.strafeT-=dt;if(m.strafeT<=0){m.strafeT=1.2+Math.random()*2;m.strafe=Math.random()<.5?-1:1}
  const goal=botGoal(m),gd=goal?Math.hypot(goal.x-m.x,goal.z-m.z):0;
  if(!tgt){const G=goal||{x:0,z:0},d=Math.hypot(G.x-m.x,G.z-m.z);if(d>(goal?1.2:4)){m.mvA=Math.atan2(G.z-m.z,G.x-m.x);move(m,m.mvA,speed*(goal?.95:.6),dt)}clampA(m);for(const b of st.blockers)push(m,b);actorPhys(m,dt);return}
  const d=Math.hypot(tgt.x-m.x,tgt.z-m.z),a=Math.atan2(tgt.z-m.z,tgt.x-m.x);m.face=a;
  if(m.morphT>0){move(m,a+Math.PI,speed,dt);clampA(m);return}
  let mv=a+m.strafe*Math.PI/2;if(d>15)mv=a+m.strafe*.4;else if(d<8)mv=a+Math.PI-m.strafe*.5;
  if(goal&&gd>1.5&&(d>9||m.carry))mv=Math.atan2(goal.z-m.z,goal.x-m.x)+m.strafe*.35;m.mvA=mv;
  const ox=m.x,oz=m.z;move(m,mv,speed,dt);clampA(m);for(const b of st.blockers)push(m,b);objBlock(m);actorPhys(m,dt);m.vx=(m.x-ox)/Math.max(dt,1e-3);m.vz=(m.z-oz)/Math.max(dt,1e-3);
  m.cd-=dt;m.healCd=(m.healCd||0)-dt;m.shCd=(m.shCd||0)-dt;m.blinkCd=(m.blinkCd||0)-dt;
  if(m.hp<35&&m.healCd<=0){m.healCd=12;m.hp=Math.min(m.max,m.hp+25);FX.pillar(m.x,m.z,0x7dffb0,3);netFx('h',m.x,m.z);return}
  if(m.hp<60&&m.shCd<=0){m.shCd=10;m.shield=20;m.shieldT=6;FX.burst(m.x,groundY(m.x,m.z)+1.2,m.z,0x8fe3ff,16)}
  if(d<4.5&&m.blinkCd<=0){m.blinkCd=7;FX.burst(m.x,groundY(m.x,m.z)+1,m.z,0xc3a6ff,14);const k=a+Math.PI+(Math.random()-.5);m.x+=Math.cos(k)*8;m.z+=Math.sin(k)*8;clampA(m);FX.burst(m.x,groundY(m.x,m.z)+1,m.z,0xc3a6ff,14);return}
  if(m.cd<=0&&d<28){m.cd=1.1+Math.random()*.8;const E=BOT_ELEM[(Math.random()*3)|0],lead=d/22*(.6+Math.random()*.5),vx=(tgt.vx||0),vz=(tgt.vz||0);
    const ax=Math.atan2(tgt.z+vz*lead-m.z,tgt.x+vx*lead-m.x)+(Math.random()-.5)*.12,oy=feetOf(m)+1.4,ty=feetOf(tgt)+1.1;
    st.orbs.push({y:oy,vy:Math.max(-12,Math.min(12,(ty-oy)/Math.max(.2,d/22))),x:m.x+Math.cos(ax)*.8,z:m.z+Math.sin(ax)*.8,a:ax,dm:(m.weakT>0?4:8)+Math.round(Math.random()*3),life:1.6,team:m.team,col:E.col,from:m.id,src:m,spd:22,fx:E.fx,mesh:null,nid:netId()});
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
function flagLine(){const t=st.p.team,o=1-t,mine=A.lost[t]?'your flag is captured, no coming back':A.relics[t].carrier?'your flag is being carried off':'your flag is safe',theirs=A.lost[o]?`${TEAMS[o].n} can’t come back: ${aliveTeam(o)} left`:'';
  return ` · ${mine}${theirs?' · '+theirs:''}`}
function arenaHud(){
  if(!arenaOn())return false;const s=A.score;
  if(A.mode==='explore'){$('wavet').textContent=`Exploring ${level.name} · G to ${st.p.fly?'stop flying':'fly'}${st.p.fly?' · Space up, C down':''} · P for the menu`;return true}
  const md=A.mode,goal=md==='elim'?ROUND_WIN:md==='clash'?CLASH_WIN:md==='circle'?CIRCLE_WIN:RELIC_WIN,mid=md==='elim'?`Round ${Math.max(1,A.round)}`:MODES[md].n;
  const back=respawnMode()&&st.p.dead&&st.p.backT>0?` · back in ${Math.ceil(st.p.backT)}`:'',clock=respawnMode()&&A.phase==='fight'?` · ${Math.floor(Math.max(0,A.tLeft)/60)}:${String(Math.floor(Math.max(0,A.tLeft)%60)).padStart(2,'0')}`:'';
  $('wavet').innerHTML=`<span style="color:${TEAMS[0].c}">${TEAMS[0].n} ${s[0]}</span> · ${esc(mid)} · <span style="color:${TEAMS[1].c}">${s[1]} ${TEAMS[1].n}</span>`+(A.phase==='count'?` · ${Math.max(1,Math.ceil(A.t))}`:'')+(md==='flag'?flagLine():` · first to ${goal}`)+clock+back;
  const f=$('feed');if(f){A.feed.forEach(x=>x.life-=1/60);A.feed=A.feed.filter(x=>x.life>0);f.innerHTML=A.feed.map(x=>`<div>${esc(x.t)}</div>`).join('')}
  return true;
}
