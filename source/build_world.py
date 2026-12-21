"""Build the editable Blender environment for the first stage of Dolina Siedmiu Barw."""
import bpy
import math
import os
import random
import sys
from pathlib import Path
from mathutils import Vector
from mathutils.noise import noise_vector, fractal
from math import sin, cos, pi, exp, sqrt, hypot

ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = Path(ARGS[0] if ARGS else 'blender-output')
PHOTOS = Path(ARGS[1] if len(ARGS)>1 else 'photos')
OUT.mkdir(parents=True, exist_ok=True)
rng = random.Random(7581)
T = 2*pi
WATER = .36

def rgb(code):
    code = code.lstrip('#')
    linear = lambda x: x/12.92 if x < .04045 else ((x+.055)/1.055)**2.4
    return (*[linear(int(code[i:i+2],16)/255) for i in [0,2,4]],1.0)

def lerp(a,b,t):
    return a+(b-a)*t

def smooth(a,b,v):
    t = max(0,min(1,(v-a)/(b-a)))
    return t*t*(3-2*t)

def track_dist(x,y,a,b):
    vx,vy = b[0]-a[0],b[1]-a[1]
    d = vx*vx+vy*vy
    t = max(0,min(1,((x-a[0])*vx+(y-a[1])*vy)/d))
    return hypot(x-a[0]-vx*t,y-a[1]-vy*t)

def bell(x,y,cx,cy,dx,dy):
    return exp(-((x-cx)/dx)**2-((y-cy)/dy)**2)

def rnd(a,b):
    return rng.uniform(a,b)

def noise(x,y,scale=.13):
    return fractal(Vector((x*scale,y*scale,8.52)),1,2.1,3)

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for coll in list(bpy.data.collections):
    bpy.data.collections.remove(coll)
sc = bpy.context.scene
sc.name = 'Dolina Siedmiu Barw'
sc.unit_settings.system = 'METRIC'
sc.world = bpy.data.worlds.new('Niebo · świt nad doliną')
sc.world.use_nodes = True

def section(name,parent=None):
    collection = bpy.data.collections.new(name)
    (parent or sc.collection).children.link(collection)
    return collection

terrain_coll = section('00 · Teren i ścieżki')
meadow = section('01 · Łąka Motyli')
forest = section('02 · Szepczący Las')
lake = section('03 · Jezioro Luster')
hills = section('04 · Kryształowe Wzgórza')
castle = section('05 · Zamek Siedmiu Barw')
backdrop = section('06 · Pasma górskie')
rig = section('07 · Kamery i oświetlenie')
markers = section('08 · Punkty orientacyjne')

roads = [
    [(0,-63),(0,-26),(-2,-5),(1,14),(0,40),(-3,68),(2,89),(4,103),(4,117)],
    [(-2,-5),(-15,8),(-25,20),(-43,23),(-68,26),(-80,42),(-79,63),(-68,72),(-53,82),(-26,84),(2,89)],
    [(0,40),(19,34),(31,28),(45,39),(62,55),(69,75),(56,93),(43,104),(26,110),(6,113)],
    [(2,89),(22,83),(39,78),(58,81),(64,95),(53,113),(35,121),(14,121),(6,113)],
    [(-16,-32),(-30,-14),(-37,1),(-43,23)],
    [(-21,67),(-17,58),(-14,50),(-13,40),(-18,29),(-25,20)],
    [(23,-5),(33,6),(37,17),(31,28)],
    [(-79,63),(-71,60),(-64,57),(-58,61)]
]
segments = [(a,b) for road in roads for a,b in zip(road,road[1:])]

def path_distance(x,y):
    return min(track_dist(x,y,a,b) for a,b in segments)

def shore(x,y):
    return hypot((x+44)/32,(y-49)/23)

def height(x,y):
    w = .79*sin(.072*x+.028*y)+.55*sin(.11*y)*cos(.076*x)+.22*sin(.31*x-.29*y)+.29*noise(x,y,.10)
    ground = 1.96+w + 5.2*bell(x,y,55,80,31,34)+4.8*bell(x,y,58,98,20,19)
    ground += 2.6*bell(x,y,39,26,32,28)+3.6*bell(x,y,-14,105,47,37)
    ground += 12.0*smooth(85,117,abs(x))*(.60+.40*sin(y*.038)**2)
    ground += 11*smooth(135,165,y)*(1+.16*sin(x*.14))
    # Keep the courtyard gentle enough for riders entering on either side.
    plateau = (1-smooth(15,27,abs(x-4)))*(1-smooth(15,27,abs(y-107)))
    ground = lerp(ground,6.20+.014*(y-107),plateau*.94)
    s = shore(x,y)
    ford = .98*bell(x,y,-46,27,23,4.0)+.69*bell(x,y,-23,34,4.9,8)
    bowl = -3.35+3.26*smooth(.42,1.05,s)+ford
    rim = smooth(.97,1.23,s)
    return lerp(bowl,ground,rim)

def add_obj(name,data,col):
    obj = bpy.data.objects.new(name,data)
    col.objects.link(obj)
    return obj

def move_to(obj,col):
    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    col.objects.link(obj)
    return obj

def mesh(name,verts,faces,col,mats=(),mis=None,smooth_faces=False):
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj = add_obj(name,data,col)
    for ma in mats: data.materials.append(ma)
    if mis is not None:
        data.polygons.foreach_set('material_index',mis)
    if smooth_faces:
        data.polygons.foreach_set('use_smooth',[True]*len(faces))
    return obj

class Batch:
    def __init__(self):
        self.v=[]
        self.f=[]
        self.mi=[]
    def face(self, v, mat=0):
        index=len(self.v)
        self.v.extend(v)
        self.f.append(tuple(range(index,len(self.v))))
        self.mi.append(mat)
    def extend(self,verts,faces,mat=0):
        index=len(self.v)
        self.v.extend(verts)
        for f in faces:
            self.f.append(tuple(index+i for i in f))
            self.mi.append(mat)
    def make(self,name,col,mats,smooth_faces=False):
        return mesh(name,self.v,self.f,col,mats,self.mi,smooth_faces)

def material(name,color,rough=.75,metal=0):
    m=bpy.data.materials.new(name)
    m.diffuse_color=rgb(color)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value=m.diffuse_color
    p.inputs['Roughness'].default_value=rough
    p.inputs['Metallic'].default_value=metal
    return m

def bx(name, center, size, ma,col,bevel=0, angle=0):
    sx,sy,sz=[t*.5 for t in size]
    v=[(a*sx,b*sy,c*sz) for c in (-1,1) for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]]
    obj=mesh(name,v,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],col,[ma])
    obj.location=center
    obj.rotation_euler.z=angle
    if bevel:
        md=obj.modifiers.new('Zaokrąglone krawędzie','BEVEL')
        md.width=bevel;md.segments=2
    return obj

def string(name,points,radii,ma,col,res=4,bevel=2):
    cv=bpy.data.curves.new(name,'CURVE')
    cv.dimensions='3D';cv.resolution_u=res;cv.bevel_depth=1;cv.bevel_resolution=bevel
    sp=cv.splines.new('BEZIER');sp.bezier_points.add(len(points)-1)
    for i,pt in enumerate(sp.bezier_points):
        pt.co=points[i];pt.handle_left_type=pt.handle_right_type='AUTO'
        pt.radius=radii[i] if isinstance(radii,list) else radii
    cv.materials.append(ma)
    return add_obj(name,cv,col)

