// 夜に戻って売ったあと、一日のふり返りと明日の天気予報を出し、「眠る」で朝になると予報どおりの天気（#21）
const { run } = require('./lib');
module.exports = () => run('一日のふり返りと天気予報', async (p, { ev, assert }) => {
  await ev(() => { const s = window.__game.state(), f = GameData.FISH.find(x => x.id === 'aji'); GameCore.recordCatch(s, f, 21); });
  await ev(() => { const s = window.__game.state(); s.clock = 18.99; });
  await p.waitForFunction(() => !document.getElementById('sell-overlay').hidden, null, { timeout: 30000 });
  await ev(() => document.getElementById('btn-sell-next').click());   // 1匹目 → 合計
  await p.waitForTimeout(600); await ev(() => document.getElementById('btn-sell-next').click());   // 合計 → とじる
  await p.waitForFunction(() => !document.getElementById('day-overlay').hidden, null, { timeout: 15000 });
  const d = await ev(() => ({ text: document.getElementById('day-body').textContent, day: window.__game.state().day, w: window.__game.state().nextWeather }));
  assert(d.text.includes('1匹') && d.text.includes('マアジ') && d.text.includes('明日の朝は'), 'ふり返りの中身: ' + d.text);
  await ev(() => document.getElementById('btn-day-sleep').click());
  await p.waitForFunction(day => window.__game.state().day === day + 1, d.day, { timeout: 15000 });
  assert(await ev(w => window.__game.state().weather === w && window.__game.state().today.count === 0, d.w), '朝は予報どおりの天気で、今日の数は0から');
}, { width: 1100, height: 700 });
