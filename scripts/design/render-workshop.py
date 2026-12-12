"""Original procedural studio. Blender 4.5: --background --python this.py -- --preview|--final.
No external images, enlargement, AI endpoint, or third-party models are used.
All geometry/materials are original. World units are decorative metres, not product measurements.
"""
import bpy, math, random, sys, os
from mathutils import Vector
random.seed(14062026)
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
final='--final' in args
out=os.path.abspath('.local-artifacts/workshop-native4k')
os.makedirs(out,exist_ok=True)
bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
scene=bpy.context.scene
scene.render.engine='CYCLES'; scene.cycles.device='CPU'; scene.cycles.samples=8 if final else 4
scene.cycles.use_denoising=True; scene.cycles.adaptive_threshold=.09
scene.cycles.max_bounces=4; scene.cycles.diffuse_bounces=2; scene.cycles.glossy_bounces=2
scene.render.threads_mode='FIXED'; scene.render.threads=2
scene.render.image_settings.file_format='PNG'; scene.render.image_settings.color_mode='RGB'
scene.view_settings.view_transform='AgX'; scene.view_settings.look='AgX - Medium High Contrast'
scene.world.color=(.075,.075,.075)

def material(name,color,metal=0,rough=.5,wood=False):
 m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 n=m.node_tree.nodes; l=m.node_tree.links; bs=n.get('Principled BSDF');bs.inputs['Base Color'].default_value=(*color,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
 if wood:
  coord=n.new('ShaderNodeTexCoord');mapping=n.new('ShaderNodeVectorMath');mapping.operation='MULTIPLY';mapping.inputs[1].default_value=(3,62,4)
  noise=n.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=2;noise.inputs['Detail'].default_value=3;noise.inputs['Roughness'].default_value=.7
  ramp=n.new('ShaderNodeValToRGB');ramp.color_ramp.elements[0].position=.15;ramp.color_ramp.elements[0].color=(*[x*.35 for x in color],1);ramp.color_ramp.elements[1].position=.85;ramp.color_ramp.elements[1].color=(*[min(1,x*1.6) for x in color],1)
  bump=n.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.16;bump.inputs['Distance'].default_value=.006
  l.new(coord.outputs['Generated'],mapping.inputs[0]);l.new(mapping.outputs[0],noise.inputs['Vector']);l.new(noise.outputs['Fac'],ramp.inputs[0]);l.new(ramp.outputs[0],bs.inputs['Base Color']);l.new(noise.outputs['Fac'],bump.inputs['Height']);l.new(bump.outputs[0],bs.inputs['Normal'])
 return m
walnut=material('Walnut — open pore',(.145,.065,.028),rough=.36,wood=True)
floorwood=material('Oak planks',(.21,.105,.047),rough=.43,wood=True)
edgewood=material('Dark stained moulding',(.055,.023,.012),rough=.36,wood=True)
brass=material('Aged brass',(.43,.25,.085),.8,.29)
steel=material('Brushed steel',(.37,.40,.41),.85,.3)
wall=material('Midnight green plaster',(.034,.079,.072),rough=.9)
paper=material('Warm paper',(.51,.43,.28),rough=.85)
bookmats=[material('Book binding '+str(i),c,rough=.56) for i,c in enumerate([(.08,.14,.12),(.23,.07,.035),(.028,.07,.11),(.16,.095,.025),(.045,.033,.026)])]

def box(name,loc,scale,mat,bevel=.012):
 x,y,z=[v/2 for v in scale]
 data=bpy.data.meshes.new(name)
 data.from_pydata([(-x,-y,-z),(x,-y,-z),(x,y,-z),(-x,y,-z),(-x,-y,z),(x,-y,z),(x,y,z),(-x,y,z)],[],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(2,3,7,6),(3,0,4,7),(1,2,6,5)])
 data.update();o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);o.location=loc
 o.data.materials.append(mat)
 if bevel:
  b=o.modifiers.new('Soft crafted edges','BEVEL');b.width=bevel;b.segments=2
  o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
 return o

def cyl(name,loc,r,depth,mat):
 bpy.ops.mesh.primitive_cylinder_add(vertices=32,radius=r,depth=depth,location=loc);o=bpy.context.object;o.name=name;o.data.materials.append(mat)
 b=o.modifiers.new('Machined edges','BEVEL');b.width=.003;b.segments=2;o.modifiers.new('Weighted normals','WEIGHTED_NORMAL');return o

