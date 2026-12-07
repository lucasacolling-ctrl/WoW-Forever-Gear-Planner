"use strict";
const companionSlots=["Head","Neck","Shoulders","Shirt","Chest","Waist","Legs","Feet","Wrists","Hands",
 "Ring 1","Ring 2","Trinket 1","Trinket 2","Back","Main hand","Off-hand","Ranged","Tabard"];

function importCompanionGear(text,profile=state){
 if(profile.gearTrial)throw Error("Finish your gear trial before importing an equipped snapshot.");
 if(text.length>16000)throw Error("This snapshot is too large.");
 const [header,...lines]=text.trim().split(/\r?\n/);
 const [version,first,last,guid,faction,time,spec,classToken]=header.split("\t");
 const updated=Number(time)*1000;
 const sameName=(a,b)=>String(a||"").trim().toLowerCase()===String(b||"").trim().toLowerCase();
 if(version!=="WFGP-GEAR-1"||lines.length!==companionSlots.length||!/^Player-[\w-]+$/.test(guid)
  ||!Number.isSafeInteger(updated)||updated<=0)throw Error("Paste a complete gear snapshot from the WoW addon.");
 if(!sameName(first,profile.first)||!sameName(last,profile.last)||faction!==profile.faction||
  (classToken&&classToken!==profile.className.toUpperCase())||
  (profile.gameSnapshot?.guid&&profile.gameSnapshot.guid!==guid))
  throw Error("This snapshot belongs to a different character. Select the matching profile.");
 if(profile.gameSnapshot?.updated>updated)throw Error("This character already has a newer in-game snapshot.");
 const equipped={...profile.equipped}, unknown=[], seen=new Set();
 for(const line of lines){
  const [slotText,idText]=line.split("\t");
  const position=companionSlots[Number(slotText)-1];
  if(!position||seen.has(position)||!/^\d{1,9}$/.test(idText||""))throw Error("The snapshot has an invalid equipment slot.");
  seen.add(position);
  const id=Number(idText);
  if(!id){delete equipped[position];continue;}
  const row=gameById.get(id);
  if(!row){delete equipped[position];unknown.push(position+" (item "+id+")");continue;}
  equipped[position]="item-"+id;
 }
 profile.equipped=equipped;
 profile.gameSnapshot={guid,updated};
 if(spec&&Object.hasOwn(specializations[profile.className],spec)&&profile.spec!==spec){
  profile.spec=spec;
  if(profile===state){updateCatalog();resetFilters();}
 }
 for(const id of Object.values(equipped))profile.owned[id]=true;
 save();
 if(profile===state)renderAll();
 return unknown.length?"Snapshot imported. Missing from the local item database: "+unknown.join(", ")+".":"Equipped gear imported from WoW.";
}
function syncCompanionSnapshot(snapshot){
 const [,first,last,guid,faction,seconds,spec,classToken]=snapshot.split("\n")[0].split("\t");
 const className=Object.keys(specializations).find(name=>name.toUpperCase()===classToken);
 const normalize=name=>String(name||"").trim().toLowerCase();
 const byGuid=roster.characters.find(profile=>profile.gameSnapshot?.guid===guid);
 const matches=roster.characters.filter(profile=>normalize(profile.first)===normalize(first)&&
  normalize(profile.last)===normalize(last)&&profile.faction===faction&&
  (!className||profile.className===className)&&!profile.gameSnapshot?.guid);
 if(!byGuid&&matches.length>1)return false;
 let profile=byGuid||matches[0];
 const creating=!profile;
 if(creating){
  if(!className||!first?.trim()||!last?.trim()||first.length>40||last.length>40||
   !["Alliance","Horde"].includes(faction)||roster.characters.length>=50)return false;
  profile={...emptyProgress(),id:newCharacterId(),first,last,faction,className,
   spec:Object.hasOwn(specializations[className],spec)?spec:Object.keys(specializations[className])[0]};
 }
 if(profile.gearTrial||Number(seconds)*1000<=(profile.gameSnapshot?.updated||0))return false;
 importCompanionGear(snapshot,profile);
 if(creating){
  roster.characters.push(profile);
  if(state.id==="warlock-main"&&state.first==="Main"&&!state.last&&!Object.keys(state.equipped).length){
   roster.active=profile.id;state=profile;updateCatalog();resetFilters();
  }
  save();renderAll();
 }
 return true;
}
function companionFarmPlan(){
 const clean=value=>String(value||"").replace(/[\t\r\n]/g," ");
 const lines=[["WFGP-PLAN-1",state.first,state.last,state.faction,specName(state.className,state.spec),state.guideMode||"PvE"]];
 for(const stop of specRoute)for(const item of stop.items){
  const id=gameIdentity(item);
  if(id)lines.push([id,stop.name,item.rank,item.name,item.steps]);
 }
 return lines.map(row=>row.map(clean).join("\t")).join("\n");
}
function companionTalentPlan(){
 const build=activeTalentBuild();
 if(!build.ranks)return "";
 const clean=value=>String(value??"").replace(/[\t\r\n]/g," ");
 const lines=[["WFGP-TALENTS-1",state.first,state.last,state.faction,state.className,build.name,guideMode(),build.source]];
 for(const tree of talentTreeData(state.className)){
  const talents=[...tree.talents].sort((a,b)=>a.tier-b.tier||a.column-b.column);
  for(const talent of talents)lines.push([talent.definition_id,build.ranks[talent.definition_id]||0,tree.name,talent.name]);
 }
 return lines.map(row=>row.map(clean).join("\t")).join("\n");
}
$("gameCompanion").addEventListener("click",()=>{
 renderRoute();
 $("companionPlan").value=companionFarmPlan();
 $("companionTalents").value=companionTalentPlan();
 $("companionSnapshot").value="";
 $("companionStatus").textContent="";
 $("companionDialog").showModal();
});
$("companionImport").addEventListener("click",()=>{
 try{
  $("companionStatus").textContent=syncCompanionSnapshot($("companionSnapshot").value)?
   "Character and equipped gear synced.":"No newer snapshot was applied. Check the character or finish its gear trial.";
  $("companionPlan").value=companionFarmPlan();
 }catch(error){$("companionStatus").textContent=error.message;}
});
let companionSyncing=false;
async function syncGameCompanion(interactive=false){
 if(companionSyncing||!window.felDesktop?.syncCompanion)return;
 companionSyncing=true;
 try{
  const profiles=roster.characters.map(profile=>({
   name:profile.first+" "+profile.last,spec:profile.spec,crafts:hiddenCrafts(profile),
   profession:!!profile.excludeProfessionUpgrades,reputation:!!profile.excludeReputationUpgrades,
   route:profile===state?specRoute.map(stop=>({name:stop.name,ids:stop.items.map(gameIdentity).filter(Boolean)})):[],
   owned:Object.keys(profile.owned||{}).filter(id=>profile.owned[id]).map(id=>
    Number(id.match(/(?:^item-|^armory-.*-)(\d+)$/)?.[1])||gameIdentity(byId.get(id))).filter(Boolean)
  }));
  const result=await window.felDesktop.syncCompanion(profiles,interactive);
  if(result.error){if(interactive)$("companionStatus").textContent=result.error;return;}
  if(!result.linked)return;
  let imported=0;
  for(const snapshot of result.snapshots.sort((a,b)=>Number(b.split("\t")[5])-Number(a.split("\t")[5]))){
   try{if(syncCompanionSnapshot(snapshot))imported++;}catch{}
  }
  if(interactive||imported){
   $("companionStatus").textContent=imported?
    `Imported ${imported} in-game gear snapshot${imported===1?"":"s"}.`:
    "Game folder linked. Use Sync on reload in the addon to flush the latest gear.";
   $("companionPlan").value=companionFarmPlan();
   $("companionTalents").value=companionTalentPlan();
  }
 }catch(error){if(interactive)$("companionStatus").textContent=error.message;}
 finally{companionSyncing=false;}
}
$("companionLink").addEventListener("click",()=>syncGameCompanion(true));
if(window.felDesktop?.syncCompanion){
 syncGameCompanion();
 setInterval(syncGameCompanion,5000);
}
