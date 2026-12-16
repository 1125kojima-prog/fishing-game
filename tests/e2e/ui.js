// 画面まわり: バッグ・図鑑・ショップ（バイクは置いていない）・地図とワープ・掲示板の大会登録・餌の切り替え・売却・クローゼット
const { run } = require('./lib');
module.exports = () => run('バッグ・図鑑・ショップ・地図・掲示板・売却・クローゼット', async (p, { ev, vis, click, assert }) => {
  await ev(() => { const s = window.__game.state(); s.coins = 5000; s.cooler = [{ id: 'aji', size: 20, coins: 30 }, { id: 'aji', size: 22, coins: 35 }]; });
  await click('btn-bag'); assert(await vis('bag-overlay'), 'バッグが開く');
  assert.strictEqual(await ev(() => document.querySelectorAll('#bag-tabs button').length), 6, 'バッグのタブ');
  await ev(() => document.querySelectorAll('#bag-tabs button')[5].click()); assert((await ev(() => document.getElementById('bag-body').textContent)).includes('× 2'), 'クーラーの魚');
  await click('btn-bag-close');
  await ev(() => window.__game.app.openMenu('book')); assert.strictEqual(await ev(() => document.querySelectorAll('.book-card').length), await ev(() => GameData.FISH.length), '図鑑のカード');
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
});
