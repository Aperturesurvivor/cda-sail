# args: blend object out  -> renders 8 azimuths x 2 elevations; passes albedo, normal(world), ao
import bpy,sys,math,os
from mathutils import Vector
bl,name,out=sys.argv[1:4]; W,H=384,768
bpy.ops.wm.open_mainfile(filepath=bl)
sc=bpy.context.scene
src=bpy.data.objects[name]
new=bpy.data.scenes.new('imp'); bpy.context.window.scene=new; sc=new
sc.collection.objects.link(src); src.location=(0,0,0); src.hide_render=False; src.hide_viewport=False
bpy.context.view_layer.update()
import numpy as np,json
from mathutils import Matrix
co_=np.empty(len(src.data.vertices)*3,'f4'); src.data.vertices.foreach_get('co',co_); co_=co_.reshape(-1,3); hgt=float(co_[:,2].max()); rad=float(np.percentile(np.hypot(co_[:,0],co_[:,1]),99.97))*1.02
RAD=rad; Fh=hgt*1.03; sx=(Fh/2)/(2*rad)
json.dump(dict(h=hgt,Fh=Fh,Fw=2*rad),open(f'{out}/{name}.json','w')); print('FRAME',name,hgt,rad,sx,flush=True)
W,H=384*8,768*2
sc.render.engine='CYCLES'; sc.cycles.samples=24; sc.cycles.use_denoising=False; sc.cycles.transparent_max_bounces=48; sc.cycles.max_bounces=0
try:
  p=bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type='METAL'; p.get_devices()
  for d in p.devices: d.use=True
  sc.cycles.device='GPU'
except Exception as e: print('cpu',e)
sc.render.film_transparent=True; sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform='Raw'
sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.image_settings.color_depth='16'
em={}
for m in src.data.materials:
  nt=m.node_tree; L=nt.links; N=nt.nodes
  P=[n for n in N if n.type=='BSDF_PRINCIPLED']
  # trunk materials use a mix: choose the trunk texture one
  col=None
  for p in P:
    l=p.inputs['Base Color'].links
    if l and (col is None or 'trunk' in (getattr(l[0].from_node,'image',None).name if getattr(l[0].from_node,'image',None) else '')): col=l[0].from_socket
  al=[n for n in N if n.type=='TEX_IMAGE' and n.image and 'alpha' in n.image.name]
  O=[n for n in N if n.type=='OUTPUT_MATERIAL'][0]
  e=N.new('ShaderNodeEmission'); O_in=O.inputs['Surface']
  for l in list(O.inputs['Displacement'].links): L.remove(l)
  if al:
    t=N.new('ShaderNodeBsdfTransparent'); mx=N.new('ShaderNodeMixShader'); L.new(al[0].outputs[0],mx.inputs[0]); L.new(t.outputs[0],mx.inputs[1]); L.new(e.outputs[0],mx.inputs[2]); L.new(mx.outputs[0],O_in)
  else: L.new(e.outputs[0],O_in)
  g=N.new('ShaderNodeNewGeometry'); vm=N.new('ShaderNodeVectorMath'); vm.operation='MULTIPLY_ADD'; vm.inputs[1].default_value=(.5,.5,.5); vm.inputs[2].default_value=(.5,.5,.5); L.new(g.outputs['Normal'],vm.inputs[0])
  sp=N.new('ShaderNodeSeparateXYZ'); L.new(g.outputs['Position'],sp.inputs[0]); mr=N.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=RAD; mr.inputs['From Max'].default_value=-RAD; L.new(sp.outputs['Y'],mr.inputs['Value'])
  em[m.name]=(L,e,col,vm.outputs[0],mr.outputs[0])
cam=bpy.data.cameras.new('c'); cam.type='ORTHO'; co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
cam.ortho_scale=Fh/2*8; cam.clip_end=1000; co.location=(0,-300,0); co.rotation_euler=(math.pi/2,0,0)
sc.collection.objects.unlink(src)
for ei,el in enumerate((0,35)):
  for a in range(8):
    o=bpy.data.objects.new('i',src.data); sc.collection.objects.link(o)
    # view from azimuth az: rotate the tree so that direction faces the camera (-Y)
    az=a/8*2*math.pi
    M=Matrix.Translation(((a-3.5)*Fh/2,0,(.5-ei)*Fh))@Matrix.Diagonal((sx,1,1,1))@Matrix.Rotation(math.radians(el),4,'X')@Matrix.Rotation(-math.pi/2-az,4,'Z')@Matrix.Translation((0,0,-Fh/2))
    o.matrix_world=M
sc.render.use_persistent_data=True
for pi,ps in enumerate(('alb','nor','dep')):
  sc.view_settings.view_transform='Standard' if ps=='alb' else 'Raw'
  for L,e,*socks in em.values():
    if socks[pi] is not None: L.new(socks[pi],e.inputs[0])
  sc.render.filepath=f'{out}/{name}_{ps}.png'; bpy.ops.render.render(write_still=True)
