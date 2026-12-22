import {charm} from './guard.mjs';
import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { START,CRYSTALS,distance } from '../../dist/valley.js';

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
import {landmarks,chapters,rooms,flight,islands,rings,complete,regional} from '../../dist/story.js';
import {trailField} from '../../dist/trail.js';
import {readSave} from '../../dist/valley.js';
const {state:s,p}=qa,adv=qa.adventure(),done=id=>s.quests.includes(id);
el('play').click();run(.5);
const press=(k,d=.1)=>{key(k);run(d);key(k,false);run(.1)};
function page(id){
 press('KeyJ');assert.equal(qa.ui.dialog,'journal');
 const item=doc.querySelector('[data-travel="'+id+'"]');
 assert.ok(item,'journal has '+id);item.click();run(.21);
}
const pos=id=>landmarks.find(a=>a.id===id);
const line=trailField(qa.world().obstacles);
for(const a of landmarks){
  const pt=qa.collider().recover({...a,yaw:0});
  assert.ok(pt,a.id);assert.ok(line.set(a),a.id);
  const route=line.route(START,500);
  assert.ok(route.length>0&&distance(route.at(-1).x,route.at(-1).z,a)<4.2,'trail to '+a.id);
}
page('practice');assert.ok(adv.trial&&adv.air&&!flight(s));
const h=p.y;press('Space',.5);assert.ok(p.y>h+3);press('KeyQ',.5);assert.ok(p.y<h+2);
press('KeyW',2.76);assert.ok(distance(p.x,p.z,islands[0])<10);
press('KeyF');run(.94);assert.equal(adv.dock,islands[0]);press('KeyE');assert.ok(!adv.air&&!done('bell0'));
test('trial, climb, descent, first island landing and safe return without unlocking story');
page('weather-night');assert.equal(adv.weather,'night');page('weather-auto');
page('troll');assert.ok(!el('journal').hidden);
function act(id,pt=pos(id)){
 qa.teleport({...pt,yaw:0});run(.1);press('KeyE');
 assert.ok(done(id)||adv.room?.id===id||id==='tune'&&qa.ui.dialog==='tune',id+' at '+p.x+','+p.z+' suggested '+el('prompt-label').textContent);
}
function visit(id){
 page(id);
 const a=pos(id);
 act(id,qa.collider().recover({...a,yaw:0}));
 const objs=rooms[id].objects;
 function touch(n){
   const [x,z]=objs[n];
   for(let j=0;j<350&&Math.hypot(x-p.x,z-p.z)>4.4;j++){
     const target=Math.atan2(p.x-x,p.z-z),angle=Math.atan2(Math.sin(target-p.yaw),Math.cos(target-p.yaw));
     qa.controls.joyX=-Math.max(-1,Math.min(1,angle*5));
     qa.controls.joyY=Math.abs(angle)>.20?0:-.94;
     run(1/30);
   }
   qa.controls.joyX=qa.controls.joyY=0;run(.16);
   assert.ok(Math.hypot(x-p.x,z-p.z)<5.4,'reachable '+id+n+' '+p.x+','+p.z);
   press('KeyE');
 }
 press('KeyW',.21);assert.ok(p.z<17);
 if(id==='moon'){touch(1);assert.ok(!done('moon1'))}
 for(let i=0;i<3;i++){touch(i);assert.ok(done(id+i),id+i)}
 assert.ok(done(rooms[id].flag));
 press('KeyF');assert.ok(!adv.room);assert.equal(qa.horseGroup.parent,qa.scene);
}
act('troll',{x:1,z:17});
for(const id of ['seed1','seed0','seed2','garden'])act(id);
act('goblin',{x:45,z:-32});act('oak',{x:31.5,z:-12});
visit('moon');
act('dragon',{x:41,z:-70});act('tune',{x:58,z:-76});
for(const n of [1,0,2,1])doc.querySelector('[data-note="'+n+'"]').click();
assert.ok(done('song'));assert.equal(qa.ui.dialog,'');
press('Space',.24);press('Space',.31);assert.ok(p.jump>2.2);
test('troll, seeds, forest, order check, dragon tune and double jump');
act('gate1',{x:29,z:-98});act('gate2',{x:23,z:-110});visit('crypt');visit('library');visit('ice');visit('sea');
test('labyrinth, rescue, library and both notes');
for(const g of CRYSTALS){
 if(s.crystals.includes(g.id))continue;
 qa.teleport({...g,yaw:0});run(.1);charm(g,key,run,qa);
 assert.ok(s.crystals.includes(g.id),g.id);
}
page('bridge');key('KeyW');run(10);key('KeyW',false);
assert.ok(done('crossed')&&flight(s),'finish bridge');
el('skip12').click();
for(let i=0;i<3;i++){
 page('isle'+i);const a=islands[i];
 key('KeyW');
 for(let n=0;n<360&&distance(p.x,p.z,a)>6;n++)run(1/30);
 key('KeyW',false);run(.3);
 assert.ok(distance(p.x,p.z,a)<9,a.name);
 press('KeyF');run(.94);assert.equal(adv.dock,a);
 press('KeyE');assert.ok(done('bell'+i),'bell '+i);
}
assert.ok(complete(s));press('KeyE');assert.ok(done('final')&&adv.cinema);
assert.ok(chapters(s).every(q=>q.target===''));run(8.1);assert.equal(adv.cinema,0);
test('actual bridge, three flights, landings, bells, Echo and free play');
page('race');
key('KeyW');
for(let n=0;n<660&&adv.race>=0;n++){
 const a=rings[adv.race],want=Math.atan2(p.x-a.x,p.z-a.z);
 const delta=Math.atan2(Math.sin(want-p.yaw),Math.cos(want-p.yaw));
 qa.controls.joyX=-Math.max(-1,Math.min(1,delta*6));run(1/30);
}
key('KeyW',false);qa.controls.joyX=0;
assert.ok(s.bestFlight>0&&adv.race===-1,'finish race at '+adv.race);
const saved=readSave(win.localStorage);assert.equal(saved.bestFlight,s.bestFlight);
assert.ok(saved.quests.includes('final'));assert.equal(regional(s).reduce((n,r)=>n+r.total,0),21);
test('six hoops, stored record, regional star counts and saved progress');
press('KeyF');run(3.8);assert.ok(!adv.air&&insideLanding());
function insideLanding(){return !!qa.collider().solve(p.x,p.z,p.yaw,p.pitch,p.deck)}
page('weather-rain');run(.1);page('weather-bow');run(.1);
page('weather-dusk');run(.1);page('weather-day');run(.1);
test('ground landing after race, collision check and sky presets');
win.close();process.exit(0);
