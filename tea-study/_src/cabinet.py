import bpy as b, math as m, os
root=os.path.dirname(os.path.abspath(__file__))
b.ops.wm.read_factory_settings(use_empty=True)
def finish(n,c,r=0):
 o=b.context.object;o.name=n
 mat=b.data.materials.get(c) or b.data.materials.new(c)
 mat.diffuse_color=[(int(c[i:i+2],16)/255)**2.2 for i in (0,2,4)]+[1]
 mat.node_tree.nodes.get("Principled BSDF").inputs["Base Color"].default_value=mat.diffuse_color
 o.data.materials.append(mat)
 if r:
  q=o.modifiers.new('edge','BEVEL');q.width=r;q.segments=4
def box(n,x,y,z,w,h,d,c,r=0):
 b.ops.mesh.primitive_cube_add(size=1,location=(x,-z,941-y))
 b.context.object.dimensions=(w,d,h);b.ops.object.transform_apply(location=False,rotation=False,scale=True)
 finish(n,c,r)
for j in range(4):
 for i in range(6):
  for h,r,dy in [(92,47,10),(22,40,-45)]:
   b.ops.mesh.primitive_cylinder_add(vertices=48,radius=r,depth=h,location=(443+i*159,-55,941-[191,329,465,604][j]-dy))
   finish('Tin%02d'%(j*6+i),'af7b40' if h==92 else 'dfaa4c',4)
for y in [258,393,530,667]:box('Shelf',837,y,54,1040,16,110,'8f512a',3)
for x in [311,1380]:box('Post',x,390,55,24,612,116,'774226',3)
box('Doors',843,820,51,1070,250,110,'8b512b',3)
def shape(n,xy,z,c,d=8,r=3):
 q=b.data.curves.new(n,'CURVE');q.dimensions='2D';q.fill_mode='BOTH';q.extrude=d;q.bevel_depth=r;q.bevel_resolution=3
 s=q.splines.new('BEZIER');s.bezier_points.add(len(xy)-1);s.use_cyclic_u=True
 for p,(x,y) in zip(s.bezier_points,xy):
  p.co=(x,941-y,0);p.handle_left_type=p.handle_right_type='AUTO'
 o=b.data.objects.new(n,q);b.context.collection.objects.link(o);b.context.view_layer.objects.active=o;o.rotation_euler.x=m.pi/2;o.location.y=-z;finish(n,c)
for i,(y,c) in enumerate([(812,'814325'),(802,'db994c'),(803,'fff0ce')]):
 inset=14 if i==2 else 0
 shape('Tray',[(160+inset,y+29),(181+inset,y-41+inset/2),(209,y-47+inset/2),(794,y-47+inset/2),(817-inset,y-41+inset/2),(838-inset,y+29),(813,y+43-inset/2),(186,y+43-inset/2)],175+i*18,c,6,2)
box('Counter',836,910,130,1680,132,60,'745034',8)
b.ops.object.camera_add(location=(836,-1600,470.5),rotation=(m.pi/2,0,0))
s=b.context.scene;s.camera=b.context.object;s.camera.data.type='ORTHO';s.camera.data.ortho_scale=1672;s.camera.data.clip_end=4000;s.render.resolution_x=1672;s.render.resolution_y=941
b.ops.wm.save_as_mainfile(filepath=root+'/Cabinet.blend')
b.ops.object.select_all(action='DESELECT')
for o in list(s.objects):
 if o.type=='CURVE':
  b.context.view_layer.objects.active=o;o.select_set(True);b.ops.object.convert(target='MESH');o.select_set(False)
b.ops.export_scene.gltf(filepath=root+'/public/cabinet.glb',export_apply=True)
