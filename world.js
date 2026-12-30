// 原创风景「余晖环谷」——无外部图像、字体、网络请求或模型依赖。
import * as T from './vendor/three.module.min.js';

const TAU = Math.PI*2, clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v));
const mix=(a,b,k)=>a+(b-a)*k;
const ease=t=>(t=clamp(t), t*t*(3-2*t));
function hash(a,b) {
  let n=Math.imul(a|0,374761393)+Math.imul(b|0,668265263)|0;
  n=Math.imul(n^(n>>>13),1274126177);
  return ((n^(n>>>16))>>>0)/4294967296;
}
function noise(x,z) {
  const a=Math.floor(x),b=Math.floor(z),u=ease(x-a),v=ease(z-b);
  return mix(mix(hash(a,b),hash(a+1,b),u),mix(hash(a,b+1),hash(a+1,b+1),u),v);
}
function randomGenerator(seed) {
  return ()=>{let t=seed+=0x6d2b79f5;t=Math.imul(t^(t>>>15),t|1);t^=t+Math.imul(t^(t>>>7),t|61);return ((t^(t>>>14))>>>0)/4294967296;};
}
function baseHeight(x,z) {
  const edge=Math.max(Math.abs(x),Math.abs(z));
  const hill=ease((edge-44)/33);
  return .44*Math.sin(x*.085+z*.026)+.35*Math.cos(z*.091-x*.044)
    +.57*(noise(x*.062+10,z*.062-6)-.5)+.34*(noise(x*.155-7,z*.155)-.5)
    +hill*(3.1+5.8*noise(x*.046-24,z*.046+12)+2.4*Math.sin(z*.067+x*.078));
}

// Pure deterministic terrain descriptors also serve the headless rules engine.
const MAP_NAMES=new Set(['plain','hill','town','river']);
const riverLine=x=>-1.5+3.45*Math.sin(x*.068+.3)+1.24*Math.sin(x*.15);
const riverWidth=x=>5.2+1.15*Math.sin(x*.094+1.2)+.43*Math.cos(x*.17);
const riverY=x=>.38-.005*x;
const gaussian=(x,z,cx,cz,wx,wz)=>Math.exp(-((x-cx)*(x-cx)/(wx*wx)+(z-cz)*(z-cz)/(wz*wz)));
const houses=(()=>{
  const rand=randomGenerator(56137),out=[];
  for(const side of [-1,1])for(const col of [0,1])for(let i=0;i<6;i++){
    let x=side*(24.4+12.8*col+(rand()-.5)*1.8),z=-37.5+i*14.2+(rand()-.5)*3.5;
    // Open arcades and little squares break up the rows.
    if((side===-1&&col===0&&i===3)||(side===1&&col===1&&i===1))continue;
    const w=3.6+rand()*1.8,d=4.2+rand()*1.7,h=2.3+rand()*1.40,a=(rand()-.5)*.23+(col===1&&i%2===0?Math.PI/2:0);
    out.push({x,z,w,d,h,a,cs:Math.cos(a),sn:Math.sin(a),style:(i+col+(side>0?2:0))%5});
  }return out;
})();
export function makeTerrain(map='plain'){
  if(!MAP_NAMES.has(map))map='plain';
  const sample=(x,z)=>{
    if(map==='plain')return baseHeight(x,z);
    const base=baseHeight(x,z);
    if(map==='town')return base*(.28+.72*ease((Math.max(Math.abs(x),Math.abs(z))-41)/21));
    if(map==='hill'){
      const ramp=8.0*gaussian(x,z,-19,1,17,13)+8.7*gaussian(x,z,23,9,15,17)+5.0*gaussian(x,z,1,-29,15,13)
        -2.25*gaussian(x,z,3,-1,12,16)+2.9*gaussian(x,z,-26,-28,13,12);
      return base*1.2+ramp+(.52*Math.sin(x*.12+.2)*Math.cos(z*.083))*ease((50-Math.max(Math.abs(x),Math.abs(z)))/8);
    }
    const dist=Math.abs(z-riverLine(x)),r=riverWidth(x),bed=riverY(x)-.73+.17*noise(x*.26+.8,z*.26),water=riverY(x);
    if(dist<r)return mix(bed,water+.025,ease((dist-r*.62)/(r*.38)));
    const valley=water+.1+2.1*ease((dist-r)/10)+.065*Math.min(Math.max(dist-r-8,0),28)+base*.68+
      4.2*gaussian(x,z,-23,-27,18,11)+3.7*gaussian(x,z,28,26,17,14);
    return mix(water+.025,valley,ease((dist-r)/8));
  };
  return {map,heightAt:sample,
    isObstacle(x,z,r=0){if(map!=='town')return false;if(Math.abs(x)<18-Math.max(0,r))return false;r=Math.max(0,r);
      for(const h of houses){const X=x-h.x,Z=z-h.z;if(Math.abs(X)>5+r||Math.abs(Z)>5+r)continue;
        const qx=Math.max(Math.abs(h.cs*X+h.sn*Z)-h.w/2-.11,0),qz=Math.max(Math.abs(-h.sn*X+h.cs*Z)-h.d/2-.11,0);
        if(qx*qx+qz*qz<=r*r)return true;}return false;},
    terrainFactor:(x,z)=>map==='river'&&Math.abs(z-riverLine(x))<riverWidth(x)?0.78:1
  };
}

