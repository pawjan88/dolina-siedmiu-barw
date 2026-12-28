import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CRYSTALS, distance, ground, targetFor, smooth } from './valley.js';

// A shared, vertex-coloured mesh keeps the face and ornaments in one draw.
function buildShapes(){
  const oval=new T.SphereGeometry(1,14,9);
  const ball=(list,color,x,y,z,w,h,d,angle=0)=>{
    const g=oval.clone().scale(w,h,d).rotateZ(angle).translate(x,y,z);
    const count=g.attributes.position.count, data=new Float32Array(count*3), c=new T.Color(color);
    for(let i=0;i<count;i++)c.toArray(data,i*3);
    g.setAttribute('color',new T.BufferAttribute(data,3));list.push(g);
  };
  const mask=[],wing=[];
  for(const s of [-1,1]){
    ball(mask,'#ffecb9',s*.25,.06,.36,.28,.29,.145);
    ball(mask,'#36224d',s*.23,.08,.492,.117,.157,.068);
    ball(mask,'#ffffff',s*.23-.038,.14,.552,.039,.043,.019);
    ball(mask,'#ff917d',s*.375,-.064,.482,.082,.046,.023);
    ball(mask,'#4e395e',s*.39,.405,.04,.16,.32,.16,-s*.55);
    ball(mask,'#ffcd81',s*.40,.438,.115,.091,.213,.118,-s*.55);
    ball(mask,'#fbedd1',s*.19,-.50,.24,.14,.13,.115);
  }
  ball(mask,'#ffad38',0,-.05,.51,.088,.096,.095);
  ball(mask,'#e5ad50',0,.47,.29,.11,.14,.1);
  ball(mask,'#fff5ac',0,.47,.377,.054,.072,.036);
  ball(wing,'#fcebb4',.36,.06,0,.50,.227,.091,.59);
  ball(wing,'#e9b86e',.31,-.137,0,.385,.169,.08,.20);
  ball(wing,'#fff6dc',.26,-.24,0,.29,.113,.063,-.15);
  ball(wing,'#f4b670',.53,.174,.075,.106,.088,.021);
  const body=oval.clone().scale(.612,.585,.508);
  const face=mergeGeometries(mask), fan=mergeGeometries(wing);
  const surface=new T.MeshStandardMaterial({vertexColors:true,roughness:.65});
  const globe=new T.SphereGeometry(1.34,26,16);
  const rim=new T.TorusGeometry(1.32,.031,6,54);
  return {body,face,fan,surface,globe,rim};
}
export function guardians(scene,state){
  const shape=buildShapes();
  const all=CRYSTALS.map((gem,i)=>{
    const id='guard-'+gem.id;
    const done=state.crystals.includes(gem.id)||state.quests.includes(id);
    const color=new T.Color(gem.color);
    const bodyMat=new T.MeshStandardMaterial({color:done?color:'#6c6388',roughness:.78});
    const root=new T.Group(),owl=new T.Group();
    root.position.set(gem.x,ground(gem.x,gem.z).y+1.46,gem.z);
    const add=(parent,geo,mat)=>{
      const m=new T.Mesh(geo,mat);parent.add(m);return m;
    };
    add(owl,shape.body,bodyMat);add(owl,shape.face,shape.surface);
    const wings=[-1,1].map(s=>{
      const w=add(owl,shape.fan,shape.surface);
      w.position.set(s*.46,-.02,-.04);w.scale.x=s;return w;
    });
    const bubble=add(root,shape.globe,new T.ShaderMaterial({
      uniforms:{tint:{value:color}},transparent:true,depthWrite:false,
      vertexShader:`varying float edge;
        void main(){
          vec4 v=modelViewMatrix*vec4(position,1.);
          edge=pow(1.-clamp(dot(normalize(normalMatrix*normal),normalize(-v.xyz)),0.,1.),2.);
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`varying float edge;uniform vec3 tint;
        void main(){
          gl_FragColor=vec4(mix(tint,vec3(1.),.24+edge*.65),.13+.83*edge);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`
    }));
    const hoop=add(root,shape.rim,new T.MeshBasicMaterial({color:color.clone().lerp(new T.Color('#fff6a0'),.46)}));
    root.add(owl);root.visible=false;scene.add(root);
    return {id,gem,kind:'guard',x:gem.x,z:gem.z,y:root.position.y,done,root,bodyMat,owl,bubble,hoop,wings,
      phase:i*2.7,released:-10,called:-15};
  });
  const blocked=new Set(all.filter(g=>!g.done).map(g=>g.gem.id));
  function update(p,t){
    for(const q of all){
      const d=distance(p.x,p.z,q),age=t-q.released;
      q.root.visible=d<(q.done?24:48);
      if(!q.root.visible)continue;
      const a=q.phase+t*1.07;
      const approach=1-smooth(5,15,d);
      const yaw=Math.atan2(p.x-q.x,p.z-q.z);
      const orbit=q.done?1.86+t*.52:1.55+.87*Math.sin(a)-approach*.59;
      const angle=orbit+yaw;
      const hop=age<1.6?Math.sin(age*1.96)*.97:0;
      const radius=q.done?1.98:1.33;
      q.owl.position.set(Math.sin(angle)*radius,1.10+.20*Math.sin(a*2.2)+hop,Math.cos(angle)*radius);
      q.owl.rotation.y=Math.atan2(p.x-q.x-q.owl.position.x,p.z-q.z-q.owl.position.z)+Math.PI*2*smooth(0,1.6,age);
      q.owl.rotation.z=.12*Math.sin(a*2);
      const flap=Math.sin(t*(q.done?10:6)+q.phase)*.45;
      q.wings[0].rotation.z=-flap;q.wings[1].rotation.z=flap;
      q.bubble.visible=q.hoop.visible=!q.done||age<.38;
      const size=q.done?1-smooth(0,.38,age):1+.04*Math.sin(a*3);
      q.bubble.scale.setScalar(size);q.hoop.scale.setScalar(size);
      q.hoop.rotation.set(1.18,Math.sin(a)*.37,a);
    }
  }
  return {
    update,
    blocked,
    sync(){
      for(const q of all){
        if(q.done||!(state.quests.includes(q.id)||state.crystals.includes(q.gem.id)))continue;
        q.done=true;q.bodyMat.color.set(q.gem.color);blocked.delete(q.gem.id);
      }
    },
    reset(){
      for(const q of all){
        q.done=false;q.released=-10;q.called=-15;
        q.bodyMat.color.set('#6c6388');blocked.add(q.gem.id);
      }
    },
    choose(p,visible){
      // A child inside the shield can always release it, even looking away.
      return all.find(q=>!q.done&&distance(p.x,p.z,q)<3.2&&Math.abs(q.y-p.y-1.46)<3.1)
        ||targetFor(p.x,p.z,p.yaw,all,12,visible);
    },
    befriend(q,time){
      q.done=true;q.released=time;q.bodyMat.color.set(q.gem.color);
      blocked.delete(q.gem.id);state.quests.push(q.id);
    },
    aim(q){return q.owl.getWorldPosition(new T.Vector3());}
  };
}
