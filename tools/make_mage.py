"""Build the Sigilfall battle mage in Blender.

Run: blender -b --python tools/make_mage.py -- --stage body|full
Body pass: one continuous Skin + Subdivision mesh, 1.8 m, 7.5 heads, A-pose,
locally refined head and sculpted anatomy (no stacked primitives).
"""
import bpy
import bmesh
import math
import os
import sys
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RENDERS = os.path.join(ROOT, "renders")
MODELS = os.path.join(ROOT, "public", "models")
STAGE = "body"
if "--stage" in sys.argv:
    STAGE = sys.argv[sys.argv.index("--stage") + 1]

Z_TOP = 1.80
HEAD_H = 0.24  # 7.5 heads
MAT_SKIN = None
MAT_EYE = None
MAT_HAIR = None


def srgb(hex_color):
    h = hex_color.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def simple_mat(name, hex_color, metallic=0.0, roughness=0.6, emit=None, emit_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*srgb(hex_color), 1.0)
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if emit:
        bsdf.inputs["Emission Color"].default_value = (*srgb(emit), 1.0)
        bsdf.inputs["Emission Strength"].default_value = emit_strength
    else:
        bsdf.inputs["Emission Color"].default_value = (0, 0, 0, 1)
        bsdf.inputs["Emission Strength"].default_value = 0.0
    return mat


def activate(obj):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj


def apply_modifier(obj, name):
    activate(obj)
    bpy.ops.object.modifier_apply(modifier=name)


def gauss(d, sigma):
    return math.exp(-(d * d) / (2.0 * sigma * sigma))


def clamp01(v):
    return max(0.0, min(1.0, v))


# ----------------------------------------------------------------------------
# Body graph for the Skin modifier. X = left/right, -Y = forward, Z = up.
# ----------------------------------------------------------------------------
ARM = {}

TOES = [  # offset from foot center, base y/z/r, tip y/z/r
    (-0.034, -0.150, 0.028, 0.0170, -0.208, 0.024, 0.0150),   # hallux
    (-0.011, -0.155, 0.026, 0.0130, -0.214, 0.021, 0.0115),
    (0.010, -0.152, 0.025, 0.0125, -0.206, 0.020, 0.0110),
    (0.029, -0.146, 0.024, 0.0120, -0.193, 0.019, 0.0105),
    (0.046, -0.138, 0.023, 0.0120, -0.176, 0.018, 0.0100),
]


