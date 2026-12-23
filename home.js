// Spellwright of Hollowmere: the home screen, the campaign, custom maps and the map maker.
let homeOn=false,makerOn=false,camp=loadCamp(),myMaps=loadMaps();
const STAND=()=>({kind:'stand',name:'Last stand',intro:'You are the last Spellwright of Hollowmere. Hold the island through four waves of bog creatures, ending with the Hollowbark Elder.',map:HOLLOWMERE()});
const mapKey=m=>JSON.stringify([m.theme,m.props,m.ter||null]);
function ensureWorld(m){const k=mapKey(m);if(R3&&W3.key!==k){buildWorld(m);W3.key=k}}
// ---------- moving between the menu and play ----------
function goHome(){
  if(bookOpen)closeBook();if(document.pointerLockElement)document.exitPointerLock?.();
  makerOn=false;$('maker').hidden=true;$('ov').hidden=true;document.body.classList.remove('making');
  const lv=STAND();ensureWorld(lv.map);newGame(lv);demo=true;st.state='play';paused=false;camMode='first';
  homeOn=true;document.body.classList.add('home');$('home').hidden=false;showPanel(null);renderSlots();
}
let lastPlayed='';
function playLevel(lv){
  lastPlayed=[lv.kind,lv.name,lv.mode||'',lv.online?'online':''].filter(Boolean).join(' · ');
  homeOn=false;makerOn=false;demo=false;document.body.classList.remove('home');$('home').hidden=true;$('maker').hidden=true;
  ensureWorld(lv.map);newGame(lv);yaw=-Math.PI/2;pitch=-.12;
  if(lv.kind==='arena'){const mine=lv.roster.find(r=>r.me),n=lv.size||Math.max(...[0,1].map(t=>lv.roster.filter(r=>r.team===t).length));
    if(lv.explore){showOv(lv.name,'Walk or fly around this arena with nobody else here. Press G to fly, Space to rise and C to sink. Press P for the menu when you are done.','Start exploring');return}
    const MD=MODES[lv.mode]||MODES.elim;
    if(lv.online){$('ov').hidden=true;lockMouse();banner(`${lv.name}: ${MD.n}, get ready`);return}
    showOv(`${lv.name}: ${MD.n}`,`${n} against ${n}. You fight for ${TEAMS[mine.team].n}. ${MD.d}`,'Begin');return}
  const w=lv.map.waves.length;
  showOv(lv.name,(lv.intro?lv.intro+' ':'')+`${w} wave${w>1?'s':''}. You start with ${lv.map.rules.mana} mana, which refills ${lv.map.rules.regen} a second, and ${lv.map.rules.hp} health.`,'Begin');
}
function campNext(){if(!level||level.kind!=='campaign')return null;const i=CAMPAIGN.findIndex(c=>c.id===level.id);return i>=0&&i<CAMPAIGN.length-1?CAMPAIGN[i+1]:null}
function campLevel(c){return{kind:'campaign',id:c.id,name:c.name,intro:c.intro,map:c.map()}}
// ---------- menu ----------
function showPanel(id){for(const p of['arena','online','campaign','maps','explore','settings','how','feedback'])$('hp_'+p).hidden=p!==id;document.querySelectorAll('.mi').forEach(b=>b.classList.toggle('on',b.dataset.go===id));
  if(id==='campaign')renderCamp();if(id==='maps')renderMaps();if(id==='arena')renderArenas();if(id==='explore')renderExplore();if(id==='settings')renderSettings();if(id==='online'){renderOnline();poll();schedulePoll()}}
function renderArenas(){const sel=$('aremap');if(!sel.options.length)sel.innerHTML=ARENAS().map(m=>`<option>${esc(m.name)}</option>`).join('');
  const ms=$('aremode');if(!ms.options.length)ms.innerHTML=Object.entries(MODES).map(([k,m])=>`<option value="${k}">${esc(m.n)}</option>`).join('');$('aremoded').textContent=MODES[ms.value].d}
