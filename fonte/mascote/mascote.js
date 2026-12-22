// Mascote do Termo do Dia ao vivo (three.js). Fonte; o app usa app/mascote/mascote.js,
// gerado por:  npm run mascote
//
// O modelo vem do Blender (mascote/blender) já em peças: Mascote > Corpo > Cabeca e
// Ombro_D / Ombro_E. Os movimentos ficam aqui, em três camadas:
//   1. animações por chaves, com curvas que passam pelas chaves sem frear (só param
//      nos extremos, como um pêndulo);
//   2. vida: respiração, troca de peso, braços que acompanham o fôlego, olhares ao
//      redor (os olhos saem antes da cabeça) e piscadas que amassam o olho;
//   3. física: cada parte segue a pose por uma dinâmica de segunda ordem com o seu
//      próprio ritmo, então a cabeça chega depois do corpo, o braço passa um pouco do
//      ponto e assenta, o corpo balança depois de amassar e a gravata pendula.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const G = window.glos;
const REDUZ = matchMedia('(prefers-reduced-motion: reduce)').matches;
const canvas = document.getElementById('c');
const { clamp, smoothstep } = THREE.MathUtils;

/* ------------------------------------------------------------ cena */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: false });
renderer.setClearColor(0x000000, 0);
renderer.toneMapping = THREE.AgXToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
// reflexos: um estúdio escuro com os mesmos painéis de luz do Blender (uma sala clara
// deixava a tela do rosto branca e o terno cinza)
function estudio() {
  const e = new THREE.Scene();
  e.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.006, 0.007, 0.009), side: THREE.BackSide })));
  const painel = (x, y, z, w, h, r, g, b) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 1, 0); e.add(m);
  };
  painel(-2.6, 3.3, 3.2, 2.6, 2.6, 3.2, 3.3, 3.4);     // chave
  painel(0, 4.2, 1.2, 2.6, 1.0, 4.0, 4.0, 4.0);        // topo
  painel(3.2, 1.2, 3.6, 4.0, 4.0, 0.35, 0.37, 0.4);    // preenchimento
  painel(-2.6, 1.9, -2.6, 1.6, 1.6, 1.5, 1.6, 1.7);    // recorte esquerdo
  painel(2.7, 2.1, -2.3, 1.6, 1.6, 1.6, 1.7, 1.8);     // recorte branco
  return e;
}
// capacete dourado: o metal só mostra o que reflete, e no estúdio escuro o ouro ficava marrom.
// Ele ganha um estúdio próprio, claro e quente (fundo médio + softboxes grandes), só para ele.
function estudioOuro() {
  const e = new THREE.Scene();
  e.add(new THREE.Mesh(new THREE.SphereGeometry(20, 32, 16),
    new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.17, 0.13), side: THREE.BackSide })));
  const painel = (x, y, z, w, h, v) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(v, v * 0.97, v * 0.9), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 1, 0); e.add(m);
  };
  painel(-2.6, 3.3, 3.2, 4.2, 4.2, 4.5);    // chave
  painel(0, 4.4, 0.6, 5.0, 2.4, 5.0);       // topo
  painel(3.4, 1.4, 3.4, 4.0, 4.0, 1.4);     // preenchimento
  painel(-3.0, 1.6, -2.4, 2.4, 3.0, 3.0);   // recorte esquerdo
  painel(3.0, 1.8, -2.2, 2.4, 3.0, 3.0);    // recorte direito
  painel(0, -2.5, 2.0, 6.0, 2.0, 0.9);      // rebatedor do chão (a parte de baixo não fica preta)
  return e;
}
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(estudio(), 0.02).texture;
const ENV_OURO = pmrem.fromScene(estudioOuro(), 0.02).texture;
scene.environmentIntensity = 1.0;

// janela 260x300: o boneco fica do mesmo tamanho de antes e sobra margem para a luz
const cam = new THREE.PerspectiveCamera(24.1, 1, 0.1, 50);
const MIRA = 0.9;   // sem pernas, o centro dele subiu
cam.position.set(0, MIRA + 0.12, 8);
cam.lookAt(0, MIRA, 0);

function luz(cor, int, x, y, z) {
  const l = new THREE.DirectionalLight(cor, int);
  l.position.set(x, y, z);
  scene.add(l);
}
// mesmas posições das luzes do Blender (z do Blender vira y; -y vira z)
luz(0xf4f7fa, 2.4, -2.6, 3.3, 3.2);   // chave
luz(0xe6eef5, 0.55, 3.2, 1.2, 3.6);   // preenchimento
luz(0xffffff, 0.9, 0, 4.2, 1.2);      // topo
luz(0xeef2f6, 1.6, -2.6, 1.9, -2.6);  // recorte esquerdo
luz(0xdce1e6, 1.4, 2.7, 2.1, -2.3);   // recorte branco

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(devicePixelRatio * 1.5, 3));
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function texturaRadial(stops, tam = 256) {
  const c = document.createElement('canvas');
  c.width = c.height = tam;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(tam / 2, tam / 2, 0, tam / 2, tam / 2, tam / 2);
  stops.forEach(([p, cor]) => g.addColorStop(p, cor));
  x.fillStyle = g;
  x.fillRect(0, 0, tam, tam);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ------------------------------------------------------------ curvas */
// Por padrão a curva passa pelas chaves com velocidade contínua (cúbica de Hermite
// monótona): só para nas pontas, nos extremos e nas pausas. 'o', 'i', 'lin' e 's'
// forçam uma curva própria no trecho que termina naquela chave.
const E = {
  lin: u => u,
  o: u => 1 - Math.pow(1 - u, 3),
  i: u => u * u * u,
  s: u => -(Math.cos(Math.PI * u) - 1) / 2,
  io: u => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2),
};
const PROPRIAS = { o: 1, i: 1, lin: 1, s: 1 };

function tangente(ks, i) {
  if (i <= 0 || i >= ks.length - 1) return 0;
  const [ta, va] = ks[i - 1], [ti, vi] = ks[i], [tb, vb] = ks[i + 1];
  if ((vi - va) * (vb - vi) <= 0) return 0;                 // extremo ou pausa: para ali
  const m = (vb - va) / (tb - ta);
  const lim = 3 * Math.min(Math.abs((vi - va) / (ti - ta)), Math.abs((vb - vi) / (tb - ti)));
  return Math.sign(m) * Math.min(Math.abs(m), lim);         // sem passar do ponto entre chaves
}
function valor(ks, t) {
  if (t <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) {
    if (t > ks[i][0]) continue;
    const [t0, v0] = ks[i - 1], [t1, v1, ease] = ks[i];
    const d = t1 - t0;
    if (d <= 0) return v1;
    const u = (t - t0) / d;
    if (PROPRIAS[ease]) return v0 + (v1 - v0) * E[ease](u);
    const m0 = tangente(ks, i - 1) * d, m1 = tangente(ks, i) * d, u2 = u * u, u3 = u2 * u;
    return (2 * u3 - 3 * u2 + 1) * v0 + (u3 - 2 * u2 + u) * m0 + (-2 * u3 + 3 * u2) * v1 + (u3 - u2) * m1;
  }
  return ks[ks.length - 1][1];
}

// canais da pose. r = raiz, c = corpo, h = cabeça, e/d = braço esquerdo/direito do
// personagem (e fica à direita na tela), o = olhos, k = brilho extra, g = óculos
const NEUTRO = {
  'r.y': 0, 'r.s': 1, 'r.o': 1,
  'c.sy': 1, 'c.rx': 0, 'c.ry': 0, 'c.rz': 0,
  'h.rx': 0, 'h.ry': 0, 'h.rz': 0,
  'e.rx': 0, 'e.ry': 0, 'e.rz': 0, 'd.rx': 0, 'd.ry': 0, 'd.rz': 0,
  'e.w': 0, 'd.w': 0,     // pulso: a mão dobra na ponta da manga (positivo abre para fora)
  'e.sy': 1, 'd.sy': 1,   // braço esticado (pouco: a manga nasce dentro da esfera do ombro)
  'o.h': 0, 'o.t': 0, 'o.b': 0, 'o.lx': 0, 'o.ly': 0, 'k.g': 0,   // o.h feliz, o.t triste
  'g.a': 0, 'g.v': 0, 'g.y': 0,   // óculos: g.a = aparece; g.v 0 = na mão, 1 = no rosto; g.y = ajuste fino
  'c.gira': 0,            // giro inteiro do corpo (comemoração), sem mola
};
let OCULOS = false;       // depois de pôr os óculos, ele fica com eles até ir embora

function amostra(clip, t) {
  const p = { ...NEUTRO, 'g.a': OCULOS ? 1 : 0, 'g.v': OCULOS ? 1 : 0 };
  for (const ch in clip.trilhas) p[ch] = valor(clip.trilhas[ch], t);
  return p;
}

/* ------------------------------------------------------------ animações
   lado: +1 quando o lado de interesse fica à direita da tela (braço "e"),
   -1 à esquerda (braço "d"). Todas começam e terminam na pose neutra.
   O corpo preserva o volume: só c.sy é animado; a largura sai dele. */
const braco = s => (s > 0 ? 'e' : 'd');

