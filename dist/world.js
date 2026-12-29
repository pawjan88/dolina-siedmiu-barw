import {landAt,landShader,plantTint} from './ground.js';
import { gardenDistance, hedgeClearance } from './garden.js';
import {scenery} from './scenery.js';
import * as T from 'three';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { height, pathDistance, shore, smooth, distance, LAKE, BRIDGES, OAK, FALL, FOUNTAIN, STABLE, field, obstacles as collisions, inside, rainbowPoint, RAINBOW_WIDTH } from './valley.js';

const TAU=Math.PI*2;
const V=(x,y,z)=>new T.Vector3(x,y,z);
const palette=['#ff696e','#ffad68','#ffe990','#97ed9a','#72ddf0','#8c9aff','#c591eb'];
const gSphere=new T.SphereGeometry(1,14,9);
const seed=(initial)=>()=>((initial=(Math.imul(1664525,initial)+1013904223)|0)>>>0)/4294967296;
const textureLoader=new T.TextureLoader();
const mat=(color, rest={})=>new T.MeshStandardMaterial({color,roughness:.89,...rest});
const temp=new T.Object3D();
const texture=(name,srgb=false)=>textureLoader.load('./assets/'+name,(tex)=>{
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.anisotropy=4;
  if(srgb) tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true;
});
function model(parent,g,m,x,y,z,sx=1,sy=1,sz=1, shadow=true){
  const o=new T.Mesh(g,m);
  o.position.set(x,y,z);o.scale.set(sx,sy,sz);
  if(shadow) o.castShadow=o.receiveShadow=true;
  parent.add(o);return o;
}
function setInstanced(mesh,index,x,y,z,sx,sy,sz,rx,ry,rz,color){
  temp.position.set(x,y,z);temp.scale.set(sx,sy,sz);temp.rotation.set(rx,ry,rz);temp.updateMatrix();
  mesh.setMatrixAt(index,temp.matrix);
  if(color!==undefined) mesh.setColorAt(index,new T.Color(color));
}
function texturePack(renderer){
  const loader=new KTX2Loader().setTranscoderPath('./vendor/basis/').setWorkerLimit(2).detectSupport(renderer);
  const tracks=[];
  const tex=(name)=>{
    const substitute=new T.DataTexture(new Uint8Array([128,128,128,255]),1,1);
    substitute.colorSpace=T.SRGBColorSpace;substitute.needsUpdate=true;
    const holders=[];
    const task=loader.loadAsync('./assets/'+name+'.ktx2').then(t=>{
      t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;
      for(const set of holders) set(t);
      holders.length=0;
      return t;
    }).catch(async()=>{
      // Some browsers restrict worker creation, so a photo fallback ships locally too.
      const photo=await textureLoader.loadAsync('./assets/'+name+'.webp').catch(()=>substitute);
      photo.wrapS=photo.wrapT=T.RepeatWrapping;photo.flipY=false;photo.colorSpace=T.SRGBColorSpace;photo.needsUpdate=true;
      for(const set of holders)set(photo);holders.length=0;return photo;
    });
    tracks.push(task);
    return {image:substitute, attach(set){holders.push(set);return substitute;}, task};
  };
  return {grass:tex('grass-color-2k'),sand:tex('sand-color-2k'),rock:tex('rock-color-2k'),bark:tex('bark-color-2k'),loader,tracks};
}

