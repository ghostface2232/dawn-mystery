"""Generate deck three in metre units: X into the cabin, Y toward the lounge."""
import bpy
import bmesh
import math
import random
from pathlib import Path
from mathutils import Vector

bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
rng = random.Random(301)
root = Path(__file__).resolve().parents[2]
materials = {}
def finish(name, tone, obj=None, **extras):
    o = obj if obj is not None else bpy.context.object
    o.name = name
    if tone not in materials:
        mat = bpy.data.materials.new("Ink %03d" % round(tone*100))
        mat.diffuse_color = (.8,.8,.8,1)
        materials[tone] = mat
    o.data.materials.append(materials[tone])
    col = o.data.color_attributes.new(name="Tone", type="FLOAT_COLOR", domain="POINT")
    for v in col.data: v.color = (tone,tone,tone,1)
    for k,v in extras.items(): o[k]=v
    return o
def box(name, loc, size, tone, bevel=0, **extras):
    bm=bmesh.new()
    bmesh.ops.create_cube(bm,size=1)
    bmesh.ops.scale(bm,vec=size,verts=bm.verts[:])
    radius=bevel or (0 if extras.get("volume") else min(.006,min(size)*.12))
    if radius:
        rim=bmesh.ops.bevel(bm,geom=bm.edges[:],offset=radius,segments=3,profile=.5,affect="EDGES",clamp_overlap=True)
        for face in rim["faces"]: face.smooth=True
    return from_bmesh(bm,name,loc,tone,extras)

def from_bmesh(bm,name,loc,tone,extras):
    mesh=bpy.data.meshes.new(name)
    bm.normal_update();bm.to_mesh(mesh);bm.free()
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj);obj.location=loc
    return finish(name,tone,obj,**extras)

def cone(name,loc,r1,r2,height,tone,verts=12,**extras):
    bm=bmesh.new()
    bmesh.ops.create_cone(bm,cap_ends=True,segments=verts,radius1=r1,radius2=r2,depth=height)
    for face in bm.faces:face.smooth=len(face.verts)==4
    return from_bmesh(bm,name,loc,tone,extras)
def rod(name,start,end,r,tone,verts=10):
    a,b=Vector(start),Vector(end)
    o=cone(name,(a+b)/2,r,r,(a-b).length,tone,verts)
    o.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return o
def poly(name,points,tone):
    mesh=bpy.data.meshes.new(name); mesh.from_pydata(points,[],[list(range(len(points)))])
    o=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active=o
    return finish(name,tone)
def wall(name,x,y,z,w,l,h,t):
    return box(name,(x,y,z),(w,l,h),t,collision=True)
def spot(name,loc,**extras):
    o=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(o); o.location=loc
    for k,v in extras.items(): o[k]=v
    return o

wall("Carpet",-1,3,-.06,2.2,18,.12,.302)
wall("Port bulkhead",-2.13,3,1.25,.1,18,2.5,.67)
wall("Aft return",-1,-6,1.25,2.2,.1,2.5,.47)
box("Structural overhead",(-1,3,2.59),(2.2,18,.08),.45)
for y in range(-6,12,2):
    px=-.79 if y==0 else -.43
    py=y+(.32 if y==0 else .68)
    box("Transverse deckhead rib",(-1,y,2.44),(2.2,.10,.074),.39,.012)
    # Four tiles leave the fixture opening clear up to its metal backpan.
    for x0,x1,y0,y1 in [(-2.1,px-.18,y,y+2),(px+.18,.1,y,y+2),
                           (px-.18,px+.18,y,py-.26),(px-.18,px+.18,py+.26,y+2)]:
        box("Suspended deckhead tile",((x0+x1)/2,(y0+y1)/2,2.49),(x1-x0-.003,y1-y0-.003,.064),.48,.003)
    box("Light backpan",(px,py,2.536),(.36,.52,.034),.56,.006)
    box("Opal diffuser",(px,py,2.492),(.303,.47,.015),.99,.006)
    for sign in [-1,1]:
        box("Luminaire reveal",(px+sign*.166,py,2.487),(.024,.509,.060),.47,.003)
        box("Luminaire reveal",(px,py+sign*.249,2.487),(.337,.020,.060),.47,.003)
    spot("LIGHT_panel",(px,py,2.45),lightAnchor="panel")