const CLIPS = {
  aparicao: () => ({
    dur: 1.2,
    trilhas: {
      'r.o': [[0, 0], [0.2, 1, 'o']],
      'r.s': [[0, 0.05], [0.44, 1.0, 'o']],
      'r.y': [[0, -0.1], [0.42, 0.09, 'o'], [0.64, 0, 'i']],
      'c.sy': [[0, 1], [0.32, 1.1], [0.62, 1.02], [0.7, 0.86, 'o'], [0.92, 1]],
      'h.rz': [[0, 0], [0.4, 0.1], [0.86, -0.05], [1.2, 0]],
      'h.rx': [[0, 0], [0.62, -0.06], [0.74, 0.08], [1.0, 0]],
      'e.rz': [[0, 0], [0.4, 0.25], [0.7, -0.05], [1.0, 0]],
      'd.rz': [[0, 0], [0.4, -0.25], [0.7, 0.05], [1.0, 0]],
      'o.b': [[0, 1], [0.5, 1], [0.66, 0, 'o']],
      'k.g': [[0.5, 0], [0.66, 1.6, 'o'], [1.15, 0]],
    },
  }),

  aceno: s => {
    const a = braco(s);
    return {
      dur: 2.0,
      trilhas: {
        [a + '.rz']: [[0, 0], [0.12, -s * 0.12], [0.42, s * 2.4], [0.64, s * 2.18, 's'], [0.86, s * 2.5, 's'],
                      [1.08, s * 2.18, 's'], [1.3, s * 2.45, 's'], [1.82, 0]],
        [a + '.rx']: [[0, 0], [0.42, -0.4], [1.3, -0.4], [1.82, 0]],
        [a + '.ry']: [[0, 0], [0.42, s * 1.5], [1.3, s * 1.5], [1.82, 0]],
        [a + '.sy']: [[0, 1], [0.42, 1.05], [1.3, 1.05], [1.7, 1]],
        [a + '.w']: [[0, 0], [0.3, -s * 0.25], [0.53, s * 0.3, 's'], [0.75, -s * 0.3, 's'], [0.97, s * 0.3, 's'], [1.19, -s * 0.25, 's'], [1.5, 0]],
        'h.rz': [[0, 0], [0.45, s * 0.12], [0.86, s * 0.09], [1.35, s * 0.12], [1.95, 0]],
        'h.ry': [[0, 0], [0.45, s * 0.1], [1.35, s * 0.12], [1.95, 0]],
        'c.rz': [[0, 0], [0.42, -s * 0.05], [1.3, -s * 0.04], [1.9, 0]],
        'c.sy': [[0, 1], [0.12, 0.96], [0.42, 1.03], [0.7, 1]],
        'o.h': [[0, 0], [0.24, 1], [1.5, 1], [1.85, 0]],
      },
    };
  },

  // parado: a camada de vida faz tudo (respira, olha ao redor, pisca)
  aguardando: () => ({ dur: 1, loop: true, trilhas: {} }),

  // chamando: um pulinho com aceno curto
  atencaoPulo: s => {
    const a = braco(s);
    return {
      dur: 1.8,
      trilhas: {
        'c.sy': [[0, 1], [0.22, 0.86], [0.44, 1.1, 'o'], [0.7, 1.02], [0.78, 0.9, 'o'], [1.0, 1]],
        'r.y': [[0, 0], [0.22, 0], [0.48, 0.16, 'o'], [0.74, 0, 'i']],
        [a + '.rz']: [[0, 0], [0.22, -s * 0.15], [0.48, s * 2.4], [0.68, s * 2.15, 's'],
                      [0.88, s * 2.5, 's'], [1.08, s * 2.2, 's'], [1.55, 0]],
        [a + '.ry']: [[0, 0], [0.48, s * 1.5], [1.08, s * 1.5], [1.55, 0]],
        [a + '.rx']: [[0, 0], [0.48, -0.4], [1.08, -0.4], [1.55, 0]],
        [a + '.w']: [[0, 0], [0.4, -s * 0.25], [0.6, s * 0.3, 's'], [0.8, -s * 0.3, 's'], [1.0, s * 0.25, 's'], [1.3, 0]],
        [(a === 'e' ? 'd' : 'e') + '.rz']: [[0, 0], [0.22, s * 0.1], [0.48, -s * 0.35], [0.8, -s * 0.05], [1.1, 0]],
        'h.rx': [[0, 0], [0.22, 0.08], [0.48, -0.09], [0.8, 0.06], [1.2, 0]],
        'h.rz': [[0, 0], [0.48, s * 0.12], [1.1, s * 0.12], [1.7, 0]],
        'o.h': [[0, 0], [0.3, 1], [1.2, 1], [1.55, 0]],
      },
    };
  },

  // chamando: curioso, inclina a cabeça para o lado da tela e pisca duas vezes
  atencaoCurioso: s => ({
    dur: 2.7,
    trilhas: {
      'c.rz': [[0, 0], [0.6, -s * 0.07], [1.6, -s * 0.06], [2.0, -s * 0.075], [2.6, 0]],
      'c.ry': [[0, 0], [0.6, s * 0.18], [2.0, s * 0.2], [2.6, 0]],
      'h.ry': [[0, 0], [0.55, s * 0.36], [1.4, s * 0.32], [2.0, s * 0.38], [2.6, 0]],
      'h.rz': [[0, 0], [0.4, -s * 0.02], [0.8, s * 0.24], [1.5, s * 0.2], [2.0, s * 0.25], [2.6, 0]],
      'o.lx': [[0, 0], [0.35, s * 0.9, 'o'], [2.0, s * 0.9], [2.4, 0]],
      'o.b': [[0, 0], [0.95, 0], [1.02, 1, 'lin'], [1.1, 0, 'lin'], [1.2, 0], [1.27, 1, 'lin'], [1.36, 0, 'lin']],
      'e.rz': [[0, 0], [0.6, s > 0 ? 0.06 : 0.14], [2.0, s > 0 ? 0.05 : 0.12], [2.6, 0]],
      'd.rz': [[0, 0], [0.6, s > 0 ? -0.14 : -0.06], [2.0, s > 0 ? -0.12 : -0.05], [2.6, 0]],
    },
  }),

  // clicou: os óculos aparecem na mão, na frente do peito; ele olha, joga para cima
  // e eles caem no rosto vindo pela frente (a mão não alcança o rosto, então não vai
  // até lá). O termo abre logo depois.
  oculos: s => {
    const a = braco(s);
    ladoOculos = s;
    return {
      dur: 2.0,
      trilhas: {
        'c.sy': [[0, 1], [0.16, 0.95], [0.45, 1.03], [0.7, 1], [0.88, 0.97], [1.02, 1.04], [1.26, 1], [1.33, 0.94, 'o'], [1.55, 1]],
        'c.ry': [[0, 0], [0.5, -s * 0.14], [1.0, -s * 0.1], [1.7, 0]],
        [a + '.rx']: [[0, 0], [0.16, 0.2], [0.52, -1.5], [0.84, -1.38], [1.0, -1.95], [1.22, -1.0], [1.75, 0]],
        [a + '.rz']: [[0, 0], [0.52, s * 0.22], [1.0, s * 0.12], [1.7, 0]],
        'g.a': [[0, 0], [0.5, 0], [0.62, 1, 'o']],
        'g.v': [[0, 0], [0.9, 0], [1.27, 1, 'o']],
        'g.y': [[1.24, 0], [1.33, 0.012, 'o'], [1.46, 0]],
        'h.rx': [[0, 0], [0.3, 0.1], [0.62, 0.14], [0.9, 0.1], [1.1, -0.09], [1.3, 0.07], [1.52, -0.02], [1.9, 0]],
        'h.ry': [[0, 0], [0.4, s * 0.16], [0.9, s * 0.14], [1.18, 0]],
        'h.rz': [[0, 0], [0.5, s * 0.08], [0.9, s * 0.06], [1.3, -s * 0.05], [1.9, 0]],
        'o.lx': [[0, 0], [0.3, s * 0.8], [0.95, s * 0.7], [1.12, 0]],
        'o.ly': [[0, 0], [0.3, -0.7], [0.95, -0.6], [1.1, 0.5], [1.3, 0]],
        'o.b': [[0, 0], [1.22, 0], [1.28, 1, 'lin'], [1.4, 0, 'lin']],
        'o.h': [[0, 0], [1.34, 0], [1.48, 1, 'o']],
        'k.g': [[0.5, 0], [0.62, 0.6, 'o'], [0.86, 0.1], [1.27, 0.1], [1.37, 1.2, 'o'], [1.85, 0]],
      },
    };
  },

  // some num estalo (o card nasce de onde ele estava)
  sumir: () => ({
    dur: 0.62,
    trilhas: {
      'o.h': [[0, 1]],
      'c.sy': [[0, 1], [0.14, 0.88], [0.32, 1.16, 'o']],
      'r.y': [[0.14, 0], [0.32, 0.07, 'o']],
      'r.s': [[0.22, 1], [0.58, 0.02, 'i']],
      'r.o': [[0.38, 1], [0.58, 0, 'i']],
      'k.g': [[0.08, 0], [0.32, 2.2, 'o']],
    },
  }),

  // Entendi: joinha com o braço aberto para o lado (o polegar aponta para cima)
  confirmacao: s => {
    const a = braco(s);
    return {
      dur: 1.8,
      trilhas: {
        [a + '.rz']: [[0, 0], [0.14, -s * 0.12], [0.42, s * 2.4], [0.6, s * 2.2, 's'], [0.76, s * 2.38, 's'], [1.3, s * 2.3], [1.75, 0]],
        [a + '.ry']: [[0, 0], [0.32, -s * 1.57], [1.36, -s * 1.57], [1.75, 0]],   // polegar para cima
        [a + '.rx']: [[0, 0], [0.4, -0.35], [1.3, -0.32], [1.75, 0]],
        [a + '.sy']: [[0, 1], [0.42, 1.04, 'o'], [1.3, 1.04], [1.68, 1]],
        'r.y': [[0, 0], [0.16, 0], [0.4, 0.07, 'o'], [0.6, 0, 'i']],
        'c.sy': [[0, 1], [0.16, 0.92], [0.4, 1.06, 'o'], [0.6, 1.01], [0.66, 0.93, 'o'], [0.86, 1]],
        'c.rz': [[0, 0], [0.42, -s * 0.05], [1.3, -s * 0.045], [1.75, 0]],
        'h.rx': [[0, 0], [0.4, -0.08], [0.62, 0.13, 'o'], [0.84, -0.03], [1.12, 0]],
        'h.rz': [[0, 0], [0.42, s * 0.1], [1.3, s * 0.09], [1.75, 0]],
        'o.h': [[0, 0], [0.26, 1], [1.4, 1], [1.75, 0]],
        'k.g': [[0.3, 0], [0.46, 1.0], [1.0, 0]],
      },
    };
  },

  // fechou o card sem Entendi: ele volta, olha para o card, murcha, suspira e nega
  // devagar com a cabeça. A luz e o brilho dos olhos diminuem.
  triste: s => ({
    dur: 2.9,
    trilhas: {
      'o.lx': [[0, 0], [0.25, s * 0.7, 'o'], [0.7, s * 0.6], [1.0, 0]],
      'o.ly': [[0, 0], [0.7, 0], [1.0, -0.5], [2.9, -0.45]],
      'o.t': [[0, 0], [0.62, 0], [0.8, 1]],
      'h.ry': [[0, 0], [0.3, s * 0.18], [0.75, s * 0.14], [1.05, 0], [1.6, -0.11, 's'], [2.05, 0.1, 's'], [2.5, 0]],
      'h.rx': [[0, 0], [0.3, -0.04], [0.75, -0.02], [1.15, 0.22, 'o'], [2.9, 0.2]],
      'h.rz': [[0, 0], [1.15, -s * 0.08], [2.9, -s * 0.1]],
      'c.sy': [[0, 1], [0.6, 1], [0.95, 1.05], [1.45, 0.92, 's'], [2.2, 0.95], [2.9, 0.94]],   // suspiro
      'c.rx': [[0, 0], [1.2, 0.08], [2.9, 0.07]],          // ombros caem para a frente
      'r.y': [[0, 0], [0.95, 0.02], [1.6, -0.06, 's'], [2.9, -0.05]],
      'e.rz': [[0, 0], [1.2, -0.03], [2.9, -0.03]],        // braços junto do corpo, mãos moles
      'd.rz': [[0, 0], [1.2, 0.03], [2.9, 0.03]],
      'e.rx': [[0, 0], [1.2, -0.12], [2.9, -0.1]],
      'd.rx': [[0, 0], [1.2, -0.12], [2.9, -0.1]],
      'e.w': [[0, 0], [1.2, -0.18], [2.9, -0.15]], 'd.w': [[0, 0], [1.2, 0.18], [2.9, 0.15]],
      'k.g': [[0, 0], [0.8, 0], [1.4, -0.7], [2.9, -0.6]],
    },
  }),

  // ainda triste, afunda devagar e se apaga
  saiTriste: s => ({
    dur: 1.1,
    trilhas: {
      'o.t': [[0, 1]], 'o.ly': [[0, -0.45]],
      'h.rx': [[0, 0.2], [0.6, 0.27]], 'h.rz': [[0, -s * 0.1]],
      'c.rx': [[0, 0.07]],
      'c.sy': [[0, 0.94], [0.35, 0.9], [1.0, 0.97]],
      'r.y': [[0, -0.05], [1.05, -0.24, 'i']],
      'r.s': [[0.25, 1], [1.05, 0.7, 'i']],
      'r.o': [[0.3, 1], [1.05, 0, 'i']],
      'e.rz': [[0, -0.03]], 'd.rz': [[0, 0.03]], 'e.rx': [[0, -0.1]], 'd.rx': [[0, -0.1]],
      'e.w': [[0, -0.15]], 'd.w': [[0, 0.15]],
      'k.g': [[0, -0.6], [1.0, -1]],
    },
  }),

  /* ---- humor ---- */
  // feliz, parado: um pulinho com os braços abrindo
  saltinho: s => ({
    dur: 0.9,
    trilhas: {
      'c.sy': [[0, 1], [0.12, 0.9], [0.3, 1.08, 'o'], [0.55, 1.0], [0.62, 0.93, 'o'], [0.85, 1]],
      'r.y': [[0, 0], [0.12, 0], [0.36, 0.08, 'o'], [0.6, 0, 'i']],
      'o.h': [[0, 1]],
      'e.rz': [[0, 0], [0.3, 0.35], [0.8, 0]],
      'd.rz': [[0, 0], [0.3, -0.35], [0.8, 0]],
      'e.w': [[0, 0], [0.12, -0.2], [0.34, 0.25], [0.8, 0]], 'd.w': [[0, 0], [0.12, 0.2], [0.34, -0.25], [0.8, 0]],
      'h.rz': [[0, 0], [0.3, s * 0.06], [0.85, 0]],
    },
  }),

  // radiante: pula girando com os braços abertos, numa chuva de brilhos dourados
  comemora: s => ({
    dur: 1.6,
    inicio: () => faiscar(22, 1.6),
    trilhas: {
      'c.sy': [[0, 1], [0.18, 0.86], [0.42, 1.12, 'o'], [0.95, 1.02], [1.08, 0.9, 'o'], [1.3, 1]],
      'r.y': [[0, 0], [0.18, 0], [0.55, 0.2, 'o'], [1.05, 0, 'i']],
      'c.gira': [[0, 0], [0.22, 0], [1.02, s * Math.PI * 2, 's']],
      'e.rz': [[0, 0], [0.2, -0.1], [0.5, 2.15], [0.95, 1.95], [1.4, 0]],
      'd.rz': [[0, 0], [0.2, 0.1], [0.5, -2.15], [0.95, -1.95], [1.4, 0]],
      'e.rx': [[0, 0], [0.5, -0.35], [0.95, -0.3], [1.4, 0]], 'd.rx': [[0, 0], [0.5, -0.35], [0.95, -0.3], [1.4, 0]],
      'e.ry': [[0, 0], [0.5, 0.9], [0.95, 0.9], [1.4, 0]], 'd.ry': [[0, 0], [0.5, -0.9], [0.95, -0.9], [1.4, 0]],
      'e.w': [[0, 0], [0.2, -0.3], [0.55, 0.35, 'o'], [0.95, 0.2], [1.4, 0]], 'd.w': [[0, 0], [0.2, 0.3], [0.55, -0.35, 'o'], [0.95, -0.2], [1.4, 0]],
      'o.h': [[0, 1]],
      'h.rx': [[0, 0], [0.2, 0.08], [0.55, -0.12], [1.05, 0.06], [1.4, 0]],
      'k.g': [[0, 0], [0.5, 1.6, 'o'], [1.5, 0]],
    },
  }),

  // triste, parado: enche o peito, solta o ar e a cabeça cai mais um pouco
  suspiro: () => ({
    dur: 2.2,
    trilhas: {
      'o.t': [[0, 1]],
      'c.sy': [[0, 1], [0.6, 1.05, 's'], [1.4, 0.92, 's'], [2.2, 0.97]],
      'h.rx': [[0, 0], [0.6, -0.05], [1.4, 0.12], [2.2, 0.05]],
      'r.y': [[0, 0], [0.6, 0.02], [1.4, -0.03], [2.2, 0]],
      'e.rz': [[0, 0], [0.6, 0.06], [1.4, -0.05], [2.2, 0]],
      'd.rz': [[0, 0], [0.6, -0.06], [1.4, 0.05], [2.2, 0]],
    },
  }),

  // chegada de quem ficou dias sem abrir: surge devagar, de baixo, de cabeça baixa
  aparicaoTriste: () => ({
    dur: 1.6,
    trilhas: {
      'r.o': [[0, 0], [0.7, 1]],
      'r.s': [[0, 0.6], [1.0, 1.0, 'o']],
      'r.y': [[0, -0.18], [1.2, 0, 'o']],
      'o.t': [[0, 1]],
      'h.rx': [[0, 0.25], [1.6, 0.18]],
      'c.sy': [[0, 0.95], [1.6, 0.96]],
    },
  }),

  // chamando, triste: levanta a cabeça, olha para a pessoa, acena baixo e devagar, suspira
  acenoTriste: s => {
    const a = braco(s);
    return {
      dur: 3.0,
      trilhas: {
        'o.t': [[0, 1]],
        'h.rx': [[0, 0.18], [0.5, 0.02, 's'], [2.0, 0.04], [2.6, 0.2]],
        'h.ry': [[0, 0], [0.5, s * 0.12], [2.2, s * 0.1], [2.8, 0]],
        'o.lx': [[0, 0], [0.4, s * 0.5], [2.2, s * 0.5], [2.6, 0]],
        'o.ly': [[0, -0.4], [0.5, 0.2], [2.2, 0.15], [2.7, -0.4]],
        // levanta só o antebraço na frente do peito e balança a mão mole, sem vontade
        [a + '.rz']: [[0, 0], [0.5, 0], [1.0, s * 0.3, 's'], [1.4, s * 0.22, 's'], [1.8, s * 0.3, 's'], [2.5, 0, 's']],
        [a + '.rx']: [[0, 0], [0.5, 0], [1.0, -1.1, 's'], [1.9, -1.02], [2.5, 0, 's']],
        [a + '.ry']: [[0, 0], [1.0, -s * 0.2], [1.9, -s * 0.2], [2.5, 0]],
        [a + '.w']: [[0, 0], [0.9, 0], [1.1, s * 0.5, 's'], [1.3, -s * 0.05, 's'], [1.5, s * 0.45, 's'],
                     [1.7, -s * 0.05, 's'], [1.9, s * 0.35, 's'], [2.3, -s * 0.12], [2.6, 0]],
        'c.sy': [[0, 0.96], [2.2, 0.96], [2.45, 1.03], [2.95, 0.93, 's']],
        'k.g': [[0, 0], [0.6, 0.2], [2.2, 0.1], [2.9, -0.2]],
      },
    };
  },

  // clicaram nele depois de dias: surpresa, alegria e um pulinho (depois põe os óculos)
  reencontro: () => ({
    dur: 1.25,
    inicio: () => faiscar(6, 1),
    trilhas: {
      'o.t': [[0, 1], [0.12, 0]],
      'o.h': [[0, 0], [0.35, 0], [0.5, 1]],
      'h.rx': [[0, 0.18], [0.16, -0.1, 'o'], [0.6, -0.04], [1.0, 0]],
      'c.sy': [[0, 0.95], [0.16, 1.08, 'o'], [0.4, 0.9], [0.62, 1.1, 'o'], [0.9, 0.97], [1.1, 1]],
      'r.y': [[0, 0], [0.4, 0], [0.7, 0.12, 'o'], [1.0, 0, 'i']],
      'e.rz': [[0, 0], [0.45, 0.2], [0.75, 0.9], [1.2, 0]],
      'd.rz': [[0, 0], [0.45, -0.2], [0.75, -0.9], [1.2, 0]],
      'k.g': [[0, -0.4], [0.2, 0.6], [0.75, 1.2, 'o'], [1.25, 0]],
    },
  }),

  // tchau: aceno rápido, estica e some encolhendo
  despedida: s => {
    const a = braco(s);
    return {
      dur: 1.35,
      trilhas: {
        [a + '.rz']: [[0, 0], [0.3, s * 2.4], [0.47, s * 2.15, 's'], [0.64, s * 2.5, 's'], [0.88, s * 2.35]],
        [a + '.ry']: [[0, 0], [0.3, s * 1.5]],
        [a + '.rx']: [[0, 0], [0.3, -0.4]],
        [a + '.w']: [[0, 0], [0.2, -s * 0.3], [0.4, s * 0.3, 's'], [0.56, -s * 0.3, 's'], [0.75, s * 0.2, 's']],
        'o.h': [[0, 0], [0.2, 1]],
        'h.rz': [[0, 0], [0.32, s * 0.12]],
        'c.sy': [[0.62, 1], [0.82, 0.9], [0.98, 1.14, 'o']],
        'r.y': [[0.82, 0], [1.02, 0.1, 'o']],
        'r.s': [[0.88, 1], [1.32, 0.02, 'i']],
        'r.o': [[1.04, 1], [1.32, 0, 'i']],
        'k.g': [[0.76, 0], [0.98, 1.4]],
      },
    };
  },
};

