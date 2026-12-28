import * as T from 'three';
import {height,inside,starCount,distance,direction,rainbowRoute,steer} from './valley.js';
import {landmarks,gates,seeds,islands,rings,flight,has,complete,voices,chapters,guardRule,guardText,prizes} from './story.js';
import {skyGarden,wings,shadow} from './art.js';
import {makeRealm} from './realms.js';
import {wonders} from './wonders.js';
import {$} from './interface.js';
import {book,tune} from './journal.js';

const clamp=T.MathUtils.clamp,damp=T.MathUtils.damp;
const touch=matchMedia('(pointer:coarse)').matches,keyHint=(text,key)=>touch?text:text+' · '+key;
const song=[0,2,1],pitches=[523.25,659.26,784];
export function createAdventure({scene,world,horse,ambient,p,state:s,audio,ui,loader,controls:c,collider,save,
 teleport,guideTo,goal,bridge,chime,driving,gait,resetInput,effects,hair}){
 const foot=shadow(scene);foot.visible=false;
 const sky=skyGarden(scene),flap=wings(horse),land=wonders(scene,world,ambient,s);
 const cache={},done=k=>has(s,k),dist=a=>distance(p.x,p.z,a),near=(a,d)=>dist(a)<d;
 let room=null,time=0,air=false,trial=false,landing=null,dock=null,bank=0,selected=0,race=-1,start=0,wind=0;
 let nextTrail=0;
 const tall=world.obstacles.filter(o=>o.height>9).map(o=>({x:o.x,z:o.z,r:o.r+1.6,top:height(o.x,o.z)+o.height}));
 let paired='',pairUntil=0,deck=-1,sequence=0,cinema=0,ending=false,echo,echoMixer,narrateUntil=0;
 let turnAngle=null,lastAngle=null,vx=0,vz=0,stepAt=0,help='',hintAt=0,daylight=1,aim=0,lastText='',line=null,unlocked=false;
 const point=id=>landmarks.find(a=>a.id===id);
 const gateReady=a=>done(a.unlock)&&(a.id!=='moon'||(done('goblin')&&done('oak')));
 const nowEnabled=()=>flight(s)||trial;
 function flag(id){
  if(done(id))return;
  s.quests.push(id);hintAt=0;save();
  if(goal()?.id===id)guideTo(null);
 }
 function say(id){
   const [speaker,text]=voices[id];
   $('line12').textContent=speaker+'  ·  '+text;
   $('line12').hidden=false;narrateUntil=time+5.9;
   audio.speak(id,true);
 }
 function prompt(label){
   ui.prompt(label?{}:null);
   if(label)$('prompt-label').textContent=label;
 }
 function sparkle(){
   audio.collect();
   if(!room)effects.burst(p.x,p.y+1.6,p.z,24,['#ffee9d','#c8ffff','#e8a7f2'],2.4);
 }
 function clear(){
   if(room){scene.add(horse);audio.quiet()}
   if(air||room){ui.resetRegion();hintAt=0;turnAngle=null;ui.clearNotices()}
   resetInput();room=null;air=trial=p.air=false;landing=dock=null;deck=race=-1;wind=bank=0;
   paired='';vx=vz=0;cinema=narrateUntil=0;horse.rotation.z=0;
   $('hud').classList.remove('cinema12');$('line12').hidden=true;$('skip12').hidden=true;
   $('map-button').hidden=false;flap(time,false,false,0);prompt('');
 }
 function enter(a){
   guideTo(null);clear();ui.clearNotices();
   room=cache[a.id]??=makeRealm(a.id,s);
   room.scene.add(horse);$('map-button').hidden=true;
   Object.assign(p,{x:0,z:17,y:0,yaw:0,speed:0,jump:0,jVel:0,pitch:0,deck:false});
   horse.position.set(0,0,17);horse.rotation.set(0,0,0);
   audio.quiet();say(room.voice);
   if(room.id==='moon')audio.nearby({x:43,z:-22},1,time);
 }
 function back(){
   const a=room&&gates.find(v=>v.id===room.id);
   teleport(a&&collider.recover({...a,yaw:Math.PI})||s.safe);
 }
 function openTune(){
   chime();
   ui.open('tune');sequence=0;note('play');say('notes');
 }
 function note(n){
   if(n==='play'){
     sequence=0;
     song.forEach((v,i)=>audio.tone(pitches[v],.18+i*.53,.51,.14));
     $('score12').textContent='Różowy → Złoty → Błękitny';return;
   }
   audio.tone(pitches[+n],0,.55,.13);
   if(+n!==song[sequence]){
    // The wrong note may already be the first one of a new attempt.
    sequence=Number(+n===song[0]);
    $('score12').textContent=sequence?'Od nowa. Dobrze!  1 / 3':'Spróbuj od początku · różowy, złoty, błękitny';return;
   }
   sequence++;$('score12').textContent='Dobrze!  '+sequence+' / 3';
   if(sequence===3){ui.close();flag('song');say('song');sparkle()}
 }
 function guard(q,tap,t,active){
   const id=q.gem.id,rule=guardRule[id],again=paired===id&&t<pairUntil;
   if(!q.done)$('prompt-label').textContent=guardText(id,again);
   if(!active)return false;
   if(rule==='near')return near(q,4.7);
   if(rule==='jump')return p.jump>.14;
   if(rule==='pair'){
     if(!tap)return false;
     if(!again){paired=id;pairUntil=t+6;audio.tone(470,0,.4,.1);return false}
     paired='';
   }
   return true;
 }
 function action(){
   if(done('troll')&&!done('garden')){
     for(const a of seeds)if(!done(a.id)&&near(a,4.3))return [a.name,()=>{flag(a.id);sparkle();ui.flash('Nasiona · '+seeds.filter(a=>done(a.id)).length+' / 3','flower')}];
     if(seeds.every(a=>done(a.id))&&near(point('garden'),5))return ['Zasadź nasiona',()=>{flag('garden');sparkle();say('grown')}];
   }
   if(done('firefly')&&done('dragon')&&!done('song')&&near(point('tune'),6))return ['Zagraj pieśń smoka',openTune];
   if(done('song'))for(const id of ['gate1','gate2']){
    const a=point(id);
    if(!done(id)&&(id==='gate1'||done('gate1'))&&near(a,4.65))return [a.name,()=>{flag(id);sparkle();if(id==='gate2')say('stair')}];
   }
   for(const a of gates)if(gateReady(a)&&near(a,4.55))return ['Wejdź · '+a.name,()=>enter(a)];
 }
 function interact(tap,priority){
   if(p.deck)return false;
   const act=action();if(!act||priority&&!gates.some(a=>goal()?.id===a.id&&near(a,4.55)))return false;
   prompt(act[0]);
   if(tap){c.rayUntil=0;act[1]()}
   return true;
 }
 function blocks(x,z,x0,z0){
  if(!done('song'))return false;
  return ['gate1','gate2'].some(id=>{
    const a=point(id);
    return !done(id)&&Math.abs(x-a.x)<2.7&&Math.abs(z-a.z)<1.55&&Math.abs(z-a.z)<Math.abs(z0-a.z);
  });
 }
 function walk(dt,ix,iy,tap){
  const {id,objects}=room,ice=id==='ice',sea=id==='sea',crypt=id==='crypt',library=id==='library';
  p.yaw=steer(p.yaw,ix,dt);
  const f=direction(p.yaw),v=iy*(iy>0?(sea?5.8:7):3.8);
  vx=damp(vx,f.x*v,ice?2.45:9,dt);vz=damp(vz,f.z*v,ice?2.45:9,dt);p.speed=Math.hypot(vx,vz);
  let x=clamp(p.x+vx*dt,-15,15),z=clamp(p.z+vz*dt,-22,21);
  const locked=library&&(!done('library0')||!done('library1'));
  if(locked)z=Math.max(z,-9);
  if(ice&&z<-10){
   if(Math.abs(x)>4.65&&p.z>=-10)z=-10;
   else x=clamp(x,-4.65,4.65);
  }
  for(const [a,b] of objects){
    const d=Math.hypot(x-a,z-b);
    if(d<2.16&&d>.001){
      // Project onto the edge and preserve sideways motion, including on ice.
      const nx=(x-a)/d,nz=(z-b)/d,closing=Math.min(0,nx*vx+nz*vz);
      x=a+nx*2.16;z=b+nz*2.16;
      vx-=closing*nx;vz-=closing*nz;
    }
  }
  p.x=x;p.z=z;p.y=sea?-.88+.18*Math.sin(time*3):0;
  if(!sea&&c.jumpUntil>time&&p.jump===0){p.jVel=5.8;audio.jump()}
  c.jumpUntil=0;p.jump=Math.max(0,p.jump+p.jVel*dt-7.4*dt*dt);p.jVel=p.jump? p.jVel-14.8*dt:0;
  if(p.speed>.4&&time>stepAt){stepAt=time+.32;audio.step(sea?'water':'grass',p.speed)}
  const i=objects.findIndex(([a,b],n)=>!done(id+n)&&Math.hypot(a-p.x,b-p.z)<5.4);
  const need=objects.findIndex((a,n)=>!done(id+n));
  const leave=p.z>=19;
  prompt(leave?'Wróć do doliny':i<0?'':crypt?(i===2?'Uwolnij Kalinę':'Skieruj lustro'):library?(i===2?'Otwórz księgę skrzydeł':'Odczytaj pieczęć'):ice?'Obudź kwiat':sea?'Zaśpiewaj z perłą':'Zapal lampion '+(i+1));
  if(!tap)return;
  if(leave){back();return}
  if(i<0){ui.flash(room.hint,'compass');return}
  if(id==='moon'&&need!==i||i===2&&(crypt||library||ice)&&need<2){ui.flash(id==='moon'?'Szukaj lampionu nr '+(need+1):'Najpierw rozświetl dwa boczne znaki','compass');return}
  flag(id+i);audio.tone(pitches[i],0,.71,.13);
  if(objects.every((a,n)=>done(id+n))){
    flag(room.flag);say({moon:'guide12',crypt:'key',library:'book',ice:'icewin',sea:'seawin'}[id]);audio.melody();
  }else if(library&&done('library0')&&done('library1'))say('secret');
  else ui.flash('Światła · '+objects.filter((a,n)=>done(id+n)).length+' / 3','star',1300);
 }
 function startFlight(kind){
   const isRace=kind==='race',practice=kind==='practice';
   if(!practice&&!flight(s))return;
   if(p.deck){ui.flash('Najpierw zjedź z tęczy','rainbow');return}
   audio.quiet();
   guideTo(null);clear();ui.clearNotices();air=p.air=true;trial=practice;
   Object.assign(p,{speed:0,jump:0,jVel:0,pitch:0,deck:false,wading:0});
   if(practice||isRace)Object.assign(p,{x:0,y:47,z:30,yaw:0});
   selected=islands.findIndex((a,i)=>!done('bell'+i));if(selected<0)selected=2;
   aim=isRace||practice?47:islands[selected].y+5;
   // Clear the rock overhang before ascending from below a sky garden.
   const overhead=islands.find(a=>near(a,a.r+3)&&p.y<a.y-12);
   if(overhead){
     const x=overhead.x,z=overhead.z+overhead.r+5;
     p.x=x;p.z=z;p.y=Math.max(height(x,z)+13,p.y);
     p.yaw=Math.atan2(p.x-islands[selected].x,p.z-islands[selected].z);
   }
   if(isRace){race=0;start=time;say('race')}
   else say('firstFlight');
   audio.melody();
 }
 function fly(){
   if(cinema){skip();return}
   if(room){back();return}
   if(!air){
     if(!flight(s)){ui.open('journal');return}
     startFlight('sky');return;
   }
   if(dock||landing){dock=landing=null;aim=Math.min(77,p.y+7);return}
   const a=islands.find(a=>near(a,a.r+2));
   if(a&&p.y<a.y){aim=a.y+6;ui.flash('Wznieś się nad wyspę i spróbuj ponownie','compass');return}
   if(a){
     endRace();
     landing={x:a.x,z:a.z+5,y:a.y,island:a};aim=a.y;
   }else{
     const safe=collider.recover(p);
     if(!safe){ui.flash('Tu jest za ciasno. Poszukaj polany.','compass');return}
     endRace();
     landing={...safe,y:height(safe.x,safe.z)};aim=landing.y;
   }
 }
 function endRace(){
   if(race<0)return;
   race=-1;ui.flash('Wyścig przerwany. Zacznij go ponownie w dzienniku.','compass',3200);
 }
 function loadEcho(){
  if(echo)return;
  echo=new T.Group();scene.add(echo);const a=islands[2];
  echo.position.set(a.x+3.4,a.y+.07,a.z+3.2);echo.rotation.y=1.46;echo.scale.setScalar(.91);shadow(echo);
  loader.loadAsync('./assets/echo.glb').then(model=>{
   echo.add(model.scene);echoMixer=new T.AnimationMixer(model.scene);
   const idle=model.animations.find(c=>c.name==='Stój');
   if(idle)echoMixer.clipAction(idle).play();
  }).catch(()=>{echo.add(horse.clone())});
 }
 function cut(final){
   cinema=final?8:5.6;ending=final;resetInput();p.speed=0;
   if(final){
     const a=islands[2];dock=a;landing=null;aim=a.y;
     Object.assign(p,{x:a.x-2,y:a.y,z:a.z+4.4,yaw:-1.55});
     loadEcho();
   }
   $('hud').classList.add('cinema12');$('skip12').hidden=false;
   say(final?'finale':'cross');audio.melody();
 }
 function skip(){cinema=0;$('hud').classList.remove('cinema12');$('skip12').hidden=true}
 function crossing(){
  if(s.crystals.length<7||done('crossed'))return;
  const t=rainbowRoute(p.x,p.z).t;
  if(p.deck){if(deck<0&&(t<.13||t>.87))deck=t;return}
  if(deck>=0&&Math.abs(t-deck)>.78){flag('crossed');cut(false)}
  deck=-1;
 }
 function soar(dt,ix,iy,tap){
  const up=c.keys.has('Space')||c.up||c.jumpUntil>time,down=c.keys.has('KeyQ')||c.down;
  c.jumpUntil=0;
  if(dock&&up){dock=null;aim=p.y+9}
  if(landing){
   const a=landing;
   p.x=damp(p.x,a.x,5,dt);p.z=damp(p.z,a.z,5,dt);p.speed=0;
   p.y=Math.max(a.y,p.y-dt*18);
   if(Math.abs(p.y-a.y)<.13&&near(a,.24)){
    landing=null;
    if(!a.island){teleport(a);audio.step('grass',0,true);return}
    dock=a.island;p.y=a.y;audio.step('grass',0,true);
   }
  }else{
   p.yaw=steer(p.yaw,ix*(dock?1:.76),dt);
   bank=damp(bank,dock?0:ix*.32,5,dt);
   const f=direction(p.yaw),power=wind>time?27:18;
   p.speed=damp(p.speed,iy*(dock?5:iy<0?8:power),iy?3.7:7,dt);
   const x=p.x+f.x*p.speed*dt,z=p.z+f.z*p.speed*dt;
   const wall=!dock&&tall.some(a=>p.y<a.top+.5&&distance(x,z,a)<a.r&&distance(x,z,a)<dist(a));
   const blocked=wall||!dock&&islands.some(a=>distance(x,z,a)<a.r+1&&distance(x,z,a)<dist(a)&&p.y<a.y+3.8);
   if(!blocked&&inside(x,z)&&(!dock||distance(x,z,dock)<dock.r-3)&&!islands.some(a=>distance(x,z,a)<2.4&&dist(a)>distance(x,z,a)&&p.y<a.y+5)){
    p.x=x;p.z=z;
   }
   if(!dock){
    const thermal=Math.hypot(p.x,p.z+7)<4.4;
    if(thermal){wind=time+2.25;aim=Math.max(47,aim)}
    aim=clamp(aim+(Number(up)-Number(down))*dt*16,18,79);
    let floor=height(p.x,p.z)+10;
    for(const a of islands)if(near(a,a.r+13))floor=Math.max(floor,a.y+6-Math.max(0,dist(a)-a.r-2)*1.6);
    // Rise over towers and cliffs well before reaching them.
    for(const a of tall)if(near(a,a.r+36))floor=Math.max(floor,a.top+3-Math.max(0,dist(a)-a.r-3)*.8);
    const y=Math.max(aim,floor)+.23*Math.sin(time*3);
    p.y+=clamp((y-p.y)*dt*5,-17*dt,22*dt);
    if(time>=nextTrail&&(wind>time||starCount(s.items)===21)){
     nextTrail=time+.12;
     effects.burst(p.x-f.x*1.6,p.y+1,p.z-f.z*1.6,4,['#baeaff','#fff7a4','#eca4f6'],.68);
    }
   }
  }
  if(race>=0&&Math.hypot(rings[race].x-p.x,rings[race].z-p.z)>60)endRace();
  if(race>=0){
    const a=rings[race];
    if(Math.hypot(a.x-p.x,a.y-p.y,a.z-p.z)<5.38){
      audio.tone(470+80*race,0,.54,.11);
      if(++race===rings.length){
        race=-1;const score=time-start;
        if(!s.bestFlight||score<s.bestFlight){s.bestFlight=score;save()}
        ui.flash('Meta! '+score.toFixed(2)+' s · Rekord '+s.bestFlight.toFixed(2)+' s','star',4200);audio.melody();
      }
    }
    prompt('');return;
  }
  const i=islands.findIndex(a=>near(a,9)&&Math.abs(p.y-a.y)<10.3);
  const canEnd=i===2&&complete(s)&&!done('final');
  prompt(i<0?'':trial?'Zakończ lot próbny':canEnd?'Zagraj dla Echo':done('bell'+i)?'Zagraj ponownie':'Obudź dzwon');
  if(i<0||!tap)return;
  if(trial){back();return}
  if(canEnd){flag('final');cut(true);return}
  flag('bell'+i);sparkle();audio.tone(pitches[i],0,1.8,.15);
  selected=islands.findIndex((a,n)=>!done('bell'+n));
  if(selected<0){selected=2;say(complete(s)?'callEcho':'bells')}
  if(!dock)aim=islands[selected].y+5;
 }
 function move(dt,t){
   time=t;
   const iy=Math.abs(c.joyY)>.11?-c.joyY:Number(driving('KeyW')||driving('ArrowUp'))-Number(driving('KeyS')||driving('ArrowDown'));
   const ix=Math.abs(c.joyX)>.1?-c.joyX:Number(driving('KeyA')||driving('ArrowLeft'))-Number(driving('KeyD')||driving('ArrowRight'));
   const tap=c.cast;c.cast=false;
   if(cinema){cinema=Math.max(0,cinema-dt);if(!cinema)skip()}
   else if(room)walk(dt,ix,iy,tap);
   else if(air)soar(dt,ix,iy,tap);
   horse.position.set(p.x,p.y+p.jump,p.z);horse.rotation.set(air&&!dock?.055*Math.sin(t*4.8):0,p.yaw,bank);
   gait();
 }
 function navigate(id){
   if(id==='exit'){back();return}
   if(id==='done')return;
   if(id.startsWith('weather-')){land.setWeather(id.slice(8));return}
   if(id==='practice'||id==='race'){startFlight(id);return}
   if(id==='sky'||id==='echo'||id.startsWith('isle')){
    if(room)back();
    if(!air)startFlight('sky');
    if(!air)return;
    race=-1;
    if(id!=='sky')selected=id==='echo'?2:+id.slice(4);
    if(dock||landing)fly();
    const a=islands[selected];p.yaw=Math.atan2(p.x-a.x,p.z-a.z);aim=a.y+5;
    return;
   }
   if(room&&room.id===id)return;
   if(room||air)back();
   if(id==='bridge'){bridge();return}
   if(id==='gems'){ui.open('map',p);return}
   if(goal()?.id!==id)guideTo(id);
 }
 function reward(n){
  const prize=prizes.find(a=>a[0]===n);
  if(prize&&n!==4)ui.flash(prize[1]+' · '+n+' ★','star',3200);
  if(n===21)say('wish');
 }
 function bearing(a,name){
   if(!a)return name;
   const d=dist(a),angle=Math.atan2(a.x-p.x,p.z-a.z)+p.yaw;
   turnAngle=d<2?null:Math.round(angle*16)/16;
   return name+' · '+Math.round(d)+' m';
 }
 function hud(){
  let text='',label='';
  if(room){
    const i=room.objects.findIndex((a,i)=>!done(room.id+i));
    const a=room.objects[i];label=room.name;
    const names={moon:'Lampion',crypt:i===2?'Kalina':'Lustro',library:i===2?'Księga':'Pieczęć',sea:'Perła',ice:'Kwiat'};
    text=a?bearing({x:a[0],z:a[1]},names[room.id]+(i===2&&['library','crypt'].includes(room.id)?'':' '+(i+1))):touch?'✓ Ukończono · wybierz Wróć':'✓ Ukończono · F wraca do doliny';
  }else if(air){
    const a=race>=0?rings[race]:islands[selected];
    const title=race>=0?(race+1)+'/6 · '+(time-start).toFixed(1)+' s':a.name;
    label=trial?'Lot próbny':dock?dock.name:'Podniebne Wyspy';
    text=landing?'Lądowanie…':bearing(a,title)+(dock?(touch?'':' · F start'):' · '+Math.round(p.y)+' m ↑');
    if(race>=0&&Math.abs(a.y-p.y)>4)text+=a.y>p.y?(touch?' · w górę':' · ↑ Spacja'):touch?' · w dół':' · ↓ Q';
  }else{
    if(time>=hintAt||line!==goal()){
     line=goal();turnAngle=null;hintAt=time+.32;
     const chapter=chapters(s).find(q=>q.target);
     help=goal()?bearing(goal(),goal().name||'Gwiazdka'):chapter?chapter.label:'Wolna jazda';
    }
    text=help;
  }
  if(text!==lastText){$('direction12').textContent=text;lastText=text}
  if(turnAngle!==lastAngle){
   const el=$('arrow12');el.style.display=turnAngle===null?'none':'block';
   el.style.transform='rotate('+(turnAngle||0)+'rad)';lastAngle=turnAngle;
  }
  if(label&&$('region').textContent!==label)$('region').textContent=label;
  $('flight12').hidden=!(air||room||unlocked);
  $('down12').hidden=!air||!!dock;
  if(touch&&$('down12').textContent!=='W dół')$('down12').textContent='W dół';
  const keyName=room?keyHint('Wróć','F'):air&&!dock?(landing?'Anuluj':keyHint('Ląduj','F')):keyHint('Leć','F');
  if($('flight12').textContent!==keyName)$('flight12').textContent=keyName;
  const jump=air?'W górę':'Skok';
  if($('jump').children[1].textContent!==jump){
   $('jump').children[1].textContent=jump;
   $('jump').setAttribute('aria-label',jump);
  }
  if(time>narrateUntil)$('line12').hidden=true;
 }
 function update(t,dt){
   time=t;unlocked=flight(s);
   if(!room){
    daylight=land.update(p,t);
    sky.update(t,race,nowEnabled(),s);
    if((complete(s)||done('bell2'))&&!echo)loadEcho();
    if(echo){echo.visible=complete(s);if(echo.visible)echoMixer?.update(dt)}
   }else room.update(t,p);
   foot.visible=!!dock;
   if(dock){foot.position.set(p.x,p.y+.043,p.z);foot.rotation.y=p.yaw}
   const count=starCount(s.items);
   for(const a of hair)a.material.emissive.setHex(count>=16?0x9e5e99:0x000000);
   flap(t,air&&!dock,count===21,bank);
   hud();
 }
 function camera(want,look,f){
  if(cinema){
    const a=cinema*.48;
    if(ending){
     const q=islands[2];
     want.set(q.x+Math.sin(a-1.6)*6,q.y+3+Math.sin(a)*1.4,q.z+12);
     look.set(q.x+.52,q.y+1.93,q.z+3.46);
    }else{
     want.set(p.x+Math.sin(a)*9,p.y+5+cinema,p.z+Math.cos(a)*9);
     look.set(p.x,p.y+1.8,p.z);
    }
  }else if(air){
    const back=dock?7.3:10.4;
    want.set(p.x-f.x*back,p.y+(dock?4:5.5),p.z-f.z*back);
    look.set(p.x+f.x*6,p.y+(dock?1.4:.75),p.z+f.z*6);
  }else if(room){
    want.set(clamp(p.x-f.x*6.7,-16,16),p.y+4.4,clamp(p.z-f.z*6.7,-24,25));
    look.set(p.x+f.x*4,p.y+1.5,p.z+f.z*4);
    if(room.id==='ice'&&want.z<-10)want.x=clamp(want.x,-4.4,4.4);
  }
 }
 return {get special(){return !!(room||air||cinema)},get room(){return room},get air(){return air},get dock(){return dock},get daylight(){return daylight},get weather(){return land.weather},
   get race(){return race},get trial(){return trial},get cinema(){return cinema},
   menu(id){return id==='tune'?tune():book(s,this)},note,navigate,move,update,interact,blocks,guard,camera,crossing,reward,skip,fly,clear,say,
   reset(){clear();time=nextTrail=hintAt=stepAt=0;turnAngle=null;land.setWeather('auto')}
 };
}