for a,b in [(-6,0),(.92,3.15),(6.65,12)]:
    wall("Starboard bulkhead",.08,(a+b)/2,1.24,.16,b-a,2.48,.81)
wall("Cabin lintel",.08,.46,2.29,.16,.92,.38,.69)
wall("Window sill bulkhead",.08,4.9,.52,.16,3.5,1.04,.71)
wall("Window lintel",.08,4.9,2.33,.16,3.5,.3,.64)
for x in [-2.06,-.024]:
    for a,b in ([(-6,12)] if x<-1 else [(-6,-.07),(1,12)]):
        box("Skirting",(x,(a+b)/2,.056),(.035,b-a,.112),.22)
        rx=x+(.099 if x<-1 else -.099)
        box("Handrail",(rx,(a+b)/2,1.06),(.074,b-a,.067),.27,.012)
        for i in range(math.ceil(a),math.ceil(b)):
            side=1 if x<-1 else -1
            y=i+.15
            rod("Rail backplate",(x-.009*side,y,.982),(x+.014*side,y,.982),.044,.38,16)
            rod("Cast rail bracket",(x,y,.981),(rx,y,1.028),.019,.45)
            box("Saddle shoe",(rx,y,1.028),(.055,.088,.016),.44,.006)
for y in [3.14,6.66]:
    box("Window reveal",(.04,y,1.61),(.112,.065,1.18),.24,.012)
for z in [1.05,2.18]:
    box("Window surround",(.04,4.9,z),(.112,3.57,.075),.24,.012)
# Displaced swells break the horizon reflections into short strokes.
verts=[];faces=[]
for ix in range(61):
    x=4.24+ix*.66
    for iy in range(481):
        y=-108+iy*.52
        z=-1.27+.12*math.sin(.49*x+.73*y)+.056*math.cos(1.52*x-.86*y)+.018*math.sin(3.7*x+.8*y)
        verts.append((x,y,z))
        if ix and iy:
            i=ix*481+iy
            faces.append((i-482,i-1,i,i-481))
mesh=bpy.data.meshes.new("Night sea");mesh.from_pydata(verts,[],faces);mesh.update()
sea=bpy.data.objects.new("Night sea",mesh);bpy.context.collection.objects.link(sea)
for f in mesh.polygons:f.use_smooth=True
finish("Night sea",.115,sea)
# Deep return at the jamb and grazing shadow on the outboard panelling.
box("Jamb return",(-.025,-.110,1.24),(.06,.016,2.48),.35,.005)
# Ferry lithograph assembled from cut shapes on a charcoal ground.
box("Framed ferry print",(-.026,2,1.73),(.05,.77,.53),.20,.012)
box("Mount",(-.054,2,1.73),(.007,.731,.495),.78)
box("Print field",(-.060,2,1.73),(.004,.686,.445),.41)
def print_shape(name,uv,t):
    poly(name,[(-.065,2+u,1.73+v) for u,v in uv],t)
print_shape("Ferry hull",[(-.28,-.033),(.27,-.029),(.214,-.094),(-.203,-.094)],.84)
for y,z,l,h in [(0,.002,.36,.051),(.04,.043,.25,.029),(.07,.075,.052,.063)]:
    box("Ferry superstructure",(-.068,2+y,1.73+z),(.004,l,h),.82)
for i in range(11): box("Ferry porthole",(-.072,1.85+i*.028,1.735),(.003,.013,.015),.25)
for i in range(8):
    u=-.32+i*.08
    print_shape("Wave",[(u,-.15),(u+.035,-.135),(u+.08,-.15),(u+.035,-.144)],.79)

# Shoreline beyond the glazing; the high viewing obliquity exposes the sea beyond the bay.
for shore_x,lo,hi in [(7.9,68,111),(16,35,131),(34,-85,90)]:
    y=lo
    while y<hi:
        span=rng.uniform(1.0,4.8)
        top=rng.uniform(.24,1.22)
        box("Harbour shed",(shore_x,y,-.90+top/2),(1.7,span,top),.16)
        for j in range(rng.randrange(1,4)):
            box("Harbour lamp",(shore_x-.87,y+rng.uniform(-.38,.38)*span,top-.99),
                (.035,rng.uniform(.07,.18),rng.uniform(.04,.09)),.99)
        for j in range(3):
            box("Broken reflection",(shore_x-rng.uniform(1.3,3.1),y+rng.uniform(-.5,.5),-1.144),
                (rng.uniform(.17,.64),rng.uniform(.08,.20),.007),rng.choice([.50,.79,.98]))
        y+=span+.45
