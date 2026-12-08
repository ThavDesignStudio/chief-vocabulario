const { app, BrowserWindow, Tray, Menu, Notification, nativeImage, ipcMain, screen, shell } = require("electron");
const { spawn } = require("child_process");
const path = require("path");
const fs = require("fs");

const isMac = process.platform === "darwin";
const LOGIN = { args: ["--hidden"] };
const W = 400;          // largura do app
const H = 800;          // altura máxima do app
const BW = 260;         // janela do mascote: o boneco ocupa o meio e a luz de fundo
const BH = 300;         // precisa de margem para se apagar antes da borda
const GAP = -66;        // o app encosta no boneco, por cima da margem transparente
// O mascote avisa quando termina de sair (mascoteFim); estes tempos são só a garantia.
const SAIDA = 2500;        // despedida
const SAIDA_OK = 7500;     // volta + joinha (+ comemoração) + despedida, depois do Entendi
const SAIDA_TRISTE = 6500; // volta + triste + afunda, quando fecha sem Entendi

let win = null;
let bubble = null;
let tray = null;
let trayLabel = "Chief · Vocabulário de negócios";
let quitting = false;
let state = "hidden";   // hidden | opening | open | closing
let hiddenAt = 0;
let badgeOn = false;
let humorNow = null;    // humor do mascote, calculado pelo app (dias seguidos / dias sem abrir)
let okPendente = false; // marcou Entendi: o mascote volta para o joinha quando o card fechar
let estudarTimer = null;
const vivo = (w) => w && !w.isDestroyed();
// para os testes (só com a pasta de dados de teste): ler o estado do main
// e clicar no mascote sem depender do mouse de verdade (se a pessoa mexer o mouse durante
// o teste, o clique simulado vira arrasto e o card não abre)
if (process.env.TERMO_DATA) global.__chief = { estado: () => ({ state, hiddenAt, drag: !!drag, okPendente }), clicar: () => clicouMascote() };

// pasta de dados separada, só para testes
if (process.env.TERMO_DATA) app.setPath("userData", process.env.TERMO_DATA);
if (!app.requestSingleInstanceLock()) app.quit();
app.on("second-instance", () => open());
if (process.platform === "win32") app.setAppUserModelId("com.thav.chief");

/* ---------- preferências (posição do círculo, círculo sempre visível) ---------- */
const prefFile = () => path.join(app.getPath("userData"), "preferencias.json");
let pref = {};
function loadPref() { try { pref = JSON.parse(fs.readFileSync(prefFile(), "utf8")) || {}; } catch { pref = {}; } if (pref.always === undefined) pref.always = false; }
function savePref() { try { fs.writeFileSync(prefFile(), JSON.stringify(pref)); } catch {} }

function openedAtLogin() {
  if (process.argv.includes("--hidden")) return true;
  try { return isMac && app.getLoginItemSettings().wasOpenedAtLogin; } catch { return false; }
}

// Na primeira vez, o app instalado passa a abrir junto com o computador.
function firstRunLogin() {
  if (!app.isPackaged) return;
  const flag = path.join(app.getPath("userData"), "configurado");
  if (fs.existsSync(flag)) return;
  try {
    app.setLoginItemSettings({ openAtLogin: true, openAsHidden: true, ...LOGIN });
    fs.writeFileSync(flag, "1");
  } catch {}
}

/* ---------- janela do app ---------- */
// ícone da janela (barra de tarefas): o do Chief. Rodando da pasta do projeto, sem isto o Windows
// mostrava o átomo do Electron; o app instalado usa o build/icon.png do electron-builder.
const ICONE = path.join(__dirname, "app", "img", "icone.png");
function createWindow() {
  win = new BrowserWindow({
    width: W, height: H, show: false, frame: false, transparent: true, backgroundColor: "#00000000", icon: ICONE,
    hasShadow: false, resizable: false, maximizable: false, fullscreenable: false, minimizable: false,
    title: "Chief · Vocabulário de negócios", autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, "preload.js"), backgroundThrottling: false, contextIsolation: true, sandbox: true },
  });
  win.loadFile(path.join(__dirname, "app", "index.html"));
  win.webContents.once("did-finish-load", () => { if (!openedAtLogin()) open(); });

  win.on("close", (e) => { if (!quitting) { e.preventDefault(); collapse(); } });
  // clicar fora fecha, como um painel
  win.on("blur", () => { if (state === "open") collapse(); });
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// Coloca o app ao lado do círculo e devolve o ponto de onde a animação nasce.
function place() {
  const hasB = bubble && bubble.isVisible();
  const ref = hasB ? bubble.getBounds() : null;
  const area = screen.getDisplayNearestPoint(ref ? { x: ref.x, y: ref.y } : screen.getCursorScreenPoint()).workArea;
  const h = Math.min(H, area.height - 24);
  let x, y, ox, oy;
  if (ref) {
    const cx = ref.x + ref.width / 2, cy = ref.y + ref.height / 2;
    const right = cx > area.x + area.width / 2;
    x = right ? ref.x - GAP - W : ref.x + ref.width + GAP;
    x = clamp(x, area.x + 8, area.x + area.width - W - 8);
    y = clamp(Math.round(cy - h / 2), area.y + 12, area.y + area.height - h - 12);
    ox = clamp(cx - x, 0, W); oy = clamp(cy - y, 0, h);
  } else {
    x = Math.round(area.x + (area.width - W) / 2); y = Math.round(area.y + (area.height - h) / 2);
    ox = W / 2; oy = 0;
  }
  win.setBounds({ x: Math.round(x), y: Math.round(y), width: W, height: h });
  return { x: Math.round(ox), y: Math.round(oy) };
}

