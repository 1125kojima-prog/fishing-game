// 一人称⇄三人称: 右上のボタンで切りかえ。一人称ではキャラの体を隠し（ロッドだけ残す）、カメラが目の高さに来る
const { run } = require('./lib');
module.exports = () => run('一人称視点', async (p, { ev, assert }) => {
  const bodyShown = () => ev(() => { const P = GameRender3D.playerRig(); let n = 0; P.root.traverse(m => { if (!m.isMesh || !m.visible) return; for (let o = m; o; o = o.parent) if (o === P.rod) return; n++; }); return n; });
  await p.waitForTimeout(600);
  assert((await bodyShown()) > 5, '三人称ではキャラの体が見える');
  const camY3 = await ev(() => GameRender3D.cameraPos().y);
  assert((await ev(() => document.getElementById('btn-view').textContent)) === '三人称', 'ボタンは今の視点の名前');
  await p.click('#btn-view'); await p.waitForTimeout(800);
  assert(await ev(() => window.__game.state().fpv === true), '押すと一人称');
  assert((await ev(() => document.getElementById('btn-view').textContent)) === '一人称', 'ボタンの名前が変わる');
  assert((await bodyShown()) === 0, '一人称ではキャラの体を隠す');
  assert((await ev(() => GameRender3D.cameraPos().y)) < camY3, 'カメラが目の高さへ下がる');
  await p.click('#btn-view'); await p.waitForTimeout(800);
  assert((await bodyShown()) > 5, 'もう一度押すと三人称に戻る');
}, { width: 900, height: 500 });
