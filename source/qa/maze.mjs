import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { ITEMS,CRYSTALS,readSave } from '../../dist/valley.js';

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
import { GARDEN } from '../../dist/landmarks.js';
import { hedgeClearance, riderRadius } from '../../dist/garden.js';
import { trailField } from '../../dist/trail.js';

el('play').click();
run(.5);
const {p}=qa;
const {Vector3}=await import('three');
const point=new Vector3();
function checkModel(x,z,sx,sz){
  qa.horseGroup.updateMatrixWorld(true);
  qa.horseGroup.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    o.skeleton.update();
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,point).applyMatrix4(o.matrixWorld);
      const gap=(point.x-x)*sx+(point.z-z)*sz;
      if(gap<GARDEN.radius+.04)assert.fail('mesh inside hedge '+[o.name,gap,x,z,sx,sz]);
    }
  });
}
const clear=()=>assert.ok(hedgeClearance(p.x,p.z)>=riderRadius,'inside hedge at '+[p.x,p.z]);
let jumps=0;
for(const [x,y,a,b] of GARDEN.walls){
  const count=(a-x+b-y)/6;
  for(let i=0;i<count;i++)for(const side of [-1,1]){
    const u=(i+.5)/count,X=x+(a-x)*u,Z=-(y+(b-y)*u);
    const sx=x===a?side:0,sz=y===b?side:0;
    qa.teleport({x:X+3.0*sx,z:Z+3.0*sz,yaw:Math.atan2(sx,sz)});
    clear();
    p.speed=11.8;
    key('ShiftLeft');key('KeyW');key('Space');
    let peak=0,closest=Infinity;
    for(let n=0;n<31;n++){
      run(1/30);
      clear();
      if(n===14||n===30)checkModel(X,Z,sx,sz);
      const gap=(p.x-X)*sx+(p.z-Z)*sz;
      closest=Math.min(closest,gap);
      assert.ok(gap>=GARDEN.radius+1.47,'passed hedge at '+[X,Z,sx,sz,gap,p.pitch,p.x,p.z]);
      peak=Math.max(peak,p.jump);
      if(p.jump>1.5)assert.equal(qa.tryMove(X,Z),false);
    }
    key('Space',false);key('KeyW',false);key('ShiftLeft',false);
    assert.ok(peak>1.5&&p.jump===0,'jump and landing at '+[X,Z,sx,sz,p.pitch,p.x,p.z]);
    assert.ok(closest<3.62,'did not reach hedge at '+[X,Z,sx,sz,closest]);
    jumps++;
  }
}
console.log('OK '+jumps+' jumps at a gallop on both sides of '+GARDEN.walls.length+' hedges');
const guide=trailField(qa.world().obstacles);
const treasures=[...ITEMS,...CRYSTALS].filter(o=>['sapphire','s15','s16','chest2'].includes(o.id));
assert.equal(treasures.length,4);
for(const [x,y] of GARDEN.gates){
  const [west,south]=GARDEN.bounds;
  const dx=y===south?0:(x===west?1:-1),dz=y===south?-1:0;
  qa.teleport({x:x-1.6*dx,z:-y-1.6*dz,yaw:Math.atan2(-dx,-dz)});
  key('ArrowUp');run(1.05);key('ArrowUp',false);
  assert.ok((p.x-x)*dx+(p.z+y)*dz>1.2,'gate closed '+[x,y]);
  assert.ok(qa.cam.position.y>p.y+8);
  clear();
  for(const g of treasures){
    assert.ok(guide.set(g));
    const path=guide.route({x,z:-y},400);
    assert.ok(Math.hypot(path[0].x-x,path[0].z+y)<.1);
    assert.ok(Math.hypot(path.at(-1).x-g.x,path.at(-1).z-g.z)<.1,'missing path to '+g.id);
    for(let i=1;i<path.length;i++){
      const a=path[i-1],b=path[i];
      for(let t=0;t<=1;t+=.25)assert.ok(hedgeClearance(a.x+t*(b.x-a.x),a.z+t*(b.z-a.z))>=riderRadius);
    }
  }
}
console.log('OK all three gates, raised camera and 12 routes to treasures');
const restore=x=>readSave({getItem:()=>JSON.stringify({version:2,safe:{x,z:-113,yaw:.7},crystals:['ruby'],items:['s15']})});
const {safe,crystals,items}=restore(32);
assert.ok(hedgeClearance(safe.x,safe.z)>riderRadius);
assert.ok(Math.hypot(safe.x-32,safe.z+113)<2);
assert.equal(safe.yaw,.7);
assert.deepEqual(crystals,['ruby']);assert.deepEqual(items,['s15']);
assert.deepEqual(restore(35).safe,{x:35,z:-113,yaw:.7});
console.log('OK save recovery and existing progress');
