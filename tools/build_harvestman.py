"""Prepare the Harvestman enemy FBX for Sigilfall (GTX 1650 optimized).

Pipeline:
1. Import ANALOG_SKETCHFAB.fbx with its existing rig, UVs, and vertex weights.
2. Optimize PBR textures (BaseColor, Roughness, Normal) to 1024x1024 for fast VRAM/load.
3. Normalize scale (~2.54 m tall, towering over the 1.82 m mage) and plant feet at Z = 0.
4. Author 5 smooth horror animations (NLA disabled while keying to avoid bleed):
   Idle, Walk, Hit, Lift, Death.
5. Export public/models/harvestman.glb and render verification poses.
"""
import math
import os
import sys
import bpy  # type: ignore[import-not-found]
from mathutils import Vector, Euler  # type: ignore[import-not-found]

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC_DIR = r"C:\Users\hp\.gemini\antigravity\brain\eca99c07-fb36-484c-ba8b-0c1b0b292663\scratch\harvestman"
FBX_PATH = os.path.join(SRC_DIR, "source", "ANALOG_SKETCHFAB.fbx")
TEX_BASE = os.path.join(SRC_DIR, "textures", "DefaultMaterial_BaseColor.png")
TEX_NORM = os.path.join(SRC_DIR, "textures", "DefaultMaterial_Normal.png")
TEX_ROUGH = os.path.join(SRC_DIR, "textures", "DefaultMaterial_Roughness.png")
OUT_GLB = os.path.join(ROOT, "public", "models", "harvestman.glb")
OUT_BLEND = os.path.join(ROOT, "renders", "harvestman.blend")
RENDER_DIR = os.path.join(ROOT, "renders")

os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
os.makedirs(RENDER_DIR, exist_ok=True)

TARGET_HEIGHT = 2.52  # Menacing height above the ~1.82 m mage
TEX_MAX = 1024        # Lean VRAM footprint for GTX 1650


SKIP_RENDERS = "--skip-renders" in sys.argv
OPT_TEX_DIR = os.path.join(SRC_DIR, "tex_1024")
os.makedirs(OPT_TEX_DIR, exist_ok=True)


def load_resized_image(path, colorspace="sRGB", max_size=TEX_MAX, as_jpeg=False, force=False):
    """Resize to max_size and re-encode cleanly to 8-bit RGB so packed GLB stays lean."""
    stem = os.path.splitext(os.path.basename(path))[0]
    ext = ".jpg" if as_jpeg else ".png"
    out_path = os.path.join(OPT_TEX_DIR, f"{stem}_{max_size}{ext}")
    if force or not os.path.exists(out_path):
        tmp = bpy.data.images.load(path, check_existing=False)
        tmp.colorspace_settings.name = colorspace
        w, h = tmp.size[0], tmp.size[1]
        if max(w, h) > max_size:
            scale = max_size / float(max(w, h))
            tmp.scale(max(64, int(w * scale)), max(64, int(h * scale)))
        # Write via scene image_settings with Raw transform to force 8-bit RGB (no 16-bit bloat!)
        sc = bpy.context.scene
        prev_vt = sc.view_settings.view_transform
        prev_fmt = sc.render.image_settings.file_format
        prev_mode = sc.render.image_settings.color_mode
        prev_depth = sc.render.image_settings.color_depth
        prev_comp = sc.render.image_settings.compression
        prev_q = sc.render.image_settings.quality
        sc.view_settings.view_transform = "Raw"
        sc.render.image_settings.file_format = "JPEG" if as_jpeg else "PNG"
        sc.render.image_settings.color_mode = "RGB"
        sc.render.image_settings.color_depth = "8"
        sc.render.image_settings.compression = 95
        sc.render.image_settings.quality = 88
        tmp.save_render(out_path, scene=sc)
        sc.view_settings.view_transform = prev_vt
        sc.render.image_settings.file_format = prev_fmt
        sc.render.image_settings.color_mode = prev_mode
        sc.render.image_settings.color_depth = prev_depth
        sc.render.image_settings.compression = prev_comp
        sc.render.image_settings.quality = prev_q
        bpy.data.images.remove(tmp)
    img = bpy.data.images.load(out_path, check_existing=True)
    img.colorspace_settings.name = colorspace
    img.pack()
    return img


