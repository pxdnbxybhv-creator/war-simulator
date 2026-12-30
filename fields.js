// Terrain-following magic-inlaid stone. Purely illustrative fantasy status markers.
import * as THREE from './vendor/three.module.min.js';

export function createChallengeField(scene,heightAt=()=>0) {
  const group=new THREE.Group();
  group.name='场地节律符纹';
  scene.add(group);
  let objects=[], time=0;

  function clear(){
    for (const {mesh} of objects){ group.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    objects=[];time=0;
  }
  function draw(f,index) {
    const quick=f.tempo>1;
    const pale=quick?0xffca77:0xceabea;
    const tone=quick?0xd79b40:0x8a68b1;
    // All meshes are generated in world space to follow the terrain relief.
    function shape(color,opacity,lift,construct,pulse) {
      const vert=[];
      const pt=(angle,r) => {
        const x=f.x+Math.cos(angle)*r, z=f.z+Math.sin(angle)*r;
        return [x,heightAt(x,z)+lift,z];
      };
      const tri=(a,b,c)=>vert.push(...a,...b,...c);
      const quad=(a,b,c,d)=>{tri(a,b,c);tri(a,c,d);};
      construct(pt,tri,quad);
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(vert,3));
      geo.computeBoundingSphere();
      const mat=new THREE.MeshBasicMaterial({color,transparent:true,opacity,depthWrite:false,
        side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,toneMapped:false});
      const mesh=new THREE.Mesh(geo,mat); mesh.name=f.label; mesh.renderOrder=2; group.add(mesh);
      objects.push({mesh,index,pulse,opacity});
    }
    const slices=64,tau=2*Math.PI, w=f.r;
    shape(tone,0.15,0.065,(p,t,q)=>{
      for(let i=0;i<slices;i++){
        const a=i*tau/slices,b=(i+1)*tau/slices;
        t(p(0,0),p(a,w*.53),p(b,w*.53));
        q(p(a,w*.53),p(a,w*.985),p(b,w*.985),p(b,w*.53));
      }
    },false);
    shape(pale,0.77,0.083,(p,t,q)=>{
      for(let i=0;i<slices;i++){
        const a=i*tau/slices,b=(i+1)*tau/slices;
        q(p(a,w*.966),p(a,w),p(b,w),p(b,w*.966));
        if(i%8<5) q(p(a,w*.87),p(a,w*.883),p(b,w*.883),p(b,w*.87));
      }
      for(let i=0;i<8;i++){
        const a=i*tau/8;
        // Quick fields: outward chevrons. Slow fields: inward chevrons.
        const back=quick?.69:.82, tip=quick?.82:.69;
        t(p(a-.04,w*back),p(a,w*tip),p(a,w*(tip+back)/2));
        t(p(a+.04,w*back),p(a,w*tip),p(a,w*(tip+back)/2));
      }
      for(let i=0;i<4;i++) {
        const a=i*tau/4;
        t(p(a,w*.38),p(a-.2,w*.11),p(a+.2,w*.11));
      }
    },true);
  }
  return {
    setLevel(level){clear();for(const [i,f] of (level?.fields??[]).entries())draw(f,i);},
    update(dt){time+=Math.min(.1,dt||0);for(const p of objects)if(p.pulse)p.mesh.material.opacity=p.opacity+.07*Math.sin(time*1.9+p.index);},
    dispose(){clear();scene.remove(group);}
  };
}
