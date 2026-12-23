// Spellwright of Hollowmere: spell paths. Shape the way a spell's bolts and projectiles travel from your hand to
// the target: curve them left or right, arc them high, spiral them, or end beside the target on purpose.
const THROWS={push:{n:'Push forward',o:[.7,-.1,.25]},over:{n:'Overhand throw',o:[.2,.95,.35]},under:{n:'Underhand lob',o:[.45,-.55,.25]},sweep:{n:'Side sweep',o:[.25,0,1.1]},spin:{n:'Spin release',o:[-.2,.35,-.8]}};
const PATH_AFTER={on:'Keep flying the same way',stop:'Burst where the path ends'};
const PATH_PRESETS={
 'Straight':{p1:[.33,0,0],p2:[.66,0,0],end:[0,0],wob:0},
 'High arc':{p1:[.25,0,.45],p2:[.75,0,.45],end:[0,0],wob:0},
 'Curve left':{p1:[.3,-.35,0],p2:[.7,-.35,0],end:[0,0],wob:0},
 'Curve right':{p1:[.3,.35,0],p2:[.7,.35,0],end:[0,0],wob:0},
 'Loop around':{p1:[1.1,.9,.1],p2:[1.4,-.7,.1],end:[0,0],wob:0},
 'Corkscrew':{p1:[.33,0,0],p2:[.66,0,0],end:[0,0],wob:.06,turns:4},
 'Drop from above':{p1:[.2,0,.9],p2:[1,0,.9],end:[0,0],wob:0},
 'Near miss':{p1:[.33,0,0],p2:[.66,.05,0],end:[.12,0],wob:0},
};
function defaultPath(){return{on:false,thr:'push',p1:[.33,0,0],p2:[.66,0,0],end:[0,0],time:1,wob:0,turns:3,after:'on',snap:true}}
function sanitizePath(x){
  const d=defaultPath();if(!x||typeof x!=='object')return d;const n=(v,a,b,df)=>{v=+v;return isFinite(v)?Math.round(Math.max(a,Math.min(b,v))*1000)/1000:df};
  const P=(a,df)=>Array.isArray(a)?[n(a[0],-.5,2,df[0]),n(a[1],-1.5,1.5,df[1]),n(a[2],-1,1.5,df[2])]:df;
  return{on:!!x.on,thr:THROWS[x.thr]?x.thr:'push',p1:P(x.p1,d.p1),p2:P(x.p2,d.p2),end:Array.isArray(x.end)?[n(x.end[0],-1,1,0),n(x.end[1],-1,1,0)]:[0,0],
    time:n(x.time,.25,3,1),wob:n(x.wob,0,.2,0),turns:n(x.turns,1,8,3),after:PATH_AFTER[x.after]?x.after:'on',snap:x.snap!==false}
}
// mana for a custom path: a little for any path, more for spirals and very quick ones
function pathCost(pa){if(!pa||!pa.on)return 0;const bend=Math.hypot(pa.p1[1],pa.p1[2])+Math.hypot(pa.p2[1],pa.p2[2]);return Math.round((2+bend*1.5+pa.wob*30+(pa.time<.5?2:0))*2)/2}
// where the path is at time t (0 to 1), in the path's own frame: [forward, right, up], all as parts of the distance
function pathPoint(pa,t){
  const q=1-t,b0=q*q*q,b1=3*q*q*t,b2=3*q*t*t,b3=t*t*t,e=[1,pa.end[0],pa.end[1]];
  const out=[0,1,2].map(i=>b1*pa.p1[i]+b2*pa.p2[i]+b3*e[i]);
  if(pa.wob>0){const k=Math.sin(Math.PI*t),w=pa.wob*k,a=t*pa.turns*Math.PI*2;out[1]+=Math.sin(a)*w;out[2]+=Math.cos(a)*w}
  return out;
}
// ---------- in the game: bolts and projectiles that follow the path ----------
function spellPathOf(s){const sp=s.ctx&&s.ctx.grp&&s.ctx.grp.sp;return sp&&sp.path&&sp.path.on?sp.path:null}
function applyPath(s){
  const pa=spellPathOf(s);if(!pa)return;const p=st.p,c=s.ctx,mine=Math.hypot(c.x-p.x,c.z-p.z)<.8,th=THROWS[pa.thr].o,fa=s.a;
  // the release point depends on how you throw
  const x0=s.x+Math.cos(fa)*th[0]+Math.cos(fa+Math.PI/2)*th[2]*-.5,z0=s.z+Math.sin(fa)*th[0]+Math.sin(fa+Math.PI/2)*th[2]*-.5,y0=s.y+th[1];
  let tx,ty,tz;
  if(mine&&aim&&angDiff(fa,ang(p,aim))<.2){tx=aim.x;tz=aim.z;ty=aim.y+(aim.y<=groundY(aim.x,aim.z)+.05?1:0)}
  else{const L=Math.min(s.left||20,25);tx=s.x+Math.cos(fa)*L;tz=s.z+Math.sin(fa)*L;ty=groundY(tx,tz)+1.1}
  const D=Math.max(2,Math.hypot(tx-x0,tz-z0));s.path={pa,x0,y0,z0,a0:Math.atan2(tz-z0,tx-x0),D,H:ty-y0,t:0,dur:pa.time};
  s.x=x0;s.y=y0;s.z=z0;if(mine)handThrow={k:pa.thr,t:0};
}
function pathPos(P,t){const q=pathPoint(P.pa,t),c=Math.cos(P.a0),n=Math.sin(P.a0),f=q[0]*P.D,l=q[1]*P.D,u=q[2]*P.D+P.H*Math.min(1,Math.max(0,q[0]));
  return[P.x0+c*f-n*l,P.y0+u,P.z0+n*f+c*l]}
