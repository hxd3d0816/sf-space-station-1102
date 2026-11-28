/* Deterministic terrain along the game's 2D equatorial slice. No external assets. */
(function(root){
 'use strict';
 const TAU=Math.PI*2,angle=a=>((a%TAU)+TAU)%TAU;
 const zones=[
  {id:'grass',name:'草地平原',start:0,end:.8,colors:['#6c914a','#344c2c'],relief:12},
  {id:'desert',name:'沙漠',start:.8,end:1.65,colors:['#d9b46f','#8e6439'],relief:35},
  {id:'ocean',name:'海洋',start:1.65,end:2.7,colors:['#367fa4','#19425f'],relief:0,water:true},
  {id:'rock',name:'岩石高原',start:2.7,end:3.65,colors:['#999087','#534c48'],relief:180},
  {id:'snow',name:'冰雪平原',start:3.65,end:4.55,colors:['#e3edf1','#8cabb8'],relief:28},
  {id:'forest',name:'林间草地',start:4.55,end:5.4,colors:['#426c40','#273c2e'],relief:60},
  {id:'ocean',name:'海洋',start:5.4,end:5.95,colors:['#367fa4','#19425f'],relief:0,water:true},
  {id:'grass',name:'草地平原',start:5.95,end:TAU,colors:['#6c914a','#344c2c'],relief:12}
 ];
 const sites=[{id:'base',name:'航天中心回收区',angle:.012,type:'grass'},
  {id:'grass',name:'草地回收场',angle:.45,type:'grass'},
  {id:'desert',name:'沙漠回收场',angle:1.2,type:'desert'},
  {id:'rock',name:'高原回收场',angle:3.15,type:'rock'},
  {id:'snow',name:'冰雪回收场',angle:4.1,type:'snow'},
  {id:'forest',name:'林间回收场',angle:4.95,type:'forest'},
  {id:'ocean',name:'海上溅落区',angle:2.15,type:'ocean'}];
 function at(body,a){
  if(body!=='earth')return {id:'rock',name:'岩石地面',height:0,colors:null,water:false};
  a=angle(a);const zone=zones.find(z=>a>=z.start&&a<z.end)||zones[0],u=(a-zone.start)/(zone.end-zone.start);
  let height=zone.relief*Math.pow(Math.sin(u*Math.PI),2)*(0.7+.3*Math.sin(u*14)**2);
  // Keep launch and named recovery sites level, matching the visible contact surface.
  if(a<.03||a>TAU-.03)height=0;
  for(const site of sites){const d=Math.abs(Math.atan2(Math.sin(a-site.angle),Math.cos(a-site.angle)));if(d<.035)height*=Math.min(1,d/.035)**2;}
  return {...zone,height,water:!!zone.water};
 }
 const api={at,sites,angle};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SFSSurface=api;
})(typeof globalThis!=='undefined'?globalThis:this);
