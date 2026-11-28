const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const ENTRY = 'SF空间站1102.html';

function phoneAddresses(port) {
  const addresses = new Set();
  for (const entries of Object.values(os.networkInterfaces())) {
    for (const address of entries || []) {
      if ((address.family === 'IPv4' || address.family === 4) && !address.internal && !address.address.startsWith('169.254.')) {
        addresses.add('http://' + address.address + ':' + port + '/');
      }
    }
  }
  return [...addresses];
}

function createServer() {
  return http.createServer((req, res) => {
    let pathname;
    try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
    catch (_) { res.writeHead(400); res.end('Bad URL'); return; }
    if (pathname === '/favicon.ico') { res.writeHead(204); res.end(); return; }
    if (pathname !== '/' && pathname !== '/' + ENTRY) {
      res.writeHead(404); res.end('Not found'); return;
    }
    fs.readFile(path.join(__dirname, ENTRY), (error, content) => {
      if (error) { res.writeHead(500); res.end('Game file missing'); return; }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' });
      res.end(content);
    });
  });
}

function start(port = Number(process.env.SFS_MOBILE_PORT || 8125)) {
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('端口必须在 1–65535 之间');
  const server = createServer();
  server.on('error', error => {
    console.error(error.code === 'EADDRINUSE' ? port + ' 端口已被占用。如果已打开手机联机窗口，请使用该窗口的地址。' : '启动失败：' + error.message);
    process.exitCode = 1;
  });
  server.listen(port, '0.0.0.0', () => {
    const actualPort = server.address().port;
    console.log('\nSF空间站1102 · SFS 2D 手机沙盒\n');
    console.log('电脑预览：http://127.0.0.1:' + actualPort + '/');
    console.log('\n手机和电脑连接同一个 Wi-Fi，在手机浏览器打开：');
    const addresses = phoneAddresses(actualPort);
    for (const address of addresses) console.log('  ' + address);
    if (!addresses.length) console.log('  未发现局域网 IPv4 地址，请连接 Wi-Fi 后重新启动。');
    console.log('\n多条地址时，使用电脑 Wi-Fi 网卡对应的地址。');
    console.log('若 Windows 提示防火墙权限，请允许 Node.js 访问专用网络。');
    console.log('建议横屏操作；此窗口需保持运行，按 Ctrl+C 停止。\n');
  });
  return server;
}

module.exports = { createServer, phoneAddresses, start };
if (require.main === module) start();
