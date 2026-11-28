/* Optional guidance commands the original attitude, throttle and parachute. */
(function () {
  'use strict';
  let guidance = null;
  function telemetry() {
    if (!F.parts || !F.pos || !BODIES[F.primaryId]) return null;
    const body = BODIES[F.primaryId], state = bodyStateAt(F.primaryId, F.time);
    const x = F.pos.x - state.x, y = F.pos.y - state.y, radius = Math.hypot(x, y);
    const ux = x / radius, uy = y / radius, vx = F.vel.x - state.vx, vy = F.vel.y - state.vy;
    const angle=Math.atan2(ux,uy),terrain=SFSSurface.at(F.primaryId,angle);
    return { body, state, radius, ux, uy, vx, vy, altitude: radius - body.R,terrain,
      clearance: Math.max(0, radius - body.R - terrain.height - stackH(F.parts) / 2),
      vertical: vx * ux + vy * uy, horizontal: vx * uy - vy * ux,
      speed: Math.hypot(vx, vy), gravity: body.GM / (radius * radius), angle };
  }
  function stop(message) {
    if (guidance) F.throttle = 0;
    guidance = null;if (message) toast(message);
  }
  function begin(mode = 'land',siteId) {
    if(SFSPhysics.real){toast('真实模式为手动飞行：按原Z/X控制发动机、空格分级；导航提供窗口和方向，不会代操');return false;}
    if (!F.parts || F.dead || (F.landed&&mode!=='ascent'&&mode!=='recover')) { toast('先起飞后再使用返航或着陆辅助');return false; }
    if (BODIES[F.primaryId].gas) { toast('气态行星没有可降落的固体地面');return false; }
    if (mode === 'return' && F.primaryId !== 'earth') { toast('先在轨道图导航回地球，再使用返航辅助');return false; }
    if(mode==='recover'&&!(F.parts.some(p=>p.t==='tkF9')&&F.parts.some(p=>p.t==='tkF92'))){toast('回收演练请先装载猎鹰9号预设，一级需要发动机、燃料和着陆腿');return false;}
    if(mode!=='ascent'&&mode!=='recover'&&!F.parts.some(p=>PARTS[p.t].thrSL)&&chuteN()===0){toast('当前是无返航动力、无降落伞的卫星。请在“切换飞船”中选择返回舱或回收一级。');return false;}
    if(mode!=='ascent'&&F.parts.length===1&&F.parts[0].t==='sat'){toast('当前是任务卫星，不是回收火箭。请在回收列表选择带着陆腿的一级或带伞返回舱。');return false;}
    guidance = { mode, vid: F.vid, body: F.primaryId, autoStage:true,phase: mode === 'return' ? '离轨减速' : mode==='ascent'?'离架升空':'等待下降' };
    const site=F.primaryId==='earth'&&SFSSurface.sites.find(s=>s.id===siteId);
    if(site){guidance.targetAngle=site.angle;guidance.site=site.name;}
    const t=telemetry(),orbit=orbitElems();
    if(site&&mode==='return'&&orbit&&!orbit.hyper&&orbit.pe>t.body.R+105000){
      // Wait for the chosen region before deorbit; no position or fuel changes.
      const sign=t.horizontal>=0?1:-1,lead=1.05;
      let delta=sign*(site.angle-sign*lead-t.angle);delta=((delta%TAU)+TAU)%TAU;
      if(delta>.03){guidance.coastRemaining=delta;guidance.coastSign=sign;guidance.lastAngle=t.angle;}
    }
    F.warp = 1;F.sas = true;F.nav = null;
    toast(mode === 'ascent'?'入轨辅助：真实点火、分级、滑行与入轨；抛罩和卫星部署由你确认':mode === 'return' ? '返回当前可回收载具：自动分离耗尽级段、离轨减速与开伞' : '着陆辅助：自动分离耗尽级段、开伞或反推，仍消耗真实燃料');return true;
  }
  function beginTransfer(){
    if(SFSPhysics.real){toast('真实模式保留转移窗口规划，请手动按方向点火；切换简单模式可使用自动转移');return false;}
    const target=F.nav?.target||MAP.sel;
    if(!target||F.dead||F.landed){toast('先起飞，再从“导航与目标”选择目标');return false;}
    const gate=navGate(target);if(gate){toast(gate);return false;}
    stop();F.nav={target};F.throttle=0;F.warp=1;F.sas=true;
    guidance={mode:'transfer',vid:F.vid,body:F.primaryId,target,autoStage:false,phase:'搜索转移窗口'};
    if(F.navBurn?.target===target&&Math.abs(F.time-F.navBurn.planTime)<600&&Math.abs(F.navBurn.goal-F.navBurn.done)<=10){guidance.remaining=0;guidance.phase='点火量已在10 m/s内，继续滑行与修正';}
    toast('转移辅助已开启：自动等待窗口、点火和修正，消耗真实燃料；方向键/油门可接管');return true;
  }
  function transferStep(h,t,available){
    const g=guidance,target=g.target,v=target.startsWith('sv')?vById(target):null;
    if(target.startsWith('sv')&&!v){stop('目标飞行器已不存在');return;}
    if(!v&&F.primaryId===target){stop('已抵达目标引力圈，请选择入轨或着陆');return;}
    const p=v?vesselState(v,F.time):null,d=p?Math.hypot(p.x-F.pos.x,p.y-F.pos.y):Infinity;
    if(p&&p.prim===F.primaryId&&d<60000){
      const dx=p.x-F.pos.x,dy=p.y-F.pos.y,rv=Math.hypot(p.vx-F.vel.x,p.vy-F.vel.y);
      if(d<300&&rv<=1){F.warp=1;stop('已靠近目标并减速；需要对接时点“自动对接”');return;}
      if(!available){stop('靠近目标需要当前级发动机与剩余燃料');return;}
      const tau=clamp(d/20,10,600),closing=Math.min(80,Math.sqrt(Math.max(.1,available)*Math.max(0,d-100))),ux=dx/Math.max(1,d),uy=dy/Math.max(1,d);
      const [tx,ty]=gAcc(F.primaryId,p.x,p.y,F.time),[gx,gy]=gAcc(F.primaryId,F.pos.x,F.pos.y,F.time);
      const ax=(p.vx+ux*closing-F.vel.x)/Math.max(2,tau/5)+tx-gx,ay=(p.vy+uy*closing-F.vel.y)/Math.max(2,tau/5)+ty-gy;
      F.th=Math.atan2(ax,ay);F.om=0;F.throttle=clamp(Math.hypot(ax,ay)/available,0,1);
      g.phase='靠近并减速 · 距离 '+fmtH(d)+' · 相对速度 '+rv.toFixed(1)+' m/s';return;
    }
    if(g.remaining===undefined){
      const nw=F.navWin;if(!nw||nw.phase!=='done'||!nw.ok){F.throttle=0;g.phase='搜索转移窗口';return;}
      const duration=burnSecs(nw.dv),start=nw.tWin-Math.max(0,duration/2);
      if(F.time<start){F.throttle=0;g.phase='等待转移窗口 · T−'+fmtT(start-F.time);return;}
      g.remaining=nw.dv;g.sign=nw.dir==='逆行'?-1:1;
    }
    if(g.remaining>.05){
      if(!available){stop('推进级燃料或推力不足，请分级或重新配置');return;}
      const vx=t.vx*g.sign,vy=t.vy*g.sign;F.th=Math.atan2(vx,vy);F.om=0;
      F.throttle=clamp(g.remaining/Math.max(.0001,available*h),0,1);
      if(F.time>=(F.coldSepUntil||0))g.remaining=Math.max(0,g.remaining-available*F.throttle*h);
      g.phase=(g.remaining<=10?'已在10 m/s容差内，辅助收尾':'转移点火')+' · 剩余 '+g.remaining.toFixed(1)+' m/s';return;
    }
    F.throttle=0;g.phase='转移滑行 · 自动检查中途修正';
    const fix=F.xferFix;
    if(fix&&fix.tCalc!==g.lastFix){g.lastFix=fix.tCalc;g.sign=fix.sgn;g.remaining=fix.dv;}
  }
  function beforePhysics(h) {
    if (!guidance) return;
    if (F.dead || guidance.vid !== F.vid || guidance.mode!=='transfer'&&guidance.body !== F.primaryId) { stop();return; }
    if (F.landed&&guidance.mode!=='ascent'&&guidance.mode!=='recover') { stop('已安全着陆，辅助已关机');return; }
    if (K.left || K.right || K.up || K.down || K.qL || K.eR || K.rU || K.rD) { stop('已切回手动操纵');return; }
    const t = telemetry(), b = t.body;
    if(activeStageStats().fuel<0.5&&stageCount()>1&&guidance.autoStage){doStage();recEv('assist','辅助分离耗尽级段');}
    if(guidance.mode==='recover'&&F.parts.some(p=>p.t==='tkF9')&&F.parts.some(p=>p.t==='tkF92')&&t.altitude>8000&&activeStageStats().fuel< PARTS.tkF9.fuel*.5){
      const recover=guidance.mode==='recover';doStage();
      if(recover){const index=UNI.vessels.findIndex(v=>v.parts.some(p=>p.t==='tkF9'));stop();if(index>=0){switchVessel(index);begin('return');}return;}
      toast('一级已分离并保留返航燃料；可从回收列表切换。上面级继续入轨');
    }
    const stage = activeStageStats(clamp(SFSPhysics.atmosphere(b,t.altitude).pressure/101325,0,1));
    const available = stage.hasEng && stage.fuel > 0.01 ? stage.thrust / totalMass() : 0;
    if(guidance.mode==='transfer'){transferStep(h,t,available);return;}
    if(guidance.mode==='ascent'||guidance.mode==='recover'){
      if(!available){stop('当前没有可用推进级，请检查预设或剩余燃料');return;}
      const orbit=orbitElems(),energy=t.speed*t.speed/2-b.GM/t.radius;
      const top=energy<0?-b.GM/energy-b.R:Infinity;
      const targetHeight=130000;
      if(orbit&&!orbit.hyper&&orbit.pe>b.R+105000){F.throttle=0;guidance.phase='稳定轨道';stop('已进入稳定地球轨道：抛罩→部署卫星→返回当前载具');return;}
      if(!guidance.insertion&&top<targetHeight&&t.vertical>=0){F.th=t.angle;F.om=0;F.throttle=1;guidance.phase='升空：抬升远地点';}
      else if(!guidance.insertion&&t.altitude<105000&&t.vertical>30){F.throttle=0;guidance.phase='关机滑行至太空';}
      else{
        guidance.insertion=true;guidance.phase='切向点火：抬升近地点';
        const desiredRadial=clamp((targetHeight-t.altitude)*0.008,-80,80);
        const radial=t.gravity+(desiredRadial-t.vertical)*0.18;
        const circular=Math.sqrt(b.GM/t.radius),tangential=clamp((circular-t.horizontal)*0.45,0,available);
        const ax=t.ux*radial+t.uy*tangential,ay=t.uy*radial-t.ux*tangential;
        F.th=Math.atan2(ax,ay);F.om=0;F.throttle=clamp(Math.hypot(ax,ay)/available,0,1);
      }
      return;
    }
    if(guidance.coastRemaining>0){
      let delta=t.angle-guidance.lastAngle;while(delta>Math.PI)delta-=TAU;while(delta<-Math.PI)delta+=TAU;
      guidance.coastRemaining-=delta*guidance.coastSign;guidance.lastAngle=t.angle;F.throttle=0;
      guidance.phase='等待陆地返航窗口 · 约 '+Math.ceil(Math.max(0,guidance.coastRemaining)*t.radius/Math.max(1,Math.abs(t.horizontal)))+' 秒';return;
    }
    if (guidance.mode === 'return') {
      const orbit = orbitElems();
      const energy = t.speed * t.speed / 2 - b.GM / t.radius;
      // A radial/escape ascent can have a low perigee while still flying away for hours.
      // Brake outward motion before switching to the descent controller.
      const receding=t.vertical>50&&(t.altitude>18000||energy>=0);
      if(!receding&&(t.altitude < 18000 || (!orbit && energy < 0) || (orbit && !orbit.hyper && orbit.pe < b.R + 3000))) {
        guidance.mode = 'land';F.throttle = 0;
      } else {
        if (!available) { stop('离轨需要可用发动机和燃料，请检查当前级');return; }
        F.th = Math.atan2(-t.vx, -t.vy);F.om = 0;
        const target = receding?Math.min(40,Math.max(0,t.speed-t.vertical)):orbit ? Math.sqrt(Math.max(0, b.GM * (2 / t.radius - 2 / (t.radius + b.R + 1500)))) : Math.sqrt(Math.max(0, 2 * b.GM * (1 / t.radius - 1 / Math.max(t.radius + 5000, b.R + 120000))));
        F.throttle = clamp((t.speed - target) / Math.max(1, available * h * 3), 0, 1);
        guidance.phase = '离轨减速';return;
      }
    }
    const rho = b.atmo ? b.atmo.rho0 * Math.exp(-Math.max(0, t.altitude) / 2600) : 0, q = 0.5 * rho * t.speed * t.speed;
    if (t.vertical < 0 && t.altitude < 7000 && rho > 0.02 && t.speed <= CHUTE.tearSpeed && q < CHUTE.qAuto && chuteN() > 0 && !F.chuteRipped && F.chute !== 2) {
      F.chute = 2;recEv('chute', '辅助开伞');chuteSound();
    }
    const netBraking = Math.max(0.1, available - t.gravity);
    const thrustLimitedSpeed = 3 + Math.sqrt(2 * netBraking * Math.max(0, t.clearance - 20)) * 0.5;
    let desired = -Math.min(t.clearance>18000?500:160, 3 + Math.max(0, t.clearance - 2) * 0.25, thrustLimitedSpeed);
    let horizontalGoal=0;
    if(guidance.targetAngle!==undefined&&t.altitude<45000){
      const delta=Math.atan2(Math.sin(guidance.targetAngle-t.angle),Math.cos(guidance.targetAngle-t.angle)),distance=delta*t.body.R;
      horizontalGoal=clamp(distance*.045,-180,180);
      if(Math.abs(distance)>600&&t.clearance<25000&&available>t.gravity*1.15)desired=Math.max(desired,-Math.max(8,t.clearance/Math.max(20,Math.abs(distance)/100)));
    }
    const shouldBrake = t.vertical < desired || (t.clearance < 800 && Math.abs(t.horizontal-horizontalGoal) > 3) || (t.vertical < 0 && t.altitude < 45000 && Math.abs(t.horizontal-horizontalGoal) > 30);
    if (t.vertical > 0 && t.altitude > 500) { F.throttle = 0;guidance.phase = '滑行至最高点';return; }
    const radial = t.gravity + (desired - t.vertical) * 1.8, lateral = (horizontalGoal-t.horizontal) * 0.8;
    const ax = t.ux * Math.max(0, radial) + t.uy * lateral, ay = t.uy * Math.max(0, radial) - t.ux * lateral;
    F.th = Math.atan2(ax, ay);F.om = 0;
    F.throttle = available && shouldBrake ? clamp(Math.hypot(ax, ay) / available, 0, 1) : 0;
    guidance.phase = F.chute === 2 ? '降落伞下降' : F.throttle > 0 ? '反推减速' : '滑行下降';
    if(guidance.site)guidance.phase+=' → '+guidance.site;
    if (!available && F.chute !== 2) guidance.phase = '无动力：请开伞或切换有燃料的级';
    else if (available < t.gravity && F.chute !== 2 && t.clearance < 3000) guidance.phase = '推力不足：需要降落伞或分级减重';
    if (stage.fuel < 1 && stageCount() > 1) {
      guidance.phase = '当前级无燃料：点右下角「1 2」分级';
      if (!guidance.stageWarning) { guidance.stageWarning = true;toast('当前级已耗尽，请点右下角「1 2」分级，让上一级继续反推减速'); }
    } else guidance.stageWarning = false;
  }
  function safeWarp(){const t=telemetry();return !!guidance&&t&&t.altitude>20000&&(guidance.coastRemaining>0||guidance.mode==='ascent'&&guidance.phase==='关机滑行至太空'||guidance.mode==='land'&&t.altitude>30000&&F.throttle===0);}
  window.SFSFlight = { telemetry, begin, beginTransfer,stop, beforePhysics,safeWarp, status: () => guidance && { ...guidance } };
})();