def cone(name,center,bottom,top,depth,ma,col,n=24,smooth_faces=False):
    verts=[(r*cos(i*T/n),r*sin(i*T/n),z) for r,z in [(bottom,-depth*.5),(top,depth*.5)] for i in range(n)]
    faces=[tuple(range(n-1,-1,-1)),tuple(range(n,n*2))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    obj=mesh(name,verts,faces,col,[ma])
    obj.location=center
    if smooth_faces:
        for f in list(obj.data.polygons)[2:]: f.use_smooth=True
    return obj

def beam(name,a,b,width,depth,ma,col,bevel=.0):
    va,vb=Vector(a),Vector(b)
    o=bx(name,(va+vb)*.5,(width,depth,(vb-va).length),ma,col,bevel)
    o.rotation_euler=(vb-va).to_track_quat('Z','Y').to_euler()
    return o

photo_cache={}
def photo(surface,channel):
    key=(surface,channel)
    if key not in photo_cache:
        img=bpy.data.images.load(str(PHOTOS/f'{surface}-{channel}-2k.jpg'),check_existing=True)
        if channel!='color': img.colorspace_settings.name='Non-Color'
        img.name=f'Poly Haven · {surface} · {channel} · 2K'
        photo_cache[key]=img
    return photo_cache[key]

def photo_node(nt, coord, surface, channel, gain):
    n=nt.nodes.new('ShaderNodeTexImage')
    n.image=photo(surface,channel)
    n.projection='BOX';n.projection_blend=.23
    scale=nt.nodes.new('ShaderNodeVectorMath');scale.operation='SCALE'
    scale.inputs['Scale'].default_value=gain
    nt.links.new(coord,scale.inputs[0]);nt.links.new(scale.outputs[0],n.inputs['Vector'])
    n.label=f'{surface} · {channel}'
    return n.outputs['Color']

def blend_colors(nt,a,b,fac,op='MIX'):
    n=nt.nodes.new('ShaderNodeMixRGB');n.blend_type=op
    for target,value in [(0,fac),(1,a),(2,b)]:
        if isinstance(value,bpy.types.NodeSocket): nt.links.new(value,n.inputs[target])
        else: n.inputs[target].default_value=value
    return n.outputs[0]

def photo_mat(name,surface,tint,gain,strength=.39,roughness=.85):
    m=material(name,tint,roughness)
    nt=m.node_tree;p=nt.nodes.get('Principled BSDF')
    coord=nt.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    col=photo_node(nt,coord,surface,'color',gain)
    out=blend_colors(nt,col,rgb(tint),.61,'MULTIPLY')
    nt.links.new(out,p.inputs['Base Color'])
    nt.links.new(photo_node(nt,coord,surface,'rough',gain),p.inputs['Roughness'])
    nm=nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value=strength
    nt.links.new(photo_node(nt,coord,surface,'normal',gain),nm.inputs['Color'])
    nt.links.new(nm.outputs[0],p.inputs['Normal'])
    return m

grass_tones=['50652c','5d7135','728748','788d43','939650','536e38','7e8d48','9a9d57']
grass_m=[material('Trawa · '+c,c,.92) for c in grass_tones]
bark=photo_mat('Kora · fotografia PBR','bark','a58960',.62,.36)
rock=photo_mat('Skała · fotografia PBR','rock','ccd0bd',.39,.40)
rock_warm=photo_mat('Skała · ciepłe żyły','rock','bdb193',.34,.38)
moss=material('Mech · oliwkowy','667746',.96)
moss_dark=material('Mech · głęboka zieleń','4f6744',.96)
wood=photo_mat('Deski i belki · drewno','bark','bb9865',.84,.22)
cutwood=material('Drewno · jasne krawędzie','b4976a',.78)
iron=material('Metal · stare okucia','394447',.68,.42)
grass_base = material('Teren · trawa, ścieżka, skała i brzeg','778244')
nt=grass_base.node_tree; p=nt.nodes.get('Principled BSDF')
geom=nt.nodes.new('ShaderNodeNewGeometry').outputs['Position']
v=nt.nodes.new('ShaderNodeVertexColor');v.layer_name='Strefy'
channels=nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(v.outputs['Color'],channels.inputs[0])
g_col=photo_node(nt,geom,'grass','color',.27)
g_col2=photo_node(nt,geom,'grass','color',.11)
mixnoise=nt.nodes.new('ShaderNodeTexNoise');mixnoise.inputs['Scale'].default_value=.31
nt.links.new(geom,mixnoise.inputs['Vector'])
grass_rgb=blend_colors(nt,g_col,g_col2,mixnoise.outputs['Fac'])
grass_rgb=blend_colors(nt,grass_rgb,rgb('82ab57'),.68,'MULTIPLY')
sand_rgb=blend_colors(nt,photo_node(nt,geom,'sand','color',.29),rgb('d8bc84'),.40,'MULTIPLY')
rock_rgb=blend_colors(nt,photo_node(nt,geom,'rock','color',.27),rgb('a7ac9a'),.38,'MULTIPLY')
base_rg=blend_colors(nt,grass_rgb,rock_rgb,channels.outputs['Green'])
base_rg=blend_colors(nt,base_rg,sand_rgb,channels.outputs['Red'])
nt.links.new(base_rg,p.inputs['Base Color'])
rgh=blend_colors(nt,photo_node(nt,geom,'grass','rough',.27),photo_node(nt,geom,'sand','rough',.29),channels.outputs['Red'])
nt.links.new(rgh,p.inputs['Roughness'])
tn=nt.nodes.new('ShaderNodeNormalMap');tn.inputs['Strength'].default_value=.28
ng=blend_colors(nt,photo_node(nt,geom,'grass','normal',.27),photo_node(nt,geom,'sand','normal',.29),channels.outputs['Red'])
nt.links.new(ng,tn.inputs['Color']);nt.links.new(tn.outputs[0],p.inputs['Normal'])

# The same terrain mesh carries the five regions and the travel routes.
NX, NY = 289, 305
vertices=[]; weights=[]
xmin,xmax,ymin,ymax=-126,126,-77,163
for j in range(NY):
    y=lerp(ymin,ymax,j/(NY-1))
    for i in range(NX):
        x=lerp(xmin,xmax,i/(NX-1))
        z=height(x,y);s=shore(x,y)
        d=path_distance(x,y)
        turb=.19*sin(x*.83+y*.63)+.25*sin(y*1.03-x*.62)
        path=1-smooth(1.05,2.35,d+turb)
        sand=1-smooth(1.045,1.26,s+turb*.039)
        sl=hypot((height(x+.5,y)-z)*2,(height(x,y+.5)-z)*2)
        rocky=smooth(.52,1.10,sl+.13*noise(x,y,.3))
        weights.extend((max(path*.96,sand),rocky,0,1))
        vertices.append((x,y,z))
faces=[(j*NX+i,j*NX+i+1,(j+1)*NX+i+1,(j+1)*NX+i) for j in range(NY-1) for i in range(NX-1)]
land=mesh('Dolina · ciągła siatka terenu',vertices,faces,terrain_coll,[grass_base],smooth_faces=True)
attr=land.data.color_attributes.new(name='Strefy',type='FLOAT_COLOR',domain='POINT')
attr.data.foreach_set('color',weights)
uv=land.data.uv_layers.new(name='Teren · UV metryczne')
uv.data.foreach_set('uv',[c for f in faces for i in f for c in (vertices[i][0]/8,vertices[i][1]/8)])
land['Rozmiar pola'] = '252 × 240 m'
land['Materiały'] = 'Trawa, piasek i skała mieszane maską wierzchołków Strefy'

# Lightweight paths stored as editable guides in a hidden subcollection.
guides=section('Trasy · krzywe pomocnicze',markers)
for i,path in enumerate(roads,1):
    g=string(f'Szlak {i:02d}',[(x,y,height(x,y)+.055) for x,y in path],.07,grass_m[4],guides)
    g.hide_render=True
guides.hide_viewport=True

# Irregular rock templates are shared across the valley.
rock_data=[]
for i in range(13):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=1)
    o=bpy.context.object;d=o.data
    d.name=f'Głaz · kształt {i+1:02d}'
    for v in d.vertices:
        p=v.co
        a=noise_vector(p*1.72+Vector((i*.91,3.6,2.1)))
        p*=1+.22*a.x
        p+=a*.115
        p.z=max(-.87,p.z)
    d.materials.append(rock if i%4 else rock_warm)
    for f in d.polygons: f.use_smooth=True
    rock_data.append(d)
    bpy.data.objects.remove(o,do_unlink=True)

def stone(name,x,y,z,sx,sy,sz,col,rot=None):
    o=add_obj(name,rng.choice(rock_data),col)
    o.location=(x,y,z);o.scale=(sx,sy,sz)
    o.rotation_euler=rot or (rnd(-.19,.19),rnd(-.25,.25),rnd(0,T))
    return o

for i in range(108):
    a=rnd(0,T);rd=rnd(.98,1.20)
    x=-44+cos(a)*32*rd;y=49+sin(a)*23*rd
    if path_distance(x,y)<2.05 or (y>64 and -73<x<-35): continue
    size=rnd(.12,.77) if i%6 else rnd(.8,2.2)
    stone('Głaz nad brzegiem',x,y,height(x,y)+size*.18,size,rnd(.7,1.4)*size,size*.58,lake)

# Mountain ridges use continuous, roughened geometry so the silhouettes carry depth.
stone_mountain=[material('Góry · '+c,c,.92) for c in ['627472','798784','8b9691','919c9c','627563']]
ridge_seeds=[
 [(-119,23,1.14),(-79,25,.66),(-33,15,.74),(31,28,.98),(86,24,.81),(131,23,1.23)],
 [(-130,28,.77),(-98,19,.98),(-44,28,.75),(-15,14,.68),(27,25,.85),(79,29,1.12),(119,20,.75),(158,20,.93)],
 [(-186,22,1.15),(-142,29,.92),(-95,25,.72),(-52,30,.97),(-14,18,.72),(25,31,.88),(81,28,.63),(126,18,1.21),(169,29,.92)],
 [(-216,36,1.02),(-170,27,.73),(-110,38,.85),(-24,40,1.12),(31,32,.74),(93,34,.93),(153,40,1.02),(204,32,.81)],
]
for i,(ybase,c,zamp) in enumerate([(151,146,34),(184,165,48),(227,205,64),(286,256,80)]):
    verts=[]; fs=[]; mi=[]
    N=185
    for j in range(10):
        for k in range(N):
            t=k/(N-1);x=lerp(-c,c,t)
            axis=ybase+18*sin(x*.019+i*.72)+8*sin(x*.051+i)
            warpx=x+5.1*noise(x,axis,.039)
            shoulder=max(h*exp(-abs((warpx-cx)/w)**1.27) for cx,w,h in ridge_seeds[i])
            peak=zamp*(.16+.86*shoulder+.15*noise(x,axis,.091))
            d=j/9;y=axis+(d-.39)*(52+i*7)
            h=lerp(-5,peak,sin(pi*d)**1.31)+(.9+4.4*sin(pi*d))*noise(x,y,.12)
            verts.append((x,y,h))
            if j and k:
                o=j*N+k;fs.append((o-N-1,o-N,o,o-1));mi.append(min(i,3))
    mesh(f'Pasma górskie · plan {i+1}',verts,fs,backdrop,stone_mountain,mi,True)
for side in [-1,1]:
    verts=[];fs=[]
    for j in range(12):
        for i in range(127):
            y=lerp(-63,207,i/126);w=j/11
            x=side*(88+w*68+6*sin(y*.051))
            top=10+16*sin(y*.041+side)**2+15*abs(sin(y*.10))**1.85+5*noise(x,y,.059)
            z=height(x,y)+top*(sin(w*pi))**1.7
            verts.append((x,y,z))
            if j and i:
                n=j*127+i;fs.append((n-128,n-127,n,n-1))
    mesh('Grzbiet wschodni' if side>0 else 'Grzbiet zachodni',verts,fs,backdrop,[stone_mountain[4]],smooth_faces=True)

# Water surface with two scales of waves and sand visible in the shallows.
water_mat=material('Jezioro · spokojna woda','77b4a2',.14,.04)
nt=water_mat.node_tree;p=nt.nodes.get('Principled BSDF')
p.inputs['IOR'].default_value=1.333;p.inputs['Transmission Weight'].default_value=.49
p.inputs['Coat Weight'].default_value=.28;p.inputs['Coat Roughness'].default_value=.15
geo=nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
scale=nt.nodes.new('ShaderNodeVectorMath');scale.operation='MULTIPLY';scale.inputs[1].default_value=(1,3,.75)
nt.links.new(geo,scale.inputs[0])
n=nt.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=1.75;n.inputs['Detail'].default_value=2.8
nt.links.new(scale.outputs[0],n.inputs['Vector'])
bum=nt.nodes.new('ShaderNodeBump');bum.inputs['Strength'].default_value=.32;bum.inputs['Distance'].default_value=.10
nt.links.new(n.outputs['Fac'],bum.inputs['Height']);nt.links.new(bum.outputs[0],p.inputs['Normal'])
verts=[(-44,49,WATER)];fs=[]
N=160; rings=10
for j in range(1,rings+1):
    for i in range(N):
        a=T*i/N; r=j/rings*1.17
        verts.append((-44+cos(a)*32*r,49+sin(a)*23*r,WATER))
        u=1+(j-1)*N+i;v=1+(j-1)*N+(i+1)%N
        fs.append((0,u,v) if j==1 else (u-N,u,v,v-N))
