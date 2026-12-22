import {charm} from './guard.mjs';
import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { START,CRYSTALS,distance,direction,height } from '../../dist/valley.js';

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
function test(label){console.log('OK '+label);}

const {rainbowPoint,rainbowRoute}=await import('../../dist/valley.js');
const {GARDEN}=await import('../../dist/landmarks.js');
const {hedgeClearance}=await import('../../dist/garden.js');
el('play').click();run(.2);
const {p}=qa;
const frame=hz=>{clock+=1000/hz;advance(clock);};
function release(){
  for(const keycode of ['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','ShiftLeft'])key(keycode,false);
}
const joints=['WingL','WingR','Rider'].map(s=>qa.horseGroup.getObjectByName(s));
for(const hz of [30,60]){
  qa.teleport({...START,yaw:0});
  run(.5);
  const last=joints.map(j=>j.quaternion.clone());
  const largest=[0,0,0],total=[0,0,0],states=[];
  key('ArrowUp');
  for(let i=0;i<5*hz;i++){
    if(i===2.5*hz){key('Space');key('Space',false);}
    if(i===4*hz)release();
    frame(hz);
    const clip=qa.horse().getClip().name;
    if(clip!==states.at(-1))states.push(clip);
    joints.forEach((j,k)=>{
      const q=j.quaternion;
      assert.ok(Math.abs(q.length()-1)<.00001);
      const deg=last[k].normalize().angleTo(q.clone().normalize())*180/Math.PI;
      largest[k]=Math.max(largest[k],deg);
      total[k]+=deg;
      last[k].copy(q);
    });
  }
  assert.deepEqual(states,['Stęp','Kłus','Galop','Skok','Galop','Kłus','Stęp','Stój']);
  assert.ok(total[0]>160 && Math.abs(total[0]-total[1])<.1 && total[2]>50);
  // Detect discontinuities at clip boundaries, in degrees per second.
  assert.ok(Math.max(largest[0],largest[1])*hz<300 && largest[2]*hz<135);
  test('Fairy gait changes and jump at '+hz+' Hz. Peak joint changes in degrees '+largest.map(v=>v.toFixed(2)).join(', '));
}
for(const [x,y] of GARDEN.gates){
  const yaw=x===20?-Math.PI/2:x===50?Math.PI/2:0;
  for(const side of ['ArrowLeft','ArrowRight'])for(const way of [0,Math.PI]){
    qa.teleport({x,z:-y,yaw:yaw+way});
    const angle=p.yaw;
    key(side);
    for(let i=0;i<60;i++){
      const before=p.yaw;
      frame(30);
      assert.ok(Math.abs(p.yaw-before)>.04,'locked turn at '+[x,y,p.pitch,p.yaw]);
      assert.ok(hedgeClearance(p.x,p.z)>.54);
    }
    assert.ok(Math.abs(p.yaw-angle)>3.25);
    release();
  }
}
test('Continuous left and right turns facing both ways in all three garden gates');
for(const [x,z,yaw] of [[29,-101,0],[35,-106,0],[35,-125,Math.PI],[47,-125,Math.PI],[29,-119,-Math.PI/2]]){
  for(const side of ['ArrowLeft','ArrowRight']){
    qa.teleport({x,z,yaw});
    key('ArrowUp');run(.81);release();run(.25);
    const a=p.yaw;
    key(side);run(1.76);release();
    assert.ok(Math.abs(p.yaw-a)>2.98,'dead end at '+[x,z,p.x,p.z,p.yaw,p.pitch]);
    const back={x:p.x,z:p.z};
    key('ArrowUp');run(.62);release();
    assert.ok(distance(p.x,p.z,back)>1.15,'stuck after turn at '+[x,z,p.x,p.z,p.yaw]);
  }
}
test('Turn and leave five tight corridors in either direction');
// Unlock the bridge with real guard interactions.
for(const g of CRYSTALS){
  qa.teleport({...g,yaw:0});charm(g,key,run,qa);
}
for(const reverse of [false,true])for(const hz of [15,30,60])for(const offset of [0,.38,-.38]){
  const a=rainbowPoint(reverse?1:0),b=rainbowPoint(reverse?0:1);
  const yaw=a.yaw+(reverse?Math.PI:0),f=direction(yaw);
  qa.teleport({x:a.x-f.x*1.72+offset*a.nx,z:a.z-f.z*1.72+offset*a.nz,yaw});
  const k=hz===15?'KeyW':'ArrowUp';key(k);
  let on=false,exit=false,peak=0,worst=0;
  for(let i=0;i<hz*14;i++){
    frame(hz);
    if(qa.adventure().cinema){el('skip12').click();key(k)}
    if(p.deck){
      assert.ok(!exit,'mounted again');
      on=true;peak=Math.max(peak,p.y);worst=Math.max(worst,rainbowRoute(p.x,p.z).d);
    }else if(on){
      if(!exit)assert.ok(distance(p.x,p.z,b)<1.25,'left the deck too soon');
      exit=true;
      if(distance(p.x,p.z,b)>5)break;
    }
  }
  release();
  assert.ok(on&&exit&&peak>25&&worst<1.6&&!p.deck&&distance(p.x,p.z,b)>5,'exit '+[reverse,hz,offset,p.x,p.z,peak,worst,p.deck]);
  assert.ok(Math.abs(p.y-height(p.x,p.z))<.45);
}
test('18 unobstructed rainbow crossings, both banks, centre and off-centre, at 15/30/60 Hz');
