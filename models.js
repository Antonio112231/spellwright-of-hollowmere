// Spellwright of Hollowmere: detailed models, built from code (no image files).
// Noise-shaped rocks and leaves, bent tubes for branches and limbs, painted textures for bark, stone and cloth.
const MX=window.THREE;
// ---------- noise ----------
function hash3(x,y,z){const h=Math.sin(x*127.1+y*311.7+z*74.7)*43758.5453;return h-Math.floor(h)}
function vnoise3(x,y,z){
  const xi=Math.floor(x),yi=Math.floor(y),zi=Math.floor(z),xf=x-xi,yf=y-yi,zf=z-zi,u=xf*xf*(3-2*xf),v=yf*yf*(3-2*yf),w=zf*zf*(3-2*zf);
  const L=(a,b,t)=>a+(b-a)*t,h=(i,j,k)=>hash3(xi+i,yi+j,zi+k);
  return L(L(L(h(0,0,0),h(1,0,0),u),L(h(0,1,0),h(1,1,0),u),v),L(L(h(0,0,1),h(1,0,1),u),L(h(0,1,1),h(1,1,1),u),v),w);
}
function fbm3(x,y,z,o){let s=0,a=.5,f=1;for(let i=0;i<(o||3);i++){s+=a*(vnoise3(x*f,y*f,z*f)*2-1);a*=.5;f*=2.03}return s}
function mrand(seed){let s=seed>>>0||1;return()=>{s=(s*1664525+1013904223)>>>0;return s/4294967296}}
// ---------- geometry helpers ----------
const pkey=(x,y,z)=>Math.round(x*1e3)+'|'+Math.round(y*1e3)+'|'+Math.round(z*1e3);
// smooth normals that stay smooth across seams (same position = same normal)
function smoothNormals(g){
  g.computeVertexNormals();const p=g.attributes.position,n=g.attributes.normal,acc=new Map();
  for(let i=0;i<p.count;i++){const k=pkey(p.getX(i),p.getY(i),p.getZ(i));let a=acc.get(k);if(!a){a=[0,0,0];acc.set(k,a)}a[0]+=n.getX(i);a[1]+=n.getY(i);a[2]+=n.getZ(i)}
  for(let i=0;i<p.count;i++){const a=acc.get(pkey(p.getX(i),p.getY(i),p.getZ(i))),l=Math.hypot(a[0],a[1],a[2])||1;n.setXYZ(i,a[0]/l,a[1]/l,a[2]/l)}
  n.needsUpdate=true;return g;
}
// push each point along its normal by noise
function displaceGeo(g,amp,freq,seed,mask){
  smoothNormals(g);const p=g.attributes.position,n=g.attributes.normal,s=(seed||0)*13.37,done=new Map();
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=pkey(x,y,z);let d=done.get(k);
    if(d===undefined){d=fbm3(x*freq+s,y*freq,z*freq-s,3)*amp*(mask?mask(x,y,z):1);done.set(k,d)}
    p.setXYZ(i,x+n.getX(i)*d,y+n.getY(i)*d,z+n.getZ(i)*d)}
  p.needsUpdate=true;return smoothNormals(g);
}
// colour each point with fn(x,y,z,nx,ny,nz) -> [r,g,b]
function tintGeo(g,fn){const p=g.attributes.position;if(!g.attributes.normal)g.computeVertexNormals();const n=g.attributes.normal,c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){const r=fn(p.getX(i),p.getY(i),p.getZ(i),n.getX(i),n.getY(i),n.getZ(i));c[i*3]=r[0];c[i*3+1]=r[1];c[i*3+2]=r[2]}
  g.setAttribute('color',new MX.BufferAttribute(c,3));return g}
const hexRGB=h=>{const c=new MX.Color(h);return[c.r,c.g,c.b]};
const mixRGB=(a,b,t)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,a[2]+(b[2]-a[2])*t];
// a tube that follows a curve and changes thickness along it
function varTube(pts,radius,tub,rad,cap){
  tub=tub||16;rad=rad||8;const curve=new MX.CatmullRomCurve3(pts.map(p=>p.isVector3?p:new MX.Vector3(...p)));
  const fr=curve.computeFrenetFrames(tub,false),P=[],N=[],U=[],I=[],v=new MX.Vector3();
  for(let i=0;i<=tub;i++){const t=i/tub,c=curve.getPointAt(t),r=typeof radius==='function'?radius(t):radius,nn=fr.normals[i],bb=fr.binormals[i];
    for(let j=0;j<=rad;j++){const a=j/rad*Math.PI*2,s=Math.sin(a),co=-Math.cos(a);v.set(co*nn.x+s*bb.x,co*nn.y+s*bb.y,co*nn.z+s*bb.z).normalize();
      N.push(v.x,v.y,v.z);P.push(c.x+r*v.x,c.y+r*v.y,c.z+r*v.z);U.push(i/tub,j/rad)}}
  for(let i=0;i<tub;i++)for(let j=0;j<rad;j++){const a=i*(rad+1)+j,b=(i+1)*(rad+1)+j;I.push(a,b,a+1,b,b+1,a+1)}
  if(cap!==false){for(const end of[0,1]){const c=curve.getPointAt(end),t=curve.getTangentAt(end),base=P.length/3;P.push(c.x,c.y,c.z);N.push(end?t.x:-t.x,end?t.y:-t.y,end?t.z:-t.z);U.push(.5,.5);
    const ring=end?tub*(rad+1):0;for(let j=0;j<rad;j++)end?I.push(ring+j,ring+j+1,base):I.push(ring+j+1,ring+j,base)}}
  const g=new MX.BufferGeometry();g.setAttribute('position',new MX.Float32BufferAttribute(P,3));g.setAttribute('normal',new MX.Float32BufferAttribute(N,3));g.setAttribute('uv',new MX.Float32BufferAttribute(U,2));g.setIndex(I);return g;
}
// a smooth turned shape from a list of [radius,height] points
function lathe(prof,seg){return new MX.LatheGeometry(prof.map(([r,y])=>new MX.Vector2(Math.max(.0005,r),y)),seg||24)}
// ripple a turned shape around its axis (robe folds, bark ridges)
function foldGeo(g,n,amt,fy){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),a=Math.atan2(z,x),k=1+Math.sin(a*n+(fy?y*fy:0))*amt;p.setX(i,x*k);p.setZ(i,z*k)}p.needsUpdate=true;return smoothNormals(g)}
// ---------- painted textures ----------
const TEXC={};
function paint(kind){
  if(TEXC[kind]!==undefined)return TEXC[kind];
  const S=256,c=document.createElement('canvas');c.width=c.height=S;const x=c.getContext&&c.getContext('2d');if(!x){TEXC[kind]=null;return null}
  const R=mrand(kind.length*977+kind.charCodeAt(0)),img=x.createImageData(S,S),d=img.data;
  const set=(i,v)=>{v=Math.max(0,Math.min(255,v));d[i]=d[i+1]=d[i+2]=v;d[i+3]=255};
  for(let py=0;py<S;py++)for(let px=0;px<S;px++){const i=(py*S+px)*4,u=px/S,v=py/S;let val=220;
    const tn=(a,b,f)=>fbm3(Math.cos(a*Math.PI*2)*f,Math.sin(a*Math.PI*2)*f,b*f,4);// tiles across u
    if(kind==='bark'){const ridge=Math.abs(Math.sin(u*Math.PI*14+tn(u,v,3)*3));val=150+ridge*80+tn(u,v*.3,6)*40;if(ridge<.12)val-=60}
    else if(kind==='stone'){val=185+tn(u,v,4)*50+tn(u,v,14)*25+(hash3(px,py,1)-.5)*30;const cr=Math.abs(tn(u+.3,v,5));if(cr<.025)val-=70}
    else if(kind==='wood'){const g=Math.sin((v*18+tn(u,v,2)*1.5)*Math.PI*2);val=175+g*25+tn(u*4,v,8)*20;if(Math.abs(((v*6)%1)-.5)>.48)val-=55}
    else if(kind==='cloth'){val=205+((px>>1&1)^(py>>1&1)?14:-14)+tn(u,v,6)*14}
    else if(kind==='fur'){val=170+Math.sin(u*Math.PI*90+tn(u,v,4)*8)*30+tn(u,v,10)*35}
    else if(kind==='leaf'){val=170+tn(u,v,7)*60+(hash3(px,py,3)-.5)*24}
    else if(kind==='moss'){val=165+tn(u,v,9)*55+(hash3(px,py,5)-.5)*45}
    else if(kind==='metal'){val=200+Math.sin(v*Math.PI*160+hash3(px>>3,0,0)*3)*10+tn(u,v,3)*20}
    else if(kind==='shingle'){const row=Math.floor(v*10),off=row%2?.5:0,cell=((u*8+off)%1);val=190+tn(u,v,5)*25;if(((v*10)%1)>.86||cell<.04)val-=80;val-=((v*10)%1)*30}
    else if(kind==='scales'){const row=Math.floor(v*12),off=row%2?.5:0,cx=((u*10+off)%1)-.5,cy=((v*12)%1)-.15,r=Math.hypot(cx,cy*1.3);val=210-(r>.48?70:r*60)+tn(u,v,6)*15}
    else if(kind==='hex'){const q=u*6,rr=v*6,yy=rr*1.1547,xx=q+(Math.floor(yy)%2)*.5,dx=Math.abs((xx%1)-.5),dy=Math.abs((yy%1)-.5);val=200+tn(u,v,5)*25;if(dx>.44||dy>.44)val-=70}
    set(i,val)}
  x.putImageData(img,0,0);const t=new MX.CanvasTexture(c);t.wrapS=t.wrapT=MX.RepeatWrapping;t.anisotropy=4;TEXC[kind]=t;return t;
}
const MATC={};
// a material with a painted surface; colour tints it
function mat(kind,color,o){
  o=o||{};const key=kind+'|'+color+'|'+JSON.stringify(o);if(MATC[key])return MATC[key];
  const base={plain:{r:.75},stone:{r:.95,b:.035},wood:{r:.8,b:.02},bark:{r:1,b:.05},cloth:{r:.95,b:.006},fur:{r:1,b:.02},leaf:{r:.85,b:.02},moss:{r:1,b:.03},metal:{r:.35,m:.75,b:.004},shingle:{r:.9,b:.03},scales:{r:.6,b:.02},hex:{r:.7,b:.03},crystal:{r:.15,m:.2},glow:{r:.4},skin:{r:.7}}[kind]||{r:.8};
  const tk=['plain','crystal','glow','skin'].includes(kind)?null:paint(kind);let map=null;
  if(tk){map=tk.clone();map.needsUpdate=true;map.repeat.set(...(o.rep||[1,1]))}
  const m=new MX.MeshStandardMaterial({color,roughness:o.rough!==undefined?o.rough:base.r,metalness:base.m||0,map,bumpMap:map,bumpScale:base.b||0,vertexColors:!!o.vc,flatShading:!!o.flat,
    emissive:kind==='glow'||kind==='crystal'?color:0x000000,emissiveIntensity:kind==='glow'?1:kind==='crystal'?.35:0,transparent:!!o.op,opacity:o.op||1,side:o.side||MX.FrontSide});
  if(o.shared===false)return m;MATC[key]=m;return m;
}
const MM=(geo,m,x,y,z)=>{const o=new MX.Mesh(geo,m);if(x!==undefined)o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;return o};
// ---------- shared shapes ----------
const GEOC={};
// leaf and moss colours for each map theme
const LEAFPALS={green:{a:0x2f5e2e,b:0x6f9a3e,dk:0x1d3a22,pd:0x1c3c28,pl:0x3f7a48,moss:0x5b8a3e},autumn:{a:0x8a3a14,b:0xf0a83a,dk:0x4a2010,pd:0x3a4a22,pl:0x6f7a32,moss:0x8a7a3a},frost:{a:0x8fb0aa,b:0xf2f8fc,dk:0x56756f,pd:0x3f5f58,pl:0xd8ecf0,moss:0xe8f0f4},ember:{a:0x3a1e14,b:0x7a3a1c,dk:0x140806,pd:0x2a1a12,pl:0x4f2a18,moss:0x5a341a}};
let LEAFPAL='green';const LP=()=>LEAFPALS[LEAFPAL]||LEAFPALS.green;
function rockGeo(v){const k='rock'+v+LEAFPAL;if(GEOC[k])return GEOC[k];const g=new MX.IcosahedronGeometry(1,3);displaceGeo(g,.32,1.3,v*3.1);
  const mossC=hexRGB(LP().moss),st=hexRGB(0x9aa0a0),dk=hexRGB(0x6c7272);
  tintGeo(g,(x,y,z,nx,ny)=>{const n=fbm3(x*2+v,y*2,z*2,2);let c=mixRGB(st,dk,.5+n*.6);if(ny>.45&&n>-.15)c=mixRGB(c,mossC,Math.min(1,(ny-.45)*2.4));if(y<-.4)c=mixRGB(c,dk,.4);return c});return GEOC[k]=g}
