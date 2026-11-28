const {test}=require('node:test'),assert=require('node:assert/strict'),surface=require('../train-alert/sfs/surface2d.js');
test('named recovery sites match their terrain and are level with the collision surface',()=>{
 for(const site of surface.sites){const actual=surface.at('earth',site.angle);assert.equal(actual.id,site.type);assert.ok(actual.height<1e-8);}
 assert.equal(surface.at('earth',0).height,0);
});
test('terrain wraps deterministically and elevations are finite and bounded',()=>{
 for(let i=0;i<1000;i++){const angle=i/1000*2*Math.PI,t=surface.at('earth',angle);assert.ok(t.height>=0&&t.height<=180);assert.equal(surface.at('earth',angle+Math.PI*4).id,t.id);assert.equal(surface.at('earth',angle).height,t.height);}
});
test('water stays at sea level and airless bodies keep the existing datum',()=>{
 assert.equal(surface.at('earth',2).water,true);assert.equal(surface.at('earth',2).height,0);assert.equal(surface.at('moon',1).height,0);
});
