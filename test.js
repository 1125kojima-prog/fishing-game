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
const fi = D.FISH[0]; const r = C.recordCatch(s, fi, 20); assert(r.isNew && s.coins > 0);
assert(!C.recordCatch(s, fi, 10).isNew);
s.coins = 300; assert(C.buy(s, 'rod', 'lure') && !C.buy(s, 'rod', 'lure') && !C.buy(s, 'rod', 'fune'));
// 時間帯・天気で出現率が変わる／時間は一巡する
const st = C.newState(); st.location = 'harbor'; st.bait = 'mimizu';
const rate = (t, w) => { st.time = t; st.weather = w; let n = 0; for (let i = 0; i < 6000; i++) if (C.rollFish(st).id === 'mebaru') n++; return n; };
assert(rate('night', 'rainy') > rate('noon', 'sunny') * 2);
const t0 = st.time; for (let i = 0; i < 4; i++) C.advance(st); assert(st.time === t0);
console.log('OK', C.progress(s));
