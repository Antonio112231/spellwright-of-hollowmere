// Battle of Wands: block language, mana cost and the spell interpreter.
// Classic script: top-level names are shared with game.js, editor.js and main.js.

// ---------- Sonia's tables (the base of every mana cost) ----------
const DELAY=[10,8,6,4,2,0];                         // seconds 0..5 -> mana
const AOE=[0,5,11,18,26,35,45,56,68,81,95];          // metres 0..10 -> mana
const rangeCost=m=>m/2;                              // 10 mana per 20 m
// damage: 5->1, 10->3, 15->6 ... 65->91 (each step adds one more)
const dmgCost=n=>{const k=Math.ceil(Math.max(0,n)/5);return k*(k+1)/2};
// healing: same as damage up to 45, then +9 per step (54, 63, 72, 81)
const healCost=n=>{const k=Math.ceil(Math.max(0,n)/5);return k<=9?k*(k+1)/2:45+9*(k-9)};

// summons: her costs for the first six; power cut so a mana buys a fair fight
const ANIMALS={
 bee:{n:'bee',c:1,hp:4,dm:1,cd:1,sp:10,life:6,r:.2,col:0xffd23f},
 chicken:{n:'chicken',c:2,hp:15,dm:2,cd:1,sp:7,life:10,r:.35,col:0xf5f0e1},
 sheep:{n:'sheep',c:2,hp:35,dm:0,cd:1,sp:4,life:12,r:.55,col:0xffffff,decoy:1},
 pig:{n:'pig',c:2,hp:25,dm:2,cd:1,sp:5,life:10,r:.5,col:0xff9bb0},
 cow:{n:'cow',c:3,hp:60,dm:2,cd:1,sp:3,life:12,r:.8,col:0xece6da},
 bull:{n:'bull',c:4,hp:40,dm:5,cd:1,sp:6,life:10,r:.8,col:0x7a4a2e,charge:1},
 turtle:{n:'turtle',c:3,hp:90,dm:0,cd:1,sp:1.5,life:14,r:.7,col:0x4f8a4a,decoy:1},
 owl:{n:'owl',c:4,hp:12,dm:2,cd:1.2,sp:7,life:12,r:.35,col:0xb08a5a,ranged:1},
 wolf:{n:'wolf',c:5,hp:30,dm:4,cd:1,sp:9,life:10,r:.55,col:0x8a8f99},
 golem:{n:'stone golem',c:12,hp:150,dm:8,cd:1.2,sp:2.5,life:15,r:1.2,col:0x8d9196},
};
// each extra animal in one summon block costs 15% more than the one before it
const summonCost=(n,a)=>{n=Math.max(0,Math.round(n));return Math.round(n*ANIMALS[a].c*(1+.15*(n-1))*10)/10};
const BUILDS={wall:{n:'stone wall',c:4},hedge:{n:'thorn hedge',c:6},tower:{n:'watchtower',c:10},totem:{n:'healing totem',c:8}};
const COSTUMES={azure:{n:'azure robe',robe:'#3b5bd9',hat:'#24307a',hs:'pointy',orb:'#c3a6ff'},crimson:{n:'crimson mage',robe:'#b52a3a',hat:'#5a1020',hs:'pointy',orb:'#ff8a3d'},emerald:{n:'forest druid',robe:'#2f7a43',hat:'#5a4024',hs:'hood',orb:'#7dffb0'},midnight:{n:'night witch',robe:'#2a2340',hat:'#141024',hs:'wide',orb:'#b48cff'},golden:{n:'sun sage',robe:'#d9a520',hat:'#fff2c0',hs:'crown',orb:'#fff36b'},ivory:{n:'frost hermit',robe:'#e8eef2',hat:'#8fb8d8',hs:'hood',orb:'#8fe3ff'}};
const COLORS={crimson:'crimson',gold:'gold',emerald:'emerald',azure:'azure',violet:'violet',midnight:'midnight',ivory:'ivory',rose:'rose',orange:'orange',teal:'teal'};
const COLOR_HEX={crimson:'#c8283c',gold:'#f2c230',emerald:'#2fa05a',azure:'#3b6fe0',violet:'#8e54d9',midnight:'#22203a',ivory:'#eeeae0',rose:'#f07aa8',orange:'#f08a24',teal:'#1fb3a6'};
const HATS_STYLES={pointy:'pointy hat',wide:'wide-brim hat',hood:'hood',crown:'crown'};
const POS={spot:'spell spot',me:'my position',aim:'aim point',nearest:'nearest enemy',target:'target',it:'its position'};
const OBJS={boulder:{n:'boulder',c:6,r:.9,dm:0},rock:{n:'small rock',c:2,r:.4},wall:{n:'stone wall',c:8,r:1.2},sword:{n:'magic sword',c:6,r:.35},spike:{n:'ice spike',c:4,r:.35},fireorb:{n:'fire orb',c:5,r:.45},waterorb:{n:'water orb',c:4,r:.5}};
const MORPHS={frog:'harmless frog',sheep:'sheep',chicken:'chicken'};

// ---------- categories (Scratch-like flat colors, our own palette) ----------
const CATS=[
 ['events','Events','#f2b81e'],['motion','Motion','#4a8af4'],['looks','Looks','#9b6bff'],['shapes','Shapes','#5560e6'],
 ['harm','Damage','#e8465e'],['status','Status','#c04fa8'],['buffs','Boosts','#ef7cb0'],
 ['objects','Objects','#8a6f4e'],['magic','Arcane','#2bb0b8'],['summon','Summon','#17b18c'],['build','Build','#a5754a'],['control','Control','#f28a1c'],
 ['sensing','Sensing','#33b1de'],['ops','Operators','#52bf5a'],['vars','Variables','#ff7a33'],['lists','Lists','#ea5a2c']];
const catCol=Object.fromEntries(CATS.map(c=>[c[0],c[2]]));

