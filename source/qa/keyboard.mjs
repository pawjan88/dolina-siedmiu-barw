import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { START } from '../../dist/valley.js';

const win=new Window({url:'http://localhost:3000'});
const doc=win.document;
doc.write(await readFile(new URL('../../dist/index.html',import.meta.url),'utf-8'));
Object.assign(globalThis,{window:win,self:win,document:doc,innerWidth:1280,innerHeight:800,matchMedia:()=>({matches:false}),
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
function send(options,type='keydown',target=doc.activeElement||doc.body){
  const event=new win.KeyboardEvent(type,{bubbles:true,cancelable:true,...options});
  target.dispatchEvent(event);return event;
}
function tap(options,target){
  const down=send(options,'keydown',target);
  send(options,'keyup',target);
  return down;
}
const space={key:' ',code:'Space'};
assert.ok(!tap(space,el('play')).defaultPrevented);
el('play').click();run(.2);
assert.equal(doc.activeElement.id,'view');
el('map-button').focus();el('map-button').click();el('close').click();
assert.equal(doc.activeElement.id,'view');
const button=el('map-button');
button.focus();
// Simulate what the browser reports once a HUD button has keyboard focus.
const original=button.matches.bind(button);
button.matches=selector=>selector===':focus-visible'||original(selector);
const pressed=tap(space,button);
button.matches=original;
run(.23);
assert.ok(qa.p.jump>.9,'Space must jump even when a HUD button has focus');
assert.ok(pressed.defaultPrevented);
run(1);assert.equal(qa.p.jump,0);
console.log('OK Jump with focused map button');
tap({key:' '});run(.25);
assert.ok(qa.p.jump>.9,'Space without physical code');
run(1);
el('pause-button').click();
const option=doc.querySelector('[data-do="continue"]');
option.focus();
assert.ok(!tap(space,option).defaultPrevented);
run(.25);assert.equal(qa.p.jump,0);
option.click();assert.equal(doc.activeElement.id,'view');
tap({code:'Space'});run(.25);assert.ok(qa.p.jump>.9);
run(1);
console.log('OK Key-only and code-only space, pause, resume and focus return');

const drive=code=>doc.querySelector('[data-drive="'+code+'"]');
const arrow=code=>({key:code,code});
for(const [a,b] of [['ArrowUp','KeyW'],['ArrowDown','KeyS'],['ArrowLeft','KeyA'],['ArrowRight','KeyD']]){
  const trajectory=[];
  for(const code of [a,b]){
    qa.teleport(START);
    const e=send({code});
    assert.ok(e.defaultPrevented&&drive(code).classList.contains('pressed'));
    run(.6);
    trajectory.push([qa.p.x,qa.p.z,qa.p.yaw]);
    send({code},'keyup');
    assert.ok(!drive(code).classList.contains('pressed'));
  }
  assert.ok(trajectory[0].every((v,i)=>Math.abs(v-trajectory[1][i])<1e-9));
  const [,z,yaw]=trajectory[0];
  if(a==='ArrowUp')assert.ok(z<START.z-1);
  if(a==='ArrowDown')assert.ok(z>START.z+1);
  if(a==='ArrowLeft')assert.ok(yaw>START.yaw+.5);
  if(a==='ArrowRight')assert.ok(yaw<START.yaw-.5);
}
console.log('OK Each arrow matches its WASD direction');
qa.teleport(START);
send(arrow('ArrowUp'));run(2);
assert.ok(qa.p.speed>8);
send(space);run(.32);assert.ok(qa.p.jump>1.3&&qa.p.speed>8);
assert.ok(el('jump').classList.contains('is-held'));
run(.8);send({...space,repeat:true});run(.25);assert.equal(qa.p.jump,0);
send(space,'keyup');send(arrow('ArrowUp'),'keyup');
assert.ok(!el('jump').classList.contains('is-held'));
console.log('OK ArrowUp + Space gallop, jump, landing and no auto-repeat');

qa.teleport(START);
const up=drive('ArrowUp');
const pointer=phase=>up.dispatchEvent(new win.PointerEvent('pointer'+phase,{pointerId:6,pointerType:'mouse',button:0,bubbles:true,cancelable:true}));
pointer('down');run(.8);assert.ok(qa.p.z<START.z-1);
pointer('cancel');run(.9);assert.equal(qa.p.speed,0);
send({key:'ArrowUp'});send({key:'ArrowRight'});run(.5);assert.ok(qa.p.yaw<0&&qa.p.z<START.z-1);
win.dispatchEvent(new win.Event('blur'));assert.equal(qa.controls.keys.size,0);
console.log('OK On-screen key, cancellation, simultaneous steering and blur');

for(const hz of [15,30,60,120]){
  qa.teleport(START);
  tap(space);
  let peak=0;
  for(let i=0;i<Math.ceil(hz*1.1);i++){
    clock+=1000/hz;advance(clock);peak=Math.max(peak,qa.p.jump);
  }
  assert.ok(peak>1.61&&peak<1.63,hz+' Hz, jump height '+peak);
  assert.equal(qa.p.jump,0);
}
console.log('OK Consistent takeoff and landing across 15, 30, 60 and 120 Hz simulation steps');
win.close();
