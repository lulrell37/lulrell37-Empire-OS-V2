# Blender (headless): fully modelled trees for the hills, estates, chapel, Gotham Heights and Latveria's mountains, exported as glTF for
# bake-trees.mjs (like palms.py). Every leaf and needle spray is real geometry, coloured by vertex; no texture cards, no cones.
#   oak_live       broad spreading live oak (Empire Hills' lawns, the avenue to the country club)
#   cypress_italian  tall narrow Italian cypress (drives, terraces, the chapel)
#   pine_stone     umbrella-crowned stone pine (hillsides)
#   spruce_alpine  dense dark spruce with drooping tiers (Latveria, Gotham Heights), spruce_alpine_b: older, thinner
# Run: .tools/blender.sh -b -t 2 --python tools/city/trees.py -- <out dir> [names…]
import bpy,bmesh,math,random,sys,os
from mathutils import Vector
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
out=args[0] if args else '/tmp/trees';want=args[1:]
TAU=math.tau
def mix(a,b,t):return tuple(a[i]+(b[i]-a[i])*t for i in range(3))
class M:
    def __init__(s):s.v=[];s.f=[];s.c=[]
    def face(s,pts,cols):
        b=len(s.v);s.v.extend(tuple(p) for p in pts);s.f.append(tuple(range(b,b+len(pts))));s.c.extend(cols)
    def obj(s,name,mat):
        me=bpy.data.meshes.new(name);me.from_pydata(s.v,[],s.f);me.materials.append(mat)
        at=me.color_attributes.new('Col','BYTE_COLOR','CORNER')
        flat=[]
        for c in s.c:flat.extend((c[0],c[1],c[2],1.0))
        at.data.foreach_set('color',flat);me.color_attributes.active_color=at
        me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));me.update()
        o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);return o
def material(name,rough,spec):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;b=n['Principled BSDF'];a=n.new('ShaderNodeVertexColor');a.layer_name='Col'
    m.node_tree.links.new(a.outputs['Color'],b.inputs['Base Color']);b.inputs['Roughness'].default_value=rough;b.inputs['Specular IOR Level'].default_value=spec;return m
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True);return material('bark',.95,.15),material('leaf',.6,.35)
# a tapered limb with ridged bark
def limb(m,path,r0,r1,seg,R,dark,light,ridge=.12):
    ph=R.random()*9;rings=[];n=len(path)-1
    for i,p in enumerate(path):
        t=i/n;a=(path[min(i+1,n)]-path[max(i-1,0)]).normalized();up=Vector((1,0,0)) if abs(a.x)<.9 else Vector((0,1,0));x=a.cross(up).normalized();y=a.cross(x)
        r=r0+(r1-r0)*t;ring=[]
        for k in range(seg):
            an=k/seg*TAU;w=.5+.5*math.sin(an*5+ph+t*3)*math.cos(an*3-t*7+ph);ring.append((p+(x*math.cos(an)+y*math.sin(an))*r*(1-ridge+2*ridge*w),mix(dark,light,w)))
        rings.append(ring)
    for i in range(n):
        for k in range(seg):
            q=(k+1)%seg;A,B,C,D=rings[i][k],rings[i][q],rings[i+1][q],rings[i+1][k];m.face([A[0],B[0],C[0],D[0]],[A[1],B[1],C[1],D[1]])
def bend(a,b,R,amt,n=8,lift=0):
    o=(b-a);L=o.length;s=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.4,.4)))*L*amt;s2=Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(-.4,.4)))*L*amt*.5
    return [a+o*(i/n)+s*math.sin(i/n*math.pi)+s2*math.sin(i/n*TAU)+Vector((0,0,lift*math.sin(i/n*math.pi))) for i in range(n+1)]
# one pointed leaf (two faces folded on the midrib)
def leaf(m,p,d,up,L,W,c0,c1):
    s=d.cross(up);s=s.normalized() if s.length>1e-4 else Vector((1,0,0));n=s.cross(d).normalized();mid=p+d*L*.5-n*W*.22;tip=p+d*L
    m.face([p,mid+s*W+n*W*.35,tip],[c0,c1,c1]);m.face([p,tip,mid-s*W+n*W*.35],[c0,c1,c0])
def rv(R):
    z=R.uniform(-1,1);a=R.random()*TAU;q=math.sqrt(1-z*z);return Vector((q*math.cos(a),q*math.sin(a),z))
# a leafy clump: a flattened ball of leaves, lit on top, dark inside and below
def clump(m,c,r,n,R,size,dark,light,flat=.62):
    for _ in range(n):
        v=rv(R);k=R.random()**.38;p=c+Vector((v.x*r*k,v.y*r*k,v.z*r*k*flat));d=(v+rv(R)*.9+Vector((0,0,-.25))).normalized()
        t=max(0,min(1,.28+.42*v.z*k+.35*k*k+R.uniform(-.16,.16)));L=size*R.uniform(.7,1.25);leaf(m,p,d,Vector((0,0,1)),L,L*.3,mix(dark,light,t*.8),mix(dark,light,t))
