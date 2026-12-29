import {charm} from './guard.mjs';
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

// Simulate Web Audio transport to observe the real game and its DOM controls.
// Each decoded buffer is identified by its input file.
const sources=[],files=new Map();
const local=globalThis.fetch;
globalThis.fetch=async url=>{
  if(!url.endsWith('.mp3'))return local(url);
  const bytes=await readFile(new URL('../../dist/'+url,import.meta.url));
  assert.ok(bytes.length>800);
  const id=url.split('/').pop().slice(0,-4),data=new Uint8Array(bytes).buffer;
  files.set(data,id);
  return {ok:true,arrayBuffer:async()=>data};
};
function param(value=0){
  return {value,cancelScheduledValues(){},setTargetAtTime(v){this.value=v;},
    setValueAtTime(v){this.value=v;},exponentialRampToValueAtTime(v){this.value=v;}};
}
function node(){
  return {connect(to){this.output=to;return to;},disconnect(){},start(){},stop(){}};
}
let count=0;
win.AudioContext=class{
  constructor(){count++;this.sampleRate=32000;}
  get currentTime(){return clock/1000;}
  async resume(){}
  createGain(){return {...node(),gain:param(1)};}
  createBuffer(ch,n){return {getChannelData(){return new Float32Array(n);}};}
  createOscillator(){return {...node(),frequency:param()};}
  createBiquadFilter(){return this.createOscillator();}
  createBufferSource(){
    return {...node(),playbackRate:param(1),
      start(){this.at=clock;this.volume=this.output?.gain?.value;sources.push(this);},
      stop(at){this.end=at??clock/1000;}};
  }
  async decodeAudioData(data){return files.get(data);}
};
const played=prefix=>sources.filter(s=>typeof s.buffer==='string'&&s.buffer.startsWith(prefix));
const hoofs=()=>played('hoof-').length;
const forest=()=>played('woods').filter(s=>s.end===undefined);
const mute=()=>doc.querySelector('.sound').click();
const wait=async()=>{
  for(let n=0;n<40&&files.size<16;n++)await new Promise(r=>setTimeout(r,10));
  assert.equal(files.size,16);assert.equal(new Set(files.values()).size,16);
};
assert.equal(count,0);
el('play').click();await wait();run(.5);assert.equal(count,1);
assert.equal(hoofs(),0);
qa.teleport({x:0,z:30,yaw:0});
key('ArrowUp');run(1.48);
assert.ok(hoofs()>=4);assert.equal(new Set(played('hoof-').map(s=>s.buffer)).size,4);
const before=hoofs();
key('Space');run(.48);key('Space',false);
assert.ok(qa.p.jump>0);assert.equal(hoofs(),before);
assert.equal(played('neigh').length,1);
run(.54);assert.equal(qa.p.jump,0);assert.equal(hoofs(),before+1);
key('ArrowUp',false);run(1.2);const rest=hoofs();run(1);assert.equal(hoofs(),rest);
pointer('jump','down',7);run(.1);pointer('jump','up',7);
assert.equal(played('neigh').length,2);run(1.11);
test('Four hoof recordings, silent flight and rest, one whinny per keyboard and touch jump');
const woods=()=>{qa.teleport({x:43,z:-22,yaw:0});run(.55);};
woods();assert.equal(forest().length,1);assert.ok(forest()[0].loop&&forest()[0].output.gain.value>.3);
run(1);assert.equal(forest().length,1);
assert.equal(forest()[0].loopEnd-forest()[0].loopStart,30);
const mist=played('mist-').length;run(24);assert.ok(played('mist-').length>mist&&played('mist-').length<mist+5,'rare forest sounds');
qa.teleport({x:43,z:-22,yaw:0});run(.55);
el('pause-button').click();run(.5);assert.equal(forest().length,0);
el('close').click();run(.4);assert.equal(forest().length,1);
win.dispatchEvent(new win.Event('blur'));run(.35);assert.equal(forest().length,0);
win.dispatchEvent(new win.Event('focus'));run(.4);assert.equal(forest().length,1);
mute();assert.equal(forest().length,0);
key('Space');run(.3);key('Space',false);run(1.11);
assert.equal(played('neigh').length,2);assert.equal(forest().length,0);
mute();run(.4);assert.equal(forest().length,1);assert.equal(count,1);
qa.teleport({x:0,z:30,yaw:0});run(.6);assert.equal(forest().length,0);
test('Forest gain by region, single loop through pause, mute, focus and exit');
for(const gem of CRYSTALS){
  run(4);
  qa.teleport({x:gem.x,z:gem.z+6,yaw:0});run(.45);
  const name='gem-'+gem.id;
  assert.ok(played(name).some(s=>s.volume>0&&s.volume<.4),'quiet hint '+name);
  qa.teleport({...gem,yaw:0});run(.10);charm(gem,key,run,qa);
  assert.ok(qa.state.crystals.includes(gem.id),'collected '+name);
  assert.equal(played(name).filter(s=>s.volume>.6).length,1);
}
assert.equal(qa.world().finalBridge.visible,true);
test('Seven shielded crystals announce their own motif and play it on collection');
el('pause-button').click();