/* ------------------------------------------------------------ física
   Dinâmica de segunda ordem (frequência f, amortecimento z, resposta r): a parte
   persegue a pose com atraso, inércia e um leve passar do ponto. */
class Dinamica {
  constructor(f, z, r, x0 = 0) {
    this.k1 = z / (Math.PI * f);
    this.k2 = 1 / ((2 * Math.PI * f) ** 2);
    this.k3 = (r * z) / (2 * Math.PI * f);
    this.zerar(x0);
  }
  zerar(x) { this.xp = x; this.y = x; this.yd = 0; }
  passo(x, T) {
    if (T <= 0) return this.y;
    const xd = (x - this.xp) / T;
    this.xp = x;
    const n = Math.ceil(T / (1 / 240)), h = T / n;
    const k2 = Math.max(this.k2, (h * h) / 2 + (h * this.k1) / 2, h * this.k1);
    for (let i = 0; i < n; i++) {
      this.y += h * this.yd;
      this.yd += (h * (x + this.k3 * xd - this.y - this.k1 * this.yd)) / k2;
    }
    return this.y;
  }
}
// [frequência, amortecimento, resposta] por canal. Cabeça mais lenta que o corpo
// (chega depois); braços rápidos com leve passar do ponto; corpo elástico ao amassar.
const PARAM = {
  'r.s': [2.6, 0.42, 0.4],
  'c.sy': [3.0, 0.28, 0], 'c.rx': [1.9, 0.55, 0.3], 'c.ry': [1.6, 0.6, 0.3], 'c.rz': [1.9, 0.5, 0.3],
  'h.rx': [1.55, 0.42, 0], 'h.ry': [1.45, 0.5, 0], 'h.rz': [1.5, 0.42, 0],
  'e.rx': [2.3, 0.52, 0.7], 'e.ry': [2.6, 0.6, 0.5], 'e.rz': [2.3, 0.5, 0.7], 'e.sy': [2.6, 0.38, 0.4],
  'd.rx': [2.3, 0.52, 0.7], 'd.ry': [2.6, 0.6, 0.5], 'd.rz': [2.3, 0.5, 0.7], 'd.sy': [2.6, 0.38, 0.4],
  'e.w': [3.4, 0.38, 0.2], 'd.w': [3.4, 0.38, 0.2],
  'g.a': [3.4, 0.45, 0], 'g.y': [4.0, 0.35, 0],   // g.v sem mola: passar do ponto enfiaria os óculos no rosto
  'o.lx': [6.5, 0.85, 0], 'o.ly': [6.5, 0.85, 0], 'o.h': [5.5, 0.7, 0], 'o.t': [5.5, 0.7, 0],
};
const DIN = {};
for (const ch in PARAM) DIN[ch] = new Dinamica(...PARAM[ch], NEUTRO[ch]);
const zerarFisica = (p) => { for (const ch in DIN) DIN[ch].zerar(p[ch]); };

