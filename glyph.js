// Spellwright of Hollowmere: every spell's one-of-a-kind glyph.
// The glyph is built from the spell's code alone: every block, every value and slot, and the order of the blocks.
// The same code always draws the same glyph; change any block or number and the glyph changes.
// The spell's name, key and where its scripts sit on the page don't count.
function stableStr(x){
  if(x===null||x===undefined)return'_';
  if(Array.isArray(x))return'['+x.map(stableStr).join(',')+']';
  if(typeof x==='object')return'{'+Object.keys(x).filter(k=>x[k]!==undefined&&k!=='mesh').sort().map(k=>k+':'+stableStr(x[k])).join(',')+'}';
  if(typeof x==='number')return String(Math.round(x*1000)/1000);
  return JSON.stringify(String(x));
}
function blockCanon(b){return stableStr({t:b.t,v:b.v||{},a:b.a?Object.fromEntries(Object.entries(b.a).map(([k,r])=>[k,blockCanon(r)])):{},in:(b.in||[]).map(blockCanon),el:(b.else||[]).map(blockCanon)})}
// scripts are sorted, so moving them around the page keeps the glyph
function spellCanon(sp){return(sp.scripts||[]).map(s=>(s.list||[]).map(blockCanon).join('>')).sort().join('#')}
function glyphHash(str){let h1=0xdeadbeef,h2=0x41c6ce57;for(let i=0;i<str.length;i++){const c=str.charCodeAt(i);h1=Math.imul(h1^c,2654435761);h2=Math.imul(h2^c,1597334677)}
  h1=Math.imul(h1^(h1>>>16),2246822507)^Math.imul(h2^(h2>>>13),3266489909);h2=Math.imul(h2^(h2>>>16),2246822507)^Math.imul(h1^(h1>>>13),3266489909);return[h1>>>0,h2>>>0]}