// ---------- block specs ----------
// kind: hat | s (stack) | c (C block) | e (if-else) | cap (end of stack) | r (round reporter) | b (boolean)
// field types: num, txt, menu, pos (round slot with a place menu), bool (hexagon), var, list, msg
const fnum=(d,min,max)=>({type:'num',d,min,max});
const menu=(opts,d)=>({type:'menu',opts,d:d??Object.keys(opts)[0]});
const pos=d=>({type:'pos',d:d||'spot'});
const BOOL={type:'bool'};
const ANY=(d)=>({type:'num',d:d??'',min:-1e6,max:1e6,any:1});
const B={
 // events
 cast:{cat:'events',kind:'hat',L:'when I cast',c:()=>2},
 after:{cat:'events',kind:'hat',L:'when I cast, wait [s] secs',f:{s:fnum(1,0,5)},c:N=>2+DELAY[Math.round(N('s'))]},
 rune:{cat:'events',kind:'hat',L:'when a monster steps on my rune',c:()=>4},
 hurt:{cat:'events',kind:'hat',L:'when I take damage',c:()=>5},
 near:{cat:'events',kind:'hat',L:'when a monster comes within [r] m',f:{r:fnum(5,2,10)},c:N=>4+N('r')/2},
 death:{cat:'events',kind:'hat',L:'when I would fall',c:()=>7},
 incoming:{cat:'events',kind:'hat',L:'whenever a projectile comes within [r] m of me',f:{r:fnum(4,2,10)},c:N=>6+N('r'),note:'stays ready for 30 secs; the blocks under it pay each time'},
 recv:{cat:'events',kind:'hat',L:'when I receive [m]',f:{m:{type:'msg'}},c:()=>0},
 bcast:{cat:'events',kind:'s',L:'broadcast [m]',f:{m:{type:'msg'}},c:()=>1},
 bcastw:{cat:'events',kind:'s',L:'broadcast [m] and wait',f:{m:{type:'msg'}},c:()=>1},
 // motion: every running script has a spell spot (a position and a direction), like a sprite
 goto:{cat:'motion',kind:'s',L:'go to [p]',f:{p:pos('aim')},c:()=>1},
 gotoxy:{cat:'motion',kind:'s',L:'go to x: [x] z: [z]',f:{x:fnum(0,-40,40),z:fnum(0,-40,40)},c:()=>1},
 move:{cat:'motion',kind:'s',L:'move [n] m forward',f:{n:fnum(5,-40,40)},c:()=>1},
 glide:{cat:'motion',kind:'s',L:'glide [s] secs to [p]',f:{s:fnum(1,0,5),p:pos('aim')},c:()=>1},
 turn:{cat:'motion',kind:'s',L:'turn ↻ [n] degrees',f:{n:fnum(15,-360,360)},c:()=>.5},
 point:{cat:'motion',kind:'s',L:'point toward [p]',f:{p:pos('aim')},c:()=>.5},
 pointdir:{cat:'motion',kind:'s',L:'point in direction [n]',f:{n:fnum(0,-360,360)},c:()=>.5},
 chx:{cat:'motion',kind:'s',L:'change x by [n]',f:{n:fnum(2,-40,40)},c:()=>.5},
 chz:{cat:'motion',kind:'s',L:'change z by [n]',f:{n:fnum(2,-40,40)},c:()=>.5},
 blink:{cat:'motion',kind:'s',L:'teleport me to [p]',f:{p:pos('spot')},c:()=>7},
 levitate:{cat:'motion',kind:'s',L:'levitate for [s] secs',f:{s:fnum(3,1,10)},c:N=>2*N('s'),note:'ground monsters can’t reach you'},
 dash:{cat:'motion',kind:'s',L:'dash [n] m the way I face',f:{n:fnum(6,1,15)},c:N=>N('n')/2},
 leap:{cat:'motion',kind:'s',L:'leap [n] m high',f:{n:fnum(4,1,10)},c:N=>.8*N('n')},
 levq:{cat:'motion',kind:'b',L:'levitating?'},
 here:{cat:'motion',kind:'r',L:'spell spot'},
 me:{cat:'motion',kind:'r',L:'my position'},
 aimp:{cat:'motion',kind:'r',L:'aim point'},
 nearest:{cat:'motion',kind:'r',L:'nearest enemy'},
 tpos:{cat:'motion',kind:'r',L:'target position'},
 xy:{cat:'motion',kind:'r',L:'x: [x] z: [z]',f:{x:ANY(0),z:ANY(0)}},
 rspot:{cat:'motion',kind:'r',L:'random spot within [r] m of [p]',f:{r:fnum(5,0,40),p:pos('me')}},
 sx:{cat:'motion',kind:'r',L:'spot x'},
 sz:{cat:'motion',kind:'r',L:'spot z'},
 sdir:{cat:'motion',kind:'r',L:'direction'},
 xof:{cat:'motion',kind:'r',L:'x of [p]',f:{p:pos('me')}},
 zof:{cat:'motion',kind:'r',L:'z of [p]',f:{p:pos('me')}},
 // looks: how the wizard appears (switch to third person with V to see yourself)
 costume:{cat:'looks',kind:'s',L:'switch costume to [k]',f:{k:menu(Object.fromEntries(Object.entries(COSTUMES).map(([k,v])=>[k,v.n])),'azure')},c:()=>0},
 nextcos:{cat:'looks',kind:'s',L:'next costume',c:()=>0},
 robecol:{cat:'looks',kind:'s',L:'set robe color to [k]',f:{k:menu(COLORS,'crimson')},c:()=>0},
 hatcol:{cat:'looks',kind:'s',L:'set hat color to [k]',f:{k:menu(COLORS,'midnight')},c:()=>0},
 hatstyle:{cat:'looks',kind:'s',L:'wear a [k]',f:{k:menu(HATS_STYLES,'pointy')},c:()=>0},
 orbcol:{cat:'looks',kind:'s',L:'set staff orb color to [k]',f:{k:menu(COLORS,'gold')},c:()=>0},
 size:{cat:'looks',kind:'s',L:'set my size to [n] % for [s] secs',f:{n:fnum(150,50,200),s:fnum(5,1,15)},c:N=>rd(N('s')*Math.abs(N('n')-100)/50),note:'smaller is harder to hit'},
 glow:{cat:'looks',kind:'s',L:'glow [k] for [s] secs',f:{k:menu(COLORS,'gold'),s:fnum(5,1,20)},c:N=>.2*N('s')},
 say:{cat:'looks',kind:'s',L:'say [t] for [s] secs',f:{t:ANY('Behold!'),s:fnum(2,.5,10)},c:()=>0},
 sparkle:{cat:'looks',kind:'s',L:'leave a sparkle trail for [s] secs',f:{s:fnum(5,1,20)},c:N=>.2*N('s')},
 mycos:{cat:'looks',kind:'r',L:'costume name'},
 mysize:{cat:'looks',kind:'r',L:'my size'},
 // shapes: fire from the spell spot; blocks inside run where it lands, on what it hits
 bolt:{cat:'shapes',kind:'c',L:'shoot a bolt [r] m, area [a] m, [h]',f:{r:fnum(20,1,60),a:fnum(0,0,10),h:menu({straight:'straight',homing:'homing'})},c:(N,v)=>2+rangeCost(N('r'))+AOE[Math.round(N('a'))]+(v.h==='homing'?10:0)},
 cone:{cat:'shapes',kind:'c',L:'blast a cone [r] m',f:{r:fnum(10,2,40)},c:N=>5+rangeCost(N('r'))},
 slash:{cat:'shapes',kind:'c',L:'slash',c:()=>5},
 burst:{cat:'shapes',kind:'c',L:'burst here, area + [a] m',f:{a:fnum(0,0,10)},c:N=>AOE[Math.round(N('a'))]},
 rain:{cat:'shapes',kind:'c',L:'rain down on [p], area [a] m',f:{p:pos('aim'),a:fnum(1,0,10)},c:N=>6+AOE[Math.round(N('a'))]},
 zap:{cat:'shapes',kind:'c',L:'zap the nearest monster within [r] m',f:{r:fnum(15,1,40)},c:N=>3+rangeCost(N('r'))},
 spread:{cat:'shapes',kind:'c',L:'spread to monsters within [a] m',f:{a:fnum(3,1,10)},c:N=>1+AOE[Math.round(N('a'))]},
 foreach:{cat:'shapes',kind:'c',L:'for each monster within [r] m',f:{r:fnum(8,1,30)},c:N=>2+rangeCost(N('r')),mult:()=>5,note:'5 monsters at most'},
 target1:{cat:'shapes',kind:'s',L:'target the nearest monster within [r] m',f:{r:fnum(15,1,40)},c:N=>1+N('r')/4},
 targetall:{cat:'shapes',kind:'s',L:'target every monster within [r] m',f:{r:fnum(4,1,10)},c:N=>AOE[Math.round(N('r'))]},
 // damage (her damage table, extended)
 dmg:{cat:'harm',kind:'s',L:'deal [n] damage',f:{n:fnum(10,1,40)},c:N=>dmgCost(N('n'))},
 boom:{cat:'harm',kind:'s',L:'explode for 20 damage',c:()=>15},
 shock:{cat:'harm',kind:'s',L:'shock, chaining to 2 more',c:()=>3},
 burn:{cat:'harm',kind:'s',L:'set on fire for [s] secs',f:{s:fnum(4,1,8)},c:N=>1.25*N('s')},
 poison:{cat:'harm',kind:'s',L:'poison for [s] secs',f:{s:fnum(8,1,12)},c:N=>.5*N('s')},
 drain:{cat:'harm',kind:'s',L:'drain [n] life',f:{n:fnum(10,1,40)},c:N=>dmgCost(N('n'))+3},
 // status
 slow:{cat:'status',kind:'s',L:'slow for [s] secs',f:{s:fnum(3,1,6)},c:N=>N('s')},
 blind:{cat:'status',kind:'s',L:'blind for [s] secs',f:{s:fnum(3,1,6)},c:N=>2*N('s')},
 flash:{cat:'status',kind:'s',L:'flashbang for [s] secs',f:{s:fnum(3,1,6)},c:N=>2*N('s')},
 knock:{cat:'status',kind:'s',L:'knock back [n] m',f:{n:fnum(5,1,10)},c:N=>.8*N('n')},
 pull:{cat:'status',kind:'s',L:'pull [n] m toward the spell spot',f:{n:fnum(4,1,10)},c:N=>.8*N('n')},
 freeze:{cat:'status',kind:'s',L:'freeze for [s] secs',f:{s:fnum(2,1,5)},c:N=>4*N('s')},
 stun:{cat:'status',kind:'s',L:'stun for [s] secs',f:{s:fnum(1,.5,4)},c:N=>4*N('s')},
 weaken:{cat:'status',kind:'s',L:'weaken their hits for [s] secs',f:{s:fnum(5,1,10)},c:N=>.8*N('s')},
 confuse:{cat:'status',kind:'s',L:'confuse for [s] secs',f:{s:fnum(4,1,6)},c:N=>1.75*N('s')},
 // boosts (on me)
 heal:{cat:'buffs',kind:'s',L:'heal me [n]',f:{n:fnum(20,1,40)},c:N=>healCost(N('n'))},
 regen:{cat:'buffs',kind:'s',L:'heal me over time for [s] secs',f:{s:fnum(6,1,10)},c:N=>.8*N('s')},
 hpboost:{cat:'buffs',kind:'s',L:'health boost + [n] for 15 secs',f:{n:fnum(20,5,40)},c:N=>.3*N('n')},
 speed:{cat:'buffs',kind:'s',L:'speed boost for [s] secs',f:{s:fnum(4,1,8)},c:N=>.8*N('s')},
 shield:{cat:'buffs',kind:'s',L:'shield me for [n]',f:{n:fnum(25,5,40)},c:N=>.32*N('n')},
 invis:{cat:'buffs',kind:'s',L:'turn invisible for [s] secs',f:{s:fnum(3,1,6)},c:N=>5/3*N('s')},
 lifesteal:{cat:'buffs',kind:'s',L:'lifesteal for [s] secs',f:{s:fnum(6,1,10)},c:N=>N('s')},
 // objects: make, grab and throw things. "it" is the last object this script made or grabbed
 conj:{cat:'objects',kind:'s',L:'conjure a [k] at [p], [h] m up',f:{k:menu(Object.fromEntries(Object.entries(OBJS).map(([k,v])=>[k,v.n])),'boulder'),p:pos('spot'),h:fnum(1,0,12)},c:(N,v)=>OBJS[v.k].c+N('h')*.3},
 grab:{cat:'objects',kind:'s',L:'grab the nearest boulder within [r] m',f:{r:fnum(10,2,30)},c:N=>3+N('r')/5,note:'tears one from the ground if none is near'},
 orbit:{cat:'objects',kind:'s',L:'spin it around [p] for [s] secs, [r] m out',f:{p:pos('me'),s:fnum(2,.5,10),r:fnum(2.5,1,8)},c:N=>1+N('s')*.8,note:'it bumps enemies it touches'},
 launch:{cat:'objects',kind:'c',L:'launch it at [p]',f:{p:pos('aim')},c:()=>4},
 hold:{cat:'objects',kind:'s',L:'freeze it in midair',c:()=>2},
 drop:{cat:'objects',kind:'c',L:'release it',c:()=>2,note:'blocks inside run where it lands'},
 shatter:{cat:'objects',kind:'c',L:'shatter it into [n] pieces',f:{n:fnum(12,2,40)},c:N=>2+N('n')*.4,mult:()=>1,note:'blocks inside run on each enemy hit'},
 seek:{cat:'objects',kind:'c',L:'send it after enemies for [s] secs',f:{s:fnum(8,1,20)},c:N=>3+N('s')*.6,note:'runs alongside the rest of the spell'},
 moveit:{cat:'objects',kind:'s',L:'move it to [p] over [s] secs',f:{p:pos('aim'),s:fnum(1,0,5)},c:()=>1},
 itpos:{cat:'objects',kind:'r',L:'its position'},
 itnear:{cat:'objects',kind:'b',L:'enemy within [r] m of it?',f:{r:fnum(2.5,0,20)}},
 // arcane: water, lightning, portals, illusions and curses
 bubble:{cat:'magic',kind:'s',L:'trap in a water bubble for [s] secs',f:{s:fnum(3,1,6)},c:N=>3*N('s'),note:'lifts them up and soaks them'},
 soak:{cat:'magic',kind:'s',L:'soak with water for [s] secs',f:{s:fnum(5,1,10)},c:N=>.4*N('s')},
 electrify:{cat:'magic',kind:'s',L:'electrify for [n] damage',f:{n:fnum(10,1,40)},c:N=>dmgCost(N('n'))+2,note:'double on soaked enemies, and it jumps through water'},
 portals:{cat:'magic',kind:'s',L:'open two portals [d] m apart at [p] for [s] secs',f:{d:fnum(10,4,30),p:pos('aim'),s:fnum(10,2,30)},c:N=>6+N('s')*.5+N('d')*.2,note:'what flies in one comes out the other, forever; then the spell spot points at the first'},
 decoys:{cat:'magic',kind:'s',L:'make [n] copies of me for [s] secs',f:{n:fnum(5,1,8),s:fnum(6,1,15)},c:N=>2*N('n')+.6*N('s'),note:'enemies chase the copies'},
 morph:{cat:'magic',kind:'s',L:'turn into a [k] for [s] secs',f:{k:menu(MORPHS,'frog'),s:fnum(4,1,8)},c:N=>3*N('s'),note:'it can’t attack or cast'},
 deflect:{cat:'magic',kind:'s',L:'stop the incoming projectile',c:()=>2,note:'only in a “projectile comes near” script'},
 // summon and build at any place
 summon:{cat:'summon',kind:'s',L:'summon [n] [a] at [p]',f:{n:fnum(1,1,10),a:menu(Object.fromEntries(Object.keys(ANIMALS).map(k=>[k,ANIMALS[k].n])),'chicken'),p:pos('spot')},c:(N,v)=>summonCost(N('n'),v.a)},
 build:{cat:'build',kind:'s',L:'build a [b] at [p]',f:{b:menu(Object.fromEntries(Object.keys(BUILDS).map(k=>[k,BUILDS[k].n])),'wall'),p:pos('spot')},c:(N,v)=>BUILDS[v.b].c},
 csummon:{cat:'summon',kind:'s',L:'summon [n] of my [d] at [p]',f:{n:fnum(1,1,10),d:{type:'creature'},p:pos('spot')},c:(N,v)=>{const d=designByName(v.d,'creature');if(!d)return 0;const n=Math.round(N('n'));return Math.round(n*designCost(d).total*(1+.15*(n-1))*10)/10}},
 myproj:{cat:'shapes',kind:'c',L:'launch my [d] toward [p]',f:{d:{type:'projectile'},p:pos('aim')},c:(N,v)=>{const d=designByName(v.d,'projectile');return d?designCost(d).total:2},note:'what’s inside happens where it hits'},
 cbuild:{cat:'build',kind:'s',L:'build my [d] at [p]',f:{d:{type:'structure'},p:pos('spot')},c:(N,v)=>{const d=designByName(v.d,'structure');return d?designCost(d).total:0}},
 // control
 wait:{cat:'control',kind:'s',L:'wait [s] secs',f:{s:fnum(1,0,10)},c:()=>0},
 repeat:{cat:'control',kind:'c',L:'repeat [n]',f:{n:fnum(3,1,50)},c:()=>.5,mult:(N,b)=>b.a&&b.a.n?10:Math.round(N('n')),note:'a number block counts as 10 at most'},
 forever:{cat:'control',kind:'c',L:'forever',c:()=>.5,mult:()=>20,note:'stops after 20 loops'},
 until:{cat:'control',kind:'c',L:'repeat until [c]',f:{c:BOOL},c:()=>.5,mult:()=>20,note:'20 loops at most'},
 iff:{cat:'control',kind:'c',L:'if [c] then',f:{c:BOOL},c:()=>.5},
 ifelse:{cat:'control',kind:'e',L:'if [c] then',f:{c:BOOL},c:()=>.5},
 waituntil:{cat:'control',kind:'s',L:'wait until [c]',f:{c:BOOL},c:()=>0},
 stop:{cat:'control',kind:'cap',L:'stop [k]',f:{k:menu({me:'this script',all:'this whole spell'})},c:()=>0},
 clone:{cat:'control',kind:'s',L:'cast a copy of this spell from here',c:()=>2,note:'plus the copy’s own cost when it runs'},
 runslot:{cat:'control',kind:'s',L:'cast spell [k] from here',f:{k:{type:'spell'}},c:()=>2,note:'plus that spell’s own cost when it runs'},
 // sensing
 dist:{cat:'sensing',kind:'r',L:'distance to [p]',f:{p:pos('nearest')}},
 count:{cat:'sensing',kind:'r',L:'monsters within [r] m',f:{r:fnum(8,0,80)}},
 thp:{cat:'sensing',kind:'r',L:'health of target'},
 myhp:{cat:'sensing',kind:'r',L:'my health'},
 mymana:{cat:'sensing',kind:'r',L:'my mana'},
 timer:{cat:'sensing',kind:'r',L:'timer'},
 found:{cat:'sensing',kind:'b',L:'found a target?'},
 isboss:{cat:'sensing',kind:'b',L:'target is the Elder?'},
 anynear:{cat:'sensing',kind:'b',L:'monster within [r] m?',f:{r:fnum(5,0,80)}},
 key:{cat:'sensing',kind:'b',L:'key [k] pressed?',f:{k:menu({KeyF:'f',KeyG:'g',KeyR:'r',ShiftLeft:'shift'})}},
 mdown:{cat:'sensing',kind:'b',L:'mouse down?'},
 // operators
 add:{cat:'ops',kind:'r',L:'[a] + [b]',f:{a:ANY(),b:ANY()}},
 sub:{cat:'ops',kind:'r',L:'[a] − [b]',f:{a:ANY(),b:ANY()}},
 mul:{cat:'ops',kind:'r',L:'[a] × [b]',f:{a:ANY(),b:ANY()}},
 div:{cat:'ops',kind:'r',L:'[a] / [b]',f:{a:ANY(),b:ANY()}},
 rand:{cat:'ops',kind:'r',L:'pick random [a] to [b]',f:{a:ANY(1),b:ANY(10)}},
 gt:{cat:'ops',kind:'b',L:'[a] > [b]',f:{a:ANY(),b:ANY(50)}},
 lt:{cat:'ops',kind:'b',L:'[a] < [b]',f:{a:ANY(),b:ANY(50)}},
 eq:{cat:'ops',kind:'b',L:'[a] = [b]',f:{a:ANY(),b:ANY(50)}},
 and:{cat:'ops',kind:'b',L:'[a] and [b]',f:{a:BOOL,b:BOOL}},
 or:{cat:'ops',kind:'b',L:'[a] or [b]',f:{a:BOOL,b:BOOL}},
 not:{cat:'ops',kind:'b',L:'not [a]',f:{a:BOOL}},
 mod:{cat:'ops',kind:'r',L:'[a] mod [b]',f:{a:ANY(),b:ANY()}},
 round:{cat:'ops',kind:'r',L:'round [a]',f:{a:ANY()}},
 fn:{cat:'ops',kind:'r',L:'[f] of [a]',f:{f:menu({abs:'abs',sqrt:'sqrt',floor:'floor',ceiling:'ceiling',sin:'sin',cos:'cos'}),a:ANY()}},
 // variables and lists
 getv:{cat:'vars',kind:'r',L:'[v]',f:{v:{type:'var'}}},
 setv:{cat:'vars',kind:'s',L:'set [v] to [n]',f:{v:{type:'var'},n:ANY(0)},c:()=>0},
 chv:{cat:'vars',kind:'s',L:'change [v] by [n]',f:{v:{type:'var'},n:ANY(1)},c:()=>0},
 ladd:{cat:'lists',kind:'s',L:'add [n] to [l]',f:{n:ANY(0),l:{type:'list'}},c:()=>0},
 laddm:{cat:'lists',kind:'s',L:'add every monster within [r] m to [l]',f:{r:fnum(10,1,40),l:{type:'list'}},c:()=>1},
 lclear:{cat:'lists',kind:'s',L:'delete all of [l]',f:{l:{type:'list'}},c:()=>0},
 litem:{cat:'lists',kind:'r',L:'item [i] of [l]',f:{i:ANY(1),l:{type:'list'}}},
 llen:{cat:'lists',kind:'r',L:'length of [l]',f:{l:{type:'list'}}},
};
const HATS=['cast','after','rune','hurt','near','death','incoming'];      // set up when you cast
const isStack=t=>['s','c','e','cap'].includes(B[t].kind);
const isRep=t=>['r','b'].includes(B[t].kind);

