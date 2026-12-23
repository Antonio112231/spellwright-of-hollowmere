// Spellwright of Hollowmere: the map maker in 3D. Sculpt and paint the land and place things, while flying a camera around the island.
const BRUSHES=[['raise','Raise land','#c9a46a'],['lower','Lower land','#6a5038'],['smooth','Smooth','#9ab08a'],['flatten','Flatten','#b0a890'],['pond','Dig water','#3aa8ff'],['hills','Rough hills','#7a9a5a'],['paint','Paint ground','#e0c080']];
MK.view='3d';MK.brushR=4;MK.brushK=.6;MK.paint=1;MK.T=null;MK.cam={yaw:-Math.PI/2,pitch:.85,dist:52,tx:0,tz:0};MK.down=null;MK.rebuildT=0;
// extra tools in the left column
(function(){
  const el=$('mtools');
  el.insertAdjacentHTML('afterbegin',`<h3>View</h3><div class="acts2"><button class="mtool on" id="mv3d">3D view</button><button class="mtool" id="mv2d">Top view</button></div>
    <h3>Shape the land</h3>${BRUSHES.map(([k,n,c])=>`<button class="mtool" data-t="${k}"><i style="background:${c}"></i>${esc(n)}</button>`).join('')}
    <label>Paint<select id="mpaint">${TPAINT.map((p,i)=>i?`<option value="${i}"${i===1?' selected':''}>${esc(p.n)}</option>`:'').join('')}<option value="0">Grass (clear paint)</option></select></label>
    <label>Brush size <b id="mbrv">4 m</b><input type="range" id="mbr" min="1.5" max="12" step=".5" value="4"></label>
    <label>Strength <b id="mbkv">60%</b><input type="range" id="mbk" min=".1" max="1.5" step=".1" value=".6"></label>`);
  // a second team start for team battles
  const st2=document.createElement('button');st2.className='mtool';st2.dataset.t='start2';st2.innerHTML='<i style="background:#b48cff"></i>Violet team start';
  const st1=el.querySelector('.mtool[data-t="start"]');if(st1){st1.innerHTML='<i style="background:#5b8cff"></i>Your start (Gold team)';st1.after(st2)}
  $('mv3d').onclick=()=>setMakerView('3d');$('mv2d').onclick=()=>setMakerView('2d');
  $('mpaint').onchange=e=>{MK.paint=+e.target.value};
  $('mbr').oninput=e=>{MK.brushR=+e.target.value;$('mbrv').textContent=MK.brushR+' m'};
  $('mbk').oninput=e=>{MK.brushK=+e.target.value;$('mbkv').textContent=Math.round(MK.brushK*100)+'%'};
  $('mtools').addEventListener('click',e=>{const b=e.target.closest('.mtool[data-t]');if(b){setTool(b.dataset.t);updHint()}});
  const v=document.createElement('div');v.className='mviewhint';v.id='mhint';$('maker').appendChild(v);
})();
function isBrush(t){return BRUSHES.some(b=>b[0]===t)}
function updHint(){const h=$('mhint');if(!h)return;h.hidden=MK.view!=='3d';h.textContent=isBrush(MK.tool)?'Hold the left button to sculpt. Right-drag to turn the camera, scroll to zoom, W A S D to fly.':'Click to place. Right-drag to turn the camera, scroll to zoom, W A S D to fly.'}
function setMakerView(v){MK.view=v;$('mv3d').classList.toggle('on',v==='3d');$('mv2d').classList.toggle('on',v==='2d');$('maker').classList.toggle('m3d',v==='3d');updHint();if(v==='2d')drawMaker();else rebuildMakerWorld()}
// open and close
const _openMaker=openMaker;
openMaker=function(idx,copyFrom){
  _openMaker(idx,copyFrom);
  MK.T=decodeTerrain(MK.map.ter);TER=MK.T;MK.cam={yaw:-Math.PI/2,pitch:.85,dist:52,tx:0,tz:0};
  if(st)clearScene();level={kind:'maker',name:MK.map.name,map:MK.map};demo=false;newGame(level);TER=MK.T;st.state='menu';paused=true;
  setMakerView(R3?'3d':'2d');setTool(MK.tool==='pine'?'raise':MK.tool);updHint();
};
const _finishMap=finishMap;
finishMap=function(){if(MK.T)MK.map.ter=encodeTerrain(MK.T)||undefined;return _finishMap()};
function rebuildMakerWorld(){if(!R3||!makerOn)return;if(MK.T)MK.map.ter=encodeTerrain(MK.T)||undefined;buildWorld(MK.map);W3.key='';TER=MK.T;makerMarkers()}
// redraw both views when the map changes
const _changed=changedMap;changedMap=function(){_changed();if(MK.view==='3d')rebuildMakerWorld()};
// ---------- camera ----------
let mkLast=0;
function makerCam(){
  if(!makerOn||MK.view!=='3d'){if(document.body.classList.contains('making'))document.body.classList.remove('making');return false}if(!document.body.classList.contains('making'))document.body.classList.add('making');const now=performance.now(),dt=Math.min(.05,(now-mkLast)/1000||0);mkLast=now;const c=MK.cam;
  const f=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0),r=(keys.KeyD||keys.ArrowRight?1:0)-(keys.KeyA||keys.ArrowLeft?1:0),sp=c.dist*.9*dt;
  c.tx+=(-Math.cos(c.yaw)*f+Math.cos(c.yaw+Math.PI/2)*r*-1)*sp*-1;c.tz+=(-Math.sin(c.yaw)*f+Math.sin(c.yaw+Math.PI/2)*r*-1)*sp*-1;
  const L=Math.hypot(c.tx,c.tz);if(L>AR+6){c.tx*=(AR+6)/L;c.tz*=(AR+6)/L}
  const ty=groundY(c.tx,c.tz);camera.position.set(c.tx-Math.cos(c.yaw)*Math.cos(c.pitch)*c.dist,ty+Math.sin(c.pitch)*c.dist+1,c.tz-Math.sin(c.yaw)*Math.cos(c.pitch)*c.dist);
  camTo.set(c.tx,ty,c.tz);camera.lookAt(camTo);
  if(MK.down&&MK.down.b===0&&isBrush(MK.tool)&&MK.hit)applyBrush(dt);
  if(MK.ring){MK.ring.visible=!!MK.hit;if(MK.hit){MK.ring.position.set(MK.hit.x,groundY(MK.hit.x,MK.hit.z)+.15,MK.hit.z);const s=isBrush(MK.tool)?MK.brushR:1;MK.ring.scale.setScalar(s)}}
  if(MK.rebuildT>0){MK.rebuildT-=dt;if(MK.rebuildT<=0&&!MK.down)rebuildMakerWorld()}
  return true;
}
// ---------- sculpting ----------
function applyBrush(dt){const h=MK.hit,k=MK.brushK*dt*(MK.tool==='smooth'||MK.tool==='flatten'?6:5);
  brush(MK.T,h.x,h.z,MK.brushR,MK.tool,k,MK.paint);TER=MK.T;MK.dirty=true;MK.strokeChanged=true;
  updateIsland();
}
// move the island's ground points to the new heights straight away; grass and colours catch up when you let go
function updateIsland(){const m=W3.island;if(!m)return;const a=m.geometry.attributes.position,arr=a.array;
  for(let i=0;i<arr.length;i+=3){const x=arr[i],z=arr[i+2],d=Math.hypot(x,z);arr[i+1]=(d<AR-1?0:-(d-(AR-1))*.22)+groundY(x,z)}
  a.needsUpdate=true;m.geometry.computeVertexNormals();if(W3.g)for(const c of W3.g.children)if(c.isInstancedMesh)c.visible=false}
