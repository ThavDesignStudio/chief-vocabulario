// Fotografa as animações do mascote quadro a quadro.
//   OUT=<pasta> APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária> npx electron fonte/testes/mascote.js
const path = require("path"), fs = require("fs");
const { app, BrowserWindow } = require("electron");
const OUT = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
// modo sempre visível, para o app não mandar o mascote embora no meio das fotos
fs.mkdirSync(process.env.TERMO_DATA, { recursive: true });
fs.writeFileSync(path.join(process.env.TERMO_DATA, "preferencias.json"), JSON.stringify({ always: true }));
require(path.join(process.env.APPDIR, "main.js"));
const log = (...a) => console.log("MASC", ...a);

const CENAS = [
  ["aparicao", 1, 1.2], ["aceno", 1, 2.0], ["atencaoPulo", -1, 1.8], ["atencaoCurioso", 1, 2.6], ["oculos", -1, 1.75],
  ["oculos", 1, 1.75], ["sumir", 1, 0.6], ["confirmacao", 1, 1.8], ["despedida", -1, 1.35], ["aguardando", 1, 3.0],
];

app.whenReady().then(async () => {
  await wait(2500);
  const bub = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith("bubble.html"));
  bub.webContents.on("console-message", (e) => log("console:", e.message || e));
  bub.showInactive();
  await wait(1500);
  const js = (s) => bub.webContents.executeJavaScript(s);
  log("clips", await js("window.mascote && window.mascote.CLIPS.join(',')"));
  for (const [nome, lado, dur] of CENAS) {
    await js(`window.mascote.tocar('${nome}', ${lado})`);
    const t0 = Date.now(); let k = 0;
    while ((Date.now() - t0) / 1000 < dur + 0.25) {
      const t = (Date.now() - t0) / 1000;
      let img; try { img = await bub.webContents.capturePage(); } catch (e) { log("falhou a captura", e.message); break; }
      fs.writeFileSync(path.join(OUT, `${nome}-${String(k).padStart(2, "0")}-${t.toFixed(2)}.png`), img.toPNG());
      k++;
      await wait(110);
    }
    log(nome, k, "quadros");
    await wait(400);
  }
  app.exit(0);
});
