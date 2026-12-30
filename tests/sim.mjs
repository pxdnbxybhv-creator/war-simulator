import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { BattleSim, EVENT_HISTORY_LIMIT } from '../sim.js';
import {UNIT_TYPES,UNIT_BY_ID,TEAM_CAP} from '../units.js';
let assertions=0, groups=0;
const ok=(v,msg)=>{assert.ok(v,msg);assertions++;};
const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);assertions++;};
const test=(name,fn)=>{fn();groups++;console.log('✓',name);};
const go=(s,n)=>{for(let i=0;i<n;i++)s.step(1/30);};
test('roster IDs, readable info, safe stats',()=>{
  eq(new Set(UNIT_TYPES.map(t=>t.id)).size,UNIT_TYPES.length);
  for(const u of UNIT_TYPES){ok(u.name.length>1);ok(u.description.length>6);ok(u.attackName.length>1&&u.attackDescription.length>15&&u.skillDescription.length>15);ok(u.cost>0&&u.maxHp>0&&u.range>0&&u.cooldown>0);ok(u.radius>0&&u.height>u.radius);eq(UNIT_BY_ID[u.id],u);}
});
test('each of the 32 units has an independent action and skill identity',()=>{
 eq(new Set(UNIT_TYPES.flatMap(t=>[t.attackName,t.abilityName])).size,64);
 eq(new Set(UNIT_TYPES.map(t=>t.description)).size,32);
 eq(UNIT_BY_ID.giant.attackName,'岩拳');
 eq(UNIT_BY_ID.golem.attackName,'晶裂重击');
 eq(UNIT_BY_ID.oak.attackName,'巨枝横扫');
 eq(UNIT_BY_ID.drumtower.attackName,'战鼓震击');
 for(const t of UNIT_TYPES){
   ok(t.attackDescription.startsWith(t.attackName+'：'),t.id+' description names own attack');
   ok(t.attackDescription.includes('基础')&&t.skillDescription.includes('冷却'),t.id+' mechanics disclosed');
   const s=new BattleSim(),u=s.addUnit(t.id,0,0,-.65),v=s.addUnit('giant',1,0,.65);
   s.start();s.setPossessed(u.id);u._cd=0;u._skill=100;v._cd=100;v._skill=100;
   s.setInput({yaw:0,attack:true});go(s,9);
   eq(u.attackName,t.attackName);eq(u.abilityName,t.abilityName);
   ok(s.events.some(e=>e.action==='attack'&&e.status==='hit'&&e.sourceId===u.id&&e.attackName===t.attackName),t.id+' actual attack event');
   ok(u.lastFeedback.message.startsWith(t.attackName),t.id+' actual player feedback');
 }
});
test('eras are rosters, not a power ladder',()=>{
 eq(Object.fromEntries(['classic','powder','magic','modern'].map(k=>[k,UNIT_TYPES.filter(t=>t.era===k).length])),{classic:10,powder:10,magic:10,modern:2});
 ok(UNIT_BY_ID.giant.maxHp>UNIT_BY_ID.pulse.maxHp&&UNIT_BY_ID.giant.cost>UNIT_BY_ID.pulse.cost);
 ok(UNIT_TYPES.filter(x=>x.rider).length>=20);
});
test('five individual tiers reflect existing stats without a combat multiplier',()=>{
 const labels=['基础','进阶','精锐','英雄','传奇'];
 const groups=labels.map((label,i)=>UNIT_TYPES.filter(u=>u.tier===i+1));
 for(let i=0;i<groups.length;i++){
  ok(groups[i].length>=2);
  for(const u of groups[i]){
   eq(u.tierName,labels[i]);ok(Number.isFinite(u.strengthScore)&&u.strengthScore>0);
   if(i>0)ok(u.strengthScore>Math.max(...groups[i-1].map(v=>v.strengthScore)));
  }
 }
 ok(UNIT_BY_ID.skater.tier<UNIT_BY_ID.sentinel.tier);
 ok(UNIT_BY_ID.pulse.tier<UNIT_BY_ID.giant.tier&&UNIT_BY_ID.prism.tier<UNIT_BY_ID.golem.tier);
 const s=new BattleSim();const unit=s.addUnit('mammoth',0,0,0);eq(unit.tier,UNIT_BY_ID.mammoth.tier);eq(unit.strengthScore,UNIT_BY_ID.mammoth.strengthScore);
});
test('representative adjacent tiers differ in actual solo arcade matches',()=>{
 function match(a,b){
  const s=new BattleSim();s.addUnit(a,0,0,-7);s.addUnit(b,1,0,7);s.start();
  for(let i=0;i<7200&&s.phase==='battle';i++)s.step(1/30);
  return s.winner;
 }
 const ladder=['skater','blade','sentinel','ibex','mammoth'];
 for(let i=0;i<ladder.length;i++)eq(UNIT_BY_ID[ladder[i]].tier,i+1);
 for(let i=1;i<ladder.length;i++){
  eq(match(ladder[i-1],ladder[i]),1);eq(match(ladder[i],ladder[i-1]),0);
 }
 // Tiers guide comparison; no hidden multiplier forces the higher tier to win.
 // This existing self-heal matchup is a real counterexample to a universal order.
 eq(UNIT_BY_ID.blade.tier,2);eq(UNIT_BY_ID.lantern.tier,3);
 eq(match('blade','lantern'),0);
});
test('dual resistance: each action uses only the corresponding defense',()=>{
 const s=new BattleSim();let a=s.addUnit('blade',0,0,0),b=s.addUnit('hex',0,-1,0),t=s.addUnit('sentinel',1,0,1);
 for(const c of UNIT_TYPES){ok(c.armor>=0&&c.armor<=.35);ok(c.magicResist>=0&&c.magicResist<=.35);ok(['physical','magic'].includes(c.damageType));}
 s._damage(a,t,100);ok(Math.abs(s._hurt.get(t)-100*(1-t.armor))<1e-8);
 s._hurt.clear();s._damage(b,t,100);ok(Math.abs(s._hurt.get(t)-100*(1-t.magicResist))<1e-8);
 eq(t.armor,.32);eq(t.magicResist,.02);
});
test('town mask, detours and crest rule',()=>{
 const house=(x,z)=>Math.abs(x)<3.4&&Math.abs(z)<3.4;
 let s=new BattleSim({isObstacle:house}),b=s.addUnit('guard',1,6,0),a=s.addUnit('guard',0,-6,0);
 eq(s.addUnit('guard',0,0,0),null);s.start();s.setPossessed(b.id);s.setInput({yaw:-Math.PI/2,forward:1});
 let tookDamage=false;
 for(let i=0;i<680;i++){s.step(1/30);ok(!house(a.x,a.z)&&!house(b.x,b.z));if(a.hp<145||b.hp<145)tookDamage=true;}ok(tookDamage,'AI detoured around solid house');
 let crest=(x,z)=>Math.abs(z)<1.25?3:0;
 s=new BattleSim({terrainHeight:crest});let p=s.addUnit('bow',0,0,-3),e=s.addUnit('guard',1,0,3);
 eq(s._boardReach(p,e),false,'a painted crest screens direct actions');
 let w=s.addUnit('frost',0,0,-3);eq(s._boardReach(w,e),true,'fantasy sigils ignore crest');
 s.setTerrain(()=>0,house);eq(s._boardReach(w,e),false,'house mask also stops sigils');
});
test('safe setup + caps by seat + remove/refund',()=>{
  const s=new BattleSim();eq(s.start(),false);
  eq(s.addUnit('toString',0,0,0),null);eq(s.addUnit('guard',3,0,0),null);eq(s.addUnit('guard',0,NaN,0),null);
  let u=s.addUnit('guard',0,200,-400);ok(u.x<45&&u.z>-45);eq(s.getSummary().cost[0],65);ok(s.removeUnit(u.id));eq(s.getSummary().cost[0],0);
  for(let t=0;t<2;t++) {for(let i=0;i<5;i++)ok(s.addUnit(i%2?'pulse':'prism',t,i,0));
    eq(s.addUnit('pulse',t,0,0),null);for(let i=5;i<TEAM_CAP;i++)ok(s.addUnit('blade',t,i%20,Math.floor(i/20)));eq(s.addUnit('guard',t,0,0),null);}
  eq(s.getSummary().alive,[180,180]);ok(s.start());eq(s.removeUnit(s.units[0].id),false);eq(s.addUnit('guard',0,0,0),null);
  const before=s.elapsed;s.step(-5);s.step(NaN);s.step(Infinity);eq(s.elapsed,before);s.reset();eq(s.phase,'setup');eq(s.units,[]);eq(s.getSummary().cost,[0,0]);
});
test('camera-consistent FP movement and simultaneous basic attack edge',()=>{
 const s=new BattleSim();let a=s.addUnit('blade',0,0,0),b=s.addUnit('guard',1,0,5);
 ok(!s.setPossessed(a.id));s.start();ok(s.setPossessed(a.id));s.setInput({yaw:0,forward:1});s.step(1/30);ok(a.z>0);
 s.setInput({yaw:0,strafe:1});s.step(1/30);ok(a.x<0);
 a.x=0;a.z=0;b.x=0;b.z=1.4;a._cd=0; const before=b.hp;
 s.setInput({yaw:0,attack:true});s.setInput({yaw:0,attack:false});s.step(1/30);
 eq(b.hp,before);eq(a.attackFx.outcome,'windup');eq(a.actionKind,'attack');ok(a.attackFx.phase< a.attackFx.impactAt);
 go(s,6);ok(b.hp<before);eq(a.attackFx.outcome,'hit');ok(a.attackFx.phase>=a.attackFx.impactAt-1e-8);
 eq(s.playerFeedback.status,'hit');eq(s.playerFeedback.kind,'basic');
 a._skill=0;s.setInput({yaw:0,ability:true});go(s,6);ok(a.haste>0);ok(a.skillReadyIn>0);eq(a.abilityReady,false);
 ok(s.setOrder(0,2,2));eq(s.setOrder(-1,0,0),false);ok(s.setPossessed(null));eq(s.possessedId,null);
});
test('pause input release drops only queued taps and preserves current possession and yaw',()=>{
 const s=new BattleSim(),u=s.addUnit('guard',0,0,0);s.addUnit('giant',1,0,1);
 s.start();s.setPossessed(u.id);u._cd=0;u._skill=0;
 s.setInput({yaw:1,attack:true,ability:true,forward:1});s.clearInput();
 eq(s.possessedId,u.id);eq(s._input.yaw,u.yaw);eq(s._input.attack,false);eq(s._input.ability,false);eq(s._fireTap,false);eq(s._skillTap,false);
 go(s,1);eq(u.attackFx,null);eq(u.skillFx,null);
});
test('both sides resolve hits in same tick; no permanent ghost possession',()=>{
 const s=new BattleSim();let a=s.addUnit('blade',0,0,0),b=s.addUnit('blade',1,0,1);
 s.start();s.setPossessed(a.id);s.setInput({yaw:0,attack:true});
 for(const e of [a,b]){e.hp=1;e._cd=0;e._skill=20;}
 go(s,7);eq(s.phase,'over');eq(s.winner,'draw');eq(s.getSummary().alive,[0,0]);eq(s.possessedId,null);
});
test('net HP settlement accounts for resistance, wards, simultaneous healing and overkill',()=>{
 const s=new BattleSim({terrainHeight:()=>2}),a=s.addUnit('blade',0,0,0),b=s.addUnit('hex',0,1,0);
 const t=s.addUnit('sentinel',1,0,2),h=s.addUnit('oracle',1,1,2);
 t.hp=100;t.ward=1;
 s._damage(a,t,50);s._damage(b,t,30);s._restore(h,t,12);
 const raw=s._hurt.get(t);ok(Math.abs(raw-(50*(1-t.armor)+30*(1-t.magicResist))*.65)<1e-8);
 s._settleHP(t);const hit=s.events.at(-1);
 eq(hit.kind,'damage');eq(hit.amount,100-t.hp);eq(hit.hpBefore,100);eq(hit.hpAfter,t.hp);
 eq(hit.sourceId,null);eq(hit.sourceIds,[a.id,b.id]);eq(hit.team,0);eq(hit.sourceTeam,0);eq(hit.targetTeam,1);eq(hit.targetId,t.id);
 eq(hit.x,t.x);eq(hit.z,t.z);eq(hit.y,2);ok(hit.labelY>hit.y+hit.height);
 eq(s.teamDamage,[hit.amount,0]);
 s._hurt.clear();s._heal.clear();s._hurtSources.clear();s._healSources.clear();t.hp=7;
 s._damage(a,t,500);s._damage(b,t,500);s._restore(h,t,20);s._settleHP(t);
 eq(s.events.at(-1).amount,7);eq(s.events.at(-1).hpAfter,0);eq(s.teamDamage,[hit.amount+7,0]);
 s._hurt.clear();s._heal.clear();s._hurtSources.clear();s._healSources.clear();t.hp=t.maxHp-3;
 s._restore(h,t,60);s._settleHP(t);const heal=s.events.at(-1);
 eq(heal.kind,'heal');eq(heal.amount,3);eq(heal.sourceId,h.id);eq(heal.sourceTeam,1);eq(heal.targetTeam,1);
 eq(s.teamHealing,[0,3]);eq(t.hp,t.maxHp);
 // No invented number for an unchanged full-health target.
 s._hurt.clear();s._heal.clear();s._hurtSources.clear();s._healSources.clear();const before=s.events.length;
 s._restore(h,t,99);s._settleHP(t);eq(s.events.length,before);
 // Exactly canceled damage/healing does not create simultaneous fake loss and gain.
 s._hurt.clear();s._heal.clear();s._hurtSources.clear();s._healSources.clear();t.hp=100;
 s._damage(a,t,29);s._restore(h,t,s._hurt.get(t));s._settleHP(t);ok(Math.abs(t.hp-100)<1e-10);eq(s.events.length,before);
});
test('simultaneous two-source overkill emits one actual loss number at contact',()=>{
 const s=new BattleSim(),a=s.addUnit('blade',0,-.65,0),b=s.addUnit('blade',0,.65,0),t=s.addUnit('guard',1,0,1.1);
 s.addUnit('giant',1,0,35);s.start();
 for(const u of s.units){u._cd=100;u._skill=100;}
 a._cd=b._cd=0;t.hp=2;go(s,7);
 eq(t.hp,0);eq(t.alive,false);
 const hits=s.events.filter(e=>e.kind==='damage'&&e.targetId===t.id);
 eq(hits.length,1);eq(hits[0].amount,2);eq(hits[0].sourceIds,[a.id,b.id]);eq(hits[0].sourceId,null);
 eq(s.getSummary().teamDamage,[2,0]);
});
test('integrated every-tick HP reconciliation and source teams in a mixed encounter',()=>{
 const s=new BattleSim();
 for(const side of [0,1])for(let n=0;n<8;n++)s.addUnit(['guard','frost','hex','oracle','giant','blade','spark','oracle'][n],side,(n%4-1.5)*1.6,side===0?(-4-Math.floor(n/4)):(4+Math.floor(n/4)));
 s.start();let last=0;const totals=[0,0],heals=[0,0];
 let damageEvents=0,healingEvents=0;
 for(let k=0;k<900&&s.phase==='battle';k++){
   const before=new Map(s.units.map(u=>[u.id,u.hp]));s.step(1/30);
   const events=s.events.filter(e=>e.id>last);last=s.events.at(-1)?.id??last;
   const receipts=events.filter(e=>e.kind==='damage'||e.kind==='heal');
   eq(new Set(receipts.map(e=>e.targetId)).size,receipts.length);
   for(const u of s.units){
     const old=before.get(u.id),diff=u.hp-old,receipt=receipts.find(e=>e.targetId===u.id);
     if(!diff){ok(!receipt);continue;}
     ok(receipt);eq(receipt.amount,Math.abs(diff));eq(receipt.hpBefore,old);eq(receipt.hpAfter,u.hp);eq(receipt.targetTeam,u.team);
     eq(receipt.kind,diff<0?'damage':'heal');eq(receipt.sourceTeam,diff<0?1-u.team:u.team);
     ok(receipt.sourceIds.length>0&&receipt.sourceIds.every(id=>s.units.find(v=>v.id===id)?.team===receipt.sourceTeam));
     if(diff<0){totals[receipt.sourceTeam]+=receipt.amount;damageEvents++;}else{heals[receipt.sourceTeam]+=receipt.amount;healingEvents++;}
   }
 }
 eq(s.getSummary().teamDamage,totals);eq(s.getSummary().teamHealing,heals);ok(damageEvents>10&&healingEvents>0);
 s.reset();eq(s.getSummary().teamDamage,[0,0]);eq(s.getSummary().teamHealing,[0,0]);eq(s.events,[]);
});
test('setup facing reflects opposite display center and restores defaults',()=>{
 const s=new BattleSim();let blue=s.addUnit('guard',0,0,10);eq(blue.yaw,Math.PI);
 let red=s.addUnit('bow',1,0,-10);eq(Math.abs(blue.yaw),Math.PI);eq(red.yaw,0);
 let other=s.addUnit('blade',1,15,-10);ok(Math.sin(blue.yaw)>0);ok(Math.cos(blue.yaw)<0);
 ok(s.removeUnit(red.id));ok(s.removeUnit(other.id));eq(blue.yaw,Math.PI);
});
test('player intent receipts: miss, out of range, cooldown, no spam, then hit',()=>{
 const s=new BattleSim();let a=s.addUnit('bow',0,0,-20),e=s.addUnit('giant',1,0,20);s.start();s.setPossessed(a.id);
 a._cd=0;a._skill=0;e._cd=100;e._skill=100;
 s.setInput({yaw:0,attack:true});go(s,1);let id=a.attackFx.seq;eq(a.attackFx.outcome,'windup');ok(Number.isFinite(a.attackFx.x));
 s.setInput({yaw:0,attack:false});go(s,8);eq(a.attackFx.outcome,'miss');eq(a.lastFeedback.reason,'range');eq(s.playerFeedback.status,'miss');
 eq(s.events.filter(v=>v.kind==='swing'&&v.actionId===id).length,1);
 a._cd=0;s.setInput({yaw:0,ability:true});go(s,1);let sid=a.skillFx.seq;
 s.setInput({yaw:0,ability:false});go(s,5);eq(a.skillFx.outcome,'miss');eq(a._skill,0);eq(a.lastFeedback.reason,'range');
 ok(s.events.some(v=>v.kind==='skill'&&v.actionId===sid&&v.status==='miss'&&v.affected===0));
 let seq=a.lastFeedback.seq;go(s,30);eq(a.lastFeedback.seq,seq);
 // A new valid request resolves at animation contact, and a second early tap is rejected exactly once.
 e.x=0;e.z=-11;a._cd=0;s.setInput({yaw:0,attack:true});go(s,8);eq(s.playerFeedback.status,'hit');ok(e.hp<e.maxHp);
 s.setInput({});go(s,1);s.setInput({yaw:0,attack:true});go(s,1);
 eq(s.playerFeedback.status,'cooldown');seq=s.playerFeedback.id;go(s,4);eq(s.playerFeedback.id,seq);
 s.setInput({});go(s,32);s.setInput({yaw:0,ability:true});go(s,6);
 eq(a.skillFx.outcome,'cast');ok(a._skill>0);eq(s.playerFeedback.status,'used');
 ok(s.events.some(v=>v.kind==='skill'&&v.status==='cast'&&v.affected>0&&v.sourceId===a.id));
});
test('self-area, protection, speed, curse and healing have distinct actual effects',()=>{
 function setup(type,x,z){
   const s=new BattleSim(),u=s.addUnit(type,0,0,0),e=s.addUnit('giant',1,x,z),ally=s.addUnit('guard',0,1,0);
   s.start();s.setPossessed(u.id);for(const p of s.units){p._cd=100;p._skill=100;}u._skill=0;return {s,u,e,ally};
 }
 let {s,u,e,ally}=setup('mammoth',0,-3);const hp=e.hp;
 s.setInput({yaw:0,ability:true});go(s,6);ok(e.hp<hp);ok(e.slow>0);ok(u._skill>0);eq(u.actionKind,'skill');
 ({s,u,e,ally}=setup('guard',0,20));s.setInput({yaw:0,ability:true});go(s,6);ok(u.ward>0);eq(e.hp,e.maxHp);
 ({s,u,e,ally}=setup('blade',0,20));s.setInput({yaw:0,ability:true});go(s,6);ok(u.haste>0);ok(u._charge>0);
 ({s,u,e,ally}=setup('hex',0,8));s.setInput({yaw:0,ability:true});go(s,6);ok(e.curse>0);ok(e.hp<e.maxHp);
 ({s,u,e,ally}=setup('oracle',0,20));s.setInput({yaw:0,ability:true});go(s,6);eq(u.lastFeedback.status,'no-injury');eq(u._skill,0);eq(s.playerFeedback.status,'no_effect');
 s.setInput({});go(s,25);ally.hp-=40;u.hp-=30;const old=ally.hp;
 s.setInput({yaw:0,ability:true});go(s,6);eq(u.lastFeedback.status,'cast');ok(ally.hp>old);ok(u.hp>u.maxHp-30);ok(u._skill>0);
});
test('terrain modifiers safe and gameplay-affecting',()=>{
 function clock(mult){let s=new BattleSim({fieldAt:()=>mult,terrainHeight:()=>NaN});let a=s.addUnit('bow',0,-20,-20);s.addUnit('guard',1,20,20);s.start();s.setPossessed(a.id);a._cd=3;a._skill=4;go(s,30);ok(Number.isFinite(a.y));return a._cd;}
 ok(clock(.6)>clock(1.4));ok(Number.isFinite(clock(NaN)));
});
test('all roster signatures produce effect and expire',()=>{
 for(const t of UNIT_TYPES){const s=new BattleSim();let u=s.addUnit(t.id,0,0,-1),v=s.addUnit('giant',1,0,1); s.start();
   s.setPossessed(u.id);u.hp=u.maxHp*.6;u._cd=3;v._cd=3;s.setInput({yaw:0,ability:true});go(s,1);eq(u.skillFx.outcome,'windup',t.id+' windup');
   go(s,5);ok(u.skillReadyIn>0,t.id+' skill cooldown');ok(s.events.some(e=>e.kind==='skill'&&e.sourceId===u.id&&e.skillName===t.abilityName),t.id+' named skill event');
   s.setInput({});go(s,3);ok(u.skillReadyIn<t.abilityCooldown);
 }
});
test('multi-seat, deterministic tick results independent of frame size',()=>{
 function run(dt){const s=new BattleSim();for(let k=0;k<2;k++)for(let j=0;j<12;j++)s.addUnit(UNIT_TYPES[j].id,k,j%4*1.7,j/4+(k?6:-6));
 s.start();for(let n=0;n<20/dt;n++)s.step(dt);return [s.getSummary(),...s.units.map(e=>[e.id,e.hp,e.x,e.z])];}
 eq(run(1/30),run(1/60));
});
test('360 figures simulation smoke: legal state, bounded event history',()=>{
 const s=new BattleSim();for(let team=0;team<2;team++)for(let i=0;i<180;i++)s.addUnit(i%7===0?'spark':'guard',team,(i%20-10)*1.4,team===0?(-12+Math.floor(i/20)):(5+Math.floor(i/20)));
 s.start();const t=performance.now();go(s,420);const elapsed=performance.now()-t;
 for(const e of s.units)ok(Number.isFinite(e.x)&&Number.isFinite(e.z)&&Number.isFinite(e.hp)&&e.hp>=0&&e.hp<=e.maxHp);
 ok(s.events.length<=EVENT_HISTORY_LIMIT);console.log('  CPU-only sim benchmark:',(elapsed/420).toFixed(2),'ms/tick, 360 initial figures (not device FPS)');
});
console.log(groups,'scenarios,',assertions,'assertions passed.');
