import bpy,math,mathutils,sys,os
TAU=2*math.pi
a=sys.argv[sys.argv.index('--')+1:]
MODE=a[0]            # preview | export
OUT=a[1]
ONLY=a[2].split(',') if len(a)>2 else None
bpy.ops.wm.open_mainfile(filepath='rigged.blend')
exec(open('fk.py').read())
def sn(t,D,k=1,ph=0): return math.sin(TAU*(k*t/D-ph))
def env(t,D,a,b):
    x=max(0,min(1,(t/D-a)/(b-a)));return x*x*(3-2*x)
def pulse(t,D,a,b,c,d): return env(t,D,a,b)*(1-env(t,D,c,d))
def hold(s,p=.5): return math.copysign(abs(s)**p,s)
# asas: lift (+ = acima da horizontal), yaw (+ = para a frente), flexão do cotovelo/pulso
NL,NY,NE,NW=-42,6,-6,-6
def wing(v,side,lift=NL,yaw=NY,elb=NE,wr=NW,roll=0):
    s=1 if side=='L' else -1   # ry_L = +lift ; ry_R = -lift ; yaw: rz_L=+, rz_R=-
    v['shoulder'+side]=(0,s*lift,s*yaw); v['elbow'+side]=(0,s*elb,0); v['wrist'+side]=(0,s*wr,0)
def base(v=None):
    v=v or {}
    for sd in 'LR':
        if 'shoulder'+sd not in v: wing(v,sd)
    return v
def add(v,k,x=0,y=0,z=0):
    o=v.get(k,(0,0,0));v[k]=(o[0]+x,o[1]+y,o[2]+z)
def idle(t,D):
    br=sn(t,D);v=base()
    add(v,'chest',1.6*br);add(v,'spine',-.8*br);add(v,'neck',1.0*sn(t,D,1,.08))
    add(v,'head',-1.2*br,0,4*sn(t,D,1,.2));add(v,'head',0,2.5*sn(t,D,2,.1))
    for sd,ph in(('L',.1),('R',.2)): wing(v,sd,NL+2.5*sn(t,D,1,ph),NY+1.5*sn(t,D,1,ph+.1),NE+2*sn(t,D,1,ph+.15),NW+3*sn(t,D,1,ph+.25))
    add(v,'tail1',3*sn(t,D,1,.12),0,3*sn(t,D,1,.12));add(v,'tail2',4*sn(t,D,1,.25),0,5*sn(t,D,1,.25))
    add(v,'hips',0,0,1.2*sn(t,D));v['root']=('loc',0,0,.002*br)
    return v
def wave(t,D):
    u=pulse(t,D,0,.2,.82,1);w=sn(t,D,3);v=base()
    wing(v,'R',NL+(62-NL)*u,NY+(14-NY)*u,NE+(14-NE)*u,NW+(6-NW)*u+30*u*w)
    add(v,'chest',0,-4*u,-2*u);add(v,'spine',0,-3*u);add(v,'neck',0,-3*u,-4*u);add(v,'head',-2*u,-6*u,-6*u)
    add(v,'tail1',0,0,6*u+4*w*u);add(v,'tail2',0,0,8*sn(t,D,3,.15)*u);add(v,'hips',0,-2*u)
    wing(v,'L',NL+3*sn(t,D,1,.2)*u,NY+4*u);v['root']=('loc',0,0,0);return v
def flap(t,D):
    u=pulse(t,D,0,.14,.86,1);k=2;a=sn(t,D,k,-.25);b=sn(t,D,k,-.15);c=sn(t,D,k,-.05)
    v=base()
    for sd in 'LR': wing(v,sd,NL+u*(60+(.5+.5*a)*70*0)+u*(20+30*a)*1 + (0),NY+u*(12+10*a),NE+u*(15+18*b),NW+u*(15+26*c))
    lift=(.5+.5*sn(t,D,k,-.1))
    add(v,'chest',-3*a*u);add(v,'spine',2*a*u);add(v,'head',-2*a*u);add(v,'tail1',-9*a*u);add(v,'tail2',-12*sn(t,D,k,-.05)*u)
    add(v,'thighL',-5*a*u);add(v,'thighR',-5*a*u);v['root']=('loc',0,0,.02*lift*u);return v
