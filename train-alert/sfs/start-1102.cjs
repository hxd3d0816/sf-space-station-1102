// The double-click launcher reuses the same host, port and document path as before.
const http = require('node:http');
const { execFile } = require('node:child_process');
const { ENTRY_PATH, createServer } = require('./serve-1102.cjs');
function probe(url) {
  return new Promise(resolve => {
    const req = http.get(url, res => {
      let body = '';
      res.setEncoding('utf8');res.on('data', chunk => body += chunk);
      res.on('end', () => resolve(res.statusCode === 200 && body.includes('src="sandbox2d.js"') && !body.includes('src="renderer3d.js"')));
      res.on('error', () => resolve(false));
    });
    req.setTimeout(2000, () => req.destroy());req.on('error', () => resolve(false));
  });
}
function openBrowser(url) {
  const command = process.platform === 'win32' ? 'rundll32.exe' : process.platform === 'darwin' ? 'open' : 'xdg-open';
  const args = process.platform === 'win32' ? ['url.dll,FileProtocolHandler', url] : [url];
  execFile(command, args, { windowsHide: true }, error => {
    if (error) console.log('请在浏览器中打开上面的游戏地址。');
  });
}
async function launch(args = process.argv.slice(2)) {
  const portIndex = args.indexOf('--port');
  const port = Number(portIndex >= 0 ? args[portIndex + 1] : process.env.SFS_PORT || 8124);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Invalid port');
  const noOpen = args.includes('--no-open');
  const url = 'http://127.0.0.1:' + port + encodeURI(ENTRY_PATH);
  if (await probe(url)) {
    console.log('1102 SFS 沙盒 2D 已在运行，沿用原存档地址：\n' + url);
    if (!noOpen) openBrowser(url);
    return;
  }
  const server = createServer();
  await new Promise((resolve, reject) => {
    server.once('error', reject);server.listen(port, '127.0.0.1', resolve);
  });
  console.log('1102 SFS 沙盒 2D 已启动：\n' + url);
  console.log('保留此窗口；按 Ctrl+C 停止服务。');
  if (!noOpen) openBrowser(url);
  return server;
}
module.exports = { launch, probe };
if (require.main === module) launch().catch(error => {
  console.error(error.code === 'EADDRINUSE' ? '端口被其他程序占用，请先关闭占用程序后重试；游戏地址不会自动改变。' : '启动失败：' + error.message);
  process.exitCode = 1;
});
