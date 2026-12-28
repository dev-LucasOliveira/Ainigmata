"""Esculpe o elenco por fórmulas (campos de distância): mãos, pessoas, helicóptero, barco, poltrona, caranguejo.
Nada é baixado. Uso: Blender -b --python-exit-code 1 -P blender/cast.py -- hand|person|heli|boat|seat|crab   (cada peça num processo: npm run elenco)
"""
import bpy, os, sys
import numpy as np, openvdb as vdb
from mathutils import Matrix, Vector
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = ROOT + "/public/models/cast/"
V = lambda *a: np.array(a, np.float32); rng = np.random.default_rng(7)

# ---------- Formas ----------
def cap(P, a, b, ra, rb=None):
    a, b = V(*a), V(*b); rb = ra if rb is None else rb; ab = b - a; q = P - a
    t = np.clip(q @ ab / max(ab @ ab, 1e-9), 0, 1); return np.linalg.norm(q - t[..., None] * ab, axis=-1) - (ra + (rb - ra) * t)
def ell(P, c, r):
    q = P - V(*c); k0 = np.linalg.norm(q / V(*r), axis=-1); k1 = np.linalg.norm(q / V(*r) ** 2, axis=-1); return k0 * (k0 - 1) / np.maximum(k1, 1e-6)
def box(P, c, h, r=.01):
    q = np.abs(P - V(*c)) - (V(*h) - r); return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0) / k; return np.minimum(a, b) - h * h * k * .25
def smax(a, b, k): return -smin(-a, -b, k)
def turn(P, c, ax, ang):  # gira o espaço em volta de c
    R = np.array(Matrix.Rotation(-ang, 3, ax), np.float32); return (P - V(*c)) @ R.T + V(*c)
def noise(P, f, s=0):
    q = P * f + 31.7 + s * 17.3; i = np.floor(q).astype(np.int64); t = q - i; t = t * t * (3 - 2 * t)
    def h(o):
        k = i + np.array(o); n = (k[..., 0] * 73856093) ^ (k[..., 1] * 19349663) ^ (k[..., 2] * 83492791); n = (n ^ (n >> 13)) * 1274126177; return ((n ^ (n >> 16)) & 65535).astype(np.float32) / 65535
    x, y, z = t[..., 0], t[..., 1], t[..., 2]; L = lambda a, b, k: a + (b - a) * k
    return L(L(L(h((0,0,0)), h((1,0,0)), x), L(h((0,1,0)), h((1,1,0)), x), y), L(L(h((0,0,1)), h((1,0,1)), x), L(h((0,1,1)), h((1,1,1)), x), y), z)
fold = lambda P, f, s=0: 1 - np.abs(noise(P, f, s) * 2 - 1)  # vinco de pano

def sculpt(name, f, lo, hi, vox, target=None, smooth=True):
    n = [int(np.ceil((b - a) / vox)) + 1 for a, b in zip(lo, hi)]; g = np.empty(n, np.float32)
    ys, zs = (np.arange(m, dtype=np.float32) for m in n[1:]); yz = np.stack(np.meshgrid(ys, zs, indexing="ij"), -1) * vox + V(*lo[1:])
    for i in range(0, n[0], 24):  # em fatias, para não encher a memória
        x = (np.arange(i, min(i + 24, n[0]), dtype=np.float32) * vox + lo[0])[:, None, None]
        P = np.concatenate([np.broadcast_to(x, (len(x), *yz.shape[:2]))[..., None], np.broadcast_to(yz, (len(x), *yz.shape))], -1); g[i:i + 24] = f(P)
    v = vdb.FloatGrid(1e3); v.copyFromArray(np.clip(g, -4 * vox, 4 * vox)); v.transform = vdb.createLinearTransform(vox)
    p, q = v.convertToQuads(0.); p = p + V(*lo); m = bpy.data.meshes.new(name); m.from_pydata(p.tolist(), [], q[:, ::-1].tolist()); m.validate(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if m.polygons and sum(poly.normal.dot(poly.center - Vector(p.mean(0))) for poly in list(m.polygons)[::50]) < 0: m.flip_normals()
    if target: decimate(o, target)
    if smooth: m.shade_smooth()
    return o
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)
def only(*o):
    bpy.ops.object.select_all(action="DESELECT")
    for x in o: x.select_set(True)
    bpy.context.view_layer.objects.active = o[0]
def decimate(o, target):
    only(o); m = o.modifiers.new("d", "DECIMATE"); m.ratio = min(1, target / tris(o)); bpy.ops.object.modifier_apply(modifier="d")
pts = lambda o: np.array([v.co for v in o.data.vertices], np.float32)
def paint(o, f):
    P = pts(o); c = np.ones((len(P), 4), np.float32); c[:, :3] = f(P); a = o.data.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", c.ravel()); o.data.color_attributes.active_color = a
def material(o, name, rough=.8, metal=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; b.inputs["Metallic"].default_value = metal
    n = m.node_tree.nodes.new("ShaderNodeVertexColor"); n.layer_name = "Color"; m.node_tree.links.new(n.outputs[0], b.inputs["Base Color"]); o.data.materials.append(m); return m
def zones(*z):  # cada vértice recebe a cor da forma mais próxima
    def f(P):
        d = np.stack([g(P) for g, _ in z], -1).argmin(-1); c = np.array([k for _, k in z], np.float32)[d]; return c * (.82 + .36 * noise(P, 23))[:, None]
    return f
def rig(name, bones, meshes):
    """bones: [(nome, pai, (x,y,z))], todos com o mesmo eixo: girar o osso é girar o corpo."""
    a = bpy.data.armatures.new(name); o = bpy.data.objects.new(name, a); bpy.context.collection.objects.link(o); only(o); bpy.ops.object.mode_set(mode="EDIT")
    for n, p, h in bones:
        b = a.edit_bones.new(n); b.head = h; b.tail = (h[0], h[1] + .02, h[2]); b.roll = 0
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode="OBJECT")
    for m, W in meshes:
        W = W / W.sum(-1, keepdims=True); gs = [m.vertex_groups.new(name=b[0]) for b in bones]
        for j, g in enumerate(gs):
            for i in np.nonzero(W[:, j] > .02)[0]: g.add([int(i)], float(W[i, j]), "REPLACE")
        m.parent = o; m.modifiers.new("arm", "ARMATURE").object = o
    return o

# ---------- Mão direita, palma para baixo, dedos para +y ----------
def finger(base, ang, lens, curl, side=0):
    p = [np.array(base, float)]; a = 0
    for l, c in zip(lens, curl): a += c; p.append(p[-1] + l * np.array([np.sin(ang) * np.cos(a), np.cos(ang) * np.cos(a), -np.sin(a)]))
    return p
FING = {"i": finger((-.027, .092, .001), -.09, (.043, .026, .021), (.2, .3, .2)), "m": finger((-.006, .096, .004), -.02, (.047, .030, .022), (.2, .32, .22)),
        "r": finger((.015, .091, .002), .06, (.043, .028, .022), (.22, .34, .22)), "p": finger((.033, .081, -.004), .16, (.034, .020, .019), (.24, .34, .22))}
