// Original, seeded colour/alpha textures. Requires @napi-rs/canvas.
// Run from the project root using node source/make_foliage.cjs.
const {createCanvas}=require('@napi-rs/canvas');
const fs=require('node:fs');
let seed=78115;
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
const tau=2*Math.PI;
const rgb=(r,g,b)=>'rgb('+[r,g,b].map(n=>Math.max(0,Math.min(255,Math.round(n)))).join(',')+')';
function paint(name,size,draw){
  const c=createCanvas(size,size),g=c.getContext('2d');
  g.lineCap='round';draw(g,size);
  fs.writeFileSync('dist/assets/'+name+'.webp',c.toBuffer('image/webp',91));
}
function line(g,x,y,x1,y1,w,col){
  g.beginPath();g.moveTo(x,y);g.lineTo(x1,y1);g.lineWidth=w;g.strokeStyle=col;g.stroke();
}
function leaf(g,x,y,theta,len,w,hue,br){
  g.save();g.translate(x,y);g.rotate(theta);g.scale(len,w);
  const c=g.createLinearGradient(0,-1,.4,1);
  c.addColorStop(0,rgb(81*br+hue,123*br,45*br));
  c.addColorStop(.51,rgb(148*br+hue,177*br,83*br));
  c.addColorStop(.56,rgb(95*br+hue,143*br,54*br));
  c.addColorStop(1,rgb(66*br+hue,104*br,44*br));
  g.beginPath();g.moveTo(0,0);g.bezierCurveTo(.27,-1.34,.66,-1.12,1,0);g.bezierCurveTo(.66,1.10,.26,1.21,0,0);
  g.fillStyle=c;g.fill();
  line(g,.03,0,.92,0,.036,'rgba(239,234,137,.55)');
  for(let i=0;i<4;i++)for(let d of [-1,1])line(g,.10+.16*i,0,.32+.16*i,d*(.70-i*.07),.016,'rgba(231,233,193,.32)');
  g.restore();
}
paint('boxwood',768,(g,n)=>{
  g.fillStyle='#192e19';g.fillRect(0,0,n,n);
  for(let i=0;i<1760;i++){
    const x=rnd()*n,y=rnd()*n,a=rnd()*tau,len=16+24*rnd(),spread=6+14*rnd();
    const hue=25*rnd()-16,br=(.35+.6*rnd())*(.70+.30*i/1760);
    const layers=Array.from({length:5},(_,k)=>[a+k*2.39,len*(.56+.61*rnd()),5+rnd()*7,.61+rnd()*.85]);
    for(let dx of [-n,0,n])for(let dy of [-n,0,n]){
      const u=x+dx,v=y+dy;if(u< -66||v< -66||u>n+66||v>n+66)continue;
      g.beginPath();g.ellipse(u,v,spread+4,spread+5,a,0,tau);g.fillStyle='rgba(6,23,6,.41)';g.fill();
      for(const [angle,l,w,b] of layers)leaf(g,u,v,angle,l,w,hue,b*br);
    }
  }
});
paint('spruce',512,g=>{
  // A branch points from the bottom of the texture to the top.
  function twig(x,y,a,l,thick,detail,light){
    const c=Math.cos(a),s=Math.sin(a);
    line(g,x,y,x+c*l,y+s*l,thick,'#594e30');
    for(let i=0;i<detail;i++){
      const t=(i+.3)/detail,X=x+t*c*l,Y=y+t*s*l;
      for(let d of [-1,1]){
        const b=a+d*(.40+.74*rnd())+(t-.5)*.24;
        if(thick>2)twig(X,Y,b,l*(.035+.39*(1-t)**.74)*(.64+.55*rnd()),thick*.38,thick>5?13:14,light*(.74+.43*rnd()));
        else{
          const len=6+12*rnd(),k=light*(.50+rnd()*.87)*(.69+.31*t);
          line(g,X,Y,X+len*Math.cos(b),Y+len*Math.sin(b),1.85,rgb(64*k,104*k,61*k));
        }
      }
    }
  }
  twig(256,489,-Math.PI/2,469,9,16,1.11);
});
paint('broadleaf',512,g=>{
  for(let i=0;i<35;i++){
    const a=tau*rnd(),d=Math.sqrt(rnd())*179,x=256+d*Math.cos(a),y=242+d*Math.sin(a);
    line(g,250,391,x,y,3,'#554c2f');
    for(let j=0;j<21;j++){
      const b=tau*rnd(),r=30*rnd();
      leaf(g,x+r*Math.cos(b),y+r*Math.sin(b),b,20+32*rnd(),7+12*rnd(),rnd()*17-12,.4+rnd()*.68);
    }
  }
});
