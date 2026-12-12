// Gera os apps a partir de fonte/ (não edite app/index.html nem celular/www à mão):
//   app/index.html       desktop (Electron) = fonte/template.html + fonte/terms.js + fonte/terms_en.js (inglês)
//   celular/www/         celular (Capacitor) = o mesmo template com html.cel + a ponte e o Chief 3D
//   node fonte/gerar.js            (o motor do Chief, app/mascote/mascote.js, sai de "npm run mascote")
const fs = require("fs"), path = require("path");
const R = path.join(__dirname, ".."), F = (p) => path.join(R, p);
const ler = (p) => fs.readFileSync(F(p), "utf8");
const trocar = (s, de, para, nome) => { if (!de.test(s)) throw new Error("gerar: não achei " + nome); return s.replace(de, para); };

const base = trocar(ler("fonte/template.html"), /\/\*TERMS\*\//, () => ler("fonte/terms.js") + "\n" + ler("fonte/terms_en.js"), "/*TERMS*/");
fs.writeFileSync(F("app/index.html"), base);

const W = F("celular/www");
fs.rmSync(W, { recursive: true, force: true });
fs.mkdirSync(W, { recursive: true });
let cel = trocar(base, /<html lang="pt-BR">/, '<html lang="pt-BR" class="cel">', "<html>");
cel = trocar(cel, /<script>(\r?\n)\{/, '<script src="ponte.js"></script>$1<script>$1{', "script da página");
fs.writeFileSync(path.join(W, "index.html"), cel);
for (const f of ["ponte.js", "chief.html"]) fs.copyFileSync(F("fonte/celular/" + f), path.join(W, f));
for (const d of ["fonts", "img", "mascote"]) fs.cpSync(F("app/" + d), path.join(W, d), { recursive: true });
// navegador (GitHub Pages): a mesma tela do celular, sem Capacitor; avisos e desinstalar ficam de fora
const D = F("docs");
for (const x of ["index.html", "chief.html", "ponte.js", "vitrine.js", "fonts", "img", "mascote"]) fs.rmSync(path.join(D, x), { recursive: true, force: true });
fs.cpSync(W, D, { recursive: true });
// CSP: nada sai do navegador (connect-src só local), sem scripts de fora, sem formulários
const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self' data: blob:; frame-src 'self'; worker-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer">`;
const comCsp = (h) => trocar(h, /<meta charset="utf-8">/, '<meta charset="utf-8">\n' + CSP, "meta charset");
// só no navegador: voltar ao site, "Clique aqui", bandeiras e humores
fs.copyFileSync(F("fonte/web/vitrine.js"), path.join(D, "vitrine.js"));
const web = trocar(cel, /<script src="ponte\.js"><\/script>/, '<script src="ponte.js"></script>\n<script src="vitrine.js"></script>', "ponte.js");
fs.writeFileSync(path.join(D, "index.html"), comCsp(trocar(web, /class="cel">/, 'class="cel web">', "html.cel").replace("</style>", "html.web .so-app{display:none}\n</style>")));
fs.writeFileSync(path.join(D, "chief.html"), comCsp(fs.readFileSync(path.join(D, "chief.html"), "utf8")));
console.log("gerado: app/index.html, celular/www e docs/ (" + fs.readdirSync(W).join(", ") + ")");
