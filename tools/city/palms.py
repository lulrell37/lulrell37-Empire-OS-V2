# Blender (headless): two fully modelled palms for Empire City's Miami look, exported as glTF for bake-trees.mjs.
#   palm_coconut: 10-12 m, curved leaning trunk with leaf-scar rings, swollen base, ~22 arching pinnate fronds, coconut cluster
#   palm_royal:   13 m, straight smooth grey trunk swelling mid-height, glossy green crownshaft, ~16 long fronds, flower spathes
# Every leaflet is real geometry (no texture cards), coloured by vertex. Run:
#   .tools/blender.sh -b -t 2 --python tools/city/palms.py -- <out dir>
import bpy,bmesh,math,random,sys,os
from mathutils import Vector,Matrix
out=sys.argv[sys.argv.index('--')+1] if '--' in sys.argv else '/tmp/palms'
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
def lerp(a,b,t):return a+(b-a)*t
def mix(c1,c2,t):return tuple(lerp(c1[i],c2[i],t) for i in range(3))
class M:
    def __init__(s):s.bm=bmesh.new();s.col=s.bm.loops.layers.color.new('Col');s.uv=s.bm.loops.layers.uv.new('UVMap')
    def face(s,pts,cols,uvs=None):
        vs=[s.bm.verts.new(p) for p in pts]
        try:f=s.bm.faces.new(vs)
        except ValueError:return
        for l,c in zip(f.loops,cols):l[s.col]=(c[0],c[1],c[2],1)
        if uvs:
            for l,q in zip(f.loops,uvs):l[s.uv].uv=q
    def obj(s,name,mat,weld=False,crown=None):
        if weld:bmesh.ops.remove_doubles(s.bm,verts=s.bm.verts[:],dist=.0004)
        me=bpy.data.meshes.new(name);s.bm.normal_update();s.bm.to_mesh(me);s.bm.free()
        o=bpy.data.objects.new(name,me);bpy.context.collection.objects.link(o);me.materials.append(mat)
        for p in me.polygons:p.use_smooth=True
        if crown is not None:   # leaflets are lit by the side of the crown they hang on; a flat card's own two faces came out half black
            ns=[None]*len(me.vertices)
            for p in me.polygons:
                n=p.normal.copy()
                if n.z<0:n.negate()
                for i in p.vertices:
                    v=me.vertices[i].co-crown;ns[i]=(n*.55+v.normalized()*.5+Vector((0,0,.25))).normalized()
            me.normals_split_custom_set_from_vertices(ns)
        return o
def material(name,rough=.8,spec=.3,double=True):
    m=bpy.data.materials.new(name);m.use_nodes=True;n=m.node_tree.nodes;b=n['Principled BSDF']
    a=n.new('ShaderNodeVertexColor');a.layer_name='Col';m.node_tree.links.new(a.outputs['Color'],b.inputs['Base Color'])
    b.inputs['Roughness'].default_value=rough
    if 'Specular IOR Level' in b.inputs:b.inputs['Specular IOR Level'].default_value=spec
    m.use_backface_culling=not double;return m
# a frame along a curve: position, tangent, side
def tube(m,path,radius,colfn,seg=14,uv=0):   # uv: metres of trunk one height of the bark picture covers
    run=[0]
    for i in range(1,len(path)):run.append(run[-1]+(path[i]-path[i-1]).length)
    # path: list of points; radius(t), colfn(t,ang) -> colour; rings of `seg`
    rings=[]
    for i,p in enumerate(path):
        t=i/(len(path)-1);a=path[min(i+1,len(path)-1)]-path[max(i-1,0)];a.normalize()
        up=Vector((1,0,0)) if abs(a.x)<.9 else Vector((0,1,0));x=a.cross(up).normalized();y=a.cross(x).normalized()
        r=radius(t);rings.append([(p+(x*math.cos(k/seg*2*math.pi)+y*math.sin(k/seg*2*math.pi))*1 if False else p+(x*math.cos(k/seg*2*math.pi)+y*math.sin(k/seg*2*math.pi))*r,colfn(t,k/seg)) for k in range(seg)])
    for i in range(len(rings)-1):
        for k in range(seg):
            k2=(k+1)%seg;A,B,C,D=rings[i][k],rings[i][k2],rings[i+1][k2],rings[i+1][k]
            m.face([A[0],B[0],C[0],D[0]],[A[1],B[1],C[1],D[1]],uv and [(k/seg,run[i]/uv),((k+1)/seg,run[i]/uv),((k+1)/seg,run[i+1]/uv),(k/seg,run[i+1]/uv)])
