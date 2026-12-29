import {createAdventure} from './adventure.js';
import {landmarks} from './story.js';
import {ITEMS} from './valley.js';
import {ridingFabric,creatureFabric} from './surfaces.js';
import {forestShadows} from './shadows.js';
import {specialiseSkin,adapter} from './rendering.js';
import { createRiderCollider,horseScale } from './riding.js';
import { gardenDistance } from './garden.js';
import {guardians} from './guardians.js';
import {trailField} from './trail.js';
import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { STAR_TOTAL, starCount, START, STABLE, inside, CRYSTALS, QUESTS, ACCESSORIES, RAINBOW_START, RAINBOW_END, rainbowRoute, rainbowPoint,
  height, distance, ground, regionAt, readSave, writeSave, defaultSave, hairColour, mergeSave, steer, direction, targetFor, smooth, pointLine } from './valley.js';
import { makeWorld } from './world.js';
import { makeUI, $ } from './interface.js';
import { createAudio } from './audio.js';
import { collectables, makeEffects } from './effects.js';

const storage={getItem:key=>window.localStorage.getItem(key),setItem:(key,value)=>window.localStorage.setItem(key,value)};
const state=readSave(storage);
let staleTab=false;
function save(){
  const result=mergeSave(state,readSave(storage));
  if(result==='stale'){
    if(!staleTab){staleTab=true;ui.flash('W innej karcie rozpoczęto nową grę. Odśwież stronę.','help',7000);}
    return;
  }
  staleTab=false;
  if(result)adoptProgress();
  writeSave(storage,state);
}
function adoptProgress(){
  if(!ready)return;
  for(const q of targets)q.done=state.quests.includes(q.id);
  guards.sync();loot.sync();updateWorldState();ui.sync();
}
const audio=createAudio(state);
const coarse=matchMedia('(pointer:coarse)').matches;
const quality={current:'auto',software:false,hardware:false};
function resolution(){
  const level=quality.current;
  let ratio=Math.min(window.devicePixelRatio||1,level==='high'?1.65:level==='light'?1.05:1.36);
  // Only reduce the 3D drawing buffer. The map, captions and controls stay sharp.
  if(level==='light'){
    const pixels=$('view').clientWidth*$('view').clientHeight;
    ratio=Math.min(ratio,Math.sqrt((quality.software?168000:1080000)/Math.max(1,pixels)));
  }
  return ratio;
}
const scene=new T.Scene();
scene.fog=new T.FogExp2('#bfd2dc',.0057);
const camera=new T.PerspectiveCamera(57,innerWidth/innerHeight,.085,550);
const ambient=new T.HemisphereLight('#d4e9ff','#907957',1.27);
scene.add(ambient);
const sun=new T.DirectionalLight('#fff1d2',3.02);
sun.position.set(42,41,-24);sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);
sun.shadow.normalBias=.023;sun.shadow.bias=-.00014;sun.shadow.radius=3;
Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:1,far:132});
scene.add(sun,sun.target);
const fill=new T.DirectionalLight('#e5f3ff',.68);fill.position.set(33,14,-48);scene.add(fill);
const horse=new T.Group();horse.rotation.order='YXZ';horse.scale.setScalar(horseScale);horse.renderOrder=-5;scene.add(horse);
const decorations=new T.Group();horse.add(decorations);
const p={x:state.safe.x,z:state.safe.z,y:height(state.safe.x,state.safe.z),yaw:state.safe.yaw,
  pitch:0,avoid:0,speed:0,run:0,jump:0,jVel:0,land:0,deck:false,moveHeld:0,blocked:0,wading:0};
