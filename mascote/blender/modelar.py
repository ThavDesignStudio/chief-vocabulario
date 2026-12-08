# Mascote do Termo do Dia: modelagem por script (Blender 5.x, em segundo plano).
#
#   blender -b --factory-startup --python modelar.py -- [rascunho] [vistas]
#
# Cada peça é descrita como um campo de distância (SDF) em numpy, vira malha pelo
# OpenVDB (convertToPolygons) e recebe material. Salva mascote.blend ao lado
# deste arquivo e, com "vistas", renderiza frente, 3/4, lado, costas e herói em
# ../render/ com fundo transparente.

import bpy, bmesh, math, os, sys, time
import numpy as np
import openvdb

BASE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(BASE, '..', 'render'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
RASCUNHO = 'rascunho' in ARGS
SO = [a[3:] for a in ARGS if a.startswith('so:')]   # so:radiante renderiza só essa vista
VS = 0.006 if RASCUNHO else 0.0035          # tamanho do voxel (unidades)

# ------------------------------------------------------------------ SDF
def L3(x, y, z): return np.sqrt(x * x + y * y + z * z)
def L2(x, z): return np.sqrt(x * x + z * z)

def smin(a, b, k):
    h = np.maximum(k - np.abs(a - b), 0.0) / k
    return np.minimum(a, b) - h * h * k * 0.25

def smax(a, b, k): return -smin(-a, -b, k)

def rbox(x, y, z, bx, by, bz, r):
    qx, qy, qz = np.abs(x) - bx + r, np.abs(y) - by + r, np.abs(z) - bz + r
    return (L3(np.maximum(qx, 0), np.maximum(qy, 0), np.maximum(qz, 0))
            + np.minimum(np.maximum(qx, np.maximum(qy, qz)), 0) - r)

def superell(x, y, z, a, b, c, n=2.9, m=3.0):
    f = ((np.abs(x / a) ** n + np.abs(z / c) ** n) ** (m / n) + np.abs(y / b) ** m) ** (1 / m)
    return (f - 1.0) * min(a, b, c)

def sq2d(x, z, a, c, n=4.0, escala=0.3):
    return ((np.abs(x / a) ** n + np.abs(z / c) ** n) ** (1 / n) - 1.0) * escala

def poly(x, z, v):
    """Distância 2D com sinal a um polígono (x, z)."""
    d, s = None, None
    for i in range(len(v)):
        ax, az = v[i]; bx, bz = v[i - 1]
        ex, ez = bx - ax, bz - az
        wx, wz = x - ax, z - az
        t = np.clip((wx * ex + wz * ez) / (ex * ex + ez * ez), 0, 1)
        dd = (wx - ex * t) ** 2 + (wz - ez * t) ** 2
        d = dd if d is None else np.minimum(d, dd)
        c1, c2, c3 = z >= az, z < bz, ex * wz > ez * wx
        flip = (c1 & c2 & c3) | (~c1 & ~c2 & ~c3)
        s = np.where(flip, -1.0, 1.0) if s is None else np.where(flip, -s, s)
    return s * np.sqrt(d)

def capsula(x, y, z, a, b, r):
    px, py, pz = x - a[0], y - a[1], z - a[2]
    bx, by, bz = b[0] - a[0], b[1] - a[1], b[2] - a[2]
    h = np.clip((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1)
    return L3(px - bx * h, py - by * h, pz - bz * h) - r

def cil_redondo_x(x, y, z, R, h, rr):
    """Cilindro de eixo X com bordas arredondadas."""
    qa = L2(y, z) - R + rr
    qb = np.abs(x) - h + rr
    return np.minimum(np.maximum(qa, qb), 0) + L2(np.maximum(qa, 0), np.maximum(qb, 0)) - rr

def cil_redondo_z(x, y, z, R, h, rr):
    return cil_redondo_x(z, y, x, R, h, rr)

def elipsoide(x, y, z, rx, ry, rz):
    return (L3(x / rx, y / ry, z / rz) - 1.0) * min(rx, ry, rz)

def arco2d(px, pz, ang, ra, rb):
    """Arco simétrico em torno do eixo vertical, abrindo para cima (sorriso de olho feliz = ∩)."""
    px = np.abs(px)
    sx, sz = math.sin(ang), math.cos(ang)
    dentro = sz * px > sx * pz
    d = np.where(dentro, L2(px - sx * ra, pz - sz * ra), np.abs(L2(px, pz) - ra))
    return d - rb

# ------------------------------------------------------------------ medidas
HZ = 1.17                     # centro da cabeça
HA, HB, HC = 0.53, 0.45, 0.43 # semi-eixos da cabeça
SA, SC, SZ = 0.40, 0.295, -0.035  # tela do rosto (largura, altura, deslocamento z)
DR = 0.028                    # profundidade do rebaixo da tela
PESCOCO = (0.0, 0.0, 0.74)

def cabeca_local(X, Y, Z):
    z = Z - HZ
    x = X / (1 + 0.05 * z / HC)  # um pouco mais larga em cima
    return x, Y, z

def campo_cabeca(X, Y, Z):
    x, y, z = cabeca_local(X, Y, Z)
    return superell(x, y, z, HA, HB, HC), x, y, z

def casco(X, Y, Z):
    H, x, y, z = campo_cabeca(X, Y, Z)
    R = sq2d(x, z - SZ, SA, SC)
    corte = np.maximum(np.maximum(R, -(H + DR)), y + 0.05)
    return smax(H, -corte, 0.02)

def superficie_tela(X, Y, Z):
    H, x, y, z = campo_cabeca(X, Y, Z)
    return H + DR - 0.004, x, y, z

def tela(X, Y, Z):
    S, x, y, z = superficie_tela(X, Y, Z)
    R = sq2d(x, z - SZ, SA, SC)
    d = smax(S, R + 0.007, 0.012)
    return np.maximum(d, y + 0.12)

def camada_olho(X, Y, Z, forma2d):
    S, x, y, z = superficie_tela(X, Y, Z)
    camada = np.maximum(S - 0.0045, -(S + 0.003))
    return smax(camada, forma2d(x, z), 0.004)

OLHO_X, OLHO_Z = 0.13, SZ + 0.03

def olhos_neutro(X, Y, Z):
    def f(x, z):
        ax = np.abs(x) - OLHO_X
        return capsula(ax, 0 * x, z, (0, 0, OLHO_Z - 0.052), (0, 0, OLHO_Z + 0.052), 0.029)
    return camada_olho(X, Y, Z, f)

def olhos_feliz(X, Y, Z):
    def f(x, z):
        ax = np.abs(x) - 0.135
        return arco2d(ax, z - (OLHO_Z - 0.045), math.radians(68), 0.075, 0.019)
    return camada_olho(X, Y, Z, f)

def olhos_triste(X, Y, Z):
    """Olhos caídos: mais baixos, com a linha de cima descendo para fora (como uma
    sobrancelha preocupada, mais alta perto do nariz)."""
    def f(x, z):
        ax = np.abs(x) - OLHO_X          # negativo = lado de dentro
        cap = capsula(ax, 0 * x, z, (0, 0, OLHO_Z - 0.062), (0, 0, OLHO_Z + 0.03), 0.035)
        k = 0.8
        palpebra = ((z - (OLHO_Z + 0.016)) + k * ax) / math.sqrt(1 + k * k)
        return smax(cap, palpebra, 0.008)
    return camada_olho(X, Y, Z, f)

def orelhas(X, Y, Z):
    d = None
    for s in (-1, 1):
        ex, ey, ez = X - s * 0.555, Y - 0.03, Z - HZ
        e = cil_redondo_x(ex, ey, ez, 0.13, 0.05, 0.03)
        tor = L2(L2(ey, ez) - 0.083, ex - s * 0.05) - 0.007
        e = smax(e, -tor, 0.004)
        d = e if d is None else np.minimum(d, e)
    return d

# óculos (modo estudo): aro quadrado e grosso, ponte e hastes que entram na cabeça
OC_Y, OC_Z, OC_X = -0.478, HZ + OLHO_Z + 0.0, 0.178

def oculos(X, Y, Z):
    d = None
    for s in (-1, 1):
        q = rbox(X - s * OC_X, 0 * Y, Z - OC_Z, 0.148, 1.0, 0.118, 0.055)  # contorno 2D da lente
        anel = np.abs(q + 0.0) - 0.016
        wy = np.abs(Y - OC_Y) - 0.011
        aro = np.minimum(np.maximum(anel, wy), 0) + L2(np.maximum(anel, 0), np.maximum(wy, 0)) - 0.006
        # haste curta: só até entrar no casco (a comprida cruzava a tela do rosto)
        haste = capsula(X, Y, Z, (s * 0.33, OC_Y + 0.006, OC_Z + 0.065), (s * 0.42, -0.33, OC_Z + 0.07), 0.012)
        e = smin(aro, haste, 0.012)
        d = e if d is None else np.minimum(d, e)
    ponte = capsula(X, Y, Z, (-0.035, OC_Y, OC_Z + 0.045), (0.035, OC_Y, OC_Z + 0.045), 0.014)
    return smin(d, ponte, 0.01)

# óculos escuros (humor radiante, vários dias seguidos): wayfarer, mais largo em cima,
# ponta de fora levantada, sobrancelha grossa e lentes escuras inteiras
OE_X, OE_Z = 0.19, OC_Z + 0.006

def _abertura_escura(X, Z, s):
    x = X - s * OE_X
    z = Z - OE_Z
    zr = z - 0.14 * (s * x)                      # a ponta de fora sobe
    xs = x / (1.0 + 1.7 * np.clip(zr, -0.12, 0.12))   # mais larga em cima, estreita embaixo
    q = rbox(xs, 0 * X, zr, 0.134, 1.0, 0.094, 0.042)
    return q, zr

def oculos_escuros(X, Y, Z):
    d = None
    wy = np.abs(Y - OC_Y) - 0.013
    for s in (-1, 1):
        q, zr = _abertura_escura(X, Z, s)
        abre = np.maximum(q + 0.011, zr - 0.05)             # a sobrancelha grossa come o alto da lente
        f2 = np.maximum(q - 0.011, -abre)
        aro = np.minimum(np.maximum(f2, wy), 0) + L2(np.maximum(f2, 0), np.maximum(wy, 0)) - 0.005
        haste = capsula(X, Y, Z, (s * 0.335, OC_Y + 0.006, OE_Z + 0.07), (s * 0.42, -0.33, OE_Z + 0.075), 0.013)
        e = smin(aro, haste, 0.012)
        d = e if d is None else np.minimum(d, e)
    ponte = capsula(X, Y, Z, (-0.04, OC_Y, OE_Z + 0.075), (0.04, OC_Y, OE_Z + 0.075), 0.017)
    return smin(d, ponte, 0.012)

def lentes_escuras(X, Y, Z):
    d = None
    for s in (-1, 1):
        q, zr = _abertura_escura(X, Z, s)
        abre = np.maximum(q + 0.006, zr - 0.056)
        e = np.maximum(abre, np.abs(Y - (OC_Y + 0.002)) - 0.0045)
        d = e if d is None else np.minimum(d, e)
    return d

# corpo -----------------------------------------------------------
# sem pernas: o tronco termina arredondado e ele flutua
TZ, TBX, TBY, TBZ = 0.46, 0.36, 0.26, 0.28
DZ = -0.10   # detalhes do paletó foram desenhados com o torso 0,10 mais alto
V_POLY = [(-0.17, 0.92), (0.17, 0.92), (0.0, 0.44)]
LAPELA_E = [(-0.165, 0.92), (-0.005, 0.47), (-0.035, 0.425), (-0.235, 0.69),
            (-0.205, 0.715), (-0.255, 0.745), (-0.28, 0.92)]
LAPELA_D = [(-x, z) for x, z in reversed(LAPELA_E)]
GOLA_E = [(-0.03, 0.87), (-0.155, 0.905), (-0.075, 0.735)]
GOLA_D = [(-x, z) for x, z in reversed(GOLA_E)]
NO = [(-0.042, 0.845), (0.042, 0.845), (0.027, 0.775), (-0.027, 0.775)]
LAMINA = [(-0.022, 0.785), (0.022, 0.785), (0.04, 0.60), (0.0, 0.555), (-0.04, 0.60)]
V_POLY, LAPELA_E, LAPELA_D, GOLA_E, GOLA_D, NO, LAMINA = (
    [(x, z + DZ) for x, z in v] for v in (V_POLY, LAPELA_E, LAPELA_D, GOLA_E, GOLA_D, NO, LAMINA))

def torso(X, Y, Z):
    tx = X / (1 + 0.03 * (TZ + TBZ - Z) / (2 * TBZ))
    r = 0.17 + 0.07 * np.clip((0.46 - Z) / 0.26, 0, 1) ** 2   # barra mais redonda
    return rbox(tx, Y, Z - TZ, TBX, TBY, TBZ, r)

# ombro: uma esfera centrada no pivô do braço, fundida ao tronco. A manga começa
# dentro dela com o mesmo raio, então o braço gira sem abrir costura (junta de bola).
RO = 0.108

def ombros(X, Y, Z):
    d = None
    for s in (-1, 1):
        p0 = braco_pts(s)[0]
        e = L3(X - p0[0], Y - p0[1], Z - p0[2]) - RO
        d = e if d is None else np.minimum(d, e)
    return d

Y_ATUAL = [None]   # só a frente (y < -0.05) recebe lapela, gola e gravata

def placa(T, forma2d, de, ate, k=0.008):
    """Lâmina que acompanha a superfície T entre as distâncias 'de' (fora, <0) e 'ate' (dentro)."""
    return np.maximum(np.maximum(smax(T + de, forma2d, k), -(T + ate)), Y_ATUAL[0] + 0.05)

def paleto(X, Y, Z):
    Y_ATUAL[0] = Y
    T = torso(X, Y, Z)
    V = poly(X, Z, V_POLY)
    corte = np.maximum(np.maximum(V, -(T + 0.016)), Y + 0.05)
    d = smax(T, -corte, 0.008)
    for lp in (LAPELA_E, LAPELA_D):
        d = smin(d, placa(T, poly(X, Z, lp), -0.013, 0.03), 0.004)
    # costura central e bolsos
    sulcos = np.maximum(np.abs(X) - 0.004, np.maximum(Z - 0.34, 0.13 - Z))
    for s in (-1, 1):
        sulcos = np.minimum(sulcos, np.maximum(np.abs(X - s * 0.19) - 0.065, np.abs(Z - 0.31) - 0.004))
    g = np.maximum(np.maximum(sulcos, -(T + 0.008)), Y + 0.05)
    d = smax(d, -g, 0.004)
    return smin(d, ombros(X, Y, Z), 0.07)

def camisa(X, Y, Z):
    Y_ATUAL[0] = Y
    T = torso(X, Y, Z)
    V = poly(X, Z, V_POLY)
    d = np.maximum(np.maximum(T + 0.012, V - 0.01), Y + 0.08)
    for gl in (GOLA_E, GOLA_D):
        d = smin(d, placa(T, poly(X, Z, gl) - 0.004, 0.0, 0.03, 0.006), 0.003)
    return d

def gravata(X, Y, Z):
    Y_ATUAL[0] = Y
    T = torso(X, Y, Z)
    no = poly(X, Z, NO) - 0.008
    lam = poly(X, Z, LAMINA) - 0.006
    no_d = placa(T, no, -0.006, 0.03, 0.01)
    lam_d = placa(T, lam, 0.0, 0.03, 0.008)
    return np.minimum(no_d, lam_d)

def braco_pts(s):
    p0 = np.array([s * 0.335, 0.0, 0.615])   # pivô = centro da esfera do ombro
    p1 = np.array([s * 0.42, -0.01, 0.37])
    u = (p1 - p0) / np.linalg.norm(p1 - p0)
    return p0, p1, u

def cone_redondo(X, Y, Z, a, b, r1, r2):
    """Cone com pontas esféricas entre a (raio r1) e b (raio r2)."""
    ba = b - a
    l2 = float(ba @ ba); rr = r1 - r2; a2 = l2 - rr * rr; il2 = 1.0 / l2
    px, py, pz = X - a[0], Y - a[1], Z - a[2]
    y = px * ba[0] + py * ba[1] + pz * ba[2]
    z = y - l2
    x2 = (px * l2 - ba[0] * y) ** 2 + (py * l2 - ba[1] * y) ** 2 + (pz * l2 - ba[2] * y) ** 2
    y2 = y * y * l2; z2 = z * z * l2
    k = math.copysign(1, rr) * rr * rr * x2
    meio = (np.sqrt(np.maximum(x2 * a2 * il2, 0)) + y * rr) * il2 - r1
    d = np.where(np.sign(y) * a2 * y2 < k, np.sqrt(x2 + y2) * il2 - r1, meio)
    return np.where(np.sign(z) * a2 * z2 > k, np.sqrt(x2 + z2) * il2 - r2, d)

def cil_eixo(X, Y, Z, c, u, R, h, rr):
    """Cilindro de bordas arredondadas centrado em c, eixo u (unitário)."""
    x, y, z = X - c[0], Y - c[1], Z - c[2]
    a = x * u[0] + y * u[1] + z * u[2]
    r = L3(x - u[0] * a, y - u[1] * a, z - u[2] * a)
    qa, qb = r - R + rr, np.abs(a) - h + rr
    return np.minimum(np.maximum(qa, qb), 0) + L2(np.maximum(qa, 0), np.maximum(qb, 0)) - rr

def manga(s):
    """Manga que nasce de dentro da esfera do ombro (raio um pouco menor que RO,
    para não brigar com ela) e afina até o punho, onde termina reta."""
    p0, p1, u = braco_pts(s)
    def f(X, Y, Z):
        tubo = cone_redondo(X, Y, Z, p0 + u * 0.012, p1, 0.103, 0.097)
        fim = (X - p1[0]) * u[0] + (Y - p1[1]) * u[1] + (Z - p1[2]) * u[2]
        return smax(tubo, fim, 0.03)
    return f

def punho(s):
    p0, p1, u = braco_pts(s)
    def f(X, Y, Z):
        return cil_eixo(X, Y, Z, p1 + u * 0.004, u, 0.091, 0.018, 0.012)
    return f

def mao(s):
    """Mão relaxada caindo ao lado do corpo: palma, quatro dedos levemente
    dobrados para dentro e polegar na frente. Eixos locais: d = descendo pelo
    braço, f = para a frente do corpo, i = para dentro (em direção ao tronco)."""
    p0, p1, u = braco_pts(s)
    d = u
    f = np.array([0.0, -1.0, 0.0]); f = f - d * (f @ d); f /= np.linalg.norm(f)
    i = np.cross(d, f) * (-s)
    if i[0] * s > 0:
        i = -i
    c = p1 + d * 0.085
    def P(a, b, k):
        return c + d * a + f * b + i * k
    def local(X, Y, Z):
        x, y, z = X - c[0], Y - c[1], Z - c[2]
        return (x * d[0] + y * d[1] + z * d[2], x * f[0] + y * f[1] + z * f[2], x * i[0] + y * i[1] + z * i[2])
    def fn(X, Y, Z):
        a, b, k = local(X, Y, Z)
        palma = rbox(a, b, k, 0.068, 0.084, 0.058, 0.05)
        dedos = None
        for n, (bf, r, comp) in enumerate(((-0.058, 0.029, 0.058), (-0.019, 0.030, 0.064),
                                           (0.020, 0.029, 0.060), (0.057, 0.026, 0.048))):
            base = P(0.04, bf, -0.004)
            meio = P(0.04 + comp, bf * 1.04, 0.01)
            ponta = P(0.04 + comp + 0.024, bf * 1.04, 0.044)
            dd = np.minimum(capsula(X, Y, Z, base, meio, r), capsula(X, Y, Z, meio, ponta, r * 0.95))
            dedos = dd if dedos is None else np.minimum(dedos, dd)
        polegar = np.minimum(capsula(X, Y, Z, P(-0.01, -0.065, 0.03), P(0.035, -0.1, 0.048), 0.032),
                             capsula(X, Y, Z, P(0.035, -0.1, 0.048), P(0.068, -0.092, 0.062), 0.029))
        return smin(smin(palma, dedos, 0.01), polegar, 0.016)
    return fn

# ------------------------------------------------------------------ malha
def malha(nome, f, lo, hi, mat, pai=None, origem=None, vs=VS, suavizar=True):
    t0 = time.time()
    lo = np.array(lo, float) - 4 * vs
    hi = np.array(hi, float) + 4 * vs
    i0 = np.floor(lo / vs).astype(int)
    n = (np.ceil((hi - lo) / vs) + 1).astype(int)
    xs = (i0[0] + np.arange(n[0])) * vs
    ys = (i0[1] + np.arange(n[1])) * vs
    zs = (i0[2] + np.arange(n[2])) * vs
    X, Y, Z = xs[:, None, None], ys[None, :, None], zs[None, None, :]
    with np.errstate(all='ignore'):
        d = f(X, Y, Z)
    band = 3 * vs
    d = np.ascontiguousarray(np.clip(np.broadcast_to(d, tuple(n)), -band, band), dtype=np.float32)
    g = openvdb.FloatGrid(band)
    g.copyFromArray(d, ijk=tuple(int(v) for v in i0), tolerance=0.0)
    g.transform = openvdb.createLinearTransform(voxelSize=vs)
    g.gridClass = openvdb.GridClass.LEVEL_SET
    pts, tris, quads = g.convertToPolygons(isovalue=0.0, adaptivity=0.0)
    faces = [np.asarray(tris, np.int32).reshape(-1, 3)]
    q = np.asarray(quads, np.int32).reshape(-1, 4)
    if len(q):
        faces += [q[:, [0, 1, 2]], q[:, [0, 2, 3]]]
    faces = np.vstack(faces)
    pts = np.asarray(pts, np.float32).reshape(-1, 3)
    if origem is not None:
        pts = pts - np.asarray(origem, np.float32)
    me = bpy.data.meshes.new(nome)
    me.vertices.add(len(pts)); me.vertices.foreach_set('co', pts.ravel())
    me.loops.add(len(faces) * 3); me.loops.foreach_set('vertex_index', faces.ravel())
    me.polygons.add(len(faces)); me.polygons.foreach_set('loop_start', np.arange(0, len(faces) * 3, 3, dtype=np.int32))
    me.update(calc_edges=True)
    bm = bmesh.new(); bm.from_mesh(me)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=vs * 0.01)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if suavizar:
        for _ in range(2):
            bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(me); bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(nome, me)
    bpy.context.scene.collection.objects.link(ob)
    if origem is not None:
        ob.location = origem
    if pai is not None:
        bpy.context.view_layer.update()
        ob.parent = pai
        ob.matrix_parent_inverse = pai.matrix_world.inverted()
    print(f'  {nome}: {len(pts)} vértices, {time.time() - t0:.1f}s', flush=True)
    return ob

# ------------------------------------------------------------------ materiais
def lin(h):
    h = h.lstrip('#')
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c] + [1.0]

