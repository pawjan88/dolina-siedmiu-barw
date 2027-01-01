import { gardenObstacles, gardenSafePlace } from './garden.js';
import {PATHS, MARKERS, HITS} from './landmarks.js';
import {data} from './terrain-data.js';
export {PATHS};
const anchor=k=>({x:MARKERS[k][0],z:MARKERS[k][1]});
export const START = {...anchor('START · Łąka Motyli'),yaw:.008};
export const STABLE = {x:-20.8,z:-96,yaw:-.31};
export const FOUNTAIN = {x:4.1,z:-105.5};
export const OAK = anchor('Punkt · Dąb Lampionów');
export const FALL = {x:-50,z:-68.8};
export const LAKE = {x:-44,z:-49,rx:32,rz:23};
export const WATER=.36;
// Iskra floats at this height wherever the lake is deeper.
export const SWIM=-.6;
export const BRIDGES = [
 {a:[-38.3,-25.7],b:[-33.8,-31],width:2.72},
 {a:[-74.5,-54.1],b:[-67.4,-61],width:2.61}
];
export const inside=(x,z)=>Math.abs(x)<91 && z>-140 && z<61 && Math.hypot(x*.9,z+38)<111;
export const REGIONS = [
  {name:'Łąka Motyli', x:0, z:13, color:'#72a349', symbol:'flower'},
  {name:'Szepczący Las', x:43, z:-22, color:'#296952', symbol:'flower'},
  {name:'Jezioro Luster', x:-44, z:-44, color:'#377e9c', symbol:'pearl'},
  {name:'Kryształowe Wzgórza', x:55, z:-85, color:'#7756a4', symbol:'crystal'},
  {name:'Zamek Siedmiu Barw', x:4, z:-105, color:'#b18341', symbol:'home'}
];
export const CRYSTALS = [
  {id:'ruby',name:'Rubin',symbol:'♥',color:'#ff6b73',...anchor('Kryształ · Rubin'),region:0,note:261.63},
  {id:'amber',name:'Bursztyn',symbol:'☀',color:'#ff9b52',...anchor('Kryształ · Bursztyn'),region:1,note:293.66},
  {id:'citrine',name:'Cytryn',symbol:'✿',color:'#ffdd65',...anchor('Kryształ · Cytryn'),region:2,note:329.63},
  {id:'jade',name:'Jadeit',symbol:'❋',color:'#7ce09f',...anchor('Kryształ · Jadeit'),region:2,note:349.23},
  {id:'aquamarine',name:'Akwamaryn',symbol:'≈',color:'#61dbff',...anchor('Kryształ · Akwamaryn'),region:3,note:392},
  {id:'sapphire',name:'Szafir',symbol:'☾',color:'#9389ff',...anchor('Kryształ · Szafir'),region:4,note:440},
  {id:'amethyst',name:'Ametyst',symbol:'◆',color:'#eb92ed',...anchor('Kryształ · Ametyst'),region:4,note:493.88}
];
export const ITEMS = [
  {id:'first-star',type:'star',x:0,z:22}, {id:'s2',type:'star',x:-13,z:6}, {id:'s3',type:'star',x:22,z:14},
  {id:'s4',type:'star',x:33,z:-6}, {id:'s5',type:'star',x:39,z:-35}, {id:'s6',type:'star',x:47,z:-12},
  {id:'s7',type:'star',x:64,z:-51}, {id:'s8',type:'star',x:-25,z:-20}, {id:'s9',type:'star',x:-66,z:-20},
  {id:'s10',type:'star',x:-30,z:-84}, {id:'s11',type:'star',x:15,z:-63}, {id:'s12',type:'star',x:2,z:-91},
  {id:'s13',type:'star',x:57,z:-75}, {id:'s14',type:'star',x:83,z:-92}, {id:'s15',type:'star',x:47,z:-113},
  {id:'s16',type:'star',x:41,z:-113}, {id:'s17',type:'star',x:-16,z:-112}, {id:'s18',type:'star',x:-6,z:-45},
  {id:'s19',type:'star',x:-30,z:14}, {id:'s20',type:'star',x:47,z:26}, {id:'s21',type:'star',x:9,z:45},
  {id:'pearl1',type:'pearl',x:-63.2,z:-68.5}, {id:'pearl2',type:'pearl',x:-65,z:-25},
  {id:'pearl3',type:'pearl',x:-36,z:-28.3}, {id:'shoe1',type:'shoe',x:-16,z:-88},
  {id:'shoe2',type:'shoe',x:15,z:15}, {id:'shoe3',type:'shoe',x:66,z:-92},
  {id:'chest1',type:'chest',x:47,z:-41,reward:'bells'}, {id:'chest2',type:'chest',x:29,z:-119,reward:'plume'},
  {id:'chest3',type:'chest',x:-80,z:-42,reward:'bags'}
];
const stars=ITEMS.filter(item=>item.type==='star');
export const STAR_TOTAL=stars.length;
export const starCount=items=>stars.reduce((n,s)=>n+Number(items.includes(s.id)),0);

