// Original fictional play values, in board units / seconds. Not physical measurements.
const entries = [
  // id, name, era, kind, cost, vitality, pace, reach, impact, period, body, eye-scale, accent, skill, cooldown, role
  ['guard','盾牌步兵','classic','melee',65,145,3.15,1.8,15,.90,.54,1.85,'#c39754','护盾守望',6,'耐战的盾牌步兵；技能为自身减伤。'],
  ['blade','剑士','classic','melee',80,85,4.90,1.75,18,.70,.43,1.75,'#d58a68','流步蓄力',6,'轻巧敏捷，提速后下一次命中会更强。'],
  ['bow','弓箭手','classic','ranged',95,77,3.35,12.5,19,1.05,.43,1.80,'#98bba0','连叶箭',7,'擅长远距离行动；技能可跃向至多两位其他附近对手。'],
  ['giant','岩石巨人','classic','melee',420,610,2.38,3.75,48,1.48,1.12,4.65,'#ba9772','地鸣震波',9,'沉重岩拳会冲击附近对手，地鸣震波则以自身为中心扩散。'],
  ['mammoth','猛犸骑士','classic','melee',380,475,3.10,3.15,42,1.40,1.15,3.75,'#c2b19b','霜蹄践踏',8,'猛犸踏撞会伤及邻近对手，霜蹄践踏还能令周围对手迟缓。'],
  ['spark','彩焰师','powder','ranged',150,93,3.00,11,27,1.44,.48,1.85,'#eb995e','烟花盛放',8,'普通彩焰已有溅射效果，烟花盛放会波及更广的区域。'],
  ['bell','雾鼓手','powder','support',115,118,3.27,7.2,11,1.15,.51,1.82,'#ddb66a','雾幕护队',9,'以鼓声触及对手，并为自己与附近伙伴提供护符。'],
  ['frost','冰霜法师','magic','ranged',125,83,3.16,10.0,17,1.05,.44,1.88,'#8fc9d7','冰环',8,'普通霜印减缓对手，冰环可同时影响附近数位对手。'],
  ['hex','诅咒法师','magic','ranged',160,81,3.20,11.5,13,1.42,.45,1.83,'#be90cb','残月诅咒',9,'暗影咒印对生命上限较高的对手更有效，技能使目标暂时易伤。'],
  ['oracle','治疗祭司','magic','support',145,91,3.10,8.2,11,1.28,.45,1.87,'#d8bc86','星灯治愈',8,'用星灯兼顾行动与治疗；技能恢复周围受伤伙伴的生命。'],
  ['pulse','弧光行者','modern','ranged',315,145,4.00,14.0,31,.91,.55,1.95,'#7ecbd1','折光连跳',8,'罕见的幻想科技行者，技能让弧光跃向其他对手。'],
  ['prism','棱镜守卫','modern','support',330,310,2.75,8.0,30,1.48,.75,2.45,'#9aabc9','棱镜护场',10,'棱镜框架坚固，技能为自己与身旁伙伴分发护符。']
];