def body_graph():
    n, e, idx = [], [], {}

    def add(name, x, y, z, rx, ry):
        idx[name] = len(n)
        n.append((name, x, y, z, rx, ry))

    def link(a, b):
        e.append((idx[a], idx[b]))

    # spine and head
    add("pelvis", 0, 0.010, 0.975, 0.156, 0.114)
    add("waist", 0, 0.000, 1.100, 0.130, 0.094)
    add("abs", 0, -0.006, 1.205, 0.150, 0.104)
    add("ribs", 0, -0.012, 1.300, 0.204, 0.118)
    add("chest", 0, -0.018, 1.385, 0.255, 0.134)
    add("neck0", 0, 0.006, 1.480, 0.080, 0.068)
    add("neck1", 0, 0.006, 1.540, 0.058, 0.055)
    add("jaw", 0, -0.016, 1.592, 0.074, 0.090)
    add("skull", 0, 0.000, 1.676, 0.097, 0.113)
    add("crown", 0, 0.010, 1.732, 0.084, 0.096)
    for a, b in (("pelvis", "waist"), ("waist", "abs"), ("abs", "ribs"), ("ribs", "chest"),
                 ("chest", "neck0"), ("neck0", "neck1"), ("neck1", "jaw"), ("jaw", "skull"),
                 ("skull", "crown")):
        link(a, b)

    for s, tag in ((1, "L"), (-1, "R")):
        # arm chain (A-pose, ~42 deg from vertical)
        add("clav" + tag, s * 0.085, -0.004, 1.454, 0.084, 0.070)
        add("shld" + tag, s * 0.158, 0.000, 1.442, 0.064, 0.066)
        add("delt" + tag, s * 0.186, 0.000, 1.400, 0.058, 0.064)
        add("uparm" + tag, s * 0.224, 0.000, 1.352, 0.054, 0.058)
        add("elbow" + tag, s * 0.318, 0.004, 1.252, 0.043, 0.044)
        add("fore" + tag, s * 0.418, 0.002, 1.140, 0.047, 0.048)
        add("wrist" + tag, s * 0.518, -0.004, 1.030, 0.029, 0.026)
        for a, b in (("chest", "clav" + tag), ("clav" + tag, "shld" + tag),
                     ("shld" + tag, "delt" + tag), ("delt" + tag, "uparm" + tag),
                     ("uparm" + tag, "elbow" + tag), ("elbow" + tag, "fore" + tag),
                     ("fore" + tag, "wrist" + tag)):
            link(a, b)

        # hand: palm, four fingers, thumb, built in the arm frame
        w = Vector((s * 0.518, -0.004, 1.030))
        sh = Vector((s * 0.158, 0.000, 1.442))
        u = (w - sh).normalized()
        ARM[tag] = {"sh": sh, "elbow": Vector((s * 0.318, 0.004, 1.252)),
                    "wrist": w, "u": u}
        palm = w + u * 0.060
        add("palm" + tag, palm.x, palm.y, palm.z, 0.046, 0.023)
        link("wrist" + tag, "palm" + tag)
        for fi, (yo, ln) in enumerate(zip((-0.036, -0.013, 0.010, 0.031), (0.95, 1.0, 0.94, 0.82))):
            base = w + u * 0.092 + Vector((0, yo, 0))
            tip = base + u * (0.078 * ln) + Vector((-s * 0.012, yo * 0.20, -0.004))
            add("f%d_a%s" % (fi, tag), base.x, base.y, base.z, 0.0118, 0.0106)
            add("f%d_b%s" % (fi, tag), tip.x, tip.y, tip.z, 0.0092, 0.0082)
            link("palm" + tag, "f%d_a%s" % (fi, tag))
            link("f%d_a%s" % (fi, tag), "f%d_b%s" % (fi, tag))
        tb = palm + Vector((-s * 0.020, -0.040, -0.016))
        tt = tb + Vector((s * 0.022, -0.030, -0.026))
        add("thumb_a" + tag, tb.x, tb.y, tb.z, 0.017, 0.015)
        add("thumb_b" + tag, tt.x, tt.y, tt.z, 0.012, 0.011)
        link("palm" + tag, "thumb_a" + tag)
        link("thumb_a" + tag, "thumb_b" + tag)

        # leg chain
        add("hip" + tag, s * 0.088, 0.008, 0.945, 0.094, 0.106)
        add("thigh" + tag, s * 0.096, 0.000, 0.830, 0.090, 0.100)
        add("thigh2" + tag, s * 0.098, 0.000, 0.715, 0.080, 0.092)
        add("lowthigh" + tag, s * 0.098, -0.006, 0.595, 0.067, 0.075)
        add("knee" + tag, s * 0.098, -0.012, 0.505, 0.058, 0.062)
        add("calf" + tag, s * 0.098, 0.014, 0.395, 0.062, 0.078)
        add("calf2" + tag, s * 0.098, 0.012, 0.280, 0.052, 0.062)
        add("ankle" + tag, s * 0.098, 0.014, 0.100, 0.036, 0.042)
        for a, b in (("pelvis", "hip" + tag), ("hip" + tag, "thigh" + tag),
                     ("thigh" + tag, "thigh2" + tag), ("thigh2" + tag, "lowthigh" + tag),
                     ("lowthigh" + tag, "knee" + tag), ("knee" + tag, "calf" + tag),
                     ("calf" + tag, "calf2" + tag), ("calf2" + tag, "ankle" + tag)):
            link(a, b)

        # foot: heel, midfoot, ball, and five toes
        add("heel" + tag, s * 0.096, 0.036, 0.045, 0.036, 0.040)
        add("midfoot" + tag, s * 0.100, -0.040, 0.047, 0.046, 0.040)
        add("ball" + tag, s * 0.102, -0.110, 0.034, 0.058, 0.030)
        link("ankle" + tag, "heel" + tag)
        link("heel" + tag, "midfoot" + tag)
        link("midfoot" + tag, "ball" + tag)
        for i, (off, by, bz, br, ty, tz, tr) in enumerate(TOES):
            add("t%d_a%s" % (i, tag), s * (0.102 + off), by, bz, br, br * 0.95)
            add("t%d_b%s" % (i, tag), s * (0.102 + off * 1.03), ty, tz, tr, tr * 0.92)
            link("ball" + tag, "t%d_a%s" % (i, tag))
            link("t%d_a%s" % (i, tag), "t%d_b%s" % (i, tag))
    return n, e


