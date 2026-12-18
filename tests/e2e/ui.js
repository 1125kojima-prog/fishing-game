// 画面まわり: バッグ・図鑑・ショップ（バイクは置いていない）・地図とワープ・掲示板の大会登録・餌の切り替え・売却・クローゼット
const { run } = require('./lib');
module.exports = () => run('バッグ・図鑑・ショップ・地図・掲示板・売却・クローゼット', async (p, { ev, vis, click, assert }) => {
  await ev(() => { const s = window.__game.state(); s.coins = 5000; s.cooler = [{ id: 'aji', size: 20, coins: 30 }, { id: 'aji', size: 22, coins: 35 }]; });
  await click('btn-menu'); await click('tile-bag'); assert(await vis('bag-overlay'), 'メニューからバッグが開く');
  assert.strictEqual(await ev(() => document.querySelectorAll('#bag-tabs button').length), 6, 'バッグのタブ');
  await ev(() => document.querySelectorAll('#bag-tabs button')[5].click()); assert((await ev(() => document.getElementById('bag-body').textContent)).includes('× 2'), 'クーラーの魚');
  await click('btn-bag-close');
  // 図鑑の表紙。全国図鑑とエリアごとの図鑑に、埋めた割合
  await ev(() => { const s = window.__game.state(); GameData.FISH.filter(f => f.locs.includes('sand')).slice(0, 3).forEach(f => { s.book[f.id] = { count: 1, maxSize: f.size[0] }; }); });
  await click('tile-book'); assert(await vis('menu'), 'メニューから図鑑が開く');
  const cover = await ev(() => [...document.querySelectorAll('.bc-book:not(.bc-nushi)')].map(b => ({ loc: b.dataset.loc, pct: b.querySelector('.bc-pct').textContent })));
  const want = await ev(() => { const s = window.__game.state(), pct = id => { const fs = GameData.FISH.filter(f => id === 'all' || f.locs.includes(id)); return Math.floor(fs.filter(f => s.book[f.id]).length / fs.length * 100) + '%'; };
    return ['all', ...GameData.LOCATIONS.map(l => l.id)].map(id => ({ loc: id, pct: pct(id) })); });
  assert.deepStrictEqual(cover, want, '表紙に全国とエリアごとの割合');
  assert(cover.find(c => c.loc === 'sand').pct !== '0%', '砂浜の図鑑が埋まっている割合');
  await ev(() => document.querySelector('.bc-all').click());
  assert.strictEqual(await ev(() => document.querySelectorAll('.book-card').length), await ev(() => GameData.FISH.length), '全国図鑑のカード');
  await click('btn-book-cover'); await ev(() => document.querySelector('.bc-book[data-loc="sand"]').click());
  assert.strictEqual(await ev(() => document.querySelectorAll('.book-card').length), await ev(() => GameData.FISH.filter(f => f.locs.includes('sand')).length), '砂浜の図鑑のカード');
  await ev(() => document.querySelector('.book-card').click()); assert(await ev(() => !!document.querySelector('.bk-info')), '図鑑のくわしい情報');
  await click('btn-menu-close');
  await ev(() => window.__game.app.openMenu('shop', true));
  assert(await ev(() => document.querySelectorAll('#shop-list .card').length > 10), 'ショップの品');
  assert(!(await ev(() => document.getElementById('shop-list').textContent.includes('バイク'))), '釣具屋にバイクはない');
  await click('btn-menu-close');
  await ev(() => window.__game.app.toggleMap()); assert(await vis('map-overlay'), '地図');
  await ev(() => { const bs = [...document.querySelectorAll('#wp-list button')].filter(b => b.className !== 'locked'); bs[bs.length - 1].click(); bs[bs.length - 1].click(); });
  assert(!(await vis('map-overlay')), 'ワープすると地図が閉じる');
  await ev(() => { window.__game.state().ad = { type: 'tourney', kind: 'size', area: 'rocks' }; window.__game.app.renderBulletin(); document.getElementById('bulletin-overlay').hidden = false; });
  await click('btn-bulletin-go'); assert(await ev(() => !!window.__game.state().entry), '大会に参加登録');
  await click('btn-bulletin-close');
  const before = await ev(() => window.__game.state().bait); await click('btn-kind'); assert.notStrictEqual(await ev(() => window.__game.state().bait), before, '餌⇄ルアー');
  const c0 = await ev(() => window.__game.state().coins);
  await ev(() => window.__game.app.openSale(null)); assert(await vis('sell-overlay'), '売却画面');
  for (let i = 0; i < 12 && await vis('sell-overlay'); i++) { await click('btn-sell-next'); await p.waitForTimeout(600); }   // 閉じるまで（遅い環境でもカードが動き終わるのを待つ）
  assert(!(await vis('sell-overlay')), '売却画面を閉じた'); assert(await ev(() => window.__game.state().coins) > c0, '売ってコインが増えた');
  await ev(() => { window.__game.switchArea('room', 0, 0); const c = GameWorld.areas.room.spots.find(s => s.act === 'closet'); const g = window.__game.game; g.x = c.x; g.y = c.y; });
  await p.waitForFunction(() => !document.getElementById('btn-interact').hidden, null, { timeout: 15000 }); await click('btn-interact');
  assert.strictEqual(await ev(() => document.querySelector('#bag-tabs button.active').textContent), '服', 'クローゼットで服のタブ');
  assert.strictEqual(await ev(() => window.__game.state().gender), 'm', 'はじめは男');
  await ev(() => [...document.querySelectorAll('#bag-body .bag-item')].find(b => b.textContent.startsWith('女')).click());
  assert.strictEqual(await ev(() => window.__game.state().gender), 'f', 'クローゼットで女に変えられる');
  assert(await ev(() => document.querySelector('#bag-body .bag-item.equipped').textContent.startsWith('女')), '選んだ性別に印');
});
