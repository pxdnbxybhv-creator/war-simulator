import { UNIT_TYPES } from './units.js';

// Fieldbook: original emblems, paper-cut silhouettes & pointer-event islands.
// Renders once; updating e.g. the clock does not recreate controls or lose focus.
const ERAS = [
  ['classic','旌旗','冷兵器与古兽','✣'], ['powder','焰火','焰火与雾鼓','✷'],
  ['magic','秘术','魔法与咒印','✧'], ['modern','异械','稀有 · 每方至多五名','◇']
];
const MAPS = {plain:'平原',hill:'丘陵',town:'小镇',river:'河谷'};
const TYPES = new Map(UNIT_TYPES.map(u => [u.id, u]));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const svg = (path, view='0 0 32 32', cls='') => '<svg class="w-ico '+cls+'" viewBox="'+view+'" aria-hidden="true" focusable="false">'+path+'</svg>';
const line = d => '<path d="'+d+'" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
const shape = d => '<path d="'+d+'" fill="currentColor"/>';
const icons = {
  flag: svg(line('M7 27V5m1 1c7-6 10 6 19-1v14c-9 6-13-6-19 0')),
  drum: svg(line('M5 11c3-4 19-4 22 0m-22 0c1 5 20 5 22 0v11c-4 5-18 5-22 0zm2 4 4 8 4-7 4 8 5-9M11 7l-5-5m12 5 8-5')),
  map: svg(line('M3 7l9-3 9 3 8-3v21l-8 3-9-3-9 3zm9-3v21m9-18v21')),
  book: svg(line('M5 4h21v24H5zm5 0v24m6-17h6m-6 5h6')),
  compass: svg(shape('M16 1 20 12 29 16 20 20 16 31 12 20 3 16 12 12z')+'<path d="m16 6 0 10-4 4 4-1v7l3-10 6 0-6-3z" fill="var(--w-paper,#efdfb7)"/>'),
  left: svg(line('m20 7-9 9 9 9')),right:svg(line('m12 7 9 9-9 9')),fold:svg(line('m8 19 8-8 8 8')),
  coins: svg(line('M4 11 15 5l12 6-12 7zm0 5 11 7 12-7m-23 6 11 6 12-6')),
  note:svg(line('M5 4h21v21H9l-4 3zm5 7h11m-11 5h8')),
  undo:svg(line('M10 7 4 13l6 6m-5-6h11c12 0 12 14 0 14h-2')),
  clear:svg(line('m6 19 12-14 9 8-11 14h-3zm4-5 10 9m-6 4h13')),
  play:svg(shape('M9 5v23l19-12z')),pause:svg(shape('M7 6h6v21H7zm12 0h6v21h-6z')),
  eye:svg(line('M2 16q14-17 28 0-14 17-28 0z')+'<circle cx="16" cy="16" r="4" fill="currentColor"/>'),
  exit:svg(line('M14 6H5v20h9m-4-10h18m-7-7 7 7-7 7')),
  person:svg('<circle cx="16" cy="7" r="4" fill="currentColor"/>'+line('M6 28v-6c0-8 20-8 20 0v6')),
  x:svg(line('m8 8 16 16M24 8 8 24')),
  scroll:svg(line('M7 6c0-4 6-4 6 0H7zm0 0v17c0 6 17 6 17 1V9H13m1 7h6m-6 4h6')),
  lens:svg(line('M4 17C10 9 22 9 28 17 20 25 12 25 4 17z')+'<circle cx="16" cy="17" r="3.5" fill="currentColor"/>'),
};
// Original tiny woodcut insignia; filled silhouettes stay readable at 36 px.
const silhouettes = {
 guard:shape('M15 8 29 13v10q-2 11-14 17Q4 34 2 25V13z')+line('m7 17 8-4 8 4m-8-4v19')+shape('m30 10 6-8 2 10-3 2-2 23-3-1 2-23z'),
 blade:shape('m6 34 6-9c7-11 13-15 24-22-3 11-8 19-21 28l-5 1-2 6z')+line('m7 23 12 11M4 37l6-6'),
 bow:line('M9 4q33 15 0 32l8-16zM3 20h32m-5-3 5 3-5 3'),
 giant:shape('m1 27 4-12 8-3 2-6 9-2 4 8 9 5 3 13-7 1-5-7 2 13-8 1-3-8-3 8-8-1 2-14-4 6z')+'<path d="m15 15 5 1m4-2 3-1m-14 7 8 6 6-6" fill="none" stroke="var(--w-icon-mark)" stroke-width="1.7"/>',
 mammoth:shape('M2 18q0-9 8-9 5-5 14-3l7 4 6 3q4 2 3 8l-2 7-3 4-5-1-1-4 3 1 2-6-4-3-4 4-1 11h-5l-1-10h-3l-3 10H8L7 22l-2 4-3-1z')+line('M31 19q-2 13-10 6m13-3q-1 15-12 11'),
 spark:shape('m8 32 5-17 7 5-7 16zM29 0l2 8 7-4-4 8 6 3-9 1 1 8-6-6-5 4 2-8-6-4 9-1z')+line('m5 29 11 5m-5-20 6-5m4 18 4 2'),
 bell:shape('M3 15q15-7 29 0v14q-12 9-29 0z')+'<path d="m6 17 5 11 5-12 5 12 7-11" fill="none" stroke="var(--w-icon-mark)" stroke-width="1.5"/>'+line('M7 3l8 9m10-1 8-8'),
 frost:line('M20 2v36M4 11l32 18M4 29l32-18m-21-5 5 5 5-5m-10 28 5-5 5 5M6 17l7-2-1-6M28 31l-1-6 7-2M7 23l6 2-1 6m16-22-1 6 7 2'),
 hex:shape('M31 5a17 17 0 1 0 4 23C16 33 9 14 31 5z')+shape('m28 10 1.5 4.5L34 16l-4.5 1.5L28 22l-1.5-4.5L22 16l4.5-1.5z'),
 oracle:line('M13 12c1-12 12-12 13 0m-17 2 5-4h11l5 4-2 16-7 5-10-4zM8 15h23M14 32h12')+shape('m20 15 2 5 4 2-4 2-2 5-2-5-4-2 4-2z'),
 pulse:shape('m25 1-4 14 12-3-19 27 4-16-11 3z')+line('M7 9 3 16l2 5M34 22l3-7-2-5'),
 prism:line('M19 2 34 11l4 14-18 12L3 25l2-15zM19 2l-8 16 9 19 9-18zm-14 8 6 8 18 1 5-8M3 25l8-7m18 1 9 6'),
};
const unitIcon = t => svg(silhouettes[t.id]||silhouettes[t.archetype]||silhouettes[{classic:'guard',powder:'bell',magic:'hex',modern:'prism'}[t.era]]||silhouettes.guard,'0 0 40 40','w-unit-art');
const button = (key,label,icon='',cls='',extra='') => '<button type="button" data-act="'+key+'" class="w-btn '+cls+'" '+extra+'>'+icon+'<span>'+label+'</span></button>';
const pad = n => String(n).padStart(2,'0');
const teamName = i => i===1?'朱旗':'青旗';
const role = k => ({melee:'近战',ranged:'远程',support:'援护'})[k]||'特遣';
const num = v => Number.isFinite(Number(v)) ? Number(v):0;

