"""blender -b Dolina-Siedmiu-Barw.blend -P source/export_valley.py
Bake evaluated Blender geometry into indexed material batches and a shared
height & terrain splat grid. Nothing is written back into the .blend file.
"""
import base64, json, gzip, struct, math, re, bpy
import numpy as np
from pathlib import Path
out=Path(__file__).resolve().parents[1]/'dist'
scene=bpy.context.scene
deps=bpy.context.evaluated_depsgraph_get()
batches={}
crowns={}
hits=[]
paths=[]
markers={}
def get(seq,key,n=3,dtype=np.float32):
    arr=np.empty(len(seq)*n,dtype=dtype)
    seq.foreach_get(key,arr)
    return arr.reshape((-1,n))
def xyz(p):
    return p[:,[0,2,1]]*[1,1,-1]
def flat(v):return [round(float(f),4) for f in v]
def xz(v):return flat([v[0],-v[1]])
def push(key,p,c,i):
    group=batches.setdefault(key, [[],[],[],0])
    group[0].append(p);group[1].append(c);group[2].append(i+group[3]);group[3]+=len(p)
def add(o):
    n=o.name
    if n=='Ocieniony kamień u podnóża.002':return  # Open the cave for the mounted rider.
    if n.startswith('Szlak '):
        paths.append([xz(p.co) for p in o.data.splines[0].bezier_points]);return
    if o.type=='EMPTY':
        markers[n]=xz(o.location);return
    if o.type not in ['MESH','CURVE','FONT'] or o.hide_render:return
    if n.startswith('Dolina ·'):
        h=get(o.data.vertices,'co')[:,2]
        weights=get(o.data.color_attributes['Strefy'].data,'color',4)
        buf=np.zeros((len(h),4),dtype=np.uint8)
        buf[:,:2]=np.round(h*1000).astype('<i2').view('u1').reshape(-1,2)
        buf[:,2:]=np.round(weights[:,:2]*255)
        encoded=base64.b64encode(buf.tobytes()).decode()
        (out/'terrain-data.js').write_text('// Blender · map of heights in mm and two material weights\nexport const data="'+encoded+'";\n')
        return
    if n.startswith(('Łąka · trawy','Podrost','Trawy','Paprocie','Pierzasta','Mgła','Konar drzewa','Lustro jeziora')):return
    x,z=xz(o.location)
    key='decor'
    if n.startswith(('Dąb na skraju','Sosna świerkowa')):
        key='crown'+o.data.name.split(' ·')[0]+o.data.name[-1:]
        crowns.setdefault(key,[]).append(flat([x,o.location.z,z,o.scale.x,o.rotation_euler.z]))
        if key in batches:return
    elif n.startswith('Pień drzewa'):
        hits.append([x,z,round(o.dimensions.x*.44,2),round(o.dimensions.z,2),'tree'])
        key='trunks'
    elif n.startswith('Dąb Lampionów'):
        key='greatOak' if 'korona' not in n else 'leaves'
    elif n.startswith('Lampion · szkło'):key='lamp'+str(int(n.split('.')[-1] if '.' in n else 0)%7)
    elif n.startswith(('Lampion','Linka')):key='lantern'
    elif n.startswith('Łuk fontanny'):key='jet'+n[-1]
    elif n.startswith('Fontanna · tafla'):key='pool'
    elif n.startswith('Fontanna'):key='fountain'
    elif n.startswith('Wodospad · kaskada'):key='falls'
    elif n.startswith('Tęcza'):key='mistbow'
    elif n.startswith('Piana'):key='foam'
    elif n.startswith(('Skupisko kryształów',)):
        key='crystals'
        if o.dimensions.z>1.3: hits.append([x,z,.44,round(o.dimensions.z,2),'rock'])
    elif n.startswith(('Bela','Siano')):key='straw'
    elif n.startswith(('Pasma','Grzbiet')):key='ridges'
    elif n.startswith('Labirynt'):
        key={'szpalery':'hedge','listki':'hedgeLeaves','róże':'hedgeRoses','wejścia':'gardenGates'}[n.split(' · ')[1]]
    elif n.startswith(('Polne','Polana','Kwiaty','Rabaty')):key='flowers'+str(len([k for k in batches if k.startswith('flowers')]))
    elif o.data.name.startswith('Głaz'):
        key='cave' if n.startswith('Grota') else 'rock'
        if n.startswith('Głaz nad') and o.dimensions.z>.78:hits.append([x,z,round(min(o.dimensions.x,o.dimensions.y)*.37,3),round(o.dimensions.z*.6,3),'rock'])
    elif n.startswith(('Mur ','Główny korpus','Wieża ','Baszta ','Złota wieża','Ościeże','Pilastry','Brama główna')):key='stone'
    elif n.startswith(('Most','Zagroda')):key='boards'
    elif n.startswith(('Stajnia','Szyld')):key='stable'
    elif n.startswith(('Dach','Hełm','Okap','Chorągiew','Żebro','Kula pod')):key='roof'
    elif n.startswith('Kamienne płyty'):key='tiles'
    elif n.startswith(('Spoiny','Cios','Kamień z lica','Gzyms','Blanki','Podstawa żywopłotu')):key='details'
    obj=o.evaluated_get(deps)
    dynamic=o.type!='MESH'
    m=obj.to_mesh() if dynamic else o.data
    if not len(m.polygons):return
    pts=get(m.vertices,'co')
    if not key.startswith('crown'):
        w=np.array(o.matrix_world)
        pts=pts@w[:3,:3].T+w[:3,3]
    pts=xyz(pts)
    m.calc_loop_triangles()
    faces=get(m.loop_triangles,'vertices',3,np.int32)
    palette=np.array([ma.diffuse_color[:3] if ma else (.28,.32,.14) for ma in m.materials] or [(.37,.48,.21)])
    mid=get(m.loop_triangles,'material_index',1,np.int32).ravel()
    c=np.empty((len(pts),3))
    c[faces.ravel()]=np.repeat(palette[mid],3,axis=0)
    if key=='leaves' or key.startswith('crownKorona'):
        # Keep whole individual leaves, with the original canopy's clustered distribution.
        step=4 if key=='leaves' else 11
        leaves=pts.reshape(-1,5,3)[::step]
        center=leaves.mean(axis=1,keepdims=True)
        pts=(center+(leaves-center)*(step**.46)).reshape(-1,3)
        c=c.reshape(-1,5,3)[::step].reshape(-1,3)
        faces=(np.array([[0,1,4],[1,2,4],[2,3,4],[3,0,4]])[None,:,:]+5*np.arange(len(leaves))[:,None,None]).reshape(-1,3)
    if key in ('greatOak','trunks','boards','rock','cave','stone'):
        if key in ('trunks','greatOak'):c[:]=[.89,.81,.65]
        if key in ('rock','cave'):c[:]=[.82,.9,.81]
        if key=='stone':c[:]=[1,.9,.72]
    if key=='falls':
        c[:,0]=(np.arange(len(c))%16)/15
        c[:,1]=1-(np.arange(len(c))//16)/38
    push(key,pts,c,faces)
    if dynamic:obj.to_mesh_clear()
for o in sorted(scene.objects,key=lambda o:o.name):
    add(o)
# Vegetation templates are instanced at the original transforms.
meta={'chunks':[], 'crowns':crowns}
buf=bytearray()
for key,(p,c,i,count) in batches.items():
    p=np.concatenate(p);c=np.nan_to_num(np.concatenate(c));i=np.concatenate(i)
    lo=p.min(axis=0);span=np.maximum(p.max(axis=0)-lo,.00001)
    meta['chunks'].append([key,count,i.size,flat(lo),flat(span)])
    buf+=np.round((p-lo)*65535/span).astype('<u2').tobytes()
    buf+=np.round(np.maximum(0,np.minimum(c,1))**.5*255).astype('u1').tobytes()
    buf+=bytes(-len(buf)%4)
    buf+=i.astype('<u2' if count<65536 else '<u4').tobytes()
    buf+=bytes(-len(buf)%4)
    print(key,count,len(i))
blob=json.dumps(meta,separators=(',',':')).encode()
blob+=bytes([32])*(-len(blob)%4)
with gzip.open(out/'assets/valley.bin','wb',compresslevel=6) as f:
    f.write(struct.pack('<I',len(blob))+blob+buf)
# The last ridge in the original .blend reused the cave marker coordinates.
# Derive the playable portal from the pillars, ahead of the low ceiling.
pillars=[o for o in scene.objects if o.name.startswith('Grota · filar')]
mouth=[round(sum(o.location.x for o in pillars)/2,2),-69.4]
markers['Kryształ · Cytryn']=markers['Punkt · Grota za wodospadem']=mouth
with (out/'landmarks.js').open('w') as f:
    garden=json.loads(bpy.data.collections['Ogród · otwarty labirynt']['plan'])
    for name,value in [('PATHS',paths),('MARKERS',markers),('HITS',hits),('GARDEN',garden)]:
        f.write('export const '+name+'='+json.dumps(value,ensure_ascii=False,separators=(',',':'))+';\n')
print('Baked',len(paths),'paths',len(hits),'obstacles',len(markers),'anchors',len(buf),'bytes')