def build_material():
    mat = bpy.data.materials.new("M_Harvestman")
    if not mat.node_tree:
        mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Metallic"].default_value = 0.08
    bsdf.inputs["Specular IOR Level"].default_value = 0.55

    # Base color (JPEG at 1024 keeps file lean while preserving painted detail)
    n_base = nt.nodes.new("ShaderNodeTexImage")
    n_base.image = load_resized_image(TEX_BASE, "sRGB", max_size=1024, as_jpeg=True)
    nt.links.new(n_base.outputs["Color"], bsdf.inputs["Base Color"])

    # Roughness (JPEG at 1024)
    n_rough = nt.nodes.new("ShaderNodeTexImage")
    n_rough.image = load_resized_image(TEX_ROUGH, "Non-Color", max_size=1024, as_jpeg=True)
    nt.links.new(n_rough.outputs["Color"], bsdf.inputs["Roughness"])

    # Normal map (8-bit RGB PNG at 1024 avoids both 16-bit bloat and JPEG normal artifacts!)
    n_norm = nt.nodes.new("ShaderNodeTexImage")
    n_norm.image = load_resized_image(TEX_NORM, "Non-Color", max_size=1024, as_jpeg=False, force=True)
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    nmap.inputs["Strength"].default_value = 1.15
    nt.links.new(n_norm.outputs["Color"], nmap.inputs["Color"])
    nt.links.new(nmap.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def compute_bounds(meshes):
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for obj in meshes:
        mw = obj.matrix_world
        for v in obj.data.vertices:
            wc = mw @ v.co
            min_v.x = min(min_v.x, wc.x)
            min_v.y = min(min_v.y, wc.y)
            min_v.z = min(min_v.z, wc.z)
            max_v.x = max(max_v.x, wc.x)
            max_v.y = max(max_v.y, wc.y)
            max_v.z = max(max_v.z, wc.z)
    return min_v, max_v


def build_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=FBX_PATH, automatic_bone_orientation=False)

    arm_obj = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]

    # Normalize scale & plant feet at Z = 0, centered on X/Y
    min_v, max_v = compute_bounds(meshes)
    cur_h = max(0.01, max_v.z - min_v.z)
    scale = TARGET_HEIGHT / cur_h
    cx = 0.5 * (min_v.x + max_v.x)
    cy = 0.5 * (min_v.y + max_v.y)
    arm_obj.scale = (scale, scale, scale)
    arm_obj.location = (-cx * scale, -cy * scale, -min_v.z * scale)
    bpy.context.view_layer.update()

    # Apply transforms cleanly to armature & child meshes (keeps skin weights valid!)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.context.view_layer.update()

    # Ensure feet sit exactly at Z = 0 using evaluated vertex positions
    min_v, max_v = compute_bounds(meshes)
    print(f"NORMALIZED bounds min={[round(c,3) for c in min_v]} max={[round(c,3) for c in max_v]} h={max_v.z-min_v.z:.3f}m")

    # Assign optimized PBR material and drop unused vertex colors
    mat = build_material()
    for m in meshes:
        m.data.materials.clear()
        m.data.materials.append(mat)
        for p in m.data.polygons:
            p.use_smooth = True
        while len(m.data.color_attributes) > 0:
            m.data.color_attributes.remove(m.data.color_attributes[0])

    # ------------------------------------------------------------------------
    # Animation authoring (24 fps, smooth Bezier, NLA disabled during keying!)
    # Facing -Y in Blender (+Z in Three.js glTF export)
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

    def reset_pose():
        for pb in pbones:
            pb.location = (0, 0, 0)
            pb.rotation_euler = (0, 0, 0)
            pb.scale = (1, 1, 1)

    def auto_ground_root(clearance=0.0):
        bpy.context.view_layer.update()
        deps = bpy.context.evaluated_depsgraph_get()
        deps.update()
        body = bpy.data.objects["harvestman"]
        ev = body.evaluated_get(deps)
        me = ev.to_mesh()
        min_z = min((ev.matrix_world @ v.co).z for v in me.vertices)
        ev.to_mesh_clear()
        root = pbones["Bone"]
        root.location += root.bone.matrix_local.to_3x3().inverted() @ Vector((0, 0, clearance - min_z))
        bpy.context.view_layer.update()

    def key_pose(frame, rot_map, root_offset=(0, 0, 0), ground_clearance=None):
        bpy.context.scene.frame_set(frame)
        reset_pose()
        root = pbones["Bone"]
        root.location = root.bone.matrix_local.to_3x3().inverted() @ Vector(root_offset)
        for name, rot in rot_map.items():
            if name in pbones:
                set_world_rot(pbones[name], *rot)
        if ground_clearance is not None:
            auto_ground_root(ground_clearance)
        for pb in pbones:
            pb.keyframe_insert(data_path="rotation_euler", frame=frame)
            if pb.name == "Bone":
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

    # Helper to fan all 8 back scythe limbs smoothly
    SWORD_CHAINS = [
        ("Sword.R", "Sword.R.001", "Sword.R.002", +1, 0.0),
        ("Sword.R.004", "Sword.R.005", "Sword.R.006", +1, 0.7),
        ("Sword.R.008", "Sword.R.009", "Sword.R.010", +1, 1.4),
        ("Sword.R.012", "Sword.R.013", "Sword.R.014", +1, 2.1),
        ("Sword.L", "Sword.L.001", "Sword.L.002", -1, 0.4),
        ("Sword.L.004", "Sword.L.005", "Sword.L.006", -1, 1.1),
        ("Sword.L.008", "Sword.L.009", "Sword.L.010", -1, 1.8),
        ("Sword.L.012", "Sword.L.013", "Sword.L.014", -1, 2.5),
    ]

    # 1. IDLE (60 frames = 2.5s eerie crooked breathing + creeping spider limbs)
    a_idle = make_action("Idle")
    for frame in (1, 16, 31, 46, 61):
        t = (frame - 1) / 60.0 * math.tau
        breath = math.sin(t)
        sway = math.sin(t * 0.5) if frame != 61 else 0.0
        if frame == 61:
            t = 0.0
            breath = 0.0
        rot = {
            "Bone.Root": (0.04 * breath, 0.0, 0.04 * math.sin(t)),
            "Bone.003":  (0.06 * breath, 0.02 * sway, -0.05 * math.sin(t)),
            "Bone.005":  (-0.04 * breath, 0.08 * math.sin(t), 0.06 * math.cos(t)),
            "Bone.006":  (-0.03 * breath, 0.08 * math.cos(t), -0.07 * math.sin(t)),
            "Head":      (0.05 * math.sin(t + 0.6), 0.14 * math.sin(t), 0.08 * math.cos(t)),
            "RYKA":      (0.08 * math.sin(t + 0.5), 0.04, 0.05 * math.cos(t)),
            "RYKA.001":  (-0.12 * math.sin(t + 0.8), 0.0, 0.0),
            "RYKA.002":  (-0.08 * math.cos(t), 0.0, 0.0),
        }
        for b0, b1, b2, side, ph in SWORD_CHAINS:
            w = math.sin(t + ph)
            rot[b0] = (0.09 * w, -0.08 * side * (0.5 + 0.5 * w), 0.06 * side * w)
            rot[b1] = (0.11 * math.sin(t + ph + 0.6), 0.0, 0.0)
            rot[b2] = (0.08 * math.sin(t + ph + 1.1), 0.0, 0.0)
        key_pose(frame, rot, (0, 0, 0.015 * breath))
    finalize_action(a_idle)

    # 2. WALK (24 frames = 1.0s stalking skeletal stride, auto-grounded feet)
    a_walk = make_action("Walk")
    for frame, s in ((1, 1), (7, 0), (13, -1), (19, 0), (25, 1)):
        if s != 0:
            rot = {
                "Bone":     (0.04, 0.0, 0.08 * s),
                "Bone.003": (0.10, 0.0, -0.10 * s),
                "Head":     (-0.06, 0.10 * s, -0.08 * s),
                "Leg.R":     (-0.34 * s, 0.0, 0.0),
                "Leg.R.001": (0.28 if s > 0 else 0.52, 0.0, 0.0),
                "Leg.R.002": (-0.10 if s > 0 else 0.25, 0.0, 0.0),
                "Leg.L":     (0.34 * s, 0.0, 0.0),
                "Leg.L.001": (0.52 if s > 0 else 0.28, 0.0, 0.0),
                "Leg.L.002": (0.25 if s > 0 else -0.10, 0.0, 0.0),
                "RYKA":      (-0.28 * s, 0.0, 0.0),
                "RYKA.001":  (-0.24, 0.0, 0.0),
            }
            for b0, b1, b2, side, ph in SWORD_CHAINS:
                rot[b0] = (0.18 * side * s, -0.08 * side, 0.08 * side * s)
                rot[b1] = (0.16 * side * s, 0.0, 0.0)
                rot[b2] = (0.10, 0.0, 0.0)
            key_pose(frame, rot, ground_clearance=0.0)
        else:
            lead = 1 if frame == 7 else -1
            rot = {
                "Bone":     (0.03, 0.0, 0.0),
                "Bone.003": (0.08, 0.0, 0.0),
                "Head":     (-0.05, -0.08 * lead, 0.0),
                "Leg.R":     (-0.08 * lead, 0.0, 0.0),
                "Leg.R.001": (0.35 if lead < 0 else 0.14, 0.0, 0.0),
                "Leg.L":     (0.08 * lead, 0.0, 0.0),
                "Leg.L.001": (0.14 if lead < 0 else 0.35, 0.0, 0.0),
                "RYKA":      (0.0, 0.0, 0.0),
                "RYKA.001":  (-0.18, 0.0, 0.0),
            }
            for b0, b1, b2, side, ph in SWORD_CHAINS:
                rot[b0] = (0.10, -0.06 * side, 0.0)
                rot[b1] = (0.12, 0.0, 0.0)
                rot[b2] = (0.08, 0.0, 0.0)
            key_pose(frame, rot, ground_clearance=0.0)
    finalize_action(a_walk)

    # 3. HIT (12 frames = 0.50s violent horror recoil + back scythes flare open)
    a_hit = make_action("Hit")
    key_pose(1, {})
    hit_rot = {
        "Bone":      (-0.16, 0.0, 0.10),
        "Bone.003":  (-0.30, 0.0, 0.16),
        "Bone.005":  (-0.18, 0.0, -0.14),
        "Head":      (-0.24, -0.22, -0.16),
        "RYKA":      (-0.42, -0.18, 0.0),
        "RYKA.001":  (-0.45, 0.0, 0.0),
        "Leg.R":     (-0.16, 0.0, 0.0),
        "Leg.R.001": (0.28, 0.0, 0.0),
        "Leg.L":     (0.14, 0.0, 0.0),
        "Leg.L.001": (0.22, 0.0, 0.0),
    }
    for b0, b1, b2, side, ph in SWORD_CHAINS:
        hit_rot[b0] = (0.34, -0.40 * side, 0.28 * side)
        hit_rot[b1] = (-0.28, 0.0, 0.0)
        hit_rot[b2] = (-0.18, 0.0, 0.0)
    key_pose(3, hit_rot, (0, 0.14, -0.06))
    key_pose(13, {})
    finalize_action(a_hit)

    # 4. LIFT (24 frames = 1.0s panicked flailing when lifted/grabbed)
    a_lift = make_action("Lift")
    for frame, p in ((1, 1), (7, -1), (13, 1), (19, -1), (25, 1)):
        rot = {
            "Bone":      (-0.12 * p, 0.08 * p, 0.14 * p),
            "Bone.003":  (-0.18, 0.0, -0.14 * p),
            "Head":      (-0.20, 0.24 * p, 0.16 * p),
            "Leg.R":     (0.42 * p, 0.0, 0.0),
            "Leg.R.001": (0.65 if p > 0 else 0.22, 0.0, 0.0),
            "Leg.L":     (-0.42 * p, 0.0, 0.0),
            "Leg.L.001": (0.22 if p > 0 else 0.65, 0.0, 0.0),
            "RYKA":      (-0.60, 0.20 * p, 0.0),
            "RYKA.001":  (-0.50 * p, 0.0, 0.0),
        }
        for b0, b1, b2, side, ph in SWORD_CHAINS:
            rot[b0] = (0.28 * p * side, -0.35 * side, 0.22 * p)
            rot[b1] = (-0.25 * p, 0.0, 0.0)
            rot[b2] = (0.20 * p, 0.0, 0.0)
        key_pose(frame, rot, (0, 0, 0.04 * p))
    finalize_action(a_lift)

    # 5. DEATH (20 frames = 0.83s crumple collapse onto knees/ground)
    a_death = make_action("Death")
    key_pose(1, {})
    death_rot = {
        "Bone":      (0.38, 0.0, 0.16),
        "Bone.003":  (0.52, 0.0, -0.14),
        "Bone.005":  (0.40, 0.0, 0.12),
        "Head":      (0.42, 0.24, -0.18),
        "Leg.R":     (-1.05, 0.0, 0.0),
        "Leg.R.001": (1.65, 0.0, 0.0),
        "Leg.L":     (-0.98, 0.0, 0.0),
        "Leg.L.001": (1.55, 0.0, 0.0),
        "RYKA":      (0.65, 0.15, 0.0),
        "RYKA.001":  (-0.95, 0.0, 0.0),
    }
    for b0, b1, b2, side, ph in SWORD_CHAINS:
        death_rot[b0] = (-0.10, 0.35 * side, -0.22 * side)
        death_rot[b1] = (0.45, 0.0, 0.0)
        death_rot[b2] = (0.35, 0.0, 0.0)
    key_pose(14, death_rot, root_offset=(0.0, 0.16, -0.78))
    key_pose(21, death_rot, root_offset=(0.0, 0.16, -0.78))
    finalize_action(a_death)

    bpy.ops.object.mode_set(mode="OBJECT")
    arm_obj.animation_data.use_nla = True

    # Save blend source
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

    # Export game-ready GLB (only armature + meshes, embedded 1024 PBR textures, all 5 clips)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for m in meshes:
        m.select_set(True)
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
        export_image_format="AUTO",
    )
    mb = os.path.getsize(OUT_GLB) / (1024 * 1024)
    print(f"EXPORTED {OUT_GLB} size={mb:.2f} MB")
    if SKIP_RENDERS:
        print("HARVESTMAN_BUILD_DONE")
        return

    # ------------------------------------------------------------------------
    # Render verification shots
    # ------------------------------------------------------------------------
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 20
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 640
    sc.render.resolution_y = 760
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("W")
    if not world.node_tree:
        world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (0.06, 0.08, 0.12, 1)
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
        ob.rotation_euler = (Vector((0, 0, 1.25)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    area("Key", (-2.6, -3.6, 3.4), 380, (1.0, 0.96, 0.92), 2.4)
    area("Fill", (2.8, -2.5, 2.0), 180, (0.60, 0.80, 1.0), 2.6)
    area("Rim", (1.6, 3.4, 3.0), 420, (0.95, 0.58, 0.38), 2.0)

    bpy.ops.mesh.primitive_plane_add(size=10, location=(0, 0, 0))
    fl = bpy.context.object
    fl_mat = bpy.data.materials.new("M_Floor")
    if not fl_mat.node_tree:
        fl_mat.use_nodes = True
    fl_mat.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.05, 0.07, 0.11, 1)
    fl_mat.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.72
    fl.data.materials.append(fl_mat)

    cam_d = bpy.data.cameras.new("Cam")
    cam_d.type = "ORTHO"
    cam_d.ortho_scale = 3.05
    cam = bpy.data.objects.new("Cam", cam_d)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam

    arm_obj.animation_data.use_nla = False
    for tr in arm_obj.animation_data.nla_tracks:
        tr.mute = True

    def show_action(aname, frame):
        arm_obj.animation_data.action = bpy.data.actions[aname]
        sc.frame_set(0)
        sc.frame_set(frame)
        bpy.context.view_layer.update()

    def render(name, loc, target=(0, 0, 1.25)):
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(RENDER_DIR, f"harvestman_{name}.png")
        bpy.ops.render.render(write_still=True)

    show_action("Idle", 1)
    render("front", (0, -6.0, 1.25))
    render("quarter", (3.6, -5.0, 1.65))
    render("side", (6.0, 0, 1.25))

    show_action("Walk", 1)
    render("walk", (5.5, -2.5, 1.35))

    show_action("Hit", 3)
    render("hit", (3.4, -5.0, 1.45))

    show_action("Death", 18)
    render("death", (3.6, -5.0, 1.15))

    print("HARVESTMAN_BUILD_DONE")


if __name__ == "__main__":
    build_scene()