RAD = {"i": (.0098, .0086, .0076, .0062), "m": (.0101, .0089, .0079, .0064), "r": (.0095, .0084, .0074, .006), "p": (.0083, .0072, .0064, .0052)}
TH = [np.array(p) for p in ((-.019, .018, -.010), (-.044, .049, -.021), (-.061, .076, -.027), (-.070, .101, -.031))]; TR = (.0145, .0122, .0106, .0074)
CARP = {"i": (-.013, .012, 0), "m": (-.004, .012, .002), "r": (.006, .011, .001), "p": (.014, .01, -.002)}
CHAIN = {**FING, "t": TH}; RADS = {**RAD, "t": TR}
def nail(P, k):  # unha: placa curva no dorso da ponta
    a, b = CHAIN[k][2], CHAIN[k][3]; d = (b - a) / np.linalg.norm(b - a); r = RADS[k][3]
    up = np.array([-.55, -.12, .82]) if k == "t" else np.array([0, 0, 1.]); up = up - d * (up @ d); up /= np.linalg.norm(up); s = np.cross(d, up); c = b - d * r * .15 + up * r * .18
    q = P - V(*c); u = q @ V(*d); v = q @ V(*s); w = q @ V(*up); R = r * .98
    ed = np.sqrt((np.maximum(np.abs(u) - r * .75, 0)) ** 2 + (np.maximum(np.abs(v) - r * .5, 0)) ** 2) - r * .42
    return np.maximum(np.abs(np.sqrt((v * .92) ** 2 + (w + r * .2) ** 2) - R) - .00055, np.maximum(ed, -w))
def skin(P):
    shape = P.shape[:-1]; P = P.reshape(-1, 3); d = flesh(P, False); near = np.abs(d) < .006
    if near.any(): d[near] = flesh(P[near])
    return d.reshape(shape)
def flesh(P, fine=True):
    d = cap(P, (0, -.30, -.002), (0, -.10, -.002), .036, .029); q = P * V(1, 1, 1.32); d = smin(cap(q, (0, -.30, 0), (0, -.09, 0), .042, .031), cap(q, (0, -.09, 0), (0, .012, 0), .031, .0275), .03)
    for k in FING: d = smin(d, cap(P, CARP[k], FING[k][0], .0135, RAD[k][0] * 1.08), .016)
    d = smin(d, box(P, (.003, .058, -.004), (.027, .030, .009), .008), .014)
    d = smin(d, ell(P, (-.022, .040, -.0125), (.0165, .031, .0125)), .016); d = smin(d, ell(P, (.023, .035, -.0105), (.013, .032, .0105)), .014)
    for k, c in CHAIN.items():
        R = RADS[k]; f = cap(P, c[0], c[1], R[0], R[1]); f = smin(f, cap(P, c[1], c[2], R[1], R[2]), .004); f = smin(f, cap(P, c[2], c[3], R[2], R[3]), .003)
        dn = c[3] - c[2]; dn = dn / np.linalg.norm(dn); f = smin(f, ell(P, c[3] - dn * .006 - np.array([0, 0, .0022]), (R[3] * 1.02, R[3] * 1.5, R[3] * .82)), .004)   # polpa
        f = smin(f, np.linalg.norm(P - V(*(c[1] + np.array([0, 0, .0012]))), axis=-1) - R[1] * 1.04, .005)
        d = smin(d, f, .011 if k != "t" else .018)
    for k in FING: d = smin(d, np.linalg.norm(P - V(*(FING[k][0] + np.array([0, .001, .0012]))), axis=-1) - RAD[k][0] * 1.02, .008)
    d = smin(d, smin(cap(P, (-.027, .097, -.003), (-.004, .101, -.001), .0062), cap(P, (-.004, .101, -.001), (.034, .087, -.006), .0062), .004), .006)  # pele entre os dedos
    if not fine: return d
    for k in FING:  # tendões e nós dos dedos
        a = np.array(CARP[k]) + (0, .012, .0128); d = smin(d, cap(P, a, FING[k][0] + np.array([0, -.004, RAD[k][0] * .92]), .0009, .0016), .0075)
    for a, b in (((-.012, .0, .0135), (.004, .045, .0165)), ((.004, .045, .0165), (.006, .074, .0165)), ((.02, .005, .0125), (.012, .048, .016)), ((.012, .048, .016), (.0245, .078, .012)), ((-.012, 0, .0135), (-.015, -.07, .0165)), ((.016, .004, .013), (.005, -.075, .019))): d = smin(d, cap(P, a, b, .0008), .0055)
    for k, c in CHAIN.items():  # dobras: por cima, leque de rugas; por baixo, um vinco fundo
        for j in (1, 2):
            u = c[j] - c[j - 1]; u = u / np.linalg.norm(u); s = (P - V(*c[j])) @ V(*u); near = np.exp(-(np.linalg.norm(P - V(*c[j]), axis=-1) / (RADS[k][j] * 1.35)) ** 4); up = np.clip((P[..., 2] - c[j][2]) / RADS[k][j], -1, 1)
            d = d + near * (np.maximum(up, 0) * .00042 * (np.cos(s * 2900 + noise(P, 400) * 1.6) * np.exp(-(s / .0052) ** 2)) + np.maximum(-up, 0) * .0011 * np.exp(-(s / .0011) ** 2))
    pal = np.clip(-(P[..., 2] + .008) / .006, 0, 1)
    for a, b, r in (((-.03, .066), (.022, .058), .0010), ((-.026, .078), (.036, .067), .0009), ((-.03, .07), (-.004, .018), .0011)):  # linhas da palma
        a, b = np.array(a), np.array(b); t = np.clip(((P[..., :2] - a.astype("f4")) @ (b - a)) / ((b - a) @ (b - a)), 0, 1); l = np.linalg.norm(P[..., :2] - a - t[..., None] * (b - a), axis=-1) + np.sin(t * 3.1) * .002; d = d + pal * r * np.exp(-(l / .0011) ** 2)
    d = d - (noise(P, 260) - .5) * .0004
    for k in CHAIN: d = np.minimum(d, nail(P, k))
    return d
def skin_color(P):
    base = np.array([.60, .37, .265]); c = np.tile(base, (len(P), 1)); red = np.zeros(len(P)); nl = np.full(len(P), 1.)
    for k, ch in CHAIN.items():
        for j, g in ((0, .5), (1, .8), (2, .55), (3, .8)): red = np.maximum(red, g * np.exp(-(np.linalg.norm(P - V(*ch[j]), axis=-1) / (RADS[k][min(j, 3)] * 1.25)) ** 2))
        nl = np.minimum(nl, nail(P, k))
    palm = np.clip(-(P[:, 2] + .004) / .008, 0, 1)[:, None]; c = c * (1 - palm * .4) + np.array([.72, .45, .35]) * palm * .4
    c = c * (1 - red[:, None] * .55) + np.array([.62, .27, .205]) * red[:, None] * .55
    c *= (.86 + .28 * noise(P, 90) * .6 + .28 * .4 * noise(P, 420))[:, None]
    n = (nl < .0004)[:, None]; return np.where(n, np.array([.70, .46, .40]), c)
