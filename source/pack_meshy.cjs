// Convert the approved Meshy swatches to local, mipmapped WebGL assets.
// Run with Node 24 and ImageMagick. Supply a folder of the original PNGs.
const {execFileSync}=require('node:child_process');
const fs=require('node:fs'),path=require('node:path');
const input=process.argv[2],output=path.resolve(__dirname,'../dist/assets');
const convert=(...args)=>execFileSync('convert',args,{maxBuffer:10e6});
const surfaces={
  saddle:[768,'#33326b'],oak:[832,'#bb905f'],gem:[512,'#e1e2e8'],mane:[640,'#f3edde'],
  velvet:[640,'#71c6bb'],metal:[512,'#ffe9b7'],stone:[768,'#dac399'],
  felt:[640,'#8fa96a'],boots:[640,'#955536'],mantle:[768,'#473787'],wing:[640,'#eadffe'],
  pearl:[448,'#ffdeda'],chest:[512,'#ba8542'],cap:[512,'#ba5032'],scales:[768,'#84c4ee']
};
for(const name of ['ruby','amber','citrine','jade','aquamarine','sapphire','amethyst']){
  surfaces[name]=[448,'#e2e2e2'];
}
for(const [id,[width,ground]] of Object.entries(surfaces)){
  const src=path.join(input,id+'.png');
  if(!fs.existsSync(src))continue;
  const [w,h]=execFileSync('identify',['-format','%w %h',src],{encoding:'utf8'}).split(' ').map(Number);
  const a=convert(src,'-alpha','extract','-depth','8','gray:-');
  let left=w,top=h,right=0,bottom=0,n=0;
  for(let i=0;i<a.length;i++)if(a[i]>48){
    const x=i%w,y=Math.floor(i/w);
    if(x<left)left=x;if(y<top)top=y;
    if(x>right)right=x;if(y>bottom)bottom=y;
    n++;
  }
  if(n<100){console.log(id,'no usable material');continue;}
  const radius=Math.min(right-left,bottom-top)/2;
  const size=Math.floor(radius*1.79);
  const x=Math.ceil((right+left-size)/2),y=Math.ceil((bottom+top-size)/2);
  const filename=path.join(output,'m-'+id+'.webp');
  convert(src,'-crop',size+'x'+size+'+'+x+'+'+y,'+repage','-background',ground,'-alpha','remove',
    '-alpha','off','-resize',width+'x'+width+'>','-strip','-quality','90',filename);
  console.log(id,Math.round(100*n/a.length)+'%',size,x,y,fs.statSync(filename).size);
}