def nod(t,D):
    n=sn(t,D,2,-.25);u=pulse(t,D,0,.1,.9,1);v=base()
    add(v,'head',18*(.5+.5*n)*u,0,0);add(v,'neck',7*(.5+.5*sn(t,D,2,-.32))*u);add(v,'chest',2.5*(.5+.5*sn(t,D,2,-.4))*u)
    add(v,'tail1',-4*sn(t,D,2,-.1)*u);v['root']=('loc',0,0,-.004*(.5+.5*n)*u);return v
def shake(t,D):
    s=sn(t,D,3);u=pulse(t,D,0,.1,.9,1);v=base()
    add(v,'head',0,3*s*u,30*s*u);add(v,'neck',0,0,12*sn(t,D,3,-.06)*u);add(v,'chest',0,0,4*sn(t,D,3,-.12)*u)
    add(v,'tail1',0,0,-8*sn(t,D,3,-.2)*u);add(v,'tail2',0,0,-12*sn(t,D,3,-.3)*u);return v
def look(t,D):
    s=hold(sn(t,D));s2=hold(sn(t,D,1,.05));v=base()
    add(v,'head',-2+2*sn(t,D,2),5*s,42*s);add(v,'neck',0,2*s,14*s2);add(v,'chest',0,0,6*hold(sn(t,D,1,.1)));add(v,'spine',0,0,3*hold(sn(t,D,1,.15)))
    add(v,'tail1',0,0,-9*sn(t,D,1,.2));add(v,'tail2',0,0,-14*sn(t,D,1,.3))
    for sd in 'LR': wing(v,sd,NL,NY+3*s)
    add(v,'hips',0,0,-2*s);return v
def hop(t,D):
    x=t/D;cr=env(t,D,0,.2)*(1-env(t,D,.2,.27));air=math.sin(math.pi*env(t,D,.25,.72)) if .25<x<.72 else 0
    land=pulse(t,D,.72,.78,.78,1);v=base()
    z=-.025*cr+.09*air-.02*land
    add(v,'thighL',-28*cr+22*air+26*land);add(v,'thighR',-28*cr+22*air+26*land)
    add(v,'footL',30*cr-25*air-20*land);add(v,'footR',30*cr-25*air-20*land)
    add(v,'spine',12*cr-4*air+8*land);add(v,'chest',6*cr-3*air);add(v,'head',-8*cr+6*air)
    for sd in 'LR': wing(v,sd,NL+(55*air)-10*cr,NY+10*air,NE+10*air,NW+14*air)
    add(v,'tail1',-14*air+12*cr);add(v,'tail2',-14*air+8*land)
    v['root']=('loc',0,0,z);return v
def walk(t,D):
    s=sn(t,D);c=sn(t,D,2,.1);v=base()
    add(v,'thighL',-28*s);add(v,'thighR',28*s)
    add(v,'footL',8*max(0,-s)+4*s);add(v,'footR',8*max(0,s)-4*s)
    add(v,'hips',0,3*s*0,5*s);add(v,'spine',-2+1.5*c,0,-6*s);add(v,'chest',1,0,-3*s);add(v,'head',-2,0,7*s);add(v,'neck',0,0,3*s)
    wing(v,'L',NL+3*s,NY-8*s);wing(v,'R',NL-3*s,NY+8*s)
    add(v,'tail1',-2+2*c,0,5*s);add(v,'tail2',2*sn(t,D,2,.25),0,6*sn(t,D,1,.12))
    v['root']=('loc',0,0,.012*(.5+.5*c)-.006);return v
