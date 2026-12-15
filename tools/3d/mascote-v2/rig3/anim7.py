import bpy,math,mathutils,sys,os,json
TAU=2*math.pi
a=sys.argv[sys.argv.index('--')+1:]
MODE=a[0];OUT=a[1];ONLY=a[2].split(',') if len(a)>2 else None
bpy.ops.wm.open_mainfile(filepath=os.environ.get('RIGBLEND','rigged10.blend'))
exec(open('fk.py').read())
def sn(t,D,k=1,ph=0): return math.sin(TAU*(k*t/D-ph))
def env(t,D,a,b):
    x=max(0,min(1,(t/D-a)/(b-a)));return x*x*(3-2*x)
def pulse(t,D,a,b,c,d): return env(t,D,a,b)*(1-env(t,D,c,d))
def hold(s,p=.5): return math.copysign(abs(s)**p,s)
def ease_out_back(x,k=1.7): x=max(0,min(1,x));return 1+(k+1)*(x-1)**3+k*(x-1)**2
OL,OY,OE,OW=-42,6,-6,-6      # neutro antigo (asas semi-abertas) usado só como referência dos clipes de bater asas
NL,NY,NE,NW=-72,14,18,-14    # NOVA POSE DE DESCANSO: asas recolhidas junto ao corpo, cotovelo flexionado, pontas para baixo
def wing(v,side,lift=NL,yaw=NY,elb=NE,wr=NW,fan=0,fanB=None):
    s=1 if side=='L' else -1
    v['shoulder'+side]=(0,s*lift,s*yaw);v['elbow'+side]=(0,s*elb,0);v['wrist'+side]=(0,s*wr,0)
    # leques de penas: A=bordo de fuga, B=bordo de ataque (abre = afasta do eixo da asa)
    fb=fan if fanB is None else fanB
    v['fA'+side]=(0,0,-s*(-1)*fan*(-1)) if False else (0,0,(-fan if side=='L' else fan))
    v['fB'+side]=(0,0,(fb if side=='L' else -fb))
def base():
    v={}
    for sd in 'LR': wing(v,sd)
    return v
def add(v,k,x=0,y=0,z=0):
    o=v.get(k,(0,0,0));v[k]=(o[0]+x,o[1]+y,o[2]+z)
def crest(v,t,D,amp=1,k=1,ph=0):
    add(v,'crestA',4*amp*sn(t,D,k,ph),6*amp*sn(t,D,k,ph+.05),0);add(v,'crestB',7*amp*sn(t,D,k,ph+.12),9*amp*sn(t,D,k,ph+.17),0)
def tailfan(v,a): add(v,'tfL',0,0,a);add(v,'tfR',0,0,-a)
def root(v,x=0,y=0,z=0): v['root']=('loc',x,y,z)
def plant(v,zl=0,zr=0,tpl=0,tpr=0,ul=0,ur=0): v['_ik']={'L':(ul,.04+zl,tpl),'R':(ur,.04+zr,tpr)}

def idle(t,D):
    # Idle discreto: asas SEMPRE recolhidas (variação <= ~2 graus), respiração, microgestos de cabeça, cauda e peso do corpo.
    br=sn(t,D,1);v=base()
    add(v,'chest',-2.2*br,0,0);add(v,'spine',1.0*br);add(v,'neck',1.0*sn(t,D,1,.1),0,1.5*sn(t,D,1,.2))
    add(v,'head',-1.0*br+1.5*sn(t,D,2,.18),1.5*sn(t,D,1,.22),5*sn(t,D,1,.28)+2*sn(t,D,2,.05))   # olhar sutil para os lados
    add(v,'hips',0,0,2*sn(t,D,1,.05));add(v,'spine',0,0,-2*sn(t,D,1,.12));add(v,'chest',0,2*sn(t,D,1,.2),-1.5*sn(t,D,1,.2))
    for sd,ph in(('L',.08),('R',.16)): wing(v,sd,NL+1.4*sn(t,D,1,ph)-1.2*br,NY+1.5*sn(t,D,1,ph+.1),NE+2*sn(t,D,1,ph+.15),NW+2*sn(t,D,1,ph+.22),fan=1.5+1.5*sn(t,D,1,ph+.3))
    add(v,'thighL',1.5*sn(t,D,1,.05));add(v,'thighR',-1.5*sn(t,D,1,.05));add(v,'footL',1.4*sn(t,D,1,.12)-.8*br);add(v,'footR',-1.2*sn(t,D,1,.2)-.8*br)   # ajuste de equilibrio nos pes
    add(v,'tail1',3*sn(t,D,1,.14),0,6*sn(t,D,1,.14));add(v,'tail2',4*sn(t,D,1,.26),0,8*sn(t,D,1,.26));tailfan(v,2+2*sn(t,D,1,.3))
    crest(v,t,D,.7,1,.3);root(v,.005*sn(t,D,1,.0),0,.004*br);return v
