"""Integration tests: V0.2 two touch schemes plus distinctly simulated and presented actions.
Actual Chromium canvas input, local test match only. Fast deterministic setup through public
debug hooks, real simulation and controls for all movement/attack/cast behavior. No physical FPS claim.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import os, shutil, math
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Silent(SimpleHTTPRequestHandler):
    def log_message(self,*args): pass

def run():
  host=ThreadingHTTPServer(('127.0.0.1',0),partial(Silent,directory=str(ROOT)))
  Thread(target=host.serve_forever,daemon=True).start()
  try:
    with sync_playwright() as pw:
      browser=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
      ctx=browser.new_context(viewport={'width':1112,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1)
      p=ctx.new_page();errors=[]; p.on('pageerror',lambda e:errors.append(str(e)));p.on('response',lambda r:errors.append(f'{r.status} {r.url}') if r.status>=400 else None)
      p.goto(f'http://127.0.0.1:{host.server_port}/')
      def wait(js,ms=30000):p.wait_for_function(js,timeout=ms)
      wait('window.__WAR_V1__ != null',45000)
      ev=p.evaluate
      ev('async()=>{ window.T=await import("./vendor/three.module.min.js"); window.W=__WAR_V1__; }')
      # Touch via CDP to preserve independent pointers (no synthetic DOM click).
      session=ctx.new_cdp_session(p)
      def send(phase,arr):
        session.send('Input.dispatchTouchEvent',{'type':phase,'touchPoints':[{'id':i,'x':x,'y':y} for i,x,y in arr]})
      def gesture(n,dx,dy):
        base=[(0,590,380)] if n==1 else [(0,430,350),(1,700,350)]
        hit=ev('pts=>pts.map(([id,x,y])=>document.elementFromPoint(x,y)?.id)',base)
        assert hit==['battlefield']*n,hit
        send('touchStart',[base[0]])
        if n==2:send('touchStart',base)
        send('touchMove',[(i,x+dx,y+dy) for i,x,y in base])
      def release():
        send('touchEnd',[])
        wait('Math.hypot(W.sim._input.forward,W.sim._input.strafe)<.001')
      def tap(sel):p.locator(sel+':visible').first.tap(timeout=30000)
      def start_duel(enemyZ=-36):
        # Narrow, reproducible legal test setup. The actual mode, start, touch-pick,
        # state transitions, skills and geometry remain game code.
        pid=ev('''enemyZ=>{
          W.handlers.mode("sandbox");W.sim.reset();
          let u=W.sim.addUnit("giant",0,0,8),r=W.sim.addUnit("giant",1,0,enemyZ);
          if(!u||!r)throw Error('setup failed');
          window.subject=u.id; window.target=r.id;
          window.me=()=>W.sim.units.find(u=>u.id===subject);
          window.foe=()=>W.sim.units.find(u=>u.id===target);
          return subject;
        }''',enemyZ)
        # Wait actual renderer sync before hitbox pick.
        p.wait_for_timeout(500)
        tap('[data-act="start"]');wait('W.sim.phase==="battle"')
        cand=ev('''()=>{const u=me();W.camera.updateMatrixWorld(true);const v=new T.Vector3(u.x,u.y+u._type.height*.55,u.z).project(W.camera);return [(v.x+1)*innerWidth/2,(1-v.y)*innerHeight/2]}''')
        assert ev('pt=>document.elementFromPoint(...pt)?.id',cand)=='battlefield',cand
        p.touchscreen.tap(*cand); wait('W.sim.possessedId===subject')
        assert p.locator('.zc-control-layer').is_visible();wait('W.camera.position.y<9.8')
        return pid
      start_duel(-37)
      def yaw(): return ev('Math.atan2(W.camera.getWorldDirection(new T.Vector3()).x,W.camera.getWorldDirection(new T.Vector3()).z)')
      def distance_yaw(a,b):return abs(math.atan2(math.sin(a-b),math.cos(a-b)))
      def scheme(name):
        tap('.zc-adjust');tap('button[data-scheme="'+name+'"]')
        assert p.locator('button[data-scheme="'+name+'"]').get_attribute('aria-pressed')=='true'
        assert ev('(JSON.parse(localStorage.getItem("zhanju.camera.input.v1")||"{}").scheme||"single-look")')==name
        tap('.zc-adjust')
      def test_look(n):
        a=yaw();xy=ev('[me().x,me().z]')
        gesture(n,90,0)
        wait(f'Math.abs(Math.sin(Math.atan2(W.camera.getWorldDirection(new T.Vector3()).x,W.camera.getWorldDirection(new T.Vector3()).z)-({a})))>.08')
        assert ev('Math.hypot(W.sim._input.forward,W.sim._input.strafe)<.001')
        assert math.dist(xy,ev('[me().x,me().z]'))<.35
        release()
      def test_move(n):
        before=ev('[me().x,me().z]')
        gesture(n,0,-72)
        wait('W.sim._input.forward>.75')
        wait(f'Math.hypot(me().x-({before[0]}),me().z-({before[1]}))>.2')
        release()
      scheme('single-look')
      test_look(1);test_move(2); print('PASS one-finger look, two-finger move',flush=True)
      scheme('single-move')
      test_move(1);test_look(2); print('PASS one-finger move, two-finger look',flush=True)
      # Explicit joystick + independent finger look remains a third optional chord in BOTH schemes.
      box=p.locator('.zc-stick').bounding_box()
      cx=box['x']+box['width']/2;cy=box['y']+box['height']/2
      send('touchStart',[(0,cx,cy)]);send('touchMove',[(0,cx,cy-65)]);a=yaw()
      send('touchStart',[(0,cx,cy-65),(1,680,370)])
      send('touchMove',[(0,cx,cy-65),(1,810,370)])
      wait('W.sim._input.forward>.75')
      wait(f'Math.abs(Math.sin(Math.atan2(W.camera.getWorldDirection(new T.Vector3()).x,W.camera.getWorldDirection(new T.Vector3()).z)-({a})))>.06')
      release()
      tap('[data-act="exitPossess"]');wait('W.sim.possessedId===null')
      p.reload();wait('window.__WAR_V1__ != null',45000)
      assert p.locator('.zc-control-layer').get_attribute('data-scheme')=='single-move'
      print('PASS joystick chord, return, and persisted touch choice after reload',flush=True)
      ev('async()=>{ window.T=await import("./vendor/three.module.min.js"); window.W=__WAR_V1__; }')
      start_duel(3)
      # The high-vitality paired giant duel lets the player observe each action separately.
      # Only a real screen tap enters the actual controls. Distinct event IDs prove both used.
      wait('me().attackReadyIn<.02 && foe().alive',30000)
      prep=ev('({last:W.sim.events.at(-1)?.id||0,hp:foe().hp})')
      tap('.zc-main-action')
      wait(f'W.sim.events.some(e=>e.id>{prep["last"]}&&e.sourceId===subject&&e.kind==="clash")')
      assert ev('foe().hp')<prep['hp']; action=ev('me().lastFeedback')
      assert action['action']=='attack' and action['status']=='hit',action
      print('PASS ordinary action changed opposing hp and reported hit',flush=True)
      wait('me().skillReadyIn<.02 && foe().alive',45000)
      prep=ev('({last:W.sim.events.at(-1)?.id||0,hp:foe().hp})')
      tap('.zc-power')
      wait(f'W.sim.events.some(e=>e.id>{prep["last"]}&&e.sourceId===subject&&e.kind==="skill")')
      assert ev('foe().hp')<prep['hp']; action=ev('me().lastFeedback')
      assert action['action']=='ability' and action['status']=='cast',action
      assert ev('me().skillReadyIn')>0
      # Render path proof: live HUD shows a real emitted message and a cooldown from state.
      bodytext=p.locator('.w-embody').inner_text()
      assert str(action['message']) in p.locator('#ui').inner_text() or str(action['message']) in p.locator('.zc-control-layer').inner_text(),(action,bodytext)
      print('PASS distinct skill changed hp, actual cooldown, explicit cast result in rendered HUD',flush=True)
      assert not errors,errors
      browser.close()
  finally:host.shutdown();host.server_close()
if __name__=='__main__':run()
