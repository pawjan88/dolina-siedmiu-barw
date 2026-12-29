import {REGIONS,distance,smooth} from './valley.js';

// How strongly each region colours the grass at a point: forest floor, meadow,
// crystal gravel and castle lawn. The wobble keeps the borders irregular.
const reach=[[1,12,43],[0,14,46],[3,10,37],[4,9,31]];
export function landAt(x,z){
  const wobble=4.5*Math.sin(x*.13+z*.07)+3*Math.sin(z*.21-x*.09);
  const list=reach.map(([i,near,far])=>1-smooth(near,far,distance(x,z,REGIONS[i])+wobble));
  const sum=Math.max(1,list.reduce((a,b)=>a+b));
  return list.map(v=>v/sum);
}
// Shared by the detailed and the light ground material. `far` runs from 0 next
// to the rider to 1 in the distance, where the tiles would read as a grid.
export const landShader=`
uniform sampler2D uLand;varying vec4 vLand;
float landHash(vec2 p){p=fract(p*vec2(.1031,.1130));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float landNoise(vec2 p){
  vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(landHash(i),landHash(i+vec2(1.,0.)),f.x),mix(landHash(i+vec2(0.,1.)),landHash(i+vec2(1.,1.)),f.x),f.y);
}
vec3 landPattern(vec2 uv){return texture2D(uLand,uv*.86).rgb;}
vec3 landColour(vec3 grass,vec3 pattern,vec2 uv,float far){
  float broad=landNoise(uv*.23+7.),patches=landNoise(uv.yx*.71+3.);
  float shade=broad*.62+patches*.38;
  // Fade the repeating tile towards its mean and let the broad patches lead.
  grass=mix(grass,vec3(.150,.165,.013),far*.88);
  grass*=mix(vec3(.74,.84,.86),vec3(1.24,1.17,1.02),shade);
  vec3 q=mix(pattern,vec3(.45,.36,.47),far*.92);
  vec3 forest=mix(vec3(.030,.048,.014),mix(vec3(.130,.205,.034),vec3(.205,.128,.048),smoothstep(.42,.72,patches)),q.r*1.35);
  vec3 meadow=grass*vec3(.86,1.30,1.25)*(.42+1.55*min(q.g,.78));
  vec3 petals=mix(vec3(.86,.83,.74),vec3(.80,.36,.56),step(.55,landNoise(uv*2.3)));
  meadow=mix(meadow,petals,smoothstep(.84,.95,q.g)*.85);
  vec3 gravel=mix(vec3(.085,.078,.105),vec3(.60,.56,.63),q.b);
  float stones=smoothstep(.30,.62,broad*.55+patches*.45+q.b*.13);
  vec3 lawn=grass*vec3(.80,1.24,1.55)*(.55+1.05*min(q.g,.78));
  vec3 c=grass;
  c=mix(c,forest,vLand.x*.84);
  c=mix(c,meadow,vLand.y*.88);
  c=mix(c,gravel,vLand.z*stones*.88);
  return mix(c,lawn,vLand.w*.8);
}
`;
// Plants pick up the mood of the ground below them.
const tints=[[.74,.90,.78],[1.04,1.04,.92],[.90,.90,1.04],[.92,1.03,.94]];
export function plantTint(colour,x,z){
  const k=landAt(x,z),rest=1-k.reduce((a,b)=>a+b);
  const t=[0,1,2].map(c=>rest+k.reduce((sum,v,i)=>sum+v*tints[i][c],0));
  colour.r*=t[0];colour.g*=t[1];colour.b*=t[2];
  return colour;
}
