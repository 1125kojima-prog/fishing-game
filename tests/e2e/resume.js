// 再読み込み（タブが落ちた）のあとに、いた場所から続きが始まる（issue #4）。大会中は会場から。
const { run } = require('./lib');
module.exports = () => run('再読み込みで続きから', async (p, { ev, assert }) => {
  const here = () => ev(() => { const g = window.__game.game; return { area: g.area.id, x: Math.round(g.x), y: Math.round(g.y), stand: g.area.canStand(g.x, g.y, 'foot') }; });
  const reload = async () => { await ev(() => dispatchEvent(new Event('pagehide'))); await p.reload(); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 }); await p.waitForTimeout(600); };
  const go = (id, dx = 32, dy = 64) => ev(([id, dx, dy]) => { const A = GameWorld.areas[id]; window.__game.switchArea(id, A.home.x + dx, A.home.y + dy); }, [id, dx, dy]);
  // 1) アマゾンの外にいて再読み込み → アマゾンの同じ場所
  await go('amazon'); const before = await here(); assert(before.stand, '前提: 立てる場所');
  await reload(); assert.deepStrictEqual(await here(), before, 'アマゾンの同じ場所から続く');
  // 2) 建物の中（ホテルのロビー）にいて再読み込み → ホテルのドアの前（建物の外）
  await ev(() => { const A = GameWorld.areas.rocks, g = window.__game.game; window.__game.switchArea('rocks', A.home.x, A.home.y + 64); const s = A.spots.find(x => x.act === 'door' && x.to === 'hotel_in'); g.x = s.x; g.y = s.y; document.getElementById('btn-interact').click(); });
  assert.strictEqual(await ev(() => window.__game.game.area.id), 'hotel_in', '前提: ロビーにいる');
  await reload(); const h = await here(); assert(h.area === 'rocks' && h.stand, '建物の中なら、そのエリアのホテルのドアの前から');
  // 3) 大会中に会場の外（砂浜）にいて再読み込み → 会場の入口
  await ev(() => { const s = window.__game.state(); s.clock = 10; s.entry = { kind: 'size', area: 'amazon', day: s.day }; window.__game.startEvent(); });
  await go('sand'); await reload();
  const e = await ev(() => { const g = window.__game.game, A = GameWorld.areas.amazon; return { area: g.area.id, atSpawn: Math.abs(g.x - A.spawn.x) < 1 && Math.abs(g.y - A.spawn.y) < 1, event: !!window.__game.state().event, hud: document.getElementById('event-hud').textContent }; });
  assert(e.event && e.area === 'amazon' && e.atSpawn, '大会中は会場の入口から'); assert(!e.hud.includes('会場外'), '「会場外」は出ない');
  // 4) 保存が壊れていても（古い・おかしな場所）動く
  await ev(() => { const s = JSON.parse(localStorage.getItem('fishing-collection-v3')); s.pos = { area: 'nowhere', x: 'a', y: null }; s.event = null; localStorage.setItem('fishing-collection-v3', JSON.stringify(s)); Storage.prototype.setItem = () => {}; });   // 再読み込みのときの保存で上書きされないように
  await p.reload(); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 }); assert.strictEqual(await ev(() => window.__game.game.area.id), 'sand', '壊れた保存は砂浜から');
});
