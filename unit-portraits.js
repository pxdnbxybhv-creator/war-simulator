// Original in-game miniature portraits, rendered offline into one alpha atlas.
// Order is fixed to the atlas, not inferred from the potentially changing roster.
export const PORTRAIT_ATLAS = Object.freeze({columns:8,rows:4,cell:144,url:new URL('./assets/unit-portraits.webp',import.meta.url).href});
export const PORTRAIT_IDS=Object.freeze([
 'guard','blade','bow','giant','mammoth','spark','bell','frost',
 'hex','oracle','pulse','prism','sentinel','skater','horn','oak',
 'ibex','cinder','lantern','ribbon','drumtower','flint','smokesuit','gong',
 'firebird','thorn','sage','mirror','wisp','golem','elk','eclipse'
]);
export const UNIT_PORTRAITS=Object.freeze(Object.fromEntries(PORTRAIT_IDS.map((id,i)=>{
 const col=i%PORTRAIT_ATLAS.columns,row=Math.floor(i/PORTRAIT_ATLAS.columns);
 return [id,Object.freeze({col,row,x:col/(PORTRAIT_ATLAS.columns-1)*100,y:row/(PORTRAIT_ATLAS.rows-1)*100})];
})));
export function portraitStyle(id){
 const p=Object.hasOwn(UNIT_PORTRAITS,id)?UNIT_PORTRAITS[id]:null;
 return p?`background-image:url(${PORTRAIT_ATLAS.url});background-size:800% 400%;background-position:${p.x}% ${p.y}%;background-repeat:no-repeat`:'';
}