def rest(t,D): return base()
def wave(t,D):
    ant=pulse(t,D,0,.08,.08,.16);u=env(t,D,.06,.24)*(1-env(t,D,.80,.97));w=sn(t,D,4,.0);w2=sn(t,D,4,.1);w3=sn(t,D,4,.2);v=base()
    ov=1+.12*math.sin(math.pi*env(t,D,.06,.3))                       # leve overshoot ao subir
    wing(v,'R',NL+(70*ov-NL)*u-10*ant,NY+(18-NY)*u,NE+(16-NE)*u+8*u*w3,NW+(8-NW)*u+38*u*w2,fan=20*u+10*u*w,fanB=16*u+8*u*w2)
    wing(v,'L',NL-4*u+3*ant,NY-10*u,NE,NW)
    add(v,'spine',-3*ant,6*u,0);add(v,'chest',0,5*u,-4*u);add(v,'neck',0,-5*u,-6*u);add(v,'head',-4*u,-10*u,-10*u+3*w*u)
    add(v,'hips',0,-3*u);add(v,'thighR',-3*u);add(v,'tail1',0,0,14*u*sn(t,D,2,.1));add(v,'tail2',0,0,18*u*sn(t,D,2,.22));tailfan(v,10*u)
    crest(v,t,D,2*u+.3,4,.1);root(v,-.01*u,0,.006*u*abs(w));return v
def nod(t,D):
    u=pulse(t,D,0,.1,.9,1);k=3;p=sn(t,D,k,-.25);v=base()
    dn=(.5+.5*p)                      # 0..1 cabeça para baixo; antecipação: sobe antes de descer
    ant=max(0,-sn(t,D,k,-.25))        # fase de elevação
    add(v,'head',(26*dn-8*ant)*u);add(v,'neck',(9*(.5+.5*sn(t,D,k,-.32))-3*ant)*u);add(v,'chest',(4*(.5+.5*sn(t,D,k,-.42)))*u)
    add(v,'spine',2*dn*u);add(v,'tail1',(-6*sn(t,D,k,-.15))*u);add(v,'tail2',(-9*sn(t,D,k,-.25))*u);crest(v,t,D,2*u+.3,k,.1)
    for sd in 'LR': wing(v,sd,NL+3*dn*u,NY,NE,NW+6*sn(t,D,k,-.4)*u)
    root(v,0,0,-.012*dn*u);add(v,'thighL',-4*dn*u);add(v,'thighR',-4*dn*u);return v
def shake(t,D):
    u=pulse(t,D,0,.08,.9,1);k=3;s=sn(t,D,k);dec=1-.25*(t/D);v=base()
    add(v,'head',5*u,3*s*u,36*s*u*dec);add(v,'neck',0,0,15*sn(t,D,k,-.07)*u*dec);add(v,'chest',0,0,6*sn(t,D,k,-.14)*u*dec);add(v,'spine',0,0,3*sn(t,D,k,-.2)*u)
    add(v,'tail1',0,0,-14*sn(t,D,k,-.22)*u);add(v,'tail2',0,0,-20*sn(t,D,k,-.32)*u);tailfan(v,6*u);crest(v,t,D,2.5*u+.3,k,.25)
    for sd in 'LR': wing(v,sd,NL+5*u,NY,NE+4*u*s,NW,fan=6*u)
    root(v,0,0,-.006*u);return v
def look(t,D):
    s=hold(sn(t,D),.45);s2=hold(sn(t,D,1,.06),.45);s3=hold(sn(t,D,1,.12),.45);ant=-.15*math.cos(TAU*t/D*1)*0
    v=base();u=pulse(t,D,0,.06,.94,1)
    add(v,'head',(-6*abs(s)+3*sn(t,D,2))*u,7*s*u,56*s*u);add(v,'neck',-2*abs(s)*u,2*s2*u,18*s2*u);add(v,'chest',0,0,8*s3*u);add(v,'spine',0,0,4*hold(sn(t,D,1,.18),.5)*u)
    add(v,'hips',0,0,-3*s3*u);add(v,'tail1',0,0,-12*sn(t,D,1,.2)*u);add(v,'tail2',0,0,-18*sn(t,D,1,.3)*u);crest(v,t,D,1.8*u+.3,2,.1)
    for sd in 'LR': wing(v,sd,NL+3*abs(s)*u,NY+(4*s if sd=='L' else -4*s)*u)
    add(v,'thighL',0,4*s*u);add(v,'thighR',0,4*s*u);root(v,.012*s3*u,0,0);return v
def hop(t,D):
    x=t/D;cr=env(t,D,.0,.22)*(1-env(t,D,.22,.30));air=math.sin(math.pi*env(t,D,.30,.74)) if .30<x<.74 else 0
    push=pulse(t,D,.22,.30,.30,.40);land=pulse(t,D,.74,.82,.82,.96);ant=env(t,D,0,.22)*(1-env(t,D,.22,.30))
    v=base();z=-.045*cr+.15*air-.035*land
    rise=max(0,z);plant(v,rise+.045*air,rise+.045*air,-4*cr+30*push+14*air,-4*cr+30*push+14*air)
    add(v,'spine',18*cr-6*air+12*land);add(v,'chest',8*cr-5*air+4*land);add(v,'neck',-3*cr);add(v,'head',-10*cr+9*air-6*land)
    for sd in 'LR': wing(v,sd,NL-8*cr+(118*air)-6*land+14*push,NY-12*cr+14*air,NE+16*air,NW+22*air,fan=22*air+8*land)
    add(v,'tail1',18*cr-16*air+14*land);add(v,'tail2',14*cr-18*air+10*land);tailfan(v,10*air);crest(v,t,D,3*air+.4,3,.3);root(v,0,-.02*air,z);return v

