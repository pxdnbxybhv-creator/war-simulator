/*
 * 战局 / Painted regiments
 * Original low-poly miniature sculpts. Each archetype is packed into ONE
 * vertex-coloured draw, even when both sides field a hundred of that type.
 * UV-free, no texture fetches / imported character art / external assets.
 */
import * as T from './vendor/three.module.min.js';
import { UNIT_TYPES } from './units.js';

const FACTIONS=['#408ab1','#be624d'];
const P={
  ink:'#263139',iron:'#394956',steel:'#85939c',edge:'#b7beb4',gold:'#c59a54',lightGold:'#eed28b',ivory:'#e1ceb0',
  linen:'#d0bb96',hide:'#775746',boot:'#51413d',oak:'#795b42',face:'#c48e74',hair:'#493a36',shade:'#554950',white:'#eddbbd',
  fur:'#79594c',deepFur:'#4e3d39',mane:'#9e785b',stone:'#718579',darkStone:'#465e59',moss:'#879b73',bark:'#54483c',
  slate:'#455369',violet:'#76678e',lilac:'#c29bc8',jade:'#83c7b2',teal:'#539c99',glass:'#89d5d4',ember:'#efb176',
  team:'#ffffff',teamDark:'#b4b5b8',teamLight:'#ffffff',
};
const M=['team','teamDark','teamLight'];
const V=new T.Vector3(), N=new T.Vector3(), S=new T.Vector3(), Q=new T.Quaternion(), E=new T.Euler(), MAT=new T.Matrix4(), NORMAL=new T.Matrix3();
const ZERO=[0,0,0];
const PRIMS=new Map(), COLORS=new Map();
function color(name){const hex=P[name]||name; if(!COLORS.has(hex)) COLORS.set(hex,new T.Color(hex));return COLORS.get(hex)}
function prim(k,f){if(!PRIMS.has(k)){const g=f();const v=g.index?g.toNonIndexed():g;v.computeVertexNormals(); PRIMS.set(k,v); if(v!==g)g.dispose()}return PRIMS.get(k)}
const box=()=>prim('box',()=>new T.BoxGeometry(1,1,1));
const sphere=(n=8,r=5)=>prim('s'+n+':'+r,()=>new T.SphereGeometry(.5,n,r));
const ico=()=>prim('ico',()=>new T.IcosahedronGeometry(.5,0));
const cyl=(top=1,bottom=1,n=8)=>prim('c'+top+':'+bottom+':'+n,()=>new T.CylinderGeometry(.5*top,.5*bottom,1,n,1));
const tor=(th=.085,n=12)=>prim('r'+th+':'+n,()=>new T.TorusGeometry(.5,th,4,n));

/* Each emitted vertex belongs to an articulated limb and carries its rest
 * pivot. Animation runs on the GPU. Tags: +/-1 legs, +/-2 arms, 3 cloak,
 * 4 crest, 5 trunk, 6 display rotor, 7 banner, +/-8 beast forelegs. */
