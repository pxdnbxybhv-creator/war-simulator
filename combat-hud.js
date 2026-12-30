/* Screen-space combat feedback. Deliberately separate from spell visuals.
 * A single pointer-transparent canvas; no per-unit DOM or WebGL draw calls.
 * Numbers come only from final HP settlement events, not theoretical impact.
 */
import * as T from './vendor/three.module.min.js';
import { UNIT_BY_ID } from './units.js';

const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const BLUE='#74c4fa', RED='#ef9078';
const NUM_BLUE='#c7eaff', NUM_RED='#ffd1b6';
const MAX_LIVE=128, LIFE=.95;
export function formatDamage(value){
 if(!Number.isFinite(value)||value<=0)return '';
 if(value<.01)return '−<0.01';
 return '−'+value.toFixed(2).replace(/\.00$/,'').replace(/(\.\d)0$/,'$1');
}

/** Use only trusted game's authoritative damage records. A bounded pool
 * supports hundreds of units without generating DOM nodes or retaining old
 * combat events. Replaced event arrays indicate a new match. */
export function createDamageFeed(capacity=MAX_LIVE){
 const n=clamp(Math.trunc(capacity)||MAX_LIVE,1,256);
 const pool=Array.from({length:n},()=>({live:false,age:0,id:0,x:0,y:0,z:0,team:0,targetId:null,amount:0,text:'',lane:0}));
 let source=null,last=0,write=0,active=0,seen=0;
 function reset(){source=null;last=0;write=0;active=0;seen=0;for(const item of pool){item.live=false;}}
 function advance(dt,events=[],enabled=true){
  if(source!==events){reset();source=events;}
  const elapsed=clamp(Number(dt)||0,0,.2);
  for(const item of pool)if(item.live){item.age+=elapsed;if(item.age>=LIFE){item.live=false;active--;}}
  if(!Array.isArray(events)||!events.length)return;
  // The latest tick remains in the simulation's bounded, ordered journal.
  let start=events.length-1;while(start>=0&&events[start]?.id>last)start--;
  for(let i=start+1;i<events.length;i++){
   const e=events[i];if(!Number.isFinite(e?.id)||e.id<=last)continue;
   last=e.id;
   if(!enabled||e.kind!=='damage'||!Number.isFinite(e.amount)||e.amount<=0||!Number.isFinite(e.x)||!Number.isFinite(e.z))continue;
   const height=Number.isFinite(e.height)?e.height:1.8;
   const y=Number.isFinite(e.labelY)?e.labelY:(Number(e.y)||0)+height*1.1+.35;
   let item=pool[write];
   // Prefer empty slots; when every slot is active replace the oldest in
   // this circular pool. Never replay or invent an event.
   for(let k=0;active<n&&k<n&&item.live;k++){write=(write+1)%n;item=pool[write];}
   if(!item.live)active++;
   item.live=true;item.id=e.id;item.age=0;item.x=e.x;item.y=y;item.z=e.z;
   item.team=e.targetTeam===1?1:0;item.targetId=e.targetId??null;item.amount=e.amount;item.text=formatDamage(e.amount);item.lane=0;
   seen++;write=(write+1)%n;
  }
 }
 return {pool,advance,reset,get active(){return active;},get lastEvent(){return last;},get received(){return seen;}};
}

