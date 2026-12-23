// Spellwright of Hollowmere: solid things to stand on and hide behind. Blocks, ramps, floors, pillars,
// crates and walls that break. Big arenas are built from these.
const SOLID_KINDS={
 block:{n:'Stone block',col:0x8a8478,m:'stone'},
 ramp:{n:'Ramp',col:0x8a7a62,m:'stone'},
 plank:{n:'Wooden floor',col:0x8a6a44,m:'wood'},
 pillar:{n:'Pillar',col:0x9a948a,m:'stone'},
 bwall:{n:'Breakable wall',col:0xb09a78,m:'stone',hp:110},
 crate:{n:'Crate',col:0x9a7040,m:'wood',hp:45},
 ice:{n:'Ice wall',col:0xbfe8ff,m:'crystal',hp:80},
};
function sanitizeSolid(o,RR){
  if(!o||typeof o!=='object'||!SOLID_KINDS[o.k])return null;const n=(v,a,b,d)=>{v=+v;return isFinite(v)?Math.max(a,Math.min(b,v)):d},r1=v=>Math.round(v*100)/100,R=RR||36;
  return{k:o.k,x:r1(n(o.x,-R,R,0)),z:r1(n(o.z,-R,R,0)),w:r1(n(o.w,.3,30,2)),d:r1(n(o.d,.3,30,2)),h:r1(n(o.h,.1,12,2)),y:r1(n(o.y,0,12,0)),r:r1(n(o.r,-7,7,0))};
}
function solidsInit(map){return(map&&map.solids||[]).map((s,i)=>Object.assign({},s,{id:i,base:groundY(s.x,s.z)+(s.y||0),hp:SOLID_KINDS[s.k].hp||0,max:SOLID_KINDS[s.k].hp||0,gone:false,mesh:null}))}
const SOL=()=>(st&&st.solids)||[];
// a point in the solid's own frame: lx along its width, lz along its depth
function sLocal(s,x,z){const c=Math.cos(s.r||0),n=Math.sin(s.r||0),dx=x-s.x,dz=z-s.z;return[dx*c-dz*n,dx*n+dz*c]}
function sWorld(s,lx,lz){const c=Math.cos(s.r||0),n=Math.sin(s.r||0);return[s.x+lx*c+lz*n,s.z-lx*n+lz*c]}
function sTopAt(s,lx){return s.k==='ramp'?s.base+s.h*Math.max(0,Math.min(1,lx/s.w+.5)):s.base+s.h}
function sInside(s,x,z,m){if(s.k==='pillar')return Math.hypot(x-s.x,z-s.z)<=s.w/2+(m||0);const [lx,lz]=sLocal(s,x,z);return Math.abs(lx)<=s.w/2+(m||0)&&Math.abs(lz)<=s.d/2+(m||0)}
// the highest surface under a spot that someone with feet at this height can stand on
function solidFloor(x,z,feet,r){let best=-1e9;for(const s of SOL()){if(s.gone||!sInside(s,x,z,(r||0)*.4))continue;const [lx]=sLocal(s,x,z),top=sTopAt(s,lx);if(top<=feet+.6&&top>best)best=top}return best}
// keep a body out of walls; returns true if something stopped it
function solidPush(o,feet,ht){let hit=false;
  for(const s of SOL()){if(s.gone)continue;const top=s.base+s.h;if(top<=feet+.55||s.base>=feet+(ht||1.8))continue;
    if(s.k==='pillar'){const d=Math.hypot(o.x-s.x,o.z-s.z),need=s.w/2+o.r;if(d<need){const a=d>1e-4?Math.atan2(o.z-s.z,o.x-s.x):0;o.x=s.x+Math.cos(a)*need;o.z=s.z+Math.sin(a)*need;hit=true}continue}
    const [lx,lz]=sLocal(s,o.x,o.z),hw=s.w/2,hd=s.d/2,cx=Math.max(-hw,Math.min(hw,lx)),cz=Math.max(-hd,Math.min(hd,lz)),dx=lx-cx,dz=lz-cz,d=Math.hypot(dx,dz);
    if(d>=o.r)continue;
    // a ramp only blocks where its slope is already higher than you can step: its sides near the top, and its tall end
    if(s.k==='ramp'&&sTopAt(s,cx)<=feet+.55)continue;
    hit=true;let nx,nz;
    if(d>1e-4){nx=cx+dx/d*o.r;nz=cz+dz/d*o.r}else{const ex=hw-Math.abs(lx),ez=hd-Math.abs(lz);if(ex<ez){nx=Math.sign(lx||1)*(hw+o.r);nz=lz}else{nx=lx;nz=Math.sign(lz||1)*(hd+o.r)}}
    const [wx,wz]=sWorld(s,nx,nz);o.x=wx;o.z=wz}
  return hit}