# Lounge partition and furniture
for x in [-2.04,-1.69,-.99,-.29,-.01]:
    box("Glazed door stile",(x,11,1.14),(.075,.095,2.24),.24,.006)
for x in [-1.34,-.64]:
    for z,h in [(.14,.24),(.84,.035),(2.17,.072)]:
        box("Door rail",(x,11,z),(.68,.08,h),.36,.007)
    box("Lounge pull",(x+(.27 if x<-1 else -.27),10.935,1.01),(.048,.065,.29),.68,.008)
wall("Lounge threshold",-1,11,.024,2.2,.55,.048,.45)
wall("Lounge floor",-1,13,-.045,4.7,4,.1,.54)
wall("Lounge aft wall",-1,15,1.3,2.18,.1,2.6,.69)
for x in [-1.79,-.66]:
    box("Observation window",(x,14.925,1.57),(.94,.032,.81),.23,.027)
    box("Moonlit water",(x,14.898,1.45),(.89,.018,.48),.45)
    box("Distant horizon",(x,14.884,1.69),(.88,.015,.012),.69)
box("Lounge ceiling",(-1,13,2.49),(4.7,4,.1),.58)
for x in [-1.82,-.44]:
    box("Chair seat",(x,12.05,.38),(.66,.67,.22),.35,.068)
    box("Chair back",(x,12.33,.67),(.68,.19,.64),.42,.071)
    for dx in [-.3,.3]:
        box("Chair arm",(x+dx,12.02,.54),(.11,.64,.25),.40,.041)
        for dy in [-.22,.22]: rod("Chair leg",(x+dx,12.3+dy,.09),(x+dx,12.3+dy,.33),.023,.22)

for x in [-2.12,.09]:
    wall("Lounge side wall",x,13,1.24,.1,4,2.48,.57)
wall("Glass partition collider",-1,11,1.12,2.07,.035,2.24,.1)["volume"]=True
# Jamb and inward-swinging assembly. Child locations below are in hinge space.
for y in [-.047,.967]: box("Pressed steel jamb",(.054 if y<0 else -.014,y,1.08),(.116,.090,2.16),.37 if y>0 else .71,.009)
box("Frame head",(-.014,.46,2.13),(.116,1.1,.081),.48,.008)
hinge=spot("HINGE_301",(0,.92,0),interactable="cabin301")
def leaf(name,loc,size,t,bev=0,**extras):
    o=box(name,loc,size,t,bev,**extras); o.parent=hinge; return o
leaf("Door slab",(-.021,-.46,1.049),(.042,.92,2.098),.262,.005,collision=True)
for z in [.47,1.55,2.035]:
    leaf("Hinge strap",(-.046,-.035,z),(.009,.067,.115),.47,.003)
    for dz,h in [(-.046,.043),(0,.044),(.046,.043)]:
        o=cone("Hinge barrel",(-.053,-.010,z+dz),.015,.015,h,.58,16);o.parent=hinge
    for dz in [-.036,.036]:
        leaf("Hinge fixing",(-.052,-.051,z+dz),(.006,.009,.009),.28,.002)
plate=leaf("Enamel number plate",(-.076,-.571,1.817),(.032,.291,.113),.64,.016)
bpy.ops.object.text_add(location=(-.094,-.571,1.817))
o=bpy.context.object; o.data.body="301"; o.data.align_x='CENTER'; o.data.align_y='CENTER'
font=Path("C:/Windows/Fonts/ariblk.ttf")
if font.exists(): o.data.font=bpy.data.fonts.load(str(font))
o.data.size=.081; o.data.extrude=.0008
o.rotation_euler=(math.pi/2,0,-math.pi/2)
bpy.ops.object.convert(target='MESH'); text=finish("Raised numerals",.095);text.parent=hinge
mount=spot("Number plate mount",plate.location);mount.parent=hinge
for part in (text,plate):
    part.location-=mount.location
    part.parent=mount
