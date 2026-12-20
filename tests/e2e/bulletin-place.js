// 掲示板はホテルのドアの右手前。近づくと「掲示板」ボタンが出る
const { run } = require('./lib');
module.exports = () => run('掲示板の場所', async (p, { ev, assert }) => {
  await ev(() => { const g = window.__game.game, b = g.area.bulletin; g.x = (b.c + 0.5) * 32; g.y = (b.r + 2) * 32; document.querySelectorAll('.overlay').forEach(e => { e.hidden = true; }); });
  await p.waitForFunction(() => !document.getElementById('btn-bulletin').hidden, null, { timeout: 8000 });
  assert(await ev(() => { const a = window.__game.game.area; return a.bulletin.c > a.hotelDoor.x / 32 && a.parking.c < a.hotelDoor.x / 32; }), '掲示板は駐輪場の反対側');
  await p.waitForTimeout(500);
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/bulletin.png` });
}, { width: 900, height: 600 });
