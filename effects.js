// Original, deliberately theatrical board-game effects. Read-only event consumer.
// All motion, colors and shapes are decorative — no weapon or physical simulation.
import * as T from './vendor/three.module.min.js';
import {UNIT_BY_ID} from './units.js';

const TAU=Math.PI*2, clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b)), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-(1-clamp(t))**3;
const colorCache=new Map();
const C=c=>{if(!colorCache.has(c))colorCache.set(c,new T.Color(c));return colorCache.get(c);};
const PALE='#fff0cf', WHITE='#fff9ec', GOLD='#ffd47d', MINT='#c8ffc9', SEA='#7cf2e2', ICE='#c7f1ff', CYAN='#6cc9f2', PINK='#e7abf4', PURPLE='#944ecf', FIRE='#ff9250', EARTH='#aa8160', SMOKE='#ceb49b';
const styles={
 guard:[GOLD,SEA],blade:['#e9c6a0','#d8f0f1'],bow:['#9fd884','#e8f39d'],giant:[GOLD,EARTH],mammoth:[ICE,'#a9b9ce'],
 spark:[FIRE,'#ffc95a'],bell:[GOLD,'#b3d8c5'],frost:[ICE,CYAN],hex:[PINK,PURPLE],
 oracle:[MINT,GOLD],pulse:[SEA,CYAN],prism:[ICE,'#8b9ee8']
};

