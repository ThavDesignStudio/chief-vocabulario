// Mede CPU e memória do app em cada estado: tudo escondido (o dia todo), mascote chamando
// no canto, card aberto e de novo escondido. Soma todos os processos (main, páginas, GPU).
//   APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária e vazia> npx electron fonte/testes/consumo.js
const path = require("path");
const { app, BrowserWindow } = require("electron");
const wait = (ms) => new Promise(r => setTimeout(r, ms));
require(path.join(process.env.APPDIR, "main.js"));
const log = (...a) => console.log("CONSUMO", ...a);

// CPU média de cada tipo de processo durante `ms` (em % de um núcleo) e memória no fim
async function medir(nome, ms) {
  // tempo de CPU acumulado de cada processo (segundos), antes e depois
  const tempo = () => new Map(app.getAppMetrics().map(p => [p.pid, { t: p.cpu.cumulativeCPUUsage || 0, tipo: p.type === "Tab" ? (p.name || "página") : p.type, mem: p.memory.workingSetSize }]));
  const a = tempo(), t0 = Date.now();
  await wait(ms);
  const b = tempo(), seg = (Date.now() - t0) / 1000, por = {};
  let cpu = 0, mem = 0;
  for (const [pid, d] of b) {
    const uso = (d.t - (a.get(pid)?.t || 0)) / seg * 100;
    por[d.tipo] = (por[d.tipo] || 0) + uso; cpu += uso; mem += d.mem;
  }
  const det = Object.entries(por).map(([k, v]) => `${k} ${v.toFixed(1)}%`).join(", ");
  log(`${nome.padEnd(30)} CPU ${cpu.toFixed(1).padStart(5)}% de um núcleo | memória ${(mem / 1024).toFixed(0)} MB | ${det}`);
}

app.whenReady().then(async () => {
  await wait(3000);
  const all = BrowserWindow.getAllWindows();
  const win = all.find(w => w.webContents.getURL().endsWith("index.html"));
  const bub = all.find(w => w.webContents.getURL().endsWith("bubble.html"));
  const js = (w, s) => w.webContents.executeJavaScript(s);
  await js(win, `document.querySelector('#tok').click()`); await wait(400);
  await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(3000);

  await medir("1 tudo escondido", 15000);

  const now = new Date(Date.now() - 60000), hhmm = String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");
  await js(win, `const l=JSON.parse(localStorage.getItem('termo'));l.time='${hhmm}';l.seen='';localStorage.setItem('termo',JSON.stringify(l));location.reload()`);
  await wait(4000);
  log("mascote visível", bub.isVisible());
  await medir("2 mascote chamando no canto", 20000);

  global.__chief.clicar(); await wait(5000);
  log("card aberto", win.isVisible());
  await medir("3 card aberto", 15000);

  await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(9000);
  log("mascote visível", bub.isVisible(), "| app visível", win.isVisible());
  await medir("4 escondido de novo", 15000);
  app.exit(0);
});
