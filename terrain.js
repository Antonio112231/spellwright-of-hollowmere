// Spellwright of Hollowmere: sculpted land. A 65 x 65 grid of heights and ground paint covers the island.
const TN=65;let TSPAN=42,TCELL=2*TSPAN/(TN-1); // grid from -TSPAN to TSPAN metres; 42 for normal maps, wider for big arenas
const TPAINT=[{n:'Grass',c:null},{n:'Stone',c:0x7c7a74},{n:'Sand',c:0xcbb27e},{n:'Snow',c:0xf2f6fa},{n:'Dirt path',c:0x7a5e3c},{n:'Moss',c:0x3d6a2a},{n:'Ash',c:0x3a3230},{n:'Lava',c:0xff5a10}];
const TMAXH=12,TMINH=-4;
function blankTerrain(){return{h:new Float32Array(TN*TN),p:new Uint8Array(TN*TN)}}
// the terrain that the world and the rules read right now
let TER=blankTerrain();
const tIdx=(i,j)=>j*TN+i;
function terrainFade(x,z){if(TER.land)return 1;const d=Math.hypot(x,z);return d<AR-4?1:d>AR-.8?0:1-(d-(AR-4))/3.2}
function rawH(x,z){
  const n=TER.n||TN,sp=TER.span||TSPAN,c=TER.cell||TCELL;let fx=(x+sp)/c,fz=(z+sp)/c;
  if(fx<0||fz<0||fx>n-1||fz>n-1){if(!TER.land)return 0;fx=Math.max(0,Math.min(n-1,fx));fz=Math.max(0,Math.min(n-1,fz))}
  const i=Math.min(n-2,Math.floor(fx)),j=Math.min(n-2,Math.floor(fz)),u=fx-i,v=fz-j,H=TER.h,k=j*n+i;
  return H[k]*(1-u)*(1-v)+H[k+1]*u*(1-v)+H[k+n]*(1-u)*v+H[k+n+1]*u*v;
}
// height of the ground at a spot, in metres (0 is the old flat island)
function groundY(x,z){return rawH(x,z)*terrainFade(x,z)}
function paintAt(x,z){const n=TER.n||TN,sp=TER.span||TSPAN,c=TER.cell||TCELL,i=Math.round((x+sp)/c),j=Math.round((z+sp)/c);if(i<0||j<0||i>=n||j>=n)return 0;return TER.p[j*n+i]}
const WATER_Y=-.35;
function inWater(x,z){return groundY(x,z)<WATER_Y-.15}
// ---------- saving: heights in tenths of a metre, run-length coded ----------
function rle(bytes){const out=[];for(let i=0;i<bytes.length;){let v=bytes[i],n=1;while(i+n<bytes.length&&bytes[i+n]===v&&n<255)n++;out.push(n,v);i+=n}return out}
function unrle(arr,len){const out=new Uint8Array(len);let k=0;for(let i=0;i+1<arr.length&&k<len;i+=2){const n=arr[i],v=arr[i+1];for(let j=0;j<n&&k<len;j++)out[k++]=v}return out}
const b64=a=>{let s='';for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode.apply(null,a.slice(i,i+8192));return btoa(s)};
const unb64=s=>{const t=atob(s),a=new Uint8Array(t.length);for(let i=0;i<t.length;i++)a[i]=t.charCodeAt(i);return a};
function encodeTerrain(T){
  let any=false;const hb=new Uint8Array(TN*TN);for(let k=0;k<hb.length;k++){const v=Math.round(Math.max(TMINH,Math.min(TMAXH,T.h[k]))*10);hb[k]=(v+40)&255;if(v)any=true}
  for(let k=0;k<T.p.length;k++)if(T.p[k])any=true;
  if(!any)return null;return{v:1,h:b64(new Uint8Array(rle(hb))),p:b64(new Uint8Array(rle(T.p)))};
}
function decodeTerrain(o){
  const T=blankTerrain();if(!o||typeof o!=='object')return T;
  try{const hb=unrle(unb64(String(o.h||'')),TN*TN);for(let k=0;k<hb.length;k++)T.h[k]=Math.max(TMINH,Math.min(TMAXH,(hb[k]-40)/10));
    const pb=unrle(unb64(String(o.p||'')),TN*TN);for(let k=0;k<pb.length;k++)T.p[k]=pb[k]<TPAINT.length?pb[k]:0}catch(e){}
  return T;
}
function sanitizeTer(o){if(!o||typeof o!=='object'||typeof o.h!=='string'||o.h.length>40000||(o.p&&(typeof o.p!=='string'||o.p.length>40000)))return null;return encodeTerrain(decodeTerrain(o))}
function setArenaSize(r){AR=Math.max(30,Math.min(90,+r||36));TSPAN=Math.min(66,AR+6);TCELL=2*TSPAN/(TN-1)}
function useTerrain(map){setArenaSize(map&&map.r);TER=map&&map.gen?genTerrain(map):decodeTerrain(map&&map.ter)}
// ---------- land that goes on past the arena: the built-in arenas make theirs from a recipe, at finer detail ----------
const GEN_CACHE={};
function genTerrain(map){const key=map.name+'|'+map.r;if(GEN_CACHE[key])return GEN_CACHE[key];
  const n=209,span=map.r+58,cell=2*span/(n-1),T={h:new Float32Array(n*n),p:new Uint8Array(n*n),n,span,cell,land:true};
  const D=map.gen.dist?map.gen.dist(n,span,cell):null;
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,o=map.gen(-span+i*cell,-span+j*cell,D?D[k]:1e9);T.h[k]=o.h||0;T.p[k]=o.p||0}
  return GEN_CACHE[key]=T}