def bones_hand():
    b = [("arm", None, (0, -.28, 0)), ("hand", "arm", (0, 0, 0))]
    for k, c in CHAIN.items():
        for j in range(3): b.append((f"{k}{j+1}", "hand" if j == 0 else f"{k}{j}", tuple(c[j])))
    return b
def weigh_hand(P):
    B = bones_hand(); W = np.zeros((len(P), len(B)), np.float32); ix = {b[0]: i for i, b in enumerate(B)}; seg = lambda a, b: np.maximum(cap(P, a, b, 0), 1e-4)
    keys = list(CHAIN); D = np.stack([np.minimum.reduce([cap(P, c[j], c[j + 1], 0) for j in range(3)]) for c in CHAIN.values()], -1); near = D.argmin(-1)
    for n, k in enumerate(keys):
        c = CHAIN[k]; m = near == n; S = np.stack([seg(CARP.get(k, (-.008, .0, -.004)), c[0])] + [seg(c[j], c[j + 1]) for j in range(3)], -1) ** -7.
        S /= S.sum(-1, keepdims=True)
        for j, b in enumerate(("hand", f"{k}1", f"{k}2", f"{k}3")): W[m, ix[b]] = S[m, j]
    t = np.clip((P[:, 1] + .022) / .04, 0, 1); t = t * t * (3 - 2 * t); W *= t[:, None]; W[:, ix["arm"]] += 1 - t; return W
def bake(hi, lo, side, name="pele", rough=.52, pores=((900, .00016), (2400, .00006)), reach=.003):
    s = bpy.context.scene; s.render.engine = "CYCLES"; s.cycles.samples = 1; s.cycles.device = "CPU"
    only(lo); bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.smart_project(angle_limit=1.2, island_margin=.006); bpy.ops.object.mode_set(mode="OBJECT")
    h = material(hi, "alta"); t = h.node_tree; b = t.nodes["Principled BSDF"]; co = t.nodes.new("ShaderNodeTexCoord"); last = None
    for kind, (sc, st) in zip(("ShaderNodeTexVoronoi", "ShaderNodeTexNoise"), pores):
        n = t.nodes.new(kind); n.inputs["Scale"].default_value = sc; t.links.new(co.outputs["Object"], n.inputs["Vector"]); u = t.nodes.new("ShaderNodeBump"); u.inputs["Distance"].default_value = st; t.links.new(n.outputs[0], u.inputs["Height"])
        if last: t.links.new(last.outputs[0], u.inputs["Normal"])
        last = u
    t.links.new(last.outputs[0], b.inputs["Normal"])
    m = bpy.data.materials.new(name); m.use_nodes = True; lo.data.materials.clear(); lo.data.materials.append(m); t = m.node_tree; b = t.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = rough; out = {}
    for k in ("NORMAL", "DIFFUSE"):
        i = bpy.data.images.new(name + "_" + k, side, side); i.colorspace_settings.name = "Non-Color" if k == "NORMAL" else "sRGB"; n = t.nodes.new("ShaderNodeTexImage"); n.image = i; t.nodes.active = n; out[k] = n
        s.render.bake.use_selected_to_active = True; s.render.bake.cage_extrusion = reach; s.render.bake.max_ray_distance = reach * 2.7; s.render.bake.margin = 6; s.render.bake.use_pass_direct = s.render.bake.use_pass_indirect = False; s.render.bake.use_pass_color = True
        only(lo, hi); bpy.context.view_layer.objects.active = lo; bpy.ops.object.bake(type=k); i.pack()
    nm = t.nodes.new("ShaderNodeNormalMap"); t.links.new(out["NORMAL"].outputs[0], nm.inputs["Color"]); t.links.new(nm.outputs[0], b.inputs["Normal"]); t.links.new(out["DIFFUSE"].outputs[0], b.inputs["Base Color"])
def hand():
    lo_, hi_ = (-.09, -.16, -.085), (.066, .208, .030); hi = sculpt("alta", skin, lo_, hi_, .0008); paint(hi, skin_color)
    lo = sculpt("pele", skin, lo_, hi_, .0014, 9000); bake(hi, lo, 1024); bpy.data.objects.remove(hi)
    def sleeve(P):  # manga de lona, com punho e dobras de quem empurrou o braço
        r = np.sqrt(P[..., 0] ** 2 + (P[..., 2] * 1.15) ** 2); y = P[..., 1]; R = .041 + np.clip(-y - .05, 0, .5) * .055; w = fold(P * V(1, 2.6, 1), 26) * .55 + fold(P * V(1, 2, 1), 55, 2) * .3
        R = R + (w - .4) * .013 * np.clip((-y - .045) / .06, 0, 1) + .0028 * np.exp(-((y + .037) / .009) ** 2); d = np.abs(r - R) - .0021; return smax(d, np.maximum(y + .028, -y - .37), .003)
    s = sculpt("manga", sleeve, (-.085, -.38, -.08), (.085, -.02, .08), .0017, 7000); paint(s, lambda P: np.tile([.8, .8, .8], (len(P), 1)) * (.7 + .5 * noise(P, 300))[:, None]); material(s, "manga", .92)
    W = np.zeros((len(s.data.vertices), 17), np.float32); W[:, 0] = 1; return rig("hand", bones_hand(), [(lo, weigh_hand(pts(lo))), (s, W)])

