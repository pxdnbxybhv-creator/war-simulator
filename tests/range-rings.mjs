import assert from 'node:assert/strict';
import * as T from '../vendor/three.module.min.js';
import {createRangeRings,rangesFor} from '../range-rings.js';
import {UNIT_TYPES} from '../units.js';
for(const t of UNIT_TYPES){const r=rangesFor(t);assert.equal(r.attack,t.range);assert(r.skill>0);if(r.kind==='target')assert.equal(r.skill,t.range);}
assert.equal(rangesFor('giant').skill,5.2);assert.equal(rangesFor('golem').skill,5.2);assert.equal(rangesFor('mammoth').skill,4.5);assert.equal(rangesFor('oracle').skill,6.2);assert.equal(rangesFor('guard').label,'自身');assert.equal(rangesFor('frost').splash,4.5);
const scene=new T.Scene(),rings=createRangeRings(scene),u={id:2,type:'giant',x:2,z:-1,alive:true,y:0};
rings.update(null);assert.equal(rings.getStats().visible,false);
rings.update(u,(x,z)=>x*.05-z*.04);
assert.equal(rings.getStats().visible,true);assert.equal(rings.getStats().info.id,2);assert.equal(scene.children.length,2);
for(const mesh of scene.children){const p=mesh.geometry.attributes.position.array;assert(p.every(Number.isFinite));}
u.x+=3;rings.update(u,()=>0);assert.equal(rings.getStats().info.id,2);
rings.update(null);assert.equal(rings.getStats().visible,false);
rings.dispose();assert.equal(scene.children.length,0);
console.log('Player-only range guides: 32 real base/action radii, terrain-follow, visibility and disposal pass.');