mesh('Lustro jeziora',verts,fs,lake,[water_mat])

# Waterfall cliff with a separate cave opening at the left shoulder.
for i in range(16):
    x=-72.8+i*2.50
    y=73.0+2.35*sin(i*.36)
    tall=rnd(3.0,7.0) if -65<x<-60 else rnd(7.7,13.2)+3.7*bell(x,y,-48,75,9,10)
    for j in range(2):
        sx=rnd(2.6,4.3);sy=rnd(2.3,4.4);sz=tall*rnd(.49,.74)
        stone('Ściana skalna wodospadu',x+rnd(-1.3,1.3),y+j*2.8,2.8+tall*.63,sx,sy,sz,lake,(rnd(-.10,.10),rnd(-.21,.23),rnd(0,T)))
    if i%2==0:
        stone('Ocieniony kamień u podnóża',x,y-2.7,max(.3,height(x,y-2.7)),rnd(1.4,2.4),rnd(1.4,2.4),rnd(1.15,1.8),lake)
    if i%3==0:
        stone('Narost mchu',x,y-2.0,2.5+tall*.98,2.8,1.9,.61,lake).data=rock_data[0]
# Portal of the grotto is tall enough for a rider, with space beyond it.
cx,cy=-63.2,68.6
floor_z=max(.86,height(cx,cy))
roof_z=floor_z+4.40
for s in [-1,1]:
    stone('Grota · filar',cx+s*3.1,cy+1.6,floor_z+1.1,1.5,2.55,2.4,lake)
    stone('Grota · ściana boczna',cx+s*3.5,cy+4.8,floor_z+1.5,1.5,2.6,2.3,lake)
for xx in [-2.7,0,2.7]:
    stone('Grota · sklepienie',cx+xx,cy+3.0,roof_z+.55,2.1,2.6,1.70,lake)
stone('Grota · tylna ściana',cx,cy+7.0,floor_z+1.8,3.8,1.25,2.55,lake)

def optical_mat(name, color, luminance=.0, rough=.42):
    m=material(name,color,rough)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Emission Color'].default_value=rgb(color)
    p.inputs['Emission Strength'].default_value=luminance
    return m

falls_mat=material('Wodospad · strugi i piana','dce9e7',.29)
nt=falls_mat.node_tree;p=nt.nodes.get('Principled BSDF')
p.inputs['Coat Weight'].default_value=.38
p.inputs['Emission Color'].default_value=rgb('c5e1e6');p.inputs['Emission Strength'].default_value=.16
objcoord=nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
mapping=nt.nodes.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(6.3,3.4,.38)
nt.links.new(objcoord,mapping.inputs[0])
tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=1.1;tex.inputs['Detail'].default_value=3.0
nt.links.new(mapping.outputs[0],tex.inputs[0])
ramp=nt.nodes.new('ShaderNodeValToRGB')
r=ramp.color_ramp;r.elements[0].position=.16;r.elements[0].color=rgb('71a6ac');r.elements[1].position=.76;r.elements[1].color=rgb('f2f6e8')
nt.links.new(tex.outputs['Fac'],ramp.inputs[0]);nt.links.new(ramp.outputs[0],p.inputs['Base Color'])
b=nt.nodes.new('ShaderNodeBump');b.inputs['Strength'].default_value=.24;b.inputs['Distance'].default_value=.12
nt.links.new(tex.outputs['Fac'],b.inputs['Height']);nt.links.new(b.outputs[0],p.inputs['Normal'])
foam=falls_mat.copy()
foam.name='Wodospad · piana'
trans=nt.nodes.new('ShaderNodeBsdfTransparent')
water_edge=nt.nodes.new('ShaderNodeVertexColor');water_edge.layer_name='Przejrzystość'
mix_edge=nt.nodes.new('ShaderNodeMixShader')
nt.links.new(water_edge.outputs['Color'],mix_edge.inputs[0]);nt.links.new(trans.outputs[0],mix_edge.inputs[1]);nt.links.new(p.outputs[0],mix_edge.inputs[2])
nt.links.new(mix_edge.outputs[0],nt.nodes.get('Material Output').inputs[0])
sc.view_layers[0].update()
deps=bpy.context.evaluated_depsgraph_get()
for center,width,top,ybase,bottom in [(-50.3,5.75,17.4,72.2,.60),(-46.4,3.05,16.45,72.1,.55),(-54.2,2.60,13.7,70.8,.62),(-43.8,2.15,10.4,69.9,.58)]:
    v=[];f=[];alpha=[]
    for j in range(39):
        t=j/38
        for i in range(16):
            u=i/15-.5
            z=lerp(top,bottom,t)
            x=center+u*width*(.78+.23*t+.065*sin(t*12+center))+.16*sin(t*8+center)
            y=ybase-3.5*smooth(0,.29,t)-1.5*t**5+.14*cos(i*2.9+t*2)-.35*(1-4*u*u)
            hit,at,*_=sc.ray_cast(deps,(x,64.5,z),(0,1,0),distance=12)
            if hit:
                y=min(y,at.y-.21)

            v.append((x,y,z))
            w=smooth(.008,.20,min(i/15,1-i/15))
            intensity=.34+w*(.59+.049*sin(i*1.67+t*8+center))
            a=intensity*(.67+.33*smooth(0,.15,t))
            alpha.extend((a,a,a,1))
            if i and j:
                k=j*16+i;f.append((k-17,k-16,k,k-1))
    fall=mesh('Wodospad · kaskada',v,f,lake,[falls_mat],smooth_faces=True)
    mask=fall.data.color_attributes.new(name='Przejrzystość',type='FLOAT_COLOR',domain='POINT')
    mask.data.foreach_set('color',alpha)
for i in range(42):
    x=rnd(-57,-41);y=rnd(65.4,68.8);z=rnd(.39,.75)
    a=rnd(0,T);rad=rnd(.08,.31)
    # Thin, irregular strands of foam following the impact fan.
    string('Piana',[(x+cos(a+k*.38)*rad,y+sin(a+k*.38)*rad,z+.018*cos(k)) for k in range(5)],
           [.007,.021,.021,.020,.006],foam,lake,3,1)

spray=bpy.data.materials.new('Wodospad · rozpylona woda')
spray.use_nodes=True
nt=spray.node_tree;nt.nodes.remove(nt.nodes.get('Principled BSDF'))
pos=nt.nodes.new('ShaderNodeTexCoord').outputs['Generated']
center=nt.nodes.new('ShaderNodeVectorMath');center.operation='SUBTRACT';center.inputs[1].default_value=(.5,.5,.5)
dist=nt.nodes.new('ShaderNodeVectorMath');dist.operation='LENGTH'
fade=nt.nodes.new('ShaderNodeMath');fade.operation='MULTIPLY_ADD';fade.use_clamp=True
fade.inputs[1].default_value=-2.11;fade.inputs[2].default_value=1
density=nt.nodes.new('ShaderNodeMath');density.operation='MULTIPLY';density.inputs[1].default_value=.21
nt.links.new(pos,center.inputs[0]);nt.links.new(center.outputs[0],dist.inputs[0]);nt.links.new(dist.outputs['Value'],fade.inputs[0])
nt.links.new(fade.outputs[0],density.inputs[0])
volume=nt.nodes.new('ShaderNodeVolumeScatter');volume.inputs['Color'].default_value=rgb('eff3e7')
volume.inputs['Anisotropy'].default_value=.32
nt.links.new(density.outputs[0],volume.inputs['Density']);nt.links.new(volume.outputs[0],nt.nodes.get('Material Output').inputs['Volume'])
for x,y,z,a,b,c in [(-50.7,66.1,1.05,9.3,3.8,1.7),(-46.7,66.0,1.48,5.6,2.1,2.24),(-54.7,65.6,.72,4.0,2.6,.87)]:
    bx('Mgła nad uderzeniem wodospadu',(x,y,z),(a*2,b*2,c*2),spray,lake)

RAINBOW_COLORS=['ff7c84','ffad69','ffe688','b0dc83','70cfd6','909ce5','bc9ed9']
rainbow_m=[]
for i,c in enumerate(RAINBOW_COLORS):
    m=material('Tęcza · '+c,c)
    nt=m.node_tree;nt.nodes.remove(nt.nodes.get('Principled BSDF'))
    transparent=nt.nodes.new('ShaderNodeBsdfTransparent')
    light=nt.nodes.new('ShaderNodeEmission')
    light.inputs['Color'].default_value=rgb(c);light.inputs['Strength'].default_value=1.06
    mix=nt.nodes.new('ShaderNodeMixShader')
    attr=nt.nodes.new('ShaderNodeVertexColor');attr.layer_name='Zanik'
    nt.links.new(attr.outputs['Color'],mix.inputs[0]);nt.links.new(transparent.outputs[0],mix.inputs[1]);nt.links.new(light.outputs[0],mix.inputs[2])
    nt.links.new(mix.outputs[0],nt.nodes.get('Material Output').inputs[0])
    rainbow_m.append(m)
for i,m in enumerate(rainbow_m):
    verts=[];f=[];atten=[]
    rad=9.0-i*.237
    for j in range(111):
        a=.03+(pi-.06)*j/110
        t=smooth(0,.27,sin(a))
        for k in range(4):
            r=rad-.26*k/3
            verts.append((-49+cos(a)*r,63.9-.12*cos(a)*r,1.4+sin(a)*r*.77))
            fac=(.15,.42,.42,.15)[k]*t
            atten.extend((fac,fac,fac,1.0))
            if j and k:
                n=j*4+k;f.append((n-5,n-4,n,n-1))
    band=mesh('Tęcza w rozpylonej wodzie',verts,f,lake,[m])
    layer=band.data.color_attributes.new(name='Zanik',type='FLOAT_COLOR',domain='POINT')
    layer.data.foreach_set('color',atten)
    band.visible_shadow=False

