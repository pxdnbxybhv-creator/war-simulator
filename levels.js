// Hand-scored festival duels. Measurements below are fictional board coordinates.
// Team 0 enters at positive Z; team 1 starts on the northern half.
const unit = (type,x,z) => Object.freeze({type,x,z});
const cast = (...rows) => Object.freeze(rows.map(r=>unit(...r)));
const ring = (x,z,r,tempo,label) => Object.freeze({x,z,r,tempo,label});
const stage = (id,map,name,description,budget,mapNote,enemy,fields=[]) =>
  Object.freeze({id,map,name,description,budget,mapNote,enemy,fields:Object.freeze(fields)});

// Four battle boards are paired with eight original magical ground patterns.
// Amber rings hasten recharge; lavender rings slow it. The effect is symmetric.
export const LEVELS = Object.freeze([
  stage('first-bell','plain','初次对决',
    '先组建一支简单队伍，试试自动战斗。开战后可以点击任意角色亲自操作。',
    420,'开阔平原 · 无特殊效果',
    cast(['guard',-3,-12],['guard',3,-12],['bow',0,-18])),
  stage('drum-market','town','互助小队',
    '对手由基础角色与提供护符的辅助角色组成。体验不同类型单位的配合。',
    580,'金色光圈内冷却回复更快',
    cast(['sentinel',-4,-11],['guard',0,-10],['guard',4,-11],['bell',0,-15],['skater',-5,-16],['skater',5,-16]),
    [ring(0,0,6,1.32,'回声')]),
  stage('white-tusk','hill','巨兽与魔法',
    '面对体型巨大的猛犸与轻型魔法角色，尝试不同的阵容组合。',
    680,'两处紫色光圈，圈内冷却回复减慢',
    cast(['mammoth',0,-12],['frost',6,-17],['skater',-6,-15],['thorn',-1,-21]),
    [ring(-7,0,5,0.72,'雪影'),ring(7,0,5,0.72,'雪影')]),
  stage('star-lantern','river','巨人与治疗',
    '体验高生命角色与治疗能力共同构成的组合，观察不同技能的效果。',
    850,'金圈加快、紫圈减慢冷却回复',
    cast(['giant',2,-15],['oracle',-3,-18],['guard',-7,-12],['guard',7,-11],['ribbon',2,-23],['guard',-2,-8]),
    [ring(-10,0,7,1.34,'长昼'),ring(10,0,7,0.70,'长夜')]),
  stage('glass-fair','town','棱镜与焰火',
    '稀有异械、焰火与基础角色同时登场。在有限预算内探索多种解法。',
    1025,'两处金色加速光圈',
    cast(['prism',0,-13],['spark',-6,-17],['cinder',6,-17],['blade',-4.5,-10],['blade',4.5,-10],['smokesuit',0,-20],['bow',0,-25],['guard',-2,-8],['guard',2,-16]),
    [ring(-11,3,5.5,1.35,'蝶翼'),ring(11,-3,5.5,1.35,'蝶翼')]),
  stage('moon-twins','plain','双重诅咒',
    '两名夜咒使会施加随目标生命变化的诅咒。本关可以对比大型角色与普通组合。',
    1100,'中间紫圈，两侧金圈',
    cast(['hex',-7.2,-18],['hex',7.2,-18],['eclipse',0,-22],['bell',-2.4,-14],['gong',2.4,-14],
      ['wisp',-9.6,-11],['wisp',9.6,-11],['guard',0,-10],['bow',0,-27],['spark',-2,-8],['guard',2,-16],['bow',-3,-23]),
    [ring(0,0,7,0.66,'月井'),ring(-15,-2,4,1.38,'碎月'),ring(15,2,4,1.38,'碎月')]),
  stage('two-comets','river','双重弧光',
    '两名弧光行者与支援同伴同时出现。稀有异械不是唯一解，试试其他体系。',
    1310,'三处交替的加速与减速光圈',
    cast(['pulse',-7.3,-20],['pulse',7.3,-20],['horn',0,-18],['sage',0,-24],
      ['guard',-5.11,-12],['guard',5.11,-12],['blade',-10.22,-13],['flint',10.22,-13],['spark',0,-31],['guard',-2,-8],['spark',2,-16],['bow',-3,-23]),
    [ring(-13,5,5,0.7,'暗星'),ring(0,0,5.5,1.40,'白星'),ring(13,-5,5,0.7,'暗星')]),
  stage('last-parade','hill','最终混战',
    '巨兽、焰火、魔法和稀有异械全部登场。检验你最喜欢的组合与操作方式。',
    1750,'四处交错的金色与紫色光圈',
    cast(['mammoth',-6.6,-14],['prism',6.6,-15],['gong',-3.65,-20],['mirror',4.38,-23],
      ['hex',-7.3,-25],['spark',8.03,-25],['skater',-11.7,-12],['skater',11.7,-12],['bow',0,-27],['thorn',0,-18],['blade',0,-10],['guard',-2,-8],['spark',2,-16],['bow',-3,-23]),
    [ring(-10,-5,5,1.38,'春响'),ring(10,-5,5,0.68,'余暑'),ring(-10,5,5,0.68,'秋默'),ring(10,5,5,1.38,'冬铃')])
]);

// Beginner-friendly sandbox: both teams start with equal-cost, mirrored performers.
// Emptying either side remains a player choice; no live state is stored here.
const sample = [
  ['guard',-7.2,8.8],['guard',-.5,7.4],['blade',5.2,8.7],['skater',12.2,10.4],
  ['sentinel',-13.5,12],['mammoth',-4.7,13.8],['frost',2.1,14.3],['giant',8.4,14.9],
  ['bow',-12,18],['spark',-5.6,19.1],['bell',-.8,18.4],['bow',5.1,20.1],['wisp',12.3,20],
  ['thorn',-9.6,23.2],['prism',.8,24.1],['oracle',8.7,24.5]
];
export const DEFAULT_SANDBOX = Object.freeze({
  map:'plain',
  blue:cast(...sample),
  red:cast(...sample.map(([type,x,z])=>[type,-x,-z]))
});

// Stable continuous coefficient; avoids a hard timing cliff at the rendered rim.
export function challengeFieldAt(level,x,z) {
  let deviation=0;
  for (const f of level?.fields??[]) {
    const d2=(x-f.x)**2+(z-f.z)**2;
    if (d2>=f.r*f.r) continue;
    const strength=Math.min(1,(1-Math.sqrt(d2)/f.r)/0.16);
    const d=(f.tempo-1)*strength;
    if (Math.abs(d)>Math.abs(deviation)) deviation=d;
  }
  return 1+deviation;
}
