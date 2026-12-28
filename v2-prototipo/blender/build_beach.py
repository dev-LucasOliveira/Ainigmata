"""Gera todos os modelos da praia e exporta public/models/beach.glb.
Rodar: npm run models   (acrescente "-- --preview" para salvar uma imagem de conferência)
Cada objeto de topo vira um nó com nome no GLB; o jogo o encontra por esse nome.
"""
import bpy, math, random, sys, os
from mathutils import Vector, noise

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
bpy.ops.object.select_all(action="SELECT"); bpy.ops.object.delete()
R = random.Random(417)
MATS = {}

def mat(name, color, rough=.9, metal=0, two_sided=False):
    if name not in MATS:
        m = bpy.data.materials.new(name)
        if not m.node_tree: m.use_nodes = True
        b = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
        srgb = [int(color[i:i+2], 16) / 255 for i in (0, 2, 4)]
        lin = [c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4 for c in srgb]
        b.inputs["Base Color"].default_value = (*lin, 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        m.use_backface_culling = not two_sided
        MATS[name] = m
    return MATS[name]

def mesh(verts, faces, m, smooth=False):
    me = bpy.data.meshes.new("m"); me.from_pydata(verts, [], faces); me.update()
    o = bpy.data.objects.new("o", me); bpy.context.collection.objects.link(o)
    me.materials.append(m)
    for p in me.polygons: p.use_smooth = smooth
    return o

def tube(pts, radii, m, sides=7, smooth=True):
    pts = [Vector(p) for p in pts]; V, F = [], []
    for i, p in enumerate(pts):
        d = (pts[min(i+1, len(pts)-1)] - pts[max(i-1, 0)]).normalized()
        a = d.cross(Vector((0, 1, 0)) if abs(d.y) < .9 else Vector((1, 0, 0))).normalized(); b = d.cross(a)
        for s in range(sides):
            t = s / sides * math.tau
            V.append(p + (a * math.cos(t) + b * math.sin(t)) * radii[i])
    for i in range(len(pts)-1):
        for s in range(sides):
            n = (s+1) % sides
            F.append((i*sides+s, i*sides+n, (i+1)*sides+n, (i+1)*sides+s))
    F.append(tuple(reversed(range(sides)))); F.append(tuple(range((len(pts)-1)*sides, len(pts)*sides)))
    return mesh(V, F, m, smooth)

def blob(loc, scale, m, rough=.15, sub=2, freq=1.4, smooth=False):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1)
    o = bpy.context.object; seed = Vector((R.random()*50, R.random()*50, 0))
    for v in o.data.vertices:
        v.co *= 1 + noise.noise(v.co * freq + seed) * rough * 2
        v.co = Vector((v.co.x*scale[0]+loc[0], v.co.y*scale[1]+loc[1], v.co.z*scale[2]+loc[2]))
    o.data.materials.append(m)
    for p in o.data.polygons: p.use_smooth = smooth
    return o

