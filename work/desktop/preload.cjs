const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("felDesktop", {
  lookupArmory: identity => ipcRenderer.invoke("lookup-armory",identity),
  lookupTalents: (identity,classId) => ipcRenderer.invoke("lookup-talents",identity,classId),
  framePortrait: url => ipcRenderer.invoke("frame-portrait",url),
  syncCompanion: (profiles,interactive) => ipcRenderer.invoke("companion-sync",profiles,interactive)
});