$('aremode').addEventListener('change',()=>{$('aremoded').textContent=MODES[$('aremode').value].d});
$('areexplore').onclick=()=>playLevel(exploreLevel(arenaByName($('aremap').value)));
function renderExplore(){$('explorelist').innerHTML=ARENAS().map((m,i)=>`<div class="frow"><b>${esc(m.name)}</b><span class="tag">${esc((THEMES[m.theme]||{}).n||'')} · ${(m.solids||[]).length} pieces to climb and break</span><button class="sb p" data-ex="${i}">Walk around</button></div>`).join('')}
$('explorelist').addEventListener('click',e=>{const b=e.target.closest('[data-ex]');if(b)playLevel(exploreLevel(ARENAS()[+b.dataset.ex]))});
function renderSettings(){for(const r of document.querySelectorAll('input[name=aimmode]'))r.checked=r.value===aimMode}
document.addEventListener('change',e=>{if(e.target.name==='aimmode')setAimMode(e.target.value)});
// bug reports and ideas go to the game's database, where the makers read them
$('fbtext').addEventListener('input',()=>{$('fbcount').textContent=`${$('fbtext').value.length} / 1500`});
$('fbsend').onclick=async()=>{const t=$('fbtext').value.trim(),kind=(document.querySelector('input[name=fbkind]:checked')||{}).value||'bug';
  if(t.length<3){$('fbmsg').textContent='Write a little more first.';return}
  $('fbsend').disabled=true;$('fbmsg').textContent='Sending…';
  try{await rpc('sw_feedback',{p_kind:kind,p_message:t,p_context:(lastPlayed||'menu')+` · ${innerWidth}x${innerHeight} · aim ${typeof aimMode!=='undefined'?aimMode:''}`,p_token:(typeof NET!=='undefined'&&NET.token)||null});
    $('fbtext').value='';$('fbcount').textContent='0 / 1500';$('fbmsg').textContent=kind==='bug'?'Thanks, your bug report was sent.':'Thanks, your idea was sent.'}
  catch(e){$('fbmsg').textContent='It didn’t send: '+(e&&e.message||'something went wrong').replace(/\.$/,'')+'. Your words are still in the box, so you can try again.'}
  $('fbsend').disabled=false};
$('arenago').onclick=()=>playLevel(offlineArena(arenaByName($('aremap').value),+$('aresize').value,0,$('aremode').value));
document.querySelector('.menu').addEventListener('click',e=>{const b=e.target.closest('.mi');if(!b)return;const g=b.dataset.go;
  if(g==='play')playLevel(STAND());
  else if(g==='maker')openMaker(null);
  else if(g==='workshop'){openBook();showWorkshop(true)}
  else if(g==='book')openBook();
  else showPanel($('hp_'+g).hidden?g:null)});
