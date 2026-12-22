// O Chief aparece na hora certa? Cada cenário abre o app do zero, com um relógio controlado
// e um histórico montado, e confere se ele chama (ou não) quando deve.
//   APPDIR=<pasta do projeto> node fonte/testes/horario.js            roda todos os cenários
//   APPDIR=<pasta do projeto> node fonte/testes/horario.js bootDepois roda só um
const path = require("path"), fs = require("fs"), os = require("os");
const APPDIR = process.env.APPDIR || path.join(__dirname, "../..");
const CENARIOS = ["naHora", "bootDepois", "bootAntesOntemPerdido", "trocouHorario", "suspensao", "foraDaTela", "mascoteCaiu", "webglPerdido", "bloqueada", "doisDias", "cardAberto", "sempreVisivel", "viradaNoJoinha"];

if (!process.versions.electron) {
  // cinco por vez, cada um com a sua pasta de dados; só encerra os processos que ele mesmo abriu
  const { spawn } = require("child_process");
  const quais = process.argv[2] ? process.argv.slice(2) : CENARIOS;
  const electron = require(path.join(APPDIR, "node_modules/electron"));
  const roda = (env, limite) => new Promise(r => {
    const p = spawn(electron, [__filename], { env }); let out = "", err = "";
    p.stdout.on("data", d => out += d); p.stderr.on("data", d => err += d);
    const t = setTimeout(() => { err += " tempo esgotado"; p.kill(); }, limite);
    p.on("close", () => { clearTimeout(t); r({ out, err }); });
  });
  let ruins = 0; const fila = [...quais];
  const um = async () => {
    for (let c; (c = fila.shift());) {
      const dados = fs.mkdtempSync(path.join(os.tmpdir(), "chief-hora-"));
      const env = { ...process.env, APPDIR, TERMO_DATA: dados, CENARIO: c }; delete env.ELECTRON_RUN_AS_NODE;
      await roda({ ...env, FASE: "semear" }, 15000);
      const { out, err } = await roda(env, 75000);
      const linhas = out.split(/\r?\n/).filter(l => /^HORARIO/.test(l));
      console.log(linhas.join("\n") || `HORARIO ${c} SEM RESPOSTA ${err.slice(-400)}`);
      if (!linhas.some(l => / OK /.test(l))) ruins++;
      try { fs.rmSync(dados, { recursive: true, force: true }); } catch {}
    }
  };
  Promise.all(Array.from({ length: 5 }, um)).then(() => {
    console.log(ruins ? `HORARIO ${ruins} cenário(s) com falha` : "HORARIO todos passaram");
    process.exit(ruins ? 1 : 0);
  });
  return;
}

const { app, BrowserWindow, powerMonitor, screen } = require("electron");
const wait = (ms) => new Promise(r => setTimeout(r, ms));
const C = process.env.CENARIO;
// relógio falso: 22/12/2026 na hora pedida; window.__pula muda na hora
const as = (dia, h, m, s = 0) => new Date(2026, 11, dia, h, m, s).getTime();
const INICIO = { naHora: as(22, 8, 29, 50), bootDepois: as(22, 9, 36), bootAntesOntemPerdido: as(22, 8, 5), trocouHorario: as(22, 8, 40), suspensao: as(22, 7, 50),
  foraDaTela: as(22, 8, 29, 50), mascoteCaiu: as(22, 8, 29, 45), webglPerdido: as(22, 8, 29, 45), bloqueada: as(22, 8, 29, 50), doisDias: as(22, 8, 29, 50), cardAberto: as(22, 8, 29, 40), sempreVisivel: as(22, 7, 0), viradaNoJoinha: as(22, 8, 29, 30) }[C];
const dn = (d) => Math.floor(Date.UTC(2026, 11, d) / 864e5);
const visto = { bootAntesOntemPerdido: 20, trocouHorario: 22 }[C] || 21;
const TERMO = JSON.stringify({ got: {}, saved: [], start: dn(8), seen: `2026-12-${visto}`, seenDay: dn(visto), time: "08:30", nav: 1, lang: "pt" });

if (process.env.FASE === "semear") {
  app.setPath("userData", process.env.TERMO_DATA);
  app.whenReady().then(async () => {
    const w = new BrowserWindow({ show: false });
    await w.loadFile(path.join(APPDIR, "app", "bubble.html"));
    await w.webContents.executeJavaScript(`localStorage.setItem('termo',${JSON.stringify(TERMO)})`);
    w.webContents.session.flushStorageData(); await wait(700); app.exit(0);
  });
  return;
}

// o relógio falso entra por um preload, antes dos scripts da página
const RELOGIO = `const {contextBridge}=require("electron");
if(/index\\.html$/.test(location.pathname))contextBridge.executeInMainWorld({args:[${INICIO}],func:(ini)=>{
  const R=Date,z=R.now();let base=ini;window.__vai=(t)=>{base=t-(R.now()-z)};
  const agora=()=>base+(R.now()-z);
  window.Date=class extends R{constructor(...a){a.length?super(...a):super(agora())}static now(){return agora()}};}});`;
