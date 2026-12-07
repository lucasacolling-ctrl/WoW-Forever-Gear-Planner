const upstream = "https://classic-armory.org/api/v1/";
const allowedRealm = new Set(["normal","pvp"]);
const allowedRegion = new Set(["us","eu"]);
const statKeys = {AGILITY:"agi",STRENGTH:"str",STAMINA:"sta",INTELLECT:"int",SPIRIT:"spi",ATTACK_POWER:"ap",RANGED_ATTACK_POWER:"rap",SPELL_POWER:"power",SPELL_POWER_RATING:"power",SPELL_DAMAGE_DONE:"spellDamage",SPELL_HEALING_DONE:"heal",DEFENSE_SKILL:"def",DEFENSE_SKILL_RATING:"defRating",HIT_RATING:"hitRating",CRIT_RATING:"critRating",HASTE_RATING:"hasteRating",DODGE_RATING:"dodgeRating",PARRY_RATING:"parryRating",BLOCK_RATING:"blockRating",BLOCK_VALUE:"blockValue",EXPERTISE_RATING:"expertise",SPELL_PENETRATION:"pen",ARMOR_PENETRATION_RATING:"armorPen",MANA_REGENERATION:"mp5",HEALTH_REGENERATION:"hp5",RESILIENCE_RATING:"resilience"};
export function validateLookup(input){
 const first=typeof input?.first==="string"?input.first.trim():"";
 const last=typeof input?.last==="string"?input.last.trim():"";
 const region=input?.region, realm=input?.realm;
 if(!/^[\p{L}\p{M}’'-]{1,40}$/u.test(first)||!/^[\p{L}\p{M}’'-]{1,40}$/u.test(last)||!allowedRegion.has(region)||!allowedRealm.has(realm))
  throw Object.assign(Error("Enter a first and last name, select US or EU, and choose PvP or PvE (Normal)."),{status:400});
 return {first,last,region,realm};
}
function itemStats(item){
 const numbers={};
 const details=[];
 for(const stat of item.stats||[]){
   const key=statKeys[stat.type?.type];
   if(key&&Number.isFinite(stat.value))numbers[key]=(numbers[key]||0)+stat.value;
   const display=stat.display?.display_string;
   if(display)details.push(key?.endsWith("Rating")&&!/\brating\b|%/i.test(display)?display+" Rating":display);
   if(!stat.display?.display_string&&stat.type?.name&&Number.isFinite(stat.value))details.push(`${stat.value} ${stat.type.name}`);
 }
 for(const spell of item.spells||[]){
  const text=spell.description||spell.display_string;
  if(typeof text==="string")details.push(text);
 }
 if(Number.isFinite(item.level?.value))numbers.ilvl=item.level.value;
 if(Number.isFinite(item.armor?.value)&&item.armor.value>0)numbers.armor=item.armor.value;
 return {numbers,details};
}
export async function lookupArmory(input,send=fetch){
 const identity=validateLookup(input);
 const body=JSON.stringify({region:identity.region,realm:identity.realm,name:identity.first+" "+identity.last,flavor:"forever"});
 async function post(path,optional=false){
   let res;
   try {res=await send(upstream+path,{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body,signal:AbortSignal.timeout(12000)});}
   catch{if(optional)return {};throw Object.assign(Error("Classic Armory is unavailable. Try again later."),{status:502});}
   if(!res.ok){
    if(optional)return {};
    if(res.status===404&&path==="character")throw Object.assign(Error("Character not found on that region and realm type."),{status:404});
    throw Object.assign(Error("Classic Armory could not provide a complete gear snapshot."),{status:502});
   }
   try{return await res.json();}catch{if(optional)return {};throw Object.assign(Error("Classic Armory returned unreadable data."),{status:502});}
 }
 const profile=(await post("character")).character;
 if(!profile||profile.realm_slug!==identity.realm||profile.realm_region!==identity.region)
  throw Object.assign(Error("No character matched that region and realm type."),{status:404});
 const [equipmentData,statsData,talents]=await Promise.all([post("character/equipment"),post("character/stats",true),
   lookupTalents(identity,profile.class_id,send).catch(()=>null)]);
 if(!Array.isArray(equipmentData.equipment))
  throw Object.assign(Error("Classic Armory did not return an equipment list."),{status:502});
 const base={};
 for(const [short,long] of Object.entries({str:"strength",agi:"agility",sta:"stamina",int:"intellect",spi:"spirit",
  armor:"armor",def:"defense",fireRes:"fire_resistance",frostRes:"frost_resistance",
  shadowRes:"shadow_resistance",arcaneRes:"arcane_resistance",natureRes:"nature_resistance",holyRes:"holy_resistance",
  ap:"attack_power",rap:"ranged_attack_power",hit:"hit",crit:"crit",dodge:"dodge",parry:"parry",block:"block",
  power:"spell_power",heal:"spell_healing",health:"health",mp5:"mana_regen"})){
  const value=statsData.stats?.[long]?.base;
  if(Number.isFinite(value))base[short]=value;
 }
 const combat={};
 for(const key of ["melee_hit","spell_hit","ranged_hit","melee_crit","spell_crit","ranged_crit","dodge","parry","block","melee_haste","spell_haste","ranged_haste"]){
  const value=statsData.stats?.[key]?.value;
  if(Number.isFinite(value))combat[key]=value;
 }
 const fullName=encodeURIComponent(profile.name.toLowerCase());
 return {identity,name:profile.name,className:profile.class_name,race:profile.race_name,level:profile.level,
   blizzardId:Number(profile.blizzard_id)||null,blizzardSlug:profile.slug,
   faction:profile.faction==="horde"?"Horde":"Alliance",
   profileUrl:"https://classic-armory.org/character/"+identity.region+"/forever/"+identity.realm+"/"+fullName,
   updated:Date.now(),base,combat,talents, equipment:equipmentData.equipment.flatMap(item=>{
     const id=item.item?.id??item.item_id;
     const slot=item.slot?.type??item.slot_type;
     if(!Number.isSafeInteger(id)||id<=0||typeof slot!=="string"||typeof item.name!=="string")return [];
     return [{id,slot,name:item.name,twoHand:item.inventory_type?.type==="TWOHWEAPON",icon:Number(item.icon_file_id)||0,...itemStats(item)}];
   })};
}