// Additional guilds reuse basic silhouettes/actions, not a simple price multiplier:
// each has its own body, tempo, price, reach and a second named skill rider.
const guilds=[
 // id,name,era,base,cost,hp,speed,reach,impact,period,body,height,color,skill,skillCD,secondary,description
 ['sentinel','重盾卫','classic','guard',115,245,2.45,2.10,21,1.27,.68,2.14,'#bba77c','重盾自愈',8,'mend','厚重盾牌使它耐战，释放护盾时还会回复自身生命。'],
 ['skater','疾步剑客','classic','blade',60,58,5.25,1.35,12,.64,.35,1.63,'#dfab74','雀跃护步',5,'veil','行动频率高、身形轻巧，提速时会获得短暂护符。'],
 ['horn','号角手','classic','bell',130,115,3.85,6.60,13,1.12,.47,1.82,'#b8aa76','号声庇护',9,'haste','号角声给附近伙伴护符，号手自己也会短时提速。'],
 ['oak','巨树灵','classic','giant',350,510,2.05,3.4,43,1.55,1.02,4.05,'#9eaa75','树根震波',9,'mend','巨树挥动枝干触及附近对手，树根震波还会恢复自己的生命。'],
 ['ibex','岩羊骑士','classic','mammoth',255,252,4.05,2.55,34,1.24,.76,2.75,'#c99e73','霜角冲步',7,'haste','岩羊撞击波及附近对手，技能令周围对手减速并使自己提速。'],
 ['cinder','火花伞匠','powder','spark',175,80,3.65,11.65,32,1.46,.41,1.78,'#d78978','火伞盛开',8,'mark','焰伞的火花形成范围伤害，盛开还令主目标短时易伤。'],
 ['lantern','花灯医师','powder','oracle',118,82,3.7,7.3,10,1.16,.42,1.73,'#e7aa62','花灯群愈',7,'veil','分发花灯治疗附近伙伴，技能成功释放时自己也获得护符。'],
 ['ribbon','彩带弓手','powder','bow',105,70,4.20,10.35,18,.91,.38,1.66,'#d6a7c1','彩带连结',7,'slow','技能彩带可连向附近其他对手，并令主目标迟缓。'],
 ['drumtower','巡游鼓楼','powder','giant',455,555,1.92,3.95,57,1.68,1.14,4.27,'#ba8b64','百鼓齐鸣',11,'veil','整座鼓楼以鼓声产生范围冲击，技能释放后获得护符。'],
 ['flint','焰步剑士','powder','blade',100,80,4.66,1.9,22,.82,.44,1.82,'#e59869','焰步自愈',6,'mend','火舞风格的迅捷剑士，提速蓄力时顺便回复自身生命。'],
 ['smokesuit','雾盾卫','powder','guard',95,150,3.60,1.85,16,.89,.51,1.85,'#a4a894','烟雾护步',7,'haste','雾盾卫展开护符时会短暂加速，可更快移动。'],
 ['gong','金锣手','powder','bell',145,132,2.95,7.80,14,1.22,.52,1.88,'#d2aa66','金锣护愈',10,'mend','敲响金锣为附近伙伴加护符，同时恢复自身少量生命。'],
 ['firebird','焰火鸢师','powder','pulse',275,137,3.75,12.95,29,.97,.50,1.92,'#e9b96e','火鸢连跳',8,'haste','以焰火纸鸢传递魔法，技能连跳后可短时提速。'],
 ['thorn','荆棘法师','magic','bow',105,78,3.4,11.25,19,1.04,.43,1.80,'#b596aa','荆棘连击',7,'mark','技能触及其他邻近对手，同时让主目标更易受到伤害。'],
 ['sage','潮汐贤者','magic','oracle',205,133,2.85,8.75,13,1.27,.51,1.98,'#9bc1bd','回潮治愈',8,'mend','潮汐法光兼顾行动与治疗；回潮也能额外恢复自身生命。'],
 ['mirror','镜盾法师','magic','prism',235,215,2.65,7.50,22,1.35,.58,2.07,'#aea0d6','镜盾自愈',8,'mend','镜盾为附近伙伴提供护符，释放时也回复自己的生命。'],
 ['wisp','月光精灵','magic','blade',90,60,5.40,1.65,17,.68,.34,1.58,'#9ecfd1','月下疾步',5,'slow','行动灵活的月光精灵，施放技能时自己提速；有选中对手时还会使其减速。'],
 ['golem','琉璃傀儡','magic','giant',450,555,2.68,3.65,50,1.52,1.05,4.21,'#80c2c0','晶潮震荡',10,'slow','琉璃巨臂的重击会波及附近对手；晶潮震荡还能令选中的对手迟缓。'],
 ['elk','银枝鹿骑士','magic','mammoth',335,365,3.70,3.15,41,1.30,.94,3.14,'#a9b7d2','霜枝护盾',8,'veil','银角冲击会伤及附近对手，霜枝技能减缓对手并给予自己护符。'],
 ['eclipse','蚀梦法师','magic','hex',190,77,3.50,12.15,15,1.53,.43,1.90,'#b78db3','蚀梦自愈',10,'mend','法印对生命上限较高的对手更有效，技能施加易伤并恢复自己。']
];
const base=Object.fromEntries(entries.map(row=>[row[0],row]));
const original=entries.map(row=>[...row,row[0],null]);
const variants=guilds.map(([id,name,era,archetype,cost,hp,speed,range,damage,period,radius,height,color,skill,cd,rider,description])=>
 [id,name,era,base[archetype][3],cost,hp,speed,range,damage,period,radius,height,color,skill,cd,description,archetype,rider]);
