import bpy,math
from mathutils import Matrix,Vector,Euler
arm=bpy.data.objects['MascoteRig'];pb=arm.pose.bones
REST={b.name:b.matrix_local.copy() for b in arm.data.bones}
ORDER=[]
def walk(b):
    ORDER.append(b.name)
    for c in b.children: walk(c)
for b in arm.data.bones:
    if b.parent is None: walk(b)
PAR={b.name:(b.parent.name if b.parent else None) for b in arm.data.bones}
def pose(vals):
    """vals: osso -> (rx,ry,rz graus, eixos do ARMATURE, em torno da cabeça do osso) ou ('loc',x,y,z)"""
    D={}
    for n in ORDER:
        Dp=D[PAR[n]] if PAR[n] else Matrix.Identity(4)
        v=vals.get(n);R=Matrix.Identity(4)
        if v is not None:
            if v[0]=='loc': R=Matrix.Translation(Vector(v[1:4]))
            else:
                h=REST[n].translation;E=Euler([math.radians(a) for a in v],'XYZ').to_matrix().to_4x4()
                R=Matrix.Translation(h)@E@Matrix.Translation(-h)
        D[n]=Dp@R
        pb[n].matrix=D[n]@REST[n]
        bpy.context.view_layer.update()