def line(name,points,r,mat):
 curve=bpy.data.curves.new(name,'CURVE');curve.dimensions='3D';curve.bevel_depth=r;curve.bevel_resolution=3
 s=curve.splines.new('POLY');s.points.add(len(points)-1)
 for p,v in zip(s.points,points):p.co=(*v,1)
 o=bpy.data.objects.new(name,curve);bpy.context.collection.objects.link(o);o.data.materials.append(mat);return o

def emission(name,color,strength):
 m=material(name,color);bs=m.node_tree.nodes.get('Principled BSDF');bs.inputs['Emission Color'].default_value=(*color,1);bs.inputs['Emission Strength'].default_value=strength;return m
warm=emission('Lamp porcelain glow',(1,.42,.12),2.5)
night=emission('Blue hour sky',(.045,.10,.23),.65)
windows=emission('Distant warm windows',(1,.47,.12),3)

def light(name,loc,color,power,size,target):
 data=bpy.data.lights.new(name,'AREA');data.energy=power;data.color=color;data.shape='DISK';data.size=size
 obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj);obj.location=loc;obj.visible_camera=False;obj.visible_glossy=False;obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()
 return obj
# Individual floor boards: visible joints, alternating grain and softened edges.
for row in range(26):
 for col in range(3):
  box('Oak floor board',(row*.24-3, col*2.15-2.15+(.06 if row%2 else 0),-.04),(.235,2.14,.08),floorwood,.004)
# Room: opening behind the central arched window is actually open.
box('Back left wall',(-2.2,3.1,2),(1.6,.18,4),wall)
box('Back right wall',(2.2,3.1,2),(1.6,.18,4),wall)
box('Below window',(0,3.1,.55),(2.8,.18,1.1),wall)
box('Above window',(0,3.1,3.7),(2.8,.18,.6),wall)
for side in [-1,1]:box('Side wall',(side*3.1,0,2),(.18,6.2,4),wall)
box('Rear wall',(0,-3.1,2),(6.2,.18,4),wall)
box('Ceiling',(0,0,4.05),(6.3,6.3,.14),edgewood)
for side in [-1,1]:
 box('Back wall skirting',(side*2.1,2.96,.14),(1.9,.12,.25),edgewood)
 box('Side skirting',(side*2.96,0,.14),(.12,6,.25),edgewood)
 box('Crown moulding',(side*2.96,0,3.8),(.2,6,.18),edgewood)
 for y in [-2.7,-.9,.9,2.8]:box('Wall pilaster',(side*2.96,y,1.95),(.12,.12,3.8),edgewood)
for x in [-2.8,-1.45,1.45,2.8]:box('Walnut window pilaster',(x,2.95,1.95),(.13,.16,3.8),edgewood)
# Arched window, with curved brass tracery and a real recess.
box('Window sill',(0,2.93,1.08),(2.83,.4,.12),walnut)
for x in [-1.34,1.34]:box('Window upright',(x,3,1.93),(.075,.12,1.65),edgewood)
arc=[(1.34*math.cos(a),3,2.7+.66*math.sin(a)) for a in [i*math.pi/48 for i in range(49)]]
line('Arched walnut frame',arc,.055,edgewood)
for x in [-.67,0,.67]:box('Window mullion',(x,3,2.1),(.025,.055,2),brass,.003)
for z in [1.7,2.35,2.7]:box('Window transom',(0,3,z),(2.65,.055,.025),brass,.003)
for side in [-1,1]:
 line('Curved leaded tracery',[(side*(.66+.6*math.cos(a)),2.99,2.7+.58*math.sin(a)) for a in [i*math.pi/36 for i in range(37)]],.018,brass)
# A miniature village beyond the window is original geometry, not an enlarged bitmap.
box('Blue-hour backdrop',(0,8.5,3.2),(18,.2,9),night,0)
house=material('Village stone',(.055,.065,.075),rough=.9)
roof=material('Slate roof',(.022,.031,.047),rough=.85)
for i in range(27):
 x=random.uniform(-5,5);y=random.uniform(4.4,7.8);h=random.uniform(.8,2.1);w=random.uniform(.3,.75)
 box('Distant village facade',(x,y,h/2), (w,.5,h),house,.005)
 bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=w*.83,depth=.45,location=(x,y,h+.22),rotation=(0,0,math.pi/4));bpy.context.object.data.materials.append(roof)
 for zz in [.35,.85]:
  if zz<h:box('Village lit window',(x,y-.257,zz),(.075,.012,.12),windows,.005)
