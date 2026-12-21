// Map one leaf onto each curved wing. U spans its width, V runs from the stem to the tip.
const {createCanvas}=require('@napi-rs/canvas');
const canvas=createCanvas(512,1024),c=canvas.getContext('2d');

const g=c.createLinearGradient(380,1024,180,0);
for(const [v,col] of [[0,'#247896ec'],[.26,'#61f5ecd4'],[.46,'#aff8ffa1'],[.63,'#adb4ffb9'],[.82,'#c379fbd4'],[1,'#ffb0ddbe']])g.addColorStop(v,col);
c.fillStyle=g;c.fillRect(0,0,512,1024);
const glass=c.createLinearGradient(0,0,512,0);
for(const [v,col] of [[0,'#501f7e99'],[.08,'#f195ff33'],[.4,'#ffe2e624'],[.63,'#71deff44'],[.86,'#fff9cb66'],[1,'#befdff99']])glass.addColorStop(v,col);
c.fillStyle=glass;c.fillRect(0,0,512,1024);
let seed=311;function rnd(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;}
function vein(x,y,pts,width){
  c.beginPath();c.moveTo(x,y);
  for(let i=0;i<pts.length;i+=6)c.bezierCurveTo(...pts.slice(i,i+6));
  for(const [w,col] of [[3,'#89404c66'],[1.9,'#ffd165ff'],[.78,'#fffbd7']]){
    c.strokeStyle=col;c.lineWidth=w*width;c.stroke();
  }
}
for(let j=0;j<5;j++){
 const y=798-j*151,x=279-25*j;
 vein(x,y,[x-85,y-95,110,y-14,0,y-185],2.35);
 vein(x,y+30,[x+70,y-185,430,y-100,512,y-257],2.9);
 vein(x-80,y-50,[x-149,y-102,112,y-132,85,y-183],1.3);
}
vein(247,1024,[348,678,135,380,194,0],4.2);
vein(20,1024,[32,628,13,267,36,0],7);
vein(488,1024,[466,685,506,325,479,0],9);
vein(200,1024,[70,840,103,463,41,390],2);
vein(285,1024,[373,791,412,588,483,440],3);
for(let i=0;i<1780;i++){
 const x=rnd()*512,y=rnd()*1024,r=.6+1.9*rnd()**4;
 c.fillStyle=rnd()>.4?'#fffbd4ac':'#ffffff77';c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}
for(let j=0;j<33;j++){
 const x=rnd()*482+15,y=rnd()*885+70,r=5+rnd()*14;
 c.shadowColor='#fffac7';c.shadowBlur=18;c.fillStyle='#fffee4';c.beginPath();
 for(let i=0;i<8;i++){let a=Math.PI*i/4;c.lineTo(x+Math.sin(a)*r*(i%2?.28:1.55),y+Math.cos(a)*r*(i%2?.17:1));}c.fill();c.shadowBlur=0;
}
require('fs').writeFileSync(__dirname+'/../dist/assets/wings.webp',canvas.toBuffer('image/webp',86));
