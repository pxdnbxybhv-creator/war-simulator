import {UNIT_BY_ID, TEAM_CAP, MODERN_CAP} from './units.js';

// Enough for a dense visual frame without retaining an entire battle. Every
// tick can settle at most 360 figures; the complete newest settlement batch
// is always at the trailing end of this bounded log.
export const EVENT_HISTORY_LIMIT=1600;
const HZ = 30, DT = 1/HZ, LIMIT=45, CELL=4, GRID=24, TAU=Math.PI*2;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));
const finite=(x,d=0)=>Number.isFinite(x)?x:d;
const validTeam=t=>t===0||t===1;
const dist2=(a,b)=>(a.x-b.x)**2+(a.z-b.z)**2;
const cell=x=>clamp(Math.floor((x+LIMIT)/CELL),0,GRID-1);
const key=(x,z)=>cell(x)+cell(z)*GRID;
const deltaAngle=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
const defaultInput=()=>({forward:0,strafe:0,yaw:0,attack:false,ability:false});
const getType=id=>Object.hasOwn(UNIT_BY_ID,id)?UNIT_BY_ID[id]:null;

export class BattleSim {
  constructor({terrainHeight, terrainModifier, fieldAt, isObstacle, seed=1905}={}) {
    this.terrainHeight=typeof terrainHeight==='function'?terrainHeight:()=>0;
    this.terrainModifier=typeof terrainModifier==='function'?terrainModifier:null;
    this.fieldAt=typeof fieldAt==='function'?fieldAt:null;
    this.seed=Number.isFinite(seed)?seed>>>0:1905;
    this.reset();this.setTerrain(this.terrainHeight,isObstacle);
  }
  reset() {
    this.units=[]; this.phase='setup'; this.possessedId=null; this.elapsed=0; this.winner=null;
    this.events=[]; this._event=0; this._actionSeq=0; this._feedbackSeq=0; this.playerFeedback=null; this._time=0; this._acc=0; this._seq=1; this._byId=new Map();
    this._life=[0,0]; this._cost=[0,0]; this._tech=[0,0];
    this._orders=[null,null]; this._grid=Array.from({length:GRID*GRID},()=>[]);
    this._sides=[[],[]]; this._input=defaultInput(); this._fireTap=false; this._skillTap=false;
    this._hurt=new Map();this._heal=new Map();this._hurtSources=new Map();this._healSources=new Map();
    this.teamDamage=[0,0];this.teamHealing=[0,0];
    return this;
  }
  // Static game-board masks. Call once after a map change; masks contain no external data.
  setTerrain(heightAt,isObstacle=null) {
    this.terrainHeight=typeof heightAt==='function'?heightAt:()=>0;
    this.isObstacle=typeof isObstacle==='function'?isObstacle:null;
    this._nav=new Uint8Array(45*45); this._terrain=new Float32Array(45*45);this._hasBlocks=false;this._hasHills=false;
    const x0=finite(this.terrainHeight(0,0));
    for(let z=0;z<45;z++)for(let x=0;x<45;x++){
      let wx=x*2-44,wz=z*2-44,i=x+z*45;this._terrain[i]=finite(this.terrainHeight(wx,wz));
      this._nav[i]=this.isObstacle?.(wx,wz)?1:0;
      if(this._nav[i])this._hasBlocks=true;if(Math.abs(this._terrain[i]-x0)>.25)this._hasHills=true;
    }
    for(const u of this.units){u._path=null;u.y=finite(this.terrainHeight(u.x,u.z));}
    return this;
  }
  _tile(x,z){return clamp(Math.floor((x+45)/2),0,44)+45*clamp(Math.floor((z+45)/2),0,44);}
  _boardReach(u,t) {
    // Crests act like board-game screens; sigils can travel through a crest but not a house.
    if(!this._hasBlocks&&!this._hasHills)return true;
    const d=Math.hypot(t.x-u.x,t.z-u.z);
    if(d<2)return true;
    const spirit=u._type.era==='magic'||u._type.archetype==='bell', ground=Math.max(u.y,t.y)+1.05;
    const steps=Math.max(2,Math.ceil(d/1.35));
    for(let i=1;i<steps;i++){let k=i/steps,x=u.x+(t.x-u.x)*k,z=u.z+(t.z-u.z)*k;
      if(this._hasBlocks&&this.isObstacle(x,z))return false;
      if(this._hasHills&&!spirit&&this._terrain[this._tile(x,z)]>ground)return false;
    }
    return true;
  }
  _nudgePath(u,tx,tz) {
    // A short path on the 45x45 board, only rebuilt when a unit encounters a prop.
    if(!this._hasBlocks)return null;
    const cellNum=this._tile(u.x,u.z), goal=this._tile(tx,tz);let path=u._path;
    if(path?.length&&Math.hypot(tx-u._goalX,tz-u._goalZ)>5)path=u._path=null;
    while(path?.length){const v=path[path.length-1],x=v%45*2-44,z=Math.floor(v/45)*2-44;
      if(Math.hypot(x-u.x,z-u.z)>1.0)return {x,z};path.pop();}
    const dx=tx-u.x,dz=tz-u.z,len=Math.hypot(dx,dz)||1;
    if(len<.6)return null;
    if(!this.isObstacle(u.x+dx/len*Math.min(len,1.6),u.z+dz/len*Math.min(len,1.6))&&!this._nav[this._tile(u.x+dx/len*Math.min(len,2.4),u.z+dz/len*Math.min(len,2.4))])return null;
    if(u._routeAfter>this.elapsed)return null;u._routeAfter=this.elapsed+.25;
    const n=2025,prev=new Int16Array(n).fill(-1),queue=new Int16Array(n);let start=0,end=1,best=cellNum;
    queue[0]=cellNum;prev[cellNum]=cellNum; let bestD=1e9;
    while(start<end){const c=queue[start++],cx=c%45,cz=Math.floor(c/45);
      const dd=(cx-goal%45)**2+(cz-Math.floor(goal/45))**2;if(dd<bestD){best=c;bestD=dd;}if(c===goal)break;
      for(const [ox,oz] of [[1,0],[-1,0],[0,1],[0,-1]]){let xx=cx+ox,zz=cz+oz;if(xx<0||xx>=45||zz<0||zz>=45)continue;
        let j=xx+zz*45;if(prev[j]>=0||this._nav[j])continue;prev[j]=c;queue[end++]=j;}
    }
    path=[];for(let c=best;c!==cellNum&&prev[c]>=0;c=prev[c])path.push(c);
    u._path=path;u._goalX=tx;u._goalZ=tz;
    if(path.length){const v=path[path.length-1];return {x:v%45*2-44,z:Math.floor(v/45)*2-44};}
    return null;
  }
  addUnit(type,team,x,z) {
    const t=getType(type);
    if(this.phase!=='setup'||!t||!validTeam(team)||!Number.isFinite(x)||!Number.isFinite(z)||this._life[team]>=TEAM_CAP||(t.era==='modern'&&this._tech[team]>=MODERN_CAP)) return null;
    if(this.isObstacle?.(x,z))return null;
    const id=this._seq++, salt=(Math.imul(id^this.seed,2654435761)>>>0)/4294967296;
    x=clamp(x,-LIMIT+t.radius,LIMIT-t.radius); z=clamp(z,-LIMIT+t.radius,LIMIT-t.radius);
    const u={id,type:t.id,team,x,z,y:finite(this.terrainHeight(x,z)),yaw:team===0?Math.PI:0,
      hp:t.maxHp,maxHp:t.maxHp,armor:t.armor,magicResist:t.magicResist,damageType:t.damageType,tier:t.tier,tierName:t.tierName,strengthScore:t.strengthScore,alive:true,attackPulse:0,skillPulse:0,hitPulse:0,moveSpeed:0,
      abilityName:t.abilityName,abilityCooldown:t.abilityCooldown,attackName:t.attackName,skillReadyIn:0,attackReadyIn:.26+salt*.3,attackReady:false,
      lastFeedback:null,lastAttackFeedback:null,lastSkillFeedback:null,actionFeedback:'',
      attackFx:null,skillFx:null,actionKind:null,actionId:null,actionPhase:1,actionImpact:0,
      _pendingAttack:null,_pendingSkill:null,_skillRetryUntil:0,
      ward:0,slow:0,haste:0,curse:0,attackTargetId:null,lastAction:'布阵',abilityReady:true,
      _type:t,_salt:salt,_target:null,_retarget:salt*.12,_cd:.26+salt*.3,_skill:0,_charge:0,_lastSlow:0,
      _sx:x,_sz:z,_dx:0,_dz:0,_damage:0,_healing:0};
    this.units.push(u); this._byId.set(id,u); this._life[team]++; this._cost[team]+=t.cost;
    if(t.era==='modern')this._tech[team]++;
    this._orientSetup();return u;
  }
  removeUnit(id) {
    const u=this._byId.get(id); if(!u||this.phase!=='setup')return false;
    this._byId.delete(id); this.units.splice(this.units.indexOf(u),1); this._life[u.team]--; this._cost[u.team]-=u._type.cost;
    if(u._type.era==='modern')this._tech[u.team]--;
    this._orientSetup();return true;
  }
  _orientSetup(){
    // Display orientation only: all figures look toward the opposing team's center.
    const totals=[[0,0,0],[0,0,0]];
    for(const u of this.units){const c=totals[u.team];c[0]+=u.x;c[1]+=u.z;c[2]++;}
    for(const u of this.units){const c=totals[1-u.team];const dx=c[2]?c[0]/c[2]-u.x:0,dz=c[2]?c[1]/c[2]-u.z:0;
      u.yaw=dx*dx+dz*dz>.001?Math.atan2(dx,dz):u.team===0?Math.PI:0;
    }
  }
  start() {
    if(this.phase!=='setup'||!this._life[0]||!this._life[1])return false;
    this.phase='battle'; this._input=defaultInput(); this._acc=0; this._index();
    for(const u of this.units) {
      const other=this._nearest(u,this._sides[1-u.team]); if(other)u.yaw=Math.atan2(other.x-u.x,other.z-u.z);
    }
    return true;
  }
  setPossessed(id) {
    if(id==null) {this.possessedId=null;this.playerFeedback=null;this._input=defaultInput();this._fireTap=this._skillTap=false; return true;}
    const u=this._byId.get(id); if(this.phase!=='battle'||!u?.alive)return false;
    this.possessedId=id;this.playerFeedback=null;this._input={...defaultInput(),yaw:u.yaw}; this._fireTap=this._skillTap=false; return true;
  }
  clearInput() {
    // Pause releases queued taps and held movement, but not possession nor
    // an animation already accepted by a simulation tick.
    const u=this._byId.get(this.possessedId);
    this._input={...defaultInput(),yaw:u?.yaw??this._input.yaw};
    this._fireTap=this._skillTap=false;
    return this;
  }
  setInput(input={}) {
    const old=this._input;
    let attack=Boolean(input.attack),ability=Boolean(input.ability);
    if(attack&&!old.attack)this._fireTap=true;
    if(ability&&!old.ability)this._skillTap=true;
    this._input={forward:clamp(finite(input.forward),-1,1),strafe:clamp(finite(input.strafe),-1,1),yaw:finite(input.yaw,old.yaw),attack,ability};
  }
  setOrder(team,x,z) {
    if(this.phase!=='battle'||!validTeam(team)||!Number.isFinite(x)||!Number.isFinite(z))return false;
    this._orders[team]={x:clamp(x,-44,44),z:clamp(z,-44,44),time:this.elapsed+5.5};
    this._effect('order',null,null,team,this._orders[team].x,this._orders[team].z);
    return true;
  }
  getSummary() {return {alive:[...this._life],cost:[...this._cost],modern:[...this._tech],winner:this.winner,elapsed:this.elapsed,teamDamage:[...this.teamDamage],teamHealing:[...this.teamHealing]};}
  step(dt) {
    if(this.phase!=='battle'||!Number.isFinite(dt)||dt<=0)return;
    this._acc+=Math.min(dt,.5);
    while(this._acc>=DT-1e-10&&this.phase==='battle') {this._acc=Math.max(0,this._acc-DT);this._tick();}
  }
  _index(){
    for(const b of this._grid)b.length=0;
    this._sides[0].length=this._sides[1].length=0;
    for(const u of this.units) if(u.alive){u._sx=u.x;u._sz=u.z;this._grid[key(u.x,u.z)].push(u);this._sides[u.team].push(u);}
  }
  _nearest(u,list) {
    let best=null,bestD=Infinity;
    for(const e of list)if(e.alive){const d=(u.x-e._sx)**2+(u.z-e._sz)**2;if(d<bestD){best=e;bestD=d;}}return best;
  }
  _near(x,z,r,team,fn) {
    const r2=r*r, xmin=cell(x-r),xmax=cell(x+r),zmin=cell(z-r),zmax=cell(z+r);
    for(let iz=zmin;iz<=zmax;iz++)for(let ix=xmin;ix<=xmax;ix++){
      for(const e of this._grid[ix+iz*GRID])if(e.alive&&(team===-1||e.team===team)){
        const dx=e._sx-x,dz=e._sz-z,d=dx*dx+dz*dz;if(d<=r2)fn(e,d,dx,dz);
      }
    }
  }
  _effect(kind,u,target,team=u?.team,x=target?.x??u?.x,z=target?.z??u?.z,details={}) {
    this.events.push({id:++this._event,time:this.elapsed,kind,sourceId:u?.id??null,targetId:target?.id??null,team,
      ax:u?.x??x,az:u?.z??z,x,z,type:u?.type??null,archetype:u?._type?.archetype??null,
      attackName:u?.attackName??null,skillName:u?.abilityName??null,...details});
  }
  _recordSource(map,target,source) {
    // Most targets receive one source per tick; allocate a set only for
    // actual multi-source receipts.
    const ids=map.get(target),id=source.id;
    if(ids===undefined){map.set(target,id);return;}
    if(typeof ids==='number'){
      if(ids!==id)map.set(target,new Set([ids,id]));
    }else ids.add(id);
  }
  _damage(u,t,n) {
    if(!t?.alive||t.team===u.team)return 0;
    const shield=t.ward>0?.65:1, curse=t.curse>0?1.12:1;
    const defense=u.damageType==='magic'?t.magicResist:t.armor; n=Math.max(0,n*(1-defense))*shield*curse;
    this._hurt.set(t,(this._hurt.get(t)||0)+n);
    if(n>0)this._recordSource(this._hurtSources,t,u);
    u._damage+=n;return n;
  }
  _restore(u,t,n) {
    if(!t?.alive||t.team!==u.team)return 0;
    const amount=Math.max(0,Math.min(t.maxHp-t.hp-(this._heal.get(t)||0),n));
    this._heal.set(t,(this._heal.get(t)||0)+n);if(n>0)this._recordSource(this._healSources,t,u);u._healing+=amount;return amount;
  }
  // Canonical HP events: one net change per target per fixed simulation tick.
  // An action event such as clash/skill is a visual receipt and its raw impact
  // may exceed remaining HP. Only these damage/heal events represent actual
  // final loss or gain, after every simultaneous effect and the HP clamp.
  _settleHP(u) {
    if(this._hurt.has(u))u.hitPulse=1;
    const before=u.hp,after=clamp(before+(this._heal.get(u)||0)-(this._hurt.get(u)||0),0,u.maxHp);
    u.hp=after;
    if(after===before)return;
    const hurt=after<before,amount=Math.abs(after-before),sourceTeam=hurt?1-u.team:u.team;
    const ids=(hurt?this._hurtSources:this._healSources).get(u);
    const sourceIds=typeof ids==='number'?[ids]:ids?[...ids]:[];
    const source=sourceIds.length===1?this._byId.get(sourceIds[0]):null;
    (hurt?this.teamDamage:this.teamHealing)[sourceTeam]+=amount;
    this._effect(hurt?'damage':'heal',source,u,sourceTeam,u.x,u.z,{
      amount,sourceTeam,targetTeam:u.team,sourceIds,hpBefore:before,hpAfter:after,
      y:u.y,height:u._type.height,labelY:u.y+u._type.height+.18,targetType:u.type
    });
  }
  _reach(u,e) {return u._type.range+e._type.radius*.7;}
  _aim(u) {
    // The same abstract selection circle is used in both tablet and desktop play.
    const sy=Math.sin(u.yaw),cy=Math.cos(u.yaw);let pick=null,lowest=Infinity,blocked=false,range=false,facing=false;
    for(const e of this._sides[1-u.team]){
      const dx=e._sx-u.x,dz=e._sz-u.z,d=dx*dx+dz*dz,l=Math.sqrt(d)||1,front=(sy*dx+cy*dz)/l;
      if(l>1.25&&front<(u._type.kind==='melee'?.05:.58))continue;
      facing=true;if(d>this._reach(u,e)**2){range=true;continue;}
      if(!this._boardReach(u,e)){blocked=true;continue;}
      const rank=l+(1-front)*7;
      if(rank<lowest){lowest=rank;pick=e;}
    }
    return {target:pick,reason:pick?null:blocked?'blocked':range?'range':facing?'empty':'aim'};
  }
  _feedback(u,action,status,message,fx=null,extra={}) {
    const item={seq:++this._feedbackSeq,time:this.elapsed,action,status,message,targetId:fx?.targetId??null,
      affected:0,actionId:fx?.seq??null,...extra};
    u.lastFeedback=item;u.actionFeedback=message;
    if(action==='attack')u.lastAttackFeedback=item;else u.lastSkillFeedback=item;
    if(this.possessedId===u.id)this.playerFeedback={id:item.seq,time:item.time,kind:action==='attack'?'basic':'skill',
      status:status==='cast'?'used':status==='no-injury'?'no_effect':status,text:message,sourceId:u.id,targetId:item.targetId,
      affected:item.affected,reason:item.reason,damage:item.damage??0,healing:item.healing??0,actionId:item.actionId};
  }
  _missText(reason) {
    return reason==='blocked'?'被地形挡住':reason==='range'?'超出行动距离':reason==='aim'?'前方没有可选目标':reason==='vanished'?'目标已离场':'没有可选目标';
  }
  _isSelfSkill(u) {
    return ['guard','blade','bell','prism','oracle','giant','mammoth'].includes(u._type.archetype);
  }
  _newFx(u,target,action,manual,reason) {
    const isSkill=action==='ability',archetype=u._type.archetype,self=isSkill&&this._isSelfSkill(u);
    const duration=isSkill?.72:(u._type.kind==='melee'?.50:.60);
    const windupTicks=isSkill?5:(u._type.kind==='melee'?6:7);
    const impactTime=this.elapsed+windupTicks*DT;
    const x=self?u.x:target?.x??clamp(u.x+Math.sin(u.yaw)*u._type.range,-LIMIT,LIMIT);
    const z=self?u.z:target?.z??clamp(u.z+Math.cos(u.yaw)*u._type.range,-LIMIT,LIMIT);
    const fx={seq:++this._actionSeq,kind:isSkill?'skill':'attack',archetype,sourceId:u.id,targetId:target?.id??null,
      x,z,startedAt:this.elapsed,duration,impactAt:windupTicks*DT/duration,impactTime,outcome:'windup',phase:0,
      manual,reason:reason??null,affected:0};
    if(isSkill){u.skillFx=fx;u._pendingSkill=fx;u.skillPulse=1;}
    else {u.attackFx=fx;u._pendingAttack=fx;u.attackPulse=1;u.attackTargetId=target?.id??null;}
    if(manual){
      this._effect('windup',u,target,u.team,x,z,{actionId:fx.seq,action,status:'windup'});
      this._feedback(u,action,'windup',(isSkill?u.abilityName:u.attackName)+' · 准备释放',fx);
    }
    return fx;
  }
  _updateAction(u) {
    for(const fx of [u.attackFx,u.skillFx])if(fx)fx.phase=clamp((this.elapsed-fx.startedAt)/fx.duration,0,1);
    const a=u.attackFx?.phase<1?u.attackFx:null,b=u.skillFx?.phase<1?u.skillFx:null;
    // Prefer the skill pose when basic and skill were started together.
    const active=a&&b?(a.startedAt>b.startedAt?a:b):(a||b);
    u.actionKind=active?.kind??null;u.actionId=active?.seq??null;u.actionPhase=active?.phase??1;u.actionImpact=active?.impactAt??0;
  }
  _attack(u,t,manual,reason=null,edge=false) {
    if(!u.alive)return false;
    if(u._cd>0||u._pendingAttack){
      if(manual&&edge)this._feedback(u,'attack','cooldown',u.attackName+' · '+Math.max(.1,u._cd).toFixed(1)+' 秒后就绪',null,{reason:'cooldown'});
      return false;
    }
    if(!manual&&(!t||dist2(u,t)>this._reach(u,t)**2||!this._boardReach(u,t)))return false;
    u._cd=t?u._type.cooldown:Math.min(.36,u._type.cooldown);
    this._newFx(u,t,'attack',manual,reason);return true;
  }
  _resolveAttack(u,fx) {
    const a=u._type,t=this._byId.get(fx.targetId);
    const eventBase={actionId:fx.seq,action:'attack'};
    if(!t?.alive||t.team===u.team) {
      fx.outcome='miss';fx.reason=fx.reason||(t?'vanished':'empty');
      u.lastAction=a.attackName+'未命中';u.attackTargetId=null;
      this._effect('swing',u,null,u.team,fx.x,fx.z,{...eventBase,status:'miss',reason:fx.reason,affected:0});
      if(fx.manual)this._feedback(u,'attack','miss',u.lastAction+'：'+this._missText(fx.reason),fx,{reason:fx.reason});
      return;
    }
    let healing=0,harm=0,count=1;
    if(a.archetype==='oracle'){
      let p=null,m=5;this._near(u.x,u.z,7.5,u.team,e=>{let missing=e.maxHp-e.hp;if(missing>m){m=missing;p=e;}});
      if(p){healing=this._restore(u,p,14);this._effect('mend',u,p,u.team,p.x,p.z,{...eventBase,status:'hit',affected:1,healing});}
    }
    let damage=a.damage;
    if(a.archetype==='hex')damage+=Math.min(25,t.maxHp*.05);
    if(u._charge>0){damage*=1.55;u._charge=0;}
    harm+=this._damage(u,t,damage);
    if(a.archetype==='frost')t.slow=Math.max(t.slow,2.2);
    if(a.archetype==='spark'||a.archetype==='giant'||a.archetype==='mammoth'){
      this._near(t.x,t.z,a.archetype==='giant'?3.5:2.4,t.team,e=>{if(e.id!==t.id&&count<5){harm+=this._damage(u,e,damage*.36);count++;}});
    }
    fx.outcome='hit';fx.affected=count;fx.x=t.x;fx.z=t.z;
    u.attackTargetId=t.id;u.lastAction=a.attackName+'命中';
    this._effect(a.kind==='melee'?'clash':(a.archetype==='spark'?'bloom':a.archetype==='frost'?'frost':a.archetype==='hex'?'hex':'arc'),
      u,t,u.team,t.x,t.z,{...eventBase,status:'hit',affected:count,damage:harm,healing});
    if(fx.manual)this._feedback(u,'attack','hit',a.attackName+'命中 '+t._type.name+(count>1?' · 波及 '+count+' 位':''),fx,
      {affected:count,damage:harm,healing});
  }
  _ability(u,target,manual,reason=null,edge=false){
    if(!u.alive)return false;
    const recovery=Math.max(u._skill,u._skillRetryUntil-this.elapsed,u._pendingSkill?u._pendingSkill.impactTime-this.elapsed:0);
    if(recovery>1e-7||u._pendingSkill){
      if(manual&&edge)this._feedback(u,'ability','cooldown',u.abilityName+(u._pendingSkill?' · 正在释放':' · '+Math.max(.1,recovery).toFixed(1)+' 秒后就绪'),null,{reason:'cooldown'});
      return false;
    }
    const a=u._type;
    if(!manual&&!target&&!this._isSelfSkill(u))return false;
    if(!manual&&a.archetype==='oracle'){
      let wounded=false;this._near(u.x,u.z,6.2,u.team,e=>{if(e.hp<e.maxHp-1)wounded=true;});
      if(!wounded)return false;
    }
    this._newFx(u,target,'ability',manual,reason);return true;
  }
  _resolveAbility(u,fx){
    const a=u._type, ally=u.team, enemy=1-ally,ar=a.archetype,self=this._isSelfSkill(u);
    let target=this._byId.get(fx.targetId);if(!target?.alive||target.team!==enemy)target=null;
    const affected=new Set();let damage=0,healing=0;
    const hit=(e,n)=>{damage+=this._damage(u,e,n);affected.add(e.id);};
    const heal=(e,n)=>{const result=this._restore(u,e,n);healing+=result;if(result>0)affected.add(e.id);return result;};
    const veil=(e,sec)=>{e.ward=Math.max(e.ward,sec);affected.add(e.id);};
    let x=self?u.x:target?.x??fx.x,z=self?u.z:target?.z??fx.z;
    switch(ar) {
      case 'guard':veil(u,3.8);break;
      case 'blade':u.haste=Math.max(2.8,u.haste);u._charge=2.8;affected.add(u.id);break;
      case 'bell':case 'prism':
        this._near(u.x,u.z,ar==='prism'?6.4:5.5,ally,e=>veil(e,ar==='prism'?4:2.6));break;
      case 'oracle':
        this._near(u.x,u.z,6.2,ally,e=>{if(e.hp<e.maxHp-1){const n=heal(e,27);if(n>0)this._effect('mend',u,e,u.team,e.x,e.z,{actionId:fx.seq,action:'ability',status:'cast',affected:1,healing:n});}});break;
      case 'hex':
        if(target){target.curse=Math.max(target.curse,4.5);hit(target,9+.035*target.maxHp);}break;
      case 'frost':case 'mammoth':case 'giant':case 'spark': {
        // A self-centered skill does not require aiming. Aimed patterns need a selected target.
        if(!self&&!target)break;
        let count=0;this._near(x,z,ar==='giant'?5.2:4.5,enemy,e=>{if(count++>=9)return;
          if(ar==='frost'||ar==='mammoth')e.slow=Math.max(e.slow,3.2);
          hit(e,a.damage*.89);});break;
      }
      default: {
        if(!target)break;
        hit(target,a.damage*.92);let count=0;
        this._near(target.x,target.z,4.8,enemy,e=>{if(e!==target&&count<2){
          const n=a.damage*.65;hit(e,n);
          this._effect('arc',u,e,u.team,e.x,e.z,{actionId:fx.seq,action:'ability',status:'hit',affected:1,ax:target.x,az:target.z});count++;
        }});
      }
    }
    const used=affected.size>0;
    if(used) {
      switch(a.rider) {
        case 'mend':heal(u,Math.max(8,a.maxHp*.065));break;
        case 'veil':veil(u,1.8);break;
        case 'haste':u.haste=Math.max(1.9,u.haste);affected.add(u.id);break;
        case 'slow':if(target){target.slow=Math.max(2.15,target.slow);affected.add(target.id);}break;
        case 'mark':if(target){target.curse=Math.max(2.85,target.curse);affected.add(target.id);}break;
      }
      // Clock starts at windup, matching the ordinary action cadence.
      u._skill=Math.max(0,a.abilityCooldown-(this.elapsed-fx.startedAt));
    } else {
      // Visible failed gesture, but no long ability recharge or punishment for lack of targets.
      u._skillRetryUntil=Math.max(u._skillRetryUntil,fx.startedAt+fx.duration);
    }
    const status=used?'cast':ar==='oracle'?'no-injury':'miss';
    fx.outcome=status;fx.affected=affected.size;fx.x=x;fx.z=z;
    const reason=status==='no-injury'?'no-injury':status==='miss'?(self?'empty':(fx.reason||'vanished')):null;
    u.lastAction=used?a.abilityName:ar==='oracle'?'附近没有伤员':a.abilityName+'未命中';
    this._effect('skill',u,self?null:target,u.team,x,z,{actionId:fx.seq,action:'ability',status,reason,affected:affected.size,damage,healing});
    if(fx.manual){
      const text=used?a.abilityName+'已释放 · '+(damage>0?'触及 ':healing>0?'治疗/辅助 ':'强化/守护 ')+affected.size+' 位':
        ar==='oracle'?'附近没有伤员 · 技能冷却未消耗':a.abilityName+'：'+(self?'范围内没有对手':this._missText(reason))+' · 冷却未消耗';
      this._feedback(u,'ability',status,text,fx,{reason,affected:affected.size,damage,healing});
    }
  }
  _resolvePending(u){
    // At the exact animation contact tick, resolve both accepted actions at most once.
    const sk=u._pendingSkill,at=u._pendingAttack;
    if(sk&&this.elapsed>=sk.impactTime-1e-9){u._pendingSkill=null;this._resolveAbility(u,sk);}
    if(at&&this.elapsed>=at.impactTime-1e-9){u._pendingAttack=null;this._resolveAttack(u,at);}
  }
  _tick(){
    this.elapsed=++this._time*DT;
    this._hurt.clear();this._heal.clear();this._hurtSources.clear();this._healSources.clear();this._index();
    for(const u of this.units) {
      if(!u.alive) continue;
      u.attackPulse=Math.max(0,u.attackPulse-DT*2.8);u.hitPulse=Math.max(0,u.hitPulse-DT*4);u.skillPulse=Math.max(0,u.skillPulse-DT*1.7);
      const tempo=this.fieldAt?clamp(finite(this.fieldAt(u.x,u.z),1),.55,1.5):1;
      u._cd=Math.max(0,u._cd-DT*tempo);u._skill=Math.max(0,u._skill-DT*tempo);u._charge=Math.max(0,u._charge-DT);
      u.ward=Math.max(0,u.ward-DT);u.slow=Math.max(0,u.slow-DT);u.curse=Math.max(0,u.curse-DT);u.haste=Math.max(0,u.haste-DT);
      this._resolvePending(u);
      u._retarget-=DT;
      if(!u._target?.alive||u._retarget<=0){
        u._target=this._nearest(u,this._sides[1-u.team]);u._retarget=.26+.19*u._salt;
      }
      const p=u.id===this.possessedId, t=u._target;
      let dx=0,dz=0,walk=0,pace=u._type.speed*(u.slow>0?.6:1)*(u.haste>0?1.5:1), heading=u.yaw;
      if(p){
        const inp=this._input;heading=inp.yaw;u.yaw=heading;
        const sy=Math.sin(heading),cy=Math.cos(heading);dx=sy*inp.forward-cy*inp.strafe;dz=cy*inp.forward+sy*inp.strafe;walk=Math.min(1,Math.hypot(dx,dz));
        if(inp.attack||inp.ability||this._fireTap||this._skillTap) {
          const aim=this._aim(u);
          if(inp.ability||this._skillTap)this._ability(u,aim.target,true,aim.reason,this._skillTap);
          if(inp.attack||this._fireTap)this._attack(u,aim.target,true,aim.reason,this._fireTap);
        }
      }else if(t){
        let tx=t._sx,tz=t._sz;
        const ord=this._orders[u.team],d=dist2(u,t),inReach=d<=this._reach(u,t)**2&&this._boardReach(u,t);
        if(inReach){
          // Abilities and normal actions share a visual beat but not a global timer.
          if(u._skill<1e-7&&u._cd<=.04&&!u._pendingSkill)this._ability(u,t,false);
          this._attack(u,t,false);
        }
        if(ord&&this.elapsed<ord.time&&((ord.x-u.x)**2+(ord.z-u.z)**2)>5){
          tx=ord.x;tz=ord.z;walk=1;
        }else if(!inReach)walk=1;
        if(walk&&this._hasBlocks){const dest=this._nudgePath(u,tx,tz);if(dest){tx=dest.x;tz=dest.z;}}
        dx=tx-u.x;dz=tz-u.z;
        if(dx*dx+dz*dz>.001)heading=Math.atan2(dx,dz);
        const dA=deltaAngle(u.yaw,heading);u.yaw+=clamp(dA,-DT*7.5,DT*7.5);
      }
      let len=Math.hypot(dx,dz);if(len>.0001){dx=dx/len*walk;dz=dz/len*walk;}
      else {dx=0;dz=0;}
      const mv=this.terrainModifier?clamp(finite(this.terrainModifier(u.x,u.z,u),1),.35,1.6):1;
      let slope=1;
      if(this._hasHills&&walk){const tileH=this._terrain[this._tile(u.x+dx*2,u.z+dz*2)],current=this._terrain[this._tile(u.x,u.z)];slope=1/(1+Math.max(0,tileH-current)*.38);}
      dx*=pace*mv*slope;dz*=pace*mv*slope;
      let px=0,pz=0;const rad=u._type.radius;
      // Soft spacing avoids overlapping figures. Opposite seats in exact overlap move in paired directions.
      this._near(u._sx,u._sz,rad+1.16,-1,(e,d,gx,gz)=>{
        if(e===u)return;const target=(rad+e._type.radius)*.86;
        if(d>=target*target)return;
        if(d<1e-8){const side=u.id<e.id?1:-1;const k=(Math.min(u.id,e.id)*.733+Math.max(u.id,e.id)*2.66)%TAU;px+=Math.cos(k)*side*target;pz+=Math.sin(k)*side*target;}
        else {const l=Math.sqrt(d),bias=(target-l)/l;px-=gx*bias;pz-=gz*bias;}
      });
      let mag=Math.hypot(px,pz);
      if(mag>.9){px*=.9/mag;pz*=.9/mag;}
      u._dx=dx+px*4;u._dz=dz+pz*4;
      u.moveSpeed=Math.hypot(dx,dz);
      u.attackReadyIn=Math.max(u._cd,u._pendingAttack?u._pendingAttack.impactTime-this.elapsed:0);u.attackReady=u.attackReadyIn<.001&&!u._pendingAttack;
      u.skillReadyIn=Math.max(u._skill,u._skillRetryUntil-this.elapsed,u._pendingSkill?u._pendingSkill.impactTime-this.elapsed:0,0);u.abilityReady=u.skillReadyIn<.001&&!u._pendingSkill;
      this._updateAction(u);
    }
    this._fireTap=this._skillTap=false;
    for(const u of this.units){
      if(!u.alive)continue;
      const nx=clamp(u.x+u._dx*DT,-LIMIT+u._type.radius,LIMIT-u._type.radius),nz=clamp(u.z+u._dz*DT,-LIMIT+u._type.radius,LIMIT-u._type.radius);
      if(!this._hasBlocks||!this.isObstacle(nx,nz)){u.x=nx;u.z=nz;}
      else if(!this.isObstacle(nx,u.z))u.x=nx;
      else if(!this.isObstacle(u.x,nz))u.z=nz;
      u.y=finite(this.terrainHeight(u.x,u.z));
      this._settleHP(u);
      if(u.hp<=0){u.alive=false;u.moveSpeed=0;u.attackPulse=0;this._life[u.team]--;this._effect('out',u);if(this.possessedId===u.id)this.setPossessed(null);}
    }
    if(this.events.length>EVENT_HISTORY_LIMIT)this.events.splice(0,this.events.length-EVENT_HISTORY_LIMIT);
    if(!this._life[0]||!this._life[1]||this.elapsed>=240){
      this.phase='over';
      if(!this._life[0]&&!this._life[1])this.winner='draw';
      else if(!this._life[0])this.winner=1;else if(!this._life[1])this.winner=0;
      else this.winner='draw';
      this.setPossessed(null);
    }
  }
}
