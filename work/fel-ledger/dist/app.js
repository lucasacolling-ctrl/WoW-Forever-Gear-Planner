"use strict";
const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"})[ch]);
const options = (entries, selected) => entries.map(([value,label])=>`<option value="${escapeHtml(value)}" ${value===selected?"selected":""}>${escapeHtml(label)}</option>`).join("");
const slots = [
 ["Head","Head","♜"],["Neck","Neck","◇"],["Shoulders","Shoulders","⌂"],["Back","Back","◈"],["Chest","Chest","⬙"],["Wrists","Wrists","◫"],["Hands","Hands","✋"],["Waist","Waist","═"],
 ["Legs","Legs","Ⅱ"],["Feet","Feet","▰"],["Ring 1","Ring","○"],["Ring 2","Ring","○"],["Trinket 1","Trinket","✶"],["Trinket 2","Trinket","✶"],["Main hand","Main hand","†"],["Off-hand","Off-hand","⬡"],["Ranged","Wand","✦"],["Shirt","Shirt","◇"],["Tabard","Tabard","◇"]
];
const labels = {...extraLabels,hit:"Hit %",crit:"Crit %",ilvl:"Item level",dps:"Weapon DPS"};
const metrics = [
 ["power",/\+(\d+(?:\.\d+)?) spell power/i],
 ["shadow",/\+(\d+(?:\.\d+)?) shadow spell damage/i],
 ["hit",/(?:\+(\d+(?:\.\d+)?)% hit|Equi[p]: .*hit.*?by (\d+(?:\.\d+)?)%)/i],
 ["crit",/(?:\+(\d+(?:\.\d+)?)% crit|Equip: .*critical.*?by (\d+(?:\.\d+)?)%)/i],
 ["int",/\+(\d+) intellect/i],["sta",/\+(\d+) stamina/i],["spi",/\+(\d+) spirit/i],
 ["pen",/(?:\+(\d+) spell penetration|pierce (\d+) Magical Resistance)/i],
 ["dps",/\((\d+(?:\.\d+)?) damage per second\)/i],
 ["ilvl",/^Item Level (\d+)/i]
];
const statsFor = lines => ({...parsePermanentStats(lines),...Object.fromEntries(metrics.flatMap(([key, pattern])=>{
 const line = lines.find(line=>pattern.test(line));
 const groups = line?.match(pattern)?.slice(1) ?? [];
 return groups.some(Boolean)?[[key,Number(groups.find(Boolean))]]:[];
}))});
const knownIcons = {"25":"inv_helmet_62","27":"inv_helmet_51","71":"inv_jewelry_necklace_10","104":"inv_shoulder_19","107":"inv_shoulder_05","155":"inv_misc_cape_05","184":"inv_chest_cloth_51","185":"inv_chest_cloth_25","218":"inv_bracer_13","263":"inv_gauntlets_19","264":"inv_gauntlets_14","303":"inv_belt_31","304":"inv_belt_29","337":"inv_pants_09","363":"inv_boots_05","364":"inv_boots_cloth_02","403":"inv_jewelry_ring_35","404":"inv_jewelry_ring_24","433":"inv_misc_blizzcon09_graphicscard","434":"inv_jewelry_talisman_10","435":"inv_jewelry_talisman_08","436":"inv_misc_root_02","484":"inv_jewelry_talisman_12","485":"inv_staff_29","529":"inv_misc_bone_taurenskull_01","530":"inv_misc_bone_elfskull_01","Deathmist Mask":"inv_helmet_29","Green Lens":"inv_helmet_44","Lady Maye's Pendant":"inv_jewelry_necklace_08","Flameweave Cuffs":"inv_bracer_05","Compound Gloves":"inv_gauntlets_17","Master's Belt":"inv_belt_04","Master's Leggings":"inv_pants_09","Deathmist Leggings":"inv_pants_08","Emperor's Seal":"inv_jewelry_ring_24","Zarla's Snack Pouch":"inv_misc_bag_06","Cleansed Vilebranch Icon":"inv_misc_coin_08"};
const shadowCatalog = window.gearData.map(row=>({...row,id:String(row.k),icon:knownIcons[row.k],numbers:statsFor(row.stats)}));
const specializations = window.specLists;
const wowheadDetailsById = new Map(wowheadItemDetails.map(row=>[row[0],row]));
const existingItemIds = new Set(window.foreverItems.map(row=>row[0]));
const gameItems = [
 ...window.foreverItems.map(row=>wowheadDetailsById.get(row[0])||row),
 ...wowheadItemDetails.filter(row=>!existingItemIds.has(row[0]))
];
const classIds = {Warrior:1,Paladin:2,Hunter:4,Rogue:8,Priest:16,Shaman:64,Mage:128,Warlock:256,Druid:1024};
const dungeonSources = [
 ["Scholomance",/scholomance|kirtonos|gandling|frostwhisper/i],
 ["Upper Blackrock Spire",/upper blackrock spire|drakkisath|valthalak|rend blackhand|jed runewatcher|for the horde!/i],
 ["Lower Blackrock Spire",/lower blackrock spire|quartermaster zigris|highlord omokk|war master voone|wyrmthalak/i],
 ["Stratholme",/stratholme|baron rivendare|cannon master willey/i],
 ["Dire Maul",/dire maul|gordok tribute/i],
 ["Blackrock Depths",/blackrock depths|ring of law/i],
 ["Blackmaw Hold",/blackmaw hold|impaan the imprisone?r/i],
 ["Pix Xizzix",/pix xizzix/i],
 ];
function sourceGroup(source) {
 const zone=dungeonSources.find(([,pattern])=>pattern.test(source));
 return zone?.[0] || source.split(":")[0] || "Source unlisted";
}
const gameById = new Map(gameItems.map(row=>[row[0],row]));
const normalizeItemName = value => value.normalize("NFKC").toLowerCase().replace(/[^a-z0-9]/g,"");
const gameByName = new Map();
for(const row of gameItems){
 const name=normalizeItemName(row[1]);
 if(!gameByName.has(name))gameByName.set(name,[]);
 gameByName.get(name).push(row);
}
const curatedByGameId = new Map(shadowCatalog.map(x=>[Number(x.url.match(/item=(\d+)/)?.[1]),x]));
const professions = ["Alchemy","Blacksmithing","Cooking","Enchanting","Engineering","First Aid","Fishing","Herbalism","Leatherworking","Mining","Poisons","Skinning","Tailoring","Other crafts"];
function craftProfession(item) {
 const source=item.steps||"";
 const gameId=Number(item.url?.match(/item=(\d+)/)?.[1]);
 const databaseSource=gameById.get(gameId)?.[6]||"";
 const recipe=[source,databaseSource].find(value=>/^Crafted\b/i.test(value));
 const recipeName=recipe?.match(/^Crafted:\s*([^;]+)/i)?.[1];
 const professionRequirements=(item.stats||[]).filter(line=>/^Requires\b/i.test(line));
 const description=[recipeName,item.req,...professionRequirements].filter(Boolean).join(" ");
 return professions.find(name=>new RegExp("\\b"+name+"\\b","i").test(description)) ||
  (recipe?"Other crafts":null);
}
const hiddenCrafts=character=>professions.filter(name=>Array.isArray(character.hiddenCrafts)
 ? character.hiddenCrafts.includes(name) : name==="Tailoring"&&character.hideTailor!==false);
