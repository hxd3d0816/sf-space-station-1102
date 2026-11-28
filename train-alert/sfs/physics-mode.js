/* Two explicitly different scales. SI throughout; both conserve ballistic energy.
   Reference constants: NASA NSSDC planetary fact sheets; US Standard Atmosphere 1976.
   Still a coplanar patched-conic game, not a high-fidelity multibody simulator. */
(function(root){
 'use strict';
 let selected='simple';
 try{const saves=JSON.parse(localStorage.getItem('sfsThreeSavesV1'));if(saves?.slots?.[saves.active]?.physicsMode==='realistic')selected='realistic';}catch(_){}
 const real=selected==='realistic';
 const catalog={
  sun:[696340000,1.32712440018e20,0],mercury:[2439700,2.2032e13,57909050000],venus:[6051800,3.24859e14,108208000000],
  earth:[6371000,3.986004418e14,149597870700],moon:[1737400,4.9048695e12,384400000],mars:[3389500,4.282837e13,227939200000],
  phobos:[11267,7.0875e5,9376000],deimos:[6200,9.6156e4,23463000],vesta:[262700,1.7288e10,353268000000],juno:[116700,1.78e9,399400000000],pallas:[256000,1.44e10,414500000000],
  jupiter:[69911000,1.26686534e17,778570000000],io:[1821600,5.959916e12,421700000],europa:[1560800,3.202739e12,671034000],ganymede:[2634100,9.887834e12,1070412000],callisto:[2410300,7.179289e12,1882709000],
  saturn:[58232000,3.7931187e16,1433530000000],titan:[2574730,8.978138e12,1221870000],enceladus:[252100,7.21037e9,237948000],rhea:[763800,1.5394e11,527068000],iapetus:[734500,1.2051e11,3560820000],
  uranus:[25362000,5.793939e15,2872460000000],titania:[788900,2.282e11,435910000],oberon:[761400,2.053e11,583520000],ariel:[578900,8.64e10,190900000],umbriel:[584700,8.15e10,266000000],
  neptune:[24622000,6.836529e15,4495060000000],triton:[1353400,1.4276e12,354759000],proteus:[210000,3.36e9,117647000],nereid:[170000,2.1e9,5513400000],larissa:[97000,3.3e8,73548000],
  pluto:[1188300,8.71e11,5906380000000],charon:[606000,1.0588e11,19596000],
  ceres:[469700,6.2629e10,413690000000],mimas:[198200,2.502e9,185539000],tethys:[531100,4.121e10,294619000],dione:[561400,7.311e10,377396000]
 };
 function applyBodies(bodies){if(!real)return;
  for(const [id,b]of Object.entries(bodies)){const c=catalog[id];if(c){b.R=c[0];b.GM=c[1];b.a=c[2];}if(b.atmo)b.atmo.rho0=id==='earth'?1.225:b.atmo.rho0;}
  for(const [id,b]of Object.entries(bodies))if(b.parent)b.soi=b.a*Math.pow(b.GM/bodies[b.parent].GM,.4);
  bodies.sun.soi=1e22;
 }
 function applyParts(parts){if(!real)return;
  for(const d of Object.values(parts)){d.h/=.42;d.w/=.42;d.dry*=10;if(d.fuel)d.fuel*=40;if(d.thrSL){d.thrSL*=25;d.thrVac*=25;}}
  const exact={tkF9:{dry:15500,fuel:411000},m1d9:{dry:4700,thrSL:7607000,thrVac:8227000,ispSL:282,ispVac:311},legF:{dry:2100},isF9:{dry:1700},tkF92:{dry:2900,fuel:107500},mvac:{dry:470,thrSL:600000,thrVac:981000,ispSL:280,ispVac:348},fairF:{dry:1900},paF9:{dry:120},sat:{dry:230,fuel:120,thrSL:500,thrVac:1800,ispSL:180,ispVac:290},cap:{dry:2800},par:{dry:60}};
  for(const [k,values]of Object.entries(exact))Object.assign(parts[k],values);
  parts.tkF9.tip='真实尺度一级 · 411 t推进剂 · 3.7 m直径';parts.tkF92.tip='真实尺度二级 · 107.5 t推进剂';
  parts.m1d9.tip='9台梅林1D · 海平面7607 kN · 比冲282/311 s';parts.mvac.tip='梅林真空发动机 · 981 kN · 真空比冲348 s';
  parts.cap.tip='返回舱 · 自带主伞 · 与推进级分离后舱底迎风再入 · 触地≤8 m/s';
  parts.sz.tip='神舟返回舱 · 分离推进舱后舱底迎风再入 · 触地≤8 m/s';
  parts.legF.tip='一级回收着陆腿 · 触地≤4 m/s · 必须预留再入和落地反推燃料';
  for(const d of Object.values(parts))if(d.fuel||d.thrSL){const spec=(d.fuel?'推进剂 '+d.fuel.toLocaleString()+' kg · ':'')+(d.thrSL?'推力 '+(d.thrSL/1000).toFixed(1)+' / '+(d.thrVac/1000).toFixed(1)+' kN · 比冲 '+d.ispSL+'/'+d.ispVac+' s':'');d.tip=spec+' · '+(exact[Object.keys(parts).find(k=>parts[k]===d)]?'参数按对应实物量级校准':'通用游戏部件，参数为近似值');}
 }
 function atmosphere(body,altitude){
  if(!body?.atmo||altitude>=body.atmo.h)return{rho:0,pressure:0,temperature:220,sound:297};
  const h=Math.max(0,altitude);
  if(!real){const factor=Math.exp(-h/2600);return{rho:body.atmo.rho0*factor,pressure:101325*factor,temperature:288.15,sound:Math.max(295,340-.0041*h)};}
  if(body.name!=='地球'){const factor=Math.exp(-h/(body.name==='火星'?11100:7000));return{rho:body.atmo.rho0*factor,pressure:101325*factor,temperature:220,sound:297};}
  const layers=[[0,288.15,101325,-.0065],[11000,216.65,22632.06,0],[20000,216.65,5474.889,.001],[32000,228.65,868.0187,.0028],[47000,270.65,110.9063,0],[51000,270.65,66.93887,-.0028],[71000,214.65,3.95642,-.002]];
  let layer=layers[0];for(const a of layers)if(h>=a[0])layer=a;
  const [base,temp,p,lapse]=layer,R=287.05287,T=temp+lapse*(h-base),pressure=lapse===0?p*Math.exp(-9.80665*(h-base)/(R*temp)):p*Math.pow(temp/T,9.80665/(R*lapse));
  return{rho:pressure/(R*T),pressure,temperature:T,sound:Math.sqrt(1.4*R*T)};
 }
 // Sutton-Graves stagnation heating estimate, SI. This is a finite heat-load
 // budget, not CFD or a material certification. A shield only protects a detached
 // return capsule with its base toward the oncoming flow. Ablation never regenerates.
 function heating(rho,speed,radius,shielded,aligned,dt){
  const flux=1.83e-4*Math.sqrt(Math.max(0,rho)/Math.max(.1,radius))*Math.pow(Math.max(0,speed),3);
  const budget=shielded&&aligned?120e6:10e6;
  return {flux,damage:100*flux*Math.max(0,dt)/budget};
 }
 const api={id:selected,real,label:real?'真实模式':'简单模式',applyBodies,applyParts,atmosphere,heating,
  targetOrbit:real?200000:130000,g0:9.80665,
  description:real?'真实尺寸地球、真实重力与入轨速度；手动飞行，有限燃料，无默认代操。':'缩小天体、短流程；可选入轨、返航与转移辅助。'};
 if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SFSPhysics=api;
})(typeof globalThis!=='undefined'?globalThis:this);
