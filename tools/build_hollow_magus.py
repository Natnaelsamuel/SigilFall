"""Convert 81.8 MB UNDEAD_WIZARD.glb (2.4M tris) into a GTX 1650-friendly
rigged & animated boss GLB (public/models/hollow_magus.glb) with auto-generated
jade/teal emissive glow map extracted directly from texture_0.png.

Pipeline:
1. Import UNDEAD_WIZARD.glb (~2.41M tris, 2048x2048 color texture).
2. Decimate cleanly to ~46,000 tris while keeping full UV map intact.
3. Resize texture_0.png to 1024x1024 JPEG (albedo) and generate a 1024x1024 PNG
   emissive glow mask isolating the bright jade/teal skull, wisps, medallions, and runes!
4. Normalize height to ~4.6 m tall (towering boss over 1.82 m wizard), feet at Z = 0,
   facing -Y in Blender (+Z in Three.js).
5. Build a dedicated Boss Armature with clean analytic weights:
   Root -> Spine -> Chest -> Head, StaffArm (right side + staff), BookArm (left + grimoire),
   Skull (floating cursed skull & wisps), Cloak_L, Cloak_R, Cloak_B.
6. Author 6 dramatic NLA-bleed-free boss animations:
   Idle, Cast_Staff, Cast_Book, Cast_Beam, Stagger, Death.
7. Export public/models/hollow_magus.glb and render verification shots.
"""
import math
import os
import sys
import bpy  # type: ignore[import-not-found]
from mathutils import Vector, Euler  # type: ignore[import-not-found]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = r"C:\Users\hp\.gemini\antigravity\brain\eca99c07-fb36-484c-ba8b-0c1b0b292663\scratch\hollow_magus"
GLB_IN = os.path.join(SRC_DIR, "source", "UNDEAD_WIZARD.glb")
TEX_IN = os.path.join(SRC_DIR, "textures", "texture_0.png")
TEX_OUT_DIR = os.path.join(SRC_DIR, "tex_1024")
OUT_GLB = os.path.join(ROOT, "public", "models", "hollow_magus.glb")
OUT_BLEND = os.path.join(ROOT, "renders", "hollow_magus.blend")
RENDER_DIR = os.path.join(ROOT, "renders")

os.makedirs(TEX_OUT_DIR, exist_ok=True)
os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

TARGET_TRIS = 60000
TARGET_HEIGHT = 4.60
BAKE_RES = 1024
SKIP_RENDERS = "--skip-renders" in sys.argv


def clamp01(v):
    return 0.0 if v < 0.0 else (1.0 if v > 1.0 else v)


def smoothstep(a, b, x):
    t = clamp01((x - a) / (b - a)) if abs(b - a) > 1e-6 else (1.0 if x >= b else 0.0)
    return t * t * (3.0 - 2.0 * t)


