// リール（#2）: 丸ボタンは時計回りでも反時計回りでも巻ける
const { run } = require('./lib');
module.exports = () => run('リールの向き', async (p, { ev, assert }) => {
  const spin = async dir => {
    await ev(() => { const s = window.__game.state(), g = window.__game.game; document.querySelectorAll('.overlay').forEach(e => { e.hidden = true; }); g.fs.phase = 'idle'; g.reelV = 0;
      Object.assign(g.fs, { phase: 'retrieve', dist: 12, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), bait: GameData.BAITS[0], nibble: null, peck: null, peckSeq: 0, coolT: 99, msg: '' }); });
    await p.waitForTimeout(200);
    const b = await p.locator('#btn-action').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, R = 40;
    await p.mouse.move(cx + R, cy); await p.mouse.down();
    let max = 0;
    for (let i = 1; i <= 24; i++) { const a = dir * i * Math.PI / 12; await p.mouse.move(cx + R * Math.cos(a), cy + R * Math.sin(a)); await p.waitForTimeout(30); max = Math.max(max, await ev(() => window.__game.game.reelV)); }
    await p.mouse.up(); return max;
  };
  const cw = await spin(1), ccw = await spin(-1);
  assert(cw > 0.1, '時計回りで巻ける ' + cw); assert(ccw > 0.1, '反時計回りでも巻ける ' + ccw);
}, { width: 1100, height: 700 });