// the solid at a point in the air, if any (for spells that fly into walls)
function solidAt(x,y,z){for(const s of SOL()){if(s.gone||y<s.base-.05)continue;if(!sInside(s,x,z,0))continue;const [lx]=sLocal(s,x,z);if(y<=sTopAt(s,lx)+.05)return s}return null}
// the height of the ground or of a solid's top under a spot, for aiming and placing things
function surfaceY(x,z,feet){const g=groundY(x,z),f=solidFloor(x,z,feet===undefined?1e9:feet);return Math.max(g,f)}
function feetOf(a){return groundY(a.x,a.z)+(a.y||0)}
// ---------- breaking things ----------
function damageSolid(s,d,fromNet){
  if(!s||s.gone||!s.max||!(d>0))return;s.hp-=d;s.hitT=.15;
  if(!fromNet&&typeof NET!=='undefined'&&NET.live){NET.out.wb=NET.out.wb||[];NET.out.wb.push([s.id,Math.round(d)])}
  if(s.hp<=0)breakSolid(s);
}
function breakSolid(s){
  s.gone=true;s.hp=0;if(s.mesh){scene.remove(s.mesh);s.mesh=null}
  const c=SOLID_KINDS[s.k].col,y=s.base+s.h/2;
  if(typeof FX!=='undefined'&&FX.on){FX.debris(s.x,y,s.z,c,Math.min(40,12+s.w*s.h*3),6);FX.burst(s.x,y,s.z,s.k==='ice'?0xbfe8ff:0xd8c09a,20);FX.shake(.12);
    for(let i=0;i<5;i++){const t=(i/4-.5)*s.w;const [wx,wz]=sWorld(s,t,0);FX.impact(wx,s.base+Math.random()*s.h,wz,s.k==='ice'?'frost':'earth',1.1)}}
  if(typeof num==='function')num(s.x,y+1,s.z,SOLID_KINDS[s.k].n+' broken','#e8d6b0');
}
// an explosion knocks holes in walls and crates near it
function solidsBlast(x,z,r,dmg){for(const s of SOL())if(!s.gone&&s.max&&sInside(s,x,z,r))damageSolid(s,dmg)}
function solidsReset(){for(const s of SOL()){if(s.gone||s.hp<s.max){s.gone=false;s.hp=s.max;if(s.mesh){scene.remove(s.mesh);s.mesh=null}}}}
// a flying spell that runs into a solid: hurt it if it breaks, and say where
function shotHitsSolid(o,y,dmg){const s=solidAt(o.x,y,o.z);if(!s)return null;if(s.max)damageSolid(s,dmg||20);return s}
// ---------- looks ----------
function wedgeGeo(){const g=new T.BoxGeometry(1,1,1,1,1,1),p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0&&p.getX(i)<0)p.setY(i,-.5);g.computeVertexNormals();return g}
function solidMesh(s){
  const K=SOLID_KINDS[s.k],G=new T.Group(),skirt=(s.y||0)>0?0:1.4,rep=(a,b)=>[Math.max(1,Math.round(a/1.6)),Math.max(1,Math.round(b/1.6))];
  const own=s.max>0;const M=(k,c,o)=>mat(k,c,Object.assign({rep:rep(Math.max(s.w,s.d),s.h)},o||{},own?{shared:false}:{}));
  let body;
  if(s.k==='ramp'){body=new T.Mesh(wedgeGeo(),M('stone',K.col));body.scale.set(s.w,s.h,s.d);body.position.y=s.h/2}
  else if(s.k==='pillar'){body=new T.Mesh(new T.CylinderGeometry(s.w/2,s.w/2*1.08,s.h+skirt,20),M('stone',K.col));body.position.y=(s.h-skirt)/2;
    const cap=new T.Mesh(new T.CylinderGeometry(s.w/2*1.2,s.w/2*1.1,.3,20),M('stone',0x7a746a));cap.position.y=s.h-.15;G.add(cap)}
  else if(s.k==='ice'){body=new T.Mesh(new T.BoxGeometry(s.w,s.h,s.d,2,2,1),mat('crystal',K.col,{flat:true,shared:false}));body.position.y=s.h/2;if(body.material){body.material.transparent=true;body.material.opacity=.8}}
  else{body=new T.Mesh(new T.BoxGeometry(s.w,s.h+skirt,s.d,Math.max(1,Math.round(s.w)),1,Math.max(1,Math.round(s.d))),M(K.m,K.col));body.position.y=(s.h-skirt)/2}
  body.castShadow=true;body.receiveShadow=true;G.add(body);G.userData.body=body;
  if(s.k==='block'&&s.h>.6){const lip=new T.Mesh(new T.BoxGeometry(s.w+.14,.2,s.d+.14),M('stone',0x6f6a60));lip.position.y=s.h-.08;lip.receiveShadow=true;G.add(lip)}
  if(s.k==='plank'){for(const side of[-1,1]){const rail=new T.Mesh(new T.BoxGeometry(s.w,.12,.12),M('wood',0x6a4a2a));rail.position.set(0,s.h+.55,side*(s.d/2-.08));G.add(rail);
      for(let i=0;i<=Math.floor(s.w/2);i++){const post=new T.Mesh(new T.BoxGeometry(.12,.6,.12),M('wood',0x6a4a2a));post.position.set(-s.w/2+.1+i*(s.w-.2)/Math.max(1,Math.floor(s.w/2)),s.h+.28,side*(s.d/2-.08));G.add(post)}}}
  if(s.k==='crate'){const band=M('metal',0x5a5048);for(const sx of[-1,1])for(const sz of[-1,1]){const e=new T.Mesh(new T.BoxGeometry(.1,s.h+.02,.1),band);e.position.set(sx*(s.w/2-.03),s.h/2,sz*(s.d/2-.03));G.add(e)}
    const x1=new T.Mesh(new T.BoxGeometry(s.w*1.02,.1,s.d*1.02),band);x1.position.y=s.h*.5;G.add(x1)}
  if(s.k==='bwall'){const crack=new T.MeshBasicMaterial({color:0x2a2018});for(let i=0;i<5;i++){const c=new T.Mesh(new T.BoxGeometry(.05,.4+Math.random()*.7,.02),crack);const side=Math.random()<.5?-1:1;
      c.position.set((Math.random()-.5)*s.w*.8,s.h*(.3+Math.random()*.5),side*(s.d/2+.012));c.rotation.z=(Math.random()-.5)*1.4;G.add(c)}}
  G.position.set(s.x,s.base,s.z);G.rotation.y=s.r||0;scene.add(G);return G;
}
function renderSolids(dt){
  for(const s of SOL()){if(s.gone)continue;if(!s.mesh)s.mesh=solidMesh(s);
    if(s.max){const b=s.mesh.userData.body,m=b&&b.material;if(m&&m.emissive){s.hitT=Math.max(0,(s.hitT||0)-dt);m.emissive.setHex(s.hitT>0?0x664422:0);const k=s.hp/s.max;if(m.color&&s.k!=='ice')m.color.setHex(SOLID_KINDS[s.k].col).multiplyScalar(.55+.45*k)}}}
}
function dropSolids(){for(const s of SOL())if(s.mesh){scene.remove(s.mesh);s.mesh=null}}
// ---------- moving bodies over and around solids ----------
// rival wizards: stand on floors, slide along walls, hop onto low things in the way
function actorPhys(a,dt){
  const g=groundY(a.x,a.z),feet=g+(a.y||0);const hit=solidPush(a,feet,1.8);
  const fl=Math.max(0,solidFloor(a.x,a.z,feet,a.r)-g);a.vy=(a.vy||0)-18*dt;a.y=Math.max(fl,(a.y||0)+a.vy*dt);if(a.y<=fl)a.vy=0;
  if(hit&&a.y<=fl+.02){const ahead=solidFloor(a.x+Math.cos(a.mvA||0)*1.2,a.z+Math.sin(a.mvA||0)*1.2,feet+1.3,a.r);if(ahead>feet+.4)a.vy=7}
}
// ---------- the four big team-battle arenas ----------
function SD(k,x,z,w,d,h,r,y){return{k,x,z,w,d,h,r:r||0,y:y||0}}
// a lookout: a platform on legs with a ramp up and a low parapet
function tower(x,z,size,h,rampDir,face,opens){
  const L=[SD('block',x,z,size,size,h,face||0)],c=Math.cos(rampDir),n=Math.sin(rampDir),len=h*2.3;
  L.push(SD('ramp',x+c*(size/2+len/2),z-n*(size/2+len/2),len,2.4,h,rampDir+Math.PI));
  const rel=rampDir-(face||0),e=size/2-.2,rs=Math.abs(Math.cos(rel))>.5?(Math.cos(rel)>0?'e':'w'):(Math.sin(rel)>0?'s':'n');
  for(const [dx,dz,w,d,side] of[[0,-e,size,.4,'s'],[0,e,size,.4,'n'],[-e,0,.4,size,'w'],[e,0,.4,size,'e']]){
    if(side===rs||(opens||'').includes(side))continue;const [wx,wz]=sWorld({x,z,r:face||0},dx,dz);L.push(SD('block',wx,wz,w,d,.9,face||0,h))}
  return L}
