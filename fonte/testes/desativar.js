// Testa a tela de desativar do Chief: pausar/reativar pelo menu e o fluxo de desinstalar
// (rodando da pasta do projeto ele não apaga nada, só mostra o aviso de teste).
//   OUT=<pasta> APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária e vazia> npx electron fonte/testes/desativar.js
const path = require("path"), fs = require("fs");
const { app, BrowserWindow } = require("electron");
const OUT = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
require(path.join(process.env.APPDIR, "main.js"));
const log = (...a) => console.log("DESAT", ...a);
app.whenReady().then(async () => {
  await wait(3000);
  const all = BrowserWindow.getAllWindows();
  const win = all.find(w => w.webContents.getURL().endsWith("index.html"));
  const bub = all.find(w => w.webContents.getURL().endsWith("bubble.html"));
  const js = (w, s) => w.webContents.executeJavaScript(s);
  const shot = async (n) => fs.writeFileSync(`${OUT}/${n}.png`, (await win.webContents.capturePage()).toPNG());
  await js(win, `document.querySelector('#tok').click()`); await wait(500);
  win.show(); await wait(400);
  await js(win, `document.querySelector('#menu').click()`); await wait(500);
  await js(win, `document.querySelector('.sheet').scrollTop=9999`); await wait(200);
  await shot("d1-menu");
  await js(win, `document.querySelector('#pausa').click()`); await wait(500);
  log("pausou:", await js(win, `document.querySelector('#ptxt').textContent`), "| prefs", fs.readFileSync(path.join(process.env.TERMO_DATA, "preferencias.json"), "utf8"));
  await shot("d2-pausado");
  await js(win, `document.querySelector('#pausa').click()`); await wait(500);
  log("reativou:", await js(win, `document.querySelector('#ptxt').textContent`));
  await js(win, `document.querySelector('#desat').click()`); await wait(500); await shot("d3-adeus");
  await js(win, `document.querySelector('#ad-desinst').click()`); await wait(400); await shot("d4-confirma");
  await js(win, `document.querySelector('#ad-sim').click()`); await wait(1500);
  log("passo", await js(win, `document.querySelector('#adeus').dataset.passo`), "| mascote visível", bub.isVisible(), "| estado", await js(bub, "window.mascote.estado()"));
  await shot("d5-fim");
  await wait(3500); log("mascote depois:", bub.isVisible(), await js(bub, "window.mascote.estado()"));
  app.exit(0);
});
