// 画面テストの共通部品: ブラウザ（Playwright の chromium）で index.html を開き、ゲームの中身を直接さわって確かめる
// ゲームは window.__game（main.js）から: game / state() / app / switchArea / startShowoff / finishEvent / startEvent
const path = require('path'), assert = require('assert');
let chromium;
try { ({ chromium } = require('playwright')); }
catch (e) { console.error('playwright が見つからない。npm i -D playwright && npx playwright install chromium（入っている環境ならそのまま動く）'); process.exit(2); }
const INDEX = 'file://' + path.resolve(__dirname, '../../index.html');

// fn(page, tools) を実行。ページのエラーが1つでも出たら失敗
async function run(name, fn, { shadow, ...viewport } = { width: 1100, height: 700 }) {   // 影は重くて時間切れになりやすいので、shadow: true の画面テストだけ入れる
  const t0 = Date.now(), b = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
  let p;
  try {
    p = await b.newPage({ viewport }); const errs = [];
    p.on('pageerror', e => errs.push(e.message)); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
    await p.goto(INDEX + (shadow ? '' : '?shadow=0')); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 }); await p.waitForTimeout(800);
    const ev = (f, a) => p.evaluate(f, a), vis = id => ev(i => !document.getElementById(i).hidden, id), click = id => ev(i => document.getElementById(i).click(), id);
    await fn(p, { ev, vis, click, assert });
    assert.deepStrictEqual(errs, [], 'ページのエラー');
    console.log(`ok   ${name} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
  } catch (e) {
    console.error(`FAIL ${name}: ${e.message}`); process.exitCode = 1;
    // 失敗したときの画面を残す（GitHub Actions が test-results/ を保存する）
    try { require('fs').mkdirSync('test-results', { recursive: true }); await p.screenshot({ path: 'test-results/' + name.replace(/[^\wぁ-んァ-ヶ一-龠]+/g, '_') + '.png' }); } catch (e2) { /* 撮れなくても失敗は失敗 */ }
  }
  finally { await b.close(); }
}
module.exports = { run, assert };