export async function lookupOfficialPortrait(snapshot,send=fetch){
 const region=snapshot.identity?.region;
 const slug=snapshot.blizzardSlug;
 const id=snapshot.blizzardId;
 if(!allowedRegion.has(region)||!Number.isSafeInteger(id)||id<=0||typeof slug!=="string"||
    !/^[\p{L}\p{M}\p{N}'’-]+$/u.test(slug))return null;
 const locale=region==="eu"?"en-gb":"en-us";
 const profileUrl="https://worldofwarcraft.blizzard.com/"+locale+"/forever/"+region+"/armory/character/"+encodeURIComponent(slug);
 try{
  const response=await send(profileUrl,{signal:AbortSignal.timeout(6500)});
  if(!response.ok)return null;
  const html=await response.text();
  const base="https:\\/\\/render(?:-us|-eu)?\\.worldofwarcraft\\.com\\/forever-"+region+"\\/character\\/(?:\\d+\\/)+";
  for(const suffix of ["-main-raw\\.png","-main-sd-raw\\.png","-avatar\\.jpg"]){
   const imageUrl=html.match(new RegExp(base+id+suffix+"(?=[\"\\s<])"))?.[0];
   if(imageUrl)return {profileUrl,imageUrl};
  }
 }catch{}
 return null;
}

export async function lookupTalents(input,classId,send=fetch){
 const identity=validateLookup(input);
 if(![1,2,3,4,5,7,8,9,11].includes(classId))throw Error("This class does not have a Forever talent tree.");
 const body=JSON.stringify({region:identity.region,realm:identity.realm,
   name:identity.first+" "+identity.last,flavor:"forever",class_id:classId});
 const response=await send(upstream+"character/talents",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body,signal:AbortSignal.timeout(10000)});
 if(!response.ok)throw Error("Classic Armory could not load talents.");
 const {talents}=await response.json();
 if(talents?.classId!==classId||!Array.isArray(talents.builds))throw Error("Classic Armory returned no matching talent build.");
 const active=talents.builds[talents.activeIndex]||talents.builds.find(build=>build.isActive);
 if(typeof active?.ranks!=="string")throw Error("Classic Armory did not identify an active build.");
 const ranks=Object.fromEntries(active.ranks.split(",").flatMap(entry=>{
   const match=/^(\d{1,9}):([1-5])$/.exec(entry.trim());
   return match?[[match[1],Number(match[2])]]:[];
 }));
 if(active.ranks.trim()&&!Object.keys(ranks).length)throw Error("Classic Armory returned unreadable talent ranks.");
 return {ranks,name:String(active.specialization_name||"").slice(0,60),updated:Date.now()};
}