# ----------------------------------------------------------------------------
# Anatomical sculpting, applied after Skin + Subdivision are applied.
# ----------------------------------------------------------------------------
def sculpt_limb(me, p0, p1, rmax, fn):
    p0 = Vector(p0)
    p1 = Vector(p1)
    d = p1 - p0
    lensq = d.length_squared
    for v in me.vertices:
        rel = v.co - p0
        t = rel.dot(d) / lensq
        if t < -0.08 or t > 1.08:
            continue
        tc = clamp01(t)
        q = p0 + d * tc
        rad = v.co - q
        dist = rad.length
        if dist < 1e-6 or dist > rmax:
            continue
        delta = fn(tc, rad / dist)
        if delta:
            v.co += (rad / dist) * delta


def refine_region(obj, levels):
    """Locally subdivide quads for extra sculpt resolution (keeps one mesh)."""
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    for pred in levels:
        faces = [f for f in bm.faces if pred(f.calc_center_median())]
        if not faces:
            continue
        edges = list({e for f in faces for e in f.edges})
        bmesh.ops.subdivide_edges(bm, edges=edges, cuts=1, use_grid_fill=True, smooth=1.0)
    bm.to_mesh(obj.data)
    bm.free()
    obj.data.update()


def sculpt_face(v):
    x, y, z = v.co
    ax = abs(x)
    sx = 1.0 if x >= 0 else -1.0
    if z > 1.552 and y < 0.018:
        fw = clamp01((0.018 - y) / 0.03)
        f = 0.011 * gauss(ax - 0.040, 0.034) * gauss(z - 1.707, 0.012)        # brow ridge
        f += 0.005 * gauss(x, 0.016) * gauss(z - 1.700, 0.012)                # glabella
        f -= 0.014 * gauss(ax - 0.040, 0.025) * gauss(z - 1.681 - 0.10 * (ax - 0.040), 0.014)
        f += 0.005 * gauss(ax - 0.040, 0.019) * gauss(z - 1.690, 0.0038)      # upper lid
        f += 0.003 * gauss(ax - 0.040, 0.017) * gauss(z - 1.670, 0.0038)      # lower lid
        f -= 0.0025 * gauss(ax - 0.040, 0.020) * gauss(z - 1.697, 0.003)      # lid crease
        f += 0.010 * gauss(ax - 0.058, 0.026) * gauss(z - 1.648, 0.018)       # cheekbone
        f -= 0.007 * gauss(ax - 0.050, 0.020) * gauss(z - 1.610, 0.024)       # cheek hollow
        f -= 0.004 * gauss(ax - 0.082, 0.016) * gauss(z - 1.718, 0.022)       # temples
        f += 0.016 * gauss(x, 0.013) * gauss(z - 1.684, 0.030)                # bridge
        f += 0.026 * gauss(x, 0.014) * gauss(z - 1.660, 0.020)                # dorsum
        f += 0.036 * gauss(x, 0.017) * gauss(z - 1.647, 0.012)                # tip
        f += 0.014 * gauss(ax - 0.019, 0.0075) * gauss(z - 1.637, 0.008)      # alar wings
        f -= 0.004 * gauss(ax - 0.014, 0.006) * gauss(z - 1.627, 0.004)       # nostrils
        f -= 0.003 * gauss(ax - 0.028, 0.004) * gauss(z - 1.640, 0.010)       # alar crease
        f -= 0.002 * gauss((ax - 0.034) - 0.14 * (1.635 - z), 0.006) * gauss(z - 1.618, 0.015)
        f -= 0.003 * gauss(x, 0.005) * gauss(z - 1.619, 0.007)                # philtrum
        f += 0.012 * gauss(x, 0.027) * gauss(z - 1.609, 0.0055)               # upper lip
        f += 0.002 * gauss(ax - 0.008, 0.006) * gauss(z - 1.611, 0.005)
        f -= 0.006 * gauss(x, 0.030) * gauss(z - 1.6025, 0.0026)              # mouth line
        f += 0.011 * gauss(x, 0.024) * gauss(z - 1.594, 0.0065)               # lower lip
        f -= 0.004 * gauss(ax - 0.033, 0.006) * gauss(z - 1.603, 0.006)       # mouth corner
        f -= 0.005 * gauss(x, 0.026) * gauss(z - 1.582, 0.006)                # chin crease
        f += 0.022 * gauss(x, 0.030) * gauss(z - 1.571, 0.018)                # chin
        v.co.y -= f * fw
        v.co.z -= 0.004 * gauss(x, 0.017) * gauss(z - 1.647, 0.012) * fw
        jaww = 0.011 * gauss(ax - 0.062, 0.018) * gauss(z - 1.598, 0.022)
        taper = 0.17 * clamp01((1.604 - z) / 0.042) ** 1.5
        if ax > 0.010:
            v.co.x += sx * jaww * fw - x * taper

    # ears: helix rim, concha, lobule, tragus
    if 1.605 < z < 1.735 and ax > 0.055 and -0.04 < y < 0.055:
        ez, ey = 1.672, 0.012
        ear = 0.019 * gauss(z - ez, 0.027) * gauss(y - ey, 0.019)
        ear += 0.006 * gauss(math.hypot(y - ey, z - ez) - 0.021, 0.005) * clamp01((ax - 0.062) / 0.018)
        ear -= 0.007 * gauss(y - 0.004, 0.009) * gauss(z - 1.668, 0.010)
        ear += 0.006 * gauss(y - 0.016, 0.007) * gauss(z - 1.650, 0.007)
        ear += 0.004 * gauss(y + 0.006, 0.005) * gauss(z - 1.667, 0.006)
        v.co.x += sx * ear * clamp01((z - 1.605) / 0.012)

    # occiput fullness at the back of the skull
    if 1.60 < z < 1.76 and y > 0.03:
        v.co.y += 0.013 * gauss(z - 1.690, 0.038) * gauss(x, 0.060)

    # under-jaw carve: recess the neck beneath the jawline so the chin overhangs it
    z_jaw = 1.567 + 0.036 * clamp01(ax / 0.060)
    if z < z_jaw and z > 1.49 and ax < 0.095 and y < 0.02:
        carve = 0.032 * clamp01((z_jaw - z) / 0.016) * clamp01((0.02 - y) / 0.03)
        carve *= clamp01((0.095 - ax) / 0.03) * clamp01((z - 1.49) / 0.025)
        v.co.y += carve
        v.co.x *= 1.0 - 0.10 * carve / 0.032

    # neck: sternocleidomastoids and larynx
    if 1.49 < z < 1.645 and ax < 0.10 and y < 0.045:
        sline = 0.014 + 0.048 * clamp01((z - 1.50) / 0.135)
        scm = 0.0045 * gauss(ax - sline, 0.009) * clamp01((z - 1.495) / 0.025) * clamp01((1.645 - z) / 0.02)
        fwy = clamp01((0.042 - y) / 0.025)
        v.co.y -= scm * fwy
        v.co.x += sx * scm * 0.3 * fwy
        v.co.y -= 0.005 * gauss(x, 0.012) * gauss(z - 1.535, 0.013) * clamp01((0.03 - y) / 0.02)


