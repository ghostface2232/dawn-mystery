"""Interior joinery, marine fittings, upholstery and stamped sheet-metal details."""

# A closed section with rounded corners works for both gasket and pressed frame.
def surround(name,x,y,z,width,height,lip,depth,radius,tone):
    def loop(xp,w,h,r):
        points=[]
        for sy,sz,angle in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
            for i in range(5):
                a=math.radians(angle+i*22.5)
                points.append((xp,y+sy*(w/2-r)+r*math.cos(a),z+sz*(h/2-r)+r*math.sin(a)))
        return points
    rings=[loop(x+depth,width,height,radius),loop(x+.003,width,height,radius),
           loop(x,width-.006,height-.006,max(.002,radius-.003)),
           loop(x,width-2*lip,height-2*lip,max(.002,radius-lip)),
           loop(x+depth,width-2*lip,height-2*lip,max(.002,radius-lip))]
    create_shell(name,rings,tone)

def create_shell(name,rings,tone):
    count=len(rings[0])
    verts=[p for ring in rings for p in ring]
    faces=[]
    for r in range(len(rings)-1):
        for i in range(count):
            j=(i+1)%count
            faces.append((r*count+i,r*count+j,(r+1)*count+j,(r+1)*count+i))
    mesh=bpy.data.meshes.new(name);mesh.from_pydata(verts,[],faces);mesh.update()
    obj=bpy.data.objects.new(name,mesh);bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    return finish(name,tone)

def pictogram(name,origin,verts,tone):
    x,y,z=origin
    return poly(name,[(x,y+u,z+v) for u,v in verts],tone)

surround("Window pressed coaming",-.059,4.90,1.61,3.58,1.23,.046,.108,.105,.46)
surround("Window compression gasket",-.049,4.90,1.61,3.485,1.142,.030,.040,.075,.12)
box("Toughened window glass",(.012,4.90,1.61),(.009,3.43,1.09),.5,glass=True)
for y in [3.26,4.1,5.7,6.54]:
    for z in [1.03,2.19]:
        rod("Countersunk coaming screw",(-.060,y,z),(-.064,y,z),.006,.27,12)
for y in [-4.4,-2.58,2.75,7.62,9.98]:
    for x in [-.003,-2.078]:
        box("Bulkhead expansion joint",(x,y,1.25),(.009,.012,2.42),.36,.003)
for y in [-4.52,-.96,2.61,6.26,9.82]:
    box("Carpet butt seam",(-1.04,y,.001),(2.02,.007,.002),.27,.0006)
box("Cabin sill nosing",(.045,.46,.009),(.113,.91,.017),.51,.006)
for y in [-.004,.923]:
    box("Door stop return",(.082,y,1.056),(.042,.019,2.11),.39,.004)
    box("Compression seal",(.054,y,1.056),(.012,.012,2.11),.15,.005)
for y in [-.01,.932]:box("Jamb rebate",(.018,y,1.058),(.055,.014,2.112),.31,.003)
for y in [-3.32,.68,4.68,8.68]:
    box("Return air register",(-1.66,y,2.46),(.34,.44,.035),.52,.012)
    box("Airway",(-1.66,y,2.439),(.294,.396,.017),.12,.007)
    for i in range(9):
        blade=box("Vent pressed louvre",(-1.66,y-.169+i*.042,2.425),(.282,.027,.021),.41,.003)
        blade.rotation_euler.x=.42
for y in [-2.9,3.15,9.41]:
    cone("Detector base",(-1.34,y,2.444),.069,.085,.032,.68,20)
    cone("Smoke chamber",(-1.34,y,2.415),.050,.061,.035,.25,20)
    cone("Detector cover",(-1.34,y,2.392),.040,.061,.017,.76,20)
for x in [-1.75,-.27]:
    rod("Deckhead service conduit",(x,-5.89,2.405),(x,10.88,2.405),.016,.39,10)
    for y in range(-5,11,2):box("Conduit clip",(x,y+.09,2.42),(.042,.023,.046),.48,.005)

