// Player-only range guides for fictional board-game actions. No simulation changes.
import * as T from './vendor/three.module.min.js';
import {UNIT_BY_ID} from './units.js';

// This mirrors the existing arcade rules: targeted spells use the same base
// action radius; self spells affect the unit or a radius centered on it.
export function rangesFor(type){
 const d=typeof type==='string'?UNIT_BY_ID[type]:type;
 if(!d)return null;
 const a=d.archetype||d.id;
 const own={guard:'自身',blade:'自身'};
 const area={giant:5.2,mammoth:4.5,bell:5.5,oracle:6.2,prism:6.4};
 const splash={spark:4.5,frost:4.5,bow:4.8,pulse:4.8};
 if(own[a])return {attack:d.range,skill:Math.max(.65,d.radius),label:'自身',kind:'self'};
 if(area[a]!=null)return {attack:d.range,skill:area[a],label:area[a]+' 格',kind:'area'};
 return {attack:d.range,skill:d.range,label:d.range+' 格',kind:'target',splash:splash[a]??0};
}
const N=96,TAU=Math.PI*2;
function ribbon(color,dashed=false){
 const count=dashed?N/2:N;
 const g=new T.BufferGeometry(),pos=new Float32Array(count*6*3);
 const buffer=new T.BufferAttribute(pos,3);buffer.setUsage(T.DynamicDrawUsage);g.setAttribute('position',buffer);
 const m=new T.MeshBasicMaterial({color,transparent:true,opacity:dashed?.92:.77,depthWrite:false,depthTest:true,side:T.DoubleSide,toneMapped:false,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3});
 const mesh=new T.Mesh(g,m);mesh.frustumCulled=false;mesh.renderOrder=5;mesh.visible=false;
 return {mesh,g,m,pos,buffer,dashed};
}
export function createRangeRings(scene,host){
 const basic=ribbon(0x50d4ff,false),skill=ribbon(0xffc76b,true);scene.add(basic.mesh,skill.mesh);
 basic.mesh.name='Own basic action range';skill.mesh.name='Own skill range';
 let panel=null;
 if(host&&typeof document!=='undefined'){
   panel=document.createElement('div');panel.className='own-range-legend';panel.setAttribute('aria-label','当前单位的行动范围');panel.hidden=true;panel.style.cssText='position:absolute;z-index:3;pointer-events:none;left:50%;top:max(78px,calc(env(safe-area-inset-top) + 70px));transform:translateX(-50%);display:flex;gap:12px;align-items:center;padding:6px 10px;white-space:nowrap;background:rgba(250,244,229,.86);border:1px solid rgba(48,54,41,.10);border-radius:999px;color:#3f433a;font:600 11px/1.3 system-ui,sans-serif;box-shadow:0 4px 13px #0003;backdrop-filter:blur(6px)';
   panel.innerHTML='<span><i style="display:inline-block;width:12px;height:2px;background:#1682a3;margin-right:5px;vertical-align:middle"></i><b class="range-basic"></b></span><span><i style="display:inline-block;width:12px;height:0;border-top:2px dashed #a97420;margin-right:5px;vertical-align:middle"></i><b class="range-skill"></b></span>';
   panel.style.display='none';host.append(panel);
 }
 let last=null,info=null;
 function hide(){basic.mesh.visible=skill.mesh.visible=false;if(panel){panel.hidden=true;panel.style.display='none';}last=null;info=null;}
 function build(r,u,rad,heightAt){
   const half=Math.min(.14,Math.max(.065,rad*.008)),lift=r.dashed?.15:.11;
   let k=0;
   function point(t,d){const x=u.x+Math.cos(t)*d,z=u.z+Math.sin(t)*d;return [x,(heightAt?.(x,z)??u.y??0)+lift,z]}
   function write(p){r.pos[k++]=p[0];r.pos[k++]=p[1];r.pos[k++]=p[2]}
   for(let i=0;i<N;i+=(r.dashed?2:1)){
     const t0=(i+.03)*TAU/N,t1=(i+(r.dashed?.86:1.035))*TAU/N;
     const a=point(t0,Math.max(.01,rad-half)),b=point(t0,rad+half),c=point(t1,rad+half),d=point(t1,Math.max(.01,rad-half));
     write(a);write(b);write(c);write(a);write(c);write(d);
   }
   r.buffer.needsUpdate=true;
 }
 function update(u,heightAt){
   if(!u?.alive){hide();return;}
   const v=rangesFor(u.type);if(!v){hide();return;}
   basic.mesh.visible=skill.mesh.visible=true;info={id:u.id,...v};
   const changed=!last||last.id!==u.id||Math.abs(last.x-u.x)+Math.abs(last.z-u.z)>.035||last.type!==u.type;
   if(changed){
     build(basic,u,v.attack,heightAt);build(skill,u,v.skill,heightAt);
     last={id:u.id,type:u.type,x:u.x,z:u.z};
     if(panel){panel.hidden=false;panel.style.display='flex';panel.querySelector('.range-basic').textContent='普攻 '+v.attack+' 格';panel.querySelector('.range-skill').textContent='技能 '+v.label+(v.splash?' · 命中后 '+v.splash+' 格':'');}
   }
 }
 return {update,reset:hide,dispose(){hide();scene.remove(basic.mesh,skill.mesh);for(const r of [basic,skill]){r.g.dispose();r.m.dispose();}panel?.remove();},getStats(){return {visible:basic.mesh.visible&&skill.mesh.visible,info}}};
}
