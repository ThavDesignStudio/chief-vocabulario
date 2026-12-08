# Junta as vistas renderizadas (fundo transparente) numa prancha escura, com
# um brilho leve nos olhos, para aprovação.   python prancha.py [saida.png]
import os, sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

BASE = os.path.dirname(os.path.abspath(__file__))
R = os.path.normpath(os.path.join(BASE, '..', 'render'))
SAIDA = sys.argv[1] if len(sys.argv) > 1 else os.path.join(R, 'prancha-vistas.png')

def fundo(w, h):
    bg = Image.new('RGB', (w, h), (11, 13, 16))
    glow = Image.new('L', (w, h), 0)
    ImageDraw.Draw(glow).ellipse((-w * 0.2, -h * 0.4, w * 0.6, h * 0.9), fill=38)
    glow = glow.filter(ImageFilter.GaussianBlur(w // 8))
    verde = Image.new('RGB', (w, h), (0, 70, 52))
    return Image.composite(verde, bg, glow)

def brilho(im):
    """Bloom suave só nas áreas quase brancas (olhos)."""
    rgb = im.convert('RGB')
    lum = rgb.convert('L').point(lambda v: 255 if v > 248 else 0)
    luz = Image.composite(rgb, Image.new('RGB', rgb.size), lum).filter(ImageFilter.GaussianBlur(9))
    return luz

def painel(nome, rotulo, w, h):
    im = Image.open(os.path.join(R, f'vista-{nome}.png')).convert('RGBA')
    im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
    p = fundo(w, im.height)
    p.paste(im, (0, 0), im)
    from PIL import ImageChops
    p = ImageChops.add(p, brilho(im), scale=1.6)
    return p

def fonte(tam):
    for f in ('C:/Windows/Fonts/Inter-Medium.ttf', 'C:/Windows/Fonts/segoeui.ttf', 'C:/Windows/Fonts/arial.ttf'):
        if os.path.exists(f):
            return ImageFont.truetype(f, tam)
    return ImageFont.load_default()

vistas = [('frente', 'Frente'), ('tres-quartos', '3/4'), ('lado', 'Lado'), ('costas', 'Costas'), ('heroi', 'Feliz'), ('bracos', 'Braços'), ('triste', 'Triste'), ('radiante', 'Radiante')]
W = 440
ps = [painel(n, r, W, 0) for n, r in vistas]
H = ps[0].height
M = 24
out = Image.new('RGB', (len(ps) * W + (len(ps) + 1) * M, H + 2 * M + 46), (8, 10, 12))
d = ImageDraw.Draw(out)
f = fonte(22)
for i, (p, (n, r)) in enumerate(zip(ps, vistas)):
    x = M + i * (W + M)
    out.paste(p, (x, M))
    tw = d.textlength(r, font=f)
    d.text((x + (W - tw) / 2, M + H + 10), r, font=f, fill=(220, 225, 230))
out.save(SAIDA)
print(SAIDA)