export function createUI(root, handlers={}) {
  const last = new Map(), by = sel => root.querySelector(sel);
  let state={}, era=null, folded=false, help=false, previousPhase='', previousMode='', toastTimer=0;
  root.classList.add('w-ui');
  const bind = (key, fn, value) => { if(last.has(key)&&Object.is(last.get(key),value))return; last.set(key,value); fn(value); };
  const txt=(el,key,v)=>bind(key,x=>{el.textContent=x;},v);
  const press=(el,v)=>{const n=String(!!v);if(el.getAttribute('aria-pressed')!==n)el.setAttribute('aria-pressed',n);};
  root.innerHTML=`
    <header class="w-mast">
      <div class="w-brand"><i class="w-mark">${icons.compass}</i><span class="w-logo">战局</span><span class="w-label">FIELD<br>CHRONICLES</span></div>
      <nav class="w-modes" aria-label="玩法">${button('mode','闯关',icons.map,'','data-value="campaign"')}${button('mode','沙盒',icons.compass,'','data-value="sandbox"')}</nav>
    </header>
    <aside class="w-operation" aria-label="关卡简报">
      <div class="w-op-head"><span class="w-kicker">FIELD NOTES</span><i></i><button class="w-glass" type="button" data-act="brief" aria-label="展开或收起关卡说明">${icons.fold}</button></div>
      <div class="w-op-title"><span class="w-op-idx"></span><h1></h1></div>
      <div class="w-brief-body"><p class="w-op-text"></p><label class="w-map-pick"><span>舆图</span><select data-act="map" aria-label="选择沙盒地形"><option value="plain">平原</option><option value="hill">丘陵</option><option value="town">小镇</option><option value="river">河谷</option></select></label><span class="w-map-lock"></span><div class="w-levels"><button type="button" data-act="prev" aria-label="上一关">${icons.left}</button><span></span><button type="button" data-act="next" aria-label="下一关">${icons.right}</button></div></div>
    </aside>
    <div class="w-topright"><div class="w-budget"><i>${icons.coins}</i><div><small>可用军势</small><strong></strong></div></div><button type="button" class="w-help-btn" data-act="help" aria-label="操作手记">${icons.book}</button></div>
    <div class="w-score" aria-label="战局"><span class="w-blue"><i>青</i><b>0</b></span><time>00:00</time><span class="w-red"><b>0</b><i>朱</i></span></div>
    <div class="w-embody"><i>${icons.person}</i><div><small>身临其境</small><b></b></div><div class="w-vitals"><div class="w-health" role="meter" aria-label="当前生命"><i aria-hidden="true"><em></em></i><span></span></div><span class="w-power"></span></div>${button('exitPossess','回到沙盘',icons.exit,'w-exit')}</div>
    <section class="w-setup" aria-label="布阵手记">
      <div class="w-satchel"><div class="w-tray-head">
        <span class="w-kicker">MUSTER <em>/</em> 部署</span><div class="w-team-pick" aria-label="布置哪一方">${button('team','青旗','','w-team0','data-value="0"')}${button('team','朱旗','','w-team1','data-value="1"')}</div>
        <nav class="w-eras" aria-label="兵种体系">${ERAS.map(([v,n,t])=>button('era',n,'','w-e-'+v,'data-value="'+v+'" title="'+t+'"')).join('')}</nav>
        <button type="button" data-act="fold" class="w-glass w-fold" aria-label="收起或展开兵册">${icons.fold}</button>
      </div>
      <div class="w-roll"><button type="button" data-act="rosterL" aria-label="查看之前的兵种">‹</button><div class="w-roster" aria-label="选择兵种"></div><button type="button" data-act="rosterR" aria-label="查看更多兵种">›</button></div>
      <div class="w-caption"><i class="w-dot"></i><b></b><span></span><small class="w-stats"></small></div></div>
      <div class="w-seal-wrap">${button('start','开战',icons.drum,'w-seal')}<span>COMMENCE</span></div>
    </section>
    <div class="w-actions" aria-label="沙盘操作">${button('remove','撤下',icons.clear)}${button('clear','清阵',icons.clear)}${button('reset','重布',icons.undo)}${button('pause','暂停',icons.pause)}${button('speed','1×','','w-rate')}${button('order','号令',icons.flag)}${button('possess','附身',icons.person,'w-posbtn')}</div>
    <div class="w-result" hidden><div class="w-result-paper"><div class="w-kicker">AFTER ACTION &nbsp; / &nbsp; 战地纪要</div><div class="w-victory-mark">${icons.flag}</div><h2></h2><p></p><div>${button('reset','再布一局',icons.undo,'w-result-reset')}${button('advance','下一战',icons.right,'w-result-advance')}</div></div></div>
    <div class="w-help-layer" hidden><section class="w-handbook" role="dialog" aria-modal="true" aria-label="操作手记">
      <div class="w-help-heading"><span class="w-kicker">COMMANDER'S FIELD GUIDE</span><button type="button" class="w-glass" data-act="help" aria-label="合上手记">${icons.x}</button></div>
      <h2>行阵手记</h2><dl><dt>一 · 布阵</dt><dd>选兵种，再轻点地面放置。闯关按军势配队；沙盒可以换旗，布置两边。</dd>
      <dt>二 · 观战</dt><dd>拖动看战局，捏合或滚轮拉近。开战后轻点队员，便能亲自上场。</dd>
      <dt>三 · 附身</dt><dd>触屏：左手移动、右手转身；点动作或特技。电脑：WASD 移动，右键拖动转身，左键或空格行动，E 发动特技，V 或 Esc 返回。</dd></dl>
      <small>两个时代之间，不存在必胜的一方。</small></section></div>
    <div class="w-toast" role="status" aria-live="polite" aria-atomic="true"></div>`;
  const el={
    modes:by('.w-modes'),op:by('.w-operation'),idx:by('.w-op-idx'),title:by('h1'),opText:by('.w-op-text'),levels:by('.w-levels'),levelN:by('.w-levels span'),prev:by('[data-act="prev"]'),next:by('[data-act="next"]'),
    mapPick:by('.w-map-pick'),mapSelect:by('.w-map-pick select'),mapLock:by('.w-map-lock'),budget:by('.w-budget'),cash:by('.w-budget strong'),budgetLabel:by('.w-budget small'),score:by('.w-score'),blue:by('.w-blue b'),red:by('.w-red b'),time:by('.w-score time'),setup:by('.w-setup'),
    poss:by('.w-embody'),possName:by('.w-embody b'),health:by('.w-health'),healthFill:by('.w-health em'),healthText:by('.w-health span'),power:by('.w-power'),roster:by('.w-roster'),caption:by('.w-caption b'),desc:by('.w-caption span'),stats:by('.w-stats'),teamPick:by('.w-team-pick'),eraBtns:[...root.querySelectorAll('[data-act="era"]')],
    actions:by('.w-actions'),result:by('.w-result'),resultTitle:by('.w-result h2'),resultText:by('.w-result p'),advance:by('[data-act="advance"]'),help:by('.w-help-layer'),toast:by('.w-toast'),
  };
  const actions=Object.fromEntries([...el.actions.querySelectorAll('[data-act]')].map(b=>[b.dataset.act,b]));
  function filterRoster() {
    for(const b of el.eraBtns) press(b,b.dataset.value===era);
    for(const b of el.roster.children) b.hidden=b.dataset.era!==era;el.roster.scrollLeft=0;
  }
  const unitBtns = new Map();
  el.roster.innerHTML=UNIT_TYPES.map(t=>`<button type="button" data-act="unit" data-value="${esc(t.id)}" data-era="${esc(t.era)}" class="w-unit w-e-${esc(t.era)}" aria-label="${esc(t.name)}，${num(t.cost)} 军势" title="${esc(t.description)}"><i>${unitIcon(t)}</i><span><b>${esc(t.name)}</b><small>${role(t.kind)} <em>·</em> ${num(t.cost)}</small></span></button>`).join('');
  for(const b of el.roster.children)unitBtns.set(b.dataset.value,b);
  function notify(text){clearTimeout(toastTimer);el.toast.textContent=text;el.toast.classList.add('show');toastTimer=setTimeout(()=>el.toast.classList.remove('show'),2600);}
  function setHelp(v){help=v;root.classList.toggle('w-guide-open',v);el.help.hidden=!v;if(v)el.help.querySelector('button').focus({preventScroll:true});else by('.w-help-btn')?.focus({preventScroll:true});}
  function update(s){
    state=s||{};
    const {phase='setup',mode='campaign',levelIndex=0,levels=[],selectedType,selectedUnit=null,possessed=null,orderMode=false,summary={}}=state;
    const isSandbox=mode==='sandbox',setup=phase==='setup',over=phase==='over',ob=phase==='battle',inBody=possessed!==null&&possessed!==undefined&&possessed!==false;
    const bodyHp=inBody?Math.ceil(num(possessed.hp)):0, bodyHpMax=inBody?Math.max(1,num(possessed.maxHp)):1, skillSeconds=inBody?Math.ceil(Math.max(0,num(possessed.skillReadyIn)-.001)):0;
    const sig=[bodyHp,bodyHpMax,skillSeconds,phase,mode,levelIndex,levels.length,levels[levelIndex]?.name,state.budget,state.mapId,state.team,state.paused,state.speed,orderMode,typeof selectedType==='object'?selectedType?.id:selectedType,typeof selectedUnit==='object'?selectedUnit?.id:selectedUnit,typeof possessed==='object'?possessed?.id:possessed,summary.alive?.[0],summary.alive?.[1],summary.cost?.[0],summary.cost?.[1],Math.floor(num(summary.elapsed)),summary.winner].join('|'); if(last.get('snapshot')===sig)return;last.set('snapshot',sig);
    const team=isSandbox?num(state.team):0,u=typeof selectedType==='object'?selectedType:TYPES.get(selectedType),lvl=levels[levelIndex]||{},t=typeof selectedUnit==='object'?selectedUnit:null;
    const cost=num(summary.cost?.[team]), isBudget=Number.isFinite(state.budget)&&!isSandbox, money=isBudget?state.budget-cost:Infinity;
    if(previousPhase!==phase||previousMode!==mode){folded=false;el.setup.classList.remove('w-folded');el.op.classList.remove('w-op-folded');previousPhase=phase;previousMode=mode;}
    bind('phase',x=>root.dataset.phase=x,phase);bind('inbody',x=>root.classList.toggle('w-in-body',x),inBody);
    el.setup.hidden=!setup; el.op.hidden=!setup;el.modes.hidden=!setup;el.budget.hidden=!setup;el.score.hidden=!ob||inBody;el.poss.hidden=!inBody||over;
    for(const b of el.modes.children)press(b,b.dataset.value===(isSandbox?'sandbox':'campaign'));
    el.mapPick.hidden=!isSandbox;el.mapLock.hidden=isSandbox;const mapId=state.mapId||lvl.map||lvl.mapId||'plain';if(el.mapSelect.value!==mapId&&MAPS[mapId])el.mapSelect.value=mapId;txt(el.mapLock,'map-lock',(MAPS[mapId]||'平原')+(lvl.mapNote?' · '+lvl.mapNote:''));
    txt(el.idx,'idx',isSandbox?'∞':pad(levelIndex+1));txt(el.title,'level-title',isSandbox?'自由沙盘':lvl.name||'初阵');
    txt(el.opText,'level-desc',isSandbox?'两面旌旗，同一张桌。任选一方，落子成阵。':lvl.description||'在给定军势内，选兵、布阵，然后开战。');
    el.levels.hidden=isSandbox||levels.length<2;el.prev.disabled=levelIndex<=0;el.next.disabled=levelIndex+1>=levels.length;txt(el.levelN,'level-n',pad(levelIndex+1)+' / '+pad(levels.length));
    txt(el.cash,'cash',isBudget?Math.max(0,money).toLocaleString('zh-CN'):'∞');
    txt(el.budgetLabel,'budget-label',isSandbox?'无上限 · 军势':'剩余军势');el.teamPick.hidden=!isSandbox;
    for(const b of el.teamPick.children)press(b,Number(b.dataset.value)===team);
    const uid=u?.id||selectedType; if(era===null||last.get('selected-unit')!==uid){era=u?.era||era||'classic';last.set('selected-unit',uid);filterRoster();}
    for(const [id,b] of unitBtns){press(b,id===uid);const type=TYPES.get(id); const pricey=isBudget&&type.cost>money; if(b.classList.contains('w-too-costly')!==pricey)b.classList.toggle('w-too-costly',pricey);}
    txt(el.caption,'sel-caption',u?.name?u.name+' · '+(u.abilityName||role(u.kind)):'点选兵种');
    txt(el.desc,'sel-desc',u?.description||'选兵后，在地图空地上轻点布置。');
    txt(el.stats,'stats',u?'生命 '+num(u.maxHp)+' · 甲 '+Math.round(num(u.armor)*100)+'% · 魔抗 '+Math.round(num(u.magicResist)*100)+'% · '+(u.damageType==='magic'?'术法':'物理'):'');
    txt(el.blue,'blue',num(summary.alive?.[0]));txt(el.red,'red',num(summary.alive?.[1]));
    const sec=Math.max(0,Math.floor(num(summary.elapsed)));txt(el.time,'clock',pad(Math.floor(sec/60))+':'+pad(sec%60));
    const p=typeof possessed==='object'?possessed:null,pType=p&&TYPES.get(p.type);txt(el.possName,'poss-name',pType?.name||'已附身');
    if(p){txt(el.healthText,'body-hp-text',bodyHp+' / '+bodyHpMax);bind('body-max',v=>el.health.setAttribute('aria-valuemax',v),bodyHpMax);bind('body-hp',v=>el.health.setAttribute('aria-valuenow',v),bodyHp);bind('body-fill',v=>{el.healthFill.style.transform='scaleX('+v+')';el.health.classList.toggle('critical',v<.3);},Math.min(1,Math.max(0,bodyHp/bodyHpMax)));txt(el.power,'body-skill',(p.abilityName||pType?.abilityName||'特技')+' · '+(skillSeconds?skillSeconds+' 秒':'就绪'));bind('body-skill-ready',v=>el.power.classList.toggle('ready',v),!skillSeconds);}
    el.actions.hidden=inBody||over;actions.clear.hidden=!setup;actions.remove.hidden=!setup||!t||(!isSandbox&&t.team!==0);actions.reset.hidden=over;actions.pause.hidden=!ob;actions.speed.hidden=!ob;actions.order.hidden=!ob;actions.possess.hidden=!ob||selectedUnit==null;
    txt(actions.pause.querySelector('span'),'pause-name',state.paused?'继续':'暂停');
    bind('pause-ic',v=>actions.pause.querySelector('svg').outerHTML=v?icons.play:icons.pause,!!state.paused);
    txt(actions.speed.querySelector('span'),'speed',String(state.speed||1)+'×');
    txt(actions.order.querySelector('span'),'order-label',orderMode?'点地面':'号令');press(actions.order,orderMode);
    txt(actions.possess.querySelector('span'),'poss-act',t&&TYPES.has(t.type)?'附身 · '+TYPES.get(t.type).name:'附身');
    el.result.hidden=!over;
    if(over){const winner=summary.winner;txt(el.resultTitle,'winner',winner==='draw'||winner==null?'势均力敌':isSandbox?(teamName(winner)+'获胜'):(winner===0?'此役告捷':'此役未捷'));txt(el.resultText,'winner-desc',el.time.textContent+'　·　青旗余 '+num(summary.alive?.[0])+'　/　朱旗余 '+num(summary.alive?.[1]));el.advance.hidden=isSandbox||levelIndex+1>=levels.length||winner!==0;}
  }
  function onClick(ev){const b=ev.target.closest?.('button[data-act]');if(!b||!root.contains(b))return;ev.stopPropagation();const k=b.dataset.act,v=b.dataset.value;
    if(k==='rosterL'||k==='rosterR'){el.roster.scrollBy({left:(k==='rosterL'?-1:1)*Math.max(130,el.roster.clientWidth*.72),behavior:'smooth'});return;}
    if(k==='era'){era=v;filterRoster();return;}
    if(k==='fold'){folded=!folded;el.setup.classList.toggle('w-folded',folded);return;}
    if(k==='brief'){el.op.classList.toggle('w-op-folded');return;}
    if(k==='help'){setHelp(!help);return;}
    if(k==='prev'||k==='next'||k==='advance'){const offset=k==='prev'?-1:1, next=Math.max(0,Math.min((state.levels?.length||1)-1,(state.levelIndex||0)+offset));handlers.level?.(next);return;}
    if(k==='unit'){if(b.classList.contains('w-too-costly')){notify('军势不足，换一枚兵签试试。');return;}handlers.unit?.(v);return;}
    if(k==='mode'){if((state.mode==='sandbox')!==(v==='sandbox'))handlers.mode?.(v);return;}
    if(k==='team'){handlers.team?.(Number(v));return;}
    if(k==='speed'){const rates=[.5,1,2];handlers.speed?.(rates[(rates.indexOf(Number(state.speed)||1)+1)%rates.length]);return;}
    handlers[k]?.();
  }
  function onKey(ev){if(help&&ev.key==='Escape'){ev.stopImmediatePropagation();ev.preventDefault();setHelp(false);}}
  function onChange(ev){if(ev.target===el.mapSelect&&state.mode==='sandbox')handlers.map?.(el.mapSelect.value);}
  root.addEventListener('change',onChange);root.addEventListener('click',onClick);window.addEventListener('keydown',onKey,true);
  return {update,notify,dispose(){clearTimeout(toastTimer);root.removeEventListener('change',onChange);root.removeEventListener('click',onClick);window.removeEventListener('keydown',onKey,true);root.replaceChildren();}};
}