# one pinnate frond: rachis from base `o` heading `d` (unit, horizontal-ish), arching; leaflets in a V, longest mid-frond
def frond(m,o,d,L,rise,droop,age,R,leaf_len=.85,pairs=64,rib=.035,yellow=0.0,dry=0.0,back=0.0,hang=1.0):
    side=Vector((0,0,1)).cross(d).normalized()
    twist=(R.random()-.5)*.9;pts=[]
    for i in range(17):
        s=i/16;h=rise*math.sin(s*math.pi*.55)-droop*(s**3+.35*max(0,s-.7)**2*6);pts.append(o+d*(L*s*(1-.08*s)*(1-back*s*.55))+side*(twist*s*s)+Vector((0,0,h)))
    # rachis
    def rc(t,a):return mix(mix((.34,.33,.15),(.38,.42,.17),t),(.30,.21,.12),dry)
    tube(m,pts,lambda t:rib*(1-.8*t)+.004,rc,seg=4)
    k=.78+.44*R.random();dark=mix(mix((.046*k,.098*k,.022*k),(.27,.23,.06),yellow),(.17,.105,.05),dry);light=mix(mix((.150*k,.238*k,.054*k),(.47,.41,.12),yellow),(.36,.25,.13),dry)
    for j in range(pairs):
        s=.08+.92*j/pairs;i=min(15,int(s*16));p=pts[i].lerp(pts[i+1],s*16-i);tg=(pts[i+1]-pts[i]).normalized()
        sd=tg.cross(Vector((0,0,1)));sd=sd.normalized() if sd.length>1e-4 else side
        ln=leaf_len*min(1,.42+1.9*s)*(1-.66*max(0,(s-.45)/.55)**1.5)*(.85+.3*R.random())   # still a third of full length at the tip: no bare spike
        for sg in (1,-1):
            # leaflet direction: out to the side, forward along the frond, down in a V that deepens toward the tip
            v=(sd*sg*(1-.25*s)+tg*.45+Vector((0,0,-(.30+.62*s+.55*age)*hang+(R.random()-.5)*.24)) ).normalized()
            n1=v.cross(tg).normalized();w=(.027*(1-.35*s)+.009)*(1-.45*dry)
            sag=Vector((0,0,-(.24+.22*age)*ln*(.6+s)))
            a=p+n1*w*.15;b=p-n1*w*.15
            m1=p+v*ln*.45+sag*.3;m2=p+v*ln+sag
            c0=mix(dark,light,.2);c1=mix(dark,light,.7+.3*R.random());c2=mix(dark,light,.4)
            m.face([a,b,m1-n1*w,m1+n1*w],[c0,c0,c1,c1]);m.face([m1+n1*w,m1-n1*w,m2],[c1,c1,c2])
def trunk_path(H,lean,bend,R):
    pts=[]
    for i in range(61):
        t=i/60;x=lean*(t**1.6)+bend*math.sin(t*math.pi)*.3;pts.append(Vector((x,0,H*t)))
    return pts
