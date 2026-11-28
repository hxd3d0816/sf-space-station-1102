const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),out=path.join(root,'dist');
fs.mkdirSync(out,{recursive:true});
fs.copyFileSync(path.join(root,'SF空间站1102/SF空间站1102.html'),path.join(out,'index.html'));
fs.copyFileSync(path.join(root,'LICENSE'),path.join(out,'LICENSE'));
fs.writeFileSync(path.join(out,'.nojekyll'),'');
console.log('Static website: '+out);
