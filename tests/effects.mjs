// Standalone read-only particle renderer tests (no DOM / WebGL required).
import assert from 'node:assert/strict';
import {Scene} from '../vendor/three.module.min.js';
import {UNIT_TYPES} from '../units.js';
import {createCombatEffects} from '../effects.js';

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
fx.dispose();assert.equal(scene.children.length,0);
console.log('Effects: 32 units, unique glyphs, event dedupe, bounded particles, expiration, reset, disposal OK.');
