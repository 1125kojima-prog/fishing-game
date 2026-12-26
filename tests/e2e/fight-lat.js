// ファイトの左右の走り: 魚は走る向きの横へ寄り、竿を逆に倒す（スティック）と引きが弱まる
const { run } = require('./lib');
module.exports = () => run('ファイトの左右の走り', async (p, { ev, assert }) => {
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand' && [-5, 0, 5].every(dx => a.isWaterPx((x + dx) * 32, (y + 9) * 32))) { g.x = x * 32; g.y = y * 32; g.face = { x: 0, y: 1 }; break outer; } }
    const s = window.__game.state(); s.clock = 10; s.time = 'morning'; document.querySelectorAll('.overlay').forEach(e => { e.hidden = true; }); });
  await p.waitForTimeout(400);
  await ev(() => { const f = GameRender3D.camForward(); GameRender3D.orbit(-Math.atan2(f.x, f.y), 0); }); await p.waitForTimeout(300);   // カメラはキャラの後ろ（投げる向き）へ
  await ev(() => window.__game.app.pressAction());
  await ev(() => { const g = window.__game.game, s = window.__game.state(), fish = GameData.FISH.find(f => f.difficulty >= GameFishing.TUNE.latFull);
    Object.assign(g.fs, { phase: 'fight', fish, size: fish.size[0], fishDist: 9, maxDist: 99, tension: 0.5, danger: 0, mode: 'run', modeT: 99, burst: 0, runDir: 1, lat: 0, flipT: 0, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s) });
    setInterval(() => { g.fs.danger = 0; g.fs.modeT = 99; g.fs.fishDist = Math.max(g.fs.fishDist, 9); }, 50); });
  const side = () => ev(() => { const q = GameRender3D.fishPos(); return q ? q.sx : null; });   // 画面の右が正（-1〜1）
  const cam = () => ev(() => { const f = GameRender3D.camForward(), c = window.__game.game.castDir; return Math.sign(f.x * c.x + f.y * c.y); });
  const out = {};
  for (const dir of [1, -1]) {
    await ev(d => { window.__game.game.fs.runDir = d; }, dir); await p.waitForFunction(d => window.__game.game.fs.lat * d > 1.5, dir, { timeout: 15000 });   // 遅い環境ではゲームの時間が進まないので、寄るまで待つ（latRange は 4）
    out[dir] = await side(); assert(out[dir] !== null && Math.sign(out[dir]) === dir * await cam(), `走る向き ${dir} へ魚が寄る（画面で ${out[dir]}）`);
    { const w = await ev(() => { const r = GameRender3D.runFx(), c = window.__game.game.castDir; return { ...r, side: r.dx * -c.y + r.dz * c.x }; });
      if (Math.abs(out[dir]) > 0.1) assert(w.wake && w.shadow && Math.sign(w.side) === -dir, `航跡は走る向きの後ろに出る ${JSON.stringify(w)}`); }
    if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/lat_${dir}.png` });
  }
  // 画面の右へスティックを倒す: 魚が画面の右にいる間は「同じ向き」なので tilt×runDir が正
  await p.keyboard.down('d'); await p.waitForTimeout(300);
  const st = await ev(() => { const fs = window.__game.game.fs; return { tilt: fs.tilt, dir: fs.runDir }; });
  assert(st.tilt * st.dir * (out[st.dir] > 0 ? 1 : -1) > 0, '画面の右へ倒すと、右にいる魚と「同じ向き」になる ' + JSON.stringify(st));
  await p.keyboard.up('d'); await p.waitForTimeout(300);
  assert((await ev(() => window.__game.game.fs.tilt)) === 0, '離すと倒しは 0');
}, { width: 900, height: 500 });