class Sculpt{
 constructor(baseHeight,mode=0){this.baseHeight=baseHeight;this.mode=mode;this.p=[];this.n=[];this.c=[];this.tones=[];this.mask=[];this.rig=[];this.bone=0;this.pivot=ZERO;this.seed=0;}
 joint(b,p=ZERO){this.bone=b;this.pivot=p;return this;}
 part(g,x,y,z,w,h,d,tone,rotation=ZERO,glow=0){
   Q.setFromEuler(E.set(...rotation)); MAT.compose(V.set(x,y,z),Q,S.set(w,h,d)); NORMAL.getNormalMatrix(MAT);
   const a=g.attributes.position,b=g.attributes.normal,c=color(tone); const mask=tone==='teamLight'?2:M.includes(tone)?1:0;
   let seed=this.seed++*117;this.tones.push([this.c.length/3,this.c.length/3+a.count,tone]);
   for(let i=0;i<a.count;i++){
     V.fromBufferAttribute(a,i).applyMatrix4(MAT); N.fromBufferAttribute(b,i).applyMatrix3(NORMAL).normalize();
     const tint=.95+.055*Math.min(1,Math.max(0,V.y/this.baseHeight))+.025*(.5+.5*Math.sin(Math.floor(i/3)*1.11+seed));
     this.p.push(V.x,V.y,V.z);this.n.push(N.x,N.y,N.z);this.c.push(c.r*tint,c.g*tint,c.b*tint);
     this.mask.push(mask,glow);this.rig.push(this.pivot[0],this.pivot[1],this.pivot[2],this.bone);
   }
   return this;
 }
 block(x,y,z,w,h,d,c,r=ZERO){return this.part(box(),x,y,z,w,h,d,c,r);}
 egg(x,y,z,w,h,d,c,r=ZERO,n=8,s=5,glow=0){return this.part(sphere(n,s),x,y,z,w,h,d,c,r,glow);}
 gem(x,y,z,w,h,d,c,r=ZERO,glow=.35){return this.part(ico(),x,y,z,w,h,d,c,r,glow);}
 cone(x,y,z,w,h,d,c,rt=0,rb=1,n=8,r=ZERO){return this.part(cyl(rt,rb,n),x,y,z,w,h,d,c,r);}
 ring(x,y,z,w,h,d,c,r=ZERO,th=.075,glow=0){return this.part(tor(th),x,y,z,w,h,d,c,r,glow);}
 strut(a,b,w,c,wb=w,n=7){
   const diff=new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const h=diff.length();if(!h)return this;
   const rr=new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),diff.normalize()));
   return this.cone((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,w,h,w,c,wb/w,1,n,[rr.x,rr.y,rr.z]);
 }
 surface(points,indices,tone,glow=0){
   const ps=[];for(const i of indices)ps.push(...points[i]);
   const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(ps,3));g.computeVertexNormals();
   this.part(g,0,0,0,1,1,1,tone,ZERO,glow);g.dispose();return this;
 }
 banner(x,y,z,w,h,color,point=true){
   // Flat textile folded into a shallow ridge; asymmetric swallowtail.
   const points=[[x-w*.5,y,z],[x,y+.025,z+w*.13],[x+w*.5,y,z-.025],
     [x-w*.48,y-h,z+w*.11],[x,y-h*(point?1.17:.68),z+w*.23],[x+w*.5,y-h*.91,z+w*.04]];
   const front=[0,1,3,1,4,3,1,2,4,2,5,4];
   return this.surface(points,front.concat(front.slice().reverse()),color);
 }
 remap(scheme){for(const [i0,i1,tone] of this.tones){const repl=scheme[tone];if(!repl)continue;const from=color(tone),to=color(repl);for(let i=i0;i<i1;i++){const j=i*3,light=this.c[j]/Math.max(.00001,from.r);this.c[j]=to.r*light;this.c[j+1]=to.g*light;this.c[j+2]=to.b*light;}}return this;}
 finish(){const g=new T.BufferGeometry();for(const [k,arr,d] of [['position',this.p,3],['normal',this.n,3],['color',this.c,3],['paintMask',this.mask,2],['jointData',this.rig,4]])g.setAttribute(k,new T.Float32BufferAttribute(arr,d));g.computeBoundingBox();g.computeBoundingSphere();return g;}
}
function shield(b,x,y,z,w=.46,h=.70){
 // Heraldic kite shape with a warm rim and enameled inset.
 for(const [k,c,off] of [[1,'gold',0],[.87,'team',.016]]){
 const p=[[x,y+h*.50*k,z+off],[x+w*.52*k,y+h*.28*k,z+off],[x+w*.44*k,y-h*.18*k,z+off],[x,y-h*.55*k,z+off],[x-w*.44*k,y-h*.18*k,z+off],[x-w*.52*k,y+h*.28*k,z+off],[x,y,z+w*.14+off]];
 let ix=[];for(let i=0;i<6;i++)ix.push(i,(i+1)%6,6,6,(i+1)%6,i); b.surface(p,ix,c);
 }
 b.gem(x,y+.04,z+w*.18,w*.24,h*.35,.055,'ivory',ZERO,0);
}
function figure(b,option={}){
 const {robe=false,helmet=true,tech=false,flag=false}=option;
 const shoulder=.335,hip=.15;
 for(const side of [-1,1]){
  const x=side*hip;b.joint(side,[x,.78,0]);
  b.strut([x*.92,.79,0],[x,.33,.012],.22,tech?'ink':'shade',.17);
  b.cone(x,.28,.015,.205,.28,.22,tech?'steel':'boot',.91,1,7);
  b.egg(x,.104,.077,.224,.19,.32,'boot'); if(!robe)b.block(x,.40,.098,.16,.095,.055,'iron');
 }
 b.joint(0);
 b.cone(0,.89,0,.62,.46,.45,robe?'violet':'teamDark',.79,1,8);
 b.cone(0,1.155,0,.67,.39,.445,tech?'iron':robe?'slate':'steel',1,.75,8);
 b.egg(0,1.27,.008,.65,.27,.43,tech?'iron':robe?'slate':'steel');
 b.cone(0,.955,.005,.56,.095,.42,'hide',1,1,8);b.block(.015,.965,.222,.117,.078,.046,'gold');
 b.banner(0,1.29,.222,.27,.47,'team');b.gem(0,1.20,.26,.09,.14,.035,'lightGold',ZERO,0);
 if(robe){
 b.joint(3,[0,.99,0]);b.cone(0,.65,-.012,.73,.63,.54,'violet',.56,1,8);b.banner(0,.89,.225,.22,.49,'team');
 }
 b.joint(3,[0,1.35,-.135]);b.banner(0,1.36,-.236,.53,.68,'teamDark',false);
 b.joint(0);b.cone(0,1.365,0,.21,.2,.20,'linen',1,1);b.egg(0,1.55,.024,.389,.405,.359,'face',ZERO,8,6);
 if(helmet){b.egg(0,1.665,-.024,.476,.294,.439,tech?'iron':'steel');b.cone(0,1.60,0,.458,.067,.427,tech?'teal':'edge',1.02,1,10);
 for(const side of [-1,1]) b.block(side*.184,1.506,.025,.079,.174,.185,'iron',[-.15,0,-side*.10]);}
 else{b.egg(0,1.672,-.038,.399,.235,.366,'hair');}
 if(tech){
 b.block(0,1.55,.177,.33,.098,.06,'ink'); b.block(0,1.56,.210,.27,.027,.016,'glass');}
 else{for(const side of [-1,1]) b.block(side*.081,1.555,.18,.038,.027,.019,'ink');b.egg(0,1.511,.202,.074,.079,.067,'face');}
 for(const side of [-1,1]){
 const sx=side*shoulder;b.joint(side*2,[sx,1.27,0]);
 b.strut([sx,1.26,0],[side*.40,1.046,.019],.206,robe?'violet':tech?'steel':'team',.161);
 b.strut([side*.40,1.044,.019],[side*.43,.94,.139],.161,robe?'slate':'hide',.143);
 b.egg(side*.43,.937,.144,.159,.157,.156,tech?'edge':'face');
 b.egg(sx,1.268,0,.332,.25,.325,robe?'team':tech?'steel':'iron');b.gem(sx,1.293,.17,.119,.11,.061,'teamLight',ZERO,0);
 }
 b.joint(0);if(flag)flagKit(b);return b;
}
function plume(b,c='team'){
 b.joint(4,[0,1.77,-.06]);b.egg(0,1.835,-.066,.12,.24,.30,c,[.18,0,0],7,4);
 b.egg(0,1.80,-.195,.094,.14,.214,c,[.45,0,0],7,4);b.joint(0);
}
function flagKit(b){
 b.joint(0);b.strut([-.24,.79,-.21],[-.33,2.42,-.29],.052,'oak');b.gem(-.33,2.41,-.29,.075,.13,.075,'gold');
 b.joint(7,[-.33,2.29,-.29]);b.banner(-.58,2.26,-.27,.45,.51,'team');b.gem(-.58,2.06,-.19,.11,.18,.035,'lightGold',ZERO,0);b.joint(0);
}
function crescent(b,x,y,z,scale=1){
 const p=[[x-.20*scale,y+.13*scale,z],[x-.07*scale,y-.15*scale,z],[x+.14*scale,y-.19*scale,z],[x+.29*scale,y+.04*scale,z],
 [x+.10*scale,y-.05*scale,z+.05*scale],[x-.03*scale,y-.02*scale,z+.05*scale]];
 const ix=[0,1,5,1,2,5,2,4,5,2,3,4];b.surface(p,ix.concat(ix.slice().reverse()),'lightGold');
}
function classic(style){
 const b=new Sculpt(1.83);figure(b,{helmet:style!=='archer',flag:style==='standard'});
 if(style==='archer'){
 b.joint(0);b.cone(0,1.719,-.026,.62,.35,.52,'teamDark',.10,1,7,[.12,0,-.20]);b.banner(.13,1.54,-.14,.21,.58,'team');
 b.joint(-2,[-.335,1.27,0]);const x=-.449;
 const bowPts=[[x-.04,.27,.045],[x-.10,.49,.17],[x-.02,.71,.37],[x,.95,.46],[x-.04,1.19,.39],[x-.17,1.46,.19],[x-.09,1.69,.03]];for(let i=0;i<bowPts.length-1;i++)b.strut(bowPts[i],bowPts[i+1],.087,i%2?'oak':'gold',.063);for(const v of [bowPts[0],bowPts.at(-1)])b.gem(...v,.16,.19,.12,'jade',ZERO,.58);b.egg(x,.94,.45,.14,.13,.12,'gold');
 b.joint(0);b.strut([.17,.86,-.21],[.32,1.38,-.270],.167,'hide',.173);
 } else {
 plume(b);
 b.joint(-2,[-.335,1.27,0]);shield(b,-.455,1.08,.275,.66,.91);b.gem(-.455,1.13,.420,.15,.23,.075,'teamLight',ZERO,0);
 b.joint(2,[.335,1.27,0]); if(style==='guard'||style==='standard'){
 b.block(.44,1.15,.135,.086,.47,.083,'oak',[-.09,0,.04]);
 b.strut([.31,1.16,.15],[.57,1.16,.15],.092,'gold');b.gem(.44,1.55,.14,.224,.73,.128,'edge',[-.08,0,.04],0);b.gem(.42,1.93,.16,.19,.31,.10,'ivory',ZERO,.12);}
 else {b.strut([.44,.73,.14],[.45,1.64,.15],.053,'oak');b.gem(.45,1.75,.15,.134,.315,.085,'edge',ZERO,0);}
 }
 return b;
}
function mage(curse=false){
 const b=new Sculpt(1.93);figure(b,{robe:true,helmet:false});
 b.joint(0);b.cone(0,1.79,-.058,.71,.62,.60,curse?'slate':'violet',.07,1,7,[.27,0,-.14]);b.cone(0,1.56,-.018,.77,.08,.71,'gold',.98,1,10);
 b.egg(0,1.63,-.024,.482,.20,.447,'violet');b.banner(0,1.56,.202,.315,.19,curse?'teal':'teamDark');
 b.joint(2,[.335,1.27,0]); b.strut([.46,.26,.16],[.46,1.97,.16],.079,'oak',.093);b.ring(.46,2.11,.16,.49,.48,.47,'gold',[0,.12,.21],.062,.2);
 b.gem(.46,2.12,.16,.245,.43,.232,curse?'lilac':'jade',ZERO,1);if(curse)crescent(b,.46,2.11,.23,1.08);b.joint(-2,[-.335,1.27,0]);
 b.gem(-.44,1.041,.26,.12,.16,.12,curse?'jade':'lilac',[.15,.38,.46],.75);
 b.joint(7,[0,1.32,-.14]);b.banner(-.18,1.30,-.27,.26,.91,curse?'teal':'violet');
 return b;
}
function powder(){
 const b=new Sculpt(1.85);figure(b);
 b.joint(0);b.cone(0,1.626,-.02,.54,.123,.49,'iron',.83,1,10);b.ring(0,1.58,.17,.331,.113,.12,'gold',ZERO,.075);
 b.block(0,1.546,.181,.27,.055,.05,'slate');for(const x of [-.077,.077]) b.gem(x,1.555,.214,.091,.072,.034,'glass',ZERO,.41);
 b.egg(0,1.08,-.26,.46,.49,.35,'hide');b.cone(-.19,1.24,-.26,.13,.27,.14,'gold',1,1);b.cone(.19,1.23,-.26,.13,.25,.14,'gold',1,1);
 for(const side of [-1,1]){b.joint(side*2,[side*.335,1.27,0]);b.egg(side*.427,.96,.21,.245,.27,.23,'gold');b.gem(side*.427,1.134,.215,.148,.29,.148,'ember',ZERO,.87);b.ring(side*.427,1.075,.214,.255,.26,.25,'gold',[1.57,0,0],.07,.15);}
 return b;
}
function giant(){
 const b=new Sculpt(3.30);
 for(const sign of [-1,1]){
 let x=sign*.315;b.joint(sign,[x,1.31,0]);b.egg(x,1.0,-.01,.55,.92,.53,'darkStone');b.gem(x,.62,.08,.49,.44,.49,'stone',ZERO,0);b.egg(x,.299,0,.48,.54,.49,'stone');b.egg(x,.133,.13,.56,.268,.69,'darkStone');
 }
 b.joint(0);b.gem(0,1.83,-.043,1.34,1.6,.97,'darkStone',ZERO,0);b.egg(0,2.10,.047,1.40,1.13,.94,'stone',ZERO,7,4);
 b.cone(0,1.477,0,1.12,.23,.83,'bark',.95,1,8);b.banner(0,1.49,.445,.48,.48,'team');
 b.egg(0,2.769,.009,.80,.84,.70,'stone',ZERO,7,5);
 b.block(0,2.831,.30,.532,.12,.098,'darkStone',[.13,0,0]);for(const s of [-1,1])b.gem(s*.132,2.783,.363,.092,.068,.042,'jade',ZERO,1);
 b.gem(0,2.67,.339,.18,.198,.144,'stone',ZERO,0);b.joint(0);
 for(const [x,yy,z,k] of [[-.41,2.53,-.12,.72],[.48,2.55,-.11,.62],[-.11,3.18,-.10,.46],[.13,3.19,-.12,.33]]){b.gem(x,yy,z,.28*k,.31*k,.29*k,'moss',[.3,.5,.21],0);}
 for(const side of [-1,1]){
 let sx=side*.65;b.joint(side*2,[sx,2.33,0]);b.gem(sx,2.34,.01,.72,.78,.71,'stone',[.21,.3,0],0);b.egg(side*.839,1.98,0,.56,.70,.59,'darkStone');b.egg(side*.93,1.55,.086,.54,.60,.58,'stone');
 b.cone(side*.93,1.386,.09,.54,.17,.55,'teamDark',1,1);b.gem(side*.93,1.16,.14,.60,.55,.60,'darkStone',[.19,0,side*.13],0);}
 b.joint(0);shield(b,-.06,2.10,.46,.37,.46);return b;
}
// The four large figures do not share the same base sculpture. Their shapes,
// limb proportions and role props tell four different miniature stories.
function treant(){
 const b=new Sculpt(4.0);
 for(const s of [-1,1]){const x=s*.34;b.joint(s,[x,1.45,0]);
  b.strut([x,1.47,0],[s*.35,.73,-.04],.51,'bark',.38,7);
  b.strut([s*.35,.80,-.04],[s*.50,.15,.12],.38,'oak',.25,7);
  for(const k of [-1,0,1])b.strut([s*.5,.27,.08],[s*.5+k*.23,.06,.42+Math.abs(k)*.04],.17,'bark',.026,6);
  b.gem(s*.45,.61,.16,.26,.29,.32,'moss',[.18,.1,s*.32],.05);
 }
 b.joint(0);b.cone(0,1.82,0,1.12,1.47,.90,'bark',1,.70,7,[.04,.15,.10]);
 b.cone(-.17,2.48,-.045,.85,.86,.69,'oak',.64,1,7,[.07,.2,-.1]);
 for(const s of [-1,1])b.strut([s*.20,1.33,.35],[s*.29,2.45,.37],.09,'oak',.06,5);
 b.gem(0,2.22,.52,.23,.44,.18,'jade',[.02,0,.10],.85);b.banner(.05,1.62,.48,.43,.53,'teamLight');
 // Face carved as a hollow in the trunk, not the rock giant's head.
 b.gem(-.08,2.72,.27,.51,.57,.32,'oak',[0,.10,.12],0);b.block(-.08,2.83,.44,.36,.08,.05,'bark',[0,0,-.06]);
 for(const s of [-1,1])b.gem(-.08+s*.115,2.76,.464,.10,.075,.045,'lightGold',ZERO,.9);
 b.joint(4,[0,2.86,0]);
 for(const [x,z,h] of [[-.5,-.08,3.6],[.45,-.12,3.74],[-.1,.12,3.85]]){b.strut([-.03,2.85,0],[x,h-.15,z],.20,'bark',.10,6);b.gem(x,h,z,.79,.46,.76,'moss',[.08,.25,.11],0);b.gem(x+.23,h+.13,z-.1,.51,.35,.51,'#739b64',ZERO,0);}
 for(const s of [-1,1]){b.joint(s*2,[s*.51,2.41,-.03]);
  b.strut([s*.45,2.44,-.02],[s*.94,2.06,.03],.36,'bark',.27,7);b.strut([s*.94,2.06,.03],[s*1.14,1.49,.17],.27,'oak',.18,7);
  b.strut([s*.94,2.13,.03],[s*1.12,2.75,-.06],.16,'oak',.045,5);b.gem(s*1.10,2.71,-.06,.55,.40,.46,'moss',ZERO,0);
  for(const k of [-1,1])b.strut([s*1.13,1.51,.15],[s*1.13+k*.14,1.22,.24],.11,'bark',.02,6);
  b.gem(s*1.11,1.50,.14,.27,.27,.22,'#9fac6b',[.10,.3,.15],0);
 }
 return b;
}
function drumTower(){
 const b=new Sculpt(4.25);
 for(const s of [-1,1]){const x=s*.42;b.joint(s,[x,1.30,0]);b.block(x,.91,0,.58,.79,.64,'oak');b.cone(x,.45,0,.57,.28,.58,'gold',1,1,8);b.block(x,.19,.12,.65,.30,.77,'darkStone');b.block(x,.94,.347,.22,.43,.056,'teamLight');}
 b.joint(0);b.cone(0,1.43,-.04,1.39,.29,1.07,'gold',1,1,10);b.cone(0,1.93,-.03,1.48,.85,1.07,'oak',1,1,10);
 b.cone(0,2.38,-.03,1.58,.18,1.14,'gold',1,1,10);b.cone(0,1.53,-.03,1.53,.15,1.13,'gold');
 // Round bronze ceremonial drum faces the viewer under a moving lantern roof.
 b.cone(0,1.98,.58,1.06,.27,1.06,'gold',1,1,14,[Math.PI/2,0,0]);b.cone(0,1.98,.735,.89,.062,.89,'linen',1,1,14,[Math.PI/2,0,0]);
 b.gem(0,1.98,.785,.20,.20,.09,'ember',ZERO,.82);
 for(const s of [-1,1]){b.strut([s*.57,2.35,-.30],[s*.54,3.19,-.31],.15,'oak',.12,6);b.block(s*.64,2.68,-.08,.17,.48,.16,'teamDark');}
 b.cone(0,3.20,-.07,1.48,.24,1.32,'gold',.91,1,8);b.cone(0,3.47,-.07,1.78,.55,1.46,'hide',.48,1,8);b.cone(0,3.78,-.07,.91,.29,.85,'gold',.18,1,8);
 b.joint(6,[0,3.94,-.07]);b.gem(0,3.98,-.07,.22,.39,.22,'ember',ZERO,.90);b.ring(0,3.95,-.07,.38,.38,.38,'lightGold',[.28,0,.3],.04,.4);
 b.joint(0);for(const s of [-1,1]){b.strut([s*.64,2.58,-.32],[s*.89,3.11,-.43],.055,'gold');b.joint(7,[s*.85,3.0,-.43]);b.banner(s*1.04,3.0,-.43,.38,.79,'team');}
 for(const s of [-1,1]){b.joint(s*2,[s*.69,2.33,-.07]);b.cone(s*.79,2.31,-.04,.53,.41,.52,'gold',1,1,8,[0,0,-s*.63]);
  b.strut([s*.78,2.28,-.07],[s*1.05,1.83,.15],.28,'oak',.21,6);b.strut([s*1.04,1.83,.15],[s*.93,1.60,.52],.20,'gold',.16,6);
  b.gem(s*.94,1.61,.53,.28,.28,.27,'darkStone',ZERO,0);b.strut([s*.94,1.62,.51],[s*.73,1.97,.80],.11,'oak');b.egg(s*.71,2.0,.83,.31,.26,.28,'linen');}
 return b;
}
function crystalGolem(){
 const b=new Sculpt(4.10);
 for(const s of [-1,1]){const x=s*.34;b.joint(s,[x,1.42,0]);b.gem(x,1.03,0,.56,.88,.49,'glass',[.14,.3,s*.16],.22);b.gem(s*.43,.43,.11,.53,.69,.58,'teal',[.13,-s*.18,0],.1);b.gem(s*.44,.13,.25,.56,.27,.68,'slate',ZERO,0);b.ring(s*.33,1.30,0,.53,.13,.52,'lightGold',[1.57,0,0],.04,.45);}
 b.joint(0);b.gem(0,2.00,0,1.19,1.62,1.08,'teal',[.05,.31,.05],.12);b.gem(0,2.24,.22,.99,1.06,.76,'glass',[.24,.22,.10],.38);
 b.gem(0,2.19,.70,.29,.52,.16,'lilac',[.02,0,.02],1);b.ring(0,2.18,.64,.65,.83,.15,'gold',[.13,0,0],.062,.18);
 b.gem(0,3.20,-.02,.59,.97,.58,'glass',[.14,.32,0],.25);b.block(0,3.21,.30,.37,.104,.08,'slate');
 for(const s of [-1,1])b.gem(s*.102,3.22,.353,.09,.07,.041,'ivory',ZERO,.95);
 b.joint(6,[0,3.19,0]);b.ring(0,3.16,0,.83,.30,.79,'lilac',[1.03,0,.14],.056,.52);
 b.joint(0);b.gem(0,1.48,.44,.25,.30,.12,'teamLight',ZERO,.1);
 for(const s of [-1,1]){b.joint(s*2,[s*.61,2.65,0]);b.gem(s*.72,2.67,-.02,.65,.88,.66,'glass',[.16,.22,-s*.35],.45);b.ring(s*.86,2.29,.04,.50,.22,.50,'gold',[1.4,0,s*.25],.06,.20);
  b.gem(s*.91,1.98,.18,.49,.79,.52,'teal',[.25,.12,s*.40],.2);b.gem(s*1.04,1.63,.33,.55,.59,.54,'glass',[.11,.31,s*.24],.48);b.gem(s*1.04,1.59,.59,.20,.27,.15,'lilac',ZERO,.94);}
 return b;
}
function mammoth(){
 const b=new Sculpt(3.60);
 for(const side of [-1,1])for(const fore of [-1,1]){
 let x=side*.485,z=fore*.65;let bone=side*(fore===1?8:1);b.joint(bone,[x,1.56,z]);
 b.cone(x,.85,z,.448,1.42,.44,'fur',1.18,.94,8);b.egg(x,.192,z+.02,.46,.31,.54,'deepFur');b.cone(x,.32,z,.449,.14,.439,'teamDark',1,1,8);
 }
 b.joint(0);b.egg(0,1.72,-.05,1.73,1.62,2.54,'fur',[-.04,0,0],10,6);b.egg(0,1.83,.75,1.32,1.39,1.31,'deepFur',ZERO,9,6);
 b.egg(0,2.05,.99,1.23,1.11,1.04,'fur');b.egg(0,2.40,1.03,.84,.53,.57,'mane');
 for(const s of [-1,1]){
 b.egg(s*.52,1.97,.78,.366,.72,.70,'deepFur',[0,0,s*.21]);b.egg(s*.415,2.103,1.36,.091,.109,.09,'ink');
 b.strut([s*.33,1.72,1.21],[s*.45,1.48,1.66],.173,'ivory',.128);b.strut([s*.45,1.48,1.66],[s*.49,1.53,1.92],.13,'ivory',.078);b.strut([s*.49,1.53,1.92],[s*.43,1.76,2.04],.08,'ivory',.009);
 for(let k=0;k<4;k++)b.cone(s*(.71-.055*k),1.43,.29-k*.34,.209,.49,.268,k%2?'fur':'mane',1,0,5,[s*.08,0,s*.09]);
 }
 b.joint(5,[0,1.84,1.3]);b.strut([0,1.91,1.36],[0,1.22,1.48],.279,'fur',.22);b.strut([0,1.22,1.48],[.063,.85,1.6],.22,'fur',.16);b.strut([.063,.85,1.6],[.069,.89,1.82],.164,'mane',.125);
 b.joint(0);b.egg(0,2.331,-.18,1.42,.413,1.36,'teamDark');
 for(const s of [-1,1]){b.block(s*.675,1.97,-.21,.095,.64,1.05,'team',[0,0,s*.08]);b.block(s*.731,1.717,-.21,.10,.063,1.05,'gold');}
 b.egg(0,2.50,-.23,.78,.24,.70,'hide');b.cone(0,2.79,-.25,.49,.61,.43,'team',.91,1,7);b.egg(0,3.22,-.24,.37,.39,.33,'face');
 b.egg(0,3.35,-.26,.45,.29,.414,'steel');b.block(0,3.22,-.046,.277,.041,.042,'ink'); b.gem(0,3.55,-.27,.125,.28,.24,'team',ZERO,0);
 b.strut([-.45,2.23,-.51],[-.45,3.61,-.51],.052,'oak');b.joint(7,[-.45,3.48,-.51]);b.banner(-.68,3.45,-.51,.45,.54,'team');b.gem(-.68,3.18,-.42,.102,.15,.036,'lightGold',ZERO,0);return b;
}
function arcTech(heavy=false){
 const b=new Sculpt(2.0);figure(b,{tech:true});b.joint(0);
 b.block(0,1.10,-.246,.46,.48,.211,'iron');b.ring(0,1.28,-.37,.31,.34,.28,'teal',[0,.16,0],.08,.3);
 b.gem(0,1.20,.242,.25,.28,.105,'glass',[.11,0,0],.82);b.egg(0,1.78,-.02,.342,.181,.32,'team');
 b.strut([-.14,1.69,-.10],[-.20,1.98,-.14],.046,'gold');b.gem(-.20,1.97,-.14,.083,.104,.082,'glass',ZERO,.75);
 for(const side of [-1,1]){b.joint(side*2,[side*.335,1.27,0]);b.egg(side*.405,1.18,.013,.39,.37,.36,'teamDark');b.gem(side*.411,1.31,-.03,.245,.26,.22,'glass',[.13,.18,side*.14],.55);b.block(side*.432,.995,.142,.22,.217,.28,'iron');
 b.gem(side*.433,1.013,.285,.14,.132,.108,'glass',ZERO,.66);}
 if(heavy){b.joint(0);for(const side of [-1,1])b.gem(side*.30,1.38,-.18,.28,.47,.30,'team',[.17,0,-side*.23],0);}
 return b;
}
function blade(){
 const b=new Sculpt(1.83);figure(b,{helmet:false});
 b.joint(0);b.egg(0,1.668,-.032,.414,.278,.397,'slate',[.04,0,.13]);b.block(0,1.508,.144,.33,.115,.094,'teamDark');
 b.joint(7,[0,1.40,-.18]);b.banner(-.048,1.4,-.23,.34,.83,'team');
 for(const s of [-1,1]){b.joint(s*2,[s*.335,1.27,0]);const x=s*.43;
 b.strut([x,.89,.12],[x*1.07,.98,.34],.057,'gold');b.gem(x*1.15,1.05,.52,.16,.30,.64,'edge',[.84,0,s*.32],0);b.gem(x*1.19,1.16,.76,.105,.18,.35,'ivory',[.84,0,s*.25],.10);b.gem(x,1.01,.25,.13,.13,.10,'gold',ZERO,0);}
 return b;
}
function bell(){
 const b=new Sculpt(1.82);figure(b,{flag:true});
 b.joint(0);b.cone(0,1.711,-.035,.423,.24,.41,'team',.87,1,8);b.cone(0,1.621,-.02,.435,.045,.416,'gold',1,1,8);
 b.cone(0,.99,.38,.79,.43,.64,'oak',1,1,10);b.cone(0,1.212,.38,.84,.081,.68,'gold');b.cone(0,.77,.38,.81,.067,.656,'gold');
 b.egg(0,1.261,.38,.75,.051,.62,'ivory');for(const s of [-1,1]){b.joint(s*2,[s*.335,1.27,0]);const x=s*.418;
 b.strut([x,.955,.16],[x*.53,1.272,.424],.035,'oak');b.egg(x*.53,1.272,.424,.133,.103,.113,'linen');}
 return b;
}
function priest(){
 const b=new Sculpt(1.88);figure(b,{robe:true,helmet:false});
 b.joint(0);b.ring(0,1.70,-.08,.52,.52,.46,'lightGold',ZERO,.057,.24);b.cone(0,1.69,-.035,.443,.196,.39,'ivory',.61,1,7);
 b.joint(2,[.335,1.27,0]);b.strut([.43,.68,.15],[.43,1.56,.15],.052,'gold');
 b.block(.43,1.61,.15,.21,.235,.20,'darkStone');b.gem(.43,1.63,.167,.236,.30,.212,'lightGold',ZERO,.82);b.cone(.43,1.81,.15,.26,.13,.25,'gold',.2,1,6);
 b.joint(-2,[-.335,1.27,0]);shield(b,-.422,.983,.224,.235,.34);return b;
}
function prism(){
 const b=arcTech(true);b.joint(6,[0,2.01,-.06]);
 b.gem(0,2.02,-.056,.22,.37,.22,'lilac',[.05,0,.1],.63);
 b.ring(0,2.034,-.056,.53,.51,.50,'teal',[.28,.07,.29],.043,.43);
 b.joint(-2,[-.335,1.27,0]);shield(b,-.44,1.049,.31,.49,.76);return b;
}
const BUILDERS={guard:()=>classic('guard'),blade,bow:()=>classic('archer'),giant,mammoth,spark:powder,bell,frost:()=>mage(false),hex:()=>mage(true),oracle:priest,pulse:()=>arcTech(),prism};
// Additional regiments are not recolours: e.g. the ibex and stag have a
// separate ungulate skeleton, while each school has its own insignia prop.
function ungulate(stag=false){
 const b=new Sculpt(3.22),dark=stag?'darkStone':'deepFur',coat=stag?'stone':'mane',prong=stag?'jade':'ivory';
 for(const s of [-1,1])for(const f of [-1,1]){
 const x=s*.33,z=f*.57;b.joint(s*(f===1?8:1),[x,1.39,z]);
 b.strut([x,1.41,z],[x,.84,z-f*.12],.222,coat,.16);b.strut([x,.84,z-f*.12],[x,.20,z+.055],.156,dark,.086);
 b.egg(x,.13,z+.099,.157,.18,.22,'ink');}
 b.joint(0);b.egg(0,1.49,-.06,.93,.88,1.91,coat,[-.05,0,0],9,6);
 b.joint(5,[0,1.66,.50]);b.egg(0,1.84,.58,.60,1.04,.67,coat,[.46,0,0],8,5);b.egg(0,2.22,.97,.49,.49,.73,coat,[.11,0,0]);
 b.egg(0,2.15,1.227,.33,.29,.42,dark);b.egg(0,2.161,1.40,.174,.14,.116,'ink');
 for(const s of [-1,1]){b.gem(s*.229,2.26,1.09,.069,.082,.063,'ink',ZERO,0);
 b.egg(s*.274,2.40,.89,.18,.28,.13,coat,[.13,0,-s*.58]);b.strut([s*.14,2.37,.87],[s*.33,2.70,.70],.118,prong,.09);
 if(stag){b.strut([s*.33,2.70,.70],[s*.58,2.96,.59],.093,prong,.020);
 b.strut([s*.39,2.78,.68],[s*.45,3.06,.77],.072,prong,.016);b.strut([s*.29,2.64,.77],[s*.19,2.85,.92],.067,prong,.012);}
 else {b.strut([s*.33,2.70,.70],[s*.43,2.69,.46],.099,prong,.069);b.strut([s*.43,2.69,.46],[s*.39,2.54,.369],.074,prong,.035);b.strut([s*.39,2.54,.369],[s*.31,2.465,.45],.04,prong,.009);}
 }
 b.joint(0);b.egg(0,1.87,-.17,.86,.21,1.10,'teamDark');b.block(0,1.71,-.17,.848,.36,.727,'team');b.block(0,1.56,-.18,.87,.053,.741,'gold');
 if(stag){b.gem(0,2.07,-.18,.365,.39,.42,'jade',[.14,.2,.11],.66);b.joint(7,[0,1.91,-.52]);b.banner(0,1.91,-.64,.34,.59,'team');}
 else{b.cone(0,2.125,-.21,.417,.452,.339,'team',.92,1,7);b.egg(0,2.48,-.21,.297,.325,.285,'face');b.egg(0,2.59,-.23,.36,.184,.33,'steel');b.cone(0,2.72,-.24,.169,.25,.18,'gold',.15,1,6);
 b.strut([.32,1.78,-.12],[.32,2.96,-.12],.039,'oak');b.joint(7,[.32,2.86,-.12]);b.banner(.47,2.86,-.13,.31,.38,'team');}
 return b;
}
function wing(b,x,y,z,side,scale,tone){
 const t=side,w=scale;const v=[[x,y,z],[x+t*w*.30,y+w*.22,z-.08],[x+t*w*.92,y+w*.39,z-.16],[x+t*w*.67,y+w*.12,z-.12],[x+t*w*.84,y+w*.13,z-.17],[x+t*w*.48,y-.055,z-.14],[x+t*w*.63,y-.10,z-.20],[x+t*w*.17,y-.16,z-.07]];
 const ix=[0,1,7,1,2,3,1,3,7,3,4,5,3,5,7,5,6,7];b.surface(v,ix.concat(ix.slice().reverse()),tone);
}
function variant(id,archetype,accent){
 if(id==='oak')return treant();if(id==='drumtower')return drumTower();if(id==='golem')return crystalGolem();
 if(id==='ibex'||id==='elk')return ungulate(id==='elk');
 const b=(BUILDERS[archetype]||BUILDERS.guard)();b.joint(0);
 if(id==='sentinel'){
   flagKit(b);b.joint(0);b.cone(0,1.8,-.05,.35,.22,.325,'gold',.1,1,6);
 }else if(id==='skater'){
   for(const s of [-1,1]){b.joint(s,[s*.15,.78,0]);b.egg(s*.15,.065,.091,.152,.107,.54,'edge');b.joint(s*2,[s*.335,1.27,0]);wing(b,s*.34,1.21,.006,s,.31,'ivory');}
 }else if(id==='horn'){
   b.joint(-2,[-.335,1.27,0]);b.strut([-.43,.94,.14],[-.52,1.05,.41],.095,'gold',.16);b.strut([-.52,1.05,.41],[-.61,1.23,.57],.164,'gold',.30);
 }else if(id==='oak'){
   for(const s of [-1,1]){b.joint(s*2,[s*.65,2.33,0]);b.strut([s*.55,2.53,-.2],[s*.84,2.90,-.23],.17,'bark',.10);b.strut([s*.84,2.90,-.23],[s*1.05,3.11,-.11],.102,'bark',.03);b.gem(s*.98,3.11,-.15,.56,.32,.45,'moss',ZERO,0);}
   b.joint(0);b.gem(0,2.20,.52,.29,.47,.16,'jade',ZERO,.50);
 }else if(id==='cinder'){
   b.joint(0);for(const s of [-1,1])b.cone(s*.27,1.34,-.18,.20,.52,.22,'ember',0,1,6,[.12,0,-s*.23]);b.gem(0,1.82,0,.22,.30,.21,'ember',ZERO,.65);b.joint(2,[.335,1.27,0]);b.strut([.43,.96,.17],[.49,1.84,.17],.062,'oak');b.cone(.49,1.85,.17,.99,.31,.99,'ember',.06,1,9);b.cone(.49,1.70,.17,1.0,.059,1.0,'gold',1,1,9);for(let j=0;j<6;j++){let t=j*Math.PI/3;b.gem(.49+.43*Math.cos(t),1.66,.17+.43*Math.sin(t),.10,.18,.10,'lightGold',ZERO,.55);}
 }else if(id==='lantern'){
   b.joint(7,[0,1.28,-.28]);for(const s of [-1,1]){b.strut([s*.22,1.37,-.17],[s*.40,1.61,-.26],.04,'oak');b.egg(s*.4,1.65,-.25,.22,.31,.22,'ember',ZERO,7,5,.5);}b.joint(-2,[-.335,1.27,0]);b.ring(-.44,1.08,.38,.18,.18,.17,'gold',ZERO,.05);b.egg(-.44,.89,.38,.31,.35,.31,'ember',ZERO,8,5,.75);b.cone(-.44,.72,.38,.34,.057,.34,'gold');
 }else if(id==='ribbon'){
   for(const s of [-1,1]){b.joint(7,[s*.18,1.32,-.18]);b.banner(s*.33,1.35,-.21,.24,.78,accent);}
 }else if(id==='drumtower'){
   b.joint(0);b.cone(0,2.99,-.32,.71,1.17,.67,'oak',.91,1,8);b.cone(0,3.53,-.32,.85,.20,.77,'gold',.1,1,8);
   for(const s of [-1,1]){b.joint(s*2,[s*.65,2.33,0]);b.cone(s*.92,1.29,.145,.72,.39,.75,'gold',1,1,8);}
 }else if(id==='flint'){
   b.joint(0);b.cone(0,1.77,-.02,.425,.35,.419,accent,.10,1,6,[.14,0,.25]);b.joint(-2,[-.335,1.27,0]);b.gem(-.43,1.10,.22,.178,.24,.221,'ember',ZERO,.8);
 }else if(id==='smokesuit'){
   b.joint(0);for(const s of [-1,1]){b.cone(s*.147,1.12,-.33,.197,.54,.22,'gold',1,1,6);b.strut([s*.15,1.32,-.28],[s*.23,1.45,-.08],.08,'hide');}b.egg(0,1.48,.19,.224,.123,.144,'iron');
 }else if(id==='gong'){
   b.joint(0);b.ring(0,1.04,.51,.76,.71,.66,'gold',ZERO,.06);b.egg(0,1.041,.52,.70,.65,.11,'gold');b.gem(0,1.04,.584,.159,.16,.075,accent, ZERO,0);
 }else if(id==='firebird'){
   for(const s of [-1,1]){b.joint(s*2,[s*.335,1.27,0]);wing(b,s*.29,1.35,-.13,s,.78,'ember');wing(b,s*.28,1.25,-.15,s,.53,'gold');}
   b.joint(4,[0,1.69,-.08]);b.gem(0,1.95,-.13,.12,.49,.25,'ember',[.40,0,.1],.20);
 }else if(id==='thorn'){
   b.joint(0);for(const s of [-1,1]){b.strut([s*.12,1.66,-.13],[s*.23,1.98,-.15],.061,'oak',.022);b.gem(s*.23,1.94,-.15,.16,.21,.10,'moss',[.05,0,-s*.52],0);}b.joint(-2,[-.335,1.27,0]);for(const y of [.56,1.25,1.63]){b.gem(-.64,y,.18,.19,.23,.17,'jade',ZERO,.25);b.gem(-.52,y+.05,.27,.14,.14,.12,'lilac',ZERO,.55);}
 }else if(id==='sage'){
   b.joint(0);b.banner(0,1.38,.25,.23,.68,'ivory');b.joint(-2,[-.335,1.27,0]);b.block(-.46,1.10,.281,.267,.29,.07,accent,[-.3,0,.20]);
 }else if(id==='mirror'){
   b.joint(6,[0,1.82,-.13]);for(const s of [-1,1]){b.gem(s*.32,1.86,-.13,.134,.41,.102,'glass',[0,0,-s*.32],.72);}b.joint(0);b.banner(0,1.34,-.28,.64,.86,'violet');
 }else if(id==='wisp'){
   for(const s of [-1,1]){b.joint(s*2,[s*.335,1.27,0]);wing(b,s*.21,1.24,-.20,s,.57,'jade');}b.joint(6,[0,1.82,0]);b.gem(0,1.89,0,.15,.25,.15,'jade',ZERO,.85);
 }else if(id==='golem'){
   b.joint(0);for(const s of [-1,1]){b.gem(s*.61,2.57,-.12,.39,.83,.35,accent,[.02,0,-s*.33],.52);b.gem(s*.30,3.12,-.04,.23,.52,.22,'lilac',[.1,0,-s*.18],.44);}b.gem(0,2.15,.52,.29,.48,.16,'lilac',ZERO,.70);
 }else if(id==='eclipse'){
   b.joint(6,[0,1.81,-.07]);b.ring(0,1.84,-.08,.73,.71,.64,'lilac',[.1,.1,-.17],.062,.58);b.joint(0);b.banner(0,1.49,.26,.33,.63,'slate');
 }else{
   b.joint(0);b.gem(.23,1.35,.16,.16,.24,.1,accent,ZERO,.15);
 }
 return b;
}

