/* 静态检查:抽出 HTML 里的内联 <script>,用 Node 做语法解析(不执行) */
const fs = require('fs'), vm = require('vm'), path = require('path');
const file = process.argv[2] || path.join(__dirname, '..', 'sfs_手机版_空间站互导完成_1102.html');
const html = fs.readFileSync(file, 'utf8');
const re = /<script(?![^>]*src)[^>]*>([\s\S]*?)<\/script>/gi;
let m, i = 0, ok = true;
while ((m = re.exec(html))) {
  i++;
  try { new vm.Script(m[1], { filename: 'inline' + i }); console.log('script #' + i + ' (' + m[1].length + ' chars): OK'); }
  catch (e) {
    ok = false;
    const ln = (e.stack.match(/inline\d+:(\d+)/) || [])[1];
    console.log('script #' + i + ': SYNTAX ERROR -> ' + e.message + ' (line ' + ln + ')');
    if (ln) { const L = m[1].split('\n'); for (let k = Math.max(0, ln - 3); k < Math.min(L.length, +ln + 1); k++) console.log((k + 1) + ': ' + L[k]); }
  }
}
console.log(i === 0 ? 'NO INLINE SCRIPTS FOUND' : (ok ? '=== SYNTAX ALL OK ===' : '=== SYNTAX ERRORS ==='));
process.exit(ok ? 0 : 1);
