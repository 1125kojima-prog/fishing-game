// 時合い（#19）: 近くの水の上に鳥が集まり、知らせが出る。仕掛けがそこにあるとアタリが早くなる（fs.jiai）
const { run } = require('./lib');
module.exports = () => run('時合い', async (p, { ev, assert }) => {
  // 砂浜で、海に投げられる場所に立つ
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand') { g.x = x * 32; g.y = y * 32; break outer; } }
    const s = window.__game.state(); s.clock = 10; s.time = 'morning'; const orig = GameCore.jiaiTick; GameCore.jiaiTick = (...a) => { GameCore.jiaiTick = orig; return 'start'; }; });
  await p.waitForFunction(() => !!window.__game.state().jiai, null, { timeout: 10000 });
  const j = await ev(() => { const j = window.__game.state().jiai, g = window.__game.game; return { area: j.area, water: GameWorld.areas.sand.isWaterPx(j.x, j.y), d: Math.hypot(j.x - g.x, j.y - g.y) / 32, msg: document.getElementById('message').textContent }; });
  assert(j.area === 'sand' && j.water && j.d >= 5 && j.d <= 14, '近くの水の上に起きる ' + JSON.stringify(j));
  assert(j.msg.includes('鳥が集まって'), '知らせが出る');
  // 仕掛けを時合いの場所に置く → fs.jiai。離すと false
  const put = off => ev(off => { const g = window.__game.game, j = window.__game.state().jiai, dx = j.x - g.x, dy = j.y - g.y, d = Math.hypot(dx, dy);
    g.castDir = { x: dx / d, y: dy / d }; Object.assign(g.fs, { phase: 'retrieve', dist: d / 32 + off, rod: GameCore.rodOf(window.__game.state()), reel: GameCore.reelOf(window.__game.state()), bait: GameData.BAITS[0], nibble: null, peck: null, peckSeq: 0, coolT: 99, msg: '' }); }, off);
  await put(0); await p.waitForTimeout(300); assert(await ev(() => window.__game.game.fs.jiai === true), '仕掛けが時合いの場所にある');
  await put(-6); await p.waitForTimeout(300); assert(await ev(() => window.__game.game.fs.jiai === false), '離れると効かない');
  // 鳥の群れが、その場所の上に集まり、終わると散って消える
  await p.waitForFunction(() => { const f = GameRender3D.flockInfo(), j = window.__game.state().jiai; return j && f.visible && f.k === 1 && Math.abs(f.x - j.x / 32) < 0.01 && Math.abs(f.z - j.y / 32) < 0.01; }, null, { timeout: 15000 });
  await ev(() => { window.__game.state().jiai = null; });
  await p.waitForFunction(() => !GameRender3D.flockInfo().visible, null, { timeout: 20000 });
}, { width: 1100, height: 700 });
