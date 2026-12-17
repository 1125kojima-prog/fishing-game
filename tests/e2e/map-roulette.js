const { run } = require('./lib');
// エリアのルーレット: 横にスライドして、まん中で止めたエリアの地図に変わる。解放前のエリアは止まっても戻る
module.exports = () => run('地図のルーレット', async (p, { ev, assert }) => {
  await ev(() => { const s = window.__game.state(); s.rank = 99; s.exp = 1e9; s.bonusExp = 1e9; s.worldRank = 99; Object.keys(GameWorld.areas).forEach(id => GameWorld.areas[id].waypoints.forEach(w => { if (!s.waypoints.includes(w.id)) s.waypoints.push(w.id); })); window.__game.app.toggleMap(); });
  await p.waitForTimeout(500);
  const cur = () => ev(() => { const t = document.getElementById('map-tabs'); const a = t.querySelector('.active'); return a && a.dataset.id; });
  const first = await cur();
  await ev(() => { const t = document.getElementById('map-tabs'); const b = [...t.children].find(x => !x.classList.contains('active') && !x.classList.contains('locked')); b.click(); });
  await p.waitForTimeout(1200);
  const after = await cur(); assert(after && after !== first, `横にスライドして別のエリアになる ${first} → ${after}`);
  assert(await ev(a => { const t = document.getElementById('map-tabs'), b = t.querySelector('.active'), r = b.getBoundingClientRect(), tr = t.getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - (tr.left + tr.width / 2)) < 8; }), '選んだエリアがまん中に止まる');
}, { width: 844, height: 390 });
