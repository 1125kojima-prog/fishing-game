// メニュー（タイル・記録・サウンド）／売却の早送り・一気に売る／駐輪場の自販機でバイクを買い、駐輪場の区画に止める
const { run } = require('./lib');
module.exports = () => run('メニュー・売却の早送り・自販機と駐輪場', async (p, { ev, vis, click, assert }) => {
  await click('btn-menu'); assert(await ev(() => document.getElementById('menu-panel').classList.contains('mode-hub')), 'メニューはタイルの画面');
  assert.strictEqual(await ev(() => document.querySelectorAll('#menu-grid .tile').length), 8, 'タイル8つ');
  await click('tile-records'); assert(await vis('tab-records'), '釣り記録'); await click('btn-menu-back');
  for (const [width, height] of [[360, 740], [844, 390], [1100, 700]]) { await p.setViewportSize({ width, height });
    const t = await ev(() => { const x = document.querySelector('#tile-help span'); return { text: x.textContent, fits: x.getClientRects().length === 1 && x.scrollWidth <= x.parentElement.clientWidth }; }); assert.deepStrictEqual(t, { text: '操作手順書', fits: true }, '操作手順書のタイル ' + width);
    await click('tile-help'); assert(await vis('tab-help'), '操作手順書が開く');
    const h = await ev(() => { const m = document.getElementById('menu-main'), l = [...document.querySelectorAll('.help-item')].pop(); l.scrollIntoView(); const a = l.getBoundingClientRect(), b = m.getBoundingClientRect(); return { groups: document.querySelectorAll('#help-body h3').length, last: a.bottom <= b.bottom + 1 && a.right <= b.right + 1 }; });
    assert.deepStrictEqual(h, { groups: 3, last: true }, '最後の項目まで読める ' + width); await click('btn-menu-back'); }
  await click('tile-equip'); assert.strictEqual(await ev(() => document.querySelectorAll('.eq-card').length), 4, 'そうびのカード'); await click('btn-menu-back');
  const m0 = await ev(() => GameSfx.muted()); await click('rail-sound'); assert.strictEqual(await ev(() => GameSfx.muted()), !m0, 'サウンドの切り替え'); await click('rail-sound');
  await click('tile-map'); assert(!(await vis('menu')) && (await vis('map-overlay')), '地図のタイル'); await click('btn-map-close');
  // 売却: 早送りと一気に売る（どちらも合計は同じ）
  const sell = () => ev(() => { const s = window.__game.state(); s.cooler = GameData.FISH.slice(0, 8).map((f, i) => ({ id: f.id, size: 20 + i, coins: 100 + i })); window.__game.app.openSale(null); });
  await sell(); await click('btn-sell-ff'); await p.waitForFunction(() => document.getElementById('btn-sell-next').textContent === 'とじる', null, { timeout: 20000 });
  assert.deepStrictEqual(await ev(() => [document.getElementById('btn-sell-next').textContent, document.getElementById('sell-price').textContent]), ['とじる', '+828 コイン'], '早送りで合計まで');
  await click('btn-sell-next');
  await sell(); await click('btn-sell-all'); await p.waitForTimeout(600);
  assert.strictEqual(await ev(() => document.getElementById('sell-price').textContent), '+828 コイン', '一気に売る'); await click('btn-sell-next');
  // 自販機: 足りないと買えない → 買うと駐輪場に出る
  await ev(() => { const s = window.__game.state(); s.coins = 100; window.__game.switchArea('sand', 0, 0); const v = GameWorld.areas.sand.spots.find(x => x.act === 'vending'), g = window.__game.game; g.x = v.x; g.y = v.y; });
  await p.waitForFunction(() => document.getElementById('btn-interact').textContent === 'じはんき（バイク）' && !document.getElementById('btn-interact').hidden, null, { timeout: 15000 }).catch(() => {});
  assert.strictEqual(await ev(() => document.getElementById('btn-interact').textContent), 'じはんき（バイク）', '自販機のボタン');
  await click('btn-interact'); assert(await ev(() => document.getElementById('btn-vend-buy').disabled), 'コインが足りないと買えない'); await click('btn-vend-close');
  await ev(() => { window.__game.state().coins = 800 * GameData.PRICE_SCALE; }); await click('btn-interact'); await click('btn-vend-buy');
  assert.deepStrictEqual(await ev(() => [window.__game.state().ownedBike, window.__game.state().coins]), [true, 300 * 20], 'バイクを買った');
  // 乗って、駐輪場の端の区画で降りる → その区画にきちんと止まる
  const r = await ev(() => { const g = window.__game.game, A = g.area, P = A.parking; g.x = A.bike.x; g.y = A.bike.y + 40; document.getElementById('btn-bike').click(); const on = g.riding;
    g.x = P.slots[0].x + 10; g.y = P.slots[0].y - 5; document.getElementById('btn-bike').click(); return { on, off: !g.riding, park: g.bikePark[A.id], slot: P.slots[0] }; });
  assert(r.on && r.off, '乗り降り'); assert.deepStrictEqual(r.park, r.slot, '駐輪場の区画に止まる');
});
