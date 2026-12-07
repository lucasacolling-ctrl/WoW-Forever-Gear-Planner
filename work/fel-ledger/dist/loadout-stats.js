"use strict";
const statGroups = [
 ["Primary", {str:"Strength",agi:"Agility",sta:"Stamina",int:"Intellect",spi:"Spirit"}],
 ["Offense", {power:"Spell power",spellDamage:"Spell damage",heal:"Healing",ap:"Attack power",rap:"Ranged attack power",hit:"Hit chance",crit:"Critical strike",haste:"Haste",hitRating:"Hit rating",critRating:"Crit rating",hasteRating:"Haste rating",expertise:"Expertise",pen:"Spell penetration",armorPen:"Armor penetration",weaponSkill:"Weapon skill"}],
 ["School damage", {arcane:"Arcane damage",fire:"Fire damage",frost:"Frost damage",holy:"Holy damage",nature:"Nature damage",shadow:"Shadow damage"}],
 ["Defense", {armor:"Armor",def:"Defense",dodge:"Dodge chance",parry:"Parry chance",block:"Block chance",blockValue:"Block value",defRating:"Defense rating",dodgeRating:"Dodge rating",parryRating:"Parry rating",blockRating:"Block rating",resilience:"Resilience"}],
 ["Resistances", {arcaneRes:"Arcane resistance",fireRes:"Fire resistance",frostRes:"Frost resistance",holyRes:"Holy resistance",natureRes:"Nature resistance",shadowRes:"Shadow resistance"}],
 ["Resources", {health:"Health",mana:"Mana",mp5:"Mana per 5 sec",hp5:"Health per 5 sec"}]
];
statGroups[1][1].spellHit="Spell hit bonus";
statGroups[1][1].meleeCrit="Melee crit bonus";
const extraLabels=Object.assign({},...statGroups.map(([,group])=>group));
const percentStats=new Set(["hit","crit","haste","dodge","parry","block","spellHit","meleeCrit"]);
const ratingPerPercent={hit:10,crit:14,haste:10,dodge:12,parry:15,block:5};
const schoolPattern="arcane|fire|frost|holy|nature|shadow";
const weaponDamageRange=/^\s*(?:damage:\s*)?\d+(?:\.\d+)?\s*[-–—]\s*\d+(?:\.\d+)?\s+(?:(?:arcane|fire|frost|holy|nature|shadow|physical)\s+)?damage\b/i;
const statAliases={
 "spell damage":"spellDamage","spell power":"power","healing power":"heal","bonus healing":"heal",
 "increased defense":"def","spell piercing":"pen","spell penetration":"pen","crit":"crit","critical strike chance":"crit",
 "chance to hit":"hit","chance to dodge":"dodge","chance to parry":"parry","chance to block":"block",
 "hit":"hit","dodge":"dodge","parry":"parry","block":"block","defense skill":"def",
 "spell critical strike rating":"critRating","melee hit rating":"hitRating","spell hit rating":"hitRating",
 "critical strike rating":"critRating","armor penetration rating":"armorPen","defense skill rating":"defRating"
};
const byStatLabel=Object.fromEntries(Object.entries(extraLabels).map(([key,label])=>[label.toLowerCase(),key]));
function parsePermanentStats(lines){
 const result={};
 const record=(key,amount)=>{if(key&&Number.isFinite(Number(amount)))result[key]??=Number(amount);};
 for(let line of (lines||[]).flatMap(value=>String(value).split(/\s+\|\s+/))){
  line=String(line).trim().replace(/^Equip effect:\s*/i,"");
  if(weaponDamageRange.test(line))continue;
  if(/^(?:use:|chance on hit:|set:|\(?\d+\)? set:)/i.test(line)||/\b(?:against|versus|on use|for \d+ sec|chance to trigger)\b/i.test(line))continue;
  let match=line.match(new RegExp("("+schoolPattern+")(?: spell)? damage(?: done)?(?: by up to| by| of)?\\s*\\+?(\\d+(?:\\.\\d+)?)","i"));
  if(match)record(match[1].toLowerCase(),match[2]);
  match=line.match(new RegExp("([+-]?\\d+(?:\\.\\d+)?)\\s*(?:%?\\s*)("+schoolPattern+")(?: spell)? (damage|resistance)","i"));
  if(match)record(match[2].toLowerCase()+(match[3].toLowerCase()==="resistance"?"Res":""),match[1]);
  match=line.match(new RegExp("damage done by ("+schoolPattern+") spells.*?(?:up to|by) (\\d+(?:\\.\\d+)?)","i"));
  if(match)record(match[1].toLowerCase(),match[2]);
  match=line.match(/(?:restores|regenerates)\s+(\d+(?:\.\d+)?)\s+(mana|health)\s+(?:per|every)\s+5/i);
  if(match)record(match[2].toLowerCase()==="mana"?"mp5":"hp5",match[1]);
  match=line.match(/(?:chance to (hit|dodge|parry|block)|critical strike(?: chance)?|chance to get a critical strike)[^\d]*?(\d+(?:\.\d+)?)\s*%/i);
  if(match)record(match[1]?.toLowerCase()||"crit",match[2]);
  match=line.match(/damage and healing done by magical spells and effects by up to (\d+(?:\.\d+)?)/i);
  if(match)record("power",match[1]);
  match=line.match(/increases healing done .*?by up to (\d+(?:\.\d+)?)/i);
  if(match)record("heal",match[1]);
  match=line.match(/^(?:Equip:\s*)?([+-]?\d+(?:\.\d+)?)\s*(%?)\s+([a-z][a-z 0-9]*?)\.?$/i);
  if(match){
   const label=match[3].toLowerCase();
   let key=statAliases[label]||byStatLabel[label];
   if(!match[2]&&percentStats.has(key))key+="Rating";
   record(key,match[1]);
  }
  match=line.match(/(?:increases|increased|improves)\s+(?:your\s+)?([a-z ]+?)\s+by\s+(\d+(?:\.\d+)?)\.?$/i);
  if(match){
   const label=match[1].toLowerCase();
   const key=statAliases[label]||byStatLabel[label];
   if(!percentStats.has(key))record(key,match[2]);
  }
 }
 return result;
}
function loadoutBreakdown(worn,base={}){
 const gear={};
 for(const item of worn){
   const numbers={...parsePermanentStats(item.stats),...Object.fromEntries(Object.entries(item.numbers).filter(([,v])=>Number.isFinite(v)))};
   for(const [key,ratio] of Object.entries(ratingPerPercent)){
    if(Number.isFinite(numbers[key+"Rating"]))numbers[key]=numbers[key+"Rating"]/ratio;
   }
   for(const [key,value] of Object.entries(numbers))gear[key]=(gear[key]||0)+value;
 }
 return statGroups.map(([name,group])=>[name,Object.keys(group).flatMap(key=>{
  const baseline=Number.isFinite(base[key])?base[key]:null;
  const bonus=gear[key]||0;
  const total=Number(((baseline||0)+bonus).toFixed(2));
  return total?[{key,baseline,bonus:Number(bonus.toFixed(2)),total}]:[];
 })]).filter(([,rows])=>rows.length);
}

