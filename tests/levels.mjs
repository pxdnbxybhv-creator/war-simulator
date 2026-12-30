import assert from 'node:assert/strict';
import {LEVELS,DEFAULT_SANDBOX,challengeFieldAt} from '../levels.js';
import {UNIT_BY_ID as t} from '../units.js';
import {createChallengeField} from '../fields.js';
import {Scene} from '../vendor/three.module.min.js';
import {BattleSim} from '../sim.js';
import {makeTerrain} from '../world.js';

const rounds = [], names = new Set(), seenTypes = new Set(), mapCount = Object.create(null);
for (const [i,l] of LEVELS.entries()){
  assert(l.name&&l.description&&l.mapNote);assert(!names.has(l.id));names.add(l.id);
  assert(['plain','hill','town','river'].includes(l.map));mapCount[l.map]=(mapCount[l.map]||0)+1;
  const enemyCost=l.enemy.reduce((s,e)=>s+t[e.type].cost,0);
  assert(l.enemy.length>=2&&l.enemy.length<=180); assert(l.enemy.filter(e=>t[e.type].era==='modern').length<=5);
  assert(l.budget>=enemyCost*.70&&l.budget<=enemyCost*1.90);assert(!i||l.budget>LEVELS[i-1].budget);
  const coords=new Set();const terrain=makeTerrain(l.map);
  for (const e of l.enemy){
    assert(t[e.type]);seenTypes.add(e.type);const key=e.x+','+e.z;assert(!coords.has(key));coords.add(key);
    assert(!terrain.isObstacle(e.x,e.z,t[e.type].radius));
    assert(e.z < 0 && e.z>=-42 && Math.abs(e.x)<=42);
    for (const p of l.enemy) if(e!==p)assert(Math.hypot(e.x-p.x,e.z-p.z)>t[e.type].radius+t[p.type].radius);
  }
  assert.equal(challengeFieldAt(l,44,44),1);
  for (const f of l.fields){
    assert(f.r>=2&&f.r<=15);assert(Math.abs(f.x)+f.r<=44&&Math.abs(f.z)+f.r<=44);
    assert(f.tempo>=.55&&f.tempo<=1.5); assert.equal(challengeFieldAt(l,f.x,f.z),f.tempo);
    const justInside=challengeFieldAt(l,f.x+f.r*.999,f.z);
    assert(Math.abs(justInside-1)<.005);
  }
  // Rendering contract: decals are swapped/disposed without accumulating scene nodes.
  const scene=new Scene();const v=createChallengeField(scene,(x,z)=>.01*x+.01*z);
  v.setLevel(l);v.update(1/60);
  assert.equal(scene.children[0].children.length,l.fields.length*2);
  for(const m of scene.children[0].children){assert(m.geometry.attributes.position.count>0);assert(Number.isFinite(m.geometry.boundingSphere.radius));}
  v.setLevel(null);assert.equal(scene.children[0].children.length,0);v.dispose();assert.equal(scene.children.length,0);
  rounds.push({id:l.id,map:l.map,budget:l.budget,enemyCost,units:l.enemy.length});
}
for(const iconic of ['guard','blade','bow','giant','mammoth','spark','bell','frost','hex','oracle','pulse','prism'])assert(seenTypes.has(iconic));
assert(seenTypes.size>=24);assert.equal(Object.keys(mapCount).length,4);assert(Object.values(mapCount).every(x=>x===2));
assert(DEFAULT_SANDBOX.red.length>=14&&DEFAULT_SANDBOX.blue.length<=18);
for(const m of Object.keys(mapCount)){
  const board=makeTerrain(m); const sim=new BattleSim({terrainHeight:board.heightAt,isObstacle:board.isObstacle});
  for(const [s,us] of [DEFAULT_SANDBOX.blue,DEFAULT_SANDBOX.red].entries())for(const u of us){
    assert(!board.isObstacle(u.x,u.z,t[u.type].radius));assert(sim.addUnit(u.type,s,u.x,u.z));
    for(const p of us)if(p!==u)assert(Math.hypot(p.x-u.x,p.z-u.z)>t[u.type].radius+t[p.type].radius);
  }
  assert.equal(sim.getSummary().cost[0],sim.getSummary().cost[1]);
}
assert.deepEqual(DEFAULT_SANDBOX.red,DEFAULT_SANDBOX.blue.map(u=>({type:u.type,x:-u.x,z:-u.z})));
assert.equal(challengeFieldAt(null,0,0),1);
console.table(rounds);

// Reproducible no-input test in the real arcade rules, NOT a player win rate.
// Several distinct budget-compliant fictional lineups per stage; no random rerolls.
// Enemies are added first, matching how the challenge encounter is initialized.
const archetypes=[
  ['guard','bow','guard','blade'],['blade','bow','frost','guard'],
  ['hex','guard','frost','bow'],['spark','guard','bell','bow'],
  ['giant','oracle','guard','frost'],['mammoth','bow','guard','frost'],
  ['pulse','guard','bell','bow'],['prism','oracle','spark','guard'],
  ['guard','guard','guard','guard'],
  ['blade','blade','blade','blade'],['bow','bow','bow','bow'],
  ['spark','hex','frost','blade'],
  ['sentinel','skater','horn','oak','ibex'],['cinder','lantern','ribbon','drumtower','flint'],
  ['smokesuit','gong','firebird','blade'],['thorn','sage','mirror','wisp'],
  ['golem','elk','eclipse','guard'],['mammoth','golem','skater','cinder']
];
function fill(order,budget){
  const out=[]; let left=budget,k=0,m=0;
  while(left>=65&&out.length<22){
    let found=null;
    for(let j=0;j<order.length;j++,k++){
      const id=order[k%order.length];if(t[id].cost<=left&&(t[id].era!=='modern'||m<5)){found=id;k++;break;}
    }
    if(!found){if(left>=65)found='guard';else break;}
    out.push(found);left-=t[found].cost;if(t[found].era==='modern')m++;
  }return out;
}
export function runTrial(l,order){
  const land=makeTerrain(l.map);
  const sim=new BattleSim({seed:1905,terrainHeight:land.heightAt,isObstacle:land.isObstacle,terrainModifier:land.terrainFactor,fieldAt:(x,z)=>challengeFieldAt(l,x,z)});
  for(const e of l.enemy)assert(sim.addUnit(e.type,1,e.x,e.z));
  const roster=fill(order,l.budget);
  for(const [k,id] of roster.entries()){
    const col=(k%5)-Math.min(4,roster.length-1)/2,row=Math.floor(k/5);
    assert(sim.addUnit(id,0,col*3.3,10+row*3.8));
  }
  assert(sim.start());for(let n=0;n<600&&sim.phase==='battle';n++)sim.step(.5);
  assert.notEqual(sim.phase,'battle');
  return {winner:sim.winner,units:roster};
}
const scores=[];
for(const l of LEVELS) {
  const outcomes=archetypes.map(a=>runTrial(l,a));
  const wins=outcomes.filter(o=>o.winner===0);
  assert(wins.some(o=>o.units.every(id=>t[id].era!=='modern')),l.name+': needs at least one independently winnable non-tech build.');
  scores.push({name:l.name,wins:wins.length,losses:outcomes.filter(o=>o.winner===1).length,draws:outcomes.filter(o=>o.winner==='draw').length});
}
console.table(scores);console.log('All level, budget, field geometry and accessibility checks passed.');