def material(nome, cor, rug, coat=0.0, coat_rug=0.1, emissao=0.0, sheen=0.0, spec=0.5, metal=0.0):
    m = bpy.data.materials.new(nome)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(cor)
    b.inputs['Metallic'].default_value = metal
    b.inputs['Roughness'].default_value = rug
    b.inputs['Specular IOR Level'].default_value = spec
    b.inputs['Coat Weight'].default_value = coat
    b.inputs['Coat Roughness'].default_value = coat_rug
    b.inputs['Sheen Weight'].default_value = sheen
    if emissao:
        b.inputs['Emission Color'].default_value = lin(cor)
        b.inputs['Emission Strength'].default_value = emissao
    m.diffuse_color = lin(cor)
    return m

# ------------------------------------------------------------------ cena
def limpar():
    bpy.ops.wm.read_factory_settings(use_empty=True)

def vazio(nome, loc, pai=None):
    e = bpy.data.objects.new(nome, None)
    e.empty_display_size = 0.1
    e.location = loc
    bpy.context.scene.collection.objects.link(e)
    if pai is not None:
        bpy.context.view_layer.update()
        e.parent = pai
        e.matrix_parent_inverse = pai.matrix_world.inverted()
    return e

def montar():
    limpar()
    M = {
        'casco': material('Casco', '#2A2E33', 0.32, coat=0.5, coat_rug=0.08),
        'tela': material('Tela', '#07080A', 0.10, coat=1.0, coat_rug=0.02),
        'olho': material('Olho', '#E9F1F5', 0.4, emissao=7.0),
        'paleto': material('Paleto', '#0B0C0E', 0.72, sheen=0.12, spec=0.25),
        'camisa': material('Camisa', '#DCE1E6', 0.5),
        'gravata': material('Gravata', '#B3192F', 0.38, coat=0.25, coat_rug=0.2),
        'oculos': material('Oculos', '#0B0D10', 0.22, coat=0.6, coat_rug=0.05),
        'lente': material('Lente', '#050608', 0.06, coat=0.35, coat_rug=0.03, spec=0.25),
    }
    # capacete dourado do humor radiante: só nas vistas (no app o three.js troca o material)
    material('Casco_Ouro', '#D6A21E', 0.24, coat=0.5, coat_rug=0.06, metal=1.0).use_fake_user = True
    raiz = vazio('Mascote', (0, 0, 0))
    corpo = vazio('Corpo', (0, 0, 0), raiz)
    cab = vazio('Cabeca', PESCOCO, corpo)
    print('Modelando...', flush=True)
    malha('Casco', casco, (-0.6, -0.5, HZ - 0.47), (0.6, 0.5, HZ + 0.49), M['casco'], cab)
    malha('Tela', tela, (-0.44, -0.5, HZ - 0.37), (0.44, -0.1, HZ + 0.33), M['tela'], cab)
    malha('Orelhas', orelhas, (-0.62, -0.15, HZ - 0.15), (0.62, 0.2, HZ + 0.15), M['casco'], cab)
    olho_c = (0.0, -0.45, HZ + OLHO_Z)
    on = malha('Olhos_Neutro', olhos_neutro, (-0.2, -0.47, HZ + OLHO_Z - 0.1), (0.2, -0.35, HZ + OLHO_Z + 0.1),
               M['olho'], cab, origem=olho_c, vs=min(VS, 0.0025), suavizar=False)
    of = malha('Olhos_Feliz', olhos_feliz, (-0.25, -0.47, HZ + OLHO_Z - 0.1), (0.25, -0.35, HZ + OLHO_Z + 0.1),
               M['olho'], cab, origem=olho_c, vs=min(VS, 0.0025), suavizar=False)
    of.hide_render = True; of.hide_viewport = True
    ot = malha('Olhos_Triste', olhos_triste, (-0.25, -0.47, HZ + OLHO_Z - 0.12), (0.25, -0.35, HZ + OLHO_Z + 0.08),
               M['olho'], cab, origem=olho_c, vs=min(VS, 0.0025), suavizar=False)
    ot.hide_render = True; ot.hide_viewport = True
    oc = malha('Oculos', oculos, (-0.6, -0.5, OC_Z - 0.16), (0.6, 0.0, OC_Z + 0.16), M['oculos'], cab,
               origem=(0.0, OC_Y, OC_Z), vs=min(VS, 0.0025))
    oc.hide_render = True; oc.hide_viewport = True
    for nome, f, mat in (('Oculos_Escuros', oculos_escuros, M['oculos']), ('Lentes_Escuras', lentes_escuras, M['lente'])):
        oe = malha(nome, f, (-0.6, -0.5, OE_Z - 0.17), (0.6, 0.0, OE_Z + 0.17), mat, cab,
                   origem=(0.0, OC_Y, OE_Z), vs=min(VS, 0.0025))
        oe.hide_render = True; oe.hide_viewport = True
    malha('Paleto', paleto, (-0.5, -0.3, 0.13), (0.5, 0.3, 0.79), M['paleto'], corpo)
    malha('Camisa', camisa, (-0.2, -0.3, 0.32), (0.2, 0.0, 0.82), M['camisa'], corpo)
    malha('Gravata', gravata, (-0.07, -0.3, 0.43), (0.07, -0.1, 0.76), M['gravata'], corpo)
    for s, lado in ((-1, 'D'), (1, 'E')):   # lado do personagem: -X é a direita dele
        p0, p1, u = braco_pts(s)
        ombro = vazio(f'Ombro_{lado}', tuple(p0), corpo)
        lo = np.minimum(p0, p1) - 0.25; hi = np.maximum(p0, p1) + 0.25
        malha(f'Manga_{lado}', manga(s), lo, hi, M['paleto'], ombro)
        malha(f'Punho_{lado}', punho(s), lo, hi, M['camisa'], ombro)
        malha(f'Mao_{lado}', mao(s), lo, hi, M['casco'], ombro)
    return raiz

