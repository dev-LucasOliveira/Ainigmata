"""Reduz os modelos escaneados (assets-src/polyhaven) para o peso de um jogo de navegador.
Uso: Blender -b -P blender/optimize.py -- nature|props|textures
"""
import bpy, sys, os, random
import numpy as np
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC, OUT = ROOT + "/assets-src/polyhaven/", ROOT + "/public/"
# nome no jogo: (modelo, partes ou None, triângulos, lado da textura)
NATURE = {
    "dead_trunk": ("dead_tree_trunk_02", None, 4500, 1024), "roots": ("root_cluster_01", None, 5000, 1024),
    "fern_a": ("fern_02", ["fern_02_b"], 2400, 1024), "fern_b": ("fern_02", ["fern_02_c"], 2300, 1024), "fern_c": ("fern_02", ["fern_02_a"], 800, 1024),
    "bush_a": ("pachira_aquatica_01", ["pachira_aquatica_01_bark_c", "pachira_aquatica_01_leaves_c"], 6500, 1024),
    "bush_b": ("pachira_aquatica_01", ["pachira_aquatica_01_bark_d", "pachira_aquatica_01_leaves_d"], 8000, 1024),
    "weed": ("shrub_03", ["shrub_03_a"], 1100, 512),
    "branch_a": ("dry_branches_medium_01", ["dry_branches_medium_01_a"], 1300, 512), "branch_b": ("dry_branches_medium_01", ["dry_branches_medium_01_b"], 1100, 512),
    **{f"rock_{i}": ("rock_moss_set_01", [f"rock_moss_set_01_rock0{i}"], 2600, 1024) for i in (1, 3, 4, 5)},
}
PROPS = {
    "jacket": ("life_jacket", None, 7000, 1024), "torch": ("vintage_flashlight", None, 7000, 1024),
    "suitcase": ("vintage_suitcase", ["vintage_suitcase_01"], 6500, 1024), "firepit": ("stone_fire_pit", None, 3900, 1024),
    "radio": ("vintage_radio_transceiver", None, 24000, 1024), "generator": ("portable_generator", None, 15000, 1024),
    "crate_a": ("old_military_crate", ["old_military_crate_lid_a", "old_military_crate_loop_a", "old_military_crate_latch_a", "old_military_crate_cloth_a", "old_military_crate_a"], 7000, 1024),
    "desk": ("metal_office_desk", None, 6900, 1024), "chair": ("painted_wooden_chair_02", None, 1300, 1024),
    "sconce": ("industrial_caged_sconce", ["industrial_caged_sconce_a"], 4000, 512),
    "clock": ("wall_clock", ["wall_clock"], 3400, 512), "clock_h": ("wall_clock", ["wall_clock_hours_hand"], 99, 512), "clock_m": ("wall_clock", ["wall_clock_minute_hand"], 99, 512),
    "cassette": ("cassette_player", None, 4900, 512), "binder": ("binder_notebook", ["binder_notebook"], 5000, 1024),
    "shelf": ("steel_frame_shelves_01", None, 4400, 512), "bed": ("old_bed_frame", None, 11000, 1024),
    "lamp": ("vintage_oil_lamp", None, 7300, 512), "barrel": ("Barrel_01", None, 2700, 1024), "wheelchair": ("wheelchair_01", None, 11000, 1024),
}
tris = lambda o: sum(len(p.vertices) - 2 for p in o.data.polygons)

def load(asset):
    old = set(bpy.data.objects); imgs = set(bpy.data.images)
    bpy.ops.import_scene.gltf(filepath=f"{SRC}{asset}/{asset}.gltf")
    for o in bpy.data.objects:
        if o not in old and o.type == "MESH" and o.data.users > 1: o.data = o.data.copy()
    return [o for o in bpy.data.objects if o not in old], [i for i in bpy.data.images if i not in imgs]

def only(objs):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs: o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]

def decimate(o, target):
    n = tris(o)
    if n > target * 1.05:
        only([o]); m = o.modifiers.new("d", "DECIMATE"); m.ratio = target / n; bpy.ops.object.modifier_apply(modifier="d")

