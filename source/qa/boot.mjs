import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { resolve as path } from 'node:path';

const dist=path(import.meta.dirname,'../../dist');
const vendor=path(dist,'vendor');
const asURL=(name)=>pathToFileURL(name).href;
registerHooks({
  resolve(spec,ctx,next){
    if(spec==='three')return {url:asURL(path(import.meta.dirname,'three-stub.mjs')),shortCircuit:true};
    if(spec==='three/addons/loaders/KTX2Loader.js')return {url:asURL(path(import.meta.dirname,'ktx-stub.mjs')),shortCircuit:true};
    if(spec==='three/addons/loaders/GLTFLoader.js')return {url:asURL(path(import.meta.dirname,'gltf-stub.mjs')),shortCircuit:true};
    if(spec.startsWith('three/addons/'))return {url:asURL(path(vendor,'addons',spec.slice(13))),shortCircuit:true};
    return next(spec,ctx);
  },
  load(url,ctx,next){
    if(url===asURL(path(dist,'game.js'))){
      return {format:'module',shortCircuit:true,
        source:readFileSync(path(dist,'game.js'),'utf8')+
        '\nexport const qa={adventure:()=>adv,ui,guideTo,cam:camera,collider:()=>collider,decorations,horseGroup:horse,scene,state,p,controls,teleport,loot:()=>loot,world:()=>world,tryMove,ready:()=>ready,elapsed:()=>elapsed,horseActions,horse:()=>horseAction};'};
    }
    return next(url,ctx);
  }
});
