"""Check effect triggers and measure the mix at the game's master output in real Chromium."""
import os, shutil
from playwright.sync_api import sync_playwright

def instrument(route):
    r=route.fetch()
    code=r.text().replace('bus.connect(context.destination);','''
      bus.connect(context.destination);
      window.meter=context.createAnalyser();
      meter.fftSize=4096;
      bus.connect(meter);
      window.bank=samples;
    ''')
    code=code.replace("src.start();","src.start();window.triggered.push(id);")
    route.fulfill(response=r,body=code)

with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=shutil.which('chromium'),headless=True)
    page=browser.new_page()
    page.route('**/audio.js',instrument)
    page.route('**/mix-test',lambda r:r.fulfill(content_type='text/html',body='<button>Start</button>'))
    page.goto(os.getenv('RIDE_URL','http://localhost:3000/').rstrip('/')+'/mix-test')
    page.evaluate("""async()=>{
      const {createAudio}=await import('./audio.js');
      const {CRYSTALS,REGIONS}=await import('./valley.js');
      window.triggered=[];
      window.state={sound:true,crystals:[]};
      window.sound=createAudio(state);
      window.gems=CRYSTALS;
      window.woods=REGIONS[1];
      document.querySelector('button').onclick=()=>sound.start();
      window.measure=async(callback)=>{
        const wait=t=>new Promise(r=>setTimeout(r,t));
        sound.quiet();
        await wait(480);
        const a=new Float32Array(meter.fftSize);
        const peak=()=>{meter.getFloatTimeDomainData(a);return Math.max(Math.max(...a),-Math.min(...a))};
        const before=peak();
        triggered.length=0;
        callback();
        let top=0;
        for(let i=0;i<30;i++){await wait(18);top=Math.max(top,peak())}
        return [before,top,triggered]
      };
    }""")
    page.locator('button').click()
    page.wait_for_function('window.bank?.size===13')
    def check(label,code,muted=False):
        before,peak,played=page.evaluate('()=>measure(()=>{'+code+'})')
        print(label, round(before,5), round(peak,5),played,flush=True)
        wanted={'landing':'hoof-0','jump':'neigh','forest':'woods','resume':'neigh'}.get(label,label)
        wanted=wanted.replace('preview-','gem-').replace('collect-','gem-')
        assert (not played if muted else wanted in played),label
        assert before<.003 and (peak<.0001 if muted else .001<peak<1),label
    for i in range(4):
        check('hoof-'+str(i),'sound.step("grass",7)')
    check('landing','sound.step("grass",7,true)')
    check('jump','sound.jump()')
    check('forest','sound.nearby(woods,1,1)')
    for i,name in enumerate(page.evaluate('gems.map(g=>g.id)')):
        check('preview-'+name,f'const g=gems[{i}];sound.nearby({{x:g.x+4,z:g.z}},0,{10+5*i})')
        check('collect-'+name,f'sound.crystal(gems[{i}])')
    check('mute','state.sound=false;sound.toggle();sound.jump();sound.step("grass",7)',True)
    check('resume','state.sound=true;sound.toggle();sound.jump()')
    browser.close()
    print('PASS')