function leafBlobGeo(v,r){const k='leaf'+v+'_'+r+LEAFPAL;if(GEOC[k])return GEOC[k];const g=new MX.IcosahedronGeometry(r,3);displaceGeo(g,r*.32,1.6/r,v*5.7);const L=LP();
  tintGeo(g,(x,y,z,nx,ny)=>{const n=fbm3(x*3+v,y*3,z*3,2);const a=hexRGB(L.a),b=hexRGB(L.b),dk=hexRGB(L.dk);let c=mixRGB(a,b,Math.max(0,ny*.6+.2+n*.5));if(ny<-.2)c=mixRGB(c,dk,.6);return c});return GEOC[k]=g}
// ---------- scenery ----------
function makePine(v){
  const R=mrand(v*91+7),g=new MX.Group(),H=8+R()*3;
  const tg=lathe([[.55,0],[.42,.4],[.34,1.2],[.25,H*.6],[.12,H*.95],[.02,H]],12);foldGeo(tg,7,.08,1.3);
  g.add(MM(tg,mat('bark',0x6a4a33,{rep:[3,4]})));
  for(let i=0;i<4;i++){const a=i/4*6.283+R();g.add(MM(varTube([[0,.4,0],[Math.cos(a)*.7,.15,Math.sin(a)*.7],[Math.cos(a)*1.3,-.1,Math.sin(a)*1.3]],t=>.22*(1-t)+.03,10,6),mat('bark',0x5a3e2b,{rep:[1,2]})))}
  const tiers=7;for(let k=0;k<tiers;k++){const f=k/(tiers-1),rad=3.1-f*2.3,h=2.2-f*.6,y=2.2+f*(H-2.6);
    const cg=new MX.ConeGeometry(rad,h,18,4,true);const p=cg.attributes.position;
    for(let i=0;i<p.count;i++){const x=p.getX(i),yy=p.getY(i),z=p.getZ(i),d=Math.hypot(x,z)/rad;const a=Math.atan2(z,x);p.setY(i,yy-d*d*.45+Math.sin(a*9+k)*.12*d);const jag=1+Math.sin(a*11+k*2)*.07*d;p.setX(i,x*jag);p.setZ(i,z*jag)}
    displaceGeo(cg,.18,1.4,v+k);
    tintGeo(cg,(x,yy,z,nx,ny)=>{const d=Math.hypot(x,z)/rad,n=fbm3(x*2,yy*2+k,z*2,2);return mixRGB(hexRGB(LP().pd),hexRGB(LP().pl),Math.min(1,d*.8+n*.4+.1))});
    const m=MM(cg,mat('leaf',0xffffff,{vc:true,side:MX.DoubleSide,rep:[3,2]}),0,y,0);m.rotation.y=R()*6.28;g.add(m)}
  return g;
}
function makeBroadTree(v){
  const R=mrand(v*53+11),g=new MX.Group(),H=4+R()*1.5,bark=mat('bark',0x6b4d36,{rep:[2,3]});
  const tg=lathe([[.75,0],[.55,.3],[.42,1],[.36,H*.7],[.3,H]],14);foldGeo(tg,6,.1,.8);g.add(MM(tg,bark));
  for(let i=0;i<5;i++){const a=i/5*6.283+R()*.5;g.add(MM(varTube([[0,.5,0],[Math.cos(a)*.9,.2,Math.sin(a)*.9],[Math.cos(a)*1.6,-.15,Math.sin(a)*1.6]],t=>.26*(1-t)+.03,10,6),bark))}
  const ends=[[0,H+1.3,0]];
  for(let i=0;i<5;i++){const a=i/5*6.283+R(),l=1.6+R()*1.2,y0=H*.65+R()*H*.3,end=[Math.cos(a)*l,y0+1+R()*1.2,Math.sin(a)*l];ends.push(end);
    g.add(MM(varTube([[0,y0,0],[Math.cos(a)*l*.45,y0+.6,Math.sin(a)*l*.45],end],t=>.22*(1-t*.8),12,7),bark));
    const tw=[end[0]*1.2,end[1]+.7,end[2]*1.2];g.add(MM(varTube([end,tw],t=>.07*(1-t)+.01,4,5),bark))}
  for(const [i,e] of ends.entries()){const r=1.3+R()*.6;const m=MM(leafBlobGeo(v*7+i%3,Math.round(r*10)/10),mat('leaf',0xffffff,{vc:true,rep:[2,2]}),e[0],e[1]+.3,e[2]);m.scale.y=.8;g.add(m)}
  return g;
}
function makeRock(v,s){const m=MM(rockGeo(v%5),mat('stone',0xffffff,{vc:true,rep:[2,2]}));m.scale.set(s,s*(.55+(v%3)*.12),s*(.85+(v%4)*.08));return m}
function runeTexture(seed){const c=document.createElement('canvas');c.width=64;c.height=160;const x=c.getContext&&c.getContext('2d');if(!x)return null;const R=mrand(seed*31+5);
  x.strokeStyle='#bfe8ff';x.lineWidth=5;x.lineCap='round';x.shadowColor='#8fd0ff';x.shadowBlur=10;
  for(let k=0;k<3;k++){const y=20+k*48;x.beginPath();x.moveTo(32,y);for(let j=0;j<3;j++)x.lineTo(10+R()*44,y+R()*38);x.stroke();if(R()<.6){x.beginPath();x.arc(32,y+20,6+R()*6,0,6.28);x.stroke()}}
  return new MX.CanvasTexture(c)}