function renderCamp(){
  $('camplist').innerHTML=CAMPAIGN.map((c,i)=>{const done=!!camp.done[c.id],open=i===0||!!camp.done[CAMPAIGN[i-1].id];
    return`<div class="lv${done?' done':''}${open?'':' locked'}"><span class="n">${i+1}</span><div><b>${esc(c.name)}</b> <span class="tag">${done?'Done':open?'Ready':'Locked'}</span></div><button class="sb${open?' p':''}" data-c="${i}"${open?'':' disabled'}>${done?'Play again':'Play'}</button><p>${esc(c.intro)}</p></div>`}).join('');
}
$('camplist').addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(b&&!b.disabled)playLevel(campLevel(CAMPAIGN[+b.dataset.c]))});
function renderMaps(){
  const ex=EXAMPLE_MAPS();
  const row=(m,i,mine)=>`<div class="lv"><span class="n">${mine?i+1:'·'}</span><div><b>${esc(m.name)}</b> <span class="tag">${mine?'Yours':'Example'} · ${esc(THEMES[m.theme].n)} · ${m.waves.length} wave${m.waves.length>1?'s':''}</span></div>
    <div class="acts2"><button class="sb p" data-play="${mine?'m':'e'}${i}">Play</button><button class="sb" data-edit="${mine?'m':'e'}${i}">${mine?'Edit':'Copy and edit'}</button>${mine?`<button class="sb" data-share="${i}">Share</button><button class="sb" data-del="${i}">Delete</button>`:''}</div></div>`;
  $('maplist').innerHTML=(myMaps.length?'':'<p class="help" style="margin-top:12px">You haven’t made a map yet. Press New map to start one.</p>')+myMaps.map((m,i)=>row(m,i,true)).join('')+ex.map((m,i)=>row(m,i,false)).join('');
}
let mapDelArm=-1,mapDelT=0;
$('maplist').addEventListener('click',e=>{const t=e.target.closest('button');if(!t)return;const ex=EXAMPLE_MAPS();const pick=s=>s[0]==='m'?myMaps[+s.slice(1)]:ex[+s.slice(1)];
  if(t.dataset.play){const m=pick(t.dataset.play);playLevel({kind:'custom',name:m.name,map:m,mine:t.dataset.play[0]==='m'?+t.dataset.play.slice(1):-1})}
  else if(t.dataset.edit){const mine=t.dataset.edit[0]==='m';openMaker(mine?+t.dataset.edit.slice(1):null,mine?null:pick(t.dataset.edit))}
  else if(t.dataset.share!==undefined){const i=+t.dataset.share;const box=document.createElement('div');box.innerHTML=`<textarea class="code" readonly aria-label="Map code to copy">${esc(encodeMap(myMaps[i]))}</textarea><p class="help">Copy this code and send it to a friend. They can add it with “Add a map from code”.</p>`;t.closest('.lv').appendChild(box);box.querySelector('textarea').select();t.disabled=true}
  else if(t.dataset.del!==undefined){const i=+t.dataset.del;if(mapDelArm!==i||Date.now()-mapDelT>3000){mapDelArm=i;mapDelT=Date.now();t.textContent='Tap again to delete';return}myMaps.splice(i,1);saveMaps(myMaps);mapDelArm=-1;renderMaps()}});
$('loadmapbtn').onclick=()=>{$('loadmapbox').hidden=!$('loadmapbox').hidden;$('mapmsg').textContent=''};
$('loadmap').onclick=()=>{const m=decodeMap($('mapcodein').value);if(!m){$('mapmsg').textContent='That code didn’t work. Check you copied all of it.';return}
  let n=m.name,k=2;while(myMaps.some(x=>x.name===n))n=`${m.name} ${k++}`;m.name=n;myMaps.unshift(m);saveMaps(myMaps);$('mapcodein').value='';$('mapmsg').textContent=`Added “${m.name}”.`;renderMaps()};
$('newmap').onclick=()=>openMaker(null);
// ---------- map maker ----------
const MK={map:null,idx:-1,tool:'move',sel:null,drag:null,size:1,turn:0,k:1,cx:0,cy:0,dirty:false};
const TOOLS=[['move','Move','#f1e8d6'],['pine','Pine tree','#2f6a3c'],['oak','Round tree','#4f8a3a'],['bush','Bush','#6fa83a'],['rock','Mossy rock','#8d9496'],['stone','Standing stone','#a8b0b4'],['wall','Stone wall','#b9b2a2'],['crystal','Glow crystal','#8fe3ff'],['mush','Mushrooms','#5cc8ff'],['lantern','Lantern post','#ffc46b'],['spawn','Monster gate','#e8465e'],['start','Your start','#5b8cff'],['erase','Eraser','#ff9a6a']];
$('mtheme').innerHTML=Object.entries(THEMES).map(([k,t])=>`<option value="${k}">${esc(t.n)}</option>`).join('');
$('mtools').innerHTML='<h3>Place</h3>'+TOOLS.map(([k,n,c])=>`<button class="mtool" data-t="${k}"><i style="background:${c}"></i>${esc(n)}</button>`).join('')+
  '<h3>Next item</h3><label>Size <b id="msizev">1</b><input type="range" id="msize" min="0.4" max="2.5" step="0.1" value="1"></label><label>Turn <b id="mturnv">0°</b><input type="range" id="mturn" min="0" max="345" step="15" value="0"></label><p class="help" style="font-size:12px;margin-top:6px">With Move, these change the item you picked.</p>';
