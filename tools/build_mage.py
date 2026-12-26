"""Convert high-poly sculpted wizard FBX into a game-ready rigged & animated GLB
optimized for GTX 1650 (60 fps Three.js WebGL2 / HDR bloom).

Pipeline:
1. Import FBX, remove Camera/Light and separate staff meshes (Object_83/84/85).
2. Weld chunk seam doubles, separate into clean loose components.
3. Classify every component into semantic material/rig groups:
   hat, head/skin, scarf, cape, tunic, trousers, sleeves, cuffs, hands,
   belt, satchel, boots, trim/glow.
4. Decimate per-group to ~24k-32k total triangles while preserving silhouette.
5. Normalize scale (~1.80 m head top, ~2.15 m hat tip), feet at Z=0, centered.
6. Assign rich Sigilfall PBR materials (navy-slate, charcoal leather, bronze metal, cyan glow).
7. Build humanoid Armature + Cape & Scarf chain bones with clean analytic skin weights.
8. Author looping & one-shot animations:
   Idle, Run, Dash, Hit,
   Cast_Starfall, Cast_Singularity, Cast_Stormstep,
   Cast_TitanHand, Cast_TimeFracture, Cast_Skybreak.
9. Export public/models/mage.glb and render preview poses to renders/wizard_*.png.
"""
import math
import os
import bpy  # type: ignore[import-not-found]
import bmesh  # type: ignore[import-not-found]
from mathutils import Vector, Euler  # type: ignore[import-not-found]

FBX_PATH = r"C:\Users\hp\.gemini\antigravity\brain\eca99c07-fb36-484c-ba8b-0c1b0b292663\scratch\Untitled.fbx"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_GLB = os.path.join(ROOT, "public", "models", "mage.glb")
OUT_BLEND = os.path.join(ROOT, "renders", "mage_wizard.blend")
RENDER_DIR = os.path.join(ROOT, "renders")

os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

# Raw normalization constants derived from analyze_mage.py
RAW_Z_MIN = -1.1131
RAW_Y_CENTER = -0.115
RAW_SCALE = 0.755  # 1.80 m to top of head; ~2.15 m to tip of hat

def norm_pt(x, y, z):
    return Vector((x * RAW_SCALE, (y - RAW_Y_CENTER) * RAW_SCALE, (z - RAW_Z_MIN) * RAW_SCALE))

def srgb(hex_color):
    h = hex_color.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)

def make_mat(name, hex_color, metallic=0.0, roughness=0.75, emit=None, emit_strength=0.0):
    mat = bpy.data.materials.new(name)
    if not mat.node_tree:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*srgb(hex_color), 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*srgb(emit), 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    return mat

def clamp01(v):
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)

def smoothstep(a, b, x):
    t = clamp01((x - a) / (b - a)) if abs(b - a) > 1e-6 else (1.0 if x >= b else 0.0)
    return t * t * (3.0 - 2.0 * t)

def bbox_of(obj):
    xs = [v.co.x for v in obj.data.vertices]
    ys = [v.co.y for v in obj.data.vertices]
    zs = [v.co.z for v in obj.data.vertices]
    return (min(xs), max(xs)), (min(ys), max(ys)), (min(zs), max(zs))

def classify_part(obj, polys):
    """Return (group_name, mat_key, decimate_target_polys) using raw coordinates."""
    (x0, x1), (y0, y1), (z0, z1) = bbox_of(obj)
    cx = 0.5 * (x0 + x1)
    cz = 0.5 * (z0 + z1)
    sx = x1 - x0
    sy = y1 - y0
    sz = z1 - z0
    ax = abs(cx)

    # Big signature pieces (identified directly from analyze_mage.py)
    if polys > 90000 and z0 > 1.00:
        return ("hat", "hat", 3600)
    if polys > 60000 and z0 > 0.65 and z1 < 1.32 and ax < 0.05:
        return ("head", "skin", 2800)
    if polys > 100000 and z0 < -0.50 and z1 > 0.15:
        return ("trousers", "trousers", 3200)
    if polys > 60000 and z0 < -0.15 and z1 > 0.85:
        return ("tunic", "tunic", 3000)
    if polys > 40000 and 0.10 < z0 < 0.25 and z1 < 0.45:
        return ("belt", "leather", 1400)
    if polys > 28000 and z1 < -0.60 and x0 > 0.05:
        return ("boots", "leather", 1600)
    if polys > 28000 and z1 < -0.60 and x1 < -0.05:
        return ("boots", "leather", 1600)
    # Keep explicit arm/hand bounds caught cleanly before generic fallbacks
    if polys > 6000 and z0 > -0.16 and z1 < 0.28 and x0 > 0.48:
        return ("hands", "leather_dark", 1100)
    if polys > 6000 and z0 > -0.16 and z1 < 0.28 and x1 < -0.48:
        return ("hands", "leather_dark", 1100)
    if polys > 24000 and z0 > 0.10 and z1 > 0.70 and cx < -0.15:
        return ("sleeves", "tunic", 1400)
    if polys > 24000 and z0 > 0.10 and z1 > 0.70 and cx > 0.15:
        return ("sleeves", "tunic", 1400)
    if polys > 12000 and y1 > 0.55 and z0 < -0.40:
        return ("scarf", "scarf", 1400)
    if polys > 8000 and sx > 0.90 and z0 < -0.70 and z1 > 0.95:
        return ("cape", "cape", 2400)
    if polys > 10000 and x0 > 0.18 and z0 > -0.25 and z1 < 0.15:
        return ("satchel", "leather", 1000)

    # Cuffs, wrists, hands, gloves, and floating wrist rivets (character left/right)
    if ax > 0.44 and -0.22 < cz < 0.36:
        if polys > 4000:
            # Actual hands/gloves and leather cuffs
            if z1 < 0.27:
                return ("hands", "leather_dark", min(polys, 950))
            return ("hands", "leather", min(polys, 700))
        if sz < 0.08 and z0 > 0.14:
            return ("hands", "glow", min(polys, 140))
        if polys < 1200 and z0 < 0.12:
            return ("hands", "leather_dark", min(polys, 180))
        return ("hands", "metal", min(polys, 180))

    # Secondary large details on hat & bangs under brim
    if z0 > 1.05:
        # Keep bangs/forehead pieces under the hat brim as crisp silver hair (not glowing cyan flecks!)
        if ax < 0.16 and z0 < 1.18 and y0 < -0.05:
            return ("head", "hair", min(polys, 300))
        # Hat stitches / runes -> glowing cyan arcane accents
        if sy < 0.16 and sx < 0.22 and (ax > 0.14 or z0 >= 1.18):
            return ("hat", "glow", min(polys, 260))
        return ("hat", "metal", min(polys, 300))

    if z0 > 0.72 and z1 < 1.30 and ax < 0.16:
        # Keep hair/under-brim dark silver or scarf instead of glowing flecks
        if polys > 2000 and z0 > 0.95:
            return ("head", "hair", 450)
        return ("head", "scarf", min(polys, 320))

    # Satchel area (character left = +X)
    if 0.16 < x0 and x1 < 0.48 and -0.26 < z0 < 0.18 and z1 < 0.22:
        if polys < 5000 and sz < 0.16 and sy < 0.14:
            return ("satchel", "metal", min(polys, 200))
        return ("satchel", "leather", min(polys, 450))

    # Small glowing clasps / studs on cape bottom corners
    if z0 < -0.55 and z1 < -0.40 and ax > 0.30 and polys < 1600:
        return ("cape", "glow", min(polys, 120))

    # Cape outer flaps / back scarf strips
    if y1 > 0.25 and z0 < 0.10:
        if ax < 0.12 and y1 > 0.35:
            return ("scarf", "scarf", min(polys, 400))
        return ("cape", "cape", min(polys, 700))

    # Lower front/side coat tails
    if -0.70 < z0 < -0.10 and z1 > 0.10 and polys > 2500:
        return ("tunic", "tunic", min(polys, 700))

    # Cuffs & wrists (also handle edge case where cz <= 0.36 already caught above)
    if ax > 0.44 and -0.22 < z0 < 0.34 and z1 < 0.38:
        return ("hands", "leather_dark", min(polys, 650))

    # Belt buckle & studs / collar clasps
    if 0.12 < cz < 0.42 and ax < 0.28:
        if polys < 4000 and (sx < 0.10 or sz < 0.10):
            return ("belt", "metal", min(polys, 180))
        return ("belt", "leather", min(polys, 380))

    # Boots: soles, heels, buckles, laces
    if cz < -0.60:
        if z1 < -0.95:
            return ("boots", "leather_dark", min(polys, 380))
        if sz < 0.09 and ax > 0.18 and polys < 4500:
            return ("boots", "metal", min(polys, 180))
        if cz > -0.82 and sy < 0.08 and polys < 2200:
            return ("boots", "glow", min(polys, 120))
        return ("boots", "leather", min(polys, 380))

    # Everything else: small trim/buttons -> bronze metal or dark tunic
    if sz < 0.10 and sx < 0.10 and sy < 0.10:
        return ("tunic", "metal", min(polys, 160))
    return ("tunic", "tunic", min(polys, 450))

