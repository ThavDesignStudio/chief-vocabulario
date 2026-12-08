# Exporta o mascote (mascote.blend) para glTF binário, leve para tempo real, e
# grava app/mascote/modelo.js com o .glb em base64 (o file:// do Electron não
# deixa o fetch ler arquivos locais).
#
#   blender -b mascote.blend --python exportar.py
import bpy, os, base64

BASE = os.path.dirname(os.path.abspath(__file__))
APP = os.path.normpath(os.path.join(BASE, '..', '..', 'app', 'mascote'))
GLB = os.path.join(BASE, 'mascote.glb')

# triângulos desejados por peça (o mascote aparece com uns 150 px de altura)
ALVO = {'Casco': 26000, 'Tela': 9000, 'Orelhas': 5000, 'Olhos_Neutro': 1600, 'Olhos_Feliz': 1600, 'Olhos_Triste': 1600,
        'Paleto': 22000, 'Oculos': 4000, 'Oculos_Escuros': 5000, 'Lentes_Escuras': 2500, 'Camisa': 5000, 'Gravata': 2000}
for lado in 'DE':
    ALVO.update({f'Manga_{lado}': 4000, f'Punho_{lado}': 1200, f'Mao_{lado}': 5000})

for nome in ('Chao',):
    ob = bpy.data.objects.get(nome)
    if ob: bpy.data.objects.remove(ob)
for ob in list(bpy.data.objects):
    if ob.type in ('LIGHT', 'CAMERA') or ob.name.endswith('_alvo'):
        bpy.data.objects.remove(ob)

dg = bpy.context.evaluated_depsgraph_get()
for ob in bpy.data.objects:
    ob.hide_viewport = False; ob.hide_render = False; ob.hide_set(False)
    if ob.type != 'MESH':
        continue
    tris = len(ob.data.polygons)
    alvo = ALVO.get(ob.name, 4000)
    if tris > alvo:
        m = ob.modifiers.new('reduzir', 'DECIMATE')
        m.ratio = alvo / tris
        bpy.context.view_layer.objects.active = ob
        with bpy.context.temp_override(object=ob, active_object=ob):
            bpy.ops.object.modifier_apply(modifier=m.name)
    print(f'  {ob.name}: {tris} -> {len(ob.data.polygons)} triângulos')

bpy.ops.export_scene.gltf(filepath=GLB, export_format='GLB', use_selection=False,
                          export_apply=True, export_animations=False, export_cameras=False,
                          export_lights=False, export_yup=True, export_draco_mesh_compression_enable=False)
os.makedirs(APP, exist_ok=True)
dados = open(GLB, 'rb').read()
with open(os.path.join(APP, 'modelo.js'), 'w', encoding='utf-8') as f:
    f.write('// Gerado por mascote/blender/exportar.py. Não edite.\n')
    f.write('window.MASCOTE_GLB="' + base64.b64encode(dados).decode() + '";\n')
print(f'OK: {len(dados) / 1e6:.2f} MB')