// ---------- markers for gates and starts ----------
function makerMarkers(){if(!R3)return;if(MK.mk){scene.remove(MK.mk)}const g=new T.Group();MK.mk=g;scene.add(g);const m=MK.map;
  const pillar=(x,z,col,h)=>{const o=new T.Mesh(new T.CylinderGeometry(.6,.6,h||3,16,1,true),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.45,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));o.position.set(x,groundY(x,z)+(h||3)/2,z);g.add(o);
    const r=new T.Mesh(new T.RingGeometry(.9,1.2,32),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}));r.rotation.x=-Math.PI/2;r.position.set(x,groundY(x,z)+.12,z);g.add(r)};
  for(const s of m.spawns)pillar(s.x,s.z,0xe8465e,3);pillar(m.start.x,m.start.z,0x5b8cff,4);if(m.start2)pillar(m.start2.x,m.start2.z,0xb48cff,4);
  if(MK.sel&&MK.sel.kind==='prop'){const q=m.props[MK.sel.i];if(q){const r=new T.Mesh(new T.RingGeometry(1.6*q.s,1.9*q.s,40),new T.MeshBasicMaterial({color:0xf0c97a,side:T.DoubleSide}));r.rotation.x=-Math.PI/2;r.position.set(q.x,groundY(q.x,q.z)+.15,q.z);g.add(r)}}
  if(!MK.ring){MK.ring=new T.Mesh(new T.RingGeometry(.92,1,48),new T.MeshBasicMaterial({color:0xf0c97a,side:T.DoubleSide,transparent:true,opacity:.9,depthTest:false}));MK.ring.rotation.x=-Math.PI/2;MK.ring.renderOrder=5;scene.add(MK.ring)}
  if(MK.ring.parent!==scene)scene.add(MK.ring);
}
// ---------- mouse in the 3D view ----------
const mray=T?new T.Raycaster():null,mvec=T?new T.Vector2():null;
function pickGround(e){if(!W3.island)return null;const r=mcv.getBoundingClientRect(),cvr=$('cv').getBoundingClientRect();
  mvec.x=((e.clientX-cvr.left)/cvr.width)*2-1;mvec.y=-((e.clientY-cvr.top)/cvr.height)*2+1;mray.setFromCamera(mvec,camera);const h=mray.intersectObject(W3.island,false)[0];return h?{x:h.point.x,z:h.point.z}:null}
