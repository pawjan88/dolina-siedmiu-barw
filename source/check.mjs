import assert from 'node:assert/strict';
import { readFile, readdir, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { START, inside, REGIONS, CRYSTALS, QUESTS, ITEMS, RAINBOW_START, RAINBOW_END,
  rainbowPoint, ground, distance, height, readSave, writeSave, targetFor } from '../dist/valley.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../dist');
const tests=[];
function test(name, fn){
  tests.push(Promise.resolve().then(fn).then(()=>console.log('OK  '+name)));
}
test('Pięć krain i siedem różnych kryształów',()=>{
  assert.equal(REGIONS.length,5);assert.equal(CRYSTALS.length,7);
  for(const key of ['id','color','symbol','note'])assert.equal(new Set(CRYSTALS.map(g=>g[key])).size,7);
  for(const gem of CRYSTALS)assert.ok(Number.isFinite(height(gem.x+(gem.dx||0),gem.z+(gem.dz||0))));
});
test('Ciągły teren i dostęp naziemny z łąki do pięciu krain',()=>{
  const step=2, key=(x,z)=>x+','+z, seen=new Set(), queue=[[START.x,START.z]];
  seen.add(key(START.x,START.z));
  for(let i=0;i<queue.length;i++){
    const [x,z]=queue[i];
    for(const [dx,dz] of [[step,0],[-step,0],[0,step],[0,-step]]){
      const X=x+dx,Z=z+dz,k=key(X,Z),g=ground(X,Z);
      if(seen.has(k)||!inside(X,Z)||g.y<-.53||Math.abs(g.y-ground(x,z).y)>2.1)continue;
      seen.add(k);queue.push([X,Z]);
    }
  }
  for(const [i,region] of REGIONS.entries()){
    const landing=i===2?{x:-36,z:-28}:region;
    assert.ok(queue.some(([x,z])=>distance(x,z,landing)<4),region.name);
  }
  for(const a of [...CRYSTALS,...ITEMS]){
    const target={x:a.x+(a.dx||0),z:a.z+(a.dz||0)};
    assert.ok(queue.some(([x,z])=>distance(x,z,target)<3.1),a.id);
  }
  assert.ok(queue.some(([x,z])=>distance(x,z,RAINBOW_START)<3.1));
  assert.ok(queue.some(([x,z])=>distance(x,z,RAINBOW_END)<3.1));
});
test('Przejezdna fizyka tęczy w obu kierunkach',()=>{
  for(const reverse of [false,true]){
    let deck=false,max=0,last=null;
    for(let i=0;i<=200;i++){
      const t=reverse?1-i/200:i/200,b=rainbowPoint(t),g=ground(b.x,b.z,true,deck);
      assert.ok(Math.abs(g.y-b.y)<.2,'Tęcza t='+t);
      if(last!==null)assert.ok(Math.abs(g.y-last)<.62);
      if(i>10&&i<190)assert.equal(g.kind,'rainbow');
      last=g.y;deck=g.kind==='rainbow';
      max=Math.max(max,g.y);
    }
    assert.ok(max>19);
  }
  const peak=rainbowPoint(.5);assert.equal(ground(peak.x,peak.z,false,true).kind==='rainbow',false);
});
test('Troll w zasięgu, pomijanie celu za Iskrą lub przeszkodą',()=>{
  const troll=QUESTS.find(a=>a.id==='troll');
  assert.equal(targetFor(1,17,0,[troll]),troll);
  assert.equal(targetFor(1,17,Math.PI,[troll]),null);
  assert.equal(targetFor(1,17,0,[troll],19,()=>false),null);
  assert.equal(targetFor(START.x,START.z,0,[{...troll,done:true}]),null);
});
test('Zapis kolekcji, ozdoby i pozycji po ponownym załadowaniu',()=>{
  const memory=new Map(),storage={getItem:k=>memory.get(k),setItem:(k,v)=>memory.set(k,v)};
  const first=readSave(storage);
  first.items.push('first-star');first.crystals.push(CRYSTALS[0].id);first.owned.push('bow');
  first.quests.push('troll');first.wear=['bow'];first.safe={x:5,z:19,yaw:1.04};
  first.started=true;writeSave(storage,first);
  assert.deepEqual(readSave(storage),first);
  memory.set('dolina-v1','zepsuty zapis');assert.equal(readSave(storage).started,false);
});
test('Komplet pięciu GLB z animacją i danymi szkieletu',async()=>{
  for(const [file,expected] of [
    ['lila-i-iskra.glb',['Stój','Stęp','Kłus','Galop','Skok']],
    ['echo.glb',['Stój','Stęp','Kłus','Galop','Skok']],
    ['troll.glb',['Spokój','Taniec']],['chochlik.glb',['Spokój','Taniec']],['smok.glb',['Spokój','Taniec']]
  ]){
    const b=await readFile(resolve(root,'assets',file));
    assert.equal(b.toString('ascii',0,4),'glTF');
    const gltf=JSON.parse(b.toString('utf8',20,20+b.readUInt32LE(12)));
    assert.ok(gltf.skins.length>0);
    for(const name of expected)assert.ok(gltf.animations.some(a=>a.name===name),file+' '+name);
  }
});
test('Pliki lokalne, polskie wskazówki i zestawy map materiałowych',async()=>{
  const assets=await readdir(resolve(root,'assets'));
  assert.equal(assets.filter(n=>n.startsWith('voice-')&&n.endsWith('.mp3')).length,43);
  for(const family of ['grass','sand','rock','bark']){
    for(const [kind,format] of [['color','ktx2'],['normal','webp'],['rough','webp']]){
      assert.ok((await stat(resolve(root,'assets',family+'-'+kind+'-2k.'+format))).size>1000);
    }
  }
  for(const kind of ['color','normal','rough'])assert.ok(assets.includes('fur-'+kind+'-4k.webp'));
});
await Promise.all(tests);
test('Kompletny graf importów do przeglądarki',async()=>{
  const files=(await readdir(root,{recursive:true})).filter(n=>n.endsWith('.js')&&!n.includes('/basis/'));
  const all=new Set(files.map(n=>resolve(root,n)));
  for(const name of files){
    const data=await readFile(resolve(root,name),'utf8');
    for(const [,spec] of data.matchAll(/\bfrom\s*['"]([^'"]+)['"]/g)){
      const imported=spec==='three'?resolve(root,'vendor/three.module.min.js'):
        spec.startsWith('three/addons/')?resolve(root,'vendor/addons',spec.slice(13)):
        spec.startsWith('.')?resolve(root,dirname(name),spec):null;
      if(imported)assert.ok(all.has(imported),name+' → '+spec);
    }
  }
});
test('Zachowanie nagród i powrót na łąkę po zmianie świata',()=>{
  const legacy={crystals:['jade','amber'],items:['pearl1'],owned:['crown'],wear:'crown',safe:{x:1,z:19,yaw:1}};
  const restored=readSave({getItem:()=>JSON.stringify(legacy)});
  assert.deepEqual(restored.wear,['crown']);assert.deepEqual(restored.crystals,legacy.crystals);
  assert.deepEqual(restored.safe,START);
});
test('Wszystkie indeksy i współrzędne sceny z Blendera',async()=>{
  const {gunzipSync}=await import('node:zlib');
  const buf=gunzipSync(await readFile(resolve(root,'assets/valley.bin')));
  const len=buf.readUInt32LE(0),meta=JSON.parse(buf.toString('utf8',4,len+4));
  let offset=4+len;
  for(const [key,n,ic,min,span] of meta.chunks){
    assert.ok(n>0&&ic%3===0&&min.concat(span).every(Number.isFinite),key);
    offset=(offset+n*9+3)&~3;
    const stride=n<65536?2:4;
    for(let i=0;i<ic;i++,offset+=stride)assert.ok(buf.readUIntLE(offset,stride)<n,key);
    offset=(offset+3)&~3;
  }
  assert.equal(offset,buf.length);
  assert.equal(meta.chunks.filter(a=>a[0].startsWith('jet')).length,7);
});
await Promise.all(tests);