# Repeated cabin fronts along the return give the reverse view a destination.
for y in [-4.54,-2.72,8.22]:
    surround("Service door surround",-.038,y,1.055,.89,2.11,.039,.053,.027,.46)
    box("Utility door panel",(-.016,y,1.045),(.031,.804,2.025),.41,.009)
    box("Utility door plate",(-.039,y,1.70),(.017,.19,.078),.66,.008)
    for i in range(3):box("Stamped ventilation rib",(-.038,y,.27+i*.042),(.027,.45,.016),.28,.005)
    rod("Service lever",(-.077,y-.31,1.03),(-.077,y-.195,1.03),.015,.57,12)
for z in [.34,.41,1.76]:
    box("Aft hatch transverse bead",(-1.04,-5.914,z),(1.37,.044,.033),.38,.006)
box("Aft hatch panel",(-1.04,-5.945,1.08),(1.43,.054,2.16),.46,.037)
box("Aft hatch shadow glass",(-1.04,-5.908,1.52),(.49,.029,.34),.14,.042)

# Brushed threshold and transparent lounge leaves.
for x in [-1.34,-.64]:
    box("Tempered lounge glass",(x,11,1.16),(.624,.014,1.94),.5,glass=True)
    for sign in [-1,1]:
        box("Glazing bead",(x+sign*.316,10.952,1.15),(.017,.019,2.02),.37,.003)
    hx=x+(.257 if x<-1 else -.257)
    for z in [.91,1.17]:rod("Pull standoff",(hx,10.936,z),(hx,10.88,z),.015,.54)
    rod("Pull grip",(hx,10.875,.90),(hx,10.875,1.18),.018,.65,16)
box("Lounge sign housing",(-.99,10.926,2.315),(.47,.067,.153),.24,.014)
box("Exit pictogram lens",(-.99,10.884,2.315),(.416,.015,.112),.75,.006)
poly("Exit direction",[(-1.125,10.873,2.315),(-1.08,10.873,2.345),(-1.08,10.873,2.325),(-1.002,10.873,2.325),(-1.002,10.873,2.305),(-1.08,10.873,2.305),(-1.08,10.873,2.285)],.14)
for a,b in [((-.934,2.339),(-.951,2.316)),((-.951,2.316),(-.92,2.30)),((-.92,2.30),(-.908,2.282)),((-.95,2.315),(-.979,2.282)),((-.936,2.333),(-.904,2.319))]:
    rod("Exit running figure",(a[0],10.87,a[1]),(b[0],10.87,b[1]),.006,.17)
cone("Lounge pedestal foot",(-1.10,12.05,.08),.20,.145,.034,.27,24)
rod("Lounge pedestal",(-1.1,12.05,.085),(-1.1,12.05,.56),.028,.49,16)
cone("Cafe tabletop",(-1.10,12.05,.577),.236,.241,.03,.69,24)
for x in [-1.82,-.44]:
    cushion=box("Seat pad",(x,12.021,.505),(.51,.49,.106),.47,.042)
    back=box("Upholstered back pad",(x,12.213,.748),(.54,.108,.40),.45,.047)
    back.rotation_euler.x=-.13
spot("LIGHT_lounge",(-1.22,12.62,2.37),lightAnchor="lounge")
box("Lounge light well",(-1.22,12.62,2.44),(.75,.54,.066),.32,.021)
box("Lounge diffuser",(-1.22,12.62,2.397),(.69,.49,.031),.99,.012)

