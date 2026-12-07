"use strict";
const wowheadShadowBuild="https://www.wowhead.com/forever/talent-calc/warlock/vgakgd011-0005003231220301351-0550005003_t0";
const currentGuideKey=()=>wowheadSpecKey(state.className,state.spec);
const gearGuideLink=()=>wowheadGuidePath(currentGuideKey(),"gear");
function gearWeaponModes(){
 const main=catalog.filter(item=>canWear(item,"Main hand"));
 return main.some(item=>item.slot==="Two-hand")&&main.some(item=>item.slot!=="Two-hand")
  ?["Any weapon","Two-hand","One-hand + off-hand"]:[];
}
const bisPreferences=new Map();
const talentPreferences=new Map();
const guideMode=()=>state.guideMode==="PvP"?"PvP":"PvE";
const guideBuildKey=(mode=guideMode(),spec=state.spec)=>mode+"|"+spec;
const sheetKey=()=>state.id+"|"+guideBuildKey();
function variantButton(label,value,field,active){
 return '<button type="button" data-sheet-control="'+field+'" value="'+escapeHtml(value)+'" aria-pressed="'+(value===active)+'">'+escapeHtml(label)+'</button>';
}
function sheetOptionGroup(label,values,field,active){
 return '<div class="sheet-option-group" role="group" aria-label="'+label+'">'+values.map(value=>variantButton(value,value,field,active)).join("")+'</div>';
}
const importedWowheadBuilds=()=>state.wowheadBuilds?.[guideBuildKey()]||[];
function availableTalentBuilds(){
 const trees=talentTreeData(state.className);
 const talents=trees.flatMap(tree=>tree.talents).sort((a,b)=>a.definition_id-b.definition_id);
 const mode=guideMode()==="PvP"?"p":"e";
 const seen=new Map();
 const presets=(wowheadTalentCatalog.get(currentGuideKey())||[]).flatMap(([category,anchor,allocation],index)=>{
  if(category!==mode||allocation.length!==talents.length)return [];
  const ranks=Object.fromEntries(talents.flatMap((talent,i)=>allocation[i]!=="0"
   ?[[talent.definition_id,Number(allocation[i])]]:[]));
  if(Object.entries(ranks).some(([id,rank])=>rank>talents.find(talent=>talent.definition_id===Number(id)).max_rank))return [];
  const occurrences=(seen.get(anchor)||0)+1;
  seen.set(anchor,occurrences);
  const title=anchor.replace(/^(?:demonology|affliction|destruction)(?:raid|pvp)builds-/, "")
   .replace(/^(?:arcane-specs|specializations|talent-builds|pvp-talent-builds|dungeon-talent-builds|best-raid-builds|best-pvp-builds|pvp-builds|talents)-/,"")
   .split("-").map(word=>({pve:"PvE",pvp:"PvP",aoe:"AoE",sm:"SM",sl:"SL",ng:"NG",rg:"RG"}[word]||word.charAt(0).toUpperCase()+word.slice(1))).join(" ");
  const calculator=anchor==="demonologyraidbuilds-shadow-build"?wowheadShadowBuild:"";
  return [{name:title+(occurrences>1?" ("+occurrences+")":""),key:"wowhead:"+index,ranks,
   source:talentGuideLink()+"#"+anchor,calculator,provider:"Wowhead",verifiedWowhead:true}];
 });
 if(state.spec==="Demonology"&&mode==="e") {
  const index=presets.findIndex(build=>build.calculator);
  if(index>0)presets.unshift(...presets.splice(index,1));
 }
 return [...presets,...importedWowheadBuilds().map(build=>({...build,key:"import:"+build.name,imported:true}))];
}
function activeTalentBuild(){
 const builds=availableTalentBuilds();
 const key=talentPreferences.get(sheetKey());
 return builds.find(build=>build.key===key)||builds[0]||{};
}
function activePublishedGearSet(prefs){
 if(guideMode()==="PvP"||currentGuideKey()!=="warlock/demonology")return null;
 const fallback=state.spec==="Fire Demonology"?"Fire · Realistic":"Shadow · Realistic";
 return wowheadDemonologySets.find(set=>set.name===(prefs.gearSet||fallback));
}
function bisPlan(alternatives={}){
 const prefs=bisPreferences.get(sheetKey())||{};
 const published=activePublishedGearSet(prefs);
 const realistic=published?published.name.endsWith("Realistic"):prefs.tier!=="Ideal";
 const result={};
 const chosen=new Set();
 for(const [position] of slots){
  if(position==="Off-hand"&&result["Main hand"]?.slot==="Two-hand")continue;
  const items=catalog.filter(item=>{
   if(item.hidden||chosen.has(item.id)||!canWear(item,position))return false;
   if(!published&&position==="Main hand"&&prefs.weapons==="Two-hand"&&item.slot!=="Two-hand")return false;
   if(!published&&position==="Main hand"&&prefs.weapons==="One-hand + off-hand"&&item.slot==="Two-hand")return false;
   return !realistic||(!craftHidden(item)&&!reputationGear(item));
  });
  alternatives[position]=items;
  const publishedPick=published?.ids.map(id=>items.find(item=>gameIdentity(item)===id)).find(Boolean);
  const item=items.find(item=>item.id===prefs.slots?.[position])||publishedPick||(!published?items[0]:null);
  if(item){result[position]=item;chosen.add(item.id);}
 }
 return result;
}
function renderBisSheet(){
 const pvp=guideMode()==="PvP";
 const prefs=bisPreferences.get(sheetKey())||{};
 const published=activePublishedGearSet(prefs);
 const weaponModes=gearWeaponModes();
 $("bisSource").innerHTML=pvp?"No verified featured PvP BiS list for this spec. "+
  wow("https://www.wowhead.com/forever/guide/pvp-overview-ranking-rewards","Wowhead PvP rewards guide"):
  wow(gearGuideLink(),"Wowhead Forever BiS guide")+" · Featured gear picks and alternatives";
 $("bisControls").innerHTML=sheetOptionGroup("Guide mode",["PvE","PvP"],"guide-mode",guideMode())+
  '<label>Specialization <select id="bisSpec">'+sheetSpecOptions()+'</select></label>'+
  (pvp?"":(currentGuideKey()==="warlock/demonology"?sheetOptionGroup("Published gear set",[
   ...wowheadDemonologySets.map(set=>set.name),"All guide picks"],"gearSet",published?.name||"All guide picks"):"")+
   (published?"":sheetOptionGroup("Gear tier",["Realistic","Ideal"],"tier",prefs.tier||"Realistic"))+
   (!published&&weaponModes.length?sheetOptionGroup("Weapon setup",weaponModes,"weapons",prefs.weapons||"Any weapon"):""));
 const alternatives={};
 const plan=bisPlan(alternatives);
 $("bisOverview").innerHTML=specOverviewMarkup(plan);
 $("tryBisGear").disabled=!Object.keys(plan).length;
 const stats=loadoutBreakdown(Object.values(plan),{},60).map(([group,rows])=>
  '<section class="loadout-group"><h3>'+escapeHtml(group)+'</h3><dl class="bis-totals">'+rows.map(row=>
   '<div><dt>'+escapeHtml(labels[row.key])+'</dt><dd>'+formatStat(row.key,row.total)+'</dd></div>').join("")+'</dl></section>').join("");
 const markup=([position,type,glyph])=>{
  const item=plan[position];
  const selector=alternatives[position]?.length>1?'<select class="bis-alternative" data-bis-alternative="'+escapeHtml(position)+'" aria-label="Alternate for '+escapeHtml(position)+'">'+
   options([...(item?[]:[["","Choose an alternate"]]),...alternatives[position].map(option=>[option.id,option.name])],item?.id||"")+'</select>':"";
  return '<div><button type="button" class="slot '+(item?"filled":"")+'" data-bis-slot="'+escapeHtml(position)+'" '+(item?"":"disabled")+'>'+
   (item?icon(item,type,"slot-icon"):'<span class="slot-icon">'+glyph+'</span>')+
   '<span class="slot-text"><b>'+position+'</b><small>'+escapeHtml(item?.name||(position==="Off-hand"&&plan["Main hand"]?.slot==="Two-hand"?"Two-hand equipped":"No pick"))+'</small></span></button>'+selector+'</div>';
 };
 const heading=pvp?"PvP Gear":published?.name||(prefs.tier||"Realistic");
 $("bisContent").innerHTML='<div class="overview"><section class="panel"><div class="panel-head"><div><h2>'+escapeHtml(heading)+'</h2><p>Choose a slot to compare it with your equipped gear.</p></div></div>'+
  '<div class="gear-layout"><div class="slots">'+slots.slice(0,8).map(markup).join("")+'</div>'+
  '<div class="bis-portrait">'+classIcon(state.className)+'<strong>'+escapeHtml(state.className)+'</strong><small>'+escapeHtml(specName(state.className,state.spec))+'</small></div>'+
  '<div class="slots">'+slots.slice(8).map(markup).join("")+'</div></div></section>'+
  '<aside class="panel side"><div class="panel-head"><div><h2>Planned gear stats</h2><p>Permanent stats from this sheet.</p></div></div><div class="bis-stats">'+stats+'</div></aside></div>';
}
function restoreTalentSnapshot(record){
 if(!record?.ranks||typeof record.ranks!=="object"||Array.isArray(record.ranks))return null;
 const ranks=Object.fromEntries(Object.entries(record.ranks).slice(0,100).filter(([key,rank])=>
  /^\d{1,9}$/.test(key)&&Number.isInteger(rank)&&rank>=1&&rank<=5));
 return {ranks,name:String(record.name||"").slice(0,60),updated:Number(record.updated)||0};
}
function sheetSpecOptions(){
 return options(Object.keys(specializations[state.className]).map(spec=>[spec,specName(state.className,spec)]),state.spec);
}
function talentGuideLink(){
 return wowheadGuidePath(currentGuideKey(),"talents");
}
function specOverviewMarkup(plan){
 const talentLink=talentGuideLink().split("#")[0];
 const overview=talentLink.replace("/talent-builds-","/overview-");
 const role=scoringProfile().role;
 const roleLabel={spell:"Spell DPS",physical:"Melee DPS",hunter:"Ranged DPS",hybrid:"Hybrid DPS",tank:"Tank",heal:"Healer"}[role];
 const build=activeTalentBuild();
 const highlights=Object.entries(build.ranks||{}).flatMap(([id,rank])=>
  talentTreeData(state.className).flatMap(tree=>tree.talents.filter(talent=>String(talent.definition_id)===id&&talent.tier>=3)
   .map(talent=>({...talent,rank}))))
  .sort((a,b)=>b.tier-a.tier||b.rank-a.rank).slice(0,3)
  .map(talent=>escapeHtml(talent.name)+" "+talent.rank+"/"+talent.max_rank);
 const gear=plan?["Main hand","Head","Trinket 1"].flatMap(slot=>plan[slot]?[plan[slot]]:[]):[];
 const focus=plan?
  (gear.length?'<b>Featured gear</b> · '+gear.map(item=>item.url?wow(item.url,item.name):escapeHtml(item.name)).join(" · "):""):
  (highlights.length?'<b>Build highlights</b> · '+highlights.join(" · "):"");
 return '<strong>'+escapeHtml(specName(state.className,state.spec))+' · '+roleLabel+'</strong><p>'+focus+'</p><p>'+
  wow(overview,"Wowhead spec overview")+" · "+wow(talentGuideLink(),"Wowhead talents")+" · "+
  wow(gearGuideLink(),"Wowhead gear")+'</p>';
}
function parseWowheadRanks(text,className){
 const known=new Map(talentTreeData(className).flatMap(tree=>tree.talents.map(t=>[normalizeItemName(t.name),t])));
 const ranks={};
 for(const line of String(text||"").split(/\r?\n/)){
  const match=line.trim().match(/^(?:[-*•]\s*)?(.+?)\s*(?:[-–:]\s*|\(\s*)?(?:rank\s*)?(\d+)\s*(?:\/\s*\d+\s*\)?\s*$|\s*\)?\s*$)/i);
  if(!match)continue;
  const talent=known.get(normalizeItemName(match[1]));
  if(!talent||Number(match[2])===0)continue;
  ranks[talent.definition_id]=Math.max(ranks[talent.definition_id]||0,Number(match[2]));
 }
 if(!Object.keys(ranks).length)return {error:"No recognized talent ranks. Paste the build as text or enter each talent on its own line with its rank."};
 const error=talentRankLimit(talentTreeData(className),ranks,51);
 return error?{error}:{ranks};
}
function parseWowheadTalentLink(text,className){
 let url;
 try{url=new URL(text.trim());}catch{return {error:"Enter a complete Wowhead Forever talent calculator link."};}
 if(url.protocol!=="https:"||!["wowhead.com","www.wowhead.com"].includes(url.hostname)||url.username||url.password||url.port)
  return {error:"Use a link from the Wowhead Forever talent calculator."};
 const path=url.pathname.match(/^\/forever\/(?:[a-z]{2}\/)?talent-calc\/([a-z]+)\/[a-z]+([0-5]*-[0-5]*-[0-5]*)(?:_t\d+)?\/?$/i);
 if(!path)return {error:"This Wowhead link doesn't contain a supported Forever build code."};
 if(path[1].toLowerCase()!==className.toLowerCase())return {error:"This talent link belongs to a different class."};
 const trees=talentTreeData(className);
 const encoded=path[2].split("-");
 if(trees.length!==3||encoded.some((digits,index)=>digits.length>trees[index].talents.length))
  return {error:"This build uses a different talent tree layout."};
 const ranks={};
 for(const [index,tree] of trees.entries()){
  const sorted=[...tree.talents].sort((a,b)=>a.tier-b.tier||a.column-b.column);
  for(const [offset,digit] of Array.from(encoded[index]).entries()){
   if(digit!=="0")ranks[sorted[offset].definition_id]=Number(digit);
  }
 }
 if(!Object.keys(ranks).length)return {error:"The calculator link has no allocated talent points."};
 const error=talentRankLimit(trees,ranks,51);
 return error?{error}:{ranks,source:url.origin+url.pathname};
}
function restoreWowheadBuilds(data,className){
 const restored={};
 for(const spec of Object.keys(specializations[className]))for(const mode of ["PvE","PvP"]){
  const key=mode+"|"+spec;
  if(!Array.isArray(data?.[key]))continue;
  restored[key]=data[key].slice(0,20).flatMap(build=>{
   const plan=restoreTalentPlan({ranks:build?.ranks},className);
   if(!plan||!Object.keys(plan.ranks).length||typeof build.name!=="string")return [];
   const source=typeof build.source==="string"?parseWowheadTalentLink(build.source,className).source:undefined;
   return [{name:build.name.slice(0,70),ranks:plan.ranks,...(source?{source}:{})}];
  });
 }
 return restored;
}
function talentDelta(talent,ranks,comparison,flex){
 const rank=ranks[talent.definition_id]||0;
 const current=comparison?.[talent.definition_id]||0;
 const delta=comparison?rank-current:0;
 const optional=!!comparison&&flex.includes(talent.name);
 return {rank,delta,kind:optional?"optional":delta>0?"add":delta<0?"remove":"",badge:delta?(delta>0?"+":"")+delta:optional?"±":""};
}
function talentTrees(ranks,comparison,flex=[],sheet="current"){
 const data=window.foreverTalentTrees[state.className]||[];
 return '<div class="talent-trees">'+data.map(tree=>{
  const spent=tree.talents.reduce((sum,talent)=>sum+(ranks[talent.definition_id]||0),0);
  return '<section class="tree"><h3>'+escapeHtml(tree.name)+' <span>'+spent+'</span></h3><div class="tree-grid">'+tree.talents.map(t=>{
   const {rank,kind,badge}=talentDelta(t,ranks,comparison,flex);
   return '<button type="button" class="talent-node '+kind+(rank?" selected":"")+'" style="grid-area:'+(t.tier+1)+'/'+(t.column+1)+'" data-talent-node="'+t.definition_id+'" data-tree-sheet="'+sheet+'" aria-label="'+escapeHtml(t.name)+', rank '+rank+' of '+t.max_rank+(badge?", "+badge+" points":"")+'">'+
    '<img loading="lazy" alt="" src="https://forever.warcraftdb.com/api/v1/casc/blp/'+t.icon+'.webp"><span class="talent-rank">'+rank+'/'+t.max_rank+'</span>'+(badge?'<span class="talent-delta">'+badge+'</span>':"")+'</button>';
  }).join("")+'</div></section>';
 }).join("")+'</div>';
}
const pendingTalentRefresh=new Set();
function updateTalentPlan(plan,message=""){
 state.talentPlans={...state.talentPlans};
 if(plan)state.talentPlans[state.spec]=plan;
 else delete state.talentPlans[state.spec];
 hideItemPreview();save();
 renderBaseStats(Object.values(state.equipped).map(getItem).filter(Boolean));
 renderTalentSheet();
 if(message)$("talentPlanStatus").textContent=message;
}
function adjustTalentNode(node,change){
 const plan=activeTalentPlan();
 if(!plan||node.dataset.treeSheet!=="current")return;
 const result=talentEdit(state.className,plan.ranks,node.dataset.talentNode,change,talentBudget(plan.level,plan.legacy));
 if(result.error){$("talentPlanStatus").textContent=result.error;return;}
 updateTalentPlan({...plan,ranks:result.ranks});
 $("currentTalents").querySelector('[data-talent-node="'+node.dataset.talentNode+'"]')?.focus();
}
function renderTalentSheet(){
 const snapshot=restoreTalentSnapshot(state.armory?.talents);
 const build=activeTalentBuild();
 const suggested=build.ranks;
 $("talentSpec").innerHTML=sheetSpecOptions();
 $("talentSource").innerHTML=wow(talentGuideLink(),"Wowhead "+guideMode()+" talent guide");
 $("talentOverview").innerHTML=specOverviewMarkup();
 $("talentGuideMode").innerHTML=sheetOptionGroup("Guide mode",["PvE","PvP"],"guide-mode",guideMode());
 $("syncTalents").disabled=!state.armory?.identity||!window.felDesktop?.lookupTalents||pendingTalentRefresh.has(state.id);
 $("talentSyncStatus").textContent=pendingTalentRefresh.has(state.id)?"Refreshing talents…":
  snapshot?[snapshot.name,snapshot.updated?new Date(snapshot.updated).toLocaleString():""].filter(Boolean).join(" · "):
  state.armory?.identity?"Refresh to read your active talent allocation.":"Add a character from Classic Armory to compare your active talents.";
 const known=new Set((window.foreverTalentTrees[state.className]||[]).flatMap(tree=>tree.talents.map(t=>String(t.definition_id))));
 const compatible=snapshot&&!Object.keys(snapshot.ranks).some(key=>!known.has(key));
 const plan=activeTalentPlan();
 const displayed=plan?.ranks||(compatible?snapshot.ranks:null);
 $("talentPlanControls").innerHTML=(plan?'<label>Target level <input id="talentPlanLevel" type="number" min="1" max="60" value="'+plan.level+'"></label><label>Talented Legacy rank <input id="talentPlanLegacy" type="number" min="0" max="5" value="'+plan.legacy+'"></label><button data-talent-action="reset">Clear points</button><button data-talent-action="discard">Return to synced talents</button>':
  '<button data-talent-action="start">'+(compatible?"Edit synced talents":"Start talent plan")+'</button>')+
  (suggested?'<button data-talent-action="use-build">Try selected build</button>':"");
 $("talentPlanStatus").textContent=plan?spentTalentPoints(plan.ranks)+" / "+talentBudget(plan.level,plan.legacy)+" spent · Click to add, right-click or Shift+Enter to remove.":"";
 $("currentTalents").innerHTML=displayed?talentTrees(displayed):'<p class="empty">'+
  (snapshot?"The imported ranks do not match the bundled Forever tree.":"Your active build will appear here after sync.")+'</p>';
 const builds=availableTalentBuilds();
 $("talentBuildButtons").innerHTML=builds.map(entry=>variantButton(entry.name,entry.key,"talent-build",build.key)).join("");
 if(!suggested){
  $("suggestedTalents").innerHTML='<p class="empty">Open the '+guideMode()+' guide on Wowhead and paste a copied allocation to compare it here.</p>';
  return;
 }
 const credit=build.verifiedWowhead?"Verified allocation · "+wow(build.source,"Wowhead featured guide")+
  (build.calculator?" · "+wow(build.calculator,"Wowhead calculator"):""):
  "Imported allocation · "+wow(build.source||talentGuideLink(),build.source?"Wowhead calculator":"Wowhead guide");
 $("suggestedTalents").innerHTML='<div class="build-caption"><strong>'+escapeHtml(build.name)+'</strong><p>'+credit+
  (displayed?' · <span class="up">+ Add</span> · <span class="down">− Remove</span>':"")+'</p></div>'+
  talentTrees(suggested,displayed,build.flex||[],"suggested");
}
function renderBuildSheets(){
 if(!document.getElementById("bisControls"))return;
 renderBisSheet();
 renderTalentSheet();
}
async function refreshTalents(){
 const profile=state;
 if(!profile.armory?.identity||pendingTalentRefresh.has(profile.id))return;
 pendingTalentRefresh.add(profile.id);
 renderTalentSheet();
 let error="";
 try{
  const cls=({Warrior:1,Paladin:2,Hunter:3,Rogue:4,Priest:5,Shaman:7,Mage:8,Warlock:9,Druid:11})[profile.className];
  const response=await window.felDesktop.lookupTalents(profile.armory.identity,cls);
  const snapshot=restoreTalentSnapshot(response.talents);
  if(!snapshot)throw Error(response.error||"Classic Armory did not return active talents.");
  profile.armory.talents=snapshot;
  save();
 }catch(e){error=e.message;}
 finally{
  pendingTalentRefresh.delete(profile.id);
  if(state===profile){renderTalentSheet();if(error)$("talentSyncStatus").textContent=error;}
 }
}
document.addEventListener("click",event=>{
 const control=event.target.closest("button");
 if(!control)return;
 if(control.id==="syncTalents")refreshTalents();
 if(control.id==="startGearTrial")startGearTrial();
 if(control.id==="restoreGearTrial")endGearTrial(true);
 if(control.id==="keepGearTrial")endGearTrial(false);
 if(control.id==="tryBisGear"){
  startGearTrial(bisPlan());
  location.hash="armory";routePage();
 }
 const talentAction=control.dataset.talentAction;
 if(talentAction){
  const existing=activeTalentPlan()||{level:60,legacy:0,ranks:{}};
  if(talentAction==="discard")updateTalentPlan(null);
  if(talentAction==="reset")updateTalentPlan({...existing,ranks:{}});
  if(talentAction==="start"){
   const synced=restoreTalentPlan({...existing,ranks:syncedTalentRanks()},state.className);
   updateTalentPlan(synced||existing);
  }
  if(talentAction==="use-build"){
   const plan={...existing,ranks:{...activeTalentBuild().ranks}};
   const valid=restoreTalentPlan(plan,state.className);
   if(valid)updateTalentPlan(valid);
   else $("talentPlanStatus").textContent=talentRankLimit(talentTreeData(state.className),plan.ranks,talentBudget(plan.level,plan.legacy));
  }
 }
 if(control.dataset.talentNode&&control.dataset.treeSheet==="current")adjustTalentNode(control,event.shiftKey?-1:1);
 const field=control.dataset.sheetControl;
 if(field==="guide-mode"){
  state.guideMode=control.value==="PvP"?"PvP":"PvE";
  updateCatalog();
  $("wowheadBuildForm").reset();
  $("wowheadImportStatus").textContent="";
  resetFilters();save();renderAll();
  control.closest(".page")?.querySelector('[data-sheet-control="guide-mode"][aria-pressed="true"]')?.focus();
 }else if(field==="talent-build"){
  talentPreferences.set(sheetKey(),control.value);renderTalentSheet();
  $("talentBuildButtons").querySelector("[aria-pressed=true]")?.focus();
 }else if(field){
  bisPreferences.set(sheetKey(),{...bisPreferences.get(sheetKey()),[field]:control.value});
  renderBisSheet();
 }
 const slot=control.dataset.bisSlot;
 if(slot){
  const item=bisPlan()[slot];
  if(item)showCompare(item,slot);
 }
});
document.addEventListener("submit",event=>{
 if(event.target.id!=="wowheadBuildForm")return;
 event.preventDefault();
 const name=$("wowheadBuildName").value.trim();
 const input=$("wowheadBuildRanks").value.trim();
 const result=/^https?:\/\//i.test(input)?parseWowheadTalentLink(input,state.className):parseWowheadRanks(input,state.className);
 const status=$("wowheadImportStatus");
 if(!name||result.error){status.textContent=result.error||"Enter a name for this build.";return;}
 const builds=importedWowheadBuilds().filter(build=>build.name!==name);
 if(builds.length>=20){status.textContent="This spec and mode already have 20 saved builds. Use an existing name to replace it.";return;}
 state.wowheadBuilds={...state.wowheadBuilds,[guideBuildKey()]:[...builds,{name,ranks:result.ranks,...(result.source?{source:result.source}:{})}]};
 talentPreferences.set(sheetKey(),"import:"+name);
 event.target.reset();
 status.textContent="Build saved for "+guideMode()+" "+state.spec+".";
 save();renderTalentSheet();
});
document.addEventListener("change",event=>{
 if(["talentPlanLevel","talentPlanLegacy"].includes(event.target.id)){
  const plan=activeTalentPlan();
  if(!plan)return;
  const key=event.target.id==="talentPlanLevel"?"level":"legacy";
  const requested=Math.floor(Number(event.target.value));
  if(!Number.isFinite(requested)){event.target.value=plan[key];return;}
  const next={...plan,[key]:Math.min(key==="level"?60:5,Math.max(key==="level"?1:0,requested))};
  if(spentTalentPoints(next.ranks)>talentBudget(next.level,next.legacy)){
   event.target.value=plan[key];
   $("talentPlanStatus").textContent="Remove points before lowering the talent budget.";
  }else updateTalentPlan(next);
  return;
 }
 const position=event.target.dataset.bisAlternative;
 if(position){
  const prefs=bisPreferences.get(sheetKey())||{};
  bisPreferences.set(sheetKey(),{...prefs,slots:{...prefs.slots,[position]:event.target.value}});
  renderBisSheet();
  $("bisContent").querySelector('[data-bis-alternative="'+position+'"]')?.focus();
  return;
 }
 if(!["bisSpec","talentSpec"].includes(event.target.id))return;
 $("activeSpec").value=event.target.value;
 $("activeSpec").dispatchEvent(new Event("change"));
});
function showTalentPreview(node){
 const talent=(window.foreverTalentTrees[state.className]||[]).flatMap(tree=>tree.talents).find(t=>t.definition_id===Number(node.dataset.talentNode));
 if(!talent)return;
 hideItemPreview();
 const id=talent.definition_id;
 const current=(activeTalentPlan()?.ranks||syncedTalentRanks())[id]||0;
 const build=activeTalentBuild();
 const suggested=node.dataset.treeSheet==="suggested"?build.ranks?.[id]||0:null;
 const description=rank=>rank?talent.descriptions[rank-1]||"Description unavailable.":"No points assigned.";
 const detail=(label,rank)=>'<p><b>'+label+' · '+rank+'/'+talent.max_rank+'</b><br>'+escapeHtml(description(rank))+'</p>';
 const preview=$("itemPreview");
 preview.classList.remove("with-comparison");
 preview.innerHTML='<section class="preview-card"><h3>'+escapeHtml(talent.name)+'</h3>'+
  (activeTalentPlan()||state.armory?.talents||suggested===null?detail("Current",current):"")+
  (suggested===null?current<talent.max_rank?detail("Next rank",current+1):"":detail("Suggested",suggested))+
  (talent.prerequisite?'<p>Requires '+escapeHtml(talentTreeData(state.className).flatMap(tree=>tree.talents).find(t=>t.definition_id===talent.prerequisite)?.name)+' · rank '+talent.prerequisiteRank+'</p>':"")+'</section>';
 preview.hidden=false;
 previewAnchor=node;
 node.setAttribute("aria-describedby","itemPreview");
 const box=node.getBoundingClientRect();
 preview.style.left=Math.max(12,Math.min(box.left,window.innerWidth-preview.offsetWidth-12))+"px";
 preview.style.top=Math.max(12,Math.min(box.bottom+8,window.innerHeight-preview.offsetHeight-12))+"px";
}
document.addEventListener("contextmenu",event=>{
 const node=event.target.closest('[data-tree-sheet="current"]');
 if(!node||!activeTalentPlan())return;
 event.preventDefault();adjustTalentNode(node,-1);
});
for(const eventName of ["pointerover","focusin"])document.addEventListener(eventName,event=>{
 const node=event.target.closest("[data-talent-node]");
 if(node&&(eventName!=="pointerover"||!node.contains(event.relatedTarget)))showTalentPreview(node);
});
for(const eventName of ["pointerout","focusout"])document.addEventListener(eventName,event=>{
 const node=event.target.closest("[data-talent-node]");
 if(node&&!node.contains(event.relatedTarget))hideItemPreview();
});

