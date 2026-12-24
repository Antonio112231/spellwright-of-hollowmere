// Battle of Wands: the spellbook, built on the open-source Blockly editor with its rounded "zelos" blocks.
let editing=0,bookOpen=false,wasPaused=true,ws=null,loading=false;
const BL=window.Blockly;
const sp=()=>spells[editing];

// ---------- converting between our spell format and Blockly's ----------
const SHADOWS=['sw_num','sw_txt','sw_pos'];
function blockJSON(b){
  const d=B[b.t],j={type:'sw_'+b.t},fields={},inputs={};
  for(const k in d.f||{}){const f=d.f[k];
    if(f.type==='bool'){if(b.a&&b.a[k])inputs[k]={block:blockJSON(b.a[k])};continue}
    if(f.type==='num'||f.type==='pos'){
      const sh=f.type==='pos'?{type:'sw_pos',fields:{P:String(POS[b.v[k]]?b.v[k]:f.d)}}:f.any?{type:'sw_txt',fields:{TEXT:String(b.v[k]??'')}}:{type:'sw_num',fields:{NUM:isFinite(+b.v[k])?+b.v[k]:f.d}};
      inputs[k]={shadow:sh};if(b.a&&b.a[k])inputs[k].block=blockJSON(b.a[k]);continue}
    fields[k]=String(b.v[k]);
  }
  if(b.in&&b.in.length)inputs.IN={block:chainJSON(b.in)};
  if(b.else&&b.else.length)inputs.ELSE={block:chainJSON(b.else)};
  if(Object.keys(fields).length)j.fields=fields;if(Object.keys(inputs).length)j.inputs=inputs;
  return j;
}
function chainJSON(list){let head=null,prev=null;for(const b of list){const j=blockJSON(b);if(prev)prev.next={block:j};else head=j;prev=j}return head}
function spellToWorkspace(s){return{blocks:{languageVersion:0,blocks:s.scripts.map(sc=>{const j=chainJSON(sc.list);if(j){j.x=Math.round(sc.x);j.y=Math.round(sc.y)}return j}).filter(Boolean)}}}
function literalOf(j){const f=j&&j.fields||{};return f.NUM??f.TEXT??f.P}
function fromJ(j){
  if(!j||typeof j.type!=='string')return null;const t=j.type.slice(3);if(!B[t])return null;
  const b=mk(t),d=B[t];
  for(const k in d.f||{}){const f=d.f[k],inp=j.inputs&&j.inputs[k];
    if(f.type==='bool'||f.type==='num'||f.type==='pos'){
      if(inp&&inp.shadow){const v=literalOf(inp.shadow);if(v!==undefined)b.v[k]=v}
      if(inp&&inp.block){if(SHADOWS.includes(inp.block.type)){const v=literalOf(inp.block);if(v!==undefined)b.v[k]=v}else{const r=fromJ(inp.block);if(r&&isRep(r.t))b.a[k]=r}}
      continue}
    if(j.fields&&j.fields[k]!==undefined)b.v[k]=j.fields[k];
  }
  if(b.in)b.in=chainFrom(j.inputs&&j.inputs.IN&&j.inputs.IN.block);
  if(b.else)b.else=chainFrom(j.inputs&&j.inputs.ELSE&&j.inputs.ELSE.block);
  return b;
}
function chainFrom(j){const L=[];let n=0;while(j&&n++<500){const b=fromJ(j);if(b)L.push(b);j=j.next&&j.next.block}return L}
function workspaceToScripts(json){const top=(json&&json.blocks&&json.blocks.blocks)||[];return top.map(j=>({x:j.x||0,y:j.y||0,list:chainFrom(j)})).filter(s=>s.list.length)}