def srgb_to_linear_approx(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def bake_pbr_from_highpoly(hi_obj, lo_obj):
    """Bake crisp 1024x1024 Albedo (true sRGB), Tangent Normal Map, and selective
    emerald Emissive mask from the untouched 2.4M-tri source onto the clean-UV 60k-tri mesh.
    Eliminates UV seam tearing, teal border bleed, crushed black gamma, and flat plastic shading!
    """
    albedo_path = os.path.join(TEX_OUT_DIR, "magus_albedo_1024.jpg")
    normal_path = os.path.join(TEX_OUT_DIR, "magus_normal_1024.png")
    emissive_path = os.path.join(TEX_OUT_DIR, "magus_emissive_1024.png")

    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.use_denoising = False
    sc.cycles.samples = 1
    sc.render.bake.use_selected_to_active = True
    sc.render.bake.use_cage = False
    sc.render.bake.cage_extrusion = 0.05
    sc.render.bake.max_ray_distance = 0.14
    sc.render.bake.margin = 4
    sc.render.bake.margin_type = "EXTEND"

    # Give low-poly a clean non-overlapping Smart UV layout (zero micro-island teal bleed!)
    bpy.ops.object.select_all(action="DESELECT")
    lo_obj.select_set(True)
    bpy.context.view_layer.objects.active = lo_obj
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.004, scale_to_bounds=True)
    bpy.ops.object.mode_set(mode="OBJECT")

    # Prepare temporary target material on lo_obj for baking
    bake_mat = bpy.data.materials.new("M_HollowMagus_Bake")
    if not bake_mat.node_tree:
        bake_mat.use_nodes = True
    nt = bake_mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    target_node = nt.nodes.new("ShaderNodeTexImage")
    nt.nodes.active = target_node
    lo_obj.data.materials.clear()
    lo_obj.data.materials.append(bake_mat)

    # 1. Bake ALBEDO (DIFFUSE COLOR only) in true sRGB!
    img_a = bpy.data.images.new("MagusAlbedo", width=BAKE_RES, height=BAKE_RES, alpha=False, float_buffer=False)
    img_a.colorspace_settings.name = "sRGB"
    target_node.image = img_a
    bpy.ops.object.select_all(action="DESELECT")
    hi_obj.select_set(True)
    lo_obj.select_set(True)
    bpy.context.view_layer.objects.active = lo_obj
    print("BAKING ALBEDO 1024x1024...")
    sc.render.bake.use_pass_direct = False
    sc.render.bake.use_pass_indirect = False
    sc.render.bake.use_pass_color = True
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"COLOR"}, margin=6)
    img_a.filepath_raw = albedo_path
    img_a.file_format = "JPEG"
    # Direct image.save() preserves true sRGB instead of crushing to linear like save_render(Raw)!
    sc.render.image_settings.quality = 90
    img_a.save()

    # Compute selective emerald/teal emissive mask directly from the baked sRGB albedo pixels!
    # img_a.pixels stores linear floats in Blender when colorspace is sRGB; convert cleanly to sRGB for thresholding.
    px = list(img_a.pixels)
    out_px = [0.0] * len(px)
    glow_count = 0
    for i in range(0, len(px), 4):
        lr, lg, lb = px[i], px[i + 1], px[i + 2]
        # Convert linear [0..1] -> display sRGB for intuitive teal detection
        r = lr ** (1.0 / 2.2) if lr > 0.0 else 0.0
        g = lg ** (1.0 / 2.2) if lg > 0.0 else 0.0
        b = lb ** (1.0 / 2.2) if lb > 0.0 else 0.0
        # Strict emerald/jade check: ONLY bright vivid teal/green pixels (floating skull, wisps, medallions, runes!)
        teal = min(g, b) - r
        if teal > 0.14 and g > 0.34 and b > 0.28:
            strength = clamp01((teal - 0.14) / 0.28) ** 1.15
            # Store linear emissive color into linear buffer so save() encodes cleanly to sRGB PNG
            out_px[i] = lr * strength * 0.9
            out_px[i + 1] = min(1.0, lg * strength * 1.45)
            out_px[i + 2] = min(1.0, lb * strength * 1.35)
            glow_count += 1
        out_px[i + 3] = 1.0
    print(f"EMISSIVE_PIXELS={glow_count} / {BAKE_RES * BAKE_RES}")
    img_e = bpy.data.images.new("MagusEmissive", width=BAKE_RES, height=BAKE_RES, alpha=False, float_buffer=False)
    img_e.colorspace_settings.name = "sRGB"
    img_e.pixels.foreach_set(out_px)
    img_e.filepath_raw = emissive_path
    img_e.file_format = "PNG"
    img_e.save()

    # 2. Bake Tangent-Space NORMAL MAP (4 samples for clean anti-aliased armor/skull edges!)
    sc.cycles.samples = 2
    img_n = bpy.data.images.new("MagusNormal", width=BAKE_RES, height=BAKE_RES, alpha=False, float_buffer=False)
    img_n.colorspace_settings.name = "Non-Color"
    target_node.image = img_n
    print("BAKING NORMAL 1024x1024...")
    bpy.ops.object.bake(type="NORMAL", normal_space="TANGENT", margin=6)
    img_n.filepath_raw = normal_path
    img_n.file_format = "PNG"
    img_n.save()

    # Reload compact packed files cleanly so glTF exporter writes lean 8-bit images!
    bpy.data.images.remove(img_a)
    bpy.data.images.remove(img_e)
    bpy.data.images.remove(img_n)
    bpy.data.materials.remove(bake_mat)

    packed_a = bpy.data.images.load(albedo_path, check_existing=True)
    packed_a.colorspace_settings.name = "sRGB"
    packed_a.pack()
    packed_e = bpy.data.images.load(emissive_path, check_existing=True)
    packed_e.colorspace_settings.name = "sRGB"
    packed_e.pack()
    packed_n = bpy.data.images.load(normal_path, check_existing=True)
    packed_n.colorspace_settings.name = "Non-Color"
    packed_n.pack()
    return packed_a, packed_e, packed_n


