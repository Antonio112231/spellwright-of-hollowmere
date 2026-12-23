// Spellwright of Hollowmere: sculpted land. A 65 x 65 grid of heights and ground paint covers the island.
const TN=65;let TSPAN=42,TCELL=2*TSPAN/(TN-1); // grid from -TSPAN to TSPAN metres; 42 for normal maps, wider for big arenas
const TPAINT=[{n:'Grass',c:null},{n:'Stone',c:0x7c7a74},{n:'Sand',c:0xcbb27e},{n:'Snow',c:0xf2f6fa},{n:'Dirt path',c:0x7a5e3c},{n:'Moss',c:0x3d6a2a},{n:'Ash',c:0x3a3230},{n:'Lava',c:0xff5a10}];
const TMAXH=12,TMINH=-4;
function blankTerrain(){return{h:new Float32Array(TN*TN),p:new Uint8Array(TN*TN)}}
// the terrain that the world and the rules read right now
let TER=blankTerrain();
const tIdx=(i,j)=>j*TN+i;
function terrainFade(x,z){const d=Math.hypot(x,z);return d<AR-4?1:d>AR-.8?0:1-(d-(AR-4))/3.2}
function rawH(x,z){
  const fx=(x+TSPAN)/TCELL,fz=(z+TSPAN)/TCELL;if(fx<0||fz<0||fx>TN-1||fz>TN-1)return 0;
  const i=Math.min(TN-2,Math.floor(fx)),j=Math.min(TN-2,Math.floor(fz)),u=fx-i,v=fz-j,H=TER.h;
  return H[tIdx(i,j)]*(1-u)*(1-v)+H[tIdx(i+1,j)]*u*(1-v)+H[tIdx(i,j+1)]*(1-u)*v+H[tIdx(i+1,j+1)]*u*v;
}
// height of the ground at a spot, in metres (0 is the old flat island)
function groundY(x,z){return rawH(x,z)*terrainFade(x,z)}
function paintAt(x,z){const i=Math.round((x+TSPAN)/TCELL),j=Math.round((z+TSPAN)/TCELL);if(i<0||j<0||i>=TN||j>=TN)return 0;return TER.p[tIdx(i,j)]}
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
function setArenaSize(r){AR=Math.max(30,Math.min(60,+r||36));TSPAN=AR+6;TCELL=2*TSPAN/(TN-1)}
function useTerrain(map){setArenaSize(map&&map.r);TER=decodeTerrain(map&&map.ter)}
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
