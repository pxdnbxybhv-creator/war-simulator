// Original controls for 战局. Two independent touch owners, one simulation input.
// Positional movement in board units; all view angles are radians, yaw 0 faces +Z.
import { Vector3 } from './vendor/three.module.min.js';
import { UNIT_TYPES } from './units.js';

const TYPES = new Map(UNIT_TYPES.map(u => [u.id, u]));
const limit = (v,a,b) => Math.min(b,Math.max(a,v));
const finite = (v,f=0) => Number.isFinite(v) ? v : f;
const TAU=Math.PI*2;
const wrap = x => ((x+Math.PI)%TAU+TAU)%TAU-Math.PI;
const relax = (n,dt) => 1-Math.exp(-n*dt);
const smoothStep=t=>t*t*(3-2*t);
const COVER_TIME=.1, REVEAL_TIME=.16;
const ORBIT_RADIUS=Math.hypot(45,58), ORBIT_ANGLE=Math.atan2(45,58);
const SENS_KEY='zhanju.camera.input.v1';
const LOOK_ONE='single-look', MOVE_ONE='single-move';
const SCHEMES={
  [LOOK_ONE]:{name:'单指旋转、双指移动',hint:'空白处单指滑动看四周，双指同向滑动并按住行走。'},
  [MOVE_ONE]:{name:'双指旋转、单指移动',hint:'空白处单指滑动并按住行走，双指同向滑动看四周。'}
};
const saneScheme=v=>v===MOVE_ONE?MOVE_ONE:LOOK_ONE;
const create=(tag,cls,attrs={})=>{const el=document.createElement(tag);el.className=cls;
  for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));return el;};
const canType=t=>t && typeof t.closest==='function' && !!t.closest('textarea,input,select,[contenteditable="true"],[role="textbox"],dialog[open],[role="dialog"][aria-modal="true"]');
const CAPTURE_OPTS={passive:false};
const moveKeys=new Set(['KeyW','KeyS','KeyD','KeyA','ArrowLeft','ArrowRight','ArrowDown','ArrowUp','Space','KeyE','ShiftLeft','ShiftRight']);
const shortcuts=new Set(['KeyV','Escape']);
const zIcon='<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M4 7h5m4 0h7M4 17h9m4 0h3"/><circle cx="11" cy="7" r="2"/><circle cx="15" cy="17" r="2"/></svg>';

/** Map analog joystick motion to a dead-zoned unit disc. Negative screen Y = forward. */
export function stickAxes(dx,dy,radius=43) {
  const len=Math.hypot(dx,dy), dead=.145;
  if(len<.0001 || radius<1)return {forward:0,strafe:0,kx:0,ky:0};
  const normalized=Math.min(1,len/radius);
  const amount=Math.max(0,(normalized-dead)/(1-dead));
  return {forward:-dy/len*amount,strafe:dx/len*amount,kx:dx/len*normalized,ky:dy/len*normalized};
}

