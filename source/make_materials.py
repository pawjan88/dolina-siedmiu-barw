"""Generate seamless directional fur and woven textile PBR maps."""
import numpy as np
from PIL import Image
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'dist'/'assets'
for size in [2048,4096]:
    rng=np.random.default_rng(128)
    x=np.arange(size,dtype=np.float32)[None,:]*2*np.pi/size
    y=x.T
    hair=np.sin(x*214+4*np.sin(y*7+x*3)+.8*np.sin(y*43+x*4))
    hair=(hair*.44+np.sin(x*524+2*np.sin(y*8+x*2))*.30+np.sin(x*27+y*4)*.26)
    grain=rng.normal(0,.085,(size,size)).astype(np.float32)
    height=.27*hair+grain*.13
    base=(240+hair*12+grain*11).clip(0,255).astype('uint8')
    rough=(193+hair*21+grain*23).clip(0,255).astype('uint8')
    dx=(np.roll(height,1,1)-np.roll(height,-1,1))*87
    dy=(np.roll(height,1,0)-np.roll(height,-1,0))*31
    normal=np.stack([(128+dx).clip(0,255),(128+dy).clip(0,255),np.full_like(height,249)],-1).astype('uint8')
    for key,arr in [('color',base),('normal',normal),('rough',rough)]:
        Image.fromarray(arr).save(out/f'fur-{key}-{size//1024}k.webp',quality=84)
    if size==2048:
        weave=(np.sin(x*160)*np.cos(y*160)*.5+np.cos(x*320)*.25+np.sin(y*320)*.25)
        Image.fromarray((225+weave*28+grain*22).clip(0,255).astype('uint8')).save(out/'weave-2k.webp',quality=84)
