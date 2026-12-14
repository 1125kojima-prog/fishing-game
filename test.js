const D = require('./js/data.js'); const C = require('./js/core.js');
const assert = require('assert');
// データ整合性
const ids = new Set();
for (const f of D.FISH) {
  assert(!ids.has(f.id), 'dup ' + f.id); ids.add(f.id);
  f.locs.forEach(l => assert(D.LOCATIONS.find(x => x.id === l), f.id + ' loc ' + l));
  f.baits.forEach(b => assert(D.BAITS.find(x => x.id === b), f.id + ' bait ' + b));
  assert(f.size[0] < f.size[1], f.id + ' size');
}
D.LOCATIONS.forEach(l => assert(D.FISH.some(f => f.locs.includes(l.id)), 'empty ' + l.id));
// 場所ごとに釣れる魚が変わる
const s = C.newState();
for (const l of D.LOCATIONS) {
  s.location = l.id;
  const got = new Set(); for (let i = 0; i < 3000; i++) got.add(C.rollFish(s).id);
  console.log(l.name, [...got].length, '種');
  got.forEach(id => assert(D.FISH.find(f => f.id === id).locs.includes(l.id)));
}
// 餌で出現率が変わる
s.location = 'lake'; const cnt = b => { s.bait = b; let n = 0; for (let i = 0; i < 5000; i++) if (C.rollFish(s).id === 'bass') n++; return n; };
assert(cnt('worm') > cnt('mimizu') * 1.5);
// 竿の制限・購入・図鑑
s.location = 'offshore'; assert(!C.canFish(s));
const fi = D.FISH[0]; const r = C.recordCatch(s, fi, 20); assert(r.isNew && s.coins === 0 && s.cooler.length === 1);
const sold = C.sellAll(s); assert(sold.total === r.coins && s.coins === r.coins && s.cooler.length === 0 && sold.items.length === 1);
assert(!C.recordCatch(s, fi, 10).isNew);
s.coins = 300; assert(C.buy(s, 'rod', 'lure') && !C.buy(s, 'rod', 'lure') && !C.buy(s, 'rod', 'fune'));
// 時間帯・天気で出現率が変わる／時間は一巡する
const st = C.newState(); st.location = 'harbor'; st.bait = 'mimizu';
const rate = (t, w) => { st.time = t; st.weather = w; let n = 0; for (let i = 0; i < 6000; i++) if (C.rollFish(st).id === 'mebaru') n++; return n; };
assert(rate('night', 'rainy') > rate('noon', 'sunny') * 2);
const t0 = st.time; for (let i = 0; i < 4; i++) C.advance(st); assert(st.time === t0);
console.log('OK', C.progress(s));