function pick3(e,wx,wz){const m=MK.map;if(Math.hypot(wx-m.start.x,wz-m.start.z)<1.8)return{kind:'start'};if(m.start2&&Math.hypot(wx-m.start2.x,wz-m.start2.z)<1.8)return{kind:'start2'};return hitTest(wx,wz)}
mcv.addEventListener('pointerdown',e=>{if(MK.view!=='3d')return;e.stopImmediatePropagation();e.preventDefault();mcv.setPointerCapture?.(e.pointerId);
  MK.down={b:e.button,x:e.clientX,y:e.clientY,shift:e.shiftKey};MK.hit=pickGround(e);if(e.button!==0||!MK.hit)return;
  const {x:wx,z:wz}=MK.hit,m=MK.map,inside=Math.hypot(wx,wz)<AR-.5,t=MK.tool;MK.strokeChanged=false;MK.T._flat=undefined;
  if(isBrush(t))return;
  if(t==='move'){MK.sel=pick3(e,wx,wz);MK.drag=!!MK.sel;makerMarkers();return}
  if(t==='erase'){const h=hitTest(wx,wz);if(h&&h.kind==='prop')m.props.splice(h.i,1);else if(h&&h.kind==='spawn')m.spawns.splice(h.i,1);MK.sel=null;changedMap();return}
  if(!inside){$('mmsg').textContent='Place things on the island.';return}
  if(t==='spawn'){if(m.spawns.length>=8){$('mmsg').textContent='A map can have up to 8 monster gates.';return}m.spawns.push({x:Math.round(wx*10)/10,z:Math.round(wz*10)/10})}
  else if(t==='start')m.start={x:Math.round(wx*10)/10,z:Math.round(wz*10)/10};
  else if(t==='start2')m.start2={x:Math.round(wx*10)/10,z:Math.round(wz*10)/10};
  else{if(m.props.length>=300){$('mmsg').textContent='A map can hold up to 300 items.';return}m.props.push({t,x:Math.round(wx*10)/10,z:Math.round(wz*10)/10,s:MK.size,r:-MK.turn*Math.PI/180})}
  changedMap()},true);
