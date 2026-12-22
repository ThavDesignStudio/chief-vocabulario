// Deixa as janelas de teste invisíveis, sem foco e imunes ao mouse, para não atrapalhar
// (nem ser atrapalhado por) quem está usando o computador:  npx electron -r ./fonte/testes/discreto.js <teste>
require("electron").app.on("browser-window-created", (_e, w) => {
  w.setOpacity(0); w.setFocusable(false); w.setIgnoreMouseEvents(true); w.setIgnoreMouseEvents = () => {};
});