function sky(scene){
  const pano=texture('sky.webp',true);
  const dome=new T.Mesh(new T.SphereGeometry(400,96,60),new T.MeshBasicMaterial({
    side:T.BackSide,depthWrite:false,fog:false,map:pano,toneMapped:false
  }));
  dome.geometry.scale(-1,1,1);dome.material.side=T.FrontSide;
  dome.rotation.y=-.31;dome.scale.y=1.17;
  dome.material.onBeforeCompile=s=>{
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`float azimuth=vMapUv.x;
      float behind=max(1.-smoothstep(.45,.582,azimuth),smoothstep(.925,1.,azimuth));
      float backView=.78+.174*cos(6.2831853*azimuth);
      vec2 viewUV=vec2(mix(azimuth,backView,behind),max(.492,vMapUv.y));
      diffuseColor*=texture2D(map,viewUV);
      float horizon=1.-smoothstep(.45,.621,vMapUv.y);
      float haze=1.-smoothstep(.497,.555,vMapUv.y);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.28,.22),haze);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.69,.78,.85),.046+.32*horizon);
    `);
  };
  dome.renderOrder=50;scene.add(dome);
  const light=texture('light.webp',true);
  light.mapping=T.EquirectangularReflectionMapping;
  scene.environment=light;scene.environmentIntensity=.51;
  return {dome,pano};
}
function terrain(scene,packs,obstacles){
  const g=new T.PlaneGeometry(252,240,288,304);
  g.rotateX(-Math.PI/2);g.translate(0,0,-43);
  const p=g.attributes.position,uv=g.attributes.uv,blend=new Float32Array(p.count*3),land=new Float32Array(p.count*4);
  const ao=new Float32Array(p.count).fill(1);
  // Gentle ambient occlusion under canopies and along the feet of walls.
  for(const o of obstacles){
    const tree=o.kind==='tree',size=tree?Math.max(1.7,o.height*.39):Math.max(1.0,o.r*1.6);
    const i0=Math.round((o.x+126)/.875),j0=Math.round((o.z+163)*304/240);
    const cells=Math.ceil(1.4*size);
    for(let j=Math.max(0,j0-cells);j<=Math.min(304,j0+cells);j++)
    for(let i=Math.max(0,i0-cells);i<=Math.min(288,i0+cells);i++){
      const n=j*289+i,d=distance(p.getX(n),p.getZ(n),o);
      ao[n]=Math.min(ao[n],.56+.44*smooth(.0,size,d));
    }
  }
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),k=i%289+(304-Math.floor(i/289))*289;
    p.setY(i,height(x,z));uv.setXY(i,x*.235,z*.235);land.set(landAt(x,z),i*4);
    blend[i*3]=field[k*4+2]/255;
    blend[i*3+1]=field[k*4+3]/255;
    if(gardenDistance(x,z)<1.9){
      const cover=1-smooth(.25,1.9,gardenDistance(x,z));
      const edge=smooth(.04,1.8,hedgeClearance(x,z));
      blend[i*3]=T.MathUtils.lerp(blend[i*3],.09+.78*edge,cover);
      blend[i*3+1]*=1-cover;
    }
    blend[i*3+2]=ao[i]*(.97+.16*Math.sin(x*.069+z*.083)+.06*Math.sin(z*.45));
  }
  g.setAttribute('aBlend',new T.BufferAttribute(blend,3));g.setAttribute('aLand',new T.BufferAttribute(land,4));g.computeVertexNormals();
  const grassN=texture('grass-normal-2k.webp'),grassR=texture('grass-rough-2k.webp');
  const m=mat('#f3f5d6',{normalMap:grassN,normalScale:new T.Vector2(.29,.29),roughnessMap:grassR,roughness:.95});
  const sandN=texture('sand-normal-2k.webp'),rockN=texture('rock-normal-2k.webp');
  const sandR=texture('sand-rough-2k.webp'),rockR=texture('rock-rough-2k.webp');
  const uniforms={
    uLand:{value:texture('ground-patterns.webp')},
    reliefStrength:{value:1},sandN:{value:sandN},rockN:{value:rockN},sandR:{value:sandR},rockR:{value:rockR},
    uGrass:{value:packs.grass.attach(t=>uniforms.uGrass.value=t)},
    uSand:{value:packs.sand.attach(t=>uniforms.uSand.value=t)},
    uRock:{value:packs.rock.attach(t=>uniforms.uRock.value=t)}
  };
  m.onBeforeCompile=(s)=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='attribute vec3 aBlend; attribute vec4 aLand; varying vec4 vLand; varying vec3 vBlend; varying vec2 vGroundUv;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBlend=aBlend;vLand=aLand;vGroundUv=uv;');
    s.fragmentShader=`uniform float reliefStrength; uniform sampler2D uGrass,uSand,uRock,sandN,rockN,sandR,rockR; varying vec3 vBlend; varying vec2 vGroundUv;\n${landShader}`+s.fragmentShader;
    // The R/G/B channels of each data map hold occlusion, roughness and height.
    // Sample only layers present at this pixel. Explicit gradients keep mip levels
    // stable through conditional branches and the small near-field parallax shift.
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      // KTX2 colour maps retain top-down rows. WebP data maps use WebGL's
      // flipped orientation. Match the same texel in both sets of maps.
      vec2 rowOrder=vec2(1.,-1.);
      vec2 uvA=vGroundUv, dx=dFdx(uvA), dy=dFdy(uvA);
      vec3 layer=vec3((1.-vBlend.x)*(1.-vBlend.y),vBlend.x*(1.-vBlend.y),vBlend.y);
      vec3 eyeWorld=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float detail=1.-smoothstep(6.,23.,length(vViewPosition));
      vec2 offset=eyeWorld.xz/max(.44,abs(eyeWorld.y))*detail*reliefStrength;
      vec3 albedo=vec3(0.),dataPBR=vec3(0.),localN=vec3(0.);
      // Implicit derivatives need uniform control flow, so read the pattern here.
      vec3 pattern=landPattern(uvA);
      float far=smoothstep(13.,60.,length(vViewPosition));
      if(layer.x>.001){
        vec3 dataG=textureGrad(roughnessMap,uvA,dx,dy).rgb;
        vec2 st=uvA+offset*(dataG.b-.5)*.010;
        vec2 uvB=vec2(uvA.x*.76-uvA.y*.65,uvA.x*.65+uvA.y*.76)*.53+4.17;
        float patchMix=(.46+.28*sin(uvA.x*.78+uvA.y*.71)*cos(uvA.y*.52))*(1.-detail*.60);
        vec3 grass=mix(textureGrad(uGrass,st*rowOrder,dx*rowOrder,dy*rowOrder).rgb,textureGrad(uGrass,uvB*rowOrder,dx*rowOrder*.53,dy*rowOrder*.53).rgb,patchMix);
        albedo+=layer.x*landColour(grass*vec3(.88,1.14,.68),pattern,uvA,far);
        dataPBR+=layer.x*dataG;
        localN+=layer.x*textureGrad(normalMap,st,dx,dy).xyz;
      }
      if(layer.y>.001){
        vec3 dataS=textureGrad(sandR,uvA*.81,dx*.81,dy*.81).rgb;
        vec2 st=uvA*.81+offset*(dataS.b-.5)*.007;
        albedo+=layer.y*textureGrad(uSand,st*rowOrder,dx*rowOrder*.81,dy*rowOrder*.81).rgb*vec3(1.28,1.06,.80);
        dataPBR+=layer.y*dataS;
        localN+=layer.y*textureGrad(sandN,st,dx*.81,dy*.81).xyz;
      }
      if(layer.z>.001){
        vec3 dataR=textureGrad(rockR,uvA*.65,dx*.65,dy*.65).rgb;
        vec2 st=uvA*.65+offset*(dataR.b-.5)*.019;
        albedo+=layer.z*textureGrad(uRock,st*rowOrder,dx*rowOrder*.65,dy*rowOrder*.65).rgb*vec3(.89,.97,.88);
        dataPBR+=layer.z*dataR;
        localN+=layer.z*textureGrad(rockN,st,dx*.65,dy*.65).xyz;
      }
      // A second fine-scale pass breaks up broad stretches of sand.
      if(layer.y>.01 && detail>.01){
        vec2 st=vec2(uvA.y,-uvA.x)*2.46;
        vec2 du=vec2(dx.y,-dx.x)*2.46,dv=vec2(dy.y,-dy.x)*2.46;
        vec3 grain=textureGrad(sandN,st,du,dv).xyz;
        vec3 pebbles=textureGrad(uSand,st*rowOrder,du*rowOrder,dv*rowOrder).rgb;
        albedo=mix(albedo,pebbles*vec3(1.22,1.06,.83),layer.y*detail*.33);
        localN.xy+=vec2(.5-grain.y,grain.x-.5)*detail*layer.y*.57;
      }
      float cavity=clamp(.46+.62*dataPBR.r+.27*(dataPBR.b-.5),.48,1.12);
      diffuseColor.rgb*=albedo*vBlend.z*mix(1.,cavity,.30+.70*detail);
    `).replace('#include <roughnessmap_fragment>', 'float roughnessFactor=roughness*dataPBR.g;')
      .replace('#include <normal_fragment_maps>',`
        vec3 groundN=localN*2.-1.;
        groundN.xy*=mix(.32,dot(layer,vec3(.72,.89,1.07)),detail);
        normal=normalize(tbn*groundN);
      `);
  };
  // Use one colour lookup per surface in light mode. Share the authored
  // terrain blend and baked contact lighting, including the garden path.
  const lightGround=new T.MeshLambertMaterial({color:'#f9f8e6'});
  lightGround.onBeforeCompile=s=>{
    Object.assign(s.uniforms,uniforms);
    s.vertexShader='attribute vec3 aBlend; attribute vec4 aLand; varying vec4 vLand; varying vec3 vBlend; varying vec2 vGroundUv;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvBlend=aBlend;vLand=aLand;vGroundUv=uv;');
    s.fragmentShader='uniform sampler2D uGrass,uSand,uRock; varying vec3 vBlend; varying vec2 vGroundUv;\n'+landShader+s.fragmentShader;
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
      vec2 uvA=vGroundUv*vec2(1.,-1.);
      float far=smoothstep(13.,60.,length(vViewPosition));
      vec3 a=landColour(texture2D(uGrass,uvA).rgb*vec3(.85,1.14,.69),landPattern(vGroundUv),vGroundUv,far);
      vec3 b=texture2D(uSand,uvA*.81).rgb*vec3(1.26,1.04,.83);
      vec3 c=texture2D(uRock,uvA*.65).rgb*vec3(.88,.9,.95);
      diffuseColor.rgb*=vBlend.z*mix(mix(a,b,vBlend.x),c,vBlend.y);
    `);
  };
  const tiles=new T.Group(),patches=[];scene.add(tiles);
  // Keep the vertex and normal buffers continuous but cull triangles by tile.
  for(let row=0;row<304;row+=38)for(let col=0;col<288;col+=48){
    const part=new T.BufferGeometry(),indices=[];
    for(const [name,value] of Object.entries(g.attributes))part.setAttribute(name,value);
    const bounds=new T.Box3(),pt=new T.Vector3();
    for(let j=row;j<=row+38;j++)for(let i=col;i<=col+48;i++){
      const n=j*289+i;bounds.expandByPoint(pt.fromBufferAttribute(p,n));
      if(j>row&&i>col)indices.push(n-290,n-1,n-289,n-1,n,n-289);
    }
    part.setIndex(indices);part.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    // Retain every point on common edges, including when a neighbouring
    // tile is still in full detail. Use a two-cell stride only in the interior.
    const low=[];
    for(let j=row;j<row+38;j+=2)for(let i=col;i<col+48;i+=2){
      const a=j*289+i,b=a+2,d=a+578,c=d+2;
      if(j===row||j===row+36||i===col||i===col+46){
        const edge=[a];
        if(i===col)edge.push(a+289);
        edge.push(d);if(j===row+36)edge.push(d+1);
        edge.push(c);if(i===col+46)edge.push(b+289);
        edge.push(b);if(j===row)edge.push(a+1);
        for(let k=0;k<edge.length;k++)low.push(a+290,edge[k],edge[(k+1)%edge.length]);
      }else low.push(a,d,b,d,c,b);
    }
    const simple=new T.BufferGeometry();
    for(const [name,value] of Object.entries(g.attributes))simple.setAttribute(name,value);
    simple.setIndex(low);simple.boundingSphere=part.boundingSphere;
    const mesh=model(tiles,part,m,0,0,0,1,1,1,false);mesh.receiveShadow=true;
    patches.push({mesh,part,simple,center:part.boundingSphere.center});
  }
  let sequence=0;
  return {mesh:tiles,update(p,level){
    const r=level==='high'?100:level==='light'?47:67;
    for(const {mesh,part,simple,center} of patches){
      mesh.material=level==='light'?lightGround:m;
      mesh.geometry=(p.x-center.x)**2+(p.z-center.z)**2<r*r?part:simple;
    }
  },strength:uniforms.reliefStrength,high(){
    const seq=++sequence;
    m.normalMap=texture('grass-normal-4k.webp');m.roughnessMap=texture('grass-rough-4k.webp');m.needsUpdate=true;
    packs.loader.loadAsync('./assets/grass-color-4k.ktx2').then(t=>{
      if(seq!==sequence){t.dispose();return;}
      t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;uniforms.uGrass.value=t;
    }).catch(()=>{});
  }, normal(){sequence++;m.normalMap=grassN;m.roughnessMap=grassR;m.needsUpdate=true;packs.grass.task.then(t=>uniforms.uGrass.value=t);}};
}
function foliageGeo(){
  // Crossed meadow tufts are drawn with several hundred tapered blades.
  const positions=[],indices=[],uv=[],normals=[];
  for(let i=0;i<3;i++){
    const a=TAU*i/3,x=Math.cos(a)*.67,z=Math.sin(a)*.67,b=positions.length/3;
    positions.push(-x,0,-z,x,0,z,-x+.045,.78,-z,x+.045,.78,z);
    normals.push(0,1,0,0,1,0,0,1,0,0,1,0);
    indices.push(b,b+1,b+2,b+1,b+3,b+2);
    uv.push(0,0,1,0,0,1,1,1);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));geo.setIndex(indices);return geo;
}
function plants(scene,time,quality){
  const rng=seed(34611),border=seed(45581), tiles=[];
  const grass=new T.MeshLambertMaterial({side:T.DoubleSide,map:texture('meadow.png',true),alphaTest:.46,alphaToCoverage:true});
  const rider={value:new T.Vector2()};
  grass.onBeforeCompile=(s)=>{
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
      normal=normalize(normal*faceDirection);
    `);
    s.uniforms.uWind=time;s.uniforms.rider=rider;
    s.vertexShader='attribute vec2 slopeAt; uniform float uWind; uniform vec2 rider;\n'+s.vertexShader;
    s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      vec3 at=instanceMatrix[3].xyz; float wind=sin(at.x*.59+at.z*.46-uWind*2.7)*.07+sin(at.z*.24-uWind*1.7)*.035;
      float stretch=smoothstep(.35,1.35,distance(rider,at.xz));
      transformed.y*=.19+.81*stretch;
      transformed.y+=dot(slopeAt, (instanceMatrix*vec4(position.x,0.,position.z,0.)).xz)/max(.2,instanceMatrix[1].y);
      transformed.x+=pow(position.y,1.5)*wind; transformed.z+=pow(position.y,1.5)*wind*.8;`);
  };
  const g=foliageGeo();
  for(let zi=-5;zi<=2;zi++) for(let xi=-4;xi<=3;xi++){
    const arr=[];
    if(xi>=-3&&xi<=2)for(let i=0;i<1190;i++){
      const x=xi*32+rng()*32,z=zi*32+rng()*32;
      if(!inside(x,z) || pathDistance(x,z)<1.65+rng()*.78 || height(x,z)<.41) continue;
      if(x>-26&&x<43&&z<-84&&z>-126&&!(x>20&&x<44)) continue;
      const tuft={x,z,r:rng(),s:rng(),a:rng()*TAU,c:rng()};
      if(gardenDistance(x,z)>1.3)arr.push(tuft);
    }
    // Feather the grass well past the navigable boundary. Do not scatter
    // directly on the outer row of the mesh, where height samples would clamp.
    for(let i=0;i<1050;i++){
      const x=xi*32+border()*32,z=zi*32+border()*32;
      const beyond=Math.max(Math.abs(x)-91,-140-z,z-61,Math.hypot(x*.9,z+38)-111);
      if(beyond<0||beyond>=14||z>=75||border()<smooth(1,14,beyond)||height(x,z)<.41)continue;
      if(z<65&&pathDistance(x,z)<1.9)continue;
      const v={x,z,r:border()*.9,s:border(),a:border()*TAU,c:border()};
      // Interleave with existing instances for smooth distance thinning.
      const k=Math.floor(border()*(arr.length+1));
      if(k<arr.length){arr.push(arr[k]);arr[k]=v;}else arr.push(v);
    }
    if(!arr.length) continue;
    const geometry=g.clone(),slopes=new Float32Array(arr.length*2);
    arr.forEach(({x,z},i)=>{
      slopes[2*i]=height(x+.5,z)-height(x-.5,z);
      slopes[2*i+1]=height(x,z+.5)-height(x,z-.5);
    });
    geometry.setAttribute('slopeAt',new T.InstancedBufferAttribute(slopes,2));
    const mesh=new T.InstancedMesh(geometry,grass,arr.length);
    arr.forEach((v,i)=>setInstanced(mesh,i,v.x,height(v.x,v.z)-.12,v.z,.76+v.s*.64,.48+v.r*.75,.99,0,v.a,0,
      plantTint(new T.Color(['#d5e0bb','#edffcc','#bdd6ad','#fff6b8','#d8eabd'][Math.floor(v.c*5)]),v.x,v.z)));
    mesh.receiveShadow=true;scene.add(mesh);mesh.computeBoundingSphere();
    tiles.push({mesh,x:xi*32+16,z:zi*32+16,total:arr.length});
  }
  return {update(x,z){rider.value.set(x,z);const radius=quality.current==='light'?35:quality.current==='high'?85:57;
    for(const t of tiles){
      const d=Math.hypot(x-t.x,z-t.z);
      t.mesh.geometry.setDrawRange(0,quality.current==='light'?12:18);
      t.mesh.visible=d<radius;
      if(t.mesh.visible)t.mesh.count=Math.ceil(t.total*(quality.current==='light'?.68:1)*(1-.79*smooth(25,radius,d)));
    }
  }};
}
function water(scene,time,pano){
  const ring=132, radial=22, verts=[],idx=[];
  for(let j=0;j<=radial;j++){
    const r=j/radial*1.17;
    for(let i=0;i<=ring;i++){
      const a=i/ring*TAU;
      verts.push(LAKE.x+Math.cos(a)*r*LAKE.rx + (j? .28*Math.sin(a*5)*r:0),.36,LAKE.z+Math.sin(a)*r*LAKE.rz);
      if(j&&i){const s=j*(ring+1)+i;idx.push(s,s-1,s-ring-1,s-1,s-ring-2,s-ring-1);}
    }
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(idx);g.computeVertexNormals();
  const wm=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,fog:true,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uTime:time,uQuality:{value:1}}]),
    vertexShader:`varying vec3 vWater;
      #include <fog_pars_vertex>
      void main(){vWater=position;vec4 mvPosition=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader:`
      uniform sampler2D skyMap;uniform float uTime,uQuality;varying vec3 vWater;
      #include <fog_pars_fragment>
      void main(){
       vec2 p=vWater.xz, delta=(p-vec2(-44.,-49.))/vec2(32.,23.);
       float edge=length(delta);
       float a=sin(dot(p,vec2(.52,.92))+uTime*1.9),b=sin(dot(p,vec2(-.73,.45))-uTime*1.23);
       float fine=sin(dot(p,vec2(2.2,1.45))+a+b+uTime*2.);
       vec3 n=normalize(vec3(a*.043+fine*.017*uQuality,1.,b*.044+fine*.014*uQuality));
       vec3 v=normalize(cameraPosition-vWater);
       float fres=pow(1.-clamp(dot(n,v),0.,1.),3.);
       vec3 deep=mix(vec3(.021,.20,.25),vec3(.09,.34,.34),smoothstep(.31,1.1,edge));
       vec3 reflected=mix(vec3(.36,.52,.52),vec3(.58,.65,.54),smoothstep(-.2,.8,sin(p.x*.07+p.y*.20+b*.19)));
       vec3 ray=reflect(-v,n);
       vec2 st=vec2(atan(ray.z,ray.x)*.15915494-.04934,asin(clamp(ray.y,-1.,1.))*.31830989+.5);
       reflected=mix(reflected,texture2D(skyMap,st).rgb,.85*uQuality);
       float gloss=pow(max(dot(normalize(v+normalize(vec3(-.6,.38,-.68))),n),0.),92.);
       float foam=(1.-smoothstep(.009,.034,abs(edge-1.024+a*.009)))*(.23+.17*b);
       vec3 color=mix(deep,reflected,fres*.51)+vec3(.67,.54,.31)*gloss+foam;
       gl_FragColor=vec4(color,clamp(.65+fres*.28+foam,.65,1.));
       #include <fog_fragment>
       #include <tonemapping_fragment>
       #include <colorspace_fragment>
      }`
  });
  wm.uniforms.uTime=time;wm.uniforms.skyMap={value:pano};
  const lake=model(scene,g,wm,0,0,0,1,1,1,false);lake.renderOrder=1;
  const falling=new T.ShaderMaterial({
    side:T.DoubleSide,transparent:true,depthWrite:false,fog:true,
    uniforms:T.UniformsUtils.merge([T.UniformsLib.fog,{uTime:time,alpha:{value:.88}}]),
    vertexShader:`varying vec2 vUv;
    #include <fog_pars_vertex>
    void main(){vUv=uv; vec3 p=position;p.z+=.055*sin(uv.x*13.+uv.y*8.)+.16*pow(1.-uv.y,8.);vec4 mvPosition=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mvPosition;
      #include <fog_vertex>
    }`,
    fragmentShader:`varying vec2 vUv;uniform float uTime,alpha;
    #include <fog_pars_fragment>
    void main(){
      vec2 uv=vUv; float side=smoothstep(.02,.23,min(uv.x,1.-uv.x));
      vec2 flow=vec2(uv.x*40.+sin(uv.y*5.)*2.,uv.y*7.+uTime*3.);
      float stripe=sin(flow.x*3.+uv.y*uv.y*5.)*.18+sin(flow.x*1.82+flow.y*.78)*.11+sin(flow.y*9.+flow.x)*.11;
      vec3 c=mix(vec3(.29,.56,.63),vec3(.91,.97,.90),.60+stripe);
      gl_FragColor=vec4(c,side*alpha*(.74+stripe*.45));
      #include <fog_fragment>
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`
  });
  falling.uniforms.uTime=time;
  const pa=seed(61),mistPositions=new Float32Array(180*3);
  for(let i=0;i<180;i++){
    const a=pa()*TAU,d=Math.sqrt(pa())*5.5;
    mistPositions.set([FALL.x+Math.cos(a)*d,pa()*2.9,FALL.z+2.6+Math.sin(a)*d],i*3);
  }
  const mistG=new T.BufferGeometry();mistG.setAttribute('position',new T.BufferAttribute(mistPositions,3));
  const mistMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    uniforms:{uTime:time},
    vertexShader:`uniform float uTime;void main(){vec3 p=position; p.x+=sin(uTime*.72+p.z)*.59; p.y+=sin(uTime+p.x)*.48;vec4 mv=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*mv;gl_PointSize=clamp(195./max(1.,-mv.z),3.,48.);}`,
    fragmentShader:`void main(){float v=pow(max(0.,1.-length(gl_PointCoord-.5)*2.),2.);gl_FragColor=vec4(.87,.97,.94,v*.23);}`
  });
  const mist=new T.Points(mistG,mistMat);mist.renderOrder=4;scene.add(mist);
  return {wm,falling};
}
function meadowDetails(scene){
  const flowerM=mat('#a6a287',{roughness:.91}), stem=mat('#5e6f38');
  const flowers=[];
  const rng=seed(71130);
  for(let i=0;i<32;i++){
    const a=TAU*i/32,d=1.6+rng()*3.4,x=1.55+Math.cos(a)*d,z=9+Math.sin(a)*d,y=height(x,z);
    const h=.29+rng()*.50, m=flowerM.clone();
    const s=model(scene,new T.CylinderGeometry(.019,.023,h,5),stem,x,y+h*.46,z,1,1,1,false);
    s.rotation.z=(rng()-.5)*.24;
    const b=model(scene,gSphere,m,x,y+h,z,.19,.053,.19, false);
    flowers.push({b,m,c:new T.Color(['#ff6553','#f4bd6d','#f6ecd1','#d294e4'][i%4])});
  }
  const fernMat=mat('#629455',{side:T.DoubleSide});
  const p=[],indices=[];
  for(let f=0;f<7;f++){
    const a=f*TAU/7,dx=Math.cos(a),dz=Math.sin(a);
    for(let j=1;j<=7;j++){
      const t=j/7,y=.16+.55*Math.sin(t*1.78),d=.93*t;
      for(const s of [-1,1]){
        const b=p.length/3,wide=s*(1-t)*.25;
        p.push(dx*d,y,dz*d,dx*(d+.15)-dz*wide,y+.12,dz*(d+.15)+dx*wide,
          dx*(d+.135),y+.015,dz*(d+.135));indices.push(b,b+1,b+2);
      }
    }
  }
  const fernG=new T.BufferGeometry();fernG.setAttribute('position',new T.Float32BufferAttribute(p,3));fernG.setIndex(indices);fernG.computeVertexNormals();
  const fern=new T.InstancedMesh(fernG,fernMat,290);
  let num=0;
  for(let i=0;i<390 && num<290;i++){
    const x=22+rng()*54,z=-67+rng()*60;
    if(pathDistance(x,z)<2 || distance(x,z,OAK)<2.5)continue;
    const s=.45+rng()*.92;setInstanced(fern,num++,x,height(x,z),z,s,s,s,0,rng()*TAU,0);
  }
  fern.count=num;scene.add(fern);
  return flowers;
}
function magicBridge(scene){
  const group=new T.Group();group.visible=false;scene.add(group);
  const g=(i)=>{
    const p=[],indices=[];
    const d=RAINBOW_WIDTH/7;
    for(let j=0;j<=110;j++){
      const t=j/110,q=rainbowPoint(t),{nx,nz}=q,w=i*d-RAINBOW_WIDTH*.5;
      p.push(q.x+w*nx,q.y,q.z+w*nz,q.x+(w+d)*nx,q.y,q.z+(w+d)*nz);
      if(j){const k=j*2;indices.push(k-2,k-1,k,k,k-1,k+1);}
    }
    const o=new T.BufferGeometry();o.setAttribute('position',new T.Float32BufferAttribute(p,3));o.setIndex(indices);o.computeVertexNormals();return o;
  };
  for(let i=0;i<7;i++){
    const m=mat(palette[i],{emissive:palette[i],emissiveIntensity:.34,roughness:.46,side:T.DoubleSide});
    model(group,g(i),m,0,0,0,1,1,1,false);
  }
  for(const s of [-1,1]){
    const points=[];
    for(let j=0;j<=40;j++){
      const q=rainbowPoint(j/40),{nx,nz}=q;
      points.push(V(q.x+nx*s*3.13,q.y+.12,q.z+nz*s*3.13));
    }
    const m=new T.MeshBasicMaterial({color:'#fff4c4'});
    model(group,new T.TubeGeometry(new T.CatmullRomCurve3(points),80,.075,6,false),m,0,0,0,1,1,1,false);
  }
  return group;
}
function butterflies(scene){
  const rng=seed(78), fliers=[], groups=[[5,14],[18,10],[-18,4],[33,-16],[65,-17],[-72,-14],[40,-79],[-1,-108]];
  const cols=['#ffe289','#ffc278','#df9cee','#a9e3fa'];
  const geometry=new T.ShapeGeometry(new T.Shape().moveTo(0,0).bezierCurveTo(.12,.22,.35,.30,.31,.05).bezierCurveTo(.38,-.16,.09,-.22,0,0));
  for(let i=0;i<32;i++){
    const [x,z]=groups[i%groups.length],m=new T.MeshBasicMaterial({color:cols[i%4],side:T.DoubleSide});
    const o=new T.Group();scene.add(o);o.rotation.x=-.8;
    const w=model(o,geometry,m,0,0,0,1,1,1,false),v=model(o,geometry,m,0,0,0,-1,1,1,false);
    fliers.push({o,w,v,x:x+(rng()-.5)*9,z:z+(rng()-.5)*9,p:rng()*TAU});
  }
  return (t,x,z)=>{
    for(const f of fliers){
      f.o.visible=distance(x,z,f)<49;
      if(!f.o.visible)continue;
      const a=t*.99+f.p,r=1.35+.4*Math.sin(a*.41);
      f.o.position.set(f.x+Math.cos(a)*r,height(f.x,f.z)+.75+Math.sin(a*1.7)*.44,f.z+Math.sin(a)*r);
      f.o.rotation.y=-a;
      const flap=Math.sin(t*18+f.p)*.95;f.w.rotation.y=flap;f.v.rotation.y=-flap;
    }
  };
}

export function makeWorld(scene,renderer,quality){
  const time={value:0},obstacles=collisions();
  const packs=texturePack(renderer);
  const {dome,pano}=sky(scene),illumination=scene.environment;
  const ground=terrain(scene,packs,obstacles);
  const waterMat=water(scene,time,pano);
  const grass=plants(scene,time,quality);
  const forest=scenery(scene,packs,texture,waterMat,quality,time);
  const flowers=meadowDetails(scene);
  const {jets,cluster}=forest;
  // A soft contact shadow is also visible on devices without shadow maps.
  const contactMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{shade:{value:.33}},
    vertexShader:`varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform float shade;varying vec2 at;void main(){float a=1.-smoothstep(.05,.5,length(at-.5));gl_FragColor=vec4(.04,.065,.038,a*a*shade);}`});
  const contact=new T.Mesh(new T.PlaneGeometry(2.7,4.7).rotateX(-Math.PI/2),contactMat);
  contact.rotation.order='YXZ';scene.add(contact);
  const footMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`varying vec2 at;varying float strength;void main(){
      at=uv;strength=instanceMatrix[1].y;
      gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 at;varying float strength;void main(){
      vec2 d=at-.5;gl_FragColor=vec4(.027,.037,.021,strength*exp(-dot(d,d)*19.));
    }`});
  const footShade=new T.InstancedMesh(new T.PlaneGeometry(.76,.88).rotateX(-Math.PI/2),footMat,4);
  footShade.frustumCulled=false;footShade.count=0;scene.add(footShade);
  const finalBridge=magicBridge(scene);
  const fly=butterflies(scene);
  const glimmer=new T.MeshBasicMaterial({color:'#ffeb9c'});
  const dot=new T.SphereGeometry(.055,6,4);
  const swarm=new T.InstancedMesh(dot,glimmer,31);
  swarm.frustumCulled=false;scene.add(swarm);
  function tick(t,player,camera){
    time.value=t;dome.position.copy(camera.position);
    contact.position.set(player.x,player.y+.057,player.z);
    const sx=(height(player.x+.5,player.z)-height(player.x-.5,player.z));
    const sz=(height(player.x,player.z+.5)-height(player.x,player.z-.5));
    contact.quaternion.setFromUnitVectors(V(0,1,0),V(-sx,1,-sz).normalize());contact.rotateY(player.yaw);
    contact.visible=!player.deck&&!player.air;contactMat.uniforms.shade.value=.42/(1+player.jump);
    footShade.count=0;
    for(const {point:v,floor} of player.feet||[]){
      const amount=.66*(1-smooth(.015,.52,v.y-floor));
      if(amount<.01||player.deck)continue;
      const dx=height(v.x+.5,v.z)-height(v.x-.5,v.z),dz=height(v.x,v.z+.5)-height(v.x,v.z-.5);
      temp.quaternion.setFromUnitVectors(V(0,1,0),V(-dx,1,-dz).normalize());
      temp.position.set(v.x,floor+.038,v.z);temp.scale.set(1,amount,1);temp.updateMatrix();
      footShade.setMatrixAt(footShade.count++,temp.matrix);
    }
    footShade.instanceMatrix.needsUpdate=true;
    ground.update(player,quality.current);grass.update(player.x,player.z);forest.tick(t,player,camera);
    fly(t,player.x,player.z);
    const near=distance(player.x,player.z,OAK)<37;
    swarm.visible=near;
    if(near){
      const base=height(OAK.x,OAK.z);
      for(let i=0;i<swarm.count;i++){
        const a=i*2.3+t*(.24+i%3*.045),d=3+i%11*.56,r=.7+Math.sin(t*2.1+i)*.37;
        setInstanced(swarm,i,OAK.x+Math.cos(a)*d,base+1.2+Math.sin(a*2.1)*.92,OAK.z+Math.sin(a)*d,r,r,r,0,0,0);
      }
      swarm.instanceMatrix.needsUpdate=true;
    }
  }
  const ridingObstacles=obstacles.filter(o=>o.kind!=='hedge');
  return {dome,obstacles,ridingObstacles,tick,ready:Promise.all([...packs.tracks,forest.ready]),flowers,jets,cluster,finalBridge,lanterns:forest.lanterns,
    setQuality(value){
      for(const pack of [packs.grass,packs.rock,packs.bark,packs.sand])pack.task.then(tex=>{
        const q=value==='light'?1:4;
        if(tex.anisotropy!==q){tex.anisotropy=q;tex.needsUpdate=true;}
      });
      scene.environment=value==='light'?null:illumination;
      ground.strength.value=value==='light'?0:value==='high'?1.25:1;
      if(value!=='high')ground.normal();else ground.high();
      forest.setQuality(value);waterMat.wm.uniforms.uQuality.value=value==='light'?0:1;
    }};
}
