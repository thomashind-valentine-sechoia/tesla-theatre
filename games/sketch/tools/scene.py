# Renders the desk, the pen and the rubber for Sketch and guess. Needs: pip install bpy pillow numpy
import bpy,math,sys,random,json
from mathutils import Vector,noise
from PIL import Image,ImageDraw,ImageFont
what,out,pct,samples=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); FONT=sys.argv[5]
PW,PH,H=2880,1800,60.
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; S.cycles.samples=samples; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.use_adaptive_sampling=True
S.view_settings.view_transform='Standard'; w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True
w.node_tree.nodes['Background'].inputs[0].default_value=(.75,.84,1,1); w.node_tree.nodes['Background'].inputs[1].default_value=.36
def lin(h): return tuple((lambda c:c/12.92 if c<.04045 else ((c+.055)/1.055)**2.4)(int(h[i:i+2],16)/255) for i in (1,3,5))
def mat(c,rough=.5,coat=0,bump=None,metal=0,sheen=0):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; I=b.inputs
    I['Base Color'].default_value=(*(lin(c) if isinstance(c,str) else c),1); I['Roughness'].default_value=rough; I['Metallic'].default_value=metal; I['Coat Weight'].default_value=coat; I['Coat Roughness'].default_value=.08; I['Sheen Weight'].default_value=sheen
    if bump:
        t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=bump[0]; t.inputs['Detail'].default_value=6; k=n.nodes.new('ShaderNodeBump'); k.inputs['Strength'].default_value=bump[1]; k.inputs['Distance'].default_value=.02
        q=n.nodes.new('ShaderNodeTexCoord'); n.links.new(q.outputs['Object'],t.inputs['Vector']); n.links.new(t.outputs[0],k.inputs['Height']); n.links.new(k.outputs[0],I['Normal'])
    return m
def obj(v,f,m,smooth=True):
    me=bpy.data.meshes.new('o'); me.from_pydata(v,[],f); me.update(); o=bpy.data.objects.new('o',me); bpy.context.collection.objects.link(o); me.materials.append(m)
    for p in me.polygons: p.use_smooth=smooth
    return o
def box(loc,size,m,bev=.03,rot=(0,0,0),seg=4):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=bpy.context.object; o.scale=size; bpy.ops.object.transform_apply(location=False,rotation=False)
    b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth=True
    o.modifiers.new('n','WEIGHTED_NORMAL'); return o
def lathe(pr,m,seg=72,parent=None,hexa=False):          # turned around x, so it lies along the desk
    v=[];f=[];k=len(pr)
    for i in range(seg):
        a=2*math.pi*i/seg; h=1
        if hexa: b=(a%(math.pi/3))-math.pi/6; h=.9/max(math.cos(b),.87)
        for x,r in pr: v.append((x,r*h*math.cos(a),r*h*math.sin(a)))
    for i in range(seg):
        for j in range(k-1): a=i*k+j;b=((i+1)%seg)*k+j; f.append((a,b,b+1,a+1))
    o=obj(v,f,m); e=o.modifiers.new('e','EDGE_SPLIT'); e.split_angle=math.radians(32); o.parent=parent; return o
def empty(loc,rot):
    e=bpy.data.objects.new('e',None); bpy.context.collection.objects.link(e); e.location=loc; e.rotation_euler=rot; return e
white=mat('#f3f1ec',.32,.4)
def ring(x0,x1,r,q=.05): return [(x0,0),(x0,r-q),(x0+q*.3,r-q*.3),(x0+q,r),(x1-q,r),(x1-q*.3,r-q*.3),(x1,r-q),(x1,0)]
def marker(loc,ang,col,cap=True,rot=(0,0),tint=None,s=1):   # tip at the origin, body along +x
    e=empty(loc,(0,rot[1],ang)); e.scale=(s,s,s); c=tint or mat(col,.28,.6)
    if cap:
        lathe(ring(.0,1.9,.44,.09),c,parent=e); lathe(ring(.0,.16,.34,.08),c,parent=e)
        cl=box((.95,0,.47),(1.5,.17,.1),c,.045); cl.parent=e
        lathe(ring(1.86,5.4,.38,.04),white,parent=e)
    else:
        lathe([(0,0),(.015,.045),(.06,.075),(.16,.098),(.42,.105),(.42,0)],c,parent=e)
        lathe([(.38,0),(.38,.13),(.44,.16),(.72,.2),(.76,.2),(.78,.26),(1.15,.33),(1.2,.33),(1.2,0)],white,parent=e)
        lathe(ring(1.2,5.4,.38,.05),white,parent=e)
    lathe(ring(2.5,4.7,.386,.01),c,parent=e); lathe(ring(5.36,5.8,.4,.1),c,parent=e); return e
