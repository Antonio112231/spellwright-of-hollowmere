// Spellwright of Hollowmere: spell effects. Glowing sparks, smoke, embers, flashes of light, shockwaves, lightning and screen shake.
const FX={on:false,P:[],L:[],meshes:[],shakeA:0,shakeX:0,shakeY:0,MAX:2600};
// element looks: core colour, outer colour, smoke colour (or none), how particles fall
const ELEM={
 fire:{a:0xfff0a0,b:0xff5a10,smoke:0x3a3330,ember:0xff9a30,grav:-1.5},
 frost:{a:0xffffff,b:0x6fd6ff,smoke:0xcfefff,ember:0xbff4ff,grav:2},
 storm:{a:0xffffff,b:0xfff36b,smoke:null,ember:0xfff9c0,grav:0},
 poison:{a:0xe6ff8a,b:0x4dff3a,smoke:0x3f6a22,ember:0x9dff5a,grav:-.6},
 life:{a:0xffffe0,b:0x7dffb0,smoke:null,ember:0xd8ffb0,grav:-2.2},
 water:{a:0xe8fbff,b:0x3aa8ff,smoke:0xbfe6ff,ember:0x8fd8ff,grav:9},
 earth:{a:0xd8c09a,b:0x7a5a3a,smoke:0x8a7a62,ember:0x6a5038,grav:12},
 arcane:{a:0xf4e8ff,b:0xa86bff,smoke:null,ember:0xd8b8ff,grav:-.4},
 shadow:{a:0xb8a0ff,b:0x2a1a4a,smoke:0x1a1428,ember:0x8a6aff,grav:-.4},
};
function elemOfCol(c){
  if(c===0xff8a3d||c===0xffb45c)return'fire';if(c===0x8fe3ff)return'frost';if(c===0xfff36b)return'storm';if(c===0x9dff5a)return'poison';
  if(c===0x7dffb0)return'life';if(c===0x3aa8ff)return'water';if(c===0xa5754a||c===0x8d9196)return'earth';return'arcane'}
const VSH=`attribute float size;attribute float alpha;attribute vec3 color;varying vec3 vC;varying float vA;
void main(){vC=color;vA=alpha;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=size*(420.0/max(.1,-mv.z));gl_Position=projectionMatrix*mv;}`;
const FSH_ADD=`varying vec3 vC;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.0;if(r>1.0)discard;float k=pow(1.0-r,1.6);float core=smoothstep(.45,0.,r);gl_FragColor=vec4(vC*(k+core*.8),vA*k);}`;
const FSH_SMK=`varying vec3 vC;varying float vA;void main(){vec2 d=gl_PointCoord-.5;float r=length(d)*2.0;if(r>1.0)discard;float n=sin(gl_PointCoord.x*13.0+gl_PointCoord.y*7.0)*.08;float k=smoothstep(1.0,.15,r+n);gl_FragColor=vec4(vC,vA*k*.8);}`;
FX.init=function(scene){
  const mk=(fsh,blend)=>{const g=new T.BufferGeometry(),N=FX.MAX;
    g.setAttribute('position',new T.BufferAttribute(new Float32Array(N*3),3));g.setAttribute('color',new T.BufferAttribute(new Float32Array(N*3),3));
    g.setAttribute('size',new T.BufferAttribute(new Float32Array(N),1));g.setAttribute('alpha',new T.BufferAttribute(new Float32Array(N),1));
    const m=new T.ShaderMaterial({vertexShader:VSH,fragmentShader:fsh,transparent:true,depthWrite:false,blending:blend});
    const p=new T.Points(g,m);p.frustumCulled=false;scene.add(p);return p};
  FX.add=mk(FSH_ADD,T.AdditiveBlending);FX.smk=mk(FSH_SMK,T.NormalBlending);FX.smk.renderOrder=1;FX.add.renderOrder=2;
  for(let i=0;i<6;i++){const l=new T.PointLight(0xffffff,0,12,2);l.userData={t:0,T:1,i0:0};scene.add(l);FX.L.push(l)}
  FX.scene=scene;FX.on=true;FX.tmpC=new T.Color();FX.tmpC2=new T.Color();
};
// one particle. sys 0 glows (additive), sys 1 is smoke or dust
function fxP(o){if(!FX.on||FX.P.length>=FX.MAX)return null;const p=Object.assign({x:0,y:0,z:0,vx:0,vy:0,vz:0,life:1,max:1,s0:.3,s1:.1,a0:1,c0:0xffffff,c1:null,drag:1.5,grav:0,sys:0,bounce:0},o);p.max=p.life;FX.P.push(p);return p}
const rnd=(a,b)=>a+Math.random()*(b-a);
function sph(sp){const a=Math.random()*6.283,u=Math.random()*2-1,s=Math.sqrt(1-u*u);return[Math.cos(a)*s*sp,u*sp,Math.sin(a)*s*sp]}
FX.light=function(x,y,z,col,int,dur,dist){if(!FX.on)return;let l=FX.L.find(l=>l.userData.t<=0)||FX.L.reduce((a,b)=>a.userData.t/a.userData.T<b.userData.t/b.userData.T?a:b);
  l.position.set(x,y,z);l.color.setHex(col);l.userData.i0=int;l.userData.t=l.userData.T=dur;l.distance=dist||12;l.intensity=int};