# ================= MARCHA PROFISSIONAL (IK de 2 ossos, pes plantados) =================
# fase phi: 0 = contato do pe ESQUERDO (a frente). Estancia ds do ciclo; balanco no resto. Direita = phi+.5
def sstep(a,b,x):
    q=max(0.0,min(1.0,(x-a)/(b-a)));return q*q*(3-2*q)
GAITS={ # S=passada(m), ds=fracao de apoio, lift=altura do pe, drop=agachamento medio, bob=oscilacao vertical, lean=inclinacao(graus), W=balanco das asas, yaw=giro do quadril, tw=cauda, hd=balanco cabeca
 'walk':     dict(D=1.00,S=.10,ds=.62,lift=.032,drop=.024,bob=.012,lean=4,W=12,yaw=7,tw=6,hd=1.0,sway=.008),
 'walkSlow': dict(D=1.45,S=.07,ds=.66,lift=.024,drop=.018,bob=.008,lean=2,W=7,yaw=4,tw=4,hd=.6,sway=.006),
 'walkHappy':dict(D=.92, S=.095,ds=.58,lift=.040,drop=.026,bob=.020,lean=3,W=22,yaw=9,tw=11,hd=1.6,sway=.012),
 'walkFast': dict(D=.68, S=.135,ds=.54,lift=.046,drop=.034,bob=.018,lean=9,W=18,yaw=9,tw=9,hd=1.0,sway=.008),
 'run':      dict(D=.54, S=.17, ds=.40,lift=.070,drop=.040,bob=.040,lean=15,W=30,yaw=11,tw=12,hd=1.2,sway=.006),
}
def gait(t,D,G,amp=1.0,ph0=0.0):
    P=GAITS[G];a=amp;phi=(t/P['Dc']+ph0)%1.0 if 'Dc' in P else (t/P['D']+ph0)%1.0
    S=P['S']*a;ds=P['ds'];v=base();ik={}
    for side,off in(('L',0.0),('R',.5)):
        f=(phi+off)%1.0
        if f<ds:
            k=f/ds;u=S/2-S*k;z=.04+.016*a*sstep(.80,1.0,k);tp=5.4*sstep(.80,1.0,k)*a      # estancia: pe plantado; no fim, calcanhar sobe
        else:
            s=(f-ds)/(1-ds);e=s*s*(3-2*s);u=-S/2+S*e;z=.04+P['lift']*a*(math.sin(math.pi*s)**.85)
            tp=(5.4*(1-sstep(0,.3,s))-14*sstep(.55,.95,s))*a
        ik[side]=(u,z,tp)
    v['_ik']=ik
    r=2*math.pi*phi;c1=math.cos(r);c2=math.cos(2*r);s1=math.sin(r);s2=math.sin(2*r)
    # (1) Contact: pe a frente toca. (2) Down: ponto mais baixo (apoio absorve). (3) Passing: perna oposta passa, quadril mais alto. (4) Up: impulsao.
    bob=-P['drop']*a-P['bob']*a*(.5+.5*math.cos(4*math.pi*phi))*1.0+P['bob']*a*.5
    root(v,-P['sway']*a*math.cos(2*math.pi*(phi-.31)),0,bob)
    lean=P['lean']*a
    add(v,'hips',lean+1.8*a*c2,-3.2*a*math.cos(2*math.pi*(phi-.31)),P['yaw']*a*c1)
    add(v,'spine',1.0*lean*.5+1.2*a*math.cos(4*math.pi*phi-.5),2.0*a*math.cos(2*math.pi*(phi-.31)),-.7*P['yaw']*a*c1)
    add(v,'chest',.5*lean*.4+1.0*a*math.cos(4*math.pi*phi-.9),1.4*a*math.cos(2*math.pi*(phi-.31)),-.55*P['yaw']*a*c1)
    add(v,'neck',-.4*lean+1.2*a*math.cos(4*math.pi*phi-1.2)*P['hd'],0,.20*P['yaw']*a*c1)
    add(v,'head',-.9*lean+1.8*a*math.cos(4*math.pi*phi-1.5)*P['hd'],1.0*a*P['hd']*math.cos(2*math.pi*(phi-.31)),.30*P['yaw']*a*c1)
    W=P['W']*a
    wing(v,'L',NL+2.5*a*c2-1.5*a,NY-W*c1,NE+3*a*c2,NW+2*a*s2,fan=4+3*a*c2)
    wing(v,'R',NL+2.5*a*c2-1.5*a,NY+W*c1,NE+3*a*c2,NW+2*a*s2,fan=4+3*a*c2)
    add(v,'tail1',-lean*.6+4*a*math.cos(4*math.pi*phi-.7),0,P['tw']*a*math.sin(r-.4));add(v,'tail2',3*a*math.cos(4*math.pi*phi-1.2),0,1.3*P['tw']*a*math.sin(r-.8));tailfan(v,3+4*a*c2)
    crest(v,t,D,1.6*a+.3,2,.15)
    return v
def mkwalk(G): return lambda t,D: gait(t,D,G)
def walk_start(t,D):
    Dw=GAITS['walk']['D'];a=sstep(.15,1.4,t);return gait(t,D,'walk',a,ph0=(1.0-D/Dw)%1.0)
def walk_stop(t,D):
    Dw=GAITS['walk']['D'];a=1.0 if t<Dw else 1-sstep(Dw+.05,D-.05,t);return gait(t,D,'walk',a)

