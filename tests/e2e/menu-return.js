// メニューから装備をかえたり、バッグを閉じたりしたら、メニューに戻る
const { run } = require('./lib');
module.exports = () => run('メニューに戻る', async (p, { ev, assert }) => {
  await ev(() => { const s = window.__game.state(); s.ownedRods.push('lure'); });
  const vis = id => ev(id => !document.getElementById(id).hidden, id);
  await p.click('#btn-menu'); await p.click('#tile-equip');
  await p.waitForFunction(() => !document.getElementById('tab-equip').hidden, null, { timeout: 5000 });
  await p.click('#equip-body .eq-card button');   // 竿の「かえる」
  await p.waitForFunction(() => !document.getElementById('bag-overlay').hidden, null, { timeout: 5000 });
  assert(!(await vis('menu')), 'バッグを開いている間はメニューを隠す');
  await p.click('#bag-body .bag-item:not(.equipped)');   // 別の竿を選ぶ
  await p.waitForFunction(() => document.getElementById('bag-overlay').hidden && !document.getElementById('menu').hidden && !document.getElementById('tab-equip').hidden, null, { timeout: 5000 });
  assert(await ev(() => window.__game.state().rod === 'lure' && document.getElementById('equip-body').textContent.includes('ゾディアス')), '選んだ竿がそうび画面に出る');
  // 服は何枚か選ぶので、選んでもバッグのまま。閉じるとそうび画面へ
  await p.click('#equip-body .eq-card:nth-child(4) button');
  await p.waitForFunction(() => !document.getElementById('bag-overlay').hidden, null, { timeout: 5000 });
  await p.click('#btn-bag-close');
  await p.waitForFunction(() => document.getElementById('bag-overlay').hidden && !document.getElementById('menu').hidden, null, { timeout: 5000 });
  // メニューのタイル「バッグ」から開いて閉じると、メニューの最初に戻る
  await p.click('#btn-menu-back'); await p.click('#tile-bag');
  await p.waitForFunction(() => !document.getElementById('bag-overlay').hidden, null, { timeout: 5000 });
  await p.click('#btn-bag-close');
  await p.waitForFunction(() => !document.getElementById('menu').hidden && document.getElementById('menu-panel').classList.contains('mode-hub'), null, { timeout: 5000 });
  // 画面右上のバッグボタンから開いたときは、閉じてもメニューは出ない
  await ev(() => { document.getElementById('menu').hidden = true; }); await p.click('#btn-bag'); await p.click('#btn-bag-close');
  assert(!(await vis('menu')), 'バッグボタンからはメニューに戻らない');
}, { width: 1100, height: 700 });
