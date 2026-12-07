"use strict";
function talentBudget(level=60,legacy=0){
 return Math.min(51,Math.max(0,level-9+legacy));
}
const talentTreeData=className=>window.foreverTalentTrees[className]||[];
const spentTalentPoints=ranks=>Object.values(ranks).reduce((sum,value)=>sum+value,0);
function talentRankLimit(trees,ranks,budget){
 const byId=new Map(trees.flatMap(tree=>tree.talents.map(t=>[String(t.definition_id),t])));
 for(const [id,points] of Object.entries(ranks)){
  const talent=byId.get(id);
  if(!talent||!Number.isInteger(points)||points<=0||points>talent.max_rank)return "A talent has an invalid rank.";
 }
 if(spentTalentPoints(ranks)>budget)return "This build exceeds the available points.";
 for(const tree of trees){
  const tierPoints=[];
  for(const talent of tree.talents){
   const points=ranks[talent.definition_id]||0;
   tierPoints[talent.tier]=(tierPoints[talent.tier]||0)+points;
  }
  for(const talent of tree.talents){
   if(!ranks[talent.definition_id])continue;
   const above=tierPoints.slice(0,talent.tier).reduce((sum,value)=>sum+(value||0),0);
   const required=talent.tier*5;
   if(above<required)return talent.name+" requires "+required+" points in earlier rows of "+tree.name+".";
   if(talent.prerequisite&&(ranks[talent.prerequisite]||0)<talent.prerequisiteRank){
    return talent.name+" requires "+byId.get(String(talent.prerequisite))?.name+" at rank "+talent.prerequisiteRank+".";
   }
  }
 }
 return "";
}
function talentEdit(className,ranks,id,change,budget){
 const trees=talentTreeData(className);
 const talent=trees.flatMap(tree=>tree.talents).find(t=>String(t.definition_id)===String(id));
 if(!talent)return {error:"Unknown talent."};
 const rank=(ranks[id]||0)+change;
 if(rank<0||rank>talent.max_rank)return {error:"That rank is outside this talent’s limits."};
 const next={...ranks};
 if(rank)next[id]=rank;
 else delete next[id];
 const error=talentRankLimit(trees,next,budget);
 return error?{error}:{ranks:next};
}
function restoreTalentPlan(plan,className){
 if(!plan||!plan.ranks)return null;
 const level=Number.isInteger(plan.level)?Math.min(60,Math.max(1,plan.level)):60;
 const legacy=Number.isInteger(plan.legacy)?Math.min(5,Math.max(0,plan.legacy)):0;
 const ranks=plan.ranks;
 if(typeof ranks!=="object"||Array.isArray(ranks)||talentRankLimit(talentTreeData(className),ranks,talentBudget(level,legacy)))return null;
 return {level,legacy,ranks:{...ranks}};
}
function activeTalentPlan(character=state){
 return restoreTalentPlan(character.talentPlans?.[character.spec],character.className);
}
function syncedTalentRanks(character=state){
 return character.armory?.talents?.ranks||{};
}
function sameTalents(left,right){
 const ids=new Set([...Object.keys(left),...Object.keys(right)]);
 return [...ids].every(id=>(left[id]||0)===(right[id]||0));
}
const hitTalentNames=new Set(["Suppression","Precision","Surefooted","Nature's Reach","Tidal Focus","Maelstrom Weapon","Shadow Focus","Divine Precision","Holy Precision"]);
const critTalentNames=new Set(["Nature's Majesty","Lethal Attacks","Malice","Arcane Instability","Savage Strikes","Sharpened Claws","Leader of the Pack"]);
const primaryAttrKeys={Strength:"str",Agility:"agi",Stamina:"sta",Intellect:"int",Spirit:"spi"};
function talentBonuses(className,ranks,base,gear,spec){
 const talents=talentTreeData(className).flatMap(tree=>tree.talents);
 const active=talents.filter(t=>ranks[t.definition_id]);
 const amounts={};
 const add=(key,value)=>{if(value)amounts[key]=(amounts[key]||0)+value;};
 const textFor=t=>t.descriptions[ranks[t.definition_id]-1]||"";
 const attributeTotal=key=>(base[key]||0)+(gear[key]||0)+(amounts[key]||0);
 for(const t of active){
  const description=textFor(t);
  const attribute=description.match(/^Increases your (?:total )?(Strength|Agility|Stamina|Intellect|Spirit) by (\d+(?:\.\d+)?)%/i);
  if(attribute){
   const key=primaryAttrKeys[attribute[1][0].toUpperCase()+attribute[1].slice(1).toLowerCase()];
   add(key,Math.floor(((base[key]||0)+(gear[key]||0))*Number(attribute[2])/100));
  }
  if(t.name==="Heart of the Wild"&&["Feral","Feral Tank"].includes(spec)){
   const key=spec==="Feral Tank"?"sta":"str";
   const scale=Number(description.match(new RegExp((key==="sta"?"Stamina":"Strength")+" is increased by (\\d+)%","i"))?.[1])||0;
   add(key,Math.floor(((base[key]||0)+(gear[key]||0))*scale/100));
  }
 }
 for(const t of active){
  const text=textFor(t);
  if(hitTalentNames.has(t.name)){
   const amount=Number(text.match(/(?:chance to hit|hit chance)[^.%\d]*?(\d+(?:\.\d+)?)%/i)?.[1])||0;
   if((t.name!=="Shadow Focus"||spec==="Shadow")&&
      (!["Holy Precision","Divine Precision"].includes(t.name)||className==="Paladin"||spec==="Holy")&&
      (t.name!=="Maelstrom Weapon"||spec==="Enhancement")){
    const spellOnly=/hit with (?:all spells|spells|Shadow spells|Holy spells)/i.test(text);
    add(spellOnly?"spellHit":"hit",amount);
   }
  }
  if(critTalentNames.has(t.name)){
   const amount=Number(text.match(/critical strike chance[^.%\d]*?(\d+(?:\.\d+)?)%/i)?.[1])||0;
   if(!["Sharpened Claws","Leader of the Pack"].includes(t.name)||["Feral","Feral Tank"].includes(spec))
    add(["Sharpened Claws","Savage Strikes","Leader of the Pack"].includes(t.name)?"meleeCrit":"crit",amount);
  }
  const direct=text.match(/^Increases your (Defense Skill|chance to dodge(?: by an additional)?|chance to Block attacks with your shield) (?:by )?(\d+(?:\.\d+)?)/i);
  if(direct){
   const isBlock=/shield/i.test(direct[1]);
   if(!isBlock||gear.blockValue>0)add(isBlock?"block":/^defense/i.test(direct[1])?"def":"dodge",Number(direct[2]));
  }
  if(["Careful Aim","Mental Dexterity"].includes(t.name)){
   const percent=Number(text.match(/(\d+)% of your Intellect/i)?.[1])||0;
   add("ap",Math.floor(((base.int||0)+(gear.int||0)+(amounts.int||0))*percent/100));
  }
  if(t.name==="Toughness"){
   const percent=Number(text.match(/armor value from items by (\d+)%/i)?.[1])||0;
   add("armor",Math.floor((gear.armor||0)*percent/100));
  }
  if(t.name==="Spiritual Guidance"||t.name==="Champion of the Light"){
   const scaling=t.name==="Spiritual Guidance"?attributeTotal("spi"):attributeTotal("int");
   for(const [key,effect] of [["heal","healing"],["spellDamage","damage"]]){
    const percent=Number(text.match(new RegExp("spell "+effect+" by up to (\\d+)%","i"))?.[1])||0;
    add(key,Math.floor(scaling*percent/100));
   }
  }
 }
 return amounts;
}
function loadoutStatMap(items){
 return Object.fromEntries(loadoutBreakdown(items).flatMap(([,rows])=>rows.map(row=>[row.key,row.bonus])));
}