FX.shake=function(a){FX.shakeA=Math.min(1.2,FX.shakeA+a)};
// little sparks (the old effect, now softer and glowing)
FX.burst=function(x,y,z,col,n){if(!FX.on)return;for(let i=0;i<n;i++){const v=sph(n>1?rnd(2,6):.4);fxP({x,y,z,vx:v[0],vy:v[1]+(n>1?2:0),vz:v[2],life:rnd(.35,.8),s0:n>1?rnd(.18,.34):.22,s1:.02,c0:0xffffff,c1:col,drag:2.2,grav:n>1?6:0})}};
// a trail puff behind a moving spell
FX.trail=function(x,y,z,el,k){if(!FX.on)return;const E=ELEM[el]||ELEM.arcane;k=k||1;
  fxP({x,y,z,vx:rnd(-.3,.3),vy:rnd(-.3,.3),vz:rnd(-.3,.3),life:rnd(.25,.45),s0:.55*k,s1:.05,c0:E.a,c1:E.b,drag:3});
  if(Math.random()<.6)fxP({x:x+rnd(-.1,.1),y,z:z+rnd(-.1,.1),vx:rnd(-.6,.6),vy:rnd(-.2,.8)-E.grav*.05,vz:rnd(-.6,.6),life:rnd(.4,.9),s0:.12*k,s1:.02,c0:E.ember,c1:E.b,drag:1,grav:E.grav*.3});
  if(E.smoke&&Math.random()<.35)fxP({sys:1,x,y,z,vx:rnd(-.2,.2),vy:rnd(.2,.6),vz:rnd(-.2,.2),life:rnd(.6,1.1),s0:.3*k,s1:.9*k,a0:.35,c0:E.smoke,drag:1})};
// an impact: flash, core glow, sparks, smoke and a shock ring
FX.impact=function(x,y,z,el,sc){if(!FX.on)return;const E=ELEM[el]||ELEM.arcane;sc=sc||1;
  FX.light(x,y+.5,z,E.b,2.6*sc,.28,8*sc);
  for(let i=0;i<6*sc;i++){const v=sph(rnd(.5,1.5)*sc);fxP({x,y,z,vx:v[0],vy:v[1],vz:v[2],life:rnd(.15,.3),s0:rnd(1,1.6)*sc,s1:.2,c0:E.a,c1:E.b,drag:4})}
  for(let i=0;i<14*sc;i++){const v=sph(rnd(3,8)*sc);fxP({x,y,z,vx:v[0],vy:Math.abs(v[1])+1,vz:v[2],life:rnd(.3,.8),s0:rnd(.1,.2),s1:.01,c0:E.ember,c1:E.b,drag:1.5,grav:E.grav>0?E.grav:6,bounce:.3})}
  if(E.smoke)for(let i=0;i<5*sc;i++){const v=sph(rnd(.3,1.2));fxP({sys:1,x,y,z,vx:v[0],vy:Math.abs(v[1])+.4,vz:v[2],life:rnd(.8,1.6),s0:.6*sc,s1:2*sc,a0:.4,c0:E.smoke,drag:1.2})}
  FX.ring(x,z,1.5*sc,E.b,.3,y)};