export function createControls(canvas,camera,{onTap,onExit,onAction}={}) {
  const host=canvas.parentElement || document.body;
  const fade=create('div','zc-view-fade',{'aria-hidden':'true'});fade.hidden=true;
  host.append(fade);
  const overlay=create('div','zc-control-layer',{'aria-label':'战局操作'});
  const stick=create('div','zc-stick',{'aria-hidden':'true'});
  stick.innerHTML='<i class="zc-stick-rose"></i><i class="zc-stick-thumb"></i><span class="zc-move-tag">移动</span>';
  const thumb=stick.querySelector('.zc-stick-thumb');
  const bank=create('div','zc-action-bank');
  const attackBtn=create('button','zc-emblem zc-main-action',{type:'button','aria-label':'行动，按住可重复'});
  const powerBtn=create('button','zc-emblem zc-power',{type:'button','aria-label':'发动兵种特技'});
  attackBtn.innerHTML='<i aria-hidden="true">✦</i><b>普攻</b><span class="zc-action-ripple" aria-hidden="true"></span>';
  attackBtn.setAttribute('aria-label','普通行动，按住可重复');
  powerBtn.innerHTML='<i aria-hidden="true">◇</i><b>特技</b><span class="zc-action-ripple" aria-hidden="true"></span>';
  bank.append(powerBtn,attackBtn);
  const foot=create('div','zc-foot');
  const help=create('span','zc-desktop-legend');help.textContent='WASD 移动　右拖环视　左键行动　E 特技';
  const mobileLegend=create('span','zc-touch-legend');
  const adjust=create('button','zc-adjust',{type:'button','aria-label':'调整操作手感','aria-expanded':'false'});
  adjust.innerHTML=zIcon+'<span>操作手感</span>';
  const panel=create('div','zc-calibrate',{'aria-label':'操作手感'});panel.hidden=true;
  panel.innerHTML='<strong>操作手感</strong><div class="zc-scheme-wrap"><span>触屏方案</span><div class="zc-scheme-list" role="group" aria-label="触屏方案"><button type="button" data-scheme="single-look" aria-pressed="false">单指旋转、双指移动<span>1 ↔　2 ⤢</span></button><button type="button" data-scheme="single-move" aria-pressed="false">双指旋转、单指移动<span>2 ↔　1 ⤢</span></button></div><p class="zc-scheme-hint"></p></div><label>视角灵敏度 <output class="zc-sens-val"></output><input aria-label="视角灵敏度" class="zc-sens" type="range" min=".35" max="1.8" step=".05"></label><label class="zc-size-wrap">触控大小 <output class="zc-size-val"></output><input aria-label="触控大小" class="zc-size" type="range" min=".8" max="1.25" step=".05"></label><button type="button" class="zc-lock">自由鼠标环视</button><small class="zc-announce" role="status">右拖可环视 · V 返回俯瞰</small>';
  foot.append(help,mobileLegend,adjust,panel);overlay.append(stick,bank,foot);
  host.append(overlay);overlay.hidden=true;
  const ui={sens:panel.querySelector('.zc-sens'),size:panel.querySelector('.zc-size'),sv:panel.querySelector('.zc-sens-val'),zv:panel.querySelector('.zc-size-val'),lock:panel.querySelector('.zc-lock'),notice:panel.querySelector('.zc-announce'),schemeBtns:[...panel.querySelectorAll('[data-scheme]')],schemeHint:panel.querySelector('.zc-scheme-hint')};
  const unsub=[];
  const listen=(el,evt,fn,opts)=>{el.addEventListener(evt,fn,opts);unsub.push(()=>el.removeEventListener(evt,fn,opts));};
  const capture=(el,id)=>{try{el.setPointerCapture(id);}catch{}};
  const release=(el,id)=>{try{if(el.hasPointerCapture(id))el.releasePointerCapture(id);}catch{}};
  const prevent=e=>{if(e.cancelable)e.preventDefault();};
  const oldTouch=canvas.style.touchAction;canvas.style.touchAction='none';
  const focused=()=>!document.hidden && !canType(document.activeElement);
  const down=new Set(), pointers=new Map(), buttonPtrs=new Map();
  let mode='observe',viewMode='observe',paused=false,destroyed=false,panelOpen=false;
  let transition=null,fadeAlpha=0;
  const reducedMotion=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches===true;
  const canAct=()=>!paused&&!panelOpen&&!transition&&!destroyed;
  let stickId=null,joyX=0,joyY=0,joyStrafe=0,joyForward=0,bare=null;
  let heldKeyAttack=false,heldKeyPower=false;
  // Latches survive fast pointer taps between slow render frames, until delivered to sim.
  let pendingAttack=false,pendingPower=false;
  let aim=0,aimGoal=0,tilt=0,tiltGoal=0,lastUnitId=null,firstPose=true;
  let targetX=0,targetZ=0,orb=0,orbGoal=0,elev=ORBIT_ANGLE,elevGoal=elev;
  let rad=ORBIT_RADIUS,radGoal=rad,focusX=0,focusZ=0,eyeGround=0,firstOrbit=true;
  let scratchX=0,scratchZ=0,scratchY=0;
  let scale=1,sens=1,scheme=LOOK_ONE;
  try{
    const p=JSON.parse(localStorage.getItem(SENS_KEY)||'{}');
    sens=limit(finite(p.sens,1),.35,1.8);scale=limit(finite(p.scale,1),.8,1.25);scheme=saneScheme(p.scheme);
  }catch{}
  const focusCanvas=()=>{try{canvas.focus({preventScroll:true});}catch{}};
  function save(){try{localStorage.setItem(SENS_KEY,JSON.stringify({sens,scale,scheme}));}catch{}}
  function reflectPrefs(){ui.sens.value=String(sens);ui.size.value=String(scale);
    ui.sv.textContent=Math.round(sens*100)+'%';ui.zv.textContent=Math.round(scale*100)+'%';
    overlay.style.setProperty('--zc-scale',scale);
    mobileLegend.textContent=SCHEMES[scheme].name;ui.schemeHint.textContent=SCHEMES[scheme].hint+' 左下摇杆始终可移，另一只手滑动可环视。';
    for(const b of ui.schemeBtns)b.setAttribute('aria-pressed',String(b.dataset.scheme===scheme));
    overlay.dataset.scheme=scheme;}
  reflectPrefs();
  const lookAt=new Vector3(),POSSESS_FOV=57,baseFov=Number(camera.fov)||48;
  let viewport=canvas.getBoundingClientRect();
  function measure(){viewport=canvas.getBoundingClientRect();}
  const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
  observer?.observe(canvas);listen(window,'resize',measure);
  const vHeight=()=>Math.max(1,viewport.height||window.innerHeight||600);
  const hasTouch=()=>((navigator.maxTouchPoints||0)>0)||window.matchMedia?.('(any-pointer:coarse)').matches;
  const markInput=type=>{if(type==='touch'||type==='pen')overlay.classList.add('zc-touch');};
  if(hasTouch())overlay.classList.add('zc-touch');
  function clearGesture() {
    for(const [id,p] of pointers)release(p.el,id);
    for(const [id,p] of buttonPtrs)release(p.el,id);
    down.clear();pointers.clear();buttonPtrs.clear();stickId=null;bare=null;
    heldKeyAttack=heldKeyPower=false;pendingAttack=pendingPower=false;
    stopStick();
    attackBtn.classList.remove('zc-engaged');powerBtn.classList.remove('zc-engaged');
    // Do not carry pre-pause momentum or a queued look target across resume.
    aimGoal=aim;tiltGoal=tilt;orbGoal=orb;elevGoal=elev;radGoal=rad;targetX=focusX;targetZ=focusZ;
  }
  function setTouchScheme(v){const next=saneScheme(v);if(scheme!==next){clearGesture();scheme=next;reflectPrefs();save();}return scheme;}
  for(const b of ui.schemeBtns)listen(b,'click',()=>setTouchScheme(b.dataset.scheme));
  const setPanel=open=>{
    panelOpen=open;panel.hidden=!open;adjust.setAttribute('aria-expanded',String(open));
    if(open)clearGesture();else if(mode==='possess')focusCanvas();
  };
  function resetOrbit(){
    orb=orbGoal=0;elev=elevGoal=ORBIT_ANGLE;rad=radGoal=ORBIT_RADIUS;
    focusX=targetX=0;focusZ=targetZ=0;firstOrbit=true;
  }
  const unlock=()=>{if(document.pointerLockElement===canvas)document.exitPointerLock?.();};
  function setFade(alpha){
    const v=limit(alpha,0,1);if(v!==fadeAlpha){fadeAlpha=v;fade.style.opacity=String(v);}
    fade.hidden=v===0&&!transition;
  }
  function endTransition(){transition=null;setFade(0);overlay.classList.remove('zc-changing');}
  function startTransition(target){
    // A reversal while already looking through the desired camera simply reveals it;
    // a second cut is unnecessary and disorienting.
    if(target===viewMode&&fadeAlpha===0){endTransition();return;}
    const stage=target===viewMode?'reveal':'cover';
    transition={target,stage,from:fadeAlpha,start:performance.now(),elapsed:0};
    overlay.classList.add('zc-changing');
  }
  function applyView(next){
    const was=viewMode;viewMode=next;
    if(next==='observe'){
      // Looking down from behind the previous view direction keeps the local scene
      // familiar, rather than yanking the player back to the old opposite viewpoint.
      if(was==='possess'&&lastUnitId!==null){
        targetX=focusX=limit(scratchX+Math.sin(aim)*4,-42,42);
        targetZ=focusZ=limit(scratchZ+Math.cos(aim)*4,-42,42);
        orb=orbGoal=wrap(aim+Math.PI);elev=elevGoal=limit(elevGoal,.64,.97);
        rad=radGoal=limit(radGoal,38,68);
      }
      lastUnitId=null;firstOrbit=true;
    }else{firstPose=true;lastUnitId=null;}
    if(camera.isPerspectiveCamera){camera.fov=next==='possess'?POSSESS_FOV:baseFov;camera.updateProjectionMatrix();}
  }
  function setMode(next,{immediate=false}={}) {
    next=next==='possess'?'possess':'observe';
    if(mode===next&&!immediate)return;
    clearGesture();setPanel(false);mode=next;
    overlay.hidden=next!=='possess';
    canvas.classList.toggle('zc-possessed',next==='possess');
    if(next==='observe')unlock();else focusCanvas();
    if(immediate||reducedMotion()){endTransition();applyView(next);}
    else startTransition(next);
  }
  // Keep the camera still while darkening the old view. Cut only on a completely
  // covered frame and then reveal, so neither direction traverses terrain, walls,
  // or the selected unit. Wall time protects the brief transition on low FPS.
  function advanceTransition(dt,unit){
    if(!transition)return false;
    if(mode==='possess'&&viewMode!=='possess'&&unit){aim=aimGoal=wrap(finite(unit.yaw));}
    const t=transition;
    t.elapsed=Math.max(t.elapsed+dt,(performance.now()-t.start)/1000);
    if(t.stage==='cover'){
      const p=limit(t.elapsed/Math.max(.015,COVER_TIME*(1-t.from)),0,1);
      setFade(t.from+(1-t.from)*smoothStep(p));
      if(t.target==='possess'&&!unit&&t.elapsed>.35){setMode('observe');return true;}
      if(p<1||t.target==='possess'&&!unit)return true;
      applyView(t.target);t.stage='reveal';t.from=1;t.elapsed=0;t.start=performance.now();
      return false;
    }
    const p=limit(t.elapsed/Math.max(.015,REVEAL_TIME*t.from),0,1);
    setFade(t.from*(1-smoothStep(p)));if(p>=1)endTransition();
    return false;
  }
  function notifyAction(which){
    if(!canAct())return;
    if(which==='attack')pendingAttack=true;else pendingPower=true;
    const button=which==='attack'?attackBtn:powerBtn,ripple=button.querySelector('.zc-action-ripple');
    if(overlay.classList.contains('zc-touch')&&ripple.animate&&!reducedMotion()){
      ripple.getAnimations?.().forEach(a=>a.cancel());
      ripple.animate([{opacity:.85,transform:'scale(.78)'},{opacity:0,transform:'scale(1.27)'}],{duration:210,easing:'cubic-bezier(.2,.55,.3,1)'});
    }
    onAction?.(which);
  }
  function nudgeLook(dx,dy,kind){
    const gain=(kind==='mouse'?1.8:2.48)*sens/Math.max(vHeight(),360);
    aimGoal=wrap(aimGoal-limit(dx,-250,250)*gain);
    tiltGoal=limit(tiltGoal-limit(dy,-250,250)*gain*.82,-1.10,1.04);
  }
  function orbitDrag(dx,dy){
    const gain=3.3*sens/Math.max(vHeight(),360);
    orbGoal=wrap(orbGoal-dx*gain);
    elevGoal=limit(elevGoal+dy*gain*.62,.23,1.40);
  }
  function pan(dx,dy) {
    const factor=radGoal*1.15/vHeight(),c=Math.cos(orbGoal),s=Math.sin(orbGoal);
    targetX=limit(targetX+(-dx*c-dy*s)*factor,-44,44);
    targetZ=limit(targetZ+(dx*s-dy*c)*factor,-44,44);
  }
  const touchPair=()=>[...pointers.values()].filter(p=>p.type!=='mouse').slice(0,2);
  const pairMetrics=([a,b])=>({x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.hypot(a.x-b.x,a.y-b.y)});
  function setStick(x,y){
    const r=stickAxes(x-joyX,y-joyY,51*scale);
    joyStrafe=r.strafe;joyForward=r.forward;
    thumb.style.transform='translate('+r.kx*32*scale+'px,'+r.ky*32*scale+'px)';
  }
  function stopStick(){
    joyStrafe=joyForward=0;thumb.style.transform='';
    stick.style.removeProperty('left');stick.style.removeProperty('top');stick.classList.remove('zc-engaged');
  }
  function beginStick(x,y){
    joyX=x;joyY=y;stick.style.left=x+'px';stick.style.top=y+'px';
    stick.classList.add('zc-engaged');setStick(x,y);
  }
  // An explicit joystick move always overrides the bare-screen finger-count mapping.
  // Test its bounds only on pointerdown, never per motion frame.
  function canStartStick(x,y){
    if(stickId!==null||bare?.role==='move')return false;
    const r=stick.getBoundingClientRect();
    return r.width>0&&Math.hypot(x-r.left-r.width/2,y-r.top-r.height/2)<=r.width*.66;
  }
  const barePoints=()=>[...pointers.entries()].filter(([,p])=>p.role==='bare').slice(0,2);
  function syncBare(reset=false){
    const pts=barePoints(),n=pts.length;
    if(!n){if(bare?.role==='move'&&stickId===null)stopStick();bare=null;return;}
    const key=pts.map(([id])=>id).join(','),x=pts.reduce((v,[,p])=>v+p.x,0)/n,y=pts.reduce((v,[,p])=>v+p.y,0)/n;
    const role=stickId!==null?'look':((n===1)===(scheme===LOOK_ONE)?'look':'move');
    if(reset||!bare||bare.key!==key||bare.role!==role){
      if(bare?.role==='move'&&stickId===null)stopStick();
      bare={key,role,x,y,sx:x,sy:y,started:false};
      if(role==='move')beginStick(x,y);return;
    }
    if(role==='move'){setStick(x,y);bare.x=x;bare.y=y;return;}
    if(!bare.started){
      const dx=x-bare.sx,dy=y-bare.sy,len=Math.hypot(dx,dy),threshold=4.5;
      if(len<threshold)return;
      bare.started=true;nudgeLook(dx*(1-threshold/len),dy*(1-threshold/len),'touch');
    }else nudgeLook(x-bare.x,y-bare.y,'touch');
    bare.x=x;bare.y=y;
  }
  function pointerDown(e){
    if(!canAct()||canType(e.target)||e.button===3||e.button===4)return;
    if(e.pointerType==='mouse' && e.button>2)return;
    markInput(e.pointerType);
    if(mode==='possess')focusCanvas();
    if(mode==='observe'&&pointers.size>=2)return;
    const x=e.clientX,y=e.clientY;
    const type=e.pointerType||'mouse';
    let role='orbit';
    if(mode==='observe'){role=(e.button===1||e.button===2||e.shiftKey)?'pan':'orbit';}
    else if(type==='mouse'){
      role=e.button===0?'attack':'look';
      if(role==='attack')notifyAction('attack');
    } else {
      if(canStartStick(x,y)){role='stick';stickId=e.pointerId;beginStick(x,y);}
      else role='bare';
    }
    // Mouse button chording is reflected by the buttons mask in pointerMove as well.
    pointers.set(e.pointerId,{type,el:canvas,role,x,y,sx:x,sy:y,dragged:false,button:e.button,buttons:e.buttons});
    if(mode==='observe'&&touchPair().length===2)for(const p of touchPair())p.dragged=true;
    else if(mode==='possess'&&type!=='mouse')syncBare();
    capture(canvas,e.pointerId);prevent(e);
  }
  function pointerMove(e){
    const p=pointers.get(e.pointerId);if(!canAct()||!p)return;
    const x=e.clientX,y=e.clientY,dx=x-p.x,dy=y-p.y;
    if(Math.hypot(x-p.sx,y-p.sy) > (p.type==='mouse'?5:9))p.dragged=true;
    const pair=mode==='observe'&&p.type!=='mouse'?touchPair():[];
    const old=pair.length===2?pairMetrics(pair):null;
    if(mode==='possess' && p.type==='mouse' && (e.buttons&1) && !(p.buttons&1))notifyAction('attack');
    p.x=x;p.y=y;p.buttons=e.buttons;
    if(old){
      const n=pairMetrics(pair);pan(n.x-old.x,n.y-old.y);
      if(n.d>=6&&old.d>=6)radGoal=limit(radGoal*(old.d/n.d),13,118);
      pair.forEach(q=>q.dragged=true);
    }else if(mode==='observe'){
      if(p.dragged){if(p.role==='pan')pan(dx,dy);else orbitDrag(dx,dy);}
    }else if(p.role==='stick')setStick(x,y);
    else if(p.role==='bare')syncBare();
    else if(document.pointerLockElement!==canvas && (p.type!=='mouse'||(e.buttons&6)))nudgeLook(dx,dy,p.type);
    prevent(e);
  }
  function pointerEnd(e,cancelled=false){
    const p=pointers.get(e.pointerId);if(!p)return;
    if(cancelled&&mode==='possess'){clearGesture();prevent(e);return;}
    pointers.delete(e.pointerId);release(p.el,e.pointerId);
    if(e.pointerId===stickId){
      stickId=null;stopStick();
    }
    if(mode==='possess'&&p.type!=='mouse')syncBare();
    // A completed two-finger gesture must not end as a placement / selection.
    if(!cancelled && canAct() && mode==='observe' && p.role==='orbit' &&
        !p.dragged && p.button===0 && Math.hypot(e.clientX-p.sx,e.clientY-p.sy)<(p.type==='mouse'?6:10))
      onTap?.(e.clientX,e.clientY);
    prevent(e);
  }
  listen(canvas,'pointerdown',pointerDown,CAPTURE_OPTS);listen(canvas,'pointermove',pointerMove,CAPTURE_OPTS);
  listen(canvas,'pointerup',e=>pointerEnd(e),CAPTURE_OPTS);
  listen(canvas,'pointercancel',e=>pointerEnd(e,true),CAPTURE_OPTS);
  listen(canvas,'lostpointercapture',e=>pointerEnd(e,true));
  listen(canvas,'contextmenu',prevent);
  listen(canvas,'wheel',e=>{if(mode==='observe'&&canAct()){prevent(e);const k=e.deltaMode===1?16:e.deltaMode===2?vHeight():1;radGoal=limit(radGoal*Math.exp(limit(e.deltaY*k*.00135,-1,1)),13,118);}},CAPTURE_OPTS);
  listen(document,'mousemove',e=>{if(mode==='possess'&&document.pointerLockElement===canvas&&canAct())nudgeLook(e.movementX,e.movementY,'mouse');});
  function handleControl(el,type){
    listen(el,'pointerdown',e=>{
      if(mode!=='possess'||!canAct()||e.button!==0)return;
      markInput(e.pointerType);prevent(e);e.stopPropagation();capture(el,e.pointerId);
      buttonPtrs.set(e.pointerId,{el,type,x:e.clientX,y:e.clientY});el.classList.add('zc-engaged');notifyAction(type);
    },CAPTURE_OPTS);
    listen(el,'pointermove',e=>{const p=buttonPtrs.get(e.pointerId);if(!p||p.el!==el||!canAct())return;
      nudgeLook(e.clientX-p.x,e.clientY-p.y,e.pointerType);p.x=e.clientX;p.y=e.clientY;prevent(e);},CAPTURE_OPTS);
    const end=e=>{const p=buttonPtrs.get(e.pointerId);if(!p||p.el!==el)return;
      buttonPtrs.delete(e.pointerId);release(el,e.pointerId);el.classList.remove('zc-engaged');
      if(e.type!=='pointerup'&&![...buttonPtrs.values()].some(q=>q.type===type)){if(type==='attack')pendingAttack=false;else pendingPower=false;}
      prevent(e);};
    for(const event of ['pointerup','pointercancel','lostpointercapture'])listen(el,event,end);
    listen(el,'click',e=>{if(e.detail===0&&mode==='possess'&&canAct())notifyAction(type);});
    listen(el,'contextmenu',prevent);
  }
  handleControl(attackBtn,'attack');handleControl(powerBtn,'ability');
  listen(adjust,'click',()=>{if(!transition)setPanel(!panelOpen);});
  listen(ui.sens,'input',()=>{sens=limit(Number(ui.sens.value),.35,1.8);reflectPrefs();save();});
  listen(ui.size,'input',()=>{scale=limit(Number(ui.size.value),.8,1.25);reflectPrefs();save();});
  listen(ui.lock,'click',async()=>{
    if(!canvas.requestPointerLock){ui.notice.textContent='此浏览器不支持锁定；请按住右键环视。';return;}
    try{setPanel(false);await canvas.requestPointerLock();}
    catch{setPanel(true);ui.notice.textContent='未锁定鼠标，请按住右键环视。';}
  });
  listen(document,'pointerlockerror',()=>{if(mode==='possess'){setPanel(true);ui.notice.textContent='可按住右键拖动环视。';}});
  listen(window,'keydown',e=>{
    if(e.isComposing||e.ctrlKey||e.metaKey||e.altKey)return;
    if(panelOpen&&e.code==='Escape'){setPanel(false);adjust.focus({preventScroll:true});prevent(e);return;}
    if(!focused()||canType(e.target)||panelOpen)return;
    if(!moveKeys.has(e.code)&&!shortcuts.has(e.code))return;
    if(mode==='possess'&&shortcuts.has(e.code)&&!e.repeat){prevent(e);clearGesture();unlock();onExit?.();return;}
    if(!canAct()||e.repeat&&!down.has(e.code))return;
    if(mode==='observe'&&(shortcuts.has(e.code)||e.code==='Space'||e.code==='KeyE'))return;
    if(e.code==='Space'&&e.target?.closest?.('button,a[href]'))return;
    prevent(e);down.add(e.code);
    if(mode==='possess'&&!e.repeat&&(e.code==='Space'||e.code==='KeyE')){
      if(e.code==='Space')heldKeyAttack=true;else heldKeyPower=true;notifyAction(e.code==='Space'?'attack':'ability');
    }
  });
  listen(window,'keyup',e=>{down.delete(e.code);if(e.code==='Space')heldKeyAttack=false;if(e.code==='KeyE')heldKeyPower=false;});
  listen(window,'blur',clearGesture);listen(document,'visibilitychange',()=>{if(document.hidden)clearGesture();});
  listen(document,'focusin',e=>{if(canType(e.target))clearGesture();});
  listen(window,'pagehide',clearGesture);
  function getInput(){
    const safe={forward:0,strafe:0,yaw:aim,attack:false,ability:false};
    if(mode!=='possess'||!canAct()||!focused())return safe;
    let forward=joyForward+Number(down.has('KeyW')||down.has('ArrowUp'))-Number(down.has('KeyS')||down.has('ArrowDown'));
    let strafe=joyStrafe+Number(down.has('KeyD'))-Number(down.has('KeyA'));
    const norm=Math.max(1,Math.hypot(forward,strafe));forward/=norm;strafe/=norm;
    let attack=heldKeyAttack||pendingAttack,ability=heldKeyPower||pendingPower;
    pendingAttack=pendingPower=false;
    for(const p of pointers.values())if(p.type==='mouse'&&(p.buttons&1))attack=true;
    for(const p of buttonPtrs.values())if(p.type==='attack')attack=true;else ability=true;
    return {forward,strafe,yaw:aim,attack,ability};
  }
  function update(dt,unit,heightAt){
    if(destroyed)return;
    dt=limit(finite(dt,1/60),0,.12);
    const h=(x,z)=>heightAt?finite(heightAt(x,z),0):0;
    if(advanceTransition(dt,unit))return;
    if(viewMode==='possess'&&unit){
      const fresh=firstPose||lastUnitId!==unit.id;
      if(fresh){
        aim=aimGoal=wrap(finite(unit.yaw));tilt=tiltGoal=.018;
        lastUnitId=unit.id;firstPose=false;
      }
      if(canAct()&&focused())
        aimGoal=wrap(aimGoal+(Number(down.has('ArrowLeft'))-Number(down.has('ArrowRight')))*dt*1.65*sens);
      const t=relax(28,dt);aim=wrap(aim+wrap(aimGoal-aim)*t);tilt+=(tiltGoal-tilt)*t;
      const x=finite(unit.x),z=finite(unit.z),bodyHeight=finite(unit.height,TYPES.get(unit.type)?.height||1.8);
      const eye=h(x,z)+Math.max(.65,bodyHeight*.82),a=fresh?1:relax(36,dt);
      if(fresh){scratchX=x;scratchY=eye;scratchZ=z;}
      else{scratchX+=(x-scratchX)*a;scratchZ+=(z-scratchZ)*a;scratchY+=(eye-scratchY)*relax(14,dt);}
      const clearance=Math.max(.5,bodyHeight*.54);scratchY=Math.max(scratchY,h(scratchX,scratchZ)+clearance);
      camera.position.set(scratchX,scratchY,scratchZ);
      lookAt.set(scratchX+Math.sin(aim)*Math.cos(tilt),scratchY+Math.sin(tilt),scratchZ+Math.cos(aim)*Math.cos(tilt));
      camera.lookAt(lookAt);
    } else if(viewMode==='observe'){
      if(canAct()&&focused()){
        const f=Number(down.has('KeyW')||down.has('ArrowUp'))-Number(down.has('KeyS')||down.has('ArrowDown'));
        const r=Number(down.has('KeyD')||down.has('ArrowRight'))-Number(down.has('KeyA')||down.has('ArrowLeft'));
        let speed=dt*(radGoal*.35+4)/(Math.max(1,Math.hypot(r,f)));
        if(down.has('ShiftLeft')||down.has('ShiftRight'))speed*=1.8;
        targetX=limit(targetX+(r*Math.cos(orbGoal)-f*Math.sin(orbGoal))*speed,-44,44);
        targetZ=limit(targetZ+(-r*Math.sin(orbGoal)-f*Math.cos(orbGoal))*speed,-44,44);
      }
      const x=firstOrbit?1:relax(15,dt),r=firstOrbit?1:relax(13,dt);
      focusX+=(targetX-focusX)*x;focusZ+=(targetZ-focusZ)*x;
      orb=wrap(orb+wrap(orbGoal-orb)*x);elev+=(elevGoal-elev)*x;rad+=(radGoal-rad)*r;
      eyeGround+=(h(focusX,focusZ)-eyeGround)*(firstOrbit?1:relax(8,dt));firstOrbit=false;
      const radius=rad*Math.cos(elev);
      const ox=focusX+Math.sin(orb)*radius,oz=focusZ+Math.cos(orb)*radius;
      camera.position.set(ox,Math.max(eyeGround+Math.sin(elev)*rad,h(ox,oz)+2.1),oz);
      lookAt.set(focusX,eyeGround,focusZ);camera.lookAt(lookAt);
    }
  }
  function reset(){setMode('observe',{immediate:true});clearGesture();setPanel(false);resetOrbit();paused=false;overlay.classList.remove('zc-paused');firstPose=true;lastUnitId=null;aim=aimGoal=tilt=tiltGoal=0;update(0,null);}
  reset();
  return {update,getInput,setMode,reset,
    getViewPossessedId:()=>viewMode==='possess'?lastUnitId:null,
    isTransitioning:()=>transition!==null,
    getTouchScheme:()=>scheme,setTouchScheme,
    getSensitivity:()=>sens,setSensitivity(v){sens=limit(finite(Number(v),1),.35,1.8);reflectPrefs();save();},
    setPaused(v){if(paused!==!!v){paused=!!v;clearGesture();overlay.classList.toggle('zc-paused',paused);if(paused)unlock();else if(mode==='possess'&&!panelOpen)focusCanvas();}},
    dispose(){if(destroyed)return;destroyed=true;clearGesture();unlock();unsub.forEach(f=>f());observer?.disconnect();fade.remove();overlay.remove();canvas.classList.remove('zc-possessed');canvas.style.touchAction=oldTouch;
      if(camera.isPerspectiveCamera){camera.fov=baseFov;camera.updateProjectionMatrix();}}
  };
}