def think(t,D):
    u=pulse(t,D,0,.25,.8,1);h=sn(t,D,1,.1);v=base()
    wing(v,'R',NL+(-8-NL)*u,NY+(68-NY)*u,NE+(100-NE)*u+4*u*sn(t,D,2),NW+(12-NW)*u)
    add(v,'head',5*u,6*h*u,-8*u+3*h*u);add(v,'neck',3*u,0,-3*u);add(v,'chest',2*u)
    add(v,'tail1',0,0,6*sn(t,D,1,.2));add(v,'tail2',0,0,8*sn(t,D,1,.32));return v
def celebrate(t,D):
    u=pulse(t,D,0,.14,.86,1);h=abs(sn(t,D,2,-.25));fl=sn(t,D,4,-.1);v=base()
    for sd in 'LR': wing(v,sd,NL+(112+8*fl)*u,NY+6*u,NE+(18-6*fl)*u,NW+(10+14*fl)*u)
    z=.055*h*u
    add(v,'thighL',-16*(h)*u);add(v,'thighR',-16*(h)*u);add(v,'footL',14*h*u);add(v,'footR',14*h*u)
    add(v,'head',-14*u+4*fl*u,0,6*sn(t,D,2)*u);add(v,'chest',-6*u);add(v,'spine',-3*u)
    add(v,'tail1',16*u+6*h*u);add(v,'tail2',14*u+8*sn(t,D,4,-.2)*u,0,6*sn(t,D,2,-.1)*u);v['root']=('loc',0,0,z);return v
def bow(t,D):
    b=pulse(t,D,.1,.38,.6,.9);v=base()
    add(v,'spine',26*b);add(v,'chest',12*b);add(v,'neck',-6*b);add(v,'head',-14*b)
    for sd in 'LR': wing(v,sd,NL+8*b,NY-26*b,NE,NW)
    add(v,'tail1',22*b);add(v,'tail2',12*b);add(v,'thighL',-10*b);add(v,'thighR',-10*b);add(v,'footL',8*b);add(v,'footR',8*b)
    v['root']=('loc',0,-.01*b,-.012*b);return v
CLIPS={'idle':(3.0,idle),'wave':(2.4,wave),'flap':(1.6,flap),'nodYes':(1.4,nod),'shakeNo':(1.4,shake),'lookAround':(3.2,look),'hop':(1.3,hop),'walk':(1.0,walk),'think':(3.0,think),'celebrate':(1.8,celebrate),'bow':(2.4,bow)}
names=ONLY or list(CLIPS)
if MODE=='preview':
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=8;sc.cycles.device='CPU';sc.render.resolution_x=200;sc.render.resolution_y=260
    sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.1,.1,.7,1)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=70
    for e,r in((3,(.9,0,.5)),(1.5,(.9,0,-2.5))):
        l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=e;l.rotation_euler=r;sc.collection.objects.link(l)
    t_=math.radians(-25);cam.location=(2.6*math.sin(t_),-2.6*math.cos(t_),.5);cam.rotation_euler=(mathutils.Vector((0,0,.40))-cam.location).to_track_quat('-Z','Y').to_euler()
    os.makedirs(OUT,exist_ok=True)
    for n in names:
        D,f=CLIPS[n]
        for i in range(8):
            pose({k:tuple(x) if x[0]!='loc' else x for k,x in f(D*i/8,D).items()})
            sc.render.filepath=f'{OUT}/{n}_{i}.png';bpy.ops.render.render(write_still=True)
else:
    sc=bpy.context.scene;sc.render.fps=30
    arm.animation_data_create()
    for n in names:
        D,f=CLIPS[n];act=bpy.data.actions.new(n);act.use_fake_user=True;arm.animation_data.action=act
        N=int(round(D*30));fr=list(range(0,N,2))+[N]
        for fi in fr:
            pose({k:(tuple(x) if x[0]!='loc' else x) for k,x in f(D*(fi%N if fi<N else 0)/D if False else (D*fi/N if fi<N else 0),D).items()})
            for p in pb:
                p.keyframe_insert('rotation_quaternion',frame=fi);p.keyframe_insert('location',frame=fi)
        act.frame_range=(0,N)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_apply=False,export_skins=True,export_optimize_animation_size=True,export_force_sampling=True,use_selection=False)
    print('EXPORT',OUT,names)
