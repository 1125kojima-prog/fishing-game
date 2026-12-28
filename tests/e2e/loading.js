// ロード画面: 重い js/models.js を待つあいだ出ていて、最初の1枚が描けたら消える。読み込みに失敗したら「もう一度」を出す
const { run } = require('./lib');
const test = viewport => run(`ロード画面（${viewport.width}×${viewport.height}）`, async (p, { assert }) => {
  const url = p.url(), wait = '.ld-wait', fail = '.ld-fail';
  await p.waitForSelector('#loading', { state: 'hidden', timeout: 30000 });
  // わざと止める・失敗させるので、エラーを数えない別のページで開く
  const q = await p.context().browser().newPage({ viewport }); let release; const held = new Promise(r => { release = r; });
  await q.route('**/js/models.js', async r => { await held; await r.continue(); });
  await q.goto(url, { waitUntil: 'commit' }); await q.waitForSelector(wait, { state: 'visible' });
  assert(!(await q.isVisible(fail)), '待っているあいだは失敗と出さない');
  assert(await q.evaluate(() => document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#loading') && [...document.querySelectorAll('#loading > *')].every(e => { const b = e.getBoundingClientRect(); return b.top >= 0 && b.bottom <= innerHeight; })), '画面をおおい、はみ出さない');
  if (process.env.SHOT) await q.screenshot({ path: `${process.env.SHOT}/loading_${viewport.width}.png` });
  release(); await q.waitForSelector('#loading', { state: 'hidden', timeout: 30000 }); await q.close();
  const x = await p.context().browser().newPage({ viewport }); await x.route('**/js/models.js', r => r.abort());
  await x.goto(url, { waitUntil: 'commit' }); await x.waitForSelector(fail, { state: 'visible', timeout: 30000 });
  if (process.env.SHOT) await x.screenshot({ path: `${process.env.SHOT}/failed_${viewport.width}.png` });
  await x.unroute('**/js/models.js'); await x.click('#loading button'); await x.waitForSelector('#loading', { state: 'hidden', timeout: 30000 });
}, viewport);
module.exports = async () => { await test({ width: 1100, height: 700 }); await test({ width: 844, height: 390 }); };