# Two cabinets flank the window, with actual drawers and brass pulls.
for side in [-1,1]:
 x=side*2.15
 box('Cabinet carcass',(x,2.68,.54),(1.35,.55,1.08),walnut)
 box('Cabinet counter',(x,2.64,1.1),(1.46,.68,.09),walnut)
 for row in range(4):
  for col in [-1,1]:
   xx=x+col*.32;zz=.19+row*.23
   box('Dovetailed drawer front',(xx,2.37,zz),(.61,.065,.20),edgewood,.007)
   box('Raised drawer inset',(xx,2.326,zz),(.53,.024,.13),walnut,.006)
   knob=cyl('Brass drawer knob',(xx,2.296,zz),.025,.045,brass);knob.rotation_euler.x=math.pi/2
 box('Bookcase back',(x,2.94,2.18),(1.32,.08,1.95),edgewood)
 for xx in [x-.66,x+.66]:box('Bookcase stile',(xx,2.72,2.18),(.08,.44,2),walnut)
 for row in range(4):
  z=1.27+row*.47;box('Bookcase shelf',(x,2.7,z),(1.4,.51,.055),walnut)
  cursor=x-.57
  for i in range(9):
   bw=random.uniform(.065,.115);bh=random.uniform(.24,.38)
   if cursor+bw>x+.61:break
   book=box('Leather-bound workshop book',(cursor+bw/2,2.66,z+bh/2+.03),(bw,.3,bh),random.choice(bookmats),.006)
   for dz in [-.09,.09]:box('Gold spine band',(cursor+bw/2,2.501,z+bh/2+.03+dz),(bw*.85,.005,.009),brass,.001)
   cursor+=bw+.01
 # Bench objects: paper stacks, metal parts and small tools.
 for j in range(4):box('Workshop paper',(x+.2,2.6,1.16+j*.009),(.3,.24,.007),paper,.001)
 for j in range(5):cyl('Brass mechanism blanks',(x-.4+j*.07,2.6,1.18),.026,.035,brass)
 # Pendant lantern, with warm light and machined cage.
 lx=side*1.62
 cyl('Lantern canopy',(lx,2.7,3.2),.12,.045,brass)
 line('Lantern hanging chain',[(lx,2.7,3.2),(lx,2.7,2.85)],.009,brass)
 bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=12,radius=.10,location=(lx,2.7,2.63));bpy.context.object.scale=(1,1,1.45);bpy.context.object.data.materials.append(warm)
 for z,r in [(2.43,.17),(2.8,.14)]:cyl('Lantern cap',(lx,2.7,z),r,.035,brass)
 for a in [0,math.pi/2,math.pi,3*math.pi/2]:line('Lantern cage',[(lx+.135*math.cos(a),2.7+.135*math.sin(a),2.45),(lx+.12*math.cos(a),2.7+.12*math.sin(a),2.8)],.007,brass)
 light('Warm lantern light',(lx,2.48,2.65),(1,.57,.26),55,.5,(lx,2,1.1))
# Side workbenches make every panoramic angle meaningful.
for side in [-1,1]:
 box('Side workbench',(side*2.65,-.45,.95),(.63,2.7,.1),walnut)
 for y in [-1.65,.75]:box('Workbench leg',(side*2.65,y,.46),(.12,.13,.9),edgewood)
 for i in range(7):
  yy=-1.5+i*.32
  box('Tool rack tool shaft',(side*2.92,yy,1.8),(.04,.035,.28),steel,.005)
  box('Tool walnut handle',(side*2.91,yy,1.61),(.06,.06,.17),walnut)
 # Tilted workshop journal on bench.
 journal=box('Workshop notebook',(side*2.6,-.3,1.04),(.37,.5,.065),bookmats[0]);journal.rotation_euler.z=side*.16
