// Standalone read-only particle renderer tests (no DOM / WebGL required).
import assert from 'node:assert/strict';
import {Scene} from '../vendor/three.module.min.js';
import {UNIT_TYPES} from '../units.js';
import {createCombatEffects,FX_IDENTITIES} from '../effects.js';

const scene=new Scene(),fx=createCombatEffects(scene);
for(const m of fx.group.children)assert(m.geometry.attributes.position.array.every(Number.isFinite));
const units=UNIT_TYPES.map((t,i)=>({id:i+1,type:t.id,x:i%8*4-14,z:Math.floor(i/8)*5-8,yaw:i*.23,team:i%2}));
const events=[];let seq=0;
function event(kind,u,t){return {id:++seq,kind,sourceId:u?.id??null,targetId:t?.id??null,team:u?.team??0,ax:u?.x??0,az:u?.z??0,x:t?.x??u?.x??0,z:t?.z??u?.z??0};}
for(const u of units){const t=units[u.id%units.length];events.push(event('skill',u,t));events.push(event('arc',u,t));}
fx.update(events,units,.016,()=>0,1);
let stats=fx.stats();assert(stats.processed===64&&stats.count>0&&stats.count<=stats.capacity);
assert(stats.drawCalls<=8);
assert(stats.active.snow>0&&stats.active.glow>0&&stats.active.cross>0&&stats.active.shield>0&&stats.active.slash>0);
assert(!Object.keys(stats.active).some(k=>['ring','rune','fracture','hex'].includes(k)),'No ground-wave particle pools');
const old=stats.spawned;
fx.update(events,units,.016,()=>0,1);assert.equal(fx.stats().spawned,old);
for(let b=0;b<30;b++){
 const next=units.flatMap((u,i)=>[event('clash',u,units[(i+1)%units.length]),event('bloom',u,units[(i+1)%units.length])]);
 fx.update(next,units,.016,()=>0,null);assert(fx.stats().count<=stats.capacity);assert(fx.stats().drawCalls<=8);
 for(const m of fx.group.children){assert(m.count<=m.instanceMatrix.count);assert(m.instanceMatrix.array.subarray(0,m.count*16).every(Number.isFinite));}
}
const noMore=[{id:seq}];
for(let i=0;i<120;i++)fx.update(noMore,units,.016,()=>0);
assert.equal(fx.stats().count,0,'decorative objects must decay with time');
fx.reset();assert.equal(fx.stats().count,0);assert.equal(fx.stats().lastId,0);seq=0;
const e=event('skill',units[0],null);fx.update([e],units,0,()=>0);assert(fx.stats().count>0);
fx.update([e],units,0,()=>0);assert.equal(fx.stats().processed,1);
// Every roster id has a distinct authored profile and actually emits a distinct
// material/shape signature at the same position/time (not just a metadata label).
assert.deepEqual(Object.keys(FX_IDENTITIES).sort(),UNIT_TYPES.map(u=>u.id).sort());
assert.equal(new Set(Object.values(FX_IDENTITIES).map(p=>p.motif)).size,32);
const signatures=new Set();
for(const def of UNIT_TYPES){
 fx.reset();
 const a={id:1,type:def.id,x:0,z:0,yaw:.25,team:0},b={id:2,type:'guard',x:2,z:4,yaw:0,team:1};
 fx.update([{id:1,kind:'skill',sourceId:1,targetId:2,ax:0,az:0,x:2,z:4,team:0}], [a,b], .075,()=>0);
 assert(fx.stats().count>0);
 signatures.add(JSON.stringify(fx.group.children.map(m=>[m.name,m.count,Array.from(m.instanceColor.array.subarray(0,m.count*3)).map(n=>Math.round(n*1000))])));
}
assert.equal(signatures.size,32,'Every individual emits a unique shape/color signature');
fx.reset();
// HP receipts may flood the log, but must never consume the effect event quota.
const first={id:1,kind:'skill',sourceId:1,targetId:2,ax:0,az:0,x:2,z:4,team:0};
const receipts=Array.from({length:1024},(_,i)=>({id:i+2,kind:i%2?'heal':'damage',targetId:1}));
fx.update([first,...receipts],units,.016,()=>0,1);
assert.equal(fx.stats().processed,1);assert.equal(fx.stats().lastId,1025);assert(fx.stats().count>0);
fx.dispose();assert.equal(scene.children.length,0);
console.log('Effects: 32 individual material/shape signatures, receipt exclusion, no ground waves, event dedupe, bounded particles, reset and disposal OK.');