def bridge(name,a,b,width):
    x,y=a; X,Y=b;L=hypot(X-x,Y-y)
    fx,fy=(X-x)/L,(Y-y)/L
    rx,ry=fy,-fx
    za=max(WATER+.52,height(x,y)+.12)
    zb=max(WATER+.52,height(X,Y)+.12)
    plankcount=math.ceil(L/.36)
    def pos(t,w=.0,h=.0):
        return (lerp(x,X,t)+rx*w,lerp(y,Y,t)+ry*w,lerp(za,zb,t)+.49*sin(pi*t)+h)
    angle=math.atan2(-fx,fy)
    for i in range(plankcount):
        u=(i+.5)/plankcount
        bx(name+' · deska',pos(u,0,-.055),(width+.08,.34,.15),wood if i%5 else cutwood,lake,.021,angle)
    for s in [-1,1]:
        offset=s*(width*.5-.19)
        string(name+' · belka nośna',[pos(t,offset,-.23) for t in (0,.25,.5,.75,1)],.108,wood,lake,6,2)
        string(name+' · poręcz',[pos(t,offset,.78) for t in (.05,.22,.5,.78,.95)],.058,cutwood,lake,6,2)
        for t in [.05,.24,.50,.76,.95]:
            p=pos(t,offset)
            beam(name+' · słupek',(p[0],p[1],p[2]-.26),(p[0],p[1],p[2]+.82),.14,.16,wood,lake,.018)
        for t in [.23,.73]:
            p=pos(t,offset)
            beam(name+' · podpora',(p[0],p[1],height(p[0],p[1])-.15),(p[0],p[1],p[2]-.03),.30,.30,wood,lake,.024)

bridge('Most na południowym brodzie',(-38.3,25.7),(-33.8,31.0),2.72)
bridge('Most na ścieżce do groty',(-74.5,54.1),(-67.4,61.0),2.61)
for i in range(34):
    x=rnd(-76,-16);y=rnd(22,28.5)
    y0=height(x,y)
    if -.35<y0<.85 and path_distance(x,y)>1.65:
        stone('Płaski kamień w brodzie',x,y,y0+.10,rnd(.21,.89),rnd(.22,.62),rnd(.14,.28),lake)

# Understorey and meadow are combined into editable meshes by region.
def grass_batch(name, col, count, box, density):
    b=Batch()
    minx,maxx,miny,maxy=box
    for _ in range(count):
        x=rnd(minx,maxx);y=rnd(miny,maxy)
        z=height(x,y)
        if z<.78 or path_distance(x,y)<rnd(1.62,2.52) or rng.random()>density(x,y):
            continue
        if abs(x-4)<15.8 and 92<y<128 or 20<x<44 and 99<y<128: continue
        lean=rnd(.10,.24)
        for j in range(4 if y<40 else 3):
            a=rnd(0,T);xs=x+rnd(-.19,.19);ys=y+rnd(-.19,.19)
            w=rnd(.018,.056);h=rnd(.18,.61)*(1 if y<20 else 1.12)
            dx,dy=cos(a),sin(a);rx,ry=-dy*w,dx*w
            bend=lean*rnd(.50,1.9)
            p=(xs+dx*bend*.23,ys+dy*bend*.23,z+h*.63)
            tip=(xs+dx*bend,ys+dy*bend,z+h)
            k=rng.randrange(len(grass_m))
            b.extend([(xs-rx,ys-ry,z-.039),(xs+rx,ys+ry,z-.039),
                      (p[0]+rx*.58,p[1]+ry*.58,p[2]),(p[0]-rx*.58,p[1]-ry*.58,p[2]),tip],
                     [(0,1,2,3),(3,2,4)],k)
    return b.make(name,col,grass_m)

grass_batch('Łąka · trawy i źdźbła',meadow,52500,(-36,38,-55,34),
            lambda x,y: .53+.34*abs(sin(x*.35+y*.26)))
grass_batch('Trawy na obrzeżach jeziora',lake,17000,(-89,-11,15,84),
            lambda x,y: .67 if .99<shore(x,y)<1.50 else .29)
grass_batch('Podrost lasu',forest,14500,(18,79,-1,69),
            lambda x,y: .53+.31*abs(sin(x*.37-y*.41)))
grass_batch('Trawy stoków',hills,11000,(23,88,60,117),
            lambda x,y: .48+.26*abs(sin(x*.27+y*.31)))
grass_batch('Trawy ogrodu i północnego szlaku',castle,8500,(-33,47,83,133),lambda x,y:.57)

stem=material('Kwiaty · łodygi','65753b')
stamen=material('Kwiaty · pręciki','c69a4e',.86)
flower_m=[material('Płatki · '+c,c,.63) for c in ['c85337','eb6c4a','f39066','ded895','fff1c8','d6acdb','aa82c0']]
def flowers(col,group,clusters):
    b=Batch();mats=[stem,stamen]+flower_m
    for cx,cy,r,n,kinds in clusters:
        for i in range(n):
            angle=rnd(0,T);rr=r*sqrt(rng.random())
            x=cx+cos(angle)*rr;y=cy+sin(angle)*rr
            if path_distance(x,y)<1.97 or height(x,y)<.7:continue
            z=height(x,y);h=rnd(.24,.57);dr=rnd(-.14,.14);w=.019
            b.face([(x-w,y,z),(x+w,y,z),(x+dr+w*.5,y,z+h),(x+dr-w*.5,y,z+h)],0)
            b.face([(x,y-w,z),(x,y+w,z),(x+dr,y+w*.5,z+h),(x+dr,y-w*.5,z+h)],0)
            b.face([(x,y,z+h*.40),(x+.14,y+.035,z+h*.52),(x+.20,y+.09,z+h*.73),(x+.063,y+.05,z+h*.64)],0)
            kind=rng.choice(kinds);sz=rnd(.057,.111)*(1 if kind<3 else .85)
            petals=5 if kind<3 else 8
            for j in range(petals):
                a=j*T/petals+i;dx,dy=cos(a),sin(a)
                vx=x+dr;vy=y
                b.face([(vx,vy,z+h-.015),(vx+dx*sz*.56-dy*sz*.49,vy+dy*sz*.56+dx*sz*.49,z+h+.027),
                   (vx+dx*sz*1.17-dy*sz*.30,vy+dy*sz*1.17+dx*sz*.30,z+h+.050),
                   (vx+dx*sz*1.25+dy*sz*.23,vy+dy*sz*1.25-dx*sz*.23,z+h+.058),
                   (vx+dx*sz*.48+dy*sz*.51,vy+dy*sz*.48-dx*sz*.51,z+h+.025)],2+kind)
            b.face([(x+dr+cos(j*T/8)*sz*.28,y+sin(j*T/8)*sz*.28,z+h+.026) for j in range(8)],1)
    return b.make(group,col,mats)
flowers(meadow,'Polne kwiaty · maki, rumianek i chabry',[
    (-7,-24,8,325,[0,1,3,4]),(9,-24,10,380,[0,1,2,4]),(-11,-9,12,440,[0,2,4,5]),
    (13,-5,13,390,[0,1,4,6]),(10,9,13,215,[3,4,5,6]),(-14,1,14,265,[0,1,4,6])
])
flowers(lake,'Kwiaty nad wodą',[(-57,23,9,210,[3,4,5]),(-17,41,9,180,[3,4,6]),(-19,61,8,115,[4,5,6])])
flowers(castle,'Rabaty ogrodu',[(30,105,6,155,[2,4,5,6]),(25,118,5,120,[0,4,5]),(13,97,5,110,[2,3,4])])
flowers(forest,'Polana pod dębem',[(28,17,9,210,[3,4,5]),(39,26,6,116,[4,5,6])])

straw=material('Siano · suche łodygi','b79958',.88)
straw_dark=material('Siano · ciemne źdźbła','927343',.91)
binding=material('Sznur konopny','76664a',.91)
for i,(x,y) in enumerate([(7,-15),(10.1,-13),(13,-15.0),(-13,-7),(-18,1),(18,9)]):
    z=height(x,y)+.65
    c=cone('Bela siana', (x,y,z),.71,.72,1.23,straw,meadow,34,True)
    c.rotation_euler=(pi/2,0,rnd(-.7,.7))
    c.data.materials.append(straw_dark)
    for f in c.data.polygons:
        if f.index>1 and f.index%4==0:f.material_index=1
    rot=c.rotation_euler.to_matrix()
    def local(q):return tuple(Vector((x,y,z))+rot@Vector(q))
    for sign in [-1,1]:
        pts=[local((cos(a*.27)*a*.0055,sin(a*.27)*a*.0055,sign*.627)) for a in range(125)]
        string('Siano · zawinięte włókna',pts,.017,straw_dark,meadow,2,1)
        pts=[local((.727*cos(j*T/26),.727*sin(j*T/26),sign*.30)) for j in range(27)]
        string('Bela · sznurek',pts,.016,binding,meadow,2,1)

# Crossed narrow leaf shapes give foliage readable texture even at a distance.
leaves=[material('Dąb · liść '+c,c,.81) for c in ['536c31','5e7638','798d45','415f36','8e9b55','6f8446','acaa63']]
for m in leaves:
    nt=m.node_tree;p=nt.nodes.get('Principled BSDF')
    leaf_light=nt.nodes.new('ShaderNodeBsdfTranslucent')
    leaf_light.inputs['Color'].default_value=m.diffuse_color
    mixed=nt.nodes.new('ShaderNodeMixShader')
    mixed.inputs[0].default_value=.22
    nt.links.new(p.outputs[0],mixed.inputs[1]);nt.links.new(leaf_light.outputs[0],mixed.inputs[2])
    nt.links.new(mixed.outputs[0],nt.nodes.get('Material Output').inputs[0])

def leaf_patch(b,x,y,z,length,width,theta,bias,mat):
    dx=cos(theta);dy=sin(theta)
    p0=(x-dx*length*.46,y-dy*length*.46,z-length*bias*.42)
    p1=(x-dy*width,y+dx*width,z+rnd(-.15,.45)*width)
    p2=(x+dx*length*.54,y+dy*length*.54,z+length*bias*.55)
    p3=(x+dy*width,y-dx*width,z-width*.26)
    p4=(x,y,z+width*.29)
    b.extend([p0,p1,p2,p3,p4],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],mat)
