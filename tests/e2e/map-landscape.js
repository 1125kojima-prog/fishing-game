// スマホの横画面でも、地図が大きく見え、エリアの選択とワープ先が画面の中に収まる
const { run } = require('./lib');
module.exports = () => run('地図（横画面 844×390）', async (p, { ev, assert }) => {
  await ev(() => window.__game.app.toggleMap());
  await p.waitForTimeout(400);
  const r = await ev(() => { const box = id => document.getElementById(id).getBoundingClientRect(), c = box('map-canvas'), t = box('map-tabs'), w = box('wp-list'), m = box('map-panel');
    return { canvasH: c.height, canvasW: c.width, tabsRight: t.right, wpBottom: w.bottom, panelBottom: m.bottom, h: innerHeight, w: innerWidth, side: t.left >= c.right - 1 }; });
  assert(r.side, 'エリアの選択は地図の右に並ぶ');
  assert(r.canvasH >= r.h * 0.6, `地図が大きい: 高さ ${Math.round(r.canvasH)} / 画面 ${r.h}`);
  assert(r.panelBottom <= r.h && r.tabsRight <= r.w, '画面の中に収まる');
}, { width: 844, height: 390 });
