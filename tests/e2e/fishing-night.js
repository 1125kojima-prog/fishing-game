// 歩きながらキャストしても歩きモーションが残らない／ファイト中に夜になっても猶予があり、釣り上げてからホテルへ帰る
const { run } = require('./lib');
module.exports = () => run('歩きながらキャスト・夜の猶予・帰宅', async (p, { ev, assert }) => {
  const G = () => ev(() => { const g = window.__game.game; return { moving: g.moving, phase: g.fs.phase, area: g.area.id, msg: document.getElementById('message').textContent, sale: !document.getElementById('sell-overlay').hidden }; });
  // 砂浜で、下を向いて投げると海に届く場所に立つ
  await ev(() => { const a = GameWorld.areas.sand, g = window.__game.game; outer: for (let y = 3; y < 135; y++) for (let x = 3; x < 235; x++) { if (!a.canStand(x * 32, y * 32, 'foot')) continue; const t = a.findCastTarget(x * 32, y * 32, { x: 0, y: 1 }, 4); if (t && t.zone === 'sand') { g.x = x * 32; g.y = y * 32; break outer; } } });
  await p.keyboard.down('d'); await p.waitForTimeout(300);
  let ok = false; for (let i = 0; i < 40 && !ok; i++) { await p.keyboard.press(' '); await p.waitForTimeout(60); ok = (await G()).phase !== 'idle'; if (!ok) await ev(() => window.GameRender3D && GameRender3D.orbit(0.3, 0)); }
  await p.waitForTimeout(400); const c = await G();
  assert(ok, 'キャストできた'); assert(!c.moving, '釣り中は歩きモーションにならない');
  await p.keyboard.up('d');
  // ファイト中に19時 → まだ帰らない（猶予）
  await ev(() => { const g = window.__game.game, s = window.__game.state(); const fi = GameData.FISH.find(f => f.locs.includes('sand')); Object.assign(g.fs, { phase: 'fight', fish: fi, size: fi.size[0], fishDist: 4, maxDist: 9, tension: 0.5, danger: 0, mode: 'calm', modeT: 3 }); s.clock = 19.01; s.time = 'night'; });
  await p.waitForTimeout(300); const f = await G();
  assert(f.msg.includes('夜'), '夜の知らせ'); assert(f.area === 'sand' && f.phase === 'fight', 'ファイト中は猶予');
  // 釣り上げる → 見せびらかし → 部屋に帰って売却画面
  await ev(() => { window.__game.game.fs.fishDist = 0.1; });
  // 巻いて釣り上げる（見せびらかしが始まるまで）。遅い環境では、ゲーム内の時間が実時間よりゆっくり進むので、見せびらかしは直接終わらせる
  await p.keyboard.down('r'); await p.waitForFunction(() => !!window.__game.game.showoff, null, { timeout: 30000 }); await p.keyboard.up('r');
  await ev(() => window.__game.app.endShowoff());
  let h; for (let i = 0; i < 120; i++) { await p.waitForTimeout(500); h = await G(); if (h.area === 'room') break; }
  assert(h.area === 'room' && !h.moving && h.sale, '部屋に帰り、歩きモーションなしで売却画面');
});