# Soft goods are shaped sections of cloth: a crowned centre, rounded piping
# and dropped side hems with a few broad folds along the length.
def bedding(name,x,y,z,length,width,height,tone,pillow=False):
    sections=[]
    for i in range(19):
        u=i/18
        end=math.sin(math.pi*u)**.48
        w=width*(.46+.04*end)
        fullness=(.36+.64*end) if pillow else (.88+.12*end)
        ring=[]
        for j in range(20):
            a=2*math.pi*j/20
            co,si=math.cos(a),math.sin(a)
            cross=math.copysign(abs(co)**.65,co)
            crown=math.copysign(abs(si)**.59,si)
            crease=.014*math.sin(13*u+2*cross)*math.sin(3*cross-7*u)*end
            ring.append((x+length*(u-.5),y+w*cross,z+crown*height*fullness+crease))
        sections.append(ring)
    sections.insert(0,[(sections[0][0][0]-.004,y,z)]*20)
    sections.append([(sections[-1][0][0]+.004,y,z)]*20)
    create_shell(name,sections,tone)
bedding("Mattress ticking",2.91,-.64,.626,1.85,1.27,.085,.67)
bedding("Tucked duvet",2.63,-.64,.732,1.31,1.31,.081,.72)
bedding("Folded wool runner",2.18,-.64,.784,.39,1.335,.068,.46)
bedding("Pillow slip",3.58,-.64,.775,.43,.81,.104,.82,True)
box("Berth headboard",(3.89,-.64,.686),(.12,1.38,.95),.39,.038)
box("Headboard inset",(3.814,-.64,.872),(.042,1.28,.45),.46,.027)
box("Cabin deckhead",(2,.50,2.51),(4,4,.085),.65,.008)
for y in [-1.443,2.44]:
    box("Cabin base moulding",(2,y,.062),(3.98,.041,.124),.36,.01)
for y in [1.48,2.02]:
    box("Wardrobe door",(3.34,y,1.12),(.061,.52,2.09),.54,.012)
    rod("Wardrobe pull",(3.29,y-.17,1.06),(3.29,y-.17,1.24),.011,.35,14)
wall("Wardrobe carcass",3.68,1.75,1.12,.60,1.13,2.18,.49)
box("Bathroom door lining",(.78,2.434,1.055),(.84,.067,2.11),.33,.018)
box("Bathroom door",(.78,2.387,1.04),(.756,.043,2.013),.56,.013)
for i in range(6):box("Washroom vent blade",(.78,2.351,.24+i*.028),(.44,.030,.016),.34,.004)
rod("Washroom lever",(1.07,2.341,1.04),(.96,2.341,1.04),.013,.56)
wall("Writing desk",.82,-1.18,.753,.99,.55,.064,.62)
for x in [.39,1.25]:
    box("Desk trestle",(x,-1.18,.378),(.056,.44,.68),.36,.011)
box("Chair pad",(.83,-.63,.425),(.42,.41,.088),.43,.035)
box("Chair bentwood back",(.83,-.419,.70),(.405,.055,.34),.48,.038)
for x in [.68,.98]:
    for y in [-.78,-.47]:
        rod("Chair tapered leg",(x+(.024 if x>.8 else -.024),y,.015),(x,y,.40),.017,.35)
    rod("Chair upright",(x,-.47,.41),(x,-.42,.73),.013,.46)
box("Desk blotter",(.83,-1.16,.79),(.64,.305,.008),.36,.004)
for i in range(3):
    sheet=box("Log sheet",(.84+i*.009,-1.145,.797+i*.001),(.196,.146,.0012),.75)
    sheet.rotation_euler.z=.074*i
# Pleated privacy curtains on a recessed window behind the writing desk.
box("Cabin window lining",(.82,-1.443,1.55),(1.32,.075,.77),.26,.065)
box("Cabin night pane",(.82,-1.394,1.55),(1.20,.025,.66),.09,.035)
rod("Curtain rod",(.11,-1.34,2.045),(1.53,-1.34,2.045),.014,.53,16)
for x in [.15,1.18]:
    rings=[]
    for z,spread in [(1.035,1.07),(1.25,.99),(1.61,.91),(2.018,1)]:
        rings.append([(x+spread*i*.014,-1.31+.046*math.cos(i*math.pi/3),z+.012*math.sin(i*.83)) for i in range(22)])
    create_shell("Pleated curtain",rings,.57)