def sculpt_torso(v):
    x, y, z = v.co
    ax = abs(x)
    sx = 1.0 if x >= 0 else -1.0
    if 0.86 < z < 1.50 and y < 0.05 and ax < 0.26:
        fw = clamp01((0.04 - y) / 0.05) * clamp01((0.26 - ax) / 0.04)
        f = 0.017 * gauss(ax - 0.088, 0.060) * gauss(z - 1.355, 0.058)         # pecs
        f -= 0.007 * gauss(x, 0.015) * gauss(z - 1.360, 0.070)                 # sternum
        f -= 0.004 * gauss(ax - 0.080, 0.060) * gauss(z - 1.292, 0.013)        # pec line
        f += 0.006 * gauss(ax - 0.095, 0.070) * gauss(z - 1.455, 0.012)        # clavicle
        f += 0.006 * gauss(ax - 0.105, 0.030) * gauss(z - 1.235, 0.055)        # serratus
        f -= 0.006 * gauss(x, 0.016) * gauss(z - 1.482, 0.012)                 # sternal notch
        for zi, amp in ((1.255, 0.006), (1.195, 0.007), (1.135, 0.006), (1.070, 0.005)):
            f += amp * gauss(ax - 0.038, 0.027) * gauss(z - zi, 0.020)
        f -= 0.003 * gauss(x, 0.008) * gauss(z - 1.165, 0.085)                 # linea alba
        xl = 0.036 + 0.078 * clamp01((z - 0.915) / 0.135)
        f += 0.007 * gauss(ax - xl, 0.013) * clamp01((z - 0.90) / 0.02) * clamp01((1.07 - z) / 0.03)
        v.co.y -= f * fw
    if 0.84 < z < 1.52 and y > -0.05 and ax < 0.26:
        bw = clamp01((y + 0.03) / 0.05) * clamp01((0.26 - ax) / 0.04)
        f = 0.013 * gauss(ax - 0.062, 0.045) * gauss(z - 1.448, 0.034)         # traps
        f += 0.008 * gauss(ax - 0.095, 0.040) * gauss(z - 1.365, 0.045)        # scapula
        f += 0.010 * gauss(ax - 0.125, 0.036) * gauss(z - 1.275, 0.065)        # lats
        f += 0.006 * gauss(ax - 0.036, 0.020) * gauss(z - 1.180, 0.080)        # erectors
        f -= 0.006 * gauss(x, 0.012) * gauss(z - 1.300, 0.140)                 # spine
        f += 0.026 * gauss(ax - 0.072, 0.050) * gauss(z - 0.940, 0.058)        # glutes
        f -= 0.012 * gauss(x, 0.013) * gauss(z - 0.950, 0.055)                 # cleft
        f += 0.005 * gauss(ax - 0.070, 0.045) * gauss(z - 0.865, 0.022)        # glute fold
        v.co.y += f * bw
    if 1.05 < z < 1.44 and 0.09 < ax < 0.26:
        v.co.x += sx * 0.010 * gauss(ax - 0.150, 0.030) * gauss(z - 1.300, 0.060)