def oak(name,seed,H=11):
    mb,ml=reset();R=random.Random(seed);b=M();l=M();bd,bl=(.10,.075,.055),(.30,.25,.20);fork=H*.24;top=Vector((.15,-.1,fork))
    limb(b,bend(Vector((0,0,-.05)),top,R,.05,10),.52,.40,18,R,bd,bl,.16)
    for k in range(7):                                           # root flare
        a=k/7*TAU+R.random()*.4;limb(b,[Vector((math.cos(a)*q,math.sin(a)*q,z)) for q,z in((.95,-.04),(.62,.08),(.42,.34),(.30,.75))],.07,.16,7,R,bd,bl)
    dk,lt=(.030,.070,.018),(.215,.315,.080)
    lead=Vector((.5,.3,H*.74));limb(b,bend(top-Vector((0,0,.35)),lead,R,.07,8),.385,.07,14,R,bd,bl)
    for k in range(8):                                           # great limbs, reaching out further than up
        a=k/8*TAU+R.uniform(-.25,.25);el=R.uniform(.28,.95) if k%2 else R.uniform(.75,1.2);L=H*R.uniform(.46,.60);e=top+Vector((math.cos(a)*math.cos(el),math.sin(a)*math.cos(el),math.sin(el)))*L
        P=bend(top,e,R,.10,9,lift=.4);limb(b,P,.27,.09,10,R,bd,bl)
        for j in range(7):
            q=P[3+j%7] if 3+j%7<len(P) else P[-1];v=rv(R);v.z=abs(v.z)*.75+.12;v=(v+(e-top).normalized()*.7).normalized();f=q+v*H*R.uniform(.13,.23)
            limb(b,bend(q,f,R,.12,5),.075,.022,6,R,bd,bl)
            for _ in range(4):
                g=f+rv(R)*H*.075;limb(b,bend(f,g,R,.1,3),.02,.008,4,R,bd,bl);clump(l,g,H*R.uniform(.075,.105),330,R,.17,dk,lt)
    for k in range(16):
        a=k*2.39996;q=math.sqrt((k+.5)/16);c=Vector((math.cos(a)*q*H*.40,math.sin(a)*q*H*.40,H*(.56+.37*math.sqrt(max(0,1-q*q*.92)))));limb(b,bend(lead.lerp(top,R.random()*.5),c,R,.08,5),.05,.015,5,R,bd,bl)
        for _ in range(4):clump(l,c+rv(R)*H*.055,H*R.uniform(.075,.10),300,R,.16,dk,lt)
    b.obj(name+'_bark',mb);l.obj(name+'_leaf',ml);export(name)
def cypress(name,seed,H=12):
    mb,ml=reset();R=random.Random(seed);b=M();l=M();bd,bl=(.12,.09,.07),(.33,.27,.22)
    limb(b,bend(Vector((0,0,-.05)),Vector((0,0,H*.94)),R,.006,20),.20,.025,12,R,bd,bl)
    dk,lt=(.012,.045,.018),(.105,.185,.070)
    prof=lambda t:.86*(min(1,t*9+.25)**.7)*(1-t**2.4)**.75+.03     # a slim flame, widest a third of the way up
    for i in range(620):                                          # upswept sprays hugging the trunk
        t=(i+.5)/620;z=.35+(H-.45)*t;a=i*2.39996+R.uniform(-.3,.3);lump=1+.10*math.sin(a*3+z*1.7)+.07*math.sin(a*5-z*2.9);r=prof(t)*lump*R.uniform(.86,1.04)
        o=Vector((math.cos(a),math.sin(a),0));base=Vector((0,0,z-.25))+o*r*.25;tip=Vector((0,0,z+.45))+o*r
        for q in range(46):
            s=R.random()**.55;p=base.lerp(tip,s)+rv(R)*.13;d=(o*.42+Vector((0,0,1))+rv(R)*.38).normalized();k=max(0,min(1,.10+.72*s*s+R.uniform(-.18,.2)));L=R.uniform(.12,.22);leaf(l,p,d,o,L,L*.2,mix(dk,lt,k*.6),mix(dk,lt,k))
    b.obj(name+'_bark',mb);l.obj(name+'_leaf',ml);export(name)
# a tuft of needles round a twig's end
def tuft(m,p,d,R,n,L,w,dark,light,spread=.9):
    for _ in range(n):
        v=(d+rv(R)*spread).normalized();t=max(0,min(1,.35+.45*v.z+R.uniform(-.2,.2)));s=v.cross(Vector((0,0,1)));s=s.normalized()*w if s.length>1e-3 else Vector((w,0,0));q=p+rv(R)*L*.18
        m.face([q-s,q+s,q+v*L*R.uniform(.75,1.1)],[mix(dark,light,t*.55)]*2+[mix(dark,light,t)])
