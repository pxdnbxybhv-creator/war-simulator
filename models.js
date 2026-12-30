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
 constructor(baseHeight,mode=0){this.baseHeight=baseHeight;this.mode=mode;this.p=[];this.n=[];this.c=[];this.mask=[];this.rig=[];this.bone=0;this.pivot=ZERO;this.seed=0;}
 joint(b,p=ZERO){this.bone=b;this.pivot=p;return this;}
 part(g,x,y,z,w,h,d,tone,rotation=ZERO,glow=0){
   Q.setFromEuler(E.set(...rotation)); MAT.compose(V.set(x,y,z),Q,S.set(w,h,d)); NORMAL.getNormalMatrix(MAT);
   const a=g.attributes.position,b=g.attributes.normal,c=color(tone); const mask=M.includes(tone)?1:0;
   let seed=this.seed++*117;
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
 b.egg(sx,1.268,0,.289,.24,.286,robe?'team':tech?'steel':'iron');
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
 b.joint(0);b.cone(0,1.723,-.026,.45,.24,.395,'teamDark',.14,1,7,[.12,0,-.13]);b.banner(.13,1.52,-.12,.16,.47,'team');
 b.joint(-2,[-.335,1.27,0]);const x=-.449;
 for(const [a,c] of [[[x,.56,.04],[x,.78,.185]],[[x,.78,.185],[x,1,.235]],[[x,1,.235],[x,1.20,.197]],[[x,1.20,.197],[x,1.40,.061]]])b.strut(a,c,.043,'gold');
 b.joint(0);b.strut([.17,.86,-.21],[.32,1.38,-.270],.167,'hide',.173);
 } else {
 plume(b);
 b.joint(-2,[-.335,1.27,0]);shield(b,-.436,1.08,.237);
 b.joint(2,[.335,1.27,0]); if(style==='guard'||style==='standard'){
 b.block(.44,1.15,.135,.086,.47,.083,'oak',[-.09,0,.04]);
 b.gem(.44,1.46,.11,.14,.41,.096,'edge',[0,0,.04],0);}
 else {b.strut([.44,.73,.14],[.45,1.64,.15],.053,'oak');b.gem(.45,1.75,.15,.134,.315,.085,'edge',ZERO,0);}
 }
 return b;
}
function mage(curse=false){
 const b=new Sculpt(1.93);figure(b,{robe:true,helmet:false});
 b.joint(0);b.cone(0,1.719,-.058,.538,.45,.51,curse?'slate':'violet',.20,1,7,[.27,0,-.14]);
 b.egg(0,1.63,-.024,.482,.20,.447,'violet');b.banner(0,1.56,.202,.315,.19,curse?'teal':'teamDark');
 b.joint(2,[.335,1.27,0]); b.strut([.43,.39,.14],[.43,1.72,.14],.054,'oak',.071);b.ring(.43,1.82,.14,.31,.35,.29,'gold',[0,.12,.21],.070);
 b.gem(.43,1.83,.15,.164,.26,.162,curse?'jade':'lilac',ZERO,.72);b.joint(-2,[-.335,1.27,0]);
 b.gem(-.44,1.041,.26,.12,.16,.12,curse?'jade':'lilac',[.15,.38,.46],.75);
 b.joint(7,[0,1.32,-.14]);b.banner(-.18,1.30,-.27,.26,.91,curse?'teal':'violet');
 return b;
}
function powder(){
 const b=new Sculpt(1.85);figure(b);
 b.joint(0);b.cone(0,1.626,-.02,.54,.123,.49,'iron',.83,1,10);b.ring(0,1.58,.17,.331,.113,.12,'gold',ZERO,.075);
 b.block(0,1.546,.181,.27,.055,.05,'slate');for(const x of [-.077,.077]) b.gem(x,1.555,.214,.091,.072,.034,'glass',ZERO,.41);
 b.egg(0,1.08,-.26,.46,.49,.35,'hide');b.cone(-.19,1.24,-.26,.13,.27,.14,'gold',1,1);b.cone(.19,1.23,-.26,.13,.25,.14,'gold',1,1);
 for(const side of [-1,1]){b.joint(side*2,[side*.335,1.27,0]);b.egg(side*.427,.96,.21,.245,.27,.23,'gold');b.gem(side*.427,1.095,.215,.10,.14,.10,'ember',ZERO,.64);}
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
 b.gem(0,1.20,.242,.19,.21,.105,'glass',[.11,0,0],.82);b.egg(0,1.78,-.02,.342,.181,.32,'team');
 b.strut([-.14,1.69,-.10],[-.20,1.98,-.14],.046,'gold');b.gem(-.20,1.97,-.14,.083,.104,.082,'glass',ZERO,.75);
 for(const side of [-1,1]){b.joint(side*2,[side*.335,1.27,0]);b.egg(side*.405,1.18,.013,.30,.319,.31,'teamDark');b.block(side*.432,.995,.142,.22,.217,.28,'iron');
 b.gem(side*.433,1.013,.285,.14,.132,.108,'glass',ZERO,.66);}
 if(heavy){b.joint(0);for(const side of [-1,1])b.gem(side*.30,1.38,-.18,.28,.47,.30,'team',[.17,0,-side*.23],0);}
 return b;
}
function blade(){
 const b=new Sculpt(1.83);figure(b,{helmet:false});
 b.joint(0);b.egg(0,1.668,-.032,.414,.278,.397,'slate',[.04,0,.13]);b.block(0,1.508,.144,.33,.115,.094,'teamDark');
 b.joint(7,[0,1.40,-.18]);b.banner(-.048,1.4,-.23,.34,.83,'team');
 for(const s of [-1,1]){b.joint(s*2,[s*.335,1.27,0]);const x=s*.43;
 b.strut([x,.89,.12],[x*1.07,.98,.34],.057,'gold');b.gem(x*1.1,1.05,.494,.085,.27,.40,'edge',[.84,0,s*.23],0);}
 return b;
}
function bell(){
 const b=new Sculpt(1.82);figure(b,{flag:true});
 b.joint(0);b.cone(0,1.711,-.035,.423,.24,.41,'team',.87,1,8);b.cone(0,1.621,-.02,.435,.045,.416,'gold',1,1,8);
 b.cone(0,.994,.328,.60,.37,.43,'oak',1,1,10);b.cone(0,1.176,.328,.63,.069,.445,'gold');b.cone(0,.801,.328,.62,.057,.44,'gold');
 b.egg(0,1.215,.328,.564,.047,.407,'ivory');for(const s of [-1,1]){b.joint(s*2,[s*.335,1.27,0]);const x=s*.418;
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
 b.egg(0,1.84,.58,.60,1.04,.67,coat,[.46,0,0],8,5);b.egg(0,2.22,.97,.49,.49,.73,coat,[.11,0,0]);
 b.egg(0,2.15,1.227,.33,.29,.42,dark);b.egg(0,2.161,1.40,.174,.14,.116,'ink');
 for(const s of [-1,1]){b.gem(s*.229,2.26,1.09,.069,.082,.063,'ink',ZERO,0);
 b.egg(s*.274,2.40,.89,.18,.28,.13,coat,[.13,0,-s*.58]);b.strut([s*.14,2.37,.87],[s*.33,2.70,.70],.118,prong,.09);
 if(stag){b.strut([s*.33,2.70,.70],[s*.58,2.96,.59],.093,prong,.020);
 b.strut([s*.39,2.78,.68],[s*.45,3.06,.77],.072,prong,.016);b.strut([s*.29,2.64,.77],[s*.19,2.85,.92],.067,prong,.012);}
 else {b.strut([s*.33,2.70,.70],[s*.43,2.69,.46],.099,prong,.069);b.strut([s*.43,2.69,.46],[s*.39,2.54,.369],.074,prong,.035);b.strut([s*.39,2.54,.369],[s*.31,2.465,.45],.04,prong,.009);}
 }
 b.egg(0,1.87,-.17,.86,.21,1.10,'teamDark');b.block(0,1.71,-.17,.848,.36,.727,'team');b.block(0,1.56,-.18,.87,.053,.741,'gold');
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
   b.joint(0);for(const s of [-1,1])b.cone(s*.27,1.34,-.18,.20,.52,.22,'ember',0,1,6,[.12,0,-s*.23]);b.gem(0,1.82,0,.22,.30,.21,'ember',ZERO,.65);
 }else if(id==='lantern'){
   b.joint(7,[0,1.28,-.28]);for(const s of [-1,1]){b.strut([s*.22,1.37,-.17],[s*.40,1.61,-.26],.04,'oak');b.egg(s*.4,1.65,-.25,.22,.31,.22,'ember',ZERO,7,5,.5);}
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
   b.joint(0);for(const s of [-1,1]){b.strut([s*.12,1.66,-.13],[s*.23,1.98,-.15],.061,'oak',.022);b.gem(s*.23,1.94,-.15,.16,.21,.10,'moss',[.05,0,-s*.52],0);}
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
const ANIM=String.raw`
attribute vec4 jointData;
attribute vec2 paintMask;
attribute vec4 motion;
attribute vec3 factionTint;
varying float vLitRune;
varying float vImpact;
float boneAngle(){
  float j=jointData.w, k=abs(j), side=sign(j), phase=motion.x, walk=motion.y;
  float motionPhase=sin(phase);
  float jab=sin(motion.z*3.141593);
  if(k==1.0)return side*motionPhase*walk*.59;
  if(k==8.0)return -side*motionPhase*walk*.50;
  if(k==2.0)return -side*motionPhase*walk*.37 - jab*(side>0.0?1.14:.74);
  if(k==3.0)return -.07-.12*walk-.058*sin(phase*1.88);
  if(k==4.0)return -.095*walk+sin(phase)*.065;
  if(k==5.0)return .14*sin(phase*.62)-.49*jab;
  if(k==6.0)return phase*.42;
  if(k==7.0)return -.09+.09*sin(phase*1.39+.4);
  return 0.0;
}
vec3 bend(vec3 p,float a){float c=cos(a),s=sin(a);return abs(jointData.w)==6.0 ? vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x) : vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);}
`;
function paintMat(){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:.91,metalness:.025});
 m.onBeforeCompile=sh=>{
   sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\n'+ANIM)
    .replace('#include <color_vertex>', '#include <color_vertex>\nvColor.xyz *= mix(vec3(1.0), factionTint, paintMask.x); vLitRune=paintMask.y;vImpact=motion.w;')
    .replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\n objectNormal=bend(objectNormal,boneAngle());')
    .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed=bend(transformed-jointData.xyz,boneAngle())+jointData.xyz;');
   sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\n varying float vLitRune; varying float vImpact;')
    .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n totalEmissiveRadiance += diffuseColor.rgb*vLitRune*.85 + vImpact*vec3(.24,.10,.036);');
 };m.customProgramCacheKey=()=> 'painted-regiments-3';return m;
}
const palette=FACTIONS.map(hex=>new T.Color(hex));
const sfxAccent={bow:'#d0df8d',spark:'#ffbe63',bell:'#d1ce8a',frost:'#b8feff',hex:'#cd94ef',oracle:'#ffe6a2',pulse:'#96fcf1',prism:'#bbd8ff'};
const BATCH_SCRATCH=new T.Object3D();
function matrix(x,y,z,angle,sx,sy,sz){const o=BATCH_SCRATCH;o.position.set(x,y,z);o.rotation.set(0,angle,0);o.scale.set(sx,sy,sz);o.updateMatrix();return o.matrix;}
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
function groundGeometry(ring=false){const g=ring?new T.RingGeometry(.80,1,28):new T.CircleGeometry(1,20);g.rotateX(-Math.PI/2);return g;}
function effectsPool(scene,g,mat,max){const mesh=new T.InstancedMesh(g,mat,max);mesh.count=0;mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);mesh.name='军势 · 光印';scene.add(mesh);return mesh;}
/** A small stage prop seen only from the inhabited figure, not a crosshair or
 * a weapon simulator. Uses the same vertex-painted language as the tabletop.
 * Hands stay near the frame edges; no head bob / camera shake is added. */