const MAX=360;
const STYLE={guard:0,blade:1,bow:2,giant:3,mammoth:4,spark:5,bell:6,frost:7,hex:8,oracle:9,pulse:10,prism:11};

// Individual motion direction, not gameplay bonuses. A personality controls
// gait, pose and theatrical gesture only; all contact is still at sim impact.
const PEOPLE=[
 ['guard','稳重列阵','盾沿撞击','高举圣盾',.92,.86,0,0], ['blade','迅捷交锋','回身连斩','疾刃流步',1.19,1.09,-.03,0],
 ['bow','沉静瞄准','飞羽叶印','双叶追击',.88,.75,-.05,0], ['giant','沉重岩躯','岩拳重击','地鸣震波',.74,1.06,.035,0],
 ['mammoth','重蹄长行','象牙横扫','霜蹄踏场',.79,.94,.06,0], ['spark','焰彩指挥','彩焰弹','烟花盛放',1.08,.85,-.01,0],
 ['bell','沉稳节拍','雾鼓作响','回声雾幕',.89,.90,.025,0], ['frost','冷静执杖','霜晶投射','凛冬冰环',.89,.71,-.035,0],
 ['hex','神秘卷旋','夜咒低语','残月蚀印',.96,.82,.015,.018], ['oracle','温和祝祷','星灯微芒','星灯祈愈',.83,.72,-.035,0],
 ['pulse','轻触悬光','弧光弹跃','镜面折光',1.06,.96,0,.03], ['prism','端正开合','棱镜脉冲','棱镜屏障',.72,.67,.025,0],
 ['sentinel','磐石门卫','门庭重盾','门庭长明',.68,.67,.055,0], ['skater','滑跃舞者','铃刃旋划','雀跃疾行',1.38,.84,-.055,.026],
 ['horn','昂首传令','短号回鸣','疾声传令',1.13,1.13,-.065,0], ['oak','枝叶舒展','木根横击','根脉复苏',.54,.81,.015,0],
 ['ibex','岩跃轻蹄','岩角冲击','蹄间白霜',1.30,1.13,.055,.014], ['cinder','花伞旋舞','伞沿火花','伞上繁花',1.06,.88,-.03,0],
 ['lantern','双灯巡夜','提灯焰芯','团灯祝福',.91,.70,-.02,0], ['ribbon','彩绸漫舞','彩绸飞印','绸鸢缠结',1.25,.87,-.04,.01],
 ['drumtower','巡游楼鼓','楼鼓撞鸣','百鼓齐鸣',.58,.58,.015,0], ['flint','火舞折身','焰刃跃斩','焰步回旋',1.22,1.04,-.02,.012],
 ['smokesuit','雾中潜行','烟盾推击','烟云披衣',1.13,.78,.11,0], ['gong','铜锣号祭','铜锣叩响','金声护幕',.85,.73,.01,0],
 ['firebird','展翅火鸢','流焰羽印','火树银花',1.09,.80,-.02,.04], ['thorn','荆芽开合','棘芽飞印','荆棘绽放',.96,.70,-.01,.016],
 ['sage','潮汐回环','潮汐微澜','潮纹回涌',.79,.66,0,.015], ['mirror','折镜舞步','银镜折芒','映廊回照',.81,.70,-.03,.022],
 ['wisp','月下浮游','月影旋刃','月步追影',1.36,.50,-.05,.14], ['golem','晶体悬浮','晶裂重击','晶潮震荡',.82,.48,0,.12],
 ['elk','林海悠游','银角扫击','霜枝护身',.94,.83,-.045,.04], ['eclipse','蚀月祭仪','食梦幽咒','蚀梦月印',.69,.65,.025,.035]
];
export const UNIT_PERSONALITIES=Object.freeze(Object.fromEntries(PEOPLE.map(([id,stance,attack,skill,tempo,stride,lean,hover],i)=>[id,Object.freeze({id:i+1,stance,attack:UNIT_TYPES.find(u=>u.id===id)?.attackName||attack,skill:UNIT_TYPES.find(u=>u.id===id)?.abilityName||skill,tempo,stride,lean,hover})])));
const persona=d=>UNIT_PERSONALITIES[d.id]||UNIT_PERSONALITIES.guard;
const styleCode=d=>(STYLE[d.archetype||d.id]??0)+persona(d).id/64;
// Each row: attack anticipation/contact, skill anticipation/contact.
// Each articulated pose contains left/right shoulder XYZ angles and their
// independent first-person spatial gestures. Torso poses are pitch, yaw,
// roll, forward, side, compression, lift. Tail poses ease from contact.
const SIGNATURE={
 sentinel:{a:[[-.23,.22,-.31,-2.10,.24,-.28],[-1.35,-.42,-.30,-.08,.31,.55],[-.85,-.24,-.35,-.35,.35,-.55],[-1.70,-.44,-.11,-.38,.32,-.15]],v:[[.06,.08,-.04,.03,.26,.04],[.16,.16,-.13,-.12,.035,-.25],[.09,.12,-.08,-.02,.04,.02],[.14,.23,-.12,.01,.045,-.03]],b:[[-.12,-.10,.03,-.09,0,0,.04],[.18,.12,-.035,.14,0,.09,0],[-.11,0,.02,-.04,0,.02,.03],[.10,0,-.02,.06,0,.04,0]]},
 skater:{a:[[-1.42,-.82,-.81,.78,.91,-.50],[-.74,.96,-.70,-1.20,-.90,.75],[-.89,-.99,.95,-1.81,.86,-.92],[-1.23,.64,-.98,-.88,-.70,.95]],v:[[.06,.19,-.05,.09,.05,.01],[.11,.12,-.16,-.20,.12,-.13],[.02,.19,-.09,-.08,.26,-.05],[-.08,.10,-.17,-.13,.15,-.19]],b:[[-.09,-.24,.22,-.07,-.16,0,.09],[.10,.34,-.22,.12,.20,.04,.16],[-.20,-.37,-.23,-.04,-.20,0,.21],[.17,.43,.23,.19,.18,.02,.30]]},
 horn:{a:[[-1.23,.22,-.45,-.17,-.28,.22],[-1.52,.36,-.31,-.42,-.62,-.80],[-1.42,.56,-.23,-1.01,.30,-.34],[-1.68,.47,-.16,-1.39,-.60,-1.02]],v:[[.17,.16,-.12,-.02,.03,.01],[.18,.17,-.16,.08,.12,-.09],[.12,.21,-.13,-.07,.15,-.06],[.16,.23,-.17,.06,.24,-.17]],b:[[-.11,-.18,-.02,0,0,0,.05],[-.13,.05,.07,.07,.03,0,.08],[-.15,-.15,.02,0,0,0,.07],[-.19,.13,.04,.05,.02,0,.11]]},
 oak:{a:[[-.62,-.60,1.20,-.95,1.18,-.72],[-1.19,.56,-.76,-.83,-.56,.79],[-1.50,-.42,1.65,-1.57,.42,-1.64],[-1.03,.12,-1.25,-1.14,-.12,1.25]],v:[[-.07,.13,-.08,.03,.17,-.06],[.13,.03,-.16,-.09,.07,-.2],[-.05,.24,-.06,.05,.24,-.06],[-.01,.18,-.16,.01,.18,-.16]],b:[[.05,-.22,.12,-.04,-.05,0,.02],[.13,.32,-.11,.12,.06,.04,.01],[-.15,-.06,0,-.04,0,0,.06],[-.055,0,0,.04,0,0,.20]]},
 ibex:{a:[[-.40,0,-.20,-.39,0,.20],[-.90,.27,.20,-.90,-.27,-.20],[-.81,-.24,-.22,-.80,.24,.22],[-.65,.17,.25,-.65,-.17,-.25]],v:[[.02,.13,-.05,-.02,.13,-.05],[-.03,.03,-.17,.03,.03,-.17],[.08,.21,-.08,-.08,.21,-.08],[.05,.07,-.18,-.05,.07,-.18]],b:[[-.23,-.10,-.12,-.08,-.03,0,.12],[.30,.19,.15,.24,.07,.07,.35],[-.37,.10,.045,-.09,.03,0,.36],[.29,-.08,-.04,.24,-.03,.07,.22]]},
 cinder:{a:[[-.35,-.42,-.40,-1.54,.58,-1.10],[-1.12,.44,.34,-1.02,-1.04,.61],[-1.26,-.30,-.58,-2.10,.37,-.47],[-1.36,.52,.48,-.92,-1.34,.77]],v:[[.00,.05,-.03,.03,.23,-.07],[.11,.16,-.15,-.13,.13,-.15],[.02,.22,-.05,-.02,.24,-.09],[.12,.19,-.18,-.08,.21,-.18]],b:[[-.12,-.24,.14,0,-.07,0,.03],[.08,.35,-.13,.03,.11,0,.06],[-.12,-.39,.16,0,-.10,0,.11],[.03,.43,-.16,.05,.10,0,.14]]},
 lantern:{a:[[-1.36,.49,-.50,-.39,-.10,.45],[-.88,-.23,-.91,-1.31,.26,.58],[-1.26,.40,.54,-1.18,-.40,-.54],[-1.25,-.51,-1.10,-1.25,.51,1.10]],v:[[.12,.21,-.08,.00,.07,-.04],[.06,.14,-.17,-.12,.19,-.13],[.10,.23,-.07,-.10,.23,-.07],[-.04,.15,-.12,.04,.15,-.12]],b:[[-.09,-.08,-.10,0,-.04,0,.04],[-.04,.12,.10,.02,.04,0,.05],[-.09,-.14,.03,0,0,0,.06],[.045,0,-.03,.04,0,0,.08]]},
 ribbon:{a:[[-1.83,-.22,.74,-.45,.80,-.64],[-.45,.50,-1.24,-1.22,-.72,.88],[-1.75,-.91,.77,-1.31,.91,-.84],[-1.13,.98,-1.37,-1.14,-.98,1.37]],v:[[.06,.22,-.12,.04,.13,.025],[.13,.08,-.16,-.12,.15,-.20],[.11,.28,-.09,-.02,.18,-.06],[-.02,.12,-.20,.02,.12,-.20]],b:[[-.13,-.31,.15,0,-.06,0,.09],[.09,.39,-.14,.07,.09,0,.15],[-.12,-.48,.21,-.03,-.12,0,.19],[.10,.50,-.18,.06,.12,0,.24]]},
 drumtower:{a:[[-1.74,.10,-.05,-.21,-.27,.16],[-.25,.39,.12,-1.59,-.12,-.08],[-1.09,.12,-.34,-1.11,-.12,.34],[-.26,.45,.17,-.26,-.45,-.17]],v:[[.13,.23,-.07,-.03,.03,-.01],[.07,.09,-.20,-.11,.20,-.07],[.07,.24,-.08,-.07,.24,-.08],[.09,.035,-.20,-.09,.035,-.20]],b:[[-.04,-.14,.04,-.07,-.04,0,0],[.06,.17,-.04,.04,.04,.04,0],[-.11,0,0,-.05,0,0,.07],[.22,0,0,.06,0,.21,0]]},
 flint:{a:[[-.75,-.43,.86,-2.04,.51,-.43],[-1.36,.63,-.40,-.55,-.91,.94],[-1.88,-.55,.20,-1.65,.53,-.65],[-.42,.82,-1.22,-1.40,-.72,1.24]],v:[[.04,.14,-.10,.04,.25,-.035],[.13,.15,-.19,-.15,.07,-.17],[.11,.25,-.08,-.08,.25,-.08],[-.05,.10,-.18,-.14,.17,-.12]],b:[[-.11,-.29,.12,-.09,-.06,0,.06],[.20,.37,-.19,.23,.09,.04,.13],[-.14,-.46,.20,-.09,-.09,0,.22],[.19,.53,-.20,.25,.12,.03,.27]]},
 smokesuit:{a:[[-1.08,-.25,.30,.35,.40,-.24],[-1.37,-.45,-.24,-.92,-.59,.56],[-.32,.60,-.80,-.73,-.44,.80],[-1.27,-.22,-.56,-1.10,.18,.73]],v:[[.12,.07,-.02,.03,.02,.03],[.15,.13,-.18,-.10,.07,-.12],[-.03,.15,-.07,.02,.17,-.06],[.10,.13,-.16,-.10,.12,-.17]],b:[[.13,-.08,.08,-.03,-.07,.13,0],[.20,.13,-.08,.16,.08,.19,0],[.06,-.27,.13,-.04,-.12,.07,.02],[.16,.26,-.13,.13,.12,.10,.05]]},
 gong:{a:[[-.70,.34,-.18,-1.86,.16,-.56],[-.99,-.28,.20,-.59,-.48,.52],[-.88,.26,-.38,-2.00,.19,-.36],[-1.08,-.21,.38,-.83,-.65,.87]],v:[[.07,.075,-.035,.04,.27,-.055],[.12,.06,-.11,-.17,.06,-.17],[.08,.14,-.055,.03,.29,-.08],[.10,.13,-.17,-.13,.15,-.18]],b:[[-.08,-.11,.06,-.02,-.03,0,.03],[.17,.14,-.08,.09,.03,.04,0],[-.14,-.16,.10,-.03,-.05,0,.07],[.20,.18,-.12,.12,.05,.06,0]]},
 firebird:{a:[[-.48,-.26,1.50,-.49,.26,-1.50],[-1.34,.44,-.81,-1.34,-.44,.81],[-1.83,-.42,1.18,-1.83,.42,-1.18],[-.97,.23,-1.30,-.97,-.23,1.30]],v:[[-.03,.12,-.03,.03,.12,-.03],[.10,.18,-.21,-.10,.18,-.21],[.04,.29,-.06,-.04,.29,-.06],[-.045,.20,-.16,.045,.20,-.16]],b:[[-.18,0,0,-.06,0,0,.18],[.13,0,.03,.11,0,0,.08],[-.22,0,0,-.06,0,0,.31],[.06,0,0,.08,0,0,.36]]},
 thorn:{a:[[-1.56,-.11,-.55,-.45,.61,-.24],[-.99,.66,.64,-1.40,-.52,.85],[-1.17,-.90,.70,-1.17,.90,-.70],[-1.06,.65,-1.11,-1.16,-.65,1.11]],v:[[.12,.18,-.09,.04,.04,.04],[.06,.18,-.17,-.11,.18,-.16],[.10,.22,-.09,-.10,.22,-.09],[-.03,.15,-.16,.03,.15,-.16]],b:[[-.12,-.17,.10,0,-.03,0,.04],[.11,.18,-.12,.06,.04,0,.02],[-.09,-.11,-.025,0,0,0,.08],[.02,.11,.03,.02,0,0,.12]]},
 sage:{a:[[-1.02,.93,-.12,-1.24,-.63,-.68],[-1.23,-.50,-.86,-.94,.64,.42],[-1.50,.86,.84,-1.22,-.96,-.66],[-1.14,-.72,-1.03,-1.26,.62,.94]],v:[[.11,.12,-.07,-.06,.21,-.04],[.02,.19,-.15,-.10,.11,-.18],[.09,.27,-.07,-.09,.24,-.07],[-.02,.18,-.16,.02,.21,-.16]],b:[[-.06,-.24,.07,0,-.03,0,.07],[-.055,.29,-.07,.03,.04,0,.09],[-.10,-.32,.12,0,-.05,0,.14],[-.04,.33,-.10,.03,.05,0,.17]]},
 mirror:{a:[[-1.41,.65,.73,-.79,-.58,-.50],[-1.06,-.46,-.68,-1.11,.64,.72],[-1.52,.39,.88,-1.52,-.39,-.88],[-1.76,-.51,-.52,-1.63,.51,.52]],v:[[.13,.16,-.08,-.07,.12,-.04],[.08,.17,-.15,-.08,.17,-.15],[.13,.24,-.08,-.13,.24,-.08],[.03,.25,-.18,-.03,.25,-.18]],b:[[-.09,-.13,.08,0,-.07,0,.035],[.04,.19,-.07,.03,.07,0,.06],[-.12,-.20,.04,-.02,-.04,0,.10],[.025,.20,-.04,.05,.04,0,.12]]},
 wisp:{a:[[-1.49,-.62,.62,.34,.91,-.72],[-.62,.81,-.68,-1.64,-.87,.62],[-1.82,-.74,.88,-1.31,.62,-.81],[-1.01,.85,-1.25,-1.01,-.85,1.25]],v:[[.04,.22,-.08,.04,.02,.04],[.14,.075,-.19,-.14,.23,-.13],[.07,.27,-.07,-.07,.22,-.07],[-.03,.19,-.17,.03,.19,-.17]],b:[[-.10,-.42,.18,-.03,-.15,0,.19],[.14,.54,-.22,.16,.17,0,.23],[-.13,-.58,.22,-.03,-.15,0,.33],[.04,.65,-.22,.13,.17,0,.37]]},
 golem:{a:[[-1.21,.71,.50,-1.21,-.71,-.50],[-1.32,-.45,-.72,-1.32,.45,.72],[-1.74,.62,.62,-1.74,-.62,-.62],[-1.25,-.52,-1.33,-1.25,.52,1.33]],v:[[.16,.13,-.09,-.16,.13,-.09],[.01,.09,-.23,-.01,.09,-.23],[.15,.24,-.09,-.15,.24,-.09],[-.06,.18,-.19,.06,.18,-.19]],b:[[-.12,-.12,.025,-.02,0,0,.23],[.085,.12,-.025,.12,0,.03,.16],[-.17,0,0,-.04,0,0,.38],[.06,0,0,.06,0,.04,.29]]},
 elk:{a:[[-.40,-.32,-.24,-.40,.32,.24],[-.58,.26,.20,-.58,-.26,-.20],[-.72,-.61,-.38,-.72,.61,.38],[-.70,.36,.28,-.70,-.36,-.28]],v:[[.07,.11,-.06,-.07,.11,-.06],[.05,.12,-.15,-.05,.12,-.15],[.10,.22,-.09,-.10,.22,-.09],[.06,.18,-.17,-.06,.18,-.17]],b:[[-.13,-.19,.10,-.03,-.05,0,.10],[.10,.25,-.09,.16,.06,.02,.13],[-.20,-.13,.06,0,-.04,0,.19],[-.09,.14,-.04,.05,.04,0,.22]]},
 eclipse:{a:[[-1.47,.85,-.81,-1.53,-.76,-.21],[-1.12,-.80,.62,-.94,.94,.72],[-1.95,.81,.94,-1.95,-.81,-.94],[-1.65,-.88,-.62,-1.65,.88,.62]],v:[[.12,.19,-.05,-.13,.20,-.05],[.035,.13,-.18,-.035,.13,-.18],[.11,.27,-.08,-.11,.27,-.08],[.065,.21,-.20,-.065,.21,-.20]],b:[[-.11,-.28,-.08,-.02,-.05,0,.09],[-.06,.35,.10,.05,.06,0,.08],[-.20,-.22,-.10,-.03,-.04,0,.19],[-.085,.32,.08,.04,.04,0,.20]]}
};
function gl(n){return Number(n).toFixed(5);}
function vector(arr,offset=0){return 'vec3('+arr.slice(offset,offset+3).map(gl).join(',')+')';}
function gesture(frames,offset){return ['w','h','sw','sh'].map((name,i)=>vector(frames[i],offset)+'*'+name).join('+')+'+'+vector(frames[1],offset)+'*f*.24+'+vector(frames[3],offset)+'*sf*.27';}
const CUSTOM_POSE=`bool uniqueGesture(float who,float s,float w,float h,float f,float sw,float sh,float sf,out vec3 rot,out vec3 shift){\n${Object.entries(SIGNATURE).map(([id,p])=>`if(who==${gl(UNIT_PERSONALITIES[id].id)}){if(s<0.0){rot=${gesture(p.a,0)};shift=${gesture(p.v,0)};}else{rot=${gesture(p.a,3)};shift=${gesture(p.v,3)};}return true;}`).join('\n')}\nrot=vec3(0.0);shift=vec3(0.0);return false;}\n`;
// Pose progress is normalized so .45 is the gameplay impact/cast moment.
// A broad anticipation, quicker accent, and slower follow-through make each
// class readable at a distance, even when the simulation runs at 30 Hz.
const POSE=String.raw`
float curveWind(float t){return smoothstep(0.0,.28,t)*(1.0-smoothstep(.33,.45,t));}
float curveHit(float t){return smoothstep(.30,.45,t)*(1.0-smoothstep(.56,1.0,t));}
float curveTail(float t){return smoothstep(.45,.67,t)*(1.0-smoothstep(.73,1.0,t));}
vec3 turnX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
vec3 turnY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}
vec3 turnZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);}
vec3 rotateJoint(vec3 p,vec3 a){if(abs(a.x)>0.000001)p=turnX(p,a.x);if(abs(a.y)>0.000001)p=turnY(p,a.y);if(abs(a.z)>0.000001)p=turnZ(p,a.z);return p;}
`;
const ANIM=String.raw`
attribute vec4 jointData;
attribute vec2 paintMask;
attribute vec4 motion;
attribute vec4 action;
attribute vec3 factionTint;
varying float vLitRune;
varying float vImpact;
`+POSE+CUSTOM_POSE+String.raw`
vec3 boneAngles(){
  float j=jointData.w,k=abs(j);if(k==0.0)return vec3(0.0);float s=sign(j),phase=motion.x,walk=motion.y,sty=floor(action.x),who=floor(fract(action.x)*64.0+.5),atk=action.y,sk=action.z;
  float w=curveWind(atk),h=curveHit(atk),f=curveTail(atk),sw=curveWind(sk),sh=curveHit(sk),sf=curveTail(sk);
  float mainstep=sin(phase),engage=clamp(w+h+sw+sh,0.0,1.0),gait=(1.0-engage*.86)*walk;
  if(k==1.0||k==8.0){
    float stride=s*(k==8.0?-1.0:1.0)*mainstep*gait*(sty==4.0?.52:.59);
    if(sty==3.0)stride+=s*(w*.3-h*.2)+sw*.33-sh*.2;
    if(sty==4.0&&k==8.0)stride-=w*.37+sw*.69-h*.28-sh*.43;
    if(sty==1.0)stride+=s*(w*.17-h*.36+sh*.29);
    if(who==14.0||who==29.0)stride=s*mainstep*gait*.35+s*(w*.30-h*.48+sw*.42-sh*.50);
    if(who==16.0)stride=s*mainstep*gait*.35+s*.23*h-sw*.18+sh*.28;
    if(who==21.0)stride=s*mainstep*gait*.23+s*.18*h+sw*.24-sh*.24;
    if(who==30.0)stride=s*mainstep*gait*.20-s*.23*(w+sw)+s*.39*(h+sh);
    if(who==17.0)stride=s*(k==8.0?-1.0:1.0)*sin(phase+(k==8.0?.35:-.35))*gait*.91+(k==8.0?-.58:.35)*(w+sw)+(k==8.0?.72:-.41)*(h+sh);
    if(who==31.0)stride=s*(k==8.0?-1.0:1.0)*sin(phase+(k==8.0?.68:-.68))*gait*.50+(k==8.0?-.38:.12)*(w+sw)+(k==8.0?.17:-.15)*(h+sh);
    return vec3(stride,0.0,s*engage*(sty==3.0?.10:.03));
  }
  if(k==2.0){
    vec3 a=vec3(-s*mainstep*gait*.34,0.0,0.0),custom,translation;if(uniqueGesture(who,s,w,h,f,sw,sh,sf,custom,translation))return a+custom;
    if(sty==0.0){ // braced heraldic sweep vs. shield held high
      if(s<0.0){a+=vec3(-.15*w-.43*h-.53*sw-1.32*sh,-.28*sh,-.25*sh);}
      else {a+=vec3(.48*w-1.18*h-.32*f-.10*sh,.70*w-.78*h,s*(-.49*w+.62*h+.16*f));}
    }else if(sty==1.0){ // paired blades: opposite winds, crossing flourish
      float lead=s*action.w>0.0?1.0:.53;
      a+=vec3(lead*(.62*w-1.31*h-.40*f)-.84*sw-1.04*sh,.90*s*w-.75*s*h+s*.55*sh,s*(-.60*w+.85*h+.40*f-.77*sw+.88*sf));
    }else if(sty==2.0){ // broad living bow, draw and release
      if(s<0.0)a+=vec3(-1.25*w-1.12*h-.30*f-.93*sw-1.22*sh,.08*w+.20*sh,s*(-.18*w-.38*sh));
      else a+=vec3(-.46*w-.90*h+.14*f-.52*sw-1.13*sh,.85*w-.45*h+.90*sw-.75*sh,s*(.57*w-.21*h+.54*sw-.33*sh));
    }else if(sty==3.0){ // huge stone arms lift, then drop with a weighty whole-body stomp
      a+=vec3(-1.95*w+.45*h-.20*f-2.25*sw+.48*sh-.33*sf,.15*s*(h+sh),s*(-.35*w+.44*h-.38*sw+.19*sh));
    }else if(sty==5.0){ // fireworks gather and scatter, unlike a melee strike
      a+=vec3(-.72*w-.86*h-.25*f-.82*sw-1.10*sh,-s*(.45*w-.29*h+.5*sw-.42*sh),s*(.18*w-.92*h+.20*sw-1.26*sh));
    }else if(sty==6.0){ // ceremonial percussion: two alternating downward beats, skill throws hands wide
      float lead=s*action.w>0.0?1.0:.66;
      a+=vec3(lead*(-1.27*w+.52*h-.25*f)-1.52*sw+.54*sh,.04*s, s*(-.26*w+.05*h-.41*sw-.54*sf));
    }else if(sty==7.0){ // frost: upward staff trace then a narrow outward gesture
      a+=vec3(s>0.0?-.92*w-.36*h-.48*f-1.75*sw-.60*sh:-.45*w-1.14*h-.65*sw-1.30*sh,s*(.39*w-.21*h+.75*sw-.50*sh),s*(-.38*w-.42*h-.31*sw-.61*sh));
    }else if(sty==8.0){ // curse: coiling spiral, crook across body, moon unfurls
      a+=vec3(-.96*w-.73*h+.15*f-1.32*sw-.79*sh,s*(.98*w-.81*h+1.30*sw-1.08*sh),s*(-.74*w+.69*h-.93*sw+.96*sh));
    }else if(sty==9.0){ // lantern blessing holds both palms and staff aloft
      a+=vec3(-.76*w-1.28*h-1.52*sw-1.08*sh,s*(-.20*w-.10*h),s*(-.24*w-.54*h-.55*sw-.86*sh));
    }else if(sty==10.0){ // glimmer visitor, one arm draws a loop and the other frames it
      float lead=s*action.w>0.0?1.0:.75;
      a+=vec3(lead*(-.95*w-1.24*h+.23*f)-1.52*sw-1.24*sh,s*(.62*w-.14*h+.98*sw-.62*sh),s*(-.26*w+.41*h-.45*sw-.95*sh));
    }else if(sty==11.0){ // prism shield rotates and unfolds
      a+=vec3(-.83*w-.62*h-1.43*sw-1.15*sh,s*(.34*w+.22*h+.52*sw-.91*sh),s*(-.21*w-.38*h-.26*sw-.90*sh));
    }
    return a;
  }
  if(k==3.0)return vec3(-.06-.17*walk-.046*sin(phase*1.88)-.35*h-.67*sh,0.0,.10*sin(phase)*gait+.21*action.w*(f+sf));
  if(k==4.0)return vec3(-.095*walk+sin(phase)*.065+.28*(h+sh),0.0,.12*action.w*(f+sf));
  if(k==5.0){if(who==17.0)return vec3(.13*sin(phase*.82)+.55*w-.42*h+.32*sw+.44*sh,.13*w-.11*h,0.0);if(who==31.0)return vec3(.055*sin(phase*.43)-.43*w+.25*h-.62*sw-.19*sh,.25*w-.28*h+.34*sw-.23*sh,.10*(w+sw));return vec3(.10*sin(phase*.62)-.66*w+.67*h-.95*sw+.72*sh,.23*(w+sw)-.28*(h+sh),0.0);}
  if(k==6.0){if(who==30.0)return vec3(.38*w-.45*h+.68*sw-.70*sh,phase*.26+1.4*h+2.85*sh,.10*action.w*(w+sw));if(who==32.0)return vec3(.45*(w+sw),phase*.32-2.2*h-3.2*sh,.52*sw);return vec3(.31*(w+sw),phase*.42+1.6*h+2.4*sh,0.0);}
  if(k==7.0)return vec3(-.09+.09*sin(phase*1.39+.4)-.35*h-.55*sh,0.0,.19*action.w*(f+sf));
  return vec3(0.0);
}
`;
function paintMat(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.025});
 m.onBeforeCompile=sh=>{
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+ANIM)
    .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz *= mix(vec3(1.0), factionTint, paintMask.x); vLitRune=paintMask.y*(1.0+curveHit(action.y)*.70+curveHit(action.z)*1.55);vImpact=motion.w;')
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n vec3 jointPose=boneAngles();objectNormal=rotateJoint(objectNormal,jointPose);')
    .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=rotateJoint(transformed-jointData.xyz,jointPose)+jointData.xyz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n varying float vLitRune; varying float vImpact;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*vLitRune*.85 + vImpact*vec3(.35,.15,.055);');
 };m.customProgramCacheKey=()=> 'painted-regiments-7';return m;
}
const palette=FACTIONS.map(hex=>new T.Color(hex));
const sfxAccent={bow:'#d0df8d',spark:'#ffbe63',bell:'#d1ce8a',frost:'#b8feff',hex:'#cd94ef',oracle:'#ffe6a2',pulse:'#96fcf1',prism:'#bbd8ff'};
const BATCH_SCRATCH=new T.Object3D();
function matrix(x,y,z,angle,sx,sy,sz){const o=BATCH_SCRATCH;o.position.set(x,y,z);o.rotation.set(0,angle,0,'YXZ');o.scale.set(sx,sy,sz);o.updateMatrix();return o.matrix;}
const Rclose=new T.Vector3(),Rfoot=new T.Vector3(),Rhead=new T.Vector3(),Rpos=new T.Vector3();
class HitProxy extends T.Object3D{
 constructor(id){super(); this.userData.unitId=id;this.h=1;this.r=.5;}
 raycast(raycaster,results){
   const o=this.position,r=this.r,h=this.h;
   // Stable ellipsoid hit, including a ray precisely parallel to the body's axis.
   const ray=raycaster.ray, ry=h*.56, ox=(ray.origin.x-o.x)/r, oy=(ray.origin.y-o.y-h*.5)/ry, oz=(ray.origin.z-o.z)/r;
   const dx=ray.direction.x/r,dy=ray.direction.y/ry,dz=ray.direction.z/r;
   const qa=dx*dx+dy*dy+dz*dz,qb=ox*dx+oy*dy+oz*dz,qc=ox*ox+oy*oy+oz*oz-1,disc=qb*qb-qa*qc;
   if(disc<0||qa<1e-15)return;
   const lo=(-qb-Math.sqrt(disc))/qa,hi=(-qb+Math.sqrt(disc))/qa,nearDist=lo>=raycaster.near?lo:hi;
   if(nearDist<raycaster.near||nearDist>raycaster.far)return;
   results.push({distance:nearDist,point:raycaster.ray.at(nearDist,new T.Vector3()),object:this});
 }
}
function groundGeometry(ring=false,inner=.80){const g=ring?new T.RingGeometry(inner,1,28):new T.CircleGeometry(1,20);g.rotateX(-Math.PI/2);return g;}
function effectsPool(scene,g,mat,max){const mesh=new T.InstancedMesh(g,mat,max);mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name='军势 · 光印';scene.add(mesh);return mesh;}
// View-space model: hands, heraldry and luminous invented stage props.
// The two wrists are rigged separately; the camera itself is never animated.
function firstPersonSculpt(def,team){
 const b=new Sculpt(1);const a=def.archetype||def.id,tc=FACTIONS[team===1?1:0],fabric=({classic:'#969d8c',powder:'#c47d4b',magic:'#9f79bf',modern:'#a3dce3'})[def.era]||tc,accent=def.color||'#cdad74';
 const arm=s=>b.joint(s*2,[s*.33,-.29,-.32]);
 const wrist=(s,col='hide',size=1)=>{
  arm(s);let x=.29*s;
  b.strut([s*.366,-.43,-.24],[x,-.215,-.43],.137*size,fabric,.087*size,8);
  b.strut([s*.329,-.29,-.352],[s*.303,-.244,-.401],.123*size,'gold',.112*size);
  b.egg(x,-.198,-.443,.119*size,.105*size,.142*size,col,[.35,0,s*.30],8,5);
  for(let k=0;k<3;k++)b.egg(x-s*.038,-.173-k*.026,-.485,.042,.036,.054,col,[.1,.3,.4],6,4);
 };
 const jewel=(x,y,z,scale=.1)=>{b.gem(x,y,z,scale,scale*1.35,scale,accent,[.22,.30,.16],1);b.ring(x,y,z,scale*1.65,scale*1.85,scale*.9,'gold',[.1,.12,.14],.035,.22);};
 if(a==='mammoth'){
  wrist(-1);wrist(1);
  for(const s of [-1,1]){arm(s);
   b.strut([s*.286,-.233,-.45],[s*.302,-.23,-.62],.018,'hide'); b.strut([s*.302,-.23,-.62],[s*.236,-.277,-.795],.018,'hide');
  }
  b.joint(5,[0,-.34,-.62]);
  b.egg(0,-.403,-.803,.35,.36,.33,def.id==='elk'?'stone':'fur',[.15,0,0],9,5);
  for(const s of [-1,1]){
   b.egg(s*.18,-.27,-.75,.158,.29,.15,def.id==='elk'?'stone':'fur',[.13,0,-s*.42],7,4);
   if(def.id==='mammoth'){b.strut([s*.19,-.35,-.82],[s*.28,-.24,-.97],.085,'ivory',.057);b.strut([s*.28,-.24,-.97],[s*.25,-.085,-1.02],.058,'ivory',.008);}
   else {b.strut([s*.16,-.26,-.79],[s*.23,-.095,-.78],.064,'ivory',.035);b.strut([s*.23,-.095,-.78],[s*.32,-.022,-.69],.038,'ivory',.006);if(def.id==='elk')b.strut([s*.23,-.095,-.78],[s*.19,.028,-.77],.033,'ivory',.008);}
  }
 }else if(a==='giant'){
  if(def.id==='oak'){
   for(const s of [-1,1]){arm(s);b.strut([s*.39,-.44,-.28],[s*.29,-.19,-.49],.21,'bark',.15,7);b.strut([s*.29,-.20,-.49],[s*.23,-.06,-.60],.15,'oak',.09,6);for(const k of [-1,1])b.strut([s*.23,-.065,-.60],[s*.23+k*.086,.035,-.65],.069,'bark',.012,5);b.gem(s*.30,-.11,-.53,.13,.105,.128,'moss',ZERO,0);b.gem(s*.24,-.038,-.61,.063,.081,.059,'jade',ZERO,.8);}
  }else if(def.id==='drumtower'){
   b.joint(0);b.cone(0,-.32,-.63,.44,.23,.38,'oak',1,1,10);b.cone(0,-.206,-.63,.46,.035,.40,'gold');b.egg(0,-.181,-.63,.42,.023,.37,'ivory');
   for(const s of [-1,1]){arm(s);b.block(s*.33,-.31,-.40,.18,.21,.19,'oak',[.22,0,s*.18]);b.strut([s*.29,-.195,-.45],[s*.14,-.052,-.61],.044,'gold');b.egg(s*.13,-.04,-.64,.114,.106,.11,'linen');}
  }else if(def.id==='golem'){
   for(const s of [-1,1]){arm(s);b.gem(s*.33,-.33,-.39,.228,.29,.24,'teal',[.12,s*.22,s*.25],.30);b.ring(s*.29,-.225,-.48,.24,.14,.21,'gold',[1.57,0,s*.49],.048,.2);b.gem(s*.25,-.14,-.57,.21,.26,.23,'glass',[.05,.37,s*.17],.65);b.gem(s*.24,-.065,-.63,.09,.15,.075,'lilac',ZERO,.94);}
  }else for(const s of [-1,1]){arm(s);b.gem(s*.32,-.31,-.40,.266,.31,.27,'darkStone',[.13,s*.16,s*.33],0);b.cone(s*.28,-.235,-.46,.246,.099,.20,tc,1,1,6,[.39,0,-s*.40]);b.gem(s*.26,-.147,-.515,.229,.195,.219,'stone',[.15,.2,s*.42],0);b.gem(s*.26,-.073,-.575,.093,.082,.071,accent,ZERO,.72);}
 }else if(a==='guard'||a==='blade'){
  wrist(1);wrist(-1);
  if(a==='guard'){arm(-1);const sx=-.29,sy=-.14,sz=-.548;shield(b,sx,sy,sz,.31,.40);b.gem(sx,sy+.011,sz+.058,.054,.090,.023,'lightGold',ZERO,0);b.block(sx,sy-.025,sz+.052,.21,.037,.025,'iron');}
  // Huge deliberately jewel-shaped blades; a fantasy stage silhouette.
  for(const s of a==='guard'?[1]:[-1,1]){arm(s);
    b.strut([s*.29,-.229,-.447],[s*.244,-.111,-.482],.041,'oak');
    b.strut([s*.151,-.125,-.48],[s*.315,-.101,-.48],.042,'gold');
    b.gem(s*.224,.016,-.531,.103,.34,.074,def.id==='flint'?'ember':'edge',[-.44,0,s*.24],0);
    b.gem(s*.19,.14,-.568,.077,.22,.060,'ivory',[-.45,0,s*.25],.08);
    b.gem(s*.243,-.091,-.496,.077,.084,.048,accent,ZERO,.62);
  }
 }else if(a==='bow'){
  wrist(-1);wrist(1);arm(-1);
  const points=[[-.24,-.37,-.51],[-.30,-.28,-.56],[-.252,-.14,-.58],[-.26,-.014,-.58],[-.31,.15,-.56],[-.24,.26,-.50]];
  for(let i=0;i<points.length-1;i++){b.strut(points[i],points[i+1],i===2?.056:.045,i%2?'gold':'oak',i===2?.049:.023);}
  for(const p of [points[0],points.at(-1)])b.gem(...p,.067,.091,.067,accent,[.15,.3,.35],.75);
  b.egg(-.251,-.14,-.59,.077,.073,.074,'jade',ZERO,7,5,.6);arm(1);jewel(.283,-.13,-.49,.075);
 }else if(a==='spark'||a==='bell'){
  wrist(-1);wrist(1);
  if(a==='bell'&&def.id==='horn'){
   arm(-1);b.strut([-.29,-.19,-.44],[-.20,-.07,-.53],.075,'gold',.10);b.strut([-.20,-.07,-.53],[-.09,.018,-.60],.10,'gold',.17);b.strut([-.09,.018,-.60],[.01,.05,-.63],.17,'lightGold',.23);b.ring(.013,.052,-.646,.23,.21,.16,'hide',[.25,.28,.05],.064);arm(1);b.gem(.27,-.14,-.49,.08,.11,.06,'gold',ZERO,0);
  }else if(a==='bell'){
   b.joint(0);b.cone(0,-.30,-.63,.35,.20,.32,'oak',1,1,10);b.cone(0,-.188,-.63,.37,.035,.338,'gold');b.egg(0,-.162,-.63,.342,.028,.31,'ivory');
   if(def.id==='gong'){b.ring(0,-.194,-.66,.35,.27,.29,'lightGold',[.80,0,0],.065,.15);b.gem(0,-.165,-.68,.105,.06,.12,accent,ZERO,.55);}
   for(const s of [-1,1]){arm(s);b.strut([s*.291,-.199,-.44],[s*.143,-.073,-.60],.033,'oak');b.egg(s*.136,-.067,-.611,.086,.084,.083,'linen');}
  }else{for(const s of [-1,1]){arm(s);b.egg(s*.26,-.143,-.515,.16,.19,.167,'gold');b.gem(s*.26,.005,-.515,.10,.19,.10,'ember',[.16,0,s*.17],.93);b.ring(s*.26,-.132,-.515,.178,.18,.18,tc,[1.57,0,0],.052);}}
 }else if(a==='pulse'||a==='prism'){
  wrist(-1,'iron',1.14);wrist(1,'iron',1.14);
  for(const s of [-1,1]){arm(s);b.gem(s*.278,-.143,-.511,.144,.16,.146,'glass',[.12,0,s*.24],.81);b.ring(s*.276,-.067,-.548,.19,.18,.13,'teal',[.30,.35,s*.23],.052,.40);}
  if(a==='prism'){arm(-1);b.gem(-.27,-.026,-.58,.24,.34,.15,accent,[.1,.12,.12],.55);b.ring(-.27,-.026,-.58,.31,.38,.18,'gold',[.14,.12,.12],.047,.5);}
 }else{
  wrist(-1,'face');wrist(1,'face');arm(1);
  b.strut([.30,-.31,-.41],[.247,.029,-.54],.043,'oak',.051);
  if(a==='oracle'){b.cone(.243,.045,-.56,.145,.14,.13,'gold',.75,1,5);b.gem(.241,.096,-.563,.135,.17,.125,accent,ZERO,1);b.cone(.239,.184,-.567,.17,.041,.146,'gold',.01,1,5);}
  else if(a==='hex'){b.ring(.235,.092,-.55,.21,.23,.18,'gold',[.08,-.15,.17],.068,.2);crescent(b,.22,.091,-.567,.37);b.gem(.232,.095,-.565,.079,.13,.075,accent,[.13,.21,.16],1);}
  else {b.ring(.243,.079,-.558,.194,.20,.178,'gold',[.08,-.15,.17],.06,.32);b.gem(.243,.08,-.57,.099,.163,.081,accent,[.13,.21,.16],1);}
  arm(-1);jewel(-.28,-.12,-.51,.085);
 }
 if(def.id==='cinder'){arm(1);b.strut([.28,-.196,-.44],[.24,.15,-.58],.041,'oak');b.cone(.24,.165,-.58,.36,.115,.36,'ember',.1,1,8);b.cone(.24,.11,-.58,.37,.022,.37,'gold',1,1,8);}
 else if(def.id==='lantern'){arm(-1);b.ring(-.282,-.093,-.51,.10,.11,.10,'gold',ZERO,.045);b.egg(-.282,-.015,-.54,.13,.19,.13,'ember',ZERO,7,5,.85);}
 else if(def.id==='ribbon'){arm(-1);b.banner(-.30,.02,-.53,.085,.22,accent);b.banner(-.25,.11,-.60,.07,.20,'ivory');}
 else if(def.id==='thorn'){arm(-1);for(const y of [-.25,.085,.20]){b.gem(-.28,y,-.58,.07,.09,.07,'jade',ZERO,.5);b.gem(-.26,y+.04,-.60,.06,.055,.06,'lilac',ZERO,.8);}}
 else if(def.id==='firebird'){for(const s of [-1,1]){arm(s);wing(b,s*.30,-.16,-.53,s,.19,'ember');b.gem(s*.25,-.045,-.58,.075,.106,.068,'lightGold',ZERO,.80);}}
 else if(def.id==='eclipse'){arm(1);b.ring(.24,.10,-.57,.27,.272,.24,'lilac',[.15,.22,.17],.075,.65);}
 else if(def.id==='wisp'){for(const s of [-1,1]){arm(s);crescent(b,s*.25,-.01,-.56,.27);}}
 else if(def.id==='sentinel'){arm(-1);b.block(-.29,-.10,-.49,.25,.30,.035,'gold');b.gem(-.29,-.10,-.55,.12,.15,.06,'teamLight',ZERO,.2);}
 const g=b.finish(),cs=g.attributes.color,mask=g.attributes.paintMask,c=new T.Color(tc);for(let i=0;i<cs.count;i++){if(mask.getX(i)>0){cs.setXYZ(i,cs.getX(i)*c.r,cs.getY(i)*c.g,cs.getZ(i)*c.b);}}
 return g;
}
const FP_ANIM=String.raw`
attribute vec4 jointData;
attribute vec2 paintMask;
uniform vec4 fpAction;
uniform vec3 fpMove;
varying float runeLight;
`+POSE+CUSTOM_POSE+String.raw`
void viewPose(out vec3 r,out vec3 d){
 float j=jointData.w,k=abs(j),s=sign(j),sty=floor(fpAction.x),who=floor(fract(fpAction.x)*64.0+.5);
 float w=curveWind(fpAction.y),h=curveHit(fpAction.y),f=curveTail(fpAction.y),sw=curveWind(fpAction.z),sh=curveHit(fpAction.z),sf=curveTail(fpAction.z);
 r=vec3(0.0);d=vec3(0.0);float lead=s*fpAction.w>0.0?1.0:.63;
 if(k==2.0){
  float walking=(1.0-clamp(w+h+sw+sh,0.0,1.0))*fpMove.y;
  d+=vec3(0.005*s*sin(fpMove.x),.009*cos(fpMove.x)*s*walking,0.006*sin(fpMove.x)*walking);
  vec3 custom,translation;if(uniqueGesture(who,s,w,h,f,sw,sh,sf,custom,translation)){
   r+=vec3(-.39*custom.x,.39*custom.y,-.55*custom.z);d+=translation;return;
  }
  if(sty==0.0){
   if(s<0.0){d+=vec3(.04*h+.12*sh,.05*h+.18*sh,-.04*h-.065*sh);r+=vec3(.16*sh,.18*sh,-.38*sh);}
   else {d+=vec3(.08*w-.28*h-.15*f,.06*w+.13*h-.11*f,.10*w-.17*h-.05*f);r+=vec3(-.38*w-.40*h+.36*f,-.48*w+.54*h,.66*w+.98*h+.61*f);}
  }else if(sty==1.0){
   d+=vec3(s*(.04*w-.21*h-.12*f+.045*sw-.21*sh),(.16*w+.10*h-.055*f)*lead+.17*sw+.08*sh,.015*w-.10*h-.19*sh);r+=vec3(-.24*w-.44*h+.28*f+.34*sw,-s*.42*w+s*.53*h,s*(-.25*w+.69*h+.45*f+.60*sh-.35*sf));
  }else if(sty==2.0){
   if(s<0.0){d+=vec3(.09*w+.13*h+.06*f+.15*sw+.13*sh,.06*w+.13*h+.09*sw+.13*sh,-.07*w-.14*h-.09*sw-.16*sh);r+=vec3(.18*w,.15*h,-.41*w-.22*h-.40*sw);}
   else{d+=vec3(-.12*w-.14*h-.17*sw-.10*sh,.14*w+.055*h+.15*sw+.07*sh,.16*w-.08*h+.13*sw-.11*sh);r+=vec3(.14*w-.45*h,-.44*w+.17*h,.34*w-.22*h);}
  }else if(sty==3.0){
   d+=vec3(-s*.052*w-s*.08*sw,smoothstep(0.0,.4,fpAction.y)*w*.27+h*.10+sw*.27+sh*.075,-.065*w-.28*h-.11*sw-.19*sh);r+=vec3(.45*w-.70*h+.27*f+.52*sw-.60*sh,0.0,-s*.23*w+s*.21*h);
  }else if(sty==4.0){d+=vec3(-s*.05*(w+sw),.035*w-.04*h+.08*sw-.045*sh,.09*w-.06*h+.12*sw-.12*sh);r.x+=.20*(w+sw)-.30*(h+sh);}
  else if(sty==5.0){d+=vec3(-s*.13*w+s*.045*h-s*.15*sw+s*.07*sh,.10*w+.16*h+.13*sw+.17*sh,-.02*w-.15*h-.22*sh);r+=vec3(.27*w-.28*h,.46*s*w-.34*s*h,s*(-.28*w-.25*h-.37*sh));}
  else if(sty==6.0){d+=vec3(-s*.04*w-s*.08*h+s*.04*sf,lead*(.20*w+.035*h+.03*f)+.27*sw+.06*sh,-.03*w-.15*h-.20*sh);r+=vec3(.65*w-.52*h+.72*sw-.57*sh,0.0,-s*.22*(w+sw));}
  else if(sty==7.0){d+=vec3(s*(-.08*w+.01*h-.09*sw+.10*sh),.14*w+.11*h+.23*sw+.18*sh,-.07*w-.18*h-.16*sh);r+=vec3(.28*w-.30*h,.44*s*w-.32*s*h,-s*.33*w+s*.32*h+s*.51*sh);}
  else if(sty==8.0){d+=vec3(-s*.12*w-s*.02*h-s*.16*sw+s*.10*sh,.16*w+.075*h+.22*sw+.15*sh,.055*w-.18*h-.20*sh);r+=vec3(.44*w-.25*h,.21*s*w+.68*s*h,s*(.67*w-.80*h+.72*sw-.88*sh));}
  else if(sty==9.0){d+=vec3(s*.04*h-s*.035*sw,.17*w+.21*h+.20*sw+.29*sh,-.045*w-.13*h-.12*sh);r+=vec3(.21*w+.17*sh,0.0,s*(-.19*w-.58*sh));}
  else if(sty==10.0){d+=vec3(-s*.09*w-s*.10*h-s*.18*sw+s*.06*sh,lead*(.12*w+.15*h)+.11*sw+.17*sh,.055*w-.20*h-.24*sh);r+=vec3(.17*w-.36*h, s*(.65*w-.25*h),s*(-.31*w+.45*h+.68*sh));}
  else if(sty==11.0){d+=vec3(-s*.09*w-s*.13*h-s*.11*sw,.14*w+.14*h+.18*sw+.17*sh,.05*w-.18*h-.15*sh);r+=vec3(.28*w-.17*h,s*.52*sh,s*(.20*w-.62*sh));}
 }else if(k==5.0){if(who==17.0){d=vec3(0.0,.13*w-.075*h+.24*sw-.10*sh,.045*w-.16*h+.06*sw-.19*sh);r=vec3(-.32*w+.64*h-.48*sw+.65*sh,0.0,.08*fpAction.w);}else if(who==31.0){d=vec3(0.0,.18*w+.075*h+.30*sw+.08*sh,-.04*w-.14*h-.07*sw-.12*sh);r=vec3(.40*w-.13*h+.58*sw+.18*sh,.15*(w+sw)-.15*(h+sh),0.0);}else {d=vec3(0.0,.17*w-.035*h+.24*sw-.055*sh,.05*(w+sw)-.12*(h+sh));r=vec3(.33*w-.23*h+.46*sw-.30*sh,0.0,0.0);}}
}
`;
const sat=(n,min,max)=>Math.max(min,Math.min(max,n));
const schoolRemap={classic:{},powder:{steel:'#af956f',iron:'#50463e',slate:'#745845',shade:'#6f5146'},magic:{steel:'#9980bb',iron:'#675278',slate:'#63537f',violet:'#9578b7',shade:'#675577'},modern:{steel:'#d0e2e3',iron:'#728c99',edge:'#e3eff2',shade:'#678f9e'}};
const specialRemap={oak:{stone:'#9a805b',darkStone:'#6a5741'},drumtower:{stone:'#9e8061',darkStone:'#6e5142',moss:'#caa76d'},golem:{stone:'#89bcc1',darkStone:'#567e91',moss:'#c2aedb'}};
const eraColors={classic:'#c2cbd5',powder:'#ffa060',magic:'#c1a2ff',modern:'#65e0ed'};
const eraPaint={classic:new T.Color('#9da49b'),powder:new T.Color('#d08a50'),magic:new T.Color('#a78bcc'),modern:new T.Color('#b6dfe4')};
function paintEra(g,def){
 const col=eraPaint[def.era]||eraPaint.classic,cs=g.attributes.color,mask=g.attributes.paintMask;
 for(let i=0;i<cs.count;i++)if(mask.getX(i)>0){
  if(mask.getX(i)>1.5){mask.setX(i,1);continue;}
  // Most uniform fabric belongs to the school; allegiance is trim, not a
  // full-body recolor. Blue/red remain on the team footprint and accents.
  cs.setXYZ(i,cs.getX(i)*col.r,cs.getY(i)*col.g,cs.getZ(i)*col.b);mask.setX(i,.29);
 }
 return g;
}
function canonicalPhase(p,impact){
 if(!Number.isFinite(p)||p<0||p>=1)return -1;
 const i=sat(Number(impact)||.45,.04,.95);return p<=i?p/i*.45:.45+(p-i)/(1-i)*.55;
}
function readPose(u,out){
 const a=u.attackFx,b=u.skillFx;
 let attack=a?canonicalPhase(a.phase,a.impactAt):('attackFx' in u?-1:u.attackPulse>0?1-u.attackPulse:-1);
 let skill=b?canonicalPhase(b.phase,b.impactAt):('skillFx' in u?-1:u.skillPulse>0?1-u.skillPulse:-1);
 if(u.actionKind==='skill'&&skill<0)skill=canonicalPhase(u.actionPhase,u.actionImpact);
 if(u.actionKind==='attack'&&attack<0)attack=canonicalPhase(u.actionPhase,u.actionImpact);
 if(skill>=0&&attack>=0){ // one silhouette: let the newest skill read first
  if((a?.startedAt||0)>(b?.startedAt||0)+.02&&attack<.41)skill=-1;else attack=-1;
 }
 out.attack=attack;out.skill=skill;out.side=((skill>=0?b?.seq:a?.seq)??u.actionId??u.id)%2?1:-1;return out;
}
function smooth(lo,hi,t){let u=sat((t-lo)/(hi-lo),0,1);return u*u*(3-2*u);}
function wind(t){return smooth(0,.28,t)*(1-smooth(.33,.45,t));}
function hit(t){return smooth(.30,.45,t)*(1-smooth(.56,1,t));}
function tail(t){return smooth(.45,.67,t)*(1-smooth(.73,1,t));}
function unitMatrix(u,d,scale,y,ph,step,P){
 const sty=STYLE[d.archetype||d.id]??0,w=wind(P.attack),h=hit(P.attack),f=tail(P.attack),sw=wind(P.skill),sh=hit(P.skill),sf=tail(P.skill),impact=sat(u.hitPulse||0,0,1);
 let pitch=0,roll=0,offset=0,compress=0,twist=0,side=0,lift=0;const character=persona(d),signature=SIGNATURE[d.id];
 if(sty===0){pitch=-.11*w+.16*h+.055*f+.12*sh;roll=P.side*(.055*w-.060*h);offset=-.08*w+.16*h+.06*sh;}
 else if(sty===1){pitch=-.12*w+.19*h;roll=P.side*(.20*w-.22*h-.12*f+.10*sw-.16*sh);offset=-.08*w+.24*h+.24*sh;}
 else if(sty===2){pitch=-.11*w+.055*h-.08*sw+.05*sh;roll=-.13*w+.03*h-.12*sw;}
 else if(sty===3||sty===4){pitch=-.13*w+.24*h-.19*sw+.31*sh;compress=.11*h+.17*sh;offset=-.10*w+.22*h+.15*sh;roll=(sty===3?.03:.075)*P.side*(w-h+sw-sh);}
 else if(sty===5){pitch=-.09*w+.07*h-.10*sw+.16*sh;roll=.085*P.side*(w-h+sw-sh);}
 else if(sty===6){pitch=-.18*w+.27*h-.21*sw+.32*sh;roll=.07*P.side*(w-h);compress=.025*(h+sh);}
 else{pitch=-.10*w+.11*h-.12*sw+.10*sh;roll=.14*P.side*(w-.6*h+sw-.8*sh);}
 if(signature){const a=signature.b;
  const v0=a[0],v1=a[1],v2=a[2],v3=a[3],q=h+f*.23,r=sh+sf*.28;
  pitch=v0[0]*w+v1[0]*q+v2[0]*sw+v3[0]*r;twist=(v0[1]*w+v1[1]*q+v2[1]*sw+v3[1]*r)*P.side;
  roll=(v0[2]*w+v1[2]*q+v2[2]*sw+v3[2]*r)*P.side;offset=v0[3]*w+v1[3]*q+v2[3]*sw+v3[3]*r;
  side=(v0[4]*w+v1[4]*q+v2[4]*sw+v3[4]*r)*P.side;compress=v0[5]*w+v1[5]*q+v2[5]*sw+v3[5]*r;
  lift=v0[6]*w+v1[6]*q+v2[6]*sw+v3[6]*r;
 }
 pitch+=character.lean;pitch-=impact*.12;roll+=P.side*impact*.065;compress=sat(compress+impact*.035,0,.27);
 const bob=(.009+.029*step)*Math.abs(Math.cos(ph))*character.stride+(signature?0:(sty===3||sty===4?.10:sty===1?.15:.027)*(w+sw))+character.hover*(.74+.26*Math.sin(ph*.58))+lift-compress*.12;
 const o=BATCH_SCRATCH,yaw=u.yaw||0;
 o.position.set(u.x+Math.sin(yaw)*offset+Math.cos(yaw)*side,y+bob,u.z+Math.cos(yaw)*offset-Math.sin(yaw)*side);
 o.rotation.set(pitch,yaw+twist,roll,'YXZ');o.scale.set(scale*(1+compress*.18),scale*(1-compress),scale*(1+compress*.15));o.updateMatrix();return o.matrix;
}
export function createUnitRenderer(scene){
 const sets=new Map(),materials=paintMat(),pickMeshes=[],proxies=new Map(),allByID=new Map(),terrainY=new Map();
 let hidden=null,selected=null,clock=0,viewCamera=null,viewKey='',viewMesh=null;
 const viewRig=new T.Group();viewRig.matrixAutoUpdate=false;viewRig.visible=false;scene.add(viewRig);
 const fpAction={value:new T.Vector4(0,-1,-1,1)},fpMove={value:new T.Vector3()};
 const viewMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.06,depthTest:false,depthWrite:false,transparent:true,opacity:1});
 viewMaterial.onBeforeCompile=sh=>{
  sh.uniforms.fpAction=fpAction;sh.uniforms.fpMove=fpMove;
  sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+FP_ANIM)
   .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nvec3 gesture,shift;viewPose(gesture,shift);objectNormal=rotateJoint(objectNormal,gesture);')
   .replace('#include <begin_vertex>','#include <begin_vertex>\ntransformed=rotateJoint(transformed-jointData.xyz,gesture)+jointData.xyz+shift;runeLight=paintMask.y*(1.0+curveHit(fpAction.y)*.8+curveHit(fpAction.z)*1.6);');
  sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float runeLight;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*runeLight*.8;');
 };
 viewMaterial.customProgramCacheKey=()=> 'war-firstperson-7';
 const contact=effectsPool(scene,groundGeometry(),new T.MeshBasicMaterial({color:0x352c2c,transparent:true,opacity:.20,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),MAX);
 const teamFloor=effectsPool(scene,groundGeometry(true,.94),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.61,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),MAX);
 const runes=effectsPool(scene,groundGeometry(true),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),2);
 const badge=effectsPool(scene,new T.OctahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false,transparent:true,opacity:.87,depthWrite:false}),MAX);
 contact.name='静态接地阴影';teamFloor.name='静态阵营细圈';runes.name='单个已选标记';badge.name='派别徽记';contact.renderOrder=1;teamFloor.renderOrder=2;runes.renderOrder=3;badge.renderOrder=4;
 const typeById=new Map(UNIT_TYPES.map(t=>[t.id,t])),schoolColor=new Map(Object.entries(eraColors).map(([k,v])=>[k,new T.Color(v)]));
 const selColor=new T.Color('#ffe2a0'), flags=[new T.Color('#53b9fa'),new T.Color('#fc7657')];
 function batch(id){
  if(sets.has(id))return sets.get(id);const def=typeById.get(id);if(!def)return null;
  const sc=BUILDERS[id]?BUILDERS[id]():variant(id,def.archetype||'guard',def.color||'gold');sc.remap({...schoolRemap[def.era],...specialRemap[id]});const g=paintEra(sc.finish(),def);const mesh=new T.InstancedMesh(g,materials,MAX);
  const motion=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);
  const action=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);
  const faction=new T.InstancedBufferAttribute(new Float32Array(MAX*3),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('motion',motion);g.setAttribute('action',action);g.setAttribute('factionTint',faction);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='战棋 · '+def.name;mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=false;mesh.castShadow=false;
  scene.add(mesh);const rec={mesh,g,motion,action,faction,n:0,unitScale:(def.height||1.83)/sc.baseHeight};
  sets.set(id,rec);return rec;
 }
 function placeEffect(pool,index,x,y,z,size,col,sy=size){
  pool.setMatrixAt(index,matrix(x,y,z,0,size,sy,size));if(col)pool.setColorAt(index,col);
 }
 function sync(units=[],dt=0,heightAt,hiddenOverride){
  if(hiddenOverride!==undefined)hidden=hiddenOverride;clock+=sat(Number(dt)||0,0,.12);
  for(const s of sets.values())s.n=0;pickMeshes.length=0;allByID.clear();
  let shadows=0,floors=0,rings=0,badges=0;
  for(const u of units)if(u.alive!==false){allByID.set(u.id,u);}
  const altitude=u=>{
    if(Number.isFinite(u.y))return u.y;
    let q=terrainY.get(u.id);
    if(!q||q.unit!==u||Math.abs(q.x-u.x)+Math.abs(q.z-u.z)>.025){
     const y=typeof heightAt==='function'?Number(heightAt(u.x,u.z))||0:(Number(u.y)||0);
     if(q){q.x=u.x;q.z=u.z;q.y=y;q.unit=u;}else{q={x:u.x,z:u.z,y,unit:u};terrainY.set(u.id,q);}
    }return q.y;
  };
  for(const u of units){
    if(u.alive===false)continue; const d=typeById.get(u.type);if(!d)continue;const rec=batch(u.type),y=altitude(u),team=u.team===1?1:0;
    let prox=proxies.get(u.id);if(!prox){prox=new HitProxy(u.id);proxies.set(u.id,prox);}prox.position.set(u.x,y,u.z);prox.h=d.height;prox.r=d.radius*((u.type==='mammoth'||d.archetype==='mammoth')?1.21:1.02);
    const step=Math.min(1,(u.moveSpeed||0)/Math.max(.1,d.speed)),style=STYLE[d.archetype||d.id]??0;
    const p=readPose(u,prox.userData);
    if(p.phase==null)p.phase=u.id*2.399+clock*.9;
    p.phase+=(Number(dt)||0)*(.90+step*(style===3||style===4?5.0:9.3))*persona(d).tempo;p.step=step*persona(d).stride;
    if(u.id!==hidden&&rec.n<MAX){
      pickMeshes.push(prox);const i=rec.n++;
      rec.mesh.setMatrixAt(i,unitMatrix(u,d,rec.unitScale,y,p.phase,step,p));
      rec.motion.setXYZW(i,p.phase,p.step,0,sat(u.hitPulse||0,0,1));rec.action.setXYZW(i,styleCode(d),p.attack,p.skill,p.side);
      const fc=palette[team];rec.faction.setXYZ(i,fc.r,fc.g,fc.b);
    }
    if(shadows<MAX){contact.setMatrixAt(shadows++,matrix(u.x,y+.031,u.z,u.yaw||0,d.radius*1.13,1,d.radius*(style===4?1.67:1.05)));}
    if(u.id!==hidden&&floors<MAX){placeEffect(teamFloor,floors++,u.x,y+.069,u.z,d.radius*1.08,flags[team],1);}
    if(u.id!==hidden&&badges<MAX){const g=.091+d.radius*.064;placeEffect(badge,badges++,u.x,y+d.height*1.09+.16,u.z,g,schoolColor.get(d.era)||schoolColor.get('classic'),g*(d.era==='magic'?1.72:1.32));}
    if(u.id===selected&&rings<2){placeEffect(runes,rings++,u.x,y+.077,u.z,d.radius*1.52,selColor,1);}
    // Attack, skill and impact particles are emitted by the event renderer.
    // The model only supplies joints and persistent team/school marks.
  }
  const inhabited=hidden==null?null:allByID.get(hidden),viewDef=inhabited&&typeById.get(inhabited.type);
  viewRig.visible=!!(viewCamera&&viewDef);
  if(viewRig.visible){
    const vk=inhabited.type+':'+inhabited.team;
    if(vk!==viewKey){
     if(viewMesh){viewMesh.geometry.dispose();viewRig.remove(viewMesh);}
     viewKey=vk;viewMesh=new T.Mesh(firstPersonSculpt(viewDef,inhabited.team),viewMaterial);
     viewMesh.frustumCulled=false;viewMesh.renderOrder=960;viewMesh.name='化身 · '+viewDef.name;viewRig.add(viewMesh);
    }
    viewCamera.updateWorldMatrix(true,false);viewRig.matrix.copy(viewCamera.matrixWorld);viewRig.matrixWorldNeedsUpdate=true;
    const p=proxies.get(inhabited.id).userData;
    fpAction.value.set(styleCode(viewDef),p.attack,p.skill,p.side);fpMove.value.set(p.phase,p.step,0);
    const span=sat(viewCamera.aspect/1.40,.53,1.14);
    viewMesh.scale.set(span,1,1);viewMesh.position.set(0,0,-.012);viewMesh.rotation.set(0,0,0);
  }
  for(const [id] of proxies)if(!allByID.has(id)){proxies.delete(id);terrainY.delete(id);}
  for(const r of sets.values()){r.mesh.count=r.n;r.mesh.visible=r.n>0;if(r.n){
    for(const [a,size] of [[r.mesh.instanceMatrix,16],[r.motion,4],[r.action,4],[r.faction,3]]){a.clearUpdateRanges();a.addUpdateRange(0,r.n*size);a.needsUpdate=true;}
  }}
  for(const [pool,n] of [[contact,shadows],[teamFloor,floors],[runes,rings],[badge,badges]]){pool.count=n;pool.visible=n>0;
   if(n){pool.instanceMatrix.clearUpdateRanges();pool.instanceMatrix.addUpdateRange(0,n*16);pool.instanceMatrix.needsUpdate=true;
    if(pool.instanceColor){pool.instanceColor.clearUpdateRanges();pool.instanceColor.addUpdateRange(0,n*3);pool.instanceColor.needsUpdate=true;}}}
 }
 function dispose(){scene.remove(viewRig);if(viewMesh)viewMesh.geometry.dispose();viewMaterial.dispose();for(const s of sets.values()){scene.remove(s.mesh);s.g.dispose();s.mesh.dispose();}
  for(const m of [contact,teamFloor,runes,badge]){scene.remove(m);m.geometry.dispose();m.material.dispose();m.dispose();}materials.dispose();sets.clear();proxies.clear();terrainY.clear();pickMeshes.length=0;}
 return {sync,pickMeshes,setViewCamera(camera){viewCamera=camera||null;},setHidden(id){hidden=id??null;},setSelected(id){selected=id??null;},dispose};
}
