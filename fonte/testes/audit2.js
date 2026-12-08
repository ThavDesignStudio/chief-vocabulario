const { app, BrowserWindow } = require("electron");
const path = require("path"), fs = require("fs");
const out = process.env.OUT, wait = (ms) => new Promise(r => setTimeout(r, ms));
app.on("window-all-closed",()=>{});
app.whenReady().then(async () => {
  const shots = async (h, pre, list) => {
    const win = new BrowserWindow({ width: 400, height: h, show: false, backgroundColor: "#000000" });
    await win.loadFile(path.join(process.cwd(), "app/index.html")); await wait(1000);
    const js = (s) => win.webContents.executeJavaScript(s);
    await js(`localStorage.clear();const st=document.createElement('style');st.textContent='.in{animation:none!important}';document.head.append(st)`);
    await win.webContents.reload(); await wait(1000);
    await js(`const st=document.createElement('style');st.textContent='.in{animation:none!important}';document.head.append(st)`);
    for (const [name, code, ms] of list) { if (code) await js(code); await wait(ms || 700);
      fs.writeFileSync(`${out}/${pre}${name}.png`, (await win.webContents.capturePage()).toPNG()); }
    win.destroy();
  };
  const C0 = `document.querySelector('.card[data-o="0"]')`;
  await shots(800, "", [
    ["01-hoje", ""],
    ["02-entendido-salvo", `${C0}.querySelector('.got').click();${C0}.querySelector('.sv').click()`, 400],
    ["03-toast", `${C0}.querySelector('.cp').click()`, 250],
    ["04-ontem", `document.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowDown'}))`, 1200],
    ["05-6dias", `document.querySelector('#pd button:last-child').click()`, 1200],
    ["06-menu-salvos", `document.querySelector('#menu').click()`, 400],
    ["07-longo", `document.querySelector('#close').click();document.querySelector('#home').click();setTimeout(()=>{const c=${C0};c.querySelector('h1').textContent='Fluxo de caixa descontado';c.querySelector('h1').className='s';c.querySelector('.sub').textContent='Discounted Cash Flow (DCF)';c.querySelector('.sub').hidden=false;c.querySelector('.def').textContent='Método de avaliação que estima quanto vale um negócio hoje somando o dinheiro que ele vai gerar no futuro, trazido a valor presente por uma taxa de desconto.';c.querySelector('.ex').textContent='Uma startup que deve gerar R$ 1 milhão por ano vale menos hoje do que a soma simples desses valores.';dispatchEvent(new Event('resize'))},1100)`, 1600],
  ]);
  await shots(800, "", [["08-menu-vazio", `document.querySelector('#menu').click()`, 400]]);
  await shots(700, "", [["09-baixa-700", ""]]);
  for (const t of ["lavanda","oceano","pessego","salvia","aurora","pb"])
    await shots(800, "t-", [[t, `localStorage.setItem('termo',JSON.stringify({theme:'${t}'}));location.reload()`, 1300]]);
  app.exit(0);
});