def sculpt_limbs(me):
    for s, tag in ((1, "L"), (-1, "R")):
        sh, elbow, wrist, u = ARM[tag]["sh"], ARM[tag]["elbow"], ARM[tag]["wrist"], ARM[tag]["u"]

        def upper(t, r, s=s):
            front, back = max(0.0, -r.y), max(0.0, r.y)
            outer, inner = max(0.0, r.x * s), max(0.0, -r.x * s)
            out = 0.008 * gauss(t - 0.10, 0.14)
            out += 0.006 * gauss(t - 0.10, 0.12) * front
            out += 0.006 * gauss(t - 0.10, 0.12) * back
            out += 0.007 * gauss(t - 0.08, 0.10) * outer
            out += 0.012 * gauss(t - 0.46, 0.16) * front                          # biceps
            out += 0.006 * gauss(t - 0.40, 0.12) * front * outer                  # brachialis
            out += 0.009 * gauss(t - 0.42, 0.18) * back                           # triceps
            out += 0.006 * gauss(t - 0.50, 0.12) * back * inner
            out += 0.006 * gauss(t - 0.55, 0.12) * back * outer
            out -= 0.004 * gauss(t - 0.97, 0.06)
            out += 0.005 * gauss(t - 0.985, 0.03) * back                          # olecranon
            return out

        def fore(t, r, s=s):
            front, back = max(0.0, -r.y), max(0.0, r.y)
            outer, inner = max(0.0, r.x * s), max(0.0, -r.x * s)
            out = 0.011 * gauss(t - 0.22, 0.14) * front * outer                   # brachioradialis
            out += 0.008 * gauss(t - 0.30, 0.15) * back                           # extensors
            out += 0.007 * gauss(t - 0.30, 0.15) * front * inner                  # flexors
            out += 0.004 * gauss(t - 0.50, 0.16) * (front + back)
            out -= 0.003 * gauss(t - 0.95, 0.07)
            return out

        sculpt_limb(me, sh, elbow, 0.115, upper)
        sculpt_limb(me, elbow, wrist, 0.100, fore)

        hp = Vector((s * 0.090, 0.004, 0.950))
        kn = Vector((s * 0.098, -0.012, 0.505))
        an = Vector((s * 0.098, 0.014, 0.100))

        def thigh(t, r, s=s):
            front, back = max(0.0, -r.y), max(0.0, r.y)
            outer, inner = max(0.0, r.x * s), max(0.0, -r.x * s)
            out = 0.013 * gauss(t - 0.48, 0.20) * front                           # rectus femoris
            out += 0.012 * gauss(t - 0.36, 0.18) * outer * clamp01(0.4 + front)   # vastus lateralis
            out += 0.013 * gauss(t - 0.76, 0.10) * inner * front                  # vastus medialis
            out += 0.011 * gauss(t - 0.42, 0.22) * back                           # hamstrings
            out += 0.006 * gauss(t - 0.40, 0.18) * back * outer                   # biceps femoris
            out += 0.007 * gauss(t - 0.20, 0.15) * inner                          # adductors
            out -= 0.004 * gauss(t - 0.97, 0.05) * (outer + inner)
            out += 0.012 * gauss(t - 0.965, 0.040) * front                        # patella
            out += 0.005 * gauss(t - 0.955, 0.030) * (outer + inner)              # condyles
            out -= 0.006 * gauss(t - 0.95, 0.045) * back                          # popliteal
            return out

        def shin(t, r, s=s):
            front, back = max(0.0, -r.y), max(0.0, r.y)
            outer, inner = max(0.0, r.x * s), max(0.0, -r.x * s)
            out = 0.018 * gauss(t - 0.27, 0.13) * back * inner                    # medial gastroc
            out += 0.013 * gauss(t - 0.30, 0.13) * back * outer                   # lateral gastroc
            out += 0.007 * gauss(t - 0.48, 0.16) * back                           # soleus
            out += 0.005 * gauss(t - 0.35, 0.28) * front                          # tibia
            out += 0.005 * gauss(t - 0.45, 0.12) * outer                          # peroneus
            out += 0.006 * gauss(t - 0.84, 0.10) * back                           # achilles
            out -= 0.004 * gauss(t - 0.95, 0.07)
            out += 0.003 * gauss(t - 0.93, 0.03) * (outer + inner)                # malleoli
            return out

        sculpt_limb(me, hp, kn, 0.125, thigh)
        sculpt_limb(me, kn, an, 0.115, shin)

        # foot sculpting: flat sole, medial arch, instep, ankle bones
        for v in me.vertices:
            x, y, z = v.co
            ax = abs(x)
            if z < 0.13 and abs(ax - 0.10) < 0.09 and -0.26 < y < 0.09 and x * s > 0:
                if z < 0.032:
                    v.co.z = 0.010 + (z - 0.010) * 0.22
                    if y < 0.02:
                        v.co.z += 0.011 * gauss(y + 0.058, 0.030) * gauss(ax - 0.072, 0.020)
                if z > 0.055 and -0.09 < y < 0.035:
                    v.co.z += 0.007 * gauss(y + 0.020, 0.032) * gauss(ax - 0.100, 0.028)
                if 0.07 < z < 0.12 and abs(y - 0.012) < 0.035:
                    rx = x - s * 0.098
                    if abs(rx) > 0.006:
                        v.co.x += math.copysign(0.004, rx) * gauss(y - 0.010, 0.014) * gauss(z - 0.092, 0.010)


