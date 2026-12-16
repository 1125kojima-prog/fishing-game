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
  await p.click('#btn-vend-close');
  // 北の湖のカヤック: 買うまでは乗れない。桟橋の売主から10万コインで買うと、いつでも乗れる
  await ev(() => { const sp = GameWorld.areas.biglake.spots.find(s => s.act === 'kayakseller'); window.__game.switchArea('biglake', sp.x, sp.y); });
  await p.waitForFunction(() => { const b = document.getElementById('btn-interact'); return !b.hidden && b.textContent.includes('カヤック'); }, null, { timeout: 8000 });
  const toKayak = () => ev(() => { const g = window.__game.game, k = g.boats.find(b => b.kayak); g.x = k.x - GameWorld.T; g.y = k.y; });   // カヤックのすぐ横（桟橋の上）
  await toKayak(); assert(!(await ev(() => window.__game.app.nearestBoat())), '買う前は乗れない');
  await ev(() => { const sp = GameWorld.areas.biglake.spots.find(s => s.act === 'kayakseller'), g = window.__game.game; g.x = sp.x; g.y = sp.y; window.__game.state().coins = 100000; });
  await p.waitForFunction(() => !document.getElementById('btn-interact').hidden, null, { timeout: 8000 }); await p.click('#btn-interact');
  assert((await ev(() => document.getElementById('vend-body').textContent)).includes('100,000'), 'カヤックの値段が出る');
  await p.click('#btn-boat-buy');
  await p.waitForFunction(() => window.__game.state().ownedKayak === true && window.__game.state().coins === 0, null, { timeout: 5000 });
  await p.click('#btn-vend-close'); await toKayak();
  await p.waitForFunction(() => !document.getElementById('btn-board').hidden, null, { timeout: 5000 }); await p.click('#btn-board');
  assert(await ev(() => !!(window.__game.game.boat && window.__game.game.boat.kayak)), '買ったらカヤックに乗れる');
}, { width: 1100, height: 700 });