spot("LIGHT_bedside",(1.57,.79,1.34),lightAnchor="bedside")
spot("LIGHT_cabin",(2.06,-.06,2.37),lightAnchor="cabin")
cone("Cabin ceiling bezel",(2.06,-.06,2.436),.136,.149,.036,.36,24)
cone("Cabin ceiling opal",(2.06,-.06,2.411),.117,.126,.021,.99,24)

# Throat and pipe behind the recessed panel; perforated edge masks hide the
# diffuser fasteners at the normal viewing angle.
for y in range(-6,12,2):
    px=-.79 if y==0 else -.43
    py=y+(.32 if y==0 else .68)
    for s in [-1,1]:
        box("Light trim lip",(px+s*.177,py,2.456),(.018,.508,.017),.49,.003)
        box("Light trim lip",(px,py+s*.249,2.456),(.36,.014,.017),.49,.003)
    for x in [-1.65,-.98]:
        box("Suspended ceiling joint",(x,y+1.0,2.476),(.009,1.86,.009),.27,.002)
for y in [-3.73,1.82,7.54]:
    cone("Sprinkler escutcheon",(-.91,y,2.458),.037,.047,.022,.67,24)
    rod("Sprinkler valve",(-.91,y,2.414),(-.91,y,2.451),.012,.50,14)
    cone("Sprinkler deflector",(-.91,y,2.407),.031,.027,.008,.52,16)
for x in [-1.34,-.64]:
    box("Overhead closer",(x+.135,10.919,2.045),(.19,.062,.066),.43,.010)
    rod("Closer arm",(x+.105,10.898,2.088),(x-.055,10.803,2.12),.009,.51)
    rod("Closer link",(x-.055,10.803,2.12),(x-.165,10.949,2.143),.008,.53)
for y in [-.006,.922]:
    box("Frame seal shadow",(.043,y,1.045),(.012,.008,2.045),.11,.002)
box("Latch strike",(.031,-.008,1.49),(.075,.010,.141),.56,.003)
box("Strike recess",(.027,-.0005,1.488),(.040,.005,.038),.11,.002)
leaf("Inner kick plate",(.003,-.46,.129),(.006,.87,.201),.40,.003)
leaf("Inner rose",(.008,-.837,1.468),(.016,.062,.062),.53,.012)
leaf("Inner return lever",(.057,-.78,1.468),(.027,.143,.032),.54,.009)
for z in [.47,1.55,2.035]:
    box("Jamb hinge leaf",(-.052,.935,z),(.009,.042,.13),.43,.003)
box("Ferry print glazing",(-.078,2,1.73),(.002,.707,.466),.5,glass=True)
# Luggage stand with crossed folding tubes and woven support straps.
for y in [1.79,2.18]:
    rod("Rack folding stay",(2.08,y,.038),(2.58,y,.465),.015,.51)
    rod("Rack folding stay",(2.58,y,.038),(2.08,y,.465),.015,.51)
for x in [2.08,2.58]:
    rod("Rack rail",(x,1.73,.465),(x,2.24,.465),.017,.55)
for y in [1.80,1.92,2.04,2.16]:
    box("Webbing strap",(2.33,y,.469),(.49,.047,.013),.24,.004)
