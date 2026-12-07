"use strict";
{
 const setting=document.getElementById("showHelpfulTips");
 const storageKey="wow-forever-helpful-tips";
 const closeTips=()=>document.querySelectorAll(".help-popover:popover-open").forEach(tip=>tip.hidePopover());
 const apply=enabled=>{
  setting.checked=enabled;
  document.body.classList.toggle("help-hidden",!enabled);
  if(!enabled)closeTips();
 };
 let enabled=true;
 try{enabled=localStorage.getItem(storageKey)!=="off";}catch{}
 apply(enabled);
 setting.addEventListener("change",()=>{
  apply(setting.checked);
  try{localStorage.setItem(storageKey,setting.checked?"on":"off");}catch{}
 });
 for(const button of document.querySelectorAll(".tip-button")){
  const tip=document.getElementById(button.getAttribute("aria-controls"));
  tip.addEventListener("toggle",()=>{
   const open=tip.matches(":popover-open");
   button.setAttribute("aria-expanded",String(open));
   if(!open)return;
   const anchor=button.getBoundingClientRect();
   const gap=8;
   const left=Math.max(gap,Math.min(anchor.left,innerWidth-tip.offsetWidth-gap));
   const above=anchor.top-tip.offsetHeight-gap;
   const top=anchor.bottom+tip.offsetHeight+2*gap<=innerHeight?anchor.bottom+gap:Math.max(gap,above);
   tip.style.left=left+"px";
   tip.style.top=top+"px";
  });
 }
 window.addEventListener("resize",closeTips);
 window.addEventListener("hashchange",closeTips);
 window.addEventListener("scroll",closeTips,true);
}
