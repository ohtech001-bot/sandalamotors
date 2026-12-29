"""Village entrance bays. Metres, Z up, street on the negative Y side."""
from math import cos, hypot, pi, sin


def _face(b, mat, y, outline):
    b.panel(mat, [(x, y, z) for x, z in outline])


def _rect(b, mat, x, y, z, w, h):
    l, r, lo, hi = x-w*.5, x+w*.5, z-h*.5, z+h*.5
    _face(b, mat, y, [(l, lo), (r, lo), (r, hi), (l, hi)])


def _strap(b, mat, y, a, c, width):
    """Flat ironwork, offset slightly from its backing glass or wood."""
    dx, dz = c[0]-a[0], c[1]-a[1]
    k = .5*width/hypot(dx, dz)
    u, v = -dz*k, dx*k
    _face(b, mat, y, [(a[0]-u, a[1]-v), (c[0]-u, c[1]-v),
                      (c[0]+u, c[1]+v), (a[0]+u, a[1]+v)])


def _relief(b, mat, x, y, z, w, h, rise, bevel=.026, field=None):
    """Four sloping faces and the field. Its back is inside the wall."""
    corners = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    outer = [(x+s*w*.5, y, z+t*h*.5) for s, t in corners]
    inner = [(x+s*(w*.5-bevel), y-rise, z+t*(h*.5-bevel)) for s, t in corners]
    for j in range(4):
        b.panel(mat, [outer[j-1], outer[j], inner[j], inner[j-1]])
    b.panel(field or mat, inner)


def _wall(b, mat, x0, x1, z0, z1, depth):
    b.box(mat, (x0+x1)*.5, depth*.5, (z0+z1)*.5, x1-x0, depth, z1-z0)


def _steps(b, x, w, depth, count, rise, mat):
    # Nosing overhangs the riser, but the entire climb fits inside the bay.
    for i in range(count):
        y0 = i*(depth-.21)/count
        y1 = (i+1)*(depth-.21)/count if i+1 < count else depth
        z = (i+1)*rise
        b.box(mat, x, (y0+y1)*.5, z*.5, w, y1-y0, z)
        b.box('sill', x, y0-.011, z-.016, w, .024, .032)


def _lantern(b, x, z):
    b.box('iron', x, -.024, z, .118, .05, .248)
    b.box('light', x, -.097, z, .13, .116, .17)
    for s in (-1, 1):
        _rect(b, 'iron', x+s*.06, -.156, z, .013, .177)
    _relief(b, 'bronze', x, -.012, z+.117, .21, .076, .157, .021)
    _relief(b, 'iron', x, -.012, z-.102, .175, .055, .152, .013)