def leafy_cloud(b,cx,cy,cz,rx,ry,rz,count,sizes):
    for _ in range(count):
        a=rnd(0,T);radius=sqrt(rng.random());h=rnd(-1,1)
        polar=sqrt(1-h*h)
        x=cx+cos(a)*radius*rx*polar
        y=cy+sin(a)*radius*ry*polar
        z=cz+h*rz*(.45+.53*radius)
        l=rnd(*sizes)
        leaf_patch(b,x,y,z,l,l*rnd(.19,.36),rnd(0,T),rnd(-.86,.86),rng.randrange(len(leaves)))

def curved_limb(name,pts,radii,col=forest):
    return string(name,pts,radii,bark,col,5,3)

ox,oy=31.5,17.4
oz=height(ox,oy)
curved_limb('Dąb Lampionów · pień',[(ox,oy,oz-.32),(ox+.14,oy+.15,oz+2.6),(ox-.68,oy+.09,oz+5.9),
            (ox-.04,oy-.14,oz+9.6),(ox+.60,oy-.25,oz+12.9),(ox+.24,oy+.19,oz+15.0)],[1.48,1.34,.93,.62,.34,.10])
for i in range(12):
    a=T*i/12+rnd(-.18,.18);kx,ky=cos(a),sin(a)
    d=rnd(2.5,5)
    curved_limb('Dąb Lampionów · korzeń',[(ox+.3*kx,oy+.3*ky,oz+1.35),(ox+1.35*kx,oy+1.1*ky,oz+.45),
        (ox+kx*d*.66,oy+ky*d*.62,height(ox+kx*d*.66,oy+ky*d*.62)+.19),
        (ox+kx*d,oy+ky*d,height(ox+kx*d,oy+ky*d)-.08)],[.49,.42,.24,.043])
oak_batch=Batch()
oak_ends=[]
for i in range(15):
    a=T*(i%10)/10+.17*(i//10)+rnd(-.11,.12)
    dx,dy=cos(a),sin(a)
    d=rnd(4.5,9.3) if i<10 else rnd(1.4,5.6)
    zh=oz+(rnd(11.9,14.4) if i<10 else rnd(15.1,17.6))
    head=(ox+dx*d,oy+dy*d*.83,zh)
    oak_ends.append(head)
    base=(ox-.42+dx*.17,oy+dy*.23,oz+rnd(3.9,8.7)+(2.1 if i>=10 else 0))
    curved_limb('Dąb Lampionów · konar',[base,(ox+dx*d*.46,oy+dy*d*.43,lerp(base[2],zh,.34)),
         (ox+dx*d*.80,oy+dy*d*.69,zh-1.42),head],[rnd(.49,.68) if i<10 else .41,.38,.20,.058])
    for j in range(4):
        angle=a+j*1.1+rnd(-.24,.24);d2=rnd(1.7,3.8)
        x=head[0]+cos(angle)*d2;y=head[1]+sin(angle)*d2;z=zh+rnd(.08,1.84)
        curved_limb('Dąb Lampionów · gałąź',
            [(lerp(head[0],ox,.27),lerp(head[1],oy,.27),head[2]-1.51),
             (head[0],head[1],head[2]-.47),(x,y,z)],[.161,.107,.023])
        leafy_cloud(oak_batch,x,y,z,rnd(1.75,2.7),rnd(1.59,2.65),rnd(.82,1.73),510,(.13,.53))
    leafy_cloud(oak_batch,*head,2.6,2.38,1.62,660,(.17,.54))
oak_batch.make('Dąb Lampionów · korona z liści',forest,leaves)

lantern_gold=material('Lampion · patynowany mosiądz','b28a4b',.37,.64)
lantern_glow=optical_mat('Lampion · szkło miodowe','ffc26e',2.45,.32)
for i in range(18):
    a=i*T/18+.22;d=rnd(3.1,7.88)
    x=ox+cos(a)*d;y=oy+sin(a)*d*.87;z=oz+rnd(4.0,7.3)
    attach=min(oak_ends,key=lambda q:hypot(x-q[0],y-q[1]))
    beam('Linka lampionu',(x,y,z+.32),attach,.018,.018,iron,forest)
    cone('Lampion · szkło',(x,y,z),.168,.23,.47,lantern_glow,forest,6)
    cone('Lampion · daszek',(x,y,z+.295),.27,.065,.17,lantern_gold,forest,6)
    cone('Lampion · podstawa',(x,y,z-.254),.195,.221,.08,lantern_gold,forest,6)
    for j in range(6):
        a=j*T/6
        beam('Lampion · szpros',(x+.173*cos(a),y+.173*sin(a),z-.235),
             (x+.23*cos(a),y+.23*sin(a),z+.238),.031,.031,lantern_gold,forest)

fir_m=[material('Iglaki · '+c,c) for c in ['34553c','436b4b','526c42','536953','668158','728455']]
# Scattered blue-green conifers with layered irregular branch plates.
def fir_template(idx):
    b=Batch()
    n=21
    for k in range(12):
        z=.19+k*.066
        size=(1-z)**.83*.26
        for j in range(n):
            a=j*T/n+k*.77
            r=size*rnd(.68,1.26)
            bx,by=cos(a),sin(a)
            zs=z+rnd(-.024,.018)
            p=(r*bx,r*by,zs-rnd(.03,.087))
            b.face([(0,0,zs+.16),(.38*r*bx-.135*r*by,.38*r*by+.135*r*bx,zs-.026),p,
                    (.36*r*bx+.155*r*by,.35*r*by-.155*r*bx,zs-.045)],(idx+k+j)%len(fir_m))
            b.face([p,(r*.69*bx-r*.19*by,r*.69*by+r*.19*bx,zs-.047),
                    (r*.77*bx,r*.77*by,zs+.004)],(idx+j+3)%len(fir_m))
    tmp=b.make('Iglak · instancja '+str(idx),forest,fir_m)
    data=tmp.data;bpy.data.objects.remove(tmp,do_unlink=True)
    return data

def grove_template(idx):
    b=Batch()
    for _ in range(23):
        a=rnd(0,T);d=sqrt(rng.random())*.23
        leafy_cloud(b,cos(a)*d,sin(a)*d*.85,.67+rnd(.0,.24),.115,.118,.123,125,(.042,.105))
    tmp=b.make('Korona drzewa · instancja '+str(idx),forest,leaves)
    data=tmp.data;bpy.data.objects.remove(tmp,do_unlink=True)
    return data

fir_types=[fir_template(i) for i in range(10)]
grove_types=[grove_template(i) for i in range(7)]
locations=[]
def add_tree(x,y,k,tall):
    if path_distance(x,y)<2.9 or height(x,y)<.65 or hypot(x-ox,y-oy)<11: return
    if  -21<x<45 and 94<y<131: return
    if any(hypot(x-a,y-b)<2.65 for a,b in locations):return
    locations.append((x,y))
    z=height(x,y)
    branch_col=forest if x>14 and y<95 else backdrop
    leaf_type=rng.choice(fir_types if k=='fir' else grove_types)
    tree=add_obj('Sosna świerkowa' if k=='fir' else 'Dąb na skraju polany',leaf_type,branch_col)
    tree.location=(x,y,z);tree.scale=(tall,tall,tall);tree.rotation_euler=(rnd(-.05,.05),rnd(-.04,.04),rnd(0,T))
    cone('Pień drzewa',(x,y,z+tall*.285),tall*.034,tall*.013,tall*.65,bark,branch_col,8)
    if k!='fir':
        for s in [-1,1]:
            a=rnd(0,T);dx,dy=cos(a)*s,sin(a)*s
            curved_limb('Konar drzewa',[(x,y,z+tall*.25),(x+dx*tall*.10,y+dy*tall*.10,z+tall*.52),
                 (x+dx*tall*.19,y+dy*tall*.19,z+tall*.74)],[tall*.024,tall*.018,tall*.006],branch_col)
for i in range(190):
    x=rnd(30,88);y=rnd(-2,80)
    if y>61 and x<55:continue
    if x<43 and y<29 and y>-2:continue
    add_tree(x,y,'fir' if rng.random()<.54 else 'oak',rnd(4.6,12.2))
for i in range(210):
    side=1 if i%3==0 else -1
    x=side*rnd(68,120);y=rnd(-59,149)
    if x<-67 and y>24 and y<82 and x>-92:continue
    add_tree(x,y,'fir',rnd(4.9,11.8))
for i in range(92):
    x=rnd(-91,99);y=rnd(129,152)
    add_tree(x,y,'fir',rnd(4.3,11.9))
for x,y,tall in [(-27,4,7),(-32,13,8),(-34,17,6),(-70,18,8),(-74,24,7),(-23,78,8),(-19,65,6),
                 (19,13,6),(26,5,6),(47,5,8),(13,42,6),(22,49,7),(-19,-34,6),(-20,-40,7)]:
    add_tree(x,y,'oak',tall)

ferns=Batch()
fern_m=leaves
for _,(lo,hi) in enumerate([((19,-1),(73,58)),((-76,20),(-20,74))]):
    for i in range(560):
        x=rnd(lo[0],hi[0]);y=rnd(lo[1],hi[1]);z=height(x,y)
        if path_distance(x,y)<2.3 or z<.83:continue
        size=rnd(.36,.88)
        for j in range(6):
            a=j*T/6+i;dx,dy=cos(a),sin(a)
            for k in range(1,8):
                t=k/8;d=t*size
                h=sin(t*1.74)*size*.61
                x2=x+dx*d;y2=y+dy*d
                for s in [-1,1]:
                    l=(1-t)*.41*size*s
                    ferns.face([(x2,y2,z+h),(x2-dy*l+dx*.13,y2+dx*l+dy*.13,z+h+.055),
                        (x2-dy*l*.79+dx*.16,y2+dx*l*.79+dy*.16,z+h+.039),
                        (x2+dx*.17,y2+dy*.17,z+h+.017)],(i+j)%len(fern_m))
ferns.make('Paprocie w podszycie',forest,fern_m)

# Landscape crystals decorate the ridge, separate from the gameplay markers.
crystals=[]
for i,c in enumerate(['ae99d7','87b4d7','9dc7b6','ceaccb','668fc1','c4b8e4']):
    m=material('Kryształ · '+c,c,.20,.22)
    p=m.node_tree.nodes.get('Principled BSDF')
    p.inputs['IOR'].default_value=1.48;p.inputs['Transmission Weight'].default_value=.27
    p.inputs['Coat Weight'].default_value=.42
    p.inputs['Emission Color'].default_value=rgb(c);p.inputs['Emission Strength'].default_value=.35
    crystals.append(m)
def prism(name,x,y,z,r,h,ma,col,tilt):
    n=6
    verts=[(rr*cos(i*T/n),rr*sin(i*T/n),zz) for rr,zz in ((r*.84,0),(r,.20*h),(r*.80,h*.77)) for i in range(n)]
    verts.append((r*.12,-r*.10,h))
    f=[tuple(range(n-1,-1,-1))]
    for j in range(2):
        for i in range(n):
            k=j*n+i;v=j*n+(i+1)%n;f.append((k,v,v+n,k+n))
    f.extend((2*n+i,2*n+(i+1)%n,n*3) for i in range(n))
    o=mesh(name,verts,f,col,[ma])
    o.location=(x,y,z);o.rotation_euler=tilt
    return o
for i,(cx,cy,r,size) in enumerate([(48,66,5.7,3.2),(59,78,7.2,4.7),(47,92,5.0,3.9),(74,92,6.1,4.1),(56,102,4.0,4.2)]):
    for j in range(13):
        a=rnd(0,T);d=r*sqrt(rng.random())
        x=cx+cos(a)*d;y=cy+sin(a)*d;z=height(x,y)
        if path_distance(x,y)<2.55:continue
        h=rnd(.42,1.4)*(size if j%4 else size*1.35)
        prism('Skupisko kryształów',x,y,z-.12,h*rnd(.13,.25),h,crystals[(i+j)%len(crystals)],hills,
              (rnd(-.51,.51),rnd(-.42,.42),rnd(0,T)))
        if j%3==0:stone('Kamień u stóp kryształów',x-.76,y+.42,z-.13,rnd(.55,1.6),.82,.50,hills)

# Sandstone keep, a walkable courtyard, two entrances and a small formal garden.
sandstone=material('Zamek · jasny piaskowiec','d4c098',.91)
sandstone_light=material('Zamek · ciosy narożne','e2cba2',.88)
sandstone_shadow=material('Zamek · ciosy zwietrzałe','b5a488',.94)
for m in [sandstone,sandstone_light,sandstone_shadow]:
    nt=m.node_tree;p=nt.nodes.get('Principled BSDF')
    pos=nt.nodes.new('ShaderNodeTexCoord').outputs['Object']
    tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=4.4;tex.inputs['Detail'].default_value=3.0
    nt.links.new(pos,tex.inputs[0])
    c=blend_colors(nt,m.diffuse_color,(.63,.67,.62,1),tex.outputs['Fac'],'MULTIPLY')
    nt.links.new(c,p.inputs['Base Color'])
    bump=nt.nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.31;bump.inputs['Distance'].default_value=.065
    nt.links.new(tex.outputs['Fac'],bump.inputs['Height']);nt.links.new(bump.outputs[0],p.inputs['Normal'])
roof_m=[material('Dach · łupek '+c,c,.58,.08) for c in ['3b5a64','496b74','557581','456871','607e85']]
gold_m=[material('Dach wieży · miedź i złoto '+c,c,.32,.6) for c in ['b58a3d','d4a84e','c39945','a8813c','dcaa4f']]
flag_m=material('Chorągwie · ceglana czerwień','a76259',.72)
black_glass=material('Okna · głęboki cień','273e43',.34,.08)
brass=material('Fontanna i okucia · brąz','b68f47',.52,.46)
zbase=height(4,110)-.23

def arch_ring(name,x,y,z,inner,thick,depth,ma,col,side=False):
    for i in range(13):
        a,b=i*pi/13+.012,(i+1)*pi/13-.012
        verts=[]
        for d in (-depth*.5,depth*.5):
            for r,k in [(inner,a),(inner+thick,a),(inner+thick,b),(inner,b)]:
                xx=x+r*cos(k);zz=z+r*sin(k)
                verts.append((x+d,y+r*cos(k),zz) if side else (xx,y+d,zz))
        mesh(name,verts,[(3,2,1,0),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7),(4,5,6,7)],col,[ma])