function pathStep(s,dt){
  const P=s.path,t0=P.t;P.t=Math.min(1,P.t+dt/P.dur);const [x,y,z]=pathPos(P,P.t);
  const vx=(x-s.x)/Math.max(dt,1e-4),vz=(z-s.z)/Math.max(dt,1e-4),vy=(y-s.y)/Math.max(dt,1e-4);
  if(Math.abs(vx)+Math.abs(vz)>.01)s.fa=Math.atan2(vz,vx);s.x=x;s.y=y;s.z=z;s.vy=vy;s.left=Math.max(s.left,2);
  if(s.y<groundY(s.x,s.z)+.1){s.y=groundY(s.x,s.z)+.1;s.path=null;s.done=1;land(s,null);return}
  if(P.t>=1){s.path=null;if(P.pa.after==='stop'){s.done=1;land(s,null);return}
    const hs=Math.max(4,Math.hypot(vx,vz));s.a=s.fa??s.a;s.spd=Math.min(60,hs);s.vy=Math.max(-20,Math.min(20,vy));s.left=Math.max(s.left,12)}
}
// ---------- the hands follow the throw ----------
let handThrow=null;
function throwPose(h,dt){
  if(!handThrow)return;handThrow.t+=dt;const k=Math.min(1,handThrow.t/.45),sw=Math.sin(k*Math.PI);if(k>=1){handThrow=null;return}
  const wind=k<.35?k/.35:1-(k-.35)/.65;
  if(handThrow.k==='over'){h.position.y+=sw*.12;h.rotation.x+= -1.1*wind+.6*sw}
  else if(handThrow.k==='under'){h.position.y-=sw*.1;h.rotation.x+=.9*wind}
  else if(handThrow.k==='sweep'){h.rotation.y+=(k<.35?.9*wind:-.9*(1-wind));h.position.x+=(k<.35?.12:-.12)*sw}
  else if(handThrow.k==='spin'){h.rotation.z+=k*Math.PI*2}
  else{h.position.z-=sw*.18}
}
// ---------- the path editor inside the spellbook ----------
let pathOn=false,pathDrag=null,pathAnimT=0;
function curPath(){const s=spells[editing];if(!s.path)s.path=defaultPath();return s.path}
function showPath(on){
  pathOn=on;$('pathview').hidden=!on;$('tabpath').classList.toggle('on',on);
  if(on){$('spellview').hidden=true;$('wshop').hidden=true;$('tabspells').classList.remove('on');$('tabwork').classList.remove('on');renderPathUI();requestAnimationFrame(pathLoop)}
}
function renderPathUI(){
  const pa=curPath(),s=spells[editing];
  $('pspell').innerHTML=spells.map((x,i)=>`<option value="${i}"${i===editing?' selected':''}>${esc(x.name)}</option>`).join('');
  $('pon').checked=pa.on;$('pthr').innerHTML=Object.entries(THROWS).map(([k,t])=>`<option value="${k}"${pa.thr===k?' selected':''}>${esc(t.n)}</option>`).join('');
  $('pafter').innerHTML=Object.entries(PATH_AFTER).map(([k,t])=>`<option value="${k}"${pa.after===k?' selected':''}>${esc(t)}</option>`).join('');
  $('ptime').value=pa.time;$('ptimev').textContent=pa.time.toFixed(2)+' s';$('pwob').value=pa.wob;$('pwobv').textContent=pa.wob?Math.round(pa.wob*20*10)/10+' m':'none';$('pturns').value=pa.turns;$('pturnsv').textContent=pa.turns;$('psnap').checked=pa.snap;
  $('pcost').textContent=pa.on?`${pathCost(pa)} mana is added to this spell for its path.`:'Turn the path on to use it. Off, the spell flies straight.';
  const uses=(function walk(L){let n=0;for(const b of L){if(b.t==='bolt'||b.t==='myproj')n++;if(b.in)n+=walk(b.in);if(b.else)n+=walk(b.else)}return n})([].concat(...s.scripts.map(x=>x.list)));
  $('puses').textContent=uses?`This spell has ${uses} flying ${uses===1?'block':'blocks'} (bolts or your own projectiles) that will follow the path.`:'This spell has no bolt or projectile blocks yet, so the path has nothing to move. Add “shoot a bolt” or “launch my projectile” in the Spells tab.';
  drawPaths();
}
function pathChanged(){save();renderPathUI();try{renderList();renderCost()}catch(e){}}
$('pspell').addEventListener('change',e=>{editing=+e.target.value;$('sname').value=spells[editing].name;renderPathUI()});
$('pon').addEventListener('change',e=>{curPath().on=e.target.checked;pathChanged()});
$('pthr').addEventListener('change',e=>{curPath().thr=e.target.value;pathChanged()});
$('pafter').addEventListener('change',e=>{curPath().after=e.target.value;pathChanged()});
$('ptime').addEventListener('input',e=>{curPath().time=+e.target.value;pathChanged()});
$('pwob').addEventListener('input',e=>{curPath().wob=+e.target.value;pathChanged()});
$('pturns').addEventListener('input',e=>{curPath().turns=+e.target.value;pathChanged()});
$('psnap').addEventListener('change',e=>{curPath().snap=e.target.checked;pathChanged()});
$('ppresets').innerHTML=Object.keys(PATH_PRESETS).map(k=>`<button class="mini" data-pp="${esc(k)}">${esc(k)}</button>`).join('');
$('ppresets').addEventListener('click',e=>{const b=e.target.closest('[data-pp]');if(!b)return;const pa=curPath(),pr=PATH_PRESETS[b.dataset.pp];Object.assign(pa,JSON.parse(JSON.stringify(pr)));if(pr.turns===undefined)pa.turns=3;pa.on=true;pathChanged()});
$('tabpath').onclick=()=>{if(typeof showWorkshop==='function'&&wshowing)showWorkshop(false);showPath(true)};
{const ts=$('tabspells').onclick,tw=$('tabwork').onclick;$('tabspells').onclick=()=>{if(pathOn)showPath(false);ts()};$('tabwork').onclick=()=>{if(pathOn)showPath(false);tw()}}
// one 3D stage for the path, 20 m from you to the target: you, the target, the spell and three handles to drag
const PV={D:20,HAND:1.3};
let P3=null,p3Fail=false;
// path frame [forward, right, up] (parts of the distance) to the stage's world, where you stand at the origin facing -Z
// the side number is to your right when it is above zero, the same way the game flies it
const pvW=(f,l,u)=>new THREE.Vector3(l*PV.D,PV.HAND+u*PV.D,-f*PV.D);
function p3Init(){
  if(P3||p3Fail||!globalThis.THREE)return P3;const cv=$('p3d');if(!cv)return null;
  try{const T=THREE,r=new T.WebGLRenderer({canvas:cv,antialias:true,alpha:true});r.setPixelRatio(Math.min(2,devicePixelRatio||1));
    const sc=new T.Scene();sc.background=new T.Color(0x10141c);sc.fog=new T.Fog(0x10141c,60,120);
    const cam=new T.PerspectiveCamera(50,1,.1,300);
    sc.add(new T.HemisphereLight(0xdfe8ff,0x303a28,1));const sun=new T.DirectionalLight(0xffffff,.8);sun.position.set(10,25,12);sc.add(sun);
    const ground=new T.Mesh(new T.PlaneGeometry(90,90),new T.MeshStandardMaterial({color:0x2a3a24,roughness:1}));ground.rotation.x=-Math.PI/2;ground.position.z=-10;sc.add(ground);
    const grid=new T.GridHelper(60,30,0x5f7a52,0x3c4c36);grid.position.set(0,.01,-10);sc.add(grid);
    // the straight line from your hand to the target, for comparison
    const sl=new T.Line(new T.BufferGeometry().setFromPoints([pvW(0,0,0),pvW(1,0,0)]),new T.LineDashedMaterial({color:0xffffff,dashSize:.6,gapSize:.5,transparent:true,opacity:.35}));sl.computeLineDistances();sc.add(sl);
    // you: a small wizard
    const me=new T.Group(),robe=new T.MeshStandardMaterial({color:0x3b5bd9,roughness:.8});
    const body=new T.Mesh(new T.ConeGeometry(.55,1.5,16),robe);body.position.y=.75;me.add(body);
    const head=new T.Mesh(new T.SphereGeometry(.28,16,12),new T.MeshStandardMaterial({color:0xf0cfae}));head.position.y=1.7;me.add(head);
    const hat=new T.Mesh(new T.ConeGeometry(.36,.9,16),new T.MeshStandardMaterial({color:0x24307a}));hat.position.y=2.25;me.add(hat);sc.add(me);
    // the target: a practice dummy with a ring
    const tg=new T.Group(),tm=new T.MeshStandardMaterial({color:0xb8875a,roughness:.9});
    const post=new T.Mesh(new T.CylinderGeometry(.12,.12,1.6,10),tm);post.position.y=.8;tg.add(post);
    const sack=new T.Mesh(new T.SphereGeometry(.45,14,10),tm);sack.scale.y=1.5;sack.position.y=1.55;tg.add(sack);
    const ring=new T.Mesh(new T.TorusGeometry(.75,.06,8,40),new T.MeshBasicMaterial({color:0xff6b6b}));ring.position.y=PV.HAND;tg.add(ring);
    tg.position.copy(pvW(1,0,0)).setY(0);sc.add(tg);
    // the path, its shadow on the ground, the handles and their guide lines
    const pathLine=new T.Mesh(new T.BufferGeometry(),new T.MeshBasicMaterial({color:0xf0c97a}));sc.add(pathLine);
    const shadow=new T.Line(new T.BufferGeometry(),new T.LineBasicMaterial({color:0x000000,transparent:true,opacity:.35}));sc.add(shadow);
    const guides=new T.LineSegments(new T.BufferGeometry(),new T.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.45}));sc.add(guides);
    const stems=new T.LineSegments(new T.BufferGeometry(),new T.LineDashedMaterial({color:0x8fe3ff,dashSize:.3,gapSize:.25,transparent:true,opacity:.5}));sc.add(stems);
    const mk=(geo,col)=>{const m=new T.Mesh(geo,new T.MeshStandardMaterial({color:col,emissive:col,emissiveIntensity:.35,roughness:.4}));sc.add(m);return m};
    const h1=mk(new T.SphereGeometry(.55,20,14),0x8fe3ff),h2=mk(new T.SphereGeometry(.55,20,14),0x8fe3ff),he=mk(new T.OctahedronGeometry(.65,0),0x7dffb0);
    h1.userData.k='p1';h2.userData.k='p2';he.userData.k='end';
    const ball=new T.Mesh(new T.SphereGeometry(.4,16,12),new T.MeshBasicMaterial({color:0xffb030}));sc.add(ball);const glow=new T.PointLight(0xff7a1a,1.4,8);ball.add(glow);
    const lab=(t)=>{const el=document.createElement('div');el.className='p3lab';el.textContent=t;$('pmid').appendChild(el);return el};
    P3={r,sc,cam,cv,pathLine,shadow,guides,stems,h:[h1,h2,he],ball,tg,yaw:.75,pitch:.42,dist:34,look:new T.Vector3(0,1.5,-10),drag:null,hover:null,ray:new T.Raycaster(),
      labs:{p1:lab('1'),p2:lab('2'),end:lab('End'),you:lab('You'),tg:lab('Target')},dirty:true};
    cv.addEventListener('pointerdown',p3Down);cv.addEventListener('pointermove',p3Move);cv.addEventListener('pointerup',p3Up);cv.addEventListener('pointercancel',p3Up);
    cv.addEventListener('wheel',e=>{e.preventDefault();P3.dist=Math.max(12,Math.min(70,P3.dist*(e.deltaY>0?1.1:.9)))},{passive:false});
    cv.addEventListener('contextmenu',e=>e.preventDefault());
  }catch(e){console.warn(e);P3=null;p3Fail=true}
  return P3}