def alvo(ob, ponto):
    t = bpy.data.objects.new(ob.name + '_alvo', None)
    t.location = ponto
    bpy.context.scene.collection.objects.link(t)
    c = ob.constraints.new('TRACK_TO')
    c.target = t; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'

def luz(nome, loc, energia, tam, cor='#FFFFFF', ponto=(0, 0, 1.0), tam_y=None):
    d = bpy.data.lights.new(nome, 'AREA')
    d.energy = energia
    d.color = lin(cor)[:3]
    if tam_y:
        d.shape = 'RECTANGLE'; d.size = tam; d.size_y = tam_y
    else:
        d.size = tam
    ob = bpy.data.objects.new(nome, d)
    ob.location = loc
    bpy.context.scene.collection.objects.link(ob)
    alvo(ob, ponto)
    return ob

def iluminar():
    sc = bpy.context.scene
    w = bpy.data.worlds.new('Mundo'); sc.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs['Color'].default_value = lin('#0B0D10')
    w.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.6
    luz('Chave', (-2.6, -3.2, 3.3), 700, 2.6, '#F4F7FA')
    luz('Preenchimento', (3.2, -3.6, 1.2), 140, 4.0, '#E6EEF5')
    luz('Topo', (0.0, -1.2, 4.2), 260, 2.6, '#FFFFFF', (0, 0, 1.3), tam_y=1.0)
    luz('Recorte_Esq', (-2.6, 2.6, 1.9), 240, 1.6, '#EEF2F6', (0, 0, 1.1))
    luz('Recorte_Branco', (2.7, 2.3, 2.1), 220, 1.6, '#DCE1E6', (0, 0, 1.1))
    # sombra de contato sobre fundo transparente
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
    chao = bpy.context.active_object; chao.name = 'Chao'
    chao.is_shadow_catcher = True
    chao.data.materials.append(material('Chao', '#0B0D10', 0.7))   # o chão branco aparecia nos reflexos