def _arch(b):
    # Tall ashlar sides and a concave header, cut from one elliptic profile.
    # The same stations define the vault, stone ring and glazed fanlight.
    n, spring, crown = 15, 2.225, .717

    def arch(j, r=1, h=crown):
        return -r*cos(j*pi/n), spring+h*sin(j*pi/n)

    for s in (-1, 1):
        b.box('ashlar', s*1.35, .535, 1.6, .7, 1.07, 3.2)
    arc = [arch(i) for i in range(n+1)]
    b.extrude('stone', arc+[(1, 3.2), (-1, 3.2)], 0, 1.07)
    for j in range(n):
        # A narrow mortar reveal separates individual voussoirs.
        key = j == n//2
        r = 1.238 if key else 1.194
        a, c = j+.018, j+.982
        b.extrude('travertine' if j%3 else 'coping',
                  [arch(a, r, crown+r-1), arch(a, .994, crown-.006),
                   arch(c, .994, crown-.006), arch(c, r, crown+r-1)],
                  -.127 if key else -.094, .034)
    for s in (-1, 1):
        x = s*1.094
        b.box('travertine', x, -.036, 1.18, .19, .101, 1.99)
        b.box('coping', x, -.051, .119, .236, .14, .238)
        b.box('sill', x, -.055, 2.173, .262, .157, .104)
        for z in (.515, .94, 1.365, 1.79):
            _rect(b, 'cement', x, -.088, z, .19, .009)
        _lantern(b, 1.467*s, 1.88)
    _steps(b, 0, 2, .91, 3, .105, 'travertine')
    b.box('walnut', 0, .976, 1.6, 2.014, .132, 3.2)
    _face(b, 'smoke', .905, list(reversed(arc)))
    for j in range(n):
        _face(b, 'timber', .886, [arch(j), arch(j, .92, .65),
                                  arch(j+1, .92, .65), arch(j+1)])
        _strap(b, 'bronze', .875, arch(j, .37, .28), arch(j+1, .37, .28), .027)
    for j in range(1, n):
        _strap(b, 'iron', .881, (0, spring), arch(j, .936, .67), .022)
    b.box('timber', 0, .867, spring, 2, .095, .09)
    b.rod('bronze', (0, .886, spring+.044), (0, .811, spring+.044), .093, 10)
    b.rod('brass', (0, .818, spring+.044), (0, .799, spring+.044), .039, 8)
    b.box('bronze', 0, .884, 1.25, .049, .072, 1.87)
    for s in (-1, 1):
        x = s*.461
        b.box('timber', s*.951, .874, 1.25, .098, .094, 1.87)
        _relief(b, 'timber', x, .906, .718, .781, .64, .035)
        _relief(b, 'walnut', x, .869, .718, .647, .506, .027)
        _relief(b, 'timber', x, .906, 1.596, .781, 1.02, .042, .041, 'smoke')
        for d in (-.226, 0, .226):
            _rect(b, 'iron', x+d, .852, 1.596, .026, .943)
        for z in (1.371, 1.821):
            points = [(x, z-.225), (x+.229, z), (x, z+.225), (x-.229, z)]
            for i in range(4):
                _strap(b, 'bronze', .841, points[i-1], points[i], .027)
            _relief(b, 'brass', x, .843, z, .076, .076, .028, .019)
        for z in (1.021, 1.253):
            b.box('bronze', s*.101, .818, z, .046, .14, .043)
        b.rod('brass', (s*.101, .751, 1.008), (s*.101, .751, 1.266), .017, 6)


def _modern(b):
    # A broad pivot leaf, a screened sidelight and an off-centre transom.
    _wall(b, 'plaster', -1.7, -1.226, 0, 3.2, .92)
    _wall(b, 'stone', .983, 1.7, 0, 3.2, .92)
    _wall(b, 'plaster', -1.226, .983, 2.76, 3.2, .92)
    _steps(b, -.1215, 2.209, .78, 2, .115, 'basalt')
    b.box('graphite', -.1215, .84, 1.493, 2.22, .12, 2.54)
    _rect(b, 'glass', -.91, .775, 1.385, .55, 2.22)
    _rect(b, 'smoke', -.105, .774, 2.621, 2.125, .2)
    for i in range(7):
        x = -1.169+i*.08
        b.box('timber', x, .649, 1.372, .037, .178, 2.279)
    b.box('bronze', -.598, .684, 1.385, .074, .19, 2.31)
    b.box('basalt', .909, .665, 1.38, .148, .223, 2.31)
    b.box('iron', -.117, .667, 2.508, 2.217, .22, .062)
    # Individual planks with real shadow gaps. The lock stile is continuous.
    for i in range(15):
        depth = .051+.002*(i%3)
        b.box('walnut' if i in (3, 10) else 'timber', .223, .779-depth*.5,
              .312+i*.149, 1.165, depth, .139)
    b.box('walnut', -.458, .744, 1.35, .18, .067, 2.226)
    b.box('bronze', .593, .713, 1.35, .018, .034, 2.226)
    for z in (.855, 1.916):
        b.box('brass', -.435, .637, z, .03, .151, .04)
    b.box('bronze', -.435, .559, 1.385, .034, .045, 1.31)
    _relief(b, 'graphite', -.505, .709, 1.121, .071, .142, .026, .011)
    _rect(b, 'brass', -.505, .681, 1.151, .039, .032)
    # Return cladding wraps around the opening. The canopy also lines the soffit.
    b.box('basalt', -.122, .262, 2.74, 2.522, .88, .14)
    b.box('basalt', -1.263, -.039, 1.343, .148, .124, 2.686)
    b.box('basalt', 1.025, -.039, 1.343, .148, .124, 2.686)
    b.box('light', -.108, .236, 2.661, 1.82, .037, .02)
    for x in (-1.518, 1.415):
        b.box('graphite', x, -.062, 1.845, .098, .132, .346)
        for z in (1.674, 2.016):
            b.box('light', x, -.066, z, .078, .115, .019)
        if x > 0:
            _relief(b, 'graphite', x, -.001, 1.255, .121, .231, .031, .008)
            _rect(b, 'brass', x, -.033, 1.219, .052, .031)
            _rect(b, 'screen', x, -.033, 1.299, .082, .067)
    # Built-in planter tucked into the screened side of the landing.
    b.box('cement', -.924, .369, .401, .428, .235, .339)
    b.box('shadow', -.924, .369, .572, .383, .194, .012)
    for i in range(17):
        x = -.924+.116*cos(i*2.41)
        y = .371+.076*sin(i*2.41)
        lean, z = .127*sin(i*1.7), .736+.19*cos(i*.91)**2
        a = (x, y, .565)
        tip = (x+lean, y-.037, z)
        mid = (x+lean*.31, y-.055, z-.104)
        b.panel('leaf', [a, mid, tip, (mid[0]-.034, y, mid[2])])
        b.panel('sage', [a, (mid[0]+.031, y, mid[2]), tip, mid])


