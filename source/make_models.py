"""Generate the game's original rigged characters. Run with Blender in background mode."""
import bpy
import math
import random
from pathlib import Path
from mathutils import Vector

OUT = Path(__file__).resolve().parents[1] / 'dist' / 'assets'
random.seed(14)


def clear():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for action in list(bpy.data.actions):
        bpy.data.actions.remove(action)


def material(name, color, rough=.62, metal=0):
    m = bpy.data.materials.new(name)
    m.diffuse_color = (*color, 1)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Base Color'].default_value = (*color, 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    return m


def smooth(obj, mat):
    if mat:
        obj.data.materials.append(mat)
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def ball(name, center, scale, mat=None, detail=24):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=detail, ring_count=max(8, detail//2), location=center)
    o = bpy.context.object
    o.name = name
    o.scale = scale
    return smooth(o, mat)


def oval(name, start, end, width, depth, mat=None, stretch=.56):
    vector = Vector(end) - Vector(start)
    o = ball(name, (Vector(start)+Vector(end))/2, (width,depth,vector.length*stretch),mat)
    o.rotation_euler = vector.to_track_quat('Z','Y').to_euler()
    return o


def tube(name, points, radius, mat, resolution=5):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = resolution
    curve.bevel_resolution = 2
    curve.bevel_depth = radius
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points)-1)
    for i, (p, value) in enumerate(zip(spline.bezier_points, points)):
        p.co = value[:3]
        p.radius = value[3] if len(value)==4 else 1
        p.handle_left_type = p.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    return smooth(bpy.context.object,mat)


def cone(name, start,end,radius,mat,tip=.012):
    v=Vector(end)-Vector(start)
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=radius, radius2=tip, depth=v.length,
                                   location=(Vector(start)+Vector(end))/2)
    o=bpy.context.object
    o.name=name
    o.rotation_euler=v.to_track_quat('Z','Y').to_euler()
    return smooth(o,mat)


def union(name, objects, mat):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objects: o.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    bpy.ops.object.join()
    o=bpy.context.object
    o.name=name
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    mod=o.modifiers.new('Connected surface','REMESH')
    mod.mode='VOXEL'
    mod.voxel_size=.031
    bpy.ops.object.modifier_apply(modifier=mod.name)
    mod=o.modifiers.new('Smooth surface','SMOOTH')
    mod.factor=1.2
    mod.iterations=6
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(island_margin=.025)
    bpy.ops.object.mode_set(mode='OBJECT')
    return smooth(o,mat)


def rig(name, specs):
    data=bpy.data.armatures.new(name)
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    bpy.ops.object.mode_set(mode='EDIT')
    for key,head,tail,parent in specs:
        b=data.edit_bones.new(key)
        b.head,b.tail=head,tail
        if parent: b.parent=data.edit_bones[parent]
    bpy.ops.object.mode_set(mode='OBJECT')
    for b in obj.pose.bones: b.rotation_mode='XYZ'
    return obj


def skin(rig_obj,obj,bone):
    group=obj.vertex_groups.new(name=bone)
    group.add(list(range(len(obj.data.vertices))),1,'REPLACE')
    mod=obj.modifiers.new('Skin','ARMATURE')
    mod.object=rig_obj
    obj.parent=rig_obj
    return obj


def clip(rig_obj,name,length,fn,segments=12):
    rig_obj.animation_data_create()
    action=bpy.data.actions.new(name)
    rig_obj.animation_data.action=action
    for frame_index in range(segments+1):
        p=frame_index/segments
        frame=1+length*p
        values=fn(p)
        for bone in rig_obj.pose.bones:
            rotation, location=values.get(bone.name, ((0,0,0),(0,0,0)))
            bone.rotation_euler=rotation
            bone.location=location
            bone.keyframe_insert('rotation_euler',frame=frame,group=bone.name)
            bone.keyframe_insert('location',frame=frame,group=bone.name)
    rig_obj.animation_data.action=None
    track=rig_obj.animation_data.nla_tracks.new()
    track.name=name
    track.strips.new(name,1,action)