def sculpt_body(obj):
    me = obj.data
    for v in me.vertices:
        sculpt_face(v)
        sculpt_torso(v)
    sculpt_limbs(me)
    me.update()


def normalize_obj(obj):
    me = obj.data
    xs = [v.co.x for v in me.vertices]
    zs = [v.co.z for v in me.vertices]
    cx = 0.5 * (min(xs) + max(xs))
    zmin, zmax = min(zs), max(zs)
    scale = Z_TOP / (zmax - zmin)
    for v in me.vertices:
        v.co.x = (v.co.x - cx) * scale
        v.co.z = (v.co.z - zmin) * scale
        v.co.y *= scale
    me.update()
    return scale


def build_body():
    nodes, edges = body_graph()
    me = bpy.data.meshes.new("Mage_Body")
    me.from_pydata([(x, y, z) for _, x, y, z, _, _ in nodes], edges, [])
    me.update()
    obj = bpy.data.objects.new("Mage_Body", me)
    bpy.context.collection.objects.link(obj)
    activate(obj)

    skin = obj.modifiers.new("Skin", "SKIN")
    skin.branch_smoothing = 0.30
    skin.use_smooth_shade = True
    skin_layer = me.skin_vertices[0].data
    for i, (_, _, _, _, rx, ry) in enumerate(nodes):
        skin_layer[i].radius = (rx, ry)
        skin_layer[i].use_root = (i == 0)
    sub = obj.modifiers.new("Subdivision", "SUBSURF")
    sub.levels = 2
    sub.render_levels = 2
    sub.subdivision_type = "CATMULL_CLARK"
    apply_modifier(obj, "Skin")
    apply_modifier(obj, "Subdivision")
    print("BODY base verts %d polys %d" % (len(obj.data.vertices), len(obj.data.polygons)))

    normalize_obj(obj)
    refine_region(obj, [
        lambda c: c.z > 1.49 and abs(c.x) < 0.13 and c.y < 0.11,            # neck + head
        lambda c: 1.588 < c.z < 1.735 and c.y < 0.012 and abs(c.x) < 0.092,  # face
    ])
    sculpt_body(obj)
    normalize_obj(obj)
    me = obj.data
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(MAT_SKIN)
    return obj


