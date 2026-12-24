// Battle of Wands: sound effects. Every sound is made in code with the browser's Web Audio (no sound files),
// so there is nothing to download and no licences to worry about. Volume and mute live in Settings.
const SFX={ctx:null,out:null,noise:null,vol:.7,mute:false,last:{},voices:0};
(function(){try{const s=JSON.parse(localStorage.getItem('bow-sound')||'{}');if(typeof s.vol==='number')SFX.vol=Math.max(0,Math.min(1,s.vol));SFX.mute=!!s.mute}catch(e){}})();
function sfxSave(){try{localStorage.setItem('bow-sound',JSON.stringify({vol:SFX.vol,mute:SFX.mute}))}catch(e){}}
function sfxVol(){if(SFX.out)SFX.out.gain.value=SFX.mute?0:SFX.vol*SFX.vol}
// browsers only allow sound after the player clicks or presses a key
function sfxWake(){if(SFX.ctx){if(SFX.ctx.state==='suspended')SFX.ctx.resume();return}
  const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;
  try{const c=new AC();SFX.ctx=c;
    const comp=c.createDynamicsCompressor();comp.threshold.value=-14;comp.ratio.value=6;comp.connect(c.destination);
    SFX.out=c.createGain();SFX.out.connect(comp);sfxVol();
    const n=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;SFX.noise=n}catch(e){SFX.ctx=null}}
addEventListener('pointerdown',sfxWake,true);addEventListener('keydown',sfxWake,true);
// can this sound play now? keeps busy fights from turning into a roar
function sfxOk(k,gap){if(!SFX.ctx||SFX.mute||SFX.vol<=0||SFX.ctx.state!=='running')return false;const t=SFX.ctx.currentTime;if(SFX.voices>40)return false;if(SFX.last[k]&&t-SFX.last[k]<gap)return false;SFX.last[k]=t;return true}
// how loud a sound at x,z is for this player
function sfxNear(x,z){try{if(x===undefined||!st||!st.p)return 1;const d=Math.hypot(x-st.p.x,z-st.p.z);if(d>70)return 0;return 1/(1+d/10)}catch(e){return 1}}
function sfxEnv(g,t,a,peak,dec){g.gain.setValueAtTime(0.0001,t);g.gain.exponentialRampToValueAtTime(Math.max(.0002,peak),t+a);g.gain.exponentialRampToValueAtTime(.0001,t+a+dec)}
function sfxVoice(dur){SFX.voices++;setTimeout(()=>SFX.voices--,dur*1000+60)}
function sfxTone(type,f0,f1,dur,peak,at,dest){const c=SFX.ctx,t=c.currentTime+(at||0),o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f0,t);if(f1)o.frequency.exponentialRampToValueAtTime(Math.max(20,f1),t+dur);sfxEnv(g,t,.01,peak,dur);o.connect(g);g.connect(dest||SFX.out);o.start(t);o.stop(t+dur+.05);sfxVoice(dur)}
function sfxHiss(ft,f0,f1,q,dur,peak,at,att){const c=SFX.ctx,t=c.currentTime+(at||0),s=c.createBufferSource(),f=c.createBiquadFilter(),g=c.createGain();s.buffer=SFX.noise;s.loop=true;f.type=ft;f.Q.value=q||1;f.frequency.setValueAtTime(f0,t);if(f1)f.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);sfxEnv(g,t,att||.005,peak,dur);s.connect(f);f.connect(g);g.connect(SFX.out);s.start(t,Math.random()*1.5);s.stop(t+dur+.05);sfxVoice(dur)}
// each kind of magic sounds a little different
const SFX_EL={
  fire:v=>{sfxHiss('bandpass',600,2400,.8,.35,.5*v,0,.04);sfxHiss('lowpass',900,200,1,.45,.35*v,.02);sfxTone('sawtooth',180,90,.25,.08*v)},
  frost:v=>{sfxHiss('highpass',5000,8000,1,.3,.25*v,0,.03);[1320,1760,2217].forEach((f,i)=>sfxTone('sine',f,f*1.02,.4,.07*v,i*.03))},
  storm:v=>{sfxHiss('highpass',2500,600,.7,.18,.5*v);sfxTone('square',880,110,.18,.06*v)},
  life:v=>{[523,659,784].forEach((f,i)=>sfxTone('sine',f,0,.5,.09*v,i*.05))},
  water:v=>{sfxHiss('bandpass',400,1400,3,.3,.4*v,0,.02);sfxTone('sine',300,700,.18,.08*v)},
  earth:v=>{sfxTone('sine',120,45,.35,.35*v);sfxHiss('lowpass',500,120,1,.3,.4*v)},
  poison:v=>{sfxHiss('bandpass',300,900,4,.35,.35*v,0,.03);sfxTone('triangle',220,160,.3,.08*v)},
  arcane:v=>{sfxTone('sine',440,1320,.3,.12*v);sfxTone('triangle',660,1980,.3,.06*v,.02);sfxHiss('bandpass',2000,5000,2,.25,.2*v,0,.03)}};
