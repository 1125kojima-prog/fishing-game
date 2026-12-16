// 主（#20）: 釣ると知らせと称号が出て、図鑑の「主の図鑑」に載る。掲示板にうわさが出る
const { run } = require('./lib');
module.exports = () => run('エリアの主', async (p, { ev, assert }) => {
  assert(await ev(() => { window.__game.app.renderBulletin(); return document.getElementById('bulletin-body').textContent.includes('主のうわさ'); }), '掲示板に主のうわさ');
  await ev(() => { const n = GameData.NUSHI.list.find(x => x.id === 'sand'), g = window.__game.game;
    Object.assign(g.fs, { phase: 'done', result: { type: 'caught', fish: GameCore.nushiFish(n), size: 101 } }); });
  await p.waitForFunction(() => !!window.__game.game.showoff, null, { timeout: 10000 });
  await ev(() => window.__game.app.endShowoff());
  await p.waitForFunction(() => document.getElementById('banner').textContent.includes('主'), null, { timeout: 10000 });
  const s = await ev(() => ({ nushi: window.__game.state().nushi.sand, book: !!window.__game.state().book.shimaaji, banner: document.getElementById('banner').textContent }));
  assert(s.nushi && s.nushi.size === 101 && s.book && s.banner.includes('砂浜の主'), '釣ると記録・知らせ: ' + JSON.stringify(s));
  await ev(() => { document.getElementById('banner').hidden = true; window.__game.app.openMenu('book'); document.querySelector('.bc-book[data-loc="nushi"]').click(); });
  const names = await ev(() => [...document.querySelectorAll('.book-card .bk-name')].map(x => x.textContent)), total = await ev(() => GameData.NUSHI.list.length);
  assert(names.length === total && names.includes('砂浜の主・大シマアジ') && names.filter(x => x === '？？？').length === names.length - 1, '主の図鑑: ' + names);
}, { width: 1100, height: 700 });