// ---------- making blocks ----------
function mk(t,v,inn,els){
  const d=B[t],b={t,v:{},a:{}};
  for(const k in d.f||{}){const f=d.f[k];if(f.type==='bool')continue;b.v[k]=f.d??(f.type==='var'?'power':f.type==='list'?'spots':f.type==='msg'?'go':f.type==='spell'?'Fireball':f.type==='creature'?((typeof designs!=='undefined'&&designs.find(x=>x.kind==='creature')||{}).name||''):f.type==='structure'?((typeof designs!=='undefined'&&designs.find(x=>x.kind==='structure')||{}).name||''):'')}
  if(v)for(const k in v){if(v[k]&&typeof v[k]==='object'&&v[k].t)b.a[k]=v[k];else b.v[k]=v[k]}
  if(d.kind==='c'||d.kind==='e')b.in=inn||[];
  if(d.kind==='e')b.else=els||[];
  return b;
}
const R=(t,v)=>mk(t,v);
function S(x,y,...list){return{x,y,list}}

// ---------- cost of a whole program ----------
const rd=x=>Math.round(x*10)/10;
function numDefault(f,v){const n=parseFloat(v);return isFinite(n)?Math.max(f.min,Math.min(f.max,n)):f.d}
function Nfor(b){const d=B[b.t];return k=>{const f=d.f[k];if(b.a&&b.a[k])return f.d;return numDefault(f,b.v[k])}}
const hasPricedRep=b=>!!(b.a&&Object.keys(b.a).some(k=>B[b.t].f[k]&&B[b.t].f[k].type==='num'))&&!!B[b.t].c&&!['repeat','setv','chv','ladd'].includes(b.t);
function textOf(b){
  const d=B[b.t];
  return d.L.replace(/\[(\w)\]/g,(m,k)=>{const f=d.f[k];if(b.a&&b.a[k])return'('+textOf(b.a[k])+')';
    if(f.type==='bool')return'⟨ ⟩';if(f.type==='pos')return POS[b.v[k]]||b.v[k];if(f.type==='menu')return f.opts[b.v[k]]??b.v[k];return b.v[k]})
}
function costList(list,depth,L){let s=0;for(const b of list)s+=costBlock(b,depth,L);return s}
function costBlock(b,depth,L){
  const d=B[b.t];if(!isStack(b.t))return 0;
  const N=Nfor(b),own=d.c?d.c(N,b.v):0;
  if(d.kind==='e'){
    const A=[],E=[];const ca=costList(b.in,depth+1,A),ce=costList(b.else,depth+1,E);
    const tot=own+Math.max(ca,ce);
    L.push([depth,textOf(b)+' … else (the costlier side counts)',tot,d.cat]);L.push(...A,[depth,'else',0,d.cat],...E);return tot;
  }
  if(d.kind==='c'){
    const sub=[];const inner=costList(b.in,depth+1,sub);const m=d.mult?Math.max(0,d.mult(N,b)):1;const tot=own+inner*m;
    L.push([depth,textOf(b)+(m!==1?` (× ${m}${d.note?', '+d.note:''})`:''),tot,d.cat]);L.push(...sub);return tot;
  }
  L.push([depth,textOf(b)+(d.note?` (${d.note})`:'')+(hasPricedRep(b)?' (more if the number is bigger)':''),own,d.cat]);return own;
}
function scriptCost(s,L){const L2=L||[];const h=s.list[0];if(!h||!isStack(h.t)&&B[h.t].kind!=='hat')return 0;
  if(B[h.t].kind!=='hat')return 0;
  const hc=B[h.t].c(Nfor(h),h.v);L2.push([0,textOf(h),hc,'events']);return hc+costList(s.list.slice(1),1,L2)}