let readyTimer = null;
function open() {
  if (!win) return;
  if (state === "open" || state === "opening") { win.show(); win.focus(); return; }
  state = "opening";
  okPendente = false;
  clearTimeout(estudarTimer);
  const o = place();
  if (bubble && bubble.isVisible()) bubble.webContents.send("calm");
  win.webContents.send("reveal", { x: o.x, y: o.y });
  clearTimeout(readyTimer);
  readyTimer = setTimeout(reveal, 400); // se a página demorar, mostra assim mesmo
}
function reveal() {
  clearTimeout(readyTimer);
  if (state !== "opening") return;
  win.show(); win.focus();
  setTimeout(() => { if (state === "opening") state = "open"; }, 250);
}
function collapse() {
  if (!win || state === "hidden" || state === "closing") return;
  state = "closing";
  win.webContents.send("collapse");
  setTimeout(hideNow, 700); // garantia
}
function hideNow() {
  if (state !== "closing") return;
  win.hide(); state = "hidden"; hiddenAt = Date.now();
  // o termo foi visto. Com Entendi, o mascote volta para o joinha e vai embora. Sem
  // Entendi, com o termo do dia ainda pendente (badge), ele volta triste. No modo
  // sempre visível, ele fica no canto depois.
  if (bubble && bubble.isVisible() && !drag) {
    const tchau = (ms) => setTimeout(() => { if (vivo(bubble) && state === "hidden" && !pref.always) bubble.hide(); }, ms);
    if (okPendente) { okPendente = false; bubble.webContents.send("ok", { fica: !!pref.always }); tchau(SAIDA_OK); }
    else if (badgeOn) { bubble.webContents.send("triste", { fica: !!pref.always }); tchau(SAIDA_TRISTE); }
    else if (pref.always) bubble.webContents.send("voltar");
    else { bubble.webContents.send("leave"); tchau(SAIDA); }
  }
}
function toggle() {
  if (state === "open" || state === "opening") collapse();
  else if (state === "hidden" && Date.now() - hiddenAt > 350) open();
}

ipcMain.on("ready", reveal);
ipcMain.on("hide", () => { if (state !== "hidden") { state = "closing"; hideNow(); } });
ipcMain.on("show", () => open());

/* ---------- círculo flutuante ---------- */
function bubbleStart() {
  const area = screen.getPrimaryDisplay().workArea;
  const p = pref.pos;
  if (p) {
    const a = screen.getDisplayNearestPoint(p).workArea;
    return { x: clamp(p.x, a.x, a.x + a.width - BW), y: clamp(p.y, a.y, a.y + a.height - BH) };
  }
  // padrão: canto superior direito (ele flutua lá em cima)
  return { x: area.x + area.width - BW - 4, y: area.y + 4 };
}
function createBubble() {
  const p = bubbleStart();
  bubble = new BrowserWindow({
    x: p.x, y: p.y, width: BW, height: BH, show: false, frame: false, transparent: true, backgroundColor: "#00000000",
    hasShadow: false, resizable: false, maximizable: false, minimizable: false, fullscreenable: false,
    skipTaskbar: true, focusable: false, alwaysOnTop: true, title: "Chief",
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, sandbox: true },
  });
  bubble.setAlwaysOnTop(true, "floating");
  bubble.setIgnoreMouseEvents(true, { forward: true }); // só o boneco recebe clique; o resto passa adiante
  if (isMac) bubble.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  bubble.loadFile(path.join(__dirname, "app", "bubble.html"));
  bubble.webContents.on("did-finish-load", () => { bubble.webContents.send("badge", badgeOn); if (humorNow) bubble.webContents.send("humor", humorNow); if (themeNow) bubble.webContents.send("theme", themeNow); if (pref.always) bubble.showInactive(); });
}

