// Os 238 termos cabem no card em celulares de verdade? Abre celular/www em vários tamanhos de
// tela, com as barras do Android (área segura) e com a letra do sistema aumentada, e mede se o
// texto de algum card fica cortado ou pequeno demais.
//   OUT=<pasta> npx electron -r ./fonte/testes/discreto.js fonte/testes/celular.js
const path = require("path"), fs = require("fs"), os = require("os");
const { app, BrowserWindow } = require("electron");
const RAIZ = path.join(__dirname, "../.."), OUT = process.env.OUT || os.tmpdir(), wait = (ms) => new Promise(r => setTimeout(r, ms));
app.setPath("userData", fs.mkdtempSync(path.join(os.tmpdir(), "chief-cel-")));
app.on("window-all-closed", () => {});
// largura, altura, barra de cima, barra de baixo, letra do sistema
const TELAS = [[360, 780, 32, 48, 1], [360, 780, 32, 48, 1.15], [360, 780, 32, 48, 1.3], [360, 800, 28, 24, 1], [360, 740, 24, 48, 1], [360, 640, 24, 48, 1],
  [320, 640, 24, 48, 1], [344, 882, 32, 48, 1], [384, 824, 32, 48, 1], [393, 852, 48, 24, 1], [412, 915, 40, 48, 1], [412, 915, 40, 48, 1.3]];
const termos = (arq, nome) => new Function(fs.readFileSync(path.join(RAIZ, "fonte", arq), "utf8") + ";return " + nome)();
const T = { pt: termos("terms.js", "T"), en: termos("terms_en.js", "T_EN") };

async function tela([w, h, topo, base, letra]) {
  const win = new BrowserWindow({ width: w, height: h, useContentSize: true, show: false, frame: false, webPreferences: { offscreen: true, backgroundThrottling: false } });
  const js = (s) => win.webContents.executeJavaScript(s), cdp = win.webContents.debugger;
  await win.loadFile(path.join(RAIZ, "celular/www/index.html"));
  cdp.attach("1.3");
  await cdp.sendCommand("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 2, mobile: true });
  await cdp.sendCommand("Emulation.setSafeAreaInsetsOverride", { insets: { top: topo, bottom: base } });
  const out = [];
  for (const lang of ["pt", "en"]) {
    await js(`localStorage.setItem('termo',JSON.stringify({got:{},saved:[],start:20000,seen:'x',time:'00:00',lang:'${lang}'}));location.reload()`); await wait(1500);
    // o Android multiplica todas as letras: imita isso nas regras de tamanho da página
    await js(`(()=>{const z=${letra};if(z!==1)for(const s of document.styleSheets)for(const r of [...s.cssRules].flatMap(r=>r.cssRules&&r.media?(matchMedia(r.media.mediaText).matches?[...r.cssRules]:[]):[r]))if(r.style&&/px$/.test(r.style.fontSize))r.style.fontSize=parseFloat(r.style.fontSize)*z+'px';
      document.querySelectorAll('#chief,#chief-legenda').forEach(e=>e.remove());document.querySelector('#app').className='open notr';return document.fonts.ready.then(()=>1)})()`);
    const r = await js(`(()=>{const T=${JSON.stringify(T[lang])},c=document.querySelector('.card[data-o="0"]'),x=c.querySelector('.txt'),o=[];
      document.querySelectorAll('.card:not([data-o="0"])').forEach(k=>k.remove());
      T.forEach((t,i)=>{const h=c.querySelector('h1');h.textContent=t[0];h.className=t[0].length>15?'s':'';const s=c.querySelector('.sub');s.textContent=t[1];s.hidden=!t[1];
        c.querySelector('.def').textContent=t[3];c.querySelector('.ex').textContent=t[4];window.dispatchEvent(new Event('resize'));if(window.fit)fit();
        const e=c.querySelector('.exb')||x,b=e.getBoundingClientRect(),q=x.getBoundingClientRect();
        o.push({i,nome:t[0],corta:Math.round(Math.max(x.scrollHeight-x.clientHeight,b.bottom-q.bottom)),px:parseFloat(getComputedStyle(c.querySelector('.ex')).fontSize),largo:h.scrollWidth>h.clientWidth+1,f5:c.classList.contains('f5'),rola:c.classList.contains('rola')&&(x.scrollTop=9999,x.scrollTop+x.clientHeight>=x.scrollHeight-1)})});
      return {o,alt:c.offsetHeight,vh:innerHeight,topo:getComputedStyle(document.querySelector('.col')).paddingTop}})()`);
    const ruins = r.o.filter(k => (k.corta > 1 && !k.rola) || k.largo), menor = Math.min(...r.o.map(k => k.px));
    const pior = [...r.o].sort((a, b) => b.corta - a.corta || a.px - b.px)[0];
    out.push(`CEL ${w}x${h} letra ${letra} ${lang}: cortados ${ruins.length} | rolam ${r.o.filter(k => k.rola).length} | no aperto ${r.o.filter(k => k.f5).length} | pior ${pior.nome} ${pior.corta}px | menor letra ${menor}px | card ${r.alt} | area ${r.topo}`);
    const foto = async (i, n) => { await js(`(()=>{const t=${JSON.stringify(T[lang])}[${i}],c=document.querySelector('.card[data-o="0"]'),h=c.querySelector('h1');h.textContent=t[0];h.className=t[0].length>15?'s':'';const s=c.querySelector('.sub');s.textContent=t[1];s.hidden=!t[1];c.querySelector('.def').textContent=t[3];c.querySelector('.ex').textContent=t[4];window.dispatchEvent(new Event('resize'));if(window.fit)fit()})()`); await wait(200);
      const p = await cdp.sendCommand("Page.captureScreenshot", { format: "png" }); fs.writeFileSync(path.join(OUT, n), Buffer.from(p.data, "base64")); };
    await foto(pior.i, `cel-${w}x${h}-${letra}-${lang}.png`);
    if (w === 360 && h === 780 && lang === "en") await foto(T.en.findIndex(t => /^Corporate venture/.test(t[0])), `print-${letra}.png`);
    if (ruins.length) process.exitCode = 1;
  }
  win.destroy(); return out;
}
app.whenReady().then(async () => {
  const fila = [...TELAS], tudo = [];
  await Promise.all(Array.from({ length: 6 }, async () => { for (let t; (t = fila.shift());) try { tudo.push(...await tela(t)); } catch (e) { tudo.push("CEL erro " + t + " " + e.message); process.exitCode = 1; } }));
  console.log(tudo.sort().join("\n")); app.exit(process.exitCode || 0);
});
