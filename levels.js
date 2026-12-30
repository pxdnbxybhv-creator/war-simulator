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
  stage('first-bell','plain','风过空坛',
    '风把三面旧旗吹响了。先用一小袋军势选几位同行者，开战后点一位，亲手走进故事。',
    420,'旧圆坛 · 无符纹',
    cast(['guard',-3,-12],['guard',3,-12],['bow',0,-18])),
  stage('drum-market','town','雾鼓集市',
    '散场后还有人守着一盏鼓灯。雾中的小队会互相照顾，人数并不是唯一值得数的东西。',
    580,'单枚金纹 · 圆坛中心的动作回复较快',
    cast(['sentinel',-4,-11],['guard',0,-10],['guard',4,-11],['bell',0,-15],['skater',-5,-16],['skater',5,-16]),
    [ring(0,0,6,1.32,'回声')]),
  stage('white-tusk','hill','长牙负雪',
    '霜原猛犸驮来了一场小雪。小小的月咒在庞然大物身上格外醒目。你愿意用什么和它换？',
    680,'两弯紫纹 · 符圈内的动作回复较慢',
    cast(['mammoth',0,-12],['frost',6,-17],['skater',-6,-15],['thorn',-1,-21]),
    [ring(-7,0,5,0.72,'雪影'),ring(7,0,5,0.72,'雪影')]),
  stage('star-lantern','river','提灯人为谁等',
    '岩脊巨人最后一个走出拱门；大家早就为它留了一盏星灯。对面阵容的心脏，未必是个头最大的那位。',
    850,'东西两盏灯 · 金纹加快，紫纹放慢',
    cast(['giant',2,-15],['oracle',-3,-18],['guard',-7,-12],['guard',7,-11],['ribbon',2,-23],['guard',-2,-8]),
    [ring(-10,0,7,1.34,'长昼'),ring(10,0,7,0.70,'长夜')]),
  stage('glass-fair','town','玻璃游园会',
    '棱镜守卫带来了漂亮的光，焰彩师带来了热闹。这是一场看似昂贵的巡游，可每一份光都有军势的代价。',
    1025,'蝶形双光斑 · 两枚金纹错开',
    cast(['prism',0,-13],['spark',-6,-17],['cinder',6,-17],['blade',-4.5,-10],['blade',4.5,-10],['smokesuit',0,-20],['bow',0,-25],['guard',-2,-8],['guard',2,-16]),
    [ring(-11,3,5.5,1.35,'蝶翼'),ring(11,-3,5.5,1.35,'蝶翼')]),
  stage('moon-twins','plain','月井双生',
    '两位夜咒使在井口分走同一个月亮。月纹喜欢大个子：把军势都花在一人身上之前，不妨再看一眼名册。',
    1100,'井心紫纹 · 两侧回声金纹',
    cast(['hex',-7.2,-18],['hex',7.2,-18],['eclipse',0,-22],['bell',-2.4,-14],['gong',2.4,-14],
      ['wisp',-9.6,-11],['wisp',9.6,-11],['guard',0,-10],['bow',0,-27],['spark',-2,-8],['guard',2,-16],['bow',-3,-23]),
    [ring(0,0,7,0.66,'月井'),ring(-15,-2,4,1.38,'碎月'),ring(15,2,4,1.38,'碎月')]),
  stage('two-comets','river','两颗彗星',
    '两位弧光行者穿过古拱门，并不是来接管整个时代的。军势只够买少数明星时，谁来填满余下的位置？',
    1310,'折线星纹 · 三个光斑流过圆坛',
    cast(['pulse',-7.3,-20],['pulse',7.3,-20],['horn',0,-18],['sage',0,-24],
      ['guard',-5.11,-12],['guard',5.11,-12],['blade',-10.22,-13],['flint',10.22,-13],['spark',0,-31],['guard',-2,-8],['spark',2,-16],['bow',-3,-23]),
    [ring(-13,5,5,0.7,'暗星'),ring(0,0,5.5,1.40,'白星'),ring(13,-5,5,0.7,'暗星')]),
  stage('last-parade','hill','万旗归潮',
    '最后一场巡游没有唯一的主角。古老的长牙、冒烟的鼓和未来的光站在一起；这一回，你来为他们编排谢幕。',
    1750,'暮色大圆坛 · 四季相间的符圈',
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