let drag = null;
ipcMain.on("bdown", () => {
  if (!bubble) return;
  const c = screen.getCursorScreenPoint(), [bx, by] = bubble.getPosition();
  drag = { cx: c.x, cy: c.y, bx, by, moved: false, t: setInterval(() => {
    const p = screen.getCursorScreenPoint(), dx = p.x - drag.cx, dy = p.y - drag.cy;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    if (!drag.moved) { drag.moved = true; if (state !== "hidden") collapse(); }
    const a = screen.getDisplayNearestPoint(p).workArea;
    bubble.setPosition(clamp(drag.bx + dx, a.x, a.x + a.width - BW), clamp(drag.by + dy, a.y, a.y + a.height - BH));
  }, 12) };
});
ipcMain.on("bup", () => {
  if (!drag) return;
  clearInterval(drag.t);
  const moved = drag.moved; drag = null;
  if (moved) { const [x, y] = bubble.getPosition(); pref.pos = { x, y }; savePref(); }
  else clicouMascote();
});
function clicouMascote() {
  if (state === "hidden" && bubble.isVisible()) estudar();
  else toggle();
}
ipcMain.on("bmenu", () => { if (tray) tray.popUpContextMenu(trayMenu()); else trayMenu().popup(); });
// clicou no mascote: ele põe os óculos, some e pede para abrir (com garantia, se não responder)
function estudar() {
  if (!vivo(bubble)) return open();
  bubble.webContents.send("estudar");
  clearTimeout(estudarTimer);
  estudarTimer = setTimeout(open, 5500);
}
ipcMain.on("abrir", () => { clearTimeout(estudarTimer); open(); });
ipcMain.on("bignore", (_e, on) => { if (bubble && !drag) bubble.setIgnoreMouseEvents(on, { forward: true }); });
// marcou "Entendi": o card fecha e o mascote volta fazendo joinha
ipcMain.on("ok", () => { if (state !== "open" && state !== "opening") return; okPendente = true; setTimeout(collapse, 550); });
// o mascote acompanha o cursor com o olhar
const cursorTimer = setInterval(() => {
  if (!vivo(bubble) || !bubble.isVisible()) return;
  const c = screen.getCursorScreenPoint(), b = bubble.getBounds();
  bubble.webContents.send("cursor", { x: c.x - (b.x + b.width / 2), y: c.y - (b.y + b.height / 2) });
}, 50);
ipcMain.on("badge", (_e, on) => { badgeOn = on; if (bubble) bubble.webContents.send("badge", on); });
ipcMain.on("humor", (_e, m) => { humorNow = m; if (bubble) bubble.webContents.send("humor", m); });
// o mascote terminou de sair: esconde a janela dele
ipcMain.on("mascoteFim", () => { if (vivo(bubble) && state === "hidden" && !pref.always) bubble.hide(); });
let themeNow = null;
ipcMain.on("theme", (_e, v) => { themeNow = v; if (bubble) bubble.webContents.send("theme", v); });

// chegou o horário: o mascote aparece, acena e fica chamando
ipcMain.on("call", () => {
  if (!bubble || pref.pausado) return;   // mascote pausado: o termo continua no app, ele não aparece
  bubble.showInactive();
  bubble.webContents.send("arrive");
});

function setAlways(on) {
  pref.always = on; savePref();
  if (!bubble) return;
  if (on) { bubble.showInactive(); bubble.webContents.send("arrive"); bubble.webContents.send("calm"); }
  else if (state === "hidden") { bubble.webContents.send("leave"); setTimeout(() => { if (vivo(bubble) && !pref.always) bubble.hide(); }, SAIDA); }
}

/* ---------- desativar: pausar o mascote ou desinstalar o app ---------- */
function pausar(on) {
  pref.pausado = !!on; savePref();
  if (on && vivo(bubble) && bubble.isVisible() && state === "hidden") {
    bubble.webContents.send("leave");
    setTimeout(() => { if (vivo(bubble) && pref.pausado) bubble.hide(); }, SAIDA);
  }
  if (!on && pref.always && vivo(bubble)) { bubble.showInactive(); bubble.webContents.send("arrive"); bubble.webContents.send("calm"); }
  if (tray) tray.setContextMenu(trayMenu());
}