def export(name):
    # One skinned primitive per material, with vertex groups retained for each bone.
    groups={}
    for obj in bpy.context.scene.objects:
        if obj.type=='MESH' and obj.parent and obj.parent.type=='ARMATURE':
            groups.setdefault(obj.data.materials[0],[]).append(obj)
    for material,parts in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for part in parts:part.select_set(True)
        bpy.context.view_layer.objects.active=max(parts,key=lambda x:len(x.data.vertices))
        if len(parts)>1:bpy.ops.object.join()
        bpy.context.view_layer.objects.active.name=material.name
    bpy.context.scene.render.fps=24
    bpy.context.scene.frame_set(1)
    bpy.ops.export_scene.gltf(filepath=str(OUT/name),export_format='GLB',export_animations=True,
                             export_animation_mode='NLA_TRACKS',export_def_bones=True)


def horse(echo=False):
    clear()
    fur=material('Iskra · sierść',(.39,.66,.97) if echo else (.87,.86,.79),.78)
    face=material('Iskra · pysk',(.69,.58,.54),.65)
    inner=material('Iskra · uszy',(.57,.33,.32))
    hoof=material('Iskra · kopyta',(.20,.15,.14),.60)
    mane_colors=[material('Iskra · grzywa '+str(i),[(.49,.18,.84),(.53,.79,1.),(.80,.51,.98),(.95,.94,1.)][i] if echo else c,.38) for i,c in enumerate([
        (.78,.68,.55),(.92,.85,.67),(.85,.76,.62),(.96,.91,.80)])]
    eye=material('Oczy',(.036,.024,.021),.2)
    gleam=material('Blask oczu',(1,.97,.88),.27)
    gold=material('Róg',(.88,.52,.16),.31,.45)
    gold2=material('Spirala rogu',(1,.79,.38),.39,.38)
    tack=material('Skóra siodła',(.145,.065,.038),.52)
    saddle=material('Czaprak',(.27,.105,.36),.82)
    trim=material('Przeszycie',(.88,.57,.27),.56,.16)
    skin_mat=material('Lila · skóra',(.85,.484,.322),.56)
    cheeks=material('Lila · policzki',(.85,.32,.239),.77)
    jacket=material('Lila · aksamit',(.243,.041,.533),.6)
    shirt=material('Lila · płatki',(.656,.278,.866),.48)
    pants=material('Lila · bryczesy',(.227,.094,.307),.74)
    boot=material('Lila · skórzane buty',(.079,.025,.048),.37)
    hair=material('Lila · tęczowy warkocz',(.90,.90,.90),.376)
    lightHair=material('Lila · tęczowe pasma',(1.,1.,1.),.354)
    silk=material('Lila · szarfa',(.015,.26,.267),.36)
    jewel=material('Lila · rosa',(.083,.93,.8),.19,.25)
    rose=material('Lila · róża',(.846,.125,.253),.44)
    wings=material('Lila · skrzydła',(1,1,1),.43)
    legs=[]
    specs=[('Iskra',(0,0,1.4),(0,0,2.4),None),('Rider',(0,-.243,2.395),(0,-.243,2.85),'Iskra'),
           ('Mane',(0,1,2.46),(0,1.4,2.78),'Iskra'),('Tail',(0,-1.23,1.88),(0,-1.74,1.58),'Iskra')]
    for xsign, side in [(-1,'L'),(1,'R')]:
        specs.append(('Wing'+side,(xsign*.082,-.388,2.675),(xsign*.082,-.388,3.04),'Rider'))
        for y, prefix in [(.77,'Front'),(-.84,'Back')]:
            fore=prefix=='Front'
            a=(xsign*.37,y,1.55)
            b=(xsign*.37,y+(.055 if fore else -.24),.83)
            c=(xsign*.37,y+(-.04 if fore else -.08),.18)
            key=prefix+side
            specs.extend([(key,a,b,'Iskra'),(key+'Knee',b,c,key)])
            legs.append((key,a,b,c,fore,xsign))
    r=rig('IskraRig',specs)
    # Continuous anatomy and a tapered neck, head and muzzle.
    body=union('Continuous coat',[
        ball('Barrel',(0,-.15,1.64),(.55,1.19,.59)),
        ball('Chest',(0,.69,1.67),(.48,.53,.61)),
        ball('Rump',(0,-1.01,1.68),(.52,.57,.57)),
        oval('Neck',(0,.66,1.76),(0,1.32,2.61),.38,.42,stretch=.78),
        oval('Throatlatch',(0,1.21,2.31),(0,1.45,2.70),.26,.27,stretch=.82),
        ball('Head',(0,1.48,2.64),(.285,.39,.33)),
        oval('Jaw',(0,1.57,2.66),(0,2,2.44),.205,.239,stretch=.72),
        ball('Muzzle',(0,1.98,2.43),(.23,.24,.17))
    ],fur)
    skin(r,body,'Iskra')
    def coat(obj): return skin(r,obj,'Iskra')
    coat(ball('Velvet muzzle',(0,2.04,2.41),(.204,.16,.122),face))
    for sign in [-1,1]:
        coat(ball('Nostril',(sign*.159,2.141,2.455),(.046,.039,.025),eye))
        coat(oval('Ear',(sign*.18,1.35,2.85),(sign*.26,1.36,3.24),.093,.065,fur,stretch=.6))
        coat(oval('Ear lining',(sign*.208,1.414,2.92),(sign*.277,1.419,3.18),.049,.030,inner,stretch=.54))
        coat(ball('Eye',(sign*.252,1.645,2.73),(.059,.071,.061),eye))
        coat(ball('Eye glint',(sign*.306,1.667,2.754),(.016,.017,.015),gleam,12))
        coat(tube('Soft bridle',[(sign*.18,2.06,2.469),(sign*.221,1.9,2.535),(sign*.297,1.55,2.599),(sign*.238,1.31,2.86)],.018,tack))
        coat(tube('Rein',[(sign*.208,1.99,2.43),(sign*.39,1.04,2.23),(sign*.285,.18,2.43)],.015,tack))
        coat(tube('Brow',[(sign*.254,1.70,2.795),(sign*.268,1.62,2.817),(sign*.271,1.53,2.810)],.008,mane_colors[0]))
        coat(ball('Bridle ring',(sign*.251,1.78,2.566),(.020,.049,.051),trim,16))
        coat(tube('Rim of muzzle',[(sign*.146,2.165,2.39),(sign*.18,2.12,2.371),(sign*.195,2.044,2.376)],.007,face))
    horn_a=(0,1.7,2.88)
    horn_b=(0,2.00,3.50)
    coat(cone('Golden horn',horn_a,horn_b,.122,gold))
    pts=[]
    for i in range(80):
        t=i/79
        a=t*math.tau*5
        w=.122*(1-t)+.014*t
        pts.append((math.cos(a)*w,1.7+.3*t+math.sin(a)*w*.9,2.88+.62*t-math.sin(a)*w*.43,max(.15,1-t)))
    coat(tube('Horn spiral',pts,.014,gold2,2))
    # Braid the roots along the crest on both sides of the neck.
    for i in range(24):
        t=i/23
        z=2.94-.61*t
        y=1.35-.91*t
        side=1 if i%2 else -1
        skin(r,tube('Mane strand',[(0,y,z,.95),(side*.19,y-.04,z-.025,1.08),
             (side*(.29+.10*t),y-.13,z-.21,.84),(side*(.34+.09*t),y-.25,z-.43,.12)],
             .052+random.random()*.025,mane_colors[i%4]),'Mane')
    # Flowing tapered locks, with shorter fine strands over a denser core.
    def locks(kind,bone,mats,count,fn):
        for j,ma in enumerate(mats):
            verts=[];faces=[]
            for i in range(j,count,len(mats)):
                params=fn(i)
                for k in range(14):
                    t=k/13;center,radius=params(t)
                    a=Vector(params(min(1,t+.005))[0])-Vector(params(max(0,t-.005))[0])
                    b=a.cross(Vector((1,0,0))).normalized()
                    c=a.cross(b).normalized()
                    start=len(verts)
                    for n in range(4):
                        ang=math.tau*n/4
                        verts.append(Vector(center)+radius*(math.cos(ang)*b+math.sin(ang)*c))
                    if k:
                        for n in range(4):
                            h=(n+1)%4
                            faces.append((start-4+n,start-4+h,start+h,start+n))
            data=bpy.data.meshes.new(kind)
            data.from_pydata(verts,[],faces);data.update()
            obj=bpy.data.objects.new(kind,data);bpy.context.collection.objects.link(obj)
            skin(r,smooth(obj,ma),bone)
    def tail(i):
        a=random.uniform(-1,1);u=random.uniform(-1,1);phi=random.random()*math.tau
        size=random.uniform(.021,.042) if i<78 else random.uniform(.003,.012)
        length=random.uniform(.83,1.08)
        def sample(t):
            q=t*length
            x=a*(.07+.178*math.sin(q*2.39))+.064*math.sin(q*7.9+.32)+.03*q*math.sin(13*q+phi)+.091*q*q
            y=-1.38-.63*(1-math.exp(-4.9*q))+.11*u*q+.043*math.sin(q*8.6)
            z=2.015-q*1.55+.10*math.sin(q*4.9)+u*.06
            return (x,y,z),size*max(.025,(1-t**3.8)**.77)
        return sample
    locks('Ogon','Tail',mane_colors,192,tail)
    def forelock(i):
        # Slightly different lengths keep the silhouette soft as the neck moves.
        rng=random.Random(497+i)
        u=((i//2)*.61803399)%1
        side=1 if (i+i//4)%2 else -1
        root=1.32-.90*u
        phase=5.1*u+.42*rng.random()
        length=(.54+.22*math.sin(math.pi*u))*(.91+.25*rng.random())
        thick=rng.uniform(.016,.038) if i<128 else rng.uniform(.004,.012)
        spread=.305+.164*u+.065*rng.random()
        def sample(t):
            f=math.sin(t*1.77)
            x=side*(spread*f+.035*math.sin(9*t+phase)*t+.027*math.sin(t*4.4))
            y=root-.29*t+.039*math.sin(8*t+phase)
            z=2.946-.60*u+.072*math.sin(t*4)-length*t**1.25
            return (x,y,z),thick*max(.025,(1-t**2.5)**.77)
        return sample
    locks('Grzywa','Mane',mane_colors,240,forelock)
    for key,a,b,c,fore,sign in legs:
        skin(r,oval('Upper leg',a,b,.149 if fore else .212,.174 if fore else .24,fur,stretch=.71),key)
        skin(r,ball('Knee',b,(.108,.112,.13),fur),key+'Knee')
        skin(r,oval('Cannon',b,c,.082,.086,fur,stretch=.60),key+'Knee')
        skin(r,ball('Fetlock',c,(.104,.115,.118),fur),key+'Knee')
        skin(r,cone('Hoof',(c[0],c[1]+.025,.035),(c[0],c[1],.21),.136,hoof,.092),key+'Knee')
    if not echo:
        coat(ball('Saddle blanket',(0,-.27,2.049),(.57,.59,.22),saddle))
        coat(ball('Saddle seat',(0,-.24,2.205),(.35,.47,.12),tack))
        coat(ball('Cantle',(0,-.60,2.25),(.32,.13,.16),tack))
        for sign in [-1,1]:
            coat(tube('Trim',[(sign*.35,-.73,2.13),(sign*.52,-.53,2.02),(sign*.57,-.25,2.015),(sign*.51,.09,2.04),(sign*.36,.19,2.14)],.015,trim))
            # Leathers go over the flap. The sole rests on a brass tread.
            coat(tube('Leather',[(sign*.32,-.24,2.23),(sign*.555,-.155,1.98),(sign*.594,-.10,1.82)],.022,tack))
            coat(tube('Stirrup',[(sign*x,-.084,z) for x,z in [(.53,1.644),(.522,1.754),(.591,1.826),(.692,1.745),(.694,1.644),(.53,1.644)]],.012,gold,3))
        def rider(obj): return skin(r,obj,'Rider')
        def fabric(name,vertices,uvs,faces,mat,bone):
            mesh=bpy.data.meshes.new(name)
            mesh.from_pydata(vertices,[],faces)
            layer=mesh.uv_layers.new()
            for loop in mesh.loops: layer.data[loop.index].uv=uvs[loop.vertex_index]
            obj=bpy.data.objects.new(name,mesh)
            bpy.context.collection.objects.link(obj)
            skin(r,smooth(obj,mat),bone)
            return obj

        # Tailor the tunic with a continuous waist, shaped armholes and a scalloped hem.
        def dress(rings,mat,bone='Rider',petals=False):
            verts=[];uv=[];faces=[];n=80
            for i,(z,y,rx,ry) in enumerate(rings):
                for j in range(n+1):
                    a=j*math.tau/n
                    f=(i/(len(rings)-1))**2 if petals else 0
                    wave=.5-.5*math.cos(10*a)
                    b=1+.075*f*wave
                    verts.append((math.sin(a)*rx*b,y-ry*math.cos(a)*b,z-f*(wave*.065+.055*math.sin(a)**2)))
                    uv.append((j/n,i/(len(rings)-1)))
                    k=len(verts)-1
                    if i*j:
                        q=(k-n-2,k-n-1,k,k-1)
                        faces.append(q[::-1] if petals else q)
            fabric('Petals' if petals else 'Velvet',verts,uv,faces,mat,bone)
            if petals:
                skin(r,tube('Gilded hem',verts[-n-1:],.006,gold2,1),bone)
                for j in range(0,n,8):
                    skin(r,tube('Petal seam',verts[j::n+1],.005,shirt,2),bone)

        coat(ball('Seat',(0,-.256,2.341),(.232,.211,.119),pants))
        dress([(2.285,-.255,.218,.193),(2.393,-.247,.228,.18),(2.50,-.24,.159,.128),
               (2.577,-.236,.161,.124),(2.72,-.213,.207,.15),(2.789,-.213,.208,.124),
               (2.83,-.206,.134,.090),(2.845,-.20,.085,.076)],jacket)
        dress([(2.48,-.244,.191,.155),(2.431,-.246,.258,.201),(2.417,-.217,.359,.304),
               (2.376,-.185,.452,.355),(2.306,-.162,.52,.368)],shirt,'Iskra',True)
        dress([(2.59,-.23,.175,.142),(2.54,-.238,.191,.15),(2.485,-.246,.262,.19),
               (2.431,-.25,.331,.247)],jacket,'Rider',True)
        rider(ball('Sash',(0,-.235,2.551),(.181,.153,.064),silk))
        rider(ball('Buckle',(0,-.077,2.553),(.049,.016,.046),gold))
        rider(ball('Stone',(0,-.064,2.556),(.028,.012,.030),jewel,16))
        rider(cone('Neck',(0,-.207,2.78),(0,-.168,2.991),.086,skin_mat,.081))
        rider(ball('Collar',(0,-.201,2.827),(.156,.129,.054),shirt))
        rider(tube('Necklace',[(-.139,-.159,2.844),(-.113,-.103,2.794),(0,-.05,2.728),(.113,-.103,2.794),(.139,-.159,2.844)],.009,gold2))
        rider(ball('Brooch',(0,-.056,2.733),(.039,.015,.048),silk,16))
        # Face with a rounded brow, tapered chin, high cheeks and soft swept fringe.
        rider(ball('Face',(0,-.139,3.073),(.193,.182,.218),skin_mat,36))
        rider(ball('Hair cap',(0,-.207,3.123),(.217,.193,.206),hair,32))
        # Fine locks combed from the parting, converging behind the circlet.
        def parting(i):
            split=(i-11.5)/11.5
            def arc(t):
                phi=split*(1.48-.87*t**2)+.045*math.sin(5*t+i*.34)
                u=.096+1.93*t
                x=.219*math.sin(u)*math.sin(phi)
                y=-.207-.194*math.sin(u)*math.cos(phi)
                z=3.123+.208*math.cos(u)
                return (x,y,z),(.009+.003*math.sin(i*3))*(.2+.8*math.sin(math.pi*t)**.66)
            return arc
        locks('Pasma znad czoła','Rider',[hair,lightHair],24,parting)
        rider(ball('Nose',(0,.043,3.031),(.027,.024,.021),skin_mat,16))
        rider(tube('Smile',[(-.046,.026,2.997,.35),(0,.032,2.984),(.046,.026,2.997,.35)],.007,rose,4))
        for sign,side in [(-1,'L'),(1,'R')]:
            def strand(name,points,radius,mat,bone='Rider',res=4):
                return skin(r,tube(name,[(sign*x,y,z,*v) for x,y,z,*v in points],radius,mat,res),bone)
            rider(ball('Sclera',(sign*.073,.027,3.071),(.035,.015,.043),gleam,16))
            rider(ball('Iris',(sign*.07,.038,3.072),(.024,.012,.032),silk,16))
            rider(ball('Eye',(sign*.068,.046,3.074),(.017,.009,.025),eye,16))
            rider(ball('Catchlight',(sign*.062,.054,3.084),(.008,.004,.009),gleam,12))
            strand('Lash',[(.041,.039,3.092,.3),(.077,.037,3.114),(.103,.020,3.097),(.121,.014,3.101,.2)],.006,tack)
            strand('Brow',[(.041,.041,3.135,.5),(.069,.031,3.145),(.107,.011,3.132,.28)],.008,tack)
            cheek=rider(ball('Blush',(sign*.112,.003,3.018),(.031,.005,.014),cheeks,16))
            cheek.rotation_euler.z=-sign*.65
            strand('Pointed ear',[(.155,-.157,3.009),(.194,-.177,3.049,.91),(.252,-.232,3.126,.04)],.048,skin_mat)
            rider(ball('Moon earring',(sign*.206,-.157,3.003),(.016,.017,.024),gold2,12))
            for j in range(6):
                t=j/5
                strand('Combed waves',[(.008,-.15,3.304),(.101,-.008-.14*t,3.222+.062*t),
                     (.17+.025*t,-.076-.16*t,3.136+.062*t),(.165,-.272-.063*t,3.035),
                     (.072,-.39,2.97,.25)],.042,lightHair if j in [1,4] else hair)
            strand('Curl',[(.155,-.081,3.185),(.176,-.068,3.063),(.152,-.057,2.927),(.183,-.058,2.858,.06)],.029,lightHair)
            strand('Circlet',[(0,.054,3.178),(.133,.008,3.214),(.216,-.165,3.197),(.166,-.326,3.179),(.01,-.401,3.153)],.012,gold2)
            strand('Tiara',[(0,.043,3.265),(.082,.026,3.195),(.155,-.029,3.237),(.191,-.092,3.194)],.009,gold)
            for j in range(5):
                a=math.tau*j/5
                rider(ball('Blossom',(sign*.208,-.139+.036*math.cos(a),3.184+.036*math.sin(a)),(.021,.028,.028),rose,12))
            rider(ball('Pollen',(sign*.227,-.139,3.184),(.017,.018,.018),gold2,12))
            # Pin the hands to the ends of the reins. Blend the bridle arm from elbow to wrist.
            rider(ball('Puffed sleeve',(sign*.198,-.21,2.747),(.093,.116,.111),shirt,20))
            strand('Sleeve',[(.213,-.212,2.765,1.08),(.248,-.189,2.652),(.279,-.136,2.507,.87)],.079,jacket)
            arm=strand('Arm',[(.277,-.154,2.539,.91),(.286,-.091,2.498),(.29,.112,2.452,.71)],.068,jacket)
            grip=arm.vertex_groups.new(name='Iskra')
            for v in arm.data.vertices:
                w=max(0,min(1,(v.co.y+.136)/.24))
                grip.add([v.index],w,'REPLACE')
                arm.vertex_groups['Rider'].add([v.index],1-w,'REPLACE')
            coat(ball('Cuff',(sign*.29,.104,2.457),(.062,.04,.063),gold2,16))
            coat(ball('Glove',(sign*.285,.165,2.437),(.055,.067,.057),boot,16))
            coat(ball('Thumb',(sign*.247,.18,2.467),(.025,.037,.023),boot,12))
            strand('Thigh',[(.133,-.268,2.341,1.21),(.33,-.134,2.246,1.01),(.504,.024,2.086,.91),(.547,.034,2.004,.74)],.117,pants,'Iskra')
            coat(ball('Knee',(sign*.546,.029,2.007),(.088,.103,.097),pants,16))
            strand('Boot',[(.553,.023,2.017,.94),(.587,-.037,1.893),(.603,-.136,1.711,.72)],.094,boot,'Iskra')
            coat(ball('Boot top',(sign*.569,.007,1.975),(.103,.115,.049),tack,18))
            coat(ball('Boot button',(sign*.668,.007,1.976),(.014,.019,.018),gold,12))
            coat(ball('Toe',(sign*.608,-.057,1.707),(.081,.167,.065),boot,20))
            coat(ball('Sole',(sign*.608,-.054,1.664),(.084,.172,.022),tack,16))
            # Two curved, leaf-like lobes for each side. The veins follow the surface UVs.
            for top in [True,False]:
                vs=[];uv=[];faces=[];n=10
                for i in range(29):
                    t=i/28
                    w=(.215 if top else .156)*math.sin(t*math.pi)**.72*(.82+.44*t)
                    for j in range(n+1):
                        u=j/n;d=w*(2*u-1)
                        x=.082+(.587*t+.065*math.sin(math.pi*t)-.793*d if top else .58*t+.31*d)
                        z=2.675+(.87*t+.608*d if top else -.293*t+.942*d+.066*math.sin(math.pi*t))
                        y=-.388-(.478 if top else .533)*t-.064*math.sin(math.pi*t)*(1-(2*u-1)**2)
                        vs.append((sign*x,y,z));uv.append((u,1-t))
                        k=len(vs)-1
                        if i*j:faces.append((k-n-2,k-n-1,k,k-1))
                fabric('Wings',vs,uv,faces,wings,'Wing'+side)
        rider(ball('Dewdrop',(0,.052,3.212),(.03,.022,.042),jewel,16))
        for j in range(3):
            points=[]
            for i in range(26):
                t=i/25;a=t*4.8*math.pi+math.tau*j/3
                points.append((.054*math.sin(a)*(1-.55*t)+.038*math.sin(5*t),-.373-.125*t+.031*math.cos(a),3.09-.581*t,1.05-.45*t))
            rider(tube('Braid',points,.052,hair if j==0 else lightHair,2))
        for j in range(3):
            t=.19+j*.274
            x=.038*math.sin(5*t);y=-.468-.125*t;z=3.09-.581*t
            for k in range(5):
                a=math.tau*k/5
                rider(ball('Braid petal',(x+.021*math.cos(a),y,z+.021*math.sin(a)),(.015,.009,.015),gold2,12))
            rider(ball('Heart',(x,y-.012,z),(.012,.008,.012),jewel,12))
        rider(ball('Tie',(-.036,-.49,2.53),(.058,.059,.03),gold,16))
        rider(tube('Tassel',[(-.036,-.49,2.537),(-.026,-.528,2.469),(0,-.531,2.401,.06)],.05,hair))
    def pose(p,kind):
        a=p*math.tau
        swing={'Stój':.013,'Stęp':.28,'Kłus':.41,'Galop':.56,'Skok':0}[kind]
        jumping=kind=='Skok'
        tuck=math.sin(math.pi*p) if jumping else 0
        bob=math.sin(2*a)*swing*.09
        values={'Iskra':((.007*math.sin(a) + (-.21*math.sin(a) if jumping else 0),0,0),(0,bob,0)),
                'Rider':((-.055*math.sin(2*a)*swing-.354*tuck,0,.026*math.cos(a)*swing),(0,0,0)),
                'Mane':((.08*math.sin(a)-.17*tuck,0,.09*math.cos(a)),(0,0,0)),
                'Tail':((.13*math.cos(a)+.21*tuck,0,.13*math.sin(a)),(0,0,0))}
        for sign,side in [(-1,'L'),(1,'R')]:
            sweep=.115*math.sin(a*(2 if jumping else 1))-.19*swing+.09*tuck
            values['Wing'+side]=((.034*math.cos(a),sign*sweep,sign*.044*math.sin(2*a)),(0,0,0))
        for key,_,_,_,fore,sign in legs:
            phase=(0 if sign==1 else (1.1 if kind=='Galop' else math.pi)) + (0 if fore else (2.1 if kind=='Galop' else math.pi))
            s=math.sin(a+phase)
            values[key]=((swing*s+(tuck*(.84 if fore else -.56)),0,0),(0,0,0))
            values[key+'Knee']=((swing*.86*max(0,-s)+tuck*(-1.32 if fore else .89),0,0),(0,0,0))
        return values
    for name,length in [('Stój',55),('Stęp',31),('Kłus',22),('Galop',18),('Skok',20)]:
        clip(r,name,length,lambda p,k=name:pose(p,k))
    export('echo.glb' if echo else 'lila-i-iskra.glb')


def creature(kind):
    clear()
    names=['Troll','Chochlik','Smok']
    name=names[kind]
    colors=[(.39,.47,.25),(.22,.62,.48),(.47,.67,.9)]
    coat=material(name+' · kolor',colors[kind])
    light=material(name+' · jasny',[(.67,.61,.41),(.52,.82,.59),(.84,.9,1)][kind])
    leaf=material(name+' · ozdoba',[(.18,.34,.12),(.63,.25,.16),(.57,.46,.86)][kind])
    eyes=material('Źrenice',(.024,.043,.04),.26)
    sclera=material('Białka',(.99,.88,.72),.34)
    specs=[('Main',(0,0,.13),(0,0,1.5),None),('Head',(0,0,1.1),(0,0,1.82),'Main')]
    for s,k in [(-1,'Left'),(1,'Right')]:
        specs.append((k,(s*.53,0,1.15),(s*.9,.2,.77),'Main'))
    r=rig(name+'Rig',specs)
    def put(o,b='Main'): return skin(r,o,b)
    put(ball('Tułów',(0,0,.96),(.64,.45,.69),coat))
    put(ball('Brzuszek',(0,.333,.92),(.42,.197,.47),light))
    put(ball('Głowa',(0,.08,1.67),(.58,.47,.47),coat),'Head')
    put(ball('Nos',(0,.51,1.62),(.177,.159,.133),light),'Head')
    put(tube('Uśmiech',[(-.20,.467,1.47),(0,.502,1.42),(.20,.467,1.47)],.024,eyes),'Head')
    for s,k in [(-1,'Left'),(1,'Right')]:
        put(ball('Białko',(s*.218,.491,1.748),(.136,.072,.126),sclera),'Head')
        put(ball('Źrenica',(s*.196,.553,1.725),(.064,.037,.070),eyes),'Head')
        put(ball('Blask',(s*.179,.583,1.753),(.019,.013,.022),sclera,12),'Head')
        put(oval('Ramię',(s*.47,0,1.23),(s*.86,.26,.80),.173,.167,coat,stretch=.69),k)
        put(ball('Dłoń',(s*.85,.27,.79),(.151,.151,.146),light),k)
        put(ball('Stopa',(s*.27,.21,.23),(.34,.345,.216),coat))
        if kind==2:
            put(oval('Skrzydło',(s*.44,-.1,1.32),(s*1.02,-.29,1.78),.18,.17,leaf,stretch=.62),k)
            put(cone('Róg',(s*.32,.01,1.988),(s*.41,-.09,2.36),.116,light),'Head')
        else:
            put(oval('Ucho',(s*.45,.038,1.69),(s*.75,.04,1.84),.133,.096,coat,stretch=.68),'Head')
    if kind==0:
        for i in range(11):
            a=random.uniform(0,math.tau)
            put(ball('Mech',(.43*math.cos(a),.31*math.sin(a),1.96+random.random()*.08),(.20,.15,.12),leaf,14),'Head')
    elif kind==1:
        put(cone('Czapka',(0,.041,1.91),(.11,-.21,2.60),.49,leaf),'Head')
        put(ball('Pompon',(.11,-.21,2.61),(.115,.115,.115),light),'Head')
    else:
        put(tube('Ogon',[(0,-.35,1.11,1.5),(0,-.78,.76,1),(.29,-1.13,.91,.5),(.38,-1.31,1.13,.12)],.19,coat))
        for i in range(5):
            put(ball('Obłoczek',(-.4+i*.22,-.33,1.43+math.cos(i)*.055),(.24,.23,.22),light,16))
    def pose(p,dance):
        a=p*math.tau
        amp=.22 if dance else .034
        return {'Main':((0,amp*math.sin(a),amp*math.cos(a)),(0,abs(math.sin(a))*(.30 if dance else .034),0)),
                'Head':((amp*math.sin(a+.5),0,amp*math.cos(a)),(0,0,0)),
                'Left':((amp*2*math.cos(a),0,amp*4*math.sin(a)),(0,0,0)),
                'Right':((amp*2*math.sin(a),0,-amp*4*math.cos(a)),(0,0,0))}
    clip(r,'Spokój',48,lambda p:pose(p,False))
    clip(r,'Taniec',36,lambda p:pose(p,True))
    export(['troll.glb','chochlik.glb','smok.glb'][kind])


import sys
if "--echo" in sys.argv:
    horse(True)
else:
    horse()
    for kind in range(3):
        creature(kind)
