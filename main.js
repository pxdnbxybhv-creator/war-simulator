import * as THREE from './vendor/three.module.min.js';
import {BattleSim} from './sim.js';
import {UNIT_TYPES,UNIT_BY_ID,TEAM_CAP,MODERN_CAP} from './units.js';
import {createWorld} from './world.js';
import {createUnitRenderer} from './models.js';
import {createControls} from './controls.js';
import {createUI} from './ui.js';
import {LEVELS,DEFAULT_SANDBOX,challengeFieldAt} from './levels.js';
import {createChallengeField} from './fields.js';
import {createCombatEffects} from './effects.js';
import {createArcadeAudio} from './audio-fx.js';
import {createCombatHUD} from './combat-hud.js';
import {createRangeRings} from './range-rings.js';

const canvas=document.getElementById('battlefield'), boot=document.getElementById('boot');
try { initialize(); } catch(e){ console.error(e);boot.querySelector('span').textContent='无法启动这片战场：'+e.message+'。请尝试重新加载或确认设备支持 WebGL 2。'; }
function initialize(){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const scene=new THREE.Scene(), camera=new THREE.PerspectiveCamera(61,1,.08,300);
  camera.position.set(0,43,58);camera.lookAt(0,0,0);
  const maps=['plain','hill','town','river'];
  let world,field, mapId='plain',mode='sandbox',levelIndex=0,selectedType='guard',team=0,selectedId=null,paused=false,speed=1,orderMode=false;
  let setupSnapshot=[],lastPhase='setup',lastRenderTime=0,uiTime=0,lastTime=performance.now(),sceneTime=0, frameCount=0;
  let controls,ui;
  let sandboxHealthBars=true;try{sandboxHealthBars=localStorage.getItem('war.sandbox.health.v3')!=='off'}catch{}
  const sim=new BattleSim({});
  const figures=createUnitRenderer(scene);
  const effects=createCombatEffects(scene);
  const audio=createArcadeAudio();
  const combatHUD=createCombatHUD(document.getElementById('game'),camera);
  const rangeRings=createRangeRings(scene,document.getElementById('game'));
  document.addEventListener('pointerdown',()=>audio.unlock(),{passive:true});
  figures.setViewCamera?.(camera);
  const raycaster=new THREE.Raycaster(), pointer=new THREE.Vector2();
  const selection=new THREE.Mesh(new THREE.RingGeometry(.86,1,40),new THREE.MeshBasicMaterial({color:0xe7cb87,transparent:true,opacity:.94,side:THREE.DoubleSide,depthWrite:false}));
  selection.rotation.x=-Math.PI/2;selection.visible=false;scene.add(selection);
  const deployMarker=new THREE.Mesh(new THREE.RingGeometry(.91,1,36),new THREE.MeshBasicMaterial({color:0xd3c9a0,depthWrite:false,transparent:true,opacity:.6,side:THREE.DoubleSide}));
  deployMarker.rotation.x=-Math.PI/2;deployMarker.visible=false;scene.add(deployMarker);
  let deployUntil=0;
  function activeLevel(){return mode==='campaign'?LEVELS[levelIndex]:null}
  function heightAt(x,z){return world?.heightAt(x,z)||0}
  function notify(text){ui?.notify(text)}
  function clearWorld(){
    field?.dispose?.();if(field?.group)scene.remove(field.group);
    world?.dispose?.();
  }
  function changeWorld(next){
    next=maps.includes(next)?next:'plain';
    if(world&&next===mapId)return;
    clearWorld();mapId=next;world=createWorld(scene,mapId);
    if(sim.setTerrain)sim.setTerrain(world.heightAt,world.isObstacle);
    else {sim.terrainHeight=world.heightAt;sim.isObstacle=world.isObstacle;}
    sim.terrainModifier=world.terrainModifier||world.terrainFactor||null;
    field=createChallengeField(scene,world.heightAt);field.setLevel(activeLevel());
    sim.fieldAt=(x,z)=>challengeFieldAt(activeLevel(),x,z);
  }
  function validPoint(x,z,t){return !world?.isObstacle?.(x,z,t?.radius||.5);}
  function addAt(type,t,x,z){
    const d=UNIT_BY_ID[type]; if(!d)return null;
    if(mode==='campaign'&&t===0&&sim.getSummary().cost[0]+d.cost>activeLevel().budget){notify('预算不足，请选择其他单位。');return null}
    if(!validPoint(x,z,d)){notify('此处没有足够的空间。');return null}
    const u=sim.addUnit(type,t,x,z);
    if(!u){notify(d.era==='modern'?'稀有科技单位每方最多五位。':'编队已满或位置不合适。');}
    return u;
  }
  function placePreset(type,t,x,z){
    let u=null;
    const d=UNIT_BY_ID[type];
    for(let i=0;i<44&&!u;i++){
      const ang=i*2.39996,r=i===0?0:0.8*Math.sqrt(i);
      const xx=x+Math.cos(ang)*r,zz=z+Math.sin(ang)*r;
      if(Math.abs(xx)>43||Math.abs(zz)>43||!validPoint(xx,zz,d))continue;
      u=sim.addUnit(type,t,xx,zz);
    }return u;
  }
  function exitPossess(){sim.setPossessed(null);controls?.setMode('observe');updateUI();}
  function loadMode(next=mode,index=levelIndex,fromDefault=true){
    exitPossess();mode=next==='campaign'||next==='challenge'?'campaign':'sandbox';levelIndex=Math.max(0,Math.min(LEVELS.length-1,Number(index)||0));
    sim.reset();effects.reset();audio.reset();combatHUD.reset();rangeRings.reset();paused=false;speed=1;selectedId=null;team=0;orderMode=false;setupSnapshot=[];lastPhase='setup'; controls?.setPaused?.(false);
    changeWorld(activeLevel()?.map|| (next==='sandbox'?mapId:'plain'));
    field?.setLevel(activeLevel());
    if(mode==='campaign'){for(const v of activeLevel().enemy)placePreset(v.type,1,v.x,v.z)}
    else if(fromDefault){for(const [t,list] of [[0,DEFAULT_SANDBOX.blue],[1,DEFAULT_SANDBOX.red]])for(const v of list)placePreset(v.type,t,v.x,v.z)}
    controls?.reset();figures.sync(sim.units,0,heightAt);updateUI();
  }
  function snapshotSetup(){setupSnapshot=sim.units.filter(u=>u.alive).map(({type,team,x,z})=>({type,team,x,z}))}
  function replay(){
    if(sim.phase==='setup'){loadMode(mode,levelIndex);return}
    exitPossess();sim.reset();effects.reset();audio.reset();combatHUD.reset();rangeRings.reset();for(const u of setupSnapshot)placePreset(u.type,u.team,u.x,u.z);selectedId=null;paused=false;orderMode=false;controls?.setPaused?.(false);lastPhase='setup';updateUI();
  }
  function selected(){return sim.units.find(u=>u.id===selectedId&&u.alive)||null}
  function possessed(){return sim.units.find(u=>u.id===sim.possessedId&&u.alive)||null}
  function start(){
    if(sim.phase==='over'){replay();return}
    if(sim.phase!=='setup')return;
    const s=sim.getSummary();if(!s.alive[0]||!s.alive[1]){notify('两方都需要至少一名单位。');return}
    snapshotSetup();sim.start();paused=false;orderMode=false;notify('战斗开始！点击任意单位进行第一人称操作。');updateUI();
  }
  function possess(){
    if(sim.phase!=='battle'){notify('开战后才能自由附身。');return}
    const u=selected();if(!u){notify('请先点选场中一位单位。');return}
    if(!sim.setPossessed(u.id)&&sim.possessedId!==u.id){notify('该单位暂时无法控制。');return}
    orderMode=false;controls.setMode('possess');updateUI();
  }
  function clear(){if(sim.phase!=='setup'){replay();return}for(const u of [...sim.units])if(u.team===team&&(mode==='sandbox'||u.team===0))sim.removeUnit(u.id);selectedId=null;updateUI()}
  function map(v){if(mode!=='sandbox'||sim.phase!=='setup')return;const saved=sim.units.filter(u=>u.alive).map(({type,team,x,z})=>({type,team,x,z}));sim.reset();effects.reset();audio.reset();combatHUD.reset();rangeRings.reset();selectedId=null;changeWorld(v);for(const u of saved)placePreset(u.type,u.team,u.x,u.z);controls.reset();updateUI()}
  const handlers={
    mode(v){loadMode(v,0);},level(i){loadMode('campaign',i);},unit(v){if(UNIT_BY_ID[v])selectedType=v;updateUI();},team(v){team=mode==='campaign'?0:(Number(v)===1?1:0);updateUI();},
    map,start,pause(){if(sim.phase==='battle'){paused=!paused;if(paused)sim.clearInput?.();controls?.setPaused?.(paused);updateUI();}},reset:replay,speed(v){speed=[.5,1,2,3].includes(Number(v))?Number(v):1;updateUI();},
    possess,exitPossess,audio(){audio.setEnabled(!audio.enabled);updateUI();},healthBars(){sandboxHealthBars=!sandboxHealthBars;try{localStorage.setItem('war.sandbox.health.v3',sandboxHealthBars?'on':'off')}catch{}updateUI();},order(){if(sim.phase==='battle'&&!possessed()){orderMode=!orderMode;notify(orderMode?'选择地面上的行进标记。':'已取消行进标记。');updateUI();}},clear,
    remove(){const u=selected();if(sim.phase==='setup'&&u&&(mode==='sandbox'||u.team===0)){sim.removeUnit(u.id);selectedId=null;updateUI();}},
    sensitivity(v){controls?.setSensitivity?.(Number(v));},next(){if(mode==='campaign'&&levelIndex<LEVELS.length-1)loadMode('campaign',levelIndex+1);}
  };
  function updateUI(){if(!ui)return;const summary=sim.getSummary();ui.update({phase:sim.phase,mode,levelIndex,levels:LEVELS,selectedType,team,summary,budget:activeLevel()?.budget??Infinity,paused,speed,possessed:possessed(),selectedUnit:selected(),orderMode,mapId,maps,unitTypes:UNIT_TYPES,feedback:sim.playerFeedback??null,touchScheme:controls?.getTouchScheme?.(),audioEnabled:audio.enabled,sandboxHealthBars});}
  function tap(cx,cy){
    if(possessed()||controls?.isTransitioning?.())return;
    const r=canvas.getBoundingClientRect();pointer.set((cx-r.left)/r.width*2-1,-(cy-r.top)/r.height*2+1);raycaster.setFromCamera(pointer,camera);
    const meshes=figures.pickMeshes||[];
    const hit=raycaster.intersectObjects(meshes,true).find(h=>h.object.userData.unitId!=null||h.object.parent?.userData.unitId!=null);
    const ground=world.groundMesh;
    let location=ground?raycaster.intersectObject(ground,true)[0]?.point:null;
    if(!location){const plane=new THREE.Plane(new THREE.Vector3(0,1,0),0);location=raycaster.ray.intersectPlane(plane,new THREE.Vector3());}
    if(hit&&!orderMode){const id=hit.object.userData.unitId??hit.object.parent?.userData.unitId;selectedId=id;
      const picked=selected();if(sim.phase==='setup'&&picked){selectedType=picked.type;if(mode==='sandbox')team=picked.team;}
      if(sim.phase==='battle'){possess();}else{updateUI();}return;
    }
    if(!location||Math.abs(location.x)>44||Math.abs(location.z)>44)return;
    if(sim.phase==='setup'){
      const t=mode==='campaign'?0:team;
      if(mode==='campaign'&&location.z<2){notify('请在己方的准备区域布置单位。');return;}
      const u=addAt(selectedType,t,location.x,location.z);
      if(u){selectedId=u.id;notify(UNIT_BY_ID[u.type].name+' · 已部署');}
    }else if(sim.phase==='battle'&&orderMode){
      sim.setOrder(team,location.x,location.z);orderMode=false;deployUntil=performance.now()+3500;deployMarker.position.set(location.x,heightAt(location.x,location.z)+.07,location.z);notify('行进标记已设置。');
    }
    updateUI();
  }
  controls=createControls(canvas,camera,{onTap:tap,onExit:exitPossess,onAction:()=>{}});
  ui=createUI(document.getElementById('ui'),handlers);
  canvas.addEventListener('contextmenu',event=>event.preventDefault());
  function resize(){const w=window.innerWidth,h=window.innerHeight;renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.45));renderer.setSize(w,h,false);camera.aspect=w/Math.max(1,h);camera.updateProjectionMatrix();combatHUD.resize(w,h,Math.min(devicePixelRatio||1,1.5))}
  window.addEventListener('resize',resize,{passive:true});resize();
  canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();paused=true;notify('图形连接中断，请重新载入游戏。')});
  loadMode('sandbox',0,true);
  boot.hidden=true;
  window.__WAR_V1__={sim,handlers,get state(){return {mode,mapId,levelIndex,paused,speed,team,selectedId,touchScheme:controls.getTouchScheme?.(),sandboxHealthBars,...sim.getSummary()}},renderer,camera,scene,combatHUD,rangeRings,version:'0.4.0'};
  function loop(now){
    requestAnimationFrame(loop);const dt=Math.min(.1,Math.max(0,(now-lastTime)/1000));lastTime=now;sceneTime+=dt;
    const prior=possessed();controls.update(dt,prior,heightAt);
    if(sim.phase==='battle'&&!paused){sim.setInput(controls.getInput());sim.step(dt*speed);}
    const u=possessed();if(prior&&!u){controls.setMode('observe');notify('角色已离开本局，返回观战。');}
    rangeRings.update(u,heightAt);
    const visualId=typeof controls.getViewPossessedId==='function'?controls.getViewPossessedId():(u?.id??null);
    figures.setHidden?.(visualId);figures.sync(sim.units,dt,heightAt,visualId);
    effects.update(sim.events,sim.units,paused?0:dt,heightAt,visualId);audio.update(sim.events,u?.id??null);
    world.update?.(dt,sceneTime);field.update(dt);
    const focus=selected();figures.setSelected?.(focus?.id??null);
    if(focus&&!u){const t=UNIT_BY_ID[focus.type];selection.visible=true;selection.scale.setScalar(Math.max(.65,t.radius*1.7));selection.position.set(focus.x,heightAt(focus.x,focus.z)+.10,focus.z);}
    else selection.visible=false;
    deployMarker.visible=now<deployUntil;
    if(lastPhase!==sim.phase){lastPhase=sim.phase;if(sim.phase==='over'){controls.setMode('observe');const winner=sim.getSummary().winner;notify(winner==='draw'?'双方平局。':winner===0?'蓝方胜利！':'红方胜利！');}updateUI();}
    uiTime+=dt;if(uiTime>.12){updateUI();uiTime=0;}
    renderer.render(scene,camera);combatHUD.update(paused?0:dt,{units:sim.units,events:sim.events,mode,phase:sim.phase,showHealth:mode==='sandbox'&&sandboxHealthBars,showDamage:true,possessedId:visualId,heightAt});frameCount++;
  }
  requestAnimationFrame(loop);
}
