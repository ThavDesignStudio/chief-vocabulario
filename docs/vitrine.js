// Só na versão do navegador (docs/): voltar ao site, "Clique aqui", bandeiras e os humores do Chief.
// Carregado depois da ponte.js e antes do script da página (fonte/gerar.js o coloca em docs/index.html).
(() => {
  const SITE = "https://eliezermedina.com/#gifts/chief";
  // primeira visita: entra direto no Chief, com o termo às 08:00 (o horário continua no menu)
  let ls = {};
  try { ls = JSON.parse(localStorage.getItem("termo") || "{}") || {}; } catch (e) { ls = {}; }
  if (!ls.time) { ls.time = "08:00"; try { localStorage.setItem("termo", JSON.stringify(ls)); } catch (e) {} }

  const V = window.chiefVitrine, EN = V.ingles, tr = (pt, en) => (EN() ? en : pt);
  const BR = '<svg viewBox="0 0 28 20" aria-hidden="true"><path fill="#009B3A" d="M0 0h28v20H0z"/><path fill="#FEDF00" d="M14 2.4 25.2 10 14 17.6 2.8 10z"/><circle cx="14" cy="10" r="4.3" fill="#002776"/><path d="M9.9 9.1c3-.5 6 .3 8.3 2.2" fill="none" stroke="#fff" stroke-width=".9"/></svg>';
  const US = '<svg viewBox="0 0 28 20" aria-hidden="true"><path fill="#fff" d="M0 0h28v20H0z"/><path stroke="#B22234" stroke-width="1.54" d="M0 .77h28M0 3.85h28M0 6.92h28M0 10h28M0 13.08h28M0 16.15h28M0 19.23h28"/><path fill="#3C3B6E" d="M0 0h12.4v10.77H0z"/><g fill="#fff"><circle cx="2" cy="1.9" r=".55"/><circle cx="4.8" cy="1.9" r=".55"/><circle cx="7.6" cy="1.9" r=".55"/><circle cx="10.4" cy="1.9" r=".55"/><circle cx="3.4" cy="3.7" r=".55"/><circle cx="6.2" cy="3.7" r=".55"/><circle cx="9" cy="3.7" r=".55"/><circle cx="2" cy="5.5" r=".55"/><circle cx="4.8" cy="5.5" r=".55"/><circle cx="7.6" cy="5.5" r=".55"/><circle cx="10.4" cy="5.5" r=".55"/><circle cx="3.4" cy="7.3" r=".55"/><circle cx="6.2" cy="7.3" r=".55"/><circle cx="9" cy="7.3" r=".55"/><circle cx="2" cy="9.1" r=".55"/><circle cx="4.8" cy="9.1" r=".55"/><circle cx="7.6" cy="9.1" r=".55"/><circle cx="10.4" cy="9.1" r=".55"/></g></svg>';
  const HUMORES = [
    ["radiante", "Radiante", "7 dias seguidos: capacete dourado e óculos escuros", "Radiant", "7 days in a row: golden helmet and sunglasses"],
    ["feliz", "Feliz", "3 dias seguidos: ele começa a brilhar", "Happy", "3 days in a row: he starts to sparkle"],
    ["normal", "Normal", "O Chief do dia a dia", "Normal", "Everyday Chief"],
    ["tristinho", "Com saudade", "2 dias sem abrir: ele fica mais quieto", "Missing you", "2 days away: he gets quieter"],
    ["triste", "Triste", "4 dias sem abrir: começa a chover", "Sad", "4 days away: it starts to rain"],
    ["abandonado", "Esquecido", "7 dias sem abrir: fica debaixo da nuvem", "Forgotten", "7 days away: he sits under a rain cloud"],
  ];

  const css = document.createElement("style");
  css.textContent = `
    .vt{font-family:Inter,system-ui,sans-serif;color:#111;letter-spacing:-.02em}
    .vt button:focus-visible,.vt a:focus-visible{outline:2px solid #111;outline-offset:3px}
    .vt-volta{position:fixed;left:24px;top:22px;z-index:70;display:inline-flex;align-items:center;gap:8px;height:44px;padding:0 18px 0 14px;border-radius:22px;
      background:#fff;color:#111;text-decoration:none;font-size:14px;font-weight:500;box-shadow:0 6px 18px rgba(0,0,0,.08);transition:transform .2s}
    .vt-volta:hover{transform:translateX(-2px)}
    .vt svg.s{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
    .vt-ver{display:none}
    .vt-acao{position:fixed;left:50%;top:calc(var(--ct) + var(--ch) * .86 + 52px);z-index:61;transform:translate(-50%,8px);display:flex;align-items:center;gap:18px;
      opacity:0;pointer-events:none;transition:opacity .4s,transform .4s}
    html.chief-on .vt-acao{opacity:1;pointer-events:auto;transform:translate(-50%,0);transition-delay:1s}
    .vt-clique{height:54px;padding:0 28px;border-radius:27px;background:#111;color:#fff;font-size:17px;font-weight:500;white-space:nowrap;box-shadow:0 14px 30px -10px rgba(0,0,0,.45);animation:vt-pulo 2.4s ease-in-out 2.4s infinite}
    @keyframes vt-pulo{0%,60%,100%{transform:none}72%{transform:translateY(-7px)}84%{transform:none}92%{transform:translateY(-3px)}}
    .vt-band{display:grid;justify-items:center;gap:6px;font-size:12px;color:#77777c}
    .vt-band svg{width:54px;height:38px;border-radius:9px;display:block;box-shadow:0 0 0 1px rgba(0,0,0,.08),0 6px 14px -6px rgba(0,0,0,.3);transition:transform .2s}
    .vt-band:hover svg{transform:translateY(-2px)}
    .vt-band[aria-pressed="true"]{color:#111;font-weight:500}.vt-band[aria-pressed="true"] svg{outline:2px solid #111;outline-offset:3px}
    html.web #chief-legenda span{display:none}
    .vt-hum{position:fixed;right:max(28px,calc(50vw - 620px));top:50%;transform:translateY(-50%);z-index:70;width:290px;padding:22px 12px 12px;border-radius:30px;background:#fff;box-shadow:0 18px 50px -22px rgba(0,0,0,.25)}
    .vt-hum h2{margin:0 12px;font-size:19px;font-weight:500;letter-spacing:-.04em}
    .vt-hum>p{margin:4px 12px 14px;font-size:13px;line-height:1.4;color:#77777c}
    .vt-lista{display:grid;gap:2px}
    .vt-lista button{display:block;width:100%;text-align:left;padding:10px 12px;border-radius:16px;transition:background .2s,color .2s}
    .vt-lista b{display:block;font-size:15px;font-weight:500;line-height:1.3}.vt-lista span{display:block;font-size:12.5px;line-height:1.35;color:#77777c}
    .vt-lista button:hover{background:#f2f2f3}
    .vt-lista button[aria-pressed="true"]{background:#111;color:#fff}.vt-lista button[aria-pressed="true"] span{color:rgba(255,255,255,.66)}
    html:has(.veil.open) .vt-hum{opacity:0;pointer-events:none}
    @media(max-width:1119px){
      html.web .col{padding-top:calc(52px + env(safe-area-inset-top))}
      html.web{--ct:calc(env(safe-area-inset-top) + 62px)!important}
      .vt-volta,.vt-ver{position:fixed;top:calc(8px + env(safe-area-inset-top));height:38px;font-size:13px;box-shadow:none}
      .vt-volta{left:14px;padding:0 14px 0 10px}
      .vt-ver{right:14px;z-index:70;display:inline-flex;align-items:center;padding:0 14px;border-radius:19px;background:#fff;font-weight:500}
      html.chief-on .vt-ver{display:none}
      .vt-hum{left:0;right:0;top:auto;bottom:0;width:auto;transform:translateY(105%);transition:transform .5s cubic-bezier(.2,.8,.2,1);border-radius:26px 26px 0 0;padding:16px 0 calc(14px + env(safe-area-inset-bottom))}
      html.chief-on .vt-hum{transform:none;transition-delay:.6s}
      .vt-hum h2{margin:0 18px;font-size:16px}.vt-hum>p{margin:2px 18px 10px;min-height:1.4em}
      .vt-lista{display:flex;gap:8px;overflow-x:auto;padding:0 18px;scrollbar-width:none}.vt-lista::-webkit-scrollbar{display:none}
      .vt-lista button{flex:none;width:auto;padding:10px 16px;border-radius:20px;background:#f2f2f3}.vt-lista b{font-size:14px;white-space:nowrap}.vt-lista span{display:none}
    }
    @media(max-width:1119px) and (max-height:740px){:root{--cw:min(84vw,300px)!important}.vt-acao{top:calc(var(--ct) + var(--ch) * .86 + 42px)}}
    @media(prefers-reduced-motion:reduce){.vt-clique{animation:none}}`;
  document.head.append(css);

  const el = (html) => { const d = document.createElement("div"); d.innerHTML = html; return d.firstElementChild; };
  const volta = el(`<a class="vt vt-volta" href="${SITE}"><svg class="s" viewBox="0 0 24 24" aria-hidden="true"><path d="M19 12H5M11 6l-6 6 6 6"/></svg><span></span></a>`);
  const ver = el('<div class="vt"><button class="vt-ver" type="button"></button></div>');
  const acao = el(`<div class="vt vt-acao"><button class="vt-band" type="button" data-l="en">${US}<span>English</span></button><button class="vt-clique" type="button"></button><button class="vt-band" type="button" data-l="pt">${BR}<span>Português</span></button></div>`);
  const hum = el('<section class="vt vt-hum"><h2></h2><p></p><div class="vt-lista"></div></section>');
  document.body.append(volta, ver, acao, hum);

  let atual = "";
  function pintar() {
    volta.querySelector("span").textContent = tr("Voltar ao site", "Back to the site");
    ver.firstElementChild.textContent = tr("Humores do Chief", "Chief's moods");
    acao.querySelector(".vt-clique").textContent = tr("Clique aqui", "Click here");
    acao.querySelectorAll(".vt-band").forEach((b) => b.setAttribute("aria-pressed", String((b.dataset.l === "en") === EN())));
    hum.querySelector("h2").textContent = tr("Humor do Chief", "Chief's mood");
    const h = HUMORES.find((x) => x[0] === atual), estreito = matchMedia("(max-width:1119px)").matches;
    hum.querySelector("p").textContent = h && estreito ? h[EN() ? 4 : 2] : tr("Escolha um e veja como ele reage aos seus dias.", "Pick one and see how he reacts to your days.");
    hum.querySelector(".vt-lista").innerHTML = HUMORES.map((x) => `<button type="button" data-h="${x[0]}" aria-pressed="${x[0] === atual}"><b>${x[EN() ? 3 : 1]}</b><span>${x[EN() ? 4 : 2]}</span></button>`).join("");
  }
  pintar();
  addEventListener("resize", pintar);

  acao.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.dataset.l) { window.chiefIdioma(b.dataset.l); } else V.estudar();
  });
  ver.addEventListener("click", () => V.chamar(atual || "normal"));
  hum.addEventListener("click", (e) => {
    const b = e.target.closest("[data-h]"); if (!b) return;
    const x = hum.querySelector(".vt-lista").scrollLeft;
    atual = b.dataset.h; pintar(); hum.querySelector(".vt-lista").scrollLeft = x;
    V.chamar(atual);
  });
  // a ponte avisa quando ele entra ou sai, e quando o idioma muda
  V.aoMudar = (visivel) => document.documentElement.classList.toggle("chief-on", visivel);
  V.aoAbrir = () => { atual = ""; pintar(); };
  V.aoIdioma = pintar;
})();
