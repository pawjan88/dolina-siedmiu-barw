import * as T from 'three';

// These models were bound in Blender. Most primitives have exactly one
// influence per vertex, even though different vertices use different bones.
// Preserve the general skin shader for blends, e.g. the fairy's bodice.
function rigidShader(material,skeleton){
  const size=skeleton.bones.length;
  const before=material.onBeforeCompile,prior=material.customProgramCacheKey();
  material.customProgramCacheKey=()=>prior+'/one-influence-'+size;
  material.onBeforeCompile=function(shader,renderer){
    before.call(this,shader,renderer);
    shader.uniforms.uJoints={value:skeleton.boneMatrices.subarray(0,size*16)};
    shader.vertexShader=shader.vertexShader
      .replace('#include <skinning_pars_vertex>',`
        uniform mat4 bindMatrix,bindMatrixInverse;
        uniform mat4 uJoints[${size}];
      `)
      .replace('#include <skinbase_vertex>','mat4 boneMatX=uJoints[int(skinIndex.x)];')
      .replace('#include <skinnormal_vertex>', `
        mat4 pose=bindMatrixInverse * boneMatX * bindMatrix;
        objectNormal=(pose*vec4(objectNormal,0.)).xyz;
        #ifdef USE_TANGENT
          objectTangent=(pose*vec4(objectTangent,0.)).xyz;
        #endif
      `)
      .replace('#include <skinning_vertex>', `
        vec4 localVertex=bindMatrix*vec4(transformed,1.);
        transformed=(bindMatrixInverse*(boneMatX*localVertex)).xyz;
      `);
  };
}
const depths=new WeakMap();
export function specialiseSkin(model){
  const groups=new Map();
  model.traverse(o=>{
    if(!o.isSkinnedMesh||Array.isArray(o.material))return;
    if(!groups.has(o.material))groups.set(o.material,[]);
    groups.get(o.material).push(o);
  });
  for(const [m,meshes] of groups){
    if(!meshes.every(o=>{
      const w=o.geometry.attributes.skinWeight;
      for(let i=0;i<w.count;i++)if(w.getX(i)!==1||w.getY(i)||w.getZ(i)||w.getW(i))return false;
      return true;
    }))continue;
    const sk=meshes[0].skeleton;
    if(sk.bones.length>24||meshes.some(o=>o.skeleton!==sk))continue;
    if(!sk.boneTexture)sk.computeBoneTexture();
    rigidShader(m,sk);
    let rigidDepth=depths.get(sk);
    if(!rigidDepth){
      rigidDepth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
      rigidShader(rigidDepth,sk);depths.set(sk,rigidDepth);
    }
    if(!m.transparent&&!m.alphaTest)for(const o of meshes)o.customDepthMaterial=rigidDepth;
  }
}

// A high-performance adapter is requested when WebGL is first created.
// Browsers can hide its identity or override this preference.
export function adapter(gl){
  const info=gl?.getExtension?.('WEBGL_debug_renderer_info');
  const raw=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):'';
  const software=/swiftshader|llvmpipe|softpipe|software rasterizer|microsoft basic render|lavapipe|WARP\b/i.test(raw);
  const known=/NVIDIA|GeForce|Radeon|AMD|Intel|Apple (M|A|GPU)|Adreno|Mali|PowerVR|Arc\(TM\)|Iris|Immortalis|Xclipse/i.test(raw);
  return {software, hardware:known&&!software};
}
