// Spellwright of Hollowmere: spell paths. Shape the way a spell's bolts and projectiles travel from your hand to
// the target: curve them left or right, arc them high, spiral them, or end beside the target on purpose.
const THROWS={push:{n:'Push forward',o:[.7,-.1,.25]},over:{n:'Overhand throw',o:[.2,.95,.35]},under:{n:'Underhand lob',o:[.45,-.55,.25]},sweep:{n:'Side sweep',o:[.25,0,1.1]},spin:{n:'Spin release',o:[-.2,.35,-.8]}};
const PATH_AFTER={on:'Keep flying the same way',stop:'Burst where the path ends'};
const PATH_PRESETS={
 'Straight':{p1:[.33,0,0],p2:[.66,0,0],end:[0,0],wob:0},
 'High arc':{p1:[.25,0,.45],p2:[.75,0,.45],end:[0,0],wob:0},
 'Curve left':{p1:[.3,.35,0],p2:[.7,.35,0],end:[0,0],wob:0},
 'Curve right':{p1:[.3,-.35,0],p2:[.7,-.35,0],end:[0,0],wob:0},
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
// where the path is at time t (0 to 1), in the path's own frame: [forward, left, up], all as parts of the distance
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
// two views of the path, 20 m to the target: from above (left and right) and from the side (up and down)
const PV={D:20};
// the view zooms out to fit the whole path and its handles; while a handle is dragged it holds still
function pvMap(cv,view){
  if(pathDrag&&pathDrag.cv===cv&&pathDrag.M)return pathDrag.M;
  const w=cv.clientWidth,h=cv.clientHeight,pa=curPath(),ax=view==='top'?1:2;
  let fx0=-.08,fx1=1.12,vy0=view==='top'?-.2:0,vy1=.2;
  const add=(f,v)=>{fx0=Math.min(fx0,f);fx1=Math.max(fx1,f);vy0=Math.min(vy0,v);vy1=Math.max(vy1,v)};
  add(pa.p1[0],pa.p1[ax]);add(pa.p2[0],pa.p2[ax]);add(1,pa.end[ax-1]);for(let i=0;i<=40;i++){const q=pathPoint(pa,i/40);add(q[0],q[ax])}
  const L=60,R=30,T=34,B=view==='top'?34:56,k=Math.min((w-L-R)/(fx1-fx0),(h-T-B)/Math.max(.25,vy1-vy0));
  const x0=L-fx0*k+((w-L-R)-(fx1-fx0)*k)/2,ymid=view==='top'?T+vy1*k+((h-T-B)-(vy1-vy0)*k)/2:h-B+vy0*k;
  return{w,h,toX:f=>x0+f*k,toY:v=>ymid-v*k,fromX:X=>(X-x0)/k,fromY:Y=>(ymid-Y)/k,k,x0,ymid}}
function drawPaths(){for(const v of['top','side'])drawPathView($(v==='top'?'ptop':'pside'),v)}
function drawPathView(cv,view){
  if(!cv)return;const r=Math.min(2,devicePixelRatio||1),W=cv.clientWidth,H=cv.clientHeight;if(!W||!H)return;if(cv.width!==W*r||cv.height!==H*r){cv.width=W*r;cv.height=H*r}
  const x=cv.getContext('2d');if(!x)return;x.setTransform(r,0,0,r,0,0);const M=pvMap(cv,view),pa=curPath(),ax=view==='top'?1:2;
  x.fillStyle='#10141c';x.fillRect(0,0,W,H);
  x.strokeStyle='#ffffff10';x.lineWidth=1;for(let m=-40;m<=60;m+=2){const X=M.toX(m/20);x.beginPath();x.moveTo(X,0);x.lineTo(X,H);x.stroke();const Y=M.toY(m/20);x.beginPath();x.moveTo(0,Y);x.lineTo(W,Y);x.stroke()}
  if(view==='side'){x.fillStyle='#2a3a24';x.fillRect(0,M.ymid+18,W,H);x.fillStyle='#ffffff60';x.font='11px sans-serif';x.fillText('ground',8,M.ymid+32)}
  // straight line, then the path
  x.setLineDash([5,5]);x.strokeStyle='#ffffff40';x.beginPath();x.moveTo(M.toX(0),M.toY(0));x.lineTo(M.toX(1),M.toY(0));x.stroke();x.setLineDash([]);
  const P=t=>{const q=pathPoint(pa,t);return[M.toX(q[0]),M.toY(q[ax])]};
  x.strokeStyle=pa.on?'#f0c97a':'#8a8a8a';x.lineWidth=3;x.beginPath();for(let i=0;i<=80;i++){const [X,Y]=P(i/80);i?x.lineTo(X,Y):x.moveTo(X,Y)}x.stroke();
  // handles
  const e=[1,pa.end[0],pa.end[1]],hs=[[pa.p1,'1'],[pa.p2,'2']];
  x.strokeStyle='#ffffff50';x.lineWidth=1;x.beginPath();x.moveTo(M.toX(0),M.toY(0));x.lineTo(M.toX(pa.p1[0]),M.toY(pa.p1[ax]));x.moveTo(M.toX(1),M.toY(e[ax]));x.lineTo(M.toX(pa.p2[0]),M.toY(pa.p2[ax]));x.stroke();
  // you and the target
  const ux=M.toX(0),uy=M.toY(0);x.fillStyle='#3b5bd9';x.beginPath();x.arc(ux,uy,10,0,6.283);x.fill();x.fillStyle='#24307a';x.beginPath();x.moveTo(ux-8,uy-6);x.lineTo(ux+8,uy-6);x.lineTo(ux,uy-24);x.fill();
  x.fillStyle='#fff';x.font='bold 12px sans-serif';x.fillText('You',ux-12,uy+26);
  const tx=M.toX(1),ty=M.toY(0);x.strokeStyle='#ff6b6b';x.lineWidth=3;x.beginPath();x.arc(tx,ty,13,0,6.283);x.stroke();x.beginPath();x.arc(tx,ty,5,0,6.283);x.stroke();x.fillStyle='#ff9d9d';x.fillText('Target',tx-18,ty+30);
  for(const [q,l] of hs){const X=M.toX(q[0]),Y=M.toY(q[ax]);x.fillStyle='#8fe3ff';x.beginPath();x.arc(X,Y,8,0,6.283);x.fill();x.fillStyle='#0b1020';x.font='bold 10px sans-serif';x.fillText(l,X-3,Y+4)}
  {const X=M.toX(1),Y=M.toY(e[ax]);x.fillStyle=Math.abs(e[ax])<1e-3?'#7dffb0':'#ffd23f';x.beginPath();x.moveTo(X,Y-10);x.lineTo(X+10,Y);x.lineTo(X,Y+10);x.lineTo(X-10,Y);x.closePath();x.fill()}
  // the spell flying along, as a preview
  if(pa.on||true){const t=(pathAnimT%(pa.time+.6))/pa.time;if(t<=1){const [X,Y]=P(t);x.fillStyle='#ffb030';x.shadowColor='#ff7a1a';x.shadowBlur=14;x.beginPath();x.arc(X,Y,6,0,6.283);x.fill();x.shadowBlur=0}}
  x.fillStyle='#ffffffa0';x.font='12px sans-serif';x.fillText(view==='top'?'Seen from above (left is up)':'Seen from the side',10,18);
  const mt=v=>Math.round(v*PV.D*10)/10;if(view==='top'&&Math.abs(pa.end[0])>1e-3)x.fillText(`Ends ${mt(Math.abs(pa.end[0]))} m to the ${pa.end[0]>0?'left':'right'} of the target`,10,H-10);
  if(view==='side'&&Math.abs(pa.end[1])>1e-3)x.fillText(`Ends ${mt(Math.abs(pa.end[1]))} m ${pa.end[1]>0?'above':'below'} the target`,10,H-10);
}
function pathLoop(t){if(!pathOn||!bookOpen)return;pathAnimT=t/1000;drawPaths();requestAnimationFrame(pathLoop)}
for(const id of['ptop','pside']){const cv=$(id),view=id==='ptop'?'top':'side',ax=view==='top'?1:2;
  cv.addEventListener('pointerdown',e=>{const M=pvMap(cv,view),pa=curPath(),r=cv.getBoundingClientRect(),X=e.clientX-r.left,Y=e.clientY-r.top;
    const cands=[['p1',pa.p1[0],pa.p1[ax]],['p2',pa.p2[0],pa.p2[ax]],['end',1,pa.end[ax-1]]];let best=null,bd=18;
    for(const [k,f,v] of cands){const d=Math.hypot(M.toX(f)-X,M.toY(v)-Y);if(d<bd){bd=d;best=k}}
    if(best){pathDrag={k:best,cv,view,ax,M};cv.setPointerCapture?.(e.pointerId);e.preventDefault()}});
  cv.addEventListener('pointermove',e=>{if(!pathDrag||pathDrag.cv!==cv)return;const M=pvMap(cv,view),pa=curPath(),r=cv.getBoundingClientRect();
    let f=Math.max(-.5,Math.min(2,M.fromX(e.clientX-r.left))),v=Math.max(-1.2,Math.min(1.4,M.fromY(e.clientY-r.top)));
    if(pathDrag.k==='end'){if(pa.snap&&Math.abs(v)<.07)v=0;pa.end[ax-1]=Math.max(-1,Math.min(1,v))}else{const q=pa[pathDrag.k];q[0]=f;q[ax]=v}
    if(!pa.on)pa.on=true;drawPaths()});
  const up=()=>{if(pathDrag){pathDrag=null;pathChanged()}};cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up)}
addEventListener('resize',()=>{if(pathOn)drawPaths()});