# ---------- Pessoa vestida, 1,75 m, de frente para -y ----------
J = {"hips": (0, 0, .96), "spine": (0, .01, 1.12), "neck": (0, .015, 1.48), "ual": (.185, .012, 1.41), "fal": (.245, .02, 1.13), "uar": (-.185, .012, 1.41), "far": (-.245, .02, 1.13), "thl": (.092, 0, .92), "shl": (.105, -.004, .5), "ftl": (.112, .02, .09), "thr": (-.092, 0, .92), "shr": (-.105, -.004, .5), "ftr": (-.112, .02, .09)}
WR = lambda s: (s * .275, -.03, .87)
def torso(P, fine=False):  # casaco reto, de gola alta, com carcela, botões e bolsos
    m = P * V(1, 1, 1); m[..., 0] = np.abs(m[..., 0]); x, y, z = m[..., 0], P[..., 1], P[..., 2]
    d = smin(ell(P, (0, 0, 1.25), (.178, .118, .24)), cap(P * V(.69, 1, 1), (0, .004, .80), (0, 0, 1.14), .134, .116), .08); d = smin(d, cap(P, (-.135, .012, 1.395), (.135, .012, 1.395), .062), .09); d = smin(d, cap(m, (.02, .02, 1.465), (.15, .014, 1.405), .044, .048), .05)
    d = smax(d, .806 + .004 * np.sin(np.arctan2(y, P[..., 0]) * 5) - z, .008); d = d - .0025 * np.clip((.838 - z) / .004, 0, 1)
    e, w = V(.245, .02, 1.13), V(.275, -.03, .885); arm = smin(cap(m, (.178, .012, 1.39), e, .057, .049), cap(m, e, w, .049, .040), .02); k = np.clip((z - .87) / .52, 0, 1)
    near = np.exp(-((z - 1.13) / .075) ** 2) + .7 * np.exp(-((z - .93) / .04) ** 2) + .5 * np.exp(-((z - 1.33) / .05) ** 2); q = z + .35 * (y - .02) * np.sin(z * 31) + .012 * noise(P, 14); arm = arm - .0050 * near * (1 - np.abs(np.sin(q * 118 + noise(P, 9, 2) * 5))) ** 1.0 + .0022 * near
    d = smin(d, arm, .022); r = np.sqrt(x ** 2 + ((y - .012) * .92) ** 2); gola = np.maximum(np.abs(r - (.071 + (1.515 - z) * (.20 - .24 * np.clip(y / .05, 0, 1)))) - .0050, np.maximum(z - 1.510 + np.clip(-y, 0, .1) * .3, 1.385 - z)); d = smin(d, gola, .016)
    # panos que pendem: poucas dobras longas, da axila e do ombro para a barra
    t = np.arctan2(y, P[..., 0]); side = np.clip((x - .05) / .09, 0, 1) * (x < .2); hang = noise(np.stack([t * 2.6, z * 1.3 + x * 2, t * 0], -1), 3.2, 4); d = d - (hang - .5) * .010 * np.clip((1.42 - z) / .2, 0, 1) - (noise(P * V(1, 1, .45), 21, 3) - .5) * .0045
    pull = np.abs(np.sin((z + x * .9) * 42 + noise(P, 7, 6) * 4)); d = d - .0035 * (1 - pull) * side * np.exp(-((z - 1.27) / .09) ** 2)
    if not fine: return d
    f = (y < -.02) * np.clip((1.47 - z) / .02, 0, 1); d = d - .0022 * np.clip((.022 - np.abs(P[..., 0] - .004)) / .0025, 0, 1) * f + .0022 * np.exp(-((P[..., 0] + .0195) / .0016) ** 2) * f
    for k in range(7): d = d - .0035 * np.clip((.0078 - np.hypot(P[..., 0] - .004, z - .86 - k * .092)) / .002, 0, 1) * f
    p = np.maximum(np.abs(x - .092) - .047, np.abs(z - .945) - .062); flap = np.maximum(np.abs(x - .092) - .050, np.abs(z - 1.003) - .018); d = d - (.0022 * np.clip(-p / .002, 0, 1) + .0028 * np.clip(-flap / .002, 0, 1)) * f
    seam = np.exp(-((z - 1.445 + .3 * np.abs(y - .01)) / .0015) ** 2) + np.exp(-((z - .832) / .0012) ** 2) * (x < .2); return d + .0014 * seam - (noise(P, 60, 8) - .5) * .0012
def cloth_color(P):
    c = .62 + .22 * noise(P, 30) + .16 * noise(P, 300, 3); f = (P[:, 1] < -.05) & (P[:, 2] < 1.47); b = np.zeros(len(P), bool)
    for k in range(7): b |= f & (np.hypot(P[:, 0] - .004, P[:, 2] - .86 - k * .092) < .0078)
    worn = np.clip((.86 - P[:, 2]) / .06, 0, 1) * .25; return np.where(b[:, None], [.10, .09, .08], np.tile((c * (1 - worn))[:, None], (1, 3)))
def pants(P):
    d = None
    for s in (1, -1):
        l = smin(cap(P, (s * .078, 0, .94), (s * .105, -.004, .5), .084, .066), cap(P, (s * .105, -.004, .5), (s * .112, .02, .11), .066, .056), .03); d = l if d is None else smin(d, l, .02)
    d = smin(d, ell(P, (0, .008, .91), (.148, .102, .10)), .04); d = smax(d, P[..., 2] - .93, .01); return smax(d - (noise(P * V(1, 1, .5), 16, 5) - .5) * .008 - .004 * (1 - np.abs(np.sin(P[..., 2] * 95 + noise(P, 9, 2) * 5))) * (np.exp(-((P[..., 2] - .5) / .07) ** 2) + np.exp(-((P[..., 2] - .14) / .06) ** 2)), .075 - P[..., 2], .01)
def shoes(P):
    d = None
    for s in (1, -1): l = smin(cap(P, (s * .112, .03, .045), (s * .125, -.13, .036), .046, .038), cap(P, (s * .112, .025, .05), (s * .112, .025, .12), .045, .05), .03); d = l if d is None else np.minimum(d, l)
    return smax(d, .004 - P[..., 2], .006)
EYE = (.0315, -.0735, 1.642); RE = .0122
def eye_open(P, s):  # negativo dentro da abertura das pálpebras
    u = (P[..., 0] * s - EYE[0]) / .0152; z = P[..., 2] - EYE[2] - .0012 * u; k = np.clip(1 - u * u, -1, 1); return np.maximum(z - .0046 * k, -.0039 * k - z)
def line(P, a, b, r):  # vinco no rosto, visto de frente, dos dois lados
    q = np.stack([np.abs(P[..., 0]), P[..., 2]], -1); a, b = V(*a), V(*b); t = np.clip((q - a) @ (b - a) / ((b - a) @ (b - a)), 0, 1); return np.exp(-(np.linalg.norm(q - a - t[..., None] * (b - a), axis=-1) / r) ** 2) * (P[..., 1] < -.03)
