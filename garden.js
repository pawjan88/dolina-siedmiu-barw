import { GARDEN } from './landmarks.js';

// North in Blender is -Z in the game. Use the same exported spans for the
// walls, entry pillars, paths, navigation and both maps.
const [west,south,east,north]=GARDEN.bounds;
export const gardenDistance=(x,z)=>Math.max(west-x,x-east,z+south,-z-north);
export const posts=GARDEN.gates.flatMap(([x,y])=>[-3,3].map(d=>y===south?[x+d,y]:[x,y+d]));
// Keep the carved columns as slim as the ends of the hedges. A mounted
// rider needs the full width of a passage to turn around at a gate.
export const gateRadius=GARDEN.radius+.06;
export function fitGatePosts(positions){
  for(let i=0;i<positions.length;i+=3){
    const x=positions[i],z=positions[i+2];
    for(const [a,b] of posts){
      if((x-a)**2+(z+b)**2>1.3)continue;
      const scale=GARDEN.radius/1.06;
      positions[i]=a+(x-a)*scale;
      positions[i+2]=-b+(z+b)*scale;
      break;
    }
  }
}
const spans=GARDEN.walls.map(([a,b,c,d])=>[a,-d,c,-b]);
export const riderRadius=.54;
export function hedgeClearance(x,z){
  if(gardenDistance(x,z)>4)return Infinity;
  let gap=Infinity;
  for(const [left,top,right,bottom] of spans){
    const dx=Math.max(left-x,x-right)-GARDEN.radius;
    const dz=Math.max(top-z,z-bottom)-GARDEN.radius;
    gap=Math.min(gap,dx>0&&dz>0?Math.hypot(dx,dz):Math.max(dx,dz));
  }
  for(const [a,b] of posts)gap=Math.min(gap,Math.hypot(x-a,z+b)-gateRadius);
  return gap;
}

// A saved position from the old layout can now fall inside a hedge.
// Move only that position to the closest free space, retaining the direction.
export function gardenSafePlace(point){
  if(hedgeClearance(point.x,point.z)>=riderRadius)return point;
  let nearest=null,min=Infinity;
  for(let dx=-12;dx<=12;dx++)for(let dz=-12;dz<=12;dz++){
    const x=point.x+dx*.25,z=point.z+dz*.25,r=dx*dx+dz*dz;
    if(r<min&&hedgeClearance(x,z)>riderRadius+.3){
      min=r;nearest={x,z,yaw:point.yaw};
    }
  }
  return nearest||{x:29,z:-101,yaw:0};
}
export function gardenObstacles(line,put){
  for(const wall of GARDEN.walls)line(...wall,GARDEN.radius,GARDEN.height,'hedge');
  for(const [x,y] of posts)put(x,-y,gateRadius,5.25,'hedge');
}

export function paintGarden(g,X,Z,small=false){
  g.save();
  g.fillStyle='#edda9f';
  g.fillRect(X(west),Z(-north),X(east)-X(west),Z(-south)-Z(-north));
  g.lineCap='square';g.strokeStyle='#30613c';g.lineWidth=small?3.2:4.7;
  g.beginPath();
  for(const [x,y,u,v] of GARDEN.walls){
    g.moveTo(X(x),Z(-y));g.lineTo(X(u),Z(-v));
  }
  g.stroke();
  if(!small){
    g.strokeStyle='#80a846';g.lineWidth=1.7;g.stroke();
    g.fillStyle='#ad742e';
    for(const [x,y] of posts)g.fillRect(X(x)-2.5,Z(-y)-2.5,5,5);
  }
  g.restore();
}

// Expanded by the maximum leaf jitter of the Blender model.
export const gardenBoxes=[
  ...spans.map(([l,t,r,b])=>({x:(l+r)/2,z:(t+b)/2,w:(r-l)/2+GARDEN.radius+.06,d:(b-t)/2+GARDEN.radius+.06,r:0})),
  ...posts.map(([x,y])=>({x,z:-y,r:gateRadius}))
];