def build_brows(body):
    """Thin silver eyebrow strips following the brow ridge."""
    saved = []
    for s, tag in ((1, "L"), (-1, "R")):
        pts = [(0.019, 1.697, 0.0035), (0.035, 1.703, 0.0062),
               (0.051, 1.706, 0.0062), (0.068, 1.701, 0.0030)]
        verts, faces = [], []
        for bx, bz, hh in pts:
            hit, loc, nrm, idx = body.ray_cast(Vector((s * bx, -1.0, bz)), Vector((0, 1, 0)))
            fy = loc.y if hit else -0.12
            for dy, dh in ((-0.005, hh), (-0.005, -hh), (0.003, -hh), (0.003, hh)):
                verts.append((s * bx, fy + dy, bz + dh))
        for i in range(len(pts) - 1):
            a, b = i * 4, (i + 1) * 4
            for k in range(4):
                k2 = (k + 1) % 4
                faces.append((a + k, a + k2, b + k2, b + k))
        faces.append((0, 3, 2, 1))
        e = (len(pts) - 1) * 4
        faces.append((e, e + 1, e + 2, e + 3))
        bm_me = bpy.data.meshes.new("Mage_Brow_" + tag)
        bm_me.from_pydata(verts, [], faces)
        bm_me.update()
        ob = bpy.data.objects.new("Mage_Brow_" + tag, bm_me)
        bpy.context.collection.objects.link(ob)
        bm_me.materials.append(MAT_HAIR)
        saved.append(ob)
    return saved


def build_eyes(body):
    objs = []
    me = body.data
    for s, tag in ((1, "L"), (-1, "R")):
        ex, ez = s * 0.040, 1.680
        near = [v.co.y for v in me.vertices
                if abs(v.co.x - ex) < 0.022 and abs(v.co.z - ez) < 0.014 and v.co.y < -0.03]
        ey = min(near) if near else -0.10
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.0170,
                                             location=(ex, ey - 0.003, ez))
        eye = bpy.context.object
        eye.name = "Mage_Eye_" + tag
        eye.scale = (1.18, 0.62, 0.64)
        eye.rotation_euler = (0, 0, s * math.radians(-10))
        eye.data.materials.append(MAT_EYE)
        for p in eye.data.polygons:
            p.use_smooth = True
        objs.append(eye)
    return objs


