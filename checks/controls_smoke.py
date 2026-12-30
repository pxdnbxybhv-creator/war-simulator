"""Run `python checks/controls_smoke.py` from any cwd (Python playwright + Chromium)."""
import functools, http.server, math, pathlib, threading, shutil, os
from playwright.sync_api import sync_playwright
ROOT=pathlib.Path(__file__).resolve().parents[1]
HARNESS="""<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/controls.css"><style>html,body{margin:0}#field{width:100vw;height:100vh;display:block;}</style><body><main><canvas id="field"></canvas></main><script type="module">
import {createControls,stickAxes} from '/controls.js';import {PerspectiveCamera,Vector3} from '/vendor/three.module.min.js';
window.cam=new PerspectiveCamera(48,1,0.1,400); window.taps=[];window.actions=[];window.exitCount=0;window.unit={x:4,z:8,id:1,type:'giant',yaw:0};
window.c=createControls(field,cam,{onTap:(x,y)=>taps.push([x,y]),onAction:a=>actions.push(a),onExit:()=>{window.exitCount++; c.setMode('observe');}});
window.tick=(n=1)=>{for(let i=0;i<n;i++)c.update(1/60,unit,()=>2);};window.possess=()=>{c.setMode('possess');tick()};
window.pose=()=>{const v=new Vector3;cam.getWorldDirection(v);return [...cam.position.toArray(),...v.toArray()]};
window.mathCheck=()=>[stickAxes(0,-41,41),stickAxes(0,0,41),stickAxes(200,200,41)];window.ready=true;
</script>"""
class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split('?')[0]=='/test.html':
            self.send_response(200);self.send_header('content-type','text/html');self.end_headers();self.wfile.write(HARNESS.encode());return
        return super().do_GET()
    def log_message(self,*args): pass
def run():
    host=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Handler,directory=str(ROOT)))
    threading.Thread(target=host.serve_forever,daemon=True).start()
    url=f'http://127.0.0.1:{host.server_port}/test.html'
    groups=0
    with sync_playwright() as pw:
      browser=pw.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN') or shutil.which('chromium') or shutil.which('google-chrome'),args=['--no-sandbox','--disable-dev-shm-usage'])
      page=browser.new_page(viewport={'width':1200,'height':800}); errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
      page.goto(url);page.wait_for_function('window.ready===true')
      ev=page.evaluate;m=page.mouse;k=page.keyboard
      a=ev('mathCheck()')
      assert a[0]['forward']==1 and a[1]['forward']==0 and math.isclose(math.hypot(a[2]['strafe'],a[2]['forward']),1);groups+=1
      assert abs(ev('pose()[1]')-45)<.001
      m.click(500,400);assert ev('taps.length')==1
      m.move(450,300);m.down();m.move(540,350,steps=4);m.up();ev('tick(50)')
      assert ev('taps.length')==1 and abs(ev('pose()[0]'))>2
      m.wheel(0,-330);page.wait_for_timeout(60);ev('tick(60)');assert ev('Math.hypot(...pose().slice(0,3))')<73
      ev('c.reset()');assert abs(ev('pose()[2]')-58)<.001;groups+=1
      ev('possess()');assert ev('Math.abs(pose()[1]-(4.65*.82+2))<.001 && pose()[5]>.99 && cam.fov===57')
      k.down('w');k.down('d');i=ev('c.getInput()');assert math.isclose(i['forward'],i['strafe']) and math.isclose(math.hypot(i['forward'],i['strafe']),1)
      k.up('d');k.up('w');k.down('e');assert ev('c.getInput().ability');k.up('e')
      m.move(460,320);m.down(button='right');m.move(560,320,steps=6);ev('tick(30)');assert ev('c.getInput().yaw')<-.04
      m.down(button='left');assert ev('c.getInput().attack');m.up(button='left');page.wait_for_timeout(160);assert not ev('c.getInput().attack');m.up(button='right')
      k.down('w');ev('window.dispatchEvent(new Event("blur"))');assert ev('c.getInput().forward')==0;k.up('w');groups+=1
      k.down('w');ev('c.setPaused(true)');assert ev('c.getInput().forward')==0;k.up('w');ev('c.setPaused(false)')
      ev("c.setSensitivity(9)");assert ev('c.getSensitivity()')==1.8
      page.locator('.zc-adjust').click();assert page.locator('.zc-calibrate').is_visible();k.press('Escape');assert ev('exitCount===0')
      k.press('v');assert ev('exitCount===1 && cam.fov===48') and not page.locator('.zc-control-layer').is_visible();groups+=1
      # Real multi-touch protocol, not just one emulated click.
      ctx=browser.new_context(viewport={'width':1112,'height':834},has_touch=True,is_mobile=True,device_scale_factor=1)
      tab=ctx.new_page();tab.on('pageerror',lambda e:errors.append(str(e)));tab.goto(url);tab.wait_for_function('window.ready===true');ev=tab.evaluate
      session=ctx.new_cdp_session(tab)
      def touch(phase,arr):
        session.send('Input.dispatchTouchEvent',{'type':phase,'touchPoints':[{'x':x,'y':y,'id':i} for (i,x,y) in arr]})
      touch('touchStart',[(0,250,340)]);touch('touchEnd',[]);assert ev('taps.length')==1
      touch('touchStart',[(0,400,330)]);touch('touchStart',[(0,400,330),(1,680,330)]);touch('touchMove',[(0,320,340),(1,760,340)]);touch('touchEnd',[]);ev('tick(80)');assert ev('taps.length')==1
      assert ev('Math.hypot(...pose().slice(0,3))')<65;groups+=1
      ev('possess()');assert tab.locator('.zc-stick').is_visible()
      touch('touchStart',[(0,123,640)]);touch('touchMove',[(0,123,586)]);assert ev('c.getInput().forward')>.88
      touch('touchStart',[(0,123,586),(1,733,410)]);touch('touchMove',[(0,123,586),(1,811,421)]);ev('tick(15)')
      assert ev('c.getInput().yaw<-.03 && c.getInput().forward>.88')
      touch('touchEnd',[]);assert ev('c.getInput().forward===0');groups+=1
      box=tab.locator('.zc-main-action').bounding_box();bx=box['x']+box['width']/2;by=box['y']+box['height']/2
      touch('touchStart',[(2,bx,by)]);assert ev('c.getInput().attack');touch('touchMove',[(2,bx-73,by-19)]);ev('tick(30)');touch('touchEnd',[])
      box=tab.locator('.zc-power').bounding_box();touch('touchStart',[(3,box['x']+box['width']/2,box['y']+box['height']/2)]);assert ev('c.getInput().ability');touch('touchEnd',[])
      assert ev('actions.includes("attack") && actions.includes("ability")');groups+=1
      ev('c.dispose()');assert ev('document.querySelector(".zc-control-layer")===null');assert not errors,errors;groups+=1
      browser.close()
    host.shutdown();print(f'PASS {groups} groups: joystick math, observer gestures, FPS input/chords, accessibility, iPad pinch, dual-touch, touch skills, disposal.')
if __name__=='__main__':run()
