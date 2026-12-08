const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs");
const out = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
app.on("window-all-closed",()=>{});
app.whenReady().then(async () => {
  const win = new BrowserWindow({ width: 400, height: 800, show: false, backgroundColor: "#000000" });
  await win.loadFile(path.join(process.cwd(), "app/index.html")); await wait(800);
  const js = (s) => win.webContents.executeJavaScript(s);
  await js(`localStorage.clear();location.reload()`); await wait(1300);
  await js(`const st=document.createElement('style');st.textContent='.in{animation:none!important}';document.head.append(st)`); await wait(200);
  fs.writeFileSync(`${out}/padrao-app.png`, (await win.webContents.capturePage()).toPNG());
  await js(`localStorage.clear()`);
  const b = new BrowserWindow({ width: 66, height: 66, show: false, transparent: true, frame: false, backgroundColor: "#00000000" });
  await b.loadFile(path.join(process.cwd(), "app/bubble.html")); await wait(600);
  await b.webContents.executeJavaScript(`document.getElementById('dot').classList.add('on')`); await wait(400);
  fs.writeFileSync(`${out}/padrao-circulo.png`, (await b.webContents.capturePage()).toPNG());
  app.exit(0);
});