def head(P, fine=True, w=0):  # w = 1: o rosto de Inês, mais fino, de queixo e nariz menores
    m = P * V(1, 1, 1); m[..., 0] = np.abs(m[..., 0])  # metade espelhada
    d = smin(ell(m, (0, .014, 1.672), (.0745, .095, .086)), ell(m, (0, -.030, 1.602), (.0555 - .002 * w, .058, .076)), .045)
    d = smin(d, cap(m, (.043 - .004 * w, .002, 1.576 + .003 * w), (.010 - .003 * w, -.073, 1.537 + .002 * w), .0125, .0130 - .001 * w), .034); d = smin(d, ell(m, (0, -.082, 1.537 + .002 * w), (.0145 - .003 * w, .0105, .0115)), .016); d = smin(d, ell(m, (.034, -.045, 1.588), (.022, .032, .034)), .03)
    d = smin(d, ell(m, (.042, -.060, 1.611), (.018, .015, .0125)), .03); d = smin(d, cap(m, (.010, -.0885, 1.6625), (.044, -.069, 1.664), .0066 - .0022 * w, .0058 - .0014 * w), .016)
    d = smin(d, smin(cap(m, (0, .034, 1.40), (0, .020, 1.56), .054, .052), cap(m, (.046, .03, 1.575), (.012, -.030, 1.45), .009, .008), .022), .026)
    d = smax(d, -ell(m, (.031, -.103, 1.6435), (.0175, .0175, .0125)), .013)
    d = smin(d, cap(m, (0, -.0885, 1.656), (0, -.1085 + .002 * w, 1.6165), .0056 - .0008 * w, .0074 - .0010 * w), .013); d = smin(d, ell(m, (0, -.1095 + .0015 * w, 1.6125 + .001 * w), (.0088 - .0014 * w, .0088, .0078 - .0008 * w)), .006); d = smin(d, ell(m, (.0114 - .0014 * w, -.0980, 1.6085), (.0060, .0092, .0064)), .006); d = smax(d, -ell(m, (.0062, -.1035, 1.6015), (.0034, .0062, .0046)), .0022)
    d = smin(d, ell(m, (0, -.076, 1.574), (.030, .020, .022)), .018); u = np.clip(m[..., 0] / .0235, 0, 1); lip = 1.5712 - .0014 * u * u + .0007 * np.cos(m[..., 0] * 520) * (1 - u)
    d = smin(d, smin(ell(m, (.0062, -.0938, 1.5757), (.0115, .0074, .0056 + .0005 * w)), ell(m, (.015, -.0895, 1.5732), (.0095, .006, .0032)), .005), .004); d = smin(d, ell(m, (0, -.0920, 1.5650), (.0170, .0088, .0070 + .0006 * w)), .005)
    d = d + .0026 * np.exp(-((m[..., 2] - lip) / .0013) ** 2) * np.clip((.0245 - m[..., 0]) / .004, 0, 1) * (m[..., 1] < -.06); d = d + .0011 * np.exp(-(m[..., 0] / .0032) ** 2) * np.exp(-((m[..., 2] - 1.589) / .008) ** 2) * (m[..., 1] < -.07)
    e = turn(m, (.074, .014, 1.632), "Z", .32); ear = smin(ell(e, (.079, .016, 1.640), (.0055, .0175, .0225)), ell(e, (.077, .010, 1.614), (.0052, .0095, .0125)), .008); ear = smax(ear, -ell(e, (.0855, .013, 1.636), (.0058, .0105, .0165)), .003); ear = smin(ear, ell(e, (.0775, .0025, 1.632), (.004, .004, .006)), .003); d = smin(d, ear, .007)
    if fine:
        d = d + (.0010 - .0007 * w) * line(P, (.0175, 1.606), (.0295, 1.570), .0028) + .0009 * line(P, (.020, 1.629), (.040, 1.6255), .0032) + .0006 * line(P, (.0245, 1.569), (.0275, 1.560), .003)
        for z in (1.690, 1.701, 1.711): d = d + .0003 * (1 - w) * np.exp(-((P[..., 2] - z - .002 * np.sin(P[..., 0] * 70 + z * 900)) / .0011) ** 2) * np.clip((.042 - np.abs(P[..., 0])) / .01, 0, 1) * (P[..., 1] < 0)
        d = d - (noise(P, 120) - .5) * .0007 - (noise(P, 420, 2) - .5) * .00025
    for s in (1, -1):  # pálpebras em volta do globo
        o = eye_open(P, s); c = (s * EYE[0], EYE[1], EYE[2]); ball = np.linalg.norm(P - V(*c), axis=-1); front = P[..., 1] + .066
        d = smin(d, ball - RE - .0017, .0055); d = d + .0010 * np.exp(-((o - .0036) / .0010) ** 2) * (P[..., 2] > EYE[2]) * (np.abs(P[..., 0] * s - EYE[0]) < .017) * (front < 0)
        d = smax(d, -np.maximum(o, front), .0009); d = np.minimum(d, ball - RE + .0009)
    return d
HAIRY = lambda P: P[..., 2] - np.interp(P[..., 1], [-.1, -.072, -.05, -.02, .0, .028, .05, .12], [1.722, 1.716, 1.703, 1.672, 1.655, 1.598, 1.560, 1.548])  # acima da linha do cabelo
def face_color(P, w=0):
    c = np.tile([.60, .405, .315], (len(P), 1)); x = np.abs(P[:, 0]); G = lambda p, r: np.exp(-(np.linalg.norm((np.stack([x, P[:, 1], P[:, 2]], -1) - V(*p)) / V(*r), axis=-1)) ** 2)[:, None]
    red = np.clip(.75 * G((.043, -.07, 1.607), (.02, .03, .017)) + .8 * G((0, -.112, 1.611), (.014, .014, .012)) + .75 * G((.08, .012, 1.632), (.012, .03, .035)) + .35 * G((0, -.09, 1.536), (.015, .02, .012)), 0, 1); c = c * (1 - red * .42) + np.array([.62, .25, .19]) * red * .42
    dark = np.clip(.6 * G((.028, -.09, 1.632), (.018, .03, .006)) + .55 * G((.018, -.09, 1.645), (.008, .03, .012)) + .35 * G((.032, -.09, 1.652), (.02, .03, .006)), 0, 1); c = c * (1 - dark * .55) + np.array([.34, .17, .14]) * dark * .55
    u = x / .0235; z = P[:, 2]; mouth = np.clip(np.minimum((1.5808 - .0072 * u ** 2 - .0012 * np.exp(-(x / .003) ** 2) - z), z - (1.5590 + .0107 * u ** 2)) / .0011, 0, 1)[:, None] * (P[:, 1] < -.072)[:, None] * (x < .0235)[:, None]; c = c * (1 - mouth * .8) + np.array([.52, .20, .175]) * mouth * .8
    c = c * (1 - .7 * np.exp(-((z - 1.5709 + .0014 * u * u) / .0011) ** 2) * (x < .024) * (P[:, 1] < -.07))[:, None]
    o = np.minimum(eye_open(P, 1), eye_open(P, -1)); rim = np.exp(-((o - .0004) / .0009) ** 2) * (P[:, 1] < -.066) * (np.abs(x - EYE[0]) < .0165); c = c * (1 - rim * np.where(z > EYE[2], .92, .5))[:, None]; c = np.where(((o < 0) & (P[:, 1] < -.066))[:, None], [.02, .01, .01], c)
    c *= (.80 + .24 * noise(P, 70) + .16 * noise(P, 520, 3))[:, None]; c *= (1 - .3 * (noise(P, 330, 5) > .93) * (z < 1.64))[:, None]
    t = np.clip((x - .009) / .040, 0, 1); arc = 1.6590 + .0022 * w + .0085 * np.sin(t * 2.3) - .0035 * t; wide = (.0032 - .0009 * w) * (1 - t * .72); fuzz = .55 + .9 * noise(np.stack([x + z * .9, z * .25, P[:, 1] * 0], -1), 900, 7)
    brow = np.clip((wide - np.abs(z - arc)) / .0012 + .5, 0, 1) * (x > .0085) * (x < .051) * (P[:, 1] < -.05) * np.clip(fuzz, 0, 1); c = c * (1 - brow * .88)[:, None] + np.array([.035, .022, .016]) * (brow * .88)[:, None]
    h = np.clip(HAIRY(P) / .007 + (noise(P, 420, 9) - .5) * 1.5, 0, 1)[:, None]; return c * (1 - h * .93) + np.array([.03, .02, .015]) * h * .93