function openMaker(idx,copyFrom){
  MK.idx=idx===null||idx===undefined?-1:idx;MK.map=sanitizeMap(JSON.parse(JSON.stringify(MK.idx>=0?myMaps[MK.idx]:copyFrom||{name:'My map',theme:'marsh',props:[],spawns:[],waves:[{name:'First wave',list:[['grub',4]]},{name:'Second wave',list:[['thorn',4],['grub',3]]}]})));
  if(copyFrom)MK.map.name=copyFrom.name+' copy';
  MK.sel=null;MK.dirty=false;makerOn=true;$('maker').hidden=false;$('home').hidden=true;$('mmsg').textContent='';
  $('mname').value=MK.map.name;$('mtheme').value=MK.map.theme;setTool('pine');renderWaves();renderRules();resizeMaker();
}
function setTool(t){MK.tool=t;document.querySelectorAll('.mtool').forEach(b=>b.classList.toggle('on',b.dataset.t===t));drawMaker()}
$('mtools').addEventListener('click',e=>{const b=e.target.closest('.mtool');if(b)setTool(b.dataset.t)});
$('msize').addEventListener('input',e=>{MK.size=+e.target.value;$('msizev').textContent=MK.size;if(MK.tool==='move'&&MK.sel&&MK.sel.kind==='prop'){MK.map.props[MK.sel.i].s=MK.size;changedMap()}});
$('mturn').addEventListener('input',e=>{MK.turn=+e.target.value;$('mturnv').textContent=MK.turn+'°';if(MK.tool==='move'&&MK.sel&&MK.sel.kind==='prop'){MK.map.props[MK.sel.i].r=-MK.turn*Math.PI/180;changedMap()}});
$('mname').addEventListener('input',e=>{MK.map.name=e.target.value;MK.dirty=true});
$('mtheme').addEventListener('change',e=>{MK.map.theme=e.target.value;changedMap()});
function changedMap(){MK.dirty=true;$('mmsg').textContent='';drawMaker()}
function renderRules(){const r=MK.map.rules;$('r_mana').value=r.mana;$('r_regen').value=r.regen;$('r_hp').value=r.hp}
for(const k of['mana','regen','hp'])$('r_'+k).addEventListener('change',e=>{MK.map.rules[k]=+e.target.value;MK.map.rules=sanitizeMap({rules:MK.map.rules}).rules;renderRules();MK.dirty=true});
const MONN={grub:'Mudgrub',thorn:'Thornling',wisp:'Gloomwisp',brute:'Brute',elder:'Elder'};
function renderWaves(){
  $('mwaves').innerHTML=MK.map.waves.map((w,i)=>{const c=Object.fromEntries(w.list);return`<div class="wrow" data-i="${i}"><input class="wn" type="text" maxlength="32" value="${esc(w.name)}" aria-label="Wave ${i+1} name"> <button class="sb" data-wdel="${i}" aria-label="Remove wave ${i+1}"${MK.map.waves.length<2?' disabled':''}>×</button>
    <div class="wcounts">${MONKINDS.map(k=>`<label>${MONN[k]}<input type="number" min="0" max="${k==='elder'?3:30}" data-k="${k}" value="${c[k]||0}"></label>`).join('')}</div></div>`}).join('');
  $('maddwave').disabled=MK.map.waves.length>=10;
}
$('mwaves').addEventListener('change',e=>{const row=e.target.closest('.wrow');if(!row)return;const w=MK.map.waves[+row.dataset.i];
  if(e.target.classList.contains('wn'))w.name=e.target.value.replace(/[<>"'&]/g,'').slice(0,32)||'Wave';
  else{const k=e.target.dataset.k;const L=Object.fromEntries(w.list);L[k]=Math.max(0,Math.min(k==='elder'?3:30,Math.round(+e.target.value||0)));w.list=MONKINDS.filter(m=>L[m]>0).map(m=>[m,L[m]]);if(!w.list.length)w.list=[['grub',1]];renderWaves()}MK.dirty=true});
$('mwaves').addEventListener('click',e=>{const b=e.target.closest('[data-wdel]');if(b&&MK.map.waves.length>1){MK.map.waves.splice(+b.dataset.wdel,1);renderWaves();MK.dirty=true}});
$('maddwave').onclick=()=>{if(MK.map.waves.length<10){MK.map.waves.push({name:'Wave '+(MK.map.waves.length+1),list:[['grub',4]]});renderWaves();MK.dirty=true}};
function finishMap(){MK.map.name=($('mname').value||'My map').replace(/[<>"'&]/g,'').trim().slice(0,32)||'My map';MK.map=sanitizeMap(MK.map);return MK.map}
$('msave').onclick=()=>{const m=finishMap();if(MK.idx>=0)myMaps[MK.idx]=m;else{let n=m.name,k=2;while(myMaps.some(x=>x.name===n))n=`${m.name} ${k++}`;m.name=n;$('mname').value=n;myMaps.unshift(m);MK.idx=0}saveMaps(myMaps);MK.dirty=false;$('mmsg').textContent=`Saved “${m.name}”. It’s in Custom maps.`};
$('mtest').onclick=()=>{const m=finishMap();playLevel({kind:'custom',name:m.name,map:JSON.parse(JSON.stringify(m)),fromMaker:true})};
$('mclear').onclick=()=>{if($('mclear').dataset.arm!=='1'){$('mclear').dataset.arm='1';$('mclear').textContent='Tap again to clear';setTimeout(()=>{$('mclear').dataset.arm='';$('mclear').textContent='Clear'},3000);return}
  $('mclear').dataset.arm='';$('mclear').textContent='Clear';MK.map.props=[];MK.map.spawns=[];MK.sel=null;changedMap()};
$('mback').onclick=()=>{if(MK.dirty&&$('mback').dataset.arm!=='1'){$('mback').dataset.arm='1';$('mback').textContent='Leave without saving?';setTimeout(()=>{$('mback').dataset.arm='';$('mback').textContent='Main menu'},3000);return}$('mback').dataset.arm='';$('mback').textContent='Main menu';goHome()};
// drawing the top-down map
const mcv=$('mcv');
function resizeMaker(){if(!makerOn)return;const r=mcv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);mcv.width=Math.max(10,r.width*d|0);mcv.height=Math.max(10,r.height*d|0);MK.k=Math.min(mcv.width,mcv.height)/(2*(AR+3));MK.cx=mcv.width/2;MK.cy=mcv.height/2;drawMaker()}
new ResizeObserver(resizeMaker).observe(mcv);
const toS=(x,z)=>[MK.cx+x*MK.k,MK.cy+z*MK.k],toW=(sx,sy)=>[(sx-MK.cx)/MK.k,(sy-MK.cy)/MK.k];
function drawMaker(){
  if(!makerOn)return;const x=mcv.getContext('2d');if(!x)return;const m=MK.map,th=THEMES[m.theme],k=MK.k,hex=n=>'#'+n.toString(16).padStart(6,'0');
  x.fillStyle=hex(th.water);x.fillRect(0,0,mcv.width,mcv.height);
  x.fillStyle=hex(th.sand);x.beginPath();x.arc(MK.cx,MK.cy,AR*k,0,6.283);x.fill();
  const gr=x.createRadialGradient(MK.cx,MK.cy,0,MK.cx,MK.cy,(AR-1.5)*k);gr.addColorStop(0,hex(th.ground[0]));gr.addColorStop(1,hex(th.ground[1]));x.fillStyle=gr;x.beginPath();x.arc(MK.cx,MK.cy,(AR-1.5)*k,0,6.283);x.fill();
  x.strokeStyle='#ffffff14';x.lineWidth=1;for(let g=-AR;g<=AR;g+=4){const [a]=toS(g,0),[,b]=toS(0,g);x.beginPath();x.moveTo(a,MK.cy-AR*k);x.lineTo(a,MK.cy+AR*k);x.stroke();x.beginPath();x.moveTo(MK.cx-AR*k,b);x.lineTo(MK.cx+AR*k,b);x.stroke()}
  m.props.forEach((q,i)=>{const [sx,sy]=toS(q.x,q.z),s=q.s*k,on=MK.sel&&MK.sel.kind==='prop'&&MK.sel.i===i;x.save();x.translate(sx,sy);x.rotate(-(q.r||0));
    const c=(TOOLS.find(t=>t[0]===q.t)||[])[2]||'#fff';x.fillStyle=c;x.strokeStyle='#0008';x.lineWidth=1.5;x.beginPath();
    if(q.t==='wall')x.rect(-2.25*s,-.4*s,4.5*s,.8*s);else if(q.t==='stone')x.rect(-.5*s,-.3*s,s,.6*s);else if(q.t==='crystal'){x.moveTo(0,-.7*s);x.lineTo(.5*s,0);x.lineTo(0,.7*s);x.lineTo(-.5*s,0);x.closePath()}
    else if(q.t==='pine'){for(let j=0;j<8;j++){const a=j/8*6.283,r=j%2?1.1*s:1.6*s;j?x.lineTo(Math.cos(a)*r,Math.sin(a)*r):x.moveTo(r,0)}x.closePath()}
    else x.arc(0,0,({oak:1.7,rock:.9,mush:.5,lantern:.25,bush:.6})[q.t]*s,0,6.283);
    x.fill();x.stroke();if(on){x.strokeStyle='#f0c97a';x.lineWidth=3;x.stroke()}x.restore()});
  m.spawns.forEach((g,i)=>{const [sx,sy]=toS(g.x,g.z),on=MK.sel&&MK.sel.kind==='spawn'&&MK.sel.i===i;x.strokeStyle=on?'#f0c97a':'#e8465e';x.lineWidth=3;x.beginPath();x.arc(sx,sy,1.4*k,0,6.283);x.stroke();x.fillStyle='#e8465e';x.font=`bold ${Math.max(10,k*1.4)|0}px Cinzel,serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('M',sx,sy)});
  {const [sx,sy]=toS(m.start.x,m.start.z),on=MK.sel&&MK.sel.kind==='start';x.strokeStyle=on?'#f0c97a':'#5b8cff';x.lineWidth=3;x.beginPath();x.arc(sx,sy,1.3*k,0,6.283);x.stroke();x.fillStyle='#5b8cff';x.font=`bold ${Math.max(10,k*1.1)|0}px Cinzel,serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('You',sx,sy)}
  x.fillStyle='#ffffffa0';x.font=`${Math.max(11,mcv.width/80)|0}px "Alegreya Sans",sans-serif`;x.textAlign='left';x.textBaseline='top';x.fillText(`${m.props.length} item${m.props.length===1?'':'s'} · ${m.spawns.length} monster gate${m.spawns.length===1?'':'s'} · grid squares are 4 m`,10,10);
}
function hitTest(wx,wz){let best=null,bd=1e9;const m=MK.map;
  if(Math.hypot(wx-m.start.x,wz-m.start.z)<1.6)return{kind:'start'};
  m.spawns.forEach((g,i)=>{const d=Math.hypot(wx-g.x,wz-g.z);if(d<1.8&&d<bd){bd=d;best={kind:'spawn',i}}});if(best)return best;
  m.props.forEach((q,i)=>{const d=Math.hypot(wx-q.x,wz-q.z),R=(q.t==='wall'?2.2:q.t==='oak'?1.7:q.t==='pine'?1.4:1)*q.s;if(d<R&&d<bd){bd=d;best={kind:'prop',i}}});return best}
mcv.addEventListener('pointerdown',e=>{const r=mcv.getBoundingClientRect(),d=mcv.width/r.width,[wx,wz]=toW((e.clientX-r.left)*d,(e.clientY-r.top)*d),m=MK.map,inside=Math.hypot(wx,wz)<AR-.5;
  if(MK.tool==='move'){MK.sel=hitTest(wx,wz);if(MK.sel){MK.drag=true;mcv.setPointerCapture?.(e.pointerId);if(MK.sel.kind==='prop'){const q=m.props[MK.sel.i];$('msize').value=q.s;$('msizev').textContent=q.s;const t=((Math.round(-(q.r||0)*180/Math.PI/15)*15)%360+360)%360;$('mturn').value=t;$('mturnv').textContent=t+'°'}}drawMaker();return}
  if(typeof isBrush==='function'&&isBrush(MK.tool)){$('mmsg').textContent='Switch to the 3D view to shape the land.';return}
  if(MK.tool==='start2'){if(inside){m.start2={x:Math.round(wx*10)/10,z:Math.round(wz*10)/10};changedMap()}return}
  if(MK.tool==='erase'){const h=hitTest(wx,wz);if(h&&h.kind==='prop')m.props.splice(h.i,1);else if(h&&h.kind==='spawn')m.spawns.splice(h.i,1);MK.sel=null;changedMap();return}
  if(!inside){$('mmsg').textContent='Place things on the island.';return}
  if(MK.tool==='spawn'){if(m.spawns.length>=8){$('mmsg').textContent='A map can have up to 8 monster gates.';return}m.spawns.push({x:Math.round(wx*10)/10,z:Math.round(wz*10)/10})}
  else if(MK.tool==='start'){m.start={x:Math.round(wx*10)/10,z:Math.round(wz*10)/10}}
  else{if(m.props.length>=300){$('mmsg').textContent='A map can hold up to 300 items.';return}m.props.push({t:MK.tool,x:Math.round(wx*10)/10,z:Math.round(wz*10)/10,s:MK.size,r:-MK.turn*Math.PI/180})}
  changedMap()});
mcv.addEventListener('pointermove',e=>{if(!MK.drag||!MK.sel)return;const r=mcv.getBoundingClientRect(),d=mcv.width/r.width;let [wx,wz]=toW((e.clientX-r.left)*d,(e.clientY-r.top)*d);const L=Math.hypot(wx,wz),lim=AR-1;if(L>lim){wx*=lim/L;wz*=lim/L}
  const o=MK.sel.kind==='prop'?MK.map.props[MK.sel.i]:MK.sel.kind==='spawn'?MK.map.spawns[MK.sel.i]:MK.sel.kind==='start2'?MK.map.start2:MK.map.start;o.x=Math.round(wx*10)/10;o.z=Math.round(wz*10)/10;MK.dirty=true;drawMaker()});
mcv.addEventListener('pointerup',()=>{MK.drag=false});
addEventListener('keydown',e=>{if(!makerOn||e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT')return;
  if((e.key==='Delete'||e.key==='Backspace')&&MK.sel){e.preventDefault();if(MK.sel.kind==='prop')MK.map.props.splice(MK.sel.i,1);else if(MK.sel.kind==='spawn')MK.map.spawns.splice(MK.sel.i,1);MK.sel=null;changedMap()}});
