// Spellwright of Hollowmere: things spells make and throw (boulders, walls, swords), portals, copies of you and curses.
const OBJ_LIFE={boulder:25,rock:20,wall:14,sword:20,spike:15,fireorb:15,waterorb:15,shard:1.4};
function makeObj(k,x,y,z,ctx){
  if(st.objs.length>=60){const old=st.objs.find(o=>o.state==='idle')||st.objs[0];objGone(old)}
  const d=OBJS[k]||{r:.4};const o={kind:k,x,y,z,vx:0,vy:0,vz:0,state:k==='wall'?'wall':'held',r:d.r,life:OBJ_LIFE[k]||15,owner:'me',grp:ctx&&ctx.grp,rot:0,spin:0,mesh:null,nid:netId(),hy:y};
  if(k==='wall'){o.y=groundY(x,z);o.rise=0}
  st.objs.push(o);
  const gy=groundY(x,z);if(k==='wall'||k==='boulder'){FX.debris(x,gy+.3,z,0x6a5a48,14,5);FX.shake(.12)}else FX.pillar(x,z,k==='fireorb'?0xff8a3d:k==='waterorb'||k==='spike'?0x8fd8ff:0xd8c09a,2);
  return o;
}
function objGone(o){if(!o||o.gone)return;o.gone=true;o.life=0}
// grab: a loose boulder nearby, or tear one out of the ground (next to a rock if there is one)
function objGrab(ctx,r){
  const p=st.p;let best=null,bd=r;
  for(const o of st.objs){if(o.gone||o.owner!=='me'||!['boulder','rock'].includes(o.kind)||!['idle','held'].includes(o.state))continue;const d=Math.hypot(o.x-ctx.x,o.z-ctx.z);if(d<bd){bd=d;best=o}}
  if(best){best.state='held';best.hy=groundY(best.x,best.z)+1.6;best.grp=ctx.grp;return best}
  let rock=null;bd=r;for(const q of (level.map.props||[])){if(q.t!=='rock')continue;const d=Math.hypot(q.x-ctx.x,q.z-ctx.z);if(d<bd){bd=d;rock=q}}
  const sx=rock?rock.x+(Math.random()-.5):ctx.x+Math.cos(ctx.dir)*2,sz=rock?rock.z+(Math.random()-.5):ctx.z+Math.sin(ctx.dir)*2;
  const o=makeObj('boulder',sx,groundY(sx,sz)-.6,sz,ctx);o.hy=groundY(sx,sz)+1.6;o.state='held';FX.ring(sx,sz,2.2,0xb89a70,.5);
  return o;
}
function objLaunch(o,t,cb){
  const tx=t.x,tz=t.z,ty=groundY(tx,tz)+1,d=Math.max(1,Math.hypot(tx-o.x,tz-o.z)),sp=o.kind==='boulder'?24:30,tt=d/sp,g=9;
  o.vx=(tx-o.x)/tt;o.vz=(tz-o.z)/tt;o.vy=(ty-o.y)/tt+.5*g*tt;o.state='fly';o.onhit=cb;o.flyT=0;o.g=g;o.spin=8;
  FX.burst(o.x,o.y,o.z,0xd8c09a,10);
}
function objShatter(o,n,cb){
  const col=o.kind==='spike'?0xbff4ff:o.kind==='fireorb'?0xff8a3d:0x8a7a62;
  const L=o.kind==='wall'?2.4:0;const a0=o.rot||0;
  for(let i=0;i<n;i++){const along=L?(Math.random()-.5)*2*L:0,px=o.x+Math.cos(a0)*along,pz=o.z-Math.sin(a0)*along,py=(o.kind==='wall'?groundY(o.x,o.z)+.4+Math.random()*1.6:o.y);
    const a=Math.random()*6.283,sp=12+Math.random()*10;
    const s={kind:'shard',x:px,y:py,z:pz,vx:Math.cos(a)*sp,vy:2+Math.random()*4,vz:Math.sin(a)*sp,state:'shard',r:.22,life:1.4,owner:'me',grp:o.grp,onhit:cb,mesh:null,nid:netId(),col,spin:12,mat:o.kind};
    st.objs.push(s)}
  const gy=groundY(o.x,o.z);FX.debris(o.x,gy+1,o.z,col,30,12);FX.explode(o.x,gy+.8,o.z,2.5,o.kind==='spike'?'frost':o.kind==='fireorb'?'fire':'earth');FX.shake(.35);
  objGone(o);
}
function objRun(cb,x,z,targets,o){if(!cb)return;const c2={...cb.ctx,x,z,targets,stop:false,obj:null};spawnThread(runList(cb.b.in,c2),c2)}
const ENEMY=()=>st.mons.filter(m=>m.hp>0);
function objImpact(o,hitM){
  const gy=groundY(o.x,o.z),R=o.r+1.1;const t=hitM?[hitM]:[];for(const m of ENEMY())if(!t.includes(m)&&Math.hypot(m.x-o.x,m.z-o.z)<R+m.r)t.push(m);
  const el=o.kind==='fireorb'?'fire':o.kind==='spike'?'frost':o.kind==='waterorb'?'water':'earth';
  if(o.kind==='boulder'||o.kind==='rock'||o.kind==='wall'){FX.debris(o.x,gy+.3,o.z,0x7a6a58,18,7);FX.ring(o.x,o.z,R+1,0xd8c09a,.4);FX.shake(o.kind==='boulder'?.3:.1)}
  else if(o.kind==='waterorb')FX.splash(o.x,o.y,o.z);else FX.impact(o.x,o.y,o.z,el,1);
  netFx('i',o.x,o.y,o.z,el);
  objRun(o.onhit,o.x,o.z,t,o);o.onhit=null;
}
// solid conjured walls push you and monsters out, and stop bolts
function wallCircles(o){const L=[],a=o.rot||0;for(let i=-2;i<=2;i++)L.push({x:o.x+Math.cos(a)*i*1.15,z:o.z-Math.sin(a)*i*1.15,r:.7});return L}
function objBlock(e){for(const o of st.objs)if(o.state==='wall'&&!o.gone)for(const c of wallCircles(o))push(e,c)}
function objHitWall(s){for(const o of st.objs)if(o.state==='wall'&&!o.gone&&o.rise>.6)for(const c of wallCircles(o))if(Math.hypot(s.x-c.x,s.z-c.z)<c.r+.25)return true;if(typeof netWallHit==='function'&&netWallHit(s))return true;return false}
// portals: whatever flies into one comes out of the other, heading back to the first, so it loops
function portalPass(s){
  for(const pr of st.portals){if(s.pcd>st.t)continue;
    for(const [ix,iz,ox,oz] of [[pr.ax,pr.az,pr.bx,pr.bz],[pr.bx,pr.bz,pr.ax,pr.az]]){
      if(Math.hypot(s.x-ix,s.z-iz)<pr.r){const dir=Math.atan2(iz-oz,ix-ox),sp=s.vx!==undefined&&s.a===undefined?Math.hypot(s.vx,s.vz):0;
        s.x=ox+Math.cos(dir)*1.5;s.z=oz+Math.sin(dir)*1.5;if(s.a!==undefined)s.a=dir;else{s.vx=Math.cos(dir)*sp;s.vz=Math.sin(dir)*sp;s.vy=Math.max(0,s.vy||0)}
        s.looped=true;s.loopEnd=st.t+pr.t;s.left=60;s.life=Math.max(s.life||0,pr.t);s.pcd=st.t+.12;
        FX.burst(ix,groundY(ix,iz)+1.3,iz,0x2bb0b8,8);FX.burst(s.x,groundY(s.x,s.z)+1.3,s.z,0xff8a3d,8);return}}}
}
function decoyTick(q,dt){
  const p=st.p;q.wt=(q.wt||0)-dt;if(q.wt<=0){q.wt=.6+Math.random()*1.2;const toMe=Math.hypot(q.x-p.x,q.z-p.z)>7;q.wa=toMe?Math.atan2(p.z-q.z,p.x-q.x)+(Math.random()-.5):Math.random()*6.283}
  move(q,q.wa,q.A.sp,dt);q.face=q.wa;clampA(q);for(const b of st.blockers)push(q,b);objBlock(q);
  if(q.hp<=0||q.life<=0){FX.burst(q.x,groundY(q.x,q.z)+1,q.z,0xc3a6ff,14)}
}
// ---------- each frame ----------
function objTick(dt){
  const p=st.p;
  for(const o of st.objs){if(o.gone)continue;o.life-=dt;if(o.life<=0){if(o.state!=='shard')FX.burst(o.x,o.y,o.z,0xd8c09a,8);objGone(o);continue}
    let gy=groundY(o.x,o.z);
    if(o.state==='held'){o.y+=(o.hy-o.y)*Math.min(1,dt*4);if(o.rise===undefined&&Math.random()<.3)FX.burst(o.x,o.y-.4,o.z,0xc3a6ff,1)}
    else if(o.state==='wall'){o.rise=Math.min(1,(o.rise||0)+dt*2.5);o.y=gy}
    else if(o.state==='frozen'){if(Math.random()<.15)FX.burst(o.x,o.y,o.z,0xbff4ff,1)}
    else if(o.state==='orbit'){const cx=o.oc==='me'?p.x:o.ocx,cz=o.oc==='me'?p.z:o.ocz;o.oang+=o.ospd*dt;const tx=cx+Math.cos(o.oang)*o.orad,tz=cz+Math.sin(o.oang)*o.orad;o.x+=(tx-o.x)*Math.min(1,dt*10);o.z+=(tz-o.z)*Math.min(1,dt*10);o.y+=(groundY(o.x,o.z)+1.4-o.y)*Math.min(1,dt*6);o.spin=6;
      if(Math.random()<.5)FX.trail(o.x,o.y,o.z,'earth',.6);
      for(const m of ENEMY())if(Math.hypot(m.x-o.x,m.z-o.z)<o.r+m.r&&!(o.bumpT&&o.bumpT.get(m)>st.t)){(o.bumpT||(o.bumpT=new Map())).set(m,st.t+.8);hurt(m,4);const k=ang(o,m);if(!m.remote){m.x+=Math.cos(k)*2;m.z+=Math.sin(k)*2}else netStatus(m,{},Math.cos(k)*2,Math.sin(k)*2);FX.debris(o.x,o.y,o.z,0x7a6a58,6,4)}}
    else if(o.state==='fly'||o.state==='shard'||o.state==='fall'||o.state==='idle'){
      const g=o.state==='fall'?25:o.state==='idle'?20:(o.g||9);o.vy-=g*dt;o.x+=(o.vx||0)*dt;o.y+=o.vy*dt;o.z+=(o.vz||0)*dt;portalPass(o);
      if(o.state==='fly'||o.state==='shard'){if(Math.random()<.7)FX.trail(o.x,o.y,o.z,o.kind==='fireorb'?'fire':o.kind==='spike'||o.mat==='spike'?'frost':'earth',o.state==='shard'?.35:.9);
        const hit=ENEMY().find(m=>Math.hypot(m.x-o.x,m.z-o.z)<o.r+m.r+.15&&o.y<groundY(m.x,m.z)+(m.y||0)+2.4&&o.y>groundY(m.x,m.z)+(m.y||0)-.6&&!(o.hitT&&o.hitT.get(m)>st.t));
        if(hit){if(o.state==='shard'){FX.burst(o.x,o.y,o.z,o.col,6);objRun(o.onhit,hit.x,hit.z,[hit]);objGone(o);continue}
          if(o.looped){(o.hitT||(o.hitT=new Map())).set(hit,st.t+.6);objRun(o.onhit?{...o.onhit}:null,hit.x,hit.z,[hit]);continue}
          objImpact(o,hit);o.state='idle';o.vx*=.2;o.vz*=.2;o.vy=3;o.life=Math.min(o.life,6);continue}
        if(objHitWall(o)||(typeof shotHitsSolid==='function'&&shotHitsSolid(o,o.y,o.state==='shard'?6:o.kind==='boulder'?45:20))){if(o.state==='shard'){objGone(o);continue}objImpact(o,null);o.state='idle';o.vx=o.vz=0;continue}}
      {const sf=typeof solidFloor==='function'?solidFloor(o.x,o.z,o.y-o.r+.3):-1e9;if(sf>gy)gy=sf}
      if(o.y<=gy+o.r){o.y=gy+o.r;
        if(o.state==='fly'){objImpact(o,null);o.state='idle';o.vx*=.25;o.vz*=.25;o.vy=0;o.life=Math.min(o.life,6)}
        else if(o.state==='fall'){objImpact(o,null);o.state='idle';o.vy=0;o.vx=o.vz=0;o.life=Math.min(o.life,6)}
        else if(o.state==='shard'){objGone(o);continue}
        else{o.vy=0;o.vx*=Math.max(0,1-dt*3);o.vz*=Math.max(0,1-dt*3)}}
      clampA(o)}
    else if(o.state==='seek'){o.seekT-=dt;if(o.seekT<=0){FX.burst(o.x,o.y,o.z,0xc3e6ff,12);objGone(o);continue}
      const t=nearestMon(o,40);const ty=t?groundY(t.x,t.z)+1.2:gy+2.5;
      if(t){const a=Math.atan2(t.z-o.z,t.x-o.x);o.vx=(o.vx||0)+(Math.cos(a)*14-(o.vx||0))*Math.min(1,dt*4);o.vz=(o.vz||0)+(Math.sin(a)*14-(o.vz||0))*Math.min(1,dt*4)}
      else{o.vx=(o.vx||0)*.95;o.vz=(o.vz||0)*.95}
      o.x+=o.vx*dt;o.z+=o.vz*dt;o.y+=(ty-o.y)*Math.min(1,dt*5);o.face=Math.atan2(o.vz,o.vx);FX.trail(o.x,o.y,o.z,'arcane',.5);
      if(t&&Math.hypot(t.x-o.x,t.z-o.z)<t.r+.6&&!(o.hitT[t.nid||t.id||st.mons.indexOf(t)]>st.t)){o.hitT[t.nid||t.id||st.mons.indexOf(t)]=st.t+.7;FX.impact(o.x,o.y,o.z,'arcane',.6);netFx('i',o.x,o.y,o.z,'arcane');objRun(o.onhit,t.x,t.z,[t]);
        const k=Math.atan2(o.z-t.z,o.x-t.x);o.vx=Math.cos(k)*10;o.vz=Math.sin(k)*10}}
  }
  st.objs=st.objs.filter(o=>!o.gone||(dropMesh(o),false));
  // portals close
  for(const pr of st.portals)pr.t-=dt;st.portals=st.portals.filter(pr=>pr.t>0||(dropMesh(pr),false));
  // projectile wards
  for(const w of st.pwards){w.t-=dt;w.cd-=dt;if(w.cd>0||p.dead)continue;
    const near=q=>Math.hypot(q.x-p.x,q.z-p.z)<w.r;
    let q=st.orbs.find(o=>o.life>0&&o.team!==p.team&&near(o));
    if(!q&&typeof netHostileProj==='function')q=netHostileProj().find(near);
    if(q){const cost=costList(w.body,0,[]);if(cost>p.mana)continue;p.mana-=cost;w.cd=1.2;const ctx={grp:w.grp,x:p.x,z:p.z,dir:ang(p,q),targets:[],stop:false,proj:q};w.grp.stop=false;spawnThread(runList(w.body,ctx),ctx)}}
  st.pwards=st.pwards.filter(w=>w.t>0);
}
// ---------- looks ----------
const OBJ_GEO={};
function objMesh(o){
  const g=new T.Group();let m;
  if(o.kind==='boulder'){m=new T.Group();const v=Math.abs(o.nid)%5,b=makeRock(v,1.3);b.scale.set(1.25,1.12,1.18);b.position.y=-.5;m.add(b);
    const moss=new T.Mesh(new T.IcosahedronGeometry(.55,2),mat('moss',0x4f7a30,{rep:[2,2]}));moss.scale.set(1.1,.35,.9);moss.position.set(.1,.42,0);m.add(moss);
    for(let i=0;i<4;i++){const c=makeRock((v+i+1)%5,.28);const a=i*1.7;c.position.set(Math.cos(a)*.6,-.2+Math.sin(i)*.25,Math.sin(a)*.6);m.add(c)}
    const crack=new T.MeshBasicMaterial({color:0x2a2018});for(let i=0;i<3;i++){const c=new T.Mesh(new T.BoxGeometry(.03,.5,.02),crack);const a=i*2.1;c.position.set(Math.cos(a)*.74,.05,Math.sin(a)*.74);c.lookAt(0,0,0);c.rotation.z=.5*i;m.add(c)}}
  else if(o.kind==='rock'||o.kind==='shard'){const s=o.kind==='shard'?(o.mat==='spike'?.35:.45):.6;if(o.mat==='spike'){m=new T.Mesh(new T.OctahedronGeometry(.2,0),new T.MeshStandardMaterial({color:0xbff4ff,emissive:0x2a7aa8,emissiveIntensity:.6,roughness:.2,transparent:true,opacity:.85}))}else{m=makeRock(Math.abs(o.nid)%5,s);m.position.y=-.1}}
  else if(o.kind==='wall'){m=new T.Group();for(let i=-2;i<=2;i++){const w=makeWallSeg(Math.abs(o.nid+i)%4);w.position.x=i*1.15;w.scale.set(1,1.3,1);m.add(w)}}
  else if(o.kind==='sword'){m=new T.Group();const steel=new T.MeshStandardMaterial({color:0xdfe8ff,metalness:.9,roughness:.2,emissive:0x5a7aff,emissiveIntensity:.5});
    const blade=new T.Mesh(new T.CylinderGeometry(.02,.07,1.1,4),steel);blade.rotation.z=-Math.PI/2;blade.position.x=.55;blade.scale.z=.3;
    const guard=new T.Mesh(new T.BoxGeometry(.06,.34,.06),new T.MeshStandardMaterial({color:0xe0a94a,metalness:.8,roughness:.3}));
    const hilt=new T.Mesh(new T.CylinderGeometry(.03,.03,.28,8),new T.MeshStandardMaterial({color:0x3a2a4a}));hilt.rotation.z=Math.PI/2;hilt.position.x=-.16;
    const glow=new T.Mesh(new T.CylinderGeometry(.06,.14,1.2,6),new T.MeshBasicMaterial({color:0x8fb0ff,transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false}));glow.rotation.z=-Math.PI/2;glow.position.x=.55;glow.scale.z=.4;
    m.add(blade,guard,hilt,glow)}
  else if(o.kind==='spike'){m=new T.Mesh(new T.ConeGeometry(.22,1.4,6),new T.MeshStandardMaterial({color:0xbff4ff,emissive:0x2a7aa8,emissiveIntensity:.6,roughness:.15,transparent:true,opacity:.85}));m.rotation.z=-Math.PI/2}
  else{const col=o.kind==='fireorb'?0xff8a3d:0x3aa8ff;m=new T.Group();m.add(new T.Mesh(new T.SphereGeometry(.28,16,12),new T.MeshBasicMaterial({color:0xffffff})));m.add(new T.Mesh(new T.SphereGeometry(.55,16,12),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.5,blending:T.AdditiveBlending,depthWrite:false})))}
  m.traverse(c=>{if(c.isMesh)c.castShadow=true});g.add(m);g.userData.inner=m;scene.add(g);return g;
}
function renderObjs(dt){
  for(const o of st.objs){if(!o.mesh)o.mesh=objMesh(o);const g=o.mesh;g.position.set(o.x,o.y,o.z);
    if(o.kind==='wall'){g.rotation.y=o.rot||0;g.scale.y=Math.max(.02,o.rise||0);g.position.y=o.y-(1-(o.rise||0))*.5}
    else if(o.kind==='sword'){g.rotation.y=-(o.face??o.oang??0);g.rotation.z=o.state==='seek'?0:Math.sin(st.t*2)*.2-.6;if(o.state!=='seek')g.rotation.y=st.t*1.5}
    else{o.ry=(o.ry||0)+(o.spin||.3)*dt;g.rotation.set(o.ry*.7,o.ry,0)}
    if(o.state==='frozen'&&!o.ice){o.ice=new T.Mesh(new T.IcosahedronGeometry(o.r+.35,1),new T.MeshStandardMaterial({color:0xbff4ff,transparent:true,opacity:.35,roughness:.1,emissive:0x3a8ac8,emissiveIntensity:.4}));g.add(o.ice)}
    if(o.ice&&o.state!=='frozen'){g.remove(o.ice);o.ice=null;FX.burst(o.x,o.y,o.z,0xbff4ff,16)}}
  for(const pr of st.portals){if(!pr.mesh){pr.mesh=new T.Group();for(const [x,z,c] of [[pr.ax,pr.az,0x2bb0b8],[pr.bx,pr.bz,0xff8a3d]]){const gp=new T.Group();
      const ring=new T.Mesh(new T.TorusGeometry(1.25,.12,10,40),new T.MeshBasicMaterial({color:c}));const disc=new T.Mesh(new T.CircleGeometry(1.2,40),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.35,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
      const swirl=new T.Mesh(new T.RingGeometry(.3,1.1,40,1,0,4.2),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.35,side:T.DoubleSide,blending:T.AdditiveBlending,depthWrite:false}));
      gp.add(ring,disc,swirl);gp.position.set(x,groundY(x,z)+1.4,z);gp.userData.swirl=swirl;const L=new T.PointLight(c,1.2,7,2);L.position.y=0;gp.add(L);pr.mesh.add(gp)}
      const [A,Bm]=pr.mesh.children;A.lookAt(Bm.position);Bm.lookAt(A.position);scene.add(pr.mesh)}
    for(const gp of pr.mesh.children){gp.userData.swirl.rotation.z-=dt*4;const k=Math.min(1,pr.t*2);gp.scale.setScalar(k)}
    if(Math.random()<.4){FX.burst(pr.ax,groundY(pr.ax,pr.az)+1.4,pr.az,0x2bb0b8,1);FX.burst(pr.bx,groundY(pr.bx,pr.bz)+1.4,pr.bz,0xff8a3d,1)}}
}
// ---------- curses: frogs, sheep, chickens and water bubbles ----------
function buildFrog(){const g=new T.Group(),skin=new T.MeshStandardMaterial({color:0x4fa83a,roughness:.6}),belly=new T.MeshStandardMaterial({color:0xc8e08a,roughness:.7}),eyeW=new T.MeshStandardMaterial({color:0xffffff}),eyeB=new T.MeshBasicMaterial({color:0x101010});
  const body=new T.Mesh(new T.SphereGeometry(.32,16,12),skin);body.scale.set(1,.7,1.2);body.position.y=.26;g.add(body);
  const bel=new T.Mesh(new T.SphereGeometry(.28,14,10),belly);bel.scale.set(.9,.55,1.05);bel.position.set(0,.2,.04);g.add(bel);
  for(const s of[-1,1]){const e=new T.Mesh(new T.SphereGeometry(.09,12,10),eyeW);e.position.set(s*.14,.46,.22);g.add(e);const pu=new T.Mesh(new T.SphereGeometry(.045,8,8),eyeB);pu.position.set(s*.15,.48,.29);g.add(pu);
    const leg=new T.Mesh(new T.SphereGeometry(.14,10,8),skin);leg.scale.set(.6,.5,1.3);leg.position.set(s*.26,.12,-.12);g.add(leg);
    const foot=new T.Mesh(new T.SphereGeometry(.08,8,6),skin);foot.scale.set(1.3,.3,1);foot.position.set(s*.22,.03,.2);g.add(foot)}
  g.traverse(c=>{if(c.isMesh)c.castShadow=true});return g}
