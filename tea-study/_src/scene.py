import bpy as b, math as m, os
from mathutils import Vector
b.ops.wm.read_factory_settings(use_empty=True)
root=os.path.dirname(os.path.abspath(__file__))
def paint(n,c):
 o=b.context.object;o.name=n
 mat=b.data.materials.get(c) or b.data.materials.new(c)
 mat.diffuse_color=[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 if mat.node_tree:mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=mat.diffuse_color
 o.data.materials.append(mat)
 return o
def box(n,p,d,c,r=.005,a=0):
 b.ops.mesh.primitive_cube_add(size=1,location=p)
 o=paint(n,c);o.dimensions=d;b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 if r:
  q=o.modifiers.new('soft edge','BEVEL');q.width=r;q.segments=3
 o.rotation_euler.z=a;return o
def path(n,pts,w,c):
 q=b.data.curves.new(n,'CURVE');q.dimensions='3D';q.bevel_depth=w;q.bevel_resolution=3
 s=q.splines.new('POLY');s.points.add(len(pts)-1)
 for v,p in zip(s.points,pts):v.co=(*p,1)
 o=b.data.objects.new(n,q);b.context.collection.objects.link(o);b.context.view_layer.objects.active=o;paint(n,c)
def ring(n,profile,c):
 v=[];f=[]
 for j,(r,h) in enumerate(profile):
  for i in range(96):
   t=i*m.pi/48;v.append((.17+r*m.cos(t),r*m.sin(t),.75+h))
   k=j*96+i;l=j*96+(i+1)%96
   if j:f.append((k-96,l-96,l,k))
 mesh=b.data.meshes.new(n);mesh.from_pydata(v,[],f);o=b.data.objects.new(n,mesh);b.context.collection.objects.link(o);b.context.view_layer.objects.active=o;paint(n,c)
 for p in mesh.polygons:p.use_smooth=True
wood='936642';gold='dda454';cream='ffe6b9';ink='34342e'
box('oak',(0,-.27,.71),(3,1.5,.08),wood)
for x in [-1.37,-.42,.55,1.42]:box('frame',(x,1.12,1.55),(.067,.11,2.8),'363c34')
for z in [.73,1.59,2.44]:box('frame',(0,1.12,z),(4,.12,.095),'35382e')
box('sill',(0,1.09,.67),(4,.25,.09),'65533d')
box('wall',(-1.84,1,1.5),(.88,.2,3),'dfc894')
for i in range(9):box('drape',(-1.75+i*.048,.87+.032*m.sin(i*2),1.55),(.084,.083,2.4),'aaa367',.04)
for x in [-.53,.63]:
 box('chair',(x,.72,.74),(.53,.09,.52),'958355',.044,-.12).rotation_euler.x=-.14
for x in [.55,.74]:
 path('strap',[(.67+.128*m.cos(i*.1),x,.86+.21*m.sin(i*.1)) for i in range(33)],.012,'543525')
box('satchel',(.68,.57,.72),(.47,.16,.31),'50392c',.06,-.09)
box('clasp',(.68,.48,.809),(.05,.014,.04),gold)
ring('saucer',[(0,.002),(.128,.002),(.157,.017),(.156,.022),(.105,.012),(0,.012)],cream)
ring('porcelain',[(0,.012),(.062,.012),(.064,.022),(.088,.05),(.104,.094),(.11,.157),(.109,.16),(.104,.16),(.098,.085),(0,.04)],'fff0cd')
ring('indigo',[(.1083,.133),(.1096,.146)],'365579')
ring('tea',[(.104,.151),(.095,.152),(0,.152)],'d88725')
ring('rim',[(.11,.156),(.11,.159)],gold)
path('handle',[(.065+.051*m.cos(i*.1),0,.85+.043*m.sin(i*.1)) for i in range(13,53)],.009,'fff0cd')
box('pages',(-.06,-.698,.766),(.67,.43,.03),'ffe4b4',.009,-.11)
for i in range(16):
 y=-.52-i*.023;x=.251+(y+.655)*.11
 path('spiral',[(x+.025*m.cos(t*.2),y,.769+.025*m.sin(t*.2)) for t in range(33)],.0025,'a07c4d')
for i in range(10):box('rule',(-.075,-.52-i*.032,.7813),(.52,.001,.0004),'c9b794',0,-.11)
path('pen',[(-.26,-.6,.795),(.058,-.696,.795)],.013,'273331')
path('nib',[(.058,-.696,.795),(.09,-.706,.795)],.007,gold)
path('band',[(-.21,-.615,.795),(-.196,-.619,.795)],.014,gold)
box('laptop',(-1,-.15,.768),(.87,.55,.035),'a49a87',.015,-.18)
for j in range(5):
 for i in range(12):box('key',(-1.32+i*.06+j*.01,-.23+j*.05-i*.011,.788),(.054,.043,.009),ink,.003,-.18)
for y,c,w,h in [(.165,ink,.86,.51),(.149,'818888',.82,.47)]:
 o=box('screen',(-.94,y,1.036),(w,.024,h),c,.012,-.18);o.rotation_euler.x=-.18
box('case',(-.44,-.15,.827),(.431,.18,.15),'434441',.049,.29)
path('zip',[(-.602,-.20,.903),(-.284,-.1,.903)],.004,gold)
box('pull',(-.621,-.214,.868),(.021,.01,.062),gold)
b.ops.object.camera_add(location=(0,-2,1.085));cam=b.context.object;cam.data.lens=32
cam.rotation_euler=Vector((0,2,-.012)).to_track_quat('-Z','Y').to_euler()
s=b.context.scene;s.camera=cam;s.render.resolution_x=1600;s.render.resolution_y=900
b.ops.wm.save_as_mainfile(filepath=root+'/Window.blend')
b.ops.object.select_all(action='DESELECT')
for o in list(s.objects):
 if o.type=='CURVE':
  b.context.view_layer.objects.active=o;o.select_set(True);b.ops.object.convert(target='MESH');o.select_set(False)
b.ops.export_scene.gltf(filepath=root+'/public/room.glb',export_apply=True,export_cameras=True)