def solve_legs(vals):
    ik=vals.pop('_ik',None)
    if ik is None: return vals
    for k in('thighL','thighR','footL','footR','toeL','toeR'): vals.pop(k,None)
    pose(P0(vals))
    out=dict(vals)
    for sd in 'LR':
        th='thigh'+sd;ft='foot'+sd;tt='toe'+sd
        Dt=pb[th].matrix@REST[th].inverted();Hw=pb[th].matrix.translation
        pitch=math.degrees(Dt.to_euler('XYZ').x)
        Kr=REST[ft].translation;Ar=REST[tt].translation;Hr=REST[th].translation
        l1=math.hypot(Kr.y-Hr.y,Kr.z-Hr.z);l2=math.hypot(Ar.y-Kr.y,Ar.z-Kr.z)
        t1r=math.degrees(math.atan2(-(Kr.y-Hr.y),-(Kr.z-Hr.z)));t2r=math.degrees(math.atan2(-(Ar.y-Kr.y),-(Ar.z-Kr.z)))
        u,z,tp=ik[sd]
        dy=(Ar.y-u)-Hw.y;dz=z-Hw.z;d=math.hypot(dy,dz);d=max(abs(l1-l2)+1e-3,min(l1+l2-1e-3,d))
        beta=math.atan2(-dy,-dz)
        al=math.acos(max(-1,min(1,(l1*l1+d*d-l2*l2)/(2*l1*d))));ga=math.acos(max(-1,min(1,(l2*l2+d*d-l1*l1)/(2*l2*d))))
        t1=math.degrees(beta+al);t2=math.degrees(beta-ga)
        rx1=-(t1-t1r)-pitch;rx2=-(t2-t2r)+(t1-t1r);rx3=tp+(t2-t2r)
        out[th]=(rx1,0,0);out[ft]=(rx2,0,0);out[tt]=(rx3,0,0)
    return out
def think(t,D):
    u=pulse(t,D,0,.22,.82,1);ant=pulse(t,D,0,.1,.1,.22);h=sn(t,D,1,.1);tap=sn(t,D,3);v=base()
    wing(v,'R',NL+(-6-NL)*u,NY+(66-NY)*u,NE+(104-NE)*u+3*u,NW+(14-NW)*u+10*u*tap,fan=6*u)
    wing(v,'L',NL+(-74-NL)*u,NY+(-24-NY)*u,NE,NW)               # asa esquerda para trás (mão nas costas)
    add(v,'head',(8*u-4*ant+3*math.sin(TAU*t/D)*u),11*u+3*h*u,(10*u)*1+4*h*u);add(v,'neck',3*u,5*u,-3*u);add(v,'chest',3*u,2*u,-3*u);add(v,'spine',2*u,0,2*u)
    add(v,'hips',0,0,-4*u);add(v,'thighL',3*u);add(v,'thighR',-2*u)
    add(v,'tail1',0,0,10*sn(t,D,1,.2));add(v,'tail2',0,0,14*sn(t,D,1,.32));crest(v,t,D,1.4,1,.25);root(v,-.008*u,-.006*u,-.004*u);return v
def celebrate(t,D):
    u=pulse(t,D,0,.1,.9,1);k=3;ph=t/D*k;fr=ph%1;j=math.sin(math.pi*fr);cr=(1-env(fr,1,0,.25))*0+max(0,.5-fr*2)*2*0   # 3 saltos
    cr2=env(fr,1,0,.18)*0
    # agacha antes de cada salto (fr 0..0.2), voa (0.2..0.85), pousa
    crouch=max(0,1-fr/.2)*(fr<.2)+max(0,(fr-.85)/.15)*(fr>.85)
    air=math.sin(math.pi*min(1,max(0,(fr-.2)/.65))) if .2<fr<.85 else 0
    fl=sn(t,D,6,.1);fl2=sn(t,D,6,.2);v=base()
    for sd,ph_ in(('L',0),('R',.05)): wing(v,sd,NL+(130+20*sn(t,D,6,ph_))*u*(.65+.35*air)-10*crouch*u,NY+(8)*u,NE+(20-8*fl2)*u,NW+(8+16*fl)*u,fan=(18+10*fl)*u)
    z=(.11*air-.035*crouch)*u
    plant(v,max(0,z)+.03*air*u,max(0,z)+.03*air*u,(14*air-3*crouch)*u,(14*air-3*crouch)*u)
    add(v,'spine',(14*crouch-4*air)*u,0,7*sn(t,D,k,.1)*u);add(v,'chest',(5*crouch-6*air)*u,0,-6*sn(t,D,k,.1)*u);add(v,'neck',-4*u);add(v,'head',(-16+6*air-8*crouch)*u,0,10*sn(t,D,k,.2)*u)
    add(v,'hips',0,0,6*sn(t,D,k,.1)*u);add(v,'tail1',(20-10*air+12*crouch)*u,0,10*sn(t,D,k,.3)*u);add(v,'tail2',(16-12*air)*u,0,14*sn(t,D,k,.4)*u);tailfan(v,(16+8*air)*u);crest(v,t,D,3*u+.2,k*2,.2)
    root(v,0,-.01*air*u,z);return v
