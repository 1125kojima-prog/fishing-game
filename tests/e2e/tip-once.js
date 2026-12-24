// はじめの案内（スティックで移動して…）は初回だけ。再読み込みでは出さない
const { run } = require('./lib');
module.exports = () => run('案内は初回だけ', async (p, { ev, assert }) => {
  await p.waitForTimeout(500);
  assert((await ev(() => document.getElementById('message').textContent)).includes('スティックで移動'), '初回は案内が出る');
  await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game, null, { timeout: 15000 }); await p.waitForTimeout(500);
  assert(!(await ev(() => document.getElementById('message').textContent)).includes('スティックで移動'), '再読み込みでは出ない');
}, { width: 900, height: 500 });
