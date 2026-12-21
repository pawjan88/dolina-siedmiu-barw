import {createCanvas} from '@napi-rs/canvas';
import {writeFileSync} from 'node:fs';
let seed=78736;
const rng=()=>((seed=Math.imul(seed,1664525)+1013904223)|0)>>>0;
const rand=()=>rng()/4294967296;
const canvas=createCanvas(1024,512),ctx=canvas.getContext('2d');
const gradient=ctx.createLinearGradient(0,512,0,45);
gradient.addColorStop(0,'#363e18');gradient.addColorStop(.28,'#65722a');
gradient.addColorStop(.66,'#96a53c');gradient.addColorStop(1,'#e1bd64');
for(let i=0;i<340;i++){
 const x=rand()*732+135,len=(.12+rand()**1.5*.85)*(1-.29*Math.abs(x-512)/512),y=528-len*500,
 dx=(rand()-.5)*223*len+(x-512)*.11,width=1+rand()*4.1;
 ctx.globalAlpha=.88+rand()*.12;ctx.fillStyle=gradient;
 ctx.beginPath();ctx.moveTo(x-width,538);ctx.quadraticCurveTo(x+dx*.2,500-len*290,x+dx,y);
 ctx.quadraticCurveTo(x+dx*.2+width,500-len*290,x+width,538);ctx.fill();
 if(len>.59&&rand()>.69){
  for(let j=0;j<20;j++){
   const h=j*2.7;
   ctx.fillStyle=rand()<.7?'#d7c271':'#efda89';ctx.beginPath();
   ctx.ellipse(x+dx-h*dx*.004+(j%2-0.5)*5,y+h,1.35,6,(j%2-.5)*.8+dx*.003,0,Math.PI*2);ctx.fill();
  }
 }
}
writeFileSync(new URL('../dist/assets/meadow.png',import.meta.url),canvas.toBuffer('image/png'));
