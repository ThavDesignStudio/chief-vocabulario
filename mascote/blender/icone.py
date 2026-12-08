# Ícone do app: a cabeça e os ombros do Chief em close, sorrindo, fundo transparente.
# O quadrado com fundo e cantos arredondados é montado depois (mascote/blender/icone_montar.py).
#   blender -b mascote/blender/mascote.blend --python mascote/blender/icone.py
import bpy, math, os
from mathutils import Vector

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(BASE, '..', 'render', 'icone-cabeca.png')
sc = bpy.context.scene

# cabeça: caixa de todas as malhas filhas da Cabeca (em coordenadas do mundo)
raiz = bpy.data.objects['Mascote']
raiz.rotation_euler = (0, 0, math.radians(14))
bpy.context.view_layer.update()
pts = []
for ob in bpy.data.objects['Cabeca'].children_recursive:
    if ob.type == 'MESH' and not ob.hide_render:
        pts += [ob.matrix_world @ Vector(c) for c in ob.bound_box]
lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
centro = (lo + hi) / 2
print('cabeça', lo, hi, flush=True)

# sorrindo, sem óculos, capacete normal
for k in ('Neutro', 'Feliz', 'Triste'):
    bpy.data.objects['Olhos_' + k].hide_render = k != 'Feliz'
for n in ('Oculos', 'Oculos_Escuros', 'Lentes_Escuras'):
    bpy.data.objects[n].hide_render = True
bpy.data.objects['Chao'].hide_render = True

# câmera: um pouco abaixo do centro da cabeça para pegar o colarinho e o nó da gravata
cam = sc.camera
for c in list(cam.constraints): cam.constraints.remove(c)
alvo = centro + Vector((0, 0, -0.24))
cam.location = alvo + Vector((0, -7.0, 0.25))
cam.rotation_euler = (alvo - cam.location).to_track_quat('-Z', 'Y').to_euler()
altura = (hi.z - lo.z) * 1.85
cam.data.sensor_fit = 'VERTICAL'
cam.data.lens = cam.data.sensor_height * 7.0 / altura

sc.render.resolution_x = sc.render.resolution_y = 1024
sc.render.film_transparent = True
sc.cycles.samples = 256
sc.render.filepath = OUT
bpy.ops.render.render(write_still=True)
print('OK', OUT, flush=True)
