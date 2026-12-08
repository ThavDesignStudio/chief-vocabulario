# Monta o ícone do app a partir de render/icone-cabeca.png: quadrado de cantos arredondados
# com fundo, o Chief recortado pela borda de baixo. Gera build/icon.png (1024) e as opções.
#   python mascote/blender/icone_montar.py [opcao]
import sys, os
from PIL import Image, ImageDraw, ImageFilter

BASE = os.path.dirname(os.path.abspath(__file__))
RAIZ = os.path.join(BASE, '..', '..')
cab = Image.open(os.path.join(BASE, '..', 'render', 'icone-cabeca.png')).convert('RGBA')
N = 1024
FUNDOS = {
    'noite': ('#0E2A3B', '#00131F'),   # azul-noite do app
    'areia': ('#F3ECE0', '#D9C29C'),   # creme puxando para o dourado #b18c54
    'ouro':  ('#D9B97E', '#B18C54'),
}
def hexa(h): return tuple(int(h[i:i + 2], 16) for i in (1, 3, 5))

def montar(nome):
    a, b = (hexa(c) for c in FUNDOS[nome])
    fundo = Image.new('RGBA', (N, N))
    d = ImageDraw.Draw(fundo)
    for y in range(N):
        t = y / (N - 1)
        d.line([(0, y), (N, y)], fill=tuple(round(a[k] + (b[k] - a[k]) * t) for k in range(3)) + (255,))
    # luz suave atrás da cabeça
    luz = Image.new('L', (N, N), 0)
    ImageDraw.Draw(luz).ellipse([170, 90, 854, 774], fill=110 if nome == 'noite' else 70)
    luz = luz.filter(ImageFilter.GaussianBlur(120))
    fundo = Image.composite(Image.new('RGBA', (N, N), (255, 255, 255, 255)), fundo, luz)
    # boneco: um pouco menor que o quadrado, apoiado na borda de baixo
    m = cab.resize((900, 900), Image.LANCZOS)
    fundo.alpha_composite(m, ((N - 900) // 2, N - 900 + 40))
    # forma: quadrado de cantos arredondados no grid de ícones do Mac (824 de 1024)
    mask = Image.new('L', (N * 4, N * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle([100 * 4, 100 * 4, 924 * 4, 924 * 4], radius=186 * 4, fill=255)
    mask = mask.resize((N, N), Image.LANCZOS)
    ic = Image.new('RGBA', (N, N), (0, 0, 0, 0))
    ic.paste(fundo, (0, 0), mask)
    return ic

if __name__ == '__main__':
    so = sys.argv[1] if len(sys.argv) > 1 else None
    out = os.path.join(BASE, '..', 'render')
    for nome in ([so] if so else FUNDOS):
        ic = montar(nome)
        ic.save(os.path.join(out, f'icone-{nome}.png'))
        if so:
            ic.save(os.path.join(RAIZ, 'build', 'icon.png'))
            print('build/icon.png ←', nome)

# bandeja: Windows usa o ícone pequeno; Mac usa uma silhueta preta da cabeça com os olhos
# vazados (imagem "template": o sistema pinta de claro ou escuro conforme a barra)
def bandeja():
    img = os.path.join(RAIZ, 'app', 'img')
    ic = Image.open(os.path.join(BASE, '..', 'render', 'icone-areia.png'))
    for s, suf in ((16, ''), (32, '@2x')):
        ic.resize((s, s), Image.LANCZOS).save(os.path.join(img, f'bandeja{suf}.png'))
    from PIL import ImageFilter as F
    a = cab.split()[3]
    # olhos: os pixels brancos na faixa dos olhos, engrossados para aparecer em 18px
    lum = cab.convert('L').point(lambda v: 255 if v > 235 else 0)
    olhos = Image.new('L', cab.size, 0)
    olhos.paste(lum.crop((380, 300, 780, 420)), (380, 300))
    olhos = olhos.filter(F.MaxFilter(21))
    sil = Image.composite(Image.new('L', cab.size, 0), a, olhos)
    corte = 625                                   # o pescoço: daqui para baixo é o terno
    caixa = a.point(lambda v: 255 if v > 128 else 0).crop((0, 0, cab.width, corte)).getbbox()
    sil = sil.crop((caixa[0], caixa[1], caixa[2], corte))
    for h, suf in ((18, ''), (36, '@2x')):
        w = round(sil.width * h / sil.height)
        m = sil.resize((w, h), Image.LANCZOS)
        t = Image.new('RGBA', (w, h), (0, 0, 0, 0)); t.putalpha(m)
        t.save(os.path.join(img, f'bandejaTemplate{suf}.png'))
    print('bandeja: app/img/bandeja*.png')

if __name__ == '__main__' and len(sys.argv) > 1:
    bandeja()
