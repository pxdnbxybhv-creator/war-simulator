"""Actual browser layouts and hit-testing for the V0.4 aesthetic update.
Screenshots use the real WebGL page, not isolated UI mockups. Test fixture
only shortens the time to first-person for the range display check.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import os, shutil, math, json
ROOT=Path(__file__).resolve().parents[1]
class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass
# Test items that should always be accessible in setup. Roster siblings are allowed to
# be scrolled horizontally; the first visible card, stable era tabs and scroll affordances must work.
SETUP=[
 '[data-act="mode"][data-value="campaign"]','[data-act="mode"][data-value="sandbox"]',
 '.w-audio-btn','.w-settings-btn','.w-help-btn','[data-act="start"]',
 '[data-act="team"][data-value="0"]','[data-act="team"][data-value="1"]',
 '[data-act="era"][data-value="classic"]','[data-act="era"][data-value="powder"]',
 '[data-act="era"][data-value="magic"]','[data-act="era"][data-value="modern"]',
 '[data-act="fold"]','[data-act="clear"]','[data-act="reset"]'
]
HIT="""sels=>{
 const fails=[];for(const sel of sels){
 const e=[...document.querySelectorAll(sel)].find(q=>{const r=q.getBoundingClientRect();return r.width>0&&r.height>0&&getComputedStyle(q).visibility!=='hidden';});
 if(!e){fails.push([sel,'missing-or-hidden']);continue;}
 const r=e.getBoundingClientRect(),x=r.left+r.width/2,y=r.top+r.height/2,h=document.elementFromPoint(x,y);
 if(r.left < -1||r.top < -1||r.right>innerWidth+1||r.bottom>innerHeight+1)fails.push([sel,'clipped',Math.round(r.left),Math.round(r.top),Math.round(r.right),Math.round(r.bottom)]);
 else if(!h||!e.contains(h))fails.push([sel,'occluded',h?.outerHTML.slice(0,155)||'none']);
 }return fails;
}"""
def run():
    host=ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=str(ROOT)))
    Thread(target=host.serve_forever,daemon=True).start()
    failures=[];screens=[];all_errors=[]
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        for name,w,h,touch in [('desktop',1280,800,False),('ipad',1194,834,True),('phone',390,844,True),('phone-land',844,390,True)]:
          ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=1,is_mobile=touch,has_touch=touch)
          p=ctx.new_page();errors=[]
          p.on('pageerror',lambda e:errors.append(str(e)))
          p.on('response',lambda r:errors.append(f'{r.status}: {r.url}') if r.status>=400 else None)
          p.goto(f'http://127.0.0.1:{host.server_port}/');ev=p.evaluate
          def wait(c,timeout=35000):p.wait_for_function(c,timeout=timeout)
          def click(s):
              q=p.locator(s+':visible').first
              if touch:q.tap(timeout=13000)
              else:q.click(timeout=13000)
          def shot(label):
              path=f'/tmp/war-v04-{name}-{label}.png';p.screenshot(path=path);screens.append(path)
          def probe(sels,context):
              fail=ev(HIT,sels)
              if fail:failures.extend((name,context,e) for e in fail)
          try:
            wait('window.__WAR_V1__!=null&&document.querySelector("#boot").hidden',45000)
            ev('async()=>{window.W=__WAR_V1__;window.T=await import("./vendor/three.module.min.js");}')
            assert ev('document.documentElement.scrollWidth<=innerWidth&&document.documentElement.scrollHeight<=innerHeight')
            p.wait_for_timeout(180)
            wait('document.querySelectorAll(".w-roster .w-portrait-ready").length===32')
            shot('setup');probe(SETUP,'setup')
            atlas=ev("""async()=>{const {PORTRAIT_ATLAS,PORTRAIT_IDS}=await import('./unit-portraits.js');
               const im=new Image();im.src=PORTRAIT_ATLAS.url;try{await im.decode()}catch{return {ok:false}};
               const entries=PORTRAIT_IDS.map(id=>{const q=document.querySelector('[data-act=unit][data-value='+id+']');const els=q?[q,...q.querySelectorAll('*')]:[];
                 const st=els.map(el=>getComputedStyle(el)).find(s=>s.backgroundImage.includes('unit-portraits'));
                 return [id,st?.backgroundImage||'',st?.backgroundPosition||''];});
               return {ok:im.naturalWidth===1152&&im.naturalHeight===576,entries,distinct:new Set(entries.map(x=>x[2])).size};
            }""")
            assert atlas['ok'] and atlas['distinct']==32 and all(e[1] for e in atlas['entries']),{k:v for k,v in atlas.items() if k!='entries'}
            print('PASS portrait loaded, 32 card cells',name,flush=True)
            # Open/close settings and verify the health toggle does not get clipped.
            click('.w-settings-btn');probe(['button[data-act="healthBars"]','.w-settings-panel [data-act="settings"]'],'settings')
            click('button[data-act="healthBars"]')
            wait('W.state.sandboxHealthBars===false')
            click('.w-settings-panel [data-act="settings"]')
            # Campaign selection and actual ground deployment.
            click('[data-act="mode"][data-value="campaign"]');wait('W.state.mode==="campaign"&&W.state.alive[1]===3')
            wait('Number(document.querySelector("#combat-hud").dataset.healthBars)===3')
            click('[data-act="unit"][data-value="guard"]')
            loc=ev("""()=>{W.camera.updateMatrixWorld(true);for(const z of [10,16,21,5,28])for(const x of [0,-4,4,-8,8,14,-14,20,-20]){
               const v=new T.Vector3(x,W.sim.terrainHeight(x,z),z).project(W.camera),px=(v.x+1)*innerWidth/2,py=(1-v.y)*innerHeight/2;
               if(document.elementFromPoint(px,py)?.id==='battlefield')return [px,py];
            }return null;}""")
            if loc is None:
                failures.append((name,'campaign','no visible own deployment region'))
            else:
                (p.touchscreen.tap if touch else p.mouse.click)(*loc)
                wait('W.state.alive[0]===1&&W.state.cost[0]===65')
            shot('campaign')
            click('[data-act="mode"][data-value="sandbox"]');wait('W.state.mode==="sandbox"')
            # Existing sandbox budget and map controls are still functional; test on landscape desktop/tablet.
            if name in ('desktop','ipad'):
              p.locator('select[data-act="map"]').select_option('river');wait('W.state.mapId==="river"')
              p.locator('select[data-act="map"]').select_option('plain');wait('W.state.mapId==="plain"')
            # Test first-person collision-free, using legal lightweight fixture.
            ev("""()=>{W.handlers.mode('sandbox');W.sim.reset();
                 window.owned=W.sim.addUnit('giant',0,0,7).id; W.sim.addUnit('guard',1,0,-35);}""")
            p.wait_for_timeout(350);click('[data-act="start"]');wait('W.sim.phase==="battle"')
            pt=ev("""()=>{const u=W.sim.units.find(v=>v.id===owned);W.camera.updateMatrixWorld(true);const v=new T.Vector3(u.x,u.y+u._type.height*.55,u.z).project(W.camera);return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]}""")
            if ev('pt=>document.elementFromPoint(...pt)?.id',pt)=='battlefield':
              (p.touchscreen.tap if touch else p.mouse.click)(*pt)
            else:
              raise RuntimeError(f'player model occluded by UI at {pt}')
            wait('W.sim.possessedId===owned&&W.rangeRings.getStats().visible')
            # Range values come from actual possessed unit, only two mesh guides alive.
            rr=ev("""()=>({stats:W.rangeRings.getStats(),basic:W.scene.getObjectByName('Own basic action range')?.visible,skill:W.scene.getObjectByName('Own skill range')?.visible})""")
            assert rr['basic'] and rr['skill'] and rr['stats']['info']['attack']==3.75 and rr['stats']['info']['skill']==5.2,rr
            probe(['[data-act="exitPossess"]','.zc-adjust']+(['.zc-main-action','.zc-power'] if touch else []),'first-person')
            assert p.locator('.w-health').is_visible()
            shot('first-person')
            click('[data-act="exitPossess"]');wait('W.sim.possessedId===null&&!W.rangeRings.getStats().visible')
            print(f'PASS real page {name}: settings, deploy, HP rules, first-person/ranges/exit',flush=True)
          except Exception as e:
            failures.append((name,'execution',str(e).splitlines()[0]))
            try:shot('failure')
            except:pass
          all_errors.extend((name,e) for e in errors);ctx.close()
        b.close()
    finally:host.shutdown();host.server_close()
    print('Screenshots:',json.dumps(screens),flush=True)
    if failures or all_errors:
        print('ISSUES:',json.dumps(failures+all_errors,ensure_ascii=False,indent=2),flush=True);raise AssertionError('See issue list')
    print('PASS responsive setup and possession controls at 4 viewport sizes; zero errors.')
if __name__=='__main__':run()