function firstPersonSculpt(def,team){
 const b=new Sculpt(1);const a=def.archetype||def.id,tc=FACTIONS[team===1?1:0],accent=def.color||'#cdad74';
 const wrist=(s,col='hide',size=1)=>{
  let x=.27*s; b.strut([s*.32,-.32,-.31],[x,-.196,-.425],.105*size,tc,.087*size);
  b.egg(x,-.194,-.432,.113*size,.096*size,.13*size,col,[.35,0,s*.30],8,5);
  b.strut([s*.297,-.252,-.368],[s*.289,-.235,-.381],.109*size,'gold',.11*size);
 };
 if(a==='mammoth'){
  wrist(-1);wrist(1);
  for(const s of [-1,1]){
   b.strut([s*.264,-.221,-.43],[s*.301,-.23,-.62],.018,'hide'); b.strut([s*.301,-.23,-.62],[s*.232,-.277,-.795],.016,'hide');
   b.egg(s*.18,-.28,-.71,.142,.26,.144,def.id==='elk'?'stone':'fur',[.13,0,-s*.42],7,4);
   if(def.id==='mammoth'){b.strut([s*.21,-.35,-.80],[s*.28,-.281,-.93],.063,'ivory',.04);b.strut([s*.28,-.281,-.93],[s*.26,-.18,-.987],.043,'ivory',.008);}
   else {b.strut([s*.17,-.29,-.776],[s*.215,-.145,-.76],.048,'ivory',.026);b.strut([s*.215,-.145,-.76],[s*.27,-.115,-.69],.027,'ivory',.006);}
  }
 }else if(a==='giant'){
  for(const s of [-1,1]){b.gem(s*.30,-.263,-.41,.205,.229,.20,'darkStone',[.13,s*.16,s*.33],0);b.cone(s*.27,-.214,-.45,.207,.084,.17,tc,1,1,6,[.39,0,-s*.40]);b.gem(s*.25,-.164,-.495,.194,.166,.187,'stone',[.15,.2,s*.42],0);b.gem(s*.25,-.119,-.525,.069,.063,.06,accent,ZERO,.4);}
 }else if(a==='guard'||a==='blade'){
  wrist(1);wrist(-1);
  if(a==='guard'){const sx=-.274,sy=-.153,sz=-.533;shield(b,sx,sy,sz,.215,.288);b.gem(sx,sy+.011,sz+.058,.042,.076,.019,'lightGold',ZERO,0);}
  else {b.banner(-.26,-.175,-.481,.11,.14,tc);b.gem(-.252,-.152,-.523,.068,.11,.082,'edge',ZERO,0);}
  b.strut([.267,-.213,-.430],[.238,-.126,-.473],.035,'oak');b.strut([.19,-.13,-.47],[.282,-.115,-.47],.035,'gold');
  b.gem(.222,-.029,-.540,.057,.24,.065,'edge',[-.52,0,.16],0);
 }else if(a==='bow'){
  wrist(-1);wrist(1);for(const [x,y,z,w] of [[-.23,-.20,-.46,.039],[-.29,-.065,-.50,.032],[-.30,.062,-.53,.022]]){b.strut([x,y,z],[x-.029,y+.128,z-.037],w,'oak',w*.59);}
  b.gem(-.331,.175,-.57,.047,.075,.024,def.id==='thorn'?'moss':'jade',[.11,0,-.4],0);
 }else if(a==='spark'||a==='bell'){
  wrist(-1);wrist(1);
  if(a==='bell'){
   b.cone(-.20,-.235,-.575,.218,.157,.223,'oak',1,1,10);b.cone(-.20,-.149,-.575,.231,.031,.237,'gold');b.egg(-.20,-.131,-.575,.213,.022,.211,'ivory');
   b.strut([.263,-.192,-.44],[.123,-.094,-.59],.026,'oak');b.egg(.117,-.093,-.591,.067,.067,.067,'linen');
  }else{b.egg(.237,-.138,-.492,.137,.175,.139,'gold');b.gem(.237,-.008,-.492,.083,.163,.081,'ember',[.16,0,.17],.91);
    b.ring(.237,-.137,-.49,.154,.155,.15,tc,[1.57,0,0],.052);}
 }else if(a==='pulse'||a==='prism'){
  wrist(-1,'iron',1.14);wrist(1,'iron',1.14);
  for(const s of [-1,1]){b.gem(s*.265,-.153,-.477,.107,.142,.12,'glass',[.12,0,s*.24],.67);}
  b.ring(.259,-.093,-.526,.123,.127,.112,'teal',[.52,.35,.31],.052,.3);
 }else{
  wrist(-1,'face');wrist(1,'face');
  b.strut([.28,-.275,-.41],[.24,-.040,-.515],.034,'oak',.048);
  if(a==='oracle'){b.cone(.236,.003,-.524,.115,.12,.106,'gold',.75,1,5);b.gem(.232,.043,-.526,.102,.124,.097,accent,ZERO,.73);b.cone(.229,.111,-.528,.124,.034,.118,'gold',.01,1,5);}
  else{b.ring(.237,.038,-.522,.152,.154,.141,'gold',[.08,-.15,.17],.060);b.gem(.237,.039,-.522,.075,.122,.066,accent,[.13,.21,.16],.81);}
  b.gem(-.25,-.08,-.502,.067,.104,.067,accent,[.18,.25,-.22],.82);
 }
 const g=b.finish(),cs=g.attributes.color,mask=g.attributes.paintMask,c=new T.Color(tc);for(let i=0;i<cs.count;i++){if(mask.getX(i)>0){cs.setXYZ(i,cs.getX(i)*c.r,cs.getY(i)*c.g,cs.getZ(i)*c.b);}}
 return g;
}