const SND={
  cast(el){if(!sfxOk('cast',.06))return;(SFX_EL[el]||SFX_EL.arcane)(1)},
  impact(x,z,el,sc){const v=sfxNear(x,z)*Math.min(1.6,sc||1);if(v<.03||!sfxOk('imp',.035))return;sfxTone('sine',160,50,.18,.35*v);sfxHiss('lowpass',2400,300,1,.2,.45*v);if(el==='frost')sfxTone('sine',1900,1500,.2,.05*v);if(el==='storm')sfxHiss('highpass',3000,0,1,.1,.3*v)},
  explode(x,z,r){const v=sfxNear(x,z)*Math.min(1.5,.6+(r||2)*.15);if(v<.03||!sfxOk('boom',.08))return;sfxTone('sine',90,30,.9,.7*v);sfxHiss('lowpass',1800,90,.7,1.1,.8*v);sfxHiss('bandpass',300,80,1,.6,.4*v,.03)},
  zap(x,z){const v=sfxNear(x,z);if(v<.03||!sfxOk('zap',.05))return;sfxHiss('highpass',4000,900,.8,.22,.6*v);sfxTone('sawtooth',1200,80,.2,.08*v);sfxHiss('lowpass',300,80,1,.5,.3*v,.08)},
  chime(x,z){const v=sfxNear(x,z);if(v<.05||!sfxOk('chime',.12))return;[784,1175].forEach((f,i)=>sfxTone('sine',f,0,.6,.06*v,i*.06))},
  splash(x,z){const v=sfxNear(x,z);if(v<.05||!sfxOk('splash',.1))return;sfxHiss('bandpass',900,300,1.5,.4,.5*v,0,.01)},
  rubble(x,z){const v=sfxNear(x,z);if(v<.05||!sfxOk('rubble',.08))return;for(let i=0;i<4;i++)sfxTone('sine',140+Math.random()*80,60,.12,.15*v,i*.05);sfxHiss('lowpass',700,150,1,.4,.3*v)},
  hurt(){if(!sfxOk('hurt',.12))return;sfxTone('sine',140,60,.2,.5);sfxTone('square',240,110,.14,.06);sfxHiss('lowpass',1200,200,1,.15,.3)},
  heal(){if(!sfxOk('heal',.25))return;[523,784,1047].forEach((f,i)=>sfxTone('sine',f,0,.45,.08,i*.07))},
  noMana(){if(!sfxOk('nomana',.3))return;sfxTone('square',110,100,.18,.06);sfxTone('square',98,90,.18,.06,.1)},
  ko(){if(!sfxOk('ko',.1))return;[659,880,1175].forEach((f,i)=>sfxTone('triangle',f,0,.3,.1,i*.06))},
  down(){if(!sfxOk('down',.3))return;sfxTone('sawtooth',300,70,.8,.1);sfxHiss('lowpass',800,100,1,.7,.25)},
  banner(){if(!sfxOk('banner',.4))return;sfxTone('sine',196,0,1.4,.16);sfxTone('sine',294,0,1.4,.08,.02);sfxHiss('bandpass',1200,400,2,.8,.06,0,.05)},
  win(){if(!sfxOk('end',1))return;[523,659,784,1047].forEach((f,i)=>sfxTone('triangle',f,0,.6,.12,i*.12));sfxTone('sine',1047,0,1.4,.08,.5)},
  lose(){if(!sfxOk('end',1))return;[392,330,262,196].forEach((f,i)=>sfxTone('triangle',f,0,.6,.1,i*.16))},
  click(){if(!sfxOk('click',.04))return;sfxTone('sine',1400,900,.05,.05)}};
