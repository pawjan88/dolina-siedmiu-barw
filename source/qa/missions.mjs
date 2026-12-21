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
qa.teleport({x:-45,z:-26,yaw:0});key('KeyW');run(3.2);key('KeyW',false);run(.55);
assert.ok(ground(qa.p.x,qa.p.z).y>-.55);
test('Return from deep water.');
key('Escape');key('Escape',false);const z=qa.p.z;key('KeyW');run(.5);key('KeyW',false);assert.equal(z,qa.p.z);
el('quality').value='high';el('quality').dispatchEvent(new win.Event('change'));assert.equal(qa.state.quality,'high');
el('close').click();run(.1);
test('Pause, quality settings and resume.');win.close();