// ---- リール操作のシミュレーション ----
const F = require('./js/fishing.js'), Wd = require('./js/world.js');
function sim(botV, fish, rodId = 'lure', seed = 1) {
  let a = seed; const rng = () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const s2 = C.newState(); s2.rod = rodId; s2.location = fish.locs[0]; s2.bait = fish.baits[0];
  const fs = F.create(); F.begin(fs, s2, 6);
  fs.phase = 'fight'; Object.assign(fs, { fish, size: fish.size[0] + (fish.size[1] - fish.size[0]) * 0.5, fishDist: 6, maxDist: 9, tension: 0.2, mode: 'calm', modeT: 3 });
  for (let t = 0; t < 120 * 60 && fs.phase === 'fight'; t += 1 / 60) F.update(fs, s2, botV(fs), 1 / 60, rng);
  return fs.result ? fs.result.type : 'timeout';
}
const vm = F.vmax(C.byId(D.RODS, 'lure'));
const skilled = fs => fs.mode === 'run' ? vm * 0.4 : vm * 0.9;
const results = f => { const r = {}; for (let i = 1; i <= 40; i++) { const k = sim(skilled, f, 'lure', i); r[k] = (r[k] || 0) + 1; } return r; };
const easy = results(D.FISH.find(f => f.id === 'bluegill')), mid = results(D.FISH.find(f => f.id === 'bass'));
console.log('上手い巻き方', 'ブルーギル', easy, 'バス', mid);
assert((easy.caught || 0) >= 35 && (mid.caught || 0) >= 25);
assert(sim(() => 3, D.FISH.find(f => f.id === 'bass')) === 'break');   // 巻きっぱなしは切れる
assert(sim(() => 0, D.FISH.find(f => f.id === 'bass')) === 'slack');   // 巻かなさすぎてもたるんで切れる
const bass = D.FISH.find(f => f.id === 'bass'); let cut = 0; // 暴れている最中も速度を落とさないと切れる
for (let i = 1; i <= 20; i++) if (sim(() => vm * 0.9, bass, 'lure', i) === 'break') cut++;
console.log('暴れても巻き続けた時に切れた回数', cut, '/ 20'); assert(cut >= 15);
// 餌の誘い方
const lure = D.BAITS.find(b => b.id === 'minnow'), live = D.BAITS.find(b => b.id === 'mimizu');
assert(F.biteFactor(lure, 1) > F.biteFactor(lure, 0) && F.biteFactor(live, 0) > F.biteFactor(live, 2));
// ワールド
assert(Wd.zoneAtPx(10.5 * 32, 13.5 * 32) === 'lake' && Wd.zoneAtPx(8.5 * 32, 2.5 * 32) === 'stream');
assert(Wd.canStand(Wd.spawn.x, Wd.spawn.y, 'foot') && !Wd.canStand(Wd.spawn.x, Wd.spawn.y, 'boat'));
Wd.createBoats().forEach(b => assert(Wd.canStand(b.x, b.y, 'boat'), 'boat ' + b.id));
const tgt = Wd.findCastTarget(28.5 * 32, 14.5 * 32, { x: 1, y: 0 }, 8); assert(tgt && tgt.zone === 'harbor'); // 砂浜から海へ
const far = Wd.findCastTarget(32.5 * 32, 14.5 * 32, { x: 1, y: 0 }, 8); assert(far && far.zone === 'harbor'); // 沖(o)には届かない
assert(Wd.findCastTarget(Wd.BIG_BOAT.x, Wd.BIG_BOAT.y, { x: -1, y: 0 }, 8, true).zone === 'offshore');   // 大型ボートなら沖
assert(Wd.canStand(Wd.WAYPOINTS.find(w => w.id === 'beach').x, 14.5 * 32, 'foot') && !Wd.canStand(30 * 32, 14.5 * 32, 'foot') && !Wd.canStand(30 * 32, 14.5 * 32, 'boat'));
const zones = new Set(); for (let r = 0; r < Wd.H; r++) for (let c = 0; c < Wd.W; c++) { const z = Wd.zoneAtPx(c * 32 + 1, r * 32 + 1); if (z) zones.add(z); }
assert(zones.size === 4);
console.log('OK world/fishing');

// ---- 1日=10分の時計 / ホテル / ワープ ----
const sc = C.newState(); assert(sc.clock === 6 && sc.day === 1 && sc.time === 'morning');
let evs = 0; for (let t = 0; t < 600; t += 0.5) { const e = C.tick(sc, 0.5); if (e.slotChanged) evs++; if (C.isNight(sc)) break; }
console.log('夜になった時刻', C.clockText(sc), 'スロット切替', evs);
assert(C.isNight(sc) && sc.clock >= 19 && sc.clock < 19.1);
C.sleep(sc); assert(sc.day === 2 && sc.time === 'morning' && sc.clock === 6);
assert(C.slotOf(23) === 'night' && C.slotOf(2) === 'night' && C.slotOf(12) === 'noon');
Wd.WAYPOINTS.forEach(w => assert(Wd.canStand(w.x, w.y, 'foot'), 'wp ' + w.id));
assert(!Wd.canStand(23.5 * 32, 5.5 * 32, 'foot'), 'hotel is solid');
console.log('OK clock/waypoints');

// ---- 掲示板の広告 ----
const sad = C.newState(); C.rollAd(sad, () => 0.1); assert(sad.ad === 'bigboat'); C.rollAd(sad, () => 0.9); assert(sad.ad === null);
let ads = 0; for (let i = 0; i < 1000; i++) { C.rollAd(sad, Math.random); if (sad.ad) ads++; } console.log('広告が出る割合', ads / 1000); assert(ads > 250 && ads < 450);
assert(Wd.canStand(Wd.spawn.x, Wd.spawn.y, 'foot') && !Wd.canStand((Wd.BULLETIN.c + 0.5) * 32, (Wd.BULLETIN.r + 0.5) * 32, 'foot'), 'board is solid');
assert(C.BIGBOAT_FEE === 300);
console.log('OK ad');