const controls={keys:new Set(),joyX:0,joyY:0,joyId:null,rayIds:new Set(),held:false,jumpUntil:0,rayUntil:0};
const guards=guardians(scene,state);
const targets=QUESTS.map(q=>({...q,y:height(q.x,q.z),done:state.quests.includes(q.id),clock:0,dance:0}));
const loader=new GLTFLoader();
const look=new T.Vector3(),camPos=new T.Vector3();
const V=(x,y,z)=>new T.Vector3(x,y,z);
const surfaceTextures=new T.TextureLoader();
const wingMap=surfaceTextures.load('./assets/wings.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;});
const clothMap=surfaceTextures.load('./assets/weave-2k.webp',t=>{t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(3,3);});
let adv,collider,renderer,world,effects,loot,mixer,horseModel,horseActions={},horseAction,coatMaterials=[],maneMaterials=[],saddleMaterials=[];
let hoofMesh;
const feet=[];
let rayMark=null,rayMarkUntil=0;
let redraw=true,playing=false,paused=false,ready=false,elapsed=0,frameAt=0,saveAt=0,nextFoot=0,beat=0,nextEffect=0,lastPaint=0,lastChirp=0,flowerTime=-100,
  lastPrompt=0,coverBlend=0,fadeSafe=0,sunAt=0,nextResolution=0,slowTime=0,qualityLoaded='';
let guide,guideTarget=null,guideLine=[],lastGuide=-1;
const trailLight=new T.InstancedMesh(new T.IcosahedronGeometry(.117,1),new T.MeshBasicMaterial({color:'#fff799',toneMapped:false}),32);
trailLight.count=0;trailLight.frustumCulled=false;scene.add(trailLight);
const firefly=new T.Object3D();
const bridgeYaw=rainbowPoint(0).yaw;
function rideBridge(){
  if(state.crystals.length!==7)return;
  guideTo(null);teleport({...RAINBOW_START,yaw:bridgeYaw});audio.speak('bridge',true);
}
function guideTo(id){
  const goal=CRYSTALS.find(a=>a.id===id)||landmarks.find(a=>a.id===id)||ITEMS.find(a=>a.id===id);
  if(!goal||guideTarget===goal){
    guideTarget=null;trailLight.count=0;return;
  }
  guide??=trailField(world.obstacles);
  if(!guide.set(goal))return;
  guideTarget=goal;lastGuide=-1;audio.speak('guide',true);
  ui.flash('Świetliki prowadzą do celu · '+(goal.name||'Gwiazdka'),'crystal',2400);
}
function tickTrail(){
  if(!guideTarget||p.deck||adv?.special){trailLight.count=0;return;}
  if(guideTarget.id==='stable'&&distance(p.x,p.z,guideTarget)<5){guideTo(null);return;}
  if(elapsed-lastGuide>.21){
    guideLine=guide.route(p,38);lastGuide=elapsed;
  }
  trailLight.count=0;
  for(let i=1;i<guideLine.length;i+=1){
    const a=guideLine[i],b=guideLine[i+1]||a;
    if(distance(p.x,p.z,a)<1.9||i>32)continue;
    const t=(elapsed*1.72)%1;
    firefly.position.set(a.x+(b.x-a.x)*t+.19*Math.sin(i+elapsed*2),Math.max(.4,a.y)+.59+.14*Math.sin(i+elapsed*3),a.z+(b.z-a.z)*t);
    firefly.scale.setScalar(.78+.36*Math.sin(i*1.1-elapsed*3));
    firefly.updateMatrix();trailLight.setMatrixAt(trailLight.count++,firefly.matrix);
  }
  trailLight.instanceMatrix.needsUpdate=true;
}
const ui=makeUI(state,{
  graphics(){
    const type=quality.software?'Renderowanie programowe (CPU)':quality.hardware?'Akceleracja GPU':'Urządzenie graficzne nierozpoznane';
    const canvas=renderer.domElement;
    return 'WebGL 2 · '+type+' · '+canvas.width+' × '+canvas.height;
  },
  menu:id=>adv.menu(id),note:n=>adv.note(n),navigate:id=>adv.navigate(id),
  guideTo(id){if(adv?.special)adv.navigate(id);else guideTo(id)},guide:()=>guideTarget?.id,
  bridge:rideBridge,
  play:start,newGame,home,dialog(value){redraw=true;paused=!!value;if(paused)audio.quiet();resetInput();cameraUpdate(1,true,value==='stable');if(value==='stable'){plantFeet();world.tick(elapsed,p,camera);}},wear:wearAccessory,colour:changeColour,
  sound(){audio.start();audio.toggle();save();},voice:id=>audio.speak(id),quality:setQuality,
  title(){if(adv?.special)teleport(state.safe);playing=false;resetInput();ui.show(true);ui.ready();save();},
  position:()=>p
});
function setQuality(value,persist=true){
  redraw=true;
  if(persist){state.quality=value;save();}
  if(!renderer||!world)return;
  quality.current=value==='auto'?(coarse||quality.software?'light':'auto'):value;
  const level=quality.current;
  renderer.setPixelRatio(resolution());
  renderer.shadowMap.enabled=level!=='light';
  renderer.shadowMap.needsUpdate=true;
  const rawSize=level==='high'?2048:level==='light'?1024:1536;
  const size=quality.sunCache?.configure(rawSize)??rawSize;
  sunAt=0;
  if(sun.shadow.mapSize.width!==size){
    sun.shadow.mapSize.set(size,size);sun.shadow.map?.dispose();sun.shadow.map=null;
  }
  world.setQuality(level);
  if(horseModel && qualityLoaded!==level) setFurMaps(level==='high'?4:2);
}
function setFurMaps(size){
  qualityLoaded=quality.current;
  const map=(name,srgb=false)=>surfaceTextures.load('./assets/fur-'+name+'-'+size+'k.webp',t=>{
    t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=6;t.flipY=false;if(srgb)t.colorSpace=T.SRGBColorSpace;
    t.repeat.set(2,2);
  });
  const col=map('color',true),nor=map('normal'),rough=map('rough');
  for(const mat of coatMaterials){
    mat.map=col;mat.normalMap=nor;mat.normalScale.set(1.02,.92);mat.roughnessMap=rough;mat.needsUpdate=true;
  }
}
function setAnimation(name,fade=.22){
  const next=horseActions[name];
  if(!next||next===horseAction)return;
  if(horseAction)horseAction.fadeOut(fade);
  // Keep the cadence through walk/trot/gallop changes. Jump and idle start
  // at the beginning of their clips.
  const gaits=['Stęp','Kłus','Galop'];
  const old=horseAction?.getClip();
  const phase=gaits.includes(name)&&gaits.includes(old?.name)?horseAction.time/old.duration:0;
  next.reset().setEffectiveTimeScale(1).setEffectiveWeight(1);
  next.time=phase*next.getClip().duration;
  if(fade>0)next.fadeIn(fade);
  next.play();
  horseAction=next;
}
// Track the centres of the four soles in the animated skeleton. Ground
// contacts follow the gait, even when dynamic shadow maps are disabled.
function setupFeet(mesh){
  hoofMesh=mesh;
  const {position,skinIndex}=mesh.geometry.attributes;
  const soles=new Map();
  for(let i=0;i<position.count;i++){
    const bone=skinIndex.getX(i),v=V(position.getX(i),position.getY(i),position.getZ(i));
    if(!soles.has(bone))soles.set(bone,{box:new T.Box3(),i});
    soles.get(bone).box.expandByPoint(v);
  }
  for(const {box,i} of soles.values()){
    const origin=box.getCenter(V());origin.y=box.min.y;
    feet.push({origin,i,point:V()});
  }
  p.feet=feet;
}
function plantFeet(){
  if(!hoofMesh)return;
  horse.updateMatrixWorld(true);
  let lift=0;
  for(const foot of feet){
    const v=foot.point.copy(foot.origin);
    hoofMesh.applyBoneTransform(foot.i,v).applyMatrix4(hoofMesh.matrixWorld);
    foot.floor=ground(v.x,v.z,state.crystals.length===7,p.deck).y;
    if(!p.deck&&!p.jump)lift=Math.max(lift,Math.min(.22,foot.floor-v.y));
  }
  horse.position.y+=lift;
  for(const foot of feet)foot.point.y+=lift;
}
function setGait(){
  if(adv?.air&&!adv.dock&&horseActions.Skok){
    setAnimation('Skok',.2);
    horseAction.time=horseAction.getClip().duration*(.47+.042*Math.sin(elapsed*4.8));
    horseAction.setEffectiveTimeScale(0);return;
  }
  if(p.jump>.01||p.jVel>0){setAnimation('Skok',.09);return;}
  const speed=Math.abs(p.speed);
  const name=speed<.23?'Stój':speed<4.2?'Stęp':speed<8.15?'Kłus':'Galop';
  setAnimation(name,name==='Stój'?.32:.22);
  if(horseAction&&speed>.23) horseAction.setEffectiveTimeScale(T.MathUtils.clamp(speed/(name==='Stęp'?3.5:name==='Kłus'?6.1:10.1),.68,1.44));
}
function makeDecorations(){
  const m=(color,metalness=0)=>new T.MeshStandardMaterial({color,roughness:.48,metalness});
  const knot=m('#ad314d'),rose=m('#f55d80'),gold=m('#efc36a',.48),pearl=m('#fff1cd',.34),
    leaf=m('#679950'),pink=m('#e690bd'),cream=m('#fff3cf');
  function addMesh(g,geo,mat,x,y,z,sx=1,sy=1,sz=1){
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);o.scale.set(sx,sy,sz);g.add(o);return o;
  }
  const sphere=new T.SphereGeometry(1,13,9);
  const circ=new T.TorusGeometry(.24,.041,8,36);
  const loop=new T.TorusGeometry(.15,.038,7,27);
  const bow=new T.Group();bow.name='bow';decorations.add(bow);
  bow.position.set(.46,2.46,-.91);bow.rotation.y=1.37;bow.scale.setScalar(.85);
  for(const s of [-1,1]){
    const o=addMesh(bow,loop,rose,s*.15,0,0,1.18,.75,.9);o.rotation.z=s*.46;
    const tail=addMesh(bow,new T.BoxGeometry(.061,.29,.037),rose,s*.105,-.145,.01);tail.rotation.z=s*.43;
  }
  addMesh(bow,sphere,knot,0,0,.027,.077,.068,.07);
  const crown=new T.Group();crown.name='crown';decorations.add(crown);
  crown.position.set(0,2.98,-1.47);
  addMesh(crown,circ,gold,0,0,0,1,1.25,1).rotation.x=Math.PI/2;
  for(let i=0;i<8;i++){
    const a=i/8*Math.PI*2;
    addMesh(crown,new T.ConeGeometry(.068,.22,6),gold,Math.cos(a)*.23,.093,Math.sin(a)*.277);
    addMesh(crown,sphere,pearl,Math.cos(a)*.23,.225,Math.sin(a)*.277,.048,.048,.048);
  }
  const wreath=new T.Group();wreath.name='wreath';decorations.add(wreath);
  wreath.position.set(0,2.87,-1.47);
  addMesh(wreath,circ,leaf,0,0,0,1.05,1.25,1).rotation.x=Math.PI/2;
  for(let i=0;i<13;i++){
    const a=i/13*Math.PI*2;
    for(let j=0;j<5;j++){
      const b=j/5*Math.PI*2;
      addMesh(wreath,sphere,i%2?pink:cream,Math.cos(a)*.25+Math.cos(b)*.042,.022,Math.sin(a)*.30+Math.sin(b)*.042,.042,.026,.043);
    }
    addMesh(wreath,sphere,gold,Math.cos(a)*.25,.04,Math.sin(a)*.30,.031,.023,.03);
  }
  const stars=new T.Group();stars.name='saddle';decorations.add(stars);
  const starGeo=new T.ShapeGeometry(new T.Shape(Array.from({length:10},(_,i)=>{
    const a=i*Math.PI/5+Math.PI*.5,r=i%2?.029:.061;
    return new T.Vector2(Math.cos(a)*r,Math.sin(a)*r);
  })));
  gold.side=T.DoubleSide;
  for(const s of [-1,1]) for(let i=0;i<5;i++){
    const a=addMesh(stars,starGeo,gold,s*(.582-.011*(i-2)**2),2.055,.065+i*.105);
    a.rotation.y=s*Math.PI/2;a.rotation.x=-.24;
  }
  const bells=new T.Group();bells.name='bells';decorations.add(bells);
  bells.position.set(0,2.02,-.98);bells.rotation.x=.62;
  addMesh(bells,new T.TorusGeometry(.46,.035,7,36),rose,0,0,0,.86,1.16,1);
  for(let i=-3;i<=3;i++){
    const a=-Math.PI/2+i*.42,x=Math.cos(a)*.40,y=Math.sin(a)*.54;
    addMesh(bells,sphere,gold,x,y-.05,-.03,.074,.08,.074);
    addMesh(bells,sphere,knot,x,y-.13,-.03,.026,.026,.026);
  }
  const plume=new T.Group();plume.name='plume';decorations.add(plume);
  plume.position.set(0,3.03,-1.32);
  ['#ff6b73','#ff9b52','#ffdd65','#7ce09f','#61dbff','#9389ff','#eb92ed'].forEach((c,i)=>{
    const a=(i-3)*.24;
    const o=addMesh(plume,sphere,m(c),Math.sin(a)*.34,.30*Math.cos(a),.10,.058,.30,.045);
    o.rotation.z=-a;o.rotation.x=.25;
  });
  addMesh(plume,sphere,gold,0,0,.03,.085,.075,.075);
  const bags=new T.Group();bags.name='bags';decorations.add(bags);
  const leather=m('#8c5433'),flap=m('#b5774a');
  for(const s of [-1,1]){
    addMesh(bags,new T.BoxGeometry(.21,.40,.46),leather,s*.69,1.52,.80);
    addMesh(bags,new T.BoxGeometry(.235,.17,.49),flap,s*.69,1.67,.80);
    addMesh(bags,sphere,gold,s*.815,1.59,.80,.03,.045,.045);
    const strap=addMesh(bags,new T.BoxGeometry(.035,.55,.09),flap,s*.57,1.95,.80);strap.rotation.z=s*.42;
  }
  // Each ornament can remain independent without a draw call per petal.
  for(const piece of decorations.children){
    const layers=piece.children.map(o=>{
      o.updateMatrix();
      const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();
      g.applyMatrix4(o.matrix);g.deleteAttribute('uv');
      const data=new Float32Array(g.attributes.position.count*3);
      for(let i=0;i<data.length;i+=3)o.material.color.toArray(data,i);
      g.setAttribute('color',new T.BufferAttribute(data,3));return g;
    });
    const gloss=['crown','saddle','bells'].includes(piece.name);
    const m=new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,metalness:gloss?.37:.04,roughness:gloss?.26:.56});
    const mesh=new T.Mesh(mergeGeometries(layers),m);
    mesh.castShadow=mesh.receiveShadow=true;
    piece.clear();piece.add(mesh);
  }
}
// Each exported hair material contains locks from both bones and a few
// eyebrow vertices. Keep all four shades and change only the requested locks.
function setupHair(mesh){
  const g=mesh.geometry,skin=g.attributes.skinIndex;
  const colour=new T.BufferAttribute(new Float32Array(skin.count*3),3);
  const part=new Uint8Array(skin.count),light=new Float32Array(skin.count);
  for(let i=0;i<skin.count;i++){
    const name=mesh.skeleton.bones[skin.getX(i)].name;
    part[i]=name==='Tail'?2:name==='Mane'?1:0;
    const pos=g.attributes.position;
    const ao=g.attributes.color?.getX(i)??1;
    light[i]=(.41+.59*ao)*(.98+.065*Math.sin(pos.getY(i)*3.2+pos.getZ(i)*1.8)+.045*Math.sin(pos.getX(i)*91));
  }
  g.setAttribute('color',colour);
  const m=mesh.material;
  maneMaterials.push({material:m,part,colour,light,base:m.color.clone(),highlight:m.name.endsWith(' 1')});
  m.color.set(0xffffff);m.vertexColors=true;m.roughness=.51;m.needsUpdate=true;
}
function applyStyle(){
  redraw=true;
  const worn=state.wear;
  if(hoofMesh){
    hoofMesh.material.emissive.set(worn.includes('trail')?'#ffab47':'#000000');
    hoofMesh.material.emissiveIntensity=.65;
  }
  for(const o of decorations.children)o.visible=worn.includes(o.name);
  const tint=(hex,base)=>hex==='natural'?base:new T.Color(hex).multiplyScalar(.20+base.r*.96);
  for(const {part,colour,light,base,highlight} of maneMaterials){
    const shades=[base,tint(state.maneColor,base),tint(state.tailColor,base)];
    if(worn.includes('mane')&&highlight)shades[1]=new T.Color('#d39beb');
    for(let i=0;i<colour.count;i++){
      const c=shades[part[i]],l=light[i];
      colour.setXYZ(i,c.r*l,c.g*l,c.b*l);
    }
    colour.needsUpdate=true;
  }
  for(const [m,c] of saddleMaterials)m.color.copy(worn.includes('saddle')?new T.Color('#42306e'):c);
}
function changeColour(part,value){
  if(part!=='maneColor'&&part!=='tailColor')return;
  state[part]=hairColour(value);applyStyle();save();
}
function wearAccessory(id,announce=false){
  if(!state.owned.includes(id))return;
  if(id==='none')state.wear=[];
  else if(state.wear.includes(id))state.wear=state.wear.filter(a=>a!==id);
  else state.wear.push(id);
  applyStyle();save();
  if(announce){
    audio.collect();ui.flash(ACCESSORIES.find(a=>a.id===id).name,'heart');
  }
}
function unlock(id){
  if(!id||state.owned.includes(id))return false;
  state.owned.push(id);wearAccessory(id,true);return true;
}
function updateJoys(e){
  const box=$('joystick').getBoundingClientRect();
  const x=e.clientX-box.x-box.width*.5,y=e.clientY-box.y-box.height*.5;
  const max=box.width*.33,d=Math.max(max,Math.hypot(x,y));
  controls.joyX=x/d;controls.joyY=y/d;
  $('stick').style.transform='translate('+x/d*max+'px,'+y/d*max+'px)';
}
const driveButtons=[...document.querySelectorAll('[data-drive]')];
const drivePointers=new Map();
const motionKeys=new Set([...driveButtons.map(el=>el.dataset.drive),'Space','KeyE','KeyJ','KeyQ','KeyF','ShiftLeft','ShiftRight']);
const fallbackKeys={ArrowUp:'ArrowUp',ArrowDown:'ArrowDown',ArrowLeft:'ArrowLeft',ArrowRight:'ArrowRight',
  w:'KeyW',a:'KeyA',s:'KeyS',d:'KeyD',e:'KeyE',f:'KeyF',q:'KeyQ',j:'KeyJ',Shift:'ShiftLeft',Escape:'Escape'};
