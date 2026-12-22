import {surface,finish} from './surfaces.js';
import {fitGatePosts} from './garden.js';
import {canopy} from './branches.js';
import * as T from 'three';
import {height, OAK, FOUNTAIN, distance} from './valley.js';

// All static meshes are evaluated in Blender. Recover positions from each
// batch's local bounding box, and reuse the crown meshes across the forest.
async function unpack(){
  const response=await fetch('./assets/valley.bin');
  if(!response.ok)throw new Error('Dolina '+response.status);
  const buffer=await new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const length=new DataView(buffer).getUint32(0,true);
  const meta=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,4,length)));
  let off=length+4;
  const geometry=new Map();
  for(const [name,count,nIndices,min,span] of meta.chunks){
    const q=new Uint16Array(buffer,off,count*3);off+=q.byteLength;
    const c=new Uint8Array(buffer,off,count*3);off=(off+c.byteLength+3)&~3;
    const ix=count<65536?new Uint16Array(buffer,off,nIndices):new Uint32Array(buffer,off,nIndices);
    off=(off+ix.byteLength+3)&~3;
    const p=new Float32Array(count*3),rgb=new Float32Array(count*3);
    for(let i=0;i<q.length;i++){
      p[i]=min[i%3]+span[i%3]*q[i]/65535;
      rgb[i]=(c[i]/255)**2;
    }
    if(name==='gardenGates')fitGatePosts(p);
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.BufferAttribute(p,3));
    g.setAttribute('color',new T.BufferAttribute(rgb,3));
    g.setIndex(new T.BufferAttribute(ix,1));
    g.computeVertexNormals();g.computeBoundingSphere();
    geometry.set(name,g);
  }
  if(off!==buffer.byteLength)throw new Error('Niekompletny teren');
  return {geometry,crowns:meta.crowns};
}

// Small, dense decorations were exported in valley-wide batches. Partition
// their indices once, sharing all vertex data and the baked normals.
function sections(geo,span){
  if(!span)return [geo];
  const cells=new Map(),{position}=geo.attributes,idx=geo.index.array;
  for(let i=0;i<idx.length;i+=3){
    const j=idx[i],key=256*Math.floor(position.getX(j)/span)+Math.floor(position.getZ(j)/span);
    if(!cells.has(key))cells.set(key,[]);
    cells.get(key).push(j,idx[i+1],idx[i+2]);
  }
  return [...cells.values()].map(indices=>{
    const g=new T.BufferGeometry(),bounds=new T.Box3(),point=new T.Vector3();
    for(const [k,v] of Object.entries(geo.attributes))g.setAttribute(k,v);
    for(const i of indices)bounds.expandByPoint(point.fromBufferAttribute(position,i));
    g.setIndex(indices);g.boundingSphere=bounds.getBoundingSphere(new T.Sphere());
    return g;
  });
}

function projectUV(g,tile,falls){
  const pos=g.attributes.position,col=g.attributes.color,n=g.attributes.normal;
  const uv=new T.BufferAttribute(new Float32Array(pos.count*2),2);
  for(let i=0;i<pos.count;i++){
    if(falls){uv.setXY(i,Math.sqrt(col.getX(i)),Math.sqrt(col.getY(i)));continue;}
    const x=pos.getX(i),y=pos.getY(i),z=pos.getZ(i);
    const nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
    if(ny>nx && ny>nz)uv.setXY(i,x/tile,z/tile);
    else uv.setXY(i,(nx>nz?z:x)/tile,y/tile);
  }
  g.setAttribute('uv',uv);
}