function makeStandingStone(v){
  const g=new MX.Group(),bg=new MX.BoxGeometry(1,2.9,.6,5,12,3),p=bg.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i);if(y>1){const k=1-(y-1)*.5;p.setX(i,p.getX(i)*k);p.setZ(i,p.getZ(i)*(1-(y-1)*.25))}}
  displaceGeo(bg,.09,1.8,v);tintGeo(bg,(x,y,z,nx,ny)=>{const n=fbm3(x*3+v,y*2,z*3,2);let c=mixRGB(hexRGB(0x8d9496),hexRGB(0x5e6668),.5+n*.7);if(y<-.9||ny>.6)c=mixRGB(c,hexRGB(0x4f7a3a),.55+n*.3);return c});
  const s=MM(bg,mat('stone',0xffffff,{vc:true,rep:[1,3]}),0,1.25,0);g.add(s);
  const tx=runeTexture(v);if(tx){const rn=new MX.Mesh(new MX.PlaneGeometry(.38,.95),new MX.MeshBasicMaterial({map:tx,transparent:true,blending:MX.AdditiveBlending,depthWrite:false}));rn.position.set(0,1.45,.33);g.add(rn)}
  return g;
}
function makeMushroomCluster(R){
  const g=new MX.Group(),n=2+(R()*3|0),stemM=mat('plain',0xece4d2,{rough:.6}),capM=new MX.MeshStandardMaterial({color:0x5cc8ff,emissive:0x2f9cff,emissiveIntensity:.9,roughness:.45}),gillM=mat('plain',0xc8e6ff,{side:MX.DoubleSide}),dotM=new MX.MeshBasicMaterial({color:0xe8fbff});
  for(let k=0;k<n;k++){const s=.45+R()*.8,x=(R()-.5)*.7,z=(R()-.5)*.7,lean=(R()-.5)*.3;
    g.add(MM(varTube([[x,0,z],[x+lean*.3,.2*s,z],[x+lean,.42*s,z]],t=>(.075-.02*t)*s,6,8),stemM));
    const cap=MM(lathe([[0,.12],[.12,.115],[.22,.08],[.27,.02],[.26,-.01],[.2,0]],18),capM,x+lean,.4*s,z);cap.scale.setScalar(s);g.add(cap);
    const gill=new MX.Mesh(new MX.RingGeometry(.03*s,.25*s,18),gillM);gill.rotation.x=-Math.PI/2;gill.position.set(x+lean,.4*s+.002,z);g.add(gill);
    for(let j=0;j<4;j++){const a=R()*6.28,rr=R()*.17*s;const d=new MX.Mesh(new MX.SphereGeometry(.025*s,6,4),dotM);d.position.set(x+lean+Math.cos(a)*rr,.4*s+(.12-rr*.25)*s+.005,z+Math.sin(a)*rr);d.scale.y=.4;g.add(d)}}
  return g;
}
function makeLanternPost(){
  const g=new MX.Group(),wood=mat('wood',0x6a4a30,{rep:[1,3]}),iron=mat('metal',0x2a2a2e);
  g.add(MM(lathe([[.12,0],[.1,.15],[.07,.3],[.065,2.4],[.09,2.45],[.09,2.55],[0,2.6]],10),wood));
  g.add(MM(varTube([[0,2.3,0],[.25,2.45,0],[.5,2.45,0]],.03,8,5),wood));
  g.add(MM(varTube([[.48,2.45,0],[.48,2.3,0]],.008,3,4),iron));
  const cage=new MX.Group();cage.position.set(.48,2.12,0);g.add(cage);
  cage.add(MM(new MX.ConeGeometry(.16,.12,6),iron,0,.2,0));cage.add(MM(new MX.CylinderGeometry(.13,.11,.04,6),iron,0,-.16,0));
  for(let i=0;i<6;i++){const a=i/6*6.283;cage.add(MM(new MX.CylinderGeometry(.008,.008,.32,4),iron,Math.cos(a)*.12,0,Math.sin(a)*.12))}
  const glass=new MX.Mesh(new MX.CylinderGeometry(.11,.1,.3,6),new MX.MeshBasicMaterial({color:0xffc46b,transparent:true,opacity:.55}));cage.add(glass);
  const flame=new MX.Mesh(new MX.SphereGeometry(.05,8,6),new MX.MeshBasicMaterial({color:0xfff0b0}));flame.scale.y=1.6;cage.add(flame);
  g.userData.lampPos=new MX.Vector3(.48,2.12,0);return g;
}
// a stretch of old stone wall, about 4.5 m long
function makeWallSeg(v){const g=new MX.Group(),bg=new MX.BoxGeometry(4.5,1.5,.8,18,6,3);const p=bg.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i);if(y>.5)p.setY(i,y+Math.sin(x*1.7+v)*.12-(Math.abs(x)>2.1?.25:0))}
  displaceGeo(bg,.07,2.2,v+7);tintGeo(bg,(x,y,z,nx,ny)=>{const n=fbm3(x*2+v,y*3,z*2,2);let c=mixRGB(hexRGB(0x8d9496),hexRGB(0x5a6264),.5+n*.7);if(ny>.55||y<-.55)c=mixRGB(c,hexRGB(LP().moss),.55+n*.35);return c});
  g.add(MM(bg,mat('stone',0xffffff,{vc:true,rep:[4,1]}),0,.72,0));
  for(let i=0;i<5;i++){const s=MM(rockGeo(i%5),mat('stone',0xffffff,{vc:true}),-2+i+Math.sin(i*3+v)*.3,.08,(i%2?.5:-.5));s.scale.setScalar(.22+((i*7+v)%3)*.06);g.add(s)}
  return g}
function makeCrystal(v){const g=new MX.Group(),R=mrand(v*17+3),cols=[0x8fe3ff,0xb48cff,0x7dffb0,0xffd27a];const c=cols[v%4];
  const base=MM(rockGeo(v%5),mat('stone',0xffffff,{vc:true}),0,.1,0);base.scale.set(.7,.35,.7);g.add(base);
  for(let i=0;i<5;i++){const a=i/5*6.283+R(),h=.8+R()*1.6,o=new MX.Mesh(new MX.CylinderGeometry(0,.16+R()*.08,h*.25,6),mat('crystal',c));const b=new MX.Mesh(new MX.CylinderGeometry(.16,.16,h,6),mat('crystal',c));
    const grp=new MX.Group();b.position.y=h/2;o.position.y=h+h*.125;grp.add(b,o);grp.position.set(Math.cos(a)*(i?.35:0),.1,Math.sin(a)*(i?.35:0));grp.rotation.set((i?.35:0)*Math.sin(a),0,(i?-.35:0)*Math.cos(a));if(!i)grp.scale.setScalar(1.4);g.add(grp)}
  return g}
function makeBush(v){const g=new MX.Group();for(let i=0;i<3;i++){const b=MM(leafBlobGeo(v+i,.4),mat('leaf',0xffffff,{vc:true}),(i-1)*.35,.25,((i*5+v)%3-1)*.2);b.scale.set(1,.75,1);g.add(b)}
  if(v%2===0)for(let i=0;i<4;i++){const f=new MX.Mesh(new MX.SphereGeometry(.05,6,4),new MX.MeshBasicMaterial({color:[0xff9bd0,0xffd23f,0xffffff][v%3]}));f.position.set((i-1.5)*.25,.55,.2*(i%2?1:-1));g.add(f)}return g}
// grass blade: a gently curved strip, dark at the root and light at the tip
function bladeGeo(){const g=new MX.PlaneGeometry(.06,.38,1,4);g.translate(0,.19,0);const p=g.attributes.position;
  for(let i=0;i<p.count;i++){const y=p.getY(i),t=y/.38;p.setX(i,p.getX(i)*(1-t*.9));p.setZ(i,t*t*.12)}g.computeVertexNormals();
  return tintGeo(g,(x,y)=>{const t=y/.38;return[.35+t*.65,.35+t*.65,.35+t*.65]})}