def stone_pine(name,seed,H=13):
    mb,ml=reset();R=random.Random(seed);b=M();l=M();bd,bl=(.16,.09,.06),(.44,.29,.21);top=Vector((.7,.2,H*.62))
    limb(b,bend(top-Vector((0,0,.4)),top+Vector((.2,-.1,H*.24)),R,.05,7),.215,.05,12,R,bd,bl)
    limb(b,bend(Vector((0,0,-.05)),top,R,.035,16),.33,.21,16,R,bd,bl,.15);dk,lt=(.022,.062,.020),(.190,.285,.095)
    for k in range(15):
        a=k*2.39996+R.uniform(-.2,.2);reach=H*(.13+.25*math.sqrt((k+.5)/15));st=top-Vector((0,0,H*.10*R.random()));e=Vector((top.x+math.cos(a)*reach,top.y+math.sin(a)*reach,H*(.92-.17*((k+.5)/15)**1.3)))
        P=bend(st,e,R,.05,8,lift=-.35);limb(b,P,.11,.035,8,R,bd,bl)
        for j in range(12):
            q=P[4+j%5];f=q+Vector((R.uniform(-1,1),R.uniform(-1,1),R.uniform(.35,.95))).normalized()*H*R.uniform(.05,.10);limb(b,bend(q,f,R,.1,3),.028,.010,5,R,bd,bl)
            for _ in range(15):tuft(l,f+Vector((R.uniform(-1,1)*.75,R.uniform(-1,1)*.75,R.uniform(-.18,.42))),Vector((0,0,.8)),R,26,.30,.011,dk,lt)
    for k in range(620):
        a=k*2.39996;q=math.sqrt((k+.5)/620);c=Vector((top.x+math.cos(a)*q*H*.41,top.y+math.sin(a)*q*H*.41,H*(.80+.18*math.sqrt(1-q*q*.97))+R.uniform(-.55,.12)))
        for _ in range(3):tuft(l,c+rv(R)*.3,Vector((0,0,.8)),R,24,.29,.011,dk,lt)
    b.obj(name+'_bark',mb);l.obj(name+'_leaf',ml);export(name)
def spruce(name,seed,H=16,thin=1.0):
    mb,ml=reset();R=random.Random(seed);b=M();l=M();bd,bl=(.09,.07,.055),(.27,.22,.18)
    limb(b,bend(Vector((0,0,-.05)),Vector((0,0,H)),R,.004,24),.27,.015,14,R,bd,bl);dk,lt=(.012,.042,.022),(.125,.215,.105);n=int(170*thin)
    for i in range(n):
        t=(i+.5)/n;z=H*(.055+.93*t**.92);L=H*.215*(1-t)**.82*R.uniform(.78,1.1)+.12;a=i*2.39996+R.uniform(-.25,.25);o=Vector((math.cos(a),math.sin(a),0));sd=Vector((-o.y,o.x,0));droop=(.30+.34*(1-t))*L
        P=[Vector((0,0,z))+o*L*s+Vector((0,0,-droop*math.sin(s*1.9)+L*.09*s*s*s)) for s in[j/9 for j in range(10)]];limb(b,P,.035*(1-t)+.010,.004,5,R,bd,bl)
        m=max(5,int(L*7.5))
        for j in range(m):                                        # side twigs hang from the bough like curtains
            s=.12+.88*(j+.5)/m;f=min(8,int(s*9));q=P[f].lerp(P[f+1],s*9-f);w=L*.42*(1-s)**.7+.10
            for sg in(1,-1):
                e=q+sd*sg*w+o*w*.55+Vector((0,0,-w*.38));c=max(2,int(w*9))
                for u in range(c):
                    p=q.lerp(e,(u+.6)/c);k=.10+.75*s*R.uniform(.6,1.1);tuft(l,p,(sd*sg*.8+o*.8+Vector((0,0,-.35))).normalized(),R,int(13*thin)+3,.17,.013,dk,mix(dk,lt,min(1,k+.25)),.75)
    b.obj(name+'_bark',mb);l.obj(name+'_leaf',ml);export(name)