def bake(objs, name):
    for o in objs:
        w = o.matrix_world.copy(); o.parent = None; o.matrix_world = w
    only(objs); bpy.ops.object.make_single_user(object=True, obdata=True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    if len(objs) > 1: bpy.ops.object.join()
    o = bpy.context.object; o.name = o.data.name = name; return o

def shrink(imgs, side):
    for i in imgs:
        if i.size[0] > side: i.scale(side, side)

def thin_leaves(o, keep, grow, target):
    """Mantém uma amostra das folhas e as aumenta: mesma massa de copa com uma fração do peso."""
    me = o.data; nv = len(me.vertices); co = np.empty(nv*3, np.float32); me.vertices.foreach_get("co", co); co = co.reshape(-1, 3)
    e = np.empty(len(me.edges)*2, np.int32); me.edges.foreach_get("vertices", e); e = e.reshape(-1, 2)
    lab = np.arange(nv)
    while True:
        m = np.minimum(lab[e[:, 0]], lab[e[:, 1]]); new = lab.copy()
        np.minimum.at(new, e[:, 0], m); np.minimum.at(new, e[:, 1], m); new = new[new]
        if (new == lab).all(): break
        lab = new
    ids, inv = np.unique(lab, return_inverse=True); print("  folhas:", len(ids))
    pick = np.random.default_rng(417).random(len(ids)) < (keep if keep < 1 else keep / len(ids))
    cnt = np.bincount(inv); c = np.stack([np.bincount(inv, co[:, k]) / cnt for k in range(3)], 1)
    co = c[inv] + (co - c[inv]) * grow; me.vertices.foreach_set("co", co.ravel())
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bm.verts.ensure_lookup_table(); drop = ~pick[inv]
    bmesh.ops.delete(bm, geom=[bm.verts[i] for i in np.nonzero(drop)[0]], context="VERTS"); bm.to_mesh(me); bm.free()
    decimate(o, target)

def tree(asset, name, keep, grow, t_leaf, t_branch, t_trunk):
    objs, imgs = load(asset); shrink(imgs, 1024)
    o = next(x for x in objs if x.type == "MESH"); only([o])
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="MATERIAL"); bpy.ops.object.mode_set(mode="OBJECT")
    parts = list(bpy.context.selected_objects)
    for p in parts:
        m = p.data.materials[p.data.polygons[0].material_index].name
        if "leaves" in m: thin_leaves(p, keep, grow, t_leaf)
        else: decimate(p, t_branch if "branches" in m else t_trunk)
    return bake(parts, name)

def lod(src, share, grow, t_leaf, t_wood):
    """Versão leve da mesma planta: para longe e para projetar sombra."""
    o = src.copy(); o.data = src.data.copy(); bpy.context.collection.objects.link(o); only([o])
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.mesh.separate(type="MATERIAL"); bpy.ops.object.mode_set(mode="OBJECT")
    parts = list(bpy.context.selected_objects)
    for p in parts:
        leaf = any(k in p.data.materials[p.data.polygons[0].material_index].name for k in ("leaves", "fern"))
        thin_leaves(p, share, grow, t_leaf) if leaf else decimate(p, t_wood)
    return bake(parts, src.name + "_far")

def export(path, keep):
    for m in {s.material for o in keep for s in o.material_slots if s.material}:  # brilho especular em textura: pesa, e em 1 canal o WEBP não grava
        for n in m.node_tree.nodes:
            if n.type == "BSDF_PRINCIPLED":
                for i in n.inputs:
                    if i.name.startswith("Specular"):
                        for l in list(i.links): m.node_tree.links.remove(l)
    only(keep)
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_image_format="WEBP", export_image_quality=78, export_animations=False)
    print("SAIDA", os.path.basename(path), round(os.path.getsize(path)/1e6, 2), "MB", {o.name: tris(o) for o in keep})

def group(specs):
    done = []
    for asset in dict.fromkeys(s[0] for s in specs.values()):
        objs, imgs = load(asset); mine = {k: v for k, v in specs.items() if v[0] == asset}
        shrink(imgs, max(v[3] for v in mine.values()))
        meshes = {o.name: o for o in objs if o.type == "MESH"}  # join() invalida referências: retiramos o que já foi usado
        for name, (_, parts, target, _) in mine.items():
            names = [n for n in meshes if parts is None or n in parts or (name == "suitcase" and n.startswith(parts[0]))]
            ms = [meshes.pop(n) for n in names]
            total = sum(map(tris, ms))
            for o in ms: decimate(o, max(12, target * tris(o) / total))
            done.append(bake(ms, name))
    return done

bpy.ops.wm.read_factory_settings(use_empty=True)
job = sys.argv[-1]
if job == "nature":
    t = [tree("island_tree_01", "tree_a", 3000, 3.6, 10000, 5000, 3500), tree("island_tree_02", "tree_b", 2400, 3.6, 8000, 4200, 3000)]
    t += group(NATURE); by = {o.name: o for o in t}
    t += [lod(by[n], .4, 1.55, 2200, 900) for n in ("tree_a", "tree_b", "bush_a", "bush_b")]
    export(OUT + "models/nature.glb", t)
elif job == "props": export(OUT + "models/props.glb", group(PROPS))
else:
    S = bpy.context.scene.render.image_settings
    for a in ("damp_beach_sand_02", "mud_forest", "forest_leaves_02", "concrete_wall_008", "damaged_concrete_floor", "rusty_metal_02"):
        for k in ("Diffuse", "nor_gl", "arm"):
            i = bpy.data.images.load(f"{SRC}{a}/{k}.jpg"); i.file_format = "WEBP"; i.save(filepath=f"{OUT}tex/{a}_{k}.webp", quality=80)
    for a in ("satara_night_no_lamps", "approaching_storm"):
        i = bpy.data.images.load(f"{SRC}{a}/{a}.hdr"); p = np.empty(i.size[0]*i.size[1]*4, np.float32); i.pixels.foreach_get(p)
        lum = np.percentile(p.reshape(-1, 4)[:, :3], 90); p.reshape(-1, 4)[:, :3] *= .75 / lum
        q = p.reshape(-1, 4); q[:, :3] = np.clip(q[:, :3] / (1 + q[:, :3] * .25), 0, 1) ** (1/2.2); q[:, 3] = 1
        o = bpy.data.images.new(a, i.size[0], i.size[1]); o.colorspace_settings.name = "Non-Color"; o.pixels.foreach_set(p); o.file_format = "JPEG"; o.save(filepath=f"{OUT}tex/{a}.jpg", quality=82)
    print("SAIDA texturas")
