import bpy,numpy as np,bmesh
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='novo.glb')
o=[x for x in bpy.data.objects if x.type=='MESH'][0];o.name='Mascote'
print('MATRIX',o.matrix_world.to_euler(),o.matrix_world.translation, o.scale)
bpy.context.view_layer.objects.active=o;o.select_set(True)
# estatística de partes soltas
me=o.data;print('polys',len(me.polygons),'uv',me.uv_layers.keys())
bm=bmesh.new();bm.from_mesh(me)
import collections
vis=set();comps=[]
bm.verts.ensure_lookup_table()
for v in bm.verts:
    if v.index in vis: continue
    st=[v];vis.add(v.index);c=[]
    while st:
        a=st.pop();c.append(a.index)
        for e in a.link_edges:
            b=e.other_vert(a)
            if b.index not in vis: vis.add(b.index);st.append(b)
    comps.append(c)
co=np.array([v.co[:] for v in bm.verts])
print('components',len(comps),sorted([len(c) for c in comps])[-8:])
for c in sorted(comps,key=len)[-6:]:
    p=co[c];print(len(c),p.min(0).round(3),p.max(0).round(3))
bm.free()
m=o.modifiers.new('d','DECIMATE');m.decimate_type='COLLAPSE';m.ratio=0.065;m.use_collapse_triangulate=True
bpy.ops.object.modifier_apply(modifier='d')
print('AFTER',len(o.data.vertices),len(o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath='dec.blend')
