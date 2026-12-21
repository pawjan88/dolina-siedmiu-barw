"""Castle maze for the game. Run within build_world.py, or on the previous
.blend with blender -b OLD.blend -P source/garden.py -- NEW.blend.
"""
import bpy, json, math, random, sys
from pathlib import Path
from mathutils import Vector
from math import sin,cos,pi

# x and northing in Blender metres. Three.js uses negative Z for north.
WALLS=[
    [20,98,26,98],[32,98,50,98],
    [26,104,32,104],
    [20,110,26,110],[32,110,44,110],
    [26,116,32,116],
    [26,122,32,122],[38,122,44,122],
    [20,128,50,128],
    [20,98,20,104],[20,110,20,128],
    [26,98,26,104],[32,104,32,122],
    [38,98,38,104],[38,110,38,116],
    [44,104,44,110],[44,116,44,122],
    [50,98,50,104],[50,110,50,128]
]
GATES=[[20,107],[29,98],[50,107]]
H=3.80
R=.62
rng=random.Random(92017)
def material(key):
    m=bpy.data.materials.new('Ogród · '+key)
    rgb=tuple((int(key[i:i+2],16)/255)**2.2 for i in [0,2,4])
    m.diffuse_color=(*rgb,1)
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color
    shader.inputs['Roughness'].default_value=.79
    return m

class Batch:
    def __init__(self):
        self.v=[];self.f=[];self.mi=[]
    def face(self,points,color):
        i=len(self.v);self.v.extend(points)
        self.f.append(tuple(range(i,len(self.v))));self.mi.append(color)
    def finish(self,name,col,colors):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.f)
        for c in colors:mesh.materials.append(material(c))
        mesh.polygons.foreach_set('material_index',self.mi)
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        col.objects.link(obj)
        return obj

