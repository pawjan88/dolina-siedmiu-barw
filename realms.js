import * as T from 'three';
import {rooms,has} from './story.js';
import {group,mesh,kit,arch,rng,detail,shadow} from './art.js';

function kalina(b,x,z){
 const gold=0xf5bd54,hair=0x672c49;
 b('cone',0x805ac6,x,1,z,1.34,2,1.34);
 for(let i=0;i<16;i++){
   const a=i*Math.PI/8;
   b('orb',i%2?0xa888f1:0x9c69de,x+.82*Math.cos(a),.97,z+.82*Math.sin(a),.28,1.1,.28,-.45*Math.sin(a),0,.45*Math.cos(a));
   b('+orb',0xffe6a2,x+1.32*Math.cos(a),.18,z+1.32*Math.sin(a),.07);
 }
 b('orb',0x5c43a8,x,2.25,z,.55,.72,.44);
 b('round',gold,x,1.94,z,.52,.13,.51);
 b('orb',hair,x,3.2,z-.18,.79,1.08,.68);
 b('orb',0xf3b68c,x,3.27,z+.11,.65,.76,.62);
 for(const d of [-1,1]){
  b('orb',0x9956d7,x+.67*d,2.34,z+.09,.29,.45,.28,0,0,d*.64);
  b('orb',0xf6bf98,x+d*.98,2.3,z+.27,.19,.38,.19,0,0,-.52*d);
  b('orb',hair,x+.56*d,3.3,z+.32,.19,.74,.28,0,0,d*.24);
  b('orb',hair,x+d*.29,3.82,z+.43,.39,.18,.18,0,0,-d*.37);
  b('orb',0x392547,x+d*.22,3.29,z+.707,.066,.094,.035);
  b('+orb',0xffffee,x+d*.22,3.32,z+.744,.024);
 }
 b('orb',0xb23b50,x,3.04,z+.705,.1,.036,.023);
 b('round',gold,x,4.05,z,.5,.18,.5);
 for(let j=-2;j<=2;j++)b('spire',gold,x+j*.19,4.29,z+.17,.13,.59-.11*Math.abs(j),.13);
 b('+gem',0xffcded,x,4.18,z+.46,.11,.14,.08);
}
export function makeRealm(id,state){
 const data=rooms[id],scene=new T.Scene(),b=kit(scene),r=rng(311);
 const ice=id==='ice',sea=id==='sea',moon=id==='moon',books=id==='library',crypt=id==='crypt',castle=crypt||books;
 const sky=ice?0xafdcff:moon?0x181749:sea?0x2a97ab:0x302144;
 const ground=ice?0x8bc4e6:sea?0x329eac:moon?0x234c5c:0x684d6b;
 const gold=0xeaba70,glow=ice||sea?0x93ffff:0xffdc83;
 scene.background=new T.Color(sky);scene.fog=new T.FogExp2(sky,castle?.023:sea?.036:.031);
 scene.add(new T.HemisphereLight(ice?0xffffff:moon?0x9aa7ff:sea?0xb7ffff:0xffe5e3,0x966ba8,1.57));
 const sun=new T.DirectionalLight(ice?0xf9eeff:castle?0xffdcaa:0x9ceeff,2.1);
 sun.position.set(-5,9,6);scene.add(sun);
 const floor=mesh(scene,'box',ground,0,-.34,0,78,.66,85);
 floor.material.roughness=ice?.17:.85;
 const contact=shadow(scene);
 if(!castle){
   floor.material.map=detail(moon?'grass-color-2k':ice?'m-stone':'sand-color-2k',ice?6:11);
   floor.material.color.setHex(ice?0xc1ebff:moon?0x77bbcd:0x77e7ff);
   floor.material.emissive.setHex(ice?0x306294:moon?0x11223a:0x096882);
   floor.material.bumpMap=floor.material.map;floor.material.bumpScale=.38;
 }
 const wake=group(scene);
 if(sea)for(let i=0;i<3;i++){
   const hoop=mesh(wake,'ring',0x94f8ff,0,0,i,.6,.6,.24,true);
   hoop.rotation.x=Math.PI*.5;hoop.material.transparent=true;hoop.material.depthWrite=false;
 }
 if(crypt){
    for(const d of [-1,1])for(let i=0;i<6;i++){
      const x=d*13.9,z=-17+i*7;
      b('round',0x956432,x,1.33,z,.16,2.77,.16);
      b('cone',0xfadc9d,x,2.52,z,.47,.74,.47,Math.PI);
      b('+orb',0xffdfa1,x,3.15,z,.26,.56,.26);
    }
 }
 if(castle){
  for(let i=-6;i<=6;i++)for(let j=-9;j<=9;j++)b('box',(i+j)%2?0xb49996:0xd9c5b7,i*3,0,j*3,2.98,.09,2.98);
  b('box',0x962658,0,.06,0,6,.06,52);
  for(const s of [-1,1])b('box',gold,s*2.7,.1,0,.08,.04,52);
  for(let i=-8;i<=8;i++)b('gem',gold,0,.115,i*3,.74,.02,1.25);
  for(let j=-4;j<=4;j++)for(const d of [-1,1]){
    const x=20*d,z=j*6;
    b('box',0x543b50,x,6,z,2,14,6);
    b('round',0xb78a76,x-d*2,5,z-3,.62,11,.62);
    for(const y of [.5,9.5])b('round',gold,x-d*2,y,z-3,.87,.35,.87);
    if(books)for(let k=0;k<8;k++){
     b('box',0x7d4640,x-d*1.35,k*1.3,z,1,.16,6);
     for(let i=0;i<14;i++){
       const h=.6+r()*.58;
       b('box',[0x813855,0x234762,0x497068,0xc79950][Math.floor(r()*4)],x-d*1.27,k*1.3+h*.5,z-2.6+i*.39,.78,h,.34);
     }
    }
    else b('+gem',0xffd485,x-1.6*d,5,z,.7,3,1.1);
  }
  for(const x of [-13,-6.5,0,6.5,13]){
    arch(b,x,0,-26,3.1,0x947088,gold);
    b('+box',0x876acd,x,3.6,-26.6,6.42,7.3,.28);
    b('+ring',0xfad8ad,x,4.25,-26,1.96,1.96,.5);
  }
  b('box',0x41294d,0,11.55,0,47,1,62);
  for(let i=0;i<36;i++)b('+orb',glow,4*Math.cos(i),9+Math.sin(i*3)*.35,4*Math.sin(i),.13);
  arch(b,0,0,-11,4,0x875666,gold);
 }else{
   for(let j=0;j<175;j++){
    const a=r()*6.283,x=Math.cos(a)*(21+r()*16),z=Math.sin(a)*(29+r()*12);
    const h=7+r()*19;
    if(moon){
      b('cone',0x302039,x,h*.37,z,1,h*.83,1);
      for(let i=0;i<4;i++)b('bud',i%2?0x31577b:0x473b74,x+r()*4-2,h*(.45+r()*.52),z,4,4,4);
    }else if(ice){
      b('spire',0x5987c9,x,h*.42,z,6,h,6);
      b('spire',0xe8fcff,x,h*.72,z,2.51,h*.41,2.51);
    }else{
      b('round',0x548992,x,h*.22-2,z,1.17,h*.48,1.17,0,0,r()*.21);
      b('box',0xaecab0,x,h*.46-2,z,3.2,.87,3.2);
    }
   }
   for(let i=0;i<450;i++){
     const x=r()*39-19,z=r()*54-26;
     if(ice)b('gem',i%3?0xc0e1ff:0x98ceff,x,.004,z,r(),.006,r()*3,0,r()*6);
     if(sea)b('orb',0x7be6d6,x,0,z,r()*.89,.021,.027,0,r()*.21);
     if(moon)b('spire',0x257374,x,.12,z,.13,r()*.6,.13,0,0,.4);
     if(Math.abs(x)<15&&Math.abs(z)<24)continue;
     if(ice)b('gem',0xaeecff,x,.93,z,.61,r()*4,.8,0,0,r()-.5);
     else for(let j=-2;j<=2;j++)b('orb',sea?(i%2?0xfa8072:0xf9af7a):0x715698,x+j*.4,.5,z,.24,.55+r(),.23,0,0,-.31*j);
   }
   if(ice){
     for(let z=-27;z<=-12;z+=2)for(let i=0;i<=18;i++){
       const a=i*Math.PI/18;
       b('stone',i%2?0x98c1eb:0x628acf,Math.cos(a)*7,Math.sin(a)*8,z,1.84,1.93,2.2);
       if(i>5&&i<13)b('spire',0xd7faff,Math.cos(a)*7,6.06,z,.38,-1-r()*2,.45);
     }
   }else if(sea){
     for(const x of [-9,0,9])arch(b,x,0,-23,4,0x6bb7b9,glow);
     for(let i=0;i<55;i++)b('orb',0x80e7e2,r()*60-30,14+r(),r()*65-35,5,.31,5);
   }else{
    b('+orb',0xffefb4,0,11,-29,3);
    for(let i=0;i<300;i++)b('+orb',0xfffada,r()*80-40,4+r()*29,r()*80-40,.052);
   }
 }
 const shine=group(scene);
 for(const [x,z] of data.objects){
   const halo=mesh(shine,'ring',glow,x,.155,z,1.55,1.55,.47,true);
   halo.rotation.x=Math.PI*.5;
   halo.material.transparent=true;halo.material.opacity=.6;
   const light=new T.PointLight(glow,moon?14:9,7);
   light.position.set(x,1.71,z);scene.add(light);
 }
 const secret=group(scene,0,0,-11),gate=kit(secret);
 if(books){
  for(let i=-1;i<=1;i++){
   gate('box',0x723e46,i*2.4,2.73,0,2.37,5.46,.4);
   gate('+gem',gold,i*2.4,2.8,.24,.7,1.65,.08);
  }
  gate.bake();
 }
 const gems=data.objects.map(([x,z],i)=>{
  const g=group(scene,x,0,z),q=kit(g);
  if(!sea&&!ice&&!(crypt&&i===2))q('cone',castle?0xb48675:0x64578e,0,.71,0,.81,1.4,.81);
  if(moon){
   for(let j=0;j<=i;j++)q('+orb',glow,(j-i*.5)*.49,3.86,0,.16);
   for(const y of [1.46,2.89])q('round',gold,0,y,0,.67,.21,.67);
   q('spire',0xe8aa57,0,3.18,0,.79,.43,.79);
  }else if(crypt){
    if(i===2)kalina(q,0,0);
    else {q('ring',gold,0,2.7,0,1.21,1.67,.82);q('orb',0x72a0c6,0,2.7,0,1.18,1.6,.1)}
  }else if(books){
   for(const d of [-1,1]){
     q('box',0xffedc4,d*.54,1.86,0,1.09,.24,1.71,.5,0,d*.19);
     for(let k=0;k<5;k++)q('box',0x754130,d*.54,2.34-k*.12,-.49+k*.23,.76,.035,.043,.5,0,d*.19);
     if(i===2)for(let k=0;k<6;k++)q('+orb',glow,d*(.63+k*.16),3.29+k*.12,0,.58,.13,.13,0,0,d*(.06+k*.15));
   }
  }else for(let j=0;j<9;j++){
    const a=j*.698;
    q('orb',sea?0xecafb7:0xd5fcff,.77*Math.cos(a),.47,.77*Math.sin(a),.33,1,.33,-.91*Math.sin(a),0,.91*Math.cos(a));
  }
  q.bake();
  const y=crypt&&i===2?5:castle?3.14:moon?2.16:1.55;
  const gem=mesh(g,sea||moon?'orb':'gem',glow,0,y,0,.43,.59,.43,true);
  return {gem,y};
 });
 b.bake();
 const drift=group(scene),particles=kit(drift);
 for(let j=0;j<220;j++)particles('+orb',ice?0xffffff:sea?0x91f8f2:glow,r()*44-22,r()*17,r()*52-26,ice?.064:.041);
 if(sea)for(let i=0;i<24;i++){
   const x=r()*32-16,y=r()*5+4,z=r()*37-21;
   particles('orb',0xffad59,x,y,z,.57,.23,.17);particles('gem',0xed6e46,x-.55,y,z,.18,.31,.16);
 }
 particles.bake();
 const guides=group(scene),dots=kit(guides);
 for(let i=0;i<7;i++)dots('+orb',0xffe6a1,(r()-.5)*.8,r()*.46,r()*1.7,.079);
 dots.bake();
 return {scene,id,...data,update(t,p){
  const n=data.objects.findIndex((a,i)=>!has(state,id+i));
  guides.visible=n!==-1;
  if(n!==-1){
   const [x,z]=data.objects[n],u=.24+.71*(t*.52%1);
   guides.position.set(p.x+(x-p.x)*u,.86+Math.sin(t*4)*.26,p.z+(z-p.z)*u);
  }
  contact.visible=!sea;contact.position.set(p.x,.146,p.z);contact.rotation.y=p.yaw;
  if(sea){
    wake.position.set(p.x,.05,p.z);wake.rotation.y=p.yaw;
    wake.children.forEach((hoop,i)=>{
      const progress=(t*.81+i/3)%1;
      hoop.scale.set(.74+progress,.92+progress,.34);
      hoop.position.z=.2+progress*2;hoop.material.opacity=1-progress;
    });
  }
  shine.children.forEach((a,i)=>{a.material.opacity=has(state,id+i)?.09:.56+.25*Math.sin(t*3+i)});
  drift.position.set(Math.sin(t*.38)*3,ice?-(t*1.8%12):Math.sin(t)*.43,0);
  gems.forEach(({gem,y},i)=>{gem.rotation.y=t;gem.position.y=y+.12*Math.sin(2*t+i);gem.material.color.setHex(has(state,id+i)?0x63ff92:glow)});
  secret.position.y=has(state,'library0')&&has(state,'library1')?6:0;
 }};
}
