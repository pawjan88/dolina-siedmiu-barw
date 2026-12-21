import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { inside,height,direction,OAK } from '../../dist/valley.js';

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
Object.defineProperties(doc.getElementById('view'),{clientWidth:{value:1280},clientHeight:{value:800}});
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
const {Vector3}=await import('three');
const {hedgeClearance}=await import('../../dist/garden.js');
el('play').click();run(.3);
const {p}=qa,collider=qa.collider();
const v=new Vector3();
const trees=qa.world().ridingObstacles.filter(o=>o.kind==='tree');
const playable=trees.filter(t=>inside(t.x,t.z));
let tested=0,poses=0;
function checkPose(){
  assert.ok(collider.solve(p.x,p.z,p.yaw,p.pitch,false),'invalid pose '+[p.x,p.z,p.yaw,p.pitch]);
  assert.ok(Math.abs(qa.p.y-height(p.x,p.z))<.6);
  assert.ok(Number.isFinite(qa.cam.position.y));
  assert.equal(p.feet.length,4);
  poses++;
}
function checkMesh(tree){
  qa.horseGroup.updateMatrixWorld(true);
  qa.horseGroup.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld);
      const gap=tree?Math.hypot(v.x-tree.x,v.z-tree.z)-tree.r*1.12:hedgeClearance(v.x,v.z);
      if(gap<0)assert.fail('mesh contact '+[o.name,gap,tree?.x,tree?.z,p.x,p.z,p.yaw,v.x,v.z]);
    }
  });
}
for(const t of playable){
  for(let n=0;n<12;n++){
    const yaw=n*Math.PI/6,f=direction(yaw);
    const x=t.x-f.x*(4+t.r),z=t.z-f.z*(4+t.r);
    if(!collider.solve(x,z,yaw,0,false)||height(x,z)<.4)continue;
    const pose={x,z,pitch:0,yaw,deck:false};
    for(let i=0;i<10;i++){
      collider.move(pose,yaw,0,.79,()=>true);
      assert.ok(Math.hypot(pose.x-t.x,pose.z-t.z)>t.r+2);
      assert.ok(collider.solve(pose.x,pose.z,pose.yaw,0,false));
    }
    tested++;break;
  }
}
assert.ok(tested>.94*playable.length);
console.log('OK full-speed approaches to '+tested+' of '+playable.length+' playable trunks');
const samples=[...playable.filter(t=>t.x>18&&t.x<66&&t.z>-40&&t.z<14).slice(0,8),playable.find(t=>t.x===OAK.x)];
let rides=0;
for(const tree of samples)for(const backwards of [false,true]){
  for(let i=0;i<16;i++){
    const yaw=i*Math.PI/8,f=direction(yaw),dir=backwards?-1:1;
    const x=tree.x-f.x*(4.4+tree.r)*dir,z=tree.z-f.z*(4.4+tree.r)*dir;
    if(!collider.solve(x,z,yaw,0,false)||height(x,z)<.65)continue;
    qa.teleport({x,z,yaw});p.speed=backwards?-3.2:11.8;
    const code=backwards?'KeyS':'KeyW';key(code);key('ShiftLeft');key('Space');
    for(let j=0;j<20;j++){
      clock+=1000/15;advance(clock);checkPose();
      if(j===7||j===16)checkMesh(tree);
    }
    key('Space',false);key('ArrowRight');
    for(let j=0;j<35;j++){
      run(1/30);checkPose();
      if(j%8===0)checkMesh(tree);
    }
    key(code,false);key('ShiftLeft',false);key('ArrowRight',false);
    rides++;break;
  }
}
assert.ok(rides>=10);
console.log('OK '+rides+' forward/backward approaches, jumping, turning and animated mesh checks');
for(const [x,z,yaw] of [[29,-101,0],[35,-113,1.3],[23,-125,0],[47,-107,-.27]]){
  qa.teleport({x,z,yaw});
  for(const arrow of ['ArrowLeft','ArrowRight']){
    key(arrow);key('KeyW');key('ShiftLeft');
    for(let n=0;n<125;n++){
      if(n%35===1)key('Space');if(n%35===2)key('Space',false);
      run(1/30);checkPose();
      if(n%10===0)checkMesh();
    }
    key(arrow,false);key('KeyW',false);key('ShiftLeft',false);
  }
}
for(const t of samples){
  const pt=collider.recover({x:t.x,z:t.z,yaw:.25});
  assert.ok(pt&&collider.solve(pt.x,pt.z,pt.yaw,0,false));
}
console.log('OK maze corners, recovery and '+poses+' valid moving poses');