def coconut(name,seed,H,lean):
    reset();R=random.Random(seed);m=M();mt=material('trunk',.9,.2,False);ml=material('leaf',.82,.18);mc=material('nut',.6,.3,False)
    path=trunk_path(H,lean,.4,R)
    def rad(t):return (.19+.16*math.exp(-t*14))*(1-.15*t)   # swollen base; the leaf-scar rings are in the bark (near_trees.py palm_bark)
    def tc(t,a):
        ring=(t*H/.14)%1;k=.82+.18*ring+.05*math.sin(a*12)
        return mix((.27,.22,.17),(.46,.40,.33),k*(.6+.4*t))
    tube(m,path,rad,tc,seg=18,uv=1.2)
    top=path[-1];dirx=(path[-1]-path[-4]).normalized()
    # leaf boots and the crown
    m2=M();N=30
    for f in range(N):
        a=f/N*2*math.pi*2.618+R.random()*.2;tier=f/N;el=lerp(1.35,-.62,tier**.9)+(R.random()-.5)*.24
        d=Vector((math.cos(a),math.sin(a),0))
        o=top+d*.15+Vector((0,0,-.25*tier))
        frond(m2,o,d,(3.5 if f<4 else 4.5)+R.random()*.9,el*1.25+.2,1.3+1.5*tier,tier,R,leaf_len=.98,pairs=76,yellow=max(0,tier-.72)*1.5,back=max(0,tier-.6)*.9)
    # last year's: brown, folded down against the trunk
    for f in range(4):
        a=f*1.9+R.random();d=Vector((math.cos(a),math.sin(a),0))
        frond(m2,top+d*.16+Vector((0,0,-.42)),d,2.7+R.random()*.6,-1.5-R.random()*.5,1.3,1.,R,leaf_len=.7,pairs=40,dry=.8+.2*R.random(),back=1.2,hang=1.6)
    # coconuts under the crown
    m3=M()
    for k in range(9):
        a=R.random()*6.28;c=top+Vector((math.cos(a)*.3,math.sin(a)*.3,-.45-R.random()*.25))
        bm=m3.bm;r=.11
        res=bmesh.ops.create_uvsphere(bm,u_segments=10,v_segments=7,radius=r,matrix=Matrix.Translation(c))
        for v in res['verts']:
            for l in v.link_loops:l[m3.col]=(.35,.30,.08,1) if R.random()<.6 else (.25,.33,.08,1)
    m.obj(name+'_trunk',mt,True);m2.obj(name+'_fronds',ml,crown=top-Vector((0,0,1.2)));m3.obj(name+'_nuts',mc)
    export(name)
def royal(name,seed,H):
    reset();R=random.Random(seed);m=M();mt=material('trunk',.75,.25,False);ml=material('leaf',.82,.18);ms=material('shaft',.5,.35,False)
    shaft=H*.18;path=[Vector((0,0,(H-shaft)*i/50)) for i in range(51)]
    def rad(t):return .26+.10*math.exp(-t*12)+.05*math.sin(t*math.pi)   # swollen base and mid-trunk, like a real royal palm
    def tc(t,a):ring=((t*(H-shaft))/.35)%1;k=.9+.1*(ring>.9)+.04*math.sin(a*9);return mix((.50,.49,.46),(.70,.69,.66),k*(.75+.25*t))
    tube(m,path,rad,tc,seg=20,uv=2.4)
    # the green crownshaft (smooth, glossy)
    m4=M();sp=[Vector((0,0,H-shaft+shaft*i/20)) for i in range(21)]
    tube(m4,sp,lambda t:.27*(1-.25*t*t)+.0,lambda t,a:mix((.13,.185,.075),(.20,.26,.10),t),seg=20)
    top=sp[-1];m2=M();N=19
    for f in range(N):
        a=f/N*2*math.pi*2.618+R.random()*.2;tier=f/N;el=lerp(1.5,-.42,tier)+R.random()*.15
        d=Vector((math.cos(a),math.sin(a),0))
        frond(m2,top+d*.1,d,4.6+R.random()*.7,el*1.3+.3,1.2+2.0*tier,tier,R,leaf_len=1.0,pairs=84,yellow=max(0,tier-.85)*2,back=max(0,tier-.7)*.7)
    m.obj(name+'_trunk',mt,True);m4.obj(name+'_shaft',ms);m2.obj(name+'_fronds',ml,crown=top-Vector((0,0,1.2)))
    export(name)
def export(name):
    d=os.path.join(out,name);os.makedirs(d,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=os.path.join(d,name+'.gltf'),export_format='GLTF_SEPARATE',export_vertex_color='ACTIVE' if bpy.app.version>=(4,2,0) else 'MATERIAL',export_apply=True)
    print('EXPORTED',name,sum(len(o.data.polygons) for o in bpy.data.objects if o.type=='MESH'),'faces')
coconut('palm_coconut',3,10.5,1.6)
coconut('palm_coconut_b',8,12,-0.9)
royal('palm_royal',5,13)
