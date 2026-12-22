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

const {trailField}=await import('../../dist/trail.js');
const guide=trailField(qa.world().obstacles);
el('play').click();run(.5);el('map-button').click();el('close').click();
const p=qa.p;
for(const i of [0,1,4,5,6,2,3]){
 const g=CRYSTALS[i];
 if(qa.state.crystals.includes(g.id))continue;
 el('collection').click();doc.querySelector('[data-guide="'+g.id+'"]').click();
 assert.ok(guide.set(g));
 console.log('Start',g.name,'route',guide.route(p,400).length);
 for(let n=0;n<30*93&&!qa.state.crystals.includes(g.id);n++){
   if(distance(p.x,p.z,g)<6&&!qa.state.quests.includes('guard-'+g.id)){
     if(['jade','aquamarine'].includes(g.id)&&p.jump===0){pointer('jump','down',16);pointer('jump','up',16)}
     pointer('rainbow','down',15);pointer('rainbow','up',15);
   }
   const line=guide.route(p,8);
   const target=line[Math.min(3,line.length-1)]||g;
   const want=Math.atan2(p.x-target.x,p.z-target.z);
   const angle=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw));
   const steer=Math.min(1,Math.max(-1,angle*2.7));
   const throttle=Math.abs(angle)>.52?0:Math.abs(angle)>.20?.42:(line.length>6?.74:.46);
   pointer('joystick',n?'move':'down',10,55-36*steer,55-36*throttle);run(.03333);
 }
 pointer('joystick','up',10);run(.25);
 console.log(g.name,Math.round(p.x*10)/10,Math.round(p.z*10)/10,'distance',distance(p.x,p.z,g),'gems',qa.state.crystals);
 if(!qa.state.crystals.includes(g.id)){console.log(guide.route(p,6));process.exit(1);}
}
assert.equal(qa.state.quests.filter(id=>id.startsWith('guard-')).length,7);
el('map-button').click();doc.querySelector('[data-do="bridge"]').click();
assert.ok(distance(p.x,p.z,RAINBOW_START)<.1);
key('KeyW');run(7.85);console.log('end',p.x,p.z,p.y,p.deck);assert.ok(distance(p.x,p.z,RAINBOW_END)<4.0);
test('All seven by continuous riding, bridge button and crossing.');
process.exit(0);