/* ------------------------------------------------------------ estado */
let N = {};             // nós do modelo
let gravata = null;     // pivô da gravata
let brilhos = [];
let pronto = false;

// luz atrás dele, branca: miolo claro e um halo largo por cima
const haloMiolo = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 3.0), new THREE.MeshBasicMaterial({
  map: texturaRadial([[0, 'rgba(255,255,255,1)'], [0.22, 'rgba(246,249,251,.78)'], [0.48, 'rgba(232,238,244,.32)'],
                      [0.72, 'rgba(225,232,240,.1)'], [1, 'rgba(225,232,240,0)']]),
  transparent: true, depthWrite: false, toneMapped: false }));
const haloLargo = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 3.3), new THREE.MeshBasicMaterial({
  map: texturaRadial([[0, 'rgba(255,255,255,.45)'], [0.45, 'rgba(236,242,248,.18)'], [0.8, 'rgba(236,242,248,.04)'], [1, 'rgba(236,242,248,0)']]),
  transparent: true, depthWrite: false, toneMapped: false, blending: THREE.AdditiveBlending }));
haloMiolo.renderOrder = -2;
haloLargo.renderOrder = -1;

/* ------------------------------------------------------------ humor
   Vem do app: sobe com dias seguidos de Entendi e cai com dias sem abrir o termo.
   Muda o flutuar, a cabeça, os olhos, a luz, os brilhos e as animações. */
const HUMOR = {
  radiante:   { n: 2,  flut: 1.45, ritmo: 1.3,  feliz: 0.9, triste: 0, cabeca: -0.03,  luz: 1.15, ouro: 1,    faiscas: 4.5, alto: 0.03, capacete: 1, chuva: 0 },
  feliz:      { n: 1,  flut: 1.2,  ritmo: 1.12, feliz: 0,   triste: 0, cabeca: -0.015, luz: 1.05, ouro: 0.35, faiscas: 1.4, alto: 0.015, capacete: 0, chuva: 0 },
  normal:     { n: 0,  flut: 1,    ritmo: 1,    feliz: 0,   triste: 0, cabeca: 0,      luz: 1,    ouro: 0,    faiscas: 0,   alto: 0, capacete: 0, chuva: 0 },
  tristinho:  { n: -1, flut: 0.75, ritmo: 0.85, feliz: 0,   triste: 0, cabeca: 0.07,   luz: 0.85, ouro: 0,    faiscas: 0,   alto: -0.02, capacete: 0, chuva: 0 },
  triste:     { n: -2, flut: 0.5,  ritmo: 0.7,  feliz: 0,   triste: 1, cabeca: 0.15,   luz: 0.65, ouro: 0,    faiscas: 0,   alto: -0.05, capacete: 0, chuva: 0.55 },
  abandonado: { n: -3, flut: 0.3,  ritmo: 0.55, feliz: 0,   triste: 1, cabeca: 0.22,   luz: 0.45, ouro: 0,    faiscas: 0,   alto: -0.08, capacete: 0, chuva: 1 },
};
let humor = 'normal', nivelAntes = 0;
// radiante: capacete dourado e óculos escuros, que descem do alto e encaixam com um quique
// (e sobem de volta quando ele põe os óculos de leitura)
const OURO = new THREE.Color('#F4C152');
let casco = null, cascoBase = null, escuros = [], reluz = null, reluzT = -1;
const escDin = new Dinamica(2.4, 0.36, 0, 0);
let escNoRosto = false;
const HS = { ...HUMOR.normal };   // valores suavizados: o humor muda devagar
const nivel = () => HUMOR[humor].n;

let clip = null, tClip = 0, depois = null, poseDe = null, tMistura = 1, zerar = true;
const MISTURA = 0.35;
let ultimaPose = { ...NEUTRO };
let visivel = true;     // false depois de sumir ou da despedida: não desenha nada
let chamada = null, chamadas = 0;
let abrirDepois = false;
let ladoOculos = 1;     // de que lado a mão traz os óculos
let relogio = 0;        // tempo da animação, em segundos

const TAU = Math.PI * 2;
function tocar(nome, s = 1, proximo = null, corte = false) {
  poseDe = { ...ultimaPose };
  poseDe['c.gira'] = 0;   // um giro inteiro termina de frente: começa do zero de novo
  tMistura = corte || !visivel ? 1 : 0;
  if (corte || !visivel) { zerar = true; escDin.zerar(0); }
  clip = CLIPS[nome](s);
  clip.nome = nome;
  if (clip.inicio) clip.inicio();
  tClip = 0;
  depois = proximo;
  visivel = true;
  pedirQuadro();
}
const parado = () => tocar('aguardando');

function pararChamada() { clearInterval(chamada); chamada = null; }
function chamar() {
  pararChamada();
  chamadas = 0;
  chamada = setInterval(() => {
    if (clip && clip.nome !== 'aguardando') return;
    chamadas++;
    const s = ladoCentro(), n = nivel();
    if (n < 0) tocar('acenoTriste', s, parado);
    else if (n === 2 && chamadas % 3 === 0) tocar('comemora', s, parado);
    else tocar(chamadas % 2 ? 'atencaoPulo' : 'atencaoCurioso', s, parado);
  }, 8000);
}
// o lado da tela que fica "para dentro"
function ladoCentro() {
  const x = (window.screenX || 0) + innerWidth / 2;
  return x > screen.availWidth / 2 ? -1 : 1;
}

/* ------------------------------------------------------------ vida */
let cursor = { x: 0, y: 0, t: -1e9 };
const ruido = (t, s) => Math.sin(t * 0.63 + s) * 0.5 + Math.sin(t * 1.13 + s * 2.3) * 0.3 + Math.sin(t * 1.87 + s * 4.1) * 0.2;
let respFase = 0, flutFase = 0;

// momentos do humor: sorrisos soltos (feliz) ou olhares tristes (tristinho)
let proxMomento = 4, momento = -1, durMomento = 1.6;
function momentoHumor(t) {
  const n = nivel();
  if (n !== 1 && n !== -1) { momento = -1; return { h: 0, t: 0 }; }
  if (momento < 0 && t >= proxMomento) { momento = t; durMomento = 1.4 + Math.random() * 1.2; }
  if (momento < 0) return { h: 0, t: 0 };
  const u = (t - momento) / durMomento;
  if (u >= 1) { momento = -1; proxMomento = t + 3.5 + Math.random() * 4; return { h: 0, t: 0 }; }
  const e = Math.min(1, u * 6, (1 - u) * 6);
  return n > 0 ? { h: e, t: 0 } : { h: 0, t: e };
}
// gestos soltos quando está parado e ninguém está sendo chamado
let proxGesto = 9;

// olhar ao redor quando ninguém mexe no mouse
let alvoOlhar = { yaw: 0, pitch: 0 }, proxOlhar = 2;
function olharAoRedor(t) {
  if (t < proxOlhar) return;
  const volta = Math.random() < 0.3;
  alvoOlhar = volta ? { yaw: 0, pitch: 0 } : { yaw: (Math.random() * 2 - 1) * 0.3, pitch: -0.05 + Math.random() * 0.13 };
  proxOlhar = t + 2.2 + Math.random() * 4;
  if (Math.random() < 0.45) piscarAgora(t + 0.04);   // quem vira a cabeça costuma piscar
}

// piscadas
let proxPiscada = 2.5, piscando = -1;
const piscarAgora = (t) => { if (piscando < 0) proxPiscada = Math.min(proxPiscada, t); };
function piscada(t) {
  if (piscando < 0 && t >= proxPiscada) piscando = t;
  if (piscando < 0) return 0;
  const u = (t - piscando) / 0.16;
  if (u >= 1) {
    piscando = -1;
    proxPiscada = t + (Math.random() < 0.18 ? 0.16 : 2.4 + Math.random() * 4);
    return 0;
  }
  return u < 0.4 ? E.o(u / 0.4) : 1 - E.s((u - 0.4) / 0.6); // fecha rápido, abre devagar
}

let calma = 1;          // 1 parado, menor durante os gestos
const gravataDin = { x: new Dinamica(1.4, 0.16, 0), z: new Dinamica(1.4, 0.16, 0) };
const posNo = new THREE.Vector3(), posNoAnt = new THREE.Vector3(), velNo = new THREE.Vector3(), velNoAnt = new THREE.Vector3();

