// 渓流の掲示板から大型ボートに乗っても、戻る・夜のホテルは乗った場所（渓流）。砂浜に飛ばされない
const { run } = require('./lib');
module.exports = () => run('大型ボートの帰り先', async (p, { ev, assert }) => {
  await ev(() => { const g = window.__game, s = g.state(); s.coins = 1e9; s.ad = { type: 'bigboat' }; g.switchArea('stream', GameWorld.areas.stream.home.x, GameWorld.areas.stream.home.y); document.getElementById('btn-bulletin').onclick(); });
  await p.waitForFunction(() => !document.getElementById('btn-bulletin-go').hidden, null, { timeout: 5000 });
  await p.click('#btn-bulletin-go');
  assert(await ev(() => window.__game.game.big && window.__game.game.area.id === 'sand'), '大型ボートは砂浜の沖に出る');
  assert((await ev(() => window.__game.app.baseAreaId())) === 'stream', '拠点は乗った場所（渓流）');
  await p.waitForFunction(() => !document.getElementById('btn-board').hidden, null, { timeout: 5000 }); await p.click('#btn-board');
  assert((await ev(() => window.__game.game.area.id)) === 'stream', 'もどるで渓流へ帰る');
}, { width: 1100, height: 700 });