function p3View(v){if(!P3)return;const V={behind:[0,.32,30],above:[0,1.45,38],side:[Math.PI/2,.18,34],angle:[.75,.42,34]}[v];if(!V)return;[P3.yaw,P3.pitch,P3.dist]=V;P3.look.set(0,1.5,-10)}
function p3Pick(e){const r=P3.cv.getBoundingClientRect(),m=new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);P3.ray.setFromCamera(m,P3.cam);return P3.ray}
function p3Down(e){if(!P3)return;const ray=p3Pick(e),hit=e.button===0?ray.intersectObjects(P3.h,false)[0]:null;P3.cv.setPointerCapture?.(e.pointerId);e.preventDefault();
  if(hit){// drag the handle across a flat sheet that faces you, through where the handle is now
    const n=new THREE.Vector3();P3.cam.getWorldDirection(n);if(e.shiftKey){n.y=0;n.normalize()}P3.drag={k:hit.object.userData.k,plane:new THREE.Plane().setFromNormalAndCoplanarPoint(n.negate(),hit.object.position.clone()),up:!!e.shiftKey};P3.cv.style.cursor='grabbing'}
  else P3.drag={orbit:true,x:e.clientX,y:e.clientY,pan:e.button===2}}
function p3Move(e){if(!P3)return;const d=P3.drag;
  if(!d){const hit=p3Pick(e).intersectObjects(P3.h,false)[0];P3.cv.style.cursor=hit?'grab':'move';return}
  if(d.orbit){const dx=e.clientX-d.x,dy=e.clientY-d.y;d.x=e.clientX;d.y=e.clientY;
    if(d.pan){const s=P3.dist*.0016;P3.look.x-=Math.cos(P3.yaw)*dx*s;P3.look.z+=Math.sin(P3.yaw)*dx*s;P3.look.y=Math.max(0,Math.min(20,P3.look.y+dy*s))}
    else{P3.yaw-=dx*.008;P3.pitch=Math.max(.05,Math.min(1.5,P3.pitch+dy*.006))}return}
  const pt=new THREE.Vector3();if(!p3Pick(e).ray.intersectPlane(d.plane,pt))return;const pa=curPath();
  let f=-pt.z/PV.D,l=pt.x/PV.D,u=(pt.y-PV.HAND)/PV.D;
  f=Math.max(-.5,Math.min(2,f));l=Math.max(-1.5,Math.min(1.5,l));u=Math.max(-PV.HAND/PV.D,Math.min(1.4,u));
  if(d.k==='end'){let el=Math.max(-1,Math.min(1,l)),eu=Math.max(-1,Math.min(1,u));if(pa.snap&&Math.hypot(el,eu)<.08){el=0;eu=0}pa.end[0]=el;pa.end[1]=eu}
  else{const q=pa[d.k];if(d.up){q[2]=u}else{q[0]=f;q[1]=l;q[2]=u}}
  if(!pa.on)pa.on=true;P3.dirty=true}
