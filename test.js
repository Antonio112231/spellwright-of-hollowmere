// Spellwright of Hollowmere: a self-playing test, only with ?autotest in the address.
(function(){
  if(!/[?&]autotest/.test(location.search))return;
  const NINE=['Boulder sling','Stone wall burst','Storm bubble','Portal loop','Hanging boulder','Mirror veil','Frog curse','Arrow ward','Seeking swords'];
  setTimeout(()=>{for(const n of NINE)if(!spells.some(s=>s.name===n)){const s=norm(clone(PRESETS[n]));s.key='';spells.push(s)}renderSlots();dbg('autotest: '+spells.length+' spells')},500);
  addEventListener('error',e=>dbg('page error '+e.message));
  addEventListener('pointerdown',e=>{const t=e.target;dbg('press on '+(t.id||t.className||t.tagName)+' '+(t.dataset&&t.dataset.v||''))},true);
  addEventListener('click',e=>{const t=e.target;dbg('click on '+(t.id||t.className||t.tagName))},true);
  let k=0,lastLog=0,strafe=1,sT=0,cast=0;
  setInterval(()=>{try{
    if(!st||!level||demo)return;const p=st.p;
    if(Date.now()-lastLog>3000){lastLog=Date.now();dbg(`[${level.kind}] ${A?`R${A.round} ${A.phase} ${A.score.join('-')} `:''}hp ${Math.round(p.hp)} mana ${Math.round(p.mana)} foes ${st.mons.filter(m=>m.hp>0).length} mates ${st.allies.filter(a=>a.hp>0).length} objs ${st.objs.length} shots ${st.shots.length} orbs ${st.orbs.length} pets ${st.pets.length} portals ${st.portals.length} threads ${st.threads.length}${p.dead?' DEAD':''}${p.morphT>0?' FROG':''}`)}
    if(/[?&]autovoice/.test(location.search)&&typeof VC!=='undefined'&&!VC.on&&!window._vjoined&&vcLive()){window._vjoined=1;voiceStart()}
    if(/[?&]autovoice=t1/.test(location.search)&&typeof VC!=='undefined'&&VC.on&&VC.ch!=='t1'&&!window._vch&&Date.now()-(window._vlog||0)>2000&&window._vlog){window._vch=1;voiceChannel('t1')}
    if(typeof VC!=='undefined'&&VC.on&&Date.now()-(window._vlog||0)>4000){window._vlog=Date.now();dbg('voice '+(Object.values(VC.peers).map(P=>P.id.slice(0,4)+' sig '+P.pc.signalingState+' ice '+P.pc.iceConnectionState+' gath '+P.pc.iceGatheringState+' conn '+P.pc.connectionState+' rx '+(P.audio?'yes':'no')+' cand local '+((P.pc.localDescription&&P.pc.localDescription.sdp.match(/a=candidate/g))||[]).length+' remote '+((P.pc.remoteDescription&&P.pc.remoteDescription.sdp.match(/a=candidate/g))||[]).length).join('; ')||'no peers'))}
    if(st.state!=='play'||paused||p.dead)return;
    const t=st.mons.filter(m=>m.hp>0).sort((a,b)=>dist(p,a)-dist(p,b))[0];if(!t){pad.x=pad.y=0;return}
    yaw=ang(p,t);pitch=-Math.atan2(1.4,Math.max(2,dist(p,t)));
    sT-=.1;if(sT<=0){sT=1+Math.random()*2;strafe=Math.random()<.5?-1:1}pad.x=strafe*.7;pad.y=dist(p,t)>14?-.6:dist(p,t)<7?.6:0;
    cast-=.1;if(cast<=0){cast=1.3;const order=[...NINE,'Fireball','Frost fan','Mending light'];const n=order[k++%order.length];const i=spells.findIndex(s=>s.name===n);
      if(i>=0){const before=p.mana;castSpell(i);dbg(`cast ${n}: ${before-p.mana>0?'ok, '+Math.round(before-p.mana)+' mana':'skipped (mana '+Math.round(before)+')'}`)}}
  }catch(e){dbg('autotest error '+e.message+' '+(e.stack||'').split('\n')[1])}},100);
})();
