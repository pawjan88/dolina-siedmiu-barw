import {charm} from './guard.mjs';
import './boot.mjs';
import { hedgeClearance,riderRadius } from '../../dist/garden.js';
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
assert.equal(el('play-label').textContent,'Nowa gra');
assert.ok(el('new-game').hidden&&!el('play').disabled);
el('play').click();run(.5);assert.equal(el('hud').hidden,false);test('start shows HUD');
assert.equal(el('stars').textContent,'0 / 21');
const pin=doc.querySelector('.rider-pin');
const before=pin.style.transform;
key('KeyW');run(3);
assert.notEqual(pin.style.transform,before);assert.equal(el('stars').textContent,'1 / 21');assert.ok(qa.state.items.includes('first-star'));
key('Space');run(.32);assert.ok(qa.p.jump>.5);assert.ok(qa.p.speed>8);key('Space',false);
run(.8);key('KeyW',false);test('gallop, collection, jump and landing');
qa.teleport({x:1,z:18,yaw:0});
pointer('joystick','down',11,55,18);pointer('rainbow','down',12);
run(.68);
assert.ok(qa.p.z<17.2);assert.ok(qa.controls.rayIds.has(12));assert.ok(qa.state.quests.includes('troll'));
assert.ok(qa.state.owned.includes('bow'));test('multitouch ride and rainbow, troll reward');
pointer('joystick','up',11);pointer('rainbow','up',12);run(.1);
el('home-button').click();assert.ok(distance(qa.p.x,qa.p.z,STABLE)<.1);
assert.ok(el('panel-content').textContent.includes('Ozdoby Iskry'));
doc.querySelector('[data-wear="none"]').click();assert.deepEqual(qa.state.wear,[]);
doc.querySelector('[data-wear="bow"]').click();assert.deepEqual(qa.state.wear,['bow']);
const saved=JSON.parse(win.localStorage.getItem('dolina-v1'));assert.deepEqual(saved.wear,['bow']);assert.ok(saved.quests.includes('troll'));test('stable, changing accessories and saved storage');
el('close').click();
for(const g of CRYSTALS){
  qa.teleport({x:g.x+(g.dx||0),z:g.z+(g.dz||0),yaw:0});run(.10);
  assert.ok(!qa.state.crystals.includes(g.id),'shield must block '+g.id);
  assert.match(el('prompt-label').textContent,/dusz(ka|ek)/i);
  charm(g,key,run,qa);
  assert.ok(qa.state.quests.includes('guard-'+g.id));
  assert.ok(qa.state.crystals.includes(g.id),g.id);
  run(2.1);
}
assert.equal(qa.world().finalBridge.visible,true);test('seven shields, rainbow reactions and seven discoveries activate seven jets and the final bridge');
const yaw=Math.atan2(RAINBOW_START.x-RAINBOW_END.x,RAINBOW_START.z-RAINBOW_END.z);
qa.teleport({...RAINBOW_START,yaw});
let peak=0,deckFrames=0,minFinish=Infinity;
key('KeyW');
run(11.6,()=>{
  peak=Math.max(peak,qa.p.y);
  if(qa.p.deck)deckFrames++;
  minFinish=Math.min(minFinish,distance(qa.p.x,qa.p.z,RAINBOW_END));
});
key('KeyW',false);run(.4);
assert.ok(deckFrames>160 && peak>18 && minFinish<1.10,
   'physical ride '+JSON.stringify({peak,deckFrames,x:qa.p.x,z:qa.p.z,d:distance(qa.p.x,qa.p.z,RAINBOW_END)}));
test('actual input and movement along the final rainbow');

qa.teleport(START);
const ob=qa.world().obstacles, queue=[[0,30]], seen=new Set(['0,30']), step=1;
function solid(x,z){
  if(hedgeClearance(x,z)<riderRadius)return true;
  return ob.some(o=>(x-o.x)**2+(z-o.z)**2<(o.r+(.22+(o.kind==='hay'?0:.20)))**2);
}
for(let i=0;i<queue.length;i++){
  const [x,z]=queue[i];
  for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
    const X=x+dx,Z=z+dz,k=X+','+Z, y=ground(X,Z).y;
    if(seen.has(k)||!inside(X,Z)||y<-.53||Math.abs(y-ground(x,z).y)>1.65||solid(X,Z))continue;
    if(solid(x+dx*.5,z+dz*.5))continue;
    queue.push([X,Z]);seen.add(k);
  }
}
for(const [i,r] of REGIONS.entries()){
 const target=i===2?{x:-36,z:-28}:r;
 assert.ok(queue.some(([x,z])=>distance(x,z,target)<4.1),r.name);
}
for(const g of [...CRYSTALS,...ITEMS,STABLE,RAINBOW_START,RAINBOW_END]){
 const target={x:g.x+(g.dx||0),z:g.z+(g.dz||0)};
 assert.ok(queue.some(([x,z])=>distance(x,z,target)<2.06),g.id||g.name||JSON.stringify(g));
}
test('cross-country navigation with real world obstacles and collectible reach');
for(const a of ITEMS.filter(a=>a.type==='star')){
  qa.teleport({...a,yaw:0});run(.1);
}
assert.equal(el('stars').textContent,'21 / 21');assert.ok(qa.state.owned.includes('wreath'));
test('Full star counter and wreath');
const {flight}=await import('../../dist/story.js');
assert.ok(flight({items:qa.state.items,quests:[]}), 'all stars allow early flight');
el('pause-button').click();doc.querySelector('[data-do="measure"]').click();
run(3);assert.equal(el('meter').hidden,false);el('pause-button').click();run(4);el('close').click();
run(16);assert.equal(el('meter').hidden,false);run(1.5);assert.equal(el('meter').hidden,true);
el('pause-button').click();assert.match(el('panel-content').textContent,/30,0 kl/);
test('Measurement excludes time in menu');win.close();
