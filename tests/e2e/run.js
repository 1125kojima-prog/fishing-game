// 画面テストをまとめて実行: node tests/e2e/run.js（または npm run e2e）。1つだけなら node tests/e2e/run.js ui
const all = { 'fishing-night': require('./fishing-night'), 'night-save': require('./night-save'), ui: require('./ui'), 'menu-town': require('./menu-town'), feel: require('./feel'), resume: require('./resume'), nibble: require('./nibble'), quest: require('./quest'), boat: require('./boat'), 'sale-landscape': require('./sale-landscape'), 'menu-return': require('./menu-return'), 'price-migrate': require('./price-migrate'), 'save-backup': require('./save-backup'), day: require('./day'), jiai: require('./jiai'), nushi: require('./nushi'), shoal: require('./shoal'), 'reel-dir': require('./reel-dir'), 'map-landscape': require('./map-landscape'), 'map-roulette': require('./map-roulette'), 'cast-front': require('./cast-front'), 'bigboat-return': require('./bigboat-return'), 'tip-once': require('./tip-once'), 'portrait-menu': require('./portrait-menu'), fpv: require('./fpv'), 'fight-lat': require('./fight-lat'), 'fight-gauge': require('./fight-gauge'), 'root-dive': require('./root-dive') };
(async () => {
  const pick = process.argv.slice(2), names = pick.length ? pick : Object.keys(all);
  for (const n of names) { if (!all[n]) { console.error('ない: ' + n); process.exitCode = 1; continue; } await all[n](); }
  if (process.exitCode) console.error('画面テストに失敗あり'); else console.log('e2e ALL OK');
})();
