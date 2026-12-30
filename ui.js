import { UNIT_TYPES } from './units.js';

// Contemporary arcade interface. Original symbols; only interactive UI consumes pointer events.
// Renders once; updating e.g. the clock does not recreate controls or lose focus.
const ERAS = [
 ['classic','冷兵器','冷兵器和大型生物'], ['powder','火药','虚构火花和机械单位'],
 ['magic','魔法','施法和辅助'], ['modern','科技','稀有：每队最多五名']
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
  settings:svg(line('M13 3h6l1 4 3 2 4-1 3 5-3 3v3l3 3-3 5-4-1-3 2-1 4h-6l-1-4-3-2-4 1-3-5 3-3v-3l-3-3 3-5 4 1 3-2z')+'<circle cx="16" cy="17" r="4" fill="none" stroke="currentColor" stroke-width="2"/>'),
  sound:svg(shape('M3 12h5l8-7v22l-8-7H3z')+line('M21 10q6 6 0 12m4-16q9 10 0 20')), 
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
const portraitMarkup=t=>`<span class="unit-portrait" data-portrait="${esc(t.id)}" aria-hidden="true">${unitIcon(t)}</span>`;
const button = (key,label,icon='',cls='',extra='') => '<button type="button" data-act="'+key+'" class="w-btn '+cls+'" '+extra+'>'+icon+'<span>'+label+'</span></button>';
const pad = n => String(n).padStart(2,'0');
const teamName = i => i===1?'红队':'蓝队';
const role = k => ({melee:'近战',ranged:'远程',support:'辅助'})[k]||'特殊';
const tierOf=t=> Math.min(5,Math.max(1,Number(t?.tier)||1));
const tierLabel=t=>(t?.tierName||['基础','进阶','精锐','英雄','传奇'][tierOf(t)-1]);
const rankArt=t=>`<em class="w-rank" aria-hidden="true"><span>T${tierOf(t)}</span>${Array.from({length:5},(_,i)=>`<i class="${i<tierOf(t)?'lit':''}"></i>`).join('')}</em>`;
const num = v => Number.isFinite(Number(v)) ? Number(v):0;

export function createUI(root, handlers={}) {
  const last = new Map(), by = sel => root.querySelector(sel);
  const activePresses = new Map(), panelAnimations = new WeakMap(), buttonAnimations=new WeakMap();
  const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  let state={}, era=null, folded=false, help=false, previousPhase='', previousMode='', toastTimer=0, detailsOpen=false, detailPhase='setup', settings=false, settingsCloseTimer=0;
  root.classList.add('w-ui');
  const bind = (key, fn, value) => { if(last.has(key)&&Object.is(last.get(key),value))return; last.set(key,value); fn(value); };
  const txt=(el,key,v)=>bind(key,x=>{el.textContent=x;},v);
  const press=(el,v)=>{const n=String(!!v);if(el.getAttribute('aria-pressed')!==n)el.setAttribute('aria-pressed',n);};
  root.innerHTML=`
    <header class="w-mast">
      <div class="w-brand"><i class="w-mark" aria-hidden="true"><svg viewBox="0 0 40 40"><path d="M6 9H26L37 20 27 30H7L17 20Z" fill="#ff8669"/><path d="M2 9H20L9 20 20 31H2L13 20Z" fill="#62d6ff"/><path d="M11 15 18 20 11 25 18 25 24 20 18 15Z" fill="#fff2d9"/></svg></i><span class="w-logo">战局</span></div>
      <nav class="w-modes" aria-label="玩法">${button('mode','闯关',icons.map,'','data-value="campaign"')}${button('mode','沙盒',icons.compass,'','data-value="sandbox"')}</nav>
    </header>
    <aside class="w-operation" aria-label="关卡简报">
      <div class="w-op-head"><span class="w-kicker">CHALLENGE</span><i></i><button class="w-glass" type="button" data-act="brief" aria-label="展开或收起关卡说明">${icons.fold}</button></div>
      <div class="w-op-title"><span class="w-op-idx"></span><h1></h1></div>
      <div class="w-brief-body"><p class="w-op-text"></p><label class="w-map-pick"><span>地图</span><select data-act="map" aria-label="选择沙盒地形"><option value="plain">平原</option><option value="hill">丘陵</option><option value="town">小镇</option><option value="river">河谷</option></select></label><span class="w-map-lock"></span><div class="w-levels"><button type="button" data-act="prev" aria-label="上一关">${icons.left}</button><span></span><button type="button" data-act="next" aria-label="下一关">${icons.right}</button></div><div class="w-legend" aria-label="队伍标记及兵种颜色"><div><span>队伍标记</span><i class="w-legend-blue"></i>蓝队<i class="w-legend-red"></i>红队</div><div><i class="w-legend-era" data-era="classic"></i>冷兵器<i class="w-legend-era" data-era="powder"></i>火药<i class="w-legend-era" data-era="magic"></i>魔法<i class="w-legend-era" data-era="modern"></i>科技</div></div></div>
    </aside>
    <div class="w-topright"><div class="w-budget"><i>${icons.coins}</i><div><small>可用预算</small><strong></strong></div></div><button type="button" class="w-audio-btn" data-act="audio" aria-label="音效开关" aria-pressed="true">${icons.sound}</button><button type="button" class="w-settings-btn" data-act="settings" aria-label="显示设置" aria-expanded="false">${icons.settings}</button><button type="button" class="w-help-btn" data-act="help" aria-label="操作指南">${icons.book}</button></div>
    <div class="w-score" aria-label="战局"><span class="w-blue"><i>蓝</i><b>0</b></span><time>00:00</time><span class="w-red"><b>0</b><i>红</i></span><div class="w-damage-total" hidden><b>0</b><span>累计伤害</span><b>0</b></div></div>
    <div class="w-embody"><i>${icons.person}</i><div><small>第一人称</small><b></b></div><div class="w-vitals"><div class="w-health" role="meter" aria-valuemin="0" aria-label="当前生命"><i aria-hidden="true"><em></em></i><span></span></div><span class="w-readyline"><span class="w-attack-ready"></span><span class="w-power"></span></span></div>${button('details','技能',icons.note,'w-pos-info')}${button('exitPossess','返回观战',icons.exit,'w-exit')}</div>
    <section class="w-setup" aria-label="部署单位">
      <div class="w-satchel"><div class="w-tray-head">
        <span class="w-kicker">部署单位</span><div class="w-team-pick" aria-label="布置哪一方">${button('team','蓝队','','w-team0','data-value="0"')}${button('team','红队','','w-team1','data-value="1"')}</div>
        <nav class="w-eras" aria-label="兵种体系">${ERAS.map(([v,n,t])=>button('era',n,'','w-e-'+v,'data-value="'+v+'" title="'+t+'"')).join('')}</nav>
        <button type="button" data-act="fold" class="w-glass w-fold" aria-label="收起或展开单位栏">${icons.fold}</button>
      </div>
      <div class="w-roll"><button type="button" data-act="rosterL" aria-label="查看之前的兵种">‹</button><div class="w-roster" aria-label="选择兵种"></div><button type="button" data-act="rosterR" aria-label="查看更多兵种">›</button></div>
      <div class="w-caption"><i class="w-dot"></i><b></b><span></span><small class="w-stats"></small>${button('details','技能详情',icons.note,'w-info')}</div></div>
      <div class="w-seal-wrap">${button('start','开战',icons.play,'w-seal')}</div>
    </section>
    <div class="w-actions" aria-label="沙盘操作">${button('remove','移除',icons.clear)}${button('clear','清空',icons.clear)}${button('reset','重置',icons.undo)}${button('pause','暂停',icons.pause)}${button('speed','1×','','w-rate')}${button('order','移动标记',icons.flag)}${button('possess','附身',icons.person,'w-posbtn')}</div>
    <aside class="w-inspector" aria-label="单位技能详情"><header><div class="w-detail-art"></div><div class="w-detail-brand"><small class="w-detail-kind"></small><h2></h2></div><button type="button" class="w-glass" data-act="details" aria-label="关闭单位详情">${icons.x}</button></header><div class="w-detail-stats"></div><div class="w-detail-tier"></div><div class="w-detail-body"><div class="w-attack-detail"><small><i>01</i> <b>普通攻击</b></small><p></p></div><div class="w-skill-detail"><small><i>02</i> <b></b></small><p></p></div></div><small class="w-detail-hint"></small></aside>
    <div class="w-pause-banner" hidden aria-live="polite"><i>${icons.pause}</i><div><b>已暂停</b></div></div>
    <div class="w-feedback" role="status" aria-live="polite"></div>
    <div class="w-result" hidden><div class="w-result-paper"><div class="w-kicker">战斗结束</div><div class="w-victory-mark">${icons.flag}</div><h2></h2><p></p><div>${button('reset','再来一局',icons.undo,'w-result-reset')}${button('advance','下一关',icons.right,'w-result-advance')}</div></div></div>
    <div class="w-help-layer" hidden><section class="w-handbook" role="dialog" aria-modal="true" aria-label="操作指南">
      <div class="w-help-heading"><span class="w-kicker">操作提示</span><button type="button" class="w-glass" data-act="help" aria-label="关闭指南">${icons.x}</button></div>
      <h2>操作指南</h2><dl><dt>01 · 部署</dt><dd>选择单位后点击地面进行部署。闯关使用给定预算，沙盒可选择红蓝双方，自由配置。</dd>
      <dt>02 · 观战</dt><dd>鼠标拖动或单指滑动旋转，滚轮或两指捏合缩放，右键拖动或两指平移相机。开战后点击任一单位进入其第一人称。</dd>
      <dt>03 · 第一人称</dt><dd>触屏默认单指转视角、双指移动，在「手感」中可切换单双指功能。左下摇杆始终可移动，右下按键为攻击和技能。电脑：WASD 移动，右键拖动转向，左键或空格攻击，E 发动技能，V 或 Esc 退出。</dd></dl>
      <small>不同兵种有不同攻击方式和技能条件，部署前请阅读详情。</small></section></div>
    <div class="w-settings-layer" hidden><section class="w-settings-panel" role="dialog" aria-modal="true" aria-label="显示设置">
      <header><div><h2>显示设置</h2></div><button type="button" class="w-glass" data-act="settings" aria-label="关闭显示设置">${icons.x}</button></header>
      <button type="button" data-act="healthBars" class="w-setting-row" role="switch" aria-checked="true"><span><b>沙盒头顶血条</b><small>实时显示双方单位剩余生命</small></span><i aria-hidden="true"></i></button>
      <p><span class="w-setting-tip">${icons.eye}</span>挑战模式的敌方血条始终显示，不受此选项影响。第一人称视角的自身生命仍可见。</p>
    </section></div>
    <div class="w-toast" role="status" aria-live="polite" aria-atomic="true"></div>`;
  const el={
    modes:by('.w-modes'),op:by('.w-operation'),opKicker:by('.w-op-head .w-kicker'),idx:by('.w-op-idx'),title:by('h1'),opText:by('.w-op-text'),levels:by('.w-levels'),levelN:by('.w-levels span'),prev:by('[data-act="prev"]'),next:by('[data-act="next"]'),
    mapPick:by('.w-map-pick'),mapSelect:by('.w-map-pick select'),mapLock:by('.w-map-lock'),budget:by('.w-budget'),cash:by('.w-budget strong'),budgetLabel:by('.w-budget small'),audio:by('.w-audio-btn'),settingsBtn:by('.w-settings-btn'),settingsLayer:by('.w-settings-layer'),settingsPanel:by('.w-settings-panel'),healthBars:by('[data-act=healthBars]'),pauseBanner:by('.w-pause-banner'),score:by('.w-score'),damageTotal:by('.w-damage-total'),damageBlue:by('.w-damage-total b:first-child'),damageRed:by('.w-damage-total b:last-child'),blue:by('.w-blue b'),red:by('.w-red b'),time:by('.w-score time'),setup:by('.w-setup'),
    poss:by('.w-embody'),possName:by('.w-embody b'),health:by('.w-health'),healthFill:by('.w-health em'),healthText:by('.w-health span'),power:by('.w-power'),attackReady:by('.w-attack-ready'),inspector:by('.w-inspector'),detailTitle:by('.w-inspector h2'),detailArt:by('.w-detail-art'),detailKind:by('.w-detail-kind'),detailStats:by('.w-detail-stats'),detailTier:by('.w-detail-tier'),detailHint:by('.w-detail-hint'),detailAttack:by('.w-attack-detail p'),detailAttackName:by('.w-attack-detail b'),detailSkill:by('.w-skill-detail p'),detailSkillName:by('.w-skill-detail b'),feedback:by('.w-feedback'),detailToggles:[...root.querySelectorAll('.w-info,.w-pos-info')],roster:by('.w-roster'),caption:by('.w-caption b'),desc:by('.w-caption span'),stats:by('.w-stats'),teamPick:by('.w-team-pick'),eraBtns:[...root.querySelectorAll('[data-act="era"]')],
    actions:by('.w-actions'),result:by('.w-result'),resultTitle:by('.w-result h2'),resultText:by('.w-result p'),advance:by('[data-act="advance"]'),help:by('.w-help-layer'),toast:by('.w-toast'),
  };
  const actions=Object.fromEntries([...el.actions.querySelectorAll('[data-act]')].map(b=>[b.dataset.act,b]));
  function filterRoster() {
    for(const b of el.eraBtns) press(b,b.dataset.value===era);
    for(const b of el.roster.children) b.hidden=b.dataset.era!==era;el.roster.scrollLeft=0;
  }
  const unitBtns = new Map();
  el.roster.innerHTML=UNIT_TYPES.map(t=>`<button type="button" data-act="unit" data-value="${esc(t.id)}" data-era="${esc(t.era)}" class="w-unit w-e-${esc(t.era)}" aria-label="${esc(t.name)}，${num(t.cost)} 预算，强度 ${tierOf(t)} 级" title="${esc(t.description)}"><i class="w-card-art">${portraitMarkup(t)}</i><span class="w-card-copy"><b>${esc(t.name)}</b><small>${role(t.kind)} <em>·</em> ${num(t.cost)}</small></span>${rankArt(t)}</button>`).join('');
  for(const b of el.roster.children)unitBtns.set(b.dataset.value,b);
  // Vector fallback remains visible until the original model atlas actually loads.
  let portraitCSS=null;
  function applyPortraits(scope=root){
    if(!portraitCSS)return;
    for(const node of scope.querySelectorAll('[data-portrait]')){
      const css=portraitCSS(node.dataset.portrait);if(!css)continue;
      node.style.cssText=css;node.classList.add('w-portrait-ready');
    }
  }
  function enablePortraits(){import('./unit-portraits.js').then(mod=>{
    if(typeof mod.portraitStyle!=='function')return;
    const image=new Image();image.onload=()=>{portraitCSS=mod.portraitStyle;applyPortraits();};image.src=new URL('./assets/unit-portraits.webp',import.meta.url).href;
  }).catch(()=>{});}
  enablePortraits();
  function animatePanel(node,dy=7){
    if(!node?.animate||reduce())return;
    panelAnimations.get(node)?.cancel();node.getAnimations?.().forEach(a=>a.cancel());
    const a=node.animate([{opacity:.22,translate:'0 '+dy+'px'},{opacity:1,translate:'none'}],{duration:185,easing:'cubic-bezier(.18,.8,.24,1)'});
    panelAnimations.set(node,a);
  }
  function show(node,visible,motion=true,dy=7){
    if(!node||node.hidden===!visible)return;
    node.hidden=!visible;
    if(visible&&motion)animatePanel(node,dy);
    else panelAnimations.get(node)?.cancel();
  }
  function pulse(b){
    if(!b?.animate||reduce())return;
    buttonAnimations.get(b)?.cancel();
    const a=b.animate([{transform:'scale(.965)'},{transform:'scale(1.023)',offset:.48},{transform:'scale(1)'}],{duration:158,easing:'cubic-bezier(.18,.8,.24,1)'});
    buttonAnimations.set(b,a);
  }
  function setSettings(v){
    clearTimeout(settingsCloseTimer);settings=v;
    el.settingsBtn.setAttribute('aria-expanded',String(v));
    if(v){
      if(help)setHelp(false);
      root.classList.add('w-guide-open');
      el.settingsLayer.hidden=false;el.settingsLayer.inert=false;
      el.settingsLayer.classList.remove('closing');
      animatePanel(el.settingsPanel,-6);
      el.healthBars.focus({preventScroll:true});
    }else{
      el.settingsLayer.inert=true;el.settingsBtn.focus({preventScroll:true});
      if(reduce()||!el.settingsPanel.animate){el.settingsLayer.hidden=true;root.classList.toggle('w-guide-open',help);}
      else{
        panelAnimations.get(el.settingsPanel)?.cancel();el.settingsLayer.classList.add('closing');
        el.settingsPanel.animate([{opacity:1,translate:'none'},{opacity:0,translate:'0 -5px'}],{duration:126,easing:'ease-in',fill:'forwards'});
        settingsCloseTimer=setTimeout(()=>{if(settings)return;el.settingsLayer.hidden=true;el.settingsLayer.classList.remove('closing');root.classList.toggle('w-guide-open',help);},132);
      }
    }
  }
  function notify(text){clearTimeout(toastTimer);el.toast.textContent=text;el.toast.classList.add('show');toastTimer=setTimeout(()=>el.toast.classList.remove('show'),2600);}
  function setHelp(v){help=v;if(v&&settings)setSettings(false);root.classList.toggle('w-guide-open',v||settings);show(el.help,v,false);if(v)animatePanel(el.help.querySelector('.w-handbook'),8);if(v)el.help.querySelector('button').focus({preventScroll:true});else by('.w-help-btn')?.focus({preventScroll:true});}
  function updateDetails(t) {
    const visible=!!t&&(root.dataset.phase==='setup'||root.classList.contains('w-in-body'))&&detailsOpen&&!folded;
    show(el.inspector,visible);
    for(const b of el.detailToggles)press(b,visible);
    if(!t||!visible)return;
    bind('detail-id',()=>{ el.detailTier.innerHTML='<b>强度 '+tierOf(t)+' · '+esc(tierLabel(t))+'</b>'+rankArt(t)+'<small title="分级反映个体综合能力，不等同于实战胜率。辅助单位的团队价值可能更高。">个体能力参考</small>';el.detailArt.innerHTML=portraitMarkup(t);applyPortraits(el.detailArt);el.inspector.dataset.era=t.era; el.inspector.style.setProperty('--w-unit-color',t.color||'#d5d4ff'); },t.id);
    txt(el.detailTitle,'detail-title',t.name);
    txt(el.detailKind,'detail-kind',((ERAS.find(e=>e[0]===t.era)||[])[1]||'')+' / '+role(t.kind)+' / '+t.cost+' 点');
    txt(el.detailStats,'detail-stats','生命 '+t.maxHp+'   ·   护甲 '+Math.round(num(t.armor)*100)+'%   ·   魔抗 '+Math.round(num(t.magicResist)*100)+'%');
    txt(el.detailAttackName,'detail-attack-name',t.attackName||'普通攻击');
    txt(el.detailAttack,'detail-attack',t.attackDescription||t.actionDescription||t.normalDescription||((t.damageType==='magic'?'魔法':'物理')+'伤害 '+t.damage+'，间隔 '+t.cooldown+' 秒。'));
    txt(el.detailSkillName,'detail-skill-name',(t.abilityName||'技能')+' / '+t.abilityCooldown+'s');
    txt(el.detailSkill,'detail-skill',t.skillDescription||t.abilityDescription||t.description);
    txt(el.detailHint,'detail-hint',root.classList.contains('w-in-body')?'攻击 / 空格   ·   技能 / E':'点击空地部署该单位');
  }
  function update(s){
    state=s||{};
    const {phase='setup',mode='campaign',levelIndex=0,levels=[],selectedType,selectedUnit=null,possessed=null,orderMode=false,summary={}}=state;
    const isSandbox=mode==='sandbox',setup=phase==='setup',over=phase==='over',ob=phase==='battle',inBody=possessed!==null&&possessed!==undefined&&possessed!==false;
    const bodyHp=inBody?Math.ceil(num(possessed.hp)):0, bodyHpMax=inBody?Math.max(1,num(possessed.maxHp)):1, skillSeconds=inBody?Math.ceil(Math.max(0,num(possessed.skillReadyIn)-.001)):0;
    const feedback=inBody?(state.feedback||possessed.lastFeedback||possessed.actionFeedback||''):'';
    const feedbackText=typeof feedback==='object'?feedback.text||feedback.message||feedback.reason||'':feedback;
    const feedbackKey=typeof feedback==='object'?feedback.seq??feedback.id??feedback.time??feedbackText:possessed?.feedbackSeq||possessed?.actionSeq||feedbackText;
    const attackSeconds=inBody? Math.max(0,Math.ceil(num(possessed.attackReadyIn)*10)/10):0;
    const sig=[bodyHp,bodyHpMax,attackSeconds,skillSeconds,state.audioEnabled,state.sandboxHealthBars,feedbackKey,phase,mode,levelIndex,levels.length,levels[levelIndex]?.name,state.budget,state.mapId,state.team,state.paused,state.speed,orderMode,typeof selectedType==='object'?selectedType?.id:selectedType,typeof selectedUnit==='object'?selectedUnit?.id:selectedUnit,typeof possessed==='object'?possessed?.id:possessed,summary.alive?.[0],summary.alive?.[1],summary.cost?.[0],summary.cost?.[1],Math.round(num(summary.teamDamage?.[0])),Math.round(num(summary.teamDamage?.[1])),Math.floor(num(summary.elapsed)),summary.winner].join('|'); if(last.get('snapshot')===sig)return;last.set('snapshot',sig);
    const team=isSandbox?num(state.team):0,u=typeof selectedType==='object'?selectedType:TYPES.get(selectedType),lvl=levels[levelIndex]||{},t=typeof selectedUnit==='object'?selectedUnit:null;
    const cost=num(summary.cost?.[team]), isBudget=Number.isFinite(state.budget)&&!isSandbox, money=isBudget?state.budget-cost:Infinity;
    const modeChanged=!!previousMode&&previousMode!==mode, phaseChanged=previousPhase!==phase;
    if(previousPhase!==phase||previousMode!==mode){folded=false;detailsOpen=false;el.setup.classList.remove('w-folded');el.op.classList.remove('w-op-folded');previousPhase=phase;previousMode=mode;}
    if(detailPhase!==(inBody?'possess':phase)){detailPhase=inBody?'possess':phase;detailsOpen=false;}
    bind('phase',x=>root.dataset.phase=x,phase);bind('inbody',x=>root.classList.toggle('w-in-body',x),inBody);
    show(el.setup,setup);show(el.op,setup,true,-5);show(el.modes,setup,true,-4);show(el.budget,setup,true,-4);show(el.score,ob&&!inBody,true,-4);show(el.poss,inBody&&!over,true,-4);show(el.feedback,inBody,false);show(el.pauseBanner,ob&&!!state.paused,true,-5);root.dataset.paused=String(ob&&!!state.paused);
    if(modeChanged&&setup){animatePanel(el.op,-4);animatePanel(el.setup,5);}
    for(const b of el.modes.children)press(b,b.dataset.value===(isSandbox?'sandbox':'campaign'));
    el.mapPick.hidden=!isSandbox;el.mapLock.hidden=isSandbox;const mapId=state.mapId||lvl.map||lvl.mapId||'plain';if(el.mapSelect.value!==mapId&&MAPS[mapId])el.mapSelect.value=mapId;txt(el.mapLock,'map-lock',(MAPS[mapId]||'平原')+(lvl.mapNote?' · '+lvl.mapNote:''));
    txt(el.opKicker,'op-kicker','');txt(el.idx,'idx',isSandbox?'∞':pad(levelIndex+1));txt(el.title,'level-title',isSandbox?'自由沙盒':lvl.name||'挑战关卡');
    txt(el.opText,'level-desc',isSandbox?'选择单位，点击地面布置。':lvl.description||'使用给定预算选择单位，部署后开始挑战。');
    el.levels.hidden=isSandbox||levels.length<2;el.prev.disabled=levelIndex<=0;el.next.disabled=levelIndex+1>=levels.length;txt(el.levelN,'level-n',pad(levelIndex+1)+' / '+pad(levels.length));
    txt(el.cash,'cash',isBudget?Math.max(0,money).toLocaleString('zh-CN'):'∞');
    txt(el.budgetLabel,'budget-label',isSandbox?'无限预算':'剩余预算');press(el.audio,state.audioEnabled!==false);bind('sandbox-hp-bars',v=>el.healthBars.setAttribute('aria-checked',String(v)),state.sandboxHealthBars!==false);el.teamPick.hidden=!isSandbox;
    for(const b of el.teamPick.children)press(b,Number(b.dataset.value)===team);root.dataset.team=team;
    const uid=u?.id||selectedType; if(era===null||last.get('selected-unit')!==uid){era=u?.era||era||'classic';last.set('selected-unit',uid);filterRoster();}
    if(setup)for(const [id,b] of unitBtns){press(b,id===uid);const type=TYPES.get(id); const pricey=isBudget&&type.cost>money; if(b.classList.contains('w-too-costly')!==pricey)b.classList.toggle('w-too-costly',pricey);}
    txt(el.caption,'sel-caption',u?.name?u.name+' · '+(u.abilityName||role(u.kind)):'选择单位');
    txt(el.desc,'sel-desc',u?.description||'选择单位，点击场地部署。');
    txt(el.stats,'stats',u?'生命 '+num(u.maxHp)+' · 护甲 '+Math.round(num(u.armor)*100)+'% · 魔抗 '+Math.round(num(u.magicResist)*100)+'% · '+(u.damageType==='magic'?'魔法':'物理'):'');
    show(el.damageTotal,ob&&!inBody&&Array.isArray(summary.teamDamage),false);txt(el.damageBlue,'damage-blue',Math.round(num(summary.teamDamage?.[0])).toLocaleString('zh-CN'));txt(el.damageRed,'damage-red',Math.round(num(summary.teamDamage?.[1])).toLocaleString('zh-CN'));
    txt(el.blue,'blue',num(summary.alive?.[0]));txt(el.red,'red',num(summary.alive?.[1]));
    const sec=Math.max(0,Math.floor(num(summary.elapsed)));txt(el.time,'clock',pad(Math.floor(sec/60))+':'+pad(sec%60));
    const p=typeof possessed==='object'?possessed:null,pType=p&&TYPES.get(p.type);txt(el.possName,'poss-name',pType?.name||'角色');
    if(p){txt(el.healthText,'body-hp-text',bodyHp+' / '+bodyHpMax);bind('body-max',v=>el.health.setAttribute('aria-valuemax',v),bodyHpMax);bind('body-hp',v=>el.health.setAttribute('aria-valuenow',v),bodyHp);bind('body-fill',v=>{el.healthFill.style.transform='scaleX('+v+')';el.health.classList.toggle('critical',v<.3);},Math.min(1,Math.max(0,bodyHp/bodyHpMax)));txt(el.attackReady,'body-attack','普攻 '+(attackSeconds?attackSeconds.toFixed(1)+'s':'就绪'));bind('body-attack-ready',v=>el.attackReady.classList.toggle('ready',v),!attackSeconds);txt(el.power,'body-skill',(p.abilityName||pType?.abilityName||'技能')+' · '+(skillSeconds?skillSeconds+' 秒':'就绪'));bind('body-skill-ready',v=>el.power.classList.toggle('ready',v),!skillSeconds);}
    updateDetails(inBody?pType:u);
    if(inBody&&feedbackText&&feedbackText!=='布阵'){
      bind('body-feedback-key',()=>{el.feedback.textContent=String(feedbackText);el.feedback.getAnimations?.().forEach(a=>a.cancel());el.feedback.dataset.status=feedback?.status||feedback?.kind||'';el.feedback.animate?.(reduce()?[{opacity:1},{opacity:1,offset:.8},{opacity:0}]:[{opacity:0,transform:'translate(-50%,-5px)'},{opacity:1,transform:'translate(-50%,0)',offset:.13},{opacity:1,offset:.65},{opacity:0}],{duration:1400,fill:'both',easing:'ease-out'});},p?.id+'|'+feedbackKey);
    }else{el.feedback.getAnimations?.().forEach(a=>a.cancel());last.delete('body-feedback-key');}
    show(el.actions,!inBody&&!over);actions.clear.hidden=!setup;actions.remove.hidden=!setup||!t||(!isSandbox&&t.team!==0);actions.reset.hidden=over;actions.pause.hidden=!ob;actions.speed.hidden=!ob;actions.order.hidden=!ob;actions.possess.hidden=!ob||selectedUnit==null;
    txt(actions.pause.querySelector('span'),'pause-name',state.paused?'继续':'暂停');
    bind('pause-ic',v=>actions.pause.querySelector('svg').outerHTML=v?icons.play:icons.pause,!!state.paused);
    txt(actions.speed.querySelector('span'),'speed',String(state.speed||1)+'×');
    txt(actions.order.querySelector('span'),'order-label',orderMode?'点击地面':'移动标记');press(actions.order,orderMode);
    txt(actions.possess.querySelector('span'),'poss-act',t&&TYPES.has(t.type)?'附身 · '+TYPES.get(t.type).name:'附身');
    show(el.result,over,false);if(over&&phaseChanged)animatePanel(el.result.querySelector('.w-result-paper'),12);
    if(over){const winner=summary.winner;txt(el.resultTitle,'winner',winner==='draw'||winner==null?'平局':isSandbox?(teamName(winner)+'获胜'):(winner===0?'挑战成功':'挑战失败'));txt(el.resultText,'winner-desc',el.time.textContent+'　·　蓝队剩余 '+num(summary.alive?.[0])+'　/　红队剩余 '+num(summary.alive?.[1]));el.advance.hidden=isSandbox||levelIndex+1>=levels.length||winner!==0;}
  }
  function onClick(ev){if(settings&&ev.target===el.settingsLayer){setSettings(false);return;}const b=ev.target.closest?.('button[data-act]');if(!b||!root.contains(b))return;ev.stopPropagation();if(b.disabled)return;pulse(b);const k=b.dataset.act,v=b.dataset.value;
    if(k==='rosterL'||k==='rosterR'){el.roster.scrollBy({left:(k==='rosterL'?-1:1)*Math.max(130,el.roster.clientWidth*.72),behavior:reduce()?'instant':'smooth'});return;}
    if(k==='era'){era=v;filterRoster();const t=typeof state.selectedType==='object'?state.selectedType:TYPES.get(state.selectedType);if(t?.era!==era){const b=[...el.roster.children].find(b=>b.dataset.era===era&&!b.classList.contains('w-too-costly'))||[...el.roster.children].find(b=>b.dataset.era===era);if(b)handlers.unit?.(b.dataset.value);}return;}
    if(k==='details'){detailsOpen=!detailsOpen;updateDetails(state.possessed?TYPES.get(state.possessed.type):(typeof state.selectedType==='object'?state.selectedType:TYPES.get(state.selectedType)));return;}
    if(k==='fold'){folded=!folded;el.setup.classList.toggle('w-folded',folded);animatePanel(el.setup,folded?3:6);updateDetails(typeof state.selectedType==='object'?state.selectedType:TYPES.get(state.selectedType));return;}
    if(k==='brief'){el.op.classList.toggle('w-op-folded');if(!el.op.classList.contains('w-op-folded'))animatePanel(el.op.querySelector('.w-brief-body'),-4);return;}
    if(k==='help'){setHelp(!help);return;}
    if(k==='settings'){setSettings(!settings);return;}
    if(k==='healthBars'){handlers.healthBars?.();return;}
    if(k==='prev'||k==='next'||k==='advance'){const offset=k==='prev'?-1:1, next=Math.max(0,Math.min((state.levels?.length||1)-1,(state.levelIndex||0)+offset));handlers.level?.(next);return;}
    if(k==='unit'){if(b.classList.contains('w-too-costly')){notify('预算不足，请选择其他单位。');return;}handlers.unit?.(v);return;}
    if(k==='mode'){if((state.mode==='sandbox')!==(v==='sandbox'))handlers.mode?.(v);return;}
    if(k==='team'){handlers.team?.(Number(v));return;}
    if(k==='speed'){const rates=[.5,1,2];handlers.speed?.(rates[(rates.indexOf(Number(state.speed)||1)+1)%rates.length]);return;}
    handlers[k]?.();
  }
  function onKey(ev){if((help||settings)&&ev.key==='Escape'){ev.stopImmediatePropagation();ev.preventDefault();if(settings)setSettings(false);else setHelp(false);}}
  function onPress(ev){const b=ev.target.closest?.('button[data-act]');if(!b||!root.contains(b)||b.disabled||ev.button!==0)return;buttonAnimations.get(b)?.cancel();activePresses.set(ev.pointerId,b);b.classList.add('w-down');}
  function onRelease(ev){const b=activePresses.get(ev.pointerId);if(!b)return;activePresses.delete(ev.pointerId);if(![...activePresses.values()].includes(b))b.classList.remove('w-down');}
  function clearPresses(){for(const b of activePresses.values())b.classList.remove('w-down');activePresses.clear();}
  function onChange(ev){if(ev.target===el.mapSelect&&state.mode==='sandbox')handlers.map?.(el.mapSelect.value);}
  root.addEventListener('change',onChange);root.addEventListener('click',onClick);root.addEventListener('pointerdown',onPress);window.addEventListener('pointerup',onRelease,true);window.addEventListener('pointercancel',onRelease,true);window.addEventListener('blur',clearPresses);window.addEventListener('keydown',onKey,true);
  return {update,notify,dispose(){clearTimeout(toastTimer);clearTimeout(settingsCloseTimer);clearPresses();root.removeEventListener('pointerdown',onPress);window.removeEventListener('pointerup',onRelease,true);window.removeEventListener('pointercancel',onRelease,true);window.removeEventListener('blur',clearPresses);root.removeEventListener('change',onChange);root.removeEventListener('click',onClick);window.removeEventListener('keydown',onKey,true);root.replaceChildren();}};
}