function glyphRand(a){return()=>{a|=0;a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}
// walk every block (and the reporters inside its slots), remembering where it hangs in the tree
function glyphWalk(sp){const out=[];
  const walk=(b,depth,parent,slot)=>{if(out.length>=60)return;const d=B[b.t]||{},idx=out.length;
    const nums=Object.values(b.v||{}).filter(v=>typeof v==='number');out.push({t:b.t,cat:d.cat||'ops',depth,parent,slot,val:nums.length?nums.reduce((a,c)=>a+Math.abs(c),0)/nums.length:0,kind:d.kind});
    for(const r of Object.values(b.a||{}))walk(r,depth+1,idx,1);
    for(const c of b.in||[])walk(c,depth+1,idx,0);for(const c of b.else||[])walk(c,depth+1,idx,2)};
  (sp.scripts||[]).forEach(s=>{let prev=-1;for(const b of s.list||[]){const i=out.length;walk(b,0,prev,0);prev=i}});return out}
function spellGlyphInfo(sp){const canon=spellCanon(sp),[h1,h2]=glyphHash(canon),nodes=glyphWalk(sp);
  const cats={};for(const n of nodes)cats[n.cat]=(cats[n.cat]||0)+1;
  const top=Object.entries(cats).filter(([c])=>c!=='events').sort((a,b)=>b[1]-a[1])[0];
  const code=(h1>>>0).toString(16).toUpperCase().padStart(8,'0').replace(/(....)(....)/,'$1·$2');
  return{canon,h1,h2,nodes,cats,main:top?top[0]:'events',code,sym:3+((h1%5)+(Object.keys(cats).length))%6,scripts:(sp.scripts||[]).length}}
const GLYPH_INK={events:'#b88412',motion:'#2f6ad0',looks:'#7a4ad8',shapes:'#3a44c0',harm:'#c0283e',status:'#9a2f86',buffs:'#c04a86',summon:'#0f8a6c',build:'#7a5230',control:'#c06a10',sensing:'#1f86b0',ops:'#3a8a40',vars:'#c85a20',lists:'#b83e1a'};
// draw the glyph; reveal (0 to 1) inks it in stroke by stroke
function drawSpellGlyph(x,cx,cy,R,sp,reveal,ink){
  const G=spellGlyphInfo(sp),rnd=glyphRand(G.h1),rnd2=glyphRand(G.h2),n=G.sym,col=ink||GLYPH_INK[G.main]||'#5a3a1a',acc=GLYPH_INK[Object.keys(G.cats).filter(c=>c!==G.main&&c!=='events')[0]]||col;
  reveal=reveal===undefined?1:reveal;const steps=[];const S=f=>steps.push(f);
  const mirror=(G.h2&1)===1,twist=rnd()*Math.PI*2/n;
  // outer rings: one for each script, broken where the hash says
  for(let k=0;k<Math.max(1,Math.min(3,G.scripts));k++){const rr=R*(1-k*.075),gaps=2+(rnd()*4|0),off=rnd()*6.28;S(()=>{x.lineWidth=k?2:3.5;for(let g=0;g<gaps;g++){const a0=off+g/gaps*6.283,a1=a0+6.283/gaps*(.72+rnd2()*.2);x.beginPath();x.arc(cx,cy,rr,a0,a1);x.stroke()}})}
  // a tick for every block, around the rim
  S(()=>{const N=Math.max(3,G.nodes.length);x.lineWidth=2;for(let i=0;i<N;i++){const a=i/N*6.283+twist,l=G.nodes[i%G.nodes.length]?.depth?.05:.09;x.beginPath();x.moveTo(cx+Math.cos(a)*R*.97,cy+Math.sin(a)*R*.97);x.lineTo(cx+Math.cos(a)*R*(.97-l),cy+Math.sin(a)*R*(.97-l));x.stroke()}});
  // place every block in its slice, deeper blocks further in, then mirror it around the circle
  const maxD=Math.max(1,...G.nodes.map(q=>q.depth));
  const pos=G.nodes.map((q,i)=>{const a=(i+.5)/Math.max(1,G.nodes.length)*(6.283/n)+twist,r=R*(.78-.5*q.depth/(maxD+1))*(.92+rnd()*.12);return{a,r,q}});
  const motif=(q,size)=>{const s=size;x.beginPath();
    switch(q.cat){
      case'harm':x.moveTo(0,-s);x.lineTo(s*.6,s*.5);x.lineTo(-s*.6,s*.5);x.closePath();break;
      case'buffs':case'status':if(q.cat==='status'){for(let k=0;k<3;k++){x.moveTo(s*.45*Math.cos(k*2.09)+s*.18,s*.45*Math.sin(k*2.09));x.arc(s*.45*Math.cos(k*2.09),s*.45*Math.sin(k*2.09),s*.18,0,6.283)}}else{x.moveTo(-s*.6,s*.3);x.lineTo(0,-s*.4);x.lineTo(s*.6,s*.3)}break;
      case'shapes':x.arc(0,0,s*.8,-2.2,-.9);break;
      case'motion':for(let k=0;k<=12;k++){const t=k/12*4.5,rr=s*.12+t*s*.16;k?x.lineTo(Math.cos(t)*rr,Math.sin(t)*rr):x.moveTo(Math.cos(t)*rr,Math.sin(t)*rr)}break;
      case'summon':x.arc(0,0,s*.6,0,6.283);x.moveTo(s*.2,0);x.arc(0,0,s*.2,0,6.283);break;
      case'build':x.rect(-s*.5,-s*.5,s,s);break;
      case'control':x.ellipse(-s*.35,0,s*.35,s*.22,0,0,6.283);x.moveTo(s*.7,0);x.ellipse(s*.35,0,s*.35,s*.22,0,0,6.283);break;
      case'events':for(let k=0;k<6;k++){x.moveTo(0,0);x.lineTo(Math.cos(k*1.047)*s*.8,Math.sin(k*1.047)*s*.8)}break;
      case'sensing':x.arc(0,0,s*.6,.5,5.8);x.moveTo(s*.18,0);x.arc(0,0,s*.18,0,6.283);break;
      case'looks':for(let k=0;k<5;k++){const a=k*1.2566;x.moveTo(0,0);x.quadraticCurveTo(Math.cos(a-.4)*s,Math.sin(a-.4)*s,Math.cos(a)*s*.9,Math.sin(a)*s*.9)}break;
      case'vars':case'lists':x.moveTo(0,-s*.6);x.lineTo(s*.45,0);x.lineTo(0,s*.6);x.lineTo(-s*.45,0);x.closePath();if(q.cat==='lists'){x.moveTo(-s*.2,0);x.lineTo(s*.2,0)}break;
      default:x.moveTo(-s*.5,-s*.2);x.lineTo(s*.5,-s*.2);x.moveTo(-s*.5,s*.2);x.lineTo(s*.5,s*.2)}
    x.stroke()};
  for(let rep=0;rep<n;rep++){const base=rep*6.283/n,flip=mirror&&rep%2?-1:1;
    // threads from each block to the block it hangs from
    S(()=>{x.lineWidth=1.6;x.globalAlpha=.75;for(const p of pos){if(p.q.parent<0)continue;const pp=pos[p.q.parent];if(!pp)continue;const a1=base+p.a*flip,a2=base+pp.a*flip;
      x.beginPath();x.moveTo(cx+Math.cos(a1)*p.r,cy+Math.sin(a1)*p.r);const mr=(p.r+pp.r)/2*(p.q.slot===2?.8:p.q.slot===1?1.1:.95);x.quadraticCurveTo(cx+Math.cos((a1+a2)/2)*mr,cy+Math.sin((a1+a2)/2)*mr,cx+Math.cos(a2)*pp.r,cy+Math.sin(a2)*pp.r);x.stroke()}x.globalAlpha=1});
    S(()=>{for(const p of pos){const a=base+p.a*flip,size=R*(.06+Math.min(.07,Math.log1p(p.q.val)*.012))*(p.q.kind==='r'||p.q.kind==='b'?.7:1);
      x.save();x.translate(cx+Math.cos(a)*p.r,cy+Math.sin(a)*p.r);x.rotate(a+Math.PI/2);x.strokeStyle=p.q.cat===G.main?col:acc;x.lineWidth=2.2;motif(p.q,size);x.restore()}})}
  // the heart: a star polygon set by the events and the hash
  const k=5+(G.h2%4),skip=1+((G.h1>>>8)%Math.max(1,Math.floor((k-1)/2)));
  S(()=>{x.lineWidth=3;x.beginPath();for(let i=0;i<=k;i++){const a=((i*skip)%k)/k*6.283-Math.PI/2+twist;const px=cx+Math.cos(a)*R*.22,py=cy+Math.sin(a)*R*.22;i?x.lineTo(px,py):x.moveTo(px,py)}x.stroke();
    x.beginPath();x.arc(cx,cy,R*(.05+(G.h2>>>20)%5*.012),0,6.283);x.fillStyle=col;x.fill()});
  // ink it in
  x.save();x.strokeStyle=col;x.lineCap='round';x.lineJoin='round';x.shadowColor=col;x.shadowBlur=reveal<1?8:3;
  const upto=Math.ceil(steps.length*Math.max(0,Math.min(1,reveal)));for(let i=0;i<upto;i++){x.save();if(i===upto-1&&reveal<1)x.globalAlpha=Math.min(1,(reveal*steps.length)%1+.3);steps[i]();x.restore()}
  x.restore();return G;
}
// a small canvas version for the spellbook editor and the spell list
function glyphCanvas(cv,sp){const x=cv.getContext&&cv.getContext('2d');if(!x)return null;x.clearRect(0,0,cv.width,cv.height);return drawSpellGlyph(x,cv.width/2,cv.height/2,cv.width*.46,sp,1)}