// Desinstala de verdade só no app instalado. No Windows chama o desinstalador do NSIS
// (ele também apaga os dados: nsis.deleteAppDataOnUninstall); no Mac manda o app para a
// Lixeira e apaga os dados. Rodando da pasta do projeto, só desliga o "abrir com o
// computador" e avisa que nada foi apagado.
async function desinstalar() {
  try { app.setLoginItemSettings({ openAtLogin: false, openAsHidden: true, ...LOGIN }); } catch {}
  if (!app.isPackaged) return { ok: true, teste: true };
  try {
    if (process.platform === "win32") {
      const dir = path.dirname(process.execPath);
      const un = fs.readdirSync(dir).find(f => /^Uninstall .*\.exe$/i.test(f));
      if (!un) return { ok: false, erro: "Não achei o desinstalador. Use Configurações > Apps do Windows." };
      setTimeout(() => {
        spawn(path.join(dir, un), ["/S"], { detached: true, stdio: "ignore" }).unref();
        quitting = true; app.quit();
      }, 2600);   // dá tempo do mascote se despedir
      return { ok: true };
    }
    if (isMac) {
      const pacote = path.resolve(process.execPath, "../../..");
      setTimeout(async () => {
        try { if (pacote.endsWith(".app")) await shell.trashItem(pacote); } catch {}
        try { fs.rmSync(app.getPath("userData"), { recursive: true, force: true }); } catch {}
        quitting = true; app.quit();
      }, 2600);
      return { ok: true };
    }
    return { ok: false, erro: "Desinstale pelo gerenciador de apps do sistema." };
  } catch (e) { return { ok: false, erro: String(e.message || e) }; }
}
ipcMain.handle("desativar", async (_e, acao) => {
  if (acao === "pausar") pausar(true);
  else if (acao === "reativar") pausar(false);
  else if (acao === "desinstalar") {
    const r = await desinstalar();
    if (r.ok && vivo(bubble)) { bubble.showInactive(); bubble.webContents.send("adeus"); }
    return r;
  }
  return { pausado: !!pref.pausado };
});

/* ---------- barra de menus / bandeja ---------- */
function trayMenu() {
  const login = app.getLoginItemSettings(LOGIN).openAtLogin;
  return Menu.buildFromTemplate([
    { label: trayLabel, click: () => open() },
    { type: "separator" },
    { label: "Chief sempre visível", type: "checkbox", checked: !!pref.always, enabled: !pref.pausado, click: (item) => setAlways(item.checked) },
    { label: "Pausar o Chief", type: "checkbox", checked: !!pref.pausado, click: (item) => pausar(item.checked) },
    {
      label: "Abrir com o computador", type: "checkbox", checked: login,
      click: (item) => { app.setLoginItemSettings({ openAtLogin: item.checked, openAsHidden: true, ...LOGIN }); if (tray) tray.setContextMenu(trayMenu()); },
    },
    { type: "separator" },
    { label: "Desativar ou desinstalar…", click: () => { open(); setTimeout(() => vivo(win) && win.webContents.send("telaAdeus"), 450); } },
    { label: "Sair", click: () => { quitting = true; app.quit(); } },
  ]);
}

// ícone da bandeja: o Chief (Windows) ou a silhueta da cabeça dele (Mac, imagem "template",
// o sistema pinta conforme a barra). Gerados por mascote/blender/icone_montar.py.
const iconeBandeja = () => {
  const img = nativeImage.createFromPath(path.join(__dirname, "app", "img", isMac ? "bandejaTemplate.png" : "bandeja.png"));
  if (isMac) img.setTemplateImage(true);
  return img;
};
ipcMain.on("tray", (_e, { label }) => {
  const img = iconeBandeja();
  trayLabel = label || trayLabel;
  if (!tray) {
    tray = new Tray(img);
    tray.on("click", () => { if (!isMac) toggle(); });
  } else tray.setImage(img);
  tray.setToolTip(trayLabel);
  tray.setContextMenu(trayMenu());
});

ipcMain.on("notify", (_e, { title, body }) => {
  if (!Notification.isSupported()) return;
  const n = new Notification({ title: "Chief · " + title, body });
  n.on("click", () => open());
  n.show();
});

app.whenReady().then(() => {
  loadPref();
  if (isMac && !app.isPackaged && app.dock) app.dock.setIcon(ICONE);
  firstRunLogin();
  createWindow();
  createBubble();
  app.on("activate", () => open());
  screen.on("display-removed", () => { if (bubble) { const p = bubbleStart(); bubble.setPosition(p.x, p.y); } });
});

app.on("before-quit", () => { quitting = true; clearInterval(cursorTimer); });
app.on("window-all-closed", (e) => e.preventDefault());
