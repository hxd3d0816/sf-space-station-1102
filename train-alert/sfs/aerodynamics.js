/* Canvas 2D flight model: CdA uses square metres at the game's geometric scale.
   Pressure drag, wetted skin friction and transonic wave drag are approximations.
   Payload fairings shield their contents; engine skirts and parachutes are separate. */
(function (root) {
  'use strict';
  const isEngine = d => !!(d && d.thrSL && !d.side);
  function interstageAt(parts,definitions,index){
    const d=definitions[parts[index]?.t],next=parts[index+1],nd=definitions[next?.t];
    if(!isEngine(d)||d.pod||!(next?.t==='dec'||nd?.sep))return null;
    const prev=definitions[parts[index-1]?.t];
    return {width:Math.max(d.w,nd.w,prev?.w||0),height:d.h,separator:index+1};
  }
  function installationCdA(parts, definitions, cosAngle = 1) {
    const axial = Math.min(1, Math.abs(cosAngle));
    const side = 1 - axial * axial;
    let exposed = 0, covered = 0, count = 0;
    for (let i=0;i<parts.length;i++) {
      const p=parts[i];
      const d = definitions[p.t];
      if (!isEngine(d)) continue;
      // A vacuum engine inside the attached interstage is not in the airflow.
      if(interstageAt(parts,definitions,i))continue;
      if(p.t==='sat'&&parts.slice(0,i).some(q=>/^fair/.test(q.t)))continue;
      count++;
      // Exposed plumbing/frame versus a tapered shell with an open nozzle exit.
      const frontal = Math.PI * d.w * d.w / 4;
      const lateral = d.w * d.h;
      const bare = 0.16 * frontal * axial + 0.22 * lateral * side;
      const skirt = 0.055 * frontal * axial + 0.09 * lateral * side;
      exposed += bare;
      covered += p.shroud === false ? bare : skirt;
    }
    return { exposed, installed: covered, count };
  }
  function dragForce(rho, speed, cdA) {
    return 0.5 * Math.max(0, rho) * speed * speed * Math.max(0, cdA);
  }
  const payloadTypes=new Set(['core','sat','atp','rcs','par','oms','sz','dock','tzc','tzp','tmod','solar','szsvc','szring']);
  function solarCovered(parts,definitions,index){
    for(let i=index-1;i>=0;i--){
      if(/^fair/.test(parts[i].t))return definitions[parts[index].t].w<=definitions[parts[i].t].w;
      if(!payloadTypes.has(parts[i].t))return false;
    }
    return false;
  }
  function shapeCdA(parts, definitions, directionCos = 1, speed = 0, altitude = 0) {
    // Replace the payload by the outside of the covering cylinder, not a second body.
    const usable=[];
    for(let i=0;i<parts.length;i++){
      const p=parts[i],d=definitions[p.t];if(!d||d.side)continue;
      if(/^fair/.test(p.t)){
        let height=d.h;
        while(i+1<parts.length&&payloadTypes.has(parts[i+1].t)&&definitions[parts[i+1].t].w<=d.w){height+=definitions[parts[++i].t].h;}
        usable.push({t:p.t,d:{...d,h:height}});
      }else if(interstageAt(parts,definitions,i)){
        const cover=interstageAt(parts,definitions,i),next=parts[i+1],sleeve=definitions[next.t];
        usable.push({t:next.t,d:{...sleeve,w:cover.width,h:d.h+sleeve.h}});i++;
      }else if(p.t!=='legF')usable.push({t:p.t,d:p.sleeveExt?{...d,h:d.h+p.sleeveExt}:d});
    }
    if(!usable.length)return {axial:0,lateral:0,shoulder:0,tip:'none'};
    const ordered=directionCos<0?usable.slice().reverse():usable;
    const tip=ordered[0].t,pointed=/^fair|^les$/.test(tip),capsule=['cap','sz','atp'].includes(tip);
    const maxWidth=Math.max(...usable.map(p=>p.d.w));
    let shoulder=0,lateral=0,wetted=0;
    for(let i=0;i<ordered.length;i++){
      const d=ordered[i].d;lateral+=d.w*d.h;wetted+=Math.PI*d.w*d.h;
      if(i){const prev=ordered[i-1].d,flare=Math.max(0,d.w*d.w-prev.w*prev.w);
        const tapered=!!d.fuel||!!d.sep||ordered[i].t==='dec';shoulder+=Math.PI/4*flare*(tapered?.035:.12);
      }
    }
    const frontal=Math.PI*maxWidth*maxWidth/4;
    const mach=Math.max(0,speed)/Math.max(295,340-Math.max(0,altitude)*.0041);
    const wave=1+.65*Math.exp(-Math.pow((mach-1.05)/.28,2))+.12*Math.max(0,Math.min(1,mach-1.4));
    const noseCd=pointed?.16:capsule?.32:.65;
    let panels=0;for(let i=0;i<parts.length;i++)if(definitions[parts[i].t]?.solar&&parts[i].solarDeployed&&!solarCovered(parts,definitions,i))panels+=5;
    const skin=.0025*wetted;
    return {axial:(frontal*noseCd+shoulder)*wave+skin+.015*panels,lateral:.9*(lateral+panels),
      shoulder,tip,frontal,wetted,mach,wave};
  }
  function falconRecovery(parts,altitude,vertical,speed){
    const first=parts.some(p=>p.t==='tkF9'),attached=parts.some(p=>p.t==='tkF92');
    const recovering=first&&!attached&&vertical<0;
    return {grid:recovering,legs:recovering&&parts.some(p=>p.t==='legF')&&altitude<300&&speed<120};
  }
  const api = { isEngine, interstageAt, installationCdA, dragForce, shapeCdA, falconRecovery,solarCovered };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.SFSAero = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
