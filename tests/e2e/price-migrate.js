// 値段を20倍にする前の古いセーブは、所持金とクーラーの魚の値段も20倍にして引き継ぐ
const { run } = require('./lib');
module.exports = () => run('古いセーブのお金の桁', async (p, { ev, assert }) => {
  // 古いセーブを書き、ページを離れるときの自動保存で上書きされないように保存を止めてから再読み込み
  await ev(() => { const k = 'fishing-collection-v3', s = JSON.parse(JSON.stringify(window.__game.state())); delete s.priceScale; s.coins = 500; s.cooler = [{ id: 'aji', size: 20, coins: 30 }, { id: 'gogi', size: 20, coins: 10 }]; s.book = { gogi: { count: 1, maxSize: 20 } }; s.today.newFish = ['gogi'];
    localStorage.setItem(k, JSON.stringify(s)); Storage.prototype.setItem = () => {}; });
  await p.reload(); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 });
  const s = await ev(() => { const s = window.__game.state(); return { coins: s.coins, cool: s.cooler[0] && s.cooler[0].coins, scale: s.priceScale, left: JSON.stringify([s.cooler, s.book, s.today]).includes('gogi') }; });
  assert(s.coins === 10200 && s.cool === 600 && s.scale === 20 && !s.left, '所持金とクーラーが20倍・消した魚はコインに: ' + JSON.stringify(s));
}, { width: 1100, height: 700 });
