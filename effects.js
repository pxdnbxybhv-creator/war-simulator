// Original, deliberately theatrical board-game effects. Read-only event consumer.
// All motion, colors and shapes are decorative — no weapon or physical simulation.
import * as T from './vendor/three.module.min.js';
import {UNIT_BY_ID} from './units.js';

const TAU=Math.PI*2, clamp=(v,a=0,b=1)=>Math.max(a,Math.min(v,b)), mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>1-(1-clamp(t))**3;
const colorCache=new Map();
const C=c=>{if(!colorCache.has(c))colorCache.set(c,new T.Color(c));return colorCache.get(c);};
const PALE='#fff0cf', WHITE='#fff9ec', GOLD='#ffd47d', MINT='#c8ffc9', SEA='#7cf2e2', ICE='#c7f1ff', CYAN='#6cc9f2', PINK='#e7abf4', PURPLE='#944ecf', FIRE='#ff9250', EARTH='#aa8160', SMOKE='#ceb49b';
// Each individual keeps its own visual language, independently of its gameplay
// archetype. Palette, motif, trail and rhythm are cosmetic only.
const identityRows={
 guard:[GOLD,SEA,'brass-ward','spark'], blade:['#f4e1c1','#edac82','ivory-sweep','spark'], bow:['#9fd884','#e8f39d','leaf-imprint','petal'],
 giant:['#c18c60','#e2c294','quarry-chips','spark'], mammoth:[ICE,'#a9b9ce','hoarfrost-dust','spark'],
 spark:[FIRE,'#ffc95a','saffron-sparks','spark'], bell:[GOLD,'#b3d8c5','mist-chimes','spark'], frost:[ICE,CYAN,'ice-spires','spark'],
 hex:[PINK,PURPLE,'violet-crescent','petal'], oracle:[MINT,GOLD,'star-blessing','spark'], pulse:[SEA,CYAN,'aqua-fragments','spark'],
 prism:[ICE,'#8b9ee8','sky-mirror-ward','spark'],
 sentinel:['#e2c38b','#8c997a','antique-shield','spark'], skater:['#ffc08a','#fff0d2','swallow-flick','petal'], horn:['#edbf7f','#b68553','bronze-overtones','spark'],
 oak:['#9bbb70','#c99854','autumn-leaves','petal'], ibex:['#e6e0ce','#b4a08d','scree-frost','spark'],
 cinder:['#ff947e','#f4c0bd','coral-parasol','petal'], lantern:['#ffc76a','#e88e4c','amber-lantern','spark'],
 ribbon:['#eca7d5','#f2cc9d','silk-ribbons','petal'], drumtower:['#e5ab61','#c26f5d','festival-confetti','petal'],
 flint:['#ffad50','#f2e0b7','ember-step','spark'], smokesuit:['#b8c0b4','#808e88','smoke-brass','spark'], gong:['#ffd37a','#eee2ad','golden-overtones','spark'],
 firebird:['#ffb34c','#e78449','paper-phoenix','petal'], thorn:['#d4a3c2','#9b685f','bramble-blossom','petal'],
 sage:['#88ddd4','#d2f2da','tidal-jewels','spark'], mirror:['#d9d1f4','#aaa4de','silver-reflections','spark'],
 wisp:['#c4eaff','#c5b6f3','moon-filaments','petal'], golem:['#77efd5','#bde8f3','glassy-prisms','spark'],
 elk:['#cbdaf0','#a4c1de','silver-branch','petal'], eclipse:['#ad88d4','#5a3677','shadow-crescent','petal']
};
export const FX_IDENTITIES=Object.freeze(Object.fromEntries(Object.entries(identityRows).map(([id,[main,accent,motif,trail]])=>
 [id,Object.freeze({main,accent,motif,trail})])));
