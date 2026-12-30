"""Renderer-only Chromium test, real game modules, no artificial shadow/fx overlay.
Check per-model posed instance data and neutral-to-active rendered differences for
the four same-archetype heavy characters, then verify first-person shader compilation.
"""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from io import BytesIO
import math,os,shutil
ROOT=Path(__file__).resolve().parents[1]
HARNESS='''<!doctype html><meta charset="utf-8"><style>html,body{margin:0;overflow:hidden}canvas{display:block}</style><script type="module">
import * as T from '/vendor/three.module.min.js';
import {UNIT_TYPES,UNIT_BY_ID} from '/units.js';
import * as models from '/models.js';
import {BattleSim} from '/sim.js';
const scene=new T.Scene();scene.background=new T.Color('#adbdc6');
const camera=new T.OrthographicCamera(-13,13,6.5,-6.5,.1,100);
camera.position.set(0,7,27);camera.lookAt(0,1.85,0);
const R=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setPixelRatio(1);R.setSize(1040,520);R.outputColorSpace=T.SRGBColorSpace;document.body.append(R.domElement);
scene.add(new T.HemisphereLight(0xffefc7,0x8095bf,2.1));const sun=new T.DirectionalLight(0xffefdb,2.2);sun.position.set(-5,13,8);scene.add(sun);
const U=models.createUnitRenderer(scene);const heavy=['giant','oak','drumtower','golem'];
const sim=new BattleSim();const all=UNIT_TYPES.map((t,i)=>sim.addUnit(t.id,0,(i%8-3.5)*3.4,Math.floor(i/8)*4-6));
function mark(u,type,phase){u.attackFx=null;u.skillFx=null;u.attackPulse=0;u.skillPulse=0;u.actionKind=null;u.actionPhase=1;u.actionId=1;u.yaw=0;u.moveSpeed=0;u.hitPulse=0;
 if(type==='attack'||type==='skill'){u[type==='attack'?'attackFx':'skillFx']={seq:1,kind:type,phase,startedAt:0,impactAt:.45};}}
const mesh=u=>scene.getObjectByName('战棋 · '+UNIT_BY_ID[u.type].name);
const rec=u=>{const m=mesh(u), mat=new T.Matrix4();m.getMatrixAt(0,mat);return {type:u.type,action:Array.from(m.geometry.attributes.action.array.slice(0,4)),mat:Array.from(mat.elements)};};
window.allData=(type,phase)=>{for(const u of all)mark(u,type,phase);U.sync(all,0,()=>0,null);return all.map(rec);};
const samples=heavy.map(id=>all.find(u=>u.type===id));samples.forEach((u,i)=>{u.x=(-9+i*6);u.z=0;u.y=0;});
window.draw=(kind='idle',phase=1)=>{U.setViewCamera(null);for(const u of samples)mark(u,kind,phase);U.sync(samples,0,()=>0,null);R.render(scene,camera);return samples.map(rec);};
const fps=new T.PerspectiveCamera(57,2,.05,150);fps.position.set(0,2,10);fps.lookAt(0,2,0);
window.fps=(type,kind,phase)=>{const u=all.find(u=>u.type===type);mark(u,kind,phase);U.setViewCamera(fps);U.sync([u],0,()=>0,u.id);R.render(scene,fps);const m=scene.getObjectByName('化身 · '+UNIT_BY_ID[type].name);return {triangles:R.info.render.triangles,active:m?.parent?.visible&&m.visible,verts:m?.geometry.attributes.position.count||0};};
window.personalities=models.UNIT_PERSONALITIES||null;
window.ready=true;
</script>'''
class H(SimpleHTTPRequestHandler):
 def do_GET(self):
    if self.path=='/qa-motion.html':
      self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers();self.wfile.write(HARNESS.encode())
    else:super().do_GET()
 def log_message(self,*args):pass
def run():
 server=ThreadingHTTPServer(('127.0.0.1',0),partial(H,directory=str(ROOT)))
 Thread(target=server.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(executable_path=os.getenv('CHROMIUM_BIN') or shutil.which('chromium'),args=['--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
   p=b.new_page(viewport={'width':1040,'height':520});errors=[]
   p.on('pageerror',lambda e:errors.append(str(e)))
   p.on('console',lambda x:errors.append(x.text) if x.type=='error' and 'favicon' not in x.text else None)
   p.goto(f'http://127.0.0.1:{server.server_port}/qa-motion.html')
   p.wait_for_function('window.ready===true',timeout=40000)
   personal=p.evaluate('personalities')
   assert len(personal)==32
   assert all(len({v[k] for v in personal.values()})==32 for k in ['id','stance','attack','skill'])
   allp=p.evaluate('allData("attack",.45)')
   profiles={q['type']:q['action'][0] for q in allp}
   assert len(profiles)==32 and len(set(profiles.values()))==32,profiles
   assert all(q['action'][1]>=0 and q['action'][2]<0 for q in allp)
   skill=p.evaluate('allData("skill",.45)')
   assert all(q['action'][1]<0 and q['action'][2]>=0 for q in skill)
   print('PASS each of 32 instances supplies unique active personal profile to shader; independent attack/skill phase',flush=True)
   def shot(mode,phase):
      info=p.evaluate('([k,v])=>draw(k,v)',[mode,phase]);img=Image.open(BytesIO(p.screenshot())).convert('RGB')
      return info,img
   idle,base=shot('idle',1)
   wind,windimg=shot('attack',.23)
   hit,hitimg=shot('attack',.45)
   sk,skimg=shot('skill',.45)
   heavy=['giant','oak','drumtower','golem']
   # Remove each different base-scale matrix to compare only movement deltas.
   delta=lambda a,v: tuple(round((v['mat'][i]-a['mat'][i])/max(.01,math.hypot(*a['mat'][:3])),4) for i in range(16))
   assert len(set(delta(a,v) for a,v in zip(idle,wind)))==4
   assert len(set(delta(a,v) for a,v in zip(idle,hit)))==4
   assert all(delta(a,v)!=delta(a,w) for a,v,w in zip(idle,hit,sk))
   print('PASS four shared-archetype giants have different wind-up/impact matrices, attack distinct from own skill',flush=True)
   scores=[]
   for i,name in enumerate(heavy):
      # Pixel difference of actual renderer output, split by world-spaced character.
      x=int(520+(-9+i*6)/26*1040);clip=(max(x-111,0),0,min(x+111,1040),520)
      neutral=base.crop(clip)
      for name2,img in [('windup',windimg),('attack',hitimg),('skill',skimg)]:
        diff=ImageChops.difference(neutral,img.crop(clip));n=sum(1 for v in diff.getdata() if max(v)>12)
        assert n>=150,(name,name2,n)
        scores.append((name,name2,n))
   for name in heavy:
       for action in ['attack','skill']:
          result=p.evaluate('([id,kind])=>fps(id,kind,.45)',[name,action])
          assert result['active'] and result['verts']>0 and result['triangles']>0,(name,action,result)
   # 4-row inspection sheet at actual rendered frames, not a mocked animation.
   sheet=Image.new('RGB',(1040,2080))
   for row,img in enumerate([base,windimg,hitimg,skimg]):sheet.paste(img,(0,row*520))
   sheet.save('/tmp/war-v031-motion-sheet.png')
   assert not errors,errors
   print('PASS active WebGL pixels changed for all heavy poses; first-person attack/skill shaders rendered; no shader/JS errors',scores,flush=True)
   b.close()
 finally:server.shutdown();server.server_close()
if __name__=='__main__':run()