def bow(t,D):
    ant=pulse(t,D,.0,.1,.1,.2);b=env(t,D,.12,.40)*(1-env(t,D,.62,.86));ov=math.sin(math.pi*env(t,D,.84,1))*.0
    ret=env(t,D,.84,.95)*(1-env(t,D,.95,1))                 # leve endireitar além do neutro
    v=base()
    wing(v,'R',NL+10*b,NY+(52-NY)*b,NE+(42)*b,NW,fan=6*b);wing(v,'L',NL-8*b+4*ant,NY-(34+NY)*b,NE,NW,fan=10*b)   # asa D cruza o peito, asa E atrás
    add(v,'spine',(-5*ant+34*b-4*ret));add(v,'chest',(-4*ant+18*b-3*ret));add(v,'neck',(-3*ant+8*b));add(v,'head',(-5*ant+14*b-4*ret))
    add(v,'tail1',(16*b));add(v,'tail2',(14*b));tailfan(v,8*b);plant(v)
    crest(v,t,D,2*b+.2,2,.1);root(v,0,-.02*b,-.014*b+.006*ret);return v

def welcome(t,D):
    # Boas-vindas: abre as DUAS asas num abraco acolhedor, peito aberto, cabeca levemente inclinada, bico sorrindo; fecha com reverencia curta
    ant=pulse(t,D,0,.10,.10,.22);o=env(t,D,.12,.36)*(1-env(t,D,.74,.94));ov=1+.10*math.sin(math.pi*env(t,D,.12,.40))
    br=sn(t,D,2,.2);bw=pulse(t,D,.80,.90,.90,1.0);v=base()
    for sd,ph in(('L',0),('R',.04)):
        wing(v,sd,NL+(92*ov)*o-6*ant+1.5*o*sn(t,D,2,ph),NY+(34-NY)*o,NE+(-16-NE)*o+4*o*sn(t,D,2,ph+.1),NW+(0-NW)*o+5*o*sn(t,D,2,ph+.2),fan=18*o+3*o*br,fanB=14*o)
    add(v,'chest',(-9*o+3*ant-2*o*br));add(v,'spine',-3*o+2*ant);add(v,'neck',-3*o,0,3*o*sn(t,D,1,.3));add(v,'head',(-10*o+6*bw+3*o*br),5*o*sn(t,D,1,.1),-7*o+3*o*sn(t,D,1,.3))
    add(v,'tail1',-8*o+6*bw,0,5*o*sn(t,D,2,.2));add(v,'tail2',-6*o,0,8*o*sn(t,D,2,.35));tailfan(v,12*o+3*o*br);crest(v,t,D,1.6*o+.3,2,.15)
    plant(v,0,0,-4*o,-4*o);root(v,0,0,-.012*ant+.008*o-.006*bw);return v
def goodbye(t,D):
    # Tchau: acena com a asa ESQUERDA (devagar, arco largo), olha para o visitante, inclina a cabeca e termina com um aceno de cabeca
    ant=pulse(t,D,0,.08,.08,.18);u=env(t,D,.08,.26)*(1-env(t,D,.70,.88));w=sn(t,D,3,.05);w2=sn(t,D,3,.14);w3=sn(t,D,3,.24)
    nodd=pulse(t,D,.80,.88,.88,.97);v=base();ov=1+.10*math.sin(math.pi*env(t,D,.08,.30))
    wing(v,'L',NL+(82*ov-NL)*u-8*ant,NY+(8-NY)*u+10*u*w3,NE+(26-NE)*u+10*u*w3,NW+(16-NW)*u+32*u*w2,fan=16*u+8*u*w,fanB=10*u+6*u*w2)
    wing(v,'R',NL+4*u,NY-6*u,NE,NW)
    add(v,'spine',-2*ant,-5*u,0);add(v,'chest',0,-4*u,5*u);add(v,'neck',-2*u,0,7*u);add(v,'head',(-5*u+12*nodd-3*ant),9*u+2*w*u,11*u-3*w*u)
    add(v,'hips',0,3*u);add(v,'tail1',0,0,-10*u*sn(t,D,3,.2));add(v,'tail2',0,0,-14*u*sn(t,D,3,.3));tailfan(v,8*u);crest(v,t,D,1.8*u+.3,3,.1)
    plant(v);root(v,.006*u,0,.005*u*abs(w)-.004*nodd);return v
def flapfull(t,D,sides='LR',amp=1.0):
    u=pulse(t,D,0,.18,.84,1);ant=pulse(t,D,0,.1,.1,.2);k=4;a=sn(t,D,k,-.25);up=.5+.5*a;v=base()
    for sd in sides:
        lg=0.0 if sd==sides[0] else 0
        A=sn(t,D,k,-.25);E=sn(t,D,k,-.33);W_=sn(t,D,k,-.42)
        wing(v,sd,NL*(1-u)+u*(OL+(14+62*A)*amp),NY*(1-u)+u*(OY+6+8*A),NE*(1-u)+u*(OE+10+26*E),NW*(1-u)+u*(OW+12+34*W_),fan=u*(10+16*up),fanB=u*(10+16*up))
    other=[x for x in 'LR' if x not in sides]
    for sd in other: wing(v,sd,NL+3*u,NY)
    both=len(sides)==2;m=1 if both else .45
    add(v,'chest',-5*a*u*m);add(v,'spine',3*a*u*m);add(v,'head',-3*a*u*m,0,0 if both else 4*a*u);add(v,'tail1',-12*a*u*m);add(v,'tail2',-16*sn(t,D,k,-.12)*u*m);tailfan(v,10*up*u)
    plant(v,max(0,.06*up*u*m-.02*ant)*.9,max(0,.06*up*u*m-.02*ant)*.9,10*up*u*m,10*up*u*m);crest(v,t,D,2*u+.2,k,.1)
    if not both: add(v,'spine',0,(5 if sides=='L' else -5)*a*u,0)
    root(v,0,0,(.06*up*u*m)-.02*ant);return v
