import {charm} from './guard.mjs';
import './boot.mjs';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { Window } from 'happy-dom';
import { ITEMS,CRYSTALS,START,STABLE,readSave,defaultSave } from '../../dist/valley.js';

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
const saved={...defaultSave(),started:true,sound:false,quality:"light",safe:STABLE,
  owned:["none","bow","bells","plume","bags"],wear:["bow"],maneColor:"#553311",tailColor:"#bb1166",items:ITEMS.map(a=>a.id),crystals:CRYSTALS.map(g=>g.id),
  quests:["oak","troll","goblin","guard-ruby"]};
win.localStorage.setItem("dolina-v1",JSON.stringify(saved));
win.localStorage.setItem("other-key","unchanged");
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
const command=name=>doc.querySelector('[data-do="'+name+'"]');
const restart=el('new-game');
function title(){
  el('pause-button').click();command('title').click();
  assert.ok(!el('cover').hidden&&!restart.hidden&&!restart.disabled);
}
function requestRestart(){
  restart.focus();restart.click();
  assert.ok(!el('overlay').hidden);
  assert.match(el('restart-warning').textContent,/zastąpi obecny zapis/);
  assert.equal(doc.activeElement,command('cancel'));
}
assert.equal(el('play-label').textContent,'Graj dalej');
assert.ok(!restart.hidden&&!restart.disabled);
assert.equal(restart.textContent,'Nowa gra');
assert.ok(readSave({getItem:()=>JSON.stringify({crystals:['ruby']})}).started);
for(const cancel of [()=>command('cancel').click(),()=>el('close').click(),()=>el('overlay').click(),()=>key('Escape')]){
  requestRestart();cancel();
  assert.ok(el('overlay').hidden&&!el('cover').hidden);
  assert.equal(doc.activeElement,restart);
  assert.deepEqual(readSave(win.localStorage),saved);
  assert.deepEqual(qa.state,saved);
}
el('play').click();run(.10);
assert.equal(el('stars').textContent,'21 / 21');
assert.ok(qa.world().finalBridge.visible);
assert.deepEqual(qa.state.wear,['bow']);
assert.equal(qa.p.x,STABLE.x);
console.log('OK cancel, close, backdrop, Esc and resume preserve previous adventure');

const count=qa.scene.children.length;
for(let turn=0;turn<2;turn++){
  title();requestRestart();command('new-game').click();
  assert.ok(el('cover').hidden&&el('overlay').hidden&&!el('hud').hidden);
  assert.equal(doc.activeElement,el('view'));
  run(.1);
  assert.ok(qa.state.run>0);
  const expected={...defaultSave({sound:false,quality:'light'}),started:true,run:qa.state.run};
  assert.deepEqual(qa.state,expected);
  assert.deepEqual(readSave(win.localStorage),expected);
  assert.equal(win.localStorage.getItem('other-key'),'unchanged');
  assert.equal(el('stars').textContent,'0 / 21');
  assert.equal(el('crystal-count').textContent,'0 / 7');
  assert.equal(doc.querySelectorAll('.slot.owned').length,0);
  assert.equal(qa.scene.children.length,count);
  assert.equal(el('region').textContent,'Łąka Motyli');
  assert.equal(qa.p.x,START.x);assert.equal(qa.p.z,START.z);
  assert.equal(qa.p.speed,0);assert.equal(qa.p.jump,0);
  assert.ok(!qa.world().finalBridge.visible);
  assert.ok(qa.loot().entries.every(a=>!a.got));
  assert.ok(qa.loot().entries.find(a=>a.id==='chest1').locked);
  assert.ok(qa.world().lanterns.every(l=>l.emissiveIntensity===.24));
  assert.ok(qa.world().jets.every(j=>j.opacity===.15));
  assert.ok(!el('notice').classList.contains('show'));
  qa.teleport({...ITEMS[0],yaw:0});run(.10);
  assert.equal(el('stars').textContent,'1 / 21');
  qa.teleport({x:1,z:18,yaw:0});
  key('KeyE');run(.15);key('KeyE',false);
  assert.ok(qa.state.quests.includes('troll')&&qa.state.owned.includes('bow'));
  run(2.1);
  for(const g of CRYSTALS){
    qa.teleport({...g,yaw:0});run(.10);
    assert.ok(!qa.state.crystals.includes(g.id),'reactivated guard for '+g.id);
    charm(g,key,run,qa);
    assert.ok(qa.state.crystals.includes(g.id));
    if(g!==CRYSTALS.at(-1))run(2.1);
  }
  assert.ok(qa.world().finalBridge.visible);
  console.log('OK restart '+(turn+1)+', fresh save, settings retained, star, troll, seven guards and final bridge');
}