def arched_fill(name,x,y,z,rad,leng,ma,col):
    v=[(x-rad,y,z-leng),(x+rad,y,z-leng)]
    for i in range(23):
        a=i*pi/22
        v.append((x+rad*cos(a),y,z+rad*sin(a)))
    return mesh(name,v,[tuple(range(len(v)))],col,[ma])

def window(x,y,z,rad=.46):
    arched_fill('Ostrołukowe okno',x,y-.025,z,rad,.81*rad,black_glass,castle)
    arch_ring('Łuk okna',x,y-.04,z,rad,.127,.17,sandstone_light,castle)
    bx('Kamienny parapet',(x,y-.09,z-rad*.91),(rad*2.7,.31,.16),sandstone_light,castle,.025)
    bx('Szpros okna',(x,y-.06,z-rad*.11),(.081,.053,rad*1.5),brass,castle,.01)

def dome_tiles(name,x,y,z,r,h,mats,col):
    n=48;rows=19;v=[];f=[];ids=[]
    for j in range(rows+1):
        t=j/rows
        rr=r*(1-t)**1.11+.075
        for i in range(n):
            a=i*T/n
            shape=rr*(1+.029*cos(a*8)+.014*cos(a*24))
            v.append((x+shape*cos(a),y+shape*sin(a),z+h*t+.055*sin(a*8)*(1-t)))
            if j:
                k=j*n+i;q=j*n+(i+1)%n
                f.append((k-n,q-n,q,k));ids.append((i+j+j//4)%len(mats) if rng.random()<.77 else 0)
    mesh(name,v,f,col,mats,ids)
    for i in range(8):
        a=i*T/8
        pts=[]
        for j in range(13):
            t=j/12;rr=r*(1-t)**1.11+.086
            pts.append((x+rr*cos(a),y+rr*sin(a),z+h*t+.05))
        string('Żebro połaci',pts,.052 if mats is roof_m else .067,mats[1],castle,3,2)

def pennant(x,y,z,gold=False):
    beam('Maszt',(x,y,z-.06),(x,y,z+1.94),.085,.085,brass if gold else iron,castle,.014)
    verts=[];f=[]
    for j in range(3):
        for i in range(13):
            t=i/12
            verts.append((x+t*1.94,y+.16*sin(t*8),z+1.84-j*.35*(1-.38*t)-t*.21))
            if i and j:
                o=j*13+i;f.append((o-14,o-13,o,o-1))
    mesh('Chorągiew',verts,f,castle,[flag_m],smooth_faces=True)

def tower(name,x,y,r,h,tip,matset):
    z=zbase
    cone(name,(x,y,z+h*.50),r*1.045,r*.91,h,sandstone,castle,32)
    for j in range(12):
        t=j/12
        cone('Spoiny i stopnie lica',(x,y,z+.25+h*t),r*(1.053-.118*t),r*(1.055-.120*t),.091,
             sandstone_light if j%6==0 else sandstone_shadow,castle,32)
    for k in range(25):
        a=rnd(0,T);zz=z+rnd(.3,h-.4)
        w=rnd(.29,.64)
        d=r*lerp(1.043,.911,(zz-z)/h)
        o=bx('Cios w murze wieży',(x+sin(a)*d,y+cos(a)*d,zz),(w,.10,rnd(.16,.33)),
             sandstone_light if k%4 else sandstone_shadow,castle,.014,-a)
    cone('Gzyms pod hełmem',(x,y,z+h-.03),r*.96,r*1.01,.31,sandstone_light,castle,32)
    cone('Okap',(x,y,z+h+.12),r*1.10,r*1.027,.20,matset[0],castle,32)
    dome_tiles('Hełm · '+name,x,y,z+h+.20,r*1.04,tip,matset,castle)
    for hh in ([h*.44,h*.71] if h>9 else [h*.68]):
        window(x,y-r*.97,z+hh,max(.37,r*.205))
    cone('Kula pod chorągwią',(x,y,z+h+tip+.24),.193,.143,.27,brass,castle,16,True)
    pennant(x,y,z+h+tip+.27,matset is gold_m)

bx('Główny korpus zamku',(3.8,118.3,zbase+6.60),(18.7,8.48,13.2),sandstone,castle,.13)
bx('Gzyms korpusu',(3.8,118.3,zbase+12.80),(19.00,8.66,.35),sandstone_light,castle,.07)
for side in [-1,1]:
    a=(3.8-9.60,118.3,zbase+16.10)
    b=(3.8+9.60,118.3,zbase+16.10)
    c=(b[0],118.3+side*4.85,zbase+13.10)
    d=(a[0],118.3+side*4.85,zbase+13.10)
    mesh('Dwuspadowy dach głównego korpusu',[a,b,c,d],[(0,1,2,3)],castle,[roof_m[0]])
    for i in range(17):
        t=i/16;x=lerp(a[0],b[0],t)
        string('Żebro łupkowej połaci',[(x,118.3,zbase+16.13),(x,118.3+side*2.5,zbase+14.59),(x,c[1],c[2]+.025)],.058,roof_m[i%4],castle,2,2)
for x in [-3.6,.0,3.8,7.6,11.3]:
    for z in [4.1,7.8,10.9]:
        window(x,114.05,zbase+z,.48)
tower('Złota wieża',4.4,124.4,3.28,23.2,9.45,gold_m)
tower('Wieża zachodnia',-6.1,115.9,2.4,14.4,5.75,roof_m)
tower('Wieża wschodnia',13.7,115.9,2.4,15.1,6.21,roof_m)
tower('Baszta południowo-zachodnia',-8.9,96.0,1.63,7.1,4.0,roof_m)
tower('Baszta południowo-wschodnia',16.6,96.0,1.63,7.35,4.13,roof_m)

def wall(name,x,y,w,thick,h,angle=0):
    z=zbase
    bx(name,(x,y,z+h*.50+.18),(w,thick,h+.36),sandstone,castle,.045,angle)
    bx('Gzyms muru',(x,y,z+h+.13),(w+.11,thick+.26,.25),sandstone_light,castle,.03,angle)
    for i in range(math.floor(w/1.49)):
        t=-w*.5+(i+.66)*1.48
        ax=x+t*cos(angle);ay=y+t*sin(angle)
        bx('Blanki',(ax,ay,z+h+.54),(.71,thick+.25,.82),sandstone_light,castle,.039,angle)
    for i in range(math.ceil(w/.86)):
        for j in range(3):
            t=(i+.5+j*.23)*.86-w*.5
            if abs(t)>w*.495 or rng.random()<.48: continue
            ax=x+t*cos(angle)+sin(angle)*thick*.50
            ay=y+t*sin(angle)-cos(angle)*thick*.50
            bx('Kamień z lica muru',(ax,ay,z+.8+j*1.06),(.62,.10,.27),sandstone_shadow if i%4==0 else sandstone_light,castle,.012,angle)
# Wide open passages in the south and in both sides of the courtyard.
wall('Mur od strony łąki · lewy',-3.85,96.0,8.8,.81,4.23)
wall('Mur od strony łąki · prawy',11.70,96.0,8.7,.81,4.23)
wall('Mur zachodni',-8.9,104.1,5.41,.84,3.75,pi/2)
wall('Mur zachodni · od zamku',-8.9,112.0,3.29,.84,3.72,pi/2)
wall('Mur wschodni',16.6,103.3,4.5,.87,3.77,pi/2)
wall('Mur wschodni · od zamku',16.6,112.0,4.40,.87,3.81,pi/2)
gate_x=3.88;gate_y=96.0
arch_ring('Brama główna · kamienny łuk',gate_x,gate_y,zbase+3.0,2.28,.39,.87,sandstone_light,castle)
for s in [-1,1]:
    bx('Ościeże otwartej bramy',(gate_x+s*2.47,gate_y,zbase+1.50),(.40,.99,3.0),sandstone_light,castle,.046)
    bx('Pilastry bramy',(gate_x+s*2.99,gate_y,zbase+1.34),(.47,.98,2.68),sandstone_shadow,castle,.047)
arched_fill('Drzwi głównego gmachu',3.8,114.02,zbase+1.9,1.22,1.9,wood,castle)
arch_ring('Obramienie drzwi',3.8,113.98,zbase+1.9,1.22,.19,.24,sandstone_light,castle)

pave_m=[material('Dziedziniec · płyta '+c,c,.92) for c in ['aeac92','c3b9a2','b8b395','c4b79b','aaa89a']]
paves=Batch()
for j in range(14):
    y=98.45+j*1.08
    for i in range(19):
        x=-6.1+i*1.07+(j%2)*.19
        z=height(x,y)+.038
        gap=.04
        paves.face([(x+gap,y+gap,z),(x+1.06-gap,y+gap,z),(x+1.06-gap,y+1.07-gap,z),(x+gap,y+1.07-gap,z)],(i+j+rng.randrange(7))%5)
paves.make('Kamienne płyty dziedzińca',castle,pave_m)
fx,fy=4.1,105.5;fz=height(fx,fy)
cone('Fontanna Siedmiu Barw · cokół',(fx,fy,fz+.19),3.17,3.00,.38,sandstone_shadow,castle,48)
cone('Fontanna · tafla',(fx,fy,fz+.31),2.76,2.75,.06,water_mat,castle,48)
string('Fontanna · obrzeże',[(fx+2.9*cos(i*T/62),fy+2.9*sin(i*T/62),fz+.41) for i in range(63)],.191,sandstone_light,castle,4,3)
cone('Fontanna · filar',(fx,fy,fz+.84),.55,.37,1.1,sandstone,castle,18)
cone('Fontanna · misa',(fx,fy,fz+1.50),.45,.94,.33,sandstone_light,castle,26)
cone('Fontanna · zwieńczenie',(fx,fy,fz+1.78),.22,.12,.34,brass,castle,20)
for i,c in enumerate(RAINBOW_COLORS):
    a=T*i/7
    m=optical_mat('Fontanna · pasmo '+str(i+1),c,.31,.24)
    pts=[]
    for j in range(24):
        t=j/23
        pts.append((fx+cos(a)*2.65*t,fy+sin(a)*2.65*t,fz+1.62+sin(pi*t)*1.44-t*1.24))
    string('Łuk fontanny · '+str(i+1),pts,.032,m,castle,3,2)

stable=section('Stajnia i ogrodzenia',castle)
sx,sy=-20.8,102.2;sz=height(sx,sy)-.15
plaster=material('Stajnia · wypełnienie gliniane','d3bd96',.92)
bx('Stajnia · tylna ściana',(sx,sy+3.00,sz+1.9),(10.75,.28,3.97),plaster,stable,.032)
for s in [-1,1]:
    bx('Stajnia · ściana boczna',(sx+s*5.15,sy,sz+1.90),(.25,6.0,3.80),plaster,stable,.041)
    for q in [-2.7,0,2.7]:
        beam('Stajnia · pionowy rygiel',(sx+s*5.28,sy+q,sz),(sx+s*5.28,sy+q,sz+3.91),.22,.22,wood,stable,.021)
    for j in range(2):
        x=sx+s*(3.52+j*1.29)
        bx('Stajnia · ściana przy wejściu',(x,sy-2.95,sz+1.94),(1.39,.33,3.89),plaster,stable,.027)
    beam('Stajnia · przekątna',(sx+s*2.44,sy-3.12,sz+.16),(sx+s*5.22,sy-3.12,sz+3.88),.17,.23,wood,stable,.02)
    beam('Stajnia · pryzba',(sx+s*2.45,sy-3.12,sz+.15),(sx+s*2.45,sy-3.12,sz+4.0),.24,.23,wood,stable,.027)
    top=(sx,sy+s*3.48,sz+5.73)
    end=(sx+s*5.74,sy+s*3.48,sz+3.9)
    mesh('Stajnia · dach',[top,(sx,sy-s*3.48,sz+5.73),(end[0],sy-s*3.48,end[2]),end],[(0,1,2,3)],stable,[roof_m[1]])
    for j in range(21):
        y=sy-3.47+j*.345
        beam('Stajnia · łupek',(top[0],y,top[2]+.043),(end[0],y,end[2]+.039),.050,.047,roof_m[j%4],stable)
bx('Stajnia · nadproże',(sx,sy-3.04,sz+3.84),(10.93,.30,.23),wood,stable,.03)
bx('Stajnia · szyld',(sx,sy-3.24,sz+4.08),(3.45,.16,.68),wood,stable,.04)
txt=bpy.data.curves.new('STAJNIA','FONT')
txt.body='STAJNIA';txt.size=.45;txt.align_x='CENTER';txt.align_y='CENTER'
txt.extrude=.013;txt.materials.append(sandstone_light)
o=add_obj('Szyld stajni',txt,stable);o.location=(sx,sy-3.35,sz+4.07);o.rotation_euler.x=pi/2
for (a,b) in [((-28,95),(-24,91)),((-24,91),(-17,91)),((-15,91),(-12,96))]:
    count=round(hypot(a[0]-b[0],a[1]-b[1])/1.4)
    for i in range(count+1):
        t=i/count;x,y=lerp(a[0],b[0],t),lerp(a[1],b[1],t);z=height(x,y)
        bx('Zagroda · słupek',(x,y,z+.48),(.18,.18,1.08),wood,stable,.023)
    for d in [.38,.74]:
        aa=(*a,height(*a)+d);bb=(*b,height(*b)+d)
        beam('Zagroda · żerdź',aa,bb,.105,.118,wood,stable,.017)

# Garden geometry and the collision layout are exported together.
import runpy
runpy.run_path(str(Path(__file__).with_name('garden.py')))['garden']()

cloud=bpy.data.materials.new('Niebo · wysokie pierzaste chmury')
cloud.use_nodes=True
nt=cloud.node_tree;nt.nodes.remove(nt.nodes.get('Principled BSDF'))
tex=nt.nodes.new('ShaderNodeTexNoise');tex.inputs['Scale'].default_value=5.1;tex.inputs['Detail'].default_value=3.1;tex.inputs['Roughness'].default_value=.70
uv=nt.nodes.new('ShaderNodeTexCoord').outputs['UV']
stretch=nt.nodes.new('ShaderNodeVectorMath');stretch.operation='MULTIPLY';stretch.inputs[1].default_value=(.82,1.83,1)
nt.links.new(uv,stretch.inputs[0]);nt.links.new(stretch.outputs[0],tex.inputs[0])
ramp=nt.nodes.new('ShaderNodeMapRange');ramp.clamp=True
ramp.inputs['From Min'].default_value=.34;ramp.inputs['From Max'].default_value=.69
nt.links.new(tex.outputs['Fac'],ramp.inputs['Value'])
attr=nt.nodes.new('ShaderNodeVertexColor');attr.layer_name='Obłok'
intensity=nt.nodes.new('ShaderNodeMath');intensity.operation='MULTIPLY'
nt.links.new(ramp.outputs[0],intensity.inputs[0]);nt.links.new(attr.outputs['Color'],intensity.inputs[1])
trans=nt.nodes.new('ShaderNodeBsdfTransparent')
em=nt.nodes.new('ShaderNodeEmission');em.inputs['Color'].default_value=rgb('fce8ce');em.inputs['Strength'].default_value=1.07
blend=nt.nodes.new('ShaderNodeMixShader')
nt.links.new(intensity.outputs[0],blend.inputs[0]);nt.links.new(trans.outputs[0],blend.inputs[1])
nt.links.new(em.outputs[0],blend.inputs[2]);nt.links.new(blend.outputs[0],nt.nodes.get('Material Output').inputs[0])
for j,(x,y,z,width,h) in enumerate([(-110,260,94,152,11),(153,318,90,189,12),(30,297,113,202,9),(-63,291,76,108,5)]):
    verts=[];faces=[];uvs=[];weights=[]
    for iy in range(11):
        for ix in range(36):
            u,v=ix/35,iy/10
            a=(u-.5)*width
            verts.append((x+a,y+(v-.5)*33,z+(v-.5)*h+2.8*sin(u*7)+a*(.02+j*.009)))
            uvs.append((u,v))
            w=smooth(.00,.32,min(u,1-u))*smooth(.00,.40,min(v,1-v))*.50
            weights.extend((w,w,w,1))
            if ix and iy:
                i=iy*36+ix
                faces.append((i-37,i-36,i,i-1))
    sheet=mesh('Pierzasta chmura o poranku',verts,faces,backdrop,[cloud])
    sheet.visible_shadow=False
    uv_layer=sheet.data.uv_layers.new(name='Maska obłoku')
    uv_layer.data.foreach_set('uv',[x for f in faces for i in f for x in uvs[i]])
    mask=sheet.data.color_attributes.new(name='Obłok',type='FLOAT_COLOR',domain='POINT')
    mask.data.foreach_set('color',weights)

# Always-visible overview tools and named anchor points for later placement.
def marker(name,x,y, offset=0,memo=''):
    o=add_obj(name,None,markers)
    o.empty_display_type='SPHERE';o.empty_display_size=.75
    o.location=(x,y,height(x,y)+offset)
    o.show_in_front=True
    if memo:o['Przeznaczenie']=memo
    return o
start=marker('START · Łąka Motyli',0,-30,.035,'Pozycja startu przyszłej gry')
start.empty_display_type='SINGLE_ARROW'
start.rotation_euler.x=pi/2
for name,x,y in [('Łąka Motyli',7,-18),('Szepczący Las',36,25),('Jezioro Luster',-36,27),('Kryształowe Wzgórza',54,85),
                 ('Zamek Siedmiu Barw',4,101),('Dąb Lampionów',ox,oy),('Grota za wodospadem',-63.2,69.4),('Stajnia',sx,sy-3)]:
    marker('Punkt · '+name,x,y,.07)
gems=section('Kryształy · znaczniki położenia',markers)
for name,x,y in [('Rubin',12,-5),('Bursztyn',28,23),('Cytryn',-63.2,69.4),('Jadeit',-26,33),
                 ('Akwamaryn',57,85),('Szafir',35,113),('Ametyst',11,109)]:
    o=marker('Kryształ · '+name,x,y,.95)
    markers.objects.unlink(o);gems.objects.link(o)
    o.empty_display_type='CUBE';o.empty_display_size=.42

def camera(name,location,target,lens):
    data=bpy.data.cameras.new(name);data.lens=lens
    data.clip_end=1600
    obj=add_obj(name,data,rig);obj.location=location
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
    return obj

maincam=camera('A · Widok ze startu',(.30,-34.0,height(.30,-34.0)+4.23),(.25,83,8.35),24.8)
aircam=camera('B · Panorama doliny',(134,-165,197),(-7,60,1.0),35.0)
shorecam=camera('C · Wodospad z brzegu',(-30.8,30.2,height(-30.8,30.2)+2.35),(-50,72,8.1),29)
castlecam=camera('D · Dziedziniec',(23.8,85.0,height(23.8,85.0)+12.1),(2.3,109,14.1),30)
sc.camera=maincam
sc['Etap']='Świat w Blenderze. Cztery kamery, pięć krain i punkty orientacyjne.'
sc['Kierunek w poziomie']='X = wschód, Y = północ'
sc['Licencje']='Tekstury CC0 z Poly Haven. W scenie znajduje się tekst Źródła i organizacja.'
help_text=bpy.data.texts.new('Źródła i organizacja')
help_text.write('''DOLINA SIEDMIU BARW — świat w Blenderze

Kolekcje 00–08 obejmują teren, pięć krain, tło, kamery i znaczniki.
Kamera A pokazuje główny widok. Kamera B pokazuje układ doliny.
Kamery C i D pokazują wodospad i dziedziniec.
Kolekcja „Trasy” zawiera pomocnicze krzywe ścieżek do późniejszego rozwoju gry.
Oświetlenie przedstawia ciepły poranek. Zapakowane tekstury i materiały są w pliku .blend.

Tekstury fotograficzne (kolor, normalne i chropowatość) — Poly Haven, CC0
https://polyhaven.com/a/aerial_grass_rock
https://polyhaven.com/a/sandy_gravel
https://polyhaven.com/a/rock_boulder_cracked
https://polyhaven.com/a/bark_brown_02
https://polyhaven.com/license

Geometria, roślinność, materiały proceduralne i układ sceny zostały przygotowane dla tej doliny.
''')

worldtree=sc.world.node_tree
bg=worldtree.nodes.get('Background');bg.inputs['Strength'].default_value=.24
sky=worldtree.nodes.new('ShaderNodeTexSky');sky.sky_type='NISHITA'
sky.sun_disc=False;sky.sun_elevation=.42;sky.sun_rotation=2.06;sky.altitude=.22
sky.air_density=1.13;sky.dust_density=1.08
worldtree.links.new(sky.outputs[0],bg.inputs['Color'])
sun_data=bpy.data.lights.new('Poranne słońce','SUN')
sun_data.energy=2.75;sun_data.angle=.082;sun_data.color=(1.0,.864,.675)
sun=add_obj('Poranne słońce',sun_data,rig)
sun.rotation_euler=Vector((.70,.57,-.48)).to_track_quat('-Z','Y').to_euler()

sc.render.engine='CYCLES'
sc.cycles.samples=64
sc.cycles.use_denoising=False
sc.cycles.adaptive_threshold=.040
sc.cycles.max_bounces=6;sc.cycles.diffuse_bounces=3;sc.cycles.glossy_bounces=3
sc.cycles.transmission_bounces=4;sc.cycles.transparent_max_bounces=12
sc.render.resolution_x=1440;sc.render.resolution_y=810
sc.render.resolution_percentage=100
sc.render.threads_mode='FIXED';sc.render.threads=min(5,os.cpu_count() or 5)
sc.render.image_settings.file_format='JPEG'
sc.render.image_settings.quality=93
sc.view_settings.view_transform='AgX'
sc.view_settings.look='AgX - Medium High Contrast'
sc.view_settings.exposure=.34
sc.world.mist_settings.start=30
sc.world.mist_settings.depth=308
sc.world.mist_settings.falloff='QUADRATIC'
bpy.context.view_layer.use_pass_mist=True
sc.use_nodes=True
nodes=sc.node_tree.nodes;nodes.clear()
rl=nodes.new('CompositorNodeRLayers')
mult=nodes.new('CompositorNodeMath');mult.operation='MULTIPLY';mult.inputs[1].default_value=.43
sc.node_tree.links.new(rl.outputs['Mist'],mult.inputs[0])
mix=nodes.new('CompositorNodeMixRGB');mix.blend_type='MIX';mix.inputs[2].default_value=rgb('b0bec1')
sc.node_tree.links.new(mult.outputs[0],mix.inputs[0]);sc.node_tree.links.new(rl.outputs['Image'],mix.inputs[1])
output=nodes.new('CompositorNodeComposite');sc.node_tree.links.new(mix.outputs[0],output.inputs[0])
for i,n in enumerate([rl,mult,mix,output]):n.location=(i*205,0)
sc.render.filepath='//Panorama-ze-startu.jpg'

# First open shows an editable camera-oriented solid view.
for workspace in bpy.data.workspaces:
    for screen in workspace.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.clip_end=1500
                space.shading.type='SOLID';space.shading.color_type='MATERIAL'
                space.shading.light='STUDIO';space.shading.show_shadows=True
                space.overlay.show_overlays=False
                space.region_3d.view_perspective='CAMERA'
                space.region_3d.view_camera_zoom=8
land.select_set(True);bpy.context.view_layer.objects.active=land
bpy.context.preferences.filepaths.save_version=0
import os
import random
import bpy
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

sc=bpy.context.scene
main=sc.camera
cam=bpy.data.objects['B · Panorama doliny']
cam.location=(82,-71,167)
cam.rotation_euler=(Vector((-5,63,10))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.type='ORTHO'
cam.data.ortho_scale=212
cam.data.passepartout_alpha=1.0
for ob in [o for o in sc.objects if o.type=='CAMERA']:
    ob['Gęstość mgły w kadrze']=.07 if ob==cam else .43
nf=next(n for n in sc.node_tree.nodes if n.type=='MATH')
dr=nf.inputs[1].driver_add('default_value').driver
dr.type='AVERAGE'
var=dr.variables.new();var.name='mgla';var.type='SINGLE_PROP'
var.targets[0].id_type='SCENE';var.targets[0].id=sc
var.targets[0].data_path='camera["Gęstość mgły w kadrze"]'
sc.camera=cam
sc.render.resolution_y=900;sc.render.resolution_x=1440
bpy.context.view_layer.update()
for x,y,z in [(0,-30,3),(-44,49,.36),(4,124,41.5),(35,114,7),(61,85,10),(31,17,14)]:
    q=world_to_camera_view(sc,cam,Vector((x,y,z)))
    assert .025 < q.x < .975 and .025 < q.y < .975, q
print('overview coordinates verified, mist factor:',nf.inputs[1].default_value,flush=True)
rng=random.Random(437)
land=bpy.data.objects['Dolina · ciągła siatka terenu']
rock_data=[o.data for o in sc.objects if o.name.startswith('Ściana skalna wodospadu')]
lake=bpy.data.collections['03 · Jezioro Luster']
for x,y,sx,sy,sz in [
    (-72.4,71.9,3.8,3.0,3.0),(-69.6,72.0,2.4,2.2,2.35),(-67.2,73.6,2.7,2.4,2.64),
    (-58.3,70.2,2.0,2.1,2.28),(-55.3,72.7,2.7,2.3,3.3),(-52.3,74.1,2.6,2.1,3.6),
    (-47.1,73.3,3.0,2.5,2.6),(-42.4,70.8,2.15,2.0,2.9),(-39.6,69.9,2.6,2.8,3.3),
    (-37.4,70.4,2.5,2.4,3.35),(-34.8,72.2,2.6,2.6,3.12)
]:
    hit,p,*_=land.ray_cast(Vector((x,y,30)),Vector((0,0,-1)))
    z=p.z if hit else .05
    ob=bpy.data.objects.new('Wodospad · osadzone podnóże skały',rng.choice(rock_data))
    lake.objects.link(ob)
    ob.location=(x,y,z+sz*.64)
    ob.scale=(sx,sy,sz)
    ob.rotation_euler=(rng.uniform(-.13,.13),rng.uniform(-.19,.19),rng.uniform(0,6.28))

sc.camera=main
sc.render.resolution_y=810
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(OUT/'Dolina-Siedmiu-Barw.blend'),compress=True)
if 'test-render' in ARGS:
    sc.cycles.samples=11;sc.render.resolution_percentage=56
    sc.render.filepath=str(OUT/'test-start.jpg')
    bpy.ops.render.render(write_still=True)
print('ŚWIAT GOTOWY',len(bpy.data.objects),'obiektów',len(photo_cache),'map PBR',flush=True)
