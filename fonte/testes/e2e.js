const path = require("path"), fs = require("fs");
const { app, BrowserWindow } = require("electron");
const OUT = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
require(path.join(process.env.APPDIR, "main.js"));
const log = (...a) => console.log("E2E", ...a);
app.whenReady().then(async () => {
  await wait(3000);
  const all = BrowserWindow.getAllWindows();
  const win = all.find(w => w.webContents.getURL().endsWith("index.html"));
  const bub = all.find(w => w.webContents.getURL().endsWith("bubble.html"));
  const shot = async (w, n) => fs.writeFileSync(`${OUT}/${n}.png`, (await w.webContents.capturePage()).toPNG());
  const js = (w, s) => w.webContents.executeJavaScript(s);
  log("1 primeira entrada: app visivel", win.isVisible(), "| horario aberto", await js(win, `document.querySelector('#setup').classList.contains('open')`), "| circulo visivel", bub.isVisible());
  await shot(win, "e1-horario");
  // escolhe um horario 1 min atras para o termo "chegar" agora
  const now = new Date(Date.now() - 60000), hhmm = String(now.getHours()).padStart(2,"0") + ":" + String(now.getMinutes()).padStart(2,"0");
  await js(win, `document.querySelector('#tok').click()`); await wait(400);
  await shot(win, "e2-pronto");
  log("2 salvou horario", await js(win, `JSON.parse(localStorage.getItem('termo')).time`));
  await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(900);
  log("3 fechou: app visivel", win.isVisible(), "| circulo visivel", bub.isVisible());
  await js(win, `const l=JSON.parse(localStorage.getItem('termo'));l.time='${hhmm}';l.seen='';localStorage.setItem('termo',JSON.stringify(l));location.reload()`);
  await wait(250); await shot(bub, "e3-circulo-chegando");
  await wait(1500);
  log("4 chegou o horario: circulo visivel", bub.isVisible(), "| app visivel", win.isVisible());
  await shot(bub, "e4-circulo");
  global.__chief.clicar(); await wait(330);   // mesmo caminho do clique, sem ler o mouse de verdade
  await shot(win, "e5-abrindo"); await wait(900);
  log("5 clicou: app visivel", win.isVisible());
  await shot(win, "e6-aberto");
  await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(420);
  log("6 fechou: app visivel", win.isVisible(), "| circulo visivel (saindo)", bub.isVisible());
  await wait(700);
  log("7 depois: circulo visivel", bub.isVisible());
  await js(win, `location.reload()`); await wait(1500);
  log("8 recarregou no mesmo dia: circulo chamou de novo?", bub.isVisible());
  app.exit(0);
});
