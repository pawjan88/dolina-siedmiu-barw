import * as T from 'three';

// Build crossed, alpha-tested sprays once per tree variety. Geometry stays
// in the local coordinates of the Blender canopy and shares its instance.
export function canopy(name,far,light=false){
  const pine=name.includes('Iglak');
  let random=31673+Number(name.slice(-1))*7835;
  const rand=()=>((random=Math.imul(random,1664525)+1013904223>>>0)/4294967296);
  const pts=[],uv=[],norm=[],rgb=[],indices=[];
  const vec=(x,y,z)=>new T.Vector3(x,y,z);
  function card(base,tip,edge,n,l){
    const i=pts.length/3,across=edge.clone().normalize();
    const shade=pine?[.86,1.08,1.01]:[1.06,1.05,.87];
    // The alpha mask on the spruce texture starts at 17.6% and
    // ends at 80.9%. Trim transparent corners, leaving a mipmap gutter.
    const inset=pine&&!far?.105:0;
    const left=n.clone().addScaledVector(across,-.245).normalize();
    const right=n.clone().addScaledVector(across,.245).normalize();
    for(const [u,v] of [[inset,0],[1-inset,0],[1-inset,1],[inset,1]]){
      const mult=(v?1.13:.64)*l;
      pts.push(...(v?tip:base).clone().addScaledVector(edge,u-.5).toArray());
      uv.push(u,v);
      norm.push(...left.clone().lerp(right,u).toArray());
      rgb.push(...shade.map(a=>a*mult));
    }
    indices.push(i,i+1,i+2,i,i+2,i+3);
  }
  if(pine){
    const tiers=light?6:far?10:17;
    const colour=.78+.44*rand();
    for(let i=0;i<tiers;i++){
      const t=i/tiers;
      const h=.31+t*.72;
      const radius=.217*(1-t)**.78+.018;
      const count=Math.floor((light?5:far?6:9)-t*(light?2:3)),phase=rand()*6.28;
      for(let j=0;j<count;j++){
        const a=phase+6.283*(j+rand()*.32)/count,x=Math.cos(a),z=Math.sin(a);
        const length=radius*(.86+.34*rand()),y=h+rand()*.037;
        const tip=vec(x*length,y+(.065*t-.105)*(1-t)+.014,z*length);
        const side=vec(-z,0,x),base=vec(-x*.012,y,-z*.012);
        const n=vec(x,.67,z),l=(.59+.60*t+.33*rand())*colour;
        card(base,tip,side.clone().multiplyScalar(length*(light?1.66:1.25)),n,l);
        if(!far||j%(light?3:2)===0)card(base,tip,side.multiplyScalar(rand()*.082-.041).add(vec(0,length*.75,0)),n,l);
      }
    }
    for(let i=0;i<3;i++)card(vec(0,.88,0),vec(0,1.095,0),vec(.126*Math.cos(i),0,.126*Math.sin(i)),vec(0,1,0),colour);
  }else{
    const count=light?14:far?27:101,variation=.74+.48*rand();
    for(let i=0;i<count;i++){
      const a=i*2.39996,vertical=1-2*(i+.5)/count;
      const r=Math.sqrt(1-vertical*vertical),x=r*Math.cos(a),z=r*Math.sin(a);
      const n=vec(x,vertical+.37,z);
      const l=(.92+.40*vertical+.25*rand())*variation;
      const length=(light?.52:far?.44:.26)*(.76+rand()*.52);
      const center=vec(x*(.18+.09*rand()),.758+vertical*.168,z*(.18+.09*rand()));
      const up=vec(x*.45,1,z*.45).normalize().multiplyScalar(length*.5);
      const base=center.clone().sub(up),tip=center.clone().add(up);
      card(base,tip,vec(-Math.sin(a),.25*rand(),Math.cos(a)).multiplyScalar(length),n,l);
      if(!far)card(base,tip,vec(x,.19,z).multiplyScalar(length),n,l);
    }
  }
  const geo=new T.BufferGeometry();
  for(const [key,data] of [['position',pts],['uv',uv],['color',rgb],['normal',norm]])
    geo.setAttribute(key,new T.Float32BufferAttribute(data,key==='uv'?2:3));
  geo.setIndex(indices);return geo;
}