function morphShow(mesh,e,x,y,z,face){
  if(e.morphT>0&&e.morph){if(!e.morphMesh||e.morphMesh.userData.k!==e.morph){if(e.morphMesh)scene.remove(e.morphMesh);
      e.morphMesh=e.morph==='frog'?buildFrog():buildAnimal(e.morph,ANIMALS[e.morph]||ANIMALS.sheep);e.morphMesh.userData.k=e.morph;scene.add(e.morphMesh);FX.burst(x,y+.5,z,0x9dff5a,20)}
    const hop=Math.abs(Math.sin(st.t*5+x))*.25;e.morphMesh.position.set(x,y+hop,z);e.morphMesh.rotation.y=Math.PI/2-face;mesh.visible=false}
  else if(e.morphMesh){scene.remove(e.morphMesh);e.morphMesh=null;FX.burst(x,y+.8,z,0x9dff5a,20)}
  if(e.bubbleT>0){if(!e.bubbleMesh){e.bubbleMesh=new T.Mesh(new T.SphereGeometry(1.25,24,18),new T.MeshStandardMaterial({color:0x8fd8ff,transparent:true,opacity:.32,roughness:.05,metalness:.2,emissive:0x1a5a8a,emissiveIntensity:.3,depthWrite:false}));scene.add(e.bubbleMesh)}
    e.bubbleMesh.position.set(x,y+(e===st.p?1.2:.9),z);e.bubbleMesh.scale.setScalar(1+Math.sin(st.t*6)*.04);if(Math.random()<.2)FX.burst(x,y+.4,z,0x8fd8ff,1)}
  else if(e.bubbleMesh){scene.remove(e.bubbleMesh);e.bubbleMesh=null;FX.splash(x,y+1,z)}
}
