import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { ACCESSORIES,readSave,STABLE } from '../../dist/valley.js';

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
Object.defineProperties(doc.getElementById('view'),{clientWidth:{value:1280,writable:true},clientHeight:{value:800,writable:true}});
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
const {Vector3,Box3}=await import('three');
const piece=id=>doc.querySelector('[data-wear="'+id+'"]');
const choose=(part,value)=>doc.querySelector('[data-part="'+part+'Color"][data-colour="'+value+'"]').click();
const locks={Mane:[],Tail:[],Iskra:[]};
qa.horseGroup.traverse(o=>{
  if(!o.isSkinnedMesh||!o.material.name.includes('grzywa'))return;
  const {color,skinIndex}=o.geometry.attributes;
  for(let i=0;i<skinIndex.count;i++){
    const name=o.skeleton.bones[skinIndex.getX(i)].name;
    locks[name].push(()=>[color.getX(i),color.getY(i),color.getZ(i)]);
  }
});
function shade(part){
  const n=locks[part].length;
  assert.ok(n>0);
  return locks[part].reduce((arr,fn)=>fn().map((c,i)=>arr[i]+c/n),[0,0,0]);
}
const strands=[],wingBones=new Set();
let boots=0;
qa.horseGroup.traverse(o=>{
  if(!o.isSkinnedMesh||!o.material.name.startsWith('Lila ·'))return;
  const {color,position,skinWeight,skinIndex}=o.geometry.attributes;
  const name=o.material.name;
  if(name.includes('tęczow'))strands.push(color);
  if(name.includes('skrzydła')){
    assert.ok(o.material.map&&o.material.transparent&&!o.material.depthWrite);
    for(let i=0;i<position.count;i++)wingBones.add(o.skeleton.bones[skinIndex.getX(i)].name);
  }
  if(name.includes('buty')){
    for(let i=0;i<position.count;i++)if(position.getY(i)<2.06){
      assert.equal(o.skeleton.bones[skinIndex.getX(i)].name,'Iskra');
      assert.equal(skinWeight.getX(i),1);boots++;
    }
  }
});
assert.ok(boots>500);
assert.deepEqual([...wingBones].sort(),['WingL','WingR']);
for(const action of Object.values(qa.horseActions)){
  for(const name of wingBones){
    const track=action.getClip().tracks.find(t=>t.name===name+'.quaternion');
    assert.ok(track&&new Set(track.values).size>6,'Animated '+name);
  }
}
assert.equal(strands.length,2);
const dye=()=>strands.map(c=>Array.from(c.array)),original=dye();
const colours=strands.flatMap(c=>Array.from({length:c.count},(_,i)=>[c.getX(i),c.getY(i),c.getZ(i)]));
for(let channel=0;channel<3;channel++){
  assert.ok(colours.some(rgb=>rgb[channel]>.47&&rgb[(channel+1)%3]<.25));
}
console.log('OK rainbow vertex colours, two animated wings in each gait and boots bound to the saddle');
const tail=shade('Tail'),brow=shade('Iskra');
el('play').click();run(.5);el('home-button').click();
assert.ok(piece('bow').disabled);piece('bow').click();
assert.deepEqual(qa.state.wear,[]);
choose('mane','#edab44');
assert.deepEqual(shade('Tail'),tail);
const honey=shade('Mane');assert.ok(honey[0]>honey[2]);
const input=doc.querySelector('[data-picker="tailColor"]');
input.value='#0261fc';input.dispatchEvent(new win.Event('input',{bubbles:true}));
assert.deepEqual(shade('Mane'),honey);assert.deepEqual(shade('Iskra'),brow);
const blue=shade('Tail');assert.ok(blue[2]>blue[1]&&blue[1]>blue[0]);
console.log('OK separate colours on the actual mane and tail vertices, natural eyebrows');
el('close').click();
qa.state.owned=ACCESSORIES.map(a=>a.id);
el('home-button').click();
const ids=qa.state.owned.filter(a=>a!=='none');
for(const id of ids)piece(id).click();
assert.deepEqual(qa.state.wear,ids);
assert.ok(qa.decorations.children.every(o=>o.visible));
assert.equal(doc.querySelectorAll('.piece.selected').length,9);
assert.deepEqual(shade('Tail'),blue);
assert.notDeepEqual(shade('Mane'),honey);
piece('crown').click();
assert.ok(!qa.decorations.getObjectByName('crown').visible);
assert.ok(qa.decorations.getObjectByName('bow').visible&&qa.decorations.getObjectByName('wreath').visible);
assert.deepEqual(qa.state.wear,ids.filter(a=>a!=='crown'));
const restored=readSave(win.localStorage);
assert.equal(restored.maneColor,'#edab44');assert.equal(restored.tailColor,'#0261fc');
assert.deepEqual(restored.wear,qa.state.wear);
const old=readSave({getItem:()=>JSON.stringify({wear:'bow',owned:['bow'],items:['first-star']})});
assert.deepEqual(old.wear,['bow']);assert.deepEqual(old.items,['first-star']);
const bad=readSave({getItem:()=>JSON.stringify({wear:['bow','bow','none','trail'],owned:['bow'],tailColor:'red;',maneColor:'bad'})});
assert.deepEqual(bad.wear,['bow']);assert.equal(bad.tailColor,'natural');assert.equal(bad.maneColor,'natural');
console.log('OK layer nine accessories, remove one, preserve colours and import old saves');
el('close').click();
for(const [w,h] of [[1280,800],[900,540],[667,375],[390,844],[360,640],[768,1024]]){
  const vertical=w/h<=1.1;
  const panel={width:vertical?Math.min(520,w-16):Math.min(w*(w<=870?.50:.43),455),height:Math.min(h*(vertical?.46:.92),600)};
  el('panel').getBoundingClientRect=()=>panel;
  el('view').clientWidth=w;el('view').clientHeight=h;
  win.dispatchEvent(new win.Event('resize'));el('home-button').click();run(.1);
  qa.cam.updateMatrixWorld(true);
  const frame=new Box3(),v=new Vector3();
  qa.horseGroup.traverse(o=>{
    if(!o.isSkinnedMesh)return;
    for(let i=0;i<o.geometry.attributes.position.count;i++){
      o.getVertexPosition(i,v).applyMatrix4(o.matrixWorld).project(qa.cam);
      frame.expandByPoint(v);
    }
  });
  const bounds=[(1+frame.min.x)*w/2,(1+frame.max.x)*w/2,(1-frame.max.y)*h/2,(1-frame.min.y)*h/2];
  const [l,r,t,b]=bounds;
  assert.ok(l>=0&&t>=0&&r<=w&&b<=h&&(vertical?b<h-panel.height-8:r<w-panel.width-Math.min(w*.04,48)),[w,h,...bounds].join(' '));
  el('close').click();assert.ok(!qa.cam.view?.enabled);
}
el('home-button').click();piece('none').click();
assert.deepEqual(qa.state.wear,[]);assert.deepEqual(shade('Tail'),blue);assert.deepEqual(shade('Mane'),honey);
assert.ok(qa.decorations.children.every(o=>!o.visible));
choose('tail','natural');assert.deepEqual(shade('Tail'),tail);
console.log('OK model fits six simulated screen sizes and clearing items retains dye');

assert.deepEqual(dye(),original,'Horse dyes must not recolour the fairy');
