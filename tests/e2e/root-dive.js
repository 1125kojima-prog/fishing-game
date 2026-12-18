// 根潜り: 予告（竿先が沈む・ラインが根の方へ）→ 巻かないと根に入られ、巻いても寄らない
const { run } = require('./lib');
module.exports = () => run('根潜り', async (p, { ev, assert }) => {
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand' && [-5, 0, 5].every(dx => a.isWaterPx((x + dx) * 32, (y + 9) * 32))) { g.x = x * 32; g.y = y * 32; g.face = { x: 0, y: 1 }; break outer; } }
    const s = window.__game.state(); s.clock = 10; s.time = 'morning'; document.querySelectorAll('.overlay').forEach(e => { e.hidden = true; }); });
  await p.waitForTimeout(400);
  await ev(() => { const f = GameRender3D.camForward(); GameRender3D.orbit(-Math.atan2(f.x, f.y), 0); }); await p.waitForTimeout(300);
  await ev(() => window.__game.app.pressAction());
  await ev(() => { const g = window.__game.game, s = window.__game.state(), fish = GameData.FISH.find(f => f.id === 'kasago');
    Object.assign(g.fs, { phase: 'fight', fish, size: fish.size[0], fishDist: 9, maxDist: 99, tension: 0.5, danger: 0, mode: 'calm', modeT: 99, burst: 0, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), root: null, rootN: 99 });
    setInterval(() => { g.fs.danger = 0; }, 30); });
  const shot = n => process.env.SHOT && p.screenshot({ path: `${process.env.SHOT}/root_${n}.png`, clip: { x: 200, y: 30, width: 500, height: 330 } });
  await p.waitForTimeout(500); await shot('normal');
  await ev(() => { window.__game.game.fs.root = { s: 'warn', t: 0, pry: 0, dir: 1 }; });
  await p.waitForFunction(() => window.__game.game.fs.lat > 3, null, { timeout: 8000 });   // 遅い CI でもゲームの時間が進むのを待つ
  assert(await ev(() => !!window.__game.game.fs.root), '予告: ラインが根の方（横）へ引かれる');
  await shot('warn');
  // 以降は、遅い CI でも揺れないよう、ゲームの時間を直接進める
  await ev(() => { const g = window.__game.game, s = window.__game.state(); for (let i = 0; i < 200 && g.fs.root && g.fs.root.s === 'warn'; i++) GameFishing.update(g.fs, s, 0, 1 / 30); });
  assert(await ev(() => window.__game.game.fs.root && window.__game.game.fs.root.s === 'hole'), '予告のあいだ巻かないと根に入られる');
  const d0 = await ev(() => window.__game.game.fs.fishDist); await shot('hole');
  await ev(() => { const g = window.__game.game, s = window.__game.state(); for (let i = 0; i < 30; i++) GameFishing.update(g.fs, s, 1, 1 / 30); });
  assert((await ev(() => window.__game.game.fs.fishDist)) > d0, '根の中: 巻いても距離が戻る');
}, { width: 900, height: 500 });
