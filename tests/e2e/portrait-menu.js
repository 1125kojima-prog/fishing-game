// 縦画面（幅360px）のメニュー: 文字が1字ずつ折り返さない
const { run } = require('./lib');
module.exports = () => run('縦画面のメニュー', async (p, { ev, assert }) => {
  await ev(() => document.getElementById('btn-menu').click()); await p.waitForTimeout(400);
  const wrapped = await ev(() => [...document.querySelectorAll('#menu-profile .mp-row span')].filter(e => e.getBoundingClientRect().height > parseFloat(getComputedStyle(e).fontSize) * 2).map(e => e.textContent));
  assert(wrapped.length === 0, 'プロフィールの項目名が折り返さない: ' + wrapped);
  await ev(() => document.querySelector('#menu-grid button').click()); await p.waitForTimeout(400);
  const w = await ev(() => Math.min(...[...document.querySelectorAll('.eq-text')].map(e => e.getBoundingClientRect().width)));
  assert(w > 180, 'そうびの説明の幅が十分ある: ' + w);
}, { width: 360, height: 740 });