/* ------------------------------------------------------------ um quadro */
function atualizar(dt) {
  relogio += dt;
  const t = relogio;
  const r = REDUZ ? 0 : 1;

  // 1) animação atual, misturada com a pose de onde saiu
  tClip += dt;
  if (clip && !clip.loop && tClip >= clip.dur) {
    const fim = clip.nome, prox = depois;
    if (fim === 'despedida' || fim === 'sumir' || fim === 'saiTriste') {
      visivel = false; clip = null; canvas.style.opacity = 0;
      for (const f of faiscas) { f.vida = f.dur; f.sp.visible = false; }
      if (fim !== 'sumir') { OCULOS = false; G && G.fim && G.fim(); }   // o app esconde a janela
      if (fim === 'sumir' && abrirDepois) { abrirDepois = false; G && G.abrir && G.abrir(); }
      return false;
    }
    if (prox) prox(); else parado();
  }
  if (clip.nome === 'aguardando' && !chamada && t > proxGesto) {
    proxGesto = t + 8 + Math.random() * 6;
    const n = nivel(), s = ladoCentro();
    if (n >= 1) tocar(n === 2 && Math.random() < 0.35 ? 'comemora' : 'saltinho', s, parado);
    else if (n <= -2 || (n === -1 && Math.random() < 0.5)) tocar('suspiro', s, parado);
  }
  const p = amostra(clip, clip.loop ? tClip % clip.dur : tClip);
  tMistura = Math.min(1, tMistura + dt / MISTURA);
  if (tMistura < 1 && poseDe) {
    const w = E.io(tMistura);
    for (const k in p) p[k] = poseDe[k] + (p[k] - poseDe[k]) * w;
  }
  ultimaPose = { ...p };

  // 2) vida, no jeito do humor
  for (const k in HS) HS[k] += (HUMOR[humor][k] - HS[k]) * Math.min(1, dt * 0.8);
  calma += ((clip.nome === 'aguardando' ? 1 : 0.35) - calma) * Math.min(1, dt * 2.5);
  respFase += (dt * TAU / 3.6) * HS.ritmo;
  flutFase += (dt * TAU / 3.2) * HS.ritmo;
  const v = calma * r, b = Math.sin(respFase) * r;
  p['c.sy'] *= 1 + 0.016 * b;
  p['c.rz'] += 0.016 * ruido(t * 0.8, 3) * v;
  p['c.ry'] += 0.05 * ruido(t * 0.6, 4) * v;
  p['h.rx'] += (0.03 * ruido(t, 1) - 0.014 * b) * v;
  p['h.rz'] += 0.035 * ruido(t * 0.9, 2) * v;
  p['e.rz'] += (0.035 + 0.025 * ruido(t, 5) + 0.02 * b) * v;
  p['d.rz'] -= (0.035 + 0.025 * ruido(t, 6) + 0.02 * b) * v;
  p['e.rx'] += 0.05 * ruido(t * 0.85, 7) * v;
  p['d.rx'] += 0.05 * ruido(t * 0.85, 8) * v;
  // flutua sempre (também nos gestos): mais alto e solto feliz, baixo e lento triste;
  // os braços abrem e fecham um pouco atrasados
  const fase = flutFase;
  p['r.y'] += (0.03 * HS.flut * Math.sin(fase) + 0.008 * ruido(t * 0.7, 9) + HS.alto) * r;
  p['c.rz'] += 0.01 * Math.cos(fase * 0.5) * r;
  p['e.rz'] += 0.022 * Math.sin(fase - 1.1) * r;
  p['d.rz'] -= 0.022 * Math.sin(fase - 1.1) * r;
  // expressão de base do humor (só quando a animação não manda nos olhos)
  if (!('o.h' in clip.trilhas) && !('o.t' in clip.trilhas)) {
    const m = momentoHumor(t);
    p['o.h'] = Math.max(p['o.h'], HS.feliz, m.h);
    p['o.t'] = Math.max(p['o.t'], HS.triste, m.t);
  }
  // tristeza: cabeça baixa, ombros caídos, braços junto do corpo (feliz: queixo para cima)
  p['h.rx'] += HS.cabeca * (0.4 + 0.6 * calma);
  p['c.rx'] += HS.cabeca * 0.35 * calma;
  p['e.rz'] -= Math.max(0, HS.cabeca) * 0.12 * calma;
  p['d.rz'] += Math.max(0, HS.cabeca) * 0.12 * calma;
  p['e.rx'] -= Math.max(0, HS.cabeca) * 0.3 * calma;   // braços pendem um pouco para a frente
  p['d.rx'] -= Math.max(0, HS.cabeca) * 0.3 * calma;
  p['e.w'] += (0.05 * ruido(t * 0.7, 11) - 0.03 * b - Math.max(0, HS.cabeca) * 0.5) * v;
  p['d.w'] -= (0.05 * ruido(t * 0.7, 12) - 0.03 * b - Math.max(0, HS.cabeca) * 0.5) * v;

  // olhar: o cursor manda; sem cursor, olha ao redor. Os olhos vão na frente (mola
  // rápida) e a cabeça vai atrás (mola lenta).
  const recente = performance.now() - cursor.t < 4000;
  let yaw, pitch;
  if (recente) {
    yaw = clamp(cursor.x / 700, -1, 1) * 0.38;
    pitch = clamp(cursor.y / 600, -1, 1) * 0.16;
  } else {
    olharAoRedor(t);
    yaw = alvoOlhar.yaw; pitch = alvoOlhar.pitch;
  }
  const alcance = 0.25 + 0.75 * calma;
  p['h.ry'] += yaw * alcance;
  p['h.rx'] += pitch * alcance;
  p['o.lx'] += yaw * 2.4 * alcance;
  p['o.ly'] -= pitch * 2.0 * alcance;
  p['o.b'] = Math.max(p['o.b'], piscada(t));

  // 3) física
  let comecou = false;
  if (zerar) { zerarFisica(p); zerar = false; comecou = true; }
  for (const ch in DIN) p[ch] = DIN[ch].passo(p[ch], dt);

  // 4) aplica nos nós
  const raiz = N.Mascote, corpo = N.Corpo, cab = N.Cabeca;
  raiz.position.y = p['r.y'];
  raiz.scale.setScalar(Math.max(0.001, p['r.s']));
  canvas.style.opacity = clamp(p['r.o'], 0, 1);
  const sy = Math.max(0.5, p['c.sy']), sx = 1 / Math.sqrt(sy);   // amassa sem perder volume
  corpo.scale.set(sx, sy, sx);
  corpo.rotation.set(p['c.rx'], p['c.ry'] + p['c.gira'], p['c.rz']);
  cab.rotation.set(p['h.rx'], p['h.ry'], p['h.rz']);
  N.Ombro_E.scale.set(1, p['e.sy'], 1);
  N.Ombro_D.scale.set(1, p['d.sy'], 1);
  moverBracos(p, dt, b, comecou);

  // olhos: a piscada amassa e alarga; feliz e neutro trocam como numa piscada
  const fecha = clamp(p['o.b'], 0, 1), aberto = 1 - fecha;
  const h = clamp(p['o.h'], 0, 1), tr = clamp(p['o.t'], 0, 1);
  // troca de expressão passa por um olho fechado, como numa piscada
  const neutro = aberto * (1 - smoothstep(Math.max(h, tr), 0, 0.5));
  const feliz = aberto * smoothstep(h, 0.5, 1) * (1 - smoothstep(tr, 0, 0.5));
  const triste = aberto * smoothstep(tr, 0.5, 1) * (1 - smoothstep(h, 0, 0.5));
  const lx = clamp(p['o.lx'], -1.2, 1.2) * 0.045, ly = clamp(p['o.ly'], -1.2, 1.2) * 0.03;
  for (const [o, val] of [[N.Olhos_Neutro, neutro], [N.Olhos_Feliz, feliz], [N.Olhos_Triste, triste]]) {
    o.scale.set(1 + 0.18 * (1 - val) * (val > 0.02 ? 1 : 0), Math.max(0.04, val), 1);
    o.visible = val > 0.02;
    o.position.x = o.userData.x0 + lx;
    o.position.y = o.userData.y0 + ly;
  }
  // luz atrás: mais forte e levemente dourada quando ele está feliz, fraca quando triste
  const pulso = (1 + 0.07 * b + 0.3 * p['k.g']) * HS.luz;
  haloMiolo.material.opacity = clamp(0.92 * pulso, 0, 1);
  haloLargo.material.opacity = clamp(0.7 * pulso, 0, 1.4);
  haloMiolo.material.color.setRGB(1, 1 - 0.06 * HS.ouro, 1 - 0.22 * HS.ouro);
  haloLargo.material.color.setRGB(1, 1 - 0.1 * HS.ouro, 1 - 0.4 * HS.ouro);
  haloMiolo.scale.setScalar(1 + 0.03 * b + 0.06 * p['k.g']);
  haloLargo.scale.setScalar(1 + 0.04 * b + 0.1 * p['k.g']);
  for (const bri of brilhos) {
    bri.position.x = bri.userData.x0 + lx;
    bri.position.y = bri.userData.y0 + ly;
    bri.material.opacity = Math.max(0, 0.34 + 0.25 * p['k.g']) * Math.min(1.2, HS.luz) * Math.max(neutro, feliz, triste);
  }
  atualizarFaiscas(dt, HS.faiscas * calma * r);
  atualizarLagrima(t, dt, triste);
  const esc = atualizarEscuros(dt, r);
  atualizarTempestade(t, dt, r);
  for (const bri of brilhos) bri.material.opacity *= 1 - 0.85 * clamp(esc, 0, 1);
  if (casco) {
    const cq = HS.capacete;
    casco.color.copy(cascoBase.cor).lerp(OURO, cq);
    casco.metalness = cascoBase.metal + (1 - cascoBase.metal) * cq;
    casco.roughness = cascoBase.rug + (0.22 - cascoBase.rug) * cq;
    casco.envMapIntensity = 1 + 0.1 * cq;
    const env = cq > 0.5 ? ENV_OURO : null;   // a troca é instantânea no app (só recompila uma vez)
    if (casco.envMap !== env) { casco.envMap = env; casco.needsUpdate = true; }
  }

  // gravata: pêndulo empurrado pela aceleração do nó
  raiz.updateMatrixWorld(true);
  colocarOculos(p);
  gravata.getWorldPosition(posNo);
  if (comecou) { posNoAnt.copy(posNo); velNoAnt.set(0, 0, 0); }
  velNo.subVectors(posNo, posNoAnt).divideScalar(dt);
  const ax = (velNo.x - velNoAnt.x) / dt, az = (velNo.z - velNoAnt.z) / dt;
  velNoAnt.copy(velNo);
  posNoAnt.copy(posNo);
  const k = 0.03 * r;
  gravata.rotation.z = clamp(gravataDin.z.passo(clamp(ax * k, -0.5, 0.5), dt) - p['c.rz'] * 0.6, -0.45, 0.45);
  gravata.rotation.x = clamp(gravataDin.x.passo(clamp(-az * k, -0.4, 0.4), dt), -0.3, 0.3);
  return true;
}

/* ------------------------------------------------------------ clavícula, ombro, cotovelo e pulso
   As animações dizem só para onde o braço vai (rz sobe para o lado, rx vai para a frente).
   Aqui esse ângulo é repartido como num corpo de verdade:
     clavícula  o ombro inteiro sobe e avança, e o paletó estica junto (ossos no Paleto);
     ombro      gira o que falta;
     cotovelo   dobra um pouco e fica com a maior parte do vaivém do aceno;
     pulso      a mão chega atrasada: fica para trás quando o braço sobe, passa e volta.
   Antes o tronco era rígido e o braço girava reto, como um ponteiro. */
