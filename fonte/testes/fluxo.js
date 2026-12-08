// Testa o fluxo do mascote no app de verdade: chega no horário (canto superior),
// clique → óculos → some → card; Entendi → volta → joinha → tchau.
// Com MODO=triste, fecha o card sem Entendi: volta → triste → afunda.
// PRESET monta o histórico antes (o humor sai dele): "radiante" (8 dias seguidos), "subir"
// (2 seguidos: o Entendi de hoje faz 3, fica feliz e dourado) e "abandonado" (8 dias sem abrir).
//   OUT=<pasta> APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária e vazia> npx electron fonte/testes/fluxo.js
const path = require("path"), fs = require("fs");
const { app, BrowserWindow, screen } = require("electron");
const OUT = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
require(path.join(process.env.APPDIR, "main.js"));
const log = (...a) => console.log("FLUXO", ...a);

// histórico de teste: mesma ordem embaralhada e mesmo "dia do termo" do app
function historico(preset, hhmm) {
  const T = new Function(fs.readFileSync(path.join(process.env.APPDIR, "fonte/terms.js"), "utf8") + ";return T")();
  let a = 20261206; const rnd = () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const perm = [...Array(T.length).keys()]; for (let i = T.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
  const [h, m] = hhmm.split(":").map(Number);
  const termDay = (o = 0) => { const d = new Date(Date.now() - (h * 60 + m) * 6e4); d.setDate(d.getDate() + o); return d; };
  const dayNum = d => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
  const nome = o => T[perm[((dayNum(termDay(o)) % T.length) + T.length) % T.length]][0];
  const hoje = dayNum(termDay()), got = {};
  const dias = { radiante: 8, subir: 2, abandonado: 0 }[preset] || 0;
  for (let k = 1; k <= dias; k++) got[nome(-k)] = 1;
  if (preset === "abandonado") for (let k = 9; k <= 12; k++) got[nome(-k)] = 1;
  return { got, start: hoje - 30, seenDay: preset === "abandonado" ? hoje - 9 : hoje - 1 };
}

app.whenReady().then(async () => {
  await wait(3000);
  const all = BrowserWindow.getAllWindows();
  const win = all.find(w => w.webContents.getURL().endsWith("index.html"));
  const bub = all.find(w => w.webContents.getURL().endsWith("bubble.html"));
  const js = (w, s) => w.webContents.executeJavaScript(s);
  for (const [w, n] of [[win, "app"], [bub, "mascote"]]) w.webContents.on("console-message", (e) => { const m = e.message || ""; if (!/Security|Autofill/.test(m)) log("console " + n + ":", m); });
  win.webContents.on("render-process-gone", (_e, d) => log("app caiu:", JSON.stringify(d)));
  bub.webContents.on("render-process-gone", (_e, d) => log("mascote caiu:", JSON.stringify(d)));
  const shot = async (w, n) => { try { fs.writeFileSync(`${OUT}/${n}.png`, (await w.webContents.capturePage()).toPNG()); } catch (e) { log("sem foto", n); } };
  const estado = () => js(bub, "window.mascote && window.mascote.estado()");

  // primeira entrada: salva o horário e fecha
  await js(win, `document.querySelector('#tok').click()`); await wait(400);
  await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(900);
  // horário 1 min atrás: o termo "chega" agora
  const now = new Date(Date.now() - 60000), hhmm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  const pre = process.env.PRESET ? historico(process.env.PRESET, hhmm) : {};
  await js(win, `const l=JSON.parse(localStorage.getItem('termo'));l.time='${hhmm}';l.seen='';Object.assign(l,${JSON.stringify(pre)});localStorage.setItem('termo',JSON.stringify(l));location.reload()`);
  await wait(2200);
  const area = screen.getPrimaryDisplay().workArea, b = bub.getBounds();
  const humor = () => js(bub, "window.mascote && window.mascote.humor()");
  const ouro = () => js(win, `document.documentElement.classList.contains('ouro')+' '+document.querySelector('#selo').textContent`);
  log("0 humor", await humor(), "| dourado", await ouro());
  log("1 chegou: mascote visível", bub.isVisible(), "| estado", await estado(),
      "| no canto superior direito", b.y - area.y <= 10 && area.x + area.width - (b.x + b.width) <= 10, JSON.stringify(b));
  await shot(bub, "f1-chegou");
  await wait(1800);

  // clique: óculos, some, abre o card
  global.__chief.clicar();   // mesmo caminho do clique, sem ler o mouse de verdade
  await wait(300); log("2 clicou: estado", await estado(), "| app visível", win.isVisible());
  if (process.env.PRESET === "abandonado") { await wait(1300); log("2b reencontro → estado", await estado()); }
  for (const [ms, n] of [[300, "f2-oculos-a"], [400, "f3-oculos-b"], [400, "f4-oculos-c"]]) { await wait(ms); await shot(bub, n); }
  await wait(900); log("3 depois dos óculos: estado", await estado());
  await wait(1500);
  log("4 card: app visível", win.isVisible(), "| mascote visível", bub.isVisible(), "| humor", await humor(), "| dourado", await ouro());
  await shot(win, "f5-card");

  if (process.env.MODO === "triste") {
    // fecha sem Entendi: ele volta triste e afunda
    await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`);
    await wait(1700);
    log("5 fechou sem Entendi: app visível", win.isVisible(), "| estado", await estado());
    await shot(bub, "t1-volta");
    await wait(900); log("6 estado", await estado()); await shot(bub, "t2-triste");
    await wait(800); await shot(bub, "t3-triste");
    await wait(3000);
    log("7 fim: mascote visível", bub.isVisible(), "| app visível", win.isVisible());
    return app.exit(0);
  }

  // Entendi: volta, joinha e vai embora
  await js(win, `(()=>{const c=[...document.querySelectorAll('.card .got')];const b=c.find(x=>{const r=x.getBoundingClientRect();return r.width&&r.top>0&&r.top<innerHeight});b.click();return !!b})()`);
  await wait(380); await shot(win, "f5b-card-entendi");
  await wait(820);
  log("5 Entendi: app visível", win.isVisible(), "| mascote visível", bub.isVisible(), "| estado", await estado());
  await shot(bub, "f6-volta");
  await wait(1300); log("6 estado", await estado(), "| humor", await humor(), "| dourado", await ouro()); await shot(bub, "f7-joinha");
  for (let i = 0; i < 6; i++) { await wait(700); const e = await estado(); if (e !== "confirmacao") { log("6b depois do joinha:", e); await shot(bub, "f9-" + e); break; } }
  await wait(3200);
  log("7 fim: mascote visível", bub.isVisible(), "| app visível", win.isVisible());
  app.exit(0);
});
