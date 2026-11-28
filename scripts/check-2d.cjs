const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),source=path.join(root,'train-alert/sfs');
for(const file of ['serve.js','scripts/package-mobile.cjs','SF空间站1102/手机联机.cjs','train-alert/sfs/serve-1102.cjs','train-alert/sfs/start-1102.cjs','train-alert/sfs/aerodynamics.js','train-alert/sfs/parachute.js','train-alert/sfs/flight-assist.js','train-alert/sfs/sandbox2d.js']){new vm.Script(fs.readFileSync(path.join(root,file),'utf8'),{filename:file});console.log('Syntax OK: '+file);}
for(const file of ['sfs_手机版_空间站互导完成_1102.html','_selftest/test.html','_selftest/missions.html']){const html=fs.readFileSync(path.join(source,file),'utf8');for(const script of html.matchAll(/<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(script[1],{filename:file});console.log('Inline OK: '+file);}
const html=fs.readFileSync(path.join(source,'sfs_手机版_空间站互导完成_1102.html'),'utf8');
const scripts=[...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m=>m[1]);assert.deepEqual(scripts,['physics-mode.js','aerodynamics.js','parachute.js','surface2d.js','save-slots.js','flight-assist.js','sandbox2d.js']);
for(const file of scripts){assert.ok(fs.existsSync(path.join(source,file)));new vm.Script(fs.readFileSync(path.join(source,file),'utf8'),{filename:file});}
const mobile=fs.readFileSync(path.join(root,'SF空间站1102/SF空间站1102.html'),'utf8');for(const m of mobile.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi))new vm.Script(m[1]);assert.ok(!/THREE|WebGLRenderer|<script[^>]+src=/.test(mobile));
console.log('2D source and standalone package OK; no Three.js or WebGL dependency.');