const bracos = {}, rzAntes = { e: 0, d: 0 }, arrasto = { e: 0, d: 0 };
const ALTO_E = new THREE.Euler(), qGiro = new THREE.Quaternion(), qDobra = new THREE.Quaternion(), EIXO_Y = new THREE.Vector3(0, 1, 0);
function moverBracos(p, dt, b, comecou) {
  if (!bracos.e) return;
  const sobe = {}, frente = {};
  for (const [l, s] of [['e', 1], ['d', -1]]) {
    const B = bracos[l], rz = p[l + '.rz'];
    if (comecou) { B.lento = rz; rzAntes[l] = rz; arrasto[l] = 0; }
    B.lento += (rz - B.lento) * Math.min(1, dt * 4.5);
    sobe[l] = clamp((s * rz - 0.05) / 2.2, 0, 1.1);
    frente[l] = clamp(-p[l + '.rx'] / 1.5, -0.2, 1.1);
  }
  for (const [l, s] of [['e', 1], ['d', -1]]) {
    const B = bracos[l], o = l === 'e' ? 'd' : 'e', rz = p[l + '.rz'], rx = p[l + '.rx'], ry = p[l + '.ry'];
    const vel = dt > 0 ? (rz - rzAntes[l]) / dt : 0;
    rzAntes[l] = rz;
    arrasto[l] += (clamp(-vel * 0.1, -0.45, 0.45) - arrasto[l]) * Math.min(1, dt * 9);
    const k = sobe[l], vaivem = (rz - B.lento) * smoothstep(s * B.lento, 0.9, 1.9);
    // clavícula: sobe com o braço, o outro lado cede um pouco, e respira
    const cz = s * (CLAV_SOBE * k * (1.25 - 0.25 * k) - 0.035 * sobe[o] + 0.014 * b) - vaivem * 0.1;
    const cy = -s * 0.2 * frente[l];
    B.clav.rotation.set(0, cy, cz);
    // cotovelo: dobra ao levantar e leva o vaivém
    const dz = s * COT_DOBRA * smoothstep(k, 0.25, 1) + vaivem * 0.7 + arrasto[l] * 0.35 * k;
    const dx = rx * 0.3;
    B.ombro.rotation.set(rx - dx * 0.8, ry - cy * 0.5, rz - cz - dz * 0.85);
    // o braço gira em torno do próprio eixo (ry); a dobra fica no plano do corpo
    qGiro.setFromAxisAngle(EIXO_Y, ry);
    qDobra.setFromEuler(ALTO_E.set(dx, 0, dz));
    B.cot.quaternion.copy(qGiro).invert().multiply(qDobra).multiply(qGiro);
    // deltoide: a parte do paletó em volta da junta acompanha um terço do giro
    B.delt.rotation.set((rx - dx) * 0.4, 0, (rz - cz - dz) * 0.3);
    B.pulso.rotation.z = clamp(p[l + '.w'] + arrasto[l] - s * 0.05, -0.8, 0.8);
    B.pulso.rotation.x = -0.06 - 0.1 * smoothstep(k, 0, 1);
  }
}
const CLAV_SOBE = 0.24, COT_DOBRA = 0.3;

// troca a malha por uma com ossos. pesos(x, y, z, w) preenche w com o peso de cada osso
function comOssos(malha, ossos, pesos) {
  const g = malha.geometry, pos = g.attributes.position, n = pos.count;
  const idx = new Uint16Array(n * 4), pes = new Float32Array(n * 4), w = new Array(ossos.length);
  for (let i = 0; i < n; i++) {
    w.fill(0); pesos(pos.getX(i), pos.getY(i), pos.getZ(i), w);
    const ordem = w.map((v, k) => [v, k]).sort((a, c) => c[0] - a[0]).slice(0, 4);
    const soma = ordem.reduce((a, c) => a + c[0], 0) || 1;
    ordem.forEach(([v, k], q) => { idx[i * 4 + q] = k; pes[i * 4 + q] = v / soma; });
  }
  g.setAttribute('skinIndex', new THREE.BufferAttribute(idx, 4));
  g.setAttribute('skinWeight', new THREE.BufferAttribute(pes, 4));
  const sk = new THREE.SkinnedMesh(g, malha.material);
  sk.name = malha.name; sk.frustumCulled = false; sk.renderOrder = malha.renderOrder;
  sk.position.copy(malha.position); sk.quaternion.copy(malha.quaternion); sk.scale.copy(malha.scale);
  malha.parent.add(sk); malha.parent.remove(malha);
  sk.updateMatrixWorld(true);
  sk.bind(new THREE.Skeleton(ossos), sk.matrixWorld);
  N[malha.name] = sk;
  return sk;
}
const faixa = (v, a, b) => smoothstep(v, Math.min(a, b), Math.max(a, b));
function montarBracos() {
  const base = new THREE.Group(); N.Corpo.add(base);
  for (const [l, lado, s] of [['e', 'E', 1], ['d', 'D', -1]]) {
    const ombro = N['Ombro_' + lado], mao = N['Mao_' + lado], punho = N['Punho_' + lado], manga = N['Manga_' + lado];
    const bb = mao.geometry.boundingBox.clone().applyMatrix4(mao.matrix), c = bb.getCenter(new THREE.Vector3());   // no espaço do ombro
    const clav = new THREE.Group(); clav.position.set(s * 0.1, 0.6, -0.02); N.Corpo.add(clav);
    clav.updateMatrixWorld(true); clav.attach(ombro);
    const delt = new THREE.Group(); delt.position.copy(ombro.position); clav.add(delt);
    const eixo = new THREE.Vector3(s * 0.085, -0.245, 0.01).normalize();   // p0 → p1 do modelar.py
    const cot = new THREE.Group(); cot.position.copy(eixo).multiplyScalar(0.12); ombro.add(cot);
    const pulso = new THREE.Group(); pulso.position.set(c.x, bb.max.y - 0.02, c.z); ombro.add(pulso);
    ombro.updateMatrixWorld(true);
    pulso.attach(mao); cot.attach(pulso); cot.attach(punho);
    const m0 = manga.matrix.clone(), v = new THREE.Vector3();
    comOssos(manga, [ombro, cot], (x, y, z, w) => {
      const t = v.set(x, y, z).applyMatrix4(m0).dot(eixo);
      w[1] = faixa(t, 0.045, 0.2); w[0] = 1 - w[1];
    });
    bracos[l] = { clav, ombro, delt, cot, pulso, lento: 0 };
  }
  N.Corpo.updateMatrixWorld(true);
  comOssos(N.Paleto, [base, bracos.e.clav, bracos.d.clav, bracos.e.delt, bracos.d.delt], (x, y, z, w) => {
    const e = x >= 0, ax = Math.abs(x);
    // a clavícula leva o ombro inteiro e puxa o tecido do peito e do flanco, cada vez menos
    const cl = faixa(ax, 0.13, 0.3) * faixa(y, 0.36, 0.6);
    // em volta da junta, do lado de fora e embaixo (a axila), o tecido vai com o braço
    const dx = ax - 0.335, dy = y - 0.615, d = Math.hypot(dx, dy, z);
    const de = (1 - faixa(d, 0.09, 0.26)) * faixa(dx - dy * 0.55, -0.06, 0.1) * 0.75;
    w[e ? 3 : 4] = de; w[e ? 1 : 2] = cl * (1 - de); w[0] = Math.max(0, 1 - de - cl * (1 - de));
  });
}

/* ------------------------------------------------------------ brilhos e lágrima */
function texturaFaisca() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.16, 'rgba(255,255,255,.8)');
  g.addColorStop(0.42, 'rgba(255,255,255,.1)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  for (const [w, h] of [[31, 2.4], [2.4, 31]]) {   // estrela de quatro pontas
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 31);
    r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = r; x.beginPath(); x.ellipse(32, 32, w, h, 0, 0, TAU); x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function texturaLagrima() {
  const c = document.createElement('canvas');
  c.width = 48; c.height = 72;
  const x = c.getContext('2d');
  x.beginPath();
  x.moveTo(24, 3);
  x.bezierCurveTo(30, 22, 42, 36, 42, 48);
  x.arc(24, 48, 18, 0, Math.PI);
  x.bezierCurveTo(6, 36, 18, 22, 24, 3);
  const g = x.createLinearGradient(0, 0, 0, 72);
  g.addColorStop(0, 'rgba(225,242,255,.92)'); g.addColorStop(1, 'rgba(150,205,255,.98)');
  x.fillStyle = g; x.fill();
  x.fillStyle = 'rgba(255,255,255,.95)';
  x.beginPath(); x.ellipse(17, 46, 4, 7, -0.3, 0, TAU); x.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
const faiscas = [];
let acumFaisca = 0;
function soltaFaisca(forca = 1) {
  const f = faiscas.find(q => q.vida >= q.dur);
  if (!f || !N.Mascote) return;
  const esc = N.Mascote.scale.x, cy = N.Mascote.position.y + 0.92 * esc;
  const a = Math.random() * TAU;
  const rx = (0.5 + Math.random() * 0.22) * esc, ry = (0.68 + Math.random() * 0.2) * esc;
  f.p.set(Math.cos(a) * rx, cy + Math.sin(a) * ry, -0.1 + Math.random() * 0.5);
  const vel = (0.18 + Math.random() * 0.22) * forca;
  f.v.set(Math.cos(a) * vel, Math.sin(a) * vel * 0.6 + 0.22, 0);
  f.vida = 0; f.dur = 0.9 + Math.random() * 0.8;
  f.tam = (0.075 + Math.random() * 0.085) * (forca > 1 ? 1.25 : 1);   // na janela real o boneco é pequeno
  f.giro = (Math.random() - 0.5) * 3; f.fase = Math.random() * TAU;
  f.sp.visible = true;
}
const faiscar = (n, forca = 1) => { for (let i = 0; i < n; i++) soltaFaisca(forca); };
function atualizarFaiscas(dt, taxa) {
  acumFaisca += taxa * dt;
  while (acumFaisca >= 1) { acumFaisca -= 1; soltaFaisca(); }
  const ouro = Math.max(HS.ouro, 0.5);
  for (const f of faiscas) {
    if (f.vida >= f.dur) { f.sp.visible = false; continue; }
    f.vida += dt;
    const u = Math.min(1, f.vida / f.dur);
    f.v.y -= 0.05 * dt;
    f.v.multiplyScalar(1 - 0.8 * dt);
    f.p.addScaledVector(f.v, dt);
    f.sp.position.copy(f.p);
    const env = u < 0.22 ? E.o(u / 0.22) : 1 - E.i((u - 0.22) / 0.78);   // acende rápido, apaga devagar
    const pisca = 0.72 + 0.28 * Math.sin(relogio * 18 + f.fase);
    const sz = f.tam * env * pisca;
    f.sp.scale.set(sz, sz, 1);
    f.sp.material.rotation += f.giro * dt;
    f.sp.material.opacity = env;
    f.sp.material.color.setRGB(1, 0.9 - 0.12 * ouro, 0.62 - 0.36 * ouro);
  }
}
// óculos escuros: 0 = guardados no alto, 1 = no rosto. A dinâmica passa do ponto: eles
// descem, afundam um pouco e assentam; ao encaixar, um reflexo corre na lente.
// tempestade (triste e abandonado): uma nuvenzinha escura em cima da cabeça, chuva caindo
// pela frente e por trás dele e, no abandonado, um relâmpago de vez em quando
let nuvem = null, gotas = [], relampago = 0, proxRelampago = 6;
function texturaNuvem() {
  // silhueta de nuvem (bolos que se fundem, base reta), desfocada, mais escura embaixo
  const c = document.createElement('canvas'); c.width = 256; c.height = 128;
  const x = c.getContext('2d');
  const forma = document.createElement('canvas'); forma.width = 256; forma.height = 128;
  const f = forma.getContext('2d');
  f.fillStyle = '#fff';
  for (const [cx, cy, r] of [[58, 84, 26], [88, 66, 34], [126, 54, 40], [164, 64, 34], [196, 80, 25], [110, 86, 30], [150, 88, 28]]) {
    f.beginPath(); f.arc(cx, cy, r, 0, TAU); f.fill();
  }
  f.fillRect(42, 84, 172, 22);
  x.filter = 'blur(4px)'; x.drawImage(forma, 0, 0); x.filter = 'none';
  x.globalCompositeOperation = 'source-in';
  const g = x.createLinearGradient(0, 16, 0, 110);
  g.addColorStop(0, 'rgb(176,186,198)'); g.addColorStop(0.5, 'rgb(118,128,142)'); g.addColorStop(1, 'rgb(62,70,82)');
  x.fillStyle = g; x.fillRect(0, 0, 256, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function texturaGota() {
  const c = document.createElement('canvas'); c.width = 8; c.height = 64;
  const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(190,214,236,0)'); g.addColorStop(1, 'rgba(205,226,245,.95)');
  x.fillStyle = g; x.fillRect(3, 0, 2, 64);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
function montarTempestade() {
  nuvem = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaNuvem(), transparent: true, depthWrite: false, toneMapped: false }));
  nuvem.scale.set(1.15, 0.58, 1); nuvem.renderOrder = 3; nuvem.visible = false;
  scene.add(nuvem);
  const tg = texturaGota();
  for (let i = 0; i < 46; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tg, transparent: true, depthWrite: false, toneMapped: false }));
    sp.visible = false; sp.renderOrder = 3; scene.add(sp);
    gotas.push({ sp, y: Math.random(), x: 0, z: 0, vel: 0 });
  }
}
function atualizarTempestade(t, dt, r) {
  if (!nuvem) return;
  const k = smoothstep(HS.chuva, 0.05, 0.6) * (visivel ? 1 : 0);
  nuvem.visible = gotas[0].sp.visible = k > 0.01;
  const base = N.Mascote.position.y, esc = N.Mascote.scale.x;
  const topo = base + 2.05 * esc, deriva = 0.06 * Math.sin(t * 0.35) * r;
  // relâmpago: só no abandonado, um clarão duplo rápido
  if (HS.chuva > 0.85 && k > 0.5 && t > proxRelampago) { relampago = 0.35; proxRelampago = t + 7 + Math.random() * 6; }
  relampago = Math.max(0, relampago - dt);
  const clarao = relampago > 0 ? (Math.sin((0.35 - relampago) / 0.35 * Math.PI * 3) > 0 ? 1 : 0.25) * (relampago / 0.35) : 0;
  nuvem.position.set(deriva, topo + 0.012 * Math.sin(t * 1.3) * r, 0.1);
  nuvem.material.opacity = k * 0.95;
  nuvem.material.color.setScalar(1 + 1.6 * clarao);
  haloMiolo.material.opacity = Math.min(1, haloMiolo.material.opacity + 0.6 * clarao);
  const n = Math.round(gotas.length * clamp(HS.chuva, 0, 1));
  gotas.forEach((g, i) => {
    if (i >= n || k < 0.01) { g.sp.visible = false; return; }
    g.y += dt * (2.2 + (i % 5) * 0.25) / 1.9;
    if (g.y >= 1 || g.vel === 0) {
      g.y = g.vel === 0 ? Math.random() : 0; g.vel = 1;
      g.x = (Math.random() - 0.5) * 0.95; g.z = Math.random() < 0.45 ? -0.35 : 0.55;   // por trás e pela frente
    }
    const yy = topo - 0.12 - g.y * 1.9 * esc;
    g.sp.visible = true;
    g.sp.position.set(deriva + g.x * esc - 0.12 * g.y, yy, g.z);
    g.sp.scale.set(0.035, 0.16, 1);
    g.sp.material.rotation = 0.06;
    g.sp.material.opacity = k * 0.75 * Math.min(1, g.y * 8) * (1 - smoothstep(g.y, 0.8, 1));
  });
}