function spellCost(sp){
  const lines=[];let total=0;
  for(const s of sp.scripts){const h=s.list[0];if(!h||B[h.t].kind!=='hat')continue;
    if(h.t==='recv'){const L=[];const c=scriptCost(s,L);lines.push([0,`${textOf(h)} (pays ${rd(c)} each time it runs)`,0,'events']);continue}
    total+=scriptCost(s,lines)}
  if(sp.path&&sp.path.on&&typeof pathCost==='function'){const c=pathCost(sp.path);lines.push([0,'Custom path for its flying spells',c,'shapes']);total+=c}
  return{total:rd(total),lines};
}
function warnings(sp){
  const W=[];const targeted=new Set(['bubble','soak','electrify','morph','dmg','shock','burn','poison','drain','slow','blind','flash','knock','pull','freeze','stun','weaken','confuse']);
  const walk=(list,has)=>{for(const b of list){if(b.t==='target1'||b.t==='targetall')has=true;
    if(targeted.has(b.t)&&!has)W.push(`“${textOf(b)}” has nothing to hit. Put it inside a shape, or use a target block first.`);
    if(b.in)walk(b.in,has||B[b.t].cat==='shapes'||['launch','drop','shatter','seek','myproj'].includes(b.t));if(b.else)walk(b.else,has)}};
  const dwalk=list=>{for(const b of list){if((b.t==='csummon'||b.t==='cbuild'||b.t==='myproj')&&!designByName(b.v.d,b.t==='csummon'?'creature':b.t==='myproj'?'projectile':'structure'))W.push(`The design “${b.v.d||'(none)'}” isn’t in your workshop yet.`);if(b.in)dwalk(b.in);if(b.else)dwalk(b.else)}};
  for(const s of sp.scripts)dwalk(s.list);
  let hats=0;
  for(const s of sp.scripts){const h=s.list[0];if(!h)continue;if(B[h.t].kind==='hat'){hats++;walk(s.list.slice(1),['rune','hurt','near'].includes(h.t))}}
  if(!hats)W.push('Add a yellow Events hat block on top, or nothing will run.');
  const loose=sp.scripts.filter(s=>s.list[0]&&B[s.list[0].t].kind!=='hat').length;if(loose)W.push(`${loose} loose ${loose>1?'stacks don’t':'stack doesn’t'} have a hat block, so ${loose>1?'they':'it'} won’t run.`);
  return[...new Set(W)].slice(0,3);
}

