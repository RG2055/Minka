# Konfektes 2.0, variant D "Premium Soft Jelly": every sprite of the board rendered alone, one light, one camera, one
# baked contact shadow, on a transparent film (development only: the game ships the WebP files, never Blender).
#   ~/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/candy2_sprites.py -- OUT_DIR [name ...]
# D = B's soft rounded forms + C's depth (a deeper core, a little sugar) + A's see-through jelly, with softer highlights,
# fewer crystals and lighter shadows: the jelly reads under a sweet and never competes with it.
import bpy, bmesh, math, sys, os, random
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
OUT, ONLY = ARGS[0], set(ARGS[1:])
os.makedirs(OUT, exist_ok=True)
sc = bpy.context.scene
TILT = 14   # degrees: a hair of thickness, the grid still reads square

def srgb(h):
    h = h.lstrip('#'); c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)
def mat(name, col, rough=0.25, trans=0.0, sss=0.0, coat=0.0, ior=1.45, coat_rough=0.12, spec=0.5):
    m = bpy.data.materials.new(name); b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = rough
    b.inputs['Transmission Weight'].default_value = trans; b.inputs['IOR'].default_value = ior
    b.inputs['Subsurface Weight'].default_value = sss; b.inputs['Subsurface Radius'].default_value = tuple(min(1, c * 0.8 + 0.15) for c in col)
    b.inputs['Subsurface Scale'].default_value = 0.08
    b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = coat_rough
    b.inputs['Specular IOR Level'].default_value = spec
    return m
def candy(h, **kw):   # the one sweet surface: soft sheen, light inside, no mirror highlights
    d = dict(rough=0.2, sss=0.25, coat=0.45, coat_rough=0.12, spec=0.45); d.update(kw); return mat('c' + h, srgb(h), **d)
def shader(m): return m.node_tree, next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')

def obj(name, me, m, loc, mods=(), smooth=True):
    o = bpy.data.objects.new(name, me); sc.collection.objects.link(o); o.location = loc
    if m: me.materials.append(m)
    for kind, kw in mods:
        md = o.modifiers.new(kind, kind)
        for k, v in kw.items(): setattr(md, k, v)
    if smooth:
        for p in me.polygons: p.use_smooth = True
    return o
def box(sx, sy, sz):
    me = bpy.data.meshes.new('b'); bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts: v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    bm.to_mesh(me); bm.free(); return me
def sphere(rx, ry, rz, shape=None):
    me = bpy.data.meshes.new('s'); bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=64, v_segments=40, radius=1)
    for v in bm.verts:
        x, y, z = v.co
        if shape: x, y, z = shape(x, y, z)
        v.co = Vector((x * rx, y * ry, z * rz))
    bm.to_mesh(me); bm.free(); return me
def torus(R, r, top_only=False):
    me = bpy.data.meshes.new('t'); bm = bmesh.new(); U, V = 72, 28
    vs = [[bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))) for b in [j / V * 2 * math.pi for j in range(V)]] for a in [i / U * 2 * math.pi for i in range(U)]]
    for i in range(U):
        for j in range(V): bm.faces.new((vs[i][j], vs[(i + 1) % U][j], vs[(i + 1) % U][(j + 1) % V], vs[i][(j + 1) % V]))
    if top_only: bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.co.z < -r * 0.15], context='VERTS')
    bm.to_mesh(me); bm.free(); return me
def cone(r, h, pleats=0):
    me = bpy.data.meshes.new('k'); bm = bmesh.new(); n = 48
    top = bm.verts.new((0, 0, h)); ring = []
    for i in range(n):
        a = i / n * 2 * math.pi; rr = r * (1 + (0.16 * math.sin(a * pleats) if pleats else 0))
        ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), 0)))
    for i in range(n): bm.faces.new((ring[i], ring[(i + 1) % n], top))
    bm.faces.new(list(reversed(ring)))
    bm.to_mesh(me); bm.free(); return me
SUBD = ('SUBSURF', dict(levels=2, render_levels=3))
def bevel(w, seg=6): return ('BEVEL', dict(width=w, segments=seg, limit_method='NONE'))