for z in [1.05,3.8]:box('Back wall moulding',(0,-2.98,z),(6,.13,.13),edgewood)
# Framed original abstract constellation engraving on rear wall.
for x in [-1.5,0,1.5]:
 box('Walnut picture frame',(x,-2.96,2.15),(.85,.08,1.1),walnut)
 box('Engraving paper',(x,-2.908,2.15),(.73,.015,.98),paper,.002)
 for j in range(7):
  a=j*2.4;px=x+.23*math.sin(a);zz=2.15+.31*math.cos(a)
  dot=cyl('Engraved constellation star',(px,-2.895,zz),.012,.003,brass);dot.rotation_euler.x=math.pi/2
light('Moonlight through window',(0,2.9,2.6),(.37,.60,1),250,2.3,(0,-1,.3))
light('Large soft workshop light',(0,-1,3.6),(1,.71,.40),220,3,(0,1,1))
light('Rear warm fill',(0,-2,2.8),(1,.62,.32),100,2,(0,1,1.5))
# Leather microstructure and warm paper edges preserve detail in a native 4K render.
for mat in bookmats:
 nodes=mat.node_tree.nodes; links=mat.node_tree.links; bs=nodes.get('Principled BSDF')
 noise=nodes.new('ShaderNodeTexNoise');noise.inputs['Scale'].default_value=180;noise.inputs['Detail'].default_value=2
 bump=nodes.new('ShaderNodeBump');bump.inputs['Strength'].default_value=.28;bump.inputs['Distance'].default_value=.0015
 links.new(noise.outputs['Fac'],bump.inputs['Height']);links.new(bump.outputs[0],bs.inputs['Normal'])
# Raised spine lettering and individual page blocks, from original words rather than stock art.
from mathutils import Euler, Quaternion
fontpath='/System/Library/Fonts/Supplemental/Times New Roman.ttf'
font=bpy.data.fonts.load(fontpath) if os.path.exists(fontpath) else None
books=[o for o in bpy.data.objects if o.name.startswith('Leather-bound workshop book')]
for i,book in enumerate(books):
 x,y,z=book.location; w,d,h=book.dimensions
 box('Gilt-edged pages',(x,y+.018,z),(w*.84,d*.84,h*.91),paper,.002)
 txt=bpy.data.curves.new('Spine title','FONT');txt.body=['MELODII','ATELIER','POVESTI','LUNA'][i%4];txt.size=.022;txt.align_x='CENTER';txt.extrude=.0003
 if font:txt.font=font
 ob=bpy.data.objects.new('Gold embossed lettering',txt);bpy.context.collection.objects.link(ob);ob.location=(x+.009,y-.153,z)
 ob.rotation_euler=(Euler((math.pi/2,0,0)).to_quaternion() @ Quaternion((0,0,1),math.pi/2)).to_euler();ob.data.materials.append(brass)
# Layered window glass softly scatters the village lights.
glass=material('Old window glass',(.82,.92,.95),rough=.14)
bs=glass.node_tree.nodes.get('Principled BSDF');bs.inputs['Transmission Weight'].default_value=1;bs.inputs['IOR'].default_value=1.45
# Open clear window: no reflective pane conceals the miniature village.
# Pinpoint stars have geometry, subpixel highlights are integrated during sampling.
for i in range(35):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=8,ring_count=4,radius=random.uniform(.006,.015),location=(random.uniform(-5,5),8.2,random.uniform(2.4,6)))
 bpy.context.object.name='Blue-hour star';bpy.context.object.data.materials.append(windows)

# Native camera rendering: panorama and page composition are separate originals.
bpy.ops.object.camera_add(location=(0,-1.7,1.42));cam=bpy.context.object;scene.camera=cam
cam.rotation_euler=(Vector((0,3,1.55))-cam.location).to_track_quat('-Z','Y').to_euler();cam.data.lens=23
scene.render.resolution_percentage=100
scene.render.resolution_x=3840 if final else 800;scene.render.resolution_y=2160 if final else 450
scene.render.filepath=os.path.join(out,'workshop-page-4k.png' if final else 'workshop-preview.png')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out,'workshop-original.blend'))
bpy.ops.render.render(write_still=True)
if final:
 cam.location=(0,0,1.25);cam.rotation_euler=(math.pi/2,0,0);cam.data.type='PANO';cam.data.panorama_type='EQUIRECTANGULAR'
 scene.render.resolution_x=4096;scene.render.resolution_y=2048;scene.render.filepath=os.path.join(out,'workshop-panorama-4k.png')
 bpy.ops.render.render(write_still=True)
