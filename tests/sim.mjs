import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { BattleSim } from '../sim.js';
import {UNIT_TYPES,UNIT_BY_ID,TEAM_CAP} from '../units.js';
let assertions=0, groups=0;
const ok=(v,msg)=>{assert.ok(v,msg);assertions++;};
const eq=(a,b,msg)=>{assert.deepEqual(a,b,msg);assertions++;};
const test=(name,fn)=>{fn();groups++;console.log('✓',name);};
const go=(s,n)=>{for(let i=0;i<n;i++)s.step(1/30);};
test('roster IDs, readable info, safe stats',()=>{
  eq(new Set(UNIT_TYPES.map(t=>t.id)).size,UNIT_TYPES.length);
  for(const u of UNIT_TYPES){ok(u.name.length>1);ok(u.description.length>6);ok(u.cost>0&&u.maxHp>0&&u.range>0&&u.cooldown>0);ok(u.radius>0&&u.height>u.radius);eq(UNIT_BY_ID[u.id],u);}
});
test('eras are rosters, not a power ladder',()=>{
 eq(Object.fromEntries(['classic','powder','magic','modern'].map(k=>[k,UNIT_TYPES.filter(t=>t.era===k).length])),{classic:10,powder:10,magic:10,modern:2});
 ok(UNIT_BY_ID.giant.maxHp>UNIT_BY_ID.pulse.maxHp&&UNIT_BY_ID.giant.cost>UNIT_BY_ID.pulse.cost);
 ok(UNIT_TYPES.filter(x=>x.rider).length>=20);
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
 s.setInput({yaw:0,attack:true});s.setInput({yaw:0,attack:false});s.step(1/30);ok(b.hp<before);
 a._skill=0;s.setInput({yaw:0,ability:true});s.step(1/30);ok(a.haste>0);ok(a.skillReadyIn>0);eq(a.abilityReady,false);
 ok(s.setOrder(0,2,2));eq(s.setOrder(-1,0,0),false);ok(s.setPossessed(null));eq(s.possessedId,null);
});
test('both sides resolve hits in same tick; no permanent ghost possession',()=>{
 const s=new BattleSim();let a=s.addUnit('blade',0,0,0),b=s.addUnit('blade',1,0,1);
 s.start();s.setPossessed(a.id);s.setInput({yaw:0,attack:true});
 for(const e of [a,b]){e.hp=1;e._cd=0;e._skill=20;}
 s.step(1/30);eq(s.phase,'over');eq(s.winner,'draw');eq(s.getSummary().alive,[0,0]);eq(s.possessedId,null);
});
test('terrain modifiers safe and gameplay-affecting',()=>{
 function clock(mult){let s=new BattleSim({fieldAt:()=>mult,terrainHeight:()=>NaN});let a=s.addUnit('bow',0,-20,-20);s.addUnit('guard',1,20,20);s.start();s.setPossessed(a.id);a._cd=3;a._skill=4;go(s,30);ok(Number.isFinite(a.y));return a._cd;}
 ok(clock(.6)>clock(1.4));ok(Number.isFinite(clock(NaN)));
});
test('all roster signatures produce effect and expire',()=>{
 for(const t of UNIT_TYPES){const s=new BattleSim();let u=s.addUnit(t.id,0,0,-1),v=s.addUnit('giant',1,0,1); s.start();
   s.setPossessed(u.id);u.hp=u.maxHp*.6;u._cd=3;v._cd=3;s.setInput({yaw:0,ability:true});go(s,1);
   ok(u.skillReadyIn>0,t.id+' skill cooldown');ok(s.events.some(e=>e.kind==='skill'&&e.sourceId===u.id),t.id+' event');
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
 ok(s.events.length<=300);console.log('  CPU-only sim benchmark:',(elapsed/420).toFixed(2),'ms/tick, 360 initial figures (not device FPS)');
});
console.log(groups,'scenarios,',assertions,'assertions passed.');
