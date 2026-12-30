"""Actual full-page Chromium desktop and iPad-touch smoke checks (software WebGL)."""
import functools,http.server,pathlib,threading,os,shutil,math,json,time
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass

def run():
    host=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
    threading.Thread(target=host.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{host.server_port}/index.html'
    groups=[]; errors=[]; failed=[]
    def passed(s):groups.append(s);print('PASS:',s,flush=True)
    def context(browser,**kw):
        ctx=browser.new_context(**kw);page=ctx.new_page()
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('response',lambda r: failed.append(f'{r.status}: {r.url}') if r.status>=400 else None)
        page.goto(url);page.wait_for_function('window.__WAR_V1__ != null',timeout=40000);page.wait_for_timeout(400)
        page.evaluate('async () => {window.T=await import("./vendor/three.module.min.js");window.W=__WAR_V1__;}')
        return ctx,page
    # Projection and hitbox probes select visible locations using actual current camera matrices.
    def get_pt(p,x,z,h=0):
        return p.evaluate('([x,z,h]) => { const v=new T.Vector3(x,h,z).project(W.camera); return [(v.x+1)*innerWidth/2, (1-v.y)*innerHeight/2] }',[x,z,h])
    def state(p):return p.evaluate('W.state')
    def clicked(p,sel):p.locator(sel+':visible').first.click(timeout=16000)
    def await_condition(p,cond):p.wait_for_function(cond,timeout=12000)
    def touch_unit(p,ctx,team=0):
        # Unit projection is updated exactly before dispatch; click only an unoccluded visible body.
        candidates=p.evaluate('''team=>W.sim.units.filter(u=>u.alive&&u.team===team).map(u=>{const v=new T.Vector3(u.x,u.y+u._type.height*.55,u.z).project(W.camera);const x=(v.x+1)*innerWidth/2,y=(1-v.y)*innerHeight/2;return {id:u.id,x,y,visible:document.elementFromPoint(x,y)?.id==='battlefield'};})''',team)
        print('unit projected:',candidates,flush=True)
        c=next(c for c in candidates if c['visible'])
        if ctx:p.touchscreen.tap(c['x'],c['y'])
        else:p.mouse.click(c['x'],c['y'])
        return c['id']
    with sync_playwright() as pw:
      browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN') or shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
      if not os.environ.get('QUICK_TOUCH'):
        ctx,p=context(browser,viewport={'width':1200,'height':800})
        if not os.environ.get('QUICK_CAMPAIGN_TOUCH'):
          assert state(p)['alive']==p.evaluate('async()=>{let d=(await import("./levels.js")).DEFAULT_SANDBOX;return [d.blue.length,d.red.length]}'),state(p);assert p.locator('#boot').is_hidden()
          p.screenshot(path='/tmp/war-desktop-qa.png');passed('sandbox boots with both sides, canvas WebGL')
          clicked(p,'[data-act=team][data-value="0"]');expected=state(p)['alive'][0]
          x,y=get_pt(p,8,0)
          print('placement at',x,y,p.evaluate('([x,y])=>document.elementFromPoint(x,y)?.outerHTML.slice(0,100)',[x,y]))
          p.mouse.click(x,y)
          assert state(p)['alive'][0]==expected+1,state(p)
          if p.locator('[data-act="remove"]').count():
            clicked(p,'[data-act="remove"]');assert state(p)['alive'][0]==expected
          passed('canvas deployment via desktop mouse')
          # UI map changes (not handlers). Surviving army should be preserved.
          for name in ('hill','town','river','plain'):
            p.get_by_label('选择沙盒地形').select_option(name);await_condition(p,f'W.state.mapId==="{name}"');assert state(p)['alive'][0]>0;assert state(p)['alive'][1]>0
          passed('all four maps switch without startup/runtime failure')
          clicked(p,'[data-act="clear"]');assert state(p)['alive'][0]==0
          x,y=get_pt(p,4,10);p.mouse.click(x,y);assert state(p)['alive'][0]==1,state(p)
          clicked(p,'[data-act="start"]');await_condition(p,'W.sim.phase==="battle"')
          clicked(p,'[data-act="pause"]');assert state(p)['paused'];start=state(p)['elapsed'];p.wait_for_timeout(300);assert state(p)['elapsed']==start
          clicked(p,'[data-act="pause"]');await_condition(p,f'W.state.elapsed>{start}')
          passed('clear, re-deploy, start and pause/resume')
          touch_unit(p,None,0);await_condition(p,'W.sim.possessedId!=null');assert p.locator('.zc-control-layer').is_visible()
          await_condition(p,'W.camera.position.y>0.2 && W.camera.position.y<8 && document.querySelector(".zc-view-fade").hidden');print('FPS eye',p.evaluate('W.camera.position.y'),flush=True)
          yaw0=p.evaluate('W.camera.getWorldDirection(new T.Vector3()).toArray()');p.mouse.move(720,420);p.mouse.down(button='right');p.mouse.move(920,420,steps=4);p.mouse.up(button='right')
          await_condition(p,f'Math.abs(W.camera.getWorldDirection(new T.Vector3()).x-({yaw0[0]}))>.03')
          p0=p.evaluate('W.sim.units.find(u=>u.id===W.sim.possessedId).z');p.keyboard.down('w');p.wait_for_timeout(900);p.keyboard.up('w');assert abs(p.evaluate('W.sim.units.find(u=>u.id===W.sim.possessedId).z')-p0)>.03
          p.screenshot(path='/tmp/war-desktop-fps-qa.png')
          p.keyboard.press('v');await_condition(p,'W.sim.possessedId==null');await_condition(p,'W.camera.position.y>15')
          passed('actual clickable model possession, FPS steering & movement, V exit')
          clicked(p,'[data-act="reset"]');await_condition(p,'W.sim.phase==="setup"')
        clicked(p,'[data-act="mode"][data-value="campaign"]');await_condition(p,'W.state.mode==="campaign"');assert state(p)['alive']==[0,3],state(p)
        clicked(p,'[data-act="next"]');await_condition(p,'W.state.mapId==="town"');assert state(p)['levelIndex']==1
        clicked(p,'[data-act="prev"]');await_condition(p,'W.state.mapId==="plain"');assert state(p)['levelIndex']==0
        x,y=get_pt(p,3,12);p.mouse.click(x,y);assert state(p)['alive'][0]==1,state(p)
        passed('campaign navigation, enemy preset, valid deployment')
        ctx.close()
      # iPad 11-inch landscape CSS size. No GPU/FPS claims, only interaction.
      ctx,p=context(browser,viewport={'width':1210,'height':834},device_scale_factor=1,has_touch=True,is_mobile=True)
      p.screenshot(path='/tmp/war-ipad-qa.png');assert p.evaluate('document.documentElement.scrollWidth===innerWidth')
      # Two-finger pinch without accidental units.
      session=ctx.new_cdp_session(p)
      def touch(phase,arr):session.send('Input.dispatchTouchEvent',{'type':phase,'touchPoints':[{'id':i,'x':x,'y':y} for i,x,y in arr]})
      cam0=p.evaluate('W.camera.position.length()');before=state(p)['alive'];touch('touchStart',[(0,430,340)]);touch('touchStart',[(0,430,340),(1,765,340)]);touch('touchMove',[(0,330,340),(1,865,340)]);touch('touchEnd',[])
      await_condition(p,f'W.camera.position.length()<{cam0-2}');assert state(p)['alive']==before
      passed('iPad two-finger observer pinch zoom without placement')
      clicked(p,'[data-act="start"]');touch_unit(p,ctx,0);await_condition(p,'W.sim.possessedId!=null');assert p.locator('.zc-control-layer').is_visible() and p.locator('.zc-stick').is_visible()
      await_condition(p,'W.camera.position.y>0.2&&W.camera.position.y<8&&document.querySelector(".zc-view-fade").hidden')
      pos0=p.evaluate('W.sim.units.find(u=>u.id===W.sim.possessedId).x');yaw=p.evaluate('W.camera.getWorldDirection(new T.Vector3()).x')
      r=p.locator('.zc-stick').bounding_box();jx=r['x']+r['width']/2;jy=r['y']+r['height']/2
      touch('touchStart',[(0,jx,jy)]);touch('touchMove',[(0,jx+30,jy-66)]);touch('touchStart',[(0,jx+30,jy-66),(1,740,405)]);touch('touchMove',[(0,jx+30,jy-66),(1,650,406)]);
      await_condition(p,'W.sim._input.forward>.4');print('Touch sim input',p.evaluate('W.sim._input'),flush=True)
      await_condition(p,f'Math.abs(W.camera.getWorldDirection(new T.Vector3()).x-({yaw}))>.03')
      await_condition(p,f'Math.abs(W.sim.units.find(u=>u.id===W.sim.possessedId).x-({pos0}))>.03');touch('touchEnd',[])
      p.screenshot(path='/tmp/war-ipad-fps-qa.png')
      clicked(p,'.zc-adjust');assert p.locator('.zc-calibrate').is_visible();p.locator('.zc-sens').press('End');assert p.evaluate('JSON.parse(localStorage.getItem("zhanju.camera.input.v1")).sens')==1.8;clicked(p,'.zc-adjust')
      clicked(p,'[data-act="exitPossess"]');await_condition(p,'W.sim.possessedId==null');assert p.locator('.zc-control-layer').is_hidden()
      passed('iPad clickable possession, two-thumb moving/looking, sensitivity, UI exit')
      ctx.close();browser.close()
    host.shutdown();assert not errors,errors;assert not failed,failed
    print(f'PASS {len(groups)} groups; no JS exceptions or HTTP failures.')
if __name__=='__main__':run()
