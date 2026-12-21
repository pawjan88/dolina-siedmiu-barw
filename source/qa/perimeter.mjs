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
const {mapX,mapZ}=await import('../../dist/minimap.js');
const {guardians}=await import('../../dist/guardians.js');
const {Scene}=await import('three');
const {readSave}=await import('../../dist/valley.js');
const old=readSave({getItem(){return JSON.stringify({version:2,crystals:['ruby'],quests:['guard-amber']});}});
const friends=guardians(new Scene(),old);
assert.equal(friends.blocked.size,5);
assert.ok(!friends.blocked.has('ruby')&&!friends.blocked.has('amber'));
console.log('OK Friendly guardians persist, including gems from earlier saves');

let peak=0;
for(let n=0;n<720;n++){
  const t=n*Math.PI/360,u=Math.cos(t),v=Math.sin(t);
  let lo=0,hi=190;
  for(let i=0;i<24;i++){
    const r=(lo+hi)*.5;
    if(inside(r*u,r*v-40))lo=r;else hi=r;
  }
  const x=lo*u,z=lo*v-40;
  assert.ok(inside(x,z)&&!qa.tryMove(x+.05*u,z+.05*v));
  assert.ok(mapX(x)>10&&mapX(x)<290&&mapZ(z)>10&&mapZ(z)<290);
  for(let step=-5;step<=5;step+=.25){
    const y=height(x+step*u,z+step*v),next=height(x+(step+.25)*u,z+(step+.25)*v);
    assert.ok(Number.isFinite(y)&&Number.isFinite(next));
    peak=Math.max(peak,Math.abs(y-next));
  }
}
assert.ok(peak<1);
console.log('OK 720 perimeter samples, map position, elevation and collision, peak change per 0.25:',peak);
const tiles=[];
qa.scene.traverse(o=>{if(o.geometry?.attributes.aBlend)tiles.push(o);});
assert.equal(tiles.length,48);
const {position,uv}=tiles[0].geometry.attributes;
for(let i=0;i<position.count;i++){
  const x=position.getX(i),z=position.getZ(i);
  assert.ok(Number.isFinite(position.getY(i)));
  assert.ok(Math.abs(uv.getX(i)-x*.235)<.00001);
  assert.ok(Math.abs(uv.getY(i)-z*.235)<.00001);
}
console.log('OK Continuous ground UVs for all '+position.count+' vertices');

// Every interior edge must belong to two triangles. At the perimeter of a
// tile both levels must retain every unit edge for a crack-free transition.
const visited=new Set();
const centers=tiles.map(t=>t.geometry.boundingSphere.center);
for(const {x,z} of centers){
  qa.world().tick(0,{...qa.p,x,z},qa.cam);
  for(const obj of tiles){
    const g=obj.geometry;
    if(visited.has(g))continue;
    visited.add(g);
    const counts=new Map(),index=g.index.array;
    let area=0;
    for(let i=0;i<index.length;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      const cross=(b%289-a%289)*((c/289|0)-(a/289|0))-(c%289-a%289)*((b/289|0)-(a/289|0));
      assert.ok(cross<0,'No inverted or zero-area triangles');
      area-=cross/2;
      for(let j=0;j<3;j++){
        const u=index[i+j],v=index[i+(j+1)%3],id=Math.min(u,v)*100000+Math.max(u,v);
        counts.set(id,(counts.get(id)||0)+1);
      }
    }
    assert.equal(area,48*38);
    let border=0;
    for(const [id,n] of counts){
      if(n===2)continue;
      assert.equal(n,1);
      const delta=id%100000-Math.floor(id/100000);
      assert.ok(delta===1||delta===289);
      border++;
    }
    assert.equal(border,2*(48+38));
  }
}
console.log('OK Triangle orientation, coverage and shared edges across '+visited.size+' terrain meshes');
assert.equal(visited.size,96);
win.close();
