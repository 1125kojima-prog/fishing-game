// アタリの駆け引き: 魚影が寄る → つつく → 食う。「あわせる」ボタン／Space は食う間だけ掛かる
const { run } = require('./lib');
module.exports = () => run('アタリとあわせる', async (p, { ev, assert }) => {
  await ev(() => { window.__vib = []; navigator.vibrate = a => { window.__vib.push(a); return true; }; Math.random = () => 1; });
  const setup = () => ev(() => { const g = window.__game.game, s = window.__game.state(); Object.assign(g.fs, { phase: 'retrieve', dist: 99, rod: GameCore.rodOf(s), reel: GameCore.reelOf(s), bait: GameData.BAITS[0], msg: 'x', mode: 'calm', nibble: null, peck: null, peckSeq: 0, coolT: 0, result: null });
    GameFishing.update(g.fs, s, 0.6, 0.001, () => 0); });   // 乱数0 → すぐアタリが始まる
  const visible = () => ev(() => !document.getElementById('btn-strike').hidden);
  // ゲーム内の時間を進めずに、フェーズだけ狙って進める（CI が遅くても揺れない）
  const goto = kind => ev(kind => { const g = window.__game.game; for (let i = 0; i < 3000 && g.fs.peck !== kind; i++) { const n = g.fs.nibble; if (!n) break; n.t = Math.min(n.t, 0.001); GameFishing.update(g.fs, window.__game.state(), 0, 0.002, () => 0.5); } }, kind);

  await setup(); await p.waitForFunction(() => !document.getElementById('btn-strike').hidden, null, { timeout: 5000 });
  assert(await ev(() => window.__game.game.fs.peck === 'near'), '最初は魚影が寄るだけ');
  await p.keyboard.press('Space');   // 早すぎ
  await p.waitForFunction(() => window.__game.game.fs.phase === 'retrieve' && !window.__game.game.fs.nibble, null, { timeout: 5000 });
  assert(await ev(() => window.__game.game.fs.msg.includes('早すぎ')), '早すぎると逃げる');

  await setup(); await goto('bite');
  assert(await ev(() => window.__game.game.fs.peck === 'bite'), '食う');
  await ev(() => { window.__game.game.fs.nibble.t = 30; });   // 画面側の確認中に時間切れにならないよう延ばす
  assert(await ev(() => !document.getElementById('btn-strike').classList.contains('bite')), 'ボタンは光って教えない');
  assert((await ev(() => window.__vib.length)) >= 1, 'アタリで振動');
  const vibBefore = await ev(() => window.__vib.length);
  await p.click('#btn-strike', { force: true });
  await p.waitForFunction(() => window.__game.game.fs.phase === 'fight', null, { timeout: 5000 });
  await p.waitForTimeout(500);   // 次のフレームの update が出す分まで待つ
  assert((await ev(() => window.__vib.length)) - vibBefore === 1, 'ヒットの振動は1回だけ: ' + ((await ev(() => window.__vib.length)) - vibBefore));
  assert(await ev(() => window.__game.game.fs.fish && window.__game.game.fs.size > 0), '食う間にあわせると掛かる');
  await p.waitForFunction(() => document.getElementById('btn-strike').hidden, null, { timeout: 5000 });
  // 釣り中でも、時合いなどのニュースは消えない（釣りの文が空のとき）
  await setup(); await ev(() => { window.__game.game.fs.msg = ''; window.__game.app.say('ニュースの確認', 5); }); await p.waitForTimeout(600);
  assert((await ev(() => document.getElementById('message').textContent)).includes('ニュースの確認'), '釣り中もニュースが出たまま');
  await ev(() => { window.__game.game.fs.phase = 'idle'; });
  // 「つぎ」: 同じ種類を2つ以上持っているときだけ出て、何が切り替わるか分かる名前
  await ev(() => { window.__game.game.fs.phase = 'idle'; const s = window.__game.state(); s.bait = 'mimizu'; s.ownedBaits = s.ownedBaits.filter(id => id === 'mimizu' || GameData.BAITS.find(b => b.id === id).kind === 'lure'); window.__game.app.renderHud(); });
  await p.waitForTimeout(300); assert(await ev(() => document.getElementById('btn-next').hidden), '餌が1種類だけなら「つぎ」は隠す');
  await ev(() => { const s = window.__game.state(), b = GameData.BAITS.find(b => b.kind === 'bait' && b.id !== 'mimizu'); s.ownedBaits.push(b.id); s.baitCount[b.id] = 5; });
  await p.waitForTimeout(300); assert(await ev(() => !document.getElementById('btn-next').hidden && document.getElementById('btn-next').textContent.startsWith('餌つぎ')), '餌が2種類なら「餌つぎ ▶」が出る');
  // 巻き上げてやめる: 釣り中（巻いている間）だけ出て、押すと釣りが終わる。ファイト中は出ない
  await setup(); assert(await ev(() => !document.getElementById('btn-stop').hidden), '巻いている間は「やめる」が出る');
  await p.click('#btn-stop', { force: true });
  await p.waitForFunction(() => window.__game.game.fs.phase === 'idle', null, { timeout: 5000 });
  assert(await ev(() => document.getElementById('btn-stop').hidden), 'やめたら消える');
  await ev(() => { window.__game.game.fs.phase = 'fight'; }); await p.waitForTimeout(300);
  assert(await ev(() => document.getElementById('btn-stop').hidden), 'ファイト中は出ない');
}, { width: 1100, height: 700 });
