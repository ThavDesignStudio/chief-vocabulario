// Ponte do celular (Android / iPhone, via Capacitor). Faz dentro do app o papel que o main.js
// faz no computador: entrega à página o mesmo objeto window.glos e põe o Chief 3D por cima da
// tela, num quadro (chief.html) com o mesmo motor do desktop (mascote/mascote.js).
//
// Ritual no celular: no horário chega um aviso do próprio aparelho (sem servidor). Abriu o app
// com o termo do dia ainda não visto: o Chief aparece no meio da tela e acena; tocou nele, ele
// põe os óculos e o card nasce dele. Entendi: o card fecha, ele volta, faz joinha e vai embora,
// e o card abre de novo. Termo já visto: o app abre direto no card.
// Carregado antes do script da página (fonte/gerar.js o coloca no index.html do celular).
(() => {
  const CAP = window.Capacitor, P = (CAP && CAP.Plugins) || {}, AVISO = P.LocalNotifications, APP = P.App;
  const EN = () => { let l; try { l = (JSON.parse(localStorage.getItem("termo") || "{}") || {}).lang; } catch (e) {} return l ? l === "en" : !/^pt/i.test(navigator.language || "pt"); };
  const SAIDA_OK = 7500, SAIDA_OK_GARANTIA = 9000;

  const WEB = document.documentElement.classList.contains("web");   // navegador: vitrine.js põe os botões em volta
  const VT = WEB ? (window.chiefVitrine = {}) : null;

  let pref = {};
  try { pref = JSON.parse(localStorage.getItem("chief-cel") || "{}") || {}; } catch (e) { pref = {}; }
  const salvaPref = () => { try { localStorage.setItem("chief-cel", JSON.stringify(pref)); } catch (e) {} };

  const ouvintes = {};
  const on = (n) => (cb) => { (ouvintes[n] = ouvintes[n] || []).push(cb); };
  const emitir = (n, v) => (ouvintes[n] || []).forEach((f) => f(v));

  /* ---------- o Chief: quadro com o motor 3D ---------- */
  const css = document.createElement("style");
  css.textContent = `
    :root{--cw:min(100vw,440px);--ch:calc(var(--cw) * 300 / 260);--ct:calc(env(safe-area-inset-top) + 6vh)}
    #chief{position:fixed;left:50%;top:var(--ct);width:var(--cw);height:var(--ch);transform:translateX(-50%);
      border:0;background:transparent;z-index:60;opacity:0;pointer-events:none;transition:opacity .25s}
    #chief.on{opacity:1;pointer-events:auto}
    #chief.on.mudo{pointer-events:none}
    #chief-legenda{position:fixed;left:0;right:0;top:calc(var(--ct) + var(--ch) * .86);z-index:59;text-align:center;
      opacity:0;transform:translateY(8px);transition:opacity .5s,transform .5s;pointer-events:none;font-family:Inter,system-ui,sans-serif}
    #chief-legenda.on{opacity:1;transform:none;transition-delay:1.2s}
    #chief-legenda b{display:block;font-size:24px;font-weight:500;letter-spacing:-.05em;color:#00131F}
    #chief-legenda span{display:block;margin-top:6px;font-size:14px;letter-spacing:-.02em;color:#b18c54}
    @media(max-height:700px){:root{--ct:calc(env(safe-area-inset-top) + 2vh)}}`;
  document.head.append(css);
  const quadro = document.createElement("iframe");
  quadro.id = "chief"; quadro.src = "chief.html"; quadro.title = "Chief"; quadro.setAttribute("aria-label", "Chief: abrir o termo de hoje");
  const legenda = document.createElement("div");
  legenda.id = "chief-legenda";
  const textoLegenda = () => { legenda.innerHTML = EN() ? "<b>Today’s term is here</b><span>Tap Chief</span>" : "<b>Chegou o termo de hoje</b><span>Toque no Chief</span>"; };
  textoLegenda();
  document.body.append(quadro, legenda);

  let chiefPronto = false, fila = [];
  const paraChief = (n, v) => { if (chiefPronto) quadro.contentWindow.chiefEvento(n, v); else fila.push([n, v]); };
  let escondeTimer = null;
  const mostrarChief = (v) => { clearTimeout(escondeTimer); quadro.classList.remove("mudo"); quadro.classList.toggle("on", !!v); if (VT && VT.aoMudar && !v) VT.aoMudar(false); };
  // o card vai abrir: o quadro para de receber toques na hora e some depois da animação de saída dele
  const tirarChief = () => { if (VT && VT.aoMudar) VT.aoMudar(false); quadro.classList.add("mudo"); clearTimeout(escondeTimer); escondeTimer = setTimeout(() => quadro.classList.remove("on", "mudo"), 700); };
  const chiefVisivel = () => quadro.classList.contains("on");

  /* ---------- a máquina de estados do main.js, sem janelas ---------- */
  let state = "hidden", okPendente = false, chamou = false, readyTimer = null, estudarTimer = null, saidaTimer = null;
  let humorNow = null, ultimaLista = null, humorTeste = null;

  // ponto de onde o card nasce: o meio do Chief (ou o alto da tela, quando ele não está)
  function origem() {
    if (!chiefVisivel()) return { x: innerWidth / 2, y: 0 };
    const r = quadro.getBoundingClientRect();
    return { x: Math.round(r.left + r.width / 2), y: Math.round(r.top + r.height * 0.45) };
  }
  function open() {
    if (state === "open" || state === "opening") return;
    state = "opening"; okPendente = false;
    clearTimeout(estudarTimer); clearTimeout(saidaTimer);
    legenda.classList.remove("on");
    const o = origem();
    if (chiefVisivel()) { paraChief("calm"); tirarChief(); }
    if (VT) { humorTeste = null; if (VT.aoAbrir) VT.aoAbrir(); }
    emitir("reveal", o);
    clearTimeout(readyTimer); readyTimer = setTimeout(reveal, 400);
  }
  function reveal() {
    clearTimeout(readyTimer);
    if (state !== "opening") return;
    setTimeout(() => { if (state === "opening") state = "open"; }, 250);
  }
  function collapse() {
    if (state === "hidden" || state === "closing") return;
    state = "closing"; emitir("collapse"); setTimeout(hideNow, 700);
  }
  function hideNow() {
    if (state !== "closing") return;
    state = "hidden";
    if (humorTeste) { okPendente = false; chegar(); return; }
    if (okPendente) {                       // Entendi: ele volta, faz joinha e vai embora; o card abre de novo
      okPendente = false; mostrarChief(true); paraChief("ok", { fica: false });
      clearTimeout(saidaTimer); saidaTimer = setTimeout(chiefSaiu, SAIDA_OK_GARANTIA);
    } else setTimeout(open, 200);           // no celular o app não fica vazio: volta para o card
  }
  function chiefSaiu() { clearTimeout(saidaTimer); mostrarChief(false); if (state === "hidden") open(); }
  function estudar() {                     // tocou no Chief: óculos, some, o card abre
    legenda.classList.remove("on");
    paraChief("estudar");
    clearTimeout(estudarTimer); estudarTimer = setTimeout(open, 5500);
  }

  // ele aparece no meio da tela e acena
  function chegar() {
    clearTimeout(saidaTimer); clearTimeout(estudarTimer);
    if (humorTeste) paraChief("humor", { h: humorTeste });
    mostrarChief(true); textoLegenda(); legenda.classList.add("on"); paraChief("arrive");
    if (VT && VT.aoMudar) VT.aoMudar(true);
  }
  if (VT) {
    VT.ingles = EN;
    VT.estudar = () => { if (state === "hidden" && chiefVisivel()) { if (VT.aoMudar) VT.aoMudar(false); estudar(); } };
    VT.chamar = (h) => { humorTeste = h; if (state === "hidden") chegar(); else if (state !== "closing") collapse(); };
    VT.idioma = () => { textoLegenda(); if (VT.aoIdioma) VT.aoIdioma(); };
  }

  // o quadro do Chief conversa com a página por aqui
  window.chiefPonte = {
    pronto() { chiefPronto = true; const f = fila; fila = []; f.forEach(([n, v]) => quadro.contentWindow.chiefEvento(n, v)); },
    daCrianca(n) {
      if (n === "bup" && state === "hidden" && chiefVisivel()) { if (VT && VT.aoMudar) VT.aoMudar(false); estudar(); }
      else if (n === "abrir") { clearTimeout(estudarTimer); open(); }
      else if (n === "fim") chiefSaiu();
    },
  };

  /* ---------- avisos no horário (do próprio aparelho) ---------- */
  async function agendar(lista) {
    if (lista) ultimaLista = lista;
    if (!AVISO) return;
    try {
      let p = await AVISO.checkPermissions();
      if (p.display !== "granted" && !pref.pediuAviso) { pref.pediuAviso = 1; salvaPref(); p = await AVISO.requestPermissions(); }
      const pend = await AVISO.getPending();
      if (pend.notifications.length) await AVISO.cancel({ notifications: pend.notifications.map((n) => ({ id: n.id })) });
      if (p.display !== "granted" || pref.pausado || !ultimaLista) return;
      await AVISO.schedule({
        notifications: ultimaLista.map((x, i) => ({
          id: 100 + i, title: "Chief", body: (EN() ? "Today’s term: " : "Chegou o termo de hoje: ") + x.termo,
          schedule: { at: new Date(x.quando), allowWhileIdle: true }, smallIcon: "ic_stat_chief", iconColor: "#00131F",
        })),
      });
    } catch (e) { console.warn("avisos", e); }
  }

  /* ---------- o window.glos que a página espera ---------- */
  window.glos = {
    platform: "celular",
    notify: () => {},
    show: () => open(),
    tray: () => {},
    agendar,
    ready: reveal,
    hide: () => { if (state !== "hidden") { state = "closing"; hideNow(); } },
    badge: () => {},
    call: () => {
      chamou = true;
      if (state !== "hidden") return;
      chegar();
    },
    ok: () => { if (state !== "open" && state !== "opening") return; okPendente = true; setTimeout(collapse, 550); },
    humor: (m) => { humorNow = m; if (!humorTeste) paraChief("humor", m); },
    theme: () => {},
    desativar: async (acao) => {
      if (acao === "pausar") { pref.pausado = true; salvaPref(); await agendar(); }
      else if (acao === "reativar") { pref.pausado = false; salvaPref(); await agendar(); }
      return { pausado: !!pref.pausado };
    },
    onTelaAdeus: () => {},
    onReveal: on("reveal"),
    onCollapse: on("collapse"),
  };

  // abriu o app e não havia nada para o Chief chamar (termo já visto, ou primeira vez): abre o card
  addEventListener("load", () => setTimeout(() => { if (!chamou && state === "hidden") { if (WEB) chegar(); else open(); } }, 500));

  // voltou para o app num dia novo, com o termo ainda não visto: recomeça para o Chief chamar
  const chaveHoje = () => {
    let ls = {}; try { ls = JSON.parse(localStorage.getItem("termo") || "{}") || {}; } catch (e) {}
    const [h, m] = (ls.time || "08:00").split(":").map(Number), d = new Date(Date.now() - (h * 60 + m) * 6e4);
    return { visto: ls.seen, hoje: d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(), tem: !!ls.time };
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const k = chaveHoje();
    if (k.tem && k.visto !== k.hoje) location.reload();
  });

  // botão voltar do Android: fecha o menu aberto; senão, manda o app para o fundo
  if (APP) APP.addListener("backButton", () => {
    if (document.querySelector(".veil.open")) document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape" }));
    else APP.minimizeApp();
  });
})();