// Flat authored symbols. Local xy plane, z about 0. Rotating them 90° makes stamps.
function glyphGeometry(kind){
 const p=[],idx=[]; 
 const point=(x,y)=>{p.push(x,y,0);return p.length/3-1;};
 const tri=(a,b,c)=>idx.push(point(...a),point(...b),point(...c));
 const ribbon=(x1,y1,x2,y2,w1,w2=w1)=>{
   const d=Math.hypot(x2-x1,y2-y1)||1,px=-(y2-y1)/d,py=(x2-x1)/d;
   const a=point(x1+px*w1,y1+py*w1),b=point(x1-px*w1,y1-py*w1),c=point(x2-px*w2,y2-py*w2),d1=point(x2+px*w2,y2+py*w2);
   idx.push(a,b,c,a,c,d1);
 };
 const polar=(a,r)=>[Math.cos(a)*r,Math.sin(a)*r];
 const band=(r1,r2,start=0,end=TAU,n=24,taper=false)=>{
   for(let i=0;i<n;i++){
    const a=mix(start,end,i/n),b=mix(start,end,(i+1)/n);
    const taperAt=t=>.04+.96*Math.max(0,Math.sin(Math.PI*clamp(t)))**.67;
    const q=taper?taperAt(i/n):1,q2=taper?taperAt((i+1)/n):1;
    const p0=polar(a,mix(r2,r1,q)),p1=polar(a,r2),p2=polar(b,r2),p3=polar(b,mix(r2,r1,q2));
    tri(p0,p1,p2);tri(p0,p2,p3);
   }
 };
 const polygon=(n,r,phase,w)=>{
  for(let i=0;i<n;i++){const a=polar(phase+TAU*i/n,r),b=polar(phase+TAU*(i+1)/n,r);ribbon(...a,...b,w);}
 };
 const diamond=(x,y,w,h)=>{tri([x,y+h],[x-w,y],[x,y-h]);tri([x,y+h],[x,y-h],[x+w,y]);};
 if(kind==='crescent'){
   band(.56,1,-Math.PI*.73,Math.PI*.73,28,true);band(.92,1.035,-Math.PI*.66,Math.PI*.67,26,true);
 }else if(kind==='ring')band(.91,1,0,TAU,40);
 else if(kind==='runic'){
   band(.92,1,0,TAU,32);
   for(let i=0;i<8;i++){const a=i*TAU/8;band(.71,.76,a+.13,a+.51,5);const o=polar(a,.90),s=polar(a,.62);ribbon(...o,...s,.028,.017);diamond(...polar(a,.59),.043,.043);}
 }else if(kind==='snow'){
   for(let i=0;i<6;i++){const a=i*TAU/6,tip=polar(a,.98),s=polar(a,.48);ribbon(0,0,...tip,.035,.019);
    ribbon(...s,...polar(a+.25,.78),.022);ribbon(...s,...polar(a-.25,.78),.022);}
   polygon(6,.31,0,.025); 
 }else if(kind==='hex'){
   polygon(6,.91,Math.PI/6,.030);polygon(6,.68,0,.020);band(.85,.89,.4,2.8,14,true);
   for(let i=0;i<3;i++){const a=i*TAU/3;diamond(...polar(a,1.0),.07,.07);}
 }else if(kind==='shield'){
   const pts=[[-.62,.52],[0,.8],[.62,.52],[.56,-.12],[.32,-.49],[0,-.73],[-.32,-.49],[-.56,-.12]];
   for(let i=0;i<pts.length;i++)ribbon(...pts[i],...pts[(i+1)%pts.length],.047,.047);
   diamond(0,.1,.19,.26);ribbon(-.27,.16,.27,.16,.018);
 }else if(kind==='cross'){
   diamond(0,0,.14,.63);diamond(0,0,.63,.14);diamond(.53,.53,.055,.055);diamond(-.53,-.53,.055,.055);
 }else if(kind==='petal'){
   tri([0,1],[-.47,-.18],[0,-.75]);tri([0,1],[0,-.75],[.43,-.15]);
 }else if(kind==='fracture'){
   for(let i=0;i<9;i++){const a=i*TAU/9,v=polar(a,.43),u=polar(a+.11,.69),w=polar(a-.03,1.0);ribbon(...v,...u,.036,.06);ribbon(...u,...w,.05,.007);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
function makeMaterial(){
 const m=new T.MeshBasicMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,toneMapped:false});
 m.forceSinglePass=true;
 m.onBeforeCompile=shader=>{
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float instanceAlpha; varying float fxAlpha;').replace('#include <begin_vertex>','#include <begin_vertex>\nfxAlpha=instanceAlpha;');
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float fxAlpha;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.a *= fxAlpha;');
 };
 m.customProgramCacheKey=()=> 'decorative-pool-v2';
 return m;
}
const dummy=new T.Object3D(), colorTmp=new T.Color();
const poolSpecs=[
 ['spark',660,()=>new T.OctahedronGeometry(1,0)],['dust',200,()=>new T.IcosahedronGeometry(1,0)],['petal',180,()=>glyphGeometry('petal')],
 ['ring',160,()=>glyphGeometry('ring')],['rune',42,()=>glyphGeometry('runic')],['slash',120,()=>glyphGeometry('crescent')],
 ['snow',32,()=>glyphGeometry('snow')],['hex',56,()=>glyphGeometry('hex')],['shield',56,()=>glyphGeometry('shield')],
 ['cross',60,()=>glyphGeometry('cross')],['fracture',32,()=>glyphGeometry('fracture')]
];
class Pool{
 constructor(group,name,max,geometry,mat){
  this.name=name;this.max=max;this.active=[];this.free=Array.from({length:max},()=>({}));
  this.alphas=new T.InstancedBufferAttribute(new Float32Array(max),1);this.alphas.setUsage(T.DynamicDrawUsage);geometry.setAttribute('instanceAlpha',this.alphas);
  this.mesh=new T.InstancedMesh(geometry,mat,max);this.mesh.name='FX · '+name;
  this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.mesh.setColorAt(0, C(WHITE));this.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.renderOrder=name==='dust'?4:5;
  group.add(this.mesh);
 }
 add(d){
  let p=this.free.pop();
  if(!p){
    if(!d.priority)return false;
    // High-priority nearby skill feedback can replace a low-priority decorative particle.
    const i=this.active.findIndex(v=>!v.priority);
    if(i<0)return false;p=this.active[i];this.active[i]=this.active[this.active.length-1];this.active.pop();
  }
  Object.assign(p,{t:0,life:.65,x:0,y:0,z:0,ex:0,ey:0,ez:0,vx:0,vy:0,vz:0,gravity:0,s:1,sy:1,sz:1,grow:0,end:1,rx:0,ry:0,rz:0,spin:0,spinY:0,flight:false,bend:0,delay:0,opacity:1,color:WHITE,priority:0,soft:false},d);
  this.active.push(p);return true;
 }
 clear(){while(this.active.length)this.free.push(this.active.pop());this.mesh.count=0;this.mesh.visible=false;}
 update(dt){
  const mesh=this.mesh,arr=this.active;let count=0;
  for(let i=0;i<arr.length;){
    const p=arr[i];p.t+=dt;
    if(p.t>=p.life+p.delay){this.free.push(p);arr[i]=arr[arr.length-1];arr.pop();continue;}
    i++; if(p.t<p.delay)continue;
    let t=p.t-p.delay,h=clamp(t/p.life);
    let x=p.x,y=p.y,z=p.z;
    if(p.flight){x=mix(x,p.ex,h);y=mix(y,p.ey,h)+Math.sin(Math.PI*h)*p.bend;z=mix(z,p.ez,h);}
    else {x+=p.vx*t;y+=p.vy*t-.5*p.gravity*t*t;z+=p.vz*t;}
    let scale=p.s*(1+p.grow*ease(h))*mix(1,p.end,h);
    const fade=p.soft?Math.sin(Math.PI*h)**.75:Math.min(1,(1-h)*2.65);
    if(scale<.005||fade<.005)continue;
    dummy.position.set(x,y,z);dummy.rotation.set(p.rx,p.ry+p.spinY*t,p.rz+p.spin*t);
    dummy.scale.set(scale,scale*p.sy,scale*p.sz);dummy.updateMatrix();mesh.setMatrixAt(count,dummy.matrix);
    colorTmp.copy(C(p.color));mesh.setColorAt(count,colorTmp);this.alphas.array[count]=clamp(p.opacity*fade);count++;
  }
  mesh.count=count;mesh.visible=count>0;
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;this.alphas.needsUpdate=true;}
 }
}