// a big explosion: fireball, rolling smoke, embers, light, shockwave and shake
FX.explode=function(x,y,z,r,el){if(!FX.on)return;const E=ELEM[el||'fire'];
  FX.light(x,y+1,z,E.b,5,.55,r*5);FX.shake(.25+r*.05);
  for(let i=0;i<26;i++){const v=sph(rnd(1,3.2)*r*.6);fxP({x,y:y+.3,z,vx:v[0],vy:v[1]+1,vz:v[2],life:rnd(.25,.55),s0:rnd(1.4,2.4)*r*.5,s1:.3,c0:E.a,c1:E.b,drag:3.5})}
  for(let i=0;i<30;i++){const v=sph(rnd(5,12));fxP({x,y:y+.3,z,vx:v[0],vy:Math.abs(v[1])+2,vz:v[2],life:rnd(.5,1.3),s0:rnd(.1,.22),s1:.01,c0:E.ember,c1:E.b,drag:.8,grav:7,bounce:.35})}
  if(E.smoke)for(let i=0;i<14;i++){const v=sph(rnd(.6,2.2));fxP({sys:1,x:x+v[0]*.3,y:y+.6,z:z+v[2]*.3,vx:v[0],vy:Math.abs(v[1])+1.2,vz:v[2],life:rnd(1.2,2.4),s0:r*.6,s1:r*1.6,a0:.5,c0:E.smoke,drag:1.1})}
  FX.ring(x,z,r*1.4,E.b,.45,y);FX.ring(x,z,r*.8,0xffffff,.3,y)};
// a flat shockwave ring that races outward
FX.ring=function(x,z,r,col,dur,y){if(!FX.on)return;const m=new T.Mesh(new T.RingGeometry(.82,1,56),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.9,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
  m.rotation.x=-Math.PI/2;m.position.set(x,(y??groundY(x,z))+.12,z);m.scale.setScalar(.1);FX.scene.add(m);FX.meshes.push({m,t:dur||.4,T:dur||.4,r,kind:'ring'})};
// a column of light (heals, summons, teleports)
FX.pillar=function(x,z,col,h){if(!FX.on)return;const y=groundY(x,z);const m=new T.Mesh(new T.CylinderGeometry(.6,.9,h||5,20,1,true),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.5,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}));
  m.position.set(x,y+(h||5)/2,z);FX.scene.add(m);FX.meshes.push({m,t:.6,T:.6,kind:'pillar'});FX.light(x,y+1.5,z,col,2,.5,8);
  for(let i=0;i<16;i++){const a=Math.random()*6.283,d=rnd(.2,.9);fxP({x:x+Math.cos(a)*d,y:y+rnd(0,.6),z:z+Math.sin(a)*d,vx:0,vy:rnd(2,5),vz:0,life:rnd(.5,1),s0:.22,s1:.02,c0:0xffffff,c1:col,drag:.5})}};
// branching lightning from one point to another
FX.lightning=function(x1,y1,z1,x2,y2,z2,col,w){if(!FX.on)return;col=col||0xfff9c0;w=w||1;
  const jag=(a,b,n,amp)=>{const pts=[];for(let i=0;i<=n;i++){const f=i/n,j=i&&i<n?amp:0;pts.push(new T.Vector3(a.x+(b.x-a.x)*f+rnd(-j,j),a.y+(b.y-a.y)*f+rnd(-j,j),a.z+(b.z-a.z)*f+rnd(-j,j)))}return pts};
  const A=new T.Vector3(x1,y1,z1),Bv=new T.Vector3(x2,y2,z2),len=A.distanceTo(Bv),n=Math.max(4,Math.round(len*1.2));
  const main=jag(A,Bv,n,Math.min(1.2,.15*len+.2));const strands=[[main,.06*w]];
  for(let k=0;k<Math.min(5,1+len/4);k++){const i=1+Math.floor(Math.random()*(main.length-2)),s=main[i],e=s.clone().add(new T.Vector3(rnd(-2,2),rnd(-1.5,.5),rnd(-2,2)).multiplyScalar(.4+len*.05));strands.push([jag(s,e,4,.35),.025*w])}
  for(const [pts,rad] of strands){const curve=new T.CatmullRomCurve3(pts,false,'catmullrom',.1);
    const core=new T.Mesh(new T.TubeGeometry(curve,pts.length*3,rad,5,false),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:1,depthWrite:false,blending:T.AdditiveBlending}));
    const glow=new T.Mesh(new T.TubeGeometry(curve,pts.length*3,rad*3.5,6,false),new T.MeshBasicMaterial({color:col,transparent:true,opacity:.45,depthWrite:false,blending:T.AdditiveBlending}));
    FX.scene.add(core);FX.scene.add(glow);FX.meshes.push({m:core,t:.22,T:.22,kind:'bolt'},{m:glow,t:.26,T:.26,kind:'bolt'})}
  FX.light((x1+x2)/2,(y1+y2)/2+.5,(z1+z2)/2,col,3.5,.2,Math.max(10,len));
  for(let i=0;i<10;i++){const v=sph(rnd(2,6));fxP({x:x2,y:y2,z:z2,vx:v[0],vy:v[1]+2,vz:v[2],life:rnd(.2,.5),s0:.15,s1:.01,c0:0xffffff,c1:col,drag:2,grav:8})}};