const pal=new Map();
function C(hex) {if(!pal.has(hex)) pal.set(hex,new T.Color(hex));return pal.get(hex);}
function tint(col,k=1){return new T.Color().copy(typeof col==='string'?C(col):col).multiplyScalar(k);}
function pathDist(x,z){
  const a=Math.abs(x-(.21*z+3.6*Math.sin(z*.084)))*.98;
  const b=Math.abs(z-(-.30*x-6.6+4.5*Math.sin(x*.092)))*.96;
  const r=Math.hypot(x-.5,z+1.1);
  return Math.min(a,b,Math.abs(r-10.3)+.50);
}
function fieldColor(x,z,map){
  const n=noise(x*.043+3.1,z*.043+2.1),h=noise(x*.137+.71,z*.137+9),w=noise(x*.245,z*.245);
  const c=new T.Color().lerpColors(C('#557953'),C('#a4a16c'),ease(.15+n*.75+.45*(h-.5)));
  c.lerp(C('#567959'),clamp((noise(x*.07-23,z*.07+14)-.49)*.94));
  c.lerp(C('#ad9979'),clamp((noise(x*.052+4,z*.052+20)-.56)*2.2));
  const path=pathDist(x,z),edge=Math.max(Math.abs(x),Math.abs(z));
  c.lerp(C('#bba284'),(1-ease((path-.9-w*.4)/2.5))*(1-ease((edge-39)/16))*.86);
  c.lerp(C('#a19878'),(1-ease((Math.hypot(x-.5,z+1.1)-6.5)/1.8))*.63);
  if(map==='hill'){const n1=noise(x*.061+1,z*.067+19);c.lerp(C('#809875'),.23+.13*n1); if(n1>.66)c.lerp(C('#b4a394'),.40*ease((n1-.66)/.1));}
  if(map==='town'){const edge=Math.max(Math.abs(x),Math.abs(z));const road=Math.min(Math.abs(x),Math.abs(Math.abs(x)-30.5),Math.min(...[-30,-16,-2,12,26].map(v=>Math.abs(z-v))));
    c.lerp(C('#baa791'),(1-ease((edge-38)/9))*(.25+.66*(1-ease((road-2.4)/1.8))));}
  if(map==='river'){const bank=Math.abs(z-riverLine(x))-riverWidth(x);c.lerp(C('#7e897b'),(1-ease((bank+1)/6))*.69);
    c.lerp(C('#a6aa83'),ease((bank-1)/3)*(1-ease((bank-8)/9))*.46);}
  const shade=noise(x*.055-7,z*.055+2); c.lerp(C('#566f5d'),clamp((.51-shade)*.55));
  return c.multiplyScalar(.86+.18*w+.10*shade);
}
class Batch{
  constructor(){this.p=[];this.c=[];this.idx=[];}
  v(p,c){this.p.push(...p);this.c.push(c.r,c.g,c.b);return this.p.length/3-1;}
  tri(a,b,c,co,cb=co,cc=co){const i=this.v(a,co);this.v(b,cb);this.v(c,cc);this.idx.push(i,i+1,i+2);}
  quad(a,b,c,d,co,cb=co,cc=co,cd=co){const i=this.v(a,co);this.v(b,cb);this.v(c,cc);this.v(d,cd);this.idx.push(i,i+1,i+2,i,i+2,i+3);}
  mesh(mat,name){
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));g.setAttribute('color',new T.Float32BufferAttribute(this.c,3));
    g.setIndex(this.idx);g.computeVertexNormals();g.computeBoundingSphere(); const m=new T.Mesh(g,mat);m.name=name;return m;
  }
}
// Compact tapered stone/wood solids. Every instance in a batch shares one draw call.
function frustum(batch,x,y,z,r0,r1,h,n,col,phase=0,elong=1,sx=0,sz=0,jag=0){
  const low=[],high=[];
  for(let j=0;j<n;j++){
    const a=phase+TAU*j/n,q=1+jag*(Math.sin(j*13.5+phase)*.6+Math.cos(j*5.3+phase)*.4);
    low.push([x+r0*q*Math.cos(a),y,z+r0*q*elong*Math.sin(a)]);
    high.push([x+sx+r1*q*Math.cos(a),y+h+jag*h*.16*Math.sin(j*2.7+phase),z+sz+r1*q*elong*Math.sin(a)]);
  }
  for(let j=0;j<n;j++){
    const k=(j+1)%n,co=tint(col,.93+.08*Math.cos(j*5.37+phase));
    batch.quad(low[j],high[j],high[k],low[k],co);
    if(r1>.012)batch.tri([x+sx,y+h+.002,z+sz],high[k],high[j],tint(col,1.018));
  }
}
function block(batch,x,y,z,w,h,d,rot,col,shear=0){
  const cs=Math.cos(rot),sn=Math.sin(rot);
  const f=(a,b,v)=>[x+cs*a-sn*b+shear*(v/h),y+v,z+sn*a+cs*b];
  const l=[f(-w/2,-d/2,0),f(w/2,-d/2,0),f(w/2,d/2,0),f(-w/2,d/2,0)];
  const u=[f(-w/2,-d/2,h),f(w/2,-d/2,h),f(w/2,d/2,h),f(-w/2,d/2,h)];
  for(let j=0;j<4;j++){let k=(j+1)%4;batch.quad(l[j],u[j],u[k],l[k],tint(col,1-j*.012));}
  batch.quad(u[3],u[2],u[1],u[0],col);
}
function terrainTexture(){
  const n=128,buf=new Uint8Array(n*n*4);
  for(let z=0;z<n;z++)for(let x=0;x<n;x++){
    const i=(x+z*n)*4,a=hash(x,z),b=hash((x>>2)%32,(z>>2)%32);
    const k=Math.round(233+(a-.5)*25+(b-.5)*11+Math.sin(TAU*(3*x+5*z)/n)*3);
    buf[i]=k;buf[i+1]=k;buf[i+2]=k;buf[i+3]=255;
  }
  const t=new T.DataTexture(buf,n,n,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.NoColorSpace;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}
function terrain(land){
  const heightAt=land.heightAt, map=land.map;
  const N=128,S=114,verts=[],colors=[],uv=[],idx=[];
  for(let j=0;j<=N;j++)for(let i=0;i<=N;i++){
    const axis=u=>{const t=u/N*2-1,v=Math.abs(t);return Math.sign(t)*(v<=.76?50*v/.76:50+(S-50)*(v-.76)/.24);};
    const x=axis(i),z=axis(j),c=fieldColor(x,z,map);
    verts.push(x,heightAt(x,z),z);colors.push(c.r,c.g,c.b);uv.push(x*.25,z*.25);
    if(i<N&&j<N){const a=j*(N+1)+i,b=a+1,d=a+N+1,e=d+1;idx.push(a,d,b,b,d,e);}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
  const m=new T.Mesh(g,new T.MeshLambertMaterial({map:terrainTexture(),vertexColors:true})); m.receiveShadow=true;m.name='DeployableTerrain';return m;
}
function sky(){
  const n=256,h=96,buf=new Uint8Array(n*h*4);
  for(let j=0;j<h;j++)for(let i=0;i<n;i++){
    const f=i/n*TAU,p=j/h;
    // Circular sampling makes the cloud field join seamlessly at the sky seam.
    const layer=(freq,ofs)=>noise(Math.cos(f)*freq+ofs+p*2.1,Math.sin(f)*freq+p*freq*4+ofs+2.3);
    const n1=.51*layer(3.5,1.3)+.28*layer(8,17)+.15*layer(16,42)+.06*layer(33,31);
    const o=(j*n+i)*4; buf[o]=Math.floor(255*ease((n1-.46)*3.2));buf[o+1]=buf[o+2]=buf[o];buf[o+3]=255;
  }
  const tex=new T.DataTexture(buf,n,h,T.RGBAFormat);tex.wrapS=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;
  const mat=new T.ShaderMaterial({
    uniforms:{clouds:{value:tex},horizon:{value:C('#d9cab3')},zenith:{value:C('#577e9a')},sun:{value:new T.Vector3(-.63,.29,-.72).normalize()},sunColor:{value:C('#ffe7af')}},
    side:T.BackSide,depthWrite:false,depthTest:false,fog:false,
    vertexShader:`varying vec3 d;varying vec2 st;void main(){d=position; st=uv;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);gl_Position=p.xyww;}`,
    fragmentShader:`uniform sampler2D clouds;uniform vec3 zenith,horizon,sun,sunColor;varying vec3 d;varying vec2 st;
      void main(){vec3 n=normalize(d);float y=clamp(n.y,0.,1.),h=smoothstep(-.02,.83,y);vec3 col=mix(horizon,zenith,h);
      float c=texture2D(clouds,st).r*smoothstep(.04,.23,y)*(1.-smoothstep(.65,1.,y));
      col=mix(col,mix(horizon,sunColor,.43),c*.56);
      float s=max(dot(n,sun),0.);col+=sunColor*(.16*pow(s,9.)+.17*pow(s,85.));
      col=mix(col,sunColor*1.18,smoothstep(.9989,.99935,s));
      gl_FragColor=vec4(col,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      }`});
  const m=new T.Mesh(new T.SphereGeometry(1,40,20),mat);m.name='PaintedSky';m.renderOrder=-100;m.frustumCulled=false;return m;
}
function distantRidges(group,rng){
  const b=new Batch();
  const profile=(a,layer)=>.42+.18*Math.sin(3*a+layer)+.13*Math.sin(6*a+layer*.8)+.14*Math.cos(9*a+.8)+.09*Math.sin(a*17+.4*layer)+.055*Math.cos(a*31+2*layer);
  for(let layer=0;layer<3;layer++){
    const n=112+layer*8,base=layer===0?154:layer===1?125:98,rows=[[],[],[]],colors=[[],[],[]];
    for(let i=0;i<n;i++){
      const a=i*TAU/n,pk=clamp(profile(a,layer),.035,1.0);
      const summit=layer===0?22+40*pk:layer===1?13+32*pk:8+23*pk;
      for(let j=0;j<3;j++){
        const r=base+(j===0?-14:j===1?0:7)+1.9*Math.sin(a*9.8+j);
        rows[j].push([r*Math.cos(a), j===0?-1:j===1?summit*.58+1.7*Math.sin(8*a):summit,r*Math.sin(a)]);
        let c;
        if(layer===0)c=tint(j===2&&summit>43?'#c4bdad':'#a6a8a6',1+rng()*.05);
        else if(layer===1)c=tint(j===2&&summit>40?'#a9a8a0':j===0?'#858d85':'#8a8f8e',.97+rng()*.10);
        else c=tint(j===0?'#74806f':j===1?'#7c8876':'#88917d',.96+rng()*.07);
        colors[j].push(c);
      }
    }
    for(let j=0;j<2;j++)for(let i=0;i<n;i++){
      const k=(i+1)%n;b.tri(rows[j][i],rows[j+1][i],rows[j][k],colors[j][i],colors[j+1][i],colors[j][k]);
      b.tri(rows[j][k],rows[j+1][i],rows[j+1][k],colors[j][k],colors[j+1][i],colors[j+1][k]);
    }
  }
  group.add(b.mesh(new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,fog:true}),'LayeredMountainRanges'));
}
function terrainDecal(b,x,z,rad,phase,col,elong=1,edges=6,lift=.035,heightAt=baseHeight) {
  const center=[x,heightAt(x,z)+lift,z];
  for(let j=0;j<edges;j++){
    const a=phase+TAU*j/edges,e=phase+TAU*(j+1)/edges;
    const X=x+rad*Math.cos(a),Z=z+rad*elong*Math.sin(a),xx=x+rad*Math.cos(e),zz=z+rad*elong*Math.sin(e);
    b.tri(center,[xx,heightAt(xx,zz)+lift,zz],[X,heightAt(X,Z)+lift,Z],col);
  }
}
function buildMeadow(group,rand,land) {
  const heightAt=land.heightAt,map=land.map;
  const stone=new Batch(),flora=new Batch(),wood=new Batch(),leaf=new Batch(),banner=new Batch();
  let shPos=[],shColor=[],shIndex=[];
  function contact(x,z,r,l,alpha=.16,offset=.17) {
    const n=10;let base=shPos.length/3;
    function point(xx,zz,a){shPos.push(xx,heightAt(xx,zz)+.047,zz);shColor.push(.065,.072,.052,a);}
    point(x+r*offset,z+l*offset,alpha);
    for(let j=0;j<n;j++) {
      const a=j*TAU/n,xx=x+Math.cos(a)*r+offset*r,zz=z+Math.sin(a)*l+offset*l;point(xx,zz,0);
      shIndex.push(base,base+1+(j+1)%n,base+1+j);
    }
  }
  // The walkable stone compass doubles as a legible central landmark from either camera.
  for(let ring=0;ring<(map==='river'?0:4);ring++){
    const count=[15,38,12,70][ring],R=[2.1,7.2,9.3,10.6][ring],W=[.60,.45,.18,.19][ring];
    for(let j=0;j<count;j++){
      if(rand()>(ring===1?.84:.69))continue;
      const a=TAU*j/count+.011,e=a+TAU/count*(.80+rand()*.13),co=tint(['#aea58b','#aaa389','#b9b295','#c5bb9f'][ring],.93+rand()*.12);
      const pt=(ang,rad)=>{let x=.5+rad*Math.cos(ang),z=-1.1+rad*Math.sin(ang);return [x,heightAt(x,z)+.07,z];};
      stone.quad(pt(a,R),pt(e,R),pt(e,R+W),pt(a,R+W),co);
    }
  }
  // Tiny, broken aggregates rather than a tiled floor.
  for(let i=0;i<480;i++){
    const x=(rand()-.5)*96,z=(rand()-.5)*96,r=rand();
    if(pathDist(x,z)>2.2&&r>.22)continue;
    terrainDecal(stone,x,z,.055+rand()*.16,rand()*TAU,tint('#b3a994',.83+rand()*.27),.57+rand()*.32,5,.04,heightAt);
  }
  // Wind combs the grass in little tufts, leaving paths and the middle legible.
  const grasses=['#788956','#879358','#a29b62','#a39762','#b7a06f'];const wild=['#bcaabb','#b5b0be','#c8bda5','#d2bb8a'];
  for(let i=0;i<5600;i++){
    const x=(rand()-.5)*145,z=(rand()-.5)*145,patch=noise(x*.12+4,z*.12+2);
    if(map==='river'&&Math.abs(z-riverLine(x))<riverWidth(x)+.35)continue;
    if(map==='town'&&(land.isObstacle(x,z,.7)||Math.abs(x)<5&&Math.abs(z)<39))continue;
    if(pathDist(x,z)<1.9+rand()*.7||Math.hypot(x-.5,z+1.1)<7.9||rand()>.26+patch*.78)continue;
    const co=C(grasses[(rand()*grasses.length)|0]),croot=tint(co,.83),n=2+Math.floor(rand()*3),h=.15+rand()*.32;
    for(let k=0;k<n;k++){
      const a=rand()*TAU,ux=Math.cos(a),uz=Math.sin(a),dx=(rand()-.5)*.26,dz=(rand()-.5)*.26,xx=x+dx,zz=z+dz,y=heightAt(xx,zz)-.016,
      w=.042+rand()*.075,blade=h*(.65+.6*rand());
      flora.tri([xx-ux*w,y,zz-uz*w],[xx+ux*w,y,zz+uz*w],[xx+dx*.8+.055,y+blade,zz+dz*.85],croot,croot,co);
      if(patch>.69&&k===0&&rand()<.38){const flower=C(wild[(rand()*wild.length)|0]);flora.tri([xx-.042,y+blade-.006,zz],[xx+.043,y+blade-.008,zz],[xx+.06,y+blade+.082,zz+.028],flower);}
    }
  }
  function rock(x,z,r,h,col='#9e9986'){
    const y=heightAt(x,z)-.18*r,ph=rand()*TAU;
    frustum(stone,x,y,z,r*.73,r,h*.52,6,tint(col,.93),ph,.75,.08*r,-.03*r,.17);
    frustum(stone,x+.08*r,y+h*.52,z-.03*r,r,r*.57,h*.51,6,C(col),ph,.75,-.16*r,.08*r,.17);
    if(r>.65) contact(x,z,r*1.5,r*1.01);
  }
  for(let i=0;i<85;i++){
    const a=rand()*TAU,r=50+rand()*36,x=r*Math.cos(a),z=r*Math.sin(a);
    if(Math.max(Math.abs(x),Math.abs(z))<46.5)continue;
    rock(x,z,.65+rand()*2.3,.36+rand()*1.65);
  }
  function pine(x,z,sc) {
    const y=heightAt(x,z),a=rand()*TAU,fr=5+(rand()>.56?1:0);
    frustum(wood,x,y-.03,z,.28*sc,.135*sc,3.35*sc,5,C('#5b5546'),a);
    const c0=new T.Color().lerpColors(C('#294c43'),C('#4e7154'),rand()*.85);
    for(let j=0;j<3;j++){
      const rad=[1.72,1.35,.93][j]*sc,base=[1.2,2.43,3.58][j]*sc,hh=[2.65,2.37,2.2][j]*sc;
      frustum(leaf,x,y+base,z,rad,.035*sc,hh,fr,tint(c0,.91+.072*j),a+.14*j,.94,.13*sc,.06*sc,.13);
    }
    if(sc>.81)contact(x,z,1.95*sc,2.15*sc,.24,.56);
  }
  function broadleaf(x,z,sc,season){
    const a=rand()*TAU,y=heightAt(x,z);
    frustum(wood,x,y-.04,z,.33*sc,.14*sc,3.28*sc,6,C('#72604c'),a,1,.28*sc,-.14*sc,.08);
    const co=season?new T.Color().lerpColors(C('#b49352'),C('#aa7850'),rand()):new T.Color().lerpColors(C('#54764e'),C('#8b9259'),rand());
    for(let k=0;k<3;k++){
      const ang=a+k*TAU/3,off=(k===0?.12:.92)*sc,xx=x+Math.cos(ang)*off,zz=z+Math.sin(ang)*off,cy=y+(2.9+rand()*.78+(k===0?.3:0))*sc;
      const r=(1.42+rand()*.35)*sc,ph=rand()*TAU;
      frustum(leaf,xx,cy-r*.67,zz,r*.49,r,r*.75,7,tint(co,.91+rand()*.08),ph,.86,.14*sc,0,.14);
      frustum(leaf,xx+.14*sc,cy+.08*r,zz,r,r*.36,r*.83,7,tint(co,1.03+rand()*.06),ph,.86,-.12*sc,.08*sc,.14);
    }contact(x,z,2.49*sc,2.1*sc,.23,.47);
  }
  for(let i=0;i<325;i++){
    const a=rand()*TAU,r=51+rand()*43,x=Math.cos(a)*r,z=Math.sin(a)*r,edge=Math.max(Math.abs(x),Math.abs(z));
    if(edge<47.5||noise(x*.062,z*.062)<.23||((Math.abs(x+20)<18)&&z<-47&&z>-68))continue;
    // Keep the initial camera's viewing line open at the near edge.
    const fac=z>36&&Math.abs(x)<35?.63:1;
    if(rand()<.71)pine(x,z,(.54+rand()*.95)*fac);else broadleaf(x,z,(.73+rand()*.79)*fac,rand()>.54);
  }
  // Weathered arcade and broken keep: individually built stones, visible arch intrados.
  const masonry=['#aaa696','#b4ad96','#bfb69e','#a39e8e','#afa993','#c3b59a'];
  const masonryCol=()=>C(masonry[(rand()*masonry.length)|0]);
  function arc(cx,cy,cz,ri,ro,d,a0,a1,rot,steps){
    const cs=Math.cos(rot),sn=Math.sin(rot);
    const pt=(r,a,th)=>{const X=Math.cos(a)*r;return[cx+cs*X-sn*th,cy+Math.sin(a)*r,cz+sn*X+cs*th];};
    for(let i=0;i<steps;i++){
      const a=mix(a0,a1,i/steps)+.006,b=mix(a0,a1,(i+1)/steps)-.006;
      const co=masonryCol(),h=d*.5;
      stone.quad(pt(ri,a,h),pt(ro,a,h),pt(ro,b,h),pt(ri,b,h),co);
      stone.quad(pt(ri,b,-h),pt(ro,b,-h),pt(ro,a,-h),pt(ri,a,-h),co);
      stone.quad(pt(ro,b,h),pt(ro,a,h),pt(ro,a,-h),pt(ro,b,-h),tint(co,1.04));
      stone.quad(pt(ri,a,h),pt(ri,b,h),pt(ri,b,-h),pt(ri,a,-h),tint(co,.85));
      stone.quad(pt(ri,a,-h),pt(ro,a,-h),pt(ro,a,h),pt(ri,a,h),co);
      stone.quad(pt(ri,b,h),pt(ro,b,h),pt(ro,b,-h),pt(ri,b,-h),co);
    }
  }
  function arcade(sx,sz,angle,sc,nArches){
    const basis=[Math.cos(angle),Math.sin(angle)],gap=4.8*sc,R=gap*.5,pier=.98*sc,cy=heightAt(sx,sz)+3.16*sc;
    const point=d=>[sx+basis[0]*d,sz+basis[1]*d];
    for(let k=0;k<=nArches;k++){
      const [x,z]=point(k*gap),ground=heightAt(x,z),hh=cy-ground,layers=Math.max(3,Math.ceil(hh/(.58*sc)));
      for(let j=0;j<layers;j++)block(stone,x,ground+j*hh/layers,z,pier*(1+rand()*.08),hh/layers*.985,1.26*sc,angle,masonryCol(),.015);
      block(stone,x,cy-.24*sc,z,pier*1.52,.28*sc,1.56*sc,angle,masonryCol());
      block(stone,x,ground-.08*sc,z,pier*1.63,.39*sc,1.74*sc,angle,masonryCol());
      contact(x,z,1.6*sc,1.8*sc,.28,.4);
      if(k===nArches)continue;
      const [cx,cz]=point((k+.5)*gap);
      arc(cx,cy,cz,R-.5*pier,R+.21*pier,1.16*sc,k===nArches-1?.75:0,Math.PI,angle,12);
      if(k!==nArches-1) for(let t=-1;t<=1;t++)block(stone,cx+t*1.51*sc,cy+R,cz,1.49*sc,.53*sc,1.33*sc,angle,masonryCol());
    }
  }
  arcade(-32,-52,.14,1.42,3);arcade(-51,-7,.94,1.02,2);
  function watchTower(x,z,sc,broken=false){
    const hBase=heightAt(x,z)-.1,ph=.24;
    frustum(stone,x,hBase,z,2.6*sc,2.14*sc,1.35*sc,8,C('#9d9b88'),ph);
    let y=hBase+1.35*sc;
    for(let k=0;k<9;k++){
      const r=(2.12-.035*k)*sc;frustum(stone,x,y,z,r+.025,r,.83*sc,8,masonryCol(),ph);
      y+=.83*sc;
      if(k===2||k===7)frustum(stone,x,y-.045*sc,z,r+.14*sc,r+.11*sc,.19*sc,8,C('#b6aa91'),ph);
    }
    for(let i=0;i<8;i++){
      if(broken&&(i===1||i===2||i===7))continue;
      const a=ph+(i+.5)*TAU/8;
      block(stone,x+1.56*sc*Math.cos(a),y-.01,z+1.56*sc*Math.sin(a),.66*sc,(.59+.44*rand())*sc,1*sc,-a,masonryCol());
    }
    // Narrow infilled recesses, kept ornamental rather than navigable.
    for(let j=0;j<3;j++){
      const a=.8+j*2.05,xx=x+1.90*sc*Math.cos(a),zz=z+1.90*sc*Math.sin(a);
      block(stone,xx,hBase+5.71*sc,zz,.79*sc,1.35*sc,.09*sc,Math.PI*.5-a,C('#555b55'));
    }
    contact(x,z,3.33*sc,3.59*sc,.31,.31);
  }
  watchTower(-37,-58,1.38,true);watchTower(-11,-59,.85,true);watchTower(48,-44,.94,false);
  for(let i=0;i<47;i++){const x=-34+rand()*27,z=-54+rand()*3.3;rock(x,z,.36+rand()*.76,.36+rand()*.68);}
  // Low boundary stones make the placement area readable without a box/grid.
  for(let e=0;e<4;e++)for(let j=0;j<7;j++){
    const t=-42+j*14,x=e===0?-45.8:e===1?45.8:t,z=e===2?-45.8:e===3?45.8:t;
    const y=heightAt(x,z),special=j===0||j===6;
    frustum(stone,x,y-.06,z,special?.70:.40,special?.48:.26,special?1.10:.64,5,C('#b8ad92'),e*.5,.78);
  }
  const pennantData=[];
  function pennant(x,z,height,col,rot){
    const y=heightAt(x,z),cs=Math.cos(rot),sn=Math.sin(rot);
    frustum(wood,x,y,z,.10,.067,height,6,C('#635340'),rot);frustum(stone,x,y-.05,z,.48,.29,.48,5,C('#a29b86'),rot);
    const pts=[],cc=[],ind=[],waves=[];
    const cols=10,rows=4; const light=C(col),dim=tint(light,.77),gold=C('#d8bd7d');
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows,dist=.10+u*2.35,bottomDrop=1.34*(1-.67*u)+.28*(i%4===0&&i>1?1:0)*u;
      const yy=y+height-.20-v*bottomDrop-u*.35;
      pts.push(x+cs*dist,yy,z+sn*dist); waves.push(u,dist);
      let c=(j===0||j===rows)?gold:(i>=3&&i<=5&&j===2)?gold:(j>2?dim:light);
      cc.push(c.r,c.g,c.b);
      if(j<rows&&i<cols){let k=j*(cols+1)+i;ind.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1);}
    }
    pennantData.push({pts,cc,ind,waves,cs,sn,phase:x*.51+z*.28});contact(x,z,.44,1.4,.1,.4);
  }
  pennant(-43.8,-43,4.16,'#647e8e',.3);pennant(-45.4,24,3.8,'#607d82',.6);
  pennant(43.5,-45.1,4.15,'#b36c50',.3);pennant(45.3,25,4.0,'#a9664b',-.25);
  if(map!=='river'){
  const coord=heightAt(.5,-1.1); // low inlaid medallion with an eight-point sun.
  frustum(stone,.5,coord+.025,-1.1,1.36,1.36,.08,24,C('#8e9080'),0,.99);
  for(let j=0;j<8;j++){const a=j*Math.PI*.25,pt=(angle,r)=>[.5+Math.cos(angle)*r,coord+.12,-1.1+Math.sin(angle)*r];stone.tri(pt(a-Math.PI*.23,.28),pt(a,1.02),pt(a+Math.PI*.23,.28),C('#c6b88f'));}
  }
  if(map==='town')buildVillage(stone,wood,banner,land,rand,contact);
  const solid=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide});
  group.add(stone.mesh(solid,'RingsArchesAndStonework'),wood.mesh(solid,'TimberAndPoles'),leaf.mesh(solid,'GroveCanopies'));
  if(banner.p.length)group.add(banner.mesh(solid,'TownRoofs'));
  const meadow=flora.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'MeadowAndHeather');group.add(meadow);
  const sg=new T.BufferGeometry();sg.setAttribute('position',new T.Float32BufferAttribute(shPos,3));sg.setAttribute('color',new T.Float32BufferAttribute(shColor,4));sg.setIndex(shIndex);
  const shadow=new T.Mesh(sg,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,side:T.DoubleSide}));
  shadow.name='GroundContactTint';shadow.renderOrder=0;group.add(shadow);
  const cloths=pennantData.map(({pts,cc,ind,waves,cs,sn,phase})=>{
    const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pts,3).setUsage(T.DynamicDrawUsage));g.setAttribute('color',new T.Float32BufferAttribute(cc,3));g.setIndex(ind);
    const m=new T.Mesh(g,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));m.name='WovenBoundaryPennant';group.add(m);g.computeBoundingSphere();g.boundingSphere.radius+=.5;
    return t=>{const p=g.attributes.position;for(let k=0;k<pts.length;k+=3){const u=waves[k/3*2],v=u*(.18*Math.sin(5.2*u+t*2.9+phase)+.07*Math.sin(10.5*u-t*2.1+phase));
      p.array[k]=pts[k]-sn*v;p.array[k+1]=pts[k+1]+u*.05*Math.sin(5*u+t*2.1+phase);p.array[k+2]=pts[k+2]+cs*v;}p.needsUpdate=true;};
  });
  return t=>{for(const move of cloths)move(t);};
}
export function createWorld(scene,map='plain'){
  const land=makeTerrain(map);map=land.map;
  const group=new T.Group();group.name='World – The Amber Ring';scene.add(group);
  const oldBg=scene.background,oldFog=scene.fog;
  const bg=new T.Color('#bdcbc9'),fog=new T.Fog('#c2cfce',57,191);scene.background=bg;scene.fog=fog;
  const hemi=new T.HemisphereLight('#e3ecf2','#7c8b79',1.06);group.add(hemi);
  const sun=new T.DirectionalLight('#ffe0b8',2.15);sun.position.set(-43,58,-47);sun.target.position.set(0,0,0);group.add(sun,sun.target);
  const fill=new T.DirectionalLight('#b6ccdf',.32);fill.position.set(26,17,31);group.add(fill);
  const skyMesh=sky();group.add(skyMesh);const groundMesh=terrain(land);group.add(groundMesh);
  const rand=randomGenerator(390631);distantRidges(group,rand);const flutter=buildMeadow(group,rand,land);
  const waterTick=map==='river'?buildRiver(group,land,rand):null;
  let clock=0,clothTime=-1,disposed=false;
  return {
    ...land,groundMesh,
    update(dt,time){if(disposed)return;clock=Number.isFinite(time)?time:clock+(Number.isFinite(dt)?dt:0);if(waterTick)waterTick(clock);if(clock-clothTime>1/24||clock<clothTime){flutter(clock);clothTime=clock;}},
    dispose(){if(disposed)return;disposed=true;group.removeFromParent();if(scene.background===bg)scene.background=oldBg;if(scene.fog===fog)scene.fog=oldFog;
      const geometries=new Set(),mats=new Set(),tex=new Set();
      group.traverse(o=>{if(o.geometry)geometries.add(o.geometry);if(o.material)for(const m of(Array.isArray(o.material)?o.material:[o.material])){mats.add(m);if(m.map)tex.add(m.map);if(m.uniforms?.clouds?.value)tex.add(m.uniforms.clouds.value);}});
      for(const v of geometries)v.dispose();for(const v of tex)v.dispose();for(const v of mats)v.dispose();group.clear();
    }
  };
}