// ---------- block definitions ----------
function dynOptions(type){
  const L=type==='var'?sp().vars:type==='list'?sp().lists:type==='msg'?sp().msgs:type==='creature'||type==='structure'||type==='projectile'?designs.filter(d=>d.kind===type).map(d=>d.name):spells.map(s=>s.name);
  const o=[...new Set(L)].filter(Boolean).map(x=>[String(x),String(x)]);return o.length?o:[['(none)','(none)']];
}
function defineBlocks(){
  const BLK=BL.Blocks;
  BLK.sw_num={init(){this.appendDummyInput().appendField(new BL.FieldNumber(0),'NUM');this.setOutput(true,null);this.setColour('#ffffff')}};
  BLK.sw_txt={init(){this.appendDummyInput().appendField(new BL.FieldTextInput(''),'TEXT');this.setOutput(true,null);this.setColour('#ffffff')}};
  BLK.sw_pos={init(){this.appendDummyInput().appendField(new BL.FieldDropdown(Object.entries(POS).map(([v,l])=>[l,v])),'P');this.setOutput(true,null);this.setColour(catCol.motion)}};
  for(const t in B){
    BLK['sw_'+t]={init(){
      const d=B[t];let pend=[];
      for(const part of d.L.split(/(\[\w\])/)){
        const m=part.match(/^\[(\w)\]$/);
        if(!m){if(part.trim())pend.push([part.trim()]);continue}
        const k=m[1],f=d.f[k];
        if(f.type==='num'||f.type==='pos'||f.type==='bool'){const inp=this.appendValueInput(k);if(f.type==='bool')inp.setCheck('Boolean');for(const [x,n] of pend)inp.appendField(x,n);pend=[]}
        else pend.push([f.type==='menu'?new BL.FieldDropdown(Object.entries(f.opts).map(([v,l])=>[String(l),String(v)])):new BL.FieldDropdown(()=>dynOptions(f.type)),k]);
      }
      if(pend.length){const inp=this.appendDummyInput();for(const [x,n] of pend)inp.appendField(x,n)}
      if(d.kind==='c'||d.kind==='e'){this.appendStatementInput('IN');if(d.kind==='e'){this.appendDummyInput().appendField('else');this.appendStatementInput('ELSE')}}
      if(d.kind==='hat'){this.setNextStatement(true,null);this.hat='cap'}
      else if(d.kind==='r')this.setOutput(true,null);
      else if(d.kind==='b')this.setOutput(true,'Boolean');
      else{this.setPreviousStatement(true,null);if(d.kind!=='cap')this.setNextStatement(true,null)}
      this.setInputsInline(true);this.setColour(catCol[d.cat]);
      this.setTooltip(d.note?d.note[0].toUpperCase()+d.note.slice(1)+'.':'');
    }};
  }
  // categories with a round coloured dot over the name
  class SWCat extends BL.ToolboxCategory{
    createIconDom_(){const s=document.createElement('span');s.className='swdot';s.style.background=this.colour_||'#999';return s}
    addColourBorder_(){}
  }
  BL.registry.register(BL.registry.Type.TOOLBOX_ITEM,BL.ToolboxCategory.registrationName,SWCat,true);
}
const item=b=>Object.assign({kind:'block'},blockJSON(b));
function toolbox(){
  return{kind:'categoryToolbox',contents:CATS.map(([c,name,col])=>{
    if(c==='vars')return{kind:'category',name,colour:col,custom:'SW_VARS'};
    if(c==='lists')return{kind:'category',name,colour:col,custom:'SW_LISTS'};
    return{kind:'category',name,colour:col,custom:'SW_CAT_'+c};
  })};
}
function ensureWS(){
  if(ws)return true;
  if(!BL){$('bkfail').hidden=false;return false}
  try{
    defineBlocks();
    const theme=BL.Theme.defineTheme('spellwright',{name:'spellwright',base:BL.Themes.Classic,
      componentStyles:{workspaceBackgroundColour:'#f9f9f9',toolboxBackgroundColour:'#ffffff',toolboxForegroundColour:'#575e75',flyoutBackgroundColour:'#f1f3f6',flyoutForegroundColour:'#575e75',flyoutOpacity:1,scrollbarColour:'#cecdce',insertionMarkerColour:'#000000',insertionMarkerOpacity:.2,cursorColour:'#d0d0d0'},
      fontStyle:{family:'"Helvetica Neue", Helvetica, Arial, sans-serif',weight:'500',size:11},startHats:true});
    ws=BL.inject($('bk'),{toolbox:toolbox(),renderer:'zelos',theme,trashcan:true,sounds:false,media:'media/',
      zoom:{controls:true,wheel:true,startScale:.72,maxScale:2,minScale:.35,scaleSpeed:1.15},
      grid:{spacing:40,length:2,colour:'#dfe3e8',snap:false},move:{scrollbars:true,drag:true,wheel:false}});
    for(const [c] of CATS){if(c==='vars'||c==='lists')continue;ws.registerToolboxCategoryCallback('SW_CAT_'+c,()=>{
      const s=sp(),fill={msg:s.msgs[0],spell:(spells.find(x=>x!==s)||s).name,var:s.vars[0],list:s.lists[0],creature:(designs.find(d=>d.kind==='creature')||{}).name,structure:(designs.find(d=>d.kind==='structure')||{}).name,projectile:(designs.find(d=>d.kind==='projectile')||{}).name};
      const out=Object.keys(B).filter(t=>B[t].cat===c&&!DEMO_OFF.includes(t)).map(t=>{const v={};for(const k in B[t].f||{}){const ft=B[t].f[k].type;if(fill[ft])v[k]=fill[ft]}return item(mk(t,v))});
      if(c==='events')out.push({kind:'button',text:'Make a message',callbackkey:'SW_MSG'});return out})}
    ws.registerToolboxCategoryCallback('SW_VARS',()=>{const s=sp(),v=s.vars[0];return[{kind:'button',text:'Make a variable',callbackkey:'SW_VAR'},...s.vars.map(n=>item(mk('getv',{v:n}))),...(v?[item(mk('setv',{v})),item(mk('chv',{v}))]:[])]});
    ws.registerToolboxCategoryCallback('SW_LISTS',()=>{const s=sp(),l=s.lists[0];return[{kind:'button',text:'Make a list',callbackkey:'SW_LIST'},...(l?['ladd','laddm','lclear','litem','llen'].map(t=>item(mk(t,{l}))):[])]});
    const maker=(kind,L)=>()=>askName(kind,n=>{const arr=sp()[L];if(!arr.includes(n))arr.push(n);save();try{ws.getToolbox().refreshSelection()}catch(e){}});
    ws.registerButtonCallback('SW_VAR',maker('variable','vars'));
    ws.registerButtonCallback('SW_LIST',maker('list','lists'));
    ws.registerButtonCallback('SW_MSG',maker('message','msgs'));
    ws.addChangeListener(e=>{if(loading||e.isUiEvent)return;syncFromWS()});
    try{const tb=ws.getToolbox();const fl=tb.getFlyout();if(fl)fl.autoClose=false;tb.selectItemByPosition(0)}catch(e){}
    return true;
  }catch(err){console.warn('editor failed',err);ws=null;$('bkfail').hidden=false;return false}
}
function syncFromWS(){if(!ws)return;const json=BL.serialization.workspaces.save(ws);sp().scripts=workspaceToScripts(json);changed()}
function loadIntoWS(){
  if(!ws)return;norm(sp());loading=true;
  try{ws.clear();BL.serialization.workspaces.load(spellToWorkspace(sp()),ws)}catch(e){console.warn('load failed',e)}
  setTimeout(()=>{loading=false},0);
  try{ws.getToolbox().refreshSelection()}catch(e){}
}

