// Spellwright of Hollowmere: the workshop. Players design their own creatures and buildings from parts,
// and the mana cost comes from what the design can do and how big it is.
const SHAPES={rbox:'Rounded block',box:'Block',sphere:'Ball',capsule:'Capsule',blob:'Lumpy blob',cyl:'Pillar',cone:'Cone',dome:'Dome',wedge:'Wedge',spike:'Curved spike',leaf:'Leaf',torus:'Ring',gem:'Gem'};
const FINISH={plain:'Smooth',stone:'Stone',wood:'Wood',bark:'Bark',moss:'Moss',leaf:'Leafy',cloth:'Cloth',fur:'Fur',scales:'Scales',metal:'Metal',crystal:'Crystal',glow:'Glowing'};
const MAXPARTS=32;
const C_SPECIAL={none:'Nothing extra',decoy:'Monsters chase it',explode:'Explodes when it falls (20 damage)',healer:'Heals me when I’m close',chill:'Slows what it hits',flier:'Flies over the ground'};
const P_SPECIAL={fire:'Fire trail',frost:'Frost trail',storm:'Sparks',arcane:'Arcane glow',poison:'Poison mist',water:'Spray',earth:'Dust',life:'Motes of light',none:'No trail'};
const S_SPECIAL={none:'Just stands there',wall:'Blocks monsters',spikes:'Hurts monsters that touch it',turret:'Shoots the nearest monster',healer:'Heals me when I’m close',chill:'Slows monsters nearby',beacon:'Monsters attack it first'};
const STAT={
 creature:{hp:[5,200,30,'Health'],dmg:[0,20,3,'Damage per hit'],speed:[0,12,5,'Speed'],range:[0,20,0,'Reach (0 = bites up close)'],life:[3,30,12,'Lasts (secs)']},
 projectile:{speed:[8,45,24,'Speed'],range:[5,60,25,'Range (m)'],arc:[0,10,0,'Drop (0 flies flat)'],homing:[0,10,0,'Homing (turns toward enemies)'],bounce:[0,3,0,'Bounces off the ground'],pierce:[0,3,0,'Goes through enemies'],spin:[0,20,6,'Spin']},
 structure:{hp:[20,300,80,'Health'],dmg:[0,20,4,'Damage (spikes or shots)'],range:[0,20,10,'Reach'],life:[5,40,15,'Lasts (secs)']},
};
let designs=[];
const clampN=(v,a,b,d)=>{v=+v;return isFinite(v)?Math.max(a,Math.min(b,v)):d};
function partVolume(p){const v=p.w*p.h*p.d;return({sphere:.52,gem:.33,blob:.52,capsule:.7,cyl:.79,cone:.26,dome:.52,wedge:.5,spike:.12,leaf:.1,torus:.4,rbox:.9})[p.s]*v||v}
// how big a part can be: buildings may be twice the size of creatures and projectiles
const PART_LIM=k=>k==='structure'?{s:6,xz:4,y:8}:{s:3,xz:2,y:4};
function designSize(d){
  let vol=0,top=0,rad=.3;
  for(const p of d.parts){vol+=partVolume(p);top=Math.max(top,p.y+p.h/2);rad=Math.max(rad,Math.hypot(p.x,p.z)+Math.max(p.w,p.d)/2)}
  return{vol,top,rad:Math.min(rad,d.kind==='structure'?6:3)};
}
// cost of one design, with a breakdown
function designCost(d){
  const s=d.stats,L=[],z=designSize(d);
  if(d.kind==='projectile'){
    L.push([`Speed ${s.speed}`,s.speed*.12]);L.push([`Range ${s.range} m`,s.range*.08]);if(s.homing)L.push([`Homing ${s.homing}`,s.homing*1.1]);if(s.bounce)L.push([`${s.bounce} bounce${s.bounce>1?'s':''}`,s.bounce*2.5]);if(s.pierce)L.push([`Goes through ${s.pierce}`,s.pierce*4]);if(s.arc)L.push([`Drops like a lob`,.5]);
  }else if(d.kind==='creature'){
    L.push(['Health '+s.hp,s.hp/10]);
    if(s.dmg)L.push([`${s.dmg} damage a hit`+(s.range>2?`, from ${s.range} m`:''),s.dmg*.8*(s.range>2?1.3:1)]);
    if(s.speed)L.push(['Speed '+s.speed,s.speed*.35]);
    L.push([`Lasts ${s.life} secs`,s.life/4]);
    const sp={none:0,decoy:2,explode:6,healer:6,chill:3,flier:3}[d.special]||0;if(sp)L.push([C_SPECIAL[d.special],sp]);
  }else{
    L.push(['Health '+s.hp,s.hp/15]);
    L.push([`Lasts ${s.life} secs`,s.life/4]);
    const sp=d.special==='wall'?1+z.rad*1.5:d.special==='spikes'?s.dmg*.9:d.special==='turret'?s.dmg*1.2+s.range*.25:d.special==='healer'?8:d.special==='chill'?5+s.range*.2:d.special==='beacon'?3:0;
    if(sp)L.push([S_SPECIAL[d.special],sp]);
  }
  L.push([`Size (${d.parts.length} part${d.parts.length>1?'s':''})`,Math.min(d.kind==='structure'?20:8,z.vol*.6)]);
  const total=Math.max(1,Math.round(L.reduce((a,b)=>a+b[1],0)*2)/2);
  return{total,lines:L.map(l=>[l[0],Math.round(l[1]*10)/10])};
}
const designByName=(n,kind)=>designs.find(d=>d.name===n&&(!kind||d.kind===kind));
function sanitizeDesign(x){
  if(!x||typeof x!=='object')return null;
  const kind=x.kind==='structure'?'structure':x.kind==='projectile'?'projectile':'creature',S=STAT[kind],sp=kind==='creature'?C_SPECIAL:kind==='projectile'?P_SPECIAL:S_SPECIAL;
  const d={name:String(x.name||'My design').replace(/[<>"'&]/g,'').slice(0,24)||'My design',kind,special:Object.prototype.hasOwnProperty.call(sp,x.special)?x.special:'none',stats:{},parts:[]};
  for(const k in S)d.stats[k]=Math.round(clampN(x.stats&&x.stats[k],S[k][0],S[k][1],S[k][2]));
  const LM=PART_LIM(kind);
  for(const p of(Array.isArray(x.parts)?x.parts:[]).slice(0,MAXPARTS)){if(!p||typeof p!=='object')continue;
    d.parts.push({s:Object.prototype.hasOwnProperty.call(SHAPES,p.s)?p.s:'box',f:Object.prototype.hasOwnProperty.call(FINISH,p.f)?p.f:'plain',c:/^#[0-9a-f]{6}$/i.test(p.c)?p.c:'#8a8f99',w:clampN(p.w,.05,LM.s,.5),h:clampN(p.h,.05,LM.s,.5),d:clampN(p.d,.05,LM.s,.5),x:clampN(p.x,-LM.xz,LM.xz,0),y:clampN(p.y,0,LM.y,.5),z:clampN(p.z,-LM.xz,LM.xz,0),rx:Math.round(clampN(p.rx,-180,180,0)),ry:Math.round(clampN(p.ry,-180,180,0)),rz:Math.round(clampN(p.rz,-180,180,0))});
  }
  if(!d.parts.length)d.parts.push({s:'box',c:'#8a8f99',w:.6,h:.6,d:.6,x:0,y:.3,z:0});
  return d;
}
const P=(s,c,w,h,d,x,y,z,f,rx,ry,rz)=>({s,c,w,h,d,x,y,z,f:f||'plain',rx:rx||0,ry:ry||0,rz:rz||0});
const DEFAULT_PROJECTILES=[
 {name:'Ember comet',kind:'projectile',special:'fire',stats:{speed:26,range:28,arc:0,homing:0,bounce:0,pierce:0,spin:8},parts:[
  P('sphere','#fff2c0',.34,.34,.34,0,.5,.18,'glow'),P('blob','#ffb030',.55,.5,.55,0,.5,.12,'glow'),P('blob','#ff5a10',.7,.62,.8,0,.5,0,'glow'),
  P('cone','#ff7a1a',.45,1.1,.45,0,.5,-.6,'glow',-90),P('cone','#ffcf40',.25,.8,.25,.12,.58,-.5,'glow',-90),P('cone','#ff4a0a',.25,.9,.25,-.12,.45,-.55,'glow',-90)]},
 {name:'Frost lance',kind:'projectile',special:'frost',stats:{speed:34,range:32,arc:0,homing:0,bounce:0,pierce:1,spin:12},parts:[
  P('gem','#dff6ff',.22,1.3,.22,0,.5,0,'crystal',90),P('gem','#8fe3ff',.12,.55,.12,.1,.55,-.25,'crystal',90,0,20),P('gem','#8fe3ff',.12,.55,.12,-.1,.45,-.25,'crystal',90,0,-20),P('torus','#bff4ff',.35,.35,.35,0,.5,-.2,'glow')]},
 {name:'Thorn seed',kind:'projectile',special:'life',stats:{speed:20,range:22,arc:4,homing:3,bounce:2,pierce:0,spin:5},parts:[
  P('blob','#6a8a2a',.42,.42,.5,0,.5,0,'bark'),P('spike','#3f5a1a',.06,.3,.06,0,.75,0,'bark'),P('spike','#3f5a1a',.06,.3,.06,.2,.45,0,'bark',0,0,-80),P('spike','#3f5a1a',.06,.3,.06,-.2,.45,0,'bark',0,0,80),P('leaf','#7dff6a',.2,.3,.2,0,.62,-.22,'glow',-60)]},
];
const DEFAULT_DESIGNS=[
 {name:'Moss golem',kind:'creature',special:'none',stats:{hp:90,dmg:6,speed:3,range:0,life:14},parts:[
  P('rbox','#8a9088',1.15,1.15,.8,0,1.15,0,'stone'),P('rbox','#7d8478',.65,.58,.6,0,2.05,.02,'stone'),P('blob','#5b8a3e',.75,.3,.65,0,2.38,0,'moss'),
  P('blob','#8a9088',.55,.5,.55,-.78,1.6,0,'stone'),P('blob','#8a9088',.55,.5,.55,.78,1.6,0,'stone'),
  P('capsule','#7d8478',.32,.85,.32,-.85,1.05,.05,'stone',0,0,-10),P('capsule','#7d8478',.32,.85,.32,.85,1.05,.05,'stone',0,0,10),
  P('blob','#8a9088',.38,.34,.42,-.9,.55,.1,'stone'),P('blob','#8a9088',.38,.34,.42,.9,.55,.1,'stone'),
  P('capsule','#6f766c',.36,.6,.36,-.28,.32,0,'stone'),P('capsule','#6f766c',.36,.6,.36,.28,.32,0,'stone'),
  P('blob','#5b8a3e',.5,.22,.4,-.78,1.82,0,'moss'),P('blob','#5b8a3e',.4,.18,.35,.3,1.75,.25,'moss'),
  P('gem','#8fe3ff',.12,.07,.05,-.14,2.1,.31,'glow'),P('gem','#8fe3ff',.12,.07,.05,.14,2.1,.31,'glow'),P('gem','#7dffb0',.22,.3,.12,0,1.3,.42,'crystal'),
  P('leaf','#6fa83a',.25,.4,.25,.2,2.55,0,'leaf',0,0,-25),P('leaf','#6fa83a',.2,.35,.2,-.15,2.5,.1,'leaf',20,0,30)]},
 {name:'Lantern moth',kind:'creature',special:'flier',stats:{hp:12,dmg:2,speed:9,range:8,life:10},parts:[
  P('capsule','#e8d6a6',.26,.55,.26,0,1.35,-.05,'fur',70),P('sphere','#e8d6a6',.24,.24,.24,0,1.45,.25,'fur'),
  P('leaf','#d9b8ff',.55,.75,.6,-.38,1.5,0,'cloth',-80,0,70),P('leaf','#d9b8ff',.55,.75,.6,.38,1.5,0,'cloth',-80,0,-70),
  P('leaf','#b48cff',.4,.5,.45,-.3,1.38,-.25,'cloth',-80,30,60),P('leaf','#b48cff',.4,.5,.45,.3,1.38,-.25,'cloth',-80,-30,-60),
  P('spike','#4a3a2a',.03,.3,.05,-.07,1.62,.32,'plain',0,0,15),P('spike','#4a3a2a',.03,.3,.05,.07,1.62,.32,'plain',0,0,-15),
  P('gem','#fff36b',.16,.22,.16,0,1.05,.0,'glow'),P('torus','#6a5a3a',.14,.14,.14,0,1.18,0,'metal',90),
  P('sphere','#111111',.07,.07,.07,-.08,1.5,.35),P('sphere','#111111',.07,.07,.07,.08,1.5,.35)]},
 {name:'Pumpkin decoy',kind:'creature',special:'decoy',stats:{hp:60,dmg:0,speed:2,range:0,life:12},parts:[
  P('sphere','#e8781c',.55,.75,.95,-.25,.38,0,'plain'),P('sphere','#f08a24',.55,.78,.95,.25,.38,0,'plain'),P('sphere','#f29a34',.95,.8,.55,0,.4,-.2,'plain'),P('sphere','#e8781c',.95,.76,.55,0,.38,.22,'plain'),
  P('spike','#5a4a2a',.12,.35,.12,0,.88,0,'wood'),P('leaf','#4f8a2a',.35,.45,.35,.2,.82,.05,'leaf',-70,0,-30),
  P('wedge','#ffd23f',.16,.14,.04,-.18,.48,.47,'glow'),P('wedge','#ffd23f',.16,.14,.04,.18,.48,.47,'glow'),P('wedge','#ffb000',.38,.12,.04,0,.28,.48,'glow',0,0,180),
  P('leaf','#3f7a2a',.4,.6,.4,-.5,.08,.3,'leaf',-85,40,0),P('leaf','#3f7a2a',.35,.5,.35,.45,.08,-.4,'leaf',-85,-60,0)]},
 {name:'Crystal turret',kind:'structure',special:'turret',stats:{hp:60,dmg:4,range:14,life:14},parts:[
  P('cyl','#8d9196',1.4,.3,1.4,0,.15,0,'stone'),P('cyl','#9a9ea0',1.1,.3,1.1,0,.45,0,'stone'),P('cyl','#7d8a8c',.6,1.6,.6,0,1.4,0,'stone'),
  P('torus','#e0a94a',.75,.75,.75,0,2.15,0,'metal',90),P('dome','#7d8a8c',.8,.3,.8,0,2.25,0,'stone'),
  P('gem','#8fe3ff',.5,1.1,.5,0,2.85,0,'crystal'),P('gem','#b8f0ff',.2,.55,.2,.32,2.55,.1,'crystal',0,0,-30),P('gem','#b8f0ff',.2,.5,.2,-.3,2.55,-.12,'crystal',0,0,30),P('gem','#b8f0ff',.18,.45,.18,.05,2.55,.33,'crystal',30),
  P('blob','#5b8a3e',.5,.15,.4,.45,.62,.2,'moss'),P('spike','#e0a94a',.08,.4,.08,0,3.55,0,'metal')]},
 {name:'Bramble wall',kind:'structure',special:'wall',stats:{hp:120,dmg:0,range:0,life:15},parts:[
  P('capsule','#6e5238',.45,3,.45,0,.22,0,'bark',0,0,90),P('capsule','#6e5238',.4,2.6,.4,.1,.62,.05,'bark',0,0,88),P('capsule','#5e4430',.38,2.2,.38,-.1,.98,-.03,'bark',0,0,92),
  P('blob','#3f7a3a',.9,.55,.6,-1.1,1.12,0,'leaf'),P('blob','#4a8a3e',.8,.5,.6,.2,1.3,.05,'leaf'),P('blob','#3f7a3a',.7,.5,.55,1.2,1.0,0,'leaf'),
  P('spike','#4a3a1c',.08,.5,.08,-.6,1.35,.15,'bark',0,0,-20),P('spike','#4a3a1c',.08,.55,.08,.6,1.45,-.1,'bark',0,0,25),P('spike','#4a3a1c',.08,.45,.08,0,1.55,.2,'bark',20),
  P('spike','#4a3a1c',.07,.4,.07,-1.3,.45,.25,'bark',60),P('spike','#4a3a1c',.07,.4,.07,1.3,.4,.25,'bark',60),
  P('sphere','#d9485a',.12,.12,.12,-.4,1.5,.25,'plain'),P('sphere','#d9485a',.1,.1,.1,.9,1.25,.28,'plain')]},
 {name:'Mushroom well',kind:'structure',special:'healer',stats:{hp:50,dmg:0,range:6,life:12},parts:[
  P('cyl','#8d9196',1.6,.35,1.6,0,.17,0,'stone'),P('torus','#9a9ea0',1.6,1.6,1.6,0,.38,0,'stone',90),
  P('capsule','#f2e6d0',.42,1.4,.42,0,.9,0,'plain'),P('dome','#d9485a',1.6,.55,1.6,0,1.75,0,'plain'),P('cyl','#f2e6d0',1.45,.04,1.45,0,1.5,0,'plain'),
  P('sphere','#ffffff',.22,.1,.22,.4,2.05,.25),P('sphere','#ffffff',.2,.1,.2,-.35,2.08,-.25),P('sphere','#ffffff',.18,.1,.18,-.2,2.02,.45),P('sphere','#ffffff',.16,.1,.16,.45,2.0,-.35),
  P('capsule','#f2e6d0',.12,.35,.12,.75,.5,.3),P('dome','#7d5cff',.35,.15,.35,.75,.7,.3,'glow'),P('capsule','#f2e6d0',.1,.28,.1,-.7,.45,-.35),P('dome','#7d5cff',.3,.13,.3,-.7,.6,-.35,'glow')]},
];
function newDesign(kind){if(kind==='projectile')return sanitizeDesign({name:'New projectile',kind,special:'arcane',stats:{},parts:[P('sphere','#f4e8ff',.3,.3,.3,0,.5,.1,'glow'),P('blob','#a86bff',.55,.55,.6,0,.5,0,'glow'),P('torus','#e6d0ff',.7,.7,.7,0,.5,0,'glow')]});return sanitizeDesign(kind==='creature'?{name:'New creature',kind,stats:{},parts:[P('blob','#9b6bff',.8,.75,.8,0,.6,0,'fur'),P('sphere','#ffffff',.18,.18,.12,-.18,.78,.34),P('sphere','#ffffff',.18,.18,.12,.18,.78,.34),P('sphere','#111111',.08,.08,.06,-.18,.78,.4),P('sphere','#111111',.08,.08,.06,.18,.78,.4),P('spike','#7d5cff',.12,.35,.12,-.25,1.05,0,'plain',0,0,20),P('spike','#7d5cff',.12,.35,.12,.25,1.05,0,'plain',0,0,-20)]}:{name:'New building',kind,stats:{},parts:[P('rbox','#a5754a',1.2,1.4,1.2,0,.7,0,'wood'),P('cone','#b0503a',1.6,.9,1.6,0,1.85,0,'plain'),P('box','#ffd27a',.3,.4,.05,0,.8,.6,'glow'),P('cyl','#8d9196',1.4,.15,1.4,0,.07,0,'stone')]})}

// pets and buildings in the world made from a design
function designAnimal(d){
  const s=d.stats,z=designSize(d);
  return{n:d.name,custom:d,c:designCost(d).total,hp:s.hp,dm:s.dmg,cd:1,sp:s.speed,life:s.life,r:Math.max(.25,Math.min(1.5,z.rad*.8)),col:0xffffff,
    ranged:s.range>2&&s.dmg>0,range:s.range,decoy:d.special==='decoy',explode:d.special==='explode',healer:d.special==='healer',chill:d.special==='chill',flier:d.special==='flier'};
}
// unit-sized shapes, sized later by width, height and depth
function partGeo(s,f){
  const k='part_'+s+'_'+f;if(typeof GEOC!=='undefined'&&GEOC[k])return GEOC[k];let g;
  if(s==='box')g=new THREE.BoxGeometry(1,1,1,3,3,3);
  else if(s==='rbox'){g=new THREE.BoxGeometry(1,1,1,8,8,8);const p=g.attributes.position,r=.18,v=new THREE.Vector3(),c=new THREE.Vector3();
    for(let i=0;i<p.count;i++){v.set(p.getX(i),p.getY(i),p.getZ(i));c.set(Math.max(-.5+r,Math.min(.5-r,v.x)),Math.max(-.5+r,Math.min(.5-r,v.y)),Math.max(-.5+r,Math.min(.5-r,v.z)));v.sub(c);if(v.lengthSq()>0)v.normalize().multiplyScalar(r);v.add(c);p.setXYZ(i,v.x,v.y,v.z)}g.computeVertexNormals()}
  else if(s==='sphere')g=new THREE.SphereGeometry(.5,28,20);
  else if(s==='capsule'){const pr=[];for(let i=0;i<=8;i++){const a=i/8*Math.PI/2;pr.push([Math.sin(a)*.5,-.5+.25*(1-Math.cos(a))])}for(let i=8;i>=0;i--){const a=i/8*Math.PI/2;pr.push([Math.sin(a)*.5,.5-.25*(1-Math.cos(a))])}g=lathe(pr,24)}
  else if(s==='blob'){g=new THREE.IcosahedronGeometry(.5,3);displaceGeo(g,.09,3.2,s.length)}
  else if(s==='cyl')g=new THREE.CylinderGeometry(.5,.5,1,28,2);
  else if(s==='cone')g=new THREE.ConeGeometry(.5,1,28,2);
  else if(s==='dome'){g=lathe([[.5,-.5],[.5,-.45],[.48,-.25],[.42,-.05],[.33,.15],[.2,.35],[0,.5]],28)}
  else if(s==='wedge'){g=new THREE.BoxGeometry(1,1,1);const p=g.attributes.position;for(let i=0;i<p.count;i++)if(p.getY(i)>0&&p.getZ(i)>0)p.setY(i,-.5);g.computeVertexNormals()}
  else if(s==='spike')g=varTube([[0,-.5,0],[0,-.1,.06],[0,.25,.2],[0,.5,.42]],t=>.5*(1-t)+.02,20,12);
  else if(s==='leaf'){g=lathe([[0,-.5],[.2,-.38],[.32,-.1],[.3,.15],[.18,.38],[0,.5]],18);g.scale(1,1,.12);const p=g.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i),x=p.getX(i);p.setZ(i,p.getZ(i)+x*x*.6)}g.computeVertexNormals()}
  else if(s==='torus')g=new THREE.TorusGeometry(.4,.1,16,40);
  else g=new THREE.OctahedronGeometry(.5,0);
  if(['stone','bark','moss'].includes(f)&&s!=='gem'&&s!=='leaf'&&s!=='wedge')displaceGeo(g,f==='bark'?.025:.035,f==='bark'?7:5,s.length*2);
  if(typeof GEOC!=='undefined')GEOC[k]=g;return g;
}
function partMat(p){
  const f=p.f||'plain',flat=p.s==='gem'||(p.s==='box'&&f==='plain');
  if(f==='glow')return mat('glow',p.c,{});
  if(f==='crystal'||p.s==='gem'&&f==='plain')return mat('crystal',p.c,{flat:true});
  return mat(f,p.c,{rep:[Math.max(1,Math.round(Math.max(p.w,p.d)*2)),Math.max(1,Math.round(p.h*2))],flat});
}
function meshFromParts(parts){
  const g=new THREE.Group();
  for(const p of parts){
    const m=new THREE.Mesh(partGeo(p.s,p.f||'plain'),partMat(p));
    m.scale.set(p.w,p.h,p.d);m.position.set(p.x,p.y,p.z);m.rotation.order='YXZ';m.rotation.set((p.rx||0)*Math.PI/180,(p.ry||0)*Math.PI/180,(p.rz||0)*Math.PI/180);
    m.castShadow=true;m.receiveShadow=true;g.add(m);
  }
  return g;
}

// a projectile you designed, flying: centred on its middle, facing +z, the way it flies
function designCol(d){let best=d.parts[0],bv=0;for(const p of d.parts){const v=partVolume(p);if(v>bv){bv=v;best=p}}return parseInt(best.c.slice(1),16)||0xc3a6ff}
function designProjMesh(d){
  const key='pj_'+JSON.stringify(d.parts),outer=new THREE.Group(),inner=tplGroup(key,()=>{const m=meshFromParts(d.parts);const c=new THREE.Vector3(),n=d.parts.length||1;for(const p of d.parts)c.add(new THREE.Vector3(p.x,p.y,p.z));c.multiplyScalar(1/n);m.children.forEach(k=>k.position.sub(c));return m});
  outer.add(inner);outer.userData.inner=inner;scene.add(outer);return outer}
function spinDesign(s,dt){const m=s.mesh;if(!m)return;const a=s.fa??s.a;m.rotation.set(0,Math.PI/2-a,0);m.userData.inner.rotation.x=-Math.atan2(s.vy||0,s.spd||20);m.userData.inner.rotation.z+=dt*(s.design.stats.spin||0)}
