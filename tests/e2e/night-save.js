// 夜の予告／巻いている途中の夜は少し待ってから帰る／大会中に寝ると結果発表／ページを閉じるときに保存
const { run } = require('./lib');
module.exports = () => run('夜の予告・巻き中の猶予・大会中の睡眠・保存', async (p, { ev, assert }) => {
  await ev(() => { window.__game.state().clock = 18.24; });
  await p.waitForFunction(() => document.getElementById('message').textContent.includes('夜'), null, { timeout: 15000 }).catch(() => {});   // 遅い環境（Actions）でも、出るまで待つ
  assert((await ev(() => document.getElementById('message').textContent)).includes('夜'), '18時すぎに夜の予告');
  await ev(() => { const g = window.__game.game, s = window.__game.state(); Object.assign(g.fs, { phase: 'retrieve', dist: 99, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), bait: GameData.BAITS[0], msg: 'x', mode: 'calm' }); s.clock = 19.01; s.time = 'night'; Math.random = () => 0.999; });
  await p.waitForTimeout(1000);
  assert.strictEqual(await ev(() => window.__game.game.area.id), 'sand', '巻き中はすぐには帰らない');
  // 猶予（ゲーム内20秒）は、遅い環境（Actions）だと実時間でとても長くなるので、残りわずかまで進める。猶予そのものは test.js で確かめている
  await ev(() => { window.__game.flow.waitT = GameFlow.RETRIEVE_GRACE - 0.5; });
  let t = 0; while (t < 60 && (await ev(() => window.__game.game.area.id)) === 'sand') { await p.waitForTimeout(1000); t++; }
  assert(t < 60 && (await ev(() => !window.__game.game.moving)), '猶予のあとホテルへ帰る');
  // 大会中にベッドで寝る → 大会を締めて結果発表
  await ev(() => { document.querySelectorAll('#sell-overlay,#day-overlay,#banner').forEach(e => e.hidden = true); const s = window.__game.state(); s.clock = 10; s.time = 'morning'; s.entry = { kind: 'size', area: 'sand', day: s.day }; window.__game.startEvent(); window.__game.state().clock = 10; });
  await p.waitForFunction(() => !!window.__game.state().event, null, { timeout: 15000 });
  await ev(() => { const g = window.__game.game; window.__game.switchArea('room', 0, 0); const bed = GameWorld.areas.room.spots.find(s => s.act === 'bed'); g.x = bed.x; g.y = bed.y; window.__game.state().cooler = []; document.getElementById('btn-interact').click(); });
  // 眠る前に一日のふり返り（#21）。「眠る」で大会を締める
  await p.waitForFunction(() => !document.getElementById('day-overlay').hidden, null, { timeout: 15000 }); await ev(() => document.getElementById('btn-day-sleep').click());
  await p.waitForFunction(() => !document.getElementById('results-overlay').hidden, null, { timeout: 15000 }).catch(() => {});
  const r = await ev(() => ({ ev: window.__game.state().event, results: !document.getElementById('results-overlay').hidden }));
  assert(r.results && !r.ev, '大会中に寝ると結果発表');
  await ev(() => { localStorage.clear(); window.__game.state().coins = 777; dispatchEvent(new Event('pagehide')); });
  assert.strictEqual(await ev(() => JSON.parse(localStorage.getItem('fishing-collection-v3')).coins), 777, 'pagehide で保存');
});
