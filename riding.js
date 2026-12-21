import { gardenBoxes } from './garden.js';
import { inside, height, ground, direction } from './valley.js';

// Local forward distance, height and radius in the animated GLB. Overlapping
// disks leave room for the swinging tail, the rider's knees and the muzzle.
export const horseScale=.90;
const body=[
  [0,1.55,.79],[.61,1.62,.76],[-.61,1.42,.78],
  [1.18,2.1,.71],[-1.20,1.24,.75],[1.68,2.65,.60],
  [-1.84,.85,.69],[2.05,2.48,.46]
];
const cell=(x,z)=>Math.floor(x/5)+256*Math.floor(z/5);
const rigid=o=>o.kind==='tree'||o.kind==='wall'||(o.kind==='rock'&&o.height>1.3);
export function createRiderCollider(objects){
  const grid=new Map();
  const low=objects.filter(o=>!rigid(o)&&o.kind!=='hedge');
  function add(shape,x,z,w,d){
    for(let i=Math.floor((x-w-4)/5);i<=Math.floor((x+w+4)/5);i++)
      for(let j=Math.floor((z-d-4)/5);j<=Math.floor((z+d+4)/5);j++){
        const key=i+256*j;
        if(!grid.has(key))grid.set(key,[]);
        grid.get(key).push(shape);
      }
  }
  for(const o of objects)if(rigid(o)){
    const r=o.kind==='tree'?o.r*1.14+.09:o.kind==='rock'&&o.r<1?o.r+.32:o.r+.04;
    add({...o,r,top:height(o.x,o.z)+o.height},o.x,o.z,r,r);
  }
  for(const o of gardenBoxes){
    add(o,o.x,o.z,o.w||o.r,o.d||o.r);
  }
  // Project a candidate pose out of contacts along the surface normals.
  // Rectangles have uninterrupted sides, including at the ends of spans.
  function solve(x,z,yaw,pitch,deck,limit=0){
    const shapes=grid.get(cell(x,z));
    const x0=x,z0=z,dir=direction(yaw),c=Math.cos(pitch),s=Math.sin(pitch);
    const floor=deck?ground(x,z,true,true).y:-Infinity;
    if(shapes)for(let iteration=0;iteration<10;iteration++){
      let hit=false;
      for(const [a,h,size] of body){
        const offset=(a*c-h*s)*horseScale;
        const rad=size*horseScale;
        for(const o of shapes){
          if(deck&&o.top!==undefined&&floor>o.top+.30)continue;
          let dx=x+dir.x*offset-o.x,dz=z+dir.z*offset-o.z;
          let reach=rad+o.r;
          if(o.w){
            dx-=Math.max(-o.w,Math.min(o.w,dx));
            dz-=Math.max(-o.d,Math.min(o.d,dz));
          }
          if(Math.abs(dx)>=reach||Math.abs(dz)>=reach)continue;
          const sq=dx*dx+dz*dz;
          if(sq>=reach*reach)continue;
          if(!limit||sq<1e-10)return null;
          const k=(reach+.002)/Math.sqrt(sq)-1;
          x+=dx*k;z+=dz*k;hit=true;
          if((x-x0)**2+(z-z0)**2>limit*limit)return null;
        }
      }
      if(!hit)break;
      if(iteration===9)return null;
    }
    return inside(x,z)?{x,z,yaw,pitch}:null;
  }
  // A legacy save may have put part of the old single-point rider inside
  // a trunk. Prefer a short translation, then search nearby open ground.
  function recover(point){
    const {x,z,yaw}=point;
    const free=(a,b)=>ground(a,b).y>.13&&!low.some(o=>(o.x-a)**2+(o.z-b)**2<(o.r+.4)**2);
    const corrected=solve(x,z,yaw,0,false,3);
    if(corrected&&free(corrected.x,corrected.z))return corrected;
    for(let step=1;step<=36;step++)for(let i=0;i<32;i++){
      const a=x+.25*step*Math.sin(i*Math.PI/16),b=z+.25*step*Math.cos(i*Math.PI/16);
      if(free(a,b)&&solve(a,b,yaw,0,false))return {x:a,z:b,yaw};
    }
    return null;
  }
  // Small steps bound both travel and the arc described by the nose on turns.
  function move(p,yaw,pitch,travel,pass){
    let current={x:p.x,z:p.z,yaw:p.yaw,pitch:p.pitch};
    const turn=yaw-p.yaw,tip=pitch-p.pitch;
    const steps=Math.max(1,Math.ceil((Math.abs(travel)+2.5*Math.abs(turn)+3*Math.abs(tip))/.18));
    for(let i=0;i<steps;i++){
      const {x,z,yaw:angle,pitch:slope}=current;
      const aim=angle+turn/steps,lean=slope+tip/steps;
      const f=direction(aim),dx=f.x*travel/steps,dz=f.z*travel/steps;
      const pose=(a,b,heading=aim,tilt=lean)=>{
        const test=solve(a,b,heading,tilt,p.deck,.22);
        return test&&pass(test.x,test.z,x,z)?test:null;
      };
      current=pose(x+dx,z+dz)||
        (Math.abs(dx)>.001&&pose(x+dx,z))||
        (Math.abs(dz)>.001&&pose(x,z+dz))||
        pose(x,z)||pose(x,z,aim,slope)||current;
    }
    Object.assign(p,current);
  }
  return {low,solve,recover,move};
}
