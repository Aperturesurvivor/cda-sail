import bpy,sys
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
for o in bpy.data.objects: print(o.name,o.type,[round(x,2) for x in o.dimensions],[round(x,2) for x in o.location],len(o.data.polygons) if o.type=='MESH' else '', [m.name for m in o.data.materials if m] if o.type=='MESH' else '')
for m in bpy.data.materials:
  if m.use_nodes: print('MAT',m.name,[(n.type,n.image.name if n.type=='TEX_IMAGE' and n.image else '') for n in m.node_tree.nodes])
