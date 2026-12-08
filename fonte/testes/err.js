const { app, BrowserWindow } = require("electron"); const path=require("path");
app.whenReady().then(async()=>{const w=new BrowserWindow({show:false});
w.webContents.on("console-message",(e)=>{if(e.level==="error")console.log("ERR",e.message,e.lineNumber)});
await w.loadFile(path.join(process.cwd(),"app/index.html"));await new Promise(r=>setTimeout(r,1200));
console.log("setup", await w.webContents.executeJavaScript(`document.querySelector('#setup').className`));app.exit(0)});
