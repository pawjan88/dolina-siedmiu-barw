import {finish} from './surfaces.js';
import * as T from 'three';
import { CRYSTALS, ITEMS, height, ground, distance } from './valley.js';

const colors=['#ff7480','#ffad69','#fff29a','#96f89e','#76e5fa','#96a1ff','#db9afe'];
const V=(x,y,z)=>new T.Vector3(x,y,z);
const simple=(color)=>new T.MeshBasicMaterial({color});
const gemGeometry=new T.OctahedronGeometry(.66);
gemGeometry.scale(.8,1.52,.8);
function silhouette(coords,depth){
  const shape=new T.Shape(coords.map(([x,y])=>new T.Vector2(x,y)));
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:true,bevelSize:.038,bevelThickness:.045,bevelSegments:2,steps:1});
}
const star=silhouette(Array.from({length:10},(_,i)=>{
  const a=Math.PI*.5+i*Math.PI/5,r=i%2?.28:.56;return [Math.cos(a)*r,Math.sin(a)*r];
}),.11);
const pearl=new T.SphereGeometry(.31,16,10);
const shoe=new T.TorusGeometry(.35,.082,8,21,Math.PI*1.52);
shoe.rotateZ(Math.PI*.75);
const box=new T.BoxGeometry(.8,.52,.57);
const lid=new T.CylinderGeometry(.405,.405,.57,12,1,false,0,Math.PI);
lid.rotateX(Math.PI/2);
function glowTexture(){
  const c=document.createElement('canvas');c.width=c.height=64;
  const g=c.getContext('2d'),d=g.createRadialGradient(32,32,1,32,32,32);
  d.addColorStop(0,'rgba(255,255,255,.92)');d.addColorStop(.24,'rgba(255,255,255,.25)');d.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=d;g.fillRect(0,0,64,64);return new T.CanvasTexture(c);
}
const glow=glowTexture();
function halo(color,size,opacity=.71){
  const o=new T.Sprite(new T.SpriteMaterial({map:glow,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending}));
  o.scale.set(size,size,1);return o;
}
function badge(symbol){
  const c=document.createElement('canvas');c.width=c.height=96;
  const g=c.getContext('2d');g.textAlign='center';g.textBaseline='middle';g.font='600 64px Georgia';
  g.fillStyle='#fff4c2';g.strokeStyle='#594334';g.lineWidth=7;g.strokeText(symbol,48,53);g.fillText(symbol,48,53);
  const texture=new T.CanvasTexture(c);texture.colorSpace=T.SRGBColorSpace;
  const o=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false}));o.scale.set(.55,.55,1);return o;
}
export function collectables(scene, state){
  const entries=[];
  const materials={
    star:new T.MeshStandardMaterial({color:'#ffca5f',emissive:'#ffbc3f',emissiveIntensity:.46,metalness:.43,roughness:.36}),
    pearl:new T.MeshStandardMaterial({color:'#fff8df',emissive:'#f6cfea',emissiveIntensity:.23,metalness:.27,roughness:.17}),
    shoe:new T.MeshStandardMaterial({color:'#fce38e',emissive:'#ffe69b',emissiveIntensity:.24,metalness:.58,roughness:.34}),
    chest:new T.MeshStandardMaterial({color:'#a15e39',emissive:'#c86429',emissiveIntensity:.1,roughness:.53})
  };
  finish(materials.chest,'chest',.20,.52,.52);
  finish(materials.pearl,'pearl',.71,.45,.3);
  finish(materials.shoe,'metal',.6,.68,.1);
  const make=(a,gem)=>{
    const g=new T.Group(),p=new T.Group(),cid=gem?'crystal':a.type;
    const x=a.x+(a.dx||0),z=a.z+(a.dz||0),y=ground(x,z).y;
    const color=gem?a.color:({star:'#ffd56e',pearl:'#fff0df',shoe:'#ffdc70',chest:'#ffc77c'})[cid];
    let geometry=gem?gemGeometry:({star,pearl,shoe,chest:box})[cid];
    const m=gem?new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.52,metalness:.27,roughness:.23,flatShading:true}):materials[cid];
    if(gem)finish(m,a.id,.42,.52,.26);
    const mesh=new T.Mesh(geometry,m);p.add(mesh);g.add(p);
    if(cid==='chest'){
      const top=new T.Mesh(lid,m);top.position.y=.23;p.add(top);
      const lock=new T.Mesh(new T.BoxGeometry(.13,.21,.08),materials.shoe);lock.position.set(0,.1,.325);p.add(lock);
      for(const s of [-1,1]){
        const strap=new T.Mesh(new T.BoxGeometry(.06,.57,.60),materials.shoe);strap.position.x=s*.29;p.add(strap);
      }
    }
    const aura=halo(color,gem?4.6:2.1,gem?.82:.61);g.add(aura);
    if(gem){const symbol=badge(a.symbol);symbol.position.y=.20;symbol.position.z=.42;g.add(symbol);}
    g.position.set(x,y+1.23,z);g.visible=!(gem?state.crystals:state.items).includes(a.id);
    scene.add(g);
    entries.push({...a,x,z,y,p,g,gem,aura,got:!g.visible});
  };
  ITEMS.forEach(a=>make(a,false));CRYSTALS.forEach(a=>make(a,true));
  return {entries,
    sync(){
      for(const a of entries)if(!a.got&&(a.gem?state.crystals:state.items).includes(a.id)){a.got=true;a.g.visible=false;}
    },
    reset(){
      for(const a of entries){a.got=false;a.locked=false;a.g.visible=false;}
    },
    setAvailable(id,available){
      const a=entries.find(x=>x.id===id);
      if(a){a.locked=!available;if(!available)a.g.visible=false;}
    },
    tick(time,point,onCollect,blocked){
    for(const a of entries){
      if(a.got||a.locked) continue;
      const d=distance(point.x,point.z,a);
      a.g.visible=d<110;
      if(d<2.1&&Math.abs(point.y-a.y)<3.05&&!(a.gem&&blocked.has(a.id))){
        a.got=true;a.g.visible=false;onCollect(a);continue;
      }
      if(a.g.visible){
        a.g.position.y=a.y+(a.gem?1.46:1.04)+Math.sin(time*2.35+a.x)*.20;
        a.p.rotation.y=time*1.3+a.z;
        a.aura.material.opacity=.57+Math.sin(time*2.2+a.z)*.18;
      }
    }
  }};
}
export function makeEffects(scene){
  const count=178, pos=new Float32Array(count*3),color=new Float32Array(count*3),size=new Float32Array(count);
  const p=new T.BufferGeometry();
  p.setAttribute('position',new T.BufferAttribute(pos,3).setUsage(T.DynamicDrawUsage));
  p.setAttribute('aColor',new T.BufferAttribute(color,3).setUsage(T.DynamicDrawUsage));
  p.setAttribute('aSize',new T.BufferAttribute(size,1).setUsage(T.DynamicDrawUsage));
  const pm=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:`attribute vec3 aColor;attribute float aSize;varying vec3 vColor; varying float vAlpha;
    void main(){vColor=aColor;vAlpha=min(aSize*9.,1.);vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(aSize*490./max(1.,-mv.z),0.,30.);
    }`,
    fragmentShader:`varying vec3 vColor;varying float vAlpha;void main(){float d=length(gl_PointCoord-.5)*2.;
      gl_FragColor=vec4(vColor,(1.-smoothstep(.26,1.,d))*vAlpha);
    }`
  });
  const points=new T.Points(p,pm);points.frustumCulled=false;points.renderOrder=5;scene.add(points);
  const particles=Array.from({length:count},()=>({life:0}));let at=0;
  function burst(x,y,z,n,palette=colors,strength=2.5,type='magic'){
    for(let i=0;i<n;i++){
      const target=particles[at];at=(at+1)%count;
      const a=Math.random()*Math.PI*2,r=Math.random()*strength,c=new T.Color(palette[i%palette.length]);
      Object.assign(target,{x,y,z,dx:Math.cos(a)*r,dz:Math.sin(a)*r,dy:.32+Math.random()*strength,
        life:.62+Math.random()*.91,total:1.5,color:c,size:.07+Math.random()*.105,type});
    }
  }
  const rings=[];
  for(let i=0;i<20;i++){
    const ring=new T.Mesh(new T.RingGeometry(.86,1,30),new T.MeshBasicMaterial({color:'#ccffff',side:T.DoubleSide,transparent:true,opacity:.6,depthWrite:false}));
    ring.rotation.x=-Math.PI*.5;ring.visible=false;ring.renderOrder=3;scene.add(ring);rings.push({ring,life:0});
  }
  let ringIndex=0;
  let stepIndex=0;
  const hoofs=[];
  const hoofGeometry=new T.RingGeometry(.062,.102,10,1,Math.PI*.13,Math.PI*1.74);
  for(let i=0;i<56;i++){
    const o=new T.Mesh(hoofGeometry,new T.MeshBasicMaterial({color:'#473d2d',side:T.DoubleSide,transparent:true,depthWrite:false}));
    o.visible=false;o.renderOrder=2;
    scene.add(o);hoofs.push({o,life:0});
  }
  const beam=new T.Group();scene.add(beam);beam.visible=false;beam.renderOrder=4;
  const strips=colors.map(c=>{
    const mesh=new T.Mesh(new T.CylinderGeometry(1,1,1,8,1,true),new T.MeshBasicMaterial({color:c,transparent:true,opacity:.78,depthWrite:false}));
    mesh.renderOrder=4;beam.add(mesh);return mesh;
  });
  let patchAt=0;
  const pathFlowers=[];
  // The beam plants real petals with a central disc, each bloom in a single draw.
  const fv=[],fc=[];
  function triangle(a,b,c,rgb){fv.push(...a,...b,...c);for(let n=0;n<3;n++)fc.push(...rgb);}
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3,dx=Math.cos(a),dz=Math.sin(a);
    const l=[dx*.11-dz*.068,.055,dz*.11+dx*.068],r=[dx*.11+dz*.068,.055,dz*.11-dx*.068];
    const tip=[dx*.18,.067,dz*.18],heart=[0,0,0];
    triangle(heart,l,tip,[1,.92,.89]);triangle(heart,tip,r,[1,.92,.89]);
    triangle([0,.045,0],[dx*.061,.032,dz*.061],[Math.cos(a+Math.PI/3)*.061,.032,Math.sin(a+Math.PI/3)*.061],[1,.71,.18]);
    triangle([dx*.016,0,dz*.016],[0,-.31,0],[Math.cos(a+Math.PI/3)*.016,0,Math.sin(a+Math.PI/3)*.016],[.28,.65,.14]);
  }
  const fgeo=new T.BufferGeometry();
  fgeo.setAttribute('position',new T.Float32BufferAttribute(fv,3));
  fgeo.setAttribute('color',new T.Float32BufferAttribute(fc,3));fgeo.computeVertexNormals();
  const blooms=new T.InstancedMesh(fgeo,new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide}),128);
  blooms.frustumCulled=false;scene.add(blooms);
  for(let i=0;i<128;i++)pathFlowers.push({o:new T.Object3D(),life:0});
  const wing=new T.ShapeGeometry(new T.Shape().moveTo(0,0).bezierCurveTo(.12,.21,.33,.32,.26,.067).bezierCurveTo(.36,-.16,.13,-.17,0,0));
  const flights=[];
  for(let i=0;i<22;i++){
    const m=new T.MeshBasicMaterial({color:['#fff4c0','#ffc553','#ffd0dc','#f9a4f5'][i%4],side:T.DoubleSide});
    const group=new T.Group(),left=new T.Mesh(wing,m),right=new T.Mesh(wing,m);left.scale.x=-1;
    group.add(left,right);group.visible=false;scene.add(group);flights.push({group,left,right});
  }
  let shower=null;
  function showerAt(x,y,z,petals){shower={x,y,z,petals,t:0};}
  const beamHit=halo('#fff3bc',2.4,.85);beam.add(beamHit);
  function ray(origin,end,yaw,time,active){
    beam.visible=active;
    if(!active)return;
    const across=V(Math.cos(yaw),0,-Math.sin(yaw));
    const d=end.clone().sub(origin);
    const length=d.length();
    const center=origin.clone().addScaledVector(d,.5);
    strips.forEach((s,i)=>{
      const offset=across.clone().multiplyScalar((i-3)*(.10+.019*Math.sin(time*6)));
      const wave=Math.sin(time*13+i*.38)*.06;
      s.position.copy(center).add(offset);
      s.position.y+=wave;
      s.scale.set(.073+Math.sin(time*12+i)*.013,length,.073);
      s.quaternion.setFromUnitVectors(V(0,1,0),d.clone().normalize());
      s.material.opacity=.65+.22*Math.sin(time*12+i*.48)**2;
    });
    beamHit.position.copy(end);
  }
  return {burst,ray,
    reset(){
      beam.visible=false;shower=null;blooms.count=0;
      for(const a of particles)a.life=0;
      for(const f of pathFlowers)f.life=0;
      for(const r of rings){r.life=0;r.ring.visible=false;}
      for(const h of hoofs){h.life=0;h.o.visible=false;}
      for(const f of flights)f.group.visible=false;
    },
    flutter(x,y,z){showerAt(x,y,z,false);},
    petals(x,y,z){showerAt(x,y,z,true);},
    ripple(x,z){
      const o=rings[ringIndex];ringIndex=(ringIndex+1)%rings.length;
      o.life=.8;o.ring.position.set(x,.378,z);o.ring.visible=true;
      burst(x,.42,z,5,['#c4f1ed','#d5eeff'],.76,'water');
    },
    hoof(x,y,z,yaw,magic){
      const h=hoofs[stepIndex];stepIndex=(stepIndex+1)%hoofs.length;
      h.life=magic?2.45:3.3;h.o.visible=true;h.o.position.set(x,y+.036,z);
      h.o.rotation.set(-Math.PI*.5,0,yaw);h.o.material.color.set(magic?colors[stepIndex%7]:'#3a3124');
    },
    flowers(a,b){
      const len=a.distanceTo(b);
      for(let j=1;j<=12;j++){
        const d=j/13,x=T.MathUtils.lerp(a.x,b.x,d)+(Math.random()-.5)*1.6,z=T.MathUtils.lerp(a.z,b.z,d)+(Math.random()-.5)*1.6;
        const y=height(x,z);
        if(y<.36||len<1.6)continue;
        const f=pathFlowers[patchAt];patchAt=(patchAt+1)%pathFlowers.length;
        f.life=13+Math.random()*7;f.o.position.set(x,y+.24,z);f.o.visible=true;
      }
    },
    update(dt,t){
      for(let i=0;i<particles.length;i++){
        const a=particles[i];
        if(a.life>0){
          a.life-=dt;a.x+=a.dx*dt;a.z+=a.dz*dt;a.y+=a.dy*dt;a.dy-=(a.type==='water'?6.1:1.8)*dt;
          pos[i*3]=a.x;pos[i*3+1]=a.y;pos[i*3+2]=a.z;
          color[i*3]=a.color.r;color[i*3+1]=a.color.g;color[i*3+2]=a.color.b;
          size[i]=a.size*Math.min(1,Math.max(0,a.life*2.3));
        }else size[i]=0;
      }
      for(const o of rings) if(o.life>0){
        o.life-=dt;const q=Math.max(0,o.life/.8);o.ring.scale.setScalar(.25+(1-q)*.95);
        o.ring.material.opacity=q*.54;o.ring.visible=o.life>0;
      }
      for(const h of hoofs)if(h.life>0){
        h.life-=dt;h.o.material.opacity=Math.min(.57,Math.max(0,h.life*.7));h.o.visible=h.life>0;
      }
      blooms.count=0;
      for(let i=0;i<pathFlowers.length;i++){
        const f=pathFlowers[i];if(f.life<=0)continue;
        f.life-=dt;f.o.rotation.set(Math.sin(t+f.o.position.z)*.18,f.o.position.x,.21);
        f.o.scale.setScalar(Math.min(1,Math.max(.01,f.life)));f.o.updateMatrix();
        blooms.setMatrixAt(blooms.count,f.o.matrix);
        blooms.setColorAt(blooms.count++,new T.Color(colors[i%7]));
      }
      blooms.instanceMatrix.needsUpdate=true;
      if(blooms.instanceColor)blooms.instanceColor.needsUpdate=true;
      if(shower){
        const {x,y,z,petals}=shower;shower.t+=dt;
        for(let i=0;i<flights.length;i++){
          const {group,left,right}=flights[i],u=shower.t-(i%6)*.065,angle=i*2.399+u*.44;
          group.visible=u>0&&u<3.2;
          if(!group.visible)continue;
          const radius=u*(petals?.84:2.08)*(1+i%4*.2);
          const lift=petals?1.83*u-.9*u*u:1.55*u+.39*Math.sin(4*u+i);
          group.position.set(x+Math.cos(angle)*radius,y+.25+lift,z+Math.sin(angle)*radius);
          group.rotation.set(-.54,angle+.6,u*(petals?5:.23));
          group.scale.setScalar(Math.min(1,u*7,3.2-u)*(petals?.5:.84));
          left.rotation.y=Math.sin(u*19+i);right.rotation.y=-left.rotation.y;
        }
        if(shower.t>3.64)shower=null;
      }
      p.attributes.position.needsUpdate=p.attributes.aColor.needsUpdate=p.attributes.aSize.needsUpdate=true;
    }
  };
}
