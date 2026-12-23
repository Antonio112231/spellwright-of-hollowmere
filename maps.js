// Spellwright of Hollowmere: map themes, the campaign, and saved custom maps.
const THEMES={
 marsh:{n:'Moonlit marsh',sky:['#0b1430','#24365e','#4f5f86','#c98a6b','#2a3a4a','#14222a'],bg:0x1b2a44,fog:0x2a3a55,fogD:.014,hemi:[0x9fb8ff,0x2a3b22,.7],sun:[0xd6e2ff,1.1],rim:[0xffa36b,.45],
  ground:[0x2f6230,0x234a26,0x2f5a34],path:0x8a7550,sand:0xb9a77a,grass:[.24,.32,.45,.28],water:0x1d4f58,exp:.95,stars:1,leaf:'green'},
 dawn:{n:'Golden dawn',sky:['#36578f','#7aa0d0','#c9d6e6','#ffd29a','#a7b6bf','#5f6e73'],bg:0x9fb8d8,fog:0xc7cfd6,fogD:.010,hemi:[0xe6eeff,0x4a5a30,.95],sun:[0xffe4bf,1.55],rim:[0xff9a5a,.5],
  ground:[0x4f7f34,0x3d6a2a,0x33592a],path:0xa08660,sand:0xd2c08e,grass:[.2,.28,.5,.38],water:0x3a7f8a,exp:.9,stars:0,leaf:'green'},
 autumn:{n:'Amber woods',sky:['#2b2440','#6a4a6a','#c07a5a','#f0a860','#7a5a48','#3a2a24'],bg:0x6a4a5a,fog:0x8a6a5a,fogD:.013,hemi:[0xffd6b0,0x4a3020,.85],sun:[0xffc690,1.25],rim:[0xff7a3a,.6],
  ground:[0x7a6a2a,0x5f4f22,0x6a4a24],path:0x8a6a40,sand:0xc0a070,grass:[.09,.14,.5,.36],water:0x3a4a3a,exp:.95,stars:0,leaf:'autumn'},
 frost:{n:'Frostfen',sky:['#1a2a48','#3e5a84','#9ab4d0','#e0ecf6','#a0b0c0','#4a5a6a'],bg:0x7a90b0,fog:0xb8c8d8,fogD:.016,hemi:[0xe0ecff,0x6a7a8a,.95],sun:[0xeef4ff,1.2],rim:[0x9ac8ff,.4],
  ground:[0xdfe8ee,0xc8d6e0,0xb0c4d0],path:0x9aa6b0,sand:0xe8eef2,grass:[.5,.56,.15,.75],water:0x9fc8dc,exp:.85,stars:1,leaf:'frost'},
 ember:{n:'Ember bog',sky:['#1a0808','#3a1010','#6a2010','#d0501a','#4a1a10','#1a0a08'],bg:0x2a1010,fog:0x4a1a12,fogD:.018,hemi:[0xffb08a,0x2a1008,.65],sun:[0xff9a6a,.9],rim:[0xff4a1a,.8],
  ground:[0x3a2a22,0x2a1e18,0x4a2a1a],path:0x6a3a1a,sand:0x5a3a2a,grass:[.03,.07,.4,.22],water:0x8a2a08,exp:1,stars:1,leaf:'ember'},
};
const PROPS={pine:{n:'Pine tree',r:.7},oak:{n:'Round tree',r:.9},rock:{n:'Mossy rock',r:.9},stone:{n:'Standing stone',r:.6},wall:{n:'Stone wall',r:0},crystal:{n:'Glow crystal',r:.6},mush:{n:'Mushrooms',r:0},lantern:{n:'Lantern post',r:.2},bush:{n:'Bush',r:0}};
const MONKINDS=['grub','thorn','wisp','brute','elder'];
const CLASSIC_WAVES=[
 {name:'The bog wakes',list:[['grub',5]]},
 {name:'Thorns in the reeds',list:[['grub',3],['thorn',6]]},
 {name:'Lanterns of gloom',list:[['wisp',4],['brute',2],['thorn',4]]},
 {name:'The Elder stirs',list:[['elder',1],['thorn',4],['wisp',2]]},
];
const AR0=36;
const RULES0={mana:100,regen:10,hp:100};
// a small seeded random, so built-in maps look the same every time
function seeded(s){return()=>(s=(s*16807)%2147483647)/2147483647}
function ringProps(t,n,r,o,s){const L=[];for(let i=0;i<n;i++){const a=i/n*6.283+(o||0);L.push({t,x:Math.cos(a)*r,z:Math.sin(a)*r,s:s||1,r:-a})}return L}
function scatter(t,n,rmin,rmax,seed,smin,smax){const R=seeded(seed),L=[];for(let i=0;i<n;i++){const a=R()*6.283,d=rmin+R()*(rmax-rmin);L.push({t,x:Math.cos(a)*d,z:Math.sin(a)*d,s:(smin||1)+R()*((smax||1)-(smin||1)),r:R()*6.283})}return L}
function hollowmereProps(){return[...ringProps('stone',6,7.5,.3),...scatter('rock',22,9,AR0-3,11,.5,1.8),...scatter('mush',34,8,AR0-2,23,1,1),...ringProps('lantern',8,AR0-2.5,.2)]}
const R1=x=>Math.round(x*10)/10;
function mapOf(o){return sanitizeMap(Object.assign({name:'Map',theme:'marsh',props:[],spawns:[],start:{x:0,z:0},waves:CLASSIC_WAVES,rules:RULES0},o))}
const HOLLOWMERE=()=>mapOf({name:'Hollowmere',theme:'marsh',props:hollowmereProps()});
const CAMPAIGN=[
 {id:'c1',name:'First Light',intro:'Dawn on the island. A few mudgrubs crawl out of the reeds. Cast your first spells and keep them off you.',
  map:()=>mapOf({name:'First Light',theme:'dawn',props:[...ringProps('stone',6,7.5,.3),...scatter('rock',10,10,AR0-4,5,.6,1.4),...scatter('pine',8,14,AR0-4,7,.9,1.3),...scatter('bush',20,6,AR0-2,9)],waves:[{name:'Mud in the reeds',list:[['grub',3]]},{name:'More of them',list:[['grub',5]]}],rules:{mana:100,regen:12,hp:120}})},
 {id:'c2',name:'Reedwater Crossing',intro:'Old walls split the crossing into lanes. Thornlings are fast, so slow them before they reach you.',
  map:()=>mapOf({name:'Reedwater Crossing',theme:'marsh',props:[{t:'wall',x:-8,z:-6,s:1.4,r:0},{t:'wall',x:8,z:-6,s:1.4,r:0},{t:'wall',x:-8,z:6,s:1.4,r:0},{t:'wall',x:8,z:6,s:1.4,r:0},{t:'wall',x:0,z:-14,s:1.6,r:Math.PI/2},{t:'wall',x:0,z:14,s:1.6,r:Math.PI/2},...scatter('rock',12,12,AR0-3,13,.6,1.5),...scatter('mush',20,6,AR0-2,17),...ringProps('lantern',6,AR0-2.5)],
   spawns:[{x:-AR0+2,z:0},{x:AR0-2,z:0}],waves:[{name:'Grubs from both sides',list:[['grub',6]]},{name:'Thorns in the reeds',list:[['thorn',6],['grub',2]]},{name:'The crossing fills',list:[['thorn',8],['grub',4]]}]})},
 {id:'c3',name:'The Lantern Path',intro:'Gloomwisps throw cursed light from far away. Find a way to hit back at range, or hide behind the stones.',
  map:()=>mapOf({name:'The Lantern Path',theme:'marsh',props:[...ringProps('lantern',14,12,0),...ringProps('stone',8,6,.2,1.1),...scatter('rock',14,15,AR0-3,19,.8,1.8),...scatter('crystal',5,16,AR0-4,29)],waves:[{name:'Lights in the fog',list:[['wisp',3]]},{name:'Wisps and thorns',list:[['wisp',4],['thorn',4]]},{name:'A brute follows the light',list:[['wisp',3],['brute',1],['grub',4]]}]})},
 {id:'c4',name:'Amber Hollow',intro:'The trees here are thick. Bogbark brutes hit hard but move slowly, so keep your distance.',
  map:()=>mapOf({name:'Amber Hollow',theme:'autumn',props:[...scatter('oak',16,9,AR0-3,31,.9,1.4),...scatter('pine',8,12,AR0-3,37),...scatter('rock',10,6,AR0-3,41,.6,1.3),...scatter('mush',26,5,AR0-2,43),...scatter('bush',24,5,AR0-2,47)],waves:[{name:'Falling leaves',list:[['thorn',6],['grub',3]]},{name:'Bark and thorn',list:[['brute',2],['thorn',5]]},{name:'The hollow wakes',list:[['brute',3],['wisp',2],['thorn',4]]}],rules:{mana:120,regen:10,hp:100}})},
 {id:'c5',name:'Frostfen',intro:'The cold slows your mana. It refills at half speed here, so cheap spells matter.',
  map:()=>mapOf({name:'Frostfen',theme:'frost',props:[...scatter('pine',18,10,AR0-3,53,.9,1.5),...scatter('rock',16,6,AR0-3,59,.6,1.6),...scatter('crystal',8,8,AR0-4,61),...ringProps('stone',5,5,.5)],waves:[{name:'Frozen grubs',list:[['grub',6],['thorn',2]]},{name:'Ice thorns',list:[['thorn',8]]},{name:'Gloom on the ice',list:[['wisp',3],['brute',1],['thorn',4]]},{name:'Deep freeze',list:[['brute',2],['wisp',3],['grub',6]]}],rules:{mana:130,regen:5,hp:100}})},
 {id:'c6',name:'Ember Bog',intro:'The bog is burning, and the grubs come in swarms. Hit many at once.',
  map:()=>mapOf({name:'Ember Bog',theme:'ember',props:[...scatter('rock',24,7,AR0-3,67,.7,2),...scatter('crystal',6,10,AR0-4,71),...ringProps('stone',6,8,0)],waves:[{name:'Swarm',list:[['grub',12]]},{name:'Bigger swarm',list:[['grub',16],['thorn',4]]},{name:'Ash and bark',list:[['grub',10],['brute',3]]}],rules:{mana:140,regen:12,hp:100}})},
 {id:'c7',name:'Stone Circle',intro:'Three rings of stones turn the centre into a maze. Monsters come from four gates.',
  map:()=>mapOf({name:'Stone Circle',theme:'dawn',props:[...ringProps('stone',10,6,0),...ringProps('stone',14,12,.2,1.2),...ringProps('wall',6,19,.5,1.3),...scatter('rock',8,22,AR0-3,73),...scatter('bush',20,4,AR0-2,79)],spawns:[{x:0,z:-AR0+2},{x:0,z:AR0-2},{x:-AR0+2,z:0},{x:AR0-2,z:0}],
   waves:[{name:'Gates open',list:[['thorn',6],['grub',4]]},{name:'Lights in the ring',list:[['wisp',4],['thorn',4]]},{name:'Brutes at every gate',list:[['brute',4],['wisp',2]]},{name:'All at once',list:[['brute',2],['wisp',4],['thorn',6],['grub',4]]}]})},
 {id:'c8',name:'The Hollowbark Elder',intro:'The Elder rises from the heart of the bog. Everything you have learned comes down to this.',
  map:()=>mapOf({name:'The Hollowbark Elder',theme:'marsh',props:[...ringProps('stone',6,7.5,.3,1.2),...scatter('rock',18,10,AR0-3,83,.6,1.8),...scatter('oak',6,18,AR0-4,89),...scatter('mush',30,8,AR0-2,97),...ringProps('lantern',8,AR0-2.5,.2)],
   waves:[{name:'The bog stirs',list:[['grub',6],['thorn',6]]},{name:'Gloom gathers',list:[['wisp',4],['brute',2],['thorn',4]]},{name:'The Elder',list:[['elder',1],['thorn',4],['wisp',2]]}],rules:{mana:120,regen:10,hp:120}})},
];
const EXAMPLE_MAPS=()=>[
 mapOf({name:'Twin Lakes',theme:'dawn',props:[...ringProps('wall',4,10,Math.PI/4,1.3),...scatter('pine',14,14,AR0-3,101),...scatter('rock',10,4,AR0-3,103,.5,1.4),...scatter('bush',30,3,AR0-2,107)],spawns:[{x:AR0-2,z:AR0/2-6},{x:-AR0+2,z:-AR0/2+6}],waves:[{name:'Scouts',list:[['thorn',6]]},{name:'Raiders',list:[['grub',6],['wisp',2]]},{name:'Warband',list:[['brute',2],['thorn',6]]}]}),
 mapOf({name:'Crystal Garden',theme:'frost',props:[...scatter('crystal',16,6,AR0-4,109),...ringProps('stone',8,10,0),...scatter('rock',10,14,AR0-3,113)],waves:[{name:'Cold light',list:[['wisp',4]]},{name:'Shards',list:[['thorn',8],['wisp',2]]}],rules:{mana:150,regen:8,hp:100}}),
];
function sanitizeMap(x){
  if(!x||typeof x!=='object')return null;const num=(v,a,b,d)=>{v=+v;return isFinite(v)?Math.max(a,Math.min(b,v)):d};
  const RR=x.r?Math.max(30,Math.min(60,+x.r||36)):36,AR=RR;const m={v:1,name:String(x.name||'My map').replace(/[<>"'&]/g,'').trim().slice(0,32)||'My map',theme:Object.prototype.hasOwnProperty.call(THEMES,x.theme)?x.theme:'marsh',props:[],spawns:[],start:{x:0,z:0},waves:[],rules:{}};
  for(const p of(Array.isArray(x.props)?x.props:[]).slice(0,300)){if(!p||!Object.prototype.hasOwnProperty.call(PROPS,p.t))continue;const q={t:p.t,x:R1(num(p.x,-AR,AR,0)),z:R1(num(p.z,-AR,AR,0)),s:R1(num(p.s,.4,2.5,1)),r:Math.round(num(p.r,-7,7,0)*100)/100};const d=Math.hypot(q.x,q.z);if(d>AR-.5){q.x=R1(q.x*(AR-.5)/d);q.z=R1(q.z*(AR-.5)/d)}m.props.push(q)}
  for(const s of(Array.isArray(x.spawns)?x.spawns:[]).slice(0,8)){if(!s)continue;const q={x:R1(num(s.x,-AR,AR,0)),z:R1(num(s.z,-AR,AR,0))};const d=Math.hypot(q.x,q.z);if(d>AR-1){q.x=R1(q.x*(AR-1)/d);q.z=R1(q.z*(AR-1)/d)}m.spawns.push(q)}
  if(x.start){m.start={x:R1(num(x.start.x,-AR+2,AR-2,0)),z:R1(num(x.start.z,-AR+2,AR-2,0))}}
  m.start2=x.start2?{x:R1(num(x.start2.x,-AR+2,AR-2,0)),z:R1(num(x.start2.z,-AR+2,AR-2,0))}:{x:-m.start.x||18,z:-m.start.z};if(!x.start2&&!m.start.x&&!m.start.z)m.start2={x:18,z:0};
  if(x.arena)m.arena=true;if(RR!==36)m.r=RR;if(Array.isArray(x.solids)&&typeof sanitizeSolid==='function')m.solids=x.solids.slice(0,400).map(o=>sanitizeSolid(o,RR)).filter(Boolean);
  if(x.circle)m.circle={x:R1(num(x.circle.x,-RR,RR,0)),z:R1(num(x.circle.z,-RR,RR,0)),r:R1(num(x.circle.r,3,12,6))};if(x.ter){const t=sanitizeTer(x.ter);if(t)m.ter=t}
  for(const w of(Array.isArray(x.waves)?x.waves:[]).slice(0,10)){if(!w)continue;const list=[];let elders=0;
    for(const e of(Array.isArray(w.list)?w.list:[])){if(!Array.isArray(e)||!MONKINDS.includes(e[0]))continue;let n=Math.round(num(e[1],0,30,0));if(e[0]==='elder'){n=Math.min(n,3-elders);elders+=n}if(n>0)list.push([e[0],n])}
    if(list.length)m.waves.push({name:String(w.name||'Wave').replace(/[<>"'&]/g,'').slice(0,32)||'Wave',list})}
  if(!m.waves.length)m.waves.push({name:'Wave',list:[['grub',4]]});
  const r=x.rules||{};m.rules={mana:Math.round(num(r.mana,50,300,100)),regen:Math.round(num(r.regen,2,30,10)),hp:Math.round(num(r.hp,50,300,100))};
  return m;
}
// saved custom maps and campaign progress
const MAPSTORE='spellwright-maps',CAMPSTORE='spellwright-campaign';
function loadMaps(){try{const s=JSON.parse(localStorage.getItem(MAPSTORE));if(Array.isArray(s))return s.map(sanitizeMap).filter(Boolean)}catch(e){}return[]}
function saveMaps(L){try{localStorage.setItem(MAPSTORE,JSON.stringify(L))}catch(e){}}
function loadCamp(){try{const s=JSON.parse(localStorage.getItem(CAMPSTORE));if(s&&typeof s==='object'&&s.done&&typeof s.done==='object')return{done:Object.fromEntries(Object.keys(s.done).filter(k=>/^c\d+$/.test(k)).map(k=>[k,true]))}}catch(e){}return{done:{}}}
function saveCamp(c){try{localStorage.setItem(CAMPSTORE,JSON.stringify(c))}catch(e){}}
function encodeMap(m){try{return'SWMAP1:'+btoa(unescape(encodeURIComponent(JSON.stringify(m))))}catch(e){return''}}
function decodeMap(s){try{s=String(s).trim();if(!s.startsWith('SWMAP1:'))return null;return sanitizeMap(JSON.parse(decodeURIComponent(escape(atob(s.slice(7))))))}catch(e){return null}}