def stripes(m, d, col):   # bands across the sweet (h: across the screen, v: down it), cream between
    nt, b = shader(m)
    tc = nt.nodes.new('ShaderNodeTexCoord'); wv = nt.nodes.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value = 2.6
    wv.bands_direction = 'Y' if d == 'h' else 'X'; wv.inputs['Distortion'].default_value = 0
    ramp = nt.nodes.new('ShaderNodeValToRGB'); ramp.color_ramp.interpolation = 'EASE'
    e = ramp.color_ramp.elements; e[0].position = 0.42; e[0].color = (*srgb(col), 1); e[1].position = 0.58; e[1].color = (1, 0.96, 0.9, 1)
    nt.links.new(tc.outputs['Object'], wv.inputs['Vector']); nt.links.new(wv.outputs['Fac'], ramp.inputs['Fac']); nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    return m

# ── the sprites (1 unit = one board cell; a piece fills ~0.85 of its frame, as the drawn sweets did) ──
def s_jelly(layers):
    h = 0.15 if layers == 1 else 0.22
    m = mat('jelly', srgb('#ff8fc4'), rough=0.12, trans=0.5, sss=0.5, coat=0.4, coat_rough=0.08, ior=1.36, spec=0.4)   # light candy pink: never the board's raspberry
    obj('jelly', box(0.93, 0.93, h), m, (0, 0, h / 2), [bevel(0.11, 8), SUBD])
    if layers > 1:   # the deeper second layer: a raspberry core seen through the clear outside (C's depth)
        obj('core', box(0.66, 0.66, h * 0.62), mat('core', srgb('#ff4f9a'), rough=0.15, trans=0.3, sss=0.55, ior=1.36), (0, 0, h * 0.42), [bevel(0.1, 6), SUBD])
    random.seed(3 + layers); sm = mat('sugar', (0.97, 0.95, 0.96), rough=0.35, trans=0.6)
    for i in range(6 if layers == 1 else 9):   # a few sugar grains along the rim only, where no sweet covers them
        a = random.uniform(0, 2 * math.pi); r = random.uniform(0.36, 0.42)
        g = obj('sug', box(0.018, 0.018, 0.018), sm, (r * math.cos(a), r * math.sin(a), h + 0.004), [bevel(0.004, 2)]); g.rotation_euler = (random.random(), random.random(), random.random())
    return 'cell'
def s_wrapped(col='#ffc21a', d=None):
    m = stripes(candy(col), d, col) if d else candy(col, coat=0.5)
    obj('wrap', sphere(0.22, 0.18, 0.17), m, (0, 0, 0.18))
    wm = candy(col, trans=0.4, rough=0.15, sss=0.1, coat=0.5)
    for s in (-1, 1):
        o = obj('end', cone(0.13, 0.11, pleats=7), wm, (s * 0.27, 0, 0.18)); o.rotation_euler = (0, s * math.pi / 2, 0)
def s_ring(d=None):
    obj('dough', torus(0.215, 0.105), mat('dough', srgb('#e6a865'), rough=0.6, sss=0.25), (0, 0, 0.12))
    ic = candy('#ff73b0', rough=0.3, coat=0.25)
    if d: ic = stripes(ic, d, '#ff4f9a')
    obj('icing', torus(0.215, 0.116, top_only=True), ic, (0, 0, 0.115))
    random.seed(11); cols = ['#fff3a0', '#8eeaff', '#ffffff', '#a6f58c', '#ffb0e0']
    for i in range(16):
        a = random.uniform(0, 2 * math.pi); r = random.uniform(0.16, 0.28)
        o = obj('spr', box(0.06, 0.018, 0.018), mat('sp' + str(i % 5), srgb(cols[i % 5]), rough=0.35), (r * math.cos(a), r * math.sin(a), 0.225), [bevel(0.009, 3)]); o.rotation_euler = (0, 0, random.uniform(0, 3.14))
def s_drop(d=None):
    def tear(px, py, pz):
        k = 1 - max(0.0, pz) ** 1.6 * 0.9
        return px * k, py * k, pz * (1.5 if pz > 0 else 1)
    m = candy('#3d97ff', trans=0.25, sss=0.45)
    if d: m = stripes(m, d, '#2f8bff')
    o = obj('drop', sphere(0.27, 0.27, 0.25, tear), m, (0, -0.06, 0.25)); o.rotation_euler = (math.radians(-62), 0, 0)   # lying down, the tip up the screen