def eyes():
    vs, fs, cs = [], [], []; N = 24; rings = [0, .10, .19, .215, .33, .45, .50, .54, .75, 1.05, 1.35, 1.6]
    for s in (1, -1):
        b = len(vs)
        for a in rings:
            for k in range(N):
                h = k / N * 6.28318; g = np.sin(a); bulge = 1 + .035 * np.exp(-(a / .42) ** 4); vs.append((s * EYE[0] + RE * bulge * g * np.cos(h), EYE[1] - RE * bulge * np.cos(a), EYE[2] + .0004 + RE * bulge * g * np.sin(h))); f = .65 + .7 * rng.random()
                cs.append((.004, .004, .005) if a < .2 else tuple(np.array([.12, .062, .025]) * f) if a < .46 else (.03, .017, .010) if a < .52 else (.56, .50, .46) if a < .8 else (.50, .36, .32))
        for i in range(len(rings) - 1):
            for k in range(N): j = (k + 1) % N; fs.append((b + i * N + k, b + i * N + j, b + i * N + N + j, b + i * N + N + k) if i else (b + k, b + N + j, b + N + k))
    m = bpy.data.meshes.new("olhos"); m.from_pydata(vs, [], fs); m.validate(); m.shade_smooth(); o = bpy.data.objects.new("olhos", m); bpy.context.collection.objects.link(o)
    if m.polygons[N * 3].normal.y > 0: m.flip_normals()
    c = np.ones((len(vs), 4), np.float32); c[:, :3] = cs; a = m.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); a.data.foreach_set("color", c.ravel()); m.color_attributes.active_color = a; material(o, "olhos", .07); return o
def grad(f, P, e=.0015): g = np.stack([f(P + V(*[e if i == j else 0 for i in range(3)])) - f(P - V(*[e if i == j else 0 for i in range(3)])) for j in range(3)], -1); return g / np.maximum(np.linalg.norm(g, axis=-1, keepdims=True), 1e-6)
def locks(name, n, long, col, H):
    """Cabelo em mechas finas: nascem no couro, seguem o pente e caem por cima do corpo."""
    body = (lambda P: np.minimum(H(P), torso(P) - .004)) if long else H
    a = rng.normal(size=(n * 9, 3)); a /= np.linalg.norm(a, axis=1, keepdims=True); P = (a * (.0745, .095, .086) + (0, .014, 1.672)).astype(np.float32)
    for _ in range(4): P = P - H(P)[:, None] * grad(H, P)
    P = P[(HAIRY(P) > .001) & (np.abs(P[:, 0]) < .083)][:n]; n = len(P); part = .016 if long else .03; s = np.where(P[:, 0] > part, 1., -1.); seg = 11 if long else 5; L = rng.uniform(.20, .275, n) if long else rng.uniform(.030, .058, n) * np.where(P[:, 2] > 1.70, 1.15, .62)
    lift = rng.uniform(.002, .013 if long else .010, n); W = rng.uniform(.0030, .0065, n) * (1.25 if long else .8); wave = rng.uniform(0, 6.28, n); tone_ = rng.uniform(.55, 1.6, n); roll = rng.normal(0, .35, n); Q, C, VV, FF = P.copy(), [], [], []; rows = []
    for i in range(seg + 1):
        t = i / seg; N_ = grad(body, Q); comb = np.stack([s * (.75 if long else .55), np.where(P[:, 1] < -.03, .75, .5), np.full(n, -.45)], -1); g = np.clip(t * (3.2 if long else .6), 0, 1)[..., None]; D = comb * (1 - g) + np.stack([s * .06 + .06 * np.sin(wave + t * 7), np.full(n, .10), np.full(n, -1.)], -1) * g
        D = D - N_ * np.maximum(-(D * N_).sum(-1, keepdims=True), 0) * 1.0 - N_ * np.maximum((D * N_).sum(-1, keepdims=True), 0) * (0 if long and t > .45 else 1); D /= np.linalg.norm(D, axis=-1, keepdims=True); S_ = np.cross(D, N_); S_ /= np.maximum(np.linalg.norm(S_, axis=-1, keepdims=True), 1e-6); S_ = S_ * np.cos(roll)[:, None] + N_ * np.sin(roll)[:, None]
        w = W * min(1, .55 + t * 3) * (1 - t ** 3 * .93); rows.append((Q - S_ * w[:, None], Q + S_ * w[:, None])); C.append(np.array(col) * (tone_ * (.62 + .55 * t))[:, None]); Q = (Q + D * (L / seg)[:, None]).astype(np.float32); want = lift * min(1, t * 4 + .3); d = body(Q); Q = (Q + grad(body, Q) * np.maximum(want - d, 0)[:, None]).astype(np.float32)
        if long: k = np.interp(Q[:, 2], [1.60, 1.655, 1.69, 1.715], [.074, .080, .062, 0]); Q[:, 0] = np.where(Q[:, 1] < -.005, s * np.maximum(np.abs(Q[:, 0]), k + lift * .6), Q[:, 0]); Q[:, 1] = np.where(Q[:, 2] < 1.67, np.maximum(Q[:, 1], -.045 + lift * 2), Q[:, 1])
    v = np.concatenate([np.concatenate(r) for r in rows]); c = np.ones((len(v), 4), np.float32); c[:, :3] = np.concatenate([np.concatenate([k, k]) for k in C]); f = []
    for i in range(seg): a0 = np.arange(n) + i * 2 * n; f += np.stack([a0, a0 + n, a0 + 3 * n, a0 + 2 * n], -1).tolist()
    m = bpy.data.meshes.new(name); m.from_pydata(v.tolist(), [], f); m.shade_smooth(); o = bpy.data.objects.new(name, m); bpy.context.collection.objects.link(o)
    if np.mean([p.normal.dot(p.center - Vector((0, .014, 1.62))) for p in list(m.polygons)[::7]]) < 0: m.flip_normals()
    k = m.color_attributes.new("Color", "FLOAT_COLOR", "POINT"); k.data.foreach_set("color", c.ravel()); m.color_attributes.active_color = k; material(o, name, .42); return o
def fists(P):  # a mesma mão esculpida de perto, caída ao lado do corpo e meio fechada
    d = None
    for s in (1, -1):
        w = WR(s); q = P - V(w[0], w[1], w[2] - .012); h = np.stack([q[..., 1], -q[..., 2], s * q[..., 0]], -1) / .94; b = np.maximum(h[..., 1] - .07, 0); h[..., 2] += 2.4 * b * b; l = np.maximum(flesh(h, False), -h[..., 1] - .035) * .94; d = l if d is None else np.minimum(d, l)
    return d