# ---- garden bushes (2026-12-22): the downloaded shrub_01 / 02 / 04 are a sheet of loose sprigs in a row, not a bush; trees.js draws these for them
def shell(l,R,w,h,n,size,dk,lt,rough,face=.8):               # leaves over a rounded, slightly lumpy mound, facing out; a dark core stops the ground showing through
    ph=[R.random()*9 for _ in range(6)]
    def pt(a,e):
        q=1+rough*(math.sin(a*3+ph[0]+e*2)+.7*math.sin(a*5-ph[1]+e*4)+.5*math.sin(a*9+ph[2]-e*7)+.6*math.sin(e*6+ph[3]))
        return Vector((math.cos(a)*math.cos(e)**.72*w*.5*q,math.sin(a)*math.cos(e)**.72*w*.5*q,h*(.10+.90*math.sin(e)**.8)*q*(1 if e>.25 else .75+e)))
    for i in range(12):
        for j in range(24):
            e0,e1=i/12*math.pi/2,(i+1)/12*math.pi/2;a0,a1=j/24*TAU,(j+1)/24*TAU;Q=[pt(a0,e0)*.86,pt(a1,e0)*.86,pt(a1,e1)*.86,pt(a0,e1)*.86];l.face(Q,[mix(dk,(0,0,0),.35)]*4)
    for i in range(n):
        a=i*2.39996;e=math.asin(min(1,(i+.5)/n));p=pt(a,e);o=Vector((p.x,p.y,(p.z-h*.35)*.9)).normalized();k=R.uniform(.86,1.03);p=p*k;d=(o*face+rv(R)*.85+Vector((0,0,.25))).normalized()
        t=max(0,min(1,.18+.55*(p.z/h)+.9*(k-.92)*3+R.uniform(-.16,.16)));L=size*R.uniform(.7,1.25);leaf(l,p,d,o,L,L*.32,mix(dk,lt,t*.75),mix(dk,lt,t))
    return pt
def bush_box(name):                                          # a clipped round of small glossy leaves: hedges
    mb,ml=reset();R=random.Random(21);l=M();shell(l,R,1.0,.86,15000,.044,(.016,.045,.014),(.150,.265,.070),.018);l.obj(name+'_leaf',ml);export(name)
def bush_bloom(name):                                        # a loose dome with round white and pink flower heads
    mb,ml=reset();R=random.Random(22);l=M();pt=shell(l,R,1.0,.72,5200,.085,(.020,.055,.018),(.200,.330,.095),.05)
    for i in range(46):
        a=i*2.39996+R.uniform(-.2,.2);e=math.asin(.16+.82*(i+.5)/46);c=pt(a,e)*1.04;r=R.uniform(.045,.068);base=[(.86,.80,.78),(.84,.50,.60),(.80,.66,.74)][i%3]
        for _ in range(120):
            v=rv(R);q=c+v*r;f=mix(tuple(x*.62 for x in base),base,.5+.5*v.z);s=v.cross(rv(R)).normalized()*.013;u=v.cross(s).normalized()*.013;l.face([q-s,q-u,q+s,q+u],[f]*4)
    l.obj(name+'_leaf',ml);export(name)
def bush_lav(name):                                          # lavender: a low grey-green cushion under a haze of upright lilac spikes
    mb,ml=reset();R=random.Random(23);l=M()
    for i in range(3600):
        a=R.random()*TAU;q=R.random()**.5*.30;b=Vector((math.cos(a)*q,math.sin(a)*q,0));o=Vector((math.cos(a),math.sin(a),0))*q*1.5;L=R.uniform(.22,.36);t=R.random();leaf(l,b,(Vector((0,0,1))+o*1.5+rv(R)*.22).normalized(),rv(R),L,.009,mix((.045,.075,.040),(.20,.26,.16),t*.5),mix((.045,.075,.040),(.27,.34,.22),t))
    for i in range(330):
        a=i*2.39996;q=math.sqrt((i+.5)/330);o=Vector((math.cos(a),math.sin(a),0))*q;b=o*.24+Vector((0,0,.12));e=o*.47+Vector((0,0,.60-.18*q*q+R.uniform(-.05,.05)));d=(e-b).normalized();s=d.cross(rv(R)).normalized()*.0028;l.face([b-s,b+s,e],[(.12,.18,.09)]*3)
        for k in range(26):
            p=e-d*(k/26)*.13;v=(rv(R)+d*.5).normalized();c=mix((.16,.09,.30),(.46,.33,.66),R.random());leaf(l,p,v,d,.020,.008,c,c)
    l.obj(name+'_leaf',ml);export(name)
def export(name):
    d=os.path.join(out,name);os.makedirs(d,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(d,name+'.gltf'),export_format='GLTF_SEPARATE',export_vertex_color='ACTIVE',export_apply=True)
    print('EXPORTED',name,sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'),'faces',flush=True)
JOBS={'oak_live':lambda n:oak(n,4),'cypress_italian':lambda n:cypress(n,7),'pine_stone':lambda n:stone_pine(n,11),'spruce_alpine':lambda n:spruce(n,3),'spruce_alpine_b':lambda n:spruce(n,9,18,.72),'bush_box':bush_box,'bush_bloom':bush_bloom,'bush_lav':bush_lav}
for k,f in JOBS.items():
    if not want or k in want:f(k)