// Percent reduction in fictional board-game damage (ordinary attacks & skill damage).
// The two defenses never stack on the same hit; temporary magical buffs are separate.
const wards={
 guard:[25,6,'physical'],blade:[8,12,'physical'],bow:[5,12,'physical'],giant:[24,3,'physical'],mammoth:[16,12,'physical'],
 spark:[6,18,'magic'],bell:[8,23,'magic'],frost:[3,24,'magic'],hex:[2,28,'magic'],oracle:[6,20,'magic'],pulse:[10,10,'magic'],prism:[26,12,'physical'],
 sentinel:[32,2,'physical'],skater:[4,9,'physical'],horn:[11,16,'magic'],oak:[18,20,'physical'],ibex:[14,16,'physical'],
 cinder:[5,17,'magic'],lantern:[4,20,'magic'],ribbon:[4,12,'physical'],drumtower:[30,2,'physical'],flint:[6,15,'physical'],smokesuit:[18,17,'physical'],gong:[14,17,'physical'],firebird:[5,17,'magic'],
 thorn:[8,19,'physical'],sage:[6,25,'magic'],mirror:[10,32,'magic'],wisp:[2,22,'magic'],golem:[20,16,'magic'],elk:[15,19,'physical'],eclipse:[4,30,'magic']
};
// Distinct labels belong to a unit's own identity, not its shared visual/rule archetype.
const ACTION_NAMES=Object.freeze({
 guard:'盾击',
 blade:'快剑斩',
 bow:'叶羽箭',
 giant:'岩拳',
 mammoth:'猛犸踏撞',
 spark:'彩焰飞花',
 bell:'雾鼓音波',
 frost:'冰霜印记',
 hex:'暗影咒印',
 oracle:'星灯法光',
 pulse:'弧光闪击',
 prism:'棱镜冲击',
 sentinel:'重盾猛击',
 skater:'疾刃轻斩',
 horn:'号角声浪',
 oak:'巨枝横扫',
 ibex:'岩羊顶撞',
 cinder:'焰伞飞火',
 lantern:'花灯流光',
 ribbon:'彩带飞箭',
 drumtower:'战鼓震击',
 flint:'火舞斩',
 smokesuit:'雾盾冲击',
 gong:'金锣震音',
 firebird:'焰鸢火花',
 thorn:'荆棘飞刺',
 sage:'潮汐法光',
 mirror:'镜光击',
 wisp:'月刃轻斩',
 golem:'晶裂重击',
 elk:'银角冲击',
 eclipse:'蚀梦法印',
});
// All effects are fictional arcade rules. Text is generated from the same roster values.
function actionText(id,a,damage,range,period,hp,rider,damageType,skillCD){
 const attackName=ACTION_NAMES[id];
 const num=n=>String(Math.round(n*10)/10);
 const type=damageType==='magic'?'魔法':'物理';
 const general=`单次基础 ${type} 伤害 ${damage}，行动距离 ${range} 格，间隔 ${period} 秒。`;
 const extra={
  giant:'主目标附近 3.5 格内的至多 4 个其他对手另受 36% 伤害。',
  mammoth:'主目标附近 2.4 格内的至多 4 个其他对手另受 36% 伤害。',
  spark:'主目标附近 2.4 格内的至多 4 个其他对手另受 36% 伤害。',
  frost:'命中时令对手减速 40%，持续 2.2 秒。',
  hex:'额外造成目标生命上限 5% 的基础伤害（最多 25）。',
  oracle:'有效行动同时为 7.5 格内缺血最多（缺少超过 5 点生命）的友军恢复 14 点生命。'
 };
 const skill={
  guard:'自身护符持续 3.8 秒，受到的伤害减少 35%。无需目标。',
  blade:'自身提速 50%，持续 2.8 秒；期间下一次命中的行动伤害提高 55%。无需目标。',
  bell:'5.5 格内友军（包括自己）获得 2.6 秒护符，受到的伤害减少 35%。',
  prism:'6.4 格内友军（包括自己）获得 4 秒护符，受到的伤害减少 35%。',
  oracle:'6.2 格内所有缺少超过 1 点生命的友军（包括自己）恢复 27 点生命。无伤员时不消耗技能冷却。',
  hex:'对选中的对手施加 4.5 秒诅咒，使其受到伤害增加 12%；另造成 9 点加目标最大生命 3.5% 的基础伤害。',
  frost:`以选中目标为中心，4.5 格内最多 9 位对手受到 ${num(damage*.89)} 点基础伤害并减速 40%，持续 3.2 秒。`,
  mammoth:`以自己为中心，4.5 格内最多 9 位对手受到 ${num(damage*.89)} 点基础伤害并减速 40%，持续 3.2 秒。无需瞄准。`,
  giant:`以自己为中心，5.2 格内最多 9 位对手受到 ${num(damage*.89)} 点基础伤害。无需瞄准。`,
  spark:`以选中目标为中心，4.5 格内最多 9 位对手受到 ${num(damage*.89)} 点基础伤害。`,
  bow:`主目标受 ${num(damage*.92)} 点基础伤害，4.8 格内至多 2 个其他对手受 ${num(damage*.65)} 点基础伤害。`,
  pulse:`主目标受 ${num(damage*.92)} 点基础伤害，4.8 格内至多 2 个其他对手受 ${num(damage*.65)} 点基础伤害。`
 };
 const bonus={
  mend:`额外为自身恢复 ${num(Math.max(8,hp*.065))} 点生命。`,
  veil:'自身额外获得至少 1.8 秒护符。',
  haste:'自身额外提速 50%，持续至少 1.9 秒。',
  slow:'若有选中对手，额外令其减速 40%，持续至少 2.15 秒。',
  mark:'若有选中对手，额外令其受到伤害增加 12%，持续至少 2.85 秒。'
 };
 const aimSkill=['bow','frost','hex','spark','pulse'].includes(a);
 return {attackName,attackDescription:attackName+'：'+general+(extra[a]||''),skillDescription:skill[a]+(bonus[rider]||'')+(aimSkill?'需要正面、行动距离内可选中的对手。':'')+`成功释放冷却 ${skillCD} 秒。`};
}
// A relative individual-power guide from the existing abstract arcade stats.
// It is not a duel win rate or a multiplier. Team healing/ward/area synergy is
// deliberately not fully priced into individual strength; each roster role
// retains its existing cost and all gameplay numbers.
const TIER_NAMES=['基础','进阶','精锐','英雄','传奇'];
function strengthOf(u){
 const a=u.archetype;
 const basic=u.damage+(a==='hex'?9:0);
 const skillDamage=['giant','mammoth','frost','spark'].includes(a)?u.damage*.89:
   ['bow','pulse'].includes(a)?u.damage*.92:a==='hex'?14:a==='blade'?u.damage*.55:0;
 const selfMend=(a==='oracle'?27+14:0)+(u.rider==='mend'?Math.max(8,u.maxHp*.065):0);
 const wardTime=a==='guard'?3.8:a==='bell'?2.6:a==='prism'?4:u.rider==='veil'?1.8:0;
 const sustain=a==='oracle'?1+(14/u.cooldown+27/u.abilityCooldown)/8:1;
 const effectiveVitality=(u.maxHp+selfMend)*sustain/(1-(u.armor+u.magicResist)/2-Math.min(.55,wardTime/u.abilityCooldown)*.23);
 const output=basic/u.cooldown+skillDamage/u.abilityCooldown;
 const strengthScore=Math.round(100*Math.sqrt(effectiveVitality/120*output/16)*(1+Math.min(.16,u.range*.012))*(.92+u.speed*.022));
 const tier=strengthScore<105?1:strengthScore<150?2:strengthScore<220?3:strengthScore<320?4:5;
 return {tier,tierName:TIER_NAMES[tier-1],strengthScore};
}
export const UNIT_TYPES = Object.freeze(original.concat(variants).map(([id,name,era,kind,cost,maxHp,speed,range,damage,cooldown,radius,height,color,abilityName,abilityCooldown,description,archetype,rider]) => {
 const [ar,mr,damageType]=wards[id];
 const unit={id,name,era,kind,cost,maxHp,speed,range,damage,cooldown,radius,height,color,abilityName,abilityCooldown,description,archetype,rider,armor:ar/100,magicResist:mr/100,damageType,...actionText(id,archetype,damage,range,cooldown,maxHp,rider,damageType,abilityCooldown)};
 return Object.freeze({...unit,...strengthOf(unit)});
}));
export const UNIT_BY_ID = Object.freeze(Object.fromEntries(UNIT_TYPES.map(t=>[t.id,t])));
export const TEAM_CAP = 180;
export const MODERN_CAP = 5;
