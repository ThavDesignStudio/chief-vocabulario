# Gera os ícones do app Android a partir dos ícones do desktop (o mesmo Chief em fundo areia):
#   ícone adaptativo (frente + fundo), ícone redondo/legado, ícone do aviso (silhueta branca)
#   e a tela de abertura (fundo do app com o ícone no meio).
#   python fonte/celular/icones_android.py      (rodar da pasta glossario)
from PIL import Image, ImageDraw
import os

RES = "celular/android/app/src/main/res"
ICONE = Image.open("build/icon.png").convert("RGBA")          # 1024, quadrado arredondado em 97..927
DPI = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}

def salva(im, pasta, nome):
    os.makedirs(f"{RES}/{pasta}", exist_ok=True)
    im.save(f"{RES}/{pasta}/{nome}", optimize=True)

# o quadrado do ícone do desktop, sem a margem transparente
Q = ICONE.crop((97, 97, 927, 927))
topo, base = Q.getpixel((415, 20))[:3], Q.getpixel((60, 760))[:3]

def degrade(t):
    im = Image.new("RGBA", (t, t))
    d = ImageDraw.Draw(im)
    for y in range(t):
        k = y / (t - 1)
        d.line([(0, y), (t, y)], fill=tuple(round(topo[i] + (base[i] - topo[i]) * k) for i in range(3)) + (255,))
    return im

for nome, f in DPI.items():
    t = round(108 * f)                                    # camada adaptativa: 108 dp
    fundo = degrade(t)
    frente = Image.new("RGBA", (t, t), (0, 0, 0, 0))
    lado = round(80 * f)                                  # o quadrado ocupa 80 dp; a máscara mostra os 72 do meio
    q = Q.resize((lado, lado), Image.LANCZOS)
    frente.alpha_composite(q, ((t - lado) // 2, (t - lado) // 2))
    salva(frente, f"mipmap-{nome}", "ic_launcher_foreground.png")
    salva(fundo, f"mipmap-{nome}", "ic_launcher_background.png")
    # legado (aparelhos sem ícone adaptativo; minSdk 26 quase não usa): quadrado e redondo de 48 dp
    l = round(48 * f)
    junto = fundo.copy(); junto.alpha_composite(frente)
    leg = junto.resize((l, l), Image.LANCZOS, box=(t * 18 / 108, t * 18 / 108, t * 90 / 108, t * 90 / 108))
    m = Image.new("L", (l * 4, l * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, l * 4 - 1, l * 4 - 1), radius=l * 4 * 0.22, fill=255)
    quad = leg.copy(); quad.putalpha(m.resize((l, l), Image.LANCZOS)); salva(quad, f"mipmap-{nome}", "ic_launcher.png")
    m = Image.new("L", (l * 4, l * 4), 0); ImageDraw.Draw(m).ellipse((0, 0, l * 4 - 1, l * 4 - 1), fill=255)
    red = leg.copy(); red.putalpha(m.resize((l, l), Image.LANCZOS)); salva(red, f"mipmap-{nome}", "ic_launcher_round.png")

# fundo do ícone adaptativo: a imagem em degradê (no lugar da cor sólida do modelo do Capacitor)
for arq in ("mipmap-anydpi-v26/ic_launcher.xml", "mipmap-anydpi-v26/ic_launcher_round.xml"):
    with open(f"{RES}/{arq}", "w", encoding="utf-8") as fh:
        fh.write('<?xml version="1.0" encoding="utf-8"?>\n<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">\n'
                 '    <background android:drawable="@mipmap/ic_launcher_background"/>\n'
                 '    <foreground android:drawable="@mipmap/ic_launcher_foreground"/>\n</adaptive-icon>\n')

# ícone do aviso: silhueta branca da cabeça do Chief em formas simples (o Android pinta o ícone de
# uma cor só): casco com orelhas, a tela do rosto vazada e os olhos sorrindo. Desenho em 96 px (24 dp
# no xxxhdpi), feito 4x maior e reduzido para a borda ficar lisa.
K = 4
sil = Image.new("L", (96 * K, 96 * K), 0)
d = ImageDraw.Draw(sil)
r = lambda *v: [x * K for x in v]
d.rounded_rectangle(r(6, 38, 16, 60), radius=4 * K, fill=255)       # orelhas
d.rounded_rectangle(r(80, 38, 90, 60), radius=4 * K, fill=255)
d.rounded_rectangle(r(12, 16, 84, 82), radius=28 * K, fill=255)     # casco
d.rounded_rectangle(r(22, 27, 74, 71), radius=15 * K, fill=0)       # tela do rosto
for x0 in (29, 51):                                                  # olhos felizes (arco para cima)
    d.arc(r(x0, 42, x0 + 16, 62), start=195, end=345, fill=255, width=4 * K)
for nome, f in DPI.items():
    t = round(24 * f)
    m = sil.resize((t, t), Image.LANCZOS)
    im = Image.new("RGBA", (t, t), (255, 255, 255, 255)); im.putalpha(m)
    salva(im, f"drawable-{nome}", "ic_stat_chief.png")

# tela de abertura: o fundo do app (#eeeeef) com o ícone no meio, nos tamanhos do modelo do Capacitor
TAM = {"mdpi": (320, 480), "hdpi": (480, 800), "xhdpi": (720, 1280), "xxhdpi": (960, 1600), "xxxhdpi": (1280, 1920)}
def abertura(w, h, f):
    im = Image.new("RGBA", (w, h), (238, 238, 239, 255))
    l = round(112 * f)
    ic = ICONE.resize((round(l * 1024 / 830), round(l * 1024 / 830)), Image.LANCZOS)
    im.alpha_composite(ic, ((w - ic.width) // 2, (h - ic.height) // 2))
    return im.convert("RGB")
for nome, (w, h) in TAM.items():
    f = DPI[nome]
    salva(abertura(w, h, f), f"drawable-port-{nome}", "splash.png")
    salva(abertura(h, w, f), f"drawable-land-{nome}", "splash.png")
salva(abertura(480, 800, 1.5), "drawable", "splash.png")
print("ícones e abertura gerados em", RES)