mount.rotation_euler.z=.15
leaf("Escutcheon gasket",(-.047,-.837,1.50),(.010,.102,.257),.16,.004)
leaf("Machined reader escutcheon",(-.060,-.837,1.50),(.027,.098,.249),.51,.009)
leaf("Reader glass insert",(-.077,-.837,1.542),(.011,.078,.144),.14,.006)
leaf("Status aperture",(-.083,-.837,1.592),(.002,.040,.013),.11,.001)
leaf("Closer warning diode",(-.085,-.837,1.592),(.003,.033,.006),.98,.0015,clue="crimson")
def door_rod(name,a,b,r,t):
    part=rod(name,a,b,r,t,20);part.parent=hinge
door_rod("Spindle rose",(-.074,-.837,1.468),(-.089,-.837,1.468),.024,.48)
door_rod("Spindle collar",(-.089,-.837,1.468),(-.116,-.837,1.468),.018,.44)
# Forged return: one sweeping, tapered section from the spindle to the flattened grip.
rings=[]
for x,y,angle,width,thickness in [(-.101,-.837,0,.034,.029),(-.116,-.837,.07,.036,.032),
        (-.127,-.833,.52,.036,.032),(-.133,-.821,1.25,.031,.029),
        (-.135,-.804,1.57,.029,.029),(-.137,-.704,1.55,.021,.025),(-.136,-.697,1.55,.017,.019)]:
    cross=[]
    for k in range(16):
        a=k*2*math.pi/16
        w=width*.5*math.copysign(abs(math.cos(a))**.52,math.cos(a))
        h=thickness*.5*math.copysign(abs(math.sin(a))**.54,math.sin(a))
        cross.append((x+w*math.sin(angle),y+w*math.cos(angle),1.468+h))
    rings.append(cross)
verts=[v for row in rings for v in row]
faces=[tuple(reversed(range(16)))]
for j in range(len(rings)-1):
    for k in range(16):
        a=j*16+k;b=j*16+(k+1)%16
        faces.append((a,b,b+16,a+16))
faces.append(tuple(range(len(verts)-16,len(verts))))
mesh=bpy.data.meshes.new("Forged lever");mesh.from_pydata(verts,[],faces);mesh.update()
obj=bpy.data.objects.new("Forged lever",mesh);bpy.context.collection.objects.link(obj)
finish("Forged lever",.67,obj).parent=hinge
for z in [1.394,1.611]:
    door_rod("Escutcheon screw",(-.073,-.837,z),(-.075,-.837,z),.004,.24)
leaf("Latch edge faceplate",(-.021,-.919,1.48),(.030,.003,.156),.55,.001)
leaf("Latch tongue",(-.021,-.922,1.49),(.014,.004,.020),.38,.001)
wall("Cabin floor",2,.5,-.05,4,4,.1,.43)
for y in [-1.5,2.5]: wall("Cabin partition",2,y,1.24,4,.1,2.48,.62)
wall("Cabin lining",4,.5,1.24,.1,4,2.48,.67)
wall("Bedside cabinet",1.6,1.02,.39,.66,1.15,.78,.43)
box("Cabinet cap",(1.6,1.02,.804),(.72,1.19,.05),.65,.012)
for z in [.33,.61]:
    box("Drawer front",(1.262,1.02,z),(.019,1.06,.23),.51,.008)
    box("Drawer pull",(1.242,1.02,z+.04),(.034,.16,.021),.23,.004)
cone("Lamp foot",(1.58,.91,.85),.13,.10,.035,.26)
rod("Lamp stem",(1.58,.91,.86),(1.58,.91,1.36),.023,.41)

wall("Berth",2.93,-.64,.31,1.8,1.25,.59,.46)

box("SPOT_body",(2.02,1.02,.09),(.13,.56,.16),.1,spot="body",volume=True)
spot("SPOT_gap",(-.11,-.065,1.21),spot="gap")

spot("SPOT_actor_leeJun",(-1.05,-3.65,0),spot="actor.leeJun")
exec(compile((root/"tools/blender/outfitting.py").read_text(), "outfitting.py", "exec"))
out=root/"public/assets/deck3.glb"
bpy.ops.export_scene.gltf(filepath=str(out),export_format="GLB",export_extras=True,
    export_vertex_color="ACTIVE",export_all_vertex_colors=True,export_materials="EXPORT")

