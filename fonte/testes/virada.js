// Virada do dia com o app aberto (escondido, como no dia a dia): o horário do termo é
// marcado para daqui a ~2 minutos e o termo de "hoje" já foi visto. Quando o relógio passa
// do horário, o app tem de trocar o termo da frente, contar mais um dia, acender o aviso
// e chamar o mascote, sozinho, sem ninguém mexer.
//   APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária e vazia> npx electron fonte/testes/virada.js
const path = require("path");
const { app, BrowserWindow } = require("electron");
const wait = (ms) => new Promise(r => setTimeout(r, ms));
require(path.join(process.env.APPDIR, "main.js"));
const t0 = Date.now(), log = (...a) => console.log("VIRADA", String(Math.round((Date.now() - t0) / 1000)).padStart(4) + "s", ...a);

app.whenReady().then(async () => {
  await wait(3000);
  const all = BrowserWindow.getAllWindows();
  const win = all.find(w => w.webContents.getURL().endsWith("index.html"));
  const bub = all.find(w => w.webContents.getURL().endsWith("bubble.html"));
  const js = (w, s) => w.webContents.executeJavaScript(s);
  bub.webContents.on("ipc-message", () => {});
  const enviados = [];
  const send = bub.webContents.send.bind(bub.webContents);
  bub.webContents.send = (ch, ...a) => { if (ch !== "cursor") enviados.push(ch); return send(ch, ...a); };

  await js(win, `document.querySelector('#tok').click()`); await wait(400);
  await js(win, `document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}))`); await wait(1000);

  // horário: daqui a 2 minutos cheios (o "dia do termo" de agora ainda é o de ontem)
  const alvo = new Date(Date.now() + 120000); alvo.setSeconds(0, 0);
  const hhmm = String(alvo.getHours()).padStart(2, "0") + ":" + String(alvo.getMinutes()).padStart(2, "0");
  const [h, m] = hhmm.split(":").map(Number);
  const dia = new Date(Date.now() - (h * 60 + m) * 6e4);
  const key = dia.getFullYear() + "-" + (dia.getMonth() + 1) + "-" + dia.getDate();
  const dn = Math.floor(Date.UTC(dia.getFullYear(), dia.getMonth(), dia.getDate()) / 864e5);
  await js(win, `const l=JSON.parse(localStorage.getItem('termo'));l.time='${hhmm}';l.seen='${key}';l.seenDay=${dn};l.start=${dn - 4};localStorage.setItem('termo',JSON.stringify(l));location.reload()`);
  await wait(2500);

  const foto = () => js(win, `(()=>{const c=document.querySelector('.card[data-o="0"]');return {termo:c.querySelector('h1').textContent,dia:c.querySelector('.cnt').textContent,hint:document.querySelector('#hint').textContent}})()`);
  const antes = await foto();
  log("horário do termo", hhmm, "| agora", new Date().toTimeString().slice(0, 8));
  log("antes:", JSON.stringify(antes), "| mascote visível", bub.isVisible(), "| app visível", win.isVisible());
  enviados.length = 0;

  let virou = null;
  const limite = alvo.getTime() + 45000;
  while (Date.now() < limite) {
    await wait(1000);
    const agora = await foto();
    if (agora.termo !== antes.termo && !virou) {
      virou = Date.now();
      log("TROCOU o termo", ((virou - alvo.getTime()) / 1000).toFixed(0) + "s depois do horário:", JSON.stringify(agora));
    }
    if (virou && bub.isVisible()) break;
  }
  await wait(2500);
  const estado = await js(bub, "window.mascote && window.mascote.estado()");
  const depois = await foto();
  log("depois:", JSON.stringify(depois));
  log("mascote visível", bub.isVisible(), "| estado", estado, "| mensagens ao mascote", enviados.join(", "));
  const ok = virou && depois.termo !== antes.termo && depois.dia !== antes.dia && bub.isVisible() && enviados.includes("arrive") && enviados.includes("badge");
  log(ok ? "OK: a virada funcionou sozinha" : "FALHOU");
  app.exit(0);
});