mcv.addEventListener('pointermove',e=>{if(MK.view!=='3d')return;e.stopImmediatePropagation();const c=MK.cam;
  if(MK.down&&(MK.down.b===2||MK.down.b===1)){const dx=e.clientX-MK.down.x,dy=e.clientY-MK.down.y;MK.down.x=e.clientX;MK.down.y=e.clientY;
    if(MK.down.b===1||MK.down.shift){c.tx-=(Math.cos(c.yaw+Math.PI/2)*dx+Math.cos(c.yaw)*-dy)*c.dist*.0025;c.tz-=(Math.sin(c.yaw+Math.PI/2)*dx+Math.sin(c.yaw)*-dy)*c.dist*.0025}
    else{c.yaw+=dx*.006;c.pitch=Math.max(.12,Math.min(1.45,c.pitch+dy*.005))}return}
  MK.hit=pickGround(e);
  if(MK.down&&MK.down.b===0&&MK.tool==='move'&&MK.drag&&MK.sel&&MK.hit){let {x:wx,z:wz}=MK.hit;const L=Math.hypot(wx,wz),lim=AR-1;if(L>lim){wx*=lim/L;wz*=lim/L}
    const o=MK.sel.kind==='prop'?MK.map.props[MK.sel.i]:MK.sel.kind==='spawn'?MK.map.spawns[MK.sel.i]:MK.sel.kind==='start2'?MK.map.start2:MK.map.start;if(o){o.x=Math.round(wx*10)/10;o.z=Math.round(wz*10)/10;MK.dirty=true;MK.moved=true;makerMarkers()}}},true);
const mup=e=>{if(MK.view!=='3d'||!MK.down)return;const was=MK.down;MK.down=null;MK.drag=false;
  if(was.b===0&&(MK.strokeChanged||MK.moved)){MK.strokeChanged=false;MK.moved=false;MK.rebuildT=.05}};
mcv.addEventListener('pointerup',e=>{if(MK.view==='3d')e.stopImmediatePropagation();mup(e)},true);
addEventListener('pointerup',mup);
mcv.addEventListener('contextmenu',e=>e.preventDefault());
mcv.addEventListener('wheel',e=>{if(MK.view!=='3d')return;e.preventDefault();MK.cam.dist=Math.max(6,Math.min(95,MK.cam.dist*(1+Math.sign(e.deltaY)*.1)))},{passive:false});
addEventListener('keydown',e=>{if(!makerOn||MK.view!=='3d'||e.target.tagName==='INPUT'||e.target.tagName==='TEXTAREA'||e.target.tagName==='SELECT')return;keys[e.code]=true});
addEventListener('keyup',e=>{keys[e.code]=false});
// in the top view, the start of the other team and the land's height show too
const _draw=drawMaker;
drawMaker=function(){_draw();if(!makerOn||MK.view!=='2d')return;const x=mcv.getContext('2d'),m=MK.map;if(!x||!m.start2)return;
  const [sx,sy]=toS(m.start2.x,m.start2.z),on=MK.sel&&MK.sel.kind==='start2';x.strokeStyle=on?'#f0c97a':'#b48cff';x.lineWidth=3;x.beginPath();x.arc(sx,sy,1.3*MK.k,0,6.283);x.stroke();x.fillStyle='#b48cff';x.font=`bold ${Math.max(10,MK.k*1.1)|0}px Cinzel,serif`;x.textAlign='center';x.textBaseline='middle';x.fillText('V',sx,sy)};
