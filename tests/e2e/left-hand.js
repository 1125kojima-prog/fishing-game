// 「あわせる」「巻き上げてやめる」は左のスティックの真上（左手で押せる）。「まわす」は大きめ。「眠る」は押しやすい大きさ
const { run } = require('./lib');
const test = (w, h) => run(`左手のボタン（${w}×${h}）`, async (p, { ev, assert }) => {
  await ev(() => { const g = window.__game.game, s = window.__game.state(); Object.assign(g.fs, { phase: 'retrieve', dist: 99, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), bait: GameData.BAITS[0], msg: 'x', mode: 'calm', nibble: null, peck: null, peckSeq: 0, coolT: 0, result: null });
    GameFishing.update(g.fs, s, 0.6, 0.001, () => 0); for (let i = 0; i < 3000 && g.fs.peck !== 'bite'; i++) { const n = g.fs.nibble; if (!n) break; n.t = Math.min(n.t, 0.001); GameFishing.update(g.fs, s, 0, 0.002, () => 0.5); } g.fs.nibble.t = 30; });
  await p.waitForFunction(() => !document.getElementById('btn-strike').hidden && !document.getElementById('btn-stop').hidden, null, { timeout: 8000 });
  const r = await ev(() => { const q = id => { const b = document.getElementById(id).getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width }; }; return { strike: q('btn-strike'), stop: q('btn-stop'), stick: q('stick'), act: q('btn-action'), mm: q('minimap'), W: innerWidth, H: innerHeight }; });
  const hit = (a, b) => a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b;
  ['strike', 'stop'].forEach(k => { assert(r[k].r < r.W / 2 && r[k].l >= 0, `${k} は画面の左半分`); assert(r[k].b <= r.stick.t, `${k} はスティックの上`); assert(!hit(r[k], r.stick) && !hit(r[k], r.act) && !hit(r[k], r.mm), `${k} が他と重ならない`); assert(r[k].t >= 0, `${k} が画面の中`); });
  assert(!hit(r.strike, r.stop) && r.strike.t > r.stop.b - 1, '「あわせる」が下（親指に近い）、「やめる」がその上');
  assert(r.act.w >= (w > h && h <= 340 ? 98 : w > h && h <= 480 ? 114 : 104), '「まわす」は大きめ ' + r.act.w);
  if (w > h && h <= 480) assert(r.W - r.act.r >= 40, '「まわす」は右の端から少し中心へ ' + (r.W - r.act.r));
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/lefthand_${w}x${h}.png` });
  await ev(() => { window.__game.app.openDaySummary(() => {}); });
  const s = await ev(() => { const b = document.getElementById('btn-day-sleep').getBoundingClientRect(); return { w: b.width, h: b.height, b: b.bottom, H: innerHeight }; });
  assert(s.w >= 190 && s.h >= 44 && s.b <= s.H, '「眠る」は大きく画面に収まる ' + JSON.stringify(s));
  if (process.env.SHOT) await p.screenshot({ path: `${process.env.SHOT}/sleep_${w}x${h}.png` });
}, { width: w, height: h });
module.exports = async () => { await test(844, 390); await test(667, 375); await test(568, 320); await test(390, 844); await test(1100, 700); };
