// カメラをキャラの正面（水と反対側）に回しても、キャラの向いている水へキャストできる
const { run } = require('./lib');
module.exports = () => run('正面から見てもキャスト', async (p, { ev, assert }) => {
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand' && !a.findCastTarget(x * 32, y * 32, { x: 0, y: -1 }, 4)) { g.x = x * 32; g.y = y * 32; g.face = { x: 0, y: 1 }; break outer; } }
    const s = window.__game.state(); s.clock = 10; s.time = 'morning'; document.querySelectorAll('.overlay').forEach(e => { e.hidden = true; });
    const f = GameRender3D.camForward(); GameRender3D.orbit(Math.PI - Math.atan2(f.x, f.y), 0); });   // カメラをキャラの正面（水と反対）へ
  await p.waitForTimeout(400);
  assert(await ev(() => GameRender3D.camForward().y < -0.9), 'カメラは水と反対を向いている');
  await ev(() => window.__game.app.pressAction());
  assert(await ev(() => window.__game.game.fs.phase === 'retrieve'), '水の方を向いたキャラが、正面から見ていてもキャストできる');
}, { width: 1100, height: 700 });