let win, bub; const msgs = []; const t0 = Date.now();
app.whenReady().then(() => {
  const f = path.join(process.env.TERMO_DATA, "relogio.js"); fs.writeFileSync(f, RELOGIO);
  require("electron").session.defaultSession.registerPreloadScript({ type: "frame", filePath: f });
});
app.on("browser-window-created", (_e, w) => {
  // quem está usando o computador não vê nem clica nas janelas do teste, e elas não roubam o foco
  w.setOpacity(0); w.setFocusable(false); w.setIgnoreMouseEvents(true); w.setIgnoreMouseEvents = () => {};
  const load = w.loadFile.bind(w);
  w.loadFile = (f) => {
    if (/index\.html$/.test(f)) win = w;
    else {
      bub = w;
      const send = w.webContents.send.bind(w.webContents);
      w.webContents.send = (c, ...a) => { if (c !== "cursor") msgs.push([Date.now() - t0, c]); return send(c, ...a); };
    }
    return load(f);
  };
});
process.argv.push("--hidden");   // como quando o Windows liga
require(path.join(APPDIR, "main.js"));

const js = (w, s) => w.webContents.executeJavaScript(s).catch(() => null);
const estado = () => js(bub, "window.mascote&&window.mascote.estado()");
// olha o Chief por um tempo: ele apareceu, com que animação e dá para vê-lo?
async function observar(seg) {
  const vistos = new Set(); let visivel = false, pintou = false;
  for (let i = 0; i < seg * 5; i++) {
    const v = bub && !bub.isDestroyed() && bub.isVisible();
    if (v) {
      visivel = true; const e = await estado(); if (e) vistos.add(e);
      const o = await js(bub, "+getComputedStyle(document.querySelector('#c')).opacity"); if (o > 0.5) pintou = true;
    }
    await wait(200);
  }
  const chegou = vistos.has("aparicao") || vistos.has("aparicaoTriste");
  const acenou = vistos.has("aceno") || vistos.has("acenoTriste") || vistos.has("comemora");
  const a = screen.getPrimaryDisplay().workArea, b = bub.getBounds();
  const naTela = b.x >= a.x - 2 && b.y >= a.y - 2 && b.x + b.width <= a.x + a.width + 2 && b.y + b.height <= a.y + a.height + 2;
  // o canvas tem alguma coisa desenhada? (a janela pode estar visível e vazia)
  let tinta = 0; if (visivel) { const im = (await bub.webContents.capturePage()).toBitmap(); for (let i = 3; i < im.length; i += 4 * 37) if (im[i] > 60) tinta++; }
  const fps = Math.round(await js(bub, "new Promise(r=>{let n=0;const z=performance.now(),q=()=>{n++;performance.now()-z<500?requestAnimationFrame(q):r(n*2)};requestAnimationFrame(q);setTimeout(()=>r(n*2),1500)})") || 0);
  return { fps, visivel, pintou, chegou, acenou, naTela, desenhado: tinta > 100, vistos: [...vistos] };
}
const rastro = [];
for (const n of ["call", "hide", "badge", "ready", "ok", "mascoteFim", "abrir", "bdown", "bup"]) require("electron").ipcMain.on(n, (_e, v) => rastro.push([((Date.now() - t0) / 1000).toFixed(1), n, v ?? "", global.__chief && global.__chief.estado().state].join(" ")));
const fim = (ok, r, extra = "") => { if (!ok) console.log("HORARIO   rastro: " + rastro.join(" | ")); console.log(`HORARIO ${C.padEnd(22)} ${ok ? "OK " : "FALHOU "} ${extra} ${JSON.stringify(r)}`); app.exit(0); };
const veio = (r) => r.visivel && r.pintou && r.chegou && r.acenou && r.naTela && r.desenhado;

