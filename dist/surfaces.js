import * as T from 'three';

// Meshy colour swatches are local, with mirrored edges so the cut-outs
// repeat without a seam. Each image is shared by every matching material.
const tiles=new Map(),loader=new T.TextureLoader();
export function surface(id){
  if(!tiles.has(id)){
    const map=loader.load('./assets/m-'+id+'.webp',t=>{
      t.wrapS=t.wrapT=T.MirroredRepeatWrapping;
      t.colorSpace=T.SRGBColorSpace;
      // Very narrow hair UVs can yield black samples with anisotropic
      // filtering on Mesa. Keep trilinear mip filtering for those ribbons.
      t.anisotropy=id==='mane'?1:4;t.needsUpdate=true;
    });
    tiles.set(id,map);
  }
  return tiles.get(id);
}

// One filtered sample controls the dye, grain and gloss. Keep the underlying
// material colours (including player choices) and existing normal maps.
export function finish(m,id,base,detail,pigment=0,repeat=1){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey();
  const recipe=new T.Vector4(base,detail,pigment,repeat);
  m.map=surface(id);
  m.customProgramCacheKey=()=>key+'/surface-1';
  m.onBeforeCompile=function(s,r){
    before.call(this,s,r);
    s.uniforms.uWeave={value:recipe};
    s.fragmentShader='uniform vec4 uWeave;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 cloth=texture2D(map,vMapUv*uWeave.w).rgb;
      float grain=dot(cloth,vec3(.27,.64,.09));
      float relief=clamp(grain/uWeave.x,.26,2.7);
      diffuseColor.rgb*=mix(1.,relief,uWeave.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,cloth,uWeave.z);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=clamp(roughnessFactor+(1.-relief)*.14*uWeave.y,.09,1.);
    `);
  };
  m.needsUpdate=true;
  return recipe;
}

export function ridingFabric(m){
  if(m.name==='Czaprak')finish(m,'saddle',.057,.51,.36,1);
  if(m.name==='Skóra siodła'||m.name==='Lila · skórzane buty')finish(m,'boots',.05,.48,.21,2);
  if(m.name==='Lila · aksamit'||m.name==='Lila · szarfa')finish(m,'mantle',.07,.42,.18,1);
  if(m.name==='Lila · płatki')finish(m,'wing',.75,.65,.085,1);
  if(/grzywa|tęczowe pasma|warkocz/.test(m.name))finish(m,'mane',.61,.62,0,1.5);
  if(m.name==='Róg'||m.name==='Spirala rogu')finish(m,'metal',.59,.48,.14,1);
}
export function creatureFabric(m){
  const [name,part]=m.name.split(' · ');
  const dragon=name==='Smok',troll=name==='Troll';
  let tone;
  if(part==='kolor'){
    tone=dragon?finish(m,'scales',.48,.65,.30):troll?
      finish(m,'felt',.28,.78,.26,2):finish(m,'velvet',.36,.71,.35);
  }else if(part==='jasny'){
    tone=finish(m,'pearl',.72,.38,.16);
  }else if(part==='ozdoba'){
    tone=troll?finish(m,'felt',.28,.87,.17,2):dragon?
      finish(m,'wing',.72,.6,.25):finish(m,'cap',.23,.54,.67);
  }
  if(tone){
    const tint=tone.z;
    // The magic spell restores colour. Preserve the grey quest silhouette.
    return done=>{tone.z=done?tint:0;};
  }
}
