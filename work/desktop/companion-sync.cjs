const fs=require("node:fs/promises");
const path=require("node:path");
const {execFile}=require("node:child_process");
const {promisify}=require("node:util");
const runFile=promisify(execFile);

async function findForever(candidates=[]){
 if(process.platform==="win32"&&!candidates.length){
  const reg=path.join(process.env.SystemRoot||"C:\\Windows","System32","reg.exe");
  const keys=[
   "HKLM\\SOFTWARE\\WOW6432Node\\Blizzard Entertainment\\World of Warcraft",
   "HKLM\\SOFTWARE\\Blizzard Entertainment\\World of Warcraft",
   "HKCU\\SOFTWARE\\Blizzard Entertainment\\World of Warcraft"
  ];
  const results=await Promise.allSettled(keys.map(key=>runFile(reg,["query",key,"/v","InstallPath"],{windowsHide:true,timeout:2500})));
  for(const result of results){
   const location=result.status==="fulfilled"&&result.value.stdout.match(/REG_(?:EXPAND_)?SZ\s+(.+)$/m)?.[1]?.trim();
   if(location&&path.isAbsolute(location))candidates.push(location);
  }
  for(const folder of [process.env["ProgramFiles(x86)"],process.env.ProgramFiles]){
   if(folder)candidates.push(path.join(folder,"World of Warcraft"));
  }
  for(const drive of "CDEFGHIJKLMNOPQRSTUVWXYZ"){
   for(const folder of ["World of Warcraft","Games\\World of Warcraft","Battle.net\\World of Warcraft"])
    candidates.push(path.join(drive+":\\",folder));
  }
 }
 const roots=[...new Set(candidates.map(folder=>path.basename(folder).toLowerCase()==="_forever_"?folder:path.join(folder,"_forever_")))];
 const found=await Promise.all(roots.map(async root=>{
  const file=path.join(root,"Interface","AddOns","WFGP","DesktopSync.lua");
  const addon=await fs.lstat(file).catch(()=>null);
  return addon?.isFile()?root:null;
 }));
 return found.find(Boolean);
}

async function childDirectories(folder){
 try { return (await fs.readdir(folder,{withFileTypes:true})).filter(entry=>entry.isDirectory()&&!entry.isSymbolicLink()).map(entry=>path.join(folder,entry.name)); }
 catch(error){if(error.code==="ENOENT")return [];throw error;}
}
function readSnapshot(text){
 const encoded=text.match(/\["snapshotHex"\]\s*=\s*"([a-f0-9]{1,32000})"/i)?.[1];
 if(!encoded||encoded.length%2)return null;
 const value=Buffer.from(encoded,"hex").toString("utf8");
 return value.startsWith("WFGP-GEAR-1\t")?value:null;
}
async function readSnapshots(root){
 const snapshots=[];
 for(const account of await childDirectories(path.join(root,"WTF","Account"))){
  for(const realm of await childDirectories(account)){
   for(const character of await childDirectories(realm)){
    try {
     const file=path.join(character,"SavedVariables","WFGP.lua");
     const stat=await fs.lstat(file);
     if(!stat.isFile()||stat.size>1024*1024)continue;
     const snapshot=readSnapshot(await fs.readFile(file,"utf8"));
     if(snapshot)snapshots.push(snapshot);
    } catch(error){if(error.code!=="ENOENT")throw error;}
   }
  }
 }
 return snapshots;
}
const quote=value=>'"'+[...Buffer.from(value)].map(byte=>"\\"+String(byte).padStart(3,"0")).join("")+'"';
function settingsSource(profiles){
 const rows=[];
 for(const p of profiles.slice(0,50)){
  if(typeof p?.name!=="string"||p.name.length>90||typeof p.spec!=="string"||p.spec.length>60)continue;
  const crafts=(Array.isArray(p.crafts)?p.crafts:[]).slice(0,20).filter(c=>typeof c==="string"&&c.length<35);
  const owned=(Array.isArray(p.owned)?p.owned:[]).slice(0,6000).filter(id=>Number.isSafeInteger(id)&&id>0);
  const route=(Array.isArray(p.route)?p.route:[]).slice(0,200).filter(stop=>typeof stop?.name==="string"&&stop.name.length<350&&Array.isArray(stop.ids));
  const stopRows=route.map(stop=>"{name="+quote(stop.name)+",ids={"+
   stop.ids.slice(0,100).filter(id=>Number.isSafeInteger(id)&&id>0).join(",")+"}}");
  rows.push("["+quote(p.name)+"]={spec="+quote(p.spec)+",profession="+(p.profession===true)+
   ",reputation="+(p.reputation===true)+",hiddenCrafts={"+crafts.map(c=>"["+quote(c)+"]=true").join(",")+
   "},owned={"+owned.map(id=>"["+id+"]=true").join(",")+"},route={"+stopRows.join(",")+"}}");
 }
 return "local _, addon = ...\naddon.desktopProfiles = {\n"+rows.join(",\n")+"\n}\n";
}
async function sync(root, profiles){
 const file=path.join(root,"Interface","AddOns","WFGP","DesktopSync.lua");
 const deployed=await fs.lstat(file).catch(error=>{if(error.code!=="ENOENT")throw error;});
 if(!deployed?.isFile())throw Error("Install the matching WFGP addon in this Forever folder first.");
 const next=settingsSource(profiles);
 const original=await fs.readFile(file,"utf8");
 if(next!==original){
  const temporary=file+"."+process.pid+".tmp";
  await fs.writeFile(temporary,next,{flag:"wx"});
  try {await fs.rename(temporary,file);} finally {await fs.rm(temporary,{force:true});}
 }
 return {snapshots:await readSnapshots(root),updated:next!==original};
}
module.exports={readSnapshot,settingsSource,sync,findForever};
