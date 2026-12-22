import {islands,landmarks} from './story.js';
import {paintGarden} from './garden.js';
import { ITEMS, CRYSTALS, PATHS, BRIDGES, LAKE, rainbowPath } from './valley.js';

// Keep the north-up map static while riding. Only the player arrow moves.
export const mapX=x=>150+x*1.35;
export const mapZ=z=>150+(z+40)*1.35;
export function miniMap(button,state){
  const g=button.querySelector('canvas').getContext('2d');
  const pin=button.querySelector('.rider-pin');
  let previous='',pose='';
  const X=mapX,Z=mapZ;
  const line=(points,color,w)=>{
    g.strokeStyle=color;g.lineWidth=w;g.beginPath();
    points.forEach(([x,z],i)=>i?g.lineTo(X(x),Z(z)):g.moveTo(X(x),Z(z)));
    g.stroke();
  };
  const oval=(x,z,w,h,color)=>{
    g.fillStyle=color;g.beginPath();g.ellipse(X(x),Z(z),w*1.35,h*1.35,0,0,Math.PI*2);g.fill();
  };
  const shape=(points,color,edge,w=2)=>{
    g.beginPath();points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));
    g.closePath();g.fillStyle=color;g.fill();
    if(edge){g.lineWidth=w;g.strokeStyle=edge;g.stroke();}
  };
  function draw(goal,air){
    const grass=g.createLinearGradient(0,0,48,300);
    grass.addColorStop(0,'#88ac88');grass.addColorStop(.55,'#99c180');grass.addColorStop(1,'#e6d994');
    g.fillStyle=grass;g.fillRect(0,0,300,300);
    g.lineJoin=g.lineCap='round';
    oval(56,-86,43,44,'#aea8bd');
    oval(6,-107,45,29,'#ddc492');
    oval(47,-23,34,32,'#6d9c6e');
    oval(0,14,53,35,'#c7d67f');
    for(let i=0;i<64;i++){
      const x=150+146*Math.cos(i*2.39),y=150+151*Math.sin(i*2.39),s=16+i%11;
      shape([[x-s,y+s],[x,y-s],[x+s,y+s]],i%2?'#63956c':'#80a184');
    }
    for(const a of PATHS){line(a,'#9b8c5a',6);line(a,'#fff0c1',4);}
    oval(LAKE.x,LAKE.z,LAKE.rx+3,LAKE.rz+3,'#f1deab');
    oval(LAKE.x,LAKE.z,LAKE.rx,LAKE.rz,'#458faa');
    oval(LAKE.x,LAKE.z-1,LAKE.rx-3,LAKE.rz-3,'#63bccc');
    for(const b of BRIDGES)line([b.a,b.b],'#8a5c43',5);
    for(const [x,z] of [[-60,-49],[-49,-42],[-41,-54]])line([[x,z],[x+7,z]],'#ceefeb',2.4);
    for(const [x,z] of [[32,-36],[52,-35],[42,-17],[63,-17],[-73,-8],[-59,2],[-39,-99],[-47,-90]]){
      const a=X(x),b=Z(z);
      shape([[a-10,b+8],[a,b-12],[a+10,b+8]],'#2f7352','#a5c777');
    }
    for(const [a,b] of [[224,59],[245,70],[207,84]]){
      shape([[a-18,b+13],[a,b-13],[a+18,b+13]],'#74688f','#e4d7ed');
      shape([[a-8,b],[a,b-13],[a+8,b]],'#f6f1e2');
    }
    for(const [a,b] of [[138,49],[155,41],[172,49]]){
      shape([[a-7,b],[a+7,b],[a+7,65],[a-7,65]],'#fff4d6','#86552b');
      shape([[a-11,b],[a,b-14],[a+11,b]],'#ac594d','#fce098');
    }
    paintGarden(g,X,Z,true);
    if(state.crystals.length===CRYSTALS.length){
      const path=rainbowPath.map(v=>[v.x,v.z]);
      line(path,'#a94db4',8);line(path,'#ffb167',5);line(path,'#fff6bd',2);
    }
    if(air){
      for(const [i,a] of islands.entries()){
        oval(a.x,a.z,a.r,a.r,'#ecfbff');oval(a.x,a.z,a.r-2,a.r-2,'#83ba9f');
        oval(a.x,a.z,4,4,state.quests.includes('bell'+i)?'#ffef88':'#863065');
      }
      return;
    }
    const target=[...landmarks,...ITEMS].find(a=>a.id===goal);
    if(target){oval(target.x,target.z,6,6,'#ffe58f');oval(target.x,target.z,3,3,'#9b2861')}
    for(const a of CRYSTALS){
      if(state.crystals.includes(a.id))continue;
      const x=X(a.x),y=Z(a.z);
      if(a.id===goal){oval(a.x,a.z,14,14,'#fff6ac');oval(a.x,a.z,11,11,'#805237');}
      shape([[x,y-10],[x+8,y],[x,y+10],[x-8,y]],a.color,'#433544',3);
    }
  }
  return (p,goal)=>{
    const stamp=String(p.air)+state.quests.length+state.crystals.join(',')+':'+(goal||'');
    if(stamp!==previous){draw(goal,p.air);previous=stamp;}
    const pos='translate('+((X(p.x)/3).toFixed(2))+'%, '+((Z(p.z)/3).toFixed(2))+'%)';
    const turn='rotate('+(-p.yaw).toFixed(3)+'rad)';
    if(pose===pos+turn)return;
    pin.style.transform=pos;
    pin.firstElementChild.style.transform=turn;
    pose=pos+turn;
  };
}