def _classic(b):
    # A narrower painted door with a separate barred window in the right bay.
    x, wx = -.436, 1.056
    for a, c in ((-1.7, -1.201), (.329, .729), (1.383, 1.7)):
        _wall(b, 'stone', a, c, 0, 3.2, .84)
    _wall(b, 'stone', -1.201, .329, 2.684, 3.2, .84)
    _wall(b, 'stone', .729, 1.383, 0, 1.01, .84)
    _wall(b, 'stone', .729, 1.383, 2.403, 3.2, .84)
    _steps(b, x, 1.53, .692, 2, .143, 'coping')
    b.box('walnut', x, .758, 1.484, 1.536, .132, 2.404)
    # Stone architrave with spring blocks and a projecting cornice.
    for s in (-1, 1):
        jamb = x+s*.833
        b.box('travertine', jamb, -.028, 1.341, .157, .1, 2.682)
        b.box('sill', jamb, -.055, .174, .211, .132, .348)
        b.box('coping', jamb, -.059, 2.636, .216, .136, .096)
        b.box('ivory', jamb, -.052, 2.55, .184, .103, .077)
        _rect(b, 'ivory', jamb, -.08, 1.449, .033, 2.055)
        b.box('timber', x+s*.701, .622, 1.338, .128, .142, 2.104)
        b.box('brass', x+s*.638, .553, 1.321, .011, .03, 2.072)
    b.box('ashlar', x, -.038, 2.779, 1.88, .123, .19)
    b.box('coping', x, -.068, 2.887, 2.003, .181, .067)
    b.box('sill', x, -.064, 2.955, 2.065, .218, .076)
    _relief(b, 'travertine', x, -.101, 2.776, .253, .193, .062, .028)
    _lantern(b, -1.531, 2.026)
    # Recessed timber fields, stepped mouldings and a cast brass ring pull.
    b.box('sage', x, .663, 1.311, 1.26, .08, 2.034)
    for s in (-1, 1):
        col = x+s*.288
        for z, h in ((.708, .544), (1.328, .461), (1.918, .538)):
            _relief(b, 'walnut', col, .621, z, .485, h, .013, .019, 'sage')
            _relief(b, 'sage', col, .606, z, .39, h-.091, .029, .041)
    for z in (.46, 1.302, 2.203):
        b.rod('bronze', (x-.617, .591, z-.062), (x-.617, .591, z+.062), .02, 6)
    _relief(b, 'bronze', x+.564, .619, 1.251, .085, .28, .028, .012)
    b.rod('brass', (x+.569, .569, 1.265), (x+.374, .54, 1.249), .019, 6)
    b.rod('brass', (x+.569, .6, 1.265), (x+.569, .554, 1.265), .031, 8)
    _relief(b, 'bronze', x, .616, 1.738, .089, .146, .081, .019)
    def ring(j):
        return x+.085*cos(j*pi/7), 1.638+.091*sin(j*pi/7)

    for i in range(14):
        _strap(b, 'brass', .532, ring(i), ring(i+1), .018)
    b.rod('brass', (x, .541, 1.748), (x, .514, 1.748), .032, 8)
    # Patterned fanlight sits above the door, behind a timber rail.
    b.box('timber', x, .621, 2.358, 1.521, .149, .081)
    _rect(b, 'glass', x, .677, 2.528, 1.426, .263)
    for i in range(5):
        u = x+(i-2)*.28
        corners = [(u-.14, 2.53), (u, 2.401), (u+.14, 2.53), (u, 2.659)]
        for j in range(4):
            _strap(b, 'bronze', .631, corners[j-1], corners[j], .019)
        _relief(b, 'brass', u, .68, 2.53, .061, .061, .052, .014)
    b.box('graphite', wx, .392, 1.697, .676, .083, 1.424)
    _rect(b, 'smoke', wx, .345, 1.702, .586, 1.266)
    b.box('sill', wx, .101, 1.021, .823, .529, .095)
    b.box('travertine', wx, -.044, 2.457, .781, .118, .11)
    for z in (1.226, 1.704, 2.186):
        b.box('iron', wx, .044, z, .661, .029, .028)
    for i in range(5):
        u = wx+(i-2)*.126
        b.box('iron', u, .033, 1.726, .019, .022, 1.366)
        for z in (1.457, 1.949):
            _relief(b, 'bronze', u, .025, z, .062, .098, .041, .017)


