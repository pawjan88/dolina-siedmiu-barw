"""Render fixed routes in Chromium. Run against your locally served dist."""
import json, os, shutil, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root=os.environ.get('RIDE_URL','http://localhost:3000/').rstrip('/')+'/'
output=Path(sys.argv[1] if len(sys.argv)>1 else 'graphics-results')
output.mkdir(exist_ok=True,parents=True)
errors=[]
def hooks(route):
    r=route.fetch()
    code=r.text()+"""
    window.gpuTest={renderer,p,scene,camera,teleport,quality};
    """
    route.fulfill(response=r,body=code)

with sync_playwright() as pw:
    args=['--disable-dev-shm-usage']
    if os.getenv('RIDE_MESA')=='1':
        args+=['--use-gl=angle','--use-angle=gl-egl','--ignore-gpu-blocklist']
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True,args=args)
    page=browser.new_page(viewport={'width':960,'height':600})
    page.set_default_timeout(180000)
    page.on('pageerror',lambda e: errors.append(str(e)))
    page.on('console',lambda m:errors.append(m.text[:550]) if m.type=='error' else None)
    page.on('response',lambda r:errors.append(str(r.status)+' '+r.url) if r.status>=400 else None)
    page.route('**/game.js',hooks)
    level=os.getenv('RIDE_LEVEL','high')
    assert level in ['light','auto','high']
    page.add_init_script('localStorage.setItem("dolina-v1",JSON.stringify({quality:"'+level+'",started:true}))')
    page.goto(root,wait_until='domcontentloaded')
    page.locator('#play:enabled').click()
    run=page.evaluate
    run("""()=>{
      const q=window.gpuTest;
      window.count=0;window.frames=[];
      const render=q.renderer.render.bind(q.renderer);
      q.renderer.render=(s,c)=>{count++;return render(s,c)};
      function frame(t){
        if(window.log)frames.push(t);
        requestAnimationFrame(frame);
      }
      requestAnimationFrame(frame);
    }""")
    wait=page.wait_for_function
    wait('count>=4')
    page.keyboard.press('Escape')
    page.locator('#graphics-info').wait_for()
    print(browser.version,page.locator('#graphics-info').inner_text(),flush=True)
    page.screenshot(path=str(output/'menu.png'))
    # Paused rendering should settle as soon as the last asset is loaded.
    refresh=run("""async()=>{const n=count;
      for(let i=0;i<12;i++)await new Promise(requestAnimationFrame);return count-n}""")
    assert refresh<=1,refresh
    print('Pause redraws',refresh,flush=True)
    page.keyboard.press('Escape')
    for name,x,z in [('meadow',0,18),('woods',43,-22),('castle',0,-85)]:
        run('pt=>{gpuTest.teleport(pt);count=0}',dict(x=x,z=z,yaw=0))
        wait('count>=5')
        run('frames.length=0;window.log=true')
        page.keyboard.down('ArrowUp')
        wait('frames.length>=21')
        page.keyboard.up('ArrowUp')
        ts=run('()=>{window.log=false;return frames}')
        (output/(name+'.json')).write_text(json.dumps(ts))
        ms=sorted(b-a for a,b in zip(ts,ts[1:]))
        error=run('gpuTest.renderer.getContext().getError()')
        print(name,len(ms),round(1000*len(ms)/sum(ms),2),'fps, median ms',round(ms[len(ms)//2],1),'GL',error,flush=True)
        assert error==0
        page.screenshot(path=str(output/(name+'.png')))
    page.keyboard.press('Escape')
    for mode in (['high','light'] if level=='light' else ['light','high']):
        page.locator('#quality').select_option(mode)
        page.keyboard.press('Escape')
        run('count=0')
        wait('count>3')
        assert run('gpuTest.quality.current')==mode
        assert run('gpuTest.renderer.getContext().getError()')==0
        page.keyboard.press('Escape')
    assert not errors,errors[:5]
    print('PASS')
    browser.close()