def decimate_to(obj, target_polys):
    cur = len(obj.data.polygons)
    if cur <= target_polys or cur < 64:
        return
    ratio = max(0.02, min(1.0, target_polys / float(cur)))
    mod = obj.modifiers.new("Dec", "DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = ratio
    mod.use_collapse_triangulate = False
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)

def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=FBX_PATH, automatic_bone_orientation=False)

    # Remove Camera, Light, and the 3 staff meshes
    STAFF = {"Object_83", "Object_84", "Object_85"}
    for ob in list(bpy.data.objects):
        if ob.type in {"CAMERA", "LIGHT"} or ob.name in STAFF:
            bpy.data.objects.remove(ob, do_unlink=True)

    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    raw = bpy.context.view_layer.objects.active
    raw.name = "Mage_Src"
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    for ob in list(bpy.data.objects):
        if ob.type == "EMPTY":
            bpy.data.objects.remove(ob, do_unlink=True)

    # Weld chunk seams cleanly
    bm = bmesh.new()
    bm.from_mesh(raw.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0002)
    bm.to_mesh(raw.data)
    bm.free()
    raw.data.update()

    # Separate loose parts
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.separate(type="LOOSE")
    bpy.ops.object.mode_set(mode="OBJECT")

    loose = [o for o in bpy.data.objects if o.type == "MESH"]

    # Create Sigilfall PBR materials
    MATS = {
        "hat":          make_mat("M_Hat", "#1b2436", metallic=0.05, roughness=0.80),
        "cape":         make_mat("M_Cape", "#182032", metallic=0.08, roughness=0.78),
        "tunic":        make_mat("M_Tunic", "#232b3d", metallic=0.06, roughness=0.82),
        "trousers":     make_mat("M_Trousers", "#171c29", metallic=0.03, roughness=0.86),
        "scarf":        make_mat("M_Scarf", "#2f3d56", metallic=0.05, roughness=0.76),
        "leather":      make_mat("M_Leather", "#2a2321", metallic=0.10, roughness=0.50),
        "leather_dark": make_mat("M_LeatherDark", "#181517", metallic=0.12, roughness=0.45),
        "metal":        make_mat("M_Metal", "#6e6a66", metallic=0.88, roughness=0.30),
        "skin":         make_mat("M_Skin", "#c09176", metallic=0.0, roughness=0.56),
        "hair":         make_mat("M_Hair", "#cbd4e2", metallic=0.12, roughness=0.42),
        "glow":         make_mat("M_CyanGlow", "#145364", metallic=0.1, roughness=0.25,
                                 emit="#3ce6ff", emit_strength=3.6),
    }

    # Drop microscopic orphan noise (< 8 polys) and classify the rest
    groups = {}
    dropped = 0
    for ob in loose:
        p = len(ob.data.polygons)
        if p < 8:
            bpy.data.objects.remove(ob, do_unlink=True)
            dropped += 1
            continue
        grp, mat_key, target_p = classify_part(ob, p)
        # Keep material slot clean
        ob.data.materials.clear()
        ob.data.materials.append(MATS[mat_key])
        # Decimate per part only when large
        if p > target_p:
            decimate_to(ob, target_p)
        groups.setdefault(grp, []).append(ob)

    print(f"CLASSIFIED dropped={dropped} groups={ {k: len(v) for k, v in groups.items()} }")

    # Join each semantic group into one clean object so skinning & weighting stay rock-solid
    group_objs = {}
    for grp, objs in groups.items():
        bpy.ops.object.select_all(action="DESELECT")
        for o in objs:
            o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        if len(objs) > 1:
            bpy.ops.object.join()
        gobj = bpy.context.view_layer.objects.active
        gobj.name = f"Mage_{grp}"
        # Normalize position & scale
        for v in gobj.data.vertices:
            v.co = norm_pt(v.co.x, v.co.y, v.co.z)
        for poly in gobj.data.polygons:
            poly.use_smooth = True
        gobj.data.update()
        group_objs[grp] = gobj

    # Post-join GTX 1650 budget cap (~32k total tris, crisp silhouettes & fast WebGL skinning)
    GROUP_CAPS = {
        "hat": 4200,
        "head": 2800,
        "cape": 3200,
        "scarf": 1200,
        "tunic": 4800,
        "sleeves": 2200,
        "hands": 3600,
        "belt": 2600,
        "satchel": 2200,
        "trousers": 3000,
        "boots": 4600,
    }
    for grp, o in group_objs.items():
        cap = GROUP_CAPS.get(grp, 3000)
        if len(o.data.polygons) > cap:
            decimate_to(o, cap)
        o.data.update()
        o.data.calc_loop_triangles()

    total_polys = sum(len(o.data.polygons) for o in group_objs.values())
    print(f"POST_CAP total_polys={total_polys}")
    for grp, o in group_objs.items():
        o.data.calc_loop_triangles()
        print(f"  {o.name:16s} verts={len(o.data.vertices):6d} tris={len(o.data.loop_triangles):6d}")

    # Shift all groups slightly if min Z != 0
    z_floor = min(v.co.z for o in group_objs.values() for v in o.data.vertices)
    for o in group_objs.values():
        for v in o.data.vertices:
            v.co.z -= z_floor
        o.data.update()

    # Check final heights
    z_top = max(v.co.z for o in group_objs.values() for v in o.data.vertices)
    head_top = max(v.co.z for v in group_objs["head"].data.vertices)
    print(f"FINAL_HEIGHTS head_top={head_top:.3f}m hat_tip={z_top:.3f}m total_tris={sum(len(o.data.loop_triangles) for o in group_objs.values())}")

    # ------------------------------------------------------------------------
    # Build Armature (aligned to normalized mage landmarks)
    # In Blender: -Y is forward, +Z is up, +X is character LEFT (.L), -X is RIGHT (.R)
    # ------------------------------------------------------------------------
    def P(rx, ry, rz):
        p = norm_pt(rx, ry, rz)
        p.z -= z_floor
        return p

    arm_data = bpy.data.armatures.new("MageArmature")
    arm_obj = bpy.data.objects.new("MageArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones
    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = head
        b.tail = tail
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    # Spine
    add_bone("Hips",  P(0, -0.10, 0.14), P(0, -0.10, 0.34))
    add_bone("Spine", P(0, -0.10, 0.34), P(0, -0.11, 0.56), "Hips", True)
    add_bone("Chest", P(0, -0.11, 0.56), P(0, -0.12, 0.84), "Spine", True)
    add_bone("Neck",  P(0, -0.13, 0.84), P(0, -0.14, 0.96), "Chest", True)
    add_bone("Head",  P(0, -0.14, 0.96), P(0, -0.14, 1.24), "Neck", True)

    # Arms (character LEFT = +X, RIGHT = -X)
    for s, tag in ((1, "L"), (-1, "R")):
        add_bone(f"Shoulder.{tag}", P(s*0.06, -0.11, 0.78), P(s*0.18, -0.11, 0.76), "Chest", False)
        add_bone(f"UpperArm.{tag}", P(s*0.18, -0.11, 0.76), P(s*0.39, -0.11, 0.50), f"Shoulder.{tag}", True)
        add_bone(f"Forearm.{tag}",  P(s*0.39, -0.11, 0.50), P(s*0.58, -0.11, 0.24), f"UpperArm.{tag}", True)
        add_bone(f"Hand.{tag}",     P(s*0.58, -0.11, 0.24), P(s*0.66, -0.11, 0.08), f"Forearm.{tag}", True)

    # Legs
    for s, tag in ((1, "L"), (-1, "R")):
        add_bone(f"Thigh.{tag}", P(s*0.15, -0.11, 0.14), P(s*0.19, -0.11, -0.45), "Hips", False)
        add_bone(f"Shin.{tag}",  P(s*0.19, -0.11, -0.45), P(s*0.21, -0.10, -0.96), f"Thigh.{tag}", True)
        add_bone(f"Foot.{tag}",  P(s*0.21, -0.10, -0.96), P(s*0.22, -0.24, -1.06), f"Shin.{tag}", True)
        add_bone(f"Toe.{tag}",   P(s*0.22, -0.24, -1.06), P(s*0.22, -0.32, -1.07), f"Foot.{tag}", True)

    # Cape chain (back)
    add_bone("Cape_1", P(0, 0.02, 0.76), P(0, 0.12, 0.24), "Chest", False)
    add_bone("Cape_2", P(0, 0.12, 0.24), P(0, 0.20, -0.30), "Cape_1", True)
    add_bone("Cape_3", P(0, 0.20, -0.30), P(0, 0.27, -0.82), "Cape_2", True)

    # Scarf tail chain (back center ribbon)
    add_bone("Scarf_1", P(0, 0.06, 0.86), P(0, 0.28, 0.34), "Chest", False)
    add_bone("Scarf_2", P(0, 0.28, 0.34), P(0, 0.48, -0.18), "Scarf_1", True)
    add_bone("Scarf_3", P(0, 0.48, -0.18), P(0, 0.66, -0.66), "Scarf_2", True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Helper to compute bone head Z values in normalized coords
    bone_z = {b.name: b.head_local.z for b in arm_data.bones}

    # Pre-create clean vertex groups and assign analytic weights (zero bleeding!)
    def set_weights(obj, grp_name):
        all_bones = [b.name for b in arm_data.bones]
        vgs = {bn: obj.vertex_groups.new(name=bn) for bn in all_bones}

        def add_w(vi, bone, w):
            if w > 0.002:
                vgs[bone].add([vi], min(1.0, w), "REPLACE")

        def normalize_and_set(vi, weights):
            tot = sum(w for w in weights.values() if w > 0.002)
            if tot <= 1e-6:
                add_w(vi, "Hips", 1.0)
                return
            for bn, w in weights.items():
                if w > 0.002:
                    add_w(vi, bn, w / tot)

        me = obj.data
        z_hips = bone_z["Hips"]
        z_spine = bone_z["Spine"]
        z_chest = bone_z["Chest"]
        z_neck = bone_z["Neck"]
        z_head = bone_z["Head"]
        z_kn = bone_z["Shin.L"]
        z_an = bone_z["Foot.L"]
        z_toe = bone_z["Toe.L"]
        x_sh = abs(arm_data.bones["UpperArm.L"].head_local.x)
        x_el = abs(arm_data.bones["Forearm.L"].head_local.x)
        x_wr = abs(arm_data.bones["Hand.L"].head_local.x)

        for v in me.vertices:
            x, y, z = v.co.x, v.co.y, v.co.z
            ax = abs(x)
            tag = "L" if x >= 0 else "R"

            if grp_name == "hat":
                add_w(v.index, "Head", 1.0)
            elif grp_name == "head":
                t = smoothstep(z_neck - 0.03, z_head + 0.02, z)
                normalize_and_set(v.index, {"Chest": (1-t)*0.3, "Neck": (1-t)*0.7, "Head": t})
            elif grp_name == "satchel":
                t = smoothstep(z_hips + 0.06, z_hips - 0.14, z)
                normalize_and_set(v.index, {"Hips": 1.0 - 0.35*t, "Thigh.L": 0.35*t})
            elif grp_name == "cape":
                if z > z_chest + 0.06:
                    normalize_and_set(v.index, {"Chest": 0.78, "Cape_1": 0.22})
                elif z > bone_z["Cape_2"]:
                    t = smoothstep(bone_z["Cape_1"], bone_z["Cape_2"], z)
                    normalize_and_set(v.index, {"Chest": (1-t)*0.35, "Cape_1": 1 - 0.5*t, "Cape_2": t*0.5})
                elif z > bone_z["Cape_3"]:
                    t = smoothstep(bone_z["Cape_2"], bone_z["Cape_3"], z)
                    normalize_and_set(v.index, {"Cape_1": (1-t)*0.35, "Cape_2": 1-t*0.65, "Cape_3": t*0.65})
                else:
                    t = smoothstep(bone_z["Cape_3"], 0.10, z)
                    normalize_and_set(v.index, {"Cape_2": (1-t)*0.3, "Cape_3": 0.7 + 0.3*t})
            elif grp_name == "scarf":
                if z > bone_z["Scarf_1"] - 0.02 and y < 0.10:
                    normalize_and_set(v.index, {"Neck": 0.5, "Chest": 0.5})
                elif z > bone_z["Scarf_2"]:
                    t = smoothstep(bone_z["Scarf_1"], bone_z["Scarf_2"], z)
                    normalize_and_set(v.index, {"Chest": (1-t)*0.3, "Scarf_1": 1-0.55*t, "Scarf_2": 0.55*t})
                elif z > bone_z["Scarf_3"]:
                    t = smoothstep(bone_z["Scarf_2"], bone_z["Scarf_3"], z)
                    normalize_and_set(v.index, {"Scarf_1": (1-t)*0.2, "Scarf_2": 1-0.7*t, "Scarf_3": 0.7*t})
                else:
                    add_w(v.index, "Scarf_3", 1.0)
            elif grp_name == "hands":
                # Smooth blend forearm -> hand across wrist
                t = smoothstep(x_wr - 0.07, x_wr + 0.02, ax)
                normalize_and_set(v.index, {f"Forearm.{tag}": 1.0 - t, f"Hand.{tag}": t})
            elif grp_name == "sleeves":
                # Upper arm -> forearm -> slight shoulder blend near torso
                if ax < x_sh + 0.02:
                    t = smoothstep(x_sh - 0.08, x_sh + 0.02, ax)
                    normalize_and_set(v.index, {"Chest": (1-t)*0.65, f"Shoulder.{tag}": (1-t)*0.35, f"UpperArm.{tag}": t})
                elif ax < x_el + 0.04:
                    t = smoothstep(x_el - 0.04, x_el + 0.04, ax)
                    normalize_and_set(v.index, {f"UpperArm.{tag}": 1.0 - t, f"Forearm.{tag}": t})
                else:
                    t = smoothstep(x_wr - 0.05, x_wr + 0.03, ax)
                    normalize_and_set(v.index, {f"Forearm.{tag}": 1.0 - t, f"Hand.{tag}": t})
            elif grp_name == "belt":
                t = smoothstep(z_hips + 0.03, z_spine + 0.08, z)
                normalize_and_set(v.index, {"Hips": 1.0 - 0.45*t, "Spine": 0.45*t})
            elif grp_name == "boots":
                if z > z_an + 0.04:
                    add_w(v.index, f"Shin.{tag}", 1.0)
                elif y < -0.10 and z < z_toe + 0.05:
                    t = smoothstep(-0.08, -0.14, y)
                    normalize_and_set(v.index, {f"Foot.{tag}": 1.0 - t, f"Toe.{tag}": t})
                else:
                    t = smoothstep(z_an + 0.05, z_an - 0.03, z)
                    normalize_and_set(v.index, {f"Shin.{tag}": 1.0 - t, f"Foot.{tag}": t})
            elif grp_name == "trousers":
                # Keep thighs cleanly separated by X sign near inner leg
                if z > z_hips + 0.03:
                    normalize_and_set(v.index, {"Hips": 0.85, "Spine": 0.15})
                elif z > z_kn + 0.06:
                    # soft blend near crotch/hips
                    ht = smoothstep(z_hips - 0.12, z_hips + 0.03, z)
                    if ax < 0.05:
                        # Blend L/R subtly across crotch seam to prevent pinching
                        lt = smoothstep(-0.03, 0.03, x)
                        normalize_and_set(v.index, {
                            "Hips": 0.4 + 0.5*ht,
                            "Thigh.L": (0.6 - 0.5*ht) * lt,
                            "Thigh.R": (0.6 - 0.5*ht) * (1.0 - lt),
                        })
                    else:
                        normalize_and_set(v.index, {"Hips": ht*0.65, f"Thigh.{tag}": 1.0 - ht*0.65})
                else:
                    kt = smoothstep(z_kn + 0.06, z_kn - 0.04, z)
                    normalize_and_set(v.index, {f"Thigh.{tag}": 1.0 - kt, f"Shin.{tag}": kt})
            else:
                # Tunic / collar / coat flaps
                if z > z_neck - 0.02:
                    t = smoothstep(z_neck - 0.02, z_head - 0.02, z)
                    normalize_and_set(v.index, {"Chest": (1-t)*0.55, "Neck": 0.45 + 0.35*t, "Head": 0.2*t})
                elif z > z_chest - 0.05:
                    t = smoothstep(z_chest - 0.05, z_chest + 0.08, z)
                    w = {"Spine": (1-t)*0.45, "Chest": 0.55 + 0.45*t}
                    # Blend shoulder edge if tunic capelet reaches wide
                    if ax > x_sh - 0.02:
                        st = smoothstep(x_sh - 0.02, x_sh + 0.08, ax)
                        w = {k: v*(1-st*0.55) for k, v in w.items()}
                        w[f"Shoulder.{tag}"] = st*0.55
                    normalize_and_set(v.index, w)
                elif z > z_spine - 0.05:
                    t = smoothstep(z_spine - 0.05, z_chest - 0.04, z)
                    normalize_and_set(v.index, {"Hips": (1-t)*0.45, "Spine": 0.55 + 0.15*t, "Chest": 0.3*t})
                elif z > z_hips - 0.05:
                    t = smoothstep(z_hips - 0.05, z_spine - 0.03, z)
                    normalize_and_set(v.index, {"Hips": 1.0 - 0.35*t, "Spine": 0.35*t})
                else:
                    # Lower split coat flaps follow Thighs gently
                    t = smoothstep(z_hips - 0.05, z_kn + 0.10, z)
                    if ax < 0.05:
                        lt = smoothstep(-0.04, 0.04, x)
                        normalize_and_set(v.index, {
                            "Hips": 1.0 - 0.5*t,
                            "Thigh.L": 0.5*t*lt,
                            "Thigh.R": 0.5*t*(1-lt),
                        })
                    else:
                        normalize_and_set(v.index, {"Hips": 1.0 - 0.72*t, f"Thigh.{tag}": 0.72*t})

    # Attach armature modifier & parent each semantic group cleanly
    for grp, obj in group_objs.items():
        set_weights(obj, grp)
        obj.parent = arm_obj
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj
        mod.use_vertex_groups = True

    # ------------------------------------------------------------------------
    # Animation authoring (24 fps, smooth Bezier curves)
    # Bone rotation conventions (Blender local Euler XYZ after edit_bones):
    # We compute local rotations directly using world-axis Euler deltas so
    # forward/backward pitch (X), yaw (Z), and roll (Y) work reliably!
    # ------------------------------------------------------------------------
    bpy.context.scene.render.fps = 24
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    # Build world-space delta rotation helper: apply world axis Euler (rx, ry, rz)
    # directly into bone local rotation quaternion converted to XYZ Euler.
    def set_world_rot(pb, rx=0.0, ry=0.0, rz=0.0):
        # Convert world rotation delta into bone-local space via rest matrix inverse
        # Using rest bone orientation ensures consistent pitch/yaw/roll across all bones!
        rest_rot = pb.bone.matrix_local.to_3x3()
        world_delta = Euler((rx, ry, rz), "XYZ").to_matrix()
        local_delta = rest_rot.inverted() @ world_delta @ rest_rot
        pb.rotation_euler = local_delta.to_euler("XYZ")

    def reset_pose():
        for pb in arm_obj.pose.bones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
            pb.scale = (1, 1, 1)

    def key_all(frame, pose_dict=None, hips_loc=(0, 0, 0)):
        bpy.context.scene.frame_set(frame)
        reset_pose()
        # Hips translation in bone local space (converted from world delta)
        hp = arm_obj.pose.bones["Hips"]
        hp.location = hp.bone.matrix_local.to_3x3().inverted() @ Vector(hips_loc)
        if pose_dict:
            for bname, rot in pose_dict.items():
                if bname in arm_obj.pose.bones:
                    set_world_rot(arm_obj.pose.bones[bname], *rot)
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=frame)

    def make_action(name):
        arm_obj.animation_data_create()
        arm_obj.animation_data.use_nla = False
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        arm_obj.animation_data.action = act
        return act

    def finalize_action(act):
        # Ensure smooth Bezier interpolation on all fcurves (Blender 5.x compatible)
        fcurves = []
        if hasattr(act, "fcurves"):
            fcurves = list(act.fcurves)
        elif hasattr(act, "layers"):
            for layer in act.layers:
                for strip in layer.strips:
                    if hasattr(strip, "channelbags"):
                        for bag in strip.channelbags:
                            fcurves.extend(bag.fcurves)
        for fc in fcurves:
            for kp in fc.keyframe_points:
                kp.interpolation = "BEZIER"
                kp.handle_left_type = "AUTO_CLAMPED"
                kp.handle_right_type = "AUTO_CLAMPED"
        # Push to NLA track so glTF exporter exports EVERY animation clip cleanly!
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, 1, act)
        strip.action_frame_start = act.frame_range[0]
        strip.action_frame_end = act.frame_range[1]
        arm_obj.animation_data.action = None

    # Note: In Blender world axes for our character facing -Y:
    # For UP-pointing bones (Spine, Chest, Neck, Head): +rx leans FORWARD (-Y), -rx leans BACK (+Y).
    # For DOWN-pointing bones (Arms, Legs, Cape, Scarf): +rx swings BACK (+Y), -rx swings FORWARD (-Y)!
    # Roll around +Y: L arm (+X) tucked IN toward -X => +ry; R arm (-X) tucked IN toward +X => -ry.
    # Yaw around +Z: +rz turns front (-Y) toward +X (LEFT).

    def auto_ground_hips(min_clearance=0.0):
        """Adjust Hips Z so the lowest evaluated boot vertex sits cleanly at Z=min_clearance."""
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        deps.update()
        boots = group_objs["boots"]
        eval_obj = boots.evaluated_get(deps)
        me_eval = eval_obj.to_mesh()
        min_z = min((eval_obj.matrix_world @ v.co).z for v in me_eval.vertices)
        eval_obj.to_mesh_clear()
        hp = arm_obj.pose.bones["Hips"]
        dz = min_clearance - min_z
        hp.location += hp.bone.matrix_local.to_3x3().inverted() @ Vector((0.0, 0.0, dz))
        bpy.context.view_layer.update()
        return min_z, dz

    # 1. IDLE (60 frames = 2.5s smooth breathing loop, cape gently draped back)
    a_idle = make_action("Idle")
    idle_base = {
        "UpperArm.L": (0.04, 0.34, 0.0), "Forearm.L": (-0.22, 0.05, 0.0),
        "UpperArm.R": (0.04, -0.34, 0.0), "Forearm.R": (-0.22, -0.05, 0.0),
        "Thigh.L": (-0.04, -0.02, 0.0), "Shin.L": (0.07, 0.0, 0.0),
        "Thigh.R": (-0.04, 0.02, 0.0), "Shin.R": (0.07, 0.0, 0.0),
        "Cape_1": (0.10, 0, 0), "Cape_2": (0.06, 0, 0), "Cape_3": (0.04, 0, 0),
        "Scarf_1": (0.14, 0, 0), "Scarf_2": (0.08, 0, 0), "Scarf_3": (0.05, 0, 0),
    }
    key_all(1,  {**idle_base, "Spine": (0.02, 0, 0), "Chest": (0.02, 0, 0), "Head": (-0.03, 0.02, 0),
                 "Cape_1": (0.10, 0, 0), "Cape_2": (0.06, 0, 0), "Scarf_1": (0.14, 0, 0.02), "Scarf_2": (0.09, 0, 0.03)}, (0, 0, 0.0))
    key_all(16, {**idle_base, "Spine": (-0.01, 0.01, 0.02), "Chest": (-0.02, 0.01, 0.02), "Head": (0.01, -0.02, -0.02),
                 "UpperArm.L": (0.01, 0.30, 0), "UpperArm.R": (0.01, -0.30, 0),
                 "Cape_1": (0.14, 0, 0.02), "Cape_2": (0.10, 0, 0.03), "Scarf_1": (0.19, 0, 0.04), "Scarf_2": (0.13, 0, 0.05)}, (0, 0, 0.012))
    key_all(31, {**idle_base, "Spine": (0.03, 0, 0), "Chest": (0.01, 0, 0), "Head": (-0.03, 0.02, -0.02),
                 "Cape_1": (0.11, 0, -0.02), "Cape_2": (0.07, 0, -0.03), "Scarf_1": (0.15, 0, -0.03), "Scarf_2": (0.10, 0, -0.04)}, (0, 0, -0.004))
    key_all(46, {**idle_base, "Spine": (0.00, -0.01, -0.02), "Chest": (-0.01, -0.01, -0.02), "Head": (0.00, 0.02, 0.02),
                 "UpperArm.L": (0.02, 0.31, 0), "UpperArm.R": (0.02, -0.31, 0),
                 "Cape_1": (0.15, 0, 0.01), "Cape_2": (0.11, 0, 0.02), "Scarf_1": (0.20, 0, 0.03), "Scarf_2": (0.14, 0, 0.04)}, (0, 0, 0.010))
    key_all(61, {**idle_base, "Spine": (0.02, 0, 0), "Chest": (0.02, 0, 0), "Head": (-0.03, 0.02, 0),
                 "Cape_1": (0.10, 0, 0), "Cape_2": (0.06, 0, 0), "Scarf_1": (0.14, 0, 0.02), "Scarf_2": (0.09, 0, 0.03)}, (0, 0, 0.0))
    finalize_action(a_idle)

    # 2. RUN (20 frames = 0.83s continuous biomechanical sprint cycle sampled EVERY frame
    # from real human gait harmonics: double-peak knee flexion, ankle rocker, pelvic yaw+list,
    # chest counter-twist, tightly tucked elbow drive, and lagged trailing cape/scarf!)
    a_run = make_action("Run")
    RUN_FRAMES = 20

    def leg_curve(phi):
        """Return (hip_x, knee_x, foot_x, toe_x) for athletic sprint phase phi in [0, 2*pi).
        phi = 0 => front contact/drive, pi/2 => mid-stance, pi => push-off, 3*pi/2 => high swing tuck.
        DOWN-pointing bone convention: -rx = swing FORWARD (-Y), +rx = swing BACK (+Y).
        """
        c = math.cos(phi)
        s = math.sin(phi)
        # Wide confident sprint stride: -0.70 front drive to +0.55 back extension
        hip = -0.62 * math.cos(phi - 0.10) - 0.08
        # Soft absorb on landing (~0.36), high crisp heel recovery (~1.25) in swing
        absorb = 0.24 * math.exp(-((math.sin((phi - 0.45) * 0.5)) ** 2) * 8.0)
        swing_tuck = 1.08 * (0.5 - 0.5 * math.cos(phi - 4.15)) ** 2.0
        knee = 0.16 + absorb + swing_tuck
        # Dynamic ankle rocker (dorsiflex before contact, strong plantarflex at toe-off)
        foot = -0.18 * c + 0.34 * max(0.0, -s) - 0.04
        toe = -0.30 * math.exp(-((math.sin((phi - 2.95) * 0.5)) ** 2) * 12.0)
        return hip, knee, foot, toe

    for i in range(RUN_FRAMES + 1):
        frame = i + 1
        phi = (i / float(RUN_FRAMES)) * math.tau
        if i == RUN_FRAMES:
            phi = 0.0

        hip_l, knee_l, foot_l, toe_l = leg_curve(phi)
        hip_r, knee_r, foot_r, toe_r = leg_curve(phi + math.pi)

        # Athletic pelvis yaw + subtle hip drop toward swing leg
        pelvis_yaw = 0.13 * math.cos(phi)
        pelvis_roll = 0.048 * math.sin(phi)
        pelvis_pitch = 0.06 + 0.02 * math.cos(2.0 * phi)

        # Confident action-RPG forward sprint lean (~18 deg total) with counter-twist
        spine_lean = 0.18 + 0.015 * math.cos(2.0 * phi)
        chest_lean = 0.12 + 0.012 * math.cos(2.0 * phi - 0.3)
        chest_yaw = -pelvis_yaw * 1.2
        spine_yaw = -pelvis_yaw * 0.55

        # Stabilized gaze so hat & eyes point straight ahead heroically
        neck_pitch = -0.14 - 0.01 * math.cos(2.0 * phi)
        head_pitch = -0.16 - 0.01 * math.cos(2.0 * phi)

        # Dynamic athletic arm drive (clears satchel & hips — ZERO T-Rex hands!):
        # Forward arm pumps up (~-0.66) with 60° elbow; back arm extends straighter (~+0.68, ~24° elbow)
        swing_l = math.cos(phi + 0.12)
        arm_l = 0.66 * swing_l + 0.04
        arm_r = -0.66 * swing_l + 0.04
        elb_l = -0.70 + 0.30 * swing_l  # -0.40 backswing (extended!), -1.00 forward pump (athletic!)
        elb_r = -0.70 - 0.30 * swing_l

        # Subtle vertical CoM spring
        hip_bob = -0.028 * math.cos(2.0 * phi - 0.85)

        # Clean heroic diagonal cape & scarf streaming strictly behind (+rx = backward!)
        cape1 = 0.28 + 0.04 * math.sin(2.0 * phi - 0.7)
        cape2 = 0.16 + 0.05 * math.sin(2.0 * phi - 1.3)
        cape3 = 0.08 + 0.05 * math.sin(2.0 * phi - 1.9)
        scarf1 = 0.34 + 0.05 * math.sin(2.0 * phi - 0.9)
        scarf2 = 0.18 + 0.06 * math.sin(2.0 * phi - 1.5)
        scarf3 = 0.10 + 0.06 * math.sin(2.0 * phi - 2.1)
        cloak_sway = 0.06 * math.sin(phi - 0.6)

        pose = {
            "Hips":       (pelvis_pitch, pelvis_roll, pelvis_yaw),
            "Spine":      (spine_lean, -pelvis_roll * 0.6, spine_yaw),
            "Chest":      (chest_lean, -pelvis_roll * 0.4, chest_yaw),
            "Neck":       (neck_pitch, 0.0, -chest_yaw * 0.5),
            "Head":       (head_pitch, 0.0, -chest_yaw * 0.6),
            "Shoulder.L": (0.0, 0.0,  0.06 * swing_l),
            "Shoulder.R": (0.0, 0.0,  0.06 * swing_l),
            # Slightly wider arm tuck (+0.26 L / -0.26 R) clears satchel cleanly & avoids tray-hands!
            "UpperArm.L": (arm_l,  0.26,  0.02),
            "Forearm.L":  (elb_l,  0.0,  -0.04),
            "UpperArm.R": (arm_r, -0.26, -0.02),
            "Forearm.R":  (elb_r,  0.0,   0.04),
            "Thigh.L":    (hip_l, -0.02,  0.0),
            "Shin.L":     (knee_l, 0.0,   0.0),
            "Foot.L":     (foot_l, 0.0,   0.0),
            "Toe.L":      (toe_l,  0.0,   0.0),
            "Thigh.R":    (hip_r,  0.02,  0.0),
            "Shin.R":     (knee_r, 0.0,   0.0),
            "Foot.R":     (foot_r, 0.0,   0.0),
            "Toe.R":      (toe_r,  0.0,   0.0),
            "Cape_1":     (cape1,  0.0,   cloak_sway),
            "Cape_2":     (cape2,  0.0,   cloak_sway * 1.3),
            "Cape_3":     (cape3,  0.0,   cloak_sway * 1.6),
            "Scarf_1":    (scarf1, 0.0,  -cloak_sway * 1.1),
            "Scarf_2":    (scarf2, 0.0,  -cloak_sway * 1.4),
            "Scarf_3":    (scarf3, 0.0,  -cloak_sway * 1.7),
        }

        bpy.context.scene.frame_set(frame)
        reset_pose()
        for bname, rot in pose.items():
            if bname in arm_obj.pose.bones:
                set_world_rot(arm_obj.pose.bones[bname], *rot)
        # Keep stance foot planted near ground with natural slight flight lift
        flight_lift = max(0.0, 0.028 * math.sin(2.0 * phi - 1.35))
        if i % 5 == 0:
            min_z, dz = auto_ground_hips(flight_lift + max(0.0, hip_bob * 0.25))
            print(f"RUN_GROUND frame={frame:2d} raw_min_z={min_z:+.3f} dz={dz:+.3f}")
        else:
            auto_ground_hips(flight_lift + max(0.0, hip_bob * 0.25))
        for pb in arm_obj.pose.bones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name == "Hips":
                pb.keyframe_insert(data_path="location", frame=frame)
    finalize_action(a_run)

    # 3. DASH (16 frames = 0.67s dynamic surge — cape & scarf stream strictly BACKWARD!)
    a_dash = make_action("Dash")
    dash_pose = {
        "Spine": (0.36, 0, 0), "Chest": (0.20, 0, 0), "Neck": (-0.22, 0, 0), "Head": (-0.24, 0, 0),
        "UpperArm.L": (0.85, 0.28, 0), "Forearm.L": (-0.28, 0, 0),
        "UpperArm.R": (0.85, -0.28, 0), "Forearm.R": (-0.28, 0, 0),
        "Thigh.L": (-0.58, 0, 0), "Shin.L": (0.76, 0, 0), "Foot.L": (0.22, 0, 0),
        "Thigh.R": (0.56, 0, 0),  "Shin.R": (0.48, 0, 0), "Foot.R": (0.30, 0, 0),
        "Cape_1": (0.52, 0, 0), "Cape_2": (0.30, 0, 0), "Cape_3": (0.14, 0, 0),
        "Scarf_1": (0.62, 0, 0), "Scarf_2": (0.34, 0, 0), "Scarf_3": (0.16, 0, 0),
    }
    key_all(1, dash_pose, (0, -0.05, -0.05))
    key_all(9, {**dash_pose, "Cape_2": (0.38, 0, 0.06), "Scarf_2": (0.42, 0, -0.08)}, (0, -0.05, -0.02))
    key_all(17, dash_pose, (0, -0.05, -0.05))
    finalize_action(a_dash)

    # 4. HIT (12 frames = 0.50s crisp recoil — cape flares outward backward cleanly!)
    a_hit = make_action("Hit")
    key_all(1, idle_base, (0, 0, 0))
    key_all(3, {
        "Spine": (-0.24, 0.0, 0.12), "Chest": (-0.22, 0.0, 0.14), "Head": (-0.18, 0.0, -0.14),
        "UpperArm.L": (-0.20, 0.10, 0), "Forearm.L": (-0.75, 0, 0),
        "UpperArm.R": (-0.32, -0.10, 0), "Forearm.R": (-0.80, 0, 0),
        "Thigh.L": (-0.18, 0, 0), "Shin.L": (0.28, 0, 0),
        "Thigh.R": (0.16, 0, 0),  "Shin.R": (0.18, 0, 0),
        "Cape_1": (0.24, 0, -0.10), "Cape_2": (0.16, 0, -0.12),
        "Scarf_1": (0.30, 0, -0.12), "Scarf_2": (0.20, 0, -0.14),
    }, (0, 0.08, -0.04))
    key_all(13, idle_base, (0, 0, 0))
    finalize_action(a_hit)

    # Helper for dramatic 4-beat spell cast actions (rest -> windup -> strike -> settle -> rest)
    def build_cast(name, duration_frames, windup, strike, h_w=(0,0,0), h_s=(0,0,0)):
        act = make_action(name)
        f_w = max(3, int(duration_frames * 0.30))
        f_s = max(f_w + 2, int(duration_frames * 0.52))
        f_h = max(f_s + 2, int(duration_frames * 0.72))
        key_all(1, idle_base, (0, 0, 0))
        key_all(f_w, {**idle_base, **windup}, h_w)
        key_all(f_s, {**idle_base, **strike}, h_s)
        key_all(f_h, {**idle_base, **strike}, h_s)
        key_all(duration_frames + 1, idle_base, (0, 0, 0))
        finalize_action(act)

    # 5. Cast_Starfall: raise right hand skyward, call down meteor
    build_cast("Cast_Starfall", 24,
        {"Spine": (-0.10, 0, -0.14), "Chest": (-0.12, 0, -0.18), "Head": (-0.18, 0, 0.16),
         "UpperArm.R": (-2.45, -0.15, 0), "Forearm.R": (-0.30, 0, 0),
         "UpperArm.L": (-0.50, 0.25, 0), "Forearm.L": (-0.95, 0, 0),
         "Cape_1": (0.22, 0, 0.08), "Cape_2": (0.12, 0, 0.05), "Scarf_1": (0.28, 0, 0.10)},
        {"Spine": (0.14, 0, 0.14), "Chest": (0.16, 0, 0.18), "Head": (-0.08, 0, -0.14),
         "UpperArm.R": (-1.35, -0.08, 0), "Forearm.R": (-0.12, 0, 0),
         "UpperArm.L": (0.25, 0.28, 0), "Forearm.L": (-0.65, 0, 0),
         "Cape_1": (0.34, 0, -0.08), "Cape_2": (0.20, 0, -0.06), "Scarf_1": (0.42, 0, -0.10)},
        (0, 0.03, 0.02), (0, -0.04, -0.03))

    # 6. Cast_Singularity: open arms wide, then draw both palms forward together
    build_cast("Cast_Singularity", 26,
        {"Spine": (-0.08, 0, 0), "Chest": (-0.10, 0, 0), "Head": (0.04, 0, 0),
         "UpperArm.L": (-0.85, -0.58, 0), "Forearm.L": (-0.65, 0, 0),
         "UpperArm.R": (-0.85, 0.58, 0),  "Forearm.R": (-0.65, 0, 0),
         "Cape_1": (0.24, 0, 0), "Cape_2": (0.14, 0, 0), "Scarf_1": (0.30, 0, 0)},
        {"Spine": (0.12, 0, 0), "Chest": (0.14, 0, 0), "Head": (-0.10, 0, 0),
         "UpperArm.L": (-1.38, 0.40, 0), "Forearm.L": (-0.45, 0, 0),
         "UpperArm.R": (-1.38, -0.40, 0), "Forearm.R": (-0.45, 0, 0),
         "Cape_1": (0.38, 0, 0), "Cape_2": (0.22, 0, 0), "Scarf_1": (0.46, 0, 0)},
        (0, 0.02, 0.0), (0, -0.05, -0.03))

    # 7. Cast_Stormstep: coil sideways, snap left arm forward in lightning lunge
    build_cast("Cast_Stormstep", 22,
        {"Spine": (0.16, 0, -0.34), "Chest": (0.14, 0, -0.38), "Head": (-0.10, 0, 0.34),
         "UpperArm.L": (0.75, 0.25, 0), "Forearm.L": (-0.55, 0, 0),
         "UpperArm.R": (0.65, -0.25, 0), "Forearm.R": (-0.65, 0, 0),
         "Cape_1": (0.28, 0, 0.18), "Cape_2": (0.16, 0, 0.12), "Scarf_1": (0.34, 0, 0.22)},
        {"Spine": (0.24, 0, 0.36), "Chest": (0.20, 0, 0.40), "Head": (-0.18, 0, -0.36),
         "UpperArm.L": (-1.62, 0.15, 0), "Forearm.L": (-0.15, 0, 0),
         "UpperArm.R": (0.72, -0.22, 0), "Forearm.R": (-0.85, 0, 0),
         "Thigh.L": (-0.42, 0, 0), "Shin.L": (0.50, 0, 0),
         "Thigh.R": (0.32, 0, 0),  "Shin.R": (0.25, 0, 0),
         "Cape_1": (0.48, 0, -0.18), "Cape_2": (0.28, 0, -0.14), "Scarf_1": (0.56, 0, -0.22)},
        (0, 0.04, -0.04), (0, -0.07, -0.06))

    # 8. Cast_TitanHand: raise both fists high, slam down to summon stone hand
    build_cast("Cast_TitanHand", 28,
        {"Spine": (-0.16, 0, 0), "Chest": (-0.18, 0, 0), "Head": (-0.14, 0, 0),
         "UpperArm.L": (-2.48, -0.10, 0), "Forearm.L": (-0.32, 0, 0),
         "UpperArm.R": (-2.48, 0.10, 0),  "Forearm.R": (-0.32, 0, 0),
         "Cape_1": (0.26, 0, 0), "Cape_2": (0.14, 0, 0), "Scarf_1": (0.32, 0, 0)},
        {"Spine": (0.34, 0, 0), "Chest": (0.26, 0, 0), "Head": (-0.22, 0, 0),
         "UpperArm.L": (-0.92, 0.18, 0), "Forearm.L": (-0.22, 0, 0),
         "UpperArm.R": (-0.92, -0.18, 0), "Forearm.R": (-0.22, 0, 0),
         "Thigh.L": (-0.30, 0, 0), "Shin.L": (0.44, 0, 0),
         "Thigh.R": (-0.30, 0, 0), "Shin.R": (0.44, 0, 0),
         "Cape_1": (0.44, 0, 0), "Cape_2": (0.26, 0, 0), "Scarf_1": (0.52, 0, 0)},
        (0, 0.02, 0.02), (0, -0.04, -0.08))

    # 9. Cast_TimeFracture: hands crossed inward, burst outward into T-shield
    build_cast("Cast_TimeFracture", 26,
        {"Spine": (0.06, 0, 0), "Chest": (0.08, 0, 0), "Head": (0.04, 0, 0),
         "UpperArm.L": (-1.05, 0.45, 0), "Forearm.L": (-1.05, 0, 0),
         "UpperArm.R": (-1.05, -0.45, 0), "Forearm.R": (-1.05, 0, 0),
         "Cape_1": (0.18, 0, 0), "Cape_2": (0.10, 0, 0), "Scarf_1": (0.22, 0, 0)},
        {"Spine": (-0.08, 0, 0), "Chest": (-0.10, 0, 0), "Head": (-0.06, 0, 0),
         "UpperArm.L": (-1.10, -0.95, 0), "Forearm.L": (-0.25, 0, 0),
         "UpperArm.R": (-1.10, 0.95, 0),  "Forearm.R": (-0.25, 0, 0),
         "Cape_1": (0.36, 0, 0), "Cape_2": (0.22, 0, 0), "Scarf_1": (0.44, 0, 0)},
        (0, 0, -0.02), (0, 0.02, 0.02))

    # 10. Cast_Skybreak: crouch slightly, fling both arms high in cyclone uppercut
    build_cast("Cast_Skybreak", 26,
        {"Spine": (0.22, 0, 0), "Chest": (0.16, 0, 0), "Head": (-0.14, 0, 0),
         "UpperArm.L": (-0.25, -0.25, 0), "Forearm.L": (-1.10, 0, 0),
         "UpperArm.R": (-0.25, 0.25, 0),  "Forearm.R": (-1.10, 0, 0),
         "Thigh.L": (-0.34, 0, 0), "Shin.L": (0.48, 0, 0),
         "Thigh.R": (-0.34, 0, 0), "Shin.R": (0.48, 0, 0),
         "Cape_1": (0.20, 0, 0), "Cape_2": (0.12, 0, 0)},
        {"Spine": (-0.18, 0, 0), "Chest": (-0.18, 0, 0), "Head": (-0.20, 0, 0),
         "UpperArm.L": (-2.15, -0.35, 0), "Forearm.L": (-0.24, 0, 0),
         "UpperArm.R": (-2.15, 0.35, 0),  "Forearm.R": (-0.24, 0, 0),
         "Cape_1": (0.40, 0, 0), "Cape_2": (0.26, 0, 0), "Scarf_1": (0.48, 0, 0)},
        (0, 0, -0.08), (0, 0, 0.03))

    # Re-ensure smooth hands & avoid wrist tearing; check arm pivot distance
    bpy.ops.object.mode_set(mode="OBJECT")
    arm_obj.animation_data.use_nla = True

    # Strip imported unused vertex color layers so glTF exports cleanly without warnings
    for o in group_objs.values():
        while len(o.data.color_attributes) > 0:
            o.data.color_attributes.remove(o.data.color_attributes[0])

    # Save blend file for easy editing in Blender MCP later
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    # Export game-ready GLB (only armature + mage meshes, all NLA animations, Y-up)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in group_objs.values():
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_force_sampling=True,
        export_frame_step=1,
        export_skins=True,
        export_materials="EXPORT",
        export_normals=True,
        export_tangents=False,
        export_lights=False,
        export_cameras=False,
    )
    glb_mb = os.path.getsize(OUT_GLB) / (1024 * 1024)
    print(f"EXPORTED {OUT_GLB} size={glb_mb:.2f} MB")

    # ------------------------------------------------------------------------
    # Render verification shots (front, side, back, quarter + Run & Cast poses)
    # ------------------------------------------------------------------------
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 24
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 640
    sc.render.resolution_y = 760
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.exposure = 0.0

    world = bpy.data.worlds.new("StudioW")
    if not world.node_tree:
        world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.04, 0.06, 0.10, 1)
    bg.inputs[1].default_value = 1.0
    sc.world = world

    def area(name, loc, energy, color, sz):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.color = color
        ld.size = sz
        ob = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = (Vector((0, 0, 1.05)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    area("Key", (-2.6, -3.6, 3.2), 340, (0.94, 0.96, 1.0), 2.4)
    area("Fill", (2.8, -2.5, 1.8), 140, (0.50, 0.78, 1.0), 2.6)
    area("Rim", (1.6, 3.4, 2.8), 320, (0.45, 0.85, 1.0), 2.0)

    bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, 0))
    fl = bpy.context.object
    fl.data.materials.append(make_mat("M_Floor", "#121a28", 0.1, 0.7))

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = 2.45
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam

    def render(name, loc, target=(0, 0, 1.05)):
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(RENDER_DIR, f"wizard_{name}.png")
        bpy.ops.render.render(write_still=True)

    # Temporarily disable NLA so show_action evaluates pure action keyframes
    arm_obj.animation_data.use_nla = False
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    def show_action(aname, frame):
        arm_obj.animation_data.action = bpy.data.actions[aname]
        # Bounce frame so Blender always re-evaluates pose when frame number matches previous action!
        sc.frame_set(0)
        sc.frame_set(frame)
        bpy.context.view_layer.update()

    # Check Run phases (side & 3/4) + Dash side to confirm natural realistic gait & zero cape clipping
    show_action("Run", 1)
    render("run_f01_side", (5.5, 0, 1.05))
    render("pose_run", (3.6, -4.2, 1.30))

    show_action("Run", 6)
    render("run_f04_side", (5.5, 0, 1.05))

    show_action("Run", 11)
    render("run_f07_side", (5.5, 0, 1.05))

    show_action("Run", 16)
    render("run_f10_side", (5.5, 0, 1.05))

    show_action("Run", 1)
    render("front", (0, -5.5, 1.08))

    print("WIZARD_BUILD_DONE")

if __name__ == "__main__":
    build_scene()
