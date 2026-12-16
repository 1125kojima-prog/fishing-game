// 港の堤防の端にいる船の売主: 話しかけると買える（1000万コイン）
const { run } = require('./lib');
module.exports = () => run('船の売主', async (p, { ev, assert }) => {
  await ev(() => { const sp = GameWorld.areas.harbor.spots.find(s => s.act === 'boatseller'); window.__game.switchArea('harbor', sp.x, sp.y); });
  await p.waitForFunction(() => { const b = document.getElementById('btn-interact'); return !b.hidden && b.textContent.includes('売主'); }, null, { timeout: 8000 });
  await p.click('#btn-interact');
  await p.waitForSelector('#btn-boat-buy', { timeout: 5000 });
  assert(await ev(() => document.getElementById('btn-boat-buy').disabled), 'お金が足りないと買えない');
  assert((await ev(() => document.getElementById('vend-body').textContent)).includes('10,000,000'), '値段が出る');
  await ev(() => { window.__game.state().coins = 10000000; }); await p.click('#btn-vend-close'); await p.click('#btn-interact');
  await p.waitForFunction(() => !document.getElementById('btn-boat-buy').disabled, null, { timeout: 5000 });
  await p.click('#btn-boat-buy');
  await p.waitForFunction(() => window.__game.state().ownedBoat === true && window.__game.state().coins === 0, null, { timeout: 5000 });
}, { width: 1100, height: 700 });
