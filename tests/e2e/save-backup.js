// 読めないセーブは別のキーに残してから新しく始める（#17）
const { run } = require('./lib');
module.exports = () => run('読めないセーブを残す', async (p, { ev, assert }) => {
  // 壊れたセーブを書き、ページを離れるときの自動保存で上書きされないよう、本来のキーへの保存だけ止めて再読み込み
  await ev(() => { const k = 'fishing-collection-v3', set = Storage.prototype.setItem; localStorage.removeItem(k + '-backup'); set.call(localStorage, k, '{こわれた');
    Storage.prototype.setItem = function (key, v) { if (key !== k) set.call(this, key, v); }; });
  await p.reload(); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 });
  assert(await ev(() => localStorage.getItem('fishing-collection-v3-backup') === '{こわれた'), '元の文字列がバックアップのキーに残る');
  assert(await ev(() => document.getElementById('message').textContent.includes('セーブが読めなかった')), '読めなかったことを知らせる');
}, { width: 1100, height: 700 });
