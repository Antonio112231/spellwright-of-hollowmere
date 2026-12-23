// Spellwright of Hollowmere: playing online. Accounts, friends and parties live in Supabase; live matches use its realtime channels.
const SB_URL='https://lhbywcejxwfneijqszbl.supabase.co',SB_KEY='sb_publishable_6ZLaQbHmU9tQL_ly9LeQvA_XV6VRhQU';
const NET={sb:null,token:'',me:null,state:null,pollT:null,partyCh:null,partyId:null,matchCh:null,live:false,host:false,matchId:null,lastMatch:null,
  out:{fx:[],h:[],k:[]},sendT:null,replaying:false,nid:1,ghosts:{},present:new Set(),lookT:0,err:''};
let netIdSeq=1;function netId(){return netIdSeq++}
const ACCT_KEY='sw-account'+((location.search.match(/[?&]acct=(\w+)/)||[])[1]||'');
try{const s=JSON.parse(localStorage.getItem(ACCT_KEY)||'null');if(s&&s.token){NET.token=s.token;NET.me={id:s.id,name:s.name}}}catch(e){}
try{if(window.supabase&&window.supabase.createClient)NET.sb=window.supabase.createClient(SB_URL,SB_KEY,{auth:{persistSession:false,autoRefreshToken:false},realtime:{params:{eventsPerSecond:40}}})}catch(e){console.warn(e)}
async function rpc(fn,args){if(!NET.sb)throw new Error('Online play could not load. Check your connection and reload the page.');const {data,error}=await NET.sb.rpc(fn,args||{});
  if(error){const m=error.message||'Something went wrong.';if(/not signed in/.test(m)){signedOut();throw new Error('Please sign in again.')}throw new Error(m)}return data}
