const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.resolve(__dirname, '..');
const source = path.join(root, 'train-alert/sfs');
const destination = path.join(root, 'SF空间站1102');
const entry = 'SF空间站1102.html';
let html = fs.readFileSync(path.join(source, 'sfs_手机版_空间站互导完成_1102.html'), 'utf8');
const embedded = [];
html = html.replace(/<script\s+src="([^"]+)"\s*><\/script>/g, (_, file) => {
  const code = fs.readFileSync(path.join(source, file), 'utf8');
  new vm.Script(code, { filename: file });
  embedded.push(file);
  return '<script>\n' + code.replace(/<\/script/gi, '<\\/script') + '\n</script>';
});
if (embedded.length !== 7 || /<script[^>]+src=|https?:\/\/[^\s"']+\.(js|css)/i.test(html) || /THREE\.WebGLRenderer|src="[^\"]*3d/i.test(html)) {
  throw new Error('Expected seven embedded Canvas 2D scripts, without WebGL');
}
for (const script of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
  new vm.Script(script[1], { filename: entry });
}
fs.mkdirSync(destination, { recursive: true });
fs.writeFileSync(path.join(destination, entry), html);
fs.writeFileSync(path.join(destination,'VERSION.txt'),'SFS 1102 Canvas 2D build 2D-20261128.2\nSHA-256 '+require('node:crypto').createHash('sha256').update(html).digest('hex')+'\n');
console.log('已生成 ' + path.join(destination, entry));
console.log('纯 Canvas 2D；气动、辅助与触屏程序已内嵌，无需外网资源或 WebGL。');