// ---------- recipes (her two combos first) ----------
const PRESETS={
 // Sonia's nine spells
 'Boulder sling':{name:'Boulder sling',scripts:[S(20,20,mk('cast'),mk('grab',{r:10}),mk('orbit',{p:'me',s:1.6,r:2.5}),mk('launch',{p:'aim'},[mk('dmg',{n:25}),mk('knock',{n:6})]))]},
 'Stone wall burst':{name:'Stone wall burst',scripts:[S(20,20,mk('cast'),mk('goto',{p:'aim'}),mk('conj',{k:'wall',p:'spot',h:0}),mk('wait',{s:1.5}),mk('shatter',{n:24},[mk('dmg',{n:6}),mk('knock',{n:2})]))]},
 'Storm bubble':{name:'Storm bubble',scripts:[S(20,20,mk('cast'),mk('bolt',{r:25},[mk('bubble',{s:3}),mk('wait',{s:.8}),mk('electrify',{n:12})]))]},
 'Portal loop':{name:'Portal loop',scripts:[S(20,20,mk('cast'),mk('portals',{d:10,p:'aim',s:12}),mk('bolt',{r:60},[mk('dmg',{n:8})]))]},
 'Hanging boulder':{name:'Hanging boulder',scripts:[S(20,20,mk('cast'),mk('goto',{p:'aim'}),mk('conj',{k:'boulder',p:'spot',h:6}),mk('hold'),mk('waituntil',{c:R('itnear',{r:2.5})}),mk('drop',null,[mk('dmg',{n:30}),mk('stun',{s:1})]))]},
 'Mirror veil':{name:'Mirror veil',scripts:[S(20,20,mk('cast'),mk('decoys',{n:5,s:6}),mk('invis',{s:5}))]},
 'Frog curse':{name:'Frog curse',scripts:[S(20,20,mk('cast'),mk('bolt',{r:25},[mk('morph',{k:'frog',s:5})]))]},
 'Arrow ward':{name:'Arrow ward',scripts:[S(20,20,mk('incoming',{r:4}),mk('deflect'),mk('shield',{n:10}))]},
 'Seeking swords':{name:'Seeking swords',scripts:[S(20,20,mk('cast'),mk('repeat',{n:3},[mk('conj',{k:'sword',p:'me',h:2}),mk('seek',{s:8},[mk('dmg',{n:8})]),mk('wait',{s:.2})]))]},
 'Fireball':{name:'Fireball',scripts:[S(20,20,mk('after',{s:1}),mk('bolt',{r:10},[mk('boom')]))]},
 'Disappear':{name:'Disappear',scripts:[S(20,20,mk('after',{s:3}),mk('burst',{a:0},[mk('flash',{s:3})]),mk('summon',{n:10,a:'bee'}),mk('invis',{s:3}))]},
 'Storm volley':{name:'Storm volley',scripts:[S(20,20,mk('cast'),mk('repeat',{n:3},[mk('point',{p:'aim'}),mk('bolt',{r:25},[mk('dmg',{n:10}),mk('shock')]),mk('wait',{s:.3})]))]},
 'Ring of fire':{name:'Ring of fire',scripts:[S(20,20,mk('cast'),mk('repeat',{n:8},[mk('goto',{p:'me'}),mk('turn',{n:45}),mk('move',{n:4}),mk('burst',{a:0},[mk('burn',{s:4})])]))]},
 'Sentry orb':{name:'Sentry orb',scripts:[S(20,20,mk('cast'),mk('glide',{s:1,p:'aim'}),mk('repeat',{n:6},[mk('zap',{r:8},[mk('dmg',{n:5})]),mk('wait',{s:1})]))]},
 'Frost fan':{name:'Frost fan',scripts:[S(20,20,mk('cast'),mk('cone',{r:10},[mk('dmg',{n:15}),mk('slow',{s:3})]))]},
 'Mending light':{name:'Mending light',scripts:[S(20,20,mk('cast'),mk('heal',{n:20}),mk('regen',{s:6}))]},
 'Meteor shower':{name:'Meteor shower',scripts:[S(20,20,mk('cast'),mk('repeat',{n:3},[mk('rain',{p:R('rspot',{r:4,p:'aim'}),a:1},[mk('dmg',{n:10}),mk('burn',{s:4})]),mk('wait',{s:.3})]))]},
 'Growing bolt':{name:'Growing bolt',vars:['power'],scripts:[S(20,20,mk('cast'),mk('setv',{v:'power',n:5}),mk('repeat',{n:4},[mk('point',{p:'nearest'}),mk('bolt',{r:20},[mk('dmg',{n:R('getv',{v:'power'})})]),mk('chv',{v:'power',n:5}),mk('wait',{s:.3})]))]},
 'Panic button':{name:'Panic button',scripts:[S(20,20,mk('hurt'),mk('ifelse',{c:R('lt',{a:R('myhp'),b:40})},[mk('blink',{p:R('rspot',{r:10,p:'me'})}),mk('summon',{n:2,a:'sheep',p:'me'}),mk('heal',{n:15})],[mk('burst',{a:1},[mk('freeze',{s:2})])]))]},
 'Signal flare':{name:'Signal flare',msgs:['flare'],scripts:[S(20,20,mk('cast'),mk('glide',{s:.6,p:'aim'}),mk('bcast',{m:'flare'})),S(20,190,mk('recv',{m:'flare'}),mk('burst',{a:2},[mk('knock',{n:5}),mk('slow',{s:3})]))]},
 'Sky walker':{name:'Sky walker',scripts:[S(20,20,mk('cast'),mk('costume',{k:'ivory'}),mk('say',{t:'Up I go!',s:1.5}),mk('sparkle',{s:6}),mk('levitate',{s:6}))]},
 'Golem guard':{name:'Golem guard',scripts:[S(20,20,mk('cast'),mk('csummon',{n:1,d:'Moss golem',p:'aim'}))]},
 'Crystal turret':{name:'Crystal turret',scripts:[S(20,20,mk('cast'),mk('cbuild',{d:'Crystal turret',p:'aim'}))]},
 'Bramble barrier':{name:'Bramble barrier',scripts:[S(20,20,mk('cast'),mk('cbuild',{d:'Bramble wall',p:'aim'}))]},
 'Quick change':{name:'Quick change',scripts:[S(20,20,mk('cast'),mk('nextcos'),mk('glow',{k:'violet',s:3}),mk('say',{t:R('mycos'),s:2}))]},
 'Dash and hop':{name:'Dash and hop',scripts:[S(20,20,mk('cast'),mk('leap',{n:4}),mk('dash',{n:8}))]},
 'Bramble fort':{name:'Bramble fort',scripts:[S(20,20,mk('cast'),mk('goto',{p:'aim'}),mk('build',{b:'wall'}),mk('build',{b:'hedge'}))]},
 'Wolf pack rune':{name:'Wolf pack rune',scripts:[S(20,20,mk('rune'),mk('summon',{n:2,a:'wolf'}),mk('spread',{a:3},[mk('confuse',{s:4})]))]},
};
const blankSpell=()=>({name:'New spell',vars:['power'],lists:['spots'],msgs:['go'],scripts:[S(20,20,mk('cast'))]});
function norm(sp){sp.vars=sp.vars||['power'];sp.lists=sp.lists||['spots'];sp.msgs=sp.msgs||['go'];if(sp.key===undefined)sp.key='';
  const add=(L,n)=>{if(n&&!L.includes(n))L.push(n)};
  const walk=b=>{if(!b)return;const d=B[b.t];for(const k in d.f||{}){const f=d.f[k];if(f.type==='var')add(sp.vars,b.v[k]);if(f.type==='list')add(sp.lists,b.v[k]);if(f.type==='msg')add(sp.msgs,b.v[k])}
    Object.values(b.a||{}).forEach(walk);(b.in||[]).forEach(walk);(b.else||[]).forEach(walk)};
  for(const s of sp.scripts||[])s.list.forEach(walk);
  if(!sp.vars.length)sp.vars.push('power');if(!sp.lists.length)sp.lists.push('spots');if(!sp.msgs.length)sp.msgs.push('go');
  return sp}

