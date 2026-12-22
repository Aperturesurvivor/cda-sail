import bpy,sys,glob,numpy as np,shutil
for k,a in enumerate(['namaqualand_boulder_02','namaqualand_boulder_04','namaqualand_boulder_05']):
  bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=glob.glob(f'raw/rocks/{a}/*.gltf')[0])
  ms=[o for o in bpy.data.objects if o.type=='MESH']; o=max(ms,key=lambda q:len(q.data.polygons)); print(a,[(q.name,len(q.data.polygons)) for q in ms])
  M=np.array(o.matrix_world)
  for l,t in enumerate((2600,260)):
    m=o.modifiers.new('d','DECIMATE'); m.ratio=t/len(o.data.polygons)*(1 if True else 1); dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg).to_mesh(); e.calc_loop_triangles()
    n=len(e.loop_triangles); li=np.empty(n*3,'i4'); vi=np.empty(n*3,'i4'); e.loop_triangles.foreach_get('loops',li); e.loop_triangles.foreach_get('vertices',vi)
    P=np.empty(len(e.vertices)*3,'f4'); e.vertices.foreach_get('co',P); P=P.reshape(-1,3)@M[:3,:3].T; N=np.empty(len(e.vertices)*3,'f4'); e.vertices.foreach_get('normal',N); N=N.reshape(-1,3)@M[:3,:3].T; N/=np.linalg.norm(N,axis=1,keepdims=True)+1e-9
    U=np.empty(len(e.loops)*2,'f4'); e.uv_layers[0].data.foreach_get('uv',U); U=U.reshape(-1,2)
    c=(P.min(0)+P.max(0))/2; c[2]=P[:,2].min(); s=max(np.ptp(P[:,0]),np.ptp(P[:,1])); P=(P-c)/s
    sw=lambda q:np.stack([q[:,0],q[:,2],-q[:,1]],1); out=np.concatenate([sw(P)[vi],sw(N)[vi],U[li]],1).astype('<f4'); out.tofile(f'public/rocks/r{k}_{l}.f32'); print(k,l,n); o.modifiers.remove(m)
  for f in glob.glob(f'raw/rocks/{a}/textures/*'):
    if '_diff_' in f: shutil.copy(f,f'public/rocks/r{k}_d.jpg')
    if '_nor_gl_' in f: shutil.copy(f,f'public/rocks/r{k}_n.jpg')