def s_bomb():   # MR bumba: a chocolate truffle rolled in sprinkles of every colour
    obj('bomb', sphere(0.3, 0.3, 0.3), mat('ch', srgb('#4a2210'), rough=0.38, coat=0.25, coat_rough=0.2, spec=0.35), (0, 0, 0.3))
    random.seed(5); cols = ['#f0283f', '#ff8a12', '#ffd21c', '#3fcb3a', '#2f8bff', '#ff4f9a', '#ffffff']
    for i in range(46):
        th, ph = random.uniform(0, 2 * math.pi), math.acos(random.uniform(-0.1, 1))
        n = Vector((math.sin(ph) * math.cos(th), math.sin(ph) * math.sin(th), math.cos(ph)))
        o = obj('dot', box(0.09, 0.03, 0.03), mat('bd' + str(i % 7), srgb(cols[i % 7]), rough=0.3, coat=0.3), Vector((0, 0, 0.3)) + n * 0.308, [bevel(0.012, 2)])
        o.rotation_euler = n.to_track_quat('Z', 'Y').to_euler(); o.rotation_euler.z += random.uniform(0, 3)
def s_choc():
    m = mat('choc', srgb('#6b3a1d'), rough=0.28, coat=0.3, coat_rough=0.2, sss=0.05, spec=0.4)
    obj('cbase', box(0.9, 0.9, 0.08), m, (0, 0, 0.04), [bevel(0.05, 5)])
    for dx in (-0.215, 0.215):
        for dy in (-0.215, 0.215): obj('cbit', box(0.39, 0.39, 0.14), m, (dx, dy, 0.13), [bevel(0.07, 6)])
