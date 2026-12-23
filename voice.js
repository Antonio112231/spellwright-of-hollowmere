// Spellwright of Hollowmere: voice chat in online team battles. Players talk straight to each other (WebRTC);
// the battle's own channel carries the hand-shakes. "Nearby" voices get quieter with distance and reach both
// teams; the two team channels are private: only teammates who picked the same channel hear you.
const VC_CHANNELS={near:'Nearby',t1:'Team channel 1',t2:'Team channel 2'};
const VC_RANGE=30; // metres before a nearby voice fades out completely
const VC={slow:{},on:false,mic:null,track:null,muted:false,ch:'near',peers:{},state:{},ctx:null,an:null,level:0,stateT:0,noMic:false};
const ICE={iceServers:[{urls:['stun:stun.l.google.com:19302','stun:stun1.l.google.com:19302']}]};
function vcLive(){return typeof NET!=='undefined'&&NET.live&&NET.matchCh&&arenaOn()&&level&&level.online}
function vcSend(kind,to,data){try{NET.matchCh.send({type:'broadcast',event:'v',payload:{kind,from:NET.me.id,to:to||null,data:data||null}})}catch(e){}}
function vcMyState(){return{on:VC.on,ch:VC.ch,muted:VC.muted||!VC.track}}
// called by net.js when the battle's channel opens, before it subscribes
function voiceBind(ch){ch.on('broadcast',{event:'v'},({payload})=>vcOn(payload).catch(e=>console.warn('voice',e)))}
function teamOf(id){const r=NET.roster&&NET.roster.find(x=>x.id===id);return r?r.team:undefined}
function myTeam(){return teamOf(NET.me.id)}
// ---------- turning voice on and off ----------
async function voiceStart(){
  if(VC.on||!vcLive())return;VC.on=true;VC.noMic=false;VC.asking=true;
  // start listening at once; the microphone joins in when the browser allows it
  vcSend('state',null,vcMyState());vcSend('hello');vcRoute();voiceHud();
  let mic=null;
  try{const ask=navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    mic=await Promise.race([ask,new Promise((_,no)=>setTimeout(()=>no(new Error('slow')),20000))]);
    if(!VC.on){for(const t of mic.getTracks())t.stop();return}}
  catch(e){}
  VC.asking=false;if(!VC.on)return;
  if(mic){VC.mic=mic;VC.track=mic.getAudioTracks()[0];
    try{VC.ctx=VC.ctx||new (window.AudioContext||window.webkitAudioContext)();const src=VC.ctx.createMediaStreamSource(mic);VC.an=VC.ctx.createAnalyser();VC.an.fftSize=512;src.connect(VC.an)}catch(e){}
    banner(`Voice on: ${VC_CHANNELS[VC.ch]}. M mutes, N changes channel`)}
  else{VC.noMic=true;banner('No microphone, so you can listen but not talk')}
  VC.track&&(VC.track.enabled=!VC.muted);vcSend('state',null,vcMyState());vcRoute();voiceHud()}
function voiceStop(){
  for(const id in VC.peers)vcDrop(id);VC.peers={};VC.state={};VC.slow={};
  if(VC.mic){for(const t of VC.mic.getTracks())t.stop()}VC.mic=null;VC.track=null;VC.an=null;
  if(VC.on&&vcLive())vcSend('state',null,{on:false});VC.on=false;VC.asking=false;voiceHud()}
function voiceMute(){if(!VC.on){voiceStart();return}if(VC.asking)return;if(!VC.track){banner('No microphone, so you can listen but not talk');return}
  VC.muted=!VC.muted;VC.track.enabled=!VC.muted;banner(VC.muted?'Microphone muted':'Microphone on');vcSend('state',null,vcMyState());vcRoute();voiceHud()}
function voiceChannel(c){VC.ch=VC_CHANNELS[c]?c:'near';banner(VC.ch==='near'?'Nearby: everyone close to you hears you':`${VC_CHANNELS[VC.ch]}: only teammates on this channel hear you`);
  vcSend('state',null,vcMyState());vcRoute();voiceHud()}
function voiceKey(code){if(!vcLive())return false;
  if(code==='KeyM'){voiceMute();return true}
  if(code==='KeyN'){const ks=Object.keys(VC_CHANNELS);voiceChannel(ks[(ks.indexOf(VC.ch)+1)%ks.length]);if(!VC.on)voiceStart();return true}
  return false}
