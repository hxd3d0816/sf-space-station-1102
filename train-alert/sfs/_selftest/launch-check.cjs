// Focused checks for the SFS-folder launch path; does not run the flight suite.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const net = require('node:net');
const { execFileSync } = require('node:child_process');
const { createServer, ENTRY_PATH } = require('../serve-1102.cjs');
const { launch } = require('../start-1102.cjs');
const sfs = path.resolve(__dirname, '..');
const log = [];
async function checkAssets(port) {
  const base = 'http://127.0.0.1:' + port;
  const main = await fetch(base + encodeURI(ENTRY_PATH));assert.equal(main.status, 200);
  const html = await main.text();assert.ok(html.includes('SFS 沙盒 2D'));assert.ok(!html.includes('vendor/three.min.js'));
  const scripts = [...html.matchAll(/<script[^>]+src="([^"]+)"/g)].map(m => m[1]);
  assert.equal(scripts.length, 7);
  for (const script of scripts) {
    const response = await fetch(base + '/train-alert/sfs/' + script);assert.equal(response.status, 200);
    assert.deepEqual(Buffer.from(await response.arrayBuffer()), fs.readFileSync(path.join(sfs, script)));
  }
  const root = await fetch(base + '/');assert.equal(root.status, 200);
  log.push('PASS canonical 1102 URL, seven exact Canvas 2D script responses, root entry: ' + port);
}
async function run() {
  const batch = execFileSync('cmd.exe', ['/d', '/c', '启动1102游戏.bat', '--no-open'], { cwd: sfs, encoding: 'utf8', timeout: 10000 });
  assert.ok(batch.includes('http://127.0.0.1:8124/train-alert/sfs/'));
  log.push('PASS actual SFS-folder batch launch reuses canonical 8124 game URL (--no-open for verification)');
  const probe = net.createServer();await new Promise(resolve => probe.listen(0, '127.0.0.1', resolve));
  const port = probe.address().port;await new Promise(resolve => probe.close(resolve));
  const fresh = await launch(['--port', String(port), '--no-open']);
  try {
    await checkAssets(port);
    assert.equal(await launch(['--port', String(port), '--no-open']), undefined);
    log.push('PASS fresh server launch and repeat-launch reuse');
  } finally { await new Promise(resolve => fresh.close(resolve)); }
  const standalone = createServer({ projectRoot: null });
  await new Promise(resolve => standalone.listen(0, '127.0.0.1', resolve));
  try { await checkAssets(standalone.address().port);log.push('PASS SFS-only file serving without project root'); }
  finally { await new Promise(resolve => standalone.close(resolve)); }
  const output = path.join(sfs, '交付验证');fs.mkdirSync(output, { recursive: true });
  fs.writeFileSync(path.join(output, '启动检查.txt'), log.join('\n') + '\n');
  console.log(log.join('\n'));
}
run().catch(error => { console.error(error);process.exitCode = 1; });
