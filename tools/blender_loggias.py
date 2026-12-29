"""Residential verandas. Metres, right-handed, looking in along positive Y."""

from math import cos, pi, sin
from random import Random


def _face(b, mat, x, y, z, w, h):
    """Planar inlay, e.g. glazing or a stripe on the front of a casting."""
    l, r, t, a = x - w / 2, x + w / 2, z + h / 2, z - h / 2
    b.panel(mat, [(l, y, a), (r, y, a), (r, y, t), (l, y, t)])


def _shell(b, jamb, side, back, floor):
    # Continuous back, side returns, floor and ceiling. Overlap at the
    # internal corners so no occlusion gap opens at a glancing angle.
    b.box(back, 0, 1.283, 1.6, 6.8, .074, 3.2)
    b.box(floor, 0, .633, .075, 6.8, 1.374, .15)
    b.box('soffit', 0, .651, 3.124, 6.8, 1.338, .152)
    for s in (-1, 1):
        b.box(side, s * (3.4 - jamb / 2), .624, 1.6, jamb, 1.281, 2.92)
    b.box('basalt', 0, 1.215, .205, 6.8 - 2 * jamb, .069, .11)
    _face(b, 'shade', 0, 1.239, 2.967, 6.8 - 2 * jamb, .163)
    b.box('coping', 0, -.05, .109, 6.8, .08, .082)
    _face(b, 'shadow', 0, -.056, .039, 6.8, .018)


