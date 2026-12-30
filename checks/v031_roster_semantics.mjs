/** V0.3.1 regression: preserve V0.3 numbers, unique labels must be actual used actions.
 * Baseline hash captured exclusively from the pre-edit local V0.3 normalized metadata.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {UNIT_TYPES, UNIT_BY_ID} from '../units.js';
import {BattleSim} from '../sim.js';
const before='2d6cb63e71fd26ba58a53192a44558fed670db19c4ce33013f14838606ac5c98';
const nums=['cost','maxHp','speed','range','damage','cooldown','radius','height','abilityCooldown','armor','magicResist','tier','strengthScore'];
const projection=UNIT_TYPES.map(u=>[u.id,u.era,u.kind,u.archetype,u.rider,u.damageType,...nums.map(k=>u[k])]);
const hash=createHash('sha256').update(JSON.stringify(projection,null,2)+'\n').digest('hex');
assert.equal(hash,before,'V0.3 numerical/role properties changed');
assert.equal(UNIT_TYPES.length,32);
assert.equal(new Set(UNIT_TYPES.map(u=>u.attackName)).size,32,'normal attack labels must identify all 32 units');
assert.equal(new Set(UNIT_TYPES.map(u=>u.abilityName)).size,32,'skill labels must identify all 32 units');
assert.equal(new Set(UNIT_TYPES.flatMap(u=>[u.attackName,u.abilityName])).size,64,'all basic and skill labels must be unambiguous');

const close=(a,b)=>Math.abs(a-b)<1e-6;
const tested=[];
for(const u of UNIT_TYPES){
 const text=u.attackDescription, typ=u.damageType==='magic'?'魔法':'物理';
 assert(text.includes(u.attackName),u.id+' description missing its own action name');
 assert(text.includes(typ)&&text.includes(String(u.damage))&&text.includes(String(u.range))&&text.includes(String(u.cooldown)),u.id+' description missing canonical damage/type/range/period');
 assert(u.skillDescription.includes(String(u.abilityCooldown))&&u.skillDescription.includes('冷却'),u.id+' skill description missing CD');
 if(['giant','mammoth','spark'].includes(u.archetype))assert(text.includes('36%')&&text.includes('4 个'),u.id+' splash description mismatch');
 if(u.archetype==='frost')assert(text.includes('40%')&&text.includes('2.2'),u.id+' slow description mismatch');
 if(u.archetype==='hex')assert(text.includes('5%')&&text.includes('25'),u.id+' health-bonus description mismatch');
 if(u.archetype==='oracle')assert(text.includes('14')&&text.includes('7.5'),u.id+' heal description mismatch');
 const s=new BattleSim();const a=s.addUnit(u.id,0,0,2),t=s.addUnit('giant',1,0,0);
 s.start();s.setPossessed(a.id);a._cd=0;a._skill=99;t._cd=t._skill=99;
 s.setInput({yaw:a.yaw,attack:true});s.step(1/30);s.setInput({yaw:a.yaw});
 for(let n=0;n<16;n++)s.step(1/30);
 const f=a.lastAttackFeedback,hit=s.events.find(e=>e.sourceId===a.id&&e.action==='attack'&&e.status==='hit');
 assert(f?.status==='hit'&&f.message.includes(u.attackName),u.id+' actual action feedback uses wrong name: '+JSON.stringify(f));
 assert(hit?.attackName===u.attackName,u.id+' event has wrong name: '+JSON.stringify(hit));
 const expect=(u.damage+(u.archetype==='hex'?Math.min(25,t.maxHp*.05):0))*(1-(u.damageType==='magic'?t.magicResist:t.armor));
 assert(close(t.maxHp-t.hp,expect),u.id+' unchanged HP semantics mismatch: '+(t.maxHp-t.hp)+' vs '+expect);
 tested.push({id:u.id,action:u.attackName,net:Math.round(expect*100)/100});
}
console.table(tested);
console.log('PASS: all 32 normal names and skill names unique; 32 actual applied actions match labels and pre-V0.3.1 numerical HP formulas. All pre-change roster values identical.');
