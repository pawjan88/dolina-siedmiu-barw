// Regressions found in the playthroughs of version 12.
import './boot.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {Window} from 'happy-dom';
import {ITEMS,CRYSTALS,START,STABLE,RAINBOW_START,rainbowPoint,defaultSave,readSave,mergeSave,distance,height} from '../../dist/valley.js';
import {islands,mapMarks} from '../../dist/story.js';
import {trailField} from '../../dist/trail.js';

const win=new Window({url:'http://localhost:3000'}),doc=win.document;
doc.write(await readFile(new URL('../../dist/index.html',import.meta.url),'utf-8'));
let advance,clock=1000;
Object.assign(globalThis,{window:win,self:win,document:doc,innerWidth:1280,innerHeight:800,matchMedia:()=>({matches:false}),
  HTMLButtonElement:win.HTMLButtonElement,Audio:class{play(){return Promise.resolve();}pause(){}},requestAnimationFrame:cb=>{advance=cb;}});
let points=[];
const context=new Proxy({},{get:(t,k)=>/Gradient$/.test(k)?()=>({addColorStop(){}}):
  k==='beginPath'?()=>{points=[];}:k==='moveTo'||k==='lineTo'?(x,y)=>points.push([x,y]):()=>{}});
win.HTMLCanvasElement.prototype.getContext=()=>context;
win.HTMLElement.prototype.setPointerCapture=()=>{};
win.HTMLElement.prototype.getBoundingClientRect=()=>({x:0,y:0,left:0,top:0,width:110,height:110,right:110,bottom:110});
new Function(await readFile(new URL('../../dist/icons.js',import.meta.url),'utf-8'))();
globalThis.fetch=async url=>new Response(await readFile(new URL('../../dist/'+url,import.meta.url)));
const {qa}=await import('../../dist/game.js');
for(let i=0;i<200&&!qa.ready();i++)await new Promise(r=>setTimeout(r,20));
const el=id=>doc.getElementById(id),{p,state:s}=qa,adv=qa.adventure();
const run=(t,fn=()=>{})=>{for(let i=0;i<Math.round(t*30);i++){clock+=1000/30;fn();advance(clock);}};
const key=(code,down=true)=>win.dispatchEvent(new win.KeyboardEvent(down?'keydown':'keyup',{code,bubbles:true,cancelable:true}));
const press=(k,d=.1)=>{key(k);run(d);key(k,false);run(.1);};
const page=id=>{press('KeyJ');doc.querySelector('[data-travel="'+id+'"]').click();run(.1);};
el('play').click();run(.3);

const field=trailField(qa.world().obstacles);
for(const a of [...ITEMS,...CRYSTALS]){
  assert.ok(field.set(a),a.id);
  const end=field.route(START,900).at(-1);
  assert.ok(end&&distance(end.x,end.z,a)<2.1,'fireflies lead to '+a.id);
}
for(const code of ['KeyW','KeyS']){
  qa.teleport({x:71.0621,z:-91.7162,yaw:-1.491213});
  let far=0;key(code);run(12,()=>far=Math.max(far,distance(p.x,p.z,{x:71.06,z:-91.72})));key(code,false);run(.2);
  assert.ok(far>3,code+' leaves the crystal spires, moved '+far);
}
console.log('OK fireflies reach every treasure and a wedged rider turns free');

const chests=ITEMS.filter(a=>a.type==='chest');
s.quests.push('goblin','troll');s.owned.push('saddle');
qa.loot().entries.find(a=>a.id==='chest1').locked=false;
for(const a of chests){
  qa.teleport({...a,yaw:0});run(.1);
  assert.ok(s.owned.includes(a.reward)&&qa.decorations.children.concat(qa.horseGroup.getObjectByName(a.reward)).some(o=>o?.name===a.reward&&o.visible),a.reward);
}
assert.deepEqual(readSave({getItem:()=>JSON.stringify({items:['chest2'],owned:['saddle']})}).owned,['none','saddle','plume']);
console.log('OK each chest holds its own ornament, also in older saves');

const other=readSave(win.localStorage);
other.items.push('s2');other.quests.push('guard-ruby');win.localStorage.setItem('dolina-v1',JSON.stringify(other));
win.dispatchEvent(new win.Event('blur'));
assert.ok(s.items.includes('s2')&&readSave(win.localStorage).items.includes('s2'));
assert.ok(qa.loot().entries.find(a=>a.id==='s2').got);
assert.equal(el('stars').textContent,s.items.filter(id=>/star|^s\d/.test(id)&&!id.startsWith('shoe')).length+' / 21');
const newer={...defaultSave(),run:s.run+5,started:true};win.localStorage.setItem('dolina-v1',JSON.stringify(newer));
win.dispatchEvent(new win.Event('blur'));
assert.deepEqual(readSave(win.localStorage),newer,'a stale tab leaves the newer adventure alone');
assert.equal(mergeSave({...defaultSave(),run:9},{...defaultSave(),run:3,items:['s2']}),'');
win.localStorage.setItem('dolina-v1',JSON.stringify(s));
console.log('OK two tabs share progress and respect a new adventure');

qa.teleport({x:0,z:30,yaw:Math.PI/2});run(.1);
// The marker is the last path of the map. It must point the way Iskra faces.
el('map-button').click();
const [tip,a,b]=points,mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
assert.ok(tip[0]<mid[0]-5&&Math.abs(tip[1]-mid[1])<1,'map arrow points west');
el('close').click();
el('home-button').click();assert.equal(el('region').textContent,'Zamek Siedmiu Barw');el('close').click();
console.log('OK map arrow and region name in the stable');