def flap(t,D): return flapfull(t,D,'LR',1.0)
def flapL(t,D): return flapfull(t,D,'L',1.0)
def flapR(t,D): return flapfull(t,D,'R',1.0)

# ---- camada de qualidade (overlap / follow-through / integração cabeça-pescoço-tronco) ----

# ---- mandibula (beakLow): 0 = boca como modelada (sorriso aberto); negativo fecha; positivo abre (limite +12) ----
JMIN,JMAX=-40.0,12.0
def jaw(name,t,D):
    ph=lambda a,b,c,d: pulse(t,D,a,b,c,d)
    u=pulse(t,D,0,.1,.9,1);r=0.0
    if name=='idle': r=-4.0*(.5+.5*sn(t,D,1,.1))-2.5*max(0,sn(t,D,2,.3))
    elif name=='wave': r=-14*u*(.5-.5*sn(t,D,4,.3))
    elif name=='nodYes': r=-12*u*(.5+.5*sn(t,D,3,-.25))
    elif name=='shakeNo': r=-14*u
    elif name=='lookAround': r=-6*u*(.5+.5*sn(t,D,1,.1))
    elif name=='hop': r=-4*u+14*ph(.18,.3,.55,.7)
    elif name=='walk': r=-5-3*sn(t,D,2,.1)
    elif name=='think': r=-34*u-3*u*sn(t,D,3,.2)
    elif name=='celebrate': r=12*u*(.5+.5*sn(t,D,5,.1))-2*u
    elif name=='bow': r=-24*u
    elif name=='welcome': r=4*u+6*pulse(t,D,.14,.3,.7,.9)
    elif name=='goodbye': r=3*u+5*pulse(t,D,.12,.3,.7,.85)
    elif name in('flap','flapL','flapR'): r=-3*u+8*u*max(0,sn(t,D,4,.0))
    return max(JMIN,min(JMAX,r))
LOOPING={'idle','walk','walkSlow','walkHappy','walkFast','run','rest'}
LAG={'tail1':.05,'tail2':.10,'tfL':.09,'tfR':.11,'crestA':.07,'crestB':.12,'wristL':.06,'wristR':.06,'fAL':.09,'fAR':.09,'fBL':.11,'fBR':.11,'elbowL':.03,'elbowR':.03}
def _sub(a,b,k): return tuple(x-y for x,y in zip(a,b))
def quality(name,f):
    loop=name in LOOPING
    def g(t,D):
        v=dict(f(t,D))
        # 1) acoplamento: parte da rotação da cabeça é absorvida por pescoço e tronco (cabeça deixa de "flutuar")
        h=v.get('head')
        if h and h[0]!='loc' and name not in('rest',):
            hy=h
            nk=v.get('neck',(0,0,0));ch=v.get('chest',(0,0,0))
            # 22% da rotação da cabeça passa ao pescoço, 8% ao peito; cabeça mantém 70%
            v['neck']=tuple(nk[i]+.22*hy[i] for i in range(3));v['chest']=tuple(ch[i]+.08*hy[i] for i in range(3));v['head']=tuple(.70*hy[i] for i in range(3))
        # 2) overlap: extremidades seguem o corpo com atraso; some no fim do clipe para fechar exatamente na pose de descanso
        if name not in('rest',):
            w=1.0 if loop else 1-env(t,D,.90,1.0)
            for b,dt in LAG.items():
                tt=(t-dt)%D if loop else max(0.0,t-dt)
                o=f(tt,D).get(b)
                if o is None or b not in v or v[b][0]=='loc': continue
                v[b]=tuple(v[b][i]*(1-.55*w)+o[i]*.55*w for i in range(3))
        if name!='rest': v['beakLow']=(jaw(name,t,D),0,0)
        return v
    return g
