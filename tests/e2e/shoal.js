// 泳ぐ魚影（#33）: 見えている魚影の近くに仕掛けがあると fs.shoal がその影になり、離れると外れる
const { run } = require('./lib');
module.exports = () => run('魚影', async (p, { ev, assert }) => {
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand') { g.x = x * 32; g.y = y * 32; break outer; } }
    const s = window.__game.state(); s.clock = 10; s.time = 'morning'; });
  await p.waitForFunction(() => window.__game.game.shoal.some(x => x.wet), null, { timeout: 10000 });
  // いちばん近い見えている影のすぐそばに仕掛けを置く（影は動くので、毎回置き直す）
  const put = off => ev(off => { const g = window.__game.game, s = window.__game.state(), sh = g.shoal.filter(x => x.wet).sort((a, b) => Math.hypot(a.x - g.x / 32, a.z - g.y / 32) - Math.hypot(b.x - g.x / 32, b.z - g.y / 32))[0]; sh.sp = 0;   // 動く影だと、置いてから確かめるまでに離れて不安定になる
    const dx = sh.x - g.x / 32, dy = sh.z - g.y / 32, d = Math.hypot(dx, dy); g.castDir = { x: dx / d, y: dy / d };
    Object.assign(g.fs, { phase: 'retrieve', dist: d + off, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), bait: GameData.BAITS[0], nibble: null, peck: null, peckSeq: 0, coolT: 99, msg: '' }); }, off);
  await put(0); await p.waitForTimeout(300); assert(await ev(() => !!window.__game.game.fs.shoal), '影のそばに仕掛けがあると fs.shoal が付く');
  await put(40); await p.waitForTimeout(300); assert(await ev(() => !window.__game.game.fs.shoal), '離れると外れる');
  // カヤック・ボートの上でも魚影をねらえる（#38）
  await ev(() => { const g = window.__game.game; g.boat = { kayak: true, x: g.x, y: g.y, id: 'test' }; });
  await put(0); await p.waitForTimeout(300); assert(await ev(() => !!window.__game.game.fs.shoal), '乗り物の上でも影のそばなら fs.shoal が付く');
}, { width: 1100, height: 700, shadow: true });