function lineOf(k,x1,z1,x2,z2,w,h,gaps){const L=[],len=Math.hypot(x2-x1,z2-z1),r=-Math.atan2(z2-z1,x2-x1),n=Math.max(1,Math.round(len/w));
  for(let i=0;i<n;i++){if(gaps&&gaps.includes(i))continue;const t=(i+.5)/n;L.push(SD(k,x1+(x2-x1)*t,z1+(z2-z1)*t,len/n-.05,.7,h,r))}return L}
const mirror=L=>[...L,...L.map(s=>Object.assign({},s,{x:-s.x,z:-s.z,r:(s.r||0)+Math.PI}))];
// a ruined outpost in the arena's outer ring: a lookout facing the middle, a broken wall in front and some cover
function outpost(x,z){const d=Math.hypot(x,z),ux=-x/d,uz=-z/d,px=-uz,pz=ux,rd=Math.atan2(z,-x),cx=x+ux*15.5,cz=z+uz*15.5;
  return[...tower(x,z,6,4,rd,rd,''),...lineOf('bwall',cx-px*4,cz-pz*4,cx+px*4,cz+pz*4,2,2.2,[1]),SD('crate',cx+px*6,cz+pz*6,1.4,1.4,1.4,.3),SD('crate',cx+px*6.2+ux*1.5,cz+pz*6.2+uz*1.5,1.3,1.3,1.3,.7),
    SD('pillar',x+px*7,z+pz*7,1.3,1.3,3.5),SD('block',x-px*8+ux*3,z-pz*8+uz*3,.9,4,1.6,Math.atan2(uz,ux))]}