// ---------- spell codes (share by copy and paste) ----------
function sanitizeBlock(b,depth){
  if(!b||typeof b!=='object'||!B[b.t]||depth>30)return null;
  const d=B[b.t],o=mk(b.t);
  for(const k in d.f||{}){const f=d.f[k];
    if(b.a&&b.a[k]){const r=sanitizeBlock(b.a[k],depth+1);if(r&&isRep(r.t))o.a[k]=r}
    if(f.type==='bool'||!b.v||b.v[k]===undefined)continue;
    const v=b.v[k];
    if(f.type==='menu'){if(Object.prototype.hasOwnProperty.call(f.opts,v))o.v[k]=v}
    else if(f.type==='pos'){if(POS[v])o.v[k]=v}
    else if(f.type==='num'){o.v[k]=String(v).slice(0,12)}
    else o.v[k]=String(v).replace(/[<>"'&]/g,'').slice(0,24)||o.v[k];
  }
  if(o.in)o.in=(b.in||[]).map(x=>sanitizeBlock(x,depth+1)).filter(x=>x&&isStack(x.t));
  if(o.else)o.else=(b.else||[]).map(x=>sanitizeBlock(x,depth+1)).filter(x=>x&&isStack(x.t));
  return o;
}
function sanitizeSpell(s){
  if(!s||!Array.isArray(s.scripts))return null;
  const clean=n=>String(n).replace(/[^\w \-]/g,'').slice(0,20);
  const sp={name:String(s.name||'Shared spell').replace(/[<>]/g,'').slice(0,24),key:validKey(s.key)?s.key:'',vars:(s.vars||[]).map(clean).filter(Boolean).slice(0,20),lists:(s.lists||[]).map(clean).filter(Boolean).slice(0,10),msgs:(s.msgs||[]).map(clean).filter(Boolean).slice(0,20),scripts:[]};
  let count=0;const cnt=b=>{count++;(b.in||[]).forEach(cnt);(b.else||[]).forEach(cnt);Object.values(b.a||{}).forEach(cnt)};
  for(const sc of s.scripts.slice(0,30)){const list=(sc.list||[]).map(b=>sanitizeBlock(b,0)).filter(Boolean);if(!list.length)continue;
    list.forEach(cnt);sp.scripts.push({x:Math.max(0,Math.min(1800,+sc.x||20)),y:Math.max(0,Math.min(1800,+sc.y||20)),list})}
  if(count>500||!sp.scripts.length)return null;
  if(s.path&&typeof sanitizePath==='function')sp.path=sanitizePath(s.path);
  return norm(sp);
}
const validKey=k=>typeof k==='string'&&/^(Key[A-Z]|Digit\d|Mouse[0-4]|F\d{1,2}|Shift(Left|Right)|Control(Left|Right)|Alt(Left|Right)|Backquote|Minus|Equal|BracketLeft|BracketRight|Backslash|Semicolon|Quote|Comma|Period|Slash|Tab|CapsLock|Enter|Numpad\d)$/.test(k);
function usedDesigns(sp){const out=new Set();const w=list=>{for(const b of list){if((b.t==='csummon'||b.t==='cbuild'||b.t==='myproj')&&b.v.d)out.add(b.v.d);if(b.in)w(b.in);if(b.else)w(b.else)}};for(const s of sp.scripts)w(s.list);return designs.filter(d=>out.has(d.name))}
const encodeSpell=sp=>'SPELL1:'+btoa(unescape(encodeURIComponent(JSON.stringify({...sp,designs:usedDesigns(sp)}))));
function decodeSpell(t){try{t=String(t).trim();if(t.startsWith('SPELL1:'))t=t.slice(7);const raw=JSON.parse(decodeURIComponent(escape(atob(t))));const s=sanitizeSpell(raw);if(s)s.designs=(Array.isArray(raw.designs)?raw.designs:[]).slice(0,20).map(sanitizeDesign).filter(Boolean);return s}catch(e){return null}}

// demo: no custom buildings or custom creatures to summon
const DEMO_OFF=['csummon','cbuild'];
function demoUses(sp){let hit=false;const w=l=>{for(const b of l||[]){if(DEMO_OFF.includes(b.t))hit=true;w(b.in);w(b.else)}};for(const s of (sp&&sp.scripts)||[])w(s.list);return hit}