// ---------- the hand-shakes between two players ----------
async function vcOn(m){
  if(!m||!vcLive()||m.from===NET.me.id||(m.to&&m.to!==NET.me.id))return;const id=m.from;
  if(!NET.roster||!NET.roster.some(r=>r.id===id))return;
  if(m.kind==='hello'){if(VC.on)vcSend('state',id,vcMyState());return}
  if(m.kind==='state'){const d=m.data||{};VC.state[id]={on:!!d.on,ch:VC_CHANNELS[d.ch]?d.ch:'near',muted:!!d.muted};
    if(!d.on){vcDrop(id);return}
    if(VC.on&&!VC.peers[id]&&NET.me.id<id)await vcCall(id);vcRoute();voiceHud();return}
  if(!VC.on)return;
  if(m.kind==='offer'){if(VC.peers[id]&&VC.peers[id].pc.connectionState!=='connected')vcDrop(id);const P=vcPeer(id);await P.pc.setRemoteDescription(m.data);vcAttach(P);const a=await P.pc.createAnswer();await P.pc.setLocalDescription(a);await vcGathered(P.pc);vcSend('answer',id,P.pc.localDescription.toJSON());vcFlushIce(P);return}
  if(m.kind==='answer'){const P=VC.peers[id];if(P&&P.pc.signalingState==='have-local-offer'){await P.pc.setRemoteDescription(m.data);vcFlushIce(P)}return}
  if(m.kind==='ice'){const P=VC.peers[id]||vcPeer(id);if(P.pc.remoteDescription)try{await P.pc.addIceCandidate(m.data)}catch(e){}else P.ice.push(m.data)}
}
async function vcFlushIce(P){for(const c of P.ice.splice(0))try{await P.pc.addIceCandidate(c)}catch(e){}}
function vcPeer(id){if(VC.peers[id])return VC.peers[id];
  const pc=new RTCPeerConnection(ICE),P={id,pc,ice:[],audio:null,tx:null,sending:false,t0:Date.now()};VC.peers[id]=P;
  pc.ontrack=e=>{const s=e.streams[0]||new MediaStream([e.track]);if(!P.audio){P.audio=new Audio();P.audio.autoplay=true}P.audio.srcObject=s;P.audio.volume=0;P.audio.play().catch(()=>{})};
  pc.onconnectionstatechange=()=>{if(pc.connectionState==='failed'){vcDrop(id);if(VC.state[id]&&VC.state[id].on&&NET.me.id<id)setTimeout(()=>{if(VC.on&&!VC.peers[id])vcCall(id)},3000)}voiceHud()};
  return P}
// one two-way audio line per player; what we send on it is switched on and off by vcRoute
function vcAttach(P){if(P.tx)return;const t=P.pc.getTransceivers().find(x=>x.receiver.track&&x.receiver.track.kind==='audio');
  P.tx=t||P.pc.addTransceiver('audio',{direction:'sendrecv'});try{P.tx.direction='sendrecv'}catch(e){}vcRoute()}
// the network routes are gathered first and sent inside the offer or answer, so each link needs only two messages
function vcGathered(pc){return new Promise(ok=>{if(pc.iceGatheringState==='complete')return ok();const t=setTimeout(ok,3000);
  pc.addEventListener('icegatheringstatechange',()=>{if(pc.iceGatheringState==='complete'){clearTimeout(t);ok()}})})}
