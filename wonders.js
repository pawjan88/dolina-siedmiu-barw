import * as T from 'three';
import {height} from './valley.js';
import {group,mesh,kit,arch,rng} from './art.js';
import {landmarks,gates,has,seeds} from './story.js';

export function wonders(scene,world,ambient,state){
 const r=rng(808),tau=2*Math.PI;
 const root=group(scene),trail=group(root),path=kit(trail);
 for(let i=0;i<110;i++){
   const t=i/110,x=-7+38*t,z=-7-8*t+2*Math.sin(t*7)+(i%2?1:-1)*(.94+r());
   const y=height(x,z);
   path('round',0x69a234,x,y+.18,z,.043,.48,.043);
   path('orb',i%3?0xff8abf:0xffe66d,x,y+.45,z,.21,.17,.22);
   path('+orb',0xffffad,x,y+.55,z,.12);
 }
 path.bake();
 const marks=[];
 for(const a of landmarks){
  if(![...seeds,...gates].includes(a)&&!['gate1','gate2','garden'].includes(a.id))continue;
  const g=group(root,a.x,height(a.x,a.z),a.z),b=kit(g);
  if(a.unlock){
   const c={sea:0x55deea,moon:0xa99aff,crypt:0x84b9ff,ice:0xc2f4ff,library:0xf9bd57}[a.id];
   arch(b,0,0,0,2.25,0x765280,c);
   for(let j=0;j<20;j++)b('+orb',c,Math.sin(j)*1.61,.3+j*.19,Math.cos(j)*.34,.073);
   b('+gem',c,0,5.63,0,.42,.71,.42);
  }else if(a.id.startsWith('gate')){
    b('box',0x2d6839,0,1.66,0,4.52,3.54,.99);
    for(let i=0;i<125;i++)b('stone',i%4?0x498443:0x75b143,4.5*r()-2.25,r()*3.32,1.05*r()-.52,.4);
    b('+ring',a.id==='gate1'?0xffd35e:0xd9f7ff,0,3.98,0,.81,.81,.81);
    b('+gem',0xffffff,0,4,0,.3,.45,.3);
  }else if(a.id==='garden'){
   for(let i=0;i<18;i++)b('stone',0xdd9c76,2*Math.cos(i*.349),.18,2*Math.sin(i*.349),.42,.34,.42);
   b('+ring',0xfad680,0,.46,0,1.91,1.91,2,Math.PI*.5);
  }else{
    b('gem',0xba6637,0,1.35,0,.37,.67,.37);
    for(const d of [-1,1])b('orb',0x85e53b,d*.32,1.96,0,.53,.2,.26,0,0,d*.62);
    b('+ring',0xffdc77,0,1.57,0,1,1,1);
  }
  b.bake();marks.push({a,g,base:g.position.y});
 }
 const pet=group(scene),glow=kit(pet);
 glow('+orb',0xffed62,0,0,0,.185);
 for(const d of [-1,1])glow('orb',0xbdfffe,d*.2,.12,0,.22,.07,.11,0,0,d*.51);
 glow.bake();
 const rabbits=[];
 for(let i=0;i<7;i++){
  const g=group(scene),b=kit(g),c=i%2?0xd39b76:0xf8e5cb;
  b('orb',c,0,.29,0,.26,.27,.39);b('orb',c,0,.5,-.29,.21);
  b('orb',0xfffefe,0,.32,.4,.136);
  for(const d of [-1,1]){
    b('orb',c,d*.1,.79,-.26,.081,.27,.073,.18,0,d*-.18);
    b('orb',0x352022,d*.11,.53,-.46,.036);
  }
  b.bake();rabbits.push(g);
 }
 const rain=group(scene),drops=kit(rain);
 for(let i=0;i<370;i++)drops('+box',0xa8c6df,r()*32-16,r()*28-14,r()*32-16,.012,.39,.012,0,0,.13);
 drops.bake();
 const stars=group(scene),st=kit(stars),rainbow=group(scene),rb=kit(rainbow);
 for(let i=0;i<680;i++){
  const a=tau*r(),h=.05+r()*1.41;
  st('+orb',0xfff6d8,Math.sin(a)*160*Math.cos(h),160*Math.sin(h),Math.cos(a)*160*Math.cos(h),.12+r()*.29);
 }
 st.bake();
 for(let i=0;i<7;i++)rb('+ring',[0xb781ff,0x8e94ff,0x78edff,0x6ddc76,0xffe985,0xffa272,0xff7c99][i],0,-10,-187,77+2*i,77+2*i,19);
 rb.bake();
 const moon=mesh(stars,'orb',0xffe9ad,31,53,-138,7,7,7,true);
 moon.material.fog=false;
 const day=new T.Color(0xffffff),pink=new T.Color(0xff9065),night=new T.Color(0x46559c),fog=new T.Color(0xbfd2dc),mist=new T.Color(0x616488);
 let weather='auto';
 return {setWeather(v){weather=v},get weather(){return weather},update(p,t){
   const phase=weather==='auto'?t%360:({day:40,dusk:189,night:245,rain:102,bow:128})[weather];
   const storm=T.MathUtils.smoothstep(phase,80,95)-T.MathUtils.smoothstep(phase,105,118);
   const dark=T.MathUtils.smoothstep(phase,183,224)-T.MathUtils.smoothstep(phase,286,338);
   const evening=Math.max(0,1-Math.abs(phase-189)/38,1-Math.abs(phase-323)/30);
   world.dome.material.color.copy(day).lerp(pink,evening*.86).lerp(night,dark).multiplyScalar(1-.35*storm);
   ambient.intensity=1.27-.44*dark;
   scene.fog.color.copy(fog).lerp(mist,Math.max(dark,storm*.61)).lerp(pink,evening*.35);
   scene.fog.density=(p.air?.0035:.0057)+storm*.007;
   rain.visible=storm>.12;rain.position.set(p.x,p.y+7-(t*19%9),p.z);
   rainbow.visible=phase>116&&phase<151;
   stars.visible=dark>.41;stars.position.set(p.x,p.y,p.z);
   trail.visible=has(state,'garden');
   pet.visible=has(state,'firefly');
   pet.position.set(p.x+Math.cos(p.yaw)*1.66,p.y+2.35+.32*Math.sin(t*3),p.z-Math.sin(p.yaw)*1.66);
   for(const {a,g,base} of marks){
    if(a.unlock)g.visible=has(state,a.unlock)&&(a.id!=='moon'||(has(state,'goblin')&&has(state,'oak')));
    else if(a.id.startsWith('gate')){
     g.visible=has(state,'song');
     g.position.y=T.MathUtils.damp(g.position.y,base+(has(state,a.id)?-5:.12*Math.sin(t*1.6)),.95,.04);
    }else{
     g.visible=has(state,'troll')&&!has(state,a.id);
     if(a.id!=='garden'){g.rotation.y=t;g.position.y=base+.23*Math.sin(t*2)}
    }
   }
   rabbits.forEach((g,i)=>{
    const x=(i%2?-1:1)*(4+i*2)+Math.sin(t*.8+i)*2,z=23-i*7+Math.cos(t*.8+i)*2;
    g.position.set(x,height(x,z)+Math.abs(Math.sin(t*5+i))*.34,z);g.rotation.y=t*.8+i-1.57;
   });
   return 1-.64*dark-.31*storm-.13*evening;
 }};
}
