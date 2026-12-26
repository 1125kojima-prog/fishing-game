// スマホの横画面でも、売る画面の「次へ」などのボタンが画面の中に収まって押せる
const { run } = require('./lib');
const test = (w, h) => run(`売る画面のボタン（${w}×${h}）`, async (p, { ev, assert }) => {
  await ev(() => { GameRender3D.render = () => {}; });   // 見るのはボタンだけ。裏の 3D は swiftshader だと1コマ約0.4秒かかり、クリックが時間切れになる
  await ev(() => { const s = window.__game.state(); GameData.FISH.slice(0, 3).forEach(x => s.cooler.push({ id: x.id, size: x.size[1], coins: 100 })); window.__game.app.openSale(null); });
  await p.waitForFunction(() => document.querySelector('#sell-stage .sell-card.in'), null, { timeout: 8000 });
  const r = await ev(() => ['btn-sell-next', 'btn-sell-ff', 'btn-sell-all'].map(id => { const b = document.getElementById(id).getBoundingClientRect(); return { id, top: b.top, bottom: b.bottom, right: b.right, h: innerHeight, w: innerWidth }; }));
  r.forEach(b => assert(b.top >= 0 && b.bottom <= b.h && b.right <= b.w, `${b.id} が画面の外: 下端 ${Math.round(b.bottom)} / 高さ ${b.h}`));
  await p.click('#btn-sell-next', { timeout: 5000, noWaitAfter: true });   // 実際に押せる（押した後の画面遷移待ちは、遅い CI で詰まるので待たない）
}, { width: w, height: h });
module.exports = async () => { await test(844, 390); await test(740, 360); };
