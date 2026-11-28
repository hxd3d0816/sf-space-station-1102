const { test } = require('node:test');
const assert = require('node:assert/strict');
const { installationCdA, dragForce } = require('../train-alert/sfs/aerodynamics.js');
const defs = { tank: { w: 2.6, h: 5.6 }, engine: { w: 2.2, h: 2.2, thrSL: 80000 }, fair: { w: 2.3, h: 6 }, booster: { w: 1.2, h: 4.6, thrSL: 45000, side: true } };
const {shapeCdA,falconRecovery}=require('../train-alert/sfs/aerodynamics.js');
test('deployed solar wings add atmospheric side drag and fairings shield their panels',()=>{
  const d={fair:{w:2.3,h:6},solar:{w:1.6,h:.25,solar:true}},closed=[{t:'solar',solarDeployed:false}],open=[{t:'solar',solarDeployed:true}];
  assert.ok(shapeCdA(open,d).lateral>shapeCdA(closed,d).lateral);
  assert.equal(shapeCdA([{t:'fair'},...open],d).lateral,shapeCdA([{t:'fair'},...closed],d).lateral);
});
test('axial area scales with diameter squared and a wider rocket needs more drag force',()=>{
  const d={narrow:{w:2,h:4},wide:{w:4,h:8}};
  const a=shapeCdA([{t:'narrow'}],d),b=shapeCdA([{t:'wide'}],d);
  assert.equal(b.frontal,4*a.frontal);assert.equal(b.axial,4*a.axial);
});
test('fairing shields the payload and attached interstage shields the vacuum nozzle',()=>{
  const d={fairF:{w:2.2,h:3.4},sat:{w:1.5,h:2.1,thrSL:500,pod:true},mvac:{w:1.3,h:1.25,thrSL:20000},isF9:{w:1.55,h:.9,sep:true}};
  const covered=[{t:'fairF'},{t:'sat'},{t:'mvac'},{t:'isF9'}];
  assert.equal(installationCdA(covered,d).count,0);
  assert.equal(installationCdA([{t:'mvac'}],d).count,1);
  assert.ok(shapeCdA(covered,d).lateral>0);
  const d2={...d,sat:{...d.sat,w:.5}};
  assert.equal(shapeCdA(covered,d).axial,shapeCdA(covered,d2).axial);
});
test('transonic wave drag rises near Mach one and remains finite in supersonic flight',()=>{
  const p=[{t:'fair'}],low=shapeCdA(p,defs,1,60),transonic=shapeCdA(p,defs,1,357),fast=shapeCdA(p,defs,1,1600);
  assert.ok(transonic.axial>low.axial*1.3);assert.ok(transonic.axial>fast.axial);assert.ok(Number.isFinite(fast.axial));
});
test('Falcon legs and grid fins stay folded on ascent and deploy only for first stage recovery',()=>{
  const first=[{t:'tkF9'},{t:'legF'}];
  assert.deepEqual(falconRecovery(first,100,20,20),{grid:false,legs:false});
  assert.deepEqual(falconRecovery([...first,{t:'tkF92'}],100,-20,20),{grid:false,legs:false});
  assert.deepEqual(falconRecovery(first,1000,-80,80),{grid:true,legs:false});
  assert.deepEqual(falconRecovery(first,200,-80,80),{grid:true,legs:true});
});
test('streamlined tips and tapered shoulders reduce axial drag',()=>{
  const d={...defs,cap:{w:2.3,h:2},core:{w:2.3,h:2},wide:{w:5,h:4,fuel:100},flat:{w:5,h:4}};
  assert.ok(shapeCdA([{t:'cap'},{t:'tank'}],d).axial<shapeCdA([{t:'core'},{t:'tank'}],d).axial);
  assert.ok(shapeCdA([{t:'cap'},{t:'wide'}],d).shoulder<shapeCdA([{t:'cap'},{t:'flat'}],d).shoulder);
  assert.ok(shapeCdA([{t:'cap'},{t:'tank'}],d).lateral>shapeCdA([{t:'cap'},{t:'tank'}],d).axial);
  assert.equal(shapeCdA([{t:'cap'},{t:'tank'},{t:'engine'}],d,-1).tip,'engine');
});
test('side area sums actual widths and changes after staging',()=>{
  const d={a:{w:1,h:10},b:{w:5,h:2}};
  assert.equal(shapeCdA([{t:'a'},{t:'b'}],d).lateral,18);
  assert.equal(shapeCdA([{t:'a'}],d).lateral,9);
});
test('an engine skirt reduces installation drag at equal density, speed and attitude', () => {
  for (const cos of [1, 0.7, 0, -1]) {
    const bare = installationCdA([{ t: 'engine', shroud: false }], defs, cos);
    const shell = installationCdA([{ t: 'engine' }], defs, cos);
    assert.ok(dragForce(1.225, 120, shell.installed) < dragForce(1.225, 120, bare.installed));
    assert.equal(bare.installed, bare.exposed);
    assert.equal(shell.count, 1);
  }
});
test('payload fairings cannot substitute for an engine skirt; staging removes its contribution', () => {
  const bare = [{ t: 'tank' }, { t: 'engine', shroud: false }];
  assert.deepEqual(installationCdA(bare, defs), installationCdA([{ t: 'fair' }, ...bare], defs));
  assert.equal(installationCdA([{ t: 'tank' }, { t: 'fair' }, { t: 'booster' }], defs).installed, 0);
});
test('mixed engine installations retain the exposed engine contribution and zero atmosphere has zero drag', () => {
  const one = installationCdA([{ t: 'engine' }], defs).installed;
  const bare = installationCdA([{ t: 'engine', shroud: false }], defs).installed;
  assert.equal(installationCdA([{ t: 'engine' }, { t: 'engine', shroud: false }], defs).installed, one + bare);
  assert.equal(dragForce(0, 500, bare), 0);
  assert.equal(dragForce(1.225, 0, bare), 0);
  assert.equal(dragForce(1.225, 240, one), 4 * dragForce(1.225, 120, one));
});