function beam(batch,A,B,rx,rz,color){
  const vx=B[0]-A[0],vy=B[1]-A[1],vz=B[2]-A[2],length=Math.hypot(vx,vy,vz);
  if(length<.001)return;
  const dx=vx/length,dy=vy/length,dz=vz/length,vec=Math.abs(dy)>.94?[1,0,0]:[0,1,0],
    tx=dy*vec[2]-dz*vec[1],ty=dz*vec[0]-dx*vec[2],tz=dx*vec[1]-dy*vec[0],len=Math.hypot(tx,ty,tz),u=[tx/len,ty/len,tz/len],v=[dy*u[2]-dz*u[1],dz*u[0]-dx*u[2],dx*u[1]-dy*u[0]];
  const corners=P=>[[1,1],[-1,1],[-1,-1],[1,-1]].map(([a,b])=>P.map((c,i)=>c+a*rx*u[i]+b*rz*v[i]));
  const lo=corners(A),hi=corners(B);
  for(let i=0;i<4;i++){const j=(i+1)%4;batch.quad(lo[i],hi[i],hi[j],lo[j],color);}
  batch.quad(...hi,color);
}
function buildVillage(stone,wood,roof,land,rand,contact) {
  const H=land.heightAt,plasters=['#d0bca3','#ccbc9a','#c0bbac','#cfb4a0','#d8c6a3'],tiles=['#a26e58','#687377','#986f5e','#786c69','#9b725c'];
  for(const h of houses){
    const {x,z,w,d,a,cs,sn}=h,y=H(x,z)-.12,idx=h.style;
    const plaster=C(plasters[idx]),timber=C('#6f6153'),roofCol=C(tiles[idx]),foundation=C('#999389'),dark=C('#504d48');
    const at=(u,yy,v)=>[x+cs*u-sn*v, y+yy,z+sn*u+cs*v];
    function cub(b,lx,ly,lz,ww,hh,dd,col){const p=at(lx,ly,lz);block(b,p[0],p[1],p[2],ww,hh,dd,a,col);}
    const bh=h.h,peak=bh+1.78+.22*(idx%3),eave=bh+.025,hw=w*.5+.29,hd=d*.5+.37;
    cub(stone,0,0,0,w+.18,.54,d+.18,foundation);cub(stone,0,.49,0,w,bh-.49,d,plaster);
    // Timber-frame gables fill the triangular ends under terracotta roofs.
    for(const side of [-1,1]){
      const Z=side*d*.5;
      roof.tri(at(-w/2,bh,Z),at(0,peak-.06,Z),at(w/2,bh,Z),plaster);
      cub(wood,0,bh-.11,Z,w+.18,.15,.11,timber);cub(wood,0,.83,Z,w+.07,.105,.10,timber);
      for(const u of [-w*.47,0,w*.47])cub(wood,u,.54,Z,.12,bh-.54,.13,timber);
      beam(wood,at(-w*.46,1.0,Z+side*.032),at(-.22,bh-.21,Z+side*.032),.066,.055,timber);
      beam(wood,at(w*.46,bh-.21,Z+side*.032),at(.22,1.0,Z+side*.032),.066,.055,timber);
      beam(wood,at(0,bh-.04,Z+side*.041),at(0,peak-.29,Z+side*.041),.065,.066,timber);
      // Shutters, deep-set windows, stone lintels; varied fronts rather than identical boxes.
      for(const sign of [-1,1]){const U=sign*w*.26;
        cub(wood,U,1.39,Z+side*.071,.65,.86,.08,dark);cub(wood,U,1.39,Z+side*.119,.46,.70,.052,C(idx===1?'#b89e71':'#908779'));
        cub(wood,U,1.74,Z+side*.148,.52,.065,.07,timber);cub(wood,U,1.39,Z+side*.151,.062,.74,.068,timber);
        cub(wood,U,1.31,Z+side*.14,.79,.082,.22,timber);}
    }
    for(const side of [-1,1]){
      const X=side*w*.5;
      for(const v of [-d*.46,d*.015,d*.46])cub(wood,X,.53,v,.12,bh-.53,.13,timber);
      cub(wood,X,bh-.12,0,.12,.18,d+.08,timber);
      cub(wood,X+side*.06,.19,-.63,.13,1.66,.95,dark);cub(wood,X+side*.13,.22,-.63,.075,1.50,.78,C('#806752'));
      cub(stone,X+side*.13,.13,-.63,.35,.15,1.12,foundation);
      cub(wood,X+side*.11,1.63,-.63,.095,.063,.83,timber);
    }
    // Each roof has pitched faces and a shallow fascia, hand-painted variation per roof panel.
    for(const side of [-1,1]){
      for(let k=0;k<6;k++){
        const z0=mix(-hd,hd,k/6),z1=mix(-hd,hd,(k+1)/6);
        roof.quad(at(side*hw,eave,z0),at(0,peak,z0),at(0,peak,z1),at(side*hw,eave,z1),tint(roofCol,.96+.07*rand()));
      }
      roof.quad(at(side*hw,eave,-hd),at(side*hw,eave-.085,-hd),at(side*hw,eave-.085,hd),at(side*hw,eave,hd),tint(roofCol,.74));
    }
    beam(roof,at(0,peak+.014,-hd),at(0,peak+.014,hd),.10,.105,tint(roofCol,1.17));
    const cx=w*.27,cz=d*.23; cub(stone,cx,peak-.88,cz,.53,1.29,.59,C('#a9937a'));
    cub(stone,cx,peak+.35,cz,.63,.15,.69,C('#897565'));
    if((idx===0||idx===3)&&Math.abs(x)<32){
      // Stall canopy towards the plaza with ochre and muted wine/sapphire stripes.
      const side=x>0?-1:1,len=d*.61;
      for(let k=0;k<6;k++){
        const z0=mix(-len*.5,len*.5,k/6),z1=mix(-len*.5,len*.5,(k+1)/6);
        const cloth=k%2?C('#cfb997'):C(idx===3?'#96805a':'#986c5c');
        roof.quad(at(side*w*.50,2.24,z0),at(side*(w*.5+1.08),1.99,z0),at(side*(w*.5+1.08),1.99,z1),at(side*w*.50,2.24,z1),cloth);
        roof.quad(at(side*(w*.5+1.08),1.99,z0),at(side*(w*.5+1.08),1.83,z0),at(side*(w*.5+1.08),1.83,z1),at(side*(w*.5+1.08),1.99,z1),cloth);
      }
      for(const v of [-len*.5,len*.5])cub(wood,side*(w*.5+1.1),.17,v,.075,1.86,.075,timber);
    }
    contact(x,z,w*.93,d*.81,.29,.28);
  }
  // Stamped blocks set in sand show streets at both tabletop and eye level.
  for(let j=-40;j<42;j+=1.35)for(let k=-5;k<6;k++){
    if(rand()<.37)continue;let x=(k+((Math.floor(j*10)%2)*.35))*1.07,z=j+(rand()-.5)*.13,hx=.34+.15*rand(),hz=.34+.12*rand();
    let co=tint('#b4a48c',.9+.20*rand()),p=(u,v)=>[x+u,H(x+u,z+v)+.06,z+v];
    stone.quad(p(-hx,-hz),p(-hx,hz),p(hx,hz),p(hx,-hz),co);
  }
}
function buildRiver(group,land,rand){
  const n=128,K=6,pos=[],vrs=[],indices=[];
  for(let i=0;i<=n;i++){
    const x=-111+222*i/n, center=riverLine(x),w=riverWidth(x);
    for(let j=0;j<=K;j++){
      const k=mix(-1,1,j/K),z=center+k*w;
      pos.push(x,riverY(x)+.046,z);vrs.push(k);
      if(i<n&&j<K){const a=i*(K+1)+j,b=a+1,c=a+K+1,d=c+1;indices.push(a,b,c,c,b,d);}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('crossChannel',new T.Float32BufferAttribute(vrs,1));g.setIndex(indices);
  const mat=new T.ShaderMaterial({uniforms:{time:{value:0},deep:{value:C('#569398')},shallow:{value:C('#a5bda4')},shine:{value:C('#f3e0b0')},haze:{value:C('#c2cfce')}},
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`attribute float crossChannel;uniform float time;varying float crossAt;varying vec2 worldXZ;varying float dep;
    void main(){vec3 p=position;worldXZ=p.xz;crossAt=crossChannel;p.y+=.023*sin(p.x*.51-p.z*.93-time*1.2)*(1.-crossAt*crossAt);
      vec4 mv=modelViewMatrix*vec4(p,1.0);dep=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader:`uniform vec3 deep,shallow,shine,haze;uniform float time;varying float crossAt;varying vec2 worldXZ;varying float dep;
    void main(){vec2 p=worldXZ;float a=abs(crossAt),m=sin(p.y*1.9+.55*sin(p.x*.46-time*.78)+.44*sin(p.x*.92-time*1.35)+.55*p.x-time*1.3);
    float w=sin(p.y*3.1-.23*p.x+.53*sin(p.x*.51-time*1.18)+.66*sin(p.y*.64-time*.73));
    vec3 c=mix(deep,shallow,smoothstep(.28,1.,a));c+=vec3(.027,.037,.026)*m;float fall=1.-smoothstep(60.,132.,dep);
    float streak=smoothstep(.69,.95,m)*smoothstep(.53,.88,w)*fall;
    c=mix(c,shine,streak*.53+smoothstep(.962,.999,a)*.37);
    c=mix(c,haze,smoothstep(57.,191.,dep));gl_FragColor=vec4(c,.67+.16*(1.-a));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`});
  const m=new T.Mesh(g,mat);m.name='RunningShallows';m.renderOrder=1;group.add(m);
  // The old crossing is scenery outside the contest meadow; the entire creek is fordable.
  const b=new Batch(),x=-49,z=riverLine(x),w=riverWidth(x)+1.8,topHeight=f=>riverY(x)+.48+2.3*Math.cos(f*Math.PI*.5);
  for(let j=0;j<16;j++){
    const s=mix(-1,1,j/16),e=mix(-1,1,(j+1)/16),pa=(u,v,down)=>[x+u,topHeight(v)-down,z+w*v],co=C(j%3?'#aca895':'#b6af99');
    b.quad(pa(-1.5,s,0),pa(-1.5,e,0),pa(1.5,e,0),pa(1.5,s,0),co);
    for(const side of [-1,1]){b.quad(pa(side*1.5,s,0),pa(side*1.5,e,0),pa(side*1.5,e,.46),pa(side*1.5,s,.46),co);
      block(b,x+side*1.42,topHeight((s+e)/2),z+w*(s+e)/2,.25,j%4===0?.72:.35,(e-s)*w*.95,0,co);}
  }
  // Banded river rocks sit in the shallows, reeds mark the edge but never block travel.
  for(let i=0;i<76;i++){
    const xx=(rand()-.5)*135,h=Math.sign(rand()-.5),zz=riverLine(xx)+h*(riverWidth(xx)+rand()*1.85),yy=land.heightAt(xx,zz),r=.18+rand()*.48;
    frustum(b,xx,yy-.40*r,zz,r*.85,r*.50,.57*r,6,C('#949b88'),rand()*TAU,.75,.06*r,.02*r,.2);
  }
  group.add(b.mesh(new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}),'RiverCrossingAndPebbles'));
  return t=>{mat.uniforms.time.value=t%8192;};
}
