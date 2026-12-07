# Konfektes 2.0: three style concepts as one board corner each (development only, nothing of Blender ships).
# The same objects (jelly 1 and 2 layers, wrapped candy, iced ring, drop, striped, colour bomb, chocolate, ice, lock)
# in three material languages, next to the real Nogurumiņi (image planes), lit and framed as the game shows them.
#   ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/candy2_concepts.py -- STYLE OUT.png
# STYLE: gummy (see-through gummy), soft (soft-touch matte toy), glaze (hard candy, enamel gloss)
import bpy, bmesh, math, sys, os, random
from mathutils import Vector

STYLE, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
BUTNES = os.path.join(ROOT, 'kalendars', 'assets', 'butnes')
random.seed(7)

sc = bpy.context.scene
for o in list(bpy.data.objects): bpy.data.objects.remove(o)

# ── materials ──
def mat(name, col, rough=0.3, trans=0.0, sss=0.0, coat=0.0, ior=1.45, emit=None, alpha=1.0):
    m = bpy.data.materials.new(name); b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = (col[0] * 0.6 + 0.1, col[1] * 0.6 + 0.1, col[2] * 0.6 + 0.1)
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = 0.05
    return m
def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)

S = {   # per style: candy surface, jelly, extras
 'gummy': dict(rough=0.12, trans=0.55, sss=0.35, coat=0.6, jelly=dict(rough=0.05, trans=0.92, sss=0.15, coat=1.0, ior=1.38), jelly_h=0.34),
 'soft':  dict(rough=0.55, trans=0.0, sss=0.25, coat=0.15, jelly=dict(rough=0.25, trans=0.35, sss=0.6, coat=0.4, ior=1.35), jelly_h=0.26),
 'glaze': dict(rough=0.04, trans=0.15, sss=0.1, coat=1.0, jelly=dict(rough=0.02, trans=0.8, sss=0.1, coat=1.0, ior=1.45), jelly_h=0.3),
}[STYLE]
def candy_mat(h, **kw):
    d = dict(rough=S['rough'], trans=S['trans'], sss=S['sss'], coat=S['coat']); d.update(kw); return mat('c' + h, srgb(h), **d)

# ── shapes (1 unit = one board cell) ──
def obj(name, me, m, loc, mods=()):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location = loc
    if m: me.materials.append(m)
    for kind, kw in mods:
        md = o.modifiers.new(kind, kind)
        for k, v in kw.items(): setattr(md, k, v)
    for p in me.polygons: p.use_smooth = True
    return o
def box(sx, sy, sz):
    me = bpy.data.meshes.new('b'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    bm.to_mesh(me); bm.free(); return me
def sphere(rx, ry, rz, shape=None):
    me = bpy.data.meshes.new('s'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=48, v_segments=32, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        if shape: x, y, z = shape(x, y, z)
        v.co = Vector((x * rx, y * ry, z * rz))
    bm.to_mesh(me); bm.free(); return me
def torus(R, r):
    me = bpy.data.meshes.new('t'); bm = bmesh.new()
    U, V = 64, 24
    vs = [[bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in [j / V * 2 * math.pi for j in range(V)]] for a in [i / U * 2 * math.pi for i in range(U)]]
    for i in range(U):
        for j in range(V): bm.faces.new((vs[i][j], vs[(i + 1) % U][j], vs[(i + 1) % U][(j + 1) % V], vs[i][(j + 1) % V]))
    bm.to_mesh(me); bm.free(); return me
def cone(r, h, pleats=0):
    me = bpy.data.meshes.new('k'); bm = bmesh.new(); n = 40
    top = bm.verts.new((0, 0, h)); ring = []
    for i in range(n):
        a = i / n * 2 * math.pi; rr = r * (1 + (0.18 * math.sin(a * pleats) if pleats else 0))
        ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), 0)))
    for i in range(n): bm.faces.new((ring[i], ring[(i + 1) % n], top))
    bm.faces.new(list(reversed(ring)))
    bm.to_mesh(me); bm.free(); return me
SUBD = ('SUBSURF', dict(levels=2, render_levels=3))
def bevel(w, seg=5): return ('BEVEL', dict(width=w, segments=seg, limit_method='NONE'))

def jelly(x, y, layers):
    h = S['jelly_h'] * (1.35 if layers > 1 else 1)
    m = mat('jelly', srgb('#ff3d8b'), **S['jelly'])
    o = obj('jelly', box(0.92, 0.92, h), m, (x, y, h / 2), [bevel(0.16 if STYLE != 'soft' else 0.2, 6), SUBD])
    if layers > 1:   # the second layer: a darker core seen through the outer one
        obj('jelly2', box(0.62, 0.62, h * 0.7), mat('jcore', srgb('#c0105c'), **dict(S['jelly'], trans=0.6)), (x, y, h * 0.4), [bevel(0.12, 5), SUBD])
    if STYLE == 'glaze':   # sugar on the top
        sm = mat('sugar', (0.95, 0.95, 0.95), rough=0.3, trans=0.7)
        for i in range(26):
            obj('sug', box(0.03, 0.03, 0.03), sm, (x + random.uniform(-0.34, 0.34), y + random.uniform(-0.34, 0.34), h + 0.005)).rotation_euler = (random.random(), random.random(), random.random())
    return h