def camera():
    sc = bpy.context.scene
    cd = bpy.data.cameras.new('Camera')
    cd.lens = 85; cd.sensor_fit = 'VERTICAL'; cd.sensor_height = 24
    cam = bpy.data.objects.new('Camera', cd)
    cam.location = (0, -7.0, 0.95)
    sc.collection.objects.link(cam)
    alvo(cam, (0, 0, 0.80))
    sc.camera = cam

def config_render():
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'HIP'; prefs.get_devices()
        for dv in prefs.devices: dv.use = (dv.type == 'HIP')
        sc.cycles.device = 'GPU'
    except Exception as e:
        print('GPU indisponível, usando CPU:', e)
    sc.cycles.samples = 64 if RASCUNHO else 256
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.use_denoising = True
    sc.render.film_transparent = True
    sc.render.resolution_x = 1000
    sc.render.resolution_y = 1250
    sc.render.resolution_percentage = 100
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'

def vistas(raiz):
    os.makedirs(OUT, exist_ok=True)
    sc = bpy.context.scene
    olhos = {k: bpy.data.objects['Olhos_' + k] for k in ('Neutro', 'Feliz', 'Triste')}
    oe, od = bpy.data.objects['Ombro_E'], bpy.data.objects['Ombro_D']
    for nome, ang, expr in (('frente', 0, 'Neutro'), ('tres-quartos', 35, 'Neutro'), ('lado', 90, 'Neutro'),
                            ('costas', 180, 'Neutro'), ('heroi', 22, 'Feliz'), ('oculos', 22, 'Feliz'),
                            ('bracos', 22, 'Feliz'), ('triste', 12, 'Triste'), ('radiante', 22, 'Feliz')):
        if SO and nome not in SO:
            continue
        raiz.rotation_euler = (0, 0, math.radians(ang))
        # braços abertos: confere a junta do ombro
        oe.rotation_euler = (0, -1.75, 0) if nome == 'bracos' else (0, 0, 0)
        od.rotation_euler = (-1.1, 0, 0) if nome == 'bracos' else (0, 0, 0)
        for k, ob in olhos.items():
            ob.hide_render = k != expr
        bpy.data.objects['Oculos'].hide_render = nome != 'oculos'
        for n in ('Oculos_Escuros', 'Lentes_Escuras'):
            bpy.data.objects[n].hide_render = nome != 'radiante'
        ouro = bpy.data.materials['Casco_Ouro'] if nome == 'radiante' else bpy.data.materials['Casco']
        for n in ('Casco', 'Orelhas'):
            bpy.data.objects[n].data.materials[0] = ouro
        sc.render.filepath = os.path.join(OUT, f'vista-{nome}.png')
        t0 = time.time()
        bpy.ops.render.render(write_still=True)
        print(f'  render {nome}: {time.time() - t0:.1f}s', flush=True)
    raiz.rotation_euler = (0, 0, 0)
    for n in ('Casco', 'Orelhas'):
        bpy.data.objects[n].data.materials[0] = bpy.data.materials['Casco']
    for k, ob in olhos.items():
        ob.hide_render = k != 'Neutro'

if __name__ == '__main__':
    t = time.time()
    raiz = montar()
    iluminar(); camera(); config_render()
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BASE, 'mascote.blend'))
    if 'vistas' in ARGS:
        vistas(raiz)
    print(f'OK em {time.time() - t:.1f}s', flush=True)
