// Node-level geometry checks. Browser GPU renders are verified independently.
import assert from 'node:assert/strict';
import {Scene} from '../vendor/three.module.min.js';
import {makeTerrain,createWorld} from '../world.js';

for (const map of ['plain','hill','town','river']) {
  const scene=new Scene(), world=createWorld(scene,map), ground=world.groundMesh;
  assert.equal(world.map,map); assert(ground.isMesh);
  assert.notEqual(ground.geometry.getAttribute('position').count,0);
  let top=-Infinity,bottom=Infinity,obstacles=0,wet=0;
  const pure=makeTerrain(map);
  for (let x=-40;x<=40;x+=2) for (let z=-40;z<=40;z+=2) {
    const h=world.heightAt(x,z); assert(Number.isFinite(h));assert.equal(h,pure.heightAt(x,z));
    top=Math.max(top,h);bottom=Math.min(bottom,h);
    if (world.isObstacle(x,z)) {obstacles++;assert(world.isObstacle(x,z,.6));}
    if (map==='town'&&Math.abs(x)<17) assert(!world.isObstacle(x,z,.8),'Town plaza must be open');
    const cost=world.terrainFactor(x,z); assert(cost>0&&cost<=1);
    if(cost<1)wet++;
  }
  assert.equal(obstacles>0,map==='town');assert.equal(wet>0,map==='river');
  if(map==='hill')assert(top-bottom>9);
  if(map==='plain')assert(top-bottom<3);
  for(const v of [0,.016,1.5,38])world.update(.016,v);
  if (map==='river')assert.equal(scene.getObjectByName('RunningShallows').material.uniforms.time.value,38);
  world.dispose();assert.equal(scene.children.length,0,'disposal should remove lights, scenery and sky');
}
assert.equal(makeTerrain('not-a-map').map,'plain');
console.log('World: four deterministic biomes, open runtime, elevation, town access, moving river and disposal OK.');