function p3Up(){if(!P3)return;if(P3.drag&&P3.drag.k){P3.drag=null;pathChanged()}else P3.drag=null;P3.cv.style.cursor=''}
function drawPaths(){if(P3)P3.dirty=true;$('pends').textContent=pathEndText()}
function pathEndText(){const pa=curPath(),mt=v=>Math.round(Math.abs(v)*PV.D*10)/10,L=[];
  const side=Math.abs(pa.end[0])>1e-3?`${mt(pa.end[0])} m to the ${pa.end[0]>0?'right':'left'} of the target`:'',up=Math.abs(pa.end[1])>1e-3?`${mt(pa.end[1])} m ${pa.end[1]>0?'above':'below'}`:'';
  return side&&up?`The path ends ${side}, and ${up} it.`:side?`The path ends ${side}.`:up?`The path ends ${up} the target.`:'The path ends right on the target.'}
function p3Rebuild(){const T=THREE,pa=curPath(),pts=[],sh=[];
  for(let i=0;i<=90;i++){const q=pathPoint(pa,i/90),v=pvW(q[0],q[1],q[2]);pts.push(v);sh.push(new T.Vector3(v.x,.03,v.z))}
  P3.pathLine.geometry.dispose();P3.pathLine.geometry=new T.TubeGeometry(new T.CatmullRomCurve3(pts),120,.14,8,false);P3.pathLine.material.color.setHex(pa.on?0xf0c97a:0x8a8a8a);
  P3.shadow.geometry.dispose();P3.shadow.geometry=new T.BufferGeometry().setFromPoints(sh);
  const a=pvW(0,0,0),b=pvW(...pa.p1),c=pvW(...pa.p2),e=pvW(1,pa.end[0],pa.end[1]);
  P3.h[0].position.copy(b);P3.h[1].position.copy(c);P3.h[2].position.copy(e);
  P3.h[2].material.color.setHex(Math.hypot(pa.end[0],pa.end[1])<1e-3?0x7dffb0:0xffd23f);P3.h[2].material.emissive.copy(P3.h[2].material.color);
  P3.guides.geometry.dispose();P3.guides.geometry=new T.BufferGeometry().setFromPoints([a,b,e,c]);
  // dashed stems down to the ground show how high each handle is
  P3.stems.geometry.dispose();P3.stems.geometry=new T.BufferGeometry().setFromPoints([b,new T.Vector3(b.x,0,b.z),c,new T.Vector3(c.x,0,c.z),e,new T.Vector3(e.x,0,e.z)]);P3.stems.computeLineDistances();
  P3.dirty=false}
