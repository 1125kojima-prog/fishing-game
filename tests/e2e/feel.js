// ヒットの手ごたえ: 本当にヒットしたときに振動し（navigator.vibrate）、画面がゆれて1秒ほどで戻る
// 大物ほど強い。横向きのスマホでも、ゆれた画面のふちにすき間が出ない
const { run } = require('./lib');
const test = (w, h) => run(`ヒットの振動と画面のゆれ（${w}×${h}）`, async (p, { ev, assert }) => {
  await ev(() => { window.__vib = []; navigator.vibrate = a => { window.__vib.push(a); return true; }; });
  // ゆれ幅をいつも最大にする（乱数で小さくなって、すき間のチェックをすり抜けないように）
  await ev(() => { Math.random = () => 1; });
  const hit = async pick => {
    // 巻いている → 次のフレームでファイト、がヒットの瞬間（main.js が音・振動・ゆれを出す）
    await ev(pick => { const g = window.__game.game, s = window.__game.state(), fi = GameData.FISH.find(f => f.difficulty === (pick === 'big' ? 5 : 1));
      Object.assign(g.fs, { phase: 'retrieve', dist: 99, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), bait: GameData.BAITS[0], msg: 'x', mode: 'calm' }); window.__fi = fi; }, pick);
    await p.waitForTimeout(150);
    await ev(() => { const g = window.__game.game, fi = window.__fi; Object.assign(g.fs, { phase: 'fight', fish: fi, size: fi.size[1], fishDist: 4, maxDist: 9, tension: 0.5, danger: 0, mode: 'calm', modeT: 3 }); });
    const fr = []; for (let i = 0; i < 10; i++) { await p.waitForTimeout(35); fr.push(await ev(() => document.getElementById('world').style.transform)); }
    await p.waitForFunction(() => document.getElementById('world').style.transform === '', null, { timeout: 5000 });
    const vib = await ev(() => window.__vib.slice(-1)[0]); await ev(() => { window.__game.game.fs.phase = 'idle'; });
    return { fr: fr.filter(Boolean), vib };
  };
  const small = await hit('small'), big = await hit('big');
  assert(small.fr.length && big.fr.length, '画面がゆれる'); assert(small.vib && big.vib, '振動する');
  assert(big.vib[0] + big.vib[2] > small.vib[0] + small.vib[2], '大物ほど長く振動');
  const [W, H] = await ev(() => [innerWidth, innerHeight]);
  for (const t of [...small.fr, ...big.fr]) {   // ずれ（片側）が、広げた分の余白に収まっている
    const m = /translate\(([-\d.]+)px, ([-\d.]+)px\) scale\(([\d.]+)\)/.exec(t); assert(m, '形: ' + t);
    const pad = (+m[3] - 1) / 2; assert(Math.abs(+m[1]) <= pad * W && Math.abs(+m[2]) <= pad * H, `ふちにすき間: ${t}`);
  }
}, { width: w, height: h });
module.exports = async () => { await test(1100, 700); await test(844, 390); };
