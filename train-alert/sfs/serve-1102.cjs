// Local static preview. The canonical URL stays identical when started from SFS.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const ENTRY = 'sfs_手机版_空间站互导完成_1102.html';
const PREFIX = '/train-alert/sfs/';
const ENTRY_PATH = PREFIX + ENTRY;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.cjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.json': 'application/json; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };
function detectProjectRoot() {
  const candidate = path.resolve(__dirname, '../..');
  try {
    if (['sf-space-station-1102','cch-yjq-sfs-2d'].includes(JSON.parse(fs.readFileSync(path.join(candidate, 'package.json'), 'utf8')).name)) return candidate;
  } catch (_) {}
  return null;
}
function createServer({ projectRoot = detectProjectRoot() } = {}) {
  return http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch (_) { res.writeHead(400);return res.end('Bad URL'); }
    if (pathname === '/' && !projectRoot) {
      res.writeHead(302, { Location: encodeURI(ENTRY_PATH) });return res.end();
    }
    const root = projectRoot || __dirname;
    if (projectRoot && pathname === '/') pathname = '/index.html';
    if (!projectRoot && pathname.startsWith(PREFIX)) pathname = pathname.slice(PREFIX.length - 1);
    const file = path.resolve(root, '.' + pathname);
    if (!file.startsWith(root + path.sep)) { res.writeHead(403);return res.end('Forbidden'); }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404);return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
      res.end(data);
    });
  });
}
function start({ port = Number(process.env.SFS_PORT || 8124), projectRoot = detectProjectRoot() } = {}) {
  const server = createServer({ projectRoot });
  server.on('error', error => {
    console.error('SFS 服务未启动：' + error.message);
    process.exitCode = 1;
  });
  server.listen(port, '127.0.0.1', () => {
    console.log('1102 SFS 沙盒 2D：http://127.0.0.1:' + port + encodeURI(ENTRY_PATH));
    console.log('保留此窗口运行游戏；按 Ctrl+C 停止服务。');
  });
  return server;
}
module.exports = { ENTRY, PREFIX, ENTRY_PATH, createServer, start };
if (require.main === module) start();