box("Reading sconce back",(3.922,-.04,1.47),(.046,.136,.205),.40,.012)
rod("Reading sconce neck",(3.90,-.04,1.48),(3.79,-.04,1.54),.016,.48)
shade=cone("Reading sconce hood",(3.755,-.04,1.515),.059,.043,.109,.53,20)
shade.rotation_euler.y=.48
cone("Reading light lens",(3.729,-.04,1.469),.049,.052,.012,.99,20)
spot("LIGHT_reading",(3.72,-.04,1.45),lightAnchor="reading")
# A silhouetted quay gantry and quay lamps establish scale across the water.
for x,y in [(31,-17),(32,18),(16,62)]:
    for offset in [-1.3,1.3]:
        rod("Quay gantry upright",(x,y+offset,-.88),(x,y+offset,2.18),.060,.12,8)
    rod("Quay crane jib",(x,y-1.5,2.22),(x-.5,y+3.7,3.1),.067,.14,8)
    rod("Suspension cable",(x,y-1.34,3.22),(x-.5,y+3.7,3.10),.013,.13,6)
    rod("Hoist line",(x-.5,y+3.58,2.99),(x-.5,y+3.58,1.08),.009,.12,6)
for i in range(24):
    y=-42+i*4.3
    rod("Quayside lamp pole",(29,y,-.89),(29,y,1.55),.035,.19,8)
    box("Quayside light",(28.93,y,1.556),(.19,.115,.067),.99,.009)

shade_rings=[]
for r,z in [(.086,1.57),(.092,1.567),(.156,1.327),(.155,1.323),(.150,1.326),(.084,1.567)]:
    shade_rings.append([(1.58+r*math.cos(i*math.pi/16),.91+r*math.sin(i*math.pi/16),z) for i in range(32)])
create_shell("Linen shade",shade_rings,.77)["backlit"]=True
for i in range(3):
    a=i*2*math.pi/3
    rod("Shade spider",(1.58,.91,1.393),(1.58+.084*math.cos(a),.91+.084*math.sin(a),1.56),.0028,.35)
cone("Lamp socket",(1.58,.91,1.376),.027,.023,.059,.42,20)
cone("Reading bulb",(1.58,.91,1.421),.023,.033,.040,.99,20)

spot("LIGHT_lounge_wall",(-1.0,13.6,2.32),lightAnchor="wash")
box("Lounge wall wash cornice",(-1.02,13.61,2.39),(1.71,.15,.115),.45,.016)
box("Wall wash diffuser",(-1.02,13.686,2.36),(1.55,.021,.034),.99,.005)

# A low island forms the horizon, with two moored coastal passenger vessels
# on different bearings. Port lights extend in short broken paths on the swell.
for shore_x,from_y,to_y in [(36,-97,96),(18,43,151)]:
    ridge=[]
    for i in range(53):
        y=from_y+(to_y-from_y)*i/52
        z=-.6+.54*math.sin(i*.28)+.24*math.cos(i*.7)+.14*math.sin(i*1.31)
        ridge.append((shore_x,y,z))
    poly("Offshore ridge",ridge+[(shore_x,to_y,-2.4),(shore_x,from_y,-2.4)],.115)
for x,y,size in [(23,19,1),(7.30,77,.85)]:
    def quay_detail(name,offset,dimensions,t):
        return box(name,tuple(a+size*b for a,b in zip((x,y,-1.18),offset)),
                   tuple(size*d for d in dimensions),t)
    quay_detail("Coaster hull",(0,0,.43),(2.45,10.6,.79),.18)
    quay_detail("Coaster promenade",(.11,.27,1.086),(1.89,8.1,.58),.28)
    quay_detail("Coaster wheelhouse",(.25,-1.4,1.572),(1.47,3.75,.39),.28)
    quay_detail("Coaster funnel",(.14,1.47,1.66),(.67,.75,.82),.19)
    for k in range(15):
        quay_detail("Coaster cabin light",(-.848,-3.46+k*.50,1.12),(.037,.265,.113),.99 if k%5!=2 else .30)
    for k in range(6):
        quay_detail("Bridge glazing",(-.5,-2.72+k*.47,1.59),(.043,.32,.13),.99)
for x in [-1.72,-.45]:
    box("Lounge headrest",(x,12.216,.941),(.43,.104,.096),.48,.035)