// ---------- spellbook frame ----------
function changed(){renderCost();renderList();renderSlots();save()}
function renderList(){
  $('spelllist').innerHTML=spells.map((s,i)=>`<button class="sitem${i===editing?' on':''}" data-i="${i}"><b>${esc(s.name)}</b><span>${spellCost(s).total} mana · ${esc(keyName(s.key))}</span></button>`).join('');
  $('keybtn').textContent='Key: '+keyName(sp().key);
}
function renderCost(){
  const s=sp(),c=spellCost(s),mx=st.p.mmax;
  $('ctotal').textContent=c.total;$('ctotal').classList.toggle('over',c.total>mx);
  $('clist').innerHTML=c.lines.map(l=>`<li style="padding-left:${l[0]*12}px"><span><i style="background:${catCol[l[3]]}"></i>${esc(l[1])}</span><b>${rd(l[2])}</b></li>`).join('');
  $('cmax').textContent=c.total>mx?`Too costly: your mana pool holds ${mx}. Trim something to cast it.`:`Your mana pool holds ${mx} and refills ${level?level.map.rules.regen:10} a second.`;
  $('cwarn').innerHTML=warnings(s).map(w=>`<p class="warn">${esc(w)}</p>`).join('');
  try{const G=glyphCanvas($('sglyph'),s);if(G)$('gcode').textContent='Glyph '+G.code}catch(e){}
}
function selectSpell(i){editing=Math.max(0,Math.min(spells.length-1,i));$('sname').value=sp().name;$('bindmsg').textContent='';renderList();renderCost();loadIntoWS()}
$('spelllist').addEventListener('click',e=>{const b=e.target.closest('.sitem');if(b)selectSpell(+b.dataset.i)});
$('sname').addEventListener('input',e=>{const old=sp().name,n=e.target.value.replace(/[<>]/g,'').slice(0,24)||'Unnamed';sp().name=n;
  for(const s of spells)for(const sc of s.scripts)renameRef(sc.list,old,n);changed()});