# ----------------------------------------------------------------------------
# Rendering
# ----------------------------------------------------------------------------
def setup_render():
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 32
    sc.cycles.use_denoising = True
    sc.render.resolution_x = 640
    sc.render.resolution_y = 880
    sc.render.film_transparent = False
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "Standard"
    try:
        sc.view_settings.look = "Medium High Contrast"
    except Exception:
        pass
    sc.view_settings.exposure = -0.15

    world = bpy.data.worlds.new("StudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.035, 0.048, 0.075, 1)
    bg.inputs[1].default_value = 1.0
    sc.world = world

    def area(name, loc, energy, color, size, target=(0, 0, 1.05)):
        ld = bpy.data.lights.new(name, "AREA")
        ld.energy = energy
        ld.color = color
        ld.size = size
        ob = bpy.data.objects.new(name, ld)
        bpy.context.collection.objects.link(ob)
        ob.location = loc
        d = Vector(target) - Vector(loc)
        ob.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
        return ob

    area("Key", (-2.2, -3.2, 3.0), 300, (1.0, 0.93, 0.86), 2.2)
    area("Fill", (2.6, -2.4, 1.8), 110, (0.62, 0.78, 1.0), 2.6)
    area("Rim", (1.4, 3.0, 2.6), 300, (0.55, 0.80, 1.0), 1.8)

    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, 0))
    floor = bpy.context.object
    floor.name = "StudioFloor"
    floor.data.materials.append(simple_mat("M_Floor", "#1a2233", 0.0, 0.85))

    cam_data = bpy.data.cameras.new("StudioCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 2.05
    cam = bpy.data.objects.new("StudioCam", cam_data)
    bpy.context.collection.objects.link(cam)
    sc.camera = cam
    return cam


def render_views(prefix, cam):
    sc = bpy.context.scene
    os.makedirs(RENDERS, exist_ok=True)
    views = {
        "front": ((0.0, -6.0, 0.92), (0.0, 0.0, 0.90), 2.05),
        "side": ((6.0, 0.0, 0.92), (0.0, 0.0, 0.90), 2.05),
        "back": ((0.0, 6.0, 0.92), (0.0, 0.0, 0.90), 2.05),
        "quarter": ((3.4, -5.2, 1.30), (0.0, 0.0, 0.94), 2.05),
        "head": ((1.3, -5.6, 1.72), (0.0, 0.0, 1.675), 0.46),
    }
    for name, (loc, target, oscale) in views.items():
        cam.data.ortho_scale = oscale
        cam.location = loc
        cam.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = os.path.join(RENDERS, "%s_%s.png" % (prefix, name))
        bpy.ops.render.render(write_still=True)
        print("RENDERED", sc.render.filepath)


def report_stats(objs, label):
    deps = bpy.context.evaluated_depsgraph_get()
    tris = 0
    for ob in objs:
        if ob.type != "MESH":
            continue
        me = ob.evaluated_get(deps).to_mesh()
        me.calc_loop_triangles()
        tris += len(me.loop_triangles)
        ob.evaluated_get(deps).to_mesh_clear()
    print("STATS %s triangles=%d" % (label, tris))


def main():
    global MAT_SKIN, MAT_EYE, MAT_HAIR
    reset_scene()
    MAT_SKIN = simple_mat("M_Skin", "#bd8a70", 0.0, 0.55)
    MAT_EYE = simple_mat("M_EyeGlow", "#0b2f38", 0.0, 0.25, emit="#22dcff", emit_strength=4.5)
    MAT_HAIR = simple_mat("M_Hair", "#c3ccd8", 0.10, 0.42)

    body = build_body()
    eyes = build_eyes(body)
    brows = build_brows(body)
    report_stats([body, *eyes, *brows], "body")
    cam = setup_render()
    render_views("body", cam)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RENDERS, "mage_body.blend"))


main()