export function createCombatHUD(container,camera,{capacity=MAX_LIVE}={}){
 if(!container?.ownerDocument||!camera)throw new Error('combat HUD needs a container and camera');
 const canvas=container.ownerDocument.createElement('canvas');
 canvas.id='combat-hud';canvas.setAttribute('aria-hidden','true');
 Object.assign(canvas.style,{position:'absolute',inset:'0',width:'100%',height:'100%',display:'block',pointerEvents:'none',zIndex:'1'});
 container.appendChild(canvas);
 const ctx=canvas.getContext('2d',{alpha:true,desynchronized:true});
 const feed=createDamageFeed(capacity),point=new T.Vector3(),projected=new T.Vector3(),drawn=[];
 const slots=Array.from({length:feed.pool.length},()=>({left:0,top:0,right:0,bottom:0}));
 let width=1,height=1,pixelRatio=1,lastBarCount=-1,lastNumberCount=-1,bars=0,numbers=0,drew=false;
 function resize(w,h,dpr=1){
  w=Math.max(1,Math.round(Number(w)||1));h=Math.max(1,Math.round(Number(h)||1));dpr=clamp(Number(dpr)||1,.75,1.35);
  if(w===width&&h===height&&dpr===pixelRatio&&canvas.width===Math.round(w*dpr))return;
  width=w;height=h;pixelRatio=dpr;canvas.width=Math.round(width*pixelRatio);canvas.height=Math.round(height*pixelRatio);drew=false;
  if(ctx)ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
 }
 function publishCounts(){
  if(bars!==lastBarCount){canvas.dataset.healthBars=String(bars);lastBarCount=bars;}
  if(numbers!==lastNumberCount){canvas.dataset.damageNumbers=String(numbers);lastNumberCount=numbers;}
 }
 function project(x,y,z,margin=28){
  point.set(x,y,z).applyMatrix4(camera.matrixWorldInverse);
  const depth=-point.z;if(!(depth>camera.near)||depth>=camera.far)return 0;
  projected.copy(point).applyMatrix4(camera.projectionMatrix);
  if(!Number.isFinite(projected.x)||!Number.isFinite(projected.y)||projected.z<-1||projected.z>1)return 0;
  projected.x=(projected.x*.5+.5)*width;projected.y=(.5-projected.y*.5)*height;
  if(projected.x< -margin||projected.x>width+margin||projected.y< -margin||projected.y>height+margin)return 0;
  return depth;
 }
 function update(dt=0,{units=[],events=[],mode='sandbox',phase='battle',showHealth=true,showDamage=true,possessedId=null,heightAt}={}){
  feed.advance(dt,events,showDamage&&phase!=='setup');bars=0;numbers=0;drawn.length=0;
  if(!ctx){publishCounts();return;}
  if(drew)ctx.clearRect(0,0,width,height);drew=false;
  camera.updateMatrixWorld();
  const focal=height*Math.abs(camera.projectionMatrix.elements[5])*.5;
  for(const u of units){
   if(!u?.alive||u.id===possessedId||!(u.maxHp>0))continue;
   // Campaign enemies are always legible. The user preference controls
   // friendly/campaign bars and both sandbox armies, not mandated enemies.
   if(!showHealth&&!(mode==='campaign'&&u.team===1))continue;
   if(!Number.isFinite(u.x)||!Number.isFinite(u.z))continue;
   const def=UNIT_BY_ID[u.type],body=def?.height||u.height||1.8;
   const ground=Number.isFinite(u.y)?u.y:(typeof heightAt==='function'?Number(heightAt(u.x,u.z))||0:0);
   const depth=project(u.x,ground+body*1.09+.43,u.z);if(!depth)continue;
   const ratio=clamp(u.hp/u.maxHp,0,1);
   // Small health bars above the school marker, width changes smoothly
   // with projected height so a close-up is readable without crowd clutter.
   const scale=clamp(body*focal/depth,17,80),w=clamp(scale*.62,13,43),ht=scale>46?5:4;
   const x=Math.round(projected.x-w*.5),y=Math.round(projected.y-ht*.5);
   ctx.fillStyle='rgba(20,24,28,.78)';ctx.fillRect(x-1,y-1,w+2,ht+2);
   ctx.fillStyle='rgba(171,177,180,.21)';ctx.fillRect(x,y,w,ht);
   if(ratio>0){ctx.fillStyle=u.team===1?RED:BLUE;ctx.fillRect(x,y,Math.max(1,w*ratio),ht);}
   if(ratio<.25&&scale>25){ctx.fillStyle='rgba(255,238,192,.72)';ctx.fillRect(x,y,Math.max(1,w*ratio),1);}
   bars++;
  }
  if(showDamage&&phase!=='setup'){
   ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';ctx.lineWidth=2.5;
   for(const item of feed.pool){
    if(!item.live||item.targetId===possessedId)continue;
    const depth=project(item.x,item.y+.17,item.z,45);if(!depth)continue;
    const t=clamp(item.age/LIFE,0,1),rise=13+34*(1-(1-t)*(1-t)),fade=clamp((1-t)/.24,0,1);
    const fs=clamp(12+focal/depth*.09+(item.amount>=50?2:0),13,21);
    // Reserve screen lanes in dense melees so separate, genuine damage
    // values remain legible. Keep a label's chosen lane for its short life.
    const px=projected.x+((item.id%5)-2)*2.7*t,base=projected.y-rise,hw=item.text.length*fs*.31+4,hh=fs*.62+2;
    let py=base-item.lane*(fs*1.35+4),found=false;
    for(let lane=item.lane;lane<7;lane++){
     py=base-lane*(fs*1.35+4);if(py< -30||py>height+30)continue;
     let blocked=false;for(let j=0;j<numbers;j++){const r=slots[j];if(px+hw>r.left&&px-hw<r.right&&py+hh>r.top&&py-hh<r.bottom){blocked=true;break;}}
     if(!blocked){item.lane=lane;found=true;break;}
    }
    if(!found)continue;
    const box=slots[numbers];box.left=px-hw;box.right=px+hw;box.top=py-hh;box.bottom=py+hh;
    ctx.font=`800 ${Math.round(fs)}px system-ui, sans-serif`;
    ctx.globalAlpha=fade;ctx.strokeStyle='rgba(24,29,33,.95)';ctx.fillStyle=item.team===1?NUM_RED:NUM_BLUE;
    ctx.strokeText(item.text,px,py);ctx.fillText(item.text,px,py);numbers++;drawn.push(item);
   }
   ctx.globalAlpha=1;
  }
  drew=(bars+numbers)>0;publishCounts();
 }
 function reset(){feed.reset();bars=numbers=0;drawn.length=0;if(ctx)ctx.clearRect(0,0,width,height);drew=false;publishCounts();}
 function dispose(){reset();canvas.remove();}
 resize(container.clientWidth||globalThis.innerWidth||1,container.clientHeight||globalThis.innerHeight||1,globalThis.devicePixelRatio||1);publishCounts();
 return {canvas,resize,update,reset,dispose,getStats(){return {healthBars:bars,damageNumbers:numbers,pending:feed.active,lastEvent:feed.lastEvent,received:feed.received,values:drawn.map(v=>({id:v.id,targetId:v.targetId,amount:v.amount,text:v.text}))};}};
}
