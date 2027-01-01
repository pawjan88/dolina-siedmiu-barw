import { hedgeClearance } from './garden.js';
import {WATER,ground,inside} from './valley.js';

// Flood from the treasure so the rider can leave the trail anywhere, turn
// around and rejoin it. This field is only built when the player asks.
const cols=185,rows=206,total=cols*rows;
const idx=(x,z)=>Math.round(x)+92+(Math.round(z)+142)*cols;
const X=i=>i%cols-92,Z=i=>Math.floor(i/cols)-142;
const offsets=[1,-1,cols,-cols,cols+1,cols-1,-cols+1,-cols-1];
export function trailField(objects){
  const closed=new Uint8Array(total),next=new Int32Array(total),queue=new Int32Array(total);
  for(let i=0;i<total;i++){
    const x=X(i),z=Z(i);
    // Trails stay on land, but deep water (2) still leads a swimmer ashore.
    if(!inside(x,z)||hedgeClearance(x,z)<.82)closed[i]=1;
    else if(ground(x,z).y<-.37)closed[i]=2;
  }
  for(const o of objects){
    // Leave room to steer the full length of Iskra around trees and crystal spires.
    const r=o.r+(o.kind==='rock'&&o.height>1.3&&o.r<1?1.95:o.kind==='tree'?1.39:.77);
    for(let j=Math.ceil(o.z-r);j<=o.z+r;j++)for(let i=Math.ceil(o.x-r);i<=o.x+r;i++){
      if(inside(i,j)&&(i-o.x)**2+(j-o.z)**2<=r*r)closed[idx(i,j)]=1;
    }
  }
  function nearest(x,z,connected){
    let best=-1,d=Infinity;
    for(let j=Math.floor(z)-5;j<=z+5;j++)for(let i=Math.floor(x)-5;i<=x+5;i++){
      if(!inside(i,j))continue;
      const k=idx(i,j),q=(i-x)**2+(j-z)**2;
      if(q<d&&(connected?next[k]>=0:!closed[k])){best=k;d=q;}
    }
    return best;
  }
  return {
    set(target){
      next.fill(-1);
      const start=nearest(target.x,target.z,false);
      if(start<0)return false;
      next[start]=start;queue[0]=start;
      let count=1;
      for(let i=0;i<count;i++){
        const a=queue[i];
        for(const off of offsets){
          const k=a+off;
          if(closed[k]||next[k]>=0)continue;
          if(Math.abs(off)>1&&Math.abs(off)!==cols&&(closed[a+X(k)-X(a)]||closed[a+(Z(k)-Z(a))*cols]))continue;
          queue[count++]=k;next[k]=a;
        }
      }
      // Continue from every shore at once, so each way out is the shortest.
      for(let i=0;i<count;i++){
        const a=queue[i];
        for(const off of offsets){
          const k=a+off;
          if(closed[k]!==2||next[k]>=0)continue;
          if(Math.abs(off)>1&&Math.abs(off)!==cols&&(closed[a+X(k)-X(a)]===1||closed[a+(Z(k)-Z(a))*cols]===1))continue;
          queue[count++]=k;next[k]=a;
        }
      }
      return true;
    },
    route(p,max=36){
      let a=nearest(p.x,p.z,true);
      const pts=[];
      for(let n=0;a>=0 && n<max;n++){
        const x=X(a),z=Z(a);
        const g=ground(x,z);
        pts.push({x,z,y:g.deep?WATER:g.y});
        if(a===next[a])break;
        a=next[a];
      }
      return pts;
    }
  };
}
