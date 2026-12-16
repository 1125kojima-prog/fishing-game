// 今日の依頼: 掲示板に出る / 釣ると進んで達成（コイン・メッセージ）/ プロフィールに次のごほうび
const { run } = require('./lib');
module.exports = () => run('今日の依頼とランクのごほうび', async (p, { ev, assert }) => {
  await ev(() => { const g = window.__game.game; g.x = g.area.bulletin ? (g.area.bulletin.c + 0.5) * 32 : g.x; g.y = g.area.bulletin ? (g.area.bulletin.r + 2) * 32 : g.y; });
  await p.waitForFunction(() => !document.getElementById('btn-bulletin').hidden, null, { timeout: 8000 });
  await p.click('#btn-bulletin');
  const txt = await ev(() => document.getElementById('bulletin-body').textContent);
  assert(txt.includes('今日の依頼') && txt.includes('ごほうび'), '掲示板に依頼: ' + txt.slice(0, 60));
  await p.click('#btn-bulletin-close');
  // 依頼の魚を釣った → 達成してコインが入る（見せびらかしのあとに知らせが出る）
  const before = await ev(() => { const s = window.__game.state(), f = GameData.FISH.find(x => x.id === 'aji');
    s.quests = [{ id: 't', type: 'count', loc: 'sand', fish: 'aji', n: 1, got: 0, coins: 123, exp: 45, done: false }]; s.questDay = s.day; s.location = 'sand';
    const g = window.__game.game; Object.assign(g.fs, { phase: 'done', result: { type: 'caught', fish: f, size: f.size[1] } }); return s.coins; });
  await p.waitForFunction(b => window.__game.state().quests[0].done && window.__game.state().coins >= b + 123, before, { timeout: 8000 });
  assert(await ev(() => window.__game.state().bonusExp === 45), '経験値が入る');
  await ev(() => window.__game.app.endShowoff());
  await p.waitForFunction(() => !document.getElementById('banner').hidden && document.getElementById('banner').textContent.includes('依頼たっせい'), null, { timeout: 8000 });
  await ev(() => { document.getElementById('banner').hidden = true; });
}, { width: 1100, height: 700 });