function p3Label(el,v){const r=P3.cv.getBoundingClientRect(),m=$('pmid').getBoundingClientRect(),p=v.clone().project(P3.cam);
  if(p.z>1){el.style.display='none';return}el.style.display='';el.style.left=(r.left-m.left+(p.x+1)/2*r.width)+'px';el.style.top=(r.top-m.top+(1-p.y)/2*r.height)+'px'}
function pathLoop(t){if(!pathOn||!bookOpen)return;requestAnimationFrame(pathLoop);if(!p3Init())return;pathAnimT=t/1000;
  const cv=P3.cv,w=cv.clientWidth,h=cv.clientHeight;if(!w||!h)return;const pr=P3.r.getPixelRatio();if(cv.width!==Math.round(w*pr)||cv.height!==Math.round(h*pr)){P3.r.setSize(w,h,false);P3.cam.aspect=w/h;P3.cam.updateProjectionMatrix()}
  if(P3.dirty)p3Rebuild();const pa=curPath();
  P3.cam.position.set(P3.look.x+Math.sin(P3.yaw)*Math.cos(P3.pitch)*P3.dist,P3.look.y+Math.sin(P3.pitch)*P3.dist,P3.look.z+Math.cos(P3.yaw)*Math.cos(P3.pitch)*P3.dist);P3.cam.lookAt(P3.look);
  const k=(pathAnimT%(pa.time+.6))/pa.time;P3.ball.visible=k<=1;if(k<=1){const q=pathPoint(pa,k);P3.ball.position.copy(pvW(q[0],q[1],q[2]))}
  for(const m of P3.h)m.rotation.y+=.02;
  P3.r.render(P3.sc,P3.cam);
  p3Label(P3.labs.p1,P3.h[0].position.clone().setY(P3.h[0].position.y+1));p3Label(P3.labs.p2,P3.h[1].position.clone().setY(P3.h[1].position.y+1));p3Label(P3.labs.end,P3.h[2].position.clone().setY(P3.h[2].position.y+1.1));
  p3Label(P3.labs.you,new THREE.Vector3(0,3,0));p3Label(P3.labs.tg,P3.tg.position.clone().setY(2.6))}
$('pviews').addEventListener('click',e=>{const b=e.target.closest('[data-pv]');if(b)p3View(b.dataset.pv)});
