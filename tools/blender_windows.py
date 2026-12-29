"""Residential windows in module space. Front wall at Y=0, outside at -Y."""
from math import sin, cos, pi

def plane(b, material, x, z, w, h, depth=0):
    b.panel(material,[(x-w*.5,depth,z-h*.5),(x+w*.5,depth,z-h*.5),
                      (x+w*.5,depth,z+h*.5),(x-w*.5,depth,z+h*.5)])

def window(b, wall, style):
    arch=style=='arc'
    wood=style=='timber'
    broad=style in ('wide','shade','school')
    width=2.58 if broad else 1.73 if arch else 1.95
    low=.78 if broad else .93
    high=2.14 if arch else 2.48
    depth=.235
    half=width*.5
    # Cut the opening all the way through the stone. Four reveals and
    # a drip edge catch oblique sunlight rather than occluding a decal.
    for side in (-1,1):
        mid=side*(1.7+half)*.5
        plane(b,wall,mid,1.6,1.7-half,3.2)
        x=side*half
        b.box('shade' if not arch else 'travertine',x+side*.03,.12,low+(high-low)/2,.063,.235,high-low)
    plane(b,wall,0,low*.5,width,low)
    if arch:
        a=[(-half*cos(i*pi/16),high+.68*sin(i*pi/16)) for i in range(17)]
        b.extrude(wall,a+[(half,3.2),(-half,3.2)],0,depth)
        b.panel('smoke',[(x,.236,z) for x,z in a[::-1]])
        for i in range(12):
            def p(k,r):
                t=k*pi/12
                return (-(half+r)*cos(t),high+(.68+r)*sin(t))
            b.extrude('coping' if i%3 else 'travertine',
                      [p(i+.01,0),p(i+.992,0),p(i+.992,.142),p(i+.01,.142)],-.081,.001)
        for i in range(1,6):
            t=i*pi/6
            b.rod('bronze',(0,.205,high),(half*cos(t),.205,high+.676*sin(t)),.017,5)
        for s in [-1,1]:
            b.box('coping',s*(half+.068),.014,(high+low)/2,.137,.172,high-low)
            b.box('sill',s*(half+.068),-.011,high,.23,.199,.095)
    else:
        plane(b,wall,0,(high+3.2)*.5,width,3.2-high)
        b.box('soffit',0,.115,high+.025,width,.233,.053)
    frame='bronze' if arch or wood else 'graphite'
    b.box('sill',0,.038,low-.039,width+.27,.426,.087)
    b.box('shade',0,-.03,low-.098,width+.11,.083,.031)
    n=4 if broad else 2
    H=high-low
    plane(b,'shadow',0,low+H/2,width,H,.245)
    for i in range(n):
        x=width*((i+.5)/n-.5)
        plane(b,'glass' if i%2 else 'smoke',x,(low+high)/2,width/n-.056,H-.084,depth-.007*(i%2))
    for i in range(n+1):
        b.box(frame,width*(i/n-.5),.196,(low+high)/2,.065,.087,H)
    for z in [high-.022,low+.024]:
        b.box(frame,0,.199,z,width,.089,.052)
    if broad or arch:
        b.box(frame,0,.193,high-.34,width,.098,.041)
    if style in ('shade','school','blind'):
        b.box('cement',0,-.016,high+.095,width+.22,.262,.19)
        for s in [-1,1]:
            b.box('ivory',s*half,.063,(high+low)/2,.044,.088,H)
        count=8 if style=='shade' else 4 if style=='school' else 19
        b.box('shade',0,.089,high-count*.032,width,.03,.064*count)
        for i in range(count):
            b.box('ivory',0,.051,high-.032-i*.064,width-.035,.06,.055,tilt=-.14)
    if wood:
        for s in [-1,1]:
            x=s*1.27
            b.box('walnut',x,-.043,1.68,.49,.08,1.66)
            for i in range(13):
                b.box('timber',x,-.091,.968+.118*i,.408,.057,.086,tilt=-.27)
            for z in [1.06,2.28]:
                b.box('iron',x,-.139,z,.43,.03,.044)
        b.box('timber',0,-.102,2.59,width+.67,.29,.129)
    if style=='grille':
        for z in (low+.13,high-.1):
            b.box('iron',0,-.036,z,width+.12,.063,.042)
        for i in range(-5,6):
            b.box('iron',i*.169,-.028,(low+high)*.5,.019,.026,H-.14)
    if style in ('wide','school'):
        b.box('cement',0,-.145,high+.106,width+.37,.39,.117)
        b.box('coping',0,-.323,high+.105,width+.38,.054,.127)

def build(make):
    for name,wall,style in [
        ('Casement','stone','plain'),('Sunblind','stone','blind'),('Venetian','plaster','shade'),
        ('Panorama','travertine','wide'),('Fanlight','ashlar','arc'),('Shutters','plaster','timber'),
        ('Grille','stone','grille'),('School','plaster','school')]:
        window(make(name),wall,style)
    for name,mat in [('Pier','stone'),('Render','plaster'),('Base','cement')]:
        b=make(name)
        plane(b,mat,0,1.6,3.4,3.2)
    # Keep distant geometry readable at a few pixels across.
    for name,mat in [('FarStone','stone'),('FarStucco','plaster'),('FarDoor','stone')]:
        b=make(name)
        plane(b,mat,0,1.6,3.4,3.2)
        entry=name=='FarDoor'
        plane(b,'shade',0,1.28 if entry else 1.69,1.7 if entry else 2.14,2.56 if entry else 1.70,-.018)
        plane(b,'walnut' if entry else 'smoke',0,1.24 if entry else 1.68,1.53 if entry else 1.96,2.48 if entry else 1.51,-.035)
        if not entry:
            plane(b,'coping',0,.89,2.17,.084,-.056)
            plane(b,'graphite',0,1.67,.064,1.55,-.052)