function atualizarEscuros(dt, r) {
  if (!escuros.length) return 0;
  const quer = humor === 'radiante' && !OCULOS && clip &&
    clip.nome !== 'oculos' && !(clip.nome === 'aparicao' && tClip < 0.75) ? 1 : 0;
  const e = r ? escDin.passo(quer, dt) : (escDin.zerar(quer), quer);
  const vis = e > 0.015;
  for (const o of escuros) {
    o.visible = vis;
    o.position.set(o.userData.x0, o.userData.y0 + (1 - e) * 0.42, o.userData.z0 + (1 - e) * 0.05);
    o.rotation.z = (1 - e) * 0.22;
    o.material.opacity = o.userData.op * smoothstep(e, 0.05, 0.5);
  }
  if (quer && !escNoRosto && e > 0.97) { escNoRosto = true; reluzT = 0; }
  if (!quer && e < 0.5) escNoRosto = false;
  if (reluzT >= 0) {
    reluzT += dt;
    const u = reluzT / 0.6;
    if (u >= 1) { reluzT = -1; reluz.visible = false; }
    else {
      reluz.visible = vis;
      const a = Math.sin(Math.PI * u);
      reluz.scale.setScalar(0.26 * a);
      reluz.material.rotation = u * 1.6;
      reluz.material.opacity = a;
    }
  }
  return e;
}

// lágrima: nasce embaixo de um olho triste e escorre pela tela do rosto
let lagrima = null, lagT = -1, proxLagrima = 3, ladoLag = 1;
function atualizarLagrima(t, dt, tristeVis) {
  const n = nivel();
  if (lagT < 0) {
    lagrima.visible = false;
    if (n <= -2 && tristeVis > 0.8 && calma > 0.6 && t > proxLagrima) { lagT = 0; ladoLag = Math.random() < 0.5 ? -1 : 1; }
    return;
  }
  lagT += dt;
  const u = lagT / 1.5;
  if (u >= 1 || n > -2) {
    lagT = -1; lagrima.visible = false;
    proxLagrima = t + (n <= -3 ? 3.5 + Math.random() * 2.5 : 8 + Math.random() * 5);
    return;
  }
  const o = N.Olhos_Triste.userData;
  lagrima.visible = true;
  lagrima.position.set(o.x0 + ladoLag * 0.145, o.y0 - 0.1 - 0.17 * E.i(Math.max(0, (u - 0.25) / 0.75)), o.z0 + 0.035);
  const sz = Math.min(1, u / 0.2);
  lagrima.scale.set(0.046 * sz, 0.068 * sz, 1);
  lagrima.material.opacity = Math.min(1, u / 0.12) * (1 - smoothstep(u, 0.75, 1));
}

// Óculos: aparecem na mão (menores), voam num arco que passa pela frente e por cima
// do rosto e descem até o lugar; nunca cruzam a tela do rosto.
const vMao = new THREE.Vector3();
function colocarOculos(p) {
  const oc = N.Oculos, f = oc.userData;
  const ga = Math.max(0, p['g.a']), u = clamp(p['g.v'], 0, 1);
  oc.visible = ga > 0.01;
  if (!oc.visible) return;
  if (u >= 1) {
    oc.position.set(f.x0, f.y0 + p['g.y'], f.z0);
    oc.rotation.set(0, 0, 0);
    oc.scale.setScalar(ga);
    return;
  }
  const mao = ladoOculos > 0 ? N.Mao_E : N.Mao_D;
  vMao.copy(mao.userData.centro).applyMatrix4(mao.matrixWorld);
  N.Cabeca.worldToLocal(vMao);
  // segura pela ponta do aro: o centro dos óculos fica para dentro e à frente da mão
  const hx = vMao.x - ladoOculos * 0.13, hy = vMao.y + 0.05, hz = vMao.z + 0.07;
  const cx = (hx + f.x0) / 2, cy = Math.max(hy, f.y0) + 0.2, cz = Math.max(hz, f.z0) + 0.3;
  const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u;
  oc.position.set(a * hx + b * cx + c * f.x0, a * hy + b * cy + c * f.y0 + p['g.y'], a * hz + b * cz + c * f.z0);
  const w = 1 - E.s(u);
  oc.rotation.set(-0.25 * w, ladoOculos * 0.45 * w, ladoOculos * 0.3 * w);
  oc.scale.setScalar(ga * (0.55 + 0.45 * E.s(u)));
}

// Economia: parado ele desenha a 30 quadros por segundo (gestos e animações seguem no
// ritmo da tela) e, invisível, o laço para; tocar() liga de novo.
let ultimoT = performance.now(), manual = false, laco = false;
function pedirQuadro() { if (!laco) { laco = true; requestAnimationFrame(quadro); } }
function quadro(agora) {
  laco = false;
  if (pronto && !manual && !visivel) { canvas.style.opacity = 0; ultimoT = agora; return; }
  pedirQuadro();
  const calmo = clip && clip.nome === 'aguardando' && calma > 0.9;
  if (calmo && agora - ultimoT < 1000 / 31) return;
  const dt = Math.min(1 / 20, (agora - ultimoT) / 1000);
  ultimoT = agora;
  if (!pronto || manual || dt <= 0) return;
  if (atualizar(dt)) { renderer.render(scene, cam); alvoSujo = true; }
  medir(dt);
}
const tempos = [];
function medir(dt) { tempos.push(dt); if (tempos.length > 120) tempos.shift(); }

/* ------------------------------------------------------------ clique só no boneco */
const caixas = [];
let ret = [];
const v3 = new THREE.Vector3();
function atualizarAlvo() {
  ret = caixas.map(({ grupo, malhas }) => {
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const m of malhas) {
      const bb = m.geometry.boundingBox;
      for (let i = 0; i < 8; i++) {
        v3.set(i & 1 ? bb.max.x : bb.min.x, i & 2 ? bb.max.y : bb.min.y, i & 4 ? bb.max.z : bb.min.z)
          .applyMatrix4(m.matrixWorld).project(cam);
        const sx = ((v3.x + 1) / 2) * innerWidth, sy = ((1 - v3.y) / 2) * innerHeight;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
    }
    return { x0, y0, x1, y1, grupo };
  });
}
// a área clicável só é recalculada quando o mouse passa por cima (não a cada quadro)
let alvoSujo = true;
const dentro = (x, y) => { if (alvoSujo) { alvoSujo = false; atualizarAlvo(); } return visivel && ret.some(q => x >= q.x0 && x <= q.x1 && y >= q.y0 && y <= q.y1); };

