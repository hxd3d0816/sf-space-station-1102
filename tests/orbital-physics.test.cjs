const fs=require('node:fs'),vm=require('node:vm'),{test}=require('node:test'),assert=require('node:assert/strict');
const source=fs.readFileSync(require('node:path').join(__dirname,'../train-alert/sfs/sfs_手机版_空间站互导完成_1102.html'),'utf8');
const code=source.slice(source.indexOf('function advanceRelativeOrbit('),source.indexOf('/* ---------- 物理 ---------- */'));
const sandbox={Math};vm.runInNewContext(code,sandbox);const step=sandbox.advanceRelativeOrbit,mu=3.528e10;
const inv=s=>{const r=Math.hypot(s.x,s.y),energy=(s.vx*s.vx+s.vy*s.vy)/2-mu/r,h=s.x*s.vy-s.y*s.vx;return{energy,h,e:Math.sqrt(Math.max(0,1+2*energy*h*h/(mu*mu)))}};
test('circular orbit returns to its starting state with constant radius after a full period',()=>{
 const r=260000,v=Math.sqrt(mu/r),period=2*Math.PI*Math.sqrt(r*r*r/mu),dt=period/50000;let s={x:r,y:0,vx:0,vy:v};
 for(let i=0;i<50000;i++)s=step(mu,s.x,s.y,s.vx,s.vy,0,0,dt);
 assert.ok(Math.hypot(s.x-r,s.y)<.02);assert.ok(Math.abs(Math.hypot(s.x,s.y)-r)<.001);
});
test('elliptical ballistic coast conserves energy angular momentum and eccentricity across steps',()=>{
 const radius=260000,v=Math.sqrt(mu/radius),s0={x:0,y:radius,vx:v*.82,vy:v*.22},before=inv(s0);
 for(const dt of [.02,.1,.5]){let s={...s0};for(let t=0;t<1800-1e-8;t+=dt)s=step(mu,s.x,s.y,s.vx,s.vy,0,0,dt);const after=inv(s);assert.ok(Math.abs((after.energy-before.energy)/before.energy)<1e-5);assert.ok(Math.abs((after.h-before.h)/before.h)<1e-10);assert.ok(Math.abs(after.e-before.e)<1e-5);}
});
test('rising unpowered craft trades kinetic energy for altitude rather than gaining orbital energy',()=>{
 let s={x:0,y:200000,vx:150,vy:200};const initial={...s},a=inv(s);for(let i=0;i<3000;i++)s=step(mu,s.x,s.y,s.vx,s.vy,0,0,.02);const b=inv(s);
 assert.ok(Math.hypot(s.x,s.y)>Math.hypot(initial.x,initial.y));assert.ok(Math.hypot(s.vx,s.vy)<Math.hypot(initial.vx,initial.vy));assert.ok(Math.abs((b.energy-a.energy)/a.energy)<1e-8);
});
test('zero lateral speed falls radially; a commanded tangential force changes angular momentum',()=>{
 let radial={x:0,y:200000,vx:0,vy:0},powered={...radial};for(let i=0;i<1000;i++){radial=step(mu,radial.x,radial.y,radial.vx,radial.vy,0,0,.02);powered=step(mu,powered.x,powered.y,powered.vx,powered.vy,2,0,.02);}
 assert.equal(radial.x,0);assert.ok(radial.y<200000);assert.ok(inv(radial).h===0);assert.ok(Math.abs(inv(powered).h)>1000);
});
