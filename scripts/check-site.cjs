const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),bundle=fs.readFileSync(path.join(root,'SF空间站1102/SF空间站1102.html'));
assert.ok(bundle.equals(fs.readFileSync(path.join(root,'dist/index.html'))));
assert.ok(!/<script[^>]+src=/.test(bundle.toString()));
assert.match(fs.readFileSync(path.join(root,'LICENSE'),'utf8'),/MIT License/);
console.log('Site matches complete offline bundle; MIT license included.');