// Project masonry, bark and rock onto all three planes. The blend at a
// corner is determined by the surface normal rather than by a UV seam.
function mineral(m,tile,relief,moss=false,ktx=true){
  m.customProgramCacheKey=()=>('projected'+tile+moss);
  m.onBeforeCompile=s=>{
    s.uniforms.reliefStrength=relief;
    s.vertexShader='varying vec3 worldP,worldN;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      worldP=position;worldN=normal;
    `);
    // Reorient each texture's slopes into world space before blending.
    // The colour, occlusion, height and detail normals share the same projection.
    s.fragmentShader='varying vec3 worldP,worldN; uniform float reliefStrength;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 rowOrder=vec2(1.,${ktx?'-1.':'1.'});
      vec3 pn=worldP/${tile.toFixed(2)}, dpX=dFdx(pn),dpY=dFdy(pn);
      vec3 solidN=normalize(worldN);
      vec3 weights=pow(abs(solidN),vec3(7.));
      weights/=max(dot(weights,vec3(1.)),.0001);
      vec3 toward=cameraPosition-worldP;
      float detail=1.-smoothstep(6.,25.,length(toward));
      toward=normalize(toward);
      vec3 parallax=toward*(detail*reliefStrength*.016/max(.47,abs(dot(solidN,toward))));
      vec3 photo=vec3(0.),dataPBR=vec3(0.),slope=vec3(0.);
      ${['zy','xz','xy'].map((uv,i)=>{
        const axis='xyz'[i];
        return `if(weights.${axis}>.001){
          vec3 packedData=textureGrad(roughnessMap,pn.${uv},dpX.${uv},dpY.${uv}).rgb;
          vec2 st=pn.${uv}+parallax.${uv}*(packedData.b-.5);
          dataPBR+=weights.${axis}*packedData;
          photo+=weights.${axis}*textureGrad(map,st*rowOrder,dpX.${uv}*rowOrder,dpY.${uv}*rowOrder).rgb;
          slope.${uv}+=weights.${axis}*(textureGrad(normalMap,st,dpX.${uv},dpY.${uv}).rg*2.-1.);
        }`;
      }).join('\n')}
      ${moss?`
        float amount=smoothstep(.48,.98,worldN.y+.18*sin(worldP.x*1.5+worldP.z*.7));
        photo=mix(photo*vec3(.47,.63,.74),photo*vec3(.22,.47,.18),amount);
      `:''}
      float cavities=clamp(.33+.77*dataPBR.r+.25*(dataPBR.b-.5),.35,1.18);
      diffuseColor.rgb*=photo*mix(1.,cavities,.55+.45*detail);
    `).replace('#include <roughnessmap_fragment>','float roughnessFactor=roughness*dataPBR.g;')
      .replace('#include <normal_fragment_maps>',`
        slope-=solidN*dot(slope,solidN);
        normal=normalize(mat3(viewMatrix)*(solidN+slope*mix(.49,1.04,detail)))*faceDirection;
      `);
  };
}
export function scenery(scene,packs,tex,water,quality,clock){
  const focus={value:new T.Vector3()};
  function sightline(shader){
    shader.uniforms.uFocus=focus;
    shader.fragmentShader='uniform vec3 uFocus;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
      // Clear only the obstructing portion of a tree, not the entire crown.
      if(vViewPosition.z<11.){
        vec3 riderView=-(viewMatrix*vec4(uFocus,1.)).xyz;
        float along=vViewPosition.z/max(riderView.z,.1);
        if(along<.85){
          vec2 offset=vViewPosition.xy-along*riderView.xy;
          float d=length(offset*vec2(1.,.58));
          float edge=mix(.66,1.53,along);
          if(d<edge+.30){
            float threshold=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))));
            if(d<edge+.30*threshold)discard;
          }
        }
      }`);
  }
  const leafMat=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.89});
  leafMat.onBeforeCompile=s=>{
    sightline(s);s.uniforms.clock=clock;
    s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        transformed.x+=.006*position.y*sin(clock*1.6+instanceMatrix[3].x+position.z*11.);
      #else
        transformed.x+=.053*sin(clock*1.55+position.z*.97+position.y);
      #endif`);
  };
  const assets=[],lanterns=[],jets=[],cluster=[],forest=[];
  const base=(config={})=>new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.81,vertexColors:true,...config});
  const pbr=(name,albedo)=>{
    const m=base({map:packs[albedo].attach(t=>{m.map=t;m.needsUpdate=true;}),
      normalMap:tex(name+'-normal-2k.webp'),roughnessMap:tex(name+'-rough-2k.webp'),normalScale:new T.Vector2(.66,.66)});
    return m;
  };
  // The clipped shrub surface uses world-space texture coordinates. Leaf
  // silhouettes and roses are separate Blender batches for distance culling.
  const foliage=tex('boxwood.webp',true);
  const hedge=base({map:foliage,roughness:.75});
  hedge.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 gardenPoint;\n'+s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      gardenPoint=position;
    `);
    s.fragmentShader='varying vec3 gardenPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec2 shrubUV=vec2(gardenPoint.x+.63*gardenPoint.y,gardenPoint.z+.87*gardenPoint.y);
      vec3 leaf=texture2D(map,shrubUV*.60).rgb;
      vec3 clusters=texture2D(map,shrubUV.yx*.22+.37).rgb;
      float sunlit=smoothstep(.04,.39,leaf.g);
      float leafHeight=dot(leaf,vec3(.33,.56,.11));
      vec3 hue=mix(vec3(.67,.89,.86),vec3(1.09,1.14,.86),sunlit);
      leaf*=hue;
      float shade=clamp(sqrt(diffuseColor.g)*1.48+.38,.54,1.35);
      diffuseColor.rgb=(leaf*1.09+clusters*.37)*shade*vec3(.84,1.06,.91)+vec3(.009,.027,.009);
    `).replace('#include <normal_fragment_maps>',`
      // The visible leaf pattern also drives relief, avoiding UV seams on corners.
      vec3 along=dFdx(-vViewPosition),down=dFdy(-vViewPosition);
      vec3 r1=cross(down,normal),r2=cross(normal,along);
      float det=dot(along,r1);
      vec3 slope=r1*dFdx(leafHeight)+r2*dFdy(leafHeight);
      float nearLeaf=1.-smoothstep(8.,23.,length(vViewPosition));
      normal=normalize(normal-.036*nearLeaf*sign(det)*slope/max(.000001,abs(det)));
    `);
  };
  const stone=pbr('rock','rock'),bark=pbr('bark','bark');
  const standard=base(),roof=base({roughness:.48,metalness:.18});
  const carvedStone=base({roughness:.72}),basin=base({roughness:.32,metalness:.08});
  finish(carvedStone,'stone',.60,.52,.06);
  finish(basin,'gem',.7,.32,.08);
  const wall=base({map:tex('wall-Diffuse.webp',true),normalMap:tex('wall-nor_gl.webp'),normalScale:new T.Vector2(.55,.55),roughnessMap:tex('wall-Rough.webp')});
  const relief={value:1};
  mineral(stone,3.8,relief,true);mineral(wall,4.7,relief,false,false);mineral(bark,2.4,relief);
  const compileBark=bark.onBeforeCompile;
  bark.onBeforeCompile=s=>{compileBark(s);sightline(s);};
  const barkN=bark.normalMap,barkR=bark.roughnessMap;
  const temp=new T.Object3D();
  const simpleWood=base({normalMap:barkN,normalScale:new T.Vector2(.19,.27)});
  const timber=base({map:surface('oak'),normalMap:barkN,normalScale:new T.Vector2(.29,.29)});
  timber.onBeforeCompile=s=>{
    s.vertexShader='varying vec3 wallPoint;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
      #ifdef USE_INSTANCING
        wallPoint=(instanceMatrix*vec4(position,1.)).xyz;
      #else
        wallPoint=position;
      #endif
    `);
    s.fragmentShader='varying vec3 wallPoint;\n'+s.fragmentShader.replace('#include <map_fragment>',`
      vec3 barkColour=texture2D(map,vMapUv*vec2(1.7,.57)).rgb;
      float lightness=dot(barkColour,vec3(.3,.55,.15))*.48;
      float t=wallPoint.x+wallPoint.z;
      float seam=smoothstep(.00,.014,abs(fract(t/.245)-.5));
      float stripe=sin(floor(t/.245+.5)*32.49);
      float stain=clamp(.65+.09*(wallPoint.y-4.)+lightness,.62,1.);
      diffuseColor.rgb*=clamp(.55+lightness*3.1,.42,1.42)*(.71+.29*seam)*stain*(.95+.13*stripe);
    `);
  };
  // Timber lining on the inside faces of the Blender stable. Reuse one
  // instanced box so the planks and cross-braces take a single draw.
  const lining=[];
  const baseY=height(-20.8,-102.2)-.15;
  function slat(x,y,z,w,h,d,angle,colour,rotate=0){
    temp.position.set(-20.8+x,baseY+y,-102.2+z);
    temp.rotation.set(0,rotate,angle,'YXZ');temp.scale.set(w,h,d);temp.updateMatrix();
    lining.push([temp.matrix.clone(),new T.Color(colour)]);
  }
  for(const [x,z,width,angle] of [[0,-2.83,10,0],[-5,0,5.63,Math.PI/2],[5,0,5.63,-Math.PI/2]]){
    const beam=(u,y,v,w,h,d,c,a=0)=>slat(x+u*Math.cos(angle)+v*Math.sin(angle),y,
      z-u*Math.sin(angle)+v*Math.cos(angle),w,h,d,a,c,angle);
    const count=Math.floor(width/.26),step=width/count;
    for(let i=0;i<count;i++){
      const colour=['#774a2c','#a67340','#87552c','#8c633d','#a76e3a'][(i*3+Math.floor(i/4))%5];
      beam((i+.5)*step-width*.5,.68,.045,step-.012,1.52,.083,colour);
    }
    const bays=width>8?4:2;
    for(let i=0;i<=bays;i++)beam(width*(i/bays-.5),1.90,.091,.156,3.98,.16,'#563522');
    for(const y of [.23,1.41,3.63])beam(0,y,.155,width,.16,.13,'#674127');
    for(let i=0;i<bays;i++)for(const sign of [-1,1]){
      const mid=width*((i+.5)/bays-.5);
      beam(mid+.83*sign,1.87,.09,.092,1.19,.13,'#674127');
      if(sign===1){
        beam(mid,2.50,.105,1.78,.13,.13,'#674127');
        beam(mid,1.95,.046,1.60,1.04,.037,'#2e2925');
        for(let k=-3;k<=3;k++)beam(mid+k*.205,1.96,.086,.038,1,.045,'#777465');
      }
      beam(width*(i/bays-.5)+width/bays*(sign<0?.145:.855),3.24,.08,1.07,.145,.16,'#5e3b22',-sign*.76);
    }
  }
  for(let i=-1;i<=1;i++)slat(0,3.85,i*2.52,10.18,.19,.16,0,'#55321c');
  const box=new T.BoxGeometry();
  box.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(box.attributes.position.count*3).fill(1),3));
  const boards=new T.InstancedMesh(box,timber,lining.length);
  lining.forEach(([matrix,colour],i)=>{boards.setMatrixAt(i,matrix);boards.setColorAt(i,colour);});
  boards.castShadow=boards.receiveShadow=true;boards.computeBoundingSphere();scene.add(boards);
  const bright=base({roughness:.23,metalness:.13,emissive:'#ab9ce6',emissiveIntensity:.13,flatShading:true});
  finish(bright,'gem',.7,.66,.05);
  for(const [index,m] of [bright,stone].entries()){
    const compile=m.onBeforeCompile;
    m.onBeforeCompile=s=>{compile(s);sightline(s)};
    m.customProgramCacheKey=()=> 'clearRider'+index;
  }
  function foliageMaterial(file){
    const m=new T.MeshLambertMaterial({side:T.DoubleSide,map:tex(file,true),vertexColors:true,
      alphaTest:.29,alphaToCoverage:true});
    m.onBeforeCompile=s=>{
      sightline(s);
      s.uniforms.clock=clock;
      s.vertexShader='uniform float clock;\n'+s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
        vec3 anchor=instanceMatrix[3].xyz;
        float breeze=.006*sin(clock*1.3+anchor.x*.84+anchor.z*.28+position.y*4.);
        transformed.x+=uv.y*breeze*max(.3,position.y);
        transformed.y+=uv.y*.004*sin(clock*2.+anchor.z+position.x*27.);
      `);
      s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal*=faceDirection;
      `).replace('#include <color_fragment>',`#include <color_fragment>
        // Keep low branches clear of the rider at the camera side of a trunk.
        vec3 delta=(vec4(vViewPosition,0.)*viewMatrix).xyz;
        vec3 local=cameraPosition-delta-uFocus;
        if(dot(local.xz,local.xz)<5.4&&abs(local.y)<2.05)discard;
      `);
    };
    return m;
  }
  const pineMat=foliageMaterial('spruce.webp'),oakMat=foliageMaterial('broadleaf.webp');
  function vegetation(name,placements){
    const m=name.includes('Iglak')?pineMat:oakMat;
    const near=new T.InstancedMesh(canopy(name,false),m,placements.length);
    const full=canopy(name,true),simple=canopy(name,true,true);
    const far=new T.InstancedMesh(full,m,placements.length);
    for(const obj of [near,far]){obj.frustumCulled=false;scene.add(obj);}
    near.castShadow=near.receiveShadow=true;
    near.instanceMatrix.setUsage(T.DynamicDrawUsage);
    far.instanceMatrix.setUsage(T.DynamicDrawUsage);
    // Only the leading part of the near instances can project a shadow
    // into the sun's orthographic volume. The visible draw uses all of them.
    near.onBeforeShadow=()=>{near.savedCount=near.count;near.count=near.casters;};
    near.onAfterShadow=()=>{near.count=near.savedCount;};
    for(const g of [near.geometry,full,simple])g.computeBoundingSphere();
    quality.sunCache?.register(near,placements);
    forest.push({near,far,placements,full,simple});
  }
  const ready=unpack().then(({geometry,crowns})=>{
    // Continue the forest behind the southern track using the same Blender
    // trees. All added trunks are beyond the playable area.
    const types=Object.keys(crowns).filter(key=>key.includes('Iglak'));
    const border=[];
    for(let i=0;i<45&&types.length;i++){
      const x=(i-22)*4.27+1.6*Math.sin(i*12.7),z=69+4*Math.cos(i*3.48);
      const size=5.1+2.7*(1+Math.sin(7.23*i)),y=height(x,z)-.35;
      crowns[types[i%types.length]].push([x,y,z,size,i*.92]);
      border.push([x,y,z,size]);
    }
    const stems=new T.InstancedMesh(new T.CylinderGeometry(.098,.25,1,7),
      new T.MeshLambertMaterial({color:'#664d3c'}),border.length);
    border.forEach(([x,y,z,size],i)=>{
      temp.position.set(x,y+size*.22,z);temp.scale.set(1,size*.5,1);
      temp.updateMatrix();stems.setMatrixAt(i,temp.matrix);
    });
    stems.computeBoundingSphere();scene.add(stems);
    for(const [name,geo] of geometry){
      if(crowns[name]){vegetation(name,crowns[name]);geo.dispose();continue;}
      let material=standard,range=Infinity;
      if(name==='stone'){projectUV(geo,4.6);material=wall;}
      if(name==='leaves')material=leafMat;
      if(name==='hedge'){
        projectUV(geo,1.67);material=hedge;
      }
      if(name==='hedgeLeaves'||name==='hedgeRoses')range=47;
      if(name==='greatOak'||name==='trunks'){projectUV(geo,2.4);material=bark;}
      if(name==='rock'||name==='cave'){projectUV(geo,4.1);material=stone;}
      if(name==='boards'||name==='stable'){projectUV(geo,2.1);material=timber;}
      if(name==='straw'){projectUV(geo,1.7);material=simpleWood;}
      if(name==='roof')material=roof;
      if(name==='ridges'){geo.dispose();continue;}
      if(name==='falls'){projectUV(geo,1,true);material=water.falling;}
      if(name==='mistbow')material=new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,transparent:true,opacity:.66,depthWrite:false});
      if(name==='foam')material=base({transparent:true,opacity:.72,roughness:.39});
      if(name==='gardenGates'){projectUV(geo,2.6);material=carvedStone;}
      if(name==='fountain'){projectUV(geo,1.75);material=basin;}
      if(name==='crystals'){projectUV(geo,1.8);material=bright;cluster.push(material);}
      if(name==='pool')material=base({color:'#69ebf5',metalness:.17,roughness:.12,emissive:'#378eae',emissiveIntensity:.31});
      if(name.startsWith('lamp')){
        material=base({roughness:.31,emissive:'#ffa83c',emissiveIntensity:.3});
        lanterns[Number(name.at(-1))]=material;
      }
      if(name.startsWith('jet')){
        material=new T.MeshBasicMaterial({color:'#b8e4ed',transparent:true,opacity:.3,depthWrite:false});
        jets[Number(name.at(-1))-1]=material;
      }
      if(name.startsWith('flowers')){material=leafMat;range=55;}
      if(['details','tiles','straw'].includes(name))range=75;
      const flowers=name.startsWith('flowers');
      // Keep distant masonry, foliage and wood outside each camera's
      // frustum (including the independent directional shadow camera).
      const span=flowers?12:name==='straw'?16:
        ({leaves:32,trunks:52,roof:32,rock:48,hedge:15,hedgeLeaves:15})[name]||0;
      for(const section of sections(geo,span)){
        if(name==='leaves'||flowers)section.boundingSphere.radius+=.06;
        const mesh=new T.Mesh(section,material);mesh.name=name;
        if(name==='falls'||name==='mistbow')mesh.renderOrder=name==='falls'?3:5;
        mesh.castShadow=!material.transparent&&name!=='hedgeLeaves'&&name!=='hedgeRoses'&&!flowers&&name!=='tiles';
        mesh.receiveShadow=name!=='ridges';
        const lightRange=flowers?18:name==='straw'?36:range*.74;
        scene.add(mesh);
        if(mesh.castShadow&&range===Infinity)quality.sunCache?.building(mesh);
        assets.push({mesh,range,lightRange,s:flowers||name==='straw'?section.boundingSphere:geo.boundingSphere});
      }
    }
    // A light curtain over the cave mouth to the west of the main cascade.
    const veil=new T.Mesh(new T.PlaneGeometry(4.5,5.75,8,16),water.falling.clone());
    veil.position.set(-63.2,3.10,-67.75);veil.material.uniforms.uTime=clock;
    veil.material.uniforms.alpha.value=.43;veil.renderOrder=3;scene.add(veil);
  });
  let lx=Infinity,lz=Infinity,lastMode='',qualityToken=0;
  const view=new T.Frustum(),vp=new T.Matrix4(),sphere=new T.Sphere();
  const lightX=new T.Vector3(-22,0,-48).normalize();
  const lightY=new T.Vector3(48,34,-22).normalize().cross(lightX);
  function tick(t,p,camera){
    focus.value.set(p.x,p.y+p.jump+1.93,p.z);
    if(cluster.length)bright.emissiveIntensity=.08+.055*(1+Math.sin(2*t));
    if((p.x-lx)**2+(p.z-lz)**2<1 && lastMode===quality.current && camera.aspect===tick.aspect &&
       Math.abs(camera.quaternion.dot(tick.rotation||new T.Quaternion()))>.999)return;
    tick.aspect=camera.aspect;tick.rotation=camera.quaternion.clone();

    lx=p.x;lz=p.z;lastMode=quality.current;
    const radius=lastMode==='light'?23:lastMode==='high'?77:48;
    // Cull tree instances before submitting a whole forest. Keep shadow casters
    // near the rider and allow a margin for the camera's follow motion.
    const facing=camera.getWorldDirection(new T.Vector3());
    const invXZ=1/Math.max(.01,Math.hypot(facing.x,facing.z));
    const fx=facing.x*invXZ,fz=facing.z*invXZ;
    const spread=Math.tan(camera.fov*Math.PI/360)*camera.aspect+.28;

    for(const {mesh,range,lightRange,s} of assets){
      mesh.visible=Math.hypot(s.center.x-lx,s.center.z-lz)<s.radius+(lastMode==='light'?lightRange:range);
    }
    camera.updateMatrixWorld();
    view.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    for(const {near,far,placements,full,simple} of forest){
      far.geometry=lastMode==='light'?simple:full;
      near.count=far.count=near.casters=0;
      const active=[];
      for(const [x,y,z,scale,rot] of placements){
        const d=(x-lx)**2+(z-lz)**2;
        const dx=x-camera.position.x,dz=z-camera.position.z,depth=dx*fx+dz*fz;
        const margin=scale*.88+5;
        if(d>47000||(d>(lastMode==='light'?160:900)&&(depth < -margin || Math.abs(dz*fx-dx*fz)>Math.max(depth,0)*spread+margin)))continue;
        const obj=d<radius*radius?near:far;
        const bounds=obj.geometry.boundingSphere;
        sphere.center.set(x,y+bounds.center.y*scale,z);
        sphere.radius=(bounds.radius+Math.hypot(bounds.center.x,bounds.center.z)+.018)*scale;
        // A margin covers the camera motion and the sun between updates.
        const margin2=26+sphere.radius;
        const ry=sphere.center.y-p.y;
        const cast=obj===near&&lastMode!=='light'&&
          Math.abs(lightX.x*(x-lx)+lightX.z*(z-lz))<margin2&&
          Math.abs(lightY.x*(x-lx)+lightY.y*ry+lightY.z*(z-lz))<margin2;
        sphere.radius+=3.8+Math.sqrt(d)*.11;
        if(!cast&&!view.intersectsSphere(sphere))continue;
        active.push({obj,x,y,z,rot,scale,cast,d});
      }
      active.sort((a,b)=>b.cast-a.cast||a.d-b.d);
      for(const {obj,x,y,z,rot,scale,cast} of active){
        if(cast)near.casters++;
        temp.position.set(x,y,z);temp.rotation.set(0,rot,0);temp.scale.setScalar(scale);temp.updateMatrix();
        obj.setMatrixAt(obj.count++,temp.matrix);
      }
      near.instanceMatrix.needsUpdate=far.instanceMatrix.needsUpdate=true;
    }
  }
  return {ready,tick,lanterns,jets,cluster,setQuality(mode){
    relief.value=mode==='light'?0:mode==='high'?1.25:1;
    const seq=++qualityToken;
    if(mode==='high'){
      bark.normalMap=tex('bark-normal-4k.webp');bark.roughnessMap=tex('bark-rough-4k.webp');
      packs.loader.loadAsync('./assets/bark-color-4k.ktx2').then(t=>{
        if(seq!==qualityToken){t.dispose();return;}
        t.wrapS=t.wrapT=T.RepeatWrapping;t.colorSpace=T.SRGBColorSpace;t.anisotropy=6;t.needsUpdate=true;bark.map=t;
      }).catch(()=>{});
    }else{
      bark.normalMap=barkN;bark.roughnessMap=barkR;
      packs.bark.task.then(t=>{if(seq===qualityToken)bark.map=t;});
    }
  }};
}