let ignorando = null, segurando = false;
function ignorar(v) {
  if (v === ignorando) return;
  ignorando = v;
  G && G.bignore && G.bignore(v);
  document.body.style.cursor = v ? 'default' : 'pointer';
}
addEventListener('mousemove', e => { if (!segurando) ignorar(!dentro(e.clientX, e.clientY)); });
addEventListener('mouseleave', () => { if (!segurando) ignorar(true); });
canvas.addEventListener('pointerdown', e => {
  if (e.button !== 0 || !dentro(e.clientX, e.clientY)) return;
  canvas.setPointerCapture(e.pointerId);
  segurando = true;
  pararChamada();
  G && G.bdown();
});
const solta = () => { if (!segurando) return; segurando = false; G && G.bup(); };
canvas.addEventListener('pointerup', solta);
canvas.addEventListener('lostpointercapture', solta);
canvas.addEventListener('contextmenu', e => { e.preventDefault(); G && G.bmenu(); });

/* ------------------------------------------------------------ eventos do app */
if (G) {
  // chegou o horário: aparece, acena e fica chamando
  G.onArrive(() => {
    OCULOS = false;
    const s = ladoCentro(), n = nivel();
    if (n < 0) tocar('aparicaoTriste', s, () => tocar('acenoTriste', s, parado), true);
    else if (n === 2) tocar('aparicao', s, () => tocar('comemora', s, () => tocar('aceno', s, parado)), true);
    else tocar('aparicao', s, () => { if (n === 1) faiscar(10); tocar('aceno', s, parado); }, true);
    chamar();
  });
  // clicou nele: põe os óculos, some e pede para abrir o termo
  // (triste: antes, alegra-se com o reencontro)
  G.onEstudar(() => {
    if (!visivel || (clip && ['oculos', 'sumir', 'reencontro'].includes(clip.nome))) return;
    pararChamada();
    nivelAntes = nivel();
    const s = ladoCentro();
    const poe = () => { OCULOS = true; tocar('oculos', s, () => { abrirDepois = true; tocar('sumir'); }); };
    if (nivelAntes < 0) tocar('reencontro', s, poe); else poe();
  });
  // o termo abriu por outro caminho (bandeja, notificação): ele sai de cena
  G.onCalm(() => {
    pararChamada();
    if (visivel && clip && clip.nome !== 'oculos' && clip.nome !== 'sumir') tocar('sumir');
  });
  // Entendi: volta, faz joinha e vai embora (ou fica, no modo sempre visível)
  // se o Entendi fez o humor subir (sequência de dias), ele comemora depois do joinha
  G.onOk(o => {
    pararChamada();
    const s = ladoCentro(), subiu = nivel() > Math.max(0, nivelAntes);
    const fim = () => (o && o.fica ? parado() : tocar('despedida', s));
    tocar('aparicao', s, () => {
      if (nivel() > 0) faiscar(12, 1.3);
      tocar('confirmacao', s, subiu ? () => tocar('comemora', s, fim) : fim);
    }, true);
  });
  // fechou o card sem Entendi (e o termo do dia ainda não foi entendido): volta triste
  // e vai embora afundando; no modo sempre visível, fica no canto depois
  G.onTriste && G.onTriste(o => {
    pararChamada();
    const s = ladoCentro();
    tocar('aparicao', s, () => tocar('triste', s, () => (o && o.fica ? parado() : tocar('saiTriste', s))), true);
  });
  // fechou o termo sem Entendi, no modo sempre visível: volta para o canto
  G.onVoltar(() => tocar('aparicao', ladoCentro(), parado, true));
  G.onLeave(() => { pararChamada(); if (visivel) tocar('despedida', ladoCentro()); });
  // desinstalou: ele aparece triste, dá um último tchauzinho e afunda
  G.onAdeus && G.onAdeus(() => {
    pararChamada(); humor = 'triste';
    const s = ladoCentro(), tchau = () => tocar('acenoTriste', s, () => tocar('saiTriste', s));
    if (visivel) tchau(); else tocar('aparicaoTriste', s, tchau, true);
  });
  G.onCursor(c => { cursor = { x: c.x, y: c.y, t: performance.now() }; });
  G.onHumor && G.onHumor(m => { if (m && HUMOR[m.h]) humor = m.h; });
  G.onBadge(() => {});
  G.onTheme(() => {});
}

// a placa de vídeo reiniciou (driver, suspensão) e o desenho não voltou: começa de novo.
// O app sabe se ele estava chamando e manda a chegada outra vez
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault();
  setTimeout(() => { if (renderer.getContext().isContextLost()) location.reload(); }, 2500);
});

/* ------------------------------------------------------------ carregar */
function montar(raiz) {
  scene.add(raiz);
  raiz.traverse(o => {
    if (o.name) N[o.name] = o;
    if (o.isMesh) o.geometry.computeBoundingBox();
  });
  for (const n of ['Ombro_E', 'Ombro_D']) N[n].rotation.order = 'ZXY'; // torção no eixo do braço primeiro
  for (const n of ['Olhos_Neutro', 'Olhos_Feliz', 'Olhos_Triste', 'Oculos']) {
    N[n].userData.x0 = N[n].position.x;
    N[n].userData.y0 = N[n].position.y;
    N[n].userData.z0 = N[n].position.z;
  }
  // o exportador manda o brilho de tecido no máximo e branco: deixava o terno cinza
  const tecido = N.Paleto.material;
  tecido.sheen = 0.35; tecido.sheenColor.set(0x30353b); tecido.sheenRoughness = 0.55;
  // luz atrás dele, para não sumir em fundo escuro
  haloMiolo.position.set(0, 0.92, -0.8);
  haloLargo.position.set(0, 0.9, -0.9);
  N.Mascote.add(haloMiolo, haloLargo);
  raiz.updateMatrixWorld(true);
  // a gravata balança presa no nó
  gravata = new THREE.Group();
  gravata.position.set(0, 0.75, 0.26);
  N.Corpo.add(gravata);
  gravata.attach(N.Gravata);

  // brilho suave nos olhos (no lugar do bloom do render)
  const tex = texturaRadial([[0, 'rgba(236,244,250,1)'], [0.35, 'rgba(200,222,240,.35)'], [1, 'rgba(200,222,240,0)']], 128);
  const olho = N.Olhos_Neutro;
  for (const sx of [-0.13, 0.13]) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    s.scale.set(0.2, 0.26, 1);
    s.position.set(olho.position.x + sx, olho.position.y, olho.position.z + 0.02);
    s.userData.x0 = s.position.x; s.userData.y0 = s.position.y;
    s.renderOrder = 2;
    N.Cabeca.add(s);
    brilhos.push(s);
  }
  // centro de cada mão (os óculos saem dela)
  for (const n of ['Mao_E', 'Mao_D']) N[n].userData.centro = N[n].geometry.boundingBox.getCenter(new THREE.Vector3());
  montarBracos();

  const tf = texturaFaisca();
  for (let i = 0; i < 48; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tf, transparent: true, depthWrite: false, toneMapped: false }));
    sp.visible = false; sp.renderOrder = 3;
    scene.add(sp);
    faiscas.push({ sp, vida: 1, dur: 1, p: new THREE.Vector3(), v: new THREE.Vector3(), tam: 0.08, giro: 0, fase: 0 });
  }
  // capacete dourado: casco e orelhas ganham um material só deles (as mãos continuam escuras)
  casco = N.Casco.material.clone();
  N.Casco.material = casco; N.Orelhas.material = casco;
  cascoBase = { cor: casco.color.clone(), metal: casco.metalness, rug: casco.roughness };
  // óculos escuros: aro com material próprio (o dos óculos de leitura não some junto)
  N.Oculos_Escuros.material = N.Oculos_Escuros.material.clone();
  const lente = N.Lentes_Escuras.material;
  lente.color.set(0x07080b); lente.roughness = 0.05; lente.metalness = 0.9; lente.envMapIntensity = 2.5;
  // lente espelhada dourada (escolhida em 08/12/2026; antes era fumê): a tela do rosto também é
  // preta, então a lente ganha um degradê de bronze escuro em cima a ouro claro embaixo e uma
  // faixa de reflexo creme na diagonal, senão os óculos parecem só o aro
  lente.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vLoc;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float gLente = smoothstep(-0.09, 0.05, vLoc.y);
        float xl = vLoc.x - sign(vLoc.x) * 0.19;
        float faixa = exp(-pow((vLoc.y - 0.75 * xl - 0.015) / 0.018, 2.0));
        totalEmissiveRadiance += mix(vec3(0.7991, 0.4621, 0.0685), vec3(0.0423, 0.0194, 0.0024), gLente)
                               + vec3(1.0, 0.8796, 0.5776) * faixa;`);
  };
  for (const [o, op] of [[N.Oculos_Escuros, 1], [N.Lentes_Escuras, 0.9]]) {
    o.userData.x0 = o.position.x; o.userData.y0 = o.position.y; o.userData.z0 = o.position.z; o.userData.op = op;
    o.material.transparent = true; o.visible = false;
    escuros.push(o);
  }
  N.Lentes_Escuras.renderOrder = 1;
  reluz = new THREE.Sprite(new THREE.SpriteMaterial({ map: tf, transparent: true, depthWrite: false, depthTest: false, toneMapped: false }));
  reluz.position.set(-0.27, 0.06, 0.03);   // canto de cima da lente da direita dele
  reluz.visible = false; reluz.renderOrder = 4;
  N.Lentes_Escuras.add(reluz);
  montarTempestade();
  lagrima = new THREE.Sprite(new THREE.SpriteMaterial({ map: texturaLagrima(), transparent: true, depthWrite: false, toneMapped: false }));
  lagrima.visible = false; lagrima.renderOrder = 3;
  N.Cabeca.add(lagrima);

  const cabeca = [], corpo = [];
  N.Mascote.traverse(o => { if (o.isMesh && !o.isSprite && o !== haloMiolo && o !== haloLargo) (o.parent === N.Cabeca ? cabeca : corpo).push(o); });
  caixas.push({ grupo: 'cabeca', malhas: cabeca }, { grupo: 'corpo', malhas: corpo });

  tocar('aguardando', 1, null, true);
  pronto = true;
  G && G.pronto && G.pronto();   // só agora ele escuta: o app manda o humor e, se já for a hora, a chegada

  // para testes: tocar uma animação, medir a fluidez e gravar quadros em tempo fixo
  window.mascote = {
    N, CLIPS: Object.keys(CLIPS), estado: () => clip && clip.nome,
    tocar: (n, s) => { if (n === 'oculos') OCULOS = true; tocar(n, s, null, n === 'aparicao' || n === 'aparicaoTriste'); },
    humor: (h) => { if (h) { humor = h; Object.assign(HS, HUMOR[h]); } return humor; },
    fps: () => tempos.length / tempos.reduce((a, b) => a + b, 0),
    manual: (v) => { manual = v; },
    halo: (v) => { haloMiolo.visible = haloLargo.visible = !!v; },   // gravação do vídeo: sem a luz atrás
    passo: (dt) => {
      if (!visivel) return null;
      if (!atualizar(dt)) return null;
      renderer.render(scene, cam);
      return { img: canvas.toDataURL('image/png'), o: +canvas.style.opacity };
    },
  };
}

const bin = Uint8Array.from(atob(window.MASCOTE_GLB), c => c.charCodeAt(0)).buffer;
new GLTFLoader().parse(bin, '', g => montar(g.scene), e => console.error('mascote', e));
pedirQuadro();
