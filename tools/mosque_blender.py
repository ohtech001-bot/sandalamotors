"""Editable reconstruction of the mosque used by city.js, in local metres."""
from math import cos, sin, pi
import bpy
import bmesh
from mathutils import Matrix, Vector


def add_mosque(x, z, base_y):
    mesh = bpy.data.meshes.new('Sandala mosque')
    obj = bpy.data.objects.new('mosque', mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (x, -z, base_y)
    obj['notes'] = 'Illustrative reconstruction. Estimated dimensions. West entrance.'
    obj['reference'] = 'https://www.palestineremembered.com/GeoPoints/Sandala_1548/Picture_117350.html'
    colors = [
        ('Limestone', (.82, .72, .55)), ('Cream trim', (.97, .92, .82)),
        ('Green domes', (.012, .21, .087)), ('Window glass', (.018, .081, .066)),
        ('Bronze', (.43, .28, .095)), ('Door', (.22, .082, .04)),
        ('Speaker', (.27, .29, .31)),
    ]
    for name, color in colors:
        mat = bpy.data.materials.new('Mosque | ' + name)
        mat.diffuse_color = (*color, 1)
        mesh.materials.append(mat)
    bm = bmesh.new()
    # First model in the local axes of the west facade. The final basis
    # converts the horizontal pair (along facade, outward) to (-Y, -X).
    def place(u, v, h, angle=0):
        return Matrix.Translation((u, v, h)) @ Matrix.Rotation(angle, 4, 'Z')

    def paint(result, color, smooth=False):
        for vert in result['verts']:
            for face in vert.link_faces:
                face.material_index = color
                face.smooth = smooth

    def box(color, u, v, h, w, d, height):
        matrix = basis @ place(u, v, h) @ Matrix.Diagonal((w, d, height, 1))
        paint(bmesh.ops.create_cube(bm, size=1, matrix=matrix), color)

    def cylinder(color, u, v, h, r, height, top=None, tilt=0):
        matrix = basis @ place(u, v, h) @ Matrix.Rotation(tilt, 4, 'X')
        paint(bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=32, radius1=r,
            radius2=r if top is None else top, depth=height, matrix=matrix), color)

    def cap(color, u, v, h, r, height):
        # The bottom half is fully inside the roof or minaret.
        matrix = basis @ place(u, v, h) @ Matrix.Diagonal((r, r, height, 1))
        segments = 32 if r > 1 else 8
        paint(bmesh.ops.create_uvsphere(
            bm, u_segments=segments, v_segments=segments//2, radius=1, matrix=matrix), color, True)

    def finial(u, v, h, s):
        cylinder(4, u, v, h+.59*s, .037*s, 1.22*s)
        for level, radius in [(.23, .18), (.65, .11), (.97, .075)]:
            cap(4, u, v, h+level*s, radius*s, .11*s)
        for j in range(18):
            a = pi*(.74+1.52*j/18)
            cap(4, u+.29*s*cos(a), v, h+(1.46+.29*sin(a))*s, .057*s, .057*s)

    def arch(color, u, v, width, spring, rise):
        # Pointed arch of two quadratic curves swept through the reveal.
        profile = [(-width/2, 3.82)]
        for side in (-1, 1):
            for j in (range(9) if side < 0 else range(7, -1, -1)):
                t = j/8
                profile.append((side*width*(.5*(1-t)**2+.92*t*(1-t)),
                                spring+rise*(1.24*t*(1-t)+t*t)))
        profile.append((width/2, 3.82))
        loops = [[bm.verts.new(basis @ Vector((u+du, v+dv, h)))
                  for du, h in profile] for dv in (0, .048)]
        a, b = loops
        for ring in loops:
            bm.faces.new(ring).material_index = color
        for j in range(len(a)):
            bm.faces.new((a[j-1], a[j], b[j], b[j-1])).material_index = color

    basis = Matrix.Identity(4)
    box(0, 0, 0, 4.41, 19.7, 19.7, 10.82)
    box(1, 0, 0, 9.89, 20.04, 20.04, .23)
    for side in range(4):
        basis = place(0, 0, 0, -side*pi/2)
        for u in (-9.66, -6.6, -3.3, 0, 3.3, 6.6, 9.66):
            box(0, u, 9.914, 4.96, .36, .17, 9.76)
        for i, w in enumerate((1.32, 2.18, 1.32, 2.18, 1.32, 1.32)):
            u = (i-2.5)*3.29
            spring = 8.8-w*.49
            arch(1, u, 9.85, w+.34, spring, w*.49+.17)
            arch(3, u, 9.90, w, spring, w*.49)
            box(1, u, 9.96, (spring+3.82)/2, .043, .05, spring-3.82)
            for f in (0, .39, .69, 1):
                box(1, u, 9.96, 3.82+f*(spring-3.82), w, .05, .055)
            if i == 3 and side % 2 == 0:
                box(5, u, 9.94, 1.34, 2.06, .18, 2.6)
                box(1, u, 10.02, 3.01, 2.96, .48, .76)
                box(0, u, 10.16, .113, 2.97, .97, .22)
                for dx in (-.49, .49):
                    box(3, u+dx, 10.04, 1.83, .68, .04, 1.11)
            else:
                box(3, u, 9.91, 1.31, w, .08, 1.41)
                box(1, u, 9.97, 1.31, .06, .05, 1.41)
        if side in (0, 3):
            for u in (-8.28, -1.57, 4.95):
                box(1, u, 10.12, 3.07, 1.02, .45, .74)
                cylinder(6, u+.08, 10.367, 3.07, .293, .058, tilt=pi/2)

    basis = Matrix.Identity(4)
    for u, v, r in ((.73, -.93, 4.28), (-7.1, 6.66, 1.59),
                    (7.1, 6.66, 1.59), (-6.3, -6.46, 1.44)):
        cylinder(1, u, v, 10.23, r+.12, .65)
        cylinder(2, u, v, 10.55, r+.18, .18)
        cap(2, u, v, 10.59, r, r*1.07)
        finial(u, v, 10.59+r*1.07, 1 if r > 2 else .72)

    basis = tower = place(7.46, -6.83, 0)
    cylinder(0, 0, 0, 14.44, 1.36, 9.35)
    cylinder(0, 0, 0, 19.39, 1.36, .9, top=2.04)
    for h, r in [(19.2, 1.66), (19.43, 1.84), (19.65, 1.98),
                 (19.83, 2.08), (20.68, 2.07), (22.79, 1.48), (22.98, 1.59)]:
        cylinder(1, 0, 0, h, r, .15)
    cylinder(3, 0, 0, 21.28, .938, 2.9)
    cylinder(0, 0, 0, 23.22, 1.14, .42)
    cap(1, 0, 0, 23.43, 1.12, 1.38)
    finial(0, 0, 24.81, .8)
    for j in range(8):
        basis = tower @ place(0, 0, 0, j*pi/4)
        cylinder(1, .45, 1, 21.31, .118, 2.85)
        box(0, .37, 1.894, 20.23, .57, .134, .8)
        if j % 2 == 0:
            box(6, 0, 1.24, 21.3, .15, .74, .13)
            cylinder(6, 0, 1.66, 21.25, .09, .42, top=.23, tilt=-pi/2-.17)
        else:
            box(6, 0, 1.36, 13+j*.66, .13, .025, 1.12)

    bm.transform(Matrix(((0, -1, 0, 0), (-1, 0, 0, 0),
                         (0, 0, 1, 0), (0, 0, 0, 1))))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    mesh.update()
    return obj
