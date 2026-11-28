/* Three independent saves. Legacy keys remain the working copy for the original game. */
(function(){
 'use strict';
 const KEY='sfsThreeSavesV1',names=['第一存档','第二存档','第三存档'];
 let switching=false,ready=false,active=0,timer=null,lastError=false;
 function read(){try{const r=JSON.parse(localStorage.getItem(KEY));return r&&r.version===1&&Array.isArray(r.slots)&&r.slots.length===3&&Number.isInteger(r.active)&&r.active>=0&&r.active<3?r:null;}catch(_){return null;}}
 function write(r){try{localStorage.setItem(KEY,JSON.stringify(r));lastError=false;return true;}catch(_){if(ready&&!lastError)toast('存档未保存：浏览器空间不足，请先导出或清理不用的蓝图');lastError=true;return false;}}
 const clone=v=>JSON.parse(JSON.stringify(v));
 function mirror(s){
  for(const [key,value]of Object.entries({sfsBp:s.blueprints,sfsMs:s.progress,sfsMiniAch:s.achievements,sfsUni:s.universe}))localStorage.setItem(key,JSON.stringify(value));
 }
 const boot=read();
 if(boot){active=boot.active;try{mirror(boot.slots[active]);}catch(_){/* The authoritative snapshot is still retained. */}}
 function capture(){
  const universe=clone(UNI),hasFlight=F.vid&&Array.isArray(F.parts)&&F.parts.length&&F.pos&&F.vel;
  let flight=null;
  if(hasFlight){
   flight={};
   const keys=[...VKEYS,'time','throttle','warp','running','dead','launched','karman','missionDone','maxAltE','ms5','ms10','ms15','rkCZ','rkF9','orbT','won','stage','touchdownSpeed','padTowerH','armSwing','igFlash','rcsOn','camLock','zoom','fairSug','edgeTold','ioV','euV','heatWarn','padWarning'];
   for(const key of keys)if(F[key]!==undefined)flight[key]=clone(F[key]);
   universe.vessels=universe.vessels.filter(v=>v.vid!==F.vid);
   universe.time=Math.max(universe.time||0,F.time||0);
  }
  return {updated:Date.now(),physicsMode:SFSPhysics.id,worlds:read()?.slots[active]?.worlds||{},ship:clone(ship),blueprints:clone(BPS),progress:clone(MS),achievements:clone(ACH),universe,flight,game:{mode:GAME.mode,missionId:GAME.mission?.id||null},view:MODE==='replay'?'menu':MODE,record:hasFlight?clone(REC):null,end:hasFlight&&F.dead?clone(LASTEND):null};
 }
 function empty(){return {updated:null,ship:{parts:PRESETS.orbit.parts.map(t=>({t})),boosters:0},blueprints:[],progress:{done:{}},achievements:{},universe:{time:0,vessels:[],nextId:1,asts:[],nextAst:0,hangar:[]},flight:null,game:{mode:'sandbox',missionId:null},view:'menu',record:null};}
 function save(){
  if(!ready||switching)return false;
  const r=read();if(!r||r.active!==active)return false;
  r.slots[active]=capture();return write(r);
 }
 function schedule(){if(!ready||switching)return;clearTimeout(timer);timer=setTimeout(save,650);}
 function enter(index){
  if(!Number.isInteger(index)||index<0||index>2||switching)return false;
  if(!save())return false;
  const r=read();if(!r)return false;
  if(index===active){closeDlg();toast(names[active]+'已保存');return true;}
  r.active=index;switching=true;
  if(!write(r)){switching=false;return false;}
  // The old page's pagehide handlers must not overwrite the newly selected save.
  location.reload();return true;
 }
 function renderPicker(){
  const r=read();if(!r)return;
  $('saveSlotsList').innerHTML=r.slots.map((s,i)=>'<div class="saveSlotRow"><b>'+names[i]+(i===active?' · 当前':'')+'</b><p>'+(s.updated?'任务 '+Object.keys(s.progress.done||{}).length+'/7 · 蓝图 '+s.blueprints.length+' 份<br>'+new Date(s.updated).toLocaleString():'空存档 · 独立开始')+'</p><button data-slot="'+i+'">'+(i===active?'保存当前进度':s.updated?'进入此存档':'开始此存档')+'</button></div>').join('');
  for(const b of $('saveSlotsList').querySelectorAll('[data-slot]'))b.onclick=()=>enter(Number(b.dataset.slot));
 }
 function setPhysicsMode(id){
  if(!['simple','realistic'].includes(id)||switching)return false;
  if(id===SFSPhysics.id){closeDlg();return true;}
  if(MODE==='flight'&&F.running){toast('请先回主菜单，再切换简单/真实模式；当前飞行会保留');return false;}
  if(!save())return false;const r=read(),s=r.slots[active],worlds={...(s.worlds||{})};
  const old={...s};for(const key of ['worlds','blueprints','progress','achievements'])delete old[key];worlds[SFSPhysics.id]=old;
  const target=worlds[id]||{...empty(),ship:clone(s.ship),view:'vab'};
  if(!worlds[id]){const scale=id==='realistic'?1/.42:.42;for(const p of target.ship.parts){if(Number.isFinite(p.x))p.x*=scale;if(Number.isFinite(p.y))p.y*=scale;}}
  r.slots[active]={...target,physicsMode:id,worlds,blueprints:s.blueprints,progress:s.progress,achievements:s.achievements};
  switching=true;if(!write(r)){switching=false;return false;}location.reload();return true;
 }
 function init(){
  const r=read();
  if(!r){
   // Do not remove any original keys. First save inherits all existing progress.
   const fresh={version:1,active:0,slots:[capture(),empty(),empty()]};if(!write(fresh))return;active=0;
  }else{
   const s=r.slots[active];ship=clone(s.ship);BPS=clone(s.blueprints);ACH=clone(s.achievements);
   for(const k in MS)delete MS[k];Object.assign(MS,clone(s.progress));
   GAME.mode=s.game.mode;GAME.mission=MISSIONS.find(m=>m.id===s.game.missionId)||null;
   const validFlight=s.flight?.parts?.length>0&&s.flight.parts.every(p=>PARTS[p.t])&&BODIES[s.flight.primaryId]&&[s.flight.pos?.x,s.flight.pos?.y,s.flight.vel?.x,s.flight.vel?.y,s.flight.time].every(Number.isFinite);
   if(validFlight){
    for(const k in F)delete F[k];Object.assign(F,clone(s.flight));F.particles=[];F.debris=[];F.traj=null;F.plan=null;F.nav=null;F.navWin=null;F.dock=null;F.rcsJet=null;F.autodock=false;F.mapView=false;F.dirtyNav=false;F.xfer=false;F.xferFix=null;F.shake=0;
    REC=s.record?clone(s.record):{samples:[],events:[],last:0};
   }else if(s.flight){
    try{const recovery=JSON.parse(localStorage.getItem('sfsInvalidFlightV1')||'{}');recovery[active]=s.flight;localStorage.setItem('sfsInvalidFlightV1',JSON.stringify(recovery));}catch(_){}
    for(const k in F)delete F[k];F.running=false;
    setTimeout(()=>toast('上次飞行数据异常，已保留备份并回到装配；蓝图、任务和成就保留'),0);
   }
   setMode(s.view==='flight'&&validFlight?'flight':s.view==='vab'||s.flight&&!validFlight?'vab':'menu');
   if(s.view==='flight'&&validFlight){F.running=true;render();updateHUD();if(F.dead&&s.end)showEnd(s.end.title,s.end.sub);}
  }
  ready=true;
  const style=document.createElement('style');style.textContent='.saveSlotRow{border:1px solid #3a506d;border-radius:10px;padding:12px;margin:10px 0;background:#17253c}.saveSlotRow p{font-size:12px;color:#aec1d8;line-height:1.5;margin:6px 0}.saveSlotRow button{width:100%;min-height:44px}#saveSlotsPanel .abox{max-height:85vh;overflow:auto}#resumeSavedFlight[hidden],#navCard [hidden]{display:none!important}';document.head.appendChild(style);
  const menu=document.createElement('button');menu.id='mSaveSlots';menu.className='mbtn';menu.textContent='💾 三个存档 · '+names[active];$('menu').insertBefore(menu,$('mNew'));
  const physics=document.createElement('button');physics.id='mPhysics';physics.className='mbtn';physics.textContent='玩法：'+SFSPhysics.label+' · 点击切换';$('menu').insertBefore(physics,menu);
  const modes=document.createElement('div');modes.id='physicsModePanel';modes.className='dlg';modes.innerHTML='<div class="abox"><h2>选择简单模式 / 真实模式</h2><div class="sub">同一存档保留两套独立飞行世界，任务成就与蓝图库共用。切换不会把在轨飞船移到另一尺度。</div><button data-physics="simple" style="width:100%;margin:8px 0">简单模式</button><p>小尺度天体、较短飞行、可选入轨和回收辅助；默认沿用原进度。</p><button data-physics="realistic" style="width:100%;margin:8px 0">真实模式</button><p>地球半径6371 km，近地轨道约7.8 km/s；标准大气、真实尺度猎鹰9号、有限燃料、严格触地速度。手动点火与分级，导航仅规划。</p><p>两种模式都不会在关机后凭空增加轨道能量。真实模式仍为二维拼接圆锥模型，非完整航天工程模拟器。</p><button id="physicsClose">返回</button></div>';document.body.appendChild(modes);
  physics.onclick=()=>openDlg('physicsModePanel');$('physicsClose').onclick=closeDlg;for(const b of modes.querySelectorAll('[data-physics]'))b.onclick=()=>setPhysicsMode(b.dataset.physics);
  const physicsVab=document.createElement('button');physicsVab.id='vabPhysics';physicsVab.textContent='玩法：'+SFSPhysics.label;physicsVab.onclick=()=>openDlg('physicsModePanel');$('vabMenu').appendChild(physicsVab);
  const vab=document.createElement('button');vab.id='vabSaveSlots';vab.textContent='💾 第一 / 第二 / 第三存档';$('vabMenu').appendChild(vab);
  const panel=document.createElement('div');panel.id='saveSlotsPanel';panel.className='dlg';panel.innerHTML='<div class="abox"><h2>选择存档</h2><div class="sub">固定三个独立存档，切换前自动保存。第一存档已接续原进度。</div><div id="saveSlotsList"></div><button id="closeSaveSlots">返回</button></div>';document.body.appendChild(panel);
  const resume=document.createElement('button');resume.id='resumeSavedFlight';resume.className='mbtn';resume.textContent='继续当前火箭';$('menu').insertBefore(resume,$('mNew'));
  resume.onclick=()=>{if(!F.parts?.length)return;setMode('flight');F.running=true;render();updateHUD();};
  const foot=updateMenuFoot;updateMenuFoot=function(){foot();resume.hidden=!F.parts?.length;};
  const open=()=>{if(!save())return;renderPicker();openDlg('saveSlotsPanel');};menu.onclick=vab.onclick=open;$('closeSaveSlots').onclick=closeDlg;
  const hangar=document.createElement('button');hangar.id='recoveredRockets';hangar.textContent='收回的重复火箭';$('vabMenu').appendChild(hangar);
  const hangarPanel=document.createElement('div');hangarPanel.id='hangarPanel';hangarPanel.className='dlg';hangarPanel.innerHTML='<div class="abox"><h2>收回的重复火箭</h2><div class="sub">旧版本叠在发射台上的火箭已收回，原构型和剩余燃料保留。</div><div id="hangarList"></div><button id="closeHangar">返回</button></div>';document.body.appendChild(hangarPanel);
  hangar.onclick=()=>{
   $('hangarList').replaceChildren();
   for(const [i,v]of (UNI.hangar||[]).entries()){
    const b=document.createElement('button');b.textContent=(v.name||'火箭')+' · '+v.parts.length+' 零件 · 载入装配';b.style.cssText='display:block;width:100%;margin:8px 0;min-height:44px';
    b.onclick=()=>{ship={parts:v.parts.map(p=>{const q={...p};delete q.fuel;if(PARTS[p.t].fuel)q.fuelPct=(p.fuel??PARTS[p.t].fuel)/PARTS[p.t].fuel;return q;}),boosters:v.boosters||0,bstType:v.bstType||'bst'};closeDlg();setMode('vab');schedule();};$('hangarList').appendChild(b);
   }
   if(!UNI.hangar?.length)$('hangarList').textContent='没有需要收回的重复火箭。';openDlg('hangarPanel');
  };$('closeHangar').onclick=closeDlg;
  const originalSet=lsSet;lsSet=function(k,v){if(switching)return false;const ok=originalSet(k,v);if(ok)schedule();return ok;};
  const ach=saveAch;saveAch=function(){if(switching)return;ach();schedule();};
  const mode=setMode;setMode=function(m){mode(m);schedule();};
  setInterval(()=>{if(!document.hidden)save();},5000);
  addEventListener('pagehide',()=>{if(!switching)save();});
  document.addEventListener('visibilitychange',()=>{if(document.hidden&&!switching)save();});
  addEventListener('storage',e=>{if(e.key===KEY){const latest=read();if(latest&&(latest.active!==active||(latest.slots[active].physicsMode||'simple')!==SFSPhysics.id)){switching=true;F.running=false;toast('另一标签已切换存档或物理模式，请刷新后继续');}}});
  save();updateMenuFoot();
 }
 window.SFSSaves={init,save,enter,capture,read,setPhysicsMode,key:KEY,get active(){return active;},get switching(){return switching;}};
})();
