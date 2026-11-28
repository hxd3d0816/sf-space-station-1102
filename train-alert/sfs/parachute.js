/* Game parachute model, SI units. User rule: tear only above 100 m/s in air. */
(function(root){
 'use strict';
 const config=Object.freeze({cd:1.5,drogueArea:2,mainArea:190/1.5,drogueT:1.5,inflateT:2.5,qMainOpen:3000,qAuto:12000,tearSpeed:100});
 const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
 function step({dt=0,rho=0,speed=0,count=1,deployed=false,ripped=false,elapsed=0,main=-1,areaScale=1}){
  const q=.5*Math.max(0,rho)*speed*speed,air=rho>1e-6&&speed>.1;
  const out={elapsed,main,inflation:main<0?0:main*main,q,area:0,cdA:0,force:0,ripped:!!ripped,phase:'未开伞'};
  if(!deployed||ripped||count<=0)return out;
  if(!air){out.phase='等待空气';return out;}
  // Airspeed is relative to the local atmosphere; no vacuum tearing or arbitrary braking.
  if(speed>config.tearSpeed){out.ripped=true;out.main=-1;out.inflation=0;out.phase='撕毁';return out;}
  out.elapsed+=Math.max(0,dt);
  if(out.main<0&&out.elapsed>config.drogueT&&q<config.qMainOpen)out.main=0;
  if(out.main>=0)out.main=Math.min(1,out.main+Math.max(0,dt)/config.inflateT*clamp(Math.sqrt(q/800),.15,1.3));
  out.inflation=out.main<0?0:out.main*out.main;
  out.area=count*Math.max(0,areaScale)*(config.drogueArea*(1-out.inflation)+config.mainArea*out.inflation);
  out.cdA=config.cd*out.area;out.force=q*out.cdA;
  out.phase=out.inflation>=.999?'主伞全开':out.main<0?'引导伞减速':'主伞充气';return out;
 }
 const api={config,step};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SFSParachute=api;
})(typeof globalThis!=='undefined'?globalThis:this);