function saveAccount(){try{localStorage.setItem(ACCT_KEY,JSON.stringify(NET.token?{token:NET.token,...NET.me}:null))}catch(e){}}
function signedOut(){NET.token='';NET.me=null;NET.state=null;saveAccount();leavePartyChannel();renderOnline()}
// ---------- recording what happens in my game, to send ----------
function netFx(type,...a){if(!NET.live||NET.replaying)return;if(NET.out.fx.length<40)NET.out.fx.push([type,...a.map(v=>typeof v==='number'?Math.round(v*100)/100:v)])}
function netHit(m,d,tick,by){if(!NET.live)return;const h=NET.out.h.find(x=>x[0]===m.id&&!x[2]&&x[5]===(by&&by.id||by||undefined));if(h&&tick){h[1]+=d;return}NET.out.h.push([m.id,Math.round(d*10)/10,0,0,0,by&&by.id?by.id:(typeof by==='string'?by:undefined)])}
function netStatus(m,ch,dx,dz){if(!NET.live)return;NET.out.h.push([m.id,0,Object.keys(ch).length?ch:0,Math.round(dx*100)/100,Math.round(dz*100)/100])}
function netBlockProj(q){if(q.owner){NET.out.k.push([q.owner,q.nid]);q.dead=true}}
// ---------- the online panel on the home screen ----------
const OS={tab:'friends',msg:'',busy:false};
function onlineMsg(t,bad){OS.msg=t||'';OS.bad=!!bad;const e=$('omsg');if(e){e.textContent=OS.msg;e.className=bad?'bad':''}}
async function act$(fn){if(OS.busy)return;OS.busy=true;try{await fn()}catch(e){onlineMsg(e.message||String(e),true)}finally{OS.busy=false}}
function renderOnline(){
  const el=$('onlinebox');if(!el)return;
  if(!NET.sb){el.innerHTML='<p class="help">Online play could not load. Check your connection and reload the page.</p>';return}
  if(!NET.token){if($('oname')&&el.contains($('oname')))return;OS.last='';el.innerHTML=`<p class="help">Make an account to add friends, form a party and battle together. Pick any wizard name; you don't need an email.</p>
   <div class="oform"><label>Wizard name<input id="oname" maxlength="16" autocomplete="username" placeholder="3 to 16 letters or numbers"></label>
   <label>Password<input id="opass" type="password" maxlength="72" autocomplete="current-password" placeholder="at least 6 characters"></label>
   <div class="acts2"><button class="sb p" id="ologin">Sign in</button><button class="sb" id="osignup">Create account</button></div>
   <p class="help">Just trying it with a friend? <button class="sb" id="oguest">Play as a guest</button> You get a name like Guest_4F2A1. A guest account lives only in this browser.</p><p id="omsg"></p></div>`;
    const go=up=>act$(async()=>{const n=$('oname').value.trim(),pw=$('opass').value;const r=await rpc(up?'sw_signup':'sw_login',{p_name:n,p_pass:pw});NET.token=r.token;NET.me={id:r.id,name:r.name};saveAccount();onlineMsg('');await poll();});
    $('oguest').onclick=()=>act$(async()=>{const r=await rpc('sw_guest',{});NET.token=r.token;NET.me={id:r.id,name:r.name};saveAccount();onlineMsg('');await poll()});
    $('ologin').onclick=()=>go(false);$('osignup').onclick=()=>go(true);$('opass').onkeydown=e=>{if(e.key==='Enter')go(false)};return}
  const S=NET.state||{friends:[],incoming:[],outgoing:[],invites:[],party:null};const P=S.party,lead=P&&P.leader===NET.me.id;
  const fr=S.friends.map(f=>`<div class="frow"><i class="dot${f.online?' on':''}"></i><b>${esc(f.name)}</b><span class="tag">${f.online?esc(f.activity||'online'):'offline'}</span>
    ${f.online&&!(P&&P.members.some(m=>m.id===f.id))?`<button class="sb" data-inv="${f.id}">Invite</button>`:''}<button class="sb x" data-unf="${f.id}" title="Remove friend" aria-label="Remove ${esc(f.name)}">×</button></div>`).join('')||'<p class="help">No friends yet. Add one by their wizard name.</p>';
  const inc=S.incoming.map(f=>`<div class="frow"><b>${esc(f.name)}</b><span class="tag">wants to be friends</span><button class="sb p" data-acc="${f.id}">Accept</button><button class="sb" data-dec="${f.id}">Decline</button></div>`).join('');
  const out=S.outgoing.map(f=>`<div class="frow"><b>${esc(f.name)}</b><span class="tag">request sent</span><button class="sb x" data-unf="${f.id}" aria-label="Cancel request">×</button></div>`).join('');
  const invs=S.invites.map(i=>`<div class="frow inv"><b>${esc(i.from)}</b><span class="tag">invited you to their party</span><button class="sb p" data-join="${i.id}">Join</button><button class="sb" data-nojoin="${i.id}">No thanks</button></div>`).join('');
  let party='';
  if(P){const st0=P.settings||{},mode=st0.mode==='custom'?'custom':'arena';
    const team=t=>P.members.filter(m=>m.team===t).map(m=>`<div class="pm"><i class="dot${m.online?' on':''}"></i>${esc(m.name)}${m.id===P.leader?' <span class="tag">leader</span>':''}
      ${(lead||m.id===NET.me.id)?`<button class="sb" data-team="${m.id}:${1-t}" title="Move to ${TEAMS[1-t].n}">→ ${TEAMS[1-t].n}</button>`:''}${lead&&m.id!==NET.me.id?`<button class="sb x" data-kick="${m.id}" aria-label="Remove from party">×</button>`:''}</div>`).join('')||'<p class="help">Nobody yet</p>';
    const maps=myMaps.map((m,i)=>`<option value="${i}"${st0.custom===m.name?' selected':''}>${esc(m.name)}</option>`).join('');
    party=`<h3>Your party</h3><div class="teams"><div class="tcol" style="border-color:${TEAMS[0].c}"><b style="color:${TEAMS[0].c}">${TEAMS[0].n}</b>${team(0)}</div><div class="tcol" style="border-color:${TEAMS[1].c}"><b style="color:${TEAMS[1].c}">${TEAMS[1].n}</b>${team(1)}</div></div>
     <div class="pset">${lead?`<label>Game<select id="pmode"><option value="arena"${mode==='arena'?' selected':''}>Team battle on an arena</option><option value="custom"${mode==='custom'?' selected':''}>Custom game on your map</option></select></label>
      ${mode==='arena'?`<label>Arena<select id="pmap">${ARENAS().map(m=>`<option${st0.map===m.name?' selected':''}>${esc(m.name)}</option>`).join('')}</select></label>`:`<label>Map<select id="pcustom">${maps||'<option value="">Make a map in the map maker first</option>'}</select></label>`}
      <label>Game mode<select id="pgm">${Object.entries(MODES).map(([k,m])=>`<option value="${k}"${(st0.gm||'elim')===k?' selected':''}>${esc(m.n)}</option>`).join('')}</select></label>
      <p class="help">${esc((MODES[st0.gm]||MODES.elim).d)}</p>
      <label>Wizards per team<select id="psize">${[1,2,3,4].map(n=>`<option${(st0.size||3)==n?' selected':''}>${n}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" id="pbots"${st0.bots!==false?' checked':''}> Fill empty places with rival wizards</label>`
      :`<p class="help">${esc(P.members.find(m=>m.id===P.leader)?.name||'The leader')} picks the game: ${esc((MODES[st0.gm]||MODES.elim).n)} on ${mode==='custom'?'a custom map'+(st0.custom?` (${esc(st0.custom)})`:''):esc(st0.map||'Mirror Isle')}, ${st0.size||3} per team${st0.bots!==false?', rivals fill empty places':''}.</p>`}</div>
     <div class="acts2">${lead?'<button class="sb p" id="pstart">Start the battle</button>':'<span class="help">Waiting for the leader to start.</span>'}<button class="sb" id="pleave">Leave party</button></div>`}
  else party=`<h3>Party</h3><p class="help">Invite an online friend to make a party, or start one and invite them after.</p><div class="acts2"><button class="sb p" id="pnew">Start a party</button></div>`;
  const keep=$('fadd')?$('fadd').value:'';
  const html=`<div class="ohead">Signed in as <b>${esc(NET.me.name)}</b> <button class="sb" id="ologout">Sign out</button></div>
    ${invs}<div class="ocols"><div><h3>Friends</h3><div class="oadd"><input id="fadd" maxlength="16" placeholder="Wizard name" aria-label="Friend's wizard name"><button class="sb p" id="faddb">Add friend</button></div>${inc}${fr}${out}</div><div>${party}</div></div><p id="omsg" class="${OS.bad?'bad':''}">${esc(OS.msg)}</p>`;
  if(html===OS.last&&el.querySelector('.ohead'))return;OS.last=html;el.innerHTML=html;if(keep&&$('fadd'))$('fadd').value=keep;
}
document.addEventListener('click',e=>{const b=e.target.closest('#onlinebox button');if(!b)return;const d=b.dataset;
  if(b.id==='ologout')act$(async()=>{try{await rpc('sw_logout',{p_token:NET.token})}catch(e){}signedOut()});
  else if(b.id==='faddb')act$(async()=>{const r=await rpc('sw_friend_request',{p_token:NET.token,p_name:$('fadd').value.trim()});$('fadd').value='';onlineMsg(r.msg);await poll()});
  else if(d.acc)act$(async()=>{await rpc('sw_friend_respond',{p_token:NET.token,p_other:d.acc,p_accept:true});await poll()});
  else if(d.dec)act$(async()=>{await rpc('sw_friend_respond',{p_token:NET.token,p_other:d.dec,p_accept:false});await poll()});
  else if(d.unf){if(b.dataset.arm!=='1'){b.dataset.arm='1';b.textContent='Sure?';setTimeout(()=>{b.dataset.arm='';b.textContent='×'},3000);return}act$(async()=>{await rpc('sw_friend_remove',{p_token:NET.token,p_other:d.unf});await poll()})}
  else if(d.inv)act$(async()=>{const r=await rpc('sw_party_invite',{p_token:NET.token,p_friend:d.inv});onlineMsg(r.msg);await poll();partyPing()});
  else if(d.join)act$(async()=>{await rpc('sw_party_join',{p_token:NET.token,p_invite:d.join});await poll();partyPing()});
  else if(d.nojoin)act$(async()=>{await rpc('sw_invite_decline',{p_token:NET.token,p_invite:d.nojoin});await poll()});
  else if(d.team)act$(async()=>{const [id,t]=d.team.split(':');await rpc('sw_party_team',{p_token:NET.token,p_player:id,p_team:+t});await poll();partyPing()});
  else if(d.kick)act$(async()=>{await rpc('sw_party_kick',{p_token:NET.token,p_player:d.kick});await poll();partyPing()});
  else if(b.id==='pnew')act$(async()=>{await rpc('sw_party_create',{p_token:NET.token});await poll()});
  else if(b.id==='pleave')act$(async()=>{await rpc('sw_party_leave',{p_token:NET.token});partyPing();await poll()});
  else if(b.id==='pstart')act$(startMatch);
});
document.addEventListener('change',e=>{if(!e.target.closest('#onlinebox'))return;const P=NET.state&&NET.state.party;if(!P||P.leader!==NET.me.id)return;
  const s=Object.assign({},P.settings);const id=e.target.id;
  act$(async()=>{let map=null,setMap=false;
    if(id==='pmode')s.mode=e.target.value;if(id==='pmap')s.map=e.target.value;if(id==='psize')s.size=+e.target.value;if(id==='pgm')s.gm=MODES[e.target.value]?e.target.value:'elim';if(id==='pbots')s.bots=e.target.checked;
    if(id==='pcustom'||(id==='pmode'&&s.mode==='custom')){const i=id==='pcustom'?+e.target.value:0;const m=myMaps[i];if(m){s.custom=m.name;map=m;setMap=true}}
    await rpc('sw_party_settings',{p_token:NET.token,p_settings:s,p_map:map,p_set_map:setMap});await poll();partyPing()})});
// ---------- keeping the menu fresh ----------
async function poll(){
  if(!NET.token||!NET.sb){renderOnline();return}
  try{const act=NET.live?'in a battle':NET.state&&NET.state.party?'in a party':homeOn?'in the menu':makerOn?'making a map':'practising';
    NET.state=await rpc('sw_state',{p_token:NET.token,p_activity:act});NET.err='';
    const P=NET.state.party;if(P&&P.id!==NET.partyId)joinPartyChannel(P.id);if(!P&&NET.partyId)leavePartyChannel();
    if(P&&P.match_id&&P.match_id!==NET.matchId&&P.match_id!==NET.lastMatch&&!NET.live){const age=(Date.now()-Date.parse(P.match_started))/1000;if(age<300)joinMatch(P)}
    const n=NET.state.invites.length+NET.state.incoming.length;const badge=$('obadge');if(badge){badge.textContent=n?String(n):'';badge.hidden=!n}
  }catch(e){NET.err=e.message}
  if(homeOn&&!$('hp_online').hidden&&!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#onlinebox')&&/^(INPUT|SELECT)$/.test(document.activeElement.tagName)))renderOnline();
}
function schedulePoll(){clearTimeout(NET.pollT);const fast=homeOn&&!$('hp_online').hidden;NET.pollT=setTimeout(async()=>{if(!NET.live||Math.random()<.2)await poll();schedulePoll()},fast?2500:NET.live?15000:8000)}
setTimeout(()=>{schedulePoll();poll()},800);
function joinPartyChannel(id){leavePartyChannel();if(!NET.sb)return;NET.partyId=id;const ch=NET.sb.channel('swp-'+id,{config:{broadcast:{self:false}}});
  ch.on('broadcast',{event:'ping'},()=>poll()).on('broadcast',{event:'start'},()=>poll()).subscribe();NET.partyCh=ch}
function leavePartyChannel(){if(NET.partyCh){try{NET.sb.removeChannel(NET.partyCh)}catch(e){}}NET.partyCh=null;NET.partyId=null}
function partyPing(ev){try{NET.partyCh&&NET.partyCh.send({type:'broadcast',event:ev||'ping',payload:{}})}catch(e){}}
// ---------- matches ----------
async function startMatch(){
  const P=NET.state.party;if(P.settings.mode==='custom'){if(!myMaps.length)throw new Error('Make a map in the map maker first, then pick it here.');}
  await rpc('sw_party_start',{p_token:NET.token});partyPing('start');await poll();
}
function buildRoster(P){
  const s=P.settings||{},size=Math.max(1,Math.min(4,s.size||3)),R=[];const hostIsMe=P.leader===NET.me.id;
  for(const m of P.members)R.push({id:m.id,name:m.name,team:m.team,me:m.id===NET.me.id,remote:m.id!==NET.me.id});
  if(s.bots!==false){let b=0;for(const t of[0,1]){let have=R.filter(r=>r.team===t).length;while(have<size){R.push({id:'b'+b,name:BOT_NAMES[b%BOT_NAMES.length],team:t,bot:true,remote:!hostIsMe,look:randomLook(b+3)});have++;b++}}}
  return R;
}
async function joinMatch(P){NET.dz={};NET.dzSent={};
  NET.matchId=P.match_id;NET.lastMatch=P.match_id;const s=P.settings||{};let map;
  try{if(s.mode==='custom'){const m=await rpc('sw_party_map',{p_token:NET.token});map=sanitizeMap(m)||arenaByName('Mirror Isle')}else map=arenaByName(s.map)}catch(e){map=arenaByName(s.map)}
  const roster=buildRoster(P);NET.host=P.leader===NET.me.id;NET.leader=P.leader;NET.roster=roster;NET.ghosts={};NET.present=new Set();
  NET.out={fx:[],h:[],k:[]};
  const ch=NET.sb.channel('swm-'+P.match_id,{config:{broadcast:{self:false,ack:false},presence:{key:NET.me.id}}});NET.matchCh=ch;
  if(typeof voiceBind==='function')voiceBind(ch);
  ch.on('broadcast',{event:'s'},({payload})=>onPacket(payload))
    .on('presence',{event:'sync'},()=>{const ps=ch.presenceState();NET.present=new Set(Object.keys(ps))})
    .on('presence',{event:'leave'},({key})=>onLeave(key))
    .subscribe(async status=>{if(status==='SUBSCRIBED'){try{await ch.track({id:NET.me.id,name:NET.me.name})}catch(e){}}});
  if(bookOpen)closeBook();
  playLevel({kind:'arena',name:map.name,map,roster,online:true,host:NET.host,size:s.size||3,matchId:P.match_id,mode:MODES[s.gm]?s.gm:'elim'});
  NET.live=true;NET.waitT=0;if(A&&NET.host){A.phase='wait';A.t=12}
  clearInterval(NET.sendT);NET.sendT=setInterval(sendTick,1000/sendRate());
  poll();
}
function sendRate(){const n=NET.roster?NET.roster.filter(r=>!r.bot).length:2;return Math.max(4,Math.min(12,Math.floor(90/Math.max(1,n*(n-1)))))}
function onLeave(key){if(!NET.live)return;NET.present.delete(key);if(key===NET.leader&&!NET.host){banner('The party leader left the battle');setTimeout(()=>netLeaveMatch(true),2500);return}
  const a=[...st.mons,...st.allies].find(x=>x.id===key);if(a){a.dead=true;a.hp=0;a.left=true;if(A)A.feed.unshift({t:`${a.name} left the battle`,life:5})}}
function netLeaveMatch(toParty){
  if(typeof voiceStop==='function')voiceStop();
  clearInterval(NET.sendT);NET.sendT=null;NET.live=false;if(NET.matchCh){try{NET.matchCh.untrack();NET.sb.removeChannel(NET.matchCh)}catch(e){}}NET.matchCh=null;
  for(const k in NET.ghosts)for(const g of NET.ghosts[k].values())ghostDrop(g);NET.ghosts={};
  goHome();if(toParty)showPanel('online');poll();
}
// ---------- sending ----------
function ent(o,type,...extra){if(!o.nid)o.nid=netId();return[type,o.nid,R2(o.x),R2(o.y||0),R2(o.z),...extra]}
const R2=v=>Math.round(v*100)/100;
function sendTick(){if(!NET.live||!NET.matchCh||!st)return;const p=st.p,pk={t:'s',id:NET.me.id};
  pk.x=R2(p.x);pk.z=R2(p.z);pk.y=R2(p.y);pk.yw=R2(yaw);pk.hp=Math.round(Math.max(0,p.hp));pk.mx=p.max;pk.sh=Math.round(p.shield);pk.dd=p.dead?1:0;
  if(p.invisT>0)pk.inv=1;if(Math.abs(p.size-1)>.05)pk.sz=R2(p.size);if(p.morphT>0)pk.mo=p.morph;if(p.bubbleT>0)pk.bu=1;if(p.sayT>0)pk.say=p.say;if(p.glowT>0)pk.gl=p.glow;
  NET.lookT-=1;if(NET.lookT<=0){NET.lookT=10;pk.lk=myLook()}
  if(!NET.dzT||Date.now()-NET.dzT>15000){NET.dzSent={};NET.dzT=Date.now()}
  const E=[];for(const s of st.shots){E.push(s.design?ent(s,'s',s.col,s.design.name):ent(s,'s',s.col));if(s.design){NET.dzSent=NET.dzSent||{};if(!NET.dzSent[s.design.name]){NET.dzSent[s.design.name]=1;(pk.dz=pk.dz||[]).push([s.design.name,s.design.parts])}}}for(const r of st.rains)E.push(ent({nid:r.nid||(r.nid=netId()),x:r.x,y:r.y,z:r.z},'r',r.col));
  for(const o of st.orbs)if(o.team===p.team||NET.host)E.push(ent({nid:o.nid||(o.nid=netId()),x:o.x,y:o.y??groundY(o.x,o.z)+1.4,z:o.z},'o',o.col||0xb48cff,o.team));
  for(const o of st.objs)if(!o.gone)E.push(ent(o,'b',o.kind==='shard'?(o.mat==='spike'?'ice':'shard'):o.kind,R2(o.rot||0),o.state==='frozen'?1:o.state==='fly'||o.state==='seek'||o.state==='shard'||o.state==='fall'?2:0,R2(o.rise??1)));
  for(const q of st.pets){if(!q.nid)q.nid=netId();E.push(['p',q.nid,R2(q.x),0,R2(q.z),q.k==='custom'?'golem':q.k,R2(q.face||0)])}
  for(const b of st.builds){if(!b.nid)b.nid=netId();E.push(['u',b.nid,R2(b.x),0,R2(b.z),b.k==='custom'?'tower':b.k,R2(b.t),R2(b.rot||0)])}
  for(const pr of st.portals)E.push(['g',pr.nid,R2(pr.ax),R2(pr.az),R2(pr.bx),R2(pr.bz),R2(pr.t)]);
  for(const r of st.runes){if(!r.nid)r.nid=netId();E.push(['n',r.nid,R2(r.x),0,R2(r.z),r.col])}
  if(E.length)pk.e=E.slice(0,120);
  if(NET.out.fx.length)pk.fx=NET.out.fx;if(NET.out.h.length)pk.h=NET.out.h;if(NET.out.k.length)pk.k=NET.out.k;NET.out={fx:[],h:[],k:[],kf:NET.out.kf,wb:NET.out.wb};
  if(NET.host&&A){pk.b=[...st.mons,...st.allies].filter(a=>a.bot).map(a=>[a.id,R2(a.x),R2(a.z),R2(a.face||0),Math.round(Math.max(0,a.hp)),Math.round(a.shield||0),a.dead||a.hp<=0?1:0,a.invisT>0?1:0,a.morphT>0?a.morph:'',a.bubbleT>0?1:0,a.slowT>0?1:0,a.stunT>0?1:0,R2(a.y||0)]);
    pk.r={round:A.round,phase:A.phase,score:A.score,win:A.lastWin??-1,t:R2(Math.max(0,A.t)),co:A.cOwner,tl:Math.round(A.tLeft),rel:A.relics.map(r=>[R2(r.x),R2(r.z),r.home?1:0,r.carrier?(r.carrier==='me'?NET.me.id:r.carrier):0,r.taken?1:0]),lost:A.lost.map(Number),ew:A.elimWin};
    if(A.phase==='wait'){const humans=NET.roster.filter(r=>!r.bot&&!r.me).map(r=>r.id);if(humans.every(id=>NET.present.has(id))&&A.t>1.5)A.t=1.5}}
  if(NET.out.kf&&NET.out.kf.length){pk.kf=NET.out.kf;NET.out.kf=[]}if(NET.out.wb&&NET.out.wb.length){pk.wb=NET.out.wb;NET.out.wb=[]}
  try{NET.matchCh.send({type:'broadcast',event:'s',payload:pk})}catch(e){}
}
function netNow(){sendTick()}
function netRound(){if(NET.live&&NET.host)sendTick()}
// ---------- receiving ----------
function actorById(id){return st.mons.find(a=>a.id===id)||st.allies.find(a=>a.id===id)}
function setActorState(a,x,z,face,hp,sh,dead){if(a.tx===undefined||Math.hypot(x-a.x,z-a.z)>8){a.x=x;a.z=z}a.tx=x;a.tz=z;a.face=face;if(hp!==undefined){a.hp=dead?0:Math.max(hp,dead?0:.5);a.shield=sh||0}a.dead=!!dead;a.seenT=st.t}
function onPacket(pk){
  if(!NET.live||!pk||!st||!level||level.kind!=='arena')return;const from=pk.id;
  if(from!==NET.me.id){const a=actorById(from);if(a){const was=a.dead;setActorState(a,pk.x,pk.z,pk.yw,pk.hp,pk.sh,pk.dd);a.y=pk.y||0;a.max=pk.mx||100;a.invisT=pk.inv?1:0;a.size=pk.sz||1;a.morph=pk.mo||'';a.morphT=pk.mo?1:0;a.bubbleT=pk.bu?1:0;
      if(pk.lk)a.look=pk.lk;if(pk.say){a.say=pk.say;a.sayT=1}if(pk.gl)FX.light(a.x,groundY(a.x,a.z)+1.4,a.z,parseInt(String(pk.gl).slice(1),16)||0xf2c230,1.5,.2,8);
      if(!was&&a.dead)FX.burst(a.x,groundY(a.x,a.z)+1,a.z,0x8a5cff,24)}}
  if(pk.kf&&A)for(const [b,v] of pk.kf){const L=x=>x===NET.me.id?'me':x;feed(b?L(b):null,L(v),true)}
  if(pk.b&&from===NET.leader&&!NET.host)for(const b of pk.b){const a=actorById(b[0]);if(!a)continue;const was=a.dead;setActorState(a,b[1],b[2],b[3],b[4],b[5],b[6]);a.invisT=b[7]?1:0;a.morph=b[8]||'';a.morphT=b[8]?1:0;a.bubbleT=b[9]?1:0;a.slowT=b[10]?1:0;a.stunT=b[11]?1:0;a.y=b[12]||0;if(!was&&a.dead)FX.burst(a.x,groundY(a.x,a.z)+1,a.z,0x8a5cff,24)}
  if(pk.r&&from===NET.leader&&!NET.host){if(A&&A.round===0&&pk.r.round>=1&&pk.r.phase!=='count'){A.round=pk.r.round;resetMe()}applyRound(pk.r)}
  if(pk.h)for(const h of pk.h){const [to,d,stt,dx,dz,by]=h;const src=actorById(by||from)||actorById(from);
    if(to===NET.me.id)hitMe(d,stt,dx,dz,src);else if(NET.host){const a=actorById(to);if(a&&a.bot)hitBot(a,d,stt,dx,dz,src)}}
  if(pk.k)for(const [owner,nid] of pk.k)if(owner===NET.me.id){for(const L of[st.shots,st.orbs,st.rains])for(const o of L)if(o.nid===nid){o.done=1;o.life=0}for(const o of st.objs)if(o.nid===nid)objGone(o)}
  if(Array.isArray(pk.dz))for(const [n,parts] of pk.dz.slice(0,4)){const d=sanitizeDesign({name:n,kind:'projectile',parts});if(d)(NET.dz=NET.dz||{})[from+'|'+d.name]=d}
  if(pk.wb&&st.solids)for(const [id,d] of pk.wb){const so=st.solids[id];if(so&&typeof damageSolid==='function')damageSolid(so,Math.min(200,+d||0),true)}
  if(pk.fx){NET.replaying=true;try{for(const f of pk.fx)replayFx(f)}catch(e){}NET.replaying=false}
  if(pk.e||NET.ghosts[from])syncGhosts(from,pk.e||[]);
}
function applyStatus(t,stt,dx,dz){if(stt&&typeof stt==='object'){for(const k of STATK)if(typeof stt[k]==='number')t[k]=Math.max(t[k]||0,Math.min(10,stt[k]));if(typeof stt.morph==='string'&&MORPHS[stt.morph])t.morph=stt.morph}
  if(dx||dz){t.x+=Math.max(-12,Math.min(12,dx||0));t.z+=Math.max(-12,Math.min(12,dz||0));clampA(t)}}
function hitMe(d,stt,dx,dz,src){const p=st.p;if(p.dead||!arenaFighting())return;applyStatus(p,stt,dx,dz);if(stt&&stt.bubbleT)FX.splash(p.x,groundY(p.x,p.z)+1,p.z);if(d>0)hurtPlayer(Math.min(200,d),src||null)}
function hitBot(a,d,stt,dx,dz,src){if(a.dead||a.hp<=0||!arenaFighting())return;applyStatus(a,stt,dx,dz);if(d>0){if(a.shield>0){const s=Math.min(a.shield,d);a.shield-=s;d-=s}if(d>0){a.hp-=Math.min(200,d);a.hurtT=.2;if(a.hp<=0)actorDown(a,src&&src.id)}}}
function replayFx(f){const [t,...a]=f;const n=a.map(v=>+v);
  if(t==='r'){FX.ring(n[0],n[1],n[2],n[3],.45)}else if(t==='a'){const el=elemOfCol(n[5]);FX.impact(n[0]+Math.cos(n[2])*2,groundY(n[0],n[1])+1.2,n[1]+Math.sin(n[2])*2,el,1)}
  else if(t==='b')FX.explode(n[0],groundY(n[0],n[1])+.4,n[1],n[2],'fire');else if(t==='s')FX.impact(n[0],groundY(n[0],n[1])+.4,n[1],elemOfCol(n[3]),Math.max(.8,n[2]*.45));
  else if(t==='l')FX.lightning(n[0],n[1],n[2],n[3],n[4],n[5],n[6],n[7]||1);else if(t==='p')FX.burst(n[0],n[1],n[2],n[3],Math.min(30,n[4]));
  else if(t==='i')FX.impact(n[0],n[1],n[2],String(a[3]),1);else if(t==='h')FX.pillar(n[0],n[1],0x7dffb0,3)}
// ---------- other players' spells, drawn here ----------
function ghostMesh(g){
  const [type]=g.e;
  if(type==='s'&&g.e[6]&&NET.dz&&NET.dz[g.owner+'|'+g.e[6]]){const m=designProjMesh(NET.dz[g.owner+'|'+g.e[6]]);m.userData.des=1;return m}
  if(type==='s'||type==='r'||type==='o')return type==='r'?projMesh(g.e[5],.5):projMesh(g.e[5],type==='o'?.27:.34);
  if(type==='b'){const fake={kind:g.e[5]==='ice'?'shard':g.e[5],mat:g.e[5]==='ice'?'spike':'',nid:g.nid,r:.5};return objMesh(fake)}
  if(type==='p'){const k=g.e[5];if(k==='decoy'){const own=actorById(g.owner);return makeActorMesh(own&&own.look||{})}const A0=ANIMALS[k]||ANIMALS.golem;const m=tplGroup('pet_'+(ANIMALS[k]?k:'golem'),()=>buildAnimal(ANIMALS[k]?k:'golem',A0));scene.add(m);return m}
  if(type==='u'){const k=BUILDS[g.e[5]]?g.e[5]:'tower';const m=makeBuild({k,x:g.e[2],z:g.e[4],r:k==='hedge'?3:.7});return m}
  if(type==='n'){const m=new T.Mesh(new T.RingGeometry(.6,.9,5),new T.MeshBasicMaterial({color:g.e[5],side:T.DoubleSide,transparent:true,opacity:.85,blending:T.AdditiveBlending,depthWrite:false}));m.rotation.x=-Math.PI/2;scene.add(m);return m}
  if(type==='g'){const pr={ax:g.e[2],az:g.e[3],bx:g.e[4],bz:g.e[5],t:9};const saved=st.portals;st.portals=[pr];renderObjs(0);st.portals=saved;st.objs=st.objs;return pr.mesh}
  return null;
}
function ghostDrop(g){if(g.mesh){scene.remove(g.mesh);g.mesh.traverse&&g.mesh.traverse(c=>{if(c.geometry&&!c.geometry.userData.shared)c.geometry.dispose()})}g.mesh=null}
function syncGhosts(from,E){const M=NET.ghosts[from]||(NET.ghosts[from]=new Map()),seen=new Set();const owner=actorById(from),team=owner?owner.team:(from===NET.leader?-1:1);
  for(const e of E){const nid=e[1];seen.add(nid);let g=M.get(nid);
    if(!g){g={nid,owner:from,e,x:e[2],y:e[3],z:e[4],mesh:null,team:e[0]==='o'?e[6]:team};M.set(nid,g);if(e[0]==='g'){}}
    g.e=e;g.tx=e[2];g.ty=e[3];g.tz=e[4];if(e[0]==='o')g.team=e[6]}
  for(const [nid,g] of M)if(!seen.has(nid)){if(g.e[0]==='s'||g.e[0]==='o'||g.e[0]==='r')FX.impact(g.x,(g.e[0]==='r'?groundY(g.x,g.z):g.y)+.2,g.z,elemOfCol(g.e[5]),.7);ghostDrop(g);M.delete(nid)}
}
function netRender(dt){
  if(!NET.live)return;const k=Math.min(1,dt*12);
  for(const a of[...st.mons,...st.allies])if(a.remote&&a.tx!==undefined){a.x+=(a.tx-a.x)*k;a.z+=(a.tz-a.z)*k}
  for(const from in NET.ghosts)for(const g of NET.ghosts[from].values()){if(g.dead){if(g.mesh)g.mesh.visible=false;continue}
    const ty=g.e[0];if(!g.mesh)g.mesh=ghostMesh(g);if(!g.mesh)continue;
    if(ty==='g')continue;
    const lerp=ty==='s'||ty==='o'?Math.min(1,dt*18):k;g.x+=(g.tx-g.x)*lerp;g.y+=(g.ty-g.y)*lerp;g.z+=(g.tz-g.z)*lerp;
    if(ty==='s'||ty==='o'){g.mesh.position.set(g.x,ty==='o'?(g.y>.01?g.y:groundY(g.x,g.z)+1.4):g.y,g.z);{const va=Math.atan2(g.tz-(g.pz??g.z),g.tx-(g.px??g.x));if(isFinite(va)&&(Math.abs(g.tx-(g.px??g.x))+Math.abs(g.tz-(g.pz??g.z)))>.01)g.fa=va;g.px=g.tx;g.pz=g.tz;if(g.mesh.userData.des){g.mesh.rotation.set(0,Math.PI/2-(g.fa||0),0);g.mesh.userData.inner.rotation.z+=dt*6}else animProj(g.mesh,g.fa||0,dt,0)}FX.trail(g.x,ty==='o'?groundY(g.x,g.z)+1.4:g.y,g.z,elemOfCol(g.e[5]),.8)}
    else if(ty==='r'){g.mesh.position.set(g.x,g.y+groundY(g.x,g.z),g.z);FX.trail(g.x,g.y+groundY(g.x,g.z),g.z,elemOfCol(g.e[5]),1.4)}
    else if(ty==='b'){g.mesh.position.set(g.x,g.y,g.z);const kind=g.e[5];if(kind==='wall'){g.mesh.rotation.y=g.e[6];g.mesh.scale.y=Math.max(.02,g.e[8]);}else{g.ry=(g.ry||0)+dt*(g.e[7]===2?8:.4);g.mesh.rotation.set(g.ry*.7,g.ry,0)}}
    else if(ty==='p'){g.mesh.position.set(g.x,groundY(g.x,g.z),g.z);g.mesh.rotation.y=Math.PI/2-g.e[6];if(g.e[5]==='decoy'){const own=actorById(g.owner);g.mesh.visible=!(own&&own.dead)}}
    else if(ty==='u'){g.mesh.position.set(g.x,groundY(g.x,g.z),g.z);g.mesh.scale.y=Math.max(.01,Math.min(1,g.e[6]*2))}
    else if(ty==='n'){g.mesh.position.set(g.x,groundY(g.x,g.z)+.06,g.z);g.mesh.rotation.z=st.t}}
}
// projectiles from the other team that could hit me (for "a projectile comes near" spells)
function netHostileProj(){const L=[];if(!NET.live)return L;for(const from in NET.ghosts)for(const g of NET.ghosts[from].values()){if(g.dead)continue;const ty=g.e[0];
  if(!(ty==='s'||ty==='o'||(ty==='b'&&g.e[7]===2)))continue;if(g.team===st.p.team)continue;L.push(g)}return L}
// walls conjured by other players stop my bolts too
function netWallHit(s){if(!NET.live)return false;for(const from in NET.ghosts)for(const g of NET.ghosts[from].values()){if(g.e[0]!=='b'||g.e[5]!=='wall'||g.e[8]<.6)continue;
  const a=g.e[6];for(let i=-2;i<=2;i++){const cx=g.x+Math.cos(a)*i*1.15,cz=g.z-Math.sin(a)*i*1.15;if(Math.hypot(s.x-cx,s.z-cz)<.95)return true}}return false}