function inputCode(e){
  if(e.code==='Space'||e.key===' '||e.key==='Spacebar'||e.key==='Space'||e.keyCode===32)return 'Space';
  if(motionKeys.has(e.code)||e.code==='Escape')return e.code;
  return fallbackKeys[e.key?.length===1?e.key.toLowerCase():e.key];
}
const canRun=()=>playing&&!paused;
const driving=code=>controls.keys.has(code)||drivePointers.has(code);
function highlightKeys(){
  for(const button of driveButtons)button.classList.toggle('pressed',driving(button.dataset.drive));
}
function resetInput(){
  controls.up=controls.down=controls.cast=false;controls.keys.clear();drivePointers.clear();highlightKeys();
  controls.joyId=null;controls.joyX=0;controls.joyY=0;controls.rayIds.clear();controls.held=false;
  controls.rayUntil=0;controls.jumpUntil=0;rayMark=null;
  $('stick').style.transform='';$('rainbow').classList.remove('is-held');$('jump').classList.remove('is-held');
}
window.addEventListener('keydown',e=>{
  const code=inputCode(e);
  if(code==='KeyJ'&&ui.dialog==='journal'&&!e.repeat){ui.close();return}
  if(code==='Escape'){
    if(e.repeat)return;
    if(ui.dialog)ui.close();else if(playing)ui.open('pause');
    e.preventDefault();return;
  }
  if(!canRun()||e.ctrlKey||e.metaKey||e.altKey||!motionKeys.has(code))return;
  // During play Space belongs to the rider, including when a HUD button has focus.
  // Leave native key handling intact on the title screen and in every dialog.
  e.preventDefault();
  if(e.repeat||controls.keys.has(code))return;
  controls.keys.add(code);
  if(code==='KeyJ')ui.open('journal');
  else if(code==='KeyF')adv.fly();
  else if(code==='Space')queueJump();
  else if(code==='KeyE')queueRainbow();
  else highlightKeys();
},{capture:true,passive:false});
window.addEventListener('keyup',e=>{
  const code=inputCode(e);
  if(!controls.keys.delete(code))return;
  if(code==='Space'&&canRun())e.preventDefault();
  highlightKeys();
},{capture:true,passive:false});
function bindHold(el,on,off){
  el.addEventListener('pointerdown',e=>{
    if(!canRun()||e.button!==0)return;
    e.preventDefault();el.setPointerCapture(e.pointerId);on(e);
  });
  for(const type of ['pointerup','pointercancel','lostpointercapture'])el.addEventListener(type,off);
}
for(const button of driveButtons){
  const code=button.dataset.drive;
  bindHold(button,e=>{
    drivePointers.set(code,e.pointerId);highlightKeys();
  },e=>{
    if(drivePointers.get(code)===e.pointerId){drivePointers.delete(code);highlightKeys();}
  });
  // Enter also works when an on-screen direction was selected using Tab.
  button.addEventListener('keydown',e=>{
    if(e.key==='Enter'&&canRun()){e.preventDefault();drivePointers.set(code,'enter');highlightKeys();}
  });
  const releaseEnter=()=>{if(drivePointers.get(code)==='enter'){drivePointers.delete(code);highlightKeys();}};
  button.addEventListener('keyup',e=>{if(e.key==='Enter')releaseEnter();});
  button.addEventListener('blur',releaseEnter);
}
bindHold($('joystick'),e=>{
  if(controls.joyId===null){controls.joyId=e.pointerId;updateJoys(e);}
},e=>{
  if(controls.joyId!==e.pointerId)return;
  controls.joyId=null;controls.joyX=controls.joyY=0;$('stick').style.transform='';
});
$('joystick').addEventListener('pointermove',e=>{if(controls.joyId===e.pointerId)updateJoys(e);});
bindHold($('jump'),()=>{controls.up=true;queueJump()},()=>{controls.up=false});
bindHold($('down12'),()=>{controls.down=true},()=>{controls.down=false});
for(const id of ['journal','heading12'])$(id).addEventListener('click',()=>{if(canRun())ui.open('journal')});
$('flight12').addEventListener('click',()=>{if(canRun())adv.fly()});
$('skip12').addEventListener('click',()=>adv.skip());
$('jump').addEventListener('click',e=>{if(e.detail===0&&canRun())queueJump();});
for(const el of [$('rainbow'),$('view')]){
  bindHold(el,e=>{if(el===$('view')&&e.pointerType!=='mouse')return;controls.rayIds.add(e.pointerId);queueRainbow();},
    e=>controls.rayIds.delete(e.pointerId));
}
$('rainbow').addEventListener('click',e=>{if(e.detail===0&&canRun())queueRainbow();});
window.addEventListener('blur',()=>{audio.focus(false);resetInput();save();});
window.addEventListener('focus',()=>audio.focus(!document.hidden));
document.addEventListener('visibilitychange',()=>{audio.focus(!document.hidden);if(document.hidden){resetInput();save();}});
window.addEventListener('pagehide',save);
// Pick up progress made in another tab as soon as it is saved there.
window.addEventListener('storage',e=>{if(e.key==='dolina-v1'&&ready&&mergeSave(state,readSave(storage))==='merged')adoptProgress();});
function queueJump(){controls.jumpUntil=elapsed+.37;$('jump').classList.add('is-held');}
function queueRainbow(){
  controls.cast=true;
  audio.start();
  if(controls.rayUntil<elapsed+.15)audio.rainbow();
  controls.rayUntil=elapsed+2.03;
}
function start(){
  if(!ready||playing||ui.dialog)return;
  audio.start();resetInput();
  playing=true;paused=false;ui.show(false);coverBlend=1.08;
  if(!state.started){
    state.started=true;adv.say('call');
  }
  save();cameraUpdate(1,true);
}
function newGame(){
  if(!ready||playing||ui.dialog)return;
  // Keep the shared object used by audio, the map and the HUD. Only settings carry over.
  const run=Math.max(Date.now(),state.run+1,readSave(storage).run+1);
  Object.assign(state,defaultSave(state),{run});adv.reset();audio.restart();
  elapsed=saveAt=nextFoot=nextEffect=lastPaint=lastChirp=lastPrompt=0;
  fadeSafe=sunAt=nextResolution=slowTime=0;
  flowerTime=-100;rayMarkUntil=0;guideTo(null);guideLine=[];
  guards.reset();loot.reset();effects.reset();
  moss.visible=false;mossState.phase='idle';mossState.last=0;sun.intensity=3.02;
  for(const q of targets){
    q.done=q.warned=false;q.clock=q.dance=0;
    if(q.mixer){
      q.mixer.stopAllAction();q.idleAction.reset().play();
      q.object.rotation.y=0;
    }
  }
  applyStyle();teleport(START);
  updateWorldState();ui.reset();ui.region(regionAt(p.x,p.z));
  start();
}
function home(){
  if(!playing)return;
  teleport(STABLE);ui.region(regionAt(p.x,p.z));
  ui.flash('Stajnia Iskry','home');
  ui.open('stable');
  audio.speak('home',true);
}
function teleport(place){
  adv?.clear();ui.resetRegion();
  if(mixer&&horseActions['Stój']){
    mixer.stopAllAction();horseAction=null;setAnimation('Stój',0);mixer.update(.01);
  }
  horse.rotation.x=0;
  Object.assign(p,{x:place.x,z:place.z,y:height(place.x,place.z),yaw:place.yaw,pitch:0,avoid:0,speed:0,run:0,jump:0,jVel:0,land:0,deck:false,moveHeld:0,blocked:0,wading:0,doubleSpent:false});
  state.safe={x:p.x,z:p.z,yaw:p.yaw};save();
  cameraUpdate(1,true);
  horse.position.set(p.x,p.y,p.z);horse.rotation.y=p.yaw;
}
function tryMove(x,z){
  return !!collider.solve(x,z,p.yaw,p.pitch,p.deck)&&passLow(x,z,p.x,p.z);
}
function passLow(x,z,fromX,fromZ){
  if(adv?.blocks(x,z,fromX,fromZ))return false;
  const sample=ground(x,z,state.crystals.length===7,p.deck);
  for(const o of collider.low){
    const margin=o.kind==='hay'?.22:.42;
    const d=(x-o.x)**2+(z-o.z)**2;
    if(d>(o.r+margin)**2||d>(fromX-o.x)**2+(fromZ-o.z)**2)continue;
    if((sample.kind==='rainbow' && sample.y>height(o.x,o.z)+o.height+.30) || (p.jump>o.height*.65 && ['hay','post'].includes(o.kind)))continue;
    if(o.kind==='hay' && controls.jumpUntil>.0 && elapsed-controls.jumpUntil<.20){
      if(p.jump<.08 && p.jVel<=0){p.jump=.56;p.jVel=4.2;controls.jumpUntil=0;audio.jump();}
      if(p.jump>.53)continue;
    }
    return false;
  }
  return true;
}
// Rehearse a pivot on a copy of the pose. A wedged rider may be able to turn
// only one way, so compare how far each turn and the ride after it get.
function wayOut(side,way){
  const t={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch,deck:p.deck};
  const free=(x,z,x0,z0)=>passLow(x,z,x0,z0);
  for(let i=0;i<14;i++)collider.move(t,t.yaw+side*.13,t.pitch,way*.06,free);
  const {x,z}=t;
  for(let i=0;i<10;i++)collider.move(t,t.yaw,t.pitch,way*.3,free);
  return Math.abs(t.yaw-p.yaw)+Math.hypot(t.x-x,t.z-z);
}
// If pivoting did not help twice in one place, step to the nearest spot with
// room to turn. Never do this in the garden, where it could skip a hedge.
const jam={x:0,z:0,count:0};
function freeJam(){
  if(gardenDistance(p.x,p.z)<3)return false;
  for(let r=.5;r<=8;r+=.5)for(let i=0;i<16;i++){
    const x=p.x+r*Math.sin(i*Math.PI/8),z=p.z+r*Math.cos(i*Math.PI/8);
    if(ground(x,z).y<.13||collider.low.some(o=>distance(x,z,o)<o.r+.6))continue;
    let open=true;
    for(let a=0;a<8&&open;a++)open=!!collider.solve(x,z,a*Math.PI/4,0,false);
    if(!open)continue;
    effects.burst(p.x,p.y+.4,p.z,18,['#bdf1e6','#e9ffda'],1.15);
    Object.assign(p,{x,z,pitch:0,speed:0,avoid:0});
    ui.flash('Iskra znalazła przejście','home',1650);
    return true;
  }
  return false;
}
function movement(dt){
  const k=controls.keys;
  const forward=(driving('ArrowUp')||driving('KeyW')?1:0)-(driving('ArrowDown')||driving('KeyS')?1:0);
  const turn=(driving('ArrowLeft')||driving('KeyA')?1:0)-(driving('ArrowRight')||driving('KeyD')?1:0);
  const ix=Math.abs(controls.joyX)>.10?-controls.joyX:turn;
  const iy=Math.abs(controls.joyY)>.11?-controls.joyY:forward;
  const garden=gardenDistance(p.x,p.z)<2.1;
  if(Math.abs(ix)>.1||Math.abs(iy)<.1)p.avoid=0;
  let yaw=steer(p.yaw,ix||(p.avoid?Math.sign(p.avoid):0),dt);
  p.avoid=Math.sign(p.avoid)*Math.max(0,Math.abs(p.avoid)-dt);
  const ramp=p.deck?rainbowRoute(p.x,p.z):null;
  if(ramp&&Math.abs(ix)<.55){
    const facing=Math.cos(ramp.yaw-p.yaw)>0?1:-1;
    const ahead=rainbowPoint(T.MathUtils.clamp(ramp.t+facing*Math.sign(p.speed)*.024,0,1));
    const along=ahead.yaw+(facing<0?Math.PI:0);
    yaw+=Math.atan2(Math.sin(along-yaw),Math.cos(along-yaw))*(1-Math.exp(-dt*9));
  }
  const throttle=Math.abs(iy)>.11?iy:!garden&&Math.abs(ix)>.25?.30:0;
  p.moveHeld=throttle>.5?p.moveHeld+dt:0;
  const gait=3.55+smooth(.25,1.65,p.moveHeld)*7.75;
  let target=throttle>0?gait*throttle:throttle*3.2;
  if(k.has('ShiftLeft')||k.has('ShiftRight'))target=throttle>0?11.8*throttle:target;
  if(!garden&&!p.deck&&starCount(state.items)>=8&&target>10)target*=1.24;
  if(garden&&target>0)target=Math.min(target,5.25-2.25*Math.min(1,Math.abs(ix)));
  if(p.wading>.04)target*=.65;
  // Give young riders time to cast as they cross a shield at full gallop.
  if(!p.deck && target>3 && guards.blocked.size){
    for(const g of CRYSTALS)if(guards.blocked.has(g.id)&&distance(p.x,p.z,g)<5.4){target=2.6;break;}
  }
  p.speed=T.MathUtils.damp(p.speed,target,garden&&(!target||target*p.speed<0)?19:target===0?8.7:4.7,dt);
  if(Math.abs(p.speed)<.025)p.speed=0;
  if(p.jump===0)p.doubleSpent=false;
  if(p.jump>.14&&!p.doubleSpent&&controls.jumpUntil>elapsed&&(state.quests.includes('song')||starCount(state.items)>=12)){
    p.doubleSpent=true;p.jVel=6.9;controls.jumpUntil=0;audio.jump();effects.flutter(p.x,p.y+p.jump,p.z);
  }
  if(p.jVel<=0 && p.jump<.010 && controls.jumpUntil>elapsed){
    p.jump=.015;p.jVel=6.9;controls.jumpUntil=0;
    audio.jump();
  }
  let landed=false;
  if(p.jump>0||p.jVel>0){
    // Integrate the arc exactly, even if a slower device skips a frame.
    p.jump+=p.jVel*dt-.5*14.8*dt*dt;p.jVel-=14.8*dt;
    if(p.jump<=0){
      p.jump=0;p.jVel=0;p.land=.18;landed=true;
      effects.burst(p.x,p.y+.09,p.z,5,['#d3c3a0','#b1ab78'],.95);
    }
  }
  $('jump').classList.toggle('is-held',p.jump>0||controls.jumpUntil>elapsed);
  const f=direction(yaw),beforeX=p.x,beforeZ=p.z;
  const ahead=ground(p.x+f.x*.88,p.z+f.z*.88,state.crystals.length===7,p.deck).y;
  const behind=ground(p.x-f.x*.88,p.z-f.z*.88,state.crystals.length===7,p.deck).y;
  const maxTilt=p.deck?.71:gardenDistance(p.x,p.z)<3?.035:.29;
  const targetPitch=T.MathUtils.clamp(Math.atan2(ahead-behind,1.76),-maxTilt,maxTilt);
  collider.move(p,yaw,T.MathUtils.damp(p.pitch,targetPitch,8,dt),p.speed*dt,passLow);
  const moved=Math.hypot(p.x-beforeX,p.z-beforeZ);
  const stopped=moved<.10*Math.abs(p.speed*dt);
  if(stopped){
    p.speed*=Math.exp(-dt*20);
    if(Math.abs(iy)>.1&&Math.abs(ix)<.1&&!p.avoid)p.blocked+=dt;
  }else p.blocked=0;
  if(p.blocked>1.35){
    // Pivot out of a dead end gradually, checking the whole turn.
    if(p.deck){
      const left=direction(p.yaw+Math.PI/2);
      p.avoid=collider.solve(p.x+left.x,p.z+left.z,p.yaw+Math.PI/2,p.pitch,true)?1.05:-1.05;
    }else p.avoid=wayOut(1,Math.sign(iy))>=wayOut(-1,Math.sign(iy))?1.05:-1.05;
    p.blocked=0;
    jam.count=distance(p.x,p.z,jam)<.5?jam.count+1:1;jam.x=p.x;jam.z=p.z;
    if(jam.count>1&&!p.deck&&freeJam())jam.count=0;
  }
  if(ramp){
    const route=rainbowRoute(p.x,p.z);
    if(route.beyond<=0){
      const blend=1-Math.exp(-dt*(Math.abs(ix)<.5?6.5:2.1));
      const x=p.x+(route.x-p.x)*blend,z=p.z+(route.z-p.z)*blend;
      if(tryMove(x,z)){p.x=x;p.z=z;}
    }
  }
  const g=ground(p.x,p.z,state.crystals.length===7,p.deck);
  const wasRiding=p.deck;
  p.deck=g.kind==='rainbow';
  if(wasRiding&&!p.deck && (distance(p.x,p.z,RAINBOW_END)<4.2||distance(p.x,p.z,RAINBOW_START)<4.2)){
    effects.burst(p.x,g.y+.9,p.z,24);audio.collect();
  }
  p.y=Math.max(g.y,T.MathUtils.damp(p.y,g.y,p.deck?32:23,dt));
  horse.rotation.x=p.pitch;
  p.land=Math.max(0,p.land-dt);
  if(g.kind==='water'&&g.y<-.53 && p.jump<.75){
    p.wading+=dt;
    if(p.wading>.35)gentleReturn();
  } else p.wading=0;
  const pace=dt>0?Math.min(moved/dt,Math.abs(p.speed)):0;
  if(landed){
    audio.step(g.kind,pace,true);nextFoot=elapsed+.19;beat=0;
  }
  if(pace>.55 && p.jump===0 && elapsed>=nextFoot){
    const run=smooth(3,10,pace);
    nextFoot=elapsed+T.MathUtils.lerp(.34,[.14,.167,.139,.298][beat],run);
    beat=(beat+1)%4;
    audio.step(g.kind,pace);
    const sx=(beat%2===0?1:-1)*.34,px=p.x+Math.cos(p.yaw)*sx,pz=p.z-Math.sin(p.yaw)*sx;
    if(g.kind==='water')effects.ripple(px,pz);
    else if(g.kind==='sand'||state.wear.includes('trail'))effects.hoof(px,g.y,pz,p.yaw,state.wear.includes('trail'));
  }
  if(elapsed>saveAt && p.jump<.024 && g.kind!=='water' && !p.deck && p.blocked===0 && g.y>.13){
    state.safe={x:p.x,z:p.z,yaw:p.yaw};save();saveAt=elapsed+1.35;
  }
  horse.position.set(p.x,p.y+p.jump-Math.sin(p.land/.18*Math.PI)*.032,p.z);
  horse.rotation.y=p.yaw;
  if((stopped||p.speed===0)&&p.jump===0)setAnimation('Stój');else setGait();
}
function gentleReturn(){
  if(elapsed<fadeSafe)return;
  fadeSafe=elapsed+1.5;
  effects.burst(p.x,p.y+.38,p.z,26,['#bdf1e6','#e9ffda'],1.15);
  teleport(state.safe);
  ui.flash('Iskra wróciła na ścieżkę','home',1650);
}
function cameraUpdate(dt,immediate=false,stable=false){
  const f=direction(p.yaw);
  const back=7.40-1.05*coverBlend;
  const offset=(1.52+.25*coverBlend)*Math.min(camera.aspect,1);
  const want=V(p.x-f.x*back-f.z*offset,p.y+4.16-.53*coverBlend+Math.min(p.jump,.6)*.28,p.z-f.z*back+f.x*offset);
  const goal=V(p.x+f.x*5.7,p.y+1.68+p.jump*.13,p.z+f.z*5.7);
  if(p.deck){
    want.y-=horse.rotation.x*back*.65;
    goal.y+=horse.rotation.x*4.6;
  }
  if(stable){
    // Frame the side of Iskra in the area left clear by the dressing panel.
    const vertical=camera.aspect<=1.10;
    const w=$('view').clientWidth||innerWidth,h=$('view').clientHeight||innerHeight;
    const panel=$('panel').getBoundingClientRect();
    const freeW=vertical?w:w-panel.width-Math.min(w*.04,48);
    const freeH=vertical?h-Math.min(h*.46,panel.height)-8:h;
    const lens=h/(2*Math.tan(camera.fov*Math.PI/360));
    const distance=Math.max(4.25,5.25*lens/freeW,4.25*lens/freeH);
    camera.setViewOffset(w,h,(w-freeW)/2,(h-freeH)/2,w,h);
    want.set(p.x+(-f.z*.94+f.x*.34)*distance,p.y+1.54+distance*.21,p.z+(f.x*.94+f.z*.34)*distance);
    goal.set(p.x,p.y+1.53,p.z);
  }else if(camera.view?.enabled)camera.clearViewOffset();
  const garden=1-smooth(.4,8,gardenDistance(p.x,p.z));
  if(garden>0&&!stable&&!adv?.special){
    // Ease up before the first wall so even the innermost turns stay visible.
    want.lerp(V(p.x-f.x*2.9,p.y+10.9,p.z-f.z*2.9),garden);
    goal.lerp(V(p.x+f.x*1.35,p.y+1.5,p.z+f.z*1.35),garden);
  }
  if(!stable&&!adv?.special)for(const o of world?.ridingObstacles||[]){
    if(o.kind!=='tree'&&o.kind!=='wall'&&o.kind!=='rock')continue;
    if(distance(p.x,p.z,o)>12)continue;
    const r=pointLine(o.x,o.z,p.x,p.z,want.x,want.z);
    const limit=o.r+(o.kind==='tree'?.78:.54);
    if(r.t>.17 && r.d<limit && want.y<height(o.x,o.z)+o.height){
      const blend=Math.max(.31,r.t-(limit-r.d)*.10-.09);
      want.x=p.x+(want.x-p.x)*blend;
      want.z=p.z+(want.z-p.z)*blend;
      want.y=Math.max(want.y+.4,p.y+5.25+p.jump);
    }
  }
  want.y=Math.max(want.y,height(want.x,want.z)+2.35);
  if(!stable&&adv?.special)adv.camera(want,goal,f);
  camPos.lerp(want,immediate?1:1-Math.exp(-dt*5.8));
  look.lerp(goal,immediate?1:1-Math.exp(-dt*7));
  camera.position.copy(camPos);camera.lookAt(look);
  if(immediate||elapsed>=sunAt){
    if(!quality.sunCache?.position(p)){
      sun.position.set(p.x+48,p.y+34,p.z-22);
      sun.target.position.set(p.x,p.y,p.z);
    }
    sun.shadow.needsUpdate=true;
    if(renderer)renderer.shadowMap.needsUpdate=true;
    sunAt=elapsed+(quality.current==='high'?0:.049);
  }
}
function collect(a){
  if(guideTarget?.id===a.id)guideTo(null);
  const y=p.y+1.1;
  effects.burst(a.x,y,a.z,a.gem?42:25,a.gem?[a.color,'#fff5b4']:undefined,2.7);
  if(a.gem){
    state.crystals.push(a.id);
    audio.crystal(a,state.crystals.length===7);
    if(state.crystals.length<7)audio.speak('crystal',false,780);
    ui.flash(a.symbol+' '+a.name+' · '+state.crystals.length+' / 7','crystal',2950);
    if(state.crystals.length===7){
      world.finalBridge.visible=true;
      audio.melody(.92);audio.speak('bridge',true,1450);
      ui.flash('Rozbłysła wielka tęcza! Wjedź na nią przy zamku lub wodospadzie.','rainbow',6800);
    }
  } else {
    state.items.push(a.id);audio.collect();
    if(a.type==='star'){
      const n=starCount(state.items);
      ui.flash(n===STAR_TOTAL?'Brawo! Masz wszystkie gwiazdki!':'Złota gwiazdka!','star');
      if(n===STAR_TOTAL){effects.flutter(p.x,p.y,p.z);audio.melody();}
      if(a.id==='first-star'){
        audio.speak('star',true);effects.flutter(p.x,p.y,p.z);
        effects.burst(p.x,p.y+.11,p.z,35,['#fff4a8','#ffc97d','#f7a4e0'],3.8);
      }
      if(n>=4)unlock('wreath');adv.reward(n);
    } else if(a.type==='pearl'){
      ui.flash('Perła!','pearl');
      if(a.id==='pearl1'&&unlock('crown'))audio.speak('crown',true);
      if(state.items.filter(id=>id.startsWith('pearl')).length>=3)unlock('mane');
    } else if(a.type==='shoe'){
      ui.flash('Złota podkowa!','shoe');
      if(state.items.filter(id=>id.startsWith('shoe')).length>=3)unlock('trail');
    } else {
      ui.flash('Skrzynia ze skarbem!','chest');
      unlock(a.reward);
    }
  }
  updateWorldState();save();ui.sync();
}
function updateWorldState(){
  world.finalBridge.visible=state.crystals.length===7;
  world.jets.forEach((jet,i)=>{
    const collected=state.crystals.includes(CRYSTALS[i].id);jet.opacity=collected?.87:.15;
    jet.color.set(collected?CRYSTALS[i].color:'#a6cfd1');
  });
  const oak=state.quests.includes('oak');
  world.lanterns.forEach((m,i)=>{
    m.emissive.set(oak?CRYSTALS[i%7].color:'#ffb53b');
    m.emissiveIntensity=oak?2.45:.24;
  });
  loot?.setAvailable('chest1',state.quests.includes('goblin'));
  const troll=state.quests.includes('troll');
  world.flowers.forEach(({m,c,b})=>{
    m.color.copy(troll?c:new T.Color('#a5a18e'));
    if(!troll)b.scale.set(.19,.053,.19);
    else if(elapsed-flowerTime>2.65)b.scale.set(.22,.067,.22);
  });
  for(const q of targets){
    if(q.materials)for(const [m,c,restore] of q.materials){
      restore?.(q.done);
      m.color.copy(q.done?c:c.clone().lerp(new T.Color('#777d78'),.81));
    }
  }
}
function react(q){
  if(q.kind==='fountain'){
    if(elapsed-q.clock>2.25){q.clock=elapsed;audio.melody();effects.burst(q.x,q.y+1.8,q.z,26);}
    return;
  }
  if(q.done)return;
  rayMark=q;rayMarkUntil=elapsed+.83;
  if(q.kind==='guard'){
    guards.befriend(q,elapsed);
    audio.tone(q.gem.note,.02,.40,.08);audio.tone(q.gem.note*1.5,.15,.54,.08);
    effects.burst(q.x,q.y,q.z,38,[q.gem.color,'#fff1c5','#f8f6ec'],3.1);
    effects.petals(q.x,q.y,q.z);
    ui.flash('Duszek jest przyjacielem! Podjedź do kryształu.','heart',2400);
    save();return;
  }
  if(guideTarget?.id===q.id)guideTo(null);
  q.done=true;q.clock=elapsed;state.quests.push(q.id);
  if(q.id==='troll'){
    flowerTime=elapsed;
    adv.say('seeds');effects.petals(q.x,q.y+1.29,q.z);ui.flash('Troll odzyskał kolory!','flower');
    unlock(q.reward);
  } else if(q.id==='oak'){
    audio.speak('oak',true);ui.flash('Lampiony rozbłysły!','flower');
  } else if(q.id==='dragon'||q.id==='goblin'){
    audio.speak(q.id,true);ui.flash(q.name+' jest teraz przyjacielem!','heart',3400);
    unlock(q.reward);
  } else {
    audio.melody();audio.speak('chimes',true);ui.flash('Kryształy grają melodię!','crystal');
  }
  if(q.mixer&&q.danceAction){
    q.idleAction.fadeOut(.22);
    q.danceAction.reset().setLoop(T.LoopRepeat,2).fadeIn(.19).play();q.dance=3.05;
  }
  effects.burst(q.x,q.y+(q.kind==='oak'?5:1.2),q.z,q.kind==='oak'?44:31,undefined,3.8);
  updateWorldState();save();
}
function visibleTarget(q){
  const f=height(q.x,q.z);
  if(f>p.y+5.9&&q.kind!=='oak')return false;
  for(const o of world.obstacles){
    if(['tree','wall','rock','hedge'].includes(o.kind) && distance(q.x,q.z,o)>o.r+.5){
      const lx=pointLine(o.x,o.z,p.x,p.z,q.x,q.z);
      if(lx.t>.07&&lx.t<.94&&lx.d<o.r*(o.kind==='hedge'?1.18:.83)&&height(o.x,o.z)+o.height>p.y+2.6)return false;
    }
  }
  return true;
}
function magic(){
  const tap=controls.cast;controls.cast=false;
  const pool=targets.filter(t=>!t.done||t.kind==='fountain');
  const guardian=guards.choose(p,visibleTarget);
  if(adv.interact(tap,guardian&&distance(p.x,p.z,guardian)<4.8)){effects.ray(look,look,0,elapsed,false);return}
  const friend=targetFor(p.x,p.z,p.yaw,pool,19,visibleTarget);
  const prefer=friend&&friend.kind!=='fountain'&&guardian&&distance(p.x,p.z,guardian)>4.8&&
    (guideTarget?.id===friend.id||distance(p.x,p.z,friend)<distance(p.x,p.z,guardian));
  const q=(!tap&&rayMark&&elapsed<rayMarkUntil&&distance(p.x,p.z,rayMark)<21)?rayMark:
    prefer?friend:guardian||friend;
  const suggest=q&&!q.done&&q.kind!=='fountain'&&distance(p.x,p.z,q)<(q.id==='troll'?11:13);
  ui.prompt(suggest?q:null);
  if(suggest && q.kind==='guard'&&elapsed-q.called>12&&elapsed>=controls.rayUntil){
    q.called=elapsed;audio.speak('guard',true);
  }
  if(suggest && q.id==='troll' && elapsed-lastPrompt>7.5){
    lastPrompt=elapsed;audio.speak('rainbow');
  }
  const held=controls.keys.has('KeyE')||controls.rayIds.size>0;
  if(held)controls.rayUntil=Math.max(controls.rayUntil,elapsed+.11);
  const active=controls.rayUntil>elapsed;
  $('rainbow').classList.toggle('is-held',active);
  const f=direction(p.yaw);
  const origin=V(p.x+f.x*1.94*horseScale,p.y+p.jump+3.46*horseScale,p.z+f.z*1.94*horseScale);
  const end=q?.kind==='guard'?guards.aim(q):q?V(q.x,q.y+(q.kind==='oak'?5.2:q.kind==='chimes'?1:1.62),q.z):
    V(p.x+f.x*11.4,height(p.x+f.x*11.4,p.z+f.z*11.4)+.24,p.z+f.z*11.4);
  effects.ray(origin,end,p.yaw,elapsed,active);
  if(q?.kind==='guard'&&!adv.guard(q,tap,elapsed,active))return;
  if(!active)return;
  if(q){
    if(!q.done||q.kind==='fountain')react(q);
    if(elapsed>nextEffect){effects.burst(end.x,end.y,end.z,4,undefined,1.2);nextEffect=elapsed+.27;}
  } else if(elapsed-lastPaint>.28){
    lastPaint=elapsed;
    effects.flowers(V(p.x+f.x*3,p.y,p.z+f.z*3),end);
    effects.burst(end.x,end.y,end.z,3,undefined,.8);
  }
}
const moss=new T.Mesh(new T.IcosahedronGeometry(.70,2),new T.MeshStandardMaterial({
  color:'#65764b',roughness:1,flatShading:true,normalMap:surfaceTextures.load('./assets/rock-normal-2k.webp')
}));
moss.castShadow=true;moss.visible=false;scene.add(moss);
const mossState={phase:'idle',last:0,x:0,z:0,dx:0,dz:0};
function creatures(dt){
  for(const q of targets) if(q.object){
    const d=distance(p.x,p.z,q);
    q.object.visible=d<106;
    if(!q.object.visible)continue;
    if(d<14)q.object.rotation.y=T.MathUtils.damp(q.object.rotation.y,Math.atan2(q.x-p.x,q.z-p.z),3.1,dt);
    if(q.id==='dragon')q.object.position.y=q.y+(.45+Math.sin(elapsed*1.52)*.36);
    if(q.dance>0){
      q.dance-=dt;
      if(q.dance<=0){q.danceAction.fadeOut(.22);q.idleAction.reset().fadeIn(.24).play();}
    }
    q.mixer.update(dt);
  }
  const dragon=targets.find(q=>q.id==='dragon');
  const dim=dragon.done?0:1-smooth(5,16,distance(p.x,p.z,dragon));
  sun.intensity=T.MathUtils.damp(sun.intensity,(3.02-.95*dim)*adv.daylight,2.1,dt);
  for(const q of targets){
    if(q.done||q.warned||(q.id!=='dragon'&&q.id!=='goblin')||distance(p.x,p.z,q)>13)continue;
    q.warned=true;
    ui.flash(q.id==='dragon'?'Smok przysłonił słońce!':'Chochlik schował skrzynię!','rainbow',2400);
  }
  if(adv.air){moss.visible=false;return}
  const troll=targets[0],d=distance(p.x,p.z,troll);
  if(troll.done || d>22){moss.visible=false;mossState.phase='idle';mossState.last=elapsed;return;}
  if(mossState.phase==='idle'&&d<13&&d>3&&elapsed-mossState.last>3.1){
    mossState.phase='warn';mossState.last=elapsed;
    const angle=Math.atan2(p.x-troll.x,p.z-troll.z);
    mossState.x=troll.x+Math.sin(angle)*1.3;mossState.z=troll.z+Math.cos(angle)*1.3;
    mossState.dx=Math.sin(angle);mossState.dz=Math.cos(angle);
    moss.visible=true;
    effects.burst(mossState.x,troll.y+1,mossState.z,10,['#abd781','#dae6a2'],1.2);
    audio.tone(185,.05,.52,.057,'triangle');
    ui.flash('Troll toczy kulę mchu!','jump',1200);
  }
  if(mossState.phase==='warn'&&elapsed-mossState.last>1.08){mossState.phase='roll';mossState.last=elapsed;}
  if(mossState.phase==='roll'){
    mossState.x+=mossState.dx*dt*4.4;mossState.z+=mossState.dz*dt*4.4;
    moss.rotation.x+=dt*6.1;moss.rotation.z-=dt*mossState.dx*3.9;
    if(distance(p.x,p.z,mossState)<1.17&&p.jump<.72){
      audio.tickle();audio.speak('tickle');p.speed*=.68;p.land=.18;
      effects.burst(p.x,p.y+.46,p.z,20,['#9ac668','#d4e192','#c88f69'],2.3);
      ui.flash('Ale łaskocze!','flower',1500);
      mossState.phase='idle';moss.visible=false;mossState.last=elapsed;
    } else if(elapsed-mossState.last>3.6){moss.visible=false;mossState.phase='idle';mossState.last=elapsed;}
  }
  if(moss.visible){
    moss.position.set(mossState.x,height(mossState.x,mossState.z)+.68,mossState.z);
    if(mossState.phase==='warn')moss.rotation.z=Math.sin(elapsed*17)*.13;
  }
}
function collectFps(dt){
  if(state.quality!=='auto'||quality.hardware)return;
  slowTime=Math.max(0,slowTime+(dt>.043?dt:-dt*.41));
  if(elapsed>nextResolution&&slowTime>2.3){
    const ratio=renderer.getPixelRatio();
    if(ratio>1.03)renderer.setPixelRatio(Math.max(1,ratio-.2));
    else if(quality.current!=='light'){
      setQuality('light',false);
    }else if(ratio>.78)renderer.setPixelRatio(Math.max(.78,ratio-.12));
    slowTime=0;nextResolution=elapsed+7;
  }
}
function frame(now){
  requestAnimationFrame(frame);
  const raw=frameAt?(now-frameAt)*.001:.016;
  frameAt=now;
  const dt=Math.min(.15,Math.max(0,raw));
  if(!playing) return;
  if(paused&&!redraw)return;
  redraw=false;
  if(!paused){
    // On slow frames keep collision, input and jump steps short. Draw once.
    const n=Math.max(1,Math.ceil(dt/.067)),step=dt/n;
    coverBlend=Math.max(0,coverBlend-dt);
    for(let i=0;i<n;i++){
      elapsed+=step;
      if(paused)break;
      if(adv.special)adv.move(step,elapsed);
      else{
        movement(step);adv.crossing();
        guards.update(p,elapsed);
        if(!adv.special)magic();
        if(!adv.special)loot.tick(elapsed,p,collect,guards.blocked);
      }
      mixer?.update(step);
    }
    adv.update(elapsed,dt);tickTrail();if(!adv.room)creatures(dt);
    ui.track(p,now);
    effects.update(dt,elapsed);
    if(elapsed-flowerTime<2.66){
      for(const [i,{b,m,c}] of world.flowers.entries()){
        const grow=smooth(i*.043,i*.043+.68,elapsed-flowerTime);
        b.scale.set(.13+grow*.09,.039+grow*.028,.13+grow*.09);
        m.color.set('#a5a18e').lerp(c,grow);
      }
    }
    const region=regionAt(p.x,p.z);
    if(!adv.special){
    audio.nearby(p,region,elapsed);
    if(region!==1&&elapsed-lastChirp>5.3){
      lastChirp=elapsed+Math.random()*4;audio.bird(region);
    }
    plantFeet();
    ui.region(region,true);
    }
    cameraUpdate(dt);
    if(!adv.room)world.tick(elapsed,p,camera);
    $('stable-button').hidden=adv.special||distance(p.x,p.z,STABLE)>7.8;
    collectFps(Math.min(.15,raw));
  }
  renderer.render(adv.room?.scene||scene,camera);
}
async function loadCreature(q){
  const a=await loader.loadAsync('./assets/'+q.asset);
  q.object=a.scene;q.object.position.set(q.x,q.y,q.z);
  if(q.id==='troll')q.object.scale.setScalar(.85);
  if(q.id==='dragon')q.object.scale.setScalar(1.09);
  q.materials=[];
  const materials=new Set();
  q.object.traverse(o=>{
    if(o.isMesh){o.castShadow=o.receiveShadow=true;materials.add(o.material);}
  });
  for(const m of materials)if(m.color&&m.name.startsWith(q.asset==='troll.glb'?'Troll':q.asset==='smok.glb'?'Smok':'Chochlik'))q.materials.push([m,m.color.clone(),creatureFabric(m)]);
  specialiseSkin(q.object);
  scene.add(q.object);
  q.mixer=new T.AnimationMixer(q.object);
  q.idleAction=q.mixer.clipAction(a.animations.find(c=>c.name==='Spokój')||a.animations[0]).play();
  q.danceAction=q.mixer.clipAction(a.animations.find(c=>c.name==='Taniec')||a.animations.at(-1));
}
function resize(){
  redraw=true;
  if(!renderer)return;
  const w=$('view').clientWidth,h=$('view').clientHeight;
  if(!w||!h)return;
  camera.aspect=w/h;
  camera.fov=camera.aspect<.86?68:65;
  camera.updateProjectionMatrix();renderer.setPixelRatio(resolution());renderer.setSize(w,h,false);
  if(ready&&ui.dialog==='stable')cameraUpdate(1,true,true);
}
window.addEventListener('resize',resize);

