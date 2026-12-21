"""Optional Chromium playtest. Use an isolated profile against a locally served dist."""
import json, os, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

target=os.getenv('RIDE_URL','http://localhost:3000/')
output=Path(sys.argv[1] if len(sys.argv)>1 else 'browser-results')
output.mkdir(exist_ok=True,parents=True)
errors=[]

# These hooks live in the two in-memory responses for this test tab only.
# Starting positions are fixtures. Input, physics, frame timing, mixing and
# rendering run in the actual page, with browser requestAnimationFrame.
def game(route):
    r=route.fetch()
    code=r.text()+"""
    window.playtest={p,teleport,state,CRYSTALS,rainbowPoint,elapsed:()=>elapsed,quality,
      wing:()=>horse.getObjectByName('WingL'),spine:()=>horse.getObjectByName('Rider'),
      renderer:()=>renderer,bridge:()=>world.finalBridge.visible};
    """
    route.fulfill(response=r,body=code)

def sound(route):
    r=route.fetch()
    code=r.text().replace('    src.start();','''    const probe=context.createAnalyser();
    probe.fftSize=16384;
    g.connect(probe);
    const evt={id,level,loop,peak:0,time:context.currentTime,playing:context.state,ended:false};
    window.measured.push(evt);
    const floats=new Float32Array(probe.fftSize);
    const meter=()=>{
      probe.getFloatTimeDomainData(floats);
      for(const value of floats)evt.peak=Math.max(evt.peak,Math.abs(value));
    };
    const timer=setInterval(meter,35);
    src.addEventListener('ended',()=>{meter();clearInterval(timer);evt.ended=true;});
    src.start();''')
    route.fulfill(response=r,body=code)
def console(msg):
    if msg.type=='error' or 'Nie udało się odczytać' in msg.text:
        errors.append(msg.text[:600])
        print('ERROR',msg.text[:500],flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True,
        args=['--enable-unsafe-swiftshader','--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist','--disable-dev-shm-usage'])
    page=browser.new_page(viewport={'width':820,'height':520})
    page.set_default_timeout(120000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',console)
    page.route('**/game.js',game)
    page.route('**/audio.js',sound)
    page.add_init_script('window.measured=[];localStorage.setItem("dolina-v1",JSON.stringify({quality:"light",started:true}))')
    page.goto(target,wait_until='domcontentloaded')
    page.wait_for_selector('#play:enabled')
    page.locator('#play').click()
    key=page.keyboard
    read=page.evaluate
    wait=page.wait_for_function
    read('window.q=playtest;window.samples=[];window.record=false;void 0')
    print(browser.version,read('''()=>{let gl=q.renderer().getContext();return gl.getParameter(gl.getExtension("WEBGL_debug_renderer_info").UNMASKED_RENDERER_WEBGL)}'''),flush=True)
    read('''()=>{const a=q.wing(),b=q.spine();let n=0;
      function frame(t){
        window.frameCount=++n;
        if(record)samples.push([t,q.elapsed(),q.p.jump,a.quaternion.y,b.quaternion.x,q.p.x,q.p.z,q.p.deck]);
        requestAnimationFrame(frame);
      }requestAnimationFrame(frame)}''')
    wait('window.frameCount>=5')
    read('record=true')
    key.down('ArrowUp')
    wait('samples.length>=15 && q.p.speed>5')
    key.press('Space')
    wait('samples.some(s=>s[2]>1.35) && q.p.jump===0 && samples.length>=65')
    key.up('ArrowUp')
    data=read('()=>{record=false;return samples}')
    (output/'frames.json').write_text(json.dumps(data))
    ts=sorted(b[0]-a[0] for a,b in zip(data,data[1:]))
    print('FPS',round(1000*len(ts)/sum(ts),2),'median',ts[len(ts)//2],'p95',ts[int(len(ts)*.95)],'intervals',len(ts),flush=True)
    assert all(max(v)-min(v)>.04 for v in zip(*[row[3:5] for row in data]))
    assert max(a[2] for a in data)>1.35
    page.screenshot(path=str(output/'ride.png'))
    read('q.teleport({x:43,z:-22,yaw:0})')
    wait('measured.some(s=>s.id==="woods"&&s.peak>.001)')
    key.press('Escape')
    wait('measured.filter(s=>s.id==="woods").every(s=>s.ended)')
    key.press('Escape')
    wait('measured.some(s=>s.id==="woods"&&!s.ended&&s.peak>.001)')
    page.screenshot(path=str(output/'woods.png'))
    print('Forest, pause and resume OK',flush=True)
    for i in range(7):
        gem=read('i=>{const g=q.CRYSTALS[i];q.teleport({...g,yaw:0});return g.id}',i)
        key.press('e')
        wait('id=>q.state.crystals.includes(id)&&measured.some(s=>s.id==="gem-"+id&&s.level>.6&&s.peak>.001)',arg=gem)
        print(gem,flush=True)
    audio=read('measured')
    (output/'sounds.json').write_text(json.dumps(audio))
    good={s['id'] for s in audio if s['peak']>.001 and s['playing']=='running'}
    print('Web Audio',sorted(good),flush=True)
    assert len(good)==13 and read('q.bridge()')
    for reverse in [0,1]:
        read('r=>{const a=q.rainbowPoint(r);q.teleport({...a,yaw:a.yaw+Math.PI*r});samples.length=0;record=true}',reverse)
        key.down('w')
        wait('q.p.deck&&q.p.y>18')
        if not reverse:page.screenshot(path=str(output/'rainbow.png'))
        wait('r=>{let b=q.rainbowPoint(1-r);return !q.p.deck&&Math.hypot(q.p.x-b.x,q.p.z-b.z)>4.4}',arg=reverse)
        key.up('w')
        end=read('r=>{record=false;let b=q.rainbowPoint(1-r);return [Math.hypot(q.p.x-b.x,q.p.z-b.z),q.p.x,q.p.z,(q.p.x-b.x)*Math.sin(b.yaw)+(q.p.z-b.z)*Math.cos(b.yaw)]}',reverse)
        assert 4.4<end[0]<14 and end[3]*(2*reverse-1)>4.1
        assert read('samples.filter(s=>s[7]).length')>=10
        print('Bridge landed',reverse,end[:3],flush=True)
    for x,z,yaw,btn in [(29,-98,0,'ArrowLeft'),(20,-107,-1.5708,'ArrowRight'),(50,-107,1.5708,'ArrowLeft')]:
        read('pt=>q.teleport(pt)',{'x':x,'z':z,'yaw':yaw})
        key.down(btn)
        wait('a=>Math.abs(q.p.yaw-a)>3.06',arg=yaw)
        key.up(btn)
        if x==29:page.screenshot(path=str(output/'turn.png'))
        key.down('ArrowUp')
        wait('pt=>Math.hypot(q.p.x-pt[0],q.p.z-pt[1])>2.65',arg=[x,z])
        key.up('ArrowUp')
        print('Gate OK',x,z,flush=True)
    assert not errors,errors
    print('PASS',flush=True)
    browser.close()