const craftHidden=item=>hiddenCrafts(state).includes(craftProfession(item));
function reputationGear(item){
 const id=Number(item.url?.match(/item=(\d+)/)?.[1]);
 if(gameById.get(id)?.[11])return true;
 const rank="friendly|honored|revered|exalted";
 const explicit=new RegExp("\\b(?:reach|requires?)\\s+(?:"+rank+")\\b|\\b(?:"+rank+")\\s+(?:with|reputation|amongst)\\b|\\breputation (?:reward|vendor|requirement|unconfirmed)","i");
 const requirement=new RegExp("^Requires .+\\s-\\s(?:"+rank+")\\b","i");
 return explicit.test([item.steps,item.req,gameById.get(id)?.[6]].filter(Boolean).join(" "))||
  (item.stats||[]).some(line=>requirement.test(line));
}
const upgradeIdentity=item=>gameIdentity(item)||item.id;
let skippedUpgrades=new Set();
const acquisitionFilters={
 excludeProfessionUpgrades:"routeExcludeProfession",
 excludeReputationUpgrades:"routeExcludeReputation"
};
function acquisitionAllowed(item){
 return !item.hidden&&!craftHidden(item)&&
  !(state.excludeProfessionUpgrades&&craftProfession(item))&&
  !(state.excludeReputationUpgrades&&reputationGear(item));
}
function renderCraftFilters(){
 const hidden=hiddenCrafts(state);
 $("craftSummary").textContent=hidden.length?"Craft filters · "+hidden.length+" hidden":"Craft filters";
 $("hideAllCrafts").checked=hidden.length===professions.length;
 $("hideAllCrafts").indeterminate=hidden.length>0&&hidden.length<professions.length;
 $("craftOptions").innerHTML=professions.map(name=>'<label><input type="checkbox" data-profession="'+name+'" '+(hidden.includes(name)?"checked":"")+'> '+name+'</label>').join("");
}
const dbItems = new Map();
function databaseItem(row) {
 const [gameId,name,slot,subclass,numbers,lines,source,mask,hidden,unique,quality] = row;
 if(dbItems.has(gameId))return dbItems.get(gameId);
 const id="item-"+gameId;
 const curated=curatedByGameId.get(gameId);
 const verified=gameId===18761?curated:null;
 const details=verified?.stats||lines;
 const enriched={...parsePermanentStats(details),...numbers,...verified?.numbers};
 const item={id,name,slot,numbers:enriched,subclass,hidden,unique,quality,route:sourceGroup(source),
   steps:source||"Open the Forever item page for acquisition details.",
   url:"https://www.wowhead.com/forever/item="+gameId,icon:row[12]||curated?.icon,
   req:hidden?"Availability unconfirmed":(/tailoring/i.test(source)?"Tailoring craft":""),
   stats:[...Object.entries(enriched).map(([key,value])=>labels[key]+" "+value),...details]};
 dbItems.set(gameId,item);
 return item;
}
const byId = new Map(shadowCatalog.map(item=>[item.id,item]));
const key = "fel-ledger-characters-v2";
const emptyProgress=()=>({equipped:{},owned:{},custom:{},quests:{Alliance:{},Horde:{}},faction:"Alliance",hideTailor:true,portrait:""});
function readSaved(id) { try {return JSON.parse(localStorage.getItem(id));} catch {return null;} }
const legacy = readSaved("fel-ledger-v1");
const starter = {...emptyProgress(),...legacy,id:"warlock-main",first:"Main",last:"",className:"Warlock",spec:"Demonology"};
let roster = readSaved(key);
if(!roster?.characters?.length) roster={active:starter.id,characters:[starter]};
let state = roster.characters.find(x=>x.id===roster.active)||roster.characters[0];
let catalog = [];
let selectedGameItem = null;
let editingProfile = false;
function updateCatalog() {
 const spec=wowheadSpecKey(state.className,state.spec);
 const groups=state.guideMode==="PvP"?[]:wowheadGearCatalog.get(spec)||[];
 const picks=new Map();
 for(const group of groups)for(const [index,id] of group.entries()){
  const row=gameById.get(id);
  if(row&&!row[8]&&!picks.has(id))picks.set(id,{...databaseItem(row),rank:index===0?"BiS":"Alt BiS"});
 }
 if(groups.length&&spec==="warlock/demonology") for(const set of wowheadDemonologySets)for(const id of set.ids){
  const row=gameById.get(id);
  if(row&&!row[8])picks.set(id,{...databaseItem(row),rank:"BiS"});
 }
 const opposingFaction=state.faction==="Alliance"?"Horde":"Alliance";
 catalog=[...picks.values()].filter(item=>!new RegExp("^"+opposingFaction+"(?: only|[.:]|\\s+counterpart)","i").test(item.steps));
}
updateCatalog();
let detail;
let routeFilter = null;
let toastTimer;
let searching = "";
const getItem = id => {
 const row=typeof id==="string"&&id.startsWith("item-")?gameById.get(Number(id.slice(5))):null;
 const manual=state.custom[id];
 if(manual){
  if(id.startsWith("armory-")){
   const gameId=Number(id.match(/-(\d+)$/)?.[1]);
   const source=gameById.get(gameId);
   if(!source)return manual;
   const current=databaseItem(source);
   const numbers={...current.numbers,...manual.numbers};
   const weaponLines=[...current.stats,...manual.stats].filter(line=>weaponDamageRange.test(line));
   const effects=parsePermanentStats(current.stats.filter(line=>!weaponDamageRange.test(line)));
   const legacyWeaponStats=new Map();
   for(const line of weaponLines){
    const match=/(\d+(?:\.\d+)?)\s+(arcane|fire|frost|holy|nature|shadow)\s+damage\b/i.exec(line);
    if(!match)continue;
    const school=match[2].toLowerCase(), maximum=Number(match[1]);
    if(numbers[school]!==maximum)continue;
    legacyWeaponStats.set(school,maximum);
    if(effects[school]!=null)numbers[school]=effects[school];
    else delete numbers[school];
   }
   for(const key of ["hit","crit","haste","dodge","parry","block"]){
    const rating=current.numbers[key+"Rating"];
    if(rating!=null&&current.numbers[key]==null&&numbers[key]===rating)delete numbers[key];
   }
   const stats=manual.stats.filter(line=>!["hit","crit","haste","dodge","parry","block"].some(key=>numbers[key]==null&&new RegExp("^"+labels[key].replace(" %","")+" (?:% )?\\d","i").test(line)));
   const cleaned=stats.filter(line=>![...legacyWeaponStats].some(([school,value])=>
    line.toLowerCase()===school+" damage "+value));
   return {...manual,numbers,stats:[...cleaned,...current.stats]};
  }
  const matches=(gameByName.get(normalizeItemName(manual.name))||[]).filter(x=>!x[8]&&x[2]===manual.slot);
  if(matches.length===1){
   const base=databaseItem(matches[0]);
   const overrides=Object.fromEntries(Object.entries(manual.numbers).filter(([k,v])=>k!=="ilvl"&&v!=null));
   const numbers={...base.numbers,...overrides};
   return {...manual,url:base.url,numbers,stats:[...Object.entries(numbers).map(([k,v])=>labels[k]+" "+v),...matches[0][5]],databaseMatch:true};
  }
  return manual;
 }
 return byId.get(id)||(row?databaseItem(row):undefined);
};
const equippedAt = position => getItem(state.equipped[position]);
const hasOwned = item => !!(state.owned[item.id]||state.owned[curatedByGameId.get(gameIdentity(item))?.id]);
const isEquipped = id => {
 const target=getItem(id);
 return Object.values(state.equipped).some(current=>{
  if(current===id)return true;
  if(!target)return false;
  const item=getItem(current);
  const identity=gameIdentity(item);
  return identity!==null&&identity===gameIdentity(target);
 });
};
const slotType = position => slots.find(([p])=>p===position)?.[1];
const positions = item => item.slot==="Two-hand"?["Main hand"]:item.slot==="One-hand"?["Main hand",...(state.className==="Warrior"||state.className==="Rogue"||state.className==="Hunter"||state.className==="Shaman"?["Off-hand"]:[])]:slots.filter(([,type])=>type===item.slot).map(([position])=>position);
const defaultPosition = item => positions(item).find(p=>state.equipped[p]===item.id) || positions(item).find(p=>!equippedAt(p)) || positions(item)[0];
const wow = (url, text, extra="")=>`<a href="${escapeHtml(url)}" target="_blank" rel="noopener" ${extra}>${escapeHtml(text)}</a>`;
function toast(message) {
 clearTimeout(toastTimer);
 $("toast").textContent=message;
 toastTimer=setTimeout(()=>$("toast").textContent="",3800);
}
function save() {
 try { localStorage.setItem(key,JSON.stringify(roster)); }
 catch { toast("Browser storage is unavailable. Changes will last for this session."); }
}
const itemIconCache = new Map(Object.entries(window.verifiedItemIcons||{}));
const pendingItemIcons = new Map();
function iconItemId(item){
 const linked=item?.url?.match(/\bitem=(\d+)/)?.[1];
 if(linked)return linked;
 const candidates=gameByName.get(normalizeItemName(item?.name||""))||[];
 const matches=candidates.filter(row=>row[2]===item?.slot&&!row[8]);
 if(matches.length===1)return String(matches[0][0]);
 const shared=matches.length>1&&itemIconCache.get(String(matches[0][0]));
 return shared&&matches.every(row=>itemIconCache.get(String(row[0]))===shared)?String(matches[0][0]):null;
}
function icon(item,slot,css) {
 const glyph=slots.find(([,type])=>type===slot)?.[2] || "✦";
 const id=iconItemId(item);
 const name=itemIconCache.get(id)||item?.icon;
 return `<span class="${css}" aria-hidden="true"${id?` data-item-icon="${id}"`:""}><span>${glyph}</span>${name?`<img alt="" loading="lazy" src="https://wow.zamimg.com/images/wow/icons/medium/${escapeHtml(name)}.jpg">`:""}</span>`;
}
function resolveItemIcon(id){
 if(itemIconCache.has(id))return Promise.resolve(itemIconCache.get(id));
 if(!pendingItemIcons.has(id)){
  const lookup=fetch("https://nether.wowhead.com/forever/tooltip/item/"+id,{credentials:"omit"})
   .then(response=>response.ok?response.json():null)
   .then(data=>{
    if(!/^[a-z0-9_]+$/i.test(data?.icon||""))return null;
    itemIconCache.set(id,data.icon);
    return data.icon;
   }).catch(()=>null).finally(()=>pendingItemIcons.delete(id));
  pendingItemIcons.set(id,lookup);
 }
 return pendingItemIcons.get(id);
}
function loadItemIcon(node){
 if(!node.isConnected||node.querySelector("img"))return;
 const id=node.dataset.itemIcon;
 resolveItemIcon(id).then(name=>{
  if(!name||!node.isConnected||node.dataset.itemIcon!==id||node.querySelector("img"))return;
  const image=document.createElement("img");
  image.alt="";
  image.src="https://wow.zamimg.com/images/wow/icons/medium/"+name+".jpg";
  node.append(image);
 });
}
const itemIconObserver = typeof IntersectionObserver==="function"?new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting||!entry.target.isConnected){
  itemIconObserver.unobserve(entry.target);
  if(entry.isIntersecting)loadItemIcon(entry.target);
 }
}):null;
function watchItemIcons(root,immediate=false){
 for(const node of root.querySelectorAll?.("[data-item-icon]:not(:has(img))")||[]){
  if(immediate||!itemIconObserver)loadItemIcon(node);
  else itemIconObserver.observe(node);
 }
}
document.addEventListener("error",event=>{
 if(event.target.matches?.("[data-item-icon] > img"))event.target.remove();
},true);
function displaced(item,position) {
 const result = new Set([position]);
 if(item.slot==="Two-hand") result.add("Off-hand");
 if(position==="Off-hand" && equippedAt("Main hand")?.slot==="Two-hand") result.add("Main hand");
 for(const [p,id] of Object.entries(state.equipped)) if(id===item.id) result.add(p);
 return [...result];
}
const gameIdentity=item=>Number(item?.url?.match(/item=(\d+)/)?.[1])||null;
function canWear(item,position){
 if(!item||!positions(item).includes(position))return false;
 const row=gameById.get(gameIdentity(item));
 return !(row?.[7]>=0)||!!(row[7]&classIds[state.className]);
}
function equip(item,position) {
 if(!canWear(item,position)){toast("This item cannot be worn in that slot by the selected class.");return;}
 const identity=gameIdentity(item);
 const unique=item.unique||gameById.get(identity)?.[9]||item.stats.some(line=>/^Unique(?:-Equipped)?$/i.test(line));
 if(unique&&identity){
  for(const [slot] of slots)if(gameIdentity(equippedAt(slot))===identity)delete state.equipped[slot];
 }
 for(const p of displaced(item,position)) delete state.equipped[p];
 state.equipped[position]=item.id;
 if(!state.gearTrial)state.owned[item.id]=true;
 save();
 renderAll();
 toast(`${item.name} equipped in ${position}.`);
}
function startGearTrial(plan){
 state.gearTrial??={equipped:{...state.equipped}};
 if(plan){
  const equipped={};
  const seen=new Set();
  for(const [position] of slots){
   const item=plan[position];
   if(!canWear(item,position)||(position==="Off-hand"&&plan["Main hand"]?.slot==="Two-hand"))continue;
   const identity=gameIdentity(item)||item.id;
   if(seen.has(identity))continue;
   seen.add(identity);
   equipped[position]=item.id;
  }
  state.equipped=equipped;
 }
 save();renderAll();
}
function endGearTrial(restore){
 if(!state.gearTrial)return;
 if(restore)state.equipped={...state.gearTrial.equipped};
 delete state.gearTrial;
 save();renderAll();
}
function slotMarkup([position,type,glyph]) {
 const item=equippedAt(position);
 const blocked=position==="Off-hand" && equippedAt("Main hand")?.slot==="Two-hand";
 const stats=item?Object.entries(comparisonNumbers(item)).filter(([key,value])=>Number.isFinite(value)&&value!==0)
  .map(([key,value])=>`${value>0?"+":""}${value}${percentStats.has(key)?"%":""} ${labels[key].replace(" %","")}`).join(" · "):"";
 return `<button class="slot ${item?"filled":""}" data-position="${position}" ${item?'data-preview-equipped':(blocked?'title="Occupied by two-hand weapon"':"")}>${item?icon(item,type,"slot-icon"):`<span class="slot-icon" aria-hidden="true">${glyph}</span>`}<span class="slot-text"><b>${position}</b><small>${escapeHtml(item?.name || (blocked?"Two-hand equipped":"Empty"))}</small>${stats?`<span class="equipped-stats">${escapeHtml(stats)}</span>`:""}</span></button>`;
}
function renderArmory() {
 hideItemPreview();
 $("upgradeStatus").textContent="";
 $("gearTrialStatus").hidden=!state.gearTrial;
 $("startGearTrial").hidden=!!state.gearTrial;
 $("bonusHit").value=state.hitBonuses?.[state.spec]??"";
 $("hitOverride").hidden=scoringProfile().cap===null;
 $("excludeProfessionUpgrades").checked=!!state.excludeProfessionUpgrades;
 $("excludeReputationUpgrades").checked=!!state.excludeReputationUpgrades;
 $("leftSlots").innerHTML=slots.slice(0,8).map(slotMarkup).join("");
 $("rightSlots").innerHTML=slots.slice(8).map(slotMarkup).join("");
 watchItemIcons($("leftSlots"),true);
 watchItemIcons($("rightSlots"),true);
 const worn=Object.values(state.equipped).map(getItem).filter(Boolean);
 $("loadCount").textContent=`${worn.length} items equipped`;
 $("armorySyncStatus").textContent=state.armory?.updated?`Classic Armory synced ${new Date(state.armory.updated).toLocaleString()}`:"";
 renderBaseStats(worn);
 const next=questData[state.faction].findIndex((_,i)=>!state.quests[state.faction][i]);
 $("nextQuest").textContent=next===-1?"Checklist complete":`${state.faction} · ${questData[state.faction][next][0]}`;
 $("portrait").hidden=false;
 $("restoreGearSnapshot").hidden=!state.armory?.equipmentSnapshot||state.armory.signature===loadoutSignature(state.equipped);
 document.querySelector(".gear-layout").classList.toggle("without-portrait",$("portrait").hidden);
 $("portrait").style.backgroundImage=state.portrait?`url("${state.portrait}")`:"";
 renderArmoryPortrait();
}
function renderCatalog() {
 hideItemPreview();
 const filter=$("slotFilter").value;
 const status=$("statusFilter").value;
 const query=searching.trim().toLowerCase();
 const shown=catalog.filter(item=>
 !craftHidden(item) &&
 (!filter || item.slot===filter || (filter==="Main hand" && ["Two-hand","One-hand"].includes(item.slot))) &&
 (!routeFilter || (farmStop(item)===routeFilter&&farmTarget(item))) &&
 (!query || `${item.name} ${item.route} ${item.steps}`.toLowerCase().includes(query)) &&
 (!status || (status==="targets"&&!hasOwned(item)) || (status==="owned"&&hasOwned(item)) || (status==="equipped"&&isEquipped(item.id)))
 );
 $("resultCount").textContent=`${shown.length} ${shown.length===1?"item":"items"}${routeFilter?" · "+routeFilter:""}`;
 $("catalog").innerHTML=shown.length?shown.map(item=>{
 const equipped=isEquipped(item.id), owned=hasOwned(item);
 const statusLabel=equipped?"Equipped":owned?"Owned":item.rank;
 return `<article class="catalog-row" data-preview-target="${escapeHtml(item.id)}"><div class="catalog-name">${icon(item,item.slot,"item-icon")}<div>${wow(item.url,item.name,item.icon?"":'data-wh-icon-size="small"')}<small>${escapeHtml(item.slot)}${item.req?` · <span class="${/Requires your Tailoring/.test(item.req)?"danger":""}">${escapeHtml(item.req)}</span>`:""}</small></div></div><span class="route-meta">${escapeHtml(item.route)}</span><span class="pill ${equipped?"up":""}">${escapeHtml(statusLabel)}</span><div class="action-group"><button class="quiet" data-compare="${escapeHtml(item.id)}">Compare</button><button data-equip="${escapeHtml(item.id)}" ${equipped?"disabled":""} aria-label="${escapeHtml("Equip "+item.name)}">${equipped?"✓ Equipped":"✓ Equip"}</button></div></article>`;
 }).join(""):`<div class="empty">No items match your filters.</div>`;
 itemIconObserver?.disconnect();
 watchItemIcons($("catalog"));
 window.$WowheadPower?.refreshLinks?.();
}
function renderRoute() {
 renderSpecRoute();
}
function renderQuests() {
 const faction=state.faction, list=questData[faction], tracked=state.quests[faction];
 const done=list.filter((_,i)=>tracked[i]).length;
 $("faction").textContent=faction;
 document.querySelectorAll("[data-faction]").forEach(btn=>btn.setAttribute("aria-pressed",btn.dataset.faction===faction));
 $("questTitle").textContent=faction+" route";
 $("questCount").textContent=`${done} of ${list.length} steps complete`;
 $("questProgress").max=list.length;
 $("questProgress").value=done;
 $("quests").innerHTML=list.map(([title,body],i)=>`<label class="quest ${tracked[i]?"done":""}"><input type="checkbox" data-quest="${i}" ${tracked[i]?"checked":""}><div><b>${escapeHtml(title)}</b><span>${escapeHtml(body)}</span></div></label>`).join("");
}
function renderAll(){ renderProfile();renderArmory();renderCatalog();renderRoute();renderQuests(); if(typeof renderBuildSheets==="function")renderBuildSheets(); }
function routePage() {
 hideItemPreview();
 const page=["armory","bis","talents","route","attunement"].includes(location.hash.slice(1))?location.hash.slice(1):"armory";
 document.querySelectorAll(".page").forEach(el=>el.hidden=el.id!==page);
 document.querySelectorAll(".bar nav a").forEach(a=>a.hash==="#"+page?a.setAttribute("aria-current","page"):a.removeAttribute("aria-current"));
}
function statCard(title,item) {
 return `<section class="compare-card"><p class="eyebrow">${title}</p><h3 style="color:${tooltipQuality(item)}">${escapeHtml(item?.name || "Empty slot")}</h3>${item?`<ul>${itemTooltipLines(item)||"<li>No stats entered</li>"}</ul>`:""}</section>`;
}
const shadowStatGuide="https://www.wowhead.com/forever/it/guide/classes/warlock/demonology/stat-priority-pve-dps";
const classStatGuide="https://undying.app/guides/stats";
const healerWeights={power:1,heal:1,int:.65,spi:.52,mp5:2.1,crit:7,haste:5};
const tankWeights={sta:1.6,armor:.12,agi:.85,def:1.6,blockValue:.75,dodge:16,parry:15,block:8,hit:8,expertise:.85};
const spellWeights={power:1,spellDamage:1,hit:14,crit:10,haste:7,int:.45,spi:.16,pen:.6};
const physicalWeights={dps:3,hit:13,expertise:1,crit:10,haste:7,str:1.45,agi:1.3,ap:.5,armorPen:.4,weaponSkill:2};
const hunterWeights={dps:3.5,hit:14,agi:1.9,rap:.55,ap:.55,crit:11,haste:6,int:.16};
const statProfiles={
 Warlock:{
  Demonology:["spell",{hit:14.3,crit:10.92,haste:9.5,shadow:.79,fire:.18,int:.50,mp5:.35,pen:1.03},shadowStatGuide],
  "Fire Demonology":["spell",{hit:13.4,crit:7.98,haste:5.7,fire:.73,shadow:.2,int:.15,mp5:0,pen:1.01},
   "https://mythicsim.com/wow-forever/stat-priority/demonology-warlock-fire"],
  Affliction:["spell",{shadow:.95,crit:11,haste:4,hit:11}],
  Destruction:["spell",{fire:.9,shadow:.35,crit:12,haste:9,hit:12}]
 },
 Mage:{Arcane:["spell",{arcane:.9,int:.65}],Fire:["spell",{fire:.9,crit:12}],Frost:["spell",{frost:.85,arcane:.25,crit:11}]},
 Priest:{Discipline:["heal",{int:.75}],Holy:["heal",{spi:.75}],Shadow:["spell",{shadow:.95,hit:15,crit:11}]},
 Druid:{Balance:["spell",{arcane:.7,nature:.7,crit:11}],Feral:["physical",{agi:1.55,str:1.55,crit:12}],"Feral Tank":["tank",{armor:.16,sta:1.7,block:0,blockValue:0,parry:0}],Restoration:["heal",{spi:.75,crit:4}]},
 Shaman:{Elemental:["spell",{nature:.9,fire:.3,haste:9}],Enhancement:["hybrid",{str:1.22,int:1.15,power:1.08},null,3],Restoration:["heal",{crit:9,spi:.4}]},
 Paladin:{Holy:["heal",{int:.85,spi:.36}],Protection:["tank",{power:.75,str:.55}],Retribution:["hybrid",{str:1.7,int:.9,power:.8},null,2]},
 Rogue:{Assassination:["physical",{agi:1.8,expertise:1.3},null,2],Combat:["physical",{dps:3.8,expertise:1.3},null,3],Subtlety:["physical",{agi:1.85,crit:11},null,2]},
 Hunter:{["Beast Mastery"]:["hunter",{rap:.68,ap:.68}],Marksmanship:["hunter",{dps:4.2}],Survival:["hunter",{agi:2.1,crit:12}]},
 Warrior:{Arms:["physical",{str:1.65}],Fury:["physical",{weaponSkill:4,crit:12},null,2],Protection:["tank",{str:.45}]}
};
function scoringProfile(){
 const [role,adjustments,source,extraHit=0]=statProfiles[state.className]?.[state.spec]||["spell",{}];
 const roleWeights={spell:spellWeights,heal:healerWeights,tank:tankWeights,
  physical:physicalWeights,hunter:hunterWeights,hybrid:physicalWeights};
 const published=window.publishedStatWeights?.[state.className]?.[state.spec];
 return {role,weights:published||{sta:.12,armor:.008,spi:.06,...roleWeights[role],...adjustments},
  cap:role==="spell"?17:role==="heal"?null:8,extraHit,
  source:published?"https://naowh.gg/forever/stat-weights":source||classStatGuide};
}
function createSwapScorer(equipped){
 const profile=scoringProfile();
 const cache=new Map();
 const numbers=item=>{
  if(!item)return {};
  if(!cache.has(item))cache.set(item,comparisonNumbers(item));
  return cache.get(item);
 };
 const gearHit=Object.values(equipped).reduce((sum,item)=>sum+(numbers(item).hit||0),0);
 const observedHit=state.armory?.combat?.[{spell:"spell_hit",hunter:"ranged_hit"}[profile.role]||"melee_hit"];
 const reference=state.armory?.equipmentSnapshot||
  (state.armory?.signature===loadoutSignature(state.equipped)?state.equipped:null);
 const referenceHit=reference?Object.values(reference).map(getItem).reduce((sum,item)=>sum+(numbers(item).hit||0),0):0;
 const plan=activeTalentPlan();
 const hitFrom=ranks=>{
  const bonus=talentBonuses(state.className,ranks,{}, {},state.spec);
  return (bonus.hit||0)+(["spell","hybrid"].includes(profile.role)?bonus.spellHit||0:0);
 };
 const hasObserved=reference&&Number.isFinite(observedHit)&&(!plan||!!state.armory?.talents);
 const calculated=hasObserved?observedHit-referenceHit:hitFrom(syncedTalentRanks());
 const change=plan?hitFrom(plan.ranks)-hitFrom(syncedTalentRanks()):0;
 const bonus=nonGearHit(state.hitBonuses?.[state.spec]??calculated+change);
 const currentHit=gearHit+bonus;
 const hitValue=hit=>{
  if(!profile.cap)return 0;
  const limited=Math.max(hit,0);
  const overflow=profile.role==="hybrid"?Math.min(limited,17):Math.min(limited,27);
  return Math.min(limited,profile.cap)*(profile.weights.hit||0)+Math.max(0,overflow-profile.cap)*profile.extraHit;
 };
 const score=(item,position)=>{
  const stats=numbers(item);
  const weaponFactor=profile.role==="hunter"?(position==="Ranged"?1:0):
   position==="Ranged"?0:position==="Off-hand"?.5:1;
  return Object.entries(profile.weights).reduce((sum,[key,weight])=>{
   if(key==="hit")return sum;
   return sum+(stats[key]||0)*weight*(key==="dps"?weaponFactor:1);
  },0);
 };
 return (item,position)=>{
  const replaced=displaced(item,position).filter(slot=>equipped[slot]);
  const afterHit=currentHit+(numbers(item).hit||0)-replaced.reduce((sum,slot)=>sum+(numbers(equipped[slot]).hit||0),0);
  const gain=score(item,position)-replaced.reduce((sum,slot)=>sum+score(equipped[slot],slot),0)+hitValue(afterHit)-hitValue(currentHit);
  return {gain,cap:profile.cap,beforeHit:currentHit,afterHit,source:profile.source};
 };
}
const nonGearHit=value=>Math.min(30,Math.max(0,Number(value)||0));
const equippedBySlot=()=>Object.fromEntries(slots.map(([slot])=>[slot,equippedAt(slot)]));
function biggestUpgrade(skipped=new Set()){
 const equipped=equippedBySlot();
 const scoreSwap=createSwapScorer(equipped);
 const identity=item=>item?.url?.match(/item=(\d+)/)?.[1];
 let best=null;
 for(const item of catalog){
  if(!acquisitionAllowed(item)||isEquipped(item.id)||skipped.has(upgradeIdentity(item)))continue;
  const id=identity(item);
  const row=gameById.get(Number(id));
  if(row?.[8]||row?.[7]>=0&&!(row[7]&classIds[state.className]))continue;
  const faction=item.steps?.match(/^(Alliance|Horde)(?: only|[.:]|\s+counterpart)/i)?.[1];
  if(faction&&faction.toLowerCase()!==state.faction.toLowerCase())continue;
  const duplicates=Object.values(equipped).filter(worn=>id&&identity(worn)===id);
  const unique=item.unique||item.stats.some(line=>/^Unique(?:-Equipped)?$/i.test(line));
  for(const position of positions(item)){
   const displacedSlots=displaced(item,position);
   if(duplicates.includes(equipped[position]))continue;
   if(unique&&duplicates.some(worn=>!displacedSlots.some(slot=>equipped[slot]===worn)))continue;
   const {gain}=scoreSwap(item,position);
   if(gain<.005)continue;
   if(!best||gain>best.gain+1e-8||(Math.abs(gain-best.gain)<1e-8&&item.rank==="BiS"&&best.item.rank!=="BiS"))best={item,position,gain};
  }
 }
 return best;
}
function comparisonNumbers(item){
 const effective=Object.fromEntries(loadoutBreakdown([item],{},60).flatMap(([,rows])=>rows.map(row=>[row.key,row.bonus])));
 for(const key of percentStats)if(effective[key]!=null)delete effective[key+"Rating"];
 return {...effective,dps:item.numbers.dps||0};
}
function statChanges(item,replaced){
 const candidate=comparisonNumbers(item);
 const current=replaced.map(comparisonNumbers);
 return Object.keys(labels).filter(key=>key!=="ilvl").flatMap(key=>{
  const value=Number(((candidate[key]||0)-current.reduce((sum,x)=>sum+(x[key]||0),0)).toFixed(2));
  return value?[[key,value]]:[];
 });
}
const signedStat=(key,value)=>(value>0?"+":"")+value+(percentStats.has(key)?" pp":"")+" "+labels[key].replace(" %","");
let previewAnchor=null;
let previewTimer;
function hideItemPreview(){
 clearTimeout(previewTimer);
 if(previewAnchor)previewAnchor.removeAttribute("aria-describedby");
 previewAnchor=null;
 $("itemPreview").hidden=true;
}
function tooltipQuality(item){
 const gameId=Number(item?.url?.match(/item=(\d+)/)?.[1]);
 const quality=item?.quality||gameById.get(gameId)?.[10]||"";
 const colors={Poor:"#9d9d9d",Common:"#fff",Uncommon:"#1eff00",Rare:"#49a8ff",Epic:"#c286ff",Legendary:"#ffab58",Artifact:"#e6cc80"};
 return colors[quality]||"#fff";
}
const effectStats=new Set(["power","spellDamage","heal","ap","rap","hit","crit","haste","hitRating","critRating","hasteRating","pen","armorPen","expertise","mp5","hp5","fire","frost","arcane","holy","nature","shadow"]);
function itemTooltipLines(item){
 const seen=new Set();
 const entries=[];
 for(const stat of item.stats.flatMap(line=>String(line).split(/\s+\|\s+/))){
  const line=stat.trim();
  if(!line)continue;
  const parsed=parsePermanentStats([line]);
  const numeric=line.match(/^([a-z][a-z ]*?)\s+(?:%\s+)?([+-]?\d+(?:\.\d+)?)%?$/i);
  if(numeric){
   const key=Object.keys(labels).find(key=>labels[key].replace(/ %$/,"").toLowerCase()===numeric[1].toLowerCase());
   if(key)parsed[key]=Number(numeric[2]);
  }
  const values=Object.entries(parsed);
  const key=values.length===1?values[0][0]:null;
  const descriptive=/^(?:Equip(?: effect)?|Use|Chance on hit|Enchanted)\s*:/i.test(line);
  const isStatLine=key&&(!descriptive||/^Equip(?: effect)?:/i.test(line));
  const identity=isStatLine?key+":"+values[0][1]:line.toLowerCase();
  const tone=!weaponDamageRange.test(line)&&(descriptive||effectStats.has(key))?"positive":/^["“]/.test(line)?"flavor":"normal";
  if(seen.has(identity)){
   if(descriptive){
    const entry=entries.find(entry=>entry.identity===identity);
    if(entry&&!entry.descriptive)Object.assign(entry,{line,tone,descriptive});
   }
   continue;
  }
  seen.add(identity);
  entries.push({identity,line,tone,descriptive});
 }
 return entries.map(({line,tone})=>'<li class="item-line-'+tone+'">'+escapeHtml(line)+'</li>').join("");
}
function ratingSummary(rating,link=false){
 const points=Number(rating.gain.toFixed(2));
 const hit=rating.cap===null?"":" · Raid hit "+Number(rating.beforeHit.toFixed(2))+"% → "+Number(rating.afterHit.toFixed(2))+"% / "+rating.cap+"%";
 return '<p class="comparison-rating"><strong class="'+(points>0?"up":points<0?"down":"")+'">'+
  (points>0?"+":"")+points+' weighted points</strong>'+hit+
  (link?' · Planner score estimate':"")+'</p>';
}
function previewCard(item,heading){
 return '<section class="preview-card"><p class="preview-label">'+escapeHtml(heading)+'</p>'+
  '<h3 style="color:'+tooltipQuality(item)+'">'+escapeHtml(item?.name||"Empty slot")+'</h3>'+
  (item?'<p class="preview-type">'+escapeHtml([item.slot,item.subclass].filter(Boolean).join(" · "))+'</p>'+
   (item.stats.length?'<ul>'+itemTooltipLines(item)+'</ul>':'<p class="muted">No item stats recorded</p>'):"")+'</section>';
}
function showItemPreview(anchor,trigger){
 if(!anchor.isConnected||document.querySelector("dialog[open]"))return;
 const candidate=anchor.dataset.previewTarget!==undefined;
 const position=candidate?null:anchor.dataset.position;
 const item=candidate?catalog.find(row=>row.id===anchor.dataset.previewTarget):equippedAt(position);
 if(!item)return;
 const target=candidate?defaultPosition(item):position;
 if(!target)return;
 const alreadyHere=equippedAt(target)?.id===item.id;
 const compared=candidate&&!alreadyHere;
 const replaced=compared?displaced(item,target).map(slot=>[slot,equippedAt(slot)]).filter(([,worn])=>worn):[];
 const changes=compared?statChanges(item,replaced.map(([,worn])=>worn)):[];
 const preview=$("itemPreview");
 preview.classList.toggle("with-comparison",compared);
 const active=trigger.closest("button,a")||anchor;
 const current=replaced.length?replaced.map(([slot,worn])=>previewCard(worn,"Equipped · "+slot)).join(""):previewCard(null,"Equipped · "+target);
 preview.innerHTML='<div class="preview-grid">'+(compared?'<div class="preview-equipped">'+current+'</div>':"")+
  previewCard(item,compared?"Candidate · "+target:"Equipped · "+target)+'</div>'+
  (compared?'<div class="preview-changes"><p class="preview-label">Net stat changes · '+escapeHtml(target)+'</p>'+
   (changes.length?'<ul>'+changes.map(([key,value])=>'<li class="'+(value>0?"up":"down")+'">'+escapeHtml(signedStat(key,value))+'</li>').join("")+'</ul>':'<p class="muted">No stat changes</p>')+ratingSummary(createSwapScorer(equippedBySlot())(item,target))+'</div>':"");
 preview.hidden=false;
 if(previewAnchor&&previewAnchor!==active)previewAnchor.removeAttribute("aria-describedby");
 previewAnchor=active;
 active.setAttribute("aria-describedby","itemPreview");
 const box=anchor.getBoundingClientRect();
 const edge=12;
 const x=Math.max(edge,Math.min(box.left,window.innerWidth-preview.offsetWidth-edge));
 const below=window.innerHeight-box.bottom-edge;
 const above=box.top-edge;
 const y=preview.offsetHeight+6<=below?box.bottom+6:preview.offsetHeight+6<=above?box.top-preview.offsetHeight-6:
  Math.max(edge,Math.min(box.bottom+6,window.innerHeight-preview.offsetHeight-edge));
 preview.style.left=x+"px";
 preview.style.top=y+"px";
}
const previewSelector="[data-preview-equipped], [data-preview-target]";
document.addEventListener("pointerover",event=>{
 if(event.pointerType==="touch")return;
 const anchor=event.target.closest(previewSelector);
 if(!anchor||anchor.contains(event.relatedTarget))return;
 hideItemPreview();
 previewTimer=setTimeout(()=>showItemPreview(anchor,event.target),180);
});
document.addEventListener("pointerout",event=>{
 const anchor=event.target.closest(previewSelector);
 if(anchor&&!anchor.contains(event.relatedTarget))hideItemPreview();
});
document.addEventListener("focusin",event=>{
 const anchor=event.target.closest(previewSelector);
 if(!anchor||!event.target.matches(":focus-visible"))return;
 hideItemPreview();
 showItemPreview(anchor,event.target);
});
document.addEventListener("focusout",event=>{
 const anchor=event.target.closest(previewSelector);
 if(anchor)hideItemPreview();
});
document.addEventListener("keydown",event=>{if(event.key==="Escape")hideItemPreview();});
document.addEventListener("pointerdown",hideItemPreview);
window.addEventListener("resize",hideItemPreview);
window.addEventListener("scroll",hideItemPreview,true);
function showCompare(item,position=defaultPosition(item),upgrade=null) {
 detail={item,position,upgrade};
 const replaced=displaced(item,position).map(equippedAt).filter(Boolean);
 const advisor=ratingSummary(createSwapScorer(equippedBySlot())(item,position),true);
 const changes=statChanges(item,replaced).map(([key,value])=>'<span class="delta '+(value>0?"up":"down")+'">'+escapeHtml(signedStat(key,value))+'</span>');
 hideItemPreview();
 $("detailBody").innerHTML=`<div class="modal-head"><div><p class="eyebrow">${escapeHtml(item.slot.toUpperCase())}</p><h2>${escapeHtml(item.name)}</h2></div><button class="close" data-close="detail" aria-label="Close">×</button></div>
 ${item.route?`<p class="modal-source"><b>${escapeHtml(item.route)}</b> · ${escapeHtml(item.steps)}${item.req?` <span class="danger">${escapeHtml(item.req)}</span>`:""}</p>`:""}
 ${positions(item).length>1?`<label class="target-slot">Compare against<select id="equipPosition">${options(positions(item).map(p=>[p,p]),position)}</select></label>`:""}
 ${advisor}
 <div class="comparison-summary">${changes.join("")||'<span class="muted">No stat changes</span>'}</div>
 ${[item,...replaced].some(x=>x.id.startsWith("custom-")&&!x.databaseMatch)?'<p class="muted">Blank stats on unmatched manual items count as zero in this comparison.</p>':""}
 <div class="comparison">${statCard("CANDIDATE",item)}<div>${replaced.length?replaced.map(x=>statCard("CURRENT",x)).join(""):statCard("CURRENT",null)}</div></div>
 <div class="modal-actions">${item.url?wow(item.url,"View on Wowhead"):""}${state.equipped[position]===item.id?`<button data-unequip="${escapeHtml(position)}">Unequip</button>`:`<button data-action="own">${state.owned[item.id]?"Mark unowned":"Mark owned"}</button><button class="primary" data-action="equip-detail">Equip in ${escapeHtml(position)}</button>`}</div>`;
 if(upgrade){
  const heading=$("detailBody").querySelector(".eyebrow");
  const rank=item.rank==="BiS"?"BiS":item.rank==="Alternative"?"Alt BiS":"Alt BiS ("+item.rank+")";
  heading.textContent=position+" · "+rank;
  const footer=$("detailBody").querySelector(".modal-actions");
  const skip=document.createElement("button");
  skip.type="button";
  skip.dataset.action="skip-upgrade";
  skip.textContent="Skip to next upgrade";
  footer.prepend(skip);
 }
 if(!$("detail").open)$("detail").showModal();
}
function compatible(row,position) {
 const type=slotType(position)||position;
 const mask=row[7], bit=classIds[state.className];
 if(mask>=0&&!(mask&bit))return false;
 if(position==="All equipment")return positions({slot:row[2]}).length>0;
 return row[2]===type || (type==="Main hand"&&["Two-hand","One-hand"].includes(row[2])) ||
        (type==="Off-hand"&&row[2]==="One-hand"&&positions({slot:"One-hand"}).includes(position));
}
function refreshKnown() {
 const raw=$("manualName").value.trim().toLowerCase();
 const query=raw.match(/item=(\d+)/)?.[1]||raw;
 if(query.length<2){$("itemMatches").innerHTML="";return;}
 const exactId=/^[0-9]+$/.test(query);
 const normalized=normalizeItemName(query);
 const hits=gameItems.filter(row=>compatible(row,$("manualSlot").value) &&
  (exactId?row[0]===Number(query):normalized&&normalizeItemName(row[1]).includes(normalized)))
 .sort((a,b)=>a[8]-b[8] || Number(normalizeItemName(b[1])===normalized)-Number(normalizeItemName(a[1])===normalized));
 $("itemMatches").innerHTML=hits.length?hits.slice(0,12).map(row=>
 `<button type="button" data-db-pick="${row[0]}" aria-pressed="${selectedGameItem===row[0]}"><b>${escapeHtml(row[1])}</b><small>${escapeHtml(row[2]+" · "+row[3]+" · "+row[10])}${row[8]?" · availability unconfirmed":""}</small></button>`
 ).join("")+(hits.length>12?`<p class="muted">${hits.length} matches. Type more to narrow.</p>`:""):'<p class="muted">No match in this slot. Try another slot or enter the item manually.</p>';
}
function openManual(position="All equipment") {
 selectedGameItem=null;$("manualForm").reset();$("manualSlot").value=position;refreshKnown();$("manual").showModal();
}
function resetFilters() {
 searching="";routeFilter=null;$("query").value="";$("slotFilter").value="";$("statusFilter").value="";
}
$("slotFilter").innerHTML=options([["","All slots"],...[...new Set(catalog.map(x=>x.slot))].map(x=>[x,x])]);
$("manualSlot").innerHTML=options([["All equipment","Search all equipment"],...slots.map(([position])=>[position,position]),["Two-hand","Two-handed weapon"]]);
$("manualStats").innerHTML=Object.entries(labels).map(([k,label])=>`<label>${label}<input type="number" name="${k}" min="0" max="9999" step="any" placeholder="—"></label>`).join("");
renderCraftFilters();
$("query").addEventListener("input",e=>{searching=e.target.value;renderCatalog();});
$("clearFilter").addEventListener("click",()=>{resetFilters();renderCatalog();});
for(const name of ["manualSlot","manualName"]) $(name).addEventListener(name==="manualSlot"?"change":"input",()=>{selectedGameItem=null;refreshKnown();});
$("manualForm").addEventListener("submit",e=>{
 e.preventDefault();
 const form=new FormData(e.currentTarget), selected=$("manualSlot").value, type=slotType(selected)||selected, name=form.get("name").trim();
 if(!name) return;
 const numbers=Object.fromEntries(Object.keys(labels).map(k=>[k,form.get(k)===""?null:Number(form.get(k))]));
 const known=catalog.find(x=>x.name.toLowerCase()===name.toLowerCase()&&(x.slot===type||(type==="Main hand"&&x.slot==="Two-hand")));
 const row=gameById.get(selectedGameItem);
 let item=row&&row[1]===name&&compatible(row,selected)?(known||databaseItem(row)):known;
 if(!item&&selected==="All equipment"){
  toast("Choose a database match or select a slot for a custom item.");
  return;
 }
 const baseItem=item;
 if(!item||Object.values(numbers).some(x=>x!==null)){
 const id="custom-"+Date.now();
 const base=baseItem?.numbers??{};
 const merged=Object.fromEntries(Object.keys(labels).map(k=>[k,numbers[k]??base[k]??null]));
 item={id,slot:baseItem?.slot||type,name,numbers:merged,url:baseItem?.url,icon:baseItem?.icon,stats:Object.entries(merged).filter(([,v])=>v!==null).map(([k,v])=>`${labels[k]} ${v}`)};
 state.custom[id]=item;
 }
 $("manual").close();
 equip(item,selected==="All equipment"?defaultPosition(item):selected==="Two-hand"?"Main hand":selected);
});
$("portraitFile").addEventListener("change",e=>{
 const file=e.target.files[0];
 if(!file)return;
 if(!["image/png","image/jpeg","image/webp"].includes(file.type)||file.size>15000000){toast("Choose a PNG, JPEG, or WebP under 15 MB.");return;}
 const image=new Image(), object=URL.createObjectURL(file);
 image.onload=()=>{
 const canvas=document.createElement("canvas"),ratio=Math.min(1,850/Math.max(image.width,image.height));
 canvas.width=Math.max(1,Math.round(image.width*ratio));canvas.height=Math.max(1,Math.round(image.height*ratio));
 canvas.getContext("2d").drawImage(image,0,0,canvas.width,canvas.height);
 state.portrait=canvas.toDataURL("image/jpeg",.83);
 state.preferCustomPortrait=true;
 URL.revokeObjectURL(object);save();renderArmory();
 };
 image.onerror=()=>{URL.revokeObjectURL(object);toast("The image could not be read.");};
 image.src=object;
});
document.addEventListener("change",e=>{
 const t=e.target;
 const acquisitionSetting=Object.keys(acquisitionFilters).find(key=>key===t.id||acquisitionFilters[key]===t.id);
 if(acquisitionSetting){
  state[acquisitionSetting]=t.checked;
  $(acquisitionSetting).checked=t.checked;
  skippedUpgrades.clear();
  save();renderRoute();
  if(routeFilter)renderCatalog();
  $("upgradeStatus").textContent="";
 }
 if(t.id==="bonusHit"){
  state.hitBonuses={...state.hitBonuses};
  if(t.value==="")delete state.hitBonuses[state.spec];
  else t.value=state.hitBonuses[state.spec]=nonGearHit(t.value);
  $("upgradeStatus").textContent="";save();hideItemPreview();
 }
 if(t.id==="slotFilter"||t.id==="statusFilter")renderCatalog();
 if(t.id==="hideAllCrafts"||t.dataset.profession){
  const hidden=new Set(hiddenCrafts(state));
  if(t.dataset.profession) t.checked?hidden.add(t.dataset.profession):hidden.delete(t.dataset.profession);
  state.hiddenCrafts=t.id==="hideAllCrafts"?(t.checked?[...professions]:[]):[...hidden];
  $("upgradeStatus").textContent="";
  save();renderCraftFilters();renderCatalog();renderRoute();if(typeof renderBuildSheets==="function")renderBuildSheets();
  if(t.dataset.profession)$("craftOptions").querySelector('[data-profession="'+t.dataset.profession+'"]')?.focus();
 }
 if(t.id==="equipPosition"&&detail)showCompare(detail.item,t.value,detail.upgrade);
 if(t.dataset.quest!==undefined){
  const i=Number(t.dataset.quest);
  state.quests[state.faction][i]=t.checked;save();renderQuests();renderArmory();
  document.querySelector(`[data-quest="${i}"]`)?.focus();
 }
});
function setFaction(faction){state.faction=faction;save();renderQuests();renderArmory();}
$("faction").addEventListener("click",()=>{location.hash="attunement";});
document.addEventListener("click",e=>{
 const t=e.target.closest("button");if(!t)return;
 const {action,compare,equip:target,close,position,unequip,faction,route,dbPick,character}=t.dataset;
 if(dbPick){selectedGameItem=Number(dbPick);$("manualName").value=gameById.get(selectedGameItem)[1];refreshKnown();}
 if(character)switchCharacter(character);
 if(action==="new-character")openArmoryLookup(false);
 if(action==="edit-character")openProfile(true);
 if(action==="export-characters")exportCharacters();
 if(action==="import-characters")$("profileImport").click();
 if(close)$(close).close();
 if(faction)setFaction(faction);
 if(compare)showCompare(catalog.find(x=>x.id===compare)||getItem(compare));
 if(target){
 const item=catalog.find(x=>x.id===target)||getItem(target);
 const p=defaultPosition(item);
 if(equippedAt(p)||displaced(item,p).some(equippedAt))showCompare(item,p);else equip(item,p);
 }
 if(position){
 const item=equippedAt(position);
 if(item)showCompare(item,position);else openManual(position);
 }
 if(unequip){
 delete state.equipped[unequip];save();$("detail").close();renderAll();toast(unequip+" cleared.");
 }
 if(action==="manual")openManual();
 if(action==="next-upgrade"||action==="skip-upgrade"&&detail?.upgrade){
  if(action==="next-upgrade")skippedUpgrades=new Set();
  else skippedUpgrades.add(upgradeIdentity(detail.item));
  const upgrade=biggestUpgrade(skippedUpgrades);
  if(upgrade){
   $("upgradeStatus").textContent="";
   showCompare(upgrade.item,upgrade.position,upgrade);
   if(action==="skip-upgrade")$("detailBody").querySelector('[data-action="skip-upgrade"]')?.focus();
  }else{
   if($("detail").open)$("detail").close();
   $("upgradeStatus").textContent=skippedUpgrades.size?"No more upgrades in this pass. Find biggest upgrade starts over.":"No positive upgrade matches your filters.";
   document.querySelector('[data-action="next-upgrade"]')?.focus();
  }
 }
 if(action==="equip-detail"&&detail){equip(detail.item,detail.position);$("detail").close();}
 if(action==="own"&&detail){state.owned[detail.item.id]=!state.owned[detail.item.id];save();renderAll();showCompare(detail.item,detail.position,detail.upgrade);}
 if(route!==undefined){
 resetFilters();routeFilter=specRoute[Number(route)]?.name;$("statusFilter").value="targets";renderCatalog();
 location.hash="armory";routePage();document.querySelector(".catalog").scrollIntoView({behavior:"smooth"});
 }
});
window.addEventListener("hashchange",routePage);
let specRoute=[];
const profileName = x => [x.first,x.last].filter(Boolean).join(" ");
const specName = (className,spec) => className==="Warlock"&&spec==="Demonology"?"Shadow Demonology":spec;
const classIcon = className => `<img alt="" width="28" height="28" src="https://wow.zamimg.com/images/wow/icons/medium/classicon_${className.toLowerCase()}.jpg">`;
function renderProfile(){
 const name=profileName(state);
 $("characterSummary").innerHTML=classIcon(state.className)+`<span>${escapeHtml(name)}<small>${escapeHtml(state.className)}</small></span>`;
 $("characterMenu").innerHTML=`${roster.characters.map(x=>`<button type="button" data-character="${escapeHtml(x.id)}" aria-pressed="${x.id===state.id}">${classIcon(x.className)}<span>${escapeHtml(profileName(x))}<small>${escapeHtml(x.className+" · "+specName(x.className,x.spec))}</small></span></button>`).join("")}
 <button data-action="new-character">＋ Add a Character</button><button data-action="edit-character">Edit selected character</button>
 <div class="profile-transfer"><button data-action="export-characters">Export progress</button><button data-action="import-characters">Import progress</button></div>`;
 $("activeBuild").textContent=`LEVEL 60 / ${specName(state.className,state.spec).toUpperCase()}`;
 $("armoryTitle").textContent=state.className+" Character Sheet";
 $("portraitBuild").textContent=specName(state.className,state.spec).toUpperCase();
 $("activeSpec").innerHTML=options(Object.keys(specializations[state.className]).map(x=>[x,specName(state.className,x)]),state.spec);
 $("sourceGuide").innerHTML=wow(gearGuideLink(),"Wowhead Forever BiS guide")+
  (state.guideMode==="PvP"?" Â· No verified PvP picks.":"");
 renderCraftFilters();
 const lastSlot=$("slotFilter").value;
 $("slotFilter").innerHTML=options([["","All slots"],...[...new Set(catalog.map(x=>x.slot))].map(x=>[x,x==="Wand"?"Ranged / relic":x])],lastSlot);
}
function switchCharacter(id){
 const selected=roster.characters.find(x=>x.id===id);
 if(!selected)return;
 roster.active=id;state=selected;updateCatalog();resetFilters();save();renderAll();$("characters").open=false;
}
function pickClass(className,spec){
 $("classPicker").innerHTML=Object.keys(specializations).map(c=>`<label class="class-option"><input type="radio" name="className" value="${c}" ${c===className?"checked":""}>${classIcon(c)}<span>${c}</span></label>`).join("");
 $("newSpec").innerHTML=options(Object.keys(specializations[className]).map(s=>[s,specName(className,s)]),spec);
}
function openProfile(edit){
 editingProfile=edit;
 $("characters").open=false;
 $("profileForm").reset();
 $("profileTitle").textContent=edit?"Edit Character":"Add a Character";
 const form=$("profileForm");
 if(edit){
 form.elements.first.value=state.first;
 form.elements.last.value=state.last;
 form.elements.faction.value=state.faction;
 }
 pickClass(edit?state.className:"Warlock",edit?state.spec:"Demonology");
 if(edit){$("classPicker").querySelectorAll("input").forEach(x=>x.disabled=true);}
 $("profile").showModal();
}
function farmStop(item){
 if(!/^(?:Drop|Quest|Vendor|Crafted|Sold by)$/i.test(item.route))return item.route;
 return (item.steps||"").split(";")[0];
}
function farmTarget(item){
 return acquisitionAllowed(item)&&!hasOwned(item)&&!isEquipped(item.id)&&
  positions(item).some(position=>canWear(item,position));
}
function renderSpecRoute(){
 if(previewAnchor?.classList.contains("route-item"))hideItemPreview();
 for(const [key,id] of Object.entries(acquisitionFilters))$(id).checked=!!state[key];
 const grouped=new Map();
 for(const item of catalog){
   if(!farmTarget(item))continue;
   const stop=farmStop(item);
   if(!stop||stop==="Source unlisted")continue;
   if(!grouped.has(stop))grouped.set(stop,[]);
   grouped.get(stop).push(item);
 }
 specRoute=[...grouped].map(([name,items])=>({name,items,bis:items.filter(item=>item.rank==="BiS").length}))
  .sort((a,b)=>b.items.length-a.items.length||b.bis-a.bis||a.name.localeCompare(b.name));
 $("routeList").innerHTML=specRoute.length?specRoute.map(({name,items,bis},i)=>{
  const slug=farmRoute.find(([stop])=>stop===name)?.[3];
  const heading=slug?wow("https://www.wowhead.com/forever/guide/"+slug+"-dungeon-overview-location-rewards",name):escapeHtml(name);
  const description=items.slice(0,4).map(item=>{
   const id=escapeHtml(item.id);
   return `<button type="button" class="route-item" data-preview-target="${id}" data-compare="${id}">${escapeHtml(item.name)}</button>`;
  }).join(", ");
  return `<article class="panel route-card"><div><p class="eyebrow">Priority ${i+1} · ${bis} BiS · ${items.length-bis} Alt BiS</p><h2>${heading}</h2></div><p>${description}</p><button data-route="${i}">View ${items.length} targets</button></article>`;
 }).join(""):`<p class="empty">${state.guideMode==="PvP"?"No verified PvP BiS targets for this spec. Switch to PvE on the BiS Sheet to see its farm route.":"No remaining targets with a listed source match your filters."}</p>`;
}
function exportCharacters(){
 const url=URL.createObjectURL(new Blob([JSON.stringify(roster,null,2)],{type:"application/json"}));
 const a=document.createElement("a");a.href=url;a.download="fel-ledger-characters.json";a.click();
 setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function safeProgress(data){
 if(!Array.isArray(data?.characters)||data.characters.length>50)throw Error("Invalid character backup.");
 return data.characters.map(c=>{
 if(typeof c.first!=="string"||!Object.hasOwn(specializations,c.className)||!Object.hasOwn(specializations[c.className],c.spec))throw Error("Invalid character or specialization.");
   const faction=c.faction==="Horde"?"Horde":"Alliance";
   const portrait=typeof c.portrait==="string"&&/^data:image\/jpeg;base64,[a-z0-9+/=]+$/i.test(c.portrait)?c.portrait:"";
   const progress=emptyProgress();
   for(const [slot,id] of Object.entries(c.equipped||{}))if(slotType(slot)&&typeof id==="string")progress.equipped[slot]=id;
   for(const [id,value] of Object.entries(c.owned||{}))if(value===true&&/^[\w '-]{1,120}$/.test(id))progress.owned[id]=true;
   for(const [id,item] of Object.entries(c.custom||{})){
      if(!/^(?:custom-\d+|armory-[A-Z0-9_]+-\d+)$/.test(id)||typeof item?.name!=="string"||!item.numbers||!positions(item).length)continue;
      const numbers=Object.fromEntries(Object.keys(labels).map(key=>[key,Number.isFinite(item.numbers[key])?item.numbers[key]:null]));
      const stats=Object.entries(numbers).filter(([,v])=>v!==null).map(([k,v])=>labels[k]+" "+v);
      const gameId=/^armory-[A-Z0-9_]+-(\d+)$/.exec(id)?.[1];
      progress.custom[id]={id,name:item.name.slice(0,100),slot:item.slot,numbers,stats,...(gameId?{url:"https://www.wowhead.com/forever/item="+gameId}:{})};
   }
   for(const side of ["Alliance","Horde"])for(let i=0;i<questData[side].length;i++)if(c.quests?.[side]?.[i]===true)progress.quests[side][i]=true;
   const armory=restoreArmory(c.armory);
   return {...progress,id:newCharacterId(),faction,portrait,armory,preferCustomPortrait:c.preferCustomPortrait===true,hiddenCrafts:hiddenCrafts(c),guideMode:c.guideMode==="PvP"?"PvP":"PvE",wowheadBuilds:typeof restoreWowheadBuilds==="function"?restoreWowheadBuilds(c.wowheadBuilds,c.className):{},excludeProfessionUpgrades:c.excludeProfessionUpgrades===true,excludeReputationUpgrades:c.excludeReputationUpgrades===true,gearTrial:restoreGearTrial(c.gearTrial),talentPlans:Object.fromEntries(Object.keys(specializations[c.className]).flatMap(spec=>{const plan=restoreTalentPlan(c.talentPlans?.[spec],c.className);return plan?[[spec,plan]]:[];})),hitBonuses:Object.fromEntries(Object.keys(specializations[c.className]).filter(spec=>c.hitBonuses?.[spec]!=null).map(spec=>[spec,nonGearHit(c.hitBonuses[spec])])),first:c.first.trim().slice(0,40)||"Imported",last:String(c.last??"").slice(0,40),className:c.className,spec:c.spec};
 });
}
function newCharacterId(){
 return globalThis.crypto?.randomUUID?.()||("character-"+Date.now()+"-"+Math.random().toString(36).slice(2));
}
$("characters").addEventListener("pointerenter", e=>{if(e.pointerType==="mouse")$("characters").open=true;});
$("characters").addEventListener("pointerleave",e=>{if(e.pointerType==="mouse"&&!$("characters").contains(document.activeElement))$("characters").open=false;});
$("characters").addEventListener("keydown",e=>{if(e.key==="Escape"){$("characters").open=false;$("characterSummary").focus();}});
$("activeSpec").addEventListener("change",e=>{state.spec=e.target.value;updateCatalog();resetFilters();save();renderAll();});
$("profileForm").addEventListener("change",e=>{if(e.target.name==="className")pickClass(e.target.value);});
$("profileForm").addEventListener("submit",e=>{
 e.preventDefault();
 const form=new FormData(e.currentTarget);
 const first=form.get("first").trim();
 if(!first)return;
 const className=editingProfile?state.className:form.get("className");
 const info={first,last:form.get("last").trim(),className,spec:form.get("spec"),faction:form.get("faction")};
 if(editingProfile)Object.assign(state,info);
 else{state={...emptyProgress(),...info,id:newCharacterId()};roster.characters.push(state);}
 $("profile").close();switchCharacter(state.id);
});
$("profileImport").addEventListener("change",async e=>{
 const file=e.target.files[0]; e.target.value="";
 if(!file)return;
 try{
  const incoming=safeProgress(JSON.parse(await file.text()));
  if(!incoming.length)throw Error("No characters in this backup.");
  roster.characters.push(...incoming);switchCharacter(incoming[0].id);toast(`Imported ${incoming.length} character(s).`);
 }catch(err){toast(err.message||"Character import failed.");}
});
const armoryPositions={HEAD:"Head",NECK:"Neck",SHOULDER:"Shoulders",BACK:"Back",CHEST:"Chest",WRIST:"Wrists",HANDS:"Hands",WAIST:"Waist",LEGS:"Legs",FEET:"Feet",FINGER_1:"Ring 1",FINGER_2:"Ring 2",TRINKET_1:"Trinket 1",TRINKET_2:"Trinket 2",MAIN_HAND:"Main hand",OFF_HAND:"Off-hand",RANGED:"Ranged",SHIRT:"Shirt",TABARD:"Tabard"};
let armoryCandidate=null;
let armoryLinkTarget=null;
let armorySearchSequence=0;
let syncingCharacter=null;

const combatLabels={melee_hit:"Melee hit",spell_hit:"Spell hit",ranged_hit:"Ranged hit",
 melee_crit:"Melee crit",spell_crit:"Spell crit",ranged_crit:"Ranged crit",
 dodge:"Dodge",parry:"Parry",block:"Block",melee_haste:"Melee haste",spell_haste:"Spell haste",ranged_haste:"Ranged haste"};
const formatStat=(key,value)=>`${Number(value.toFixed(2)).toLocaleString()}${percentStats.has(key)?"%":""}`;
const critFactors={Warrior:[20,0],Paladin:[19.8,59.9],Hunter:[52.9,60.6],Rogue:[29,0],Priest:[20,59.5],Shaman:[19.7,59.2],Mage:[19.5,59.5],Warlock:[20,60.6],Druid:[20,59.9]};
function statCritDelta(attribute,gear,referenceGear,talents,referenceTalents){
 if(state.armory?.level!==60)return 0;
 const rate=critFactors[state.className]?.[attribute==="agi"?0:1];
 return rate?((gear[attribute]||0)+(talents[attribute]||0)-(referenceGear[attribute]||0)-(referenceTalents[attribute]||0))/rate:0;
}
function renderBaseStats(worn){
 const source=$("baseStatSource");
 source.textContent=state.armory?"Level "+state.armory.level+" "+state.armory.race+" "+state.className:"Current equipment";
 const plan=activeTalentPlan();
 const talentChanged=!!plan&&!sameTalents(plan.ranks,syncedTalentRanks());
 const sameGear=!!state.armory&&state.armory.signature===loadoutSignature(state.equipped);
 const actual=state.armory?.combat||{};
 const base=state.armory?.base||{};
 const gear=loadoutStatMap(worn);
 const talents=talentBonuses(state.className,plan?.ranks||syncedTalentRanks(),base,gear,state.spec);
 const ref=state.armory?.equipmentSnapshot;
 const groupKeys=Object.entries(actual).filter(([key,value])=>combatLabels[key]&&Number.isFinite(value));
 const referenceGear=ref?loadoutStatMap(Object.values(ref).map(getItem).filter(Boolean)):gear;
 const referenceTalents=talentBonuses(state.className,syncedTalentRanks(),base,referenceGear,state.spec);
 const hasBaseline=(sameGear||!!ref)&&(!talentChanged||!!state.armory?.talents);
 const observed=hasBaseline?groupKeys.map(([key,value])=>{
  if(sameGear&&!talentChanged)return [key,value];
  const generic=key.split("_").at(-1);
  const specific={spell_hit:"spellHit",melee_crit:"meleeCrit"}[key];
  const delta=(values,stat)=>(values[stat]||0);
  const diff=(gear[generic]||0)-(referenceGear[generic]||0)+delta(talents,generic)-delta(referenceTalents,generic)+
   (specific?delta(talents,specific)-delta(referenceTalents,specific):0);
  const attribute=key==="spell_crit"?"int":key.endsWith("_crit")?"agi":null;
  return [key,Math.max(0,value+diff+(attribute?statCritDelta(attribute,gear,referenceGear,talents,referenceTalents):0))];
 }):[];
 const authoritative=new Set(observed.flatMap(([key])=>[key.split("_").at(-1),{spell_hit:"spellHit",melee_crit:"meleeCrit"}[key]]));
 const groups=statGroups.map(([group,keys])=>[group,Object.keys(keys).flatMap(key=>{
  const baseline=base[key]||0,bonus=gear[key]||0,talent=talents[key]||0,total=baseline+bonus+talent;
  return total&&!authoritative.has(key)?[{key,baseline,bonus,talent,total}]:[];
 })]).filter(([,rows])=>rows.length);
 const combat=observed.filter(([,value])=>value!==0);
 const observedHtml=combat.length?'<section class="loadout-group combat-snapshot"><h3>Character combat chances</h3><p>'+
  (sameGear&&!talentChanged?"Classic Armory totals for this equipped snapshot.":"Estimated from the synced baseline and planned gear and talents.")+'</p><dl>'+
  combat.map(([key,value])=>'<div><dt>'+combatLabels[key]+'</dt><dd>'+formatStat("hit",value)+'</dd></div>').join("")+'</dl></section>':"";
 const breakdown=groups.map(([group,rows])=>`<section class="loadout-group"><h3>${group}</h3>
  <table aria-label="${group} stats"><thead><tr><th scope="col">Stat</th><th scope="col">Base</th><th scope="col">Gear</th>${plan?'<th scope="col">Talents</th>':""}<th scope="col">Total</th></tr></thead><tbody>
  ${rows.map(({key,baseline,bonus,talent,total})=>`<tr><th scope="row">${extraLabels[key]}</th><td>${baseline?formatStat(key,baseline):"—"}</td><td>${bonus?`<span class="${bonus>0?"up":"down"}">${bonus>0?"+":""}${formatStat(key,bonus)}</span>`:"—"}</td>${plan?'<td>'+(talent?formatStat(key,talent):"—")+'</td>':""}<td class="loadout-total">${formatStat(key,total)}</td></tr>`).join("")}
  </tbody></table></section>`).join("");
 $("totals").innerHTML=(breakdown||observedHtml)?'<p class="loadout-note">'+(plan?"Includes supported passive talent bonuses. Situational effects and procs are excluded.":
  "Synced combat totals include the character’s base stats and modifiers when available.")+'</p>'+observedHtml+breakdown:
  '<p class="loadout-note">Equip gear or link Classic Armory to see your stats.</p>';
}
function loadoutSignature(equipped){return JSON.stringify(Object.entries(equipped).sort(([a],[b])=>a.localeCompare(b)));}

function restoreOfficialPortrait(portrait,region){
 if(!["us","eu"].includes(region)||typeof portrait?.profileUrl!=="string"||typeof portrait.imageUrl!=="string")return null;
 const profile=/^https:\/\/worldofwarcraft\.blizzard\.com\/en-(?:us|gb)\/forever\/(us|eu)\/armory\/character\/[\w%'-]+$/i.exec(portrait.profileUrl);
 const image=/^https:\/\/render(?:-us|-eu)?\.worldofwarcraft\.com\/forever-(us|eu)\/character\/(?:\d+\/)+\d+-(?:main(?:-sd)?-raw\.png|avatar\.jpg)$/i.exec(portrait.imageUrl);
 return profile?.[1]===region&&image?.[1]===region?{profileUrl:portrait.profileUrl,imageUrl:portrait.imageUrl}:null;
}
function restoreGearTrial(trial){
 if(!trial?.equipped||typeof trial.equipped!=="object"||Array.isArray(trial.equipped))return undefined;
 return {equipped:Object.fromEntries(Object.entries(trial.equipped).filter(([slot,id])=>slotType(slot)&&typeof id==="string"&&/^[\w '-]{1,120}$/.test(id)))};
}
function restoreGearSlots(equipment){
 if(!equipment||typeof equipment!=="object")return undefined;
 const entries=Object.entries(equipment).filter(([slot,id])=>slotType(slot)&&typeof id==="string"&&/^armory-[A-Z0-9_]+-\d+$/.test(id));
 return Object.fromEntries(entries);
}
function restoreArmory(record){
 const identity=record?.identity;
 if(!identity||!["us","eu"].includes(identity.region)||!["normal","pvp"].includes(identity.realm))return undefined;
 if(typeof identity.first!=="string"||typeof identity.last!=="string")return undefined;
 const base=Object.fromEntries(Object.keys(extraLabels).filter(k=>Number.isFinite(record.base?.[k])).map(k=>[k,record.base[k]]));
 const combat=Object.fromEntries(Object.keys(combatLabels).filter(k=>Number.isFinite(record.combat?.[k])).map(k=>[k,record.combat[k]]));
 const path=identity.region+"/forever/"+identity.realm+"/"+encodeURIComponent((identity.first+" "+identity.last).toLowerCase());
 return {identity:{first:identity.first.slice(0,40),last:identity.last.slice(0,40),region:identity.region,realm:identity.realm},
  blizzardId:Number(record.blizzardId)||null,level:Number(record.level)||0,race:String(record.race||"").slice(0,60),base,combat,signature:typeof record.signature==="string"?record.signature.slice(0,2500):"",updated:Number(record.updated)||0,talents:typeof restoreTalentSnapshot==="function"?restoreTalentSnapshot(record.talents):undefined,
  officialPortrait:restoreOfficialPortrait(record.officialPortrait,identity.region),equipmentSnapshot:restoreGearSlots(record.equipmentSnapshot),profileUrl:"https://classic-armory.org/character/"+path};
}
const framedPortraits=new Map();
function frameOfficialPortrait(url){
 if(!framedPortraits.has(url)){
  if(framedPortraits.size>=6)framedPortraits.delete(framedPortraits.keys().next().value);
  const result=window.felDesktop.framePortrait(url).catch(()=>null);
  framedPortraits.set(url,result);
 }
 return framedPortraits.get(url);
}
function renderArmoryPortrait(){
 const holder=$("portrait");
 holder.querySelector?.(".armory-avatar")?.remove();
 const record=state.armory;

 const official=restoreOfficialPortrait(record?.officialPortrait,record?.identity?.region);
 const classPortrait="https://wow.zamimg.com/images/wow/icons/large/classicon_"+state.className.toLowerCase()+".jpg";
 const candidates=[official?.imageUrl,classPortrait].filter(Boolean);
 const profileLink=$("officialPortraitLink");
 profileLink.hidden=!official;
 if(official)profileLink.href=official.profileUrl;
 if(state.portrait&&(!record||state.preferCustomPortrait))return;
 const image=document.createElement("img");
 image.className="armory-avatar";
 image.alt=`${profileName(state)} — ${record?.race||""} ${state.className}`;
 image.hidden=true;
 image.addEventListener("load",()=>image.hidden=false);
 let candidate=0;
 image.addEventListener("error",()=>{
  candidate++;
  if(candidate>=candidates.length){image.remove();return;}
  image.classList.remove("armory-framed-avatar");
  image.classList.toggle("armory-class-avatar",candidates[candidate]===classPortrait);
  image.src=candidates[candidate];
 });
 image.classList.toggle("armory-class-avatar",candidates[0]===classPortrait);
 image.src=candidates[0];
 holder.prepend(image);
 if(official&&window.felDesktop?.framePortrait){
  frameOfficialPortrait(official.imageUrl).then(cropped=>{
   if(!cropped||!image.isConnected)return;
   image.classList.remove("armory-class-avatar");
   image.classList.add("armory-framed-avatar");
   image.src=cropped;
  });
 }
}
function armoryEquipment(snapshot){
 const equipped={}, imported={}, seen=new Set();
 for(const row of snapshot.equipment){
   const position=armoryPositions[row.slot];
   if(!position||seen.has(position))continue;
   seen.add(position);
   const db=gameById.get(row.id);
   const base=db?databaseItem(db):null;
   const curated=curatedByGameId.get(row.id);
   const slot=row.twoHand&&position==="Main hand"?"Two-hand":position==="Main hand"&&base?.slot==="Two-hand"?"Two-hand":slotType(position);
   const numbers={...base?.numbers,...parsePermanentStats(row.details),...row.numbers};
   const stats=[...Object.entries(numbers).map(([key,value])=>labels[key]+" "+value),...row.details.filter(line=>!/^\+\d/.test(line))];
   const id=`armory-${row.slot}-${row.id}`;
   equipped[position]=id;
   imported[id]={id,name:row.name,slot,numbers,stats,url:`https://www.wowhead.com/forever/item=${row.id}`,icon:base?.icon||curated?.icon};
 }
 if(snapshot.equipment.length&&!Object.keys(equipped).length)throw Error("Classic Armory returned no recognized equipment slots.");
 return {equipped,imported};
}
function applyArmorySnapshot(profile,snapshot){
 if(!Object.hasOwn(specializations,snapshot.className))throw Error("This class isn’t supported by WoW Forever Gear Planner.");
 const {equipped,imported}=armoryEquipment(snapshot);
 const activeSpec=profile.className===snapshot.className&&Object.hasOwn(specializations[snapshot.className],profile.spec)
  ?profile.spec:snapshot.className==="Warlock"?"Demonology":Object.keys(specializations[snapshot.className])[0];
 const {equipment,...armory}=snapshot;
 const previousPortrait=profile.armory?.blizzardId===snapshot.blizzardId?profile.armory?.officialPortrait:null;
 const officialPortrait=restoreOfficialPortrait(armory.officialPortrait||previousPortrait,snapshot.identity.region);
 const custom={...profile.custom};
 const trialGear=new Set(Object.values(profile.gearTrial?.equipped||{}));
 for(const id of Object.keys(custom))if(id.startsWith("armory-")&&!trialGear.has(id))delete custom[id];
 Object.assign(custom,imported);
 const owned={...profile.owned};
 for(const row of equipment){
  owned["item-"+row.id]=true;
  const curated=curatedByGameId.get(row.id);
  if(curated&&normalizeItemName(curated.name)===normalizeItemName(row.name))owned[curated.id]=true;
 }
 Object.assign(profile,{first:snapshot.identity.first,last:snapshot.identity.last,className:snapshot.className,
  faction:snapshot.faction,spec:activeSpec,armory:{...armory,officialPortrait,equipmentSnapshot:{...equipped},talents:armory.talents||(profile.className===snapshot.className?profile.armory?.talents:null),signature:loadoutSignature(equipped)},custom,equipped,owned,preferCustomPortrait:false});
}
async function fetchArmory(identity){
 if(window.felDesktop?.lookupArmory){
   const response=await window.felDesktop.lookupArmory(identity);
   if(response.error)throw Error(response.error);
   return response.snapshot;
 }
 if(location.protocol==="file:")throw Error("Classic Armory search is available in the hosted app and Windows desktop edition.");
 const response=await fetch("/api/armory",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(identity)});
 const result=await response.json();
 if(!response.ok)throw Error(result.error||"Classic Armory lookup failed.");
 return result;
}
function openArmoryLookup(link){
 armorySearchSequence++;
 armoryCandidate=null;
 armoryLinkTarget=link?state.id:null;
 $("characters").open=false;
 const form=$("armoryForm");
 form.reset();
 if(link){form.elements.first.value=state.first;form.elements.last.value=state.last;}
 $("armoryLookupTitle").textContent=link?"Link Classic Armory":"Add a Character";
 $("armorySearch").disabled=false;
 $("armoryApply").textContent=link?"Link and import gear":"Import character";
 $("armoryApply").hidden=true;
 $("armoryResult").textContent="";
 $("armoryLookup").showModal();
}
$("armoryForm").addEventListener("input",()=>{
 armorySearchSequence++;
 armoryCandidate=null;$("armoryApply").hidden=true;$("armorySearch").disabled=false;
 $("armoryResult").textContent="";
});
$("armoryForm").addEventListener("submit",async e=>{
 e.preventDefault();
 const sequence=++armorySearchSequence;
 armoryCandidate=null;$("armoryApply").hidden=true;$("armorySearch").disabled=true;
 $("armoryResult").textContent="Searching Classic Armory…";
 try{
  const input=Object.fromEntries(new FormData(e.currentTarget));
  const snapshot=await fetchArmory(input);
  if(sequence!==armorySearchSequence||!$("armoryLookup").open)return;
  armoryCandidate=snapshot;
  $("armoryResult").innerHTML=`<div class="modal-source"><b>${escapeHtml(snapshot.name)}</b><p>Level ${escapeHtml(snapshot.level)} ${escapeHtml(snapshot.race)} ${escapeHtml(snapshot.className)} · ${escapeHtml(snapshot.faction)} · ${snapshot.equipment.length} equipment entries</p>${wow(snapshot.profileUrl,"View Classic Armory profile")}</div>`;
  $("armoryApply").hidden=false;
 }catch(err){if(sequence===armorySearchSequence)$("armoryResult").textContent=err.message;}
 finally{if(sequence===armorySearchSequence)$("armorySearch").disabled=false;}
});
$("armoryApply").addEventListener("click",()=>{
 const candidate=armoryCandidate;
 if(!candidate)return;
 const existing=roster.characters.find(x=>x.armory?.profileUrl===candidate.profileUrl);
 if(existing&&existing.id!==armoryLinkTarget){
  $("armoryResult").textContent="This character is already in your roster. Select it to update gear.";return;
 }
 const profile=armoryLinkTarget?roster.characters.find(x=>x.id===armoryLinkTarget):{...emptyProgress(),id:newCharacterId()};
 if(!profile)return;
 try{
  applyArmorySnapshot(profile,candidate);
  if(!armoryLinkTarget)roster.characters.push(profile);
  $("armoryLookup").close();switchCharacter(profile.id);
  toast("Classic Armory gear imported.");
 }catch(err){$("armoryResult").textContent=err.message;}
});
$("restoreGearSnapshot").addEventListener("click",()=>{
 const snapshot=state.armory?.equipmentSnapshot;
 if(!snapshot)return;
 state.equipped={...snapshot};
 save();renderAll();toast("Restored the last Classic Armory gear snapshot.");
});
$("syncArmory").addEventListener("click",async ()=>{
 if(!state.armory){openArmoryLookup(true);return;}
 if(syncingCharacter)return;
 const profile=state;
 syncingCharacter=profile.id;
 $("syncArmory").disabled=true;
 $("armorySyncStatus").textContent="Updating from Classic Armory…";
 try{
  const snapshot=await fetchArmory(profile.armory.identity);
  applyArmorySnapshot(profile,snapshot);
  save();
  if(state.id===profile.id){updateCatalog();renderAll();}
  toast("Equipped gear and portrait updated.");
 }catch(err){if(state.id===profile.id)$("armorySyncStatus").textContent=err.message;else toast(err.message);}
 finally{syncingCharacter=null;$("syncArmory").disabled=false;}
});
renderAll();routePage();

