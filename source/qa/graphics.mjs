import './boot.mjs';
import { strict as assert } from 'node:assert';
import {readFile} from 'node:fs/promises';
const {adapter}=await import('../../dist/rendering.js');
import {CRYSTALS} from '../../dist/valley.js';

const context=name=>({getExtension:()=>({UNMASKED_RENDERER_WEBGL:1}),getParameter:()=>name});
for(const cpu of ['Mesa llvmpipe','SwiftShader Device (Subzero)','Microsoft Basic Render Driver']){
  assert.deepEqual(adapter(context(cpu)),{software:true,hardware:false});
}
for(const gpu of ['Intel(R) Iris Xe Graphics','NVIDIA GeForce RTX','AMD Radeon','Apple M2','Adreno 730']){
  assert.deepEqual(adapter(context(gpu)),{software:false,hardware:true});
}
assert.deepEqual(adapter({getExtension:()=>null}),{software:false,hardware:false});
console.log('OK GPU identification, software fallback and private device names');
const ids=['boots','felt','velvet','wing','scales','pearl','cap','gem','metal','oak','chest','saddle','stone','mane','mantle',...CRYSTALS.map(g=>g.id)];
for(const id of ids){
  const b=await readFile(new URL('../../dist/assets/m-'+id+'.webp',import.meta.url));
  assert.equal(b.toString('ascii',8,12),'WEBP',id);
  assert.equal(b.readUInt32LE(4)+8,b.length,id);
}
console.log('OK all '+ids.length+' local material images, including one per crystal');