function renameRef(list,old,n){for(const b of list){if(b.t==='runslot'&&b.v.k===old)b.v.k=n;if(b.in)renameRef(b.in,old,n);if(b.else)renameRef(b.else,old,n)}}
function uniqueName(n){let x=n,i=2;while(spells.some(s=>s.name===x))x=`${n} ${i++}`;return x}
const demoFull=()=>{if(spells.length<DEMO_SPELLS)return false;showBookMsg('The demo spellbook holds '+DEMO_SPELLS+' spells. Delete one first, or load a recipe into a spell you have.');return true};
function showBookMsg(t){$('share').hidden=false;$('sharemsg').textContent=t}
$('newspell').onclick=()=>{if(demoFull())return;const s=blankSpell();s.name=uniqueName('New spell');s.key='';spells.push(s);selectSpell(spells.length-1);changed()};
$('dupspell').onclick=()=>{if(demoFull())return;const s=clone(sp());s.name=uniqueName(s.name);s.key='';spells.push(s);selectSpell(spells.length-1);changed()};
let delArm=0;
$('delspell').onclick=()=>{
  if(spells.length<=1){$('bindmsg').textContent='You need at least one spell.';return}
  if(Date.now()-delArm>3000){delArm=Date.now();$('delspell').textContent='Tap again to delete';setTimeout(()=>{$('delspell').textContent='Delete'},3000);return}
  delArm=0;$('delspell').textContent='Delete';spells.splice(editing,1);selectSpell(Math.min(editing,spells.length-1));changed();
};
$('keybtn').onclick=()=>{$('keybtn').textContent='Press a key or click a mouse button…';$('bindmsg').textContent='Esc keeps the old key. Backspace clears it.';
  startBind(editing,msg=>{$('bindmsg').textContent=msg;renderList()})};
