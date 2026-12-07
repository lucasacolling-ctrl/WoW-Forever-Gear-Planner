function portraitBounds(bitmap,width,height){
 let left=width,top=height,right=-1,bottom=-1;
 for(let y=0;y<height;y++){
  for(let x=0;x<width;x++){
   if(bitmap[(y*width+x)*4+3]<24)continue;
   left=Math.min(left,x);top=Math.min(top,y);
   right=Math.max(right,x);bottom=Math.max(bottom,y);
  }
 }
 if(right<left||bottom<top)return null;
 const padding=Math.round((bottom-top+1)*.035);
 const x=Math.max(0,left-padding),y=Math.max(0,top-padding);
 const rightEdge=Math.min(width,right+padding+1),bottomEdge=Math.min(height,bottom+padding+1);
 return {x,y,width:rightEdge-x,height:bottomEdge-y};
}

const allowedPortrait=/^https:\/\/render(?:-us|-eu)?\.worldofwarcraft\.com\/forever-(?:us|eu)\/character\/(?:\d+\/)+\d+-main(?:-sd)?-raw\.png$/;
module.exports={portraitBounds,allowedPortrait};