// rocks and dust flying apart
FX.debris=function(x,y,z,col,n,sp){if(!FX.on)return;for(let i=0;i<n;i++){const v=sph(rnd(2,sp||7));fxP({sys:1,x,y,z,vx:v[0],vy:Math.abs(v[1])+2,vz:v[2],life:rnd(.6,1.3),s0:rnd(.18,.4),s1:.12,a0:1,c0:col,drag:.4,grav:14,bounce:.25})}
  for(let i=0;i<8;i++){const v=sph(rnd(.4,1.4));fxP({sys:1,x,y,z,vx:v[0],vy:Math.abs(v[1])+.5,vz:v[2],life:rnd(.8,1.6),s0:.6,s1:2,a0:.35,c0:0x8a7a62,drag:1})}};
FX.splash=function(x,y,z){if(!FX.on)return;for(let i=0;i<22;i++){const v=sph(rnd(2,5));fxP({x,y,z,vx:v[0],vy:Math.abs(v[1])+3,vz:v[2],life:rnd(.4,.9),s0:.14,s1:.04,c0:0xe8fbff,c1:0x3aa8ff,drag:.6,grav:12,bounce:0})}FX.ring(x,z,2,0x8fd8ff,.5,y-.2)};
FX.update=function(dt,camera){if(!FX.on)return;
  // lights fade
  for(const l of FX.L){const u=l.userData;if(u.t>0){u.t-=dt;l.intensity=Math.max(0,u.i0*(u.t/u.T))}else l.intensity=0}
  // meshes
  for(let i=FX.meshes.length-1;i>=0;i--){const f=FX.meshes[i];f.t-=dt;const k=Math.max(0,f.t/f.T);
    if(f.kind==='ring'){f.m.scale.setScalar(.2+f.r*(1-k*k));f.m.material.opacity=k*.9}
    else if(f.kind==='pillar'){f.m.material.opacity=k*.5;f.m.scale.set(1+(1-k)*.4,1,1+(1-k)*.4)}
    else if(f.kind==='bolt'){f.m.material.opacity=k*(Math.random()<.3?.4:1)}
    else if(f.kind==='orb'){f.m.material.opacity=k}
    if(f.t<=0){FX.scene.remove(f.m);f.m.geometry.dispose();f.m.material.dispose();FX.meshes.splice(i,1)}}
  // particles
  const P=FX.P;for(let i=P.length-1;i>=0;i--){const p=P[i];p.life-=dt;if(p.life<=0){P[i]=P[P.length-1];P.pop();continue}
    const d=Math.max(0,1-p.drag*dt);p.vx*=d;p.vz*=d;p.vy=p.vy*d-p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;
    if(p.bounce!==undefined&&p.grav>0){const g=groundY(p.x,p.z)+.04;if(p.y<g){p.y=g;p.vy=-p.vy*p.bounce;p.vx*=.6;p.vz*=.6}}}
  const fill=(sys,ptsObj)=>{const g=ptsObj.geometry,pos=g.attributes.position.array,col=g.attributes.color.array,sz=g.attributes.size.array,al=g.attributes.alpha.array;let n=0;const c=FX.tmpC,c2=FX.tmpC2;
    for(const p of P){if(p.sys!==sys)continue;const k=p.life/p.max;pos[n*3]=p.x;pos[n*3+1]=p.y;pos[n*3+2]=p.z;c.setHex(p.c0);if(p.c1!==null){c2.setHex(p.c1);c.lerp(c2,Math.min(1,(1-k)*1.6))}
      col[n*3]=c.r;col[n*3+1]=c.g;col[n*3+2]=c.b;sz[n]=p.s1+(p.s0-p.s1)*k;al[n]=p.a0*(sys?Math.min(1,k*1.5)*Math.min(1,(1-k)*6+.2):Math.min(1,k*2));n++}
    g.setDrawRange(0,n);for(const a of['position','color','size','alpha'])g.attributes[a].needsUpdate=true};
  fill(0,FX.add);fill(1,FX.smk);
  // screen shake
  FX.shakeA=Math.max(0,FX.shakeA-dt*2.2);const s=FX.shakeA*FX.shakeA*.35;FX.shakeX=(Math.random()-.5)*s;FX.shakeY=(Math.random()-.5)*s;
};
// ---------- what flying spells look like: a real fireball, an ice shard, a crackling storm orb ----------
const PJ={};
function pjGeo(k,f){if(!PJ[k]){PJ[k]=f();PJ[k].userData.shared=true}return PJ[k]}
function noisyBall(r,det,amp,seed){const g=new T.IcosahedronGeometry(r,det),p=g.attributes.position,v=new T.Vector3();for(let i=0;i<p.count;i++){v.set(p.getX(i),p.getY(i),p.getZ(i));const n=Math.sin(v.x*7.1+seed)*Math.sin(v.y*6.3+seed*2)*Math.sin(v.z*5.7+seed*.5);v.multiplyScalar(1+n*amp);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals();g.userData.shared=true;return g}
const addM=(c,o)=>new T.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthWrite:false,blending:T.AdditiveBlending});
// col picks the element; r is the size. Local +x points the way the spell flies.
function projMesh(col,r,el){
  el=el||elemOfCol(col);const g=new T.Group(),E=ELEM[el]||ELEM.arcane,u={el,spin:[]};g.userData=u;
  if(el==='fire'){
    const core=new T.Mesh(pjGeo('pjs',()=>{const x=new T.SphereGeometry(1,16,12);x.userData.shared=true;return x}),new T.MeshBasicMaterial({color:0xfff6d0}));core.scale.setScalar(r*.42);
    const inner=new T.Mesh(pjGeo('fb1',()=>noisyBall(1,2,.12,1)),addM(0xffb030,.85));inner.scale.setScalar(r*.72);
    const outer=new T.Mesh(pjGeo('fb2',()=>noisyBall(1,2,.22,4)),addM(0xff4a0a,.45));outer.scale.setScalar(r*1.08);
    const smoke=new T.Mesh(pjGeo('fb3',()=>noisyBall(1,1,.3,7)),new T.MeshBasicMaterial({color:0x3a2018,transparent:true,opacity:.18,depthWrite:false}));smoke.scale.setScalar(r*1.25);smoke.position.x=-r*.5;
    g.add(smoke,outer,inner,core);
    for(let i=0;i<6;i++){const t=new T.Mesh(pjGeo('fbt',()=>{const x=new T.ConeGeometry(.5,1,7);x.rotateZ(Math.PI/2);x.translate(-.5,0,0);x.userData.shared=true;return x}),addM(i%2?0xff7a1a:0xffc040,.5));
      const a=i/6*6.283;t.position.set(-r*.15,Math.cos(a)*r*.32,Math.sin(a)*r*.32);t.scale.set(r*(1.6+Math.random()*1.2),r*.55,r*.55);g.add(t);u.spin.push(t)}
    u.flick=[inner,outer];
  }else if(el==='frost'){
    const shard=new T.Mesh(pjGeo('ice1',()=>{const x=new T.OctahedronGeometry(1,0);x.scale(2.4,.7,.7);x.userData.shared=true;return x}),new T.MeshStandardMaterial({color:0xdff6ff,emissive:0x3a9ad8,emissiveIntensity:.7,roughness:.08,metalness:.1,transparent:true,opacity:.92,flatShading:true}));shard.scale.setScalar(r*.75);
    const halo=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),addM(0x8fe3ff,.28));halo.scale.set(r*1.6,r*1,r*1);
    g.add(shard,halo);for(let i=0;i<4;i++){const s=new T.Mesh(pjGeo('ice2',()=>{const x=new T.OctahedronGeometry(1,0);x.scale(1.8,.6,.6);x.userData.shared=true;return x}),shard.material);s.scale.setScalar(r*.25);const a=i/4*6.283;s.position.set(-r*.6,Math.cos(a)*r*.6,Math.sin(a)*r*.6);s.rotation.z=.4;g.add(s);u.spin.push(s)}
    u.roll=shard;
  }else if(el==='storm'){
    const core=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),new T.MeshBasicMaterial({color:0xffffff}));core.scale.setScalar(r*.45);
    const halo=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),addM(0xfff36b,.4));halo.scale.setScalar(r*1.15);
    const cage=new T.Mesh(pjGeo('st1',()=>noisyBall(1,1,.35,3)),new T.MeshBasicMaterial({color:0xfff9c0,wireframe:true,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));cage.scale.setScalar(r*.9);
    g.add(halo,cage,core);u.zap=cage;
  }else if(el==='earth'){
    const rock=new T.Mesh(pjGeo('rk1',()=>noisyBall(1,1,.25,2)),new T.MeshStandardMaterial({color:0x7a6248,roughness:1,flatShading:true}));rock.scale.setScalar(r*.95);
    const dust=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),new T.MeshBasicMaterial({color:0xa08a6a,transparent:true,opacity:.18,depthWrite:false}));dust.scale.set(r*1.8,r*1.2,r*1.2);dust.position.x=-r*.6;
    g.add(dust,rock);u.roll=rock;
  }else{
    const core=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),new T.MeshBasicMaterial({color:E.a}));core.scale.setScalar(r*.5);
    const mid=new T.Mesh(pjGeo('ar1',()=>noisyBall(1,2,.1,5)),addM(col,.6));mid.scale.setScalar(r*.85);
    const halo=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),addM(E.b,.25));halo.scale.setScalar(r*1.45);
    g.add(halo,mid,core);
    if(el==='arcane'){for(let i=0;i<2;i++){const ring=new T.Mesh(pjGeo('arr',()=>{const x=new T.TorusGeometry(1,.06,6,32);x.userData.shared=true;return x}),addM(0xe6d0ff,.8));ring.scale.setScalar(r*1.05);ring.rotation.set(i?1.2:.3,i?.4:1.4,0);g.add(ring);u.spin.push(ring)}}
    else if(el==='water'||el==='poison'){for(let i=0;i<5;i++){const b=new T.Mesh(pjGeo('pjs',()=>new T.SphereGeometry(1,16,12)),addM(E.a,.5));b.scale.setScalar(r*.16);const a=i*1.3;b.position.set(-r*(.4+i*.18),Math.cos(a)*r*.35,Math.sin(a)*r*.35);g.add(b)}}
    u.flick=[mid];
  }
  g.userData.halo=g.children[0];scene.add(g);return g;
}
// make a flying spell look alive: flicker, spin and roll, pointing the way it flies
function animProj(m,a,dt,vy){const u=m.userData;if(!u)return;m.rotation.set(0,-a,Math.atan2(vy||0,20));
  const t=st?st.t:0;if(u.flick)u.flick.forEach((f,i)=>{const k=1+Math.sin(t*(30+i*7)+i)*.08+Math.random()*.06;f.scale.multiplyScalar(k/(f.userData.k||1));f.userData.k=k;f.rotation.x+=dt*(4+i*3);f.rotation.y+=dt*3});
  if(u.spin)u.spin.forEach((s,i)=>{if(u.el==='fire'){s.scale.x*= (1+Math.sin(t*25+i*2)*.06)/(s.userData.k||1);s.userData.k=1+Math.sin(t*25+i*2)*.06}else s.rotation.x+=dt*(5+i)});
  if(u.roll)u.roll.rotation.z-=dt*10;if(u.zap){u.zap.rotation.set(Math.random()*6,Math.random()*6,Math.random()*6);u.zap.scale.setScalar(u.zap.scale.x*(.85+Math.random()*.3)/(u.zap.userData.k||1));u.zap.userData.k=(.85+Math.random()*.3)}}