const sat=(n,min,max)=>Math.max(min,Math.min(max,n));
export function createUnitRenderer(scene){
 const sets=new Map(),materials=paintMat(),pickMeshes=[],proxies=new Map(),allByID=new Map(),terrainY=new Map();
 let hidden=null,selected=null,clock=0,viewCamera=null,viewKey='',viewMesh=null;
 const viewRig=new T.Group();viewRig.matrixAutoUpdate=false;viewRig.visible=false;scene.add(viewRig);
 const viewMaterial=new T.MeshStandardMaterial({vertexColors:true,roughness:.85,metalness:.04,depthTest:false,depthWrite:false,transparent:true,opacity:1});
 viewMaterial.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 paintMask; varying float runeLight;').replace('#include <begin_vertex>','#include <begin_vertex>\nruneLight=paintMask.y;');sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float runeLight;').replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=diffuseColor.rgb*runeLight*.65;');};
 viewMaterial.customProgramCacheKey=()=> 'war-firstperson-1';
 const contact=effectsPool(scene,groundGeometry(),new T.MeshBasicMaterial({color:0x352c2c,transparent:true,opacity:.20,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),MAX);
 const runes=effectsPool(scene,groundGeometry(true),new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}),MAX+4);
 const motes=effectsPool(scene,new T.IcosahedronGeometry(1,0),new T.MeshBasicMaterial({color:0xffffff,toneMapped:false}),MAX*6+2);
 contact.renderOrder=1;runes.renderOrder=2;motes.renderOrder=3;
 const typeById=new Map(UNIT_TYPES.map(t=>[t.id,t])),accent=new Map(UNIT_TYPES.map(t=>[t.id,new T.Color(sfxAccent[t.id]||t.color||'#dacba6')]));
 const selColor=new T.Color('#ffe2a0');
 function batch(id){
  if(sets.has(id))return sets.get(id);const def=typeById.get(id);if(!def)return null;
  const sc=BUILDERS[id]?BUILDERS[id]():variant(id,def.archetype||'guard',def.color||'gold');const g=sc.finish();const mesh=new T.InstancedMesh(g,materials,MAX);
  const motion=new T.InstancedBufferAttribute(new Float32Array(MAX*4),4).setUsage(T.DynamicDrawUsage);
  const faction=new T.InstancedBufferAttribute(new Float32Array(MAX*3),3).setUsage(T.DynamicDrawUsage);
  g.setAttribute('motion',motion);g.setAttribute('factionTint',faction);mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.name='战棋 · '+def.name;mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=false;mesh.castShadow=false;
  scene.add(mesh);const rec={mesh,g,motion,faction,n:0,unitScale:(def.height||1.83)/sc.baseHeight};
  sets.set(id,rec);return rec;
 }
 function placeEffect(pool,index,x,y,z,size,col,sy=size){
  pool.setMatrixAt(index,matrix(x,y,z,0,size,sy,size));if(col)pool.setColorAt(index,col);
 }
 function sync(units=[],dt=0,heightAt,hiddenOverride){
  if(hiddenOverride!==undefined)hidden=hiddenOverride;clock+=sat(Number(dt)||0,0,.12);
  for(const s of sets.values())s.n=0;pickMeshes.length=0;allByID.clear();
  let shadows=0,rings=0,particles=0;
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
    if(u.id!==hidden&&rec.n<MAX){
      pickMeshes.push(prox);const i=rec.n++;
      const step=Math.min(1,(u.moveSpeed||0)/Math.max(.1,d.speed)),pulse=sat(u.attackPulse||0,0,1);
      if(prox.userData.phase==null)prox.userData.phase=u.id*2.399+clock*.9;
      prox.userData.phase+=(Number(dt)||0)*(.90+step*(u.type==='giant'||(u.type==='mammoth'||d.archetype==='mammoth')?5.0:9.3));
      const ph=prox.userData.phase,h=rec.unitScale;
      const bob=(.009+.025*step)*Math.abs(Math.cos(ph)) + Math.sin(pulse*Math.PI)*d.height*.028;
      rec.mesh.setMatrixAt(i,matrix(u.x,y+bob,u.z,u.yaw||0,h,h,h));
      rec.motion.setXYZW(i,ph,step,pulse,sat(u.hitPulse||0,0,1));const fc=palette[team];rec.faction.setXYZ(i,fc.r,fc.g,fc.b);
    }
    if(shadows<MAX){contact.setMatrixAt(shadows++,matrix(u.x,y+.04,u.z,u.yaw||0,d.radius*1.04,1,d.radius*((u.type==='mammoth'||d.archetype==='mammoth')?1.63:.84)));}
    if(u.id===selected&&rings<MAX+4){placeEffect(runes,rings++,u.x,y+.077,u.z,d.radius*1.52,selColor);}
    const sk=sat(u.skillPulse||0,0,1);
    if(sk>0&&rings<MAX+4){placeEffect(runes,rings++,u.x,y+.08,u.z,(d.radius+.2)*(1+(1-sk)*3),accent.get(u.type));}
    const atk=sat(u.attackPulse||0,0,1);
    if(atk>.02&&u.attackTargetId!=null&&d.kind!=='melee'){
      const target=allByID.get(u.attackTargetId);
      if(target){
       const ty=altitude(target)+(typeById.get(target.type)?.height||1.8)*.53;
       const startY=y+d.height*.65;
       for(let k=0;k<3&&particles<MAX*6;k++){
         const t=sat((1-atk)*1.46-k*.055,0,1);
         if(t<=0||t>=1)continue;const it=1-t;const lift=(u.type==='spark'?1.45:.5)*Math.sin(t*Math.PI);
         placeEffect(motes,particles++,it*u.x+t*target.x,it*startY+t*ty+lift,it*u.z+t*target.z,(.115-k*.024)*(u.type==='spark'?1.27:1),accent.get(u.type));
       }
      }
    }
    if((u.hitPulse||0)>.1&&particles+3<MAX*6&&u.id!==hidden){const h=1-u.hitPulse;for(let k=0;k<3;k++){
     const angle=u.id*1.47+k*2.094;const dist=(.22+h*.52)*d.radius;
     placeEffect(motes,particles++,u.x+Math.sin(angle)*dist,y+d.height*.58+h*.44,u.z+Math.cos(angle)*dist,.077*(1-.65*h),selColor);
    }}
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
    const act=Math.sin((inhabited.attackPulse||0)*Math.PI),sk=inhabited.skillPulse||0;
    const span=sat(viewCamera.aspect/1.40,.5,1.14);
    viewMesh.scale.set(span,1,1);viewMesh.position.set(-.015*act,.003*Math.sin(clock*1.15)+act*.045+sk*.025,-act*.056);
    viewMesh.rotation.set(-act*.095,act*.055,act*.09);
  }
  for(const [id] of proxies)if(!allByID.has(id)){proxies.delete(id);terrainY.delete(id);}
  for(const r of sets.values()){r.mesh.count=r.n;r.mesh.visible=r.n>0;if(r.n){
    for(const [a,size] of [[r.mesh.instanceMatrix,16],[r.motion,4],[r.faction,3]]){a.clearUpdateRanges();a.addUpdateRange(0,r.n*size);a.needsUpdate=true;}
  }}
  for(const [pool,n] of [[contact,shadows],[runes,rings],[motes,particles]]){pool.count=n;pool.visible=n>0;
   if(n){pool.instanceMatrix.clearUpdateRanges();pool.instanceMatrix.addUpdateRange(0,n*16);pool.instanceMatrix.needsUpdate=true;
    if(pool.instanceColor){pool.instanceColor.clearUpdateRanges();pool.instanceColor.addUpdateRange(0,n*3);pool.instanceColor.needsUpdate=true;}}}
 }
 function dispose(){scene.remove(viewRig);if(viewMesh)viewMesh.geometry.dispose();viewMaterial.dispose();for(const s of sets.values()){scene.remove(s.mesh);s.g.dispose();s.mesh.dispose();}
  for(const m of [contact,runes,motes]){scene.remove(m);m.geometry.dispose();m.material.dispose();m.dispose();}materials.dispose();sets.clear();proxies.clear();terrainY.clear();pickMeshes.length=0;}
 return {sync,pickMeshes,setViewCamera(camera){viewCamera=camera||null;},setHidden(id){hidden=id??null;},setSelected(id){selected=id??null;},dispose};
}