def pencil(loc,ang,col,L=6):
    e=empty(loc,(0,0,ang)); wood=mat('#e3b98a',.7,0,(30,.2)); lathe([(0,0),(.02,.03),(.26,.085)],mat('#2a2a2e',.35),parent=e); lathe([(.25,.083),(.86,.25)],wood,parent=e)
    lathe([(.8,.255),(L,.26)],mat(col,.25,.7),parent=e,seg=72,hexa=True); lathe(ring(L,L+.5,.265,.03),mat('#cfd2d6',.25,metal=1),parent=e); lathe(ring(L+.48,L+.95,.25,.09),mat('#f08a8a',.75),parent=e)
def sun(a,b,power,size,col=(1,.95,.86)):
    d=bpy.data.lights.new('a','AREA'); d.energy=power; d.size=size; d.color=col; o=bpy.data.objects.new('a',d); bpy.context.collection.objects.link(o); o.location=a; o.rotation_euler=(Vector(b)-Vector(a)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False
cam=bpy.data.cameras.new('c'); cam.sensor_width=36; co=bpy.data.objects.new('c',cam); bpy.context.collection.objects.link(co); S.camera=co
S.render.resolution_percentage=pct

if what=='desk':
    S.render.resolution_x,S.render.resolution_y=PW,PH; co.location=(0,0,H); cam.lens=36*H/28.8
    # the cutting mat, printed with its grid
    k=100; W,Hh=4000,2800; im=Image.new('RGB',(W,Hh),'#2a50c4'); d=ImageDraw.Draw(im); f=ImageFont.truetype(FONT,40)
    for i in range(0,W,20):
        if i%100: d.line([(i,0),(i,Hh)],fill='#2e55ca')
    for i in range(0,Hh,20):
        if i%100: d.line([(0,i),(W,i)],fill='#2e55ca')
    for i in range(0,W,100): d.line([(i,0),(i,Hh)],fill='#5379e4',width=5 if i%500==0 else 2)
    for i in range(0,Hh,100): d.line([(0,i),(W,i)],fill='#5379e4',width=5 if i%500==0 else 2)
    im.save(out+'/mat.png')
    m=mat('#2a50c4',.62,0,(9,.12)); n=m.node_tree; t=n.nodes.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(out+'/mat.png'); n.links.new(t.outputs[0],n.nodes['Principled BSDF'].inputs['Base Color'])
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,0,0)); o=bpy.context.object; o.scale=(40,28,1); o.data.materials.append(m)
    # the pad
    X,Y,PWu,PHu,zt=-1.6,-.35,16.6,16.6*900/1596,.62; top=Y+PHu/2; card=mat('#b98d5e',.85,0,(14,.3)); paper=mat('#f6f4ee',.8,0,(26,.05))
    box((X,Y+.42,.07),(PWu+.34,PHu+1.25,.14),card,.03)
    random.seed(4)
    for i in range(9): box((X+random.uniform(-.035,.035),Y+.42+random.uniform(-.03,.02),.17+i*.05),(PWu+.04,PHu+.9,.044),paper,.008,(0,0,random.uniform(-.0016,.0016)))
    box((X,Y+.42,zt-.02),(PWu,PHu+.86,.04),paper,.008)
    hole=mat('#3a3f52',.9); wire=mat('#d9dce2',.2,metal=1); cnt=36
    for i in range(cnt):
        x=X-PWu/2+.42+i*(PWu-.84)/(cnt-1); bpy.ops.mesh.primitive_cylinder_add(radius=.105,depth=.01,location=(x,top+.42,zt+.004)); bpy.context.object.data.materials.append(hole)
        for q in (-.05,.05):
            c=bpy.data.curves.new('w','CURVE'); c.dimensions='3D'; c.bevel_depth=.036; c.bevel_resolution=4; sp=c.splines.new('POLY'); N=24; sp.points.add(N)
            for j in range(N+1): a=math.pi*(1.12*j/N-.06); sp.points[j].co=(x+q,top+.42+.36-.36*math.cos(a),zt-.05+.42*math.sin(a),1)
            oo=bpy.data.objects.new('w',c); bpy.context.collection.objects.link(oo); c.materials.append(wire)
    # things on the desk
    marker((-12.9,5.2,.4),math.radians(-78),'#e5352b'); marker((-11.5,-.9,.4),math.radians(-97),'#ffb81f'); pencil((-6.2,-7.6,.24),math.radians(174),'#f2b01e',4)
    marker((7.9,7.3,.4),math.radians(14),'#1f9a50'); marker((8.6,4.6,.4),math.radians(-24),'#ff7fb5'); marker((8.2,-4.6,.4),math.radians(24),'#ff7a1f'); marker((8.4,-8.1,.4),math.radians(6),'#8440c8')
    pencil((7.6,1.0,.24),math.radians(-68),'#e5352b',4); marker((-2.6,8.35,.4),math.radians(-176),'#2fb4ea'); pencil((0.4,-7.75,.24),math.radians(-3),'#1f9a50',5.5)
    box((-12.3,7.6,.33),(1.7,1.0,.62),mat('#fafafa',.8,0,(10,.2)),.12,(0,0,.5)); box((-12.02,7.75,.34),(1.15,1.06,.68),mat('#2456d6',.45),.03,(0,0,.5))
    for x,y,a,c in [(12.3,-.4,.18,'#ffe169'),(12.45,-.25,.02,'#ffd94a')]: box((x,y,.03 if a>.1 else .07),(2.5,2.5,.03),mat(c,.8),.006,(0,0,a))
    def ball(loc,r,seed):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4,radius=r,location=loc); o=bpy.context.object
        for v in o.data.vertices:
            p=v.co/r; q=Vector((seed,seed*2,0)); h=0
            for s,a in ((1.6,.2),(3.4,.17),(7.5,.07)): h+=a*(1-2.6*abs(noise.noise(p*s+q)))
            v.co=p*r*(.8+h*.62)
        o.data.materials.append(paper)
        for p in o.data.polygons: p.use_smooth=False
    ball((-12.6,-7.6,1.0),1.1,3.1); ball((11.3,-6.0,.8),.8,5.2)
    sun((-19,17,21),(0,0,0),9800,3.4); sun((22,-6,26),(0,0,0),1500,14,(.8,.88,1))
    s=H/(H-zt)*100; json.dump({'w':PW,'h':PH,'x':PW/2+(X-PWu/2)*s,'y':PH/2-top*s,'pw':PWu*s,'ph':PHu*s,'hinge':PH/2-(top+.42)*s},open(out+'/desk.json','w'))
    S.render.filepath=out+'/desk.png'