def _opening(b, x, width, z0, z1, count, frame, blind=0, transom=False):
    """Aluminium sliding assembly, reveal, sill, shutters and lock stile."""
    mid, h = (z1 + z0) / 2, z1 - z0
    b.box('shadow', x, 1.208, mid, width + .142, .086, h + .115)
    b.box(frame, x, 1.174, mid, width + .065, .079, h + .064)
    b.box('sill', x, 1.128, z0 - .026, width + .192, .213, .061)
    step = width / count
    for i in range(count):
        a = x + (i + .5) * step - width / 2
        _face(b, 'glass' if i % 2 else 'smoke', a, 1.13, mid, step - .033, h - .049)
        _face(b, 'screen', a - step * .5 + .051, 1.125, mid, .033, h - .062)
        if i:
            b.box(frame, a - step / 2, 1.104, mid, .047, .076, h)
    if z0 < .4:
        # The pulling edge belongs to the moving panel, off the jamb.
        handle = x + step * (count // 2 - count / 2) + .057
        b.box(frame, handle, 1.067, 1.158, .026, .117, .285)
        _face(b, 'brass', handle, 1.006, 1.154, .019, .213)
    if transom:
        b.box(frame, x, 1.086, z1 - .343, width, .058, .059)
    if blind:
        z = z1 - blind
        b.box('sill', x, 1.061, z1 + .06, width + .196, .197, .151)
        _face(b, 'screen', x, 1.017, z1 - blind / 2, width + .042, blind)
        for j in range(int(blind / .071)):
            _face(b, 'shade', x, 1.013, z + .04 + j * .071, width + .044, .013)
        b.box(frame, x, 1.013, z, width + .06, .04, .043)


def _light(b, x):
    b.box('graphite', x, 1.148, 2.017, .136, .215, .366)
    b.box('light', x, 1.085, 2.017, .158, .132, .192)


def _bead(b, x, y, z, w, h, depth):
    """Sloping moulding with the light-catching lip facing the street."""
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    a = [(x+s*w/2, y, z+t*h/2) for s, t in corners]
    inner = [(x+s*(w/2-depth), y-depth, z+t*(h/2-depth)) for s, t in corners]
    for j in range(4):
        b.panel('coping', [a[j-1], a[j], inner[j], inner[j-1]])
    b.panel('stone', inner)


def _flowers(b, x, y, z, width, seed):
    """Tapered earthenware trough and small cascades of bougainvillea."""
    rng = Random(seed)
    half = width * .5
    b.extrude('clay', [(x-half+.052, z), (x+half-.052, z),
                       (x+half, z+.206), (x-half, z+.206)], y, y+.255)
    b.box('clay', x, y+.123, z+.21, width+.033, .296, .054)
    _face(b, 'walnut', x, y-.002, z+.164, width-.022, .021)
    for i in range(12):
        u = x + (i / 11 - .5) * width
        drift = rng.uniform(-.135,.135)
        reach = rng.uniform(.11,.26) if i%3 else -rng.uniform(.16,.32)
        for j in range(6):
            t=j*.176
            X=u+drift*t+.034*sin(t*6)
            Y=y-.046-.049*sin(t*2.6)+rng.uniform(-.016,.016)
            Z=z+.26+reach*t
            a=rng.uniform(-.68,.68)+(1 if j%2 else -1)*1.1
            s,c=sin(a),cos(a)
            h=rng.uniform(.07,.128)
            b.panel('leaf' if (i+j)%4 else 'sage',
                    [(X+s*h*k+c*h*d,Y-.017*sin(k*3.1),Z+c*h*k-s*h*d)
                     for k,d in [(0,0),(.36,.29),(.77,.21),(1,0),(.57,-.245)]])
            if j<3 or (i+j)%3:continue
            for angle in (0,2.1,4.2):
                U=X+.025*cos(angle)
                H=Z+.024*sin(angle)
                V=Y-.032
                b.panel('flower' if j%2 else 'petal',
                        [(U+.027*cos(a),V-.008*sin(2*a),H+.024*sin(a)) for a in (0,1.3,2.8,4,5.2)])


def _arched(b):
    _shell(b, .311, 'ashlar', 'plaster', 'stone')
    # Segmental arches with individual wedge joints over a continuous
    # spandrel. The keystone projects beyond the cut-stone moulding.
    radius, rise, spring = 1.444, .678, 2.147
    for s in (-1, 1):
        x = s * 1.616
        _opening(b, x, 2.055, .199, 2.541, 2, 'bronze', .41 if s < 0 else 0)
        def curve(i, offset=0):
            a = pi * (1 - i / 15)
            return x + (radius + offset) * cos(a), spring + (rise + offset) * sin(a)

        contour = [curve(i) for i in range(16)]
        b.extrude('ashlar', contour + [(x+radius, 3.067), (x-radius, 3.067)], -.039, .315)
        ribbon = contour + [curve(i, .144) for i in reversed(range(16))]
        b.extrude('stone', ribbon, -.084, -.033)
        for i in range(15):
            wedge = [curve(i+.052), curve(i+.948),
                     curve(i+.948, .149), curve(i+.052, .149)]
            if i == 7:
                b.extrude('coping', wedge, -.135, -.075)
            else:
                b.panel('ivory' if i % 3 else 'travertine', [(u, -.087, z) for u, z in wedge])
        # Bronze slip rails in two independent openings.
        for z, h in [(.325, .041), (1.067, .033), (1.217, .068)]:
            b.box('bronze', x, .103, z, 2.91, .074, h)
        for i in range(-9, 10):
            u = x + i * .144
            b.box('iron', u, .103, .751, .027, .039, .921)
            if i % 2 == 0:
                b.panel('brass', [(u-.052, .078, .72), (u, .068, .625),
                                  (u+.052, .078, .72), (u, .068, .815)])
    for x, width in [(-3.23, .34), (0, .344), (3.23, .34)]:
        b.box('stone', x, .141, 1.594, width, .363, 2.941)
        b.box('travertine', x, .131, .294, width, .459, .298)
        b.box('coping', x, .105, 2.129, width, .456, .114)
        b.box('ivory', x, .104, 2.029, width-.018, .337, .094)
        b.box('ivory', x, .104, .459, width-.018, .369, .062)
        _bead(b, x, -.042, 1.249, width-.066, 1.347, .027)
        _bead(b, x, -.101, .302, width-.079, .163, .021)
        for k in (-1, 0, 1):
            _face(b, 'travertine', x+.046*k, -.071, 1.249, .015, 1.211)
    _flowers(b, 2.42, .37, .15, .868, 193)
    _flowers(b, -2.41, .37, .15, .862, 213)
    _light(b, 0)
    b.box('coping', 0, -.045, 3.102, 6.8, .15, .123)
    _face(b, 'travertine', 0, -.122, 3.068, 6.8, .025)


def _modern(b):
    _shell(b, .254, 'basalt', 'cement', 'travertine')
    _opening(b, -.886, 3.728, .191, 2.841, 4, 'graphite', .296)
    _opening(b, 2.112, 1.395, .679, 2.811, 2, 'graphite', .985)
    _light(b, 1.2)
    # Shadow gap and dark projecting box frame surrounding a timber screen.
    for s in (-1, 1):
        b.box('ivory', s*3.222, .047, 1.615, .356, .24, 3.088)
        b.box('graphite', s*3.032, .075, 1.597, .049, .21, 2.921)
    for z in (.172, 3.013):
        b.box('ivory', 0, .018, z, 6.8, .212, .206)
    b.box('graphite', 0, .121, 2.879, 6.03, .266, .074)
    b.box('light', .64, .359, 3.027, 3.69, .052, .045)
    for j in range(6):
        b.box('walnut' if j % 2 else 'timber', 0, .48+.131*j, 3.018, 6.257, .098, .071)
    for j in range(12):
        x = -2.907 + j * .124
        b.box('walnut' if j % 4 == 1 else 'timber', x, .067, 1.552, .058, .191, 2.641)
        _face(b, 'bronze', x-.021, -.032, 1.552, .012, 2.637)
    # Rail joints break the horizontal rhythm at the ends of the screen.
    for i in range(5):
        b.box('graphite', -1.485 + i*1.116, .107, .749, .054, .056, .983)
    for j in range(7):
        b.box('iron', .751, .058, .366 + .121*j, 4.544, .065, .029)
    b.box('graphite', .752, .068, 1.207, 4.551, .112, .068)
    _face(b, 'bronze', .752, .009, 1.22, 4.55, .009)
    _flowers(b, 2.338, -.058, 1.13, 1.022, 77)
    _flowers(b, -1.001, -.061, 1.129, .761, 39)
    # A pair of cedar deck chairs and a round café table in the shade.
    for x in (.584, 2.284):
        for s in (-1, 1):
            b.box('graphite', x+s*.262, .417, .447, .036, .042, .594)
            b.box('graphite', x+s*.262, .908, .666, .036, .042, 1.032)
            b.box('timber', x+s*.262, .659, .76, .059, .568, .044)
        b.box('timber', x, .66, .569, .527, .48, .054)
        b.box('ivory', x, .657, .631, .466, .468, .079)
        for j in range(5):
            b.box('walnut', x, .867, .728+.098*j, .56, .043, .073)
    for z, t, r, mat in [(.15, .032, .203, 'iron'), (.18, .622, .033, 'graphite'),
                         (.798, .042, .323, 'timber')]:
        b.rod(mat, (1.434, .718, z), (1.434, .718, z+t), r, 12)


def _classic(b):
    _shell(b, .289, 'travertine', 'plaster', 'cement')
    _opening(b, 0, 1.774, .195, 2.628, 2, 'walnut', transom=True)
    for s in (-1, 1):
        x = s * 2.031
        _opening(b, x, .961, .834, 2.612, 2, 'walnut', transom=True)
        for k in (-1, 1):
            u = x + k * .722
            b.box('walnut', u, 1.155, 1.736, .337, .213, 1.901)
            _face(b, 'timber', u, 1.045, 1.735, .285, 1.798)
            for j in range(16):
                _face(b, 'walnut', u, 1.042, .916+j*.108, .291, .028)
        _light(b, 1.072*s)
        b.box('stone', s*3.203, .069, 1.605, .392, .261, 3.013)
        b.box('coping', s*3.153, .083, 2.818, .494, .387, .108)
        _bead(b, s*3.203, -.064, 1.599, .28, 2.029, .035)
        _bead(b, s*3.203, -.064, .338, .283, .307, .037)
    # A stepped entablature with a row of shallow limestone dentils.
    b.box('stone', 0, .132, 2.961, 6.8, .392, .232)
    b.box('coping', 0, .102, 3.12, 6.8, .498, .149)
    for j in range(23):
        b.box('ivory', (j-11)*.275, -.081, 2.993, .128, .104, .114)
    b.box('travertine', 0, .105, .286, 6.12, .211, .285)
    b.box('coping', 0, .084, .456, 6.15, .323, .078)
    for z in (.551, 1.101, 1.213):
        b.box('iron', 0, .043, z, 6.065, .071, .043 if z < 1.2 else .071)
    for j in range(-7, 8):
        u = j * .419
        b.box('iron', u, .044, .839, .034, .044, .713)
        _face(b, 'brass', u, .017, .901, .049, .063)
        # Paired arrowheads in the forged baluster. Flat stock reads as a
        # delicate patterned silhouette against dark glazing at riding level.
        for k in (-1, 1):
            for sign in (-1, 1):
                x, z = u+k*.195, .826 + sign*.231
                stock = [(u, .021, .826), (x, .021, z-.018),
                         (x, .021, z+.018), (u, .021, .858)]
                b.panel('iron', stock if k > 0 else stock[::-1])
    for x, seed in [(-1.871, 114), (1.947, 29)]:
        _flowers(b, x, -.062, 1.134, .974, seed)


def build(make):
    _arched(make('LoggiaArc'))
    _modern(make('LoggiaModern'))
    _classic(make('LoggiaClassic'))