// ---------- the wizard ----------
function buildWizardFigure(){
  const g=new MX.Group(),robeM=mat('cloth',0x3b5bd9,{rep:[4,2],shared:false}),hatM=mat('cloth',0x24307a,{rep:[3,2],shared:false}),skin=mat('skin',0xf0cfae),trim=mat('metal',0xe0a94a,{rough:.4}),beardM=mat('fur',0xeef2f4,{rep:[3,1]}),leather=mat('wood',0x6e4a2a,{rep:[4,1]});
  const rg=lathe([[.64,0],[.66,.04],[.6,.3],[.5,.7],[.4,1.05],[.33,1.3],[.3,1.42],[.2,1.5],[0,1.52]],32);foldGeo(rg,9,.06,.0);
  g.add(MM(rg,robeM));
  const hem=MM(new MX.TorusGeometry(.655,.025,6,40),trim,0,.035,0);hem.rotation.x=Math.PI/2;g.add(hem);
  const belt=MM(new MX.TorusGeometry(.4,.04,8,30),leather,0,1.02,0);belt.rotation.x=Math.PI/2;belt.scale.set(1,1,1);g.add(belt);
  g.add(MM(new MX.BoxGeometry(.12,.1,.04),trim,0,1.02,.41));
  g.add(MM(varTube([[.12,1.0,.38],[.18,.8,.42],[.2,.55,.48]],t=>.025-.01*t,8,5),leather));
  // shoulder cape
  const cape=MM(lathe([[.52,0],[.46,.12],[.36,.24],[.28,.3]],24),robeM,0,1.2,0);g.add(cape);
  for(const s of[-1,1]){
    g.add(MM(varTube([[s*.3,1.36,0],[s*.48,1.18,.08],[s*.56,.98,.22]],t=>.09+t*.07,12,10),robeM));
    const cuff=MM(new MX.TorusGeometry(.15,.02,6,18),trim,s*.56,.98,.22);cuff.lookAt(s*.9,.8,.5);g.add(cuff);
    const hand=MM(new MX.SphereGeometry(.07,12,10),skin,s*.6,.9,.28);hand.scale.set(1,.85,1.1);g.add(hand);
    for(let f=0;f<4;f++)g.add(MM(varTube([[s*.6+(f-1.5)*.025,.86,.33],[s*.6+(f-1.5)*.028,.82,.36],[s*.6+(f-1.5)*.026,.84,.38]],.013,5,5),skin))}
  const head=MM(new MX.SphereGeometry(.25,24,18),skin,0,1.7,0);head.scale.set(1,1.05,1);g.add(head);
  g.add(MM(varTube([[0,1.73,.22],[0,1.68,.29],[0,1.65,.28]],t=>.045-.01*t,6,8),skin));
  for(const s of[-1,1]){const ear=MM(new MX.SphereGeometry(.06,10,8),skin,s*.25,1.71,0);ear.scale.set(.5,1,.8);g.add(ear);
    const eye=new MX.Mesh(new MX.SphereGeometry(.032,10,8),new MX.MeshStandardMaterial({color:0xffffff,roughness:.3}));eye.position.set(s*.085,1.75,.21);g.add(eye);
    const pu=new MX.Mesh(new MX.SphereGeometry(.017,8,6),new MX.MeshBasicMaterial({color:0x2a3a5a}));pu.position.set(s*.085,1.75,.24);g.add(pu);
    g.add(MM(varTube([[s*.03,1.81,.23],[s*.09,1.83,.22],[s*.14,1.81,.19]],.014,6,5),beardM));
    g.add(MM(varTube([[0,1.62,.25],[s*.08,1.61,.25],[s*.16,1.55,.2]],t=>.025-.012*t,8,6),beardM))}
  const bg=lathe([[.2,0],[.22,-.1],[.19,-.3],[.12,-.5],[.04,-.66],[0,-.7]],18);displaceGeo(bg,.025,6,3);const beard=MM(bg,beardM,0,1.62,.1);beard.rotation.x=.18;beard.scale.z=.8;g.add(beard);
  const hatG=new MX.Group();hatG.position.y=1.86;g.add(hatG);
  // staff: twisted wood with a claw holding the orb
  const sw=mat('wood',0x8a5a33,{rep:[1,6]}),pts=[];for(let i=0;i<=8;i++){const y=-.05+i*.27;pts.push([.62+Math.sin(i*1.3)*.025,y,.3+Math.cos(i*1.1)*.025])}
  g.add(MM(varTube(pts,t=>.035-.008*t,24,8),sw));
  for(let k=0;k<4;k++){const a=k/4*6.283;g.add(MM(varTube([[.62,2.08,.3],[.62+Math.cos(a)*.1,2.18,.3+Math.sin(a)*.1],[.62+Math.cos(a)*.05,2.32,.3+Math.sin(a)*.05]],t=>.016-.01*t,8,5),sw))}
  const orb=new MX.Mesh(new MX.SphereGeometry(.11,20,16),new MX.MeshBasicMaterial({color:0xc3a6ff}));orb.position.set(.62,2.22,.3);g.add(orb);
  const halo=new MX.Mesh(new MX.SphereGeometry(.17,16,12),new MX.MeshBasicMaterial({color:0xc3a6ff,transparent:true,opacity:.25,depthWrite:false}));orb.add(halo);
  g.userData={robeM,hatM,hatG,orb,hs:''};return g;
}
// hats, rebuilt when the style changes
function buildHat(u,style){
  while(u.hatG.children.length)u.hatG.remove(u.hatG.children[0]);const m=u.hatM,gold=mat('metal',0xe0a94a,{rough:.35});
  if(style==='pointy'){const br=MM(lathe([[.0,.03],[.3,.04],[.5,.02],[.56,-.02],[.54,-.04],[.3,-.01],[0,0]],32),m);foldGeo(br.geometry,7,.04);u.hatG.add(br);
    u.hatG.add(MM(varTube([[0,0,0],[0,.4,-.03],[0,.75,-.12],[.05,.98,-.32],[.12,1.05,-.45]],t=>.31*(1-t)+.012,20,16),m));
    const band=MM(new MX.TorusGeometry(.3,.035,8,26),mat('cloth',0xffb45c,{rep:[6,1]}),0,.06,0);band.rotation.x=Math.PI/2;u.hatG.add(band);
    const star=MM(new MX.OctahedronGeometry(.06),gold,0,.08,.31);star.scale.z=.4;u.hatG.add(star)}
  else if(style==='wide'){const br=MM(lathe([[0,.03],[.5,.04],[.78,0],[.82,-.04],[.5,-.01],[0,0]],36),m);foldGeo(br.geometry,9,.05);u.hatG.add(br);
    u.hatG.add(MM(lathe([[.32,0],[.3,.25],[.24,.5],[.15,.62],[0,.66]],24),m));const band=MM(new MX.TorusGeometry(.31,.03,8,26),gold,0,.05,0);band.rotation.x=Math.PI/2;u.hatG.add(band)}
  else if(style==='hood'){const h=MM(new MX.SphereGeometry(.34,24,16,0,6.28,0,1.9),m,0,-.1,-.04);u.hatG.add(h);u.hatG.add(MM(varTube([[0,.1,-.3],[0,-.2,-.42],[0,-.5,-.4]],t=>.12*(1-t)+.02,10,10),m))}
  else{u.hatG.add(MM(new MX.CylinderGeometry(.3,.27,.22,16,1,true),mat('metal',0xf2c230,{rough:.3,side:MX.DoubleSide}),0,.05,0));
    for(let i=0;i<8;i++){const a=i/8*6.283;u.hatG.add(MM(new MX.ConeGeometry(.045,.2,6),gold,Math.cos(a)*.29,.25,Math.sin(a)*.29));const gem=new MX.Mesh(new MX.OctahedronGeometry(.03),mat('crystal',i%2?0xff4d6d:0x4dd2ff));gem.position.set(Math.cos(a)*.305,.06,Math.sin(a)*.305);u.hatG.add(gem)}}
}
// ---------- monsters ----------
function eyePair(g,eyeM,y,z,sep,r,n){const pm=new MX.MeshBasicMaterial({color:0x140c04});for(let k=0;k<(n||2);k++){const s=n===3?(k-1):(k?1:-1);const e=new MX.Mesh(new MX.SphereGeometry(r,14,10),eyeM);e.position.set(s*sep,y+(n===3&&k===1?r*1.2:0),z);g.add(e);const pu=new MX.Mesh(new MX.SphereGeometry(r*.42,8,6),pm);pu.position.set(e.position.x,e.position.y,z+r*.78);pu.scale.set(.6,1.3,.6);g.add(pu)}}
function buildMonster(k,col,eyeM){
  const g=new MX.Group();let m,body;
  if(k==='grub'){
    m=mat('scales',0xffffff,{vc:true,rep:[8,2],shared:false});const pts=[[0,.35,-1.5],[.15,.42,-.9],[-.05,.5,-.3],[0,.55,.35],[0,.6,.8]];
    const bg=varTube(pts,t=>(.18+.42*Math.sin(Math.min(1,t*1.15)*Math.PI*.55+.25))*(1+.07*Math.cos(t*Math.PI*16)),48,18,true);
    tintGeo(bg,(x,y,z,nx,ny)=>{const n=fbm3(x*3,y*3,z*3,2);let c=mixRGB(hexRGB(col),hexRGB(0x3a2c1a),.3-ny*.4+n*.3);if(ny>.5&&n>.1)c=mixRGB(c,hexRGB(0x5b7a32),.5);return c});
    body=MM(bg,m);g.add(body);
    const hm=MM(new MX.SphereGeometry(.42,20,16),m,0,.62,.85);hm.geometry=displaceGeo(new MX.SphereGeometry(.42,20,16),.05,4,2);tintGeo(hm.geometry,()=>hexRGB(col));g.add(hm);
    const fang=mat('plain',0xf2e6c8,{rough:.4});for(const s of[-1,1])g.add(MM(varTube([[s*.15,.45,1.15],[s*.22,.32,1.32],[s*.1,.22,1.4]],t=>.05*(1-t)+.005,10,6),fang));
    const leg=mat('plain',0x3a2c1a);for(let i=0;i<5;i++)for(const s of[-1,1]){const z=.4-i*.42;g.add(MM(varTube([[s*.3,.25,z],[s*.5,.12,z+.05],[s*.55,0,z+.12]],t=>.06*(1-t)+.015,6,5),leg))}
    for(let i=0;i<7;i++){const r2=.08+Math.random()*.1,b=MM(new MX.SphereGeometry(r2,10,8),mat('moss',0x5b7a32,{rep:[1,1]}),(Math.random()-.5)*.5,.85+Math.random()*.15,(Math.random()-.5)*1.6-.2);b.scale.y=.5;g.add(b)}
    eyePair(g,eyeM,.8,1.1,.18,.1,3)}
  else if(k==='thorn'){
    m=mat('leaf',0xffffff,{vc:true,rep:[2,2],shared:false});const bgeo=new MX.IcosahedronGeometry(.48,3);displaceGeo(bgeo,.12,3,4);tintGeo(bgeo,(x,y,z,nx,ny)=>mixRGB(hexRGB(col),hexRGB(0x3f5a18),.4-ny*.4+fbm3(x*4,y*4,z*4,2)*.5));
    body=MM(bgeo,m,0,.7,0);g.add(body);const th=mat('wood',0x4a3a1c,{rep:[1,2]});
    for(let i=0;i<20;i++){const v=new MX.Vector3(Math.random()-.5,Math.random()*.9-.2,Math.random()-.5).normalize(),b=v.clone().multiplyScalar(.42).add(new MX.Vector3(0,.7,0)),side=new MX.Vector3(v.z,0,-v.x).multiplyScalar(.08),e1=b.clone().add(v.clone().multiplyScalar(.25)).add(side),e2=b.clone().add(v.clone().multiplyScalar(.5)).add(side.clone().multiplyScalar(2.5));
      const tg=varTube([b,e1,e2],t=>.05*(1-t)+.002,8,5);tintGeo(tg,(x,y,z)=>mixRGB(hexRGB(0x7a6a3a),hexRGB(0x2a1c0c),Math.min(1,b.distanceTo(new MX.Vector3(x,y,z))*2)));g.add(MM(tg,mat('wood',0xffffff,{vc:true})))}
    const lf=mat('leaf',0x6fa83a,{side:MX.DoubleSide});for(let i=0;i<6;i++){const a=i/6*6.283;const l=MM(new MX.SphereGeometry(.18,10,6),lf,Math.cos(a)*.35,1.05,Math.sin(a)*.35);l.scale.set(1,.12,.5);l.rotation.y=-a;l.rotation.z=.6;g.add(l)}
    for(let i=0;i<4;i++){const a=i/4*6.283+.78;g.add(MM(varTube([[Math.cos(a)*.25,.45,Math.sin(a)*.25],[Math.cos(a)*.5,.35,Math.sin(a)*.5],[Math.cos(a)*.62,0,Math.sin(a)*.62]],t=>.05*(1-t)+.015,10,5),th))}
    const mouth=new MX.Mesh(new MX.TorusGeometry(.13,.03,6,14,Math.PI),new MX.MeshBasicMaterial({color:0x1c1206}));mouth.position.set(0,.58,.45);mouth.rotation.z=Math.PI;g.add(mouth);
    eyePair(g,eyeM,.8,.42,.15,.085)}
  else if(k==='wisp'){
    m=new MX.MeshStandardMaterial({color:col,emissive:0x7a4cff,emissiveIntensity:1,transparent:true,opacity:.55,roughness:.3,depthWrite:false});
    const sg=new MX.IcosahedronGeometry(.6,3);displaceGeo(sg,.12,2.5,8);body=new MX.Mesh(sg,m);body.position.y=1.6;g.add(body);
    const core=new MX.Mesh(new MX.SphereGeometry(.28,18,14),new MX.MeshBasicMaterial({color:0xf3ebff}));core.position.y=1.6;g.add(core);
    const inner=new MX.Mesh(new MX.SphereGeometry(.42,18,14),new MX.MeshBasicMaterial({color:0xc9b2ff,transparent:true,opacity:.35,depthWrite:false}));inner.position.y=1.6;g.add(inner);
    for(let i=0;i<5;i++){const a=i/5*6.283,tm=new MX.MeshBasicMaterial({color:0xb48cff,transparent:true,opacity:.32,depthWrite:false});
      g.add(new MX.Mesh(varTube([[Math.cos(a)*.25,1.35,Math.sin(a)*.25-.1],[Math.cos(a)*.45,.9,Math.sin(a)*.3-.4],[Math.cos(a+1)*.35,.4,-.7],[Math.cos(a+2)*.2,.05,-1]],t=>.22*(1-t)+.01,24,10),tm))}
    const chain=mat('metal',0x3a3440);g.add(MM(varTube([[.45,1.5,.25],[.6,1.3,.3],[.62,1.05,.3]],.012,6,4),chain));
    const lan=new MX.Mesh(new MX.OctahedronGeometry(.13,1),new MX.MeshBasicMaterial({color:0xfff2a8}));lan.position.set(.62,.95,.3);g.add(lan);
    eyePair(g,eyeM,1.7,.52,.17,.08)}
  else{const big=k==='elder'?1.75:1,B=v=>v*big;
    m=mat('bark',0xffffff,{vc:true,rep:[4,3],shared:false});
    const tg=lathe([[B(1.05),0],[B(1.1),B(.3)],[B(.95),B(.8)],[B(.85),B(1.6)],[B(.92),B(2.2)],[B(.8),B(2.6)],[B(.55),B(2.9)],[B(.2),B(3.05)],[0,B(3.1)]],28);foldGeo(tg,8,.09,1.1/big);displaceGeo(tg,B(.06),1.5/big,big*3);
    tintGeo(tg,(x,y,z,nx,ny)=>{const n=fbm3(x*1.5,y*1.5,z*1.5,3);let c=mixRGB(hexRGB(col),hexRGB(0x1c130c),.35+n*.6);if(ny>.3&&n>-.1)c=mixRGB(c,hexRGB(0x4f7a3a),.6);return c});
    body=MM(tg,m);g.add(body);const bark=mat('bark',0x4a3424,{rep:[1,3]});
    // roots for feet
    for(let i=0;i<6;i++){const a=i/6*6.283+.3;g.add(MM(varTube([[Math.cos(a)*B(.7),B(.4),Math.sin(a)*B(.7)],[Math.cos(a)*B(1.25),B(.15),Math.sin(a)*B(1.25)],[Math.cos(a)*B(1.6),0,Math.sin(a)*B(1.6)]],t=>B(.2)*(1-t)+.03,10,7),bark))}
    // arms with twig fingers
    for(const s of[-1,1]){const sh=[s*B(.8),B(2.3),0],el=[s*B(1.55),B(1.75),B(.25)],wr=[s*B(1.75),B(1.05),B(.45)];
      g.add(MM(varTube([sh,el,wr],t=>B(.28)*(1-t*.5),16,9),bark));
      for(let f=0;f<4;f++){const a=(f-1.5)*.5;g.add(MM(varTube([wr,[wr[0]+s*B(.15)+Math.sin(a)*B(.2),wr[1]-B(.35),wr[2]+Math.cos(a)*B(.2)],[wr[0]+s*B(.25)+Math.sin(a)*B(.35),wr[1]-B(.75),wr[2]+Math.cos(a)*B(.35)]],t=>B(.08)*(1-t)+.008,8,5),bark))}}
    // leafy crown and hanging moss
    for(let i=0;i<4;i++){const a=i/4*6.283,lb=MM(leafBlobGeo(i+(big>1?10:0),Math.round(B(.9)*10)/10),mat('leaf',0xffffff,{vc:true}),Math.cos(a)*B(.55),B(3.1)+(i%2)*B(.3),Math.sin(a)*B(.55)-B(.15));lb.scale.y=.7;g.add(lb)}
    const mossM=mat('moss',0x7a9a4a,{rep:[1,4]});for(let i=0;i<8;i++){const a=Math.random()*6.283,r2=B(.78);g.add(MM(varTube([[Math.cos(a)*r2,B(2.7),Math.sin(a)*r2],[Math.cos(a)*r2*1.08,B(2.2),Math.sin(a)*r2*1.08],[Math.cos(a)*r2*1.05,B(1.7)+Math.random()*B(.4),Math.sin(a)*r2*1.05]],t=>.04*(1-t)+.01,6,4),mossM))}
    // carved face
    const hole=new MX.MeshBasicMaterial({color:0x120a04});for(const s of[-1,1]){const h=new MX.Mesh(new MX.SphereGeometry(B(.2),12,10),hole);h.position.set(s*B(.3),B(2.05),B(.78));h.scale.z=.4;g.add(h)}
    eyePair(g,eyeM,B(2.05),B(.84),B(.3),B(.1));
    const mo=new MX.Mesh(varTube([[-B(.32),B(1.5),B(.82)],[0,B(1.38),B(.9)],[B(.32),B(1.5),B(.82)]],B(.07),12,8),new MX.MeshBasicMaterial({color:0xff9a2a}));g.add(mo);
    if(k==='elder'){for(let i=0;i<7;i++){const a=i/7*6.283;g.add(MM(varTube([[Math.cos(a)*.6,5.2,Math.sin(a)*.6],[Math.cos(a)*1.4,6.3,Math.sin(a)*1.4],[Math.cos(a)*1.9,7.1,Math.sin(a)*1.9],[Math.cos(a+.3)*2.3,7.4,Math.sin(a+.3)*2.3]],t=>.16*(1-t)+.02,14,6),bark))}
      const l=new MX.PointLight(0xff9a2a,1.2,9);l.position.set(0,2.8,1.8);g.add(l)}}
  return{g,m,body};
}
// ---------- summoned animals ----------
function quadBody(g,o){// o: L,R (body length/radius), col, kind, legLen, head
  const m=mat(o.tex||'fur',o.col,{rep:[3,2]}),dark=mat('plain',o.hoof||0x2a2420);
  const body=lathe([[0,-o.L*.5],[o.R*.7,-o.L*.45],[o.R,-o.L*.2],[o.R,o.L*.2],[o.R*.75,o.L*.45],[0,o.L*.52]],20);body.rotateX(Math.PI/2);
  g.add(MM(body,m,0,o.leg+o.R*.8,0));
  for(const lx of[-1,1])for(const lz of[-1,1]){const x=lx*o.R*.55,z=lz*o.L*.32;g.add(MM(varTube([[x,o.leg+o.R*.5,z],[x,o.leg*.5,z+.03],[x,.06,z]],t=>o.R*(.28-.1*t),8,7),m));g.add(MM(new MX.CylinderGeometry(o.R*.2,o.R*.22,.08,8),dark,x,.04,z))}
  const hy=o.leg+o.R*1.35,hz=o.L*.55;const head=MM(lathe([[0,-o.R*.5],[o.R*.5,-o.R*.35],[o.R*.55,0],[o.R*.42,o.R*.4],[0,o.R*.55]],16),o.headM||m,0,hy,hz);head.rotation.x=Math.PI/2;g.add(head);
  g.add(MM(varTube([[0,o.leg+o.R*1.1,o.L*.35],[0,hy-o.R*.1,hz-o.R*.2]],o.R*.42,6,10),o.headM||m));
  const em=new MX.MeshBasicMaterial({color:0x111111});for(const s of[-1,1]){const e=new MX.Mesh(new MX.SphereGeometry(o.R*.08,8,6),em);e.position.set(s*o.R*.3,hy+o.R*.15,hz+o.R*.3);g.add(e)}
  return{m,hy,hz};
}
function buildAnimal(k,A){
  const g=new MX.Group(),col=A.col,s=A.r;
  if(k==='bee'){const bg=lathe([[0,-.22],[.12,-.18],[.17,0],[.13,.16],[0,.2]],16);bg.rotateX(Math.PI/2);tintGeo(bg,(x,y,z)=>Math.sin(z*40)>0?hexRGB(0xffd23f):hexRGB(0x221a10));g.add(MM(bg,mat('fur',0xffffff,{vc:true})));
    g.add(MM(new MX.SphereGeometry(.1,12,10),mat('fur',0x221a10),0,.02,.22));const st=mat('plain',0x221a10);g.add(MM(new MX.ConeGeometry(.03,.1,6),st,0,0,-.26).rotateX(-Math.PI/2));
    const wm=new MX.MeshBasicMaterial({color:0xe8f6ff,transparent:true,opacity:.5,side:MX.DoubleSide,depthWrite:false});for(const sx of[-1,1]){const w=new MX.Mesh(new MX.CircleGeometry(.16,14),wm);w.scale.set(.6,1,1);w.position.set(sx*.13,.14,0);w.rotation.set(-1.3,0,sx*.5);g.add(w)}
    for(const sx of[-1,1]){g.add(MM(varTube([[sx*.04,.08,.28],[sx*.08,.18,.34],[sx*.1,.2,.4]],.008,5,4),st));for(let i=0;i<3;i++)g.add(MM(varTube([[sx*.08,-.08,(i-1)*.08],[sx*.16,-.14,(i-1)*.1],[sx*.18,-.2,(i-1)*.1]],.01,4,4),st))}
    eyePair(g,new MX.MeshBasicMaterial({color:0x111111}),.05,.3,.06,.035)}
  else if(k==='owl'){const m=mat('fur',col,{rep:[4,3]});g.add(MM(lathe([[0,-.3],[.24,-.24],[.3,0],[.26,.22],[.2,.32],[0,.36]],20),m));
    for(const sx of[-1,1]){const w=MM(lathe([[0,-.25],[.1,-.15],[.12,.1],[0,.2]],12),mat('fur',0x7a5a34,{rep:[2,3]}),sx*.28,0,-.02);w.scale.z=.6;w.rotation.z=sx*.15;g.add(w);
      g.add(MM(new MX.ConeGeometry(.05,.14,6),m,sx*.14,.4,0));const ring=MM(new MX.CircleGeometry(.1,16),mat('plain',0xe8d8b8),sx*.1,.16,.255);g.add(ring);
      for(let i=0;i<3;i++)g.add(MM(varTube([[sx*.08,-.28,.05],[sx*.08+(i-1)*.03,-.33,.12],[sx*.08+(i-1)*.04,-.33,.16]],.01,4,4),mat('plain',0x3a3020)))}
    g.add(MM(new MX.ConeGeometry(.035,.09,6),mat('plain',0xe0a030),0,.08,.29).rotateX(Math.PI/2+.4));
    eyePair(g,new MX.MeshStandardMaterial({color:0xffe14d,emissive:0xffb000,emissiveIntensity:.6}),.16,.27,.1,.06)}
  else if(k==='golem'){const st=mat('stone',0xffffff,{vc:true,rep:[2,2]}),glow=new MX.MeshBasicMaterial({color:0x8fe3ff});
    const part=(v,sx,sy,sz,x,y,z)=>{const r=MM(rockGeo(v),st,x,y,z);r.scale.set(sx,sy,sz);g.add(r)};
    part(0,.75,.85,.55,0,1.3,0);part(1,.42,.38,.38,0,2.3,.05);part(2,.4,.32,.4,-.85,1.8,0);part(3,.4,.32,.4,.85,1.8,0);part(4,.26,.55,.26,-1,1.1,.05);part(0,.26,.55,.26,1,1.1,.05);
    part(1,.28,.2,.32,-1.05,.55,.12);part(2,.28,.2,.32,1.05,.55,.12);part(3,.3,.55,.3,-.35,.45,0);part(4,.3,.55,.3,.35,.45,0);
    for(let i=0;i<6;i++){const c=new MX.Mesh(new MX.BoxGeometry(.04,.4+Math.random()*.3,.02),glow);c.position.set((Math.random()-.5)*.8,1.1+Math.random()*.6,.53);c.rotation.z=(Math.random()-.5)*1.2;g.add(c)}
    for(const sx of[-1,1]){const e=new MX.Mesh(new MX.BoxGeometry(.12,.05,.04),glow);e.position.set(sx*.13,2.35,.42);g.add(e)}
    const moss=MM(leafBlobGeo(3,.5),mat('leaf',0xffffff,{vc:true}),0,2.6,0);moss.scale.set(1,.35,1);g.add(moss)}
  else if(k==='turtle'){const sg=new MX.SphereGeometry(.72,28,16,0,6.28,0,1.5);displaceGeo(sg,.03,4,2);const sh=MM(sg,mat('hex',0x3d6b35,{rep:[3,2]}),0,.12,0);sh.scale.y=.75;g.add(sh);
    const rim=MM(new MX.TorusGeometry(.7,.06,8,32),mat('plain',0x5a7a3a),0,.13,0);rim.rotation.x=Math.PI/2;g.add(rim);const sk=mat('scales',0x8fb872,{rep:[2,2]});
    g.add(MM(varTube([[0,.15,.55],[0,.28,.8],[0,.32,.95]],t=>.13+.03*Math.sin(t*3),10,10),sk));
    for(const lx of[-1,1])for(const lz of[-1,1])g.add(MM(varTube([[lx*.45,.12,lz*.4],[lx*.62,.06,lz*.55],[lx*.66,0,lz*.6]],.08,6,6),sk));
    eyePair(g,new MX.MeshBasicMaterial({color:0x111111}),.38,1.0,.08,.035)}
  else{const conf={chicken:{L:.5,R:.26,leg:.22,tex:'fur'},sheep:{L:.9,R:.42,leg:.35,tex:'fur'},pig:{L:.9,R:.38,leg:.25,tex:'skin'},cow:{L:1.4,R:.5,leg:.6,tex:'fur'},bull:{L:1.4,R:.52,leg:.6,tex:'fur'},wolf:{L:1.1,R:.32,leg:.5,tex:'fur'}}[k]||{L:s*2,R:s*.6,leg:s*.6,tex:'fur'};
    if(k==='chicken'){const m=mat('fur',col,{rep:[3,2]});g.add(MM(lathe([[0,-.25],[.2,-.2],[.25,0],[.2,.18],[0,.26]],18).rotateX(Math.PI/2),m,0,.42,0));
      g.add(MM(varTube([[0,.5,.12],[0,.68,.2],[0,.78,.22]],t=>.09+.02*t,8,10),m));g.add(MM(new MX.SphereGeometry(.11,14,10),m,0,.8,.22));
      g.add(MM(new MX.ConeGeometry(.035,.1,6),mat('plain',0xffb000),0,.78,.36).rotateX(Math.PI/2));
      for(let i=0;i<3;i++)g.add(MM(new MX.SphereGeometry(.03,8,6),mat('plain',0xe8452c),0,.9+i*.01,.18+i*.04));
      for(let i=0;i<4;i++){const t=MM(new MX.ConeGeometry(.05,.22,6),m,(i-1.5)*.03,.55,-.28);t.rotation.x=-.9-i*.15;g.add(t)}
      for(const sx of[-1,1]){g.add(MM(varTube([[sx*.08,.25,0],[sx*.08,.12,.02],[sx*.08,.01,.02]],.018,4,5),mat('plain',0xffb000)));const w=MM(lathe([[0,-.15],[.08,-.05],[.06,.1],[0,.15]],10),m,sx*.22,.45,0);w.scale.z=1.4;w.rotation.x=Math.PI/2;g.add(w)}
      eyePair(g,new MX.MeshBasicMaterial({color:0x111111}),.83,.3,.07,.02)}
    else{const hm=k==='sheep'?mat('skin',0x2a2a2a):null;const q=quadBody(g,{...conf,col,headM:hm,hoof:k==='pig'?0xd07a8a:0x2a2420});
      if(k==='sheep'){const wool=mat('fur',0xffffff,{rep:[2,2]});for(let i=0;i<16;i++){const w=MM(new MX.IcosahedronGeometry(.17+Math.random()*.06,1),wool,(Math.random()-.5)*.6,conf.leg+.4+Math.random()*.4,(Math.random()-.5)*.9);g.add(w)}}
      if(k==='pig'){g.add(MM(new MX.CylinderGeometry(.11,.12,.08,14),mat('skin',0xe0708a),0,q.hy-.05,q.hz+.22).rotateX(Math.PI/2));g.add(MM(varTube([[0,conf.leg+.4,-.48],[.08,conf.leg+.5,-.55],[0,conf.leg+.55,-.6]],.025,8,5),q.m))}
      if(k==='cow'){const sp=mat('plain',0x2a2420);for(let i=0;i<5;i++){const p2=MM(new MX.CircleGeometry(.14+Math.random()*.08,10),sp,(Math.random()<.5?-1:1)*.505,conf.leg+.4+Math.random()*.3,(Math.random()-.5)*1);p2.rotation.y=p2.position.x>0?Math.PI/2:-Math.PI/2;g.add(p2)}}
      if(k==='bull'||k==='cow')for(const sx of[-1,1])g.add(MM(varTube([[sx*.15,q.hy+.2,q.hz-.05],[sx*.35,q.hy+.28,q.hz],[sx*.42,q.hy+.45,q.hz+.1]],t=>.05*(1-t)+.008,8,6),mat('plain',0xf0e6d2)));
      if(k==='wolf'){for(const sx of[-1,1])g.add(MM(new MX.ConeGeometry(.07,.18,6),q.m,sx*.1,q.hy+.18,q.hz-.05));g.add(MM(varTube([[0,conf.leg+.3,-.55],[0,conf.leg+.15,-.8],[0,conf.leg-.05,-.95]],t=>.09*(1-Math.abs(t-.5)),10,8),q.m));
        g.add(MM(varTube([[0,q.hy-.05,q.hz+.05],[0,q.hy-.08,q.hz+.32]],t=>.11-.05*t,6,8),q.m))}
      if(k!=='wolf'&&k!=='pig')g.add(MM(varTube([[0,conf.leg+.6,-conf.L*.5],[0,conf.leg+.3,-conf.L*.56],[0,conf.leg,-conf.L*.55]],.03,6,4),q.m))}}
  return g;
}
// ---------- buildings ----------
function buildStructure(k,r){
  const g=new MX.Group();
  if(k==='wall'){for(let i=0;i<4;i++){const rk=makeRock(i,.62-i*.08);rk.position.set((Math.random()-.5)*.2,.4+i*.55,(Math.random()-.5)*.2);rk.rotation.y=i;g.add(rk)}g.add(MM(leafBlobGeo(2,.5),mat('moss',0xffffff,{vc:true}),0,2.25,0));g.children[g.children.length-1].scale.y=.35}
  if(k==='hedge'){const ring=new MX.Mesh(new MX.RingGeometry(r-.3,r,48),new MX.MeshBasicMaterial({color:0x5f9a5c,transparent:true,opacity:.45,side:MX.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;g.add(ring);
    const lm=mat('leaf',0xffffff,{vc:true}),th=mat('wood',0x5a4a2a);for(let i=0;i<16;i++){const a=i/16*6.283,b=MM(leafBlobGeo(i%4,.4),lm,Math.cos(a)*(r-.2),.3,Math.sin(a)*(r-.2));b.scale.set(1,.8+Math.random()*.4,1);g.add(b);
      g.add(MM(varTube([[Math.cos(a)*(r-.2),.4,Math.sin(a)*(r-.2)],[Math.cos(a+.1)*(r-.1),.85,Math.sin(a+.1)*(r-.1)],[Math.cos(a+.15)*r,1.1,Math.sin(a+.15)*r]],t=>.04*(1-t)+.003,6,4),th))}}
  if(k==='tower'){const sg=lathe([[.85,0],[.82,.3],[.7,2.8],[.78,3],[.78,3.25],[0,3.25]],20);g.add(MM(sg,mat('stone',0xa0a4a6,{rep:[5,4]})));
    for(let i=0;i<8;i++){const a=i/8*6.283;g.add(MM(new MX.BoxGeometry(.25,.3,.2),mat('stone',0x9a9ea0),Math.cos(a)*.72,3.4,Math.sin(a)*.72))}
    const rf=MM(new MX.ConeGeometry(1.05,1.4,12,3),mat('shingle',0xa05a3a,{rep:[4,2]}),0,4.25,0);g.add(rf);
    const win=new MX.MeshBasicMaterial({color:0xffd27a});for(let i=0;i<3;i++){const a=i/3*6.283;const w=new MX.Mesh(new MX.PlaneGeometry(.22,.36),win);w.position.set(Math.cos(a)*.75,2.2,Math.sin(a)*.75);w.lookAt(Math.cos(a)*3,2.2,Math.sin(a)*3);g.add(w)}
    g.add(MM(new MX.CylinderGeometry(.015,.015,.8,4),mat('wood',0x6a4a30),0,5.2,0));const fl=MM(new MX.PlaneGeometry(.4,.25),mat('cloth',0x7d5cff,{side:MX.DoubleSide}),.2,5.45,0);g.add(fl)}
  if(k==='totem'){g.add(MM(lathe([[.38,0],[.4,.2],[.3,.3],[.34,.8],[.26,.9],[.32,1.4],[.24,1.5],[.3,2.1],[.1,2.25],[0,2.3]],16),mat('wood',0x7a5a3a,{rep:[2,3]})));
    const gl=new MX.MeshBasicMaterial({color:0x7dffb0});for(const y of[.55,1.15,1.8])for(const sx of[-1,1]){const e=new MX.Mesh(new MX.SphereGeometry(.05,8,6),gl);e.position.set(sx*.1,y,.31);g.add(e)}
    const gem=new MX.Mesh(new MX.OctahedronGeometry(.3,0),mat('crystal',0x7dffb0));gem.position.y=2.65;g.add(gem);
    const ring=new MX.Mesh(new MX.RingGeometry(5.7,6,48),new MX.MeshBasicMaterial({color:0x7dffb0,transparent:true,opacity:.3,side:MX.DoubleSide,depthWrite:false}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;g.add(ring)}
  return g;
}
// ---------- the spellbook you carry ----------
// one painted spread shared by every copy of the book; redrawn when you cast
const SBOOK={canvas:null,tex:null,key:'',sp:null,reveal:1,leafTex:null,last:-1};
function sbookTex(){if(SBOOK.tex!==null)return SBOOK.tex;const c=document.createElement('canvas');c.width=1024;c.height=704;const x=c.getContext&&c.getContext('2d');if(!x){SBOOK.tex=undefined;return null}SBOOK.canvas=c;SBOOK.tex=new MX.CanvasTexture(c);SBOOK.tex.anisotropy=4;drawPages(null,1);return SBOOK.tex}
function parchment(x,ox,W,H,left){const gr=x.createLinearGradient(ox,0,ox+W,0);if(left){gr.addColorStop(0,'#d9c296');gr.addColorStop(.85,'#f1e3c0');gr.addColorStop(1,'#c4a878')}else{gr.addColorStop(0,'#c4a878');gr.addColorStop(.15,'#f1e3c0');gr.addColorStop(1,'#d9c296')}x.fillStyle=gr;x.fillRect(ox,0,W,H)}
function leafTexture(){if(SBOOK.leafTex!==null&&SBOOK.leafTex!==undefined)return SBOOK.leafTex;const c=document.createElement('canvas');c.width=256;c.height=352;const x=c.getContext&&c.getContext('2d');if(!x){SBOOK.leafTex=null;return null}
  parchment(x,0,256,352,false);x.strokeStyle='rgba(110,70,30,.25)';x.lineWidth=2;for(let i=0;i<14;i++){const y=50+i*20;x.beginPath();x.moveTo(30,y);x.lineTo(30+120+((i*37)%90),y);x.stroke()}
  x.strokeStyle='rgba(110,70,30,.4)';x.strokeRect(14,14,228,324);SBOOK.leafTex=new MX.CanvasTexture(c);return SBOOK.leafTex}
function drawPages(sp,reveal){
  const c=SBOOK.canvas;if(!c)return;const x=c.getContext('2d'),W=c.width,H=c.height;
  parchment(x,0,W/2,H,true);parchment(x,W/2,W/2,H,false);
  const R=mrand(7);x.fillStyle='rgba(120,90,40,.06)';for(let i=0;i<260;i++){x.beginPath();x.arc(R()*W,R()*H,2+R()*14,0,6.283);x.fill()}
  x.strokeStyle='rgba(110,70,30,.55)';x.lineWidth=3;x.strokeRect(30,30,W/2-60,H-60);x.strokeRect(W/2+30,30,W/2-60,H-60);
  x.fillStyle='#3a2410';x.textAlign='center';
  if(!sp){x.font='italic 44px Georgia,serif';x.fillText('Spellwright’s',W/4,H/2-20);x.fillText('Grimoire',W/4,H/2+40);x.font='italic 26px Georgia,serif';x.fillStyle='#6a4a24';x.fillText('Cast a spell to open it',W*.75,H/2);SBOOK.tex&&(SBOOK.tex.needsUpdate=true);return}
  const fit=(t,max,size)=>{let s=size;x.font=`bold ${s}px Georgia,serif`;while(x.measureText(t).width>max&&s>24){s-=2;x.font=`bold ${s}px Georgia,serif`}};
  fit(sp.name,W/2-110,54);x.fillText(sp.name,W/4,100);
  x.strokeStyle='#7a4a1c';x.lineWidth=2;x.beginPath();x.moveTo(90,126);x.lineTo(W/2-90,126);x.stroke();
  let G=null;try{G=typeof drawSpellGlyph==='function'?drawSpellGlyph(x,W/4,H/2+40,180,sp,reveal):null}catch(e){}
  if(G){x.globalAlpha=Math.min(1,Math.max(0,reveal*1.4-.4));x.font='22px Georgia,serif';x.fillStyle='#6a4a24';x.fillText('Glyph '+G.code,W/4,H-58);x.globalAlpha=1}
  let cost=null;try{cost=spellCost(sp)}catch(e){}
  x.textAlign='left';x.font='bold 40px Georgia,serif';x.fillStyle='#3a2410';x.fillText((cost?cost.total:'?')+' mana',W/2+80,110);
  x.font='26px Georgia,serif';x.fillStyle='#6a4a24';x.fillText('Cast with '+(sp.key&&typeof keyName==='function'?keyName(sp.key):'no key yet'),W/2+80,152);
  x.strokeStyle='rgba(110,70,30,.5)';x.beginPath();x.moveTo(W/2+80,176);x.lineTo(W-80,176);x.stroke();
  const lines=cost?cost.lines.slice(0,9):[];x.font='25px Georgia,serif';let y=220;
  for(const l of lines){const t='· '+String(l[1]),ind=Math.min(4,l[0])*22;let s=t;while(x.measureText(s).width>W/2-170-ind&&s.length>4)s=s.slice(0,-2);if(s!==t)s+='…';x.fillStyle='#3a2410';x.fillText(s,W/2+80+ind,y);y+=42}
  if(cost&&cost.lines.length>9){x.fillStyle='#8a6a40';x.fillText('…and more',W/2+80,y)}
  if(G){x.font='italic 20px Georgia,serif';x.fillStyle='#8a6a40';x.fillText(`Drawn from ${G.nodes.length} block${G.nodes.length===1?'':'s'}. Change any block or number`,W/2+80,H-82);x.fillText('and this glyph changes with it.',W/2+80,H-56)}
  SBOOK.tex.needsUpdate=true;
}
function makeSpellbook(){
  const tex=sbookTex(),g=new MX.Group(),W=.16,H=.22,T=.035;
  const leather=mat('fur',0x5a2a3a,{rep:[1,1],rough:.7}),gold=mat('metal',0xe0a94a,{rough:.35}),edge=mat('plain',0xf1e3c0);
  const right=new MX.Group();g.add(right);
  right.add(MM(new MX.BoxGeometry(W,H,.006),leather,W/2,0,-T/2));right.add(MM(new MX.BoxGeometry(W-.008,H-.01,T*.8),edge,W/2-.002,0,-.0));
  const pageR=new MX.Mesh(new MX.PlaneGeometry(W-.01,H-.012),new MX.MeshStandardMaterial({map:tex||null,color:tex?0xffffff:0xf1e3c0,roughness:.9}));pageR.position.set(W/2,0,T*.41);right.add(pageR);
  g.add(MM(new MX.CylinderGeometry(T*.55,T*.55,H,10,1,true,Math.PI,Math.PI),leather,0,0,0));
  const hinge=new MX.Group();g.add(hinge);const cover=new MX.Group();cover.position.z=T*.5;hinge.add(cover);
  cover.add(MM(new MX.BoxGeometry(W,H,.006),leather,W/2,0,0));
  const emb=new MX.Group();emb.position.set(W/2,0,.004);cover.add(emb);
  emb.add(MM(new MX.TorusGeometry(.035,.004,6,24),gold));const star=MM(new MX.OctahedronGeometry(.022),mat('crystal',0x9b6bff));star.scale.z=.3;emb.add(star);
  for(const [cx,cy] of[[.008,H/2-.008],[W-.008,H/2-.008],[.008,-H/2+.008],[W-.008,-H/2+.008]])cover.add(MM(new MX.BoxGeometry(.02,.02,.008),gold,cx,cy,0));
  const pageL=new MX.Mesh(new MX.PlaneGeometry(W-.01,H-.012),new MX.MeshStandardMaterial({map:tex||null,color:tex?0xffffff:0xf1e3c0,roughness:.9}));pageL.rotation.y=Math.PI;pageL.position.set(W/2,0,-.004);cover.add(pageL);
  if(tex){const uvL=pageL.geometry.attributes.uv,uvR=pageR.geometry.attributes.uv;for(let i=0;i<uvL.count;i++){uvL.setX(i,uvL.getX(i)*.5);uvR.setX(i,.5+uvR.getX(i)*.5)}uvL.needsUpdate=uvR.needsUpdate=true}
  // loose leaves that riffle over when you cast; each one bends as it turns
  const lt=leafTexture(),leaves=[];
  for(let i=0;i<6;i++){const geo=new MX.PlaneGeometry(W-.012,H-.014,10,1);geo.translate((W-.012)/2,0,0);const base=Float32Array.from(geo.attributes.position.array);
    const m=new MX.Mesh(geo,new MX.MeshStandardMaterial({map:lt,color:lt?0xffffff:0xf1e3c0,roughness:.9,side:MX.DoubleSide}));m.position.set(.006,0,T*.43+i*.0006);m.visible=false;g.add(m);leaves.push({m,base,t:-1,delay:0})}
  const bk={g,hinge,leaves,open:0,target:0,hold:0,busy:0};g.userData.book=bk;return bk;
}
// bend one leaf: f goes 0 to 1 as it turns from the right page to the left
function bendLeaf(L,f){const p=L.m.geometry.attributes.position,b=L.base,W=.148,curl=Math.sin(f*Math.PI)*.9;
  for(let i=0;i<p.count;i++){const x=b[i*3],u=x/W,th=f*Math.PI-curl*u*(1-u)*1.2-curl*u*.35;p.setXYZ(i,Math.cos(th)*x,b[i*3+1],Math.sin(th)*x)}p.needsUpdate=true;L.m.geometry.computeVertexNormals()}
// open the book and riffle to a spell's page; more pages turn the further away the spell is
function bookShowSpell(books,sp,idx){if(!SBOOK.canvas)sbookTex();const k=sp?typeof spellCanon==='function'?spellCanon(sp)+'|'+sp.name+'|'+sp.key:sp.name:'';
  const same=k===SBOOK.key&&books.some(b=>b&&b.open>.6);
  if(same){for(const b of books)if(b){b.target=1;b.hold=2.8}return}
  const n=Math.max(2,Math.min(6,SBOOK.last<0?3:Math.abs((idx??0)-SBOOK.last)+1));SBOOK.last=idx??0;SBOOK.key=k;
  const wasOpen=books.some(b=>b&&b.open>.5),start=wasOpen?0:.22;
  for(const b of books)if(b){b.target=1;b.hold=3.2;b.leaves.forEach((L,i)=>{L.t=i<n?0:-1;L.delay=start+i*.08;L.m.visible=false});b.busy=start+(n-1)*.08+.42}
  SBOOK.pending=sp;SBOOK.at=start+(n-1)*.08+.21;SBOOK.reveal=0;
}
// runs once a frame: swaps in the new page when the last leaf lands, then inks the glyph in
function sbookAnimate(dt){if(!SBOOK.canvas)return;
  if(SBOOK.pending!==undefined){SBOOK.at-=dt;if(SBOOK.at<=0){SBOOK.sp=SBOOK.pending;SBOOK.pending=undefined;SBOOK.reveal=0;drawPages(SBOOK.sp,0)}return}
  if(SBOOK.reveal<1&&SBOOK.sp){SBOOK.reveal=Math.min(1,SBOOK.reveal+dt/.9);SBOOK.acc=(SBOOK.acc||0)+dt;if(SBOOK.acc>.033||SBOOK.reveal>=1){SBOOK.acc=0;drawPages(SBOOK.sp,SBOOK.reveal)}}}
function bookTick(b,dt){if(!b)return;if(b.hold>0){b.hold-=dt;if(b.hold<=0)b.target=0}
  b.open+=(b.target-b.open)*Math.min(1,dt*9);b.hinge.rotation.y=-b.open*Math.PI*.96;
  for(const L of b.leaves){if(L.t<0)continue;if(L.delay>0){L.delay-=dt;continue}L.m.visible=true;L.t+=dt/.42;if(L.t>=1){L.t=-1;L.m.visible=false;continue}bendLeaf(L,L.t*L.t*(3-2*L.t))}}
// ---------- speed: join meshes that share a material into one ----------
function mergeGroup(root,opts){
  opts=opts||{};root.updateMatrixWorld(true);const inv=new MX.Matrix4().copy(root.matrixWorld).invert(),by=new Map(),others=[];
  root.traverse(o=>{if(o===root)return;if(o.isMesh&&!o.isInstancedMesh&&o.geometry&&!Array.isArray(o.material)){let L=by.get(o.material);if(!L)by.set(o.material,L=[]);L.push(o)}else if(o.isLight||o.isPoints)others.push(o)});
  const out=new MX.Group(),m4=new MX.Matrix4();
  for(const [m,list] of by){
    const parts=list.map(o=>{let g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();m4.multiplyMatrices(inv,o.matrixWorld);g.applyMatrix4(m4);if(m4.determinant()<0){const p=g.attributes.position;for(let i=0;i<p.count;i+=3){for(const a of Object.values(g.attributes)){const s=a.itemSize;for(let k=0;k<s;k++){const t=a.array[(i+1)*s+k];a.array[(i+1)*s+k]=a.array[(i+2)*s+k];a.array[(i+2)*s+k]=t}}}}return g});
    const n=parts.reduce((a,g)=>a+g.attributes.position.count,0),P=new Float32Array(n*3),N=new Float32Array(n*3),U=new Float32Array(n*2),C=m.vertexColors?new Float32Array(n*3):null;let off=0;
    for(const g of parts){const c=g.attributes.position.count;P.set(g.attributes.position.array,off*3);if(g.attributes.normal)N.set(g.attributes.normal.array,off*3);if(g.attributes.uv)U.set(g.attributes.uv.array,off*2);
      if(C){if(g.attributes.color)C.set(g.attributes.color.array,off*3);else C.fill(1,off*3,(off+c)*3)}off+=c;g.dispose()}
    const g=new MX.BufferGeometry();g.setAttribute('position',new MX.BufferAttribute(P,3));g.setAttribute('normal',new MX.BufferAttribute(N,3));g.setAttribute('uv',new MX.BufferAttribute(U,2));if(C)g.setAttribute('color',new MX.BufferAttribute(C,3));
    const mesh=new MX.Mesh(g,m);mesh.castShadow=opts.shadow!==false&&!m.transparent;mesh.receiveShadow=true;out.add(mesh)}
  for(const o of others){const w=new MX.Vector3();o.getWorldPosition(w);o.parent.remove(o);o.position.copy(w.applyMatrix4(inv));out.add(o)}
  return out;
}