// smooth random hills: the same numbers every time, so every player gets the same land
function vhash(i,j,s){let h=(i*374761393+j*668265263+s*2147483647)|0;h=(h^(h>>>13))*1274126177|0;return((h^(h>>>16))>>>0)/4294967295}
function vnoise(x,z,s){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,a=u*u*(3-2*u),b=v*v*(3-2*v);
  return(vhash(i,j,s)*(1-a)+vhash(i+1,j,s)*a)*(1-b)+(vhash(i,j+1,s)*(1-a)+vhash(i+1,j+1,s)*a)*b}
function fbm(x,z,s){return vnoise(x/34,z/34,s)*1+vnoise(x/14,z/14,s+7)*.45+vnoise(x/5.5,z/5.5,s+13)*.14}
function onLava(x,z){return paintAt(x,z)===7&&terrainFade(x,z)>.5}
// ---------- sculpting brushes (map maker) ----------
function brush(T,x,z,r,kind,amt,paint){
  const i0=Math.max(0,Math.floor((x-r+TSPAN)/TCELL)),i1=Math.min(TN-1,Math.ceil((x+r+TSPAN)/TCELL)),j0=Math.max(0,Math.floor((z-r+TSPAN)/TCELL)),j1=Math.min(TN-1,Math.ceil((z+r+TSPAN)/TCELL));
  let avg=0,cnt=0;if(kind==='smooth'||kind==='flatten'){for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const wx=-TSPAN+i*TCELL,wz=-TSPAN+j*TCELL;if(Math.hypot(wx-x,wz-z)<=r){avg+=T.h[tIdx(i,j)];cnt++}}avg/=cnt||1}
  const target=kind==='flatten'?(T._flat??(T._flat=avg)):avg;
  for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){const wx=-TSPAN+i*TCELL,wz=-TSPAN+j*TCELL,d=Math.hypot(wx-x,wz-z);if(d>r)continue;
    const f=Math.cos(d/r*Math.PI/2)**2,k=tIdx(i,j);
    if(kind==='raise')T.h[k]=Math.min(TMAXH,T.h[k]+amt*f);
    else if(kind==='lower')T.h[k]=Math.max(TMINH,T.h[k]-amt*f);
    else if(kind==='smooth'||kind==='flatten')T.h[k]+=(target-T.h[k])*Math.min(1,f*amt*.6);
    else if(kind==='pond'){T.h[k]=Math.max(TMINH,Math.min(T.h[k],T.h[k]-amt*f*1.2));if(T.h[k]<-1.2*f)T.h[k]=Math.max(TMINH,T.h[k])}
    else if(kind==='hills'){const n=Math.sin(wx*.7+wz*.3)*Math.cos(wz*.6-wx*.2);T.h[k]=Math.max(TMINH,Math.min(TMAXH,T.h[k]+amt*f*(.4+n*.6)))}
    else if(kind==='paint'&&f>.15)T.p[k]=paint;
  }
}
// ready-made land shapes for the built-in arenas
function shapeTerrain(fn,span){const S0=TSPAN,C0=TCELL;TSPAN=span||42;TCELL=2*TSPAN/(TN-1);const T=blankTerrain();for(let j=0;j<TN;j++)for(let i=0;i<TN;i++){const x=-TSPAN+i*TCELL,z=-TSPAN+j*TCELL,o=fn(x,z);T.h[tIdx(i,j)]=Math.max(TMINH,Math.min(TMAXH,o.h||0));T.p[tIdx(i,j)]=o.p||0}TSPAN=S0;TCELL=C0;return encodeTerrain(T)}
