import * as T from 'three';
import {islands,rings} from './story.js';
const TAU=Math.PI*2;
export function rng(seed){
 return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
export function group(parent,x=0,y=0,z=0){
 const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;
}
const surfaces=new Map();
export function detail(file,repeats){
 const key=file+repeats;
 if(!surfaces.has(key)){
   const map=new T.TextureLoader().load('./assets/'+file+'.webp');
   map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(repeats,repeats);
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;surfaces.set(key,map);
 }
 return surfaces.get(key);
}
export function shadow(parent){
 const mesh=new T.Mesh(new T.PlaneGeometry(3.2,5.1).rotateX(-Math.PI*.5),
   new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 coord;void main(){coord=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 coord;void main(){float v=1.-smoothstep(.07,.5,length(coord-.5));gl_FragColor=vec4(.04,.03,.12,v*.46);}'}));
 parent.add(mesh);return mesh;
}
const solid=new T.MeshStandardMaterial({roughness:.72});
const shine=new T.MeshBasicMaterial();
const shapes={
 box:new T.BoxGeometry(),stone:new T.DodecahedronGeometry(1,0),orb:new T.SphereGeometry(1,12,9),
 spire:new T.ConeGeometry(1,1,7),round:new T.CylinderGeometry(1,1,1,14),
 ring:new T.TorusGeometry(1,.052,7,48),gem:new T.OctahedronGeometry(1),
 bud:new T.IcosahedronGeometry(1),cone:new T.CylinderGeometry(.33,1,1,10)
};
// Batch the stationary details of each landmark into a few instanced draws.
export function kit(root){
 const bins=new Map(),tmp=new T.Object3D();
 function part(type,color,x,y,z,w=1,h=w,d=w,rx=0,ry=0,rz=0){
   if(!bins.has(type))bins.set(type,[]);
   tmp.position.set(x,y,z);tmp.rotation.set(rx,ry,rz);tmp.scale.set(w,h,d);tmp.updateMatrix();
   bins.get(type).push([tmp.matrix.clone(),new T.Color(color)]);
 }
 part.bake=()=>{
   for(const [type,rows] of bins){
    const glow=type.startsWith('+'),key=glow?type.slice(1):type;
    const mesh=new T.InstancedMesh(shapes[key],glow?shine:solid,rows.length);
    rows.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
    mesh.receiveShadow=!glow;mesh.computeBoundingSphere();root.add(mesh);
   }
   bins.clear();
 };
 return part;
}
export function mesh(parent,type,color,x,y,z,w=1,h=w,d=w,glow=false){
 const m=new T.Mesh(shapes[type],glow?new T.MeshBasicMaterial({color}):new T.MeshStandardMaterial({color,roughness:.55}));
 m.position.set(x,y,z);m.scale.set(w,h,d);parent.add(m);return m;
}
export function arch(b,x,y,z,w,c,glow,angle=0){
 for(let i=0;i<13;i++){
   const a=Math.PI*(i+.5)/13;
   b('box',i%2?c:0xe9d8b8,x+w*Math.cos(a),y+w*1.35+w*Math.sin(a),z,w*.27,w*.25,.64,0,angle,a-Math.PI/2);
 }
 for(const s of [-1,1]){
  b('round',c,x+w*s,y+w*.65,z,.24,w*1.34,.24);
  for(const h of [.14,.27,1.22,1.34])b('round',0xd7a758,x+w*s,y+w*h,z,.35,.13,.35);
 }
 b('+gem',glow,x,y+w*2.35,z+.32,.24,.45,.24);
}
function feathers(){
 // A bent quill and a swept, tapered vane. Normals are shared along each ridge.
 const p=[],col=[],idx=[];
 for(let i=0;i<=15;i++){
   const t=i/15,r=Math.pow(.001+Math.sin(Math.PI*t),.58)*(.21+.06*t);
   for(const j of [-1,-.08,0,.08,1]){
    p.push(t,.16*Math.sin(t*3)-.11*t*t-.07*Math.abs(j)*r,t*t*.19+r*j);
    const c=new T.Color(j===0?0xffebb2:t>.84?0xffe6c6:j<0?0xc1dbff:0xfdf6ff);col.push(c.r,c.g,c.b);
   }
   if(i)for(let k=0;k<4;k++){
    const a=5*i+k;idx.push(a-5,a-4,a,a,a-4,a+1);
   }
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(col,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
export function wings(horse){
 const pair=group(horse),bones=[],geo=feathers();
 const mat=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.43,vertexColors:true,emissive:0x433988,emissiveIntensity:.23});
 for(const sign of [-1,1]){
    const shoulder=group(pair,sign*.33,1.79,-.41);shoulder.scale.x=sign;
    const elbow=group(shoulder,1.37,.22,-.1);
    const base=kit(shoulder);
    base('orb',0xd1e4fe,.66,.08,0,.9,.22,.35,0,0,.16);
    base('orb',0xf3cb87,.35,.21,.03,.43,.09,.31,0,0,.16);base.bake();
    for(const [bone,n,span] of [[shoulder,13,1.9],[elbow,15,2.55]]){
      const o=new T.InstancedMesh(geo,mat,n*2),dummy=new T.Object3D();
      for(let j=0;j<2;j++)for(let i=0;i<n;i++){
        const f=i/(n-1);
        dummy.position.set(f*(bone===elbow?.67:1.13),.04+j*.11+(bone===elbow?0:f*.18),.15-f*.27);
        dummy.rotation.set(0,bone===elbow?-1.31+1.59*f:-1.55+.72*f,.08+j*.10);
        dummy.scale.set(span*(j?.57:1)*(.84+.16*Math.sin(f*3)),1,j?.64:1);
        dummy.updateMatrix();o.setMatrixAt(j*n+i,dummy.matrix);
      }
      o.castShadow=true;bone.add(o);
    }
    bones.push({shoulder,elbow});
 }
 pair.visible=false;
 return function flap(t,air,extra,bank){
   pair.visible=air;
   if(!air)return;
   mat.emissive.setHex(extra?0x8870e4:0x433988);
   const phase=t*4.8;
   for(const {shoulder,elbow} of bones){
     shoulder.rotation.z=.24+.39*Math.sin(phase)+bank*shoulder.scale.x*.24;
     elbow.rotation.z=.37*Math.sin(phase-.85)-.12;
     elbow.rotation.y=-.12+.15*Math.cos(phase);
   }
 };
}
export function skyGarden(scene){
 const sky=group(scene),rand=rng(593);
 const bells=[];
 for(const a of islands){
   const root=group(sky,a.x,a.y,a.z),b=kit(root),r=a.r;
   b('cone',0x776a8a,0,-6,0,r,11,r,Math.PI);
   b('round',0x81b89b,0,-.405,0,r,.7,r);
   const meadow=mesh(root,'round',0xf3ffd9,0,-.09,0,r*.91,.18,r*.91);
   meadow.material.map=detail('grass-color-2k',5);
   meadow.material.emissive.set(0x293817);
   meadow.material.roughness=.91;
   for(let i=0;i<36;i++){
     const v=i*TAU/36,x=Math.cos(v),z=Math.sin(v),m=r*(.84+rand()*.1);
     b('stone',i%2?0x9489ae:0x67637f,x*m,-2-rand(),z*m,1.3+rand(),2.3,1.7);
     b('stone',i%3?0x83a576:0x638d76,x*m,-.48,z*m,1.68,.64,1.63);
     b('spire',i%3?0x73698d:0x59536f,x*m*.76,-5,z*m*.76,1.7,4+rand()*8,1.63,Math.PI,0,-x*.2);
     if(i%5===0)b('gem',a.color,x*m,-3.6,z*m,.56,2+rand()*2,.55,.12);
     if(i%3===0&&Math.abs(z)<.86){
       const h=2+2.6*rand();
       b('round',0x7d514d,x*m,h*.38,z*m,.28,h,.28);
       for(let j=0;j<7;j++)b('stone',j%3===1?0xf9d9cf:a.color,x*m+rand()*2-1,h+rand()*1.4,z*m+rand()*2-1,1.5,1.1,1.6);
     }
     if(i%4===0){
       for(let j=0;j<7;j++)b('orb',0xf5ebff,(r+1)*x+rand()*4,-7+rand()*2,(r+1)*z+rand()*4,2+rand()*3,1.3+rand(),3);
     }
   }
   for(let i=0;i<130;i++){
     const v=rand()*TAU,d=4+rand()*(r-5);
     const x=Math.sin(v)*d,z=Math.cos(v)*d;
     b('bud',0x5d923c,x,.13,z,.075,.29,.072);
     for(let j=0;j<4;j++)b('bud',i%2?a.color:0xfff0a3,x+Math.sin(j*1.57)*.12,.34,z+Math.cos(j*1.57)*.12,.109,.068,.11);
     b('+orb',0xffdc83,x,.39,z,.069);
   }
   for(const w of [2.4,3.8,5.6])b('+ring',0xfbe9ad,0,.065,0,w,w,.6,Math.PI*.5);
   arch(b,0,0,-2.35,2.65,0xffefcf,a.color);
   b('cone',0xe8a446,0,3.55,0,.83,1.16,.83);
   b('round',0xffda8b,0,2.99,0,.93,.14,.93);b('orb',0xdc8b39,0,2.75,0,.26);
   b.bake();bells.push(mesh(root,'gem',a.color,0,5.75,0,.65,1.2,.65,true));
 }
 const race=group(sky);
 const hoops=rings.map(q=>{
   const g=group(race,q.x,q.y+1,q.z),b=kit(g);
   b('ring',0xd38f1a,0,0,0,5.6,5.6,5.6);
   b('+ring',0xffedac,0,0,0,5.33,5.33,2);
   for(let i=0;i<8;i++)b('gem',0xffd96c,5.6*Math.cos(TAU*i/8),5.6*Math.sin(TAU*i/8),0,.38,.52,.32);
   b.bake();return g;
 });
 const draught=group(sky,0,23,-7),wind=kit(draught);
 for(let i=0;i<64;i++)wind('+gem',0xb6fcff,Math.sin(i*.39)*3.2,(i*.59)%30,Math.cos(i*.39)*3.2,.09,.44,.09);
 wind.bake();
 return {sky,update(t,index,unlocked,s){
   sky.visible=unlocked;
   if(!unlocked)return;
   bells.forEach((v,i)=>{v.rotation.y=t;v.position.y=5.65+Math.sin(t*2+i)*.3;v.material.color.setHex(s.quests.includes('bell'+i)?0xffc72b:islands[i].color)});
   race.visible=index>=0;hoops.forEach((v,i)=>{v.visible=i>=index;v.rotation.z=t*.32});
   draught.rotation.y=-t;draught.position.y=20+Math.sin(t*1.4)*2;
 }};
}