def pack(P):
    q = turn(P, (0, .17, 1.24), "X", .06); d = box(q, (0, .185, 1.235), (.165, .075, .235), .05) - (fold(P, 9, 8) - .5) * .014
    for s in (1, -1):
        for a, b in (((s * .1, .13, 1.44), (s * .1, .0, 1.5)), ((s * .1, 0, 1.5), (s * .1, -.13, 1.36)), ((s * .1, -.13, 1.36), (s * .13, -.13, 1.12)), ((s * .13, -.13, 1.12), (s * .15, .12, 1.03))): d = np.minimum(d, cap(P, a, b, .017))
    return np.minimum(d, cap(P, (-.12, -.145, 1.27), (.12, -.145, 1.27), .012))
def weigh_body(P):
    names = list(J); S = {"hips": ((0, 0, 1.03), (0, 0, .9)), "spine": ((0, 0, 1.12), (0, 0, 1.42)), "neck": ((0, .015, 1.5), (0, 0, 1.72))}
    for s, k in ((1, "l"), (-1, "r")): S["ua" + k] = (J["ua" + k], J["fa" + k]); w = np.array(WR(s)); S["fa" + k] = (J["fa" + k], w + (0, -.02, -.12)); S["th" + k] = (J["th" + k], J["sh" + k]); S["sh" + k] = (J["sh" + k], J["ft" + k]); S["ft" + k] = (J["ft" + k], (J["ft" + k][0], -.13, .04))
    fat = {"spine": .11, "hips": .09, "neck": .05}; W = np.stack([np.maximum(cap(P, *S[n], fat.get(n, .03)), .006) for n in names], -1) ** -4.
    x = P[:, 0]
    for i, n in enumerate(names):  # um lado do corpo não puxa o outro
        if n[-1] == "l" and n[:2] in ("ua", "fa", "th", "sh", "ft"): W[x < -.005, i] = 0
        if n[-1] == "r" and n[:2] in ("ua", "fa", "th", "sh", "ft"): W[x > .005, i] = 0
        if n[:2] in ("th", "sh", "ft"): W[P[:, 2] > 1.02, i] = 0
        if n[:2] in ("ua", "fa"): W[np.abs(x) < .15, i] *= .05
    return W
def person():
    parts = []; box_ = ((-.36, -.2, -.01), (.36, .3, 1.8))
    def add(n, f, t, col, rough, vox=.006, b=box_): o = sculpt(n, f, *b, vox, t); paint(o, lambda P: np.tile(col, (len(P), 1)) * (.75 + .5 * noise(P, 40))[:, None]); material(o, n, rough); parts.append((o, weigh_body(pts(o))))
    def neck(o):  # cabeça presa ao pescoço, sem puxar os braços
        z = pts(o)[:, 2]; k = np.clip((z - 1.43) / .09, 0, 1); k = k * k * (3 - 2 * k); W = np.zeros((len(z), len(J)), np.float32); W[:, 2] = k; W[:, 1] = 1 - k; return W
    lo_, hi_ = (-.345, -.19, .79), (.345, .19, 1.53); f = lambda P: torso(P, True); hi = sculpt("alta", f, lo_, hi_, .0019); paint(hi, cloth_color); lo = sculpt("casaco", f, lo_, hi_, .0035, 9000); bake(hi, lo, 1024, "casaco", .9, ((420, .0005), (1500, .0004)), .005); bpy.data.objects.remove(hi); parts.append((lo, weigh_body(pts(lo))))
    add("calca", pants, 4600, (.05, .06, .085), .9); add("sapato", shoes, 1600, (.03, .025, .02), .6, .005, ((-.2, -.2, -.01), (.2, .1, .2)))
    lo_, hi_ = (-.098, -.128, 1.40), (.098, .118, 1.765)
    for n, w in (("rosto", 0), ("rostoines", 1)):
        f = lambda P: head(P, True, w); hi = sculpt("alta", f, lo_, hi_, .00095); paint(hi, lambda P: face_color(P, w)); lo = sculpt(n, f, lo_, hi_, .0014, 9000); bake(hi, lo, 1024, n, .5, ((1300, .00012), (2600, .00006)), .002); bpy.data.objects.remove(hi); parts.append((lo, neck(lo)))
    for o in (eyes(), locks("cabelo", 1300, False, (.040, .027, .020), lambda P: head(P, False)), locks("cabelao", 1100, True, (.115, .082, .060), lambda P: head(P, False, 1))): parts.append((o, neck(o)))
    add("maos", fists, 5200, (.58, .345, .25), .55, .0021, ((-.34, -.14, .64), (.34, .08, .90))); add("mochila", pack, 3600, (.16, .19, .09), .8, .005, ((-.22, -.2, .95), (.22, .3, 1.56)))
    par = dict(hips=None, spine="hips", neck="spine", ual="spine", fal="ual", uar="spine", far="uar", thl="hips", shl="thl", ftl="shl", thr="hips", shr="thr", ftr="shr"); order = ["hips", "spine", "neck", "ual", "fal", "uar", "far", "thl", "shl", "ftl", "thr", "shr", "ftr"]
    assert order == list(J); return rig("person", [(n, par[n], J[n]) for n in order], parts)

# ---------- Veículos e o resto, frente em -y ----------
def heli():
    body = lambda P: smin(smin(ell(P, (0, -.6, 1.55), (.98, 2.05, 1.02)), box(P, (0, .9, 1.75), (.8, 1.2, .72), .45), .6), cap(P, (0, 1.8, 2.1), (0, 6.4, 2.45), .42, .15), .7)
    def pane(P):  # contorno dos vidros: para-brisa e duas janelas de cada lado
        x, y, z = np.abs(P[..., 0]), P[..., 1], P[..., 2]; front = np.maximum(np.maximum(y + 1.2 + (z - 1.6) * .25, 1.22 + (y + 2.6) * .16 - z), .03 - x)
        side = np.minimum.reduce([smax(np.maximum(np.abs(y - c) - w, np.abs(z - 1.86) - .3), .6 - x, .01) for c, w in ((-.72, .3), (.18, .42), (1.05, .28))]); return np.minimum(front, side)
    def steel(P):
        d = np.minimum(cap(P, (0, .3, 2.5), (0, .3, 3.05), .11), box(P, (0, .5, 2.55), (.42, 1., .3), .18)); d = np.minimum(d, box(P, (0, 6.45, 2.95), (.05, .34, .85), .04)); d = np.minimum(d, box(P, (0, 5.4, 2.4), (1.05, .2, .035), .03))
        for s in (1, -1):
            d = np.minimum(d, cap(P, (s * 1.05, -1.9, .06), (s * 1.05, 1.6, .06), .055)); d = np.minimum(d, cap(P, (s * 1.05, -1.9, .06), (s * 1.05, -2.25, .3), .055))
            for y in (-1.1, .9): d = np.minimum(d, cap(P, (s * 1.05, y, .06), (s * .55, y, .8), .045))
        return d
    f = lambda P: np.minimum(body(P) + .03 * np.exp(-(np.minimum(np.abs(np.abs(P[..., 1] - .55) - .62), 9) / .02) ** 2) * (np.abs(P[..., 0]) > .55) * (P[..., 2] > .75) * (P[..., 2] < 2.35), steel(P))
    o = sculpt("heli", f, (-1.25, -2.85, -.02), (1.25, 6.95, 3.9), .035, 13000)
    def col(P):
        c = np.where((steel(P) < .012)[:, None], [.05, .05, .055], np.where((P[:, 2] < 1.18)[:, None], [.72, .74, .74], [.62, .1, .03])); return c * (.86 + .22 * noise(P, 5))[:, None]
    paint(o, col); material(o, "heli", .32, .1)
    g = sculpt("vidro", lambda P: smax(np.abs(body(P) - .006) - .02, pane(P), .012), (-1.1, -2.85, .5), (1.1, 1.6, 2.7), .022, 7000); paint(g, lambda P: np.tile([.01, .014, .018], (len(P), 1))); material(g, "vidro", .06, .2)