def s_ice(n):   # a frosted sugar-glass block: 2 layers whiter and thicker, the last one clear and cracked
    m = mat('ice', srgb('#d4f0ff') if n > 1 else srgb('#c4ecff'), rough=0.42 if n > 1 else 0.3, trans=0.35 if n > 1 else 0.45, sss=0.6 if n > 1 else 0.35, ior=1.31, coat=0.5, coat_rough=0.1, spec=0.4)
    nt, b = shader(m)
    if n <= 1:   # cracks: voronoi edges darken and dent the surface
        tc = nt.nodes.new('ShaderNodeTexCoord'); vo = nt.nodes.new('ShaderNodeTexVoronoi'); vo.feature = 'DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value = 1.4
        mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = 0.03
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (*srgb('#5aa9d6'), 1); mx.inputs['B'].default_value = (*srgb('#c4ecff'), 1)
        nt.links.new(tc.outputs['Object'], vo.inputs['Vector']); nt.links.new(vo.outputs['Distance'], mr.inputs['Value']); nt.links.new(mr.outputs['Result'], mx.inputs['Factor'])
        nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.6; nt.links.new(mr.outputs['Result'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    h = 0.5 if n > 1 else 0.42
    obj('ice', box(0.86, 0.86, h), m, (0, 0, h / 2), [bevel(0.09, 6)])
    if n > 1:   # frost: a fine noise roughens and dents the surface
        nz = nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 18; nz.inputs['Detail'].default_value = 6
        bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.25; nt.links.new(nz.outputs['Fac'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
        mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (*srgb('#bfe6fb'), 1); mx.inputs['B'].default_value = (0.97, 0.99, 1, 1)
        nt.links.new(nz.outputs['Fac'], mx.inputs['Factor']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
def s_lock():   # liquorice: a soft dark-red lace tied round the sweet like a present, a small knot on top
    m = mat('liq', srgb('#5a1622'), rough=0.3, coat=0.35, coat_rough=0.2, sss=0.15, spec=0.4)
    for rot in (0, 90):
        o = obj('lace', box(0.84, 0.17, 0.08), m, (0, 0, 0.47), [bevel(0.04, 5), SUBD]); o.rotation_euler = (0, 0, math.radians(rot))
    for s in (-1, 1):
        o = obj('loop', torus(0.12, 0.05), m, (s * 0.13, 0, 0.55)); o.rotation_euler = (math.radians(70), 0, math.radians(s * 25))
    obj('knot', sphere(0.095, 0.095, 0.075), m, (0, 0, 0.56))
def s_bean():
    m = mat('bean', srgb('#7a4524'), rough=0.32, coat=0.3, coat_rough=0.2, spec=0.4)
    nt, b = shader(m)   # the crease: a dark S-curve dented into the bean
    tc = nt.nodes.new('ShaderNodeTexCoord'); sep = nt.nodes.new('ShaderNodeSeparateXYZ'); nt.links.new(tc.outputs['Object'], sep.inputs[0])
    sn = nt.nodes.new('ShaderNodeMath'); sn.operation = 'SINE'; mu = nt.nodes.new('ShaderNodeMath'); mu.operation = 'MULTIPLY'; mu.inputs[1].default_value = 3.0
    nt.links.new(sep.outputs['Y'], mu.inputs[0]); nt.links.new(mu.outputs[0], sn.inputs[0])
    k = nt.nodes.new('ShaderNodeMath'); k.operation = 'MULTIPLY'; k.inputs[1].default_value = 0.12; nt.links.new(sn.outputs[0], k.inputs[0])
    df = nt.nodes.new('ShaderNodeMath'); df.operation = 'SUBTRACT'; nt.links.new(sep.outputs['X'], df.inputs[0]); nt.links.new(k.outputs[0], df.inputs[1])
    ab = nt.nodes.new('ShaderNodeMath'); ab.operation = 'ABSOLUTE'; nt.links.new(df.outputs[0], ab.inputs[0])
    mr = nt.nodes.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value = 0.0; mr.inputs['From Max'].default_value = 0.08; nt.links.new(ab.outputs[0], mr.inputs['Value'])
    mx = nt.nodes.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.inputs['A'].default_value = (*srgb('#2a1208'), 1); mx.inputs['B'].default_value = (*srgb('#7a4524'), 1)
    nt.links.new(mr.outputs['Result'], mx.inputs['Factor']); nt.links.new(mx.outputs['Result'], b.inputs['Base Color'])
    bp = nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = 0.8; nt.links.new(mr.outputs['Result'], bp.inputs['Height']); nt.links.new(bp.outputs['Normal'], b.inputs['Normal'])
    o = obj('bean', sphere(0.25, 0.33, 0.18), m, (0, 0, 0.18)); o.rotation_euler = (0, 0, math.radians(-28))

# ── particles: small pieces thrown by a clear (drawn 2-4 px per unit, so simple forms, strong light and shade) ──
def chip(seed, r=0.16):   # an irregular rounded chip: a sphere pushed about, flattened
    random.seed(seed); ks = [random.uniform(0.75, 1.25) for _ in range(6)]
    def f(x, y, z):
        k = 1 + 0.16 * math.sin(3.2 * x + ks[0]) * math.cos(2.6 * y + ks[1])   # smooth bumps, no pinch at the poles
        return x * k * ks[2], y * k * ks[3], z * k * 0.55
    return sphere(r, r, r, f)
def s_fx_shard():   # hard candy: grey with a white shine; the game tints it any sweet's colour (canvas "color" blend)
    obj('chip', chip(1), mat('hc', (0.92, 0.92, 0.92), rough=0.08, trans=0.2, sss=0.2, coat=0.8, coat_rough=0.04, spec=0.6), (0, 0, 0.09), )
def s_fx_ice():
    obj('chip', chip(2, 0.15), mat('ic', srgb('#cdeeff'), rough=0.15, trans=0.5, sss=0.4, ior=1.31, coat=0.6, spec=0.5), (0, 0, 0.08))
def s_fx_choc():
    o = obj('chip', box(0.24, 0.2, 0.08), mat('cc', srgb('#6b3a1d'), rough=0.3, coat=0.3, spec=0.4), (0, 0, 0.04), [bevel(0.03, 4)]); o.rotation_euler = (0, 0, 0.4)
def s_fx_gel():
    obj('gel', sphere(0.17, 0.15, 0.1), mat('gel', srgb('#ff8fc4'), rough=0.1, trans=0.45, sss=0.5, coat=0.5, ior=1.36, spec=0.45), (0, 0, 0.08))

SMALL = {'fx_shard', 'fx_ice', 'fx_choc', 'fx_gel'}
FULL = {'jelly1', 'jelly2', 'lock', 'choc', 'ice1', 'ice2'}   # cell-filling sprites: framed by the whole cell
SPRITES = {
    'jelly1': lambda: s_jelly(1), 'jelly2': lambda: s_jelly(2),
    'p17': lambda: s_wrapped(), 'p17h': lambda: s_wrapped(d='h'), 'p17v': lambda: s_wrapped(d='v'),
    'p15': lambda: s_ring(), 'p15h': lambda: s_ring('h'), 'p15v': lambda: s_ring('v'),
    'p14': lambda: s_drop(), 'p14h': lambda: s_drop('h'), 'p14v': lambda: s_drop('v'),
    'fx_shard': s_fx_shard, 'fx_ice': s_fx_ice, 'fx_choc': s_fx_choc, 'fx_gel': s_fx_gel,
    'bomb': s_bomb, 'choc': s_choc, 'ice2': lambda: s_ice(2), 'ice1': lambda: s_ice(1), 'lock': s_lock, 'bean': s_bean,
}

def setup(cell, aimz, ortho=None):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    w = bpy.data.worlds.new('w'); sc.world = w; bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = (1.0, 0.94, 0.95, 1); bg.inputs['Strength'].default_value = 0.55   # a warm soft sky: shadows stay light
    def light(loc, energy, size):
        ld = bpy.data.lights.new('L', 'AREA'); ld.energy = energy; ld.size = size
        o = bpy.data.objects.new('L', ld); sc.collection.objects.link(o); o.location = loc
        o.rotation_euler = (Vector((0, 0, 0.2)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    light((-2.6, 3.0, 6.0), 520, 5.5)   # the one key, top left, large and soft
    light((3.5, -3.5, 3.5), 110, 6)     # fill from the front right
    if cell: light((0.5, 4.5, 1.6), 160, 3)   # a rim from behind: the jelly's edge glows, so a cell with jelly reads at a glance
    if not ortho:   # a particle flies: no shadow on the board under it
        catcher = obj('floor', box(6, 6, 0.01), mat('floor', (1, 1, 1)), (0, 0, -0.005), smooth=False); catcher.is_shadow_catcher = True
    cd = bpy.data.cameras.new('cam'); cd.type = 'ORTHO'; cd.ortho_scale = ortho or (1.0 if cell else 0.8)   # a sweet fills its box as the drawn ones did
    cam = bpy.data.objects.new('cam', cd); sc.collection.objects.link(cam); sc.camera = cam
    t = math.radians(TILT); aim = Vector((0, 0, aimz))
    cam.location = aim + Vector((0, -12 * math.sin(t), 12 * math.cos(t))); cam.rotation_euler = (t, 0, 0)

sc.render.engine = 'CYCLES'
try:
    pr = bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type = 'METAL'; pr.get_devices()
    for d in pr.devices: d.use = True
    sc.cycles.device = 'GPU'
except Exception as e: print('cpu render', e)
sc.cycles.samples = 128; sc.cycles.use_denoising = True; sc.cycles.max_bounces = 12; sc.cycles.transmission_bounces = 12
sc.render.film_transparent = True; sc.cycles.film_transparent_glass = True; sc.cycles.film_transparent_roughness = 0.2
sc.render.resolution_x = sc.render.resolution_y = 512; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
sc.view_settings.view_transform = 'Standard'   # AgX greyed the sweets' bright yellow and pink toward mustard and mauve
sc.view_settings.look = 'None'; sc.view_settings.exposure = -0.1

for name, build in SPRITES.items():
    if ONLY and name not in ONLY: continue
    setup(name in FULL, 0.08 if name.startswith('jelly') else 0.24 if name == 'lock' else 0.08 if name in SMALL else 0.2, 0.46 if name in SMALL else None)
    build()
    sc.render.filepath = os.path.join(os.path.abspath(OUT), name + '.png'); bpy.ops.render.render(write_still=True)
    print('@@SPRITE@@', name)