def box(loc, size, m, bevel=.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object; o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if bevel:
        b = o.modifiers.new("b", "BEVEL"); b.width = bevel; b.segments = 2
        bpy.ops.object.modifier_apply(modifier="b")
    o.data.materials.append(m); return o

def leaf(base, yaw, length, width, m, rise=.5, droop=1.2, n=9):
    """Folha com nervura dobrada e borda recortada."""
    V, F = [], []; c, s = math.cos(yaw), math.sin(yaw)
    for i in range(n+1):
        t = i / n; x = length * t; z = rise*t - droop*t*t
        w = width * math.sin(math.pi * min(1, t*.92+.08)) * (1 if i % 2 else .55)
        for side, dz in ((-1, -.35*w), (0, 0), (1, -.35*w)):
            V.append((base[0]+x*c-side*w*s, base[1]+x*s+side*w*c, base[2]+z+dz))
    for i in range(n):
        a = i*3
        F += [(a, a+3, a+4, a+1), (a+1, a+4, a+5, a+2)]
    return mesh(V, F, m)

def done(name, parts):
    bpy.ops.object.select_all(action="DESELECT")
    for p in parts: p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(parts) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = o.data.name = name
    return o

BARK, BARK2 = mat("bark", "7a5f45"), mat("bark_dark", "493a2c")
LEAF = mat("leaf", "5d8038", .75, two_sided=True); LEAF2 = mat("leaf_dark", "33552f", .8, two_sided=True)
ROCK, WOOD = mat("rock", "6d6a64"), mat("driftwood", "a08d75")
SKIN = [mat("skin_a", "8a5a3c"), mat("skin_b", "d0a07c"), mat("skin_c", "5d3b28"), mat("skin_d", "bb8660")]
HAIR, PANTS = mat("hair", "241a15"), mat("pants", "34404c")

def palm(name, h, lean):
    n = 9
    pts = [(lean*(i/n)**1.8, 0, h*i/n) for i in range(n+1)]
    P = [tube(pts, [.24-.11*i/n+(.025 if i % 2 else 0) for i in range(n+1)], BARK, 8)]
    top = pts[-1]
    for i in range(13):
        P.append(leaf(top, i/13*math.tau+R.uniform(-.15, .15), R.uniform(2.5, 3.3), .42,
                      LEAF if i % 3 else LEAF2, R.uniform(.3, 1.5), R.uniform(1.5, 2.9)))
    for i in range(4):
        a = i*1.7; P.append(blob((top[0]+.2*math.cos(a), .2*math.sin(a), top[2]-.18), (.14,)*3, BARK2, 0, 1, smooth=True))
    done(name, P)

def tree(name, h):
    pts = [(math.sin(i*.8)*.18, math.cos(i*.7)*.14, h*i/6) for i in range(7)]
    P = [tube(pts, [.5, .3, .26, .23, .2, .16, .1], BARK2, 8)]
    for i in range(6):
        a = i*2.4; r = 0 if i == 0 else 1.5
        P.append(blob((r*math.cos(a), r*math.sin(a), h-R.uniform(-.3, 1.6)), (1.9, 1.9, 1.15), LEAF2 if i % 2 else LEAF, .22, 2))
    done(name, P)

palm("palm_a", 6.2, 1.5); palm("palm_b", 7.6, 2.6); palm("palm_c", 4.6, .7)
tree("tree_a", 7); tree("tree_b", 9)
done("fern", [leaf((0, 0, .02), i/11*math.tau, R.uniform(.8, 1.3), .15, LEAF if i % 2 else LEAF2, 1.2, 1.35, 7) for i in range(11)])
done("rock_a", [blob((0, 0, .3), (1, .8, .7), ROCK, .22)]); done("rock_b", [blob((0, 0, .5), (.8, 1.2, 1.1), ROCK, .25)])
done("driftwood", [tube([(-.6, 0, .09), (-.2, .08, .12), (.25, .02, .1), (.65, .12, .14)], [.05, .085, .075, .035], WOOD),
                   tube([(.1, .04, .1), (.28, -.2, .17), (.35, -.34, .2)], [.05, .035, .015], WOOD)])

# Fogueira apagada
P = [blob((.62*math.cos(i/9*math.tau), .62*math.sin(i/9*math.tau), .08), (.17, .15, .13), ROCK, .2, 1) for i in range(9)]
P.append(tube([(0, 0, 0), (0, 0, .025)], [.5, .45], mat("ash", "25211f"), 12)); done("firepit", P)
done("campfire_logs", [tube([(.42*math.cos(a), .42*math.sin(a), .06), (0, 0, .5)], [.06, .04], WOOD) for a in (0, 1.26, 2.5, 3.8, 5)])

# Mala trancada
LEATHER, BRASS = mat("leather", "6b3a22", .6), mat("brass", "c09a4b", .35, .8)
P = [box((0, 0, .19), (.82, .52, .36), LEATHER, .05), box((0, 0, .24), (.835, .535, .015), BARK2, 0)]
P += [box((x, 0, .19), (.06, .54, .38), BARK2, .01) for x in (-.26, .26)]
P += [box((0, -.265, .23), (.17, .03, .09), BRASS, .01)]
P += [tube([(-.12, -.26, .3), (-.1, -.36, .32), (.1, -.36, .32), (.12, -.26, .3)], [.018]*4, BARK2)]
done("suitcase", P)

# Paraquedas murcho
V, F = [], []; N, K = 28, 9
for k in range(K+1):
    for i in range(N):
        r = 3.1*k/K; a = i/N*math.tau
        z = .55*(1-(k/K)**2)*(.55+.9*abs(noise.noise(Vector((r*math.cos(a)*.6, r*math.sin(a)*.6, 3))))) + .1*math.sin(i*math.pi)*k/K + .07*(i % 2)
        V.append((r*math.cos(a)*1.2, r*math.sin(a)*.85, z+.02))
for k in range(K):
    for i in range(N): j = (i+1) % N; F.append((k*N+i, (k+1)*N+i, (k+1)*N+j, k*N+j))
c = mesh(V, F, mat("canopy_a", "c8502d", .85, two_sided=True)); c.data.materials.append(mat("canopy_b", "d9d0bd", .85, two_sided=True))
for idx, p in enumerate(c.data.polygons): p.material_index = (idx % N)//4 % 2
P = [c] + [tube([(2.6*math.cos(a), -1.8, .1), (.6*math.cos(a), -3.4, .06), (0, -4.6, .12)], [.012]*3, MATS["canopy_b"], 4) for a in (0, .8, 1.57, 2.3, 3.14)]
P.append(box((0, -4.7, .13), (.4, .3, .2), PANTS, .05)); done("parachute", P)

# Cauda do avião, com o número do voo
HULL, STRIPE = mat("hull", "c9ccc9", .45, .3), mat("stripe", "9e3428", .55)
V, F = [], []; N = 20; rings = [(-3.4, 1.45), (-2.2, 1.4), (-.8, 1.15), (.8, .78), (2.4, .35), (3, .1)]
for k, (x, r) in enumerate(rings):
    for i in range(N):
        a = i/N*math.tau; jag = R.uniform(-.5, .45) if k == 0 else 0
        V.append((x+jag, r*math.cos(a), 1.15+(1.45-r)*.55+r*math.sin(a)))
for k in range(len(rings)-1):
    for i in range(N): j = (i+1) % N; F.append((k*N+i, k*N+j, (k+1)*N+j, (k+1)*N+i))
hull = mesh(V, F, mat("hull_open", "c9ccc9", .45, .3, True), True); P = [hull]
def fin(points, thick, m, axis):
    a = [tuple(p[j] + (thick/2 if j == axis else 0) for j in range(3)) for p in points]
    b = [tuple(p[j] - (thick/2 if j == axis else 0) for j in range(3)) for p in points]; n = len(points)
    return mesh(a+b, [tuple(range(n)), tuple(reversed(range(n, 2*n)))] + [(i, n+i, n+(i+1) % n, (i+1) % n) for i in range(n)], m)
P += [fin([(.3, 0, 2.2), (2.7, 0, 1.9), (3.7, 0, 4.9), (2.4, 0, 4.9)], .14, STRIPE, 1)]
P += [fin([(1, s*.4, 1.8), (2.6, s*.2, 1.8), (3.2, s*2.6, 2), (2.3, s*2.6, 2)], .1, HULL, 2) for s in (-1, 1)]
for s in (-1, 1):
    bpy.ops.object.text_add(location=(2.32, s*.085, 3.25), rotation=(math.pi/2, 0, 0 if s < 0 else math.pi))
    t = bpy.context.object; t.data.body = "417"; t.data.size = .82; t.data.align_x = "CENTER"; t.data.extrude = .005
    bpy.ops.object.convert(target="MESH"); t = bpy.context.object; t.data.materials.clear(); t.data.materials.append(MATS["canopy_b"]); P.append(t)
done("plane_tail", P)

def person(name, skin, shirt, sit):
    top = mat("shirt_"+name, shirt); hip = .32 if sit else .92; P = []
    P.append(tube([(0, 0, hip-.04), (0, 0, hip+.2), (0, -.03, hip+.45), (0, -.03, hip+.57)], [.15, .15, .2, .09], top, 10))
    P.append(tube([(0, -.03, hip+.55), (0, -.04, hip+.68)], [.055, .055], skin))
    P.append(blob((0, -.06, hip+.79), (.105, .125, .145), skin, 0, 3, smooth=True))
    P.append(blob((0, -.02, hip+.85), (.12, .13, .12), HAIR, .06, 3, smooth=True))
    for s in (-1, 1):
        if sit:
            leg = [(s*.09, 0, hip), (s*.16, -.42, .52), (s*.15, -.62, .07)]; arm = [(s*.19, -.03, hip+.48), (s*.27, -.2, hip+.22), (s*.12, -.42, .55)]
        else:
            leg = [(s*.09, 0, hip), (s*.1, -.02, .48), (s*.11, 0, .07)]; arm = [(s*.19, -.03, hip+.48), (s*.27, .02, hip+.22), (s*.25, -.08, hip-.02)]
        P.append(tube(leg, [.09, .07, .05], PANTS, 8)); P.append(tube(arm, [.06, .048, .035], top, 8))
        P.append(blob(arm[-1], (.045, .05, .055), skin, 0, 2, smooth=True)); P.append(box((leg[-1][0], leg[-1][1]-.06, .045), (.1, .26, .09), BARK2, .025))
    done(name, P)

person("person_a", SKIN[0], "b88a3a", True); person("person_b", SKIN[1], "62806f", False)
person("person_c", SKIN[2], "a24a3c", True); person("person_d", SKIN[3], "d2cbbb", False)

out = os.path.join(ROOT, "public/models/beach.glb")
bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True)
tris = {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in bpy.data.objects if o.type == "MESH"}
print("MODELS", tris, "KB", os.path.getsize(out)//1024)

if "--preview" in sys.argv:
    objs = [o for o in bpy.data.objects if o.type == "MESH"]
    for i, o in enumerate(objs): o.location = ((i % 6)*7, -(i//6)*8, 0)
    sc = bpy.context.scene
    bpy.ops.object.light_add(type="SUN", rotation=(.7, .3, .4)); bpy.context.object.data.energy = 3
    bpy.ops.object.camera_add(location=(17, -48, 24), rotation=(math.radians(62), 0, 0)); sc.camera = bpy.context.object; sc.camera.data.lens = 38
    sc.render.engine = "BLENDER_WORKBENCH"; sc.display.shading.color_type = "MATERIAL"
    for m in MATS.values(): m.diffuse_color = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED").inputs["Base Color"].default_value
    sc.render.resolution_x, sc.render.resolution_y = 1200, 750
    sc.render.filepath = os.environ.get("PREVIEW_OUT", "/tmp/beach_preview.png"); bpy.ops.render.render(write_still=True)
