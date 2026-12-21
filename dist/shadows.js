import * as T from 'three';

// Static canopy shadows in Three r180 use the original (unbent) geometry.
// Draw their packed colour and depth once per sun-aligned cell. Every frame
// still draws the rider and the rest of the world into the same depth buffer.
export function forestShadows(renderer,scene,sun){
  const gl=renderer.getContext?.();
  if(!gl?.blitFramebuffer||!renderer.initRenderTarget||T.REVISION!=='180')return null;
  const group=new T.Group(),stop=new T.BufferGeometry();
  stop.setAttribute('position',new T.Float32BufferAttribute([0,0,0],3));
  stop.setDrawRange(0,0);
  const marker=new T.Mesh(stop,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}));
  marker.castShadow=true;marker.frustumCulled=false;
  scene.add(group,marker);
  // Place the copy ahead of all moving casters in shadow traversal.
  scene.children.unshift(...scene.children.splice(-2));
  const axis=new T.Vector3(48,34,-22);
  const z=axis.clone().normalize(),x=new T.Vector3(z.z,0,-z.x).normalize();
  const y=new T.Vector3().crossVectors(z,x),target=new T.Vector3();
  const cache=new T.WebGLRenderTarget(1,1,{minFilter:T.NearestFilter,magFilter:T.NearestFilter});
  let ready=false,width=0,enabled=false,broken=false;
  const originals=[],fixed=[];
  function invalidate(){
    if(!enabled)return;
    ready=false;group.visible=true;
    for(const obj of fixed)obj.castShadow=true;
  }
  function fallback(){
    broken=true;group.visible=marker.visible=false;
    for(const obj of [...originals,...fixed])obj.castShadow=true;
    cache.dispose();
  }
  renderer.domElement.addEventListener('webglcontextrestored',invalidate);
  marker.onBeforeShadow=()=>{
    if(!enabled)return;
    const dest=renderer.properties.get(sun.shadow.map).__webglFramebuffer;
    const saved=renderer.properties.get(cache).__webglFramebuffer;
    if(!dest||!saved){fallback();return;}
    // Both targets have Three's default RGBA8 and matching depth buffers.
    // Restore both bindings before the renderer draws its next object.
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER,ready?saved:dest);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,ready?dest:saved);
    gl.blitFramebuffer(0,0,width,width,0,0,width,width,
      gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST);
    gl.bindFramebuffer(gl.FRAMEBUFFER,dest);
    if(!ready)for(const obj of fixed)obj.castShadow=false;
    ready=true;group.visible=false;
  };
  return {
    invalidate,
    building(obj){
      // Keep these opaque immobile batches before the copy marker.
      scene.children.splice(scene.children.indexOf(obj),1);
      scene.children.splice(scene.children.indexOf(marker),0,obj);
      fixed.push(obj);invalidate();
    },
    register(near,placements){
      const o=new T.InstancedMesh(near.geometry,near.material,placements.length);
      const tmp=new T.Object3D();
      for(const [i,[px,py,pz,scale,rot]] of placements.entries()){
        tmp.position.set(px,py,pz);tmp.rotation.set(0,rot,0);tmp.scale.setScalar(scale);
        tmp.updateMatrix();o.setMatrixAt(i,tmp.matrix);
      }
      o.computeBoundingSphere();o.count=0;o.castShadow=true;
      o.onBeforeShadow=()=>{o.count=placements.length;};
      o.onAfterShadow=()=>{o.count=0;};
      group.add(o);originals.push(near);
      near.castShadow=!enabled;invalidate();
    },
    configure(size){
      // A 2.75 m margin on each side keeps all 44 m of the old footprint.
      // Texel density and filtering are unchanged. Snap by whole texels.
      const padded=size+size/8;
      enabled=!broken&&renderer.shadowMap.enabled&&padded<=renderer.capabilities.maxTextureSize;
      width=enabled?padded:size;
      marker.visible=enabled;
      for(const obj of originals)obj.castShadow=!enabled;
      for(const obj of fixed)obj.castShadow=true;
      const span=enabled?24.75:22;
      const cam=sun.shadow.camera;
      Object.assign(cam,{left:-span,right:span,top:span,bottom:-span});
      cam.updateProjectionMatrix();invalidate();group.visible=enabled;
      if(enabled){cache.setSize(width,width);renderer.initRenderTarget(cache);}
      else cache.dispose();
      return width;
    },
    position(p){
      if(!enabled||broken)return false;
      target.set(p.x,p.y,p.z);
      const snap=d=>Math.round(target.dot(d)/5.5)*5.5;
      const u=snap(x),v=snap(y),w=snap(z);
      target.copy(x).multiplyScalar(u).addScaledVector(y,v).addScaledVector(z,w);
      if(!sun.target.position.equals(target))invalidate();
      sun.position.copy(target).add(axis);sun.target.position.copy(target);
      return true;
    }
  };
}
