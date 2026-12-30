// Small original procedural arcade foley. No recordings, songs, or network assets.
export function createArcadeAudio(){
 let ctx=null,master=null,noise=null,last=0,enabled=true;
 try{enabled=localStorage.getItem('war.audio.v2')!=='off'}catch{}
 const all=new Set();
 function unlock(){
   if(!enabled)return;
   try {
     if(!ctx){const C=window.AudioContext||window.webkitAudioContext;if(!C)return;ctx=new C();master=ctx.createGain();master.gain.value=.34;master.connect(ctx.destination);
       noise=ctx.createBuffer(1,Math.max(1,Math.floor(ctx.sampleRate*.2)),ctx.sampleRate);
       const d=noise.getChannelData(0);let seed=53791;for(let k=0;k<d.length;k++){seed=(Math.imul(seed,1664525)+1013904223)|0;d[k]=((seed>>>0)/4294967296)*2-1;}
     }
     if(ctx.state==='suspended')ctx.resume().catch(()=>{});
   }catch{}
 }
 function setEnabled(value){enabled=!!value;try{localStorage.setItem('war.audio.v2',enabled?'on':'off')}catch{}if(master)master.gain.value=enabled?.34:0;if(enabled)unlock();return enabled}
 function active(node){all.add(node);node.onended=()=>{all.delete(node);try{node.disconnect()}catch{}}}
 function tone(freq,to,volume,duration,shape='sine'){
   if(!ctx||ctx.state!=='running'||all.size>=24)return;const time=ctx.currentTime;
   const osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=shape;osc.frequency.setValueAtTime(Math.max(30,freq),time);osc.frequency.exponentialRampToValueAtTime(Math.max(20,to),time+duration);
   gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(Math.max(.001,volume),time+.013);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);osc.connect(gain);gain.connect(master);active(osc);osc.start(time);osc.stop(time+duration+.015);
 }
 function burst(freq,volume,duration,type='bandpass'){
   if(!ctx||ctx.state!=='running'||all.size>=24)return;const time=ctx.currentTime,src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
   src.buffer=noise;filter.type=type;filter.frequency.value=freq;filter.Q.value=.8;gain.gain.setValueAtTime(Math.max(.001,volume),time);gain.gain.exponentialRampToValueAtTime(.0001,time+duration);src.connect(filter);filter.connect(gain);gain.connect(master);active(src);src.start(time);src.stop(time+duration+.01);
 }
 let lastPlay=0;
 const cue=(kind,near)=>{const v=near?1:.22;
   if(kind==='clash'||kind==='hit'||kind==='strike'){burst(1100,.28*v,.1);tone(160,65,.13*v,.18,'triangle')}
   else if(kind==='swing'||kind==='miss'||kind==='basic_miss'){burst(850,.12*v,.12,'highpass');tone(220,110,.04*v,.12,'triangle')}
   else if(kind==='bloom'){burst(1900,.17*v,.15);tone(320,100,.11*v,.20,'triangle')}
   else if(kind==='frost'){burst(2800,.12*v,.12,'highpass');tone(1050,600,.09*v,.21)}
   else if(kind==='hex'){tone(270,115,.14*v,.24,'triangle');tone(510,330,.07*v,.18)}
   else if(kind==='mend'||kind==='heal'){tone(640,920,.1*v,.23);tone(850,1120,.05*v,.22)}
   else if(kind==='skill'){tone(440,730,.12*v,.2,'triangle');tone(900,1220,.07*v,.28);burst(1500,.08*v,.15)}
   else if(kind==='arc'||kind==='ranged'){tone(670,290,.09*v,.15,'triangle');burst(2200,.065*v,.09)}
   else if(kind==='out'){tone(180,85,.09*v,.25)}
   else if(kind==='order'){tone(480,360,.08*v,.15)}
 };
 function update(events,possessedId){
   if(!events?.length)return;let count=0;const now=performance.now();
   for(const e of events){if(!Number.isFinite(e.id)||e.id<=last)continue;last=e.id;
     if(!enabled||!ctx||ctx.state!=='running')continue;
     const near=possessedId!=null&&(e.sourceId===possessedId||e.targetId===possessedId);
     if(!near&&(count>=2||now-lastPlay<90))continue;
     if(!['clash','hit','strike','swing','miss','basic_miss','bloom','frost','hex','mend','skill','arc','ranged','out','order'].includes(e.kind))continue;
     cue(e.kind,near);count++;lastPlay=now;
   }
 }
 return {unlock,update,reset(){last=0;lastPlay=0},setEnabled,get enabled(){return enabled},dispose(){try{ctx?.close()}catch{}ctx=null}};
}