def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=GLB_IN)

    hi_obj = next(o for o in bpy.data.objects if o.type == "MESH")
    hi_obj.name = "HollowMagus_HI"
    bpy.ops.object.select_all(action="DESELECT")
    hi_obj.select_set(True)
    bpy.context.view_layer.objects.active = hi_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    # Normalize BOTH height & center BEFORE duplicating so baking aligns perfectly in world space!
    xs = [v.co.x for v in hi_obj.data.vertices]
    ys = [v.co.y for v in hi_obj.data.vertices]
    zs = [v.co.z for v in hi_obj.data.vertices]
    min_z, max_z = min(zs), max(zs)
    cx = 0.5 * (min(xs) + max(xs))
    cy = 0.5 * (min(ys) + max(ys))
    scale = TARGET_HEIGHT / max(0.01, max_z - min_z)
    for v in hi_obj.data.vertices:
        v.co.x = (v.co.x - cx) * scale
        v.co.y = (v.co.y - cy) * scale
        v.co.z = (v.co.z - min_z) * scale
    hi_obj.data.update()

    # Duplicate into our game low-poly mesh, weld split seams, and decimate cleanly to 60k tris
    mesh_obj = hi_obj.copy()
    mesh_obj.data = hi_obj.data.copy()
    mesh_obj.name = "HollowMagus"
    bpy.context.collection.objects.link(mesh_obj)

    while len(mesh_obj.data.color_attributes) > 0:
        mesh_obj.data.color_attributes.remove(mesh_obj.data.color_attributes[0])

    import bmesh  # type: ignore[import-not-found]
    bm = bmesh.new()
    bm.from_mesh(mesh_obj.data)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=TARGET_HEIGHT * 0.0005)
    bm.to_mesh(mesh_obj.data)
    bm.free()
    mesh_obj.data.update()
    print(f"WELDED verts={len(mesh_obj.data.vertices)} polys={len(mesh_obj.data.polygons)}")

    bpy.ops.object.select_all(action="DESELECT")
    mesh_obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_obj
    mesh_obj.data.calc_loop_triangles()
    orig_tris = len(mesh_obj.data.loop_triangles)
    ratio = max(0.01, min(1.0, TARGET_TRIS / float(orig_tris)))
    print(f"DECIMATING {orig_tris} -> ~{TARGET_TRIS} (ratio={ratio:.5f})")
    dec = mesh_obj.modifiers.new("Dec", "DECIMATE")
    dec.decimate_type = "COLLAPSE"
    dec.ratio = ratio
    bpy.ops.object.modifier_apply(modifier=dec.name)
    mesh_obj.data.calc_loop_triangles()
    print(f"DECIMATED_TRIS={len(mesh_obj.data.loop_triangles)} verts={len(mesh_obj.data.vertices)}")

    for p in mesh_obj.data.polygons:
        p.use_smooth = True
    mesh_obj.data.update()

    # Re-bake Albedo (true sRGB) + Tangent Normal + selective Emissive from high-poly!
    img_a, img_e, img_n = bake_pbr_from_highpoly(hi_obj, mesh_obj)

    # Remove the 2.4M-tri source mesh before rigging/exporting
    hi_data = hi_obj.data
    bpy.data.objects.remove(hi_obj, do_unlink=True)
    bpy.data.meshes.remove(hi_data, do_unlink=True)

    # Assign crisp PBR material with real normal map & selective emissive glow!
    mat = bpy.data.materials.new("M_HollowMagus")
    if not mat.node_tree:
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Roughness"].default_value = 0.78
    bsdf.inputs["Emission Strength"].default_value = 1.65

    n_a = nt.nodes.new("ShaderNodeTexImage")
    n_a.image = img_a
    nt.links.new(n_a.outputs["Color"], bsdf.inputs["Base Color"])

    n_e = nt.nodes.new("ShaderNodeTexImage")
    n_e.image = img_e
    nt.links.new(n_e.outputs["Color"], bsdf.inputs["Emission Color"])

    n_n = nt.nodes.new("ShaderNodeTexImage")
    n_n.image = img_n
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 1.15
    nt.links.new(n_n.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])

    mesh_obj.data.materials.clear()
    mesh_obj.data.materials.append(mat)

    # ------------------------------------------------------------------------
    # Build Boss Armature (stationary floating caster with staff/book/skull/cloak!)
    # Normalized bounds: height = 4.60 m, X ~ [-1.8, +1.8], Y ~ [-1.3, +1.3]
    # In front.png (-Y forward):
    #   Staff is on viewer LEFT (-X): x ~ -0.75..-1.65
    #   Grimoire + floating skull are on viewer RIGHT (+X): x ~ +0.45..+1.55
    # ------------------------------------------------------------------------
    H = TARGET_HEIGHT
    arm_data = bpy.data.armatures.new("MagusArmature")
    arm_obj = bpy.data.objects.new("MagusArmature", arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(name, head, tail, parent=None, connect=False):
        b = eb.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent:
            b.parent = eb[parent]
            b.use_connect = connect
        return b

    add_bone("Root",    (0.0, 0.0, 0.0),      (0.0, 0.0, H * 0.28))
    add_bone("Spine",   (0.0, 0.0, H * 0.28), (0.0, 0.0, H * 0.56), "Root", True)
    add_bone("Chest",   (0.0, 0.0, H * 0.56), (0.0, 0.0, H * 0.78), "Spine", True)
    add_bone("Head",    (0.0, -0.08, H * 0.78), (0.0, -0.08, H * 0.96), "Chest", True)
    # Right hand / gnarled hooked staff (viewer left = -X)
    add_bone("StaffArm", (-0.52, -0.10, H * 0.68), (-1.22, -0.24, H * 0.58), "Chest", False)
    # Left hand / open grimoire (viewer right = +X)
    add_bone("BookArm",  (0.42, -0.18, H * 0.64),  (0.85, -0.58, H * 0.54),  "Chest", False)
    # Floating cursed skull & emerald smoke above grimoire!
    add_bone("Skull",    (0.95, -0.45, H * 0.72),  (0.95, -0.45, H * 0.90),  "Chest", False)
    # Tattered lower cloak wings for eerie hovering sway
    add_bone("Cloak_L",  (0.65, 0.25, H * 0.42),   (1.25, 0.45, H * 0.08),   "Spine", False)
    add_bone("Cloak_R",  (-0.65, 0.25, H * 0.42),  (-1.25, 0.45, H * 0.08),  "Spine", False)
    add_bone("Cloak_B",  (0.0, 0.45, H * 0.46),    (0.0, 0.85, H * 0.08),    "Spine", False)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Clean analytic spatial skin weights (zero stretching, isolates floating skull & weapons!)
    vgs = {b.name: mesh_obj.vertex_groups.new(name=b.name) for b in arm_data.bones}

    for v in mesh_obj.data.vertices:
        x, y, z = v.co.x, v.co.y, v.co.z
        zn = z / H
        w = {}

        # Floating cursed skull & smoke wisps (viewer right upper quadrant, isolated!)
        if x > 0.62 and zn > 0.60 and y < 0.28:
            sk = smoothstep(0.62, 0.82, x) * smoothstep(0.60, 0.68, zn)
            w["Skull"] = sk
            w["Chest"] = 1.0 - sk
        # Staff & right forearm (viewer left = -X)
        elif x < -0.56 and zn > 0.12:
            st = smoothstep(-0.56, -0.92, x)
            if zn > 0.45:
                w["StaffArm"] = st
                w["Chest"] = 1.0 - st
            else:
                # Lower staff follows StaffArm smoothly while lower tattered robe follows Cloak_R/Root
                staff_strip = smoothstep(-0.95, -1.25, x)
                w["StaffArm"] = staff_strip * 0.72
                w["Cloak_R"] = (1.0 - staff_strip) * smoothstep(0.45, 0.15, zn) * 0.7
                w["Root"] = max(0.0, 1.0 - w["StaffArm"] - w["Cloak_R"])
        # Open grimoire & left forearm (front viewer right)
        elif x > 0.30 and y < -0.22 and 0.44 < zn < 0.66:
            bk = smoothstep(0.30, 0.56, x) * smoothstep(-0.22, -0.45, y)
            w["BookArm"] = bk
            w["Chest"] = 1.0 - bk
        # Hood & skull head
        elif zn > 0.76 and abs(x) < 0.60:
            hd = smoothstep(0.75, 0.83, zn)
            w["Head"] = hd
            w["Chest"] = 1.0 - hd
        # Upper torso
        elif zn > 0.54:
            ch = smoothstep(0.54, 0.66, zn)
            w["Chest"] = ch
            w["Spine"] = 1.0 - ch
        # Lower robe & tattered cloak wings
        elif zn > 0.24:
            sp = smoothstep(0.24, 0.42, zn)
            back = smoothstep(0.10, 0.45, y)
            if back > 0.15:
                w["Cloak_B"] = back * 0.65 * (1.0 - sp * 0.4)
            if x > 0.45:
                w["Cloak_L"] = smoothstep(0.45, 0.90, x) * 0.6
            elif x < -0.45:
                w["Cloak_R"] = smoothstep(-0.45, -0.90, x) * 0.6
            rem = max(0.0, 1.0 - sum(w.values()))
            w["Spine"] = rem * sp
            w["Root"] = rem * (1.0 - sp)
        else:
            # Lowest robe edges sway subtly with cloak wings
            if y > 0.25:
                w["Cloak_B"] = 0.55
            elif x > 0.5:
                w["Cloak_L"] = 0.5
            elif x < -0.5:
                w["Cloak_R"] = 0.5
            w["Root"] = max(0.0, 1.0 - sum(w.values()))

        tot = sum(val for val in w.values() if val > 0.002)
        if tot <= 1e-6:
            vgs["Root"].add([v.index], 1.0, "REPLACE")
        else:
            for bn, val in w.items():
                if val > 0.002:
                    vgs[bn].add([v.index], val / tot, "REPLACE")

    mesh_obj.parent = arm_obj
    mod = mesh_obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm_obj
    mod.use_vertex_groups = True

    # ------------------------------------------------------------------------
    # Boss Animations (24 fps, smooth Bezier, NLA disabled during authoring!)
    # ------------------------------------------------------------------------
    bpy.context.scene.render.fps = 24
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")

    pbones = arm_obj.pose.bones
    for pb in pbones:
        pb.rotation_mode = "XYZ"

    def set_world_rot(pb, rx=0.0, ry=0.0, rz=0.0):
        rest_rot = pb.bone.matrix_local.to_3x3()
        world_delta = Euler((rx, ry, rz), "XYZ").to_matrix()
        local_delta = rest_rot.inverted() @ world_delta @ rest_rot
        pb.rotation_euler = local_delta.to_euler("XYZ")

    def key_pose(frame, rot_map, root_offset=(0, 0, 0), skull_offset=(0, 0, 0)):
        bpy.context.scene.frame_set(frame)
        for pb in pbones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
            pb.scale = (1, 1, 1)
        rt = pbones["Root"]
        rt.location = rt.bone.matrix_local.to_3x3().inverted() @ Vector(root_offset)
        sk = pbones["Skull"]
        sk.location = sk.bone.matrix_local.to_3x3().inverted() @ Vector(skull_offset)
        for name, rot in rot_map.items():
            if name in pbones:
                set_world_rot(pbones[name], *rot)
        for pb in pbones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name in ("Root", "Skull"):
                pb.keyframe_insert(data_path="location", frame=frame)

    def make_action(name):
        arm_obj.animation_data_create()
        arm_obj.animation_data.use_nla = False
        act = bpy.data.actions.new(name=name)
        act.use_fake_user = True
        arm_obj.animation_data.action = act
        return act

    def finalize_action(act):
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
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = act.name
        strip = track.strips.new(act.name, 1, act)
        strip.action_frame_start = act.frame_range[0]
        strip.action_frame_end = act.frame_range[1]
        arm_obj.animation_data.action = None

    # 1. IDLE (72 frames = 3.0s menacing breathing hover + bobbing skull + billowing tattered cloak)
    a_idle = make_action("Idle")
    for frame in (1, 19, 37, 55, 73):
        t = 0.0 if frame == 73 else ((frame - 1) / 72.0) * math.tau
        b = math.sin(t)
        key_pose(frame, {
            "Spine":    (0.03 * b, 0.0, 0.025 * math.cos(t)),
            "Chest":    (0.04 * b, 0.0, -0.035 * math.sin(t)),
            "Head":     (-0.04 * b, 0.04 * math.sin(t), 0.06 * math.cos(t)),
            "StaffArm": (-0.05 * b, 0.0, 0.03 * b),
            "BookArm":  (0.06 * math.cos(t), 0.0, 0.0),
            "Skull":    (0.08 * math.sin(t + 0.5), 0.12 * math.cos(t), 0.22 * math.sin(t)),
            "Cloak_L":  (0.06 * b, 0.05 * math.cos(t), 0.06 * math.sin(t)),
            "Cloak_R":  (0.05 * math.cos(t), -0.05 * b, -0.05 * math.cos(t)),
            "Cloak_B":  (0.08 + 0.06 * b, 0.0, 0.04 * math.sin(t)),
        }, (0, 0, 0.12 * b), (0.06 * math.cos(t), 0.05 * math.sin(t), 0.18 * math.sin(t + 0.4)))
    finalize_action(a_idle)

    # 2. CAST_STAFF (30 frames = 1.25s raise staff hook skyward, then slam!)
    a_staff = make_action("Cast_Staff")
    key_pose(1, {})
    key_pose(11, {
        "Spine": (-0.10, 0.0, -0.10),
        "Chest": (-0.12, 0.0, -0.12),
        "Head":  (-0.14, 0.0, 0.10),
        "StaffArm": (-0.28, -0.22, -0.10),
        "Skull": (-0.15, 0.0, -0.20),
        "Cloak_B": (0.20, 0, 0),
    }, (0, 0.05, 0.24), (0, 0, 0.30))
    key_pose(17, {
        "Spine": (0.18, 0.0, 0.12),
        "Chest": (0.20, 0.0, 0.14),
        "Head":  (0.06, 0.0, -0.10),
        "StaffArm": (0.18, 0.14, 0.12),
        "Skull": (0.20, 0.0, 0.24),
        "Cloak_L": (0.22, 0.12, 0),
        "Cloak_R": (0.22, -0.12, 0),
        "Cloak_B": (0.30, 0, 0),
    }, (0, -0.12, -0.04), (0.12, -0.14, -0.08))
    key_pose(31, {})
    finalize_action(a_staff)

    # 3. CAST_BOOK (30 frames = 1.25s open grimoire flares skyward as runes erupt!)
    a_book = make_action("Cast_Book")
    key_pose(1, {})
    key_pose(12, {
        "Spine": (-0.08, 0.0, 0.12),
        "Chest": (-0.10, 0.0, 0.14),
        "Head":  (-0.12, 0.0, -0.12),
        "BookArm": (-0.34, 0.18, 0.10),
        "Skull": (-0.22, 0.0, 0.30),
        "Cloak_B": (0.24, 0, 0),
    }, (0, 0.04, 0.22), (0.16, -0.12, 0.34))
    key_pose(20, {
        "Spine": (0.12, 0.0, 0.06),
        "Chest": (0.14, 0.0, 0.08),
        "BookArm": (-0.16, 0.08, 0.05),
        "Skull": (0.14, 0.0, -0.18),
        "Cloak_L": (0.20, 0.16, 0),
        "Cloak_R": (0.20, -0.16, 0),
        "Cloak_B": (0.28, 0, 0),
    }, (0, -0.08, 0.10), (0.10, -0.22, 0.22))
    key_pose(31, {})
    finalize_action(a_book)

    # 4. CAST_BEAM (40 frames = 1.67s twin-focus channel between staff & book!)
    a_beam = make_action("Cast_Beam")
    key_pose(1, {})
    key_pose(12, {
        "Spine": (0.08, 0.0, 0.0),
        "Chest": (0.10, 0.0, 0.0),
        "StaffArm": (-0.20, 0.18, 0.14),
        "BookArm":  (-0.22, -0.16, -0.14),
        "Skull":    (0.0, 0.0, 0.0),
        "Cloak_L":  (0.18, 0.22, 0),
        "Cloak_R":  (0.18, -0.22, 0),
        "Cloak_B":  (0.32, 0, 0),
    }, (0, -0.06, 0.28), (-0.24, -0.18, 0.16))
    key_pose(28, {
        "Spine": (0.12, 0.0, 0.0),
        "Chest": (0.14, 0.0, 0.0),
        "StaffArm": (-0.16, 0.22, 0.16),
        "BookArm":  (-0.18, -0.20, -0.16),
        "Cloak_L":  (0.24, 0.28, 0),
        "Cloak_R":  (0.24, -0.28, 0),
        "Cloak_B":  (0.38, 0, 0),
    }, (0, -0.10, 0.34), (-0.28, -0.22, 0.22))
    key_pose(41, {})
    finalize_action(a_beam)

    # 5. STAGGER (24 frames = 1.0s shield-shatter slump!)
    a_stag = make_action("Stagger")
    key_pose(1, {})
    stagger_pose = {
        "Spine": (-0.22, 0.06, 0.12),
        "Chest": (-0.24, 0.08, 0.14),
        "Head":  (0.28, 0.12, -0.14),
        "StaffArm": (0.16, -0.14, 0.0),
        "BookArm":  (0.18, 0.14, 0.0),
        "Skull":    (-0.24, 0.30, 0.25),
        "Cloak_B":  (-0.12, 0, 0),
    }
    key_pose(6, stagger_pose, (0, 0.22, -0.22), (0.18, 0.20, -0.35))
    key_pose(16, stagger_pose, (0, 0.18, -0.18), (0.14, 0.16, -0.28))
    key_pose(25, {})
    finalize_action(a_stag)

    # 6. DEATH (36 frames = 1.5s epic kneeling collapse!)
    a_death = make_action("Death")
    key_pose(1, {})
    death_pose = {
        "Spine": (0.28, 0.0, 0.12),
        "Chest": (0.34, 0.0, -0.10),
        "Head":  (0.42, 0.18, -0.18),
        "StaffArm": (0.26, -0.24, 0.0),
        "BookArm":  (0.30, 0.22, 0.0),
        "Skull":    (0.35, -0.25, 0.45),
        "Cloak_L":  (0.15, 0.22, 0),
        "Cloak_R":  (0.15, -0.22, 0),
        "Cloak_B":  (0.20, 0, 0),
    }
    key_pose(24, death_pose, (0, 0.22, -0.65), (0.25, 0.18, -0.85))
    key_pose(37, death_pose, (0, 0.22, -0.65), (0.25, 0.18, -0.85))
    finalize_action(a_death)

    bpy.ops.object.mode_set(mode="OBJECT")
    arm_obj.animation_data.use_nla = True

    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    # Export game-ready GLB
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    mesh_obj.select_set(True)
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
        export_lights=False,
        export_cameras=False,
    )
    mb = os.path.getsize(OUT_GLB) / (1024 * 1024)
    print(f"EXPORTED {OUT_GLB} size={mb:.2f} MB")
    if SKIP_RENDERS:
        print("MAGUS_BUILD_DONE")
        return

    # Verification renders
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 20
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 640
    sc.render.resolution_y = 640
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("W")
    if not world.node_tree:
        world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.04, 0.06, 0.10, 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = 1.0
    sc.world = world

    def area(name, loc, energy, color, sz):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.color = color
        ld.size = sz
        ob = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(ob)
        ob.location = loc
        ob.rotation_euler = (Vector((0, 0, 2.3)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    area("Key", (-4.5, -6.5, 6.0), 1200, (0.94, 0.98, 1.0), 4.0)
    area("Fill", (5.0, -4.5, 3.6), 550, (0.45, 0.85, 0.92), 4.5)
    area("Rim", (2.5, 6.5, 5.2), 1100, (0.35, 0.95, 0.82), 3.6)

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = 5.6
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam

    arm_obj.animation_data.use_nla = False
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    def render(aname, frame, fname, loc, target=(0, 0, 2.3)):
        arm_obj.animation_data.action = bpy.data.actions[aname]
        sc.frame_set(0)
        sc.frame_set(frame)
        bpy.context.view_layer.update()
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(RENDER_DIR, fname)
        bpy.ops.render.render(write_still=True)

    render("Idle", 1, "magus_front.png", (0, -9.0, 2.3))
    render("Idle", 19, "magus_quarter.png", (5.2, -7.8, 3.2))
    render("Cast_Staff", 11, "magus_cast.png", (4.8, -8.2, 3.0))
    render("Stagger", 8, "magus_stagger.png", (4.8, -8.2, 2.8))
    print("MAGUS_BUILD_DONE")


if __name__ == "__main__":
    build_scene()