else:
    # one sprite, seen from above, lit like the desk. The tip sits at a known place.
    S.render.resolution_x=S.render.resolution_y=640; S.render.film_transparent=True; cam.type='ORTHO'; cam.ortho_scale=6.4; co.location=(2.9,-2.9,30)
    if what in('pen','penmask'):
        tint=mat('#ffffff',.28,.6)
        marker((0,0,.1),math.radians(-48),'#fff',False,(0,math.radians(-34)),tint)
        if what=='penmask':
            S.view_settings.view_transform='Raw'; S.cycles.max_bounces=0; w.node_tree.nodes['Background'].inputs[1].default_value=0
            for q in bpy.data.materials:
                n=q.node_tree; n.nodes.clear(); e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(1,1,1,1) if q==tint else (0,0,0,1); o=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0],o.inputs[0])
    else:
        e=empty((.2,-.2,.2),(0,math.radians(-20),math.radians(-46))); a=box((1.3,0,0),(2.6,1.25,.75),mat('#fafafa',.8,0,(10,.2)),.16); a.parent=e; b=box((2.5,0,0),(2.5,1.31,.81),mat('#2456d6',.45),.03); b.parent=e
    if what!='penmask': sun((-19,17,21),(0,0,0),6400,5); sun((22,-6,26),(0,0,0),2200,14,(.8,.88,1))
    S.render.filepath=f'{out}/{what}.png'
bpy.ops.render.render(write_still=True)