// land that rolls in hills and dips, kept flat under and around everything built, and rising into high ground past the edge
function landGen(m,base,o){
  const RR=m.r,sol=(m.solids||[]).map(q=>({x:q.x,z:q.z,c:Math.cos(q.r||0),n:Math.sin(q.r||0),hw:(q.k==='pillar'?q.w:q.w)/2,hd:(q.k==='pillar'?q.w:q.d)/2})),
    keep=[m.start,m.start2,m.circle].filter(Boolean),seed=o.seed||1,amp=o.hill||3,th=m.theme;
  const fn=(x,z,md)=>{const b=base(x,z),d=Math.hypot(x,z);let h=b.h||0,p=b.p||0;
    const sm=t=>t<=0?0:t>=1?1:t*t*(3-2*t),mask=b.flat?0:sm((md-2)/8),n=fbm(x,z,seed);
    h+=Math.max(-.8,(n-.78)*amp)*mask;
    // little stones and bumps everywhere a building isn't
    h+=(vnoise(x/2.2,z/2.2,seed+29)-.5)*.18*mask;
    const e=d-(RR-3);if(e>0){h+=Math.pow(e,1.22)*.32*(.75+n*.4);if(!p&&e>3)p=th==='frost'?3:th==='ember'?6:e>14&&n>.85?1:5;if(e>22&&n>.9)p=th==='frost'?3:1}
    else if(!p&&mask>.5&&n>1.02)p=th==='frost'?3:th==='ember'?6:5;
    return{h,p}};
  // how far each spot is from the nearest thing built, worked out once over the whole grid
  fn.dist=(n,span,cell)=>{const D=new Float32Array(n*n).fill(1e9),M=12;
    const put=(q,f)=>{const ext=Math.hypot(q.hw||0,q.hd||0)+(q.rr||0)+M,i0=Math.max(0,Math.floor((q.x-ext+span)/cell)),i1=Math.min(n-1,Math.ceil((q.x+ext+span)/cell)),j0=Math.max(0,Math.floor((q.z-ext+span)/cell)),j1=Math.min(n-1,Math.ceil((q.z+ext+span)/cell));
      for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const v=f(-span+i*cell,-span+j*cell),k=j*n+i;if(v<D[k])D[k]=v}};
    for(const q of sol)put(q,(x,z)=>{const dx=x-q.x,dz=z-q.z,lx=dx*q.c-dz*q.n,lz=dx*q.n+dz*q.c;return Math.hypot(Math.max(0,Math.abs(lx)-q.hw),Math.max(0,Math.abs(lz)-q.hd))});
    for(const k of keep){const rr=k.r||5;put({x:k.x,z:k.z,rr},(x,z)=>Math.max(0,Math.hypot(x-k.x,z-k.z)-rr))}
    return D};
  return fn}