def boat():
    def hull(P):
        y = P[..., 1]; t = np.clip((-y - .3) / 2.5, 0, 1); W = .82 * (1 - t ** 2.4) + .02; k = -.02 + .5 * t ** 2; x = np.abs(P[..., 0]); z = P[..., 2]; s = x - W * np.sqrt(np.clip((z - k) / .55, 0, 1.6)); out = np.maximum(np.maximum(s * .72, k - z), np.maximum(z - (.62 + .34 * t ** 2), y - 2.2))
        inn = np.maximum(np.maximum((s + .07) * .72, k + .1 - z), y - 2.12); d = smax(out, -inn, .02)
        for yy in (-.9, .4, 1.6): d = np.minimum(d, np.maximum(box(P, (0, yy, .42), (.8, .14, .025), .01), s))
        return d
    motor = lambda P: np.minimum(box(P, (0, 2.42, .95), (.17, .22, .2), .07), np.minimum(box(P, (0, 2.42, .4), (.06, .1, .5), .03), cap(P, (0, 2.3, .9), (.12, 1.75, .95), .02)))
    o = sculpt("boat", lambda P: np.minimum(hull(P), motor(P)), (-.95, -2.95, -.15), (.95, 2.7, 1.25), .016, 9000)
    paint(o, lambda P: np.where((motor(P) < .008)[:, None], [.03, .03, .035], np.where((P[:, 2] > .5)[:, None], [.05, .2, .22], np.where((P[:, 2] < .12)[:, None], [.35, .07, .04], [.62, .6, .5]))) * (.6 + .6 * noise(P, 9))[:, None]); material(o, "boat", .6)
def seat():
    def cloth(P):
        q = turn(P, (0, .18, .42), "X", -.16); d = box(P, (0, -.06, .42), (.215, .235, .075), .055) - .012 * np.cos(P[..., 0] * 9) ; b = box(q, (0, .235, .8), (.215, .062, .36), .055); b = smin(b, box(q, (0, .2, 1.06), (.175, .055, .115), .05), .03)
        for s in (1, -1): b = smin(b, box(q, (s * .185, .2, .72), (.035, .055, .26), .03), .03)
        for z in (.62, .78, .92): b = b + .011 * np.exp(-((q[..., 2] - z) / .011) ** 2)
        return np.minimum(d, b) - (noise(P, 14) - .5) * .008
    def frame(P):
        d = box(P, (0, .03, .33), (.2, .2, .02), .01)
        for s in (1, -1): d = np.minimum(d, np.minimum(box(P, (s * .245, -.02, .62), (.028, .21, .02), .016), np.minimum(box(P, (s * .245, .12, .48), (.014, .05, .15), .012), np.minimum(cap(P, (s * .17, -.12, .02), (s * .17, -.05, .33), .016), cap(P, (s * .17, .2, .02), (s * .17, .1, .33), .016)))))
        q = turn(P, (0, .18, .42), "X", -.16); return np.minimum(d, np.minimum(box(q, (0, .308, .72), (.19, .016, .29), .014), box(q, (0, .325, .8), (.17, .012, .12), .01)))
    o = sculpt("seat", lambda P: np.minimum(cloth(P), frame(P)), (-.3, -.33, 0), (.3, .56, 1.25), .0075, 5200); cl = V(.06, .1, .17)
    paint(o, lambda P: np.where((frame(P) < cloth(P))[:, None], [.23, .22, .2], np.where(((turn(P, (0, .18, .42), "X", -.16)[:, 2] > .99) & (P[:, 1] < .42) & (np.abs(P[:, 0]) < .15))[:, None], [.62, .6, .54], [.06, .1, .17])) * (.72 + .5 * noise(P, 60))[:, None]); material(o, "seat", .85)
def crab():
    sh = lambda P: smax(ell(P, (0, 0, .055), (.075, .05, .026)), -(P[..., 2] - .03), .01)
    def f(P):
        d = sh(P)
        for s in (1, -1):
            for i, y in enumerate((-.012, .006, .022, .036)): k = (s * .125, y * 2.2, .075); d = smin(d, np.minimum(cap(P, (s * .06, y, .045), k, .0075, .006), cap(P, k, (s * .165, y * 3, .0), .006, .0022)), .004)
            e = (s * .1, -.055, .05); c = (s * .062, -.105, .055); d = smin(d, np.minimum(cap(P, (s * .06, -.028, .05), e, .008), cap(P, e, c, .009, .017)), .005); d = np.minimum(d, np.minimum(cap(P, c, (s * .03, -.142, .06), .012, .003), cap(P, (s * .066, -.112, .055), (s * .052, -.15, .055), .009, .003))); d = np.minimum(d, cap(P, (s * .022, -.044, .06), (s * .026, -.052, .085), .003, .0052))
        return d - (noise(P, 160) - .5) * .0015
    o = sculpt("crab", f, (-.18, -.165, -.005), (.18, .13, .1), .0022, 2600); paint(o, lambda P: np.where((P[:, 2] > .079)[:, None] & (np.abs(P[:, :1]) < .035), [.01, .01, .01], np.array([.42, .085, .03]) * (.5 + 1. * noise(P, 60))[:, None])); material(o, "crab", .4)

bpy.ops.wm.read_factory_settings(use_empty=True)
part = sys.argv[-1]; globals()[part](); os.makedirs(OUT, exist_ok=True); OUT += part + ".glb"
bpy.ops.object.select_all(action="SELECT")
bpy.ops.export_scene.gltf(filepath=OUT, export_format="GLB", use_selection=True, export_image_format="WEBP", export_image_quality=85, export_animations=False, export_vertex_color="MATERIAL")
print("SAIDA", part, round(os.path.getsize(OUT) / 1e6, 2), "MB", {o.name: tris(o) for o in bpy.data.objects if o.type == "MESH"})