// count what was asked for, so a test can check the hooks
SFX.calls={};for(const k in SND){const f=SND[k];SND[k]=function(){SFX.calls[k]=(SFX.calls[k]||0)+1;return f.apply(this,arguments)}}
// hook the sounds onto what the game already does
(function(){
  const wrap=(name,before)=>{const o=globalThis[name];if(typeof o!=='function')return;globalThis[name]=function(){try{before.apply(this,arguments)}catch(e){}return o.apply(this,arguments)}};
  if(typeof FX!=='undefined'){
    const fw=(k,f)=>{const o=FX[k];if(typeof o!=='function')return;FX[k]=function(){try{f.apply(this,arguments)}catch(e){}return o.apply(this,arguments)}};
    fw('impact',(x,y,z,el,sc)=>SND.impact(x,z,el,sc));
    fw('explode',(x,y,z,r)=>SND.explode(x,z,r));
    fw('lightning',(x1,y1,z1,x2,y2,z2)=>SND.zap(x2,z2));
    fw('pillar',(x,z)=>SND.chime(x,z));
    fw('splash',(x,y,z)=>SND.splash(x,z));
    fw('debris',(x,y,z,col,n)=>{if((n||0)>=6)SND.rubble(x,z)})}
  // casting: only when the spell really went off (it used mana)
  const oc=globalThis.castSpell;if(typeof oc==='function')globalThis.castSpell=function(i){const m0=st&&st.p?st.p.mana:0;const r=oc.apply(this,arguments);try{if(st&&st.p&&st.p.mana<m0-.4){const c=spellColor(spells[i]);SND.cast(typeof elemOfCol==='function'?elemOfCol(c):'arcane')}}catch(e){}return r};
  wrap('num',(x,y,z,t)=>{if(t==='Not enough mana')SND.noMana()});
  wrap('hurtPlayer',d=>{if(d>0&&st&&st.p&&!st.p.dead&&!demo)SND.hurt()});
  wrap('healMe',n=>{if(n>0&&st&&st.p&&!st.p.dead)SND.heal()});
  wrap('feed',(by,victim)=>{if(by==='me')SND.ko();else if(victim==='me')SND.down()});
  wrap('banner',()=>SND.banner());
  wrap('showOv',h=>{if(/Victory|cleared|safe/i.test(h))SND.win();else if(/Defeat|fell|lost|over/i.test(h))SND.lose()});
  document.addEventListener('click',e=>{if(e.target.closest&&e.target.closest('.mi,.sb,.tb'))SND.click()},true);
})();
// Settings: volume and mute
(function(){const p=document.getElementById('hp_settings');if(!p)return;const d=document.createElement('div');
  d.innerHTML=`<h3>Sound</h3><div class="row" style="align-items:center;gap:12px"><label style="display:flex;align-items:center;gap:8px">Volume <input type="range" id="sfxvol" min="0" max="100" step="5" aria-label="Sound volume" style="width:180px"></label><label style="display:flex;align-items:center;gap:6px"><input type="checkbox" id="sfxmute"> Mute game sounds</label></div><p class="help">Voice chat has its own controls in the match.</p>`;
  p.appendChild(d);const v=document.getElementById('sfxvol'),m=document.getElementById('sfxmute');v.value=Math.round(SFX.vol*100);m.checked=SFX.mute;
  v.addEventListener('input',()=>{SFX.vol=v.value/100;sfxVol();sfxSave()});v.addEventListener('change',()=>{sfxWake();SND.click()});
  m.addEventListener('change',()=>{SFX.mute=m.checked;sfxVol();sfxSave()})})();