function arenaOf(o){const m=mapOf(o);
  // nothing grows or stands inside a building, a ramp or the spots where teams start
  const S=(m.solids||[]).map(q=>Object.assign({},q)),clear=[m.start,m.start2].filter(Boolean);
  m.props=m.props.filter(p=>!S.some(q=>sInside(q,p.x,p.z,1+(PROPS[p.t]&&PROPS[p.t].r||0)*p.s))&&!clear.some(c=>Math.hypot(p.x-c.x,p.z-c.z)<6));
  m.gen=landGen(m,o.base,o.land||{});m.land=true;return m}
const BIG_ARENAS=()=>{const R=72;return[
 arenaOf({name:'Mirror Isle',theme:'marsh',arena:true,r:R,start:{x:-42,z:0},start2:{x:42,z:0},circle:{x:0,z:0,r:6},
  land:{seed:3,hill:3.4},base:(x,z)=>{const c=Math.hypot(x,z),pond=Math.min(Math.hypot(x,z-30),Math.hypot(x,z+30));let h=0;if(pond<9)h-=2.4*(1-pond/9);const ax=Math.abs(x);
    return{h,flat:pond<11,p:pond<10?2:c<7?1:Math.abs(z)<2.4&&ax>8&&ax<34?4:Math.abs(z-20*Math.sign(x||1))<2&&ax>10&&ax<32?4:0}},
  solids:[...outpost(-22,-60),...outpost(22,-60),...outpost(22,60),...outpost(-22,60),SD('block',0,0,11,11,2.2),SD('ramp',-9.6,0,8.2,3,2.2,0),SD('ramp',9.6,0,8.2,3,2.2,Math.PI),...lineOf('block',-5.3,-5.3,5.3,-5.3,1.7,.9,[2,3]).map(s=>Object.assign(s,{y:2.2})),...lineOf('block',-5.3,5.3,5.3,5.3,1.7,.9,[2,3]).map(s=>Object.assign(s,{y:2.2})),
   ...mirror([...tower(-38,-12,6,4,0,0,'n'),...tower(-38,12,6,4,0,0,'s'),SD('plank',-38,0,18,2.6,.25,Math.PI/2,3.9),
    ...lineOf('bwall',-22,-8,-22,8,2,2.4),SD('block',-26,-20,4,.8,1.6,.4),SD('block',-26,20,4,.8,1.6,-.4),SD('block',-14,-14,.8,4,1.6),SD('block',-14,14,.8,4,1.6),
    SD('crate',-18,-24,1.4,1.4,1.4,.3),SD('crate',-16.4,-24.4,1.4,1.4,1.4,.1),SD('crate',-17.2,-24,1.2,1.2,1.2,.2,1.4),SD('crate',-18,24,1.4,1.4,1.4,.5),SD('crate',-30,-4,1.3,1.3,1.3),SD('crate',-30,4,1.3,1.3,1.3,.4),
    SD('pillar',-10,-30,1.4,1.4,5),SD('pillar',-10,30,1.4,1.4,5),SD('ice',-6,-34,4,.6,2.2,.2),SD('block',-44,-26,8,.9,2.6,.8),SD('block',-44,26,8,.9,2.6,-.8)])],
  props:[...scatter('rock',28,26,R-4,201,.6,1.5),...scatter('mush',40,8,R-3,203),...ringProps('lantern',12,R-3,.2),...scatter('pine',24,40,R-3,205,.9,1.4)]}),
 arenaOf({name:'Twin Ruins',theme:'autumn',arena:true,r:R,start:{x:-43,z:0},start2:{x:43,z:0},circle:{x:0,z:0,r:6.5},
  land:{seed:5,hill:3.6},base:(x,z)=>{const ax=Math.abs(x);let h=ax<4?-2.2*(1-ax/4):0;h+=Math.sin(z*.18)*.3*(ax>5&&ax<10?1:0);return{h,flat:ax<7,p:ax<4.5?2:Math.abs(z)<2&&ax>6&&ax<60?4:0}},
  solids:[...outpost(-22,-60),...outpost(22,-60),...outpost(22,60),...outpost(-22,60),SD('plank',0,0,11,4,.3,0,2.3),SD('plank',0,-26,11,3.2,.3,0,2.3),SD('plank',0,26,11,3.2,.3,0,2.3),
   ...mirror([SD('block',-18,-10,10,8,3.4),SD('ramp',-19.4,-2.25,7.5,2.6,3.4,Math.PI/2),...lineOf('bwall',-23,-14,-13,-14,2.5,2.2),SD('block',-18,10,10,8,3.4),SD('ramp',-16.6,2.25,7.5,2.6,3.4,-Math.PI/2),
    SD('block',-13.4,-6.4,.6,1.4,1,0,3.4),SD('block',-13.4,6.4,.6,1.4,1,0,3.4),...lineOf('bwall',-23,14,-13,14,2.5,2.2),
    ...tower(-36,-22,7,5,0),...tower(-36,22,7,5,0),SD('block',-30,0,1,7,1.6),SD('crate',-26,-3,1.4,1.4,1.4),SD('crate',-26,3,1.4,1.4,1.4,.3),SD('crate',-25,1.4,1.2,1.2,1.2,.6,1.4),
    SD('pillar',-8,-18,1.2,1.2,4.5),SD('pillar',-8,18,1.2,1.2,4.5),SD('pillar',-8,-34,1.2,1.2,3),SD('block',-10,-40,6,.8,1.6,.3),SD('block',-10,40,6,.8,1.6,-.3)])],
  props:[...scatter('oak',26,38,R-3,211,.9,1.4),...scatter('rock',22,10,R-4,213,.6,1.3),...scatter('bush',46,6,R-2,217),...ringProps('lantern',10,R-3,.1)]}),
 arenaOf({name:'Frost Ring',theme:'frost',arena:true,r:R,start:{x:-41,z:0},start2:{x:41,z:0},circle:{x:0,z:0,r:7},
  land:{seed:9,hill:2.6},base:(x,z)=>{const c=Math.hypot(x,z);const ridge=Math.max(0,1-Math.abs(c-20)/4)*3.4;const gap=Math.min(1,Math.min(Math.abs(z),Math.abs(x))/5);const lake=c<9?-1.8*(1-c/9):0;
    return{h:ridge*(.15+.85*gap)+lake,flat:c<27,p:c<9?2:ridge*gap>1.2?3:0}},
  solids:[...outpost(-22,-60),...outpost(22,-60),...outpost(22,60),...outpost(-22,60),SD('pillar',0,0,1.8,1.8,6),
   ...mirror([...lineOf('ice',-12,-4,-12,4,2.6,2.4),...lineOf('ice',-4,-12,4,-12,2.6,2.4),SD('block',-28,-8,.9,6,1.8),SD('block',-28,8,.9,6,1.8),
    ...tower(-40,-16,6,4.5,0,0,'n'),...tower(-40,16,6,4.5,0,0,'s'),SD('plank',-40,0,26,2.6,.25,Math.PI/2,4.4),SD('pillar',-22,-28,1.4,1.4,4),SD('pillar',-22,28,1.4,1.4,4),
    SD('crate',-32,-30,1.4,1.4,1.4),SD('crate',-30.6,-30.4,1.4,1.4,1.4,.3),SD('ice',-30,24,4,.7,2.4,.6),SD('block',-16,-36,6,.8,1.6,.5),SD('block',-16,36,6,.8,1.6,-.5)])],
  props:[...scatter('crystal',18,8,R-4,221),...ringProps('stone',8,20,.4,1.2),...scatter('pine',30,30,R-3,223,.9,1.5),...scatter('rock',20,24,R-3,227,.6,1.4)]}),
 arenaOf({name:'Ember Crater',theme:'ember',arena:true,r:R,start:{x:-42,z:0},start2:{x:42,z:0},circle:{x:0,z:0,r:6},
  land:{seed:11,hill:3},base:(x,z)=>{const c=Math.hypot(x,z);let h=c<7?2.6:c<12?2.6*(1-(c-7)/5)-.6*((c-7)/5):c<20?-.6:c<30?-.6*(1-(c-20)/10):0;
    const lava=c>11&&c<19&&!(Math.abs(z)<2.2||Math.abs(x)<2.2);return{h,flat:c<31,p:lava?7:c<7?1:c<12?6:0}},
  solids:[...outpost(-22,-60),...outpost(22,-60),...outpost(22,60),...outpost(-22,60),SD('plank',0,-15,2.8,9,.3,0,-.2),SD('plank',0,15,2.8,9,.3,0,-.2),SD('plank',-15,0,9,2.8,.3,0,-.2),SD('plank',15,0,9,2.8,.3,0,-.2),
   SD('block',0,0,1.2,6,1.6),SD('block',0,0,6,1.2,1.6),
   ...mirror([...tower(-36,-20,6,4,0),...tower(-36,20,6,4,0),...lineOf('bwall',-28,-10,-28,10,2.5,2.4,[3]),SD('pillar',-24,-24,1.6,1.6,4.5),SD('pillar',-24,24,1.6,1.6,4.5),
    SD('crate',-32,-2,1.4,1.4,1.4),SD('crate',-32,2,1.4,1.4,1.4,.4),SD('block',-22,-36,6,.9,1.8,.6),SD('block',-22,36,6,.9,1.8,-.6),SD('block',-44,-8,.9,5,2),SD('block',-44,8,.9,5,2)])],
  props:[...ringProps('crystal',6,9,.5),...scatter('rock',40,22,R-3,231,.7,1.9),...ringProps('stone',8,26,0,1.3)]}),
]};
// ---------- team-battle game modes ----------
const MODES={
 elim:{n:'Elimination',d:'Rounds with no coming back. Knock out every wizard on the other team to win a round. First to 3 rounds wins.'},
 clash:{n:'Team clash',d:'Fallen wizards come back after a few seconds. The first team to knock out 15 wizards wins.'},
 circle:{n:'Hold the circle',d:'Stand in the glowing circle with no enemy in it to score. First team to 100 points wins.'},
 relic:{n:'Relic run',d:'Grab the other team’s relic and carry it to your own while yours is safe at home. First to 3 captures wins.'},
 flag:{n:'Capture the flag',d:'Bring the other team’s flag back to your base. Once a team’s flag is captured, its wizards stop coming back after they fall. Knock them all out to win.'},
};
const CLASH_WIN=15,CIRCLE_WIN=100,RELIC_WIN=3,RESPAWN=4.5;
// ---------- what the modes put on the field: the circle, the relics and their stands ----------
function dropModes(){if(!A||!A.marks)return;for(const m of A.marks){if(m.obj)scene.remove(m.obj);if(m.el)m.el.remove()}A.marks=[]}
function modeMark(kind,team){
  const g=new T.Group();
  if(kind==='circle'){const c=level.map.circle||{x:0,z:0,r:6};
    const ring=new T.Mesh(new T.TorusGeometry(c.r,.12,8,72),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85}));ring.rotation.x=Math.PI/2;g.add(ring);
    const disc=new T.Mesh(new T.CircleGeometry(c.r,64),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.14,depthWrite:false,side:T.DoubleSide}));disc.rotation.x=-Math.PI/2;g.add(disc);
    for(let i=0;i<8;i++){const a=i/8*6.283,pole=new T.Mesh(new T.CylinderGeometry(.06,.06,1.6,6),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.6}));pole.position.set(Math.cos(a)*c.r,.8,Math.sin(a)*c.r);g.add(pole)}
    g.userData={ring,disc};g.position.set(c.x,surfaceY(c.x,c.z,groundY(c.x,c.z)+20)+.06,c.z)}
  else if(kind==='stand'){const s=A.relics[team];const base=new T.Mesh(new T.CylinderGeometry(1.1,1.3,.5,16),mat('stone',0x8a8478,{shared:false}));base.position.y=.25;g.add(base);
    const ring=new T.Mesh(new T.TorusGeometry(1.25,.07,8,40),new T.MeshBasicMaterial({color:TEAMS[team].hex}));ring.rotation.x=Math.PI/2;ring.position.y=.52;g.add(ring);g.position.set(s.hx,groundY(s.hx,s.hz),s.hz)}
  else if(kind==='flag'){const pole=new T.Mesh(new T.CylinderGeometry(.06,.07,3.2,8),mat('wood',0x6b4a2e,{shared:false}));pole.position.y=1.6;g.add(pole);
    const top=new T.Mesh(new T.SphereGeometry(.12,10,8),mat('metal',0xe0a94a,{shared:false}));top.position.y=3.25;g.add(top);
    const cg=new T.PlaneGeometry(1.6,1,12,6);cg.translate(.8,0,0);const cloth=new T.Mesh(cg,new T.MeshStandardMaterial({color:TEAMS[team].hex,emissive:TEAMS[team].hex,emissiveIntensity:.25,side:T.DoubleSide,roughness:.8}));cloth.position.y=2.6;g.add(cloth);
    cloth.userData.base=cg.attributes.position.array.slice();const light=new T.PointLight(TEAMS[team].hex,.9,8);light.position.y=2.4;g.add(light);g.userData={cloth}}
  else{const core=new T.Mesh(new T.OctahedronGeometry(.45,0),new T.MeshStandardMaterial({color:TEAMS[team].hex,emissive:TEAMS[team].hex,emissiveIntensity:.9,roughness:.2,flatShading:true}));
    const halo=new T.Mesh(new T.SphereGeometry(.8,16,12),new T.MeshBasicMaterial({color:TEAMS[team].hex,transparent:true,opacity:.18,depthWrite:false,blending:T.AdditiveBlending}));
    const light=new T.PointLight(TEAMS[team].hex,1.2,9);g.add(core,halo,light);g.userData={core}}
  scene.add(g);const el=document.createElement('div');el.className='plate mark';el.innerHTML='<b></b>';$('labels').appendChild(el);
  const m={kind,team,obj:g,el};A.marks.push(m);return m}
