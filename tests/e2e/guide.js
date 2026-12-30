// はじめの案内: なげる → 釣る → 売る → 買う を、できるまで1つずつ出す。古いセーブには出さない
const { run } = require('./lib');
const body = async (p, { ev, click, assert }) => {
  const shows = i => p.waitForFunction(i => document.getElementById('message').textContent === (GameCore.GUIDE[i] || ''), i, { timeout: 30000 });
  const quiet = () => ev(() => window.__game.app.say('', 0));   // 先に出ている知らせを片づける
  const fits = async () => assert(await ev(() => { const r = document.getElementById('message').getBoundingClientRect(); return r.width > 0 && r.left >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; }), '案内が画面に収まる');
  await quiet(); await shows(0); await fits();
  // なげる
  await ev(() => { const g = window.__game.game, A = g.area; for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) { const px = (x + 0.5) * 32, py = (y + 0.5) * 32; if (!A.isWaterPx(px, py) && A.findCastTarget(px, py, { x: 0, y: 1 }, 4)) { g.x = px; g.y = py; g.face = { x: 0, y: 1 }; return; } } });
  await p.waitForFunction(() => !document.getElementById('btn-action').hidden);
  await ev(() => window.__game.app.pressAction());
  assert(await ev(() => window.__game.game.fs.phase === 'retrieve' && window.__game.state().guide === 1), '投げると次へ');
  await quiet(); await shows(1); await fits();
  // 釣る
  await ev(() => { const fs = window.__game.game.fs; fs.phase = 'done'; fs.result = { type: 'caught', fish: GameData.FISH.find(f => f.locs.includes('sand')), size: 20 }; });
  await p.waitForFunction(() => window.__game.game.showoff); await ev(() => window.__game.app.endShowoff());
  await p.waitForFunction(() => document.getElementById('banner').hidden, null, { timeout: 15000 }); await quiet(); await shows(2);
  // 売る（再読み込みしても続きから）
  await ev(() => window.__game.app.save()); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 });
  await quiet(); await shows(2);
  await ev(() => window.__game.app.openSale(null)); await click('btn-sell-next'); await p.waitForFunction(() => document.getElementById('btn-sell-next').textContent === 'とじる'); await click('btn-sell-next');
  await quiet(); await shows(3); await fits();
  // 買う
  await ev(() => { const g = window.__game; g.state().coins = 1e6; g.switchArea('shop_in', GameWorld.areas.shop_in.shopCounter.x, GameWorld.areas.shop_in.shopCounter.y); });
  await p.waitForFunction(() => !document.getElementById('btn-shop').hidden); await click('btn-shop');
  await ev(() => [...document.querySelectorAll('#menu button')].find(b => !b.disabled && b.offsetParent && /^(買う|\+?10個|10)/.test(b.textContent.trim())).click());
  assert(await ev(() => window.__game.state().guide === GameCore.GUIDE.length && window.__game.state().coins < 1e6), '買うと案内は終わり');
  await ev(() => { document.getElementById('menu').hidden = true; }); await quiet(); await shows(4);
  // 案内のなかったころのセーブ
  await ev(() => { const s = window.__game.state(); delete s.guide; window.__game.app.save(); }); await p.reload({ waitUntil: 'load' }); await p.waitForFunction(() => window.__game && window.__game.app, null, { timeout: 15000 });
  assert(await ev(() => window.__game.state().guide === GameCore.GUIDE.length), '古いセーブには出さない');
};
module.exports = async () => { await run('はじめの案内（PC）', body); await run('はじめの案内（横向きスマホ）', body, { width: 844, height: 390 }); };
