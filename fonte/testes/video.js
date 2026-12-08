// Grava as animações do mascote em passo fixo (30 quadros/s) para virar vídeo.
//   OUT=<pasta> APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária> npx electron fonte/testes/video.js
// CENAS="nome:lado:segundos,..."; "@humor" troca o estado de espírito (radiante, feliz, normal,
// tristinho, triste, abandonado) para as cenas seguintes.
const path = require("path"), fs = require("fs");
const { app, BrowserWindow } = require("electron");
const OUT = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
fs.mkdirSync(process.env.TERMO_DATA, { recursive: true });
fs.writeFileSync(path.join(process.env.TERMO_DATA, "preferencias.json"), JSON.stringify({ always: true }));
require(path.join(process.env.APPDIR, "main.js"));
const log = (...a) => console.log("VID", ...a);
const CENAS = (process.env.CENAS || "aguardando:1:4,aparicao:1:1.2,aceno:1:2.0,atencaoPulo:-1:1.8,atencaoCurioso:1:2.7,oculos:1:2.0,sumir:1:0.62,aparicao:1:1.2,confirmacao:1:1.8,despedida:-1:1.35")
  .split(",").map(c => c.split(":"));

app.whenReady().then(async () => {
  await wait(6500);   // deixa passar a chegada de quando o app abre (senão ela entra no meio da gravação)
  const bub = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith("bubble.html"));
  bub.webContents.on("console-message", (e) => { const m = e.message || ""; if (!/Security/.test(m)) log("console:", m); });
  const js = (s) => bub.webContents.executeJavaScript(s);
  if (process.env.FPS) { bub.showInactive(); await wait(3000); log("fps ao vivo", (await js("window.mascote.fps()")).toFixed(1)); bub.hide(); }
  // grava com a janela escondida e maior (não aparece na tela de ninguém)
  bub.setSize(520, 600);
  await wait(500);
  await js("window.mascote.manual(true)");
  let k = 0, humor = "";
  for (const [nome, lado, dur] of CENAS) {
    if (nome[0] === "@") { humor = nome.slice(1); await js(`window.mascote.humor('${humor}')`); continue; }
    await js(`window.mascote.tocar('${nome}', ${lado})`);
    const n = Math.round((+dur + (nome === "sumir" || nome === "despedida" ? 0 : 0.5)) * 30);
    for (let i = 0; i < n; i++) {
      const r = await js("window.mascote.passo(1/30)");
      if (!r) break;
      fs.writeFileSync(path.join(OUT, `q${String(k++).padStart(5, "0")}_${humor ? humor + " · " : ""}${nome}_${r.o.toFixed(3)}.png`), Buffer.from(r.img.split(",")[1], "base64"));
    }
    log(nome, "ok");
  }
  app.exit(0);
});
