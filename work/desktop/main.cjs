const { app, BrowserWindow, shell, session, ipcMain, nativeImage, dialog } = require("electron");
const { pathToFileURL } = require("node:url");
const fs = require("node:fs");
const path = require("node:path");
const {portraitBounds,allowedPortrait}=require("./portrait.cjs");

const smoke = process.env.FEL_LEDGER_SMOKE_FILE;
app.setAppUserModelId("TheFelLedger.Desktop");
if (smoke) app.setPath("userData",path.join(path.dirname(smoke),"desktop-smoke-profile"));
else app.setPath("userData",path.join(app.getPath("appData"),"The Fel Ledger"));

function openWindow() {
  const win = new BrowserWindow({
    title:"WoW Forever Gear Planner",
    width:1400,height:1000,minWidth:400,minHeight:620,
    icon:path.join(__dirname,"site","fel-icon.ico"),
    backgroundColor:"#0e1218",autoHideMenuBar:true,show:!smoke,
    webPreferences:{contextIsolation:true,nodeIntegration:false,sandbox:true,preload:path.join(__dirname,"preload.cjs")}
  });
  win.webContents.on("will-navigate",(event)=>event.preventDefault());
  win.webContents.setWindowOpenHandler(({url})=>{
    try {
      if(new URL(url).protocol==="https:" && !smoke) shell.openExternal(url).catch(()=>{});
    } catch {}
    return {action:"deny"};
  });
  session.defaultSession.setPermissionRequestHandler((_contents,_permission,callback)=>callback(false));
  if(smoke){
    session.defaultSession.webRequest.onBeforeRequest({urls:["http://*/*","https://*/*"]},
      (_details,callback)=>callback({cancel:true}));
  }
  win.loadFile(path.join(__dirname,"site","index.html")).then(async ()=>{
    if(!smoke)return;
    const passed=await win.webContents.executeJavaScript(`(()=>{
      if(document.querySelector('#armoryTitle').textContent!=='Warlock Character Sheet' || window.foreverItems.length<22840)return false;
      const helpButton=document.querySelector('[popovertarget="help-upgrade"]');
      helpButton.click();
      if(!document.querySelector('#help-upgrade').matches(':popover-open'))return false;
      const helpSetting=document.querySelector('#showHelpfulTips');
      helpSetting.checked=false;
      helpSetting.dispatchEvent(new Event("change",{bubbles:true}));
      if(document.querySelector('#help-upgrade').matches(':popover-open')||
         getComputedStyle(helpButton).display!=="none"||
         localStorage.getItem("wow-forever-helpful-tips")!=="off")return false;
      if(!document.querySelector('#suggestedTalents').textContent.includes('Verified allocation') ||
         !document.querySelector('#bisContent').textContent.includes('Staff of Sorrow'))return false;
      const item=databaseItem(gameById.get(279833));
      equip(item,"Neck");
      const saved=JSON.parse(localStorage.getItem("fel-ledger-characters-v2"));
      showCompare(getItem("71"),"Neck");
      if(!document.querySelector("#detailBody").textContent.includes("+7 Stamina"))return false;
      document.querySelector("#detail").close();
      const candidate=document.querySelector('[data-preview-target="71"]');
      showItemPreview(candidate,candidate.querySelector("button"));
      const preview=document.querySelector("#itemPreview");
      if(preview.hidden||!preview.textContent.includes("Nacreous Shell Necklace")||
          !preview.textContent.includes("Courier's Clasp")||!preview.textContent.includes("+7 Stamina"))return false;
      hideItemPreview();
      const neck=document.querySelector('[data-position="Neck"]');
      showItemPreview(neck,neck);
      if(preview.hidden||preview.classList.contains("with-comparison"))return false;
      hideItemPreview();
      const expected=biggestUpgrade();
      document.querySelector('[data-action="next-upgrade"]').click();
      if(!expected || !document.querySelector("#detailBody .eyebrow").textContent.includes(expected.position))return false;
      document.querySelector("#detail").close();
      const all=document.querySelector("#hideAllCrafts");
      all.checked=true;
      all.dispatchEvent(new Event("change",{bubbles:true}));
      if(hiddenCrafts(state).length!==professions.length||biggestUpgrade()&&craftHidden(biggestUpgrade().item))return false;
      if(getComputedStyle(document.documentElement).getPropertyValue("--accent").trim()==="#d2adfa")return false;
      return item.name==="Courier's Clasp" &&
             saved.characters[0].equipped.Neck==="item-279833";
    })()`);
    fs.writeFileSync(smoke,passed?"PASS":"FAIL");
    app.exit(passed?0:1);
  }).catch(error=>{
    if(smoke){fs.writeFileSync(smoke,String(error));app.exit(1);}
  });
}
app.whenReady().then(openWindow);
app.on("window-all-closed",()=>app.quit());
let companionSyncing=false;
let lastCompanionDiscovery=0;
ipcMain.handle("companion-sync",async(event,profiles,interactive)=>{
 if(event.senderFrame?.url.split("#")[0]!==pathToFileURL(path.join(__dirname,"site","index.html")).href||
    !Array.isArray(profiles)||smoke||companionSyncing)return {};
 companionSyncing=true;
 try{
  const preference=path.join(app.getPath("userData"),"forever-install.json");
  const companion=require("./companion-sync.cjs");
  let root;
  try{root=JSON.parse(await fs.promises.readFile(preference,"utf8")).root;}catch{}
  if(!root&&(interactive||Date.now()-lastCompanionDiscovery>60000)){
   lastCompanionDiscovery=Date.now();
   root=await companion.findForever();
   if(root)await fs.promises.writeFile(preference,JSON.stringify({root}),"utf8");
  }
  if(!root&&interactive){
   const result=await dialog.showOpenDialog(BrowserWindow.fromWebContents(event.sender),{
    title:"Choose your World of Warcraft _forever_ folder",
    properties:["openDirectory"]
   });
   if(result.canceled)return {};
   root=result.filePaths[0];
  }
  if(!root)return {linked:false};
  if(path.basename(root).toLowerCase()!=="_forever_")root=path.join(root,"_forever_");
  const output=await companion.sync(root,profiles);
  if(interactive)await fs.promises.writeFile(preference,JSON.stringify({root}),"utf8");
  return {linked:true,...output};
 }catch(error){
  return {error:error.code==="EACCES"||error.code==="EPERM"?"Cannot write to the WoW addon folder. Check its Windows permissions.":error.message};
 }finally{companionSyncing=false;}
});
ipcMain.handle("lookup-armory",async(event,identity)=>{
  if(event.senderFrame?.url.split("#")[0]!==pathToFileURL(path.join(__dirname,"site","index.html")).href)
    return {error:"Classic Armory lookup is only available from WoW Forever Gear Planner."};
  try{
    const {lookupArmory,lookupOfficialPortrait}=await import("./armory-service.mjs");
    const snapshot=await lookupArmory(identity);
    snapshot.officialPortrait=await lookupOfficialPortrait(snapshot);
    return {snapshot};
  }catch(error){return {error:error.status?error.message:"Classic Armory lookup failed."};}
});
ipcMain.handle("lookup-talents",async(event,identity,classId)=>{
  if(event.senderFrame?.url.split("#")[0]!==pathToFileURL(path.join(__dirname,"site","index.html")).href)
    return {error:"Talent lookup is only available from WoW Forever Gear Planner."};
  try{
    const {lookupTalents}=await import("./armory-service.mjs");
    return {talents:await lookupTalents(identity,classId)};
  }catch(error){return {error:error.message||"Classic Armory talent lookup failed."};}
});
ipcMain.handle("frame-portrait",async(event,url)=>{
 if(event.senderFrame?.url.split("#")[0]!==pathToFileURL(path.join(__dirname,"site","index.html")).href||
    typeof url!=="string"||!allowedPortrait.test(url)||smoke)return null;
 try{
  const response=await fetch(url,{redirect:"error",signal:AbortSignal.timeout(7000)});
  if(!response.ok||!response.headers.get("content-type")?.startsWith("image/png"))return null;
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length<24||bytes.length>8*1024*1024||
     bytes.readUInt32BE(16)*bytes.readUInt32BE(20)>16_000_000)return null;
  const image=nativeImage.createFromBuffer(bytes);
  const {width,height}=image.getSize();
  if(!width||!height||width*height>16_000_000)return null;
  const bounds=portraitBounds(image.toBitmap(),width,height);
  if(!bounds||bounds.width===width&&bounds.height===height)return null;
  const cropped=image.crop(bounds);
  return cropped.isEmpty()?null:cropped.toDataURL();
 }catch{return null;}
});