def wrapped(x, y, z, col='#ffc21a', stripes=None):
    m = candy_mat(col)
    if stripes: m = striped_mat(col, stripes)
    obj('wrap', sphere(0.3, 0.22, 0.2), m, (x, y, z + 0.22))
    wm = candy_mat(col, trans=0.5 if STYLE != 'soft' else 0.0, rough=0.2)
    for s in (-1, 1):
        o = obj('end', cone(0.17, 0.2, pleats=7), wm, (x + s * 0.43, y, z + 0.22)); o.rotation_euler = (0, s * math.pi / 2, 0)
def striped_mat(col, d):
    m = candy_mat(col); nt = m.node_tree; b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    tc = nt.nodes.new('ShaderNodeTexCoord'); wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 3.2; wv.bands_direction = 'X' if d == 'v' else 'Y'
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].color = (*srgb(col), 1); ramp.color_ramp.elements[1].position = 0.5; ramp.color_ramp.elements[1].color = (1, 0.97, 0.93, 1)
    nt.links.new(tc.outputs['Object'], wv.inputs['Vector']); nt.links.new(wv.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m
def ring(x, y, z):
    obj('dough', torus(0.27, 0.13), mat('dough', srgb('#e0a35c'), rough=0.6, sss=0.2), (x, y, z + 0.13))
    ic = candy_mat('#ff6fae'); t = torus(0.27, 0.142); bm = bmesh.new(); bm.from_mesh(t)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -0.01], context='VERTS'); bm.to_mesh(t); bm.free()
    obj('icing', t, ic, (x, y, z + 0.14))
    cols = ['#fff6a8', '#8ef0ff', '#ffffff', '#9dff8a', '#ffb0e0']
    for i in range(18):
        a = random.uniform(0, 2 * math.pi); r = random.uniform(0.18, 0.37)
        o = obj('spr', box(0.075, 0.022, 0.022), mat('sp' + str(i % 5), srgb(cols[i % 5]), rough=0.3), (x + r * math.cos(a), y + r * math.sin(a), z + 0.28)); o.rotation_euler = (0, 0, random.uniform(0, 3.14)); o.modifiers.new('b', 'BEVEL').width = 0.01
def drop(x, y, z):
    def tear(px, py, pz):
        k = 1 - max(0.0, pz) ** 1.6 * 0.92   # narrows to a tip at the top
        return px * k, py * k, pz * (1.55 if pz > 0 else 1)
    o = obj('drop', sphere(0.3, 0.3, 0.27, tear), candy_mat('#2f8bff'), (x, y + 0.02, z + 0.27)); o.rotation_euler = (math.radians(-25), 0, 0)
def bomb(x, y, z):
    obj('bomb', sphere(0.36, 0.36, 0.36), mat('choc', srgb('#4a2614'), rough=0.35, coat=0.5), (x, y, z + 0.36))
    cols = ['#f0283f', '#ff8a12', '#ffd21c', '#3fcb3a', '#2f8bff', '#ff4f9a', '#ffffff']
    for i in range(70):
        th, ph = random.uniform(0, 2 * math.pi), math.acos(random.uniform(-0.2, 1))
        n = Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph)))
        o = obj('dot', box(0.06, 0.018, 0.018), mat('bd' + str(i % 7), srgb(cols[i % 7]), rough=0.25, coat=0.5), Vector((x, y, z + 0.36)) + n * 0.365)
        o.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); o.rotation_euler.z += random.uniform(0, 3)
def choc(x, y):
    m = mat('chocb', srgb('#5a2f17'), rough=0.3 if STYLE != 'soft' else 0.5, coat=0.4 if STYLE != 'soft' else 0.0)
    obj('cbase', box(0.92, 0.92, 0.1), m, (x, y, 0.05), [bevel(0.04, 4)])
    for dx in (-0.22, 0.22):
        for dy in (-0.22, 0.22): obj('cbit', box(0.4, 0.4, 0.16), m, (x + dx, y + dy, 0.16), [bevel(0.07, 5)])
def ice(x, y, z):
    m = mat('ice', (0.75, 0.9, 1.0), rough=0.12, trans=0.95, ior=1.31, coat=0.5)
    obj('ice', box(0.9, 0.9, 0.62), m, (x, y, z + 0.31), [bevel(0.1, 4)])