async function vcCall(id){const P=vcPeer(id);vcAttach(P);const o=await P.pc.createOffer();await P.pc.setLocalDescription(o);await vcGathered(P.pc);vcSend('offer',id,P.pc.localDescription.toJSON())}
function vcDrop(id){const P=VC.peers[id];if(!P)return;try{P.pc.close()}catch(e){}if(P.audio){P.audio.srcObject=null}delete VC.peers[id]}
// who may hear me: everyone when I talk nearby; on a team channel, only teammates on the same channel
function vcAllowed(id){if(!VC.track||VC.muted)return false;if(VC.ch==='near')return true;const s=VC.state[id];return teamOf(id)===myTeam()&&!!s&&s.ch===VC.ch}
function vcRoute(){for(const id in VC.peers){const P=VC.peers[id];if(!P.tx)continue;const want=vcAllowed(id);if(want===P.sending)continue;P.sending=want;P.tx.sender.replaceTrack(want?VC.track:null).catch(()=>{})}}
// ---------- how loud each voice is, every frame ----------
function vcWhere(id){const a=typeof actorById==='function'&&actorById(id);return a?{x:a.x,z:a.z}:null}
function voiceTick(dt){
  if(!VC.on){voiceHud();return}if(!vcLive()){voiceStop();return}
  VC.stateT-=dt;if(VC.stateT<=0){VC.stateT=5;vcSend('state',null,vcMyState())}
  const me=st.p;
  // a link that has not come up after 20 seconds is started again (by the player with the smaller id)
  for(const id in VC.peers){const P=VC.peers[id];if(P.pc.connectionState!=='connected'&&Date.now()-P.t0>20000){VC.slow[id]=1;if(NET.me.id<id&&VC.state[id]&&VC.state[id].on){vcDrop(id);vcCall(id).catch(()=>{})}else P.t0=Date.now()}else if(P.pc.connectionState==='connected')delete VC.slow[id]}
  for(const id in VC.peers){const P=VC.peers[id];if(!P.audio)continue;const s=VC.state[id]||{ch:'near'};let v=0;
    if(s.ch==='near'){const w=vcWhere(id);if(w){const d=Math.hypot(w.x-me.x,w.z-me.z);v=Math.pow(Math.max(0,1-d/VC_RANGE),1.6)}}
    else if(teamOf(id)===myTeam()&&s.ch===VC.ch)v=1;
    P.audio.volume=Math.max(0,Math.min(1,v));P.vol=v}
  if(VC.an){const a=new Uint8Array(VC.an.fftSize);VC.an.getByteTimeDomainData(a);let m=0;for(const x of a)m=Math.max(m,Math.abs(x-128));VC.level=VC.level*.8+(m/128)*.2}
  voiceHud()}
setInterval(()=>{try{voiceTick(.1)}catch(e){console.warn(e)}},100);
// ---------- the voice bar in the corner of the screen ----------
let vcLastHtml='';
function vcSet(el,h){if(h!==vcLastHtml){vcLastHtml=h;el.innerHTML=h}}
function voiceHud(){const el=$('voicebar');if(!el)return;if(!vcLive()){el.hidden=true;return}el.hidden=false;
  const others=Object.entries(VC.state).filter(([id,s])=>s.on);
  if(!VC.on){vcSet(el,`<button class="vbtn" data-v="on">Join voice</button><span>${others.length?`${others.length} ${others.length===1?'player is':'players are'} talking. `:''}Press <kbd>M</kbd> to join</span>`);return}
  const talk=VC.track&&!VC.muted&&VC.level>.06;
  const ppl=others.map(([id,s])=>{const r=NET.roster.find(x=>x.id===id),P=VC.peers[id],mate=teamOf(id)===myTeam(),hear=P&&P.vol>.02,c=P?P.pc.connectionState:'new';
    return`<li class="${hear?'hear':''}">${esc(r?r.name:'Player')} <i>${s.ch==='near'?'nearby':mate?esc(VC_CHANNELS[s.ch].replace('Team channel','team ch.')):'team talk'}${s.muted?', muted':''}${c==='connected'?'':c==='failed'||VC.slow[id]?', can’t connect yet':', connecting'}</i></li>`}).join('');
  vcSet(el,`<div class="vrow"><span class="vdot${talk?' talk':''}"></span><b>${VC.asking?'Allow the microphone…':VC.noMic?'Listening':VC.muted?'Muted':'Talking'}</b>
    <select class="vsel" aria-label="Voice channel">${Object.entries(VC_CHANNELS).map(([k,n])=>`<option value="${k}"${k===VC.ch?' selected':''}>${n}</option>`).join('')}</select>
    <button class="vbtn" data-v="mute">${VC.muted?'Unmute':'Mute'}</button><button class="vbtn" data-v="off">Leave voice</button></div>
    <div class="vhelp"><kbd>M</kbd> mute · <kbd>N</kbd> next channel</div>${ppl?`<ul>${ppl}</ul>`:'<div class="vhelp">Nobody else has joined voice yet.</div>'}`)}
// act on the press itself (not the click), so the bar redrawing between press and release can't swallow it
let vcPressT=0;
function vcPress(e){const b=e.target.closest&&e.target.closest('#voicebar [data-v]');if(!b)return;e.preventDefault();e.stopPropagation();
  if(e.type==='click'&&performance.now()-vcPressT<600)return;if(e.type==='pointerdown')vcPressT=performance.now();
  const v=b.dataset.v;if(v==='on')voiceStart();else if(v==='mute')voiceMute();else if(v==='off')voiceStop();b.blur()}
document.addEventListener('pointerdown',vcPress,true);document.addEventListener('click',vcPress,true);
document.addEventListener('change',e=>{if(e.target.closest&&e.target.closest('#voicebar .vsel')){voiceChannel(e.target.value);e.target.blur()}});