// Small authored motifs float at the figure's torso; no ground decals or waves.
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
 const diamond=(x,y,w,h)=>{tri([x,y+h],[x-w,y],[x,y-h]);tri([x,y+h],[x,y-h],[x+w,y]);};
 if(kind==='crescent'){
   // Narrow crescent with a tapered body and fine inner-edge highlight.
   const n=24;
   for(let i=0;i<n;i++){
     const a=mix(-1.10,1.10,i/n),b=mix(-1.10,1.10,(i+1)/n);
     const q=.018+.22*Math.sin(Math.PI*i/n),q2=.018+.22*Math.sin(Math.PI*(i+1)/n);
     const a1=polar(a,.98-q),b1=polar(b,.98-q2),a2=polar(a,.98),b2=polar(b,.98);
     tri(a1,a2,b2);tri(a1,b2,b1);
   }
 }else if(kind==='snow'){
   for(let i=0;i<6;i++){const a=i*TAU/6,tip=polar(a,.98),s=polar(a,.48);
    ribbon(0,0,...tip,.035,.019);ribbon(...s,...polar(a+.28,.78),.022);ribbon(...s,...polar(a-.28,.78),.022);}
 }else if(kind==='shield'){
   const pts=[[-.56,.45],[0,.72],[.56,.45],[.50,-.1],[.28,-.44],[0,-.68],[-.28,-.44],[-.50,-.10]];
   for(let i=0;i<pts.length;i++)ribbon(...pts[i],...pts[(i+1)%pts.length],.044,.036);
   diamond(0,.06,.15,.23);
 }else if(kind==='cross'){
   diamond(0,0,.13,.63);diamond(0,0,.63,.13);
 }else if(kind==='petal'){
   tri([0,1],[-.47,-.18],[0,-.75]);tri([0,1],[0,-.75],[.43,-.15]);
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
 m.customProgramCacheKey=()=> 'decorative-pool-v3';
 return m;
}
// Tiny camera-facing bloom. It still participates in world depth/occlusion;
// it is a local particle (never a full-screen flash or terrain overlay).
function makeGlowMaterial(){
 return new T.ShaderMaterial({
   transparent:true,depthWrite:false,depthTest:true,blending:T.AdditiveBlending,
   uniforms:T.UniformsUtils.clone(T.UniformsLib.fog),fog:true,
   vertexShader:`attribute float instanceAlpha; varying vec2 fxUv; varying float fxAlpha; varying vec3 fxTint;
   #include <fog_pars_vertex>
   void main(){
    fxUv=uv*2.-1.;fxAlpha=instanceAlpha;fxTint=instanceColor;
    vec4 mvPosition=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
    float sx=length(instanceMatrix[0].xyz),sy=length(instanceMatrix[1].xyz);
    mvPosition.xy+=position.xy*vec2(sx,sy);
    gl_Position=projectionMatrix*mvPosition;
    #include <fog_vertex>
   }`,
   fragmentShader:`varying vec2 fxUv; varying float fxAlpha; varying vec3 fxTint;
   #include <fog_pars_fragment>
   void main(){
    float r=length(fxUv);if(r>=1.)discard;
    float halo=exp(-5.2*r*r)*(1.-smoothstep(.73,1.,r));
    float core=exp(-38.*r*r);
    gl_FragColor=vec4(mix(fxTint,vec3(1.,.98,.91),core*.83),fxAlpha*(halo*.59+core*.37));
    #include <fog_fragment>
    #include <colorspace_fragment>
   }`
 });
}
const dummy=new T.Object3D(), colorTmp=new T.Color(),up=new T.Vector3(0,1,0),dir=new T.Vector3();
const poolSpecs=[
 ['spark',650,()=>new T.OctahedronGeometry(1,0)],['dust',160,()=>new T.IcosahedronGeometry(1,0)],['petal',180,()=>glyphGeometry('petal')],
 ['slash',88,()=>glyphGeometry('crescent')],['snow',32,()=>glyphGeometry('snow')],['shield',44,()=>glyphGeometry('shield')],
 ['cross',56,()=>glyphGeometry('cross')],['glow',120,()=>new T.PlaneGeometry(2,2)]
];
class Pool{
 constructor(group,name,max,geometry,mat){
  this.name=name;this.max=max;this.active=[];this.free=Array.from({length:max},()=>({}));
  this.alphas=new T.InstancedBufferAttribute(new Float32Array(max),1);this.alphas.setUsage(T.DynamicDrawUsage);geometry.setAttribute('instanceAlpha',this.alphas);
  this.mesh=new T.InstancedMesh(geometry,mat,max);this.mesh.name='FX · '+name;
  this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  this.mesh.setColorAt(0, C(WHITE));this.mesh.instanceColor.setUsage(T.DynamicDrawUsage);
  this.mesh.count=0;this.mesh.visible=false;this.mesh.frustumCulled=false;this.mesh.renderOrder=name==='dust'?4:name==='glow'?6:5;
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
  Object.assign(p,{t:0,life:.65,x:0,y:0,z:0,ex:0,ey:0,ez:0,vx:0,vy:0,vz:0,gravity:0,s:1,sy:1,sz:1,grow:0,end:1,rx:0,ry:0,rz:0,spin:0,spinY:0,flight:false,bend:0,delay:0,opacity:1,color:WHITE,priority:0,soft:false,align:false},d);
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
    const fade=p.soft?Math.sin(Math.PI*h)**.72:Math.pow(1-h,this.name==='glow'?1.5:.95);
    if(scale<.005||fade<.005)continue;
    dummy.position.set(x,y,z);dummy.rotation.set(p.rx,p.ry+p.spinY*t,p.rz+p.spin*t);
    if(p.align){
      if(p.flight)dir.set(p.ex-p.x,p.ey-p.y+Math.PI*Math.cos(Math.PI*h)*p.bend,p.ez-p.z);
      else dir.set(p.vx,p.vy-p.gravity*t,p.vz);
      if(dir.lengthSq()>.00001)dummy.quaternion.setFromUnitVectors(up,dir.normalize());
    }
    dummy.scale.set(scale,scale*p.sy,scale*p.sz);dummy.updateMatrix();mesh.setMatrixAt(count,dummy.matrix);
    colorTmp.copy(C(p.color)).lerp(C(WHITE),this.name==='spark'?.18*Math.exp(-h*9):0);mesh.setColorAt(count,colorTmp);this.alphas.array[count]=clamp(p.opacity*fade);count++;
  }
  mesh.count=count;mesh.visible=count>0;
  if(count){mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;this.alphas.needsUpdate=true;}
 }
}