function renderModes(dt){
  if(!arenaOn()||!A)return;const md=A.mode,ex=md==='explore';
  if(!A.marks.length){if(md==='circle'||ex)modeMark('circle');if(md==='relic'||md==='flag'||ex)for(const t of[0,1]){modeMark('stand',t);if(md==='relic')modeMark('relic',t);if(md==='flag')modeMark('flag',t)}}
  for(const m of A.marks){let x,y,z,txt='';
    if(m.kind==='circle'){const o=A.cOwner,col=o>=0?TEAMS[o].hex:o===-2?0xff6b6b:0xffffff;m.obj.userData.ring.material.color.setHex(col);m.obj.userData.disc.material.color.setHex(col);m.obj.userData.disc.material.opacity=.12+Math.sin(st.t*3)*.04;
      x=m.obj.position.x;z=m.obj.position.z;y=m.obj.position.y+2.4;txt=ex?'Circle (Hold the circle)':o>=0?`${TEAMS[o].n} holds the circle`:o===-2?'Contested':'The circle'}
    else if(m.kind==='stand'){x=m.obj.position.x;z=m.obj.position.z;y=m.obj.position.y+(md==='relic'||md==='flag'?4.2:2);txt=ex?`${TEAMS[m.team].n} base`:''}
    else if(m.kind==='flag'){const r=A.relics[m.team];const who=r.carrier==='me'?st.p:r.carrier?[...st.mons,...st.allies].find(a=>a.id===r.carrier):null;let cx=r.x,cz=r.z,cy;
      if(who){cx=who.x-Math.cos(who===st.p?yaw:who.face||0)*.5;cz=who.z-Math.sin(who===st.p?yaw:who.face||0)*.5;cy=groundY(cx,cz)+(who.y||0)+.4}else cy=r.home||r.taken?groundY(r.x,r.z)+.5:surfaceY(r.x,r.z,groundY(r.x,r.z)+3);
      m.obj.position.set(cx,cy,cz);m.obj.scale.setScalar(who?.6:1);
      const cl=m.obj.userData.cloth,a=cl.geometry.attributes.position,b=cl.userData.base;for(let i=0;i<a.count;i++){const px=b[i*3];a.array[i*3+2]=Math.sin(px*3-st.t*7+m.team)*.12*px}a.needsUpdate=true;
      x=cx;y=cy+3.6;z=cz;
      txt=r.taken?`${TEAMS[m.team].n} flag captured`:r.carrier==='me'?'Bring it to your base':r.carrier?`${TEAMS[m.team].n} flag (carried)`:r.home?`${TEAMS[m.team].n} flag`:`${TEAMS[m.team].n} flag (dropped)`;
      if(who&&Math.random()<.4)FX.trail(cx,cy+2.4,cz,'arcane',.5)}
    else{const r=A.relics[m.team];let cx=r.x,cz=r.z,cy;const who=r.carrier==='me'?st.p:r.carrier?[...st.mons,...st.allies].find(a=>a.id===r.carrier):null;
      if(who){cx=who.x;cz=who.z;cy=groundY(cx,cz)+(who.y||0)+3}else cy=(r.home?groundY(cx,cz)+.5:surfaceY(cx,cz,groundY(cx,cz)+3))+1.1+Math.sin(st.t*2)*.15;
      m.obj.position.set(cx,cy,cz);m.obj.userData.core.rotation.y+=dt*1.5;x=cx;y=cy+.9;z=cz;
      txt=r.carrier==='me'?'You carry it home':r.carrier?`${TEAMS[m.team].n} relic (carried)`:r.home?`${TEAMS[m.team].n} relic`:`${TEAMS[m.team].n} relic (dropped)`;
      if(r.carrier==='me'&&Math.random()<.4)FX.trail(cx,cy,cz,'arcane',.6)}
    const s=toScreen(x,y,z);m.el.style.display=s.vis&&txt?'':'none';if(s.vis){m.el.style.left=s.x+'px';m.el.style.top=s.y+'px';m.el.firstChild.textContent=txt}}
}
// ---------- walking around an arena to look at it ----------
function exploreLevel(map){return{kind:'arena',explore:true,name:map.name,map,roster:[{id:'me',name:'You',team:0,me:true}],online:false,host:true,size:1}}