async function init(){
  try{
    let highest=0;
    T.DefaultLoadingManager.onProgress=(_,completed,total)=>{
      if(ready||!total)return;
      highest=Math.max(highest,Math.min(96,Math.round(completed*100/total)));
      $('play-status').textContent='Siodłamy Iskrę… '+highest+'%';
    };
    renderer=new T.WebGLRenderer({antialias:!coarse&&state.quality!=='light',powerPreference:'high-performance'});
    Object.assign(quality,adapter(renderer.getContext?.()));
    T.DefaultLoadingManager.onLoad=()=>{redraw=true;quality.sunCache?.invalidate();};
    renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;
    renderer.toneMappingExposure=.95;renderer.shadowMap.type=T.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;
    $('view').append(renderer.domElement);
    renderer.domElement.addEventListener('webglcontextlost',e=>{
      e.preventDefault();ui.flash('Grafika została wstrzymana. Odśwież stronę, aby wrócić do doliny.','help',7000);
      resetInput();save();
    });
    resize();
    quality.sunCache=forestShadows(renderer,scene,sun);
    world=makeWorld(scene,renderer,quality);
    collider=createRiderCollider(world.ridingObstacles);
    const safe=collider.recover(state.safe)||START;
    state.safe={x:safe.x,z:safe.z,yaw:safe.yaw};
    Object.assign(p,state.safe,{y:height(safe.x,safe.z)});
    effects=makeEffects(scene);loot=collectables(scene,state);
    setQuality(state.quality,false);
    const [a]=await Promise.all([
      loader.loadAsync('./assets/lila-i-iskra.glb'),world.ready,
      ...targets.filter(t=>t.asset).map(loadCreature)
    ]);
    horseModel=a.scene;horse.add(horseModel);
    const all=new Set();
    horseModel.traverse(o=>{if(o.isMesh){
      o.frustumCulled=false;o.castShadow=o.material.name!=='Lila · skrzydła';o.receiveShadow=true;all.add(o.material);
      if(o.material.name==='Lila · skrzydła')o.renderOrder=6;
      if(o.isSkinnedMesh&&o.material.name.includes('grzywa'))setupHair(o);
      if(o.isSkinnedMesh&&o.material.name.includes('kopyta'))setupFeet(o);
    }});
    for(const m of all){
      if(m.name.includes('sierść'))coatMaterials.push(m);
      if(m.name==='Czaprak')saddleMaterials.push([m,m.color.clone()]);
      if(m.name==='Lila · skrzydła'){
        m.map=m.emissiveMap=wingMap;
        m.emissive.setRGB(.5,.53,.58);
        m.transparent=true;m.depthWrite=false;m.side=T.DoubleSide;m.forceSinglePass=true;
        m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
            float rim = pow(max(0.0, 1.0 - abs(dot(normalize(vViewPosition), normal))), 2.0);
            outgoingLight += vec3(.32,.44,.49)*rim;
            #include <opaque_fragment>`);
        };
      }
      if(/aksamit|płatki/.test(m.name)){
        // Satin thread in the petal skirt and a soft velvet edge on the bodice.
        const petal=m.name.includes('płatki');
        m.customProgramCacheKey=()=>petal?'petal-silk':'riding-velvet';
        m.onBeforeCompile=shader=>{
          shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>', `
            float grazing=1.-clamp(abs(dot(normal,normalize(vViewPosition))),0.,1.);
            float satin=texture2D(bumpMap,vBumpMapUv).r;
            outgoingLight*=.92+.11*satin;
            outgoingLight+=vec3(.42,.18,.55)*grazing*grazing*${petal?'.76':'.44'};
            #include <opaque_fragment>`);
        };
      }
      if(m.name==='Czaprak'||/aksamit|płatki|bryczesy/.test(m.name)){
        m.roughnessMap=clothMap;m.bumpMap=clothMap;m.bumpScale=.023;m.needsUpdate=true;
      }
      ridingFabric(m);
    }
    specialiseSkin(horseModel);
    setFurMaps(quality.current==='high'?4:2);
    mixer=new T.AnimationMixer(horseModel);
    for(const clip of a.animations)horseActions[clip.name]=mixer.clipAction(clip);
    if(horseActions.Skok){horseActions.Skok.setLoop(T.LoopOnce,1);horseActions.Skok.clampWhenFinished=true;}
    setAnimation('Stój',.12);
    makeDecorations();
    adv=createAdventure({scene,world,horse,ambient,p,state,audio,ui,loader,controls,collider,save,
      teleport,guideTo,goal:()=>guideTarget,driving,gait:setGait,resetInput,effects,hair:maneMaterials,
      bridge:rideBridge,chime:()=>react(targets.find(q=>q.id==='chimes'))});
    // Bind tack to the moving torso rather than the stationary scene root.
    horse.updateMatrixWorld(true);
    horseModel.getObjectByName('Iskra')?.attach(decorations);
    applyStyle();
    updateWorldState();
    horse.position.set(p.x,p.y,p.z);horse.rotation.y=p.yaw;
    cameraUpdate(1,true);world.tick(0,p,camera);ui.region(regionAt(p.x,p.z));
    renderer.render(scene,camera);
    ready=true;T.DefaultLoadingManager.onProgress=undefined;ui.ready();requestAnimationFrame(frame);
  } catch(error){
    console.error(error);
    ui.error('Nie udało się uruchomić doliny. Odśwież stronę w przeglądarce obsługującej WebGL 2.');
  }
}
init();