export function createCombatEffects(scene){
 const group=new T.Group();group.name='Theatrical combat effects';scene.add(group);
 const material=makeMaterial(),glowMat=makeGlowMaterial();
 const pools=new Map(poolSpecs.map(([name,max,build])=>[name,new Pool(group,name,max,build(),name==='glow'?glowMat:material)]));
 let lastId=0,processed=0,spawned=0,seed=0x3141592,disposed=false;
 const rand=()=>{seed|=0;seed=seed+0x6d2b79f5|0;let t=Math.imul(seed^(seed>>>15),seed|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
 const add=(kind,d)=>{if(pools.get(kind)?.add(d))spawned++;};
 function flash(x,y,z,s,c,priority=0){
   add('glow',{x,y,z,s,color:c,life:.20+rand()*.05,grow:.24,end:.68,opacity:.87,priority});
 }
 function grains(x,y,z,c,n,energy=3.0,s=.115,priority=0){
   for(let j=0;j<n;j++){
    const az=rand()*TAU,up=rand()*1.5-.35,rr=.66+rand()*.44;
    add('spark',{x:x+(rand()-.5)*.15,y:y+(rand()-.5)*.14,z:z+(rand()-.5)*.15,
      vx:Math.cos(az)*energy*rr,vz:Math.sin(az)*energy*rr,vy:up*energy,gravity:energy*1.65+1,
      s:s*(.71+.84*rand()),sy:1.72+rand()*1.8,sz:.60,life:.22+rand()*.32,color:j%4===0?WHITE:c,
      align:true,end:.12,priority});
   }
 }
 function clouds(x,y,z,n,size,priority=0){
   for(let j=0;j<n;j++){
    const a=rand()*TAU,r=.48+rand()*.5; 
    add('dust',{x:x+Math.cos(a)*.20,y:y+.28+rand()*.08,z:z+Math.sin(a)*.20,vx:Math.cos(a)*1.42*r,vz:Math.sin(a)*1.42*r,vy:.62+rand()*.8,
      s:size*(.64+.56*rand()),sy:.82+rand()*.14,sz:.93,life:.44+rand()*.40,grow:.57,opacity:.16+rand()*.11,
      color:j%3===0?EARTH:SMOKE,rx:rand()*TAU,ry:rand()*TAU,spin:rand()-.5,soft:true,end:.72,priority});
   }
 }
 function petals(x,y,z,c,n,priority=0,r=.8){
   for(let j=0;j<n;j++){
    const a=rand()*TAU;add('petal',{x:x+Math.cos(a)*r*.22,y:y+.11,z:z+Math.sin(a)*r*.22,life:.40+rand()*.43,
      vx:Math.cos(a)*r*(.4+rand()),vz:Math.sin(a)*r*(.4+rand()),vy:.60+rand()*1.12,gravity:.9,s:.13+rand()*.12,sy:1.1,sz:.75,
      color:c,rx:rand()*TAU,ry:rand()*TAU,rz:rand()*TAU,spin:(rand()-.5)*5,spinY:1.2,end:.19,priority});
   }
 }
 function arc(x,y,z,ex,ey,ez,c,shade,kind='spark',priority=0){
   const dx=ex-x,dz=ez-z,len=Math.hypot(dx,dz);if(len<.12)return;
   // Short ornamental streaming beads, not a simulated projectile.
   const duration=clamp(.105+len*.011,.12,.28),yaw=Math.atan2(dx,dz),rise=.14+len*.044;
   const count=kind==='petal'?4:5;
   for(let j=0;j<count;j++){
    const a=(j-count*.5)/count,lon=Math.cos(yaw)*a*.12,lat=-Math.sin(yaw)*a*.12;
    add(kind,{x:x+lon,y:y+.035*j,z:z+lat,ex:ex+lon*.1,ey,ez:ez+lat*.1,flight:true,bend:rise+Math.abs(a)*.14,delay:j*.017,
      life:duration,rx:.2+rand()*.5,ry:yaw,rz:rand()*TAU,spin:kind==='petal'?4:1.4,spinY:1.3,s:j===0?.21:.10+rand()*.085,
      sy:kind==='petal'?1.55:2.9,sz:kind==='spark'?.72:.8,color:j%3===0?PALE:j%2?c:shade,opacity:.9,end:.21,priority,align:kind==='spark'});
   }
 }
 function swish(x,y,z,yaw,c,priority=0,big=false){
   const s=big?1.43:.86;
   add('slash',{x,y,z,rx:-.35,ry:yaw+.31,rz:-.34,spin:-4.8,s,life:big?.25:.20,grow:.22,color:c,opacity:.94,end:.68,priority});
   flash(x+Math.sin(yaw)*.22,y,z+Math.cos(yaw)*.22,big?.62:.36,WHITE,priority);
 }
 function frost(x,y,z,size,priority,n=8,main=ICE,accent=CYAN,snow=true){
   flash(x,y+.04,z,Math.min(.83,size*.55),main,priority);
   for(let j=0;j<n;j++){
    const a=j*TAU/n+rand()*.45,r=size*.28*rand();
    add('spark',{x:x+Math.cos(a)*r,y:y-.22+rand()*.5,z:z+Math.sin(a)*r,life:.42+rand()*.36,
      vx:Math.cos(a)*1.15,vz:Math.sin(a)*1.15,vy:.55+rand()*1.3,gravity:1.9,
      s:.13+rand()*.12,sy:2.05+rand()*1.0,sz:.72,rx:(rand()-.5)*.7,ry:rand()*TAU,spin:.6,end:.16,priority,color:j%3?main:accent});
   }
   if(snow&&n>5)add('snow',{x,y:y+.38,z,s:.48+size*.12,life:.69,rx:.31,ry:rand()*TAU,rz:rand()*TAU,spin:.46,vy:.32,color:main,opacity:.85,end:.45,priority});
 }
 function stars(x,y,z,size,priority,n,main=MINT,accent=GOLD){
   flash(x,y,z,.36+size*.12,accent,priority);
   for(let j=0;j<n;j++){
    const a=j*TAU/n,r=Math.min(1.1,size)*(.25+rand()*.42);
    add('cross',{x:x+Math.cos(a)*r,y:y-.25+rand()*.48,z:z+Math.sin(a)*r,life:.56+rand()*.32,
      vy:.78+rand()*.7,s:.18+rand()*.11,ry:a,spin:.68,end:.42,color:j%2?accent:main,priority});
   }
 }
 function curse(x,y,z,size,priority,main=PINK,accent=PURPLE){
   flash(x,y,z,.37+Math.min(size,1.6)*.14,accent,priority);
   add('slash',{x,y:y+.34,z,life:.61,s:.52+size*.12,ry:rand()*.7,rz:-.6,vy:.19,spin:.58,color:main,grow:.09,end:.49,opacity:.89,priority});
   petals(x,y,z,accent,7,priority,.82);
   grains(x,y,z,main,6,1.7,.10,priority);
 }
 function shield(x,y,z,size,priority,broad=false,yaw=0,main=ICE,accent=GOLD){
   const s=broad?.64:.49,n=broad?3:1;
   for(let i=0;i<n;i++){
    const a=yaw+(i-(n-1)*.5)*1.27,d=.50+size*.11;
    add('shield',{x:x+Math.sin(a)*d,y:y+.12,z:z+Math.cos(a)*d,ry:a,life:.67+rand()*.16,vy:.19,
      s,color:i%2?accent:main,priority,opacity:.84,grow:.12,end:.79});
   }
   flash(x,y,z,.43+size*.11,main,priority);
   grains(x,y,z,accent,broad?10:6,1.65,.09,priority);
 }
 function fireworks(x,y,z,priority,big=false,main=FIRE,accent=GOLD){
   flash(x,y,z,big?.91:.49,main,priority);
   const count=big?23:9;
   for(let j=0;j<count;j++){
    const a=rand()*TAU,lat=(rand()-.5)*2.0,speed=1.6+rand()*(big?3.1:1.8);
    add(j%4?'spark':'petal',{x,y,z,vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:Math.sin(lat)*speed+.95,gravity:3.7,
      s:.09+rand()*.095,sy:j%4?2.4+rand()*1.0:1.6,sz:.69,life:.34+rand()*.30,rx:rand()*TAU,ry:rand()*TAU,rz:rand()*TAU,
      spin:3.6*(rand()-.5),end:.12,color:[accent,WHITE,main,accent,main][j%5],priority,align:j%4!==0});
   }
 }
 // Earth chunks have a compact angular profile, contrasting with ice spears.
 function chips(x,y,z,main,accent,n,priority,crystal=false){
   for(let i=0;i<n;i++){
     const a=i*TAU/n+rand()*.36, speed=.66+rand()*1.3;
     add('spark',{x:x+Math.cos(a)*.16,y:y+.1,z:z+Math.sin(a)*.16,
       vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy:.8+rand()*2.0,gravity:4.8,
       s:.10+rand()*(crystal?.07:.14),sy:crystal?2.5+rand()*.8:.65+rand()*.35,sz:crystal?.65:.9,
       life:.38+rand()*.34,rx:rand()*.8,ry:rand()*TAU,rz:rand()*TAU,spin:1.4+rand(),end:.25,
       color:i%3?main:accent,priority,opacity:crystal?.88:.95});
   }
 }
 function feathers(x,y,z,main,accent,n,priority,yaw=0,slender=2,pace=1){
   for(let j=0;j<n;j++){
     const a=yaw+(rand()-.5)*1.75+(j%2?0:Math.PI),h=.35+rand()*.60;
     add('petal',{x:x+Math.sin(a)*.21,y:y+(rand()-.5)*.22,z:z+Math.cos(a)*.21,
       vx:Math.sin(a)*pace*(h+rand()),vz:Math.cos(a)*pace*(h+rand()),vy:.25+rand()*1.0,gravity:.7,
       life:.38+rand()*.35,s:.13+rand()*.08,sy:slender,sz:.63,rx:(rand()-.5)*1.2,ry:a,rz:-.7+rand()*1.4,
       spin:(rand()-.5)*4,spinY:1.2,end:.22,color:j%2?main:accent,priority});
   }
 }
 function individualSkill(id,g){
   const {sx,sy,sz,fy,body,main,accent,priority,yaw,srcEye,ax,ay,az,x,y,z,uh}=g;
   const stream=kind=>arc(ax,ay+uh*.57,az,x,y,z,main,accent,kind,priority);
   const frontX=sx+Math.sin(yaw)*.80, frontZ=sz+Math.cos(yaw)*.80;
   // All twenty variant identities intentionally substitute their own signature,
   // rather than stacking extra versions of their archetype's burst.
   switch(id){
    case 'sentinel':shield(sx,fy,sz,1.25,priority,false,yaw,main,accent);chips(frontX,fy-.17,frontZ,main,accent,4,priority);break;
    case 'skater':if(!srcEye)swish(frontX,body,frontZ,yaw,main,priority);
      feathers(frontX,fy,frontZ,main,accent,12,priority,yaw,2.1,1.85);break;
    case 'horn':shield(sx,fy,sz,1.18,priority,true,yaw,main,accent);
      grains(sx,fy+.17,sz,main,7,1.58,.10,priority);break;
    case 'oak':petals(sx,sy+.92,sz,main,13,priority,1.0);feathers(sx,sy+.72,sz,main,accent,8,priority,yaw,1.28,1.30);
      chips(sx,sy+.24,sz,'#7f6547',accent,4,priority);break;
    case 'ibex':clouds(sx,sy,sz,4,.37,priority);chips(sx,sy+.26,sz,accent,'#99846b',9,priority);frost(sx,sy+.48,sz,.74,priority,6,main,accent,false);break;
    case 'cinder':stream('petal');fireworks(x,fy,z,priority,true,main,accent);break;
    case 'lantern':flash(sx,fy+.22,sz,.78,main,priority);stars(sx,fy,sz,.9,priority,4,main,accent);
      petals(sx,fy,sz,accent,9,priority,.53);break;
    case 'ribbon':stream('petal');feathers(x,fy,z,main,accent,12,priority,yaw,3.2,1.85);break;
    case 'drumtower':flash(sx,sy+.58,sz,.64,main,priority);fireworks(sx,sy+.67,sz,priority,false,main,accent);
      feathers(sx,sy+.45,sz,main,accent,9,priority,yaw,1.25,1.50);clouds(sx,sy,sz,4,.49,priority);break;
    case 'flint':if(!srcEye)swish(frontX,body,frontZ,yaw,main,priority);
      grains(frontX,fy-.1,frontZ,main,12,2.90,.11,priority);flash(frontX,fy-.14,frontZ,.58,accent,priority);break;
    case 'smokesuit':clouds(sx,fy-.36,sz,11,.30,priority);shield(sx,fy,sz,1.0,priority,false,yaw,main,accent);break;
    case 'gong':shield(sx,fy,sz,1.10,priority,false,yaw,main,accent);
      grains(sx,fy,sz,main,13,2.10,.105,priority);stars(sx,fy+.20,sz,.7,priority,3,main,accent);break;
    case 'firebird':stream('petal');feathers(x,fy,z,main,accent,13,priority,yaw,2.1,1.5);
      flash(x,fy,z,.62,main,priority);grains(x,fy,z,accent,7,2.5,.11,priority);break;
    case 'thorn':stream('petal');chips(x,fy-.13,z,accent,'#77975f',7,priority,true);
      petals(x,fy, z,main,10,priority,.74);break;
    case 'sage':stars(sx,fy,sz,.84,priority,5,main,accent);chips(sx,fy,sz,main,accent,10,priority,true);break;
    case 'mirror':shield(sx,fy,sz,1.1,priority,true,yaw,main,accent);chips(sx,fy,sz,main,accent,8,priority,true);break;
    case 'wisp':if(!srcEye)swish(frontX,body,frontZ,yaw,main,priority);
      feathers(frontX,fy,frontZ,main,accent,10,priority,yaw,2.55,1.25);flash(frontX,fy+.17,frontZ,.39,accent,priority);break;
    case 'golem':chips(sx,sy+.39,sz,main,accent,21,priority,true);flash(sx,sy+.59,sz,.72,accent,priority);break;
    case 'elk':frost(sx,sy+.68,sz,1.12,priority,7,main,accent,false);feathers(sx,sy+.59,sz,main,accent,10,priority,yaw,1.7,1.02);break;
    case 'eclipse':stream('petal');curse(sx,fy,sz,1.36,priority,main,accent);
      add('slash',{x:sx,y:fy+.31,z:sz,s:.63,life:.55,ry:yaw+.7,rz:2.25,spin:-.42,color:'#dbb4dc',opacity:.64,end:.44,priority});break;
    default:return false;
   }
   return true;
 }
 function handle(e,map,H,possessed,priority){
   const u=map.get(e.sourceId),v=map.get(e.targetId);
   const def=UNIT_BY_ID[u?.type]||UNIT_BY_ID[e.type]||{},target=UNIT_BY_ID[v?.type]||{};
   const style=e.archetype||def.archetype||u?.type||'blade',id=def.id||e.type||u?.type||style;
   const {main,accent,trail}=FX_IDENTITIES[id]||FX_IDENTITIES[style]||FX_IDENTITIES.blade;
   const ax=Number.isFinite(e.ax)?e.ax:(u?.x??e.x),az=Number.isFinite(e.az)?e.az:(u?.z??e.z);
   const x=Number.isFinite(e.x)?e.x:(v?.x??ax),z=Number.isFinite(e.z)?e.z:(v?.z??az);
   if(![ax,az,x,z].every(Number.isFinite))return;
   const ay=H(ax,az),ty=H(x,z),uh=def.height||1.8,vh=target.height||1.8,y=ty+vh*.59,yaw=u?.yaw??Math.atan2(x-ax,z-az);
   const srcEye=possessed!=null&&possessed===e.sourceId,tarEye=possessed!=null&&possessed===e.targetId;
   const selfSkill=['guard','blade','bell','prism','oracle','giant','mammoth'].includes(style);
   if(e.kind==='windup'){
     if(srcEye&&e.action==='ability')petals(ax+Math.sin(yaw)*1.0,ay+.42,az+Math.cos(yaw)*1.0,main,4,priority,.40);
   }else if(e.kind==='skill'&&e.status==='miss'&&!selfSkill){
     arc(ax,ay+uh*.55,az,x,ty+.64,z,main,accent,trail,priority);petals(x,ty+.53,z,main,3,priority,.50);
   }else if(e.kind==='skill'&&e.status==='no-injury'){
     // Accepted but nothing to restore; don't pretend there was a healing burst.
     petals(ax,srcEye?ay+.44:ay+.68,az,GOLD,3,priority,.34);
   }else if(e.kind==='skill'){
     // Keep bright energy at the character/contact point; each skill has its own 3-D silhouette.
     const sx=selfSkill?ax:x,sz=selfSkill?az:z,sy=selfSkill?ay:ty,body=sy+(selfSkill?uh:vh)*.57;
     const fy=(selfSkill&&srcEye)||(!selfSkill&&tarEye)?sy+.46:body;
     if(!individualSkill(id,{sx,sy,sz,fy,body,main,accent,priority,yaw,srcEye,ax,ay,az,x,y,z,uh}))switch(style){
      case 'guard':shield(sx,fy,sz,1.15,priority,false,yaw,accent,main);break;
      case 'blade':{const xx=sx+Math.sin(yaw)*.89,zz=sz+Math.cos(yaw)*.89;if(!srcEye)swish(xx,body,zz,yaw,main,priority,true);
       petals(xx,fy,zz,accent,9,priority,1.05);grains(xx,fy,zz,main,7,2.8,.09,priority);break;}
      case 'giant':clouds(sx,sy,sz,8,.55,priority);chips(sx,sy+.28,sz,main,accent,17,priority);flash(sx,sy+.45,sz,.68,accent,priority);break;
      case 'mammoth':clouds(sx,sy,sz,6,.42,priority);frost(sx,sy+.62,sz,1.5,priority,14,main,accent);break;
      case 'bow':arc(ax,ay+uh*.58,az,x,y,z,main,accent,'petal',priority);petals(x,y,z,main,13,priority,1.05);flash(x,y,z,.57,accent,priority);break;
      case 'spark':arc(ax,ay+uh*.58,az,x,y,z,main,accent,'spark',priority);fireworks(x,fy,z,priority,true,main,accent);break;
      case 'bell':clouds(sx,sy,sz,8,.47,priority);shield(sx,fy,sz,1.35,priority,true,yaw);petals(sx,fy,sz,GOLD,9,priority,.76);break;
      case 'frost':arc(ax,ay+uh*.58,az,x,y,z,main,accent,'spark',priority);frost(sx,fy,sz,1.5,priority,13,main,accent);break;
      case 'hex':arc(ax,ay+uh*.61,az,x,y,z,main,accent,'petal',priority);curse(sx,fy,sz,1.3,priority,main,accent);break;
      case 'oracle':stars(sx,fy,sz,1.45,priority,6,main,accent);petals(sx,fy,sz,GOLD,8,priority,.77);break;
      case 'pulse':arc(ax,ay+uh*.62,az,x,y,z,main,accent,'spark',priority);flash(x,fy,z,.65,main,priority);grains(x,fy,z,accent,18,4.0,.12,priority);break;
      case 'prism':shield(sx,fy,sz,1.5,priority,true,yaw,main,accent);grains(sx,fy,sz,accent,10,2.1,.105,priority);break;
      default:flash(sx,fy,sz,.46,accent,priority);
     }
     if(def.rider==='mend')add('cross',{x:ax,y:srcEye?ay+.4:ay+uh*.75,z:az,life:.59,s:.27,vy:.61,color:MINT,priority,end:.46});
     else if(def.rider==='veil')petals(ax,fy,az,SEA,4,priority,.42);
     else if(def.rider==='haste')petals(ax,fy,az,main,4,priority,.65);
     else if(def.rider==='mark')grains(x,y,z,PINK,4,1.45,.075,priority);
   }else if(e.kind==='clash'||e.kind==='swing'){
     const hit=e.kind==='clash',xx=hit?x:ax+Math.sin(yaw)*1.0,zz=hit?z:az+Math.cos(yaw)*1.0,base=hit?ty:ay;
     const yy=tarEye?base+.55:hit?y:base+uh*.46;
     if(style==='giant'||style==='mammoth'){
       if(!srcEye&&!tarEye)swish(xx,yy,zz,yaw,main,priority,true);
       if(hit){
         if(id==='oak')petals(xx,base+.45,zz,main,7,priority,.74);
         else if(id==='golem')chips(xx,yy-.22,zz,main,accent,8,priority,true);
         else if(id==='drumtower')feathers(xx,yy,zz,main,accent,7,priority,yaw,1.3,1.1);
         else if(id==='giant'||id==='ibex'){clouds(xx,base,zz,3,.30,priority);chips(xx,yy-.15,zz,main,accent,7,priority);}
         else if(id==='elk')feathers(xx,yy,zz,main,accent,8,priority,yaw,1.7,1.0);
         else {clouds(xx,base,zz,4,.34,priority);grains(xx,yy,zz,main,7,2.65,.12,priority);}
         flash(xx,yy,zz,.40,main,priority);
       }
     }else{
       if(!srcEye&&!tarEye)swish(hit?mix(ax,xx,.67):xx,yy,hit?mix(az,zz,.67):zz,yaw,main,priority);
       if(hit){if(id==='skater'||id==='wisp')feathers(xx,yy,zz,main,accent,5,priority,yaw,2.1,1.0);else grains(xx,yy,zz,main,6,2.6,.092,priority);if(!tarEye)flash(xx,yy,zz,.31,accent,priority);}
       else if(srcEye)grains(xx,yy,zz,main,3,1.1,.08,priority);
     }
   }else if(e.kind==='bloom'){arc(ax,ay+uh*.55,az,x,y,z,main,accent,'spark',priority);fireworks(x,tarEye?ty+.53:y,z,priority,false,main,accent);}
   else if(e.kind==='frost'){arc(ax,ay+uh*.55,az,x,y,z,ICE,CYAN,'spark',priority);frost(x,tarEye?ty+.55:y,z,.72,priority,5,main,accent);}
   else if(e.kind==='hex'){arc(ax,ay+uh*.55,az,x,y,z,main,accent,trail,priority);petals(x,tarEye?ty+.55:y,z,main,4,priority,.58);grains(x,y,z,accent,4,1.0,.08,priority);}
   else if(e.kind==='mend'){arc(ax,ay+uh*.58,az,x,y,z,main,accent,trail,priority);stars(x,tarEye?ty+.42:y,z,.65,priority,3,main,accent);}
   else if(e.kind==='arc'){
     const kind=trail;arc(ax,ay+uh*.60,az,x,y,z,main,accent,kind,priority);
     if(kind==='petal')petals(x,y,z,main,4,priority,.63);else grains(x,tarEye?ty+.51:y,z,main,5,2.05,.085,priority);
     if(!tarEye)flash(x,y,z,.25,main,priority);
   }else if(e.kind==='out'){
     petals(x,ty+.48,z,e.team===0?'#aad9e8':'#eeb891',6,priority,.61);
   }
   // Orders and challenge field markers have their own UI / scene channels.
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
       const e=events[i];if(e.kind==='damage'||e.kind==='heal'||e.kind==='order')continue;let rank=e.sourceId===possessedId||e.targetId===possessedId?3:e.kind==='skill'?2:e.kind==='out'||e.kind==='mend'?1:0;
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
 function dispose(){if(disposed)return;reset();scene.remove(group);for(const p of pools.values()){p.mesh.geometry.dispose();p.mesh.dispose?.();}material.dispose();glowMat.dispose();disposed=true;}
 return {group,update,reset,dispose,stats};
}
