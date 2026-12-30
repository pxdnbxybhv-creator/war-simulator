"""Browser E2E for the playable campaign. Localhost only. Requires Playwright + Chromium."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os, shutil
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def run():
    host = ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=str(ROOT)))
    Thread(target=host.serve_forever,daemon=True).start()
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        ctx=browser.new_context(viewport={'width':1112,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1)
        pg=ctx.new_page(); problems=[]
        pg.on('pageerror',lambda e:problems.append(str(e)))
        pg.on('response',lambda r:problems.append(f'{r.status} {r.url}') if r.status>=400 else None)
        pg.goto(f'http://127.0.0.1:{host.server_port}/')
        pg.wait_for_function('window.__WAR_V1__ !== undefined && document.querySelector("#boot").hidden', timeout=45000)
        ev=pg.evaluate
        # The same entry point a player uses, no synthetic game data or mocked renderer.
        def touch(act):
            pg.locator(act).tap(timeout=25000)
        touch('[data-act="mode"][data-value="campaign"]')
        manifests = ev("async()=>{let {LEVELS}=await import('./levels.js');return LEVELS.map(l=>[l.name,l.map,l.budget,l.enemy.length])}")
        for i,(name,board,budget,count) in enumerate(manifests):
          if i:touch('[data-act="next"]')
          state=ev('window.__WAR_V1__.state')
          assert state['levelIndex']==i and state['mapId']==board and state['alive']==[0,count],(state,count)
          assert ev('__WAR_V1__.sim.units.every(u=>u.team===1 && Math.cos(u.yaw)>.99)'), 'red starting facing not +Z'
          assert pg.locator('.w-op-title h1').inner_text()==name
          assert pg.locator('.w-map-lock').is_visible()
          assert int(pg.locator('.w-budget strong').inner_text().replace(',',''))==budget
        assert pg.locator('[data-act="next"]').is_disabled()
        # Reset through exposed mode switch buttons rather than reloading.
        touch('[data-act="mode"][data-value="sandbox"]')
        touch('[data-act="mode"][data-value="campaign"]')
        assert pg.locator('[data-act="prev"]').is_disabled()
        touch('[data-act="start"]')
        assert ev('__WAR_V1__.sim.phase')=='setup'
        # Find visible field positions on the actual canvas and exercise touch placement.
        pg.evaluate("""async()=>{
            const {Vector3}=await import('./vendor/three.module.min.js');
            window.tryGrid=(side,need)=>{
              const {camera,sim}=window.__WAR_V1__,out=[];camera.updateMatrixWorld(true);
              for(const z0 of [10,16,22])for(const x of [-8,-4,0,4,8,12,-12,16,-16]){
                const z=z0*side;
                if(sim.units.some(u=>Math.hypot(u.x-x,u.z-z)<3))continue;
                const v=new Vector3(x,sim.terrainHeight(x,z),z).project(camera);
                const cx=Math.round((v.x+1)*innerWidth/2),cy=Math.round((1-v.y)*innerHeight/2);
                if(document.elementFromPoint(cx,cy)?.id==='battlefield')out.push([cx,cy]);
                if(out.length===need)return out;
              }return out;
            };
          }""")
        def fieldTap(side):
            positions=ev('tryGrid('+str(side)+',1)')
            assert positions,'No exposed formation point found'
            pg.touchscreen.tap(*positions[0])
        touch('[data-act="unit"][data-value="guard"]')
        fieldTap(-1);assert ev('__WAR_V1__.state.alive[0]')==0
        for k in range(6):
          fieldTap(1)
          assert ev('__WAR_V1__.state.alive[0]')==1+k
          assert ev('''()=>{const us=__WAR_V1__.sim.units;return us.every(u=>{const opp=us.filter(v=>v.team!==u.team);const dx=opp.reduce((s,v)=>s+v.x,0)/opp.length-u.x,dz=opp.reduce((s,v)=>s+v.z,0)/opp.length-u.z;return (Math.sin(u.yaw)*dx+Math.cos(u.yaw)*dz)/Math.hypot(dx,dz)>.995;});}'''), 'formation did not face opposing team center'
        fieldTap(1);assert ev('__WAR_V1__.state.alive[0]')==6
        assert pg.locator('.w-budget strong').inner_text()=='30'
        touch('[data-act="start"]')
        assert ev('__WAR_V1__.sim.phase')=='battle'
        # Accelerate the *real* simulation, not its result. Await UI normal render.
        result=ev("""()=>{const s=__WAR_V1__.sim;for(let k=0;k<5000&&s.phase==='battle';k++)s.step(.1);return {phase:s.phase,winner:s.winner};}""")
        assert result['phase']=='over',result
        pg.locator('.w-result').wait_for(state='visible',timeout=12000)
        assert pg.locator('.w-result h2').inner_text()==('挑战成功' if result['winner']==0 else '挑战失败')
        if result['winner']==0:
            touch('[data-act="advance"]'); assert ev('__WAR_V1__.state.levelIndex')==1
        else:
            touch('.w-result [data-act="reset"]');assert ev('__WAR_V1__.state.alive[0]')==6
        assert not problems,problems
        print('PASS 8 campaign maps/presets with terrain and budget; touch placement bounds; budget ceiling; battle, result, next/replay. No page or HTTP errors. Simulated tablet; no physical FPS claim.')
        browser.close()
    finally:host.shutdown();host.server_close()
if __name__=='__main__':run()