CLIPS={'idle':(3.2,idle),'rest':(.1,rest),'wave':(2.6,wave),'nodYes':(1.6,nod),'shakeNo':(1.6,shake),'lookAround':(3.6,look),'hop':(1.5,hop),'walk':(1.0,mkwalk('walk')),'walkSlow':(1.45,mkwalk('walkSlow')),'walkHappy':(.92,mkwalk('walkHappy')),'walkFast':(.68,mkwalk('walkFast')),'run':(.54,mkwalk('run')),'walkStart':(1.5,walk_start),'walkStop':(2.0,walk_stop),'welcome':(3.2,welcome),'goodbye':(3.0,goodbye),'think':(3.2,think),'celebrate':(2.4,celebrate),'bow':(2.8,bow),'flap':(2.0,flap),'flapL':(2.0,flapL),'flapR':(2.0,flapR)}
CLIPS={n:(d,quality(n,f)) for n,(d,f) in CLIPS.items()}
names=ONLY or list(CLIPS)
def P0(vals): return {k:(tuple(x) if x[0]!='loc' else x) for k,x in vals.items()}
def P(vals): return P0(solve_legs(dict(vals)))
if MODE=='mesh':
    import numpy as np,bmesh
    from scipy.spatial import cKDTree
    o=bpy.data.objects['Mascote'];me=o.data;N=len(me.vertices)
    bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();cid=-np.ones(N,int);k=0
    for v_ in bm.verts:
        if cid[v_.index]>=0: continue
        st=[v_];cid[v_.index]=k
        while st:
            x=st.pop()
            for e in x.link_edges:
                b=e.other_vert(x)
                if cid[b.index]<0: cid[b.index]=k;st.append(b)
        k+=1
    bm.free()
    def ev():
        e_=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m_=e_.to_mesh();c=np.array([q.co[:] for q in m_.vertices]);e_.to_mesh_clear();return c
    pose(P(base()));c0=ev()
    zone=((np.abs(c0[:,0])>0.10)&(c0[:,2]>0.30)&(c0[:,2]<0.60))|((np.abs(c0[:,0])<0.16)&(c0[:,2]>0.48)&(c0[:,2]<0.92))
    idx=np.nonzero(zone)[0];pr=cKDTree(c0[idx]).query_pairs(0.012,output_type='ndarray');Pp=idx[pr];Pp=Pp[cid[Pp[:,0]]!=cid[Pp[:,1]]]
    d0=np.linalg.norm(c0[Pp[:,0]]-c0[Pp[:,1]],axis=1);zc=(c0[Pp[:,0],2]+c0[Pp[:,1],2])/2;xc=np.abs(c0[Pp[:,0],0]+c0[Pp[:,1],0])/2
    G={'asa':(xc>=0.20),'ombro/base':(xc<0.20)&(zc<0.62),'pescoço/cabeça':(xc<0.16)&(zc>=0.5)}
    G={'asa (penas entre si)':(xc>=0.20),'pescoço/cabeça':(zc>=0.54)&(xc<0.07)}
    res={}
    for n in names:
        D,f=CLIPS[n];mx={g:0.0 for g in G};cnt={g:0 for g in G}
        for i in range(16):
            pose(P(f(D*i/16,D)));c=ev();inc=np.linalg.norm(c[Pp[:,0]]-c[Pp[:,1]],axis=1)-d0
            for g,mk in G.items(): mx[g]=max(mx[g],float(inc[mk].max())*100);cnt[g]=max(cnt[g],int((inc[mk]>0.03).sum()))
        res[n]={g:{'max_cm':round(mx[g],1),'pares_>3cm':cnt[g]} for g in G};print(n,res[n],flush=True)
    json.dump(res,open(OUT,'w'),indent=1);sys.exit(0)
if MODE=='close':
    import os
    sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.device='CPU';sc.render.resolution_x=360;sc.render.resolution_y=360
    sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.85,.85,.85,1)
    cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));cam.data.type='ORTHO';cam.data.ortho_scale=.7;sc.collection.objects.link(cam);sc.camera=cam
    for e,r in((3,(.9,0,.5)),(1.5,(.9,0,-2.5))):
        l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=e;l.rotation_euler=r;sc.collection.objects.link(l)
    os.makedirs(OUT,exist_ok=True);tgt=mathutils.Vector((0,0,.6)) if False else mathutils.Vector((0,-.02,.62))
    for spec in ONLY:
        n,fr=spec.split('@');D,f=CLIPS[n];pose(P(f(D*float(fr),D)))
        for vn,loc in(('f',(0,-3,.62)),('q',(-2.1,-2.1,.72))):
            cam.location=loc;cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=f'{OUT}/{n}_{fr}_{vn}.png';bpy.ops.render.render(write_still=True)
    sys.exit(0)
if MODE=='feet':
    res={}
    for n in names:
        if n not in GAITS and n not in('walkStart','walkStop'): continue
        D,f=CLIPS[n];N=120;err=0;ys={'L':[],'R':[]};zs={'L':[],'R':[]}
        for i in range(N):
            t=D*i/N;vals=f(t,D);ik=vals.get('_ik')
            pose(P(vals))
            for sd in 'LR':
                a=pb['toe'+sd].matrix.translation;ys[sd].append(a.y);zs[sd].append(a.z)
                if ik: 
                    Ar=REST['toe'+sd].translation;u,z,tp=ik[sd];err=max(err,math.hypot(a.y-(Ar.y-u),a.z-z))
        P_=GAITS.get(n,GAITS['walk'])
        res[n]={'erro_max_IK_cm':round(100*err,2),'ankleL_y_cm':[round(100*min(ys['L']),1),round(100*max(ys['L']),1)],'ankleL_z_cm':[round(100*min(zs['L']),1),round(100*max(zs['L']),1)],'vel_chao_m_s':round(P_['S']/(P_['ds']*P_['D']),3)}
    json.dump(res,open(OUT,'w'),indent=1);print(json.dumps(res,indent=1));sys.exit(0)