export const QUESTS = [
  {id:'troll',name:'Troll',x:1.55,z:9,kind:'creature',asset:'troll.glb',reward:'bow'},
  {id:'oak',name:'Dąb Lampionów',x:OAK.x,z:OAK.z,kind:'oak'},
  {id:'goblin',name:'Chochlik',x:45,z:-39,kind:'creature',asset:'chochlik.glb',reward:'saddle'},
  {id:'dragon',name:'Chmurkowy smok',x:41,z:-78,kind:'creature',asset:'smok.glb',reward:'mane'},
  {id:'chimes',name:'Śpiewające kryształy',x:58,z:-79,kind:'chimes'},
  {id:'fountain',name:'Fontanna Siedmiu Barw',x:FOUNTAIN.x,z:FOUNTAIN.z,kind:'fountain'}
];
export const ACCESSORIES = [
  {id:'none',name:'Bez ozdób',detail:'Zdejmij wszystkie dodatki',icon:'heart'},
  {id:'bow',name:'Kokarda z maków',detail:'Podarunek od trolla',icon:'flower'},
  {id:'wreath',name:'Wianek polnych kwiatów',detail:'Zbierz 4 gwiazdki',icon:'flower'},
  {id:'crown',name:'Perłowa korona',detail:'Odkryj perłę w grocie',icon:'pearl'},
  {id:'saddle',name:'Czaprak z gwiazdkami',detail:'Pomóż chochlikowi',icon:'star'},
  {id:'mane',name:'Liliowe pasemka',detail:'Pomóż chmurkowemu smokowi lub zbierz 3 perły',icon:'crystal'},
  {id:'trail',name:'Świetliste kopyta',detail:'Zbierz 3 podkowy',icon:'shoe'},
  {id:'bells',name:'Naszyjnik z dzwonków',detail:'Otwórz skrzynię chochlika',icon:'chest'},
  {id:'plume',name:'Tęczowy pióropusz',detail:'Otwórz skrzynię w labiryncie',icon:'chest'},
  {id:'bags',name:'Sakwy odkrywcy',detail:'Otwórz skrzynię za jeziorem',icon:'chest'}
];
export const HAY = [[7,15],[10.1,13],[13,15],[-13,7],[-18,-1],[18,-9]];
export const RAINBOW_START = { x:-11.65,z:-108.55 };
export const RAINBOW_END = { x:-74,z:-64 };
export const RAINBOW_WIDTH=6.3;
const clamps = (v, min=0, max=1) => Math.max(min, Math.min(max, v));
export const mix = (a,b,t) => a+(b-a)*t;
export const distance = (x,z,point) => Math.hypot(x-point.x,z-point.z);
export const smooth = (lo,hi,x) => {
  const t=clamps((x-lo)/(hi-lo)); return t*t*(3-2*t);
};
export function shore(x,z){return Math.hypot((x-LAKE.x)/LAKE.rx,(z-LAKE.z)/LAKE.rz);}
export function pointLine(x,z,ax,az,bx,bz) {
  const dx=bx-ax,dz=bz-az;
  const t=clamps(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz));
  return {t,d:Math.hypot(x-ax-dx*t,z-az-dz*t)};
}
export function pathDistance(x,z) {
  let nearest=1000;
  for(const path of PATHS) for(let i=1;i<path.length;i++){
    nearest=Math.min(nearest,pointLine(x,z,...path[i-1],...path[i]).d);
  }
  return nearest;
}
// Shared 289 × 305 Blender mesh. Sampling uses the very same triangle
// diagonals as the rendered ground, including the small ramps at each ford.
export const field=Uint8Array.from(atob(data),c=>c.charCodeAt(0));
const mm=new DataView(field.buffer);
const h=k=>mm.getInt16(k*4,true)*.001;
for(let j=0;j<=304;j++)for(let i=0;i<=288;i++){
  const x=i*.875-126,z=77-j*240/304,k=i+j*289;
  let y=h(k);
  // A low ridge behind the southern tree line, beyond the riding boundary.
  if(z>62)y+=smooth(62,77,z)*(4.6+1.7*Math.sin(x*.15)+.85*Math.cos(x*.27));
  if(z<-48&&z>-71&&x<-55&&x>-80){
    const d=pointLine(x,z,-68,-60,-63.2,-68.5).d;
    y=Math.max(y,.29-3.8*smooth(1.6,4.4,d));
  }
  for(const bridge of BRIDGES){
    for(const [a,b] of [bridge.a,bridge.b]){
      const d=Math.hypot(x-a,z-b);
      if(d<5)y=Math.max(y,.86-.24*d-3.2*smooth(2,5,d));
    }
  }
  mm.setInt16(k*4,Math.round(y*1000),true);
}
export function height(x,z){
  const u=clamps((x+126)/.875,0,288),v=clamps((77-z)*304/240,0,304);
  const a=Math.min(287,Math.floor(u)),b=Math.min(303,Math.floor(v)),k=b*289+a;
  const dx=u-a,dz=v-b;
  return dx>=dz?h(k)*(1-dx)+h(k+1)*(dx-dz)+h(k+290)*dz:
    h(k)*(1-dz)+h(k+289)*(dz-dx)+h(k+290)*dx;
}
export function obstacles(){
  const list=HITS.map(([x,z,r,height,kind])=>({x,z,r,height,kind}));
  function put(x,z,r,height,kind='wall'){list.push({x,z,r,height,kind});}
  function line(a,b,c,d,r=.44,high=4.2,kind='wall'){
    const n=Math.ceil(Math.hypot(c-a,d-b)/r);
    for(let i=0;i<=n;i++)put(mix(a,c,i/n),-mix(b,d,i/n),r,high,kind);
  }
  put(OAK.x,OAK.z,1.58,14,'tree');
  put(FOUNTAIN.x,FOUNTAIN.z,2.95,1.1,'post');
  for(const a of HAY)put(...a,.74,1.32,'hay');
  for(const [x,z,r,h] of [[4.4,124.4,3.35,31],[-6.1,115.9,2.42,19],[13.7,115.9,2.42,19],[-8.9,96,1.68,11],[16.6,96,1.68,11]])put(x,-z,r,h);
  for(const a of [[-8.9,96,1.4,96],[6.35,96,16.6,96],[-8.9,101.4,-8.9,106.8],[-8.9,110.3,-8.9,113.6],
    [16.6,101.1,16.6,105.5],[16.6,109.8,16.6,114],[ -26,99.2,-26,105.2],[-15.6,99.2,-15.6,105.2],
    [-26,105.2,-15.6,105.2],[-26,99.2,-23.25,99.2],[-18.35,99.2,-15.6,99.2]])line(...a);
  line(-1.35,118.3,9,118.3,4.29,14);
  for(const y of [114.7,121.8])line(-4.9,y,12.5,y,.75,14);
  gardenObstacles(line,put);
  for(const a of [[-28,95,-24,91],[-24,91,-17,91],[-15,91,-12,96]])line(...a,.15,.86,'post');
  line(-72,72.9,-68.5,73,3.1,11,'rock');
  line(-58,73,-36,72.2,3.18,13,'rock');
  line(-68.1,76,-58,76,2.54,10,'rock');
  for(const x of [-66.3,-60.1])line(x,69.8,x,73,1.44,6,'rock');
  return list;
}
// The first metres run along the axis of the western castle gate. The
// gentle bend carries the rider above the stable before crossing its wall.
const rx=RAINBOW_END.x-RAINBOW_START.x,rz=RAINBOW_END.z-RAINBOW_START.z;
const bend=.125,span=1-bend*(1-Math.exp(-1/bend));
const startY=height(RAINBOW_START.x,RAINBOW_START.z),endY=height(RAINBOW_END.x,RAINBOW_END.z);
export function rainbowPoint(t){
  const turn=1-Math.exp(-t/bend),dz=rz*turn/span,len=Math.hypot(rx,dz);
  return {x:RAINBOW_START.x+rx*t,z:RAINBOW_START.z+rz*(t-bend*turn)/span,
    y:mix(startY,endY,t)+Math.sin(Math.PI*t)*25+.10,
    nx:dz/len,nz:-rx/len,yaw:Math.atan2(-rx,-dz),len};
}
export const rainbowPath=Array.from({length:25},(_,i)=>rainbowPoint(i/24));
export function rainbowRoute(x,z){
  let t=clamps((x-RAINBOW_START.x)/rx),a;
  // Project along the tangent. Keep signed overshoot so the deck stops at
  // its actual ends, without invisible half-disks beyond the two ramps.
  for(let i=0;i<4;i++){
    a=rainbowPoint(t);
    const step=((z-a.z)*a.nx-(x-a.x)*a.nz)/a.len;
    if(Math.abs(step)<.00001||t===0&&step<0||t===1&&step>0)break;
    t=clamps(t+step);
  }
  a=rainbowPoint(t);
  const beyond=t===0?(x-a.x)*a.nz-(z-a.z)*a.nx:t===1?(z-a.z)*a.nx-(x-a.x)*a.nz:0;
  return {...a,t,beyond,d:Math.hypot(x-a.x,z-a.z)};
}
export function ground(x,z,unlocked=false,riding=false) {
  const y=height(x,z);
  for(const b of BRIDGES){
    const {d,t}=pointLine(x,z,...b.a,...b.b);
    if(d<b.width*.5 && t>0 && t<1){
      return {y:Math.max(y,.9+.49*Math.sin(Math.PI*t)),kind:'wood'};
    }
  }
  if(unlocked&&x<=RAINBOW_START.x+.01&&x>=RAINBOW_END.x-3.2&&z>=RAINBOW_START.z-3.2&&z<=RAINBOW_END.z+3.2){
    const r=rainbowRoute(x,z);
    if(r.beyond<=.001&&r.d<RAINBOW_WIDTH*.50&&(riding||r.y-y<1.6)&&r.y>y+.035){
      return {y:r.y,kind:'rainbow'};
    }
  }
  const edge=shore(x,z);
  if(y<WATER&&edge<1.17)return {y:Math.max(y,SWIM),kind:'water',deep:y<SWIM};
  return {y,kind:edge<1.23?'sand':'grass'};
}
export function regionAt(x,z) {
  let best=0;
  for(let i=1;i<REGIONS.length;i++) if(distance(x,z,REGIONS[i])<distance(x,z,REGIONS[best])) best=i;
  return best;
}
export function steer(yaw, turn, dt) { return yaw + turn * dt * 1.77; }
export function direction(yaw) { return {x:-Math.sin(yaw),z:-Math.cos(yaw)}; }
export function targetFor(x,z,yaw,targets,range=18,visible=()=>true) {
  const f=direction(yaw);
  let score=-Infinity, picked=null;
  for(const t of targets){
    if(t.done) continue;
    const dx=t.x-x,dz=t.z-z,d=Math.hypot(dx,dz);
    const alignment = d<.01?1:(dx*f.x+dz*f.z)/d;
    if(d>range || (d>2.7 && alignment<.25) || !visible(t)) continue;
    const value=alignment*6-d*.44;
    if(value>score){score=value;picked=t;}
  }
  return picked;
}
export const hairColour=value=>typeof value==='string'&&/^#[a-f0-9]{6}$/i.test(value)?value.toLowerCase():'natural';
export const defaultSave = ({sound=true,quality='auto'}={}) => ({
  version:2,run:0,bestFlight:0,items:[],crystals:[],quests:[],owned:['none'],wear:[],maneColor:'natural',tailColor:'natural',safe:{...START},sound,quality,started:false
});
export function readSave(storage) {
  const fallback=defaultSave();
  try {
    const data=JSON.parse(storage.getItem('dolina-v1')||'null');
    if(!data || typeof data!=='object') return fallback;
    for(const key of ['items','crystals','quests','owned']){
      if(Array.isArray(data[key])) fallback[key]=[...new Set(data[key].filter(id=>typeof id==='string'))];
    }
    // Chests opened before they had rewards of their own still count.
    const chests=ITEMS.filter(a=>a.reward&&fallback.items.includes(a.id)).map(a=>a.reward);
    fallback.owned=[...new Set(['none',...[...fallback.owned,...chests].filter(id=>ACCESSORIES.some(a=>a.id===id))])];
    fallback.crystals=fallback.crystals.filter(id=>CRYSTALS.some(g=>g.id===id));
    const legacy=typeof data.wear==='string';
    const pieces=legacy?[data.wear]:Array.isArray(data.wear)?data.wear:[];
    fallback.wear=[...new Set(pieces.filter(id=>id!=='none'&&fallback.owned.includes(id)))];
    fallback.maneColor=hairColour(data.maneColor);
    fallback.tailColor=hairColour(data.tailColor);
    // The old single dye coloured both parts. Keep the look on import.
    if(legacy&&fallback.wear.includes('mane')){
      fallback.maneColor=fallback.tailColor='#d39beb';
      fallback.wear=[];
    }
    if(data.version===2 && data.safe && ['x','z','yaw'].every(key=>Number.isFinite(data.safe[key])) &&
       inside(data.safe.x,data.safe.z) && ground(data.safe.x,data.safe.z).y>=.13) fallback.safe=gardenSafePlace(data.safe);
    if(typeof data.sound==='boolean') fallback.sound=data.sound;
    if(['auto','light','high'].includes(data.quality)) fallback.quality=data.quality;
    // Older saves can contain rewards without an explicit started flag.
    if(Number.isFinite(data.run)&&data.run>0)fallback.run=data.run;
    if(Number.isFinite(data.bestFlight)&&data.bestFlight>0)fallback.bestFlight=data.bestFlight;
    fallback.started=!!(data.started||fallback.items.length||fallback.crystals.length||fallback.quests.length||fallback.owned.length>1);
  } catch { return fallback; }
  return fallback;
}
// Another tab may have saved the same adventure in the meantime. Take over its
// discoveries. Returns 'stale' if that tab has started a newer adventure.
export function mergeSave(state,stored){
  if(stored.run>state.run)return 'stale';
  if(stored.run<state.run)return '';
  let changed='';
  for(const key of ['items','crystals','quests','owned'])for(const id of stored[key]){
    if(!state[key].includes(id)){state[key].push(id);changed='merged';}
  }
  if(stored.bestFlight&&(!state.bestFlight||stored.bestFlight<state.bestFlight))state.bestFlight=stored.bestFlight;
  return changed;
}
export function writeSave(storage,state) {
  try { storage.setItem('dolina-v1',JSON.stringify(state)); } catch { /* Continue without storage. */ }
}
