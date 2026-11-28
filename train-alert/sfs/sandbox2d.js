/* Preserve the original controls and full original drawing resolution. */
(function(){
 'use strict';
 window.SFS_BUILD='2D-20261128.2';window.SFS2D={version:SFS_BUILD,renderer:'Canvas 2D'};
 // Reuse icon bitmaps rather than repainting the complete palette on every visit.
 const icon=partIcon,icons=new Map();partIcon=function(key){const cacheKey=key+'|'+DPR;let src=icons.get(cacheKey);if(!src){src=icon(key);icons.set(cacheKey,src);}const c=src.cloneNode();c.getContext('2d').drawImage(src,0,0);return c;};
 // A small Canvas astronaut preserves the requested green skin and suit label without WebGL.
 const menu=renderMenu;renderMenu=function(t){menu(t);ctx.save();const s=Math.min(W,Hpx)/520;ctx.translate(W<600?W*.86:W*.20,Hpx*.22+Math.sin(t/1100)*7);ctx.scale(s,s);ctx.rotate(-.12+Math.sin(t/1800)*.08);ctx.lineCap='round';ctx.strokeStyle='#dce7ed';ctx.lineWidth=12;
  for(const side of [-1,1]){ctx.beginPath();ctx.moveTo(side*12,15);ctx.lineTo(side*26,34);ctx.stroke();ctx.beginPath();ctx.moveTo(side*7,44);ctx.lineTo(side*11,70);ctx.stroke();}
  ctx.fillStyle='#dce7ed';ctx.fillRect(-15,8,30,40);ctx.fillStyle='#41536a';ctx.fillRect(-20,13,6,28);ctx.fillStyle='#203c4b';ctx.beginPath();ctx.ellipse(0,-10,21,23,0,0,7);ctx.fill();ctx.strokeStyle='#e3edf3';ctx.lineWidth=5;ctx.stroke();ctx.fillStyle='#78b85b';ctx.beginPath();ctx.ellipse(0,-8,14,16,0,0,7);ctx.fill();ctx.fillStyle='#152c25';for(const x of [-5,5]){ctx.beginPath();ctx.arc(x,-11,1.8,0,7);ctx.fill();}ctx.beginPath();ctx.moveTo(-4,-2);ctx.quadraticCurveTo(0,1,4,-2);ctx.strokeStyle='#315a35';ctx.lineWidth=1.5;ctx.stroke();ctx.fillStyle='#213c58';ctx.textAlign='center';ctx.font='bold 10px system-ui';ctx.fillText('航空',0,28);ctx.restore();};
 const version=document.createElement('span');version.textContent='2D · '+SFS_BUILD;version.style.cssText='font-size:10px;color:#8faab8';$('mfoot').appendChild(version);
})();
