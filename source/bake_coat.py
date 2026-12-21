"""Bake local contact shading into a freshly exported, skinned model.
Run with blender -b --python-exit-code 1 -P source/bake_coat.py -- input.glb output.glb
"""
import sys, json, struct, math
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from pathlib import Path
src,dest=map(Path,sys.argv[sys.argv.index('--')+1:])
raw=src.read_bytes()
n=struct.unpack_from('<I',raw,12)[0]
model=json.loads(raw[20:20+n])
binary=bytearray(raw[28+n:])
views=model['bufferViews']
def read(i):
    a=model['accessors'][i];v=views[a['bufferView']]
    assert 'byteStride' not in v and v['buffer']==0
    at=v.get('byteOffset',0)+a.get('byteOffset',0)
    ty={5123:'H',5125:'I',5126:'3f'}[a['componentType']]
    fmt=struct.Struct('<'+ty)
    return list(fmt.iter_unpack(binary[at:at+fmt.size*a['count']]))
# Linear albedo sampled from the illustration using the Higgsfield media tools.
# In bind space the colours follow every lock when the rig bends.
spectrum=[[0.9774, 0.0424, 0.2054], [0.9774, 0.0405, 0.0084], [0.9774, 0.1753, 0.0084], [0.9774, 0.4907, 0.0084], [0.1987, 0.9774, 0.0424], [0.0424, 0.9774, 0.7606], [0.0317, 0.3321, 0.89], [0.2777, 0.0384, 0.89], [0.9774, 0.0424, 0.9716], [0.9774, 0.0301, 0.3041]]
def hair_rgb(p,ao,light):
    x,h,z=p
    t=(3.285-h)*10.33+.41*math.sin(13*x+5*z)+(.26 if light else -.26)
    t=max(0,min(len(spectrum)-1.001,t))
    a=int(t);blend=t-a
    shine=(.95 if light else .85)*(.53+.47*ao/255)
    return tuple(round(255*shine*((1-blend)*s+blend*q)) for s,q in zip(spectrum[a],spectrum[a+1]))

points=[];faces=[];parts=[]
for mesh in model['meshes']:
    for prim in mesh['primitives']:
        attrs=prim['attributes']
        assert 'COLOR_0' not in attrs,'Use a fresh export'
        name=model['materials'][prim['material']]['name']
        if 'skrzydła' in name: continue  # Translucent membranes let light through.
        positions=read(attrs['POSITION']);normals=read(attrs['NORMAL'])
        idx=[v[0]+len(points) for v in read(prim['indices'])]
        points.extend(positions)
        faces.extend(zip(idx[::3],idx[1::3],idx[2::3]))
        parts.append((positions,normals,name,attrs,idx))
bvh=BVHTree.FromPolygons(points,faces,all_triangles=True)
rays=[]
for j in range(36):
    r=math.sqrt((j+.5)/36)
    rays.append(Vector((math.cos(2.399963*j)*r,math.sin(2.399963*j)*r,math.sqrt(1-r*r))))
for positions,normals,name,attrs,idx in parts:
    if name in ['Blask oczu','Oczy','Spirala rogu','Róg','Lila · policzki','Lila · rosa']:continue
    hair='grzywa' in name
    body='sierść' in name
    data=[]
    for p,norm in zip(positions,normals):
        v=Vector(p);normal=Vector(norm).normalized()
        orient=Vector((0,0,1)).rotation_difference(normal)
        total=0.
        start=v+normal*.011
        for direction in rays:
            hit,_,_,d=bvh.ray_cast(start,orient@direction,.78)
            if hit is not None:total+=(1-d/.78)**1.4
        shade=1-total/len(rays)*(.66 if hair else .88)
        if body:shade*=.84+.10*min(1,p[1])+.036*math.sin(17*p[1]+3*p[2])*math.cos(12*p[2])
        data.append(max(.16,shade))
    # Smooth the Monte Carlo noise only along connected triangles.
    offset=min(idx)
    vals=[a*3 for a in data];count=[3]*len(data)
    for i in range(0,len(idx),3):
        a,b,c=(k-offset for k in idx[i:i+3])
        for x,y,z in [(a,b,c),(b,c,a),(c,a,b)]:
            vals[x]+=data[y]+data[z];count[x]+=2
    start=len(binary)
    for p,v,c in zip(positions,vals,count):
        ao=round(v/c*255)
        rgb=hair_rgb(p,ao,'pasma' in name) if 'tęczow' in name else (ao,ao,min(255,ao+int((255-ao)*.056)))
        binary.extend((*rgb,255))
    views.append(dict(buffer=0,byteOffset=start,byteLength=4*len(data),byteStride=4,target=34962))
    attrs['COLOR_0']=len(model['accessors'])
    model['accessors'].append(dict(bufferView=len(views)-1,componentType=5121,count=len(data),normalized=True,type='VEC3'))
    print(name,len(data),round(sum(data)/len(data),3),flush=True)
model['buffers'][0]['byteLength']=len(binary)
info=json.dumps(model,ensure_ascii=False,separators=(',',':')).encode()
info+=b' '*(-len(info)%4)
dest.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(info)+len(binary),len(info),b'JSON')+info+struct.pack('<I4s',len(binary),b'BIN\0')+binary)