app.whenReady().then(async () => {
  while (!win || !bub) await wait(20);
  if (C === "bootDepois") { const r = await observar(9); return fim(veio(r), r, "ligou 09:36, depois do horário"); }
  await wait(3500);
  if (C === "naHora") {
    const z = Date.now(); while (!bub.isVisible() && Date.now() - z < 45000) await wait(100);
    const atraso = (await js(win, "Date.now()") - as(22, 8, 30)) / 1000; const r = await observar(7);
    return fim(veio(r) && atraso < 3, r, `atraso ${atraso.toFixed(1)}s`);
  }
  if (C === "bootAntesOntemPerdido") {
    const antes = await observar(4); await js(win, `__vai(${as(22, 8, 29, 58)})`); if (!antes.visivel) powerMonitor.emit("resume");
    const r = await observar(12);
    return fim(!antes.visivel && veio(r), r, `08:05 apareceu antes da hora? ${antes.visivel}`);
  }
  if (C === "trocouHorario") {
    // 08:40, termo de hoje já visto; a pessoa troca o horário para 09:15 na tela: ele vem às 09:15
    await js(win, `document.querySelector('#when').click();for(let i=0;i<3;i++)document.querySelector('#tplus').click();document.querySelector('#tok').click()`);
    const aviso = await js(win, "document.querySelector('#toast').textContent+' / '+JSON.parse(localStorage.termo).time");
    await wait(4000); const antes = bub.isVisible(); await js(win, `__vai(${as(22, 9, 14, 50)})`);
    const z = Date.now(); while (!bub.isVisible() && Date.now() - z < 35000) await wait(100);
    const atraso = (await js(win, "Date.now()") - as(22, 9, 15)) / 1000, r = await observar(6);
    return fim(!antes && veio(r) && atraso < 16, r, `${aviso} | apareceu ${atraso.toFixed(1)}s depois das 09:15`);
  }
  if (C === "cardAberto") {
    // o horário chega com o card aberto; ele não atropela e chama quando o card fecha sem Entendi
    win.removeAllListeners("blur");   // no teste, mexer em outra janela não pode fechar o card
    app.emit("second-instance"); await wait(1500);
    await js(win, `__vai(${as(22, 8, 29, 58)})`); await wait(17000);
    const e1 = global.__chief.estado().state, durante = msgs.some(m => m[1] === "arrive");
    await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
    const r = await observar(7); return fim(!durante && veio(r), r, `card ${e1}; atropelou? ${durante}`);
  }
  if (C === "sempreVisivel") {
    const { Menu } = require("electron"); let itens; const bf = Menu.buildFromTemplate.bind(Menu); Menu.buildFromTemplate = (t) => { itens = t; return bf(t); };
    require("electron").ipcMain.emit("tray", {}, { label: "teste" });
    const it = itens.find(i => /sempre/.test(i.label || "")); it.click({ checked: true });
    await wait(2500); const o = +(await js(bub, "document.querySelector('#c').style.opacity")), v = bub.isVisible();
    it.click({ checked: false }); await wait(3200);
    return fim(v && o > 0.9 && !bub.isVisible(), { visivel: v, opacidade: o, depoisDeDesligar: bub.isVisible() });
  }
  if (C === "viradaNoJoinha") {
    // Entendi de ontem segundos antes da hora: a despedida dele não pode esconder a chegada do termo novo
    app.emit("second-instance"); await wait(1500);
    await js(win, `document.querySelector('.card[data-o="0"] .got').click()`); await wait(1800);
    await js(win, `__vai(${as(22, 8, 29, 59)})`); powerMonitor.emit("resume");
    await wait(10000); const r = await observar(5);
    return fim(msgs.some(m => m[1] === "arrive") && r.visivel && r.pintou && r.desenhado, r, "chegou durante a despedida");
  }
  if (C === "suspensao") {
    powerMonitor.emit("suspend"); await js(win, `__vai(${as(22, 9, 6)})`); powerMonitor.emit("resume");
    const z = Date.now(); while (!bub.isVisible() && Date.now() - z < 35000) await wait(100);
    const d = (Date.now() - z) / 1000, r = await observar(7); return fim(veio(r) && d < 5, r, `voltou da suspensão 09:06, apareceu em ${d.toFixed(1)}s`);
  }
  if (C === "foraDaTela") {
    bub.setBounds({ x: 4000, y: 3000, width: 260, height: 300 });
    const z = Date.now(); while (!bub.isVisible() && Date.now() - z < 45000) await wait(100);
    const r = await observar(7); return fim(veio(r), r, "a janela tinha ficado fora da tela");
  }
  if (C === "mascoteCaiu") { bub.webContents.forcefullyCrashRenderer(); const z = Date.now(); while (!bub.isVisible() && Date.now() - z < 45000) await wait(100); const r = await observar(9); return fim(veio(r), r, "o processo do mascote caiu antes da hora"); }
  if (C === "webglPerdido") {
    await js(bub, `(()=>{const g=document.querySelector('#c').getContext('webgl2');g.getExtension('WEBGL_lose_context').loseContext();window.__velho=1;return g.isContextLost()})()`).then(v => msgs.push([0, 'perdeu:' + v]));
    const z = Date.now(); while (!bub.isVisible() && Date.now() - z < 45000) await wait(100); const r = await observar(9); return fim(veio(r), r, `a placa de vídeo reiniciou antes da hora (${(msgs.find(m => /^perdeu/.test(m[1])) || [])[1]}, recarregou: ${!(await js(bub, "window.__velho"))})`);
  }
  if (C === "bloqueada") {
    powerMonitor.emit("lock-screen"); await wait(12000); const antes = bub.isVisible(); msgs.length = 0; powerMonitor.emit("unlock-screen");
    const r = await observar(9); return fim(veio(r) && msgs.some(m => m[1] === "arrive"), r, `chegou bloqueada: ${antes}; ao desbloquear chega de novo`);
  }
  if (C === "doisDias") {
    let z = Date.now(); while (!bub.isVisible() && Date.now() - z < 45000) await wait(100);
    const r1 = await observar(6); msgs.length = 0;
    await js(win, `__vai(${as(23, 8, 29, 58)})`); powerMonitor.emit("resume"); await wait(6000);
    const r = await observar(1); const n = msgs.filter(m => m[1] === "arrive").length;
    return fim(veio(r1) && n >= 1 && r.visivel, r, `no dia seguinte chamou ${n}x`);
  }
});