def lock(x, y, z):   # two liquorice laces tied over the sweet, a knot in the middle
    m = mat('liq', srgb('#2a1418'), rough=0.25, coat=0.8)
    for a in (45, -45):
        o = obj('lace', box(1.0, 0.1, 0.07), m, (x, y, z + 0.5), [bevel(0.03, 4), SUBD]); o.rotation_euler = (0, 0, math.radians(a))
    obj('knot', sphere(0.11, 0.11, 0.09), m, (x, y, z + 0.55))
def creature(x, y, name):
    p = os.path.join(BUTNES, name + '.webp')
    me = box(0.96, 0.001, 0.96); im = bpy.data.images.load(p)
    m = bpy.data.materials.new('img' + name); nt = m.node_tree; nt.nodes.clear()
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; e = nt.nodes.new('ShaderNodeEmission'); tr = nt.nodes.new('ShaderNodeBsdfTransparent'); mx = nt.nodes.new('ShaderNodeMixShader'); out = nt.nodes.new('ShaderNodeOutputMaterial')
    tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value[0] = math.radians(90)
    nt.links.new(tc.outputs['Generated'], mp.inputs['Vector']); nt.links.new(mp.outputs['Vector'], t.inputs['Vector'])
    nt.links.new(t.outputs['Color'], e.inputs['Color']); nt.links.new(t.outputs['Alpha'], mx.inputs['Fac']); nt.links.new(tr.outputs[0], mx.inputs[1]); nt.links.new(e.outputs[0], mx.inputs[2]); nt.links.new(mx.outputs[0], out.inputs[0])
    o = obj('pet' + name, me, m, (x, y, 0.5)); o.rotation_euler = (math.radians(90 - CAM_TILT), 0, 0)
    me.uv_layers.new()

# ── the board corner: 5 x 4 cells ──
CAM_TILT = 24
tile = [mat('tileA', srgb('#6b1a42'), rough=0.5), mat('tileB', srgb('#5a1438'), rough=0.5)]
obj('panel', box(5.3, 4.3, 0.1), mat('panel', srgb('#3c0b24'), rough=0.6), (2, 1.5, -0.08), [bevel(0.15, 4)])
for i in range(5):
    for j in range(4): obj('tile', box(0.94, 0.94, 0.04), tile[(i + j) % 2], (i, j, -0.02), [bevel(0.12, 4)])
# row 3 (back): creatures and sweets; row 0 front
J = {(1, 0): 1, (2, 0): 2, (3, 1): 1, (0, 1): 2, (2, 2): 1}
top = {k: jelly(k[0], k[1], v) for k, v in J.items()}
z = lambda k: top.get(k, 0) * 0.92
creature(0, 3, 'pufs-happy'); creature(3, 3, 'koro-tired'); creature(4, 0, 'zakis-very-tired')
wrapped(1, 3, z((1, 3))); ring(2, 3, z((2, 3))); drop(4, 3, z((4, 3)))
wrapped(0, 2, z((0, 2)), '#ff8a12', stripes='h'); bomb(1, 2, z((1, 2))); ring(2, 2, z((2, 2))); choc(3, 2); ice(4, 2, 0)
drop(0, 1, z((0, 1))); wrapped(1, 1, z((1, 1))); lock_k = (2, 1); drop(2, 1, z(lock_k)); lock(2, 1, z(lock_k)); wrapped(3, 1, z((3, 1)), '#3fcb3a', stripes='v'); choc(4, 1)
ring(0, 0, z((0, 0))); wrapped(1, 0, z((1, 0)), '#ff4f9a'); drop(2, 0, z((2, 0))); ice(3, 0, 0)

# ── light and camera: one key from the top left, a soft fill, an orthographic camera tilted to show thickness ──
w = bpy.data.worlds.new('w'); sc.world = w; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs['Color'].default_value = (0.9, 0.85, 0.9, 1); bg.inputs['Strength'].default_value = 0.35
def light(kind, loc, energy, size, rot=None):
    ld = bpy.data.lights.new(kind, kind); ld.energy = energy
    if kind == 'AREA': ld.size = size
    o = bpy.data.objects.new(kind, ld); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = rot or (Vector((2, 1.5, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); return o
light('AREA', (-2.5, 5.5, 6), 900, 5)
light('AREA', (6, -3, 4), 220, 6)
light('AREA', (2, 8, 1.2), 300, 4)   # a rim from behind: the jelly's edge glows
cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = 5.6
cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
t = math.radians(CAM_TILT); cam.location = (2, 1.5 - 10 * math.sin(t), 10 * math.cos(t)); cam.rotation_euler = (t, 0, 0)

sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('cpu render', e)
sc.cycles.samples = 96; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 10; sc.cycles.transmission_bounces = 10
sc.render.resolution_x = 1000; sc.render.resolution_y = 860; sc.render.film_transparent = False
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'
sc.render.filepath = os.path.abspath(OUT); bpy.ops.render.render(write_still=True)
print('@@JSON@@', '{"out": "%s"}' % OUT)
