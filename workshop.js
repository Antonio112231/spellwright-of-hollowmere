// Spellwright of Hollowmere: the workshop screen inside the spellbook.
let wsel=0,wshowing=false,wpr=null;
const dsel=()=>designs[wsel];
function saveDesigns(){try{localStorage.setItem('spellwright-designs',JSON.stringify(designs))}catch(e){}}
function loadDesigns(){try{const s=JSON.parse(localStorage.getItem('spellwright-designs'));if(Array.isArray(s)&&s.length){const c=s.map(sanitizeDesign).filter(Boolean);if(c.length)return c}}catch(e){}return null}
function uniqueDesignName(n,skip){let x=n,i=2;while(designs.some(d=>d!==skip&&d.name===x))x=`${n} ${i++}`;return x}
function showWorkshop(on){
  wshowing=on;$('wshop').hidden=!on;$('spellview').hidden=on;$('tabspells').classList.toggle('on',!on);$('tabwork').classList.toggle('on',on);
  for(const id of['sname','keybtn','preset','sharebtn'])$(id).hidden=on;
  if(on){wsel=Math.min(wsel,designs.length-1);renderWorkshop();startPreview()}
  else{try{renderCost();renderList();if(ws){ws.getToolbox().refreshSelection();BL.svgResize(ws)}}catch(e){}}
}
$('tabspells').onclick=()=>showWorkshop(false);$('tabwork').onclick=()=>showWorkshop(true);
function renderDList(){
  $('dlist').innerHTML=designs.map((d,i)=>`<button class="sitem${i===wsel?' on':''}" data-i="${i}"><b>${esc(d.name)}</b><span>${d.kind==='creature'?'Creature':d.kind==='projectile'?'Projectile':'Building'} · ${designCost(d).total} mana</span></button>`).join('');
}
$('dlist').addEventListener('click',e=>{const b=e.target.closest('.sitem');if(b){wsel=+b.dataset.i;renderWorkshop()}});
function num4(v){return Math.round(v*100)/100}
function renderWorkshop(){
  renderDList();const d=dsel();if(!d)return;
  $('dname').value=d.name;$('dkind').textContent=d.kind==='creature'?'Creature: summon it with “summon … of my …” in Summon':d.kind==='projectile'?'Projectile: fire it with “launch my … toward …” in Shapes. Its front is the side facing you in Z (+Z). Give it a path in Spell path.':'Building: place it with “build my …” in Build';
  const spec=d.kind==='creature'?C_SPECIAL:d.kind==='projectile'?P_SPECIAL:S_SPECIAL;$('dspeclab').textContent=d.kind==='projectile'?'Trail':'What it does';$('dcostlab').textContent=d.kind==='projectile'?'Mana it adds each time you launch one':'Mana cost to summon or build one';
  $('dspecial').innerHTML=Object.entries(spec).map(([k,l])=>`<option value="${k}"${d.special===k?' selected':''}>${esc(l)}</option>`).join('');
  const S=STAT[d.kind];
  $('dstats').innerHTML=Object.entries(S).map(([k,[lo,hi,,lab]])=>`<label class="stat"><span>${esc(lab)} <b id="sv_${k}">${d.stats[k]}</b></span><input type="range" id="st_${k}" data-k="${k}" min="${lo}" max="${hi}" step="1" value="${d.stats[k]}"></label>`).join('');
  const LM=PART_LIM(d.kind);$('dparts').innerHTML=d.parts.map((p,i)=>`<div class="prow" data-i="${i}">
    <select data-f="s" aria-label="Part shape">${Object.entries(SHAPES).map(([k,l])=>`<option value="${k}"${p.s===k?' selected':''}>${l}</option>`).join('')}</select>
    <select data-f="f" aria-label="Part surface">${Object.entries(FINISH).map(([k,l])=>`<option value="${k}"${(p.f||'plain')===k?' selected':''}>${l}</option>`).join('')}</select>
    <input type="color" data-f="c" value="${p.c}" aria-label="Part colour">
    ${['w','h','d'].map(f=>`<label>${{w:'W',h:'H',d:'D'}[f]}<input type="number" data-f="${f}" step="0.1" min="0.05" max="${LM.s}" value="${num4(p[f])}"></label>`).join('')}
    ${['x','y','z'].map(f=>`<label>${f.toUpperCase()}<input type="number" data-f="${f}" step="0.1" min="${f==='y'?0:-LM.xz}" max="${f==='y'?LM.y:LM.xz}" value="${num4(p[f])}"></label>`).join('')}
    ${[['ry','Turn'],['rx','Tilt'],['rz','Roll']].map(([f,l])=>`<label>${l}<input type="number" class="deg" data-f="${f}" step="15" min="-180" max="180" value="${p[f]||0}"></label>`).join('')}
    <button class="mini" data-act="del" aria-label="Remove part">×</button></div>`).join('');
  $('addpart').disabled=d.parts.length>=MAXPARTS;$('addpart').textContent=d.parts.length>=MAXPARTS?`${MAXPARTS} parts is the most`:'Add part';
  renderDCost();rebuildPreview();
}
function renderDCost(){
  const d=dsel(),c=designCost(d);
  $('dtotal').textContent=c.total;
  $('dlines').innerHTML=c.lines.map(l=>`<li><span>${esc(l[0])}</span><b>${l[1]}</b></li>`).join('');
  renderDList();
}
function designChanged(full){const d=dsel();const clean=sanitizeDesign(d);Object.assign(d,clean);saveDesigns();if(full)renderWorkshop();else{renderDCost();rebuildPreview()}renderSlots()}
$('dname').addEventListener('change',e=>{const d=dsel(),old=d.name;const n=uniqueDesignName(e.target.value.replace(/[<>"'&]/g,'').trim().slice(0,24)||'My design',d);if(n===old){e.target.value=n;return}
  d.name=n;e.target.value=n;for(const s of spells)for(const sc of s.scripts)renameDesignRef(sc.list,old,n);save();designChanged(false)});
function renameDesignRef(list,old,n){for(const b of list){if((b.t==='csummon'||b.t==='cbuild')&&b.v.d===old)b.v.d=n;if(b.in)renameDesignRef(b.in,old,n);if(b.else)renameDesignRef(b.else,old,n)}}
$('dspecial').addEventListener('change',e=>{dsel().special=e.target.value;designChanged(false)});
$('dstats').addEventListener('input',e=>{const k=e.target.dataset.k;if(!k)return;dsel().stats[k]=+e.target.value;$('sv_'+k).textContent=e.target.value;designChanged(false)});
$('dparts').addEventListener('input',e=>{const row=e.target.closest('.prow');const f=e.target.dataset.f;if(!row||!f)return;const p=dsel().parts[+row.dataset.i];p[f]=f==='s'||f==='c'||f==='f'?e.target.value:+e.target.value;designChanged(false)});
$('dparts').addEventListener('change',e=>{if(e.target.tagName==='INPUT'&&e.target.type==='number'||e.target.tagName==='SELECT')designChanged(true)});
$('dparts').addEventListener('click',e=>{const b=e.target.closest('[data-act="del"]');if(!b)return;const d=dsel();if(d.parts.length<=1)return;d.parts.splice(+b.closest('.prow').dataset.i,1);designChanged(true)});
$('addpart').onclick=()=>{const d=dsel();if(d.parts.length>=MAXPARTS)return;const last=d.parts[d.parts.length-1]||{y:0};d.parts.push({s:'sphere',f:'plain',c:'#ffd23f',w:.4,h:.4,d:.4,x:0,y:Math.min(PART_LIM(d.kind).y,last.y+.5),z:0,rx:0,ry:0,rz:0});designChanged(true)};
$('newcreature').onclick=()=>{const d=newDesign('creature');d.name=uniqueDesignName(d.name);designs.push(d);wsel=designs.length-1;designChanged(true)};
$('newproj').onclick=()=>{const d=newDesign('projectile');d.name=uniqueDesignName(d.name);designs.push(d);wsel=designs.length-1;designChanged(true)};
$('newbuilding').onclick=()=>{const d=newDesign('structure');d.name=uniqueDesignName(d.name);designs.push(d);wsel=designs.length-1;designChanged(true)};
$('dupdesign').onclick=()=>{const d=clone(dsel());d.name=uniqueDesignName(d.name);designs.push(d);wsel=designs.length-1;designChanged(true)};
let dDelArm=0;
$('deldesign').onclick=()=>{if(designs.length<=1)return;if(Date.now()-dDelArm>3000){dDelArm=Date.now();$('deldesign').textContent='Tap again to delete';setTimeout(()=>{$('deldesign').textContent='Delete'},3000);return}
  dDelArm=0;$('deldesign').textContent='Delete';designs.splice(wsel,1);wsel=Math.max(0,wsel-1);saveDesigns();renderWorkshop();renderSlots()};
// live 3D preview of the design
function startPreview(){
  if(!window.THREE)return;
  if(!wpr){try{const cv=$('wcv');const r=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true});r.setPixelRatio(Math.min(2,devicePixelRatio||1));r.toneMapping=THREE.ACESFilmicToneMapping;r.shadowMap.enabled=true;
    const sc=new THREE.Scene();const cam=new THREE.PerspectiveCamera(40,1,.1,100);
    sc.add(new THREE.HemisphereLight(0xdfe8ff,0x404830,.9));const l=new THREE.DirectionalLight(0xffffff,1.1);l.position.set(3,6,4);l.castShadow=true;sc.add(l);
    const ground=new THREE.Mesh(new THREE.CircleGeometry(5,64),mat('moss',0x4f7a40,{rep:[6,6]}));ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;sc.add(ground);
    const grid=new THREE.GridHelper(10,10,0x8fc080,0x8fc080);grid.position.y=.005;grid.material.transparent=true;grid.material.opacity=.35;sc.add(grid);
    wpr={r,sc,cam,mesh:null,ang:.6,drag:null,me:null};
    cv.addEventListener('pointerdown',e=>{wpr.drag=e.clientX;cv.setPointerCapture?.(e.pointerId)});cv.addEventListener('pointermove',e=>{if(wpr.drag!==null){wpr.ang+=(e.clientX-wpr.drag)*.01;wpr.drag=e.clientX}});
    cv.addEventListener('pointerup',()=>{wpr.drag=null});
  }catch(e){wpr=null;return}}
  rebuildPreview();requestAnimationFrame(previewLoop);
}
function previewWizard(){if(!wpr)return;const p=st&&st.p;const key=p?[p.robe,p.hat,p.hs].join():'';if(wpr.me&&wpr.meKey===key)return;if(wpr.me)wpr.sc.remove(wpr.me);
  const w=buildWizardFigure();const u=w.userData;buildHat(u,p&&p.hs||'pointy');if(p){u.robeM.color.set(p.robe);u.hatM.color.set(p.hat)}w.traverse(o=>{if(o.isMesh)o.castShadow=true});wpr.me=w;wpr.meKey=key;wpr.sc.add(w)}
function rebuildPreview(){if(!wpr)return;if(wpr.mesh){wpr.sc.remove(wpr.mesh)}const d=dsel();if(!d)return;wpr.mesh=meshFromParts(d.parts);if(d.kind==='projectile')wpr.mesh.position.y=1.1;wpr.sc.add(wpr.mesh);const z=designSize(d);wpr.top=z.top;wpr.rad=z.rad;
  previewWizard();const show=$('wme').checked;wpr.me.visible=show;wpr.me.position.set(-(z.rad+1.2),0,0);wpr.me.rotation.y=.5;
  $('wsize').textContent=`About ${Math.max(.1,Math.round(z.top*10)/10)} m tall and ${Math.round(z.rad*20)/10} m wide. Each grid square is 1 m. Your wizard is about 2.8 m to the tip of the hat.`}
$('wme').addEventListener('change',rebuildPreview);
function previewLoop(){
  if(!wshowing||!bookOpen||!wpr)return;
  const cv=$('wcv'),w=cv.clientWidth,h=cv.clientHeight;if(w&&h&&(cv.width!==Math.round(w*wpr.r.getPixelRatio())||cv.height!==Math.round(h*wpr.r.getPixelRatio()))){wpr.r.setSize(w,h,false);wpr.cam.aspect=w/h;wpr.cam.updateProjectionMatrix()}
  if(wpr.drag===null&&$('wspin').checked)wpr.ang+=.008;const me=$('wme').checked,t=Math.max(me?2.6:1.5,wpr.top||1.5),cx=me?-(wpr.rad+1.2)/2:0,span=me?wpr.rad*2+1.9:wpr.rad*2,dist=Math.max(4.5,t*2.2,span*1.6);
  wpr.cam.position.set(cx+Math.cos(wpr.ang)*dist,t*.8+1.2,Math.sin(wpr.ang)*dist);wpr.cam.lookAt(cx,t*.42,0);
  wpr.r.render(wpr.sc,wpr.cam);requestAnimationFrame(previewLoop);
}