const {landAt}=await import('../../dist/ground.js');
const {REGIONS}=await import('../../dist/valley.js');
for(const [region,layer] of [[1,0],[0,1],[3,2],[4,3]]){
  const k=landAt(REGIONS[region].x,REGIONS[region].z);
  assert.equal(k.indexOf(Math.max(...k)),layer,REGIONS[region].name+' has its own ground');
}
for(let x=-126;x<=126;x+=6)for(let z=-163;z<=77;z+=6){
  const k=landAt(x,z),sum=k.reduce((a,b)=>a+b);
  assert.ok(k.every(v=>v>=0&&v<=1)&&sum<1.0001,'ground weights stay in range');
}
console.log('OK ground of the regions');

const fresh=mapMarks(defaultSave()),ids=(k,list)=>list.filter(m=>m.kind===k).map(m=>m.id);
assert.deepEqual(ids('gates',fresh),[],'unopened realms stay secret');
assert.deepEqual(ids('tasks',fresh).sort(),['dragon','goblin','oak','troll']);
assert.equal(ids('stars',fresh).length,21);assert.equal(fresh.find(m=>m.main).id,'troll');
const later=mapMarks({...defaultSave(),items:['s2'],quests:['troll','garden','goblin','oak','firefly']});
assert.ok(later.find(m=>m.id==='moon').done&&!ids('stars',later).includes('s2')&&later.find(m=>m.main).id==='dragon');
el('map-button').click();
const layer=id=>doc.querySelector('[data-layer="'+id+'"]'),canvas=()=>doc.querySelector('.map-canvas');
const tap=(x,z)=>{const c=canvas();c.getBoundingClientRect=()=>({left:0,top:0,width:760,height:460});
  c.dispatchEvent(new win.MouseEvent('click',{clientX:380+x*3.55,clientY:317+z*2.17,bubbles:true}));};
layer('stars').click();assert.equal(layer('stars').getAttribute('aria-pressed'),'false');
tap(9,45);assert.equal(qa.ui.dialog,'map','hidden stars do not react');
layer('stars').click();tap(9,45);assert.equal(qa.ui.dialog,'');run(.4);
assert.match(el('direction12').textContent,/Gwiazdka/);
qa.teleport({x:-10,z:-80,yaw:0});el('map-button').click();tap(STABLE.x,STABLE.z);run(.4);
assert.match(el('direction12').textContent,/Stajnia/);
qa.teleport(STABLE);run(.5);assert.doesNotMatch(el('direction12').textContent,/Stajnia/,'guide ends at the stable');
console.log('OK map layers, secrets and routes from marks');

s.quests.push('garden','firefly','dragon');qa.teleport({x:58,z:-76,yaw:0});run(.1);press('KeyE');
assert.equal(qa.ui.dialog,'tune');
for(const n of [0,0,2,1])doc.querySelector('[data-note="'+n+'"]').click();
assert.ok(s.quests.includes('song'));
console.log('OK a repeated first note starts the tune again');

s.crystals.push(...CRYSTALS.map(g=>g.id).filter(id=>!s.crystals.includes(id)));s.quests.push('crossed');
qa.teleport({...RAINBOW_START,yaw:rainbowPoint(0).yaw});key('KeyW');run(3);key('KeyW',false);assert.ok(p.deck);
press('KeyF');assert.ok(!adv.air);page('sky');assert.ok(!adv.air&&p.deck,'same answer from F and the journal');
qa.teleport(START);page('sky');
const towers=qa.world().obstacles.filter(o=>o.height>9);
for(const [x,z,yaw] of [[4.4,-90,0],[-6.1,-85,0],[13.7,-135,Math.PI],[-20,-124.4,-Math.PI/2],[30,-115.9,Math.PI/2]]){
  Object.assign(p,{x,z,yaw,y:36,speed:0});key('KeyQ');run(1.5);
  const from=[p.x,p.z];key('KeyW');
  run(4,()=>{for(const o of towers)assert.ok(distance(p.x,p.z,o)>=o.r||p.y>height(o.x,o.z)+o.height-.1,'flight through '+o.kind+' '+[o.x,o.z,p.y]);});
  key('KeyW',false);key('KeyQ',false);
  assert.ok(Math.hypot(p.x-from[0],p.z-from[1])>25,'towers do not stop the flight');
}
page('race');assert.equal(adv.race,0);p.yaw=Math.PI/2;key('KeyW');run(6);key('KeyW',false);
assert.equal(adv.race,-1);assert.ok(adv.air);assert.ok(distance(p.x,p.z,islands[0])>20);
console.log('OK takeoff rule, flight above towers and abandoned race');

// The gem previews must work right after a new adventure resets the clock.
const {createAudio}=await import('../../dist/audio.js');
const started=[],param=()=>new Proxy({value:0},{get:(t,k)=>k==='value'?0:()=>{}});
win.AudioContext=class{
  currentTime=0;sampleRate=100;destination={};
  createGain(){return {gain:param(),connect(){},disconnect(){}};}
  createBuffer(){return {getChannelData:()=>new Float32Array(45)};}
  createBufferSource(){const n={playbackRate:{},connect(){},disconnect(){},stop(){},start(){started.push(n.buffer);}};return n;}
  resume(){return Promise.resolve();}
  decodeAudioData(b){return Promise.resolve(b.id);}
};
globalThis.fetch=async id=>({ok:true,arrayBuffer:async()=>({id})});
const audio=createAudio({sound:true,crystals:[]});audio.start();await new Promise(r=>setTimeout(r,60));
const by={x:CRYSTALS[0].x+5,z:CRYSTALS[0].z},cues=()=>started.filter(id=>id.includes('gem-')).length;
audio.nearby(by,0,600);assert.equal(cues(),1);
audio.restart();audio.nearby(by,0,1);assert.equal(cues(),2);
console.log('OK crystal previews after a new adventure');
win.close();process.exit(0);