if MODE=='kcaudit':
    exec(open('/root/.claude/skills/keyframe-coach/scripts/audit.py').read())
    import io,contextlib
    res={}
    sc=bpy.context.scene;sc.render.fps=30;arm.animation_data_create()
    for n in names:
        D,f=CLIPS[n];act=bpy.data.actions.new(n);arm.animation_data.action=act
        N=int(round(D*30));sc.frame_start,sc.frame_end=0,N-1 if n in LOOPING else N
        for fi in range(0,N+1):
            pose(P(f(0 if (fi>=N and n in LOOPING) else D*fi/N,D)))
            for p in pb: p.keyframe_insert('rotation_quaternion',frame=fi);p.keyframe_insert('location',frame=fi)
        buf=io.StringIO()
        with contextlib.redirect_stdout(buf):
            r=audit('MascoteRig',engine='gltf',loop=(n in LOOPING),feet=['toeL','toeR'],in_place=True)
        res[n]=buf.getvalue().strip().splitlines()+([str(r)] if r else [])
    json.dump(res,open(OUT,'w'),indent=1,ensure_ascii=False);print(json.dumps(res,indent=1,ensure_ascii=False));sys.exit(0)
if MODE=='stretch':
    import numpy as np
    o=bpy.data.objects['Mascote'];me=o.data;E=np.array([e.vertices[:] for e in me.edges])
    def ev():
        e_=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m_=e_.to_mesh();c=np.array([q.co[:] for q in m_.vertices]);e_.to_mesh_clear();return c
    pose(P(base()));c0=ev();zone=(c0[:,2]<0.32)&(c0[:,1]<0.10)&(np.abs(c0[:,0])<0.16)
    sel=zone[E[:,0]]&zone[E[:,1]];Es=E[sel];L0=np.linalg.norm(c0[Es[:,0]]-c0[Es[:,1]],axis=1);ok=L0>0.002
    res={}
    for n in names:
        D,f=CLIPS[n];mx=0;cnt=0;wst=0
        for i in range(24):
            pose(P(f(D*i/24,D)));c=ev();L=np.linalg.norm(c[Es[:,0]]-c[Es[:,1]],axis=1)
            r=np.where(ok,L/np.maximum(L0,1e-5),1);mx=max(mx,float(r.max()));cnt=max(cnt,int((r>1.5).sum()))
        res[n]={'arestas':int(len(Es)),'estiramento_max':round(mx,2),'arestas_>1.5x':cnt,'validas':int(ok.sum())}
    json.dump(res,open(OUT,'w'),indent=1);print(json.dumps(res,indent=1));sys.exit(0)
if MODE=='ret':
    V=mathutils.Vector
    pts={'bico':('head',V((0,-.22,.70))),'topete':('crestB',V((-.10,-.20,.90))),'asaE':('wristL',V((-.49,0,.455))),'asaD':('wristR',V((.49,0,.455))),'peE':('toeL',V((-.068,-.22,.02))),'peD':('toeR',V((.068,-.22,.02))),'cauda':('tail2',V((0,.24,.05))),'quadril':('hips',V((0,0,.3))),'peito':('chest',V((0,-.1,.5)))}
    def snap(vals):
        pose(P(vals));return {k:pb[b].matrix@(REST[b].inverted()@p) for k,(b,p) in pts.items()}
    ref=snap(base());res={}
    for n in names:
        D,f=CLIPS[n]
        a=snap(f(0,D));z=snap(f(D*0.9999,D))
        res[n]={'inicio_cm':round(100*max((a[k]-ref[k]).length for k in pts),1),'fim_cm':round(100*max((z[k]-ref[k]).length for k in pts),1)}
    json.dump(res,open(OUT,'w'),indent=1);sys.exit(0)
if MODE=='audit':
    V=mathutils.Vector
    pts={'bico':('head',V((0,-.22,.70))),'topete':('crestB',V((-.10,-.20,.90))),'asaE':('wristL',V((-.49,0,.455))),'asaD':('wristR',V((.49,0,.455))),'peE':('toeL',V((-.068,-.22,.02))),'peD':('toeR',V((.068,-.22,.02))),'cauda':('tail2',V((0,.24,.05))),'quadril':('hips',V((0,0,.3))),'peito':('chest',V((0,-.1,.5)))}
    res={}
    for n in names:
        D,f=CLIPS[n];tr={k:[] for k in pts}
        for i in range(48):
            pose(P(f(D*i/48,D)))
            for k,(b,p) in pts.items(): tr[k].append(pb[b].matrix@(REST[b].inverted()@p))
        res[n]={k:[round(100*(max(v[j] for v in l)-min(v[j] for v in l)),1) for j in range(3)] for k,l in tr.items()}
    json.dump(res,open(OUT,'w'),indent=1);sys.exit(0)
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
            pose(P(f(D*i/8,D)));sc.render.filepath=f'{OUT}/{n}_{i}.png';bpy.ops.render.render(write_still=True)
else:
    sc=bpy.context.scene;sc.render.fps=30;arm.animation_data_create()
    for n in names:
        D,f=CLIPS[n];act=bpy.data.actions.new(n);act.use_fake_user=True;arm.animation_data.action=act
        N=int(round(D*30))
        for fi in range(0,N+1):
            pose(P(f(0 if (fi>=N and n in LOOPING) else D*fi/N,D)))
            for p in pb: p.keyframe_insert('rotation_quaternion',frame=fi);p.keyframe_insert('location',frame=fi)
        act.frame_range=(0,N)
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=OUT,export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_apply=False,export_skins=True,export_optimize_animation_size=True,export_force_sampling=True,use_selection=False)
    print('EXPORT',OUT,names)
