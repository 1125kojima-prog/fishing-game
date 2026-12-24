// テンションゲージの質感: 端に近いとふちが色づく。表示は慣性で追従（本体の tension は変えない）
const { run } = require('./lib');
module.exports = () => run('テンションゲージの質感', async (p, { ev, assert }) => {
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand') { g.x = x * 32; g.y = y * 32; g.face = { x: 0, y: 1 }; break outer; } }
    const s = window.__game.state(); s.clock = 10; s.time = 'morning'; document.querySelectorAll('.overlay').forEach(e => { e.hidden = true; }); });
  await p.waitForTimeout(400);
  await ev(() => window.__game.app.pressAction());
  await ev(() => { const g = window.__game.game, s = window.__game.state(), fish = GameData.FISH[0];
    Object.assign(g.fs, { phase: 'fight', fish, size: fish.size[0], fishDist: 9, maxDist: 99, tension: 0.5, danger: 0, mode: 'calm', modeT: 99, burst: 0, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s) });
    window.__hold = 0.5; Object.defineProperty(g.fs, 'tension', { get: () => window.__hold, set: () => {} });   // ゲームの更新で動かないよう固定
    setInterval(() => { g.fs.danger = 0; g.fs.modeT = 99; g.fs.fishDist = 9; }, 16); });
  const edge = () => ev(() => { const d = document.getElementById('danger-edge'); return d.hidden ? 0 : +d.style.opacity; });
  await p.waitForTimeout(400); assert((await edge()) === 0, '適正なら、ふちは色づかない');
  const shot = n => process.env.SHOT && p.screenshot({ path: `${process.env.SHOT}/gauge_${n}.png`, clip: { x: 250, y: 60, width: 400, height: 260 } });
  await shot('mid');
  const settle = f => p.waitForFunction(f, null, { timeout: 8000 });   // 遅い CI でもゲームの時間が進むのを待つ
  await ev(() => { window.__hold = 0.97; }); await settle(() => { const d = document.getElementById('danger-edge'); return !d.hidden && +d.style.opacity > 0.3; });
  assert((await edge()) > 0.3, '赤の端に近いと、ふちが色づく'); await shot('red');
  assert((await ev(() => getComputedStyle(document.getElementById('danger-edge')).getPropertyValue('--edge-col'))).includes('255'), 'ふちは赤');
  await ev(() => { window.__hold = 0.03; }); await settle(() => { const d = document.getElementById('danger-edge'); return !d.hidden && +d.style.opacity > 0.3 && d.style.getPropertyValue('--edge-col').includes('59'); });
  assert((await edge()) > 0.3, '青の端でも色づく'); await shot('blue');
  await ev(() => { window.__hold = 0.5; }); await settle(() => document.getElementById('danger-edge').hidden); assert((await edge()) === 0, '戻ると消える');
}, { width: 900, height: 500 });