def garden():
    scene=bpy.context.scene
    col=bpy.data.collections.get('Ogród · otwarty labirynt')
    if not col:
        col=bpy.data.collections.new('Ogród · otwarty labirynt')
        bpy.data.collections['05 · Zamek Siedmiu Barw'].children.link(col)
    for o in list(col.objects):
        if o.name.startswith(('Podstawa żywopłotu','Labirynt ·')):
            bpy.data.objects.remove(o,do_unlink=True)
    col['plan']=json.dumps(dict(walls=WALLS,gates=GATES,height=H,radius=R,bounds=[20,98,50,128]),separators=(',',':'))
    bpy.context.view_layer.update()
    ground=bpy.data.objects['Dolina · ciągła siatka terenu']
    def floor(x,y):
        hit,p,*_=ground.ray_cast(Vector((x,y,40)),Vector((0,0,-1)))
        if not hit:raise RuntimeError('No terrain under garden')
        return p.z
    walls=Batch();leaves=Batch();roses=Batch();gates=Batch()
    palette=['244c34','2b5b39','366636','427638','568339','68933c','80a84b','9bb854']
    # Trimmed foliage with a solid core, bevelled upper shoulders and a buried
    # lower edge. Every sample follows the evaluated surface on its own side.
    profile=[(-R,-.34),(-R,.09),(-R,.67),(-R,1.35),(-R,2.1),(-R,2.85),
        (-R,H-.28),(-R+.13,H-.065),(-R+.28,H),(0,H+.03),(R-.28,H),(R-.13,H-.065),(R,H-.28),
        (R,2.85),(R,2.1),(R,1.35),(R,.67),(R,.09),(R,-.34)]
    for x,y,xx,yy in WALLS:
        length=math.hypot(xx-x,yy-y)
        u=Vector(((xx-x)/length,(yy-y)/length,0));v=Vector((-u.y,u.x,0));k=Vector((0,0,1))
        def point(d,a,h):
            px=x+u.x*d+v.x*a;py=y+u.y*d+v.y*a
            return Vector((px,py,floor(px,py)+h))
        n=math.ceil((length+R*2)/.48)
        previous=[]
        for i in range(n+1):
            d=(length+2*R)*i/n-R
            row=[]
            for a,h in profile:
                row.append(point(d,a+rng.uniform(-.041,.041),h+rng.uniform(-.043,.043)))
            if i:
                for j in range(len(row)-1):
                    h=(profile[j][1]+profile[j+1][1])*.5
                    shade=max(0,min(7,int(1.43*h+rng.uniform(-.49,1.02))))
                    walls.face([previous[j],row[j],row[j+1],previous[j+1]],shade)
            if i in (0,n):walls.face(row if i==0 else row[::-1],2)
            previous=row
        # Individual leaf pairs on the sides and top. Use a single render batch.
        for j in range(int(length*63)):
            t=rng.uniform(-.5,length+.5);sign=rng.choice([-1,1])
            top=rng.random()<.30
            h=H+.045 if top else rng.uniform(.14,H-.16)
            a=rng.uniform(-.52,.52) if top else sign*(R+.03)
            center=point(t,a,h)
            nrm=k if top else v*sign;across=v if top else k
            theta=rng.random()*2*pi
            A=(u*cos(theta)+across*sin(theta))*rng.uniform(.095,.20)
            B=(u*sin(theta)-across*cos(theta))*rng.uniform(.048,.107)
            leaves.face([center+A,center+B,center-A,center-B+nrm*.056],max(0,min(7,int(h*1.35+rng.uniform(-.8,3)))))
        for j in range(int(length*.56)):
            t=rng.uniform(0,length);h=H+.11;side=rng.uniform(-.39,.39)
            for i in range(3):
                center=point(t+.19*sin(i*2.1),side+.15*cos(i*2.1),h+rng.uniform(-.03,.07))
                color=rng.choice([0,1,1,2,3])
                for l in range(5):
                    a=l*2*pi/5
                    r=Vector((cos(a),sin(a),0))*.134
                    b=Vector((-sin(a),cos(a),0))*.079
                    roses.face([center,center+r*.6-b,center+r+k*.063,center+r*.6+b],color)
                roses.face([center+Vector((.056,0,.043)),center+Vector((0,.056,.043)),center+Vector((-.056,0,.043)),center+Vector((0,-.056,.043))],4)
    for x,y in GATES:
        for sign in (-1,1):
            a=x if x!=29 else x+3*sign
            b=y+3*sign if x!=29 else y
            z=floor(a,b)
            # Pale masonry gateposts with a gold collar and a sapphire finial.
            prev=None
            for radius,level,c in [(1.02,-.48,0),(1.02,.37,0),(.86,.56,1),(.86,3.54,0),(.98,3.63,2),(.98,3.83,1),(1.06,3.93,0),(1.06,4.14,1),(.57,4.28,2),(.36,4.33,2),(.47,4.69,3),(.015,5.25,4)]:
                ring=[Vector((a+radius*cos((j+.5)*pi/4),b+radius*sin((j+.5)*pi/4),z+level)) for j in range(8)]
                if prev:
                    for j in range(8):gates.face([prev[j-1],prev[j],ring[j],ring[j-1]],c)
                prev=ring
    walls.finish('Labirynt · szpalery',col,palette)
    leaves.finish('Labirynt · listki',col,palette)
    roses.finish('Labirynt · róże',col,['cd526a','fb8496','ffe1b5','ffe8e5','ffd568'])
    gates.finish('Labirynt · wejścia',col,['d2b990','ffdfb1','de9e32','6394d5','80dbf4'])
    scene['Labirynt przy zamku']='30 × 30 m · trzy wejścia · wysokość żywopłotu 3,8 m'

if __name__=='__main__':
    dest=Path(sys.argv[sys.argv.index('--')+1]).resolve()
    garden()
    bpy.ops.wm.save_as_mainfile(filepath=str(dest),compress=True)
