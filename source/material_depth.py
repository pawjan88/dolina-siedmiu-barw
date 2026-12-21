"""Pack linear Poly Haven AO, roughness and height into the game's WebP data maps."""
from pathlib import Path
import sys
from PIL import Image,ImageStat
from urllib.request import urlopen
import json,io
families={'grass':'aerial_grass_rock','rock':'rock_boulder_cracked','bark':'bark_brown_02',
          'sand':'sandy_gravel','wall':'castle_brick_02_white'}
out=Path(__file__).resolve().parents[1]/'dist'/'assets'
for name,asset in families.items():
    def get(kind,resolution=1):
        if len(sys.argv)>1:
            raw=Path(sys.argv[1])
            base='castle_brick_02_white' if name=='wall' else name
            f=(base+'-'+kind if kind!='Rough' or name=='wall' else f'{name}-rough-{resolution}k')+'.jpg'
            return Image.open(raw/f).convert('L')
        info=json.load(urlopen('https://api.polyhaven.com/files/'+asset))
        return Image.open(io.BytesIO(urlopen(info[kind][str(resolution)+'k']['jpg']['url']).read())).convert('L')
    def balance(img,gain,center):
        avg=ImageStat.Stat(img).mean[0]
        return img.point(lambda x:(x-avg)*gain+center)
    ambient=balance(get('AO'),1.4,222)
    relief=balance(get('Displacement'),2.15 if name!='sand' else 3.4,128)
    for k in ([2,4] if name in ['grass','bark'] else [2]):
        rough=get('Rough',k)
        f=out/('wall-Rough.webp' if name=='wall' else f'{name}-rough-{k}k.webp')
        old=f.stat().st_size
        packed=Image.merge('RGB',(ambient.resize(rough.size),rough,relief.resize(rough.size)))
        packed.save(f,quality=84 if k==2 else 81,method=5)
        print(f.name,old,f.stat().st_size,flush=True)
