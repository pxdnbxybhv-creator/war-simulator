"""V0.3 browser UI/HUD plus exact HP settlement tests using local isolated game.
The actual Canvas2D glyph text is logged for an independent visual-value check. The
simulation resolves ordinary actions; only the test fixture is initialized precisely.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os, shutil
ROOT=Path(__file__).resolve().parents[1]
class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def run():
    host=ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=str(ROOT)))
    Thread(target=host.serve_forever,daemon=True).start()
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=b.new_context(viewport={'width':1112,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True)
        ctx.add_init_script("""(()=>{
          const orig=CanvasRenderingContext2D.prototype.fillText;
          window.actualDamageText=[];
          CanvasRenderingContext2D.prototype.fillText=function(text,...args){
            if(this.canvas.id==='combat-hud'){
              actualDamageText.push({text:String(text),at:performance.now(),args:args.slice(0,2)});
              if(actualDamageText.length>2000)actualDamageText.splice(0,1000);
            }
            return Reflect.apply(orig,this,[text,...args]);
          };
        })();""")
        p=ctx.new_page(); errors=[]
        p.on('pageerror',lambda e:errors.append(str(e)))
        p.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
        p.goto(f'http://127.0.0.1:{host.server_port}/')
        ev=p.evaluate
        def wait(js,ms=35000):p.wait_for_function(js,timeout=ms)
        def tap(sel):p.locator(sel+':visible').first.tap(timeout=24000)
        def init():
            wait('window.__WAR_V1__ != null && document.getElementById("combat-hud")',45000)
            ev('window.W=__WAR_V1__;')
        init()
        assert ev("""async()=>{const {UNIT_TYPES}=await import('./units.js');return UNIT_TYPES.length===32&&UNIT_TYPES.every(t=>{const el=document.querySelector('[data-act=unit][data-value='+t.id+']');return el&&[1,2,3,4,5].includes(t.tier)&&el.querySelector('.w-rank span')?.textContent==='T'+t.tier&&el.querySelectorAll('.w-rank i.lit').length===t.tier;});}""")
        print('PASS all 32 visible roster tier labels match rules metadata',flush=True)
        bar='button[data-act="healthBars"]'
        def toggle():
            tap('.w-settings-btn')
            tap(bar)
            expected='true' if Wstate(ev)['sandboxHealthBars'] else 'false'
            assert p.locator(bar).get_attribute('aria-checked')==expected
            tap('.w-settings-panel [data-act="settings"]')
            assert ev('(()=>{const e=document.querySelector(".w-settings-layer");return e.hidden||(e.inert&&getComputedStyle(e).pointerEvents==="none");})()'), 'closing overlay still intercepts pointer input'
        def bars():return ev('Number(document.querySelector("#combat-hud").dataset.healthBars)')
        wait('Number(document.querySelector("#combat-hud").dataset.healthBars)>0')
        # New sandbox sessions can toggle bars at run time, and the preference survives reload.
        toggle();wait('W.state.sandboxHealthBars===false && Number(document.querySelector("#combat-hud").dataset.healthBars)===0')
        assert ev('localStorage.getItem("war.sandbox.health.v3")')=='off'
        tap('[data-act="mode"][data-value="campaign"]')
        wait('W.state.mode==="campaign" && Number(document.querySelector("#combat-hud").dataset.healthBars)===W.state.alive[1]')
        assert Wstate(ev)['alive'][0]==0 and bars()==3
        # Use the actual next/prev controls directly across the animated mode/map transition.
        tap('[data-act="next"]')
        wait('W.state.levelIndex===1 && W.state.mapId==="town"')
        tap('[data-act="prev"]')
        wait('W.state.levelIndex===0 && W.state.mapId==="plain"')
        assert not errors,errors
        print('PASS mandatory enemy HP bars and responsive navigation during transition',flush=True)
        tap('[data-act="mode"][data-value="sandbox"]')
        wait('W.state.mode==="sandbox" && Number(document.querySelector("#combat-hud").dataset.healthBars)===0')
        p.reload();init();wait('W.state.sandboxHealthBars===false && Number(document.querySelector("#combat-hud").dataset.healthBars)===0')
        toggle();wait('W.state.sandboxHealthBars && Number(document.querySelector("#combat-hud").dataset.healthBars)>0')
        assert ev('localStorage.getItem("war.sandbox.health.v3")')=='on'
        print('PASS sandbox toggles persist independently of campaign',flush=True)
        # Exact replayable edge cases. No production code or damage formula overridden.
        settlement=ev("""async()=>{
          const {BattleSim}=await import('./sim.js');
          const close=(a,b)=>Math.abs(a-b)<1e-7;
          const over=new BattleSim();
          const a=over.addUnit('giant',0,-1.6,2), b=over.addUnit('giant',0,1.6,2), t=over.addUnit('guard',1,0,0);
          t.hp=3;over.start();over.setPossessed(t.id);a._cd=b._cd=0;a._skill=b._skill=99;
          for(let k=0;k<20&&t.alive;k++)over.step(1/30);
          const ds=over.events.filter(e=>e.kind==='damage'&&e.targetId===t.id);
          if(t.hp!==0||ds.length!==1||!close(ds[0].amount,3)||ds[0].sourceIds.length!==2)
            throw Error('overkill check: '+JSON.stringify({hp:t.hp,ds}));
          // Heal and two damage sources resolve on the same tick with high vitality.
          const mix=new BattleSim();
          const u=mix.addUnit('guard',0,0,0),heal=mix.addUnit('oracle',0,2.1,0),
                d=mix.addUnit('bow',1,0,-5),d2=mix.addUnit('bow',1,-3,-6);
          u.hp=80;mix.start();mix.setPossessed(u.id);
          heal._cd=d._cd=d2._cd=0;heal._skill=d._skill=d2._skill=99;
          // Capture every tick and compare every unit against its own net change.
          let checked=0;const kinds={};
          for(let k=0;k<60&&mix.phase==='battle';k++){
            const before=new Map(mix.units.map(v=>[v.id,v.hp])),cursor=mix.events.at(-1)?.id||0;
            mix.step(1/30);
            const net=mix.events.filter(e=>e.id>cursor&&['damage','heal'].includes(e.kind));
            for(const v of mix.units){
              const ch=v.hp-before.get(v.id), list=net.filter(e=>e.targetId===v.id);
              if(Math.abs(ch)<1e-7){if(list.length)throw Error('zero event');continue;}
              if(list.length!==1||!close(list[0].amount,Math.abs(ch))||list[0].kind!==(ch<0?'damage':'heal')||
                !close(list[0].hpBefore,before.get(v.id))||!close(list[0].hpAfter,v.hp))
                throw Error('HP net mismatch '+JSON.stringify({ch,list}));
              checked++;kinds[list[0].kind]=(kinds[list[0].kind]||0)+1;
            }
          }
          const first=mix.events.find(e=>e.kind==='damage'&&e.targetId===u.id);
          if(!kinds.damage||!kinds.heal||!close(first.amount,14.5)||first.sourceIds.length!==2)
            throw Error('simultaneous 28.5 damage minus 14 healing was not reconciled: '+JSON.stringify({kinds,first}));
          if(!checked)throw Error('no settlement exercised');
          return {checked,kinds,overkill:ds[0]};
        }""")
        print('PASS exact overkill and simultaneous reconciliation',settlement,flush=True)
        # Show actual floating damage through the live renderer, not an injected HUD event.
        observed=ev("""()=>{
          W.handlers.mode('sandbox');W.sim.reset();
          const a=W.sim.addUnit('giant',0,0,3), t=W.sim.addUnit('guard',1,0,0), far=W.sim.addUnit('guard',1,0,-31);
          t.hp=7;W.handlers.start();a._cd=0;a._skill=99;t._skill=99;far._skill=99;
          window.actualDamageText=[];
          // Resolve in one JS task so the reference HP cannot race the animation frame.
          for(let k=0;k<20&&t.alive;k++)W.sim.step(1/30);
          const e=W.sim.events.find(e=>e.kind==='damage'&&e.targetId===t.id);
          if(!e||e.amount!==7||t.hp!==0)throw Error('live HP fixture did not settle');
          return e;
        }""")
        wait('Number(document.querySelector("#combat-hud").dataset.damageNumbers)>0')
        wait('window.actualDamageText.some(x=>x.text==="−7")')
        assert observed['amount']==7 and observed['hpAfter']==0 and observed['hpBefore']==7
        p.screenshot(path='/tmp/war-v03-damage-qa.png')
        assert ev("()=>{const names=[];W.scene.traverse(o=>{if(o.name.startsWith('FX · '))names.push(o.name.slice(5));});return names.length===8&&['spark','dust','petal','slash','snow','shield','cross','glow'].every(n=>names.includes(n));}"), 'obsolete floor-wave pool was not removed'
        print('PASS real damage event → exact visible Canvas2D damage value 7; obsolete floor waves absent',flush=True)
        # HUD must be non-interactive: placement/possession taps pass through.
        assert ev('getComputedStyle(document.querySelector("#combat-hud")).pointerEvents')=='none'
        assert not errors,errors
        b.close()
    finally:host.shutdown();host.server_close()
def Wstate(ev):return ev('W.state')
if __name__=='__main__':run()
