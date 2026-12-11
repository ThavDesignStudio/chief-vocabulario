// Confere todos os termos no card de verdade: põe cada um no card da frente, roda o fit()
// e vê se o texto ainda estoura, em duas alturas de janela (tela comum e notebook baixo).
// Salva foto dos casos mais apertados.
//   [EN=1] OUT=<pasta> APPDIR=<pasta do projeto> TERMO_DATA=<pasta temporária e vazia> npx electron fonte/testes/cards.js
const path = require("path"), fs = require("fs");
const { app, BrowserWindow } = require("electron");
const OUT = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
require(path.join(process.env.APPDIR, "main.js"));

app.whenReady().then(async () => {
  await wait(2500);
  const win = BrowserWindow.getAllWindows().find(w => w.webContents.getURL().endsWith("index.html"));
  const js = (s) => win.webContents.executeJavaScript(s);
  await js(`document.querySelector('#tok').click()`); await wait(600);
  await js(`document.fonts.ready`);
  // os termos e as categorias ficam num bloco da página: manda daqui
  // EN=1 confere os textos em inglês
  const T = process.env.EN ? new Function(fs.readFileSync(path.join(process.env.APPDIR, "fonte/terms_en.js"), "utf8") + ";return T_EN")()
    : new Function(fs.readFileSync(path.join(process.env.APPDIR, "fonte/terms.js"), "utf8") + ";return T")();
  const CAT = { fin: "Finanças", mkt: "Marketing", ven: "Vendas", est: "Estratégia", ges: "Gestão", sta: "Startups", dad: "Métricas", tec: "Tecnologia" };
  await js(`window.T=${JSON.stringify(T)};window.CAT=${JSON.stringify(CAT)};1`);
  const n = T.length;
  const todos = [];
  for (const H of [800, 704, 660]) {
    const b = win.getBounds(); win.setBounds({ ...b, height: H }); await wait(400);
    for (let i = 0; i < n; i++) {
      const r = await js(`(()=>{const t=T[${i}],c=document.querySelector('.card[data-o="0"]');
        c.querySelector('.chip').textContent=CAT[t[2]];
        const h=c.querySelector('h1');h.textContent=t[0];h.className=t[0].length>15?'s':'';
        const sb=c.querySelector('.sub');sb.textContent=t[1];sb.hidden=!t[1];
        c.querySelector('.def').textContent=t[3];c.querySelector('.ex').textContent=t[4];
        fit();
        const x=c.querySelector('.txt'),lh=parseFloat(getComputedStyle(h).lineHeight)||parseFloat(getComputedStyle(h).fontSize);
        const nivel=['f3','f2','f1'].find(f=>c.classList.contains(f))||'-';
        return {i:${i},nome:t[0],nivel,sobra:x.clientHeight-x.scrollHeight,linhasTitulo:Math.round(h.getBoundingClientRect().height/lh),
          largo:h.scrollWidth>h.clientWidth+1}})()`);
      r.H = H; todos.push(r);
    }
  }
  const ruins = todos.filter(r => r.sobra < -1 || r.linhasTitulo > 2 || r.largo);
  const apertados = todos.filter(r => r.H === 660).sort((a, b) => a.sobra - b.sobra).slice(0, 6);
  console.log("CARDS total", n, "| f3 em 800:", todos.filter(r => r.H === 800 && r.nivel === "f3").length, "| f3 em 660:", todos.filter(r => r.H === 660 && r.nivel === "f3").length);
  console.log("CARDS com problema:", JSON.stringify(ruins, null, 0));
  console.log("CARDS mais apertados (660):", JSON.stringify(apertados.map(r => [r.i, r.nome, r.nivel, r.sobra, r.linhasTitulo])));
  // fotos: os 4 mais apertados na altura baixa e um título longo
  const fotos = [...apertados.slice(0, 4).map(r => r.i), ...todos.filter(r => r.H === 660).sort((a, b) => b.linhasTitulo - a.linhasTitulo).slice(0, 2).map(r => r.i)];
  for (const i of [...new Set(fotos)]) {
    await js(`(()=>{const t=T[${i}],c=document.querySelector('.card[data-o="0"]');c.querySelector('.chip').textContent=CAT[t[2]];
      const h=c.querySelector('h1');h.textContent=t[0];h.className=t[0].length>15?'s':'';const sb=c.querySelector('.sub');sb.textContent=t[1];sb.hidden=!t[1];
      c.querySelector('.def').textContent=t[3];c.querySelector('.ex').textContent=t[4];fit()})()`);
    await wait(250);
    fs.writeFileSync(`${OUT}/card-${i}.png`, (await win.webContents.capturePage()).toPNG());
  }
  app.exit(0);
});
