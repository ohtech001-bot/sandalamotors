"""Fixed residential roof services for the editable Sandala survey meshes."""
from math import sin, cos, pi


def roof(house, shell):
    ring = house['ring']
    area = abs(sum(ring[i-1][0]*b-ring[i-1][1]*a
                   for i, (a, b) in enumerate(ring)))*.5
    if area <= 65:
        return
    # Use the same footprint mean and facade axis as habitatIndex/architecture.
    x = sum(p[0] for p in ring)/len(ring)
    z = sum(p[1] for p in ring)/len(ring)
    side = house['sides'][house['front']]
    dx, dz = side['dx'], side['dz']
    level = house['base']+house['h']-.03

    def point(u, v, h):
        return x+dx*u+dz*v, -z-dz*u+dx*v, level+h

    def clear(u, radius):
        # Check the full bounding disc, not only corners. A concave roof
        # can have a notch cutting right through a rectangular appliance.
        a, b = x+dx*u, z+dz*u
        inside = False
        for j, (p, q) in enumerate(ring):
            r, s = ring[j-1]
            if (q > b) != (s > b) and a < p+(r-p)*(b-q)/(s-q):
                inside = not inside
            vx, vy = r-p, s-q
            t = ((a-p)*vx+(b-q)*vy)/(vx*vx+vy*vy or 1)
            t = min(1, max(0, t))
            if (p+vx*t-a)**2+(q+vy*t-b)**2 < radius*radius:
                return False
        return inside

    if not clear(0, .76):
        return

    def box(mat, u, v, h, width, depth, height, tilt=0):
        def end(y):
            return [point(u+i*width*.5, v+y*cos(tilt)-k*height*.5*sin(tilt),
                          h+y*sin(tilt)+k*height*.5*cos(tilt))
                    for i, k in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        shell.tube(mat, end(-depth*.5), end(depth*.5))

    shell.rod('graphite', point(0, 0, 0), point(0, 0, 1.25), .575, 12)
    shell.rod('iron', point(0, 0, 1.24), point(0, 0, 1.35), .418, 10)
    for height in (.25, .54, .84):
        for i in range(12):
            shell.panel('iron', [point(.593*cos(j*pi/6), .593*sin(j*pi/6), height+d)
                                 for j, d in ((i, 0), (i+1, 0), (i+1, .048), (i, .048))])

    if clear(1.51, 1.48):
        box('ivory', 1.51, 0, .566, 1.245, 1.94, .14, .51)
        box('smoke', 1.51, -.045, .652, 1.139, 1.845, .058, .51)
        shell.rod('stone', point(.785, .82, 1.37), point(2.235, .82, 1.37), .29, 12)
        for s in (-1, 1):
            box('iron', 1.51+s*.485, .75, .57, .06, .06, 1.14)
            box('iron', 1.51+s*.485, -.77, .083, .06, .1, .166)

    variant = house['variant']
    if area > 130 and not house['publicHall'] and variant >= 2 and clear(-2.63, 2.12):
        box('plaster', -2.63, 0, .905, 2.67, 2.48, 1.81)
        box('coping', -2.63, 0, 1.855, 2.87, 2.75, .13)
        box('walnut', -2.63, 1.26, .86, .89, .059, 1.72)
        if variant == 4:
            for s in (-1, 1):
                box('clay', -2.63, -.75*s, 2.183, 3.01, 1.66, .116, s*.391)