def _garage(b):
    # Metal roller shutter behind the front plane of the stone piers.
    half, top, depth = 1.421, 2.607, .407
    _wall(b, 'ashlar', -1.7, -half, 0, 3.2, .52)
    _wall(b, 'ashlar', half, 1.7, 0, 3.2, .52)
    _wall(b, 'ashlar', -half, half, top, 3.2, .52)
    b.box('shadow', 0, .46, top*.5, 2.852, .097, top)
    b.box('cement', 0, .21, .021, half*2, .42, .042)
    b.box('graphite', 0, .335, .096, half*2, .125, .108)
    for s in (-1, 1):
        b.box('graphite', s*1.364, .302, 1.3, .116, .227, 2.6)
        b.box('cement', s*1.556, -.026, .119, .278, .063, .238)
        _rect(b, 'sill', s*1.384, .181, 1.303, .034, 2.534)
    # Fold the face of each slat instead of stacking closed boxes.
    count = 21
    step = (2.546-.142)/count
    for j in range(count):
        z = .142+j*step
        rows = [(z, depth), (z+.014, .379), (z+step-.017, .375), (z+step, depth)]
        for k, mat in enumerate(('cement', 'coping', 'sill')):
            a, y = rows[k]
            c, v = rows[k+1]
            b.panel(mat, [(-1.31, y, a), (1.31, y, a), (1.31, v, c), (-1.31, v, c)])
        if j in (17, 18):
            for i in range(8):
                _rect(b, 'shadow', (i-3.5)*.305, .371, z+step*.5, .231, .046)
    b.box('graphite', 0, .214, 2.524, half*2, .363, .166)
    b.box('sill', 0, -.048, 2.723, 3.019, .163, .225)
    b.box('basalt', 0, -.06, 2.845, 3.177, .225, .054)
    _relief(b, 'graphite', 0, .373, .789, .402, .092, .027, .015)
    b.box('iron', 0, .319, .804, .296, .061, .026)
    b.rod('brass', (0, .388, .59), (0, .351, .59), .031, 8)
    _relief(b, 'graphite', 1.566, 0, 1.23, .116, .172, .047, .013)
    _rect(b, 'bronze', 1.566, -.05, 1.23, .053, .064)
    b.box('graphite', 0, -.053, 3.021, .72, .112, .079)
    b.box('light', 0, -.074, 2.98, .654, .085, .021)


def build(make):
    for name, draw in (('EntryArc', _arch), ('EntryModern', _modern),
                       ('EntryClassic', _classic), ('Garage', _garage)):
        draw(make(name))
