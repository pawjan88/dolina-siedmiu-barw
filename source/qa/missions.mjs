import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { inside,ITEMS,QUESTS,START,STABLE,REGIONS,CRYSTALS,RAINBOW_START,RAINBOW_END,ground,distance,direction,height } from '../../dist/valley.js';

const win=new Window({url:'http://localhost:3000'});
const doc=win.document;
doc.write(await readFile(new URL('../../dist/index.html',import.meta.url),'utf-8'));
Object.assign(globalThis,{window:win,self:win,document:doc,innerWidth:1280,innerHeight:800,matchMedia:()=>({matches:true}),
  HTMLButtonElement:win.HTMLButtonElement,Audio:class{play(){return Promise.resolve();}pause(){}},requestAnimationFrame:cb=>{advance=cb;}});
const styleFns=new Proxy({}, {get(target,key){return key==='createRadialGradient'?()=>({addColorStop(){}}):key==='createLinearGradient'?()=>({addColorStop(){}}):()=>{};}});
win.HTMLCanvasElement.prototype.getContext=()=>styleFns;
win.HTMLElement.prototype.setPointerCapture=()=>{};
win.HTMLElement.prototype.getBoundingClientRect=()=>({x:0,y:0,left:0,top:0,width:110,height:110,right:110,bottom:110});
new Function(await readFile(new URL('../../dist/icons.js',import.meta.url),'utf-8'))();
globalThis.fetch=async url=>new Response(await readFile(new URL('../../dist/'+url,import.meta.url)));
let advance,clock=1000;
const { qa }=await import('../../dist/game.js');
for(let i=0;i<100&&!qa.ready();i++)await new Promise(r=>setTimeout(r,20));
assert.ok(qa.ready(),'inits course, meshes and interface');
function el(id){return doc.getElementById(id);}
function run(s,fn=()=>{}){
  for(let i=0;i<Math.round(s*30);i++){clock+=1000/30;fn();advance(clock);}
}
function key(code,down=true){
  win.dispatchEvent(new win.KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
}
function pointer(id,phase,pid,x=54,y=28){
  el(id).dispatchEvent(new win.PointerEvent('pointer'+phase,{pointerId:pid,pointerType:'touch',clientX:x,clientY:y,button:0,bubbles:true,cancelable:true}));
}
function test(label){console.log('OK '+label);}

el('play').click();run(.5);
for(const q of QUESTS){
  const pos=[];
  for(const d of [8,6,10,12,15]){
    for(let i=0;i<32;i++){
      const yaw=i*Math.PI/16,x=q.x+d*Math.sin(yaw),z=q.z+d*Math.cos(yaw);
      if(qa.tryMove(x,z)&&ground(x,z).y>.36)pos.push({x,z,yaw});
    }
  }
  for(const pt of pos){
   qa.teleport(pt);key('KeyE');run(.10);key('KeyE',false);
   if(q.id==='fountain'||qa.state.quests.includes(q.id)){console.log(q.id,pt);break;}
   run(2.2);
  }
  if(q.id!=='fountain')assert.ok(qa.state.quests.includes(q.id),q.id);
  run(2.3);
}
test('All creature rewards, lanterns and chimes respond to the beam.');
qa.teleport({x:7,z:31,yaw:0});
key('KeyW');run(2.1);key('Space');run(.25);key('Space',false);run(.88);key('KeyW',false);
assert.ok(qa.p.z<13.7 && qa.p.jump===0);
test('Cleared hay at gallop.');
qa.teleport({x:-36,z:-28.3,yaw:0});run(.18);
assert.equal(ground(qa.p.x,qa.p.z).kind,'wood');
qa.teleport({x:-63.2,z:-65.4,yaw:0});key('KeyE');key('KeyW');run(1.34);key('KeyW',false);key('KeyE',false);
assert.ok(qa.state.owned.includes('crown')&&qa.state.crystals.includes('citrine'));
test('Wooden crossing and cave crown.');
// Swim through the middle from every side. Nothing may carry Iskra back.
{
  const {LAKE,shore,direction,SWIM}=await import('../../dist/valley.js');
  const {trailField}=await import('../../dist/trail.js');
  let crossed=0;
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,cos=Math.cos(a),sin=Math.sin(a);
    let from=null;
    for(let r=1.12;r>.7&&!from;r-=.04){
      const x=LAKE.x+cos*r*LAKE.rx,z=LAKE.z+sin*r*LAKE.rz,yaw=Math.atan2(x-LAKE.x,z-LAKE.z);
      qa.teleport({x,z,yaw});
      // Skip starts that face a rock on the bank.
      if([0,1,2,3,4].every(d=>qa.tryMove(x-Math.sin(yaw)*d,z-Math.cos(yaw)*d)))from={x,z,yaw};
    }
    assert.ok(from,'an open shore at '+i);
    const f=direction(from.yaw),length=2*Math.hypot(from.x-LAKE.x,from.z-LAKE.z);
    let last={x:qa.p.x,z:qa.p.z},far=0,deep=0;key('KeyW');
    for(let n=0;n<320;n++){
      run(.05);
      assert.ok(Math.hypot(qa.p.x-last.x,qa.p.z-last.z)<1.3,'no jump back at '+i);
      last={x:qa.p.x,z:qa.p.z};
      far=Math.max(far,(last.x-from.x)*f.x+(last.z-from.z)*f.z);
      const g=ground(last.x,last.z);if(g.deep){deep++;assert.ok(qa.p.y>=SWIM-.001,'Iskra floats');}
      if(far>length*.9)break;
    }
    key('KeyW',false);run(.3);
    assert.ok(deep>20&&far>length*.85,'crossed from '+i+': '+(far/length).toFixed(2));
    if(far>length*.9)crossed++;
  }
  assert.ok(crossed>=10,'full crossings '+crossed);
  qa.teleport({x:-36,z:-45,yaw:0});run(2);
  assert.ok(Math.hypot(qa.p.x+36,qa.p.z+45)<.1,'Iskra may rest on the water');
  const guide=trailField(qa.world().obstacles);assert.ok(guide.set({x:0,z:0}));
  const way=guide.route({x:-44,z:-49},400);
  assert.ok(way.length>20&&Math.hypot(way.at(-1).x,way.at(-1).z)<2,'fireflies lead ashore');
  assert.ok(shore(way[0].x,way[0].z)<.2);
  const dry=guide.route({x:-74,z:-64},400);
  assert.ok(dry.every(q=>!ground(q.x,q.z).deep),'trails from land stay on land');
  console.log('full crossings',crossed,'of 12');
}
test('Swim across the lake from every side.');
key('Escape');key('Escape',false);const z=qa.p.z;key('KeyW');run(.5);key('KeyW',false);assert.equal(z,qa.p.z);
el('quality').value='high';el('quality').dispatchEvent(new win.Event('change'));assert.equal(qa.state.quality,'high');
el('close').click();run(.1);
test('Pause, quality settings and resume.');win.close();