export function createCombatEffects(scene){
 const group=new T.Group();group.name='Theatrical combat effects';scene.add(group);
 const material=makeMaterial(),pools=new Map(poolSpecs.map(([name,max,build])=>[name,new Pool(group,name,max,build(),material)]));
 let lastId=0,processed=0,spawned=0,seed=0x3141592,disposed=false;
 const rand=()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^(seed>>>15),seed|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 const add=(kind,d)=>{if(pools.get(kind)?.add(d))spawned++;};
 function ring(x,y,z,s,c,{duration=.66,grow=1.8,shape='ring',opacity=.84,delay=0,priority=0,spin=.24}={}){
   add(shape,{x,y:y+.10,z,s,color:c,life:duration,grow,end:.9,rx:-Math.PI/2,ry:0,rz:rand()*TAU,spin,opacity,delay,priority});
 }
 function grains(x,y,z,c,n,energy=4,s=.16,priority=0){
   for(let j=0;j<n;j++){const a=rand()*TAU,rr=.7+rand()*.55;
    add('spark',{x:x+(rand()-.5)*.28,y:y+rand()*.22,z:z+(rand()-.5)*.28,
      vx:Math.cos(a)*energy*rr,vz:Math.sin(a)*energy*rr,vy:(.52+rand()*.9)*energy,gravity:energy*2.5+1,
      s:s*(.65+.65*rand()),sy:.5+rand()*.65,sz:.58,life:.29+rand()*.40,color:j%5===0?WHITE:c,
      rx:rand()*TAU,ry:rand()*TAU,rz:rand()*TAU,spin:3.2*(rand()-.5),end:.08,priority});}
 }
 function clouds(x,y,z,n,size,priority=0){
  for(let j=0;j<n;j++){const a=rand()*TAU,r=.6+rand();
   add('dust',{x:x+Math.cos(a)*.25,y:y+.24,z:z+Math.sin(a)*.25,vx:Math.cos(a)*2.1*r,vz:Math.sin(a)*2.1*r,vy:.55+rand()*.8,
    s:size*(.65+.65*rand()),sy:.63+rand()*.25,sz:.85,life:.64+rand()*.58,grow:.65,opacity:.27+rand()*.14,
    color:j%3===0?EARTH:SMOKE,rx:rand()*TAU,ry:rand()*TAU,spin:rand()-.5,soft:true,end:.74,priority});}
 }
 function petals(x,y,z,c,n,priority=0,r=1.6){
  for(let j=0;j<n;j++){const a=rand()*TAU;add('petal',{x:x+Math.cos(a)*r*.25,y:y+.20,z:z+Math.sin(a)*r*.25,life:.68+rand()*.65,
    vx:Math.cos(a)*r*(.4+rand()),vz:Math.sin(a)*r*(.4+rand()),vy:.9+rand()*1.6,gravity:.8,s:.18+rand()*.16,sy:1.1,sz:.75,
    color:c,rx:rand()*TAU,ry:rand()*TAU,rz:rand()*TAU,spin:(rand()-.5)*5,spinY:1.2,end:.14,priority});}
 }
 function arc(x,y,z,ex,ey,ez,c,shade,kind='spark',priority=0){
  let dx=ex-x,dz=ez-z,len=Math.hypot(dx,dz);if(len<.10)return;
  // Floating luminous beads along a curved ornamental path, not projectile physics.
  const duration=clamp(.20+len*.014,.20,.47),yaw=Math.atan2(dx,dz),rise=.40+len*.08;
  const count=kind==='petal'?6:7;
  for(let j=0;j<count;j++){
   const a=(j-count*.5)/count,lon=Math.cos(yaw)*a*.23,lat=-Math.sin(yaw)*a*.23;
   add(kind,{x:x+lon,y:y+.05*j,z:z+lat,ex:ex+lon*.1,ey,ez:ez+lat*.1,flight:true,bend:rise+Math.abs(a)*.6,delay:j*.024,
    life:duration,rx:.2+rand()*.5,ry:yaw,rz:rand()*TAU,spin:kind==='petal'?4:1.4,spinY:1.3,s:j===0?.29:.13+rand()*.12,
    sy:kind==='petal'?1.55:.78,sz:kind==='spark'?1.80:.8,color:j%3===0?PALE:j%2?c:shade,opacity:.90,end:.23,priority});
  }
 }
 function swish(x,y,z,yaw,c,priority=0,big=false){
   const s=big?1.55:.85;
   add('slash',{x,y,z,rx:-.60,ry:yaw-.35,rz:.08,spin:-5.2,s,sy:1.0,sz:1,life:big?.37:.28,grow:.42,color:c,opacity:.9,end:.78,priority});
   add('slash',{x,y:y-.09,z,rx:-.65,ry:yaw+.20,rz:-.1,spin:-4,s:s*.82,life:.25,grow:.65,color:WHITE,opacity:.69,end:.5,priority});
 }
 function frost(x,y,z,mid,size,priority,n=10){
   ring(x,y,z,size,ICE,{shape:'snow',duration:.88,grow:.55,priority,opacity:.92,spin:.28});
   ring(x,y,z,size*.63,CYAN,{duration:.82,grow:1.7,priority,opacity:.76});
   for(let j=0;j<n;j++){const a=j*TAU/n+rand()*.35,r=size*.42;
    add('spark',{x:x+Math.cos(a)*r,y:y+.20,z:z+Math.sin(a)*r,life:.6+rand()*.4,vx:Math.cos(a)*1.45,vz:Math.sin(a)*1.45,vy:.65+rand()*.8,gravity:1.8,
     s:.20+rand()*.13,sy:1.95,sz:.66,rx:(rand()-.5)*.7,ry:rand()*TAU,spin:.6,end:.18,priority,color:j%3?ICE:CYAN});}
 }
 function stars(x,y,z,size,priority,n){ring(x,y,z,size,GOLD,{shape:'rune',duration:1.1,grow:.42,priority,opacity:.87});
  for(let j=0;j<n;j++){const a=j*TAU/n,r=size*(.35+rand()*.34);add('cross',{x:x+Math.cos(a)*r,y:y+.28,z:z+Math.sin(a)*r,life:.83+rand()*.44,
   vy:.78+rand()*1.10,s:.24+rand()*.15,ry:a,spin:.8,end:.5,color:j%2?GOLD:MINT,priority});}
 }
 function curse(x,y,z,size,priority){
  ring(x,y,z,size,PURPLE,{shape:'hex',duration:1.25,grow:.30,priority,spin:-.45});
  ring(x,y,z,size*.83,PINK,{shape:'rune',duration:1.05,grow:.44,priority,opacity:.70,spin:.8});
  add('slash',{x,y:y+1.36,z,life:.88,s:size*.54,ry:rand()*.7,rz:-.4,vy:.32,spin:.68,color:PINK,grow:.24,end:.63,opacity:.87,priority});
  petals(x,y+.15,z,PINK,9,priority,size*.55);
 }
 function shield(x,y,z,size,priority,broad=false){
   ring(x,y,z,size,SEA,{shape:'hex',duration:1.0,grow:.22,priority,opacity:.90});
   const n=broad?6:4;
   for(let i=0;i<n;i++){const a=i*TAU/n;
    add('shield',{x:x+Math.sin(a)*size*.70,y:y+(broad?1.03:.95),z:z+Math.cos(a)*size*.70,ry:a,life:.9+rand()*.2,vy:.30,
    s:broad?.85:.56,color:i%2?GOLD:ICE,priority,opacity:.85,grow:.16,end:.84});}
 }
 function fireworks(x,y,z,diameter,priority,big=false){
   const count=big?28:11;
   for(let j=0;j<count;j++){const a=rand()*TAU,lat=(rand()-.5)*2.3,speed=2.3+rand()*(big?6:3);
    add(j%3?'spark':'petal',{x,y,z,vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:Math.sin(lat)*speed+2.0,gravity:4.3,
    s:.15+rand()*.18,sy:j%3?1.1:1.55,sz:.8,life:.46+rand()*.48,rx:rand()*TAU,ry:rand()*TAU,rz:rand()*TAU,
    spin:3.6*(rand()-.5),end:.08,color:[GOLD,WHITE,FIRE,'#ef8eb4','#e9b3e6'][j%5],priority});}
   ring(x,y-diameter*.15,z,diameter*.42,FIRE,{duration:.48,grow:2.8,priority,opacity:.8});
 }
 function handle(e,map,H,possessed,priority){
   const u=map.get(e.sourceId),v=map.get(e.targetId);
   const def=UNIT_BY_ID[u?.type]||UNIT_BY_ID[e.type]||{},target=UNIT_BY_ID[v?.type]||{};
   const style=e.archetype||def.archetype||u?.type||'blade',[main,accent]=styles[style]||styles.blade;
   const ax=Number.isFinite(e.ax)?e.ax:(u?.x??e.x),az=Number.isFinite(e.az)?e.az:(u?.z??e.z);
   const x=Number.isFinite(e.x)?e.x:(v?.x??ax),z=Number.isFinite(e.z)?e.z:(v?.z??az);
   if(![ax,az,x,z].every(Number.isFinite))return;
   const ay=H(ax,az),ty=H(x,z),uh=def.height||1.8,vh=target.height||1.8,y=ty+vh*.60,yaw=u?.yaw??Math.atan2(x-ax,z-az);
   const srcEye=possessed===e.sourceId;
   const selfSkill=['guard','blade','bell','prism','oracle','giant','mammoth'].includes(style);
   if(e.kind==='windup'){
    // Possessed preview: a brief glint before accepted action, never a camera flash.
    if(possessed===e.sourceId){ring(ax,ay,az,.62,accent,{duration:.18,grow:.65,opacity:.53,priority});
     const reach=.85;if(e.action==='ability')petals(ax+Math.sin(yaw)*reach,ay+.45,az+Math.cos(yaw)*reach,main,5,priority,.44);}
   }else if(e.kind==='skill'&&e.status==='miss'&&!selfSkill){
     // Attractive puff without a false successful-target flourish.
     arc(ax,ay+uh*.62,az,x,ty+.75,z,main,accent,style==='bow'?'petal':'spark',priority);
     petals(x,ty+.40,z,main,4,priority,.60);
   }else if(e.kind==='skill'){
    // Skills have deliberately separate silhouettes and visual rhythms.
    const sx=selfSkill?ax:x,sz=selfSkill?az:z,sy=selfSkill?ay:ty;
    switch(style){
     case 'guard':shield(sx,sy,sz,1.55,priority);grains(sx,sy+.8,sz,GOLD,8,2,.12,priority);break;
     case 'blade':ring(sx,sy,sz,1.2,GOLD,{duration:.52,grow:1.0,priority});
       if(!srcEye)swish(sx+Math.sin(yaw)*.75,sy+.9,sz+Math.cos(yaw)*.75,yaw,WHITE,priority,true);
       petals(sx,sy,sz,accent,13,priority);break;
     case 'giant':ring(sx,sy,sz,1.75,GOLD,{duration:.82,grow:2.25,priority,opacity:.95});ring(sx,sy,sz,2.3,EARTH,{shape:'fracture',duration:1.12,grow:1.19,priority});
       clouds(sx,sy,sz,13,.72,priority);grains(sx,sy+.25,sz,GOLD,17,4,.23,priority);break;
     case 'mammoth':clouds(sx,sy,sz,7,.65,priority);frost(sx,sy,sz,sy,3.2,priority,15);break;
     case 'bow':arc(ax,ay+uh*.62,az,x,y,z,main,accent,'petal',priority);petals(x,ty+.35,z,main,17,priority,2.4);
       ring(x,ty,z,1.20,accent,{shape:'rune',duration:.75,grow:1.5,priority});break;
     case 'spark':arc(ax,ay+uh*.6,az,x,y,z,main,accent,'spark',priority);fireworks(x,y,z,2.4,priority,true);break;
     case 'bell':ring(sx,sy,sz,1.65,GOLD,{duration:1.0,grow:2.25,priority});ring(sx,sy,sz,1.5,SEA,{duration:1.05,grow:2.7,delay:.14,priority});clouds(sx,sy,sz,10,.63,priority);shield(sx,sy,sz,2.4,priority,true);break;
     case 'frost':arc(ax,ay+uh*.63,az,x,y,z,main,accent,'spark',priority);frost(sx,sy,sz,sy,2.75,priority,17);break;
     case 'hex':arc(ax,ay+uh*.67,az,x,y,z,main,accent,'petal',priority);curse(sx,sy,sz,1.65,priority);break;
     case 'oracle':stars(sx,sy,sz,3.15,priority,8);break;
     case 'pulse':arc(ax,ay+uh*.65,az,x,y,z,main,accent,'spark',priority);ring(x,ty,z,1.45,SEA,{shape:'hex',duration:.66,grow:2.1,priority});grains(x,y,z,CYAN,21,4.2,.20,priority);break;
     case 'prism':shield(sx,sy,sz,3.45,priority,true);ring(sx,sy,sz,2.30,ICE,{shape:'rune',duration:1.12,grow:.58,priority});break;
     default:ring(sx,sy,sz,1.2,accent,{shape:'rune',priority});
    }
    // Base skill silhouette remains identifiably primary; riders use just a small accent.
    if(def.rider==='mend')add('cross',{x:ax,y:ay+uh*.75,z:az,life:.84,s:.39,vy:.78,color:MINT,priority,end:.5});
    else if(def.rider==='veil')ring(ax,ay,az,.82,SEA,{duration:.61,grow:.5,priority});
    else if(def.rider==='haste')petals(ax,ay,az,main,5,priority,.9);
    else if(def.rider==='mark')ring(x,ty,z,.71,PINK,{shape:'hex',duration:.61,priority});
   }else if(e.kind==='clash'||e.kind==='swing'){
    const hit=e.kind==='clash',xx=hit?x:ax+Math.sin(yaw)*1.0,zz=hit?z:az+Math.cos(yaw)*1.0,base=hit?ty:ay;
    if(style==='giant'||style==='mammoth'){
      if(!srcEye)swish(xx,base+Math.min(uh,vh)*.60,zz,yaw,main,priority,true);
      ring(xx,base,zz,.85,accent,{duration:.43,grow:1.5,priority});
      if(hit){clouds(xx,base,zz,5,.38,priority);grains(xx,base+.6,zz,main,5,2.5,.18,priority);}
    }else{
      if(!srcEye)swish(hit?mix(ax,xx,.62):xx,base+vh*.60,hit?mix(az,zz,.62):zz,yaw,main,priority);
      if(hit)grains(xx,y,zz,GOLD,5,2.1,.13,priority);
      else if(srcEye)grains(xx,base+.65,zz,main,3,1.5,.11,priority);
    }
   }else if(e.kind==='bloom'){arc(ax,ay+uh*.60,az,x,y,z,main,accent,'spark',priority);fireworks(x,y,z,.95,priority);}
   else if(e.kind==='frost'){arc(ax,ay+uh*.64,az,x,y,z,ICE,CYAN,'spark',priority);frost(x,ty,z,y,.86,priority,4);}
   else if(e.kind==='hex'){arc(ax,ay+uh*.65,az,x,y,z,PINK,PURPLE,'petal',priority);ring(x,ty,z,.65,PINK,{shape:'hex',duration:.60,grow:.55,priority});petals(x,y,z,PINK,5,priority,.7);}
   else if(e.kind==='mend'){arc(ax,ay+uh*.67,az,x,y,z,MINT,GOLD,'spark',priority);stars(x,ty,z,.92,priority,3);}
   else if(e.kind==='arc'){
    const kind=style==='bow'?'petal':'spark';
    if(style==='bell'){ring(ax,ay,az,.65,GOLD,{duration:.48,grow:2.1,priority});}
    arc(ax,ay+uh*.68,az,x,y,z,main,accent,kind,priority);
    if(kind==='petal')petals(x,y,z,main,4,priority,.8);else grains(x,y,z,main,5,2.25,.13,priority);
   }else if(e.kind==='out'){
    petals(x,ty,z,e.team===0?'#aad9e8':'#eeb891',8,priority,.7);
    ring(x,ty,z,.54,'#e6d4a6',{duration:.68,grow:.75,opacity:.52,priority});
   }else if(e.kind==='order'){
    ring(x,ty,z,1.0,e.team===0?SEA:FIRE,{duration:.82,grow:1.65,opacity:.66,shape:'rune',priority});
   }
 }
 function reset(){lastId=0;processed=0;spawned=0;seed=0x3141592;for(const p of pools.values())p.clear();}
 function update(events=[],units=[],dt=0,heightAt=()=>0,possessedId=null){
   if(disposed)return;
   const end=events.length?(events[events.length-1]?.id||0):0;
   if(end<lastId)reset();
   if(end>lastId){
     const map=new Map(units.map(u=>[u.id,u]));
     const H=(x,z)=>{const y=heightAt(x,z);return Number.isFinite(y)?y:0;};
     let cap=64,selected=[];
     for(let i=events.length-1;i>=0&&events[i].id>lastId;i--){
       const e=events[i];let rank=e.sourceId===possessedId||e.targetId===possessedId?3:e.kind==='skill'?2:e.kind==='out'||e.kind==='mend'?1:0;
       // Null possession isn't a source or target. Fix null order/out status ranking.
       if(possessedId==null)rank=e.kind==='skill'?2:e.kind==='out'||e.kind==='mend'?1:0;
       selected.push([rank,e]);
     }
     selected.sort((a,b)=>b[0]-a[0]||b[1].id-a[1].id);
     for(const [priority,e] of selected){if(cap--<=0)break;handle(e,map,H,possessedId,priority);processed++;}
     lastId=end;
   }
   dt=Number.isFinite(dt)?clamp(dt,0,.18):0;
   for(const p of pools.values())p.update(dt);
 }
 function stats(){const active={};let count=0,drawCalls=0;for(const [n,p] of pools){active[n]=p.active.length;count+=p.active.length;if(p.mesh.visible)drawCalls++;}
   return {capacity:poolSpecs.reduce((a,b)=>a+b[1],0),active,count,drawCalls,processed,spawned,lastId};}
 function dispose(){if(disposed)return;reset();scene.remove(group);for(const p of pools.values()){p.mesh.geometry.dispose();p.mesh.dispose?.();}material.dispose();disposed=true;}
 return {group,update,reset,dispose,stats};
}