$('preset').innerHTML='<option value="">Load a recipe…</option>'+Object.keys(PRESETS).filter(k=>!demoUses(PRESETS[k])).map(k=>`<option>${esc(k)}</option>`).join('')+'<option value="__blank">Blank page</option>';
$('preset').addEventListener('change',e=>{const v=e.target.value;if(!v)return;const key=sp().key;const s=norm(v==='__blank'?blankSpell():clone(PRESETS[v]));
  s.name=uniqueName(s.name===sp().name?s.name:s.name);s.key=key;spells[editing]=s;e.target.value='';selectSpell(editing);changed()});
$('sharebtn').onclick=()=>{const p=$('share');p.hidden=!p.hidden;if(!p.hidden){$('codeout').value=encodeSpell(sp());$('sharemsg').textContent=''}};
$('copycode').onclick=async()=>{const t=$('codeout');t.select();try{await navigator.clipboard.writeText(t.value);$('sharemsg').textContent='Copied. Paste it anywhere to share this spell.'}catch(e){$('sharemsg').textContent='Your browser blocked copying. The code is selected, so copy it with your keyboard.'}};
$('loadcode').onclick=()=>{if(demoFull())return;const s=decodeSpell($('codein').value);if(!s){$('sharemsg').textContent='That code didn’t work. Check you copied all of it.';return}
  s.name=uniqueName(s.name);let note='';
  const nd=(s.designs||[]).filter(d=>!designs.some(x=>x.name===d.name&&x.kind===d.kind));if(nd.length){designs.push(...nd);saveDesigns();note+=` It brought ${nd.length===1?'a design':nd.length+' designs'} with it: ${nd.map(d=>d.name).join(', ')}.`}delete s.designs;
  if(s.key&&(RESERVED[s.key]||spells.some(x=>x.key===s.key))){note=` Its key ${keyName(s.key)} is already in use, so it has no key yet.`;s.key=''}
  spells.push(s);selectSpell(spells.length-1);changed();$('share').hidden=false;$('sharemsg').textContent=`Added “${s.name}” as a new spell.${note}`};
// small name dialog (the page can't use browser prompts)
let nameCb=null;
function askName(kind,cb){nameCb=cb;$('nlabel').textContent=`Name your new ${kind}`;$('nin').value='';$('namedlg').hidden=false;$('nin').focus()}
function nameDone(ok){const n=$('nin').value.replace(/[^\w \-]/g,'').trim().slice(0,16);$('namedlg').hidden=true;if(ok&&n&&nameCb)nameCb(n);nameCb=null}
$('nok').onclick=()=>nameDone(true);$('ncancel').onclick=()=>nameDone(false);
$('nin').addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();nameDone(true)}if(e.key==='Escape'){e.preventDefault();e.stopPropagation();nameDone(false)}});
function openBook(i){
  // in an online match the fight keeps running for everyone while the book is open; your wizard just stands still
  const live=typeof level!=='undefined'&&level&&level.online&&st&&st.state==='play';
  bookOpen=true;wasPaused=paused;if(!live)paused=true;keys={};mouseDown=false;if(typeof pad!=="undefined"){pad.x=pad.y=0}if(document.pointerLockElement)document.exitPointerLock?.();
  $('book').hidden=false;$('share').hidden=true;if(typeof showWorkshop==='function'&&wshowing)showWorkshop(false);
  const ok=ensureWS();
  selectSpell(typeof i==='number'?i:editing);
  if(ok)setTimeout(()=>{try{BL.svgResize(ws)}catch(e){}},0);
  if(typeof pathOn!=='undefined'&&pathOn)showPath(true);
}
function closeBook(){if(bindWait!==null)finishBind(null,false);bookOpen=false;$('book').hidden=true;try{BL&&BL.hideChaff&&BL.hideChaff()}catch(e){}save();renderSlots();if(st.state==='play')paused=wasPaused}
$('closebook').onclick=closeBook;$('openbook').onclick=()=>openBook();$('ovbook').onclick=()=>openBook();
addEventListener('resize',()=>{if(ws&&bookOpen)try{BL.svgResize(ws)}catch(e){}});
