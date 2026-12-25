// node test.js  （ロジックのテスト。画面は別）
const assert = require('assert');
const D = require('./js/data.js'), C = require('./js/core.js'), F = require('./js/fishing.js');
const W = require('./js/world.js'), Tn = require('./js/tournament.js');

// ---- データ整合性 ----
const ids = new Set();
for (const f of D.FISH) {
  assert(!ids.has(f.id), 'dup ' + f.id); ids.add(f.id);
  f.locs.forEach(l => assert(D.LOCATIONS.find(x => x.id === l), f.id + ' loc ' + l));
  f.baits.forEach(b => assert(D.BAITS.find(x => x.id === b), f.id + ' bait ' + b));
  assert(f.size[0] < f.size[1] && f.times && f.weather, f.id);
}
D.LOCATIONS.forEach(l => assert(D.FISH.some(f => f.locs.includes(l.id)), 'empty ' + l.id));
console.log('魚', D.FISH.length, '種 / 餌', D.BAITS.length, '種');

// ---- 場所・餌・時間帯・天気で釣れる魚が変わる ----
const s = C.newState();
for (const l of D.LOCATIONS) {
  s.location = l.id; const got = new Set(); for (let i = 0; i < 4000; i++) got.add(C.rollFish(s).id);
  got.forEach(id => assert(D.FISH.find(f => f.id === id).locs.includes(l.id)));
}
s.location = 'stream'; const cnt = b => { s.bait = b; let n = 0; for (let i = 0; i < 5000; i++) if (C.rollFish(s).id === 'bass') n++; return n; };
assert(cnt('worm') > cnt('mimizu') * 1.5);
const st = C.newState(); st.location = 'sand'; st.bait = 'mimizu';
const rate = (t, w) => { st.time = t; st.weather = w; let n = 0; for (let i = 0; i < 6000; i++) if (C.rollFish(st).id === 'mebaru') n++; return n; };
assert(rate('night', 'rainy') > rate('noon', 'sunny') * 2);

// ---- 竿・売却・購入・図鑑 ----
s.location = 'offshore'; s.rod = 'keiryu'; assert(C.canFish(s));
const fi = D.FISH[0]; const r = C.recordCatch(s, fi, 20); assert(r.isNew && s.coins === 0 && s.cooler.length === 1);
const sold = C.sellAll(s); assert(sold.total === r.coins && s.coins === r.coins && s.cooler.length === 0 && sold.items.length === 1);
assert(!C.recordCatch(s, fi, 10).isNew);
s.coins = 300 * D.PRICE_SCALE; assert(C.buy(s, 'rod', 'lure') && !C.buy(s, 'rod', 'lure') && !C.buy(s, 'rod', 'fune'));

// ---- リール操作のシミュレーション ----
function sim(botV, fish, rodId = 'lure', seed = 1) {
  let a = seed; const rng = () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296;
  const s2 = C.newState(); s2.rod = rodId; s2.location = fish.locs[0]; s2.bait = fish.baits[0];
  const fs = F.create(); F.begin(fs, s2, 6);
  Object.assign(fs, { phase: 'fight', fish, size: fish.size[0] + (fish.size[1] - fish.size[0]) * 0.5, fishDist: 6, maxDist: 9, tension: 0.5, danger: 0, mode: 'calm', modeT: 3 });
  for (let t = 0; t < 120 * 60 && fs.phase === 'fight'; t += 1 / 60) F.update(fs, s2, botV(fs), 1 / 60, rng);
  return fs.result ? fs.result.type : 'timeout';
}
const vm = F.vmax(C.byId(D.RODS, 'lure')), bass = D.FISH.find(f => f.id === 'bass');
const tally = (v, f = bass) => { const o = {}; for (let i = 1; i <= 40; i++) { const k = sim(v, f, 'lure', i); o[k] = (o[k] || 0) + 1; } return o; };
const skilled = tally(fs => fs.mode === 'run' ? vm * 0.4 : vm * 0.9), casual = tally(() => vm * 0.9);
console.log('上手い巻き方', skilled, '/ 普通に巻き続ける', casual, '/ 全力', tally(() => 3), '/ 巻かない', tally(() => 0));
assert(skilled.caught >= 35 && casual.caught >= 30);             // 優しめ: 普通に巻けば釣れる
assert(tally(() => 3).break === 40 && tally(() => 0).slack === 40); // 極端な操作は切れる
const lure = D.BAITS.find(b => b.id === 'minnow'), live = D.BAITS.find(b => b.id === 'mimizu');
assert(F.biteFactor(lure, 1) > F.biteFactor(lure, 0) && F.biteFactor(live, 0) > F.biteFactor(live, 2));

// ---- エリア（別マップ）----
assert(W.order.length === 7);
for (const id of W.order) {
  const a = W.areas[id];
  a.waypoints.forEach(w => assert(a.canStand(w.x, w.y, 'foot'), id + ' wp ' + w.id));
  a.waypoints.forEach((w, i) => a.waypoints.slice(i + 1).forEach(q => assert(Math.hypot(w.c - q.c, w.r - q.r) >= 4, id + ' wp 重なり ' + w.name + '/' + q.name)));   // 地図で2つ重ならない
  a.createBoats().forEach(b => assert(a.canStand(b.x, b.y, 'boat'), id + ' boat ' + b.id));
  assert(a.spawn && a.canStand(a.spawn.x, a.spawn.y, 'foot'), id + ' spawn');
  assert(a.W >= 160 && a.H >= 120, id + ' is big'); assert(a.waypoints.length >= 5, id + ' waypoints');
}
W.START_WAYPOINTS.forEach(id => assert(W.allWaypoints.find(w => w.id === id), 'start wp ' + id));
assert(new Set(W.allWaypoints.map(w => w.id)).size === W.allWaypoints.length, 'unique wp ids');
assert(W.areas.stream.boatSpots.length >= 2 && W.areas.amazon.boatSpots.length >= 2 && W.areas.sand.boatSpots.length === 0);
// 各エリアの入口から水に向かって投げられる
for (const id of ['stream', 'amazon', 'sand', 'tropical']) {
  const a = W.areas[id], g = a.spawn; let ok = 0;
  for (let k = 0; k < 16; k++) { const t = a.findCastTarget(g.x, g.y, { x: Math.cos(k * Math.PI / 8), y: Math.sin(k * Math.PI / 8) }, 8); if (t) { ok++; assert(D.LOCATIONS.find(l => l.id === t.zone), id + ' zone ' + t.zone); } }
  assert(ok > 0, id + ' gate has water nearby');
}
// 砂浜: 沖には陸からは届かず、大型ボートなら届く
const sand = W.areas.sand, bb = sand.bigBoat;
assert(sand.tileAtPx(bb.x, bb.y) === 'o' && sand.findCastTarget(bb.x, bb.y, { x: -1, y: 0 }, 8, true).zone === 'offshore');
for (let y = 3; y < 135; y += 4) for (let x = 3; x < 235; x += 4) { if (!sand.canStand(x * 32, y * 32, 'foot')) continue; for (const f of [{ x: 1, y: 0 }, { x: 0.7, y: 0.7 }, { x: 0.7, y: -0.7 }]) { const t = sand.findCastTarget(x * 32, y * 32, f, 8); assert(!t || t.zone !== 'offshore'); } }
// ゾーンが想定どおり
const zonesOf = id => new Set(Object.values(W.areas[id].zones));
assert(zonesOf('stream').has('stream') && zonesOf('amazon').has('amazon') && zonesOf('tropical').has('tropical') && zonesOf('sand').has('sand'));
// 同じ地図が毎回できる（シード固定）
assert(JSON.stringify(require('./js/world.js').areas.amazon.grid) === JSON.stringify(W.areas.amazon.grid));

// ---- 1日=10分の時計 / ホテル ----
const sc = C.newState(); assert(sc.clock === 6 && sc.day === 1 && sc.time === 'morning');
let evs = 0; for (let t = 0; t < 600; t += 0.5) { const e = C.tick(sc, 0.5); if (e.slotChanged) evs++; if (C.isNight(sc)) break; }
assert(C.isNight(sc) && sc.clock >= 19 && sc.clock < 19.1);
C.sleep(sc); assert(sc.day === 2 && sc.time === 'morning' && sc.clock === 6);
assert(C.slotOf(23) === 'night' && C.slotOf(2) === 'night' && C.slotOf(12) === 'noon');
for (const id of W.order) { const A = W.areas[id]; assert(!A.canStand((A.hotel.c + 0.5) * 32, (A.hotel.r + 0.5) * 32, 'foot'), id + ' hotel is solid'); assert(!A.canStand((A.bulletin.c + 0.5) * 32, (A.bulletin.r + 0.5) * 32, 'foot'), id + ' board is solid'); assert(A.canStand(A.home.x, A.home.y, 'foot'), id + ' home'); assert(!A.canStand((A.shop.c + 0.5) * 32, (A.shop.r + 0.5) * 32, 'foot') && A.canStand(A.shopDoor.x, A.shopDoor.y, 'foot') && A.canStand(A.hotelDoor.x, A.hotelDoor.y, 'foot'), id + ' shop'); }
// 建物の中: 出入口・家具の前に立てる
for (const A of Object.values(W.interiors)) { assert(A.canStand(A.spawn.x, A.spawn.y, 'foot'), A.id + ' spawn'); A.spots.forEach(s => assert(A.canStand(s.x, s.y, 'foot') || A.canStand(s.x, s.y - 16, 'foot'), A.id + ' spot ' + s.label)); if (A.counter) assert(A.canStand(A.counter.x, A.counter.y, 'foot')); if (A.shopCounter) assert(A.canStand(A.shopCounter.x, A.shopCounter.y, 'foot')); }

// ---- 掲示板の広告 ----
const sad = C.newState();
C.rollAd(sad, () => 0.1); assert(sad.ad && sad.ad.type === 'bigboat'); C.rollAd(sad, () => 0.9); assert(sad.ad === null);
sad.bonusExp = 99999; sad.worldRank = 12; const kinds = new Set(), areas = new Set(); let ads = 0;
for (let i = 0; i < 3000; i++) { C.rollAd(sad); if (sad.ad) { ads++; if (sad.ad.type === 'tourney') { kinds.add(sad.ad.kind); areas.add(sad.ad.area); assert(C.TOURNEY_AREAS.includes(sad.ad.area)); } } }
assert(ads / 3000 > 0.33 && ads / 3000 < 0.47 && kinds.size === 2 && areas.size === 7, '広告の出方');

// ---- 釣り大会（ボットと競う）----
for (const kind of ['size', 'count']) {
  const ev = Tn.create({ kind, area: 'sand', zones: ['sand'], weather: 'sunny' });
  assert(ev.bots.length === 4 && ev.end - ev.start === 12 && new Set(ev.bots.map(b => b.name)).size === 4);
  Tn.tickBots(ev, 12); const mid = ev.bots.map(b => b.catches.length);
  for (let h = 12; h <= 18.5; h += 0.25) Tn.tickBots(ev, h);
  const n = ev.bots.map(b => b.catches.length);
  assert(n.every((x, i) => x >= mid[i]) && n.every(x => x >= 3 && x <= 14), '半日でボットが釣る数 ' + n);
  const before = JSON.stringify(ev.bots); Tn.tickBots(ev, 30); assert(JSON.stringify(ev.bots) === before, '終了時刻を過ぎたら増えない');
  ev.bots.forEach(b => b.catches.forEach(c => { const f = D.FISH.find(x => x.id === c.id); assert(f.locs.includes('sand') && c.size >= f.size[0] && c.size <= f.size[1]); }));
  const fish = D.FISH.find(f => f.id === 'aji'); Tn.recordPlayer(ev, fish, 28); Tn.recordPlayer(ev, fish, 25);
  const rows = Tn.ranking(ev);
  assert(rows.length === 5 && rows.map(r => r.rank).join() === '1,2,3,4,5' && rows.every((r, i) => i === 0 || rows[i - 1].score >= r.score) && rows.filter(r => r.isPlayer).length === 1);
  console.log('大会', kind, rows.map(r => `${r.rank}位${r.name}${r.score}`).join(' '));
}
const fx = D.FISH.find(f => f.id === 'aji'); assert(Tn.sizeScore(fx, fx.size[1]) === 100);
assert(Tn.scoreOf('count', [{ id: 'aji', size: 20 }, { id: 'aji', size: 21 }]) === 2);
assert(Tn.scoreOf('size', [1, 2, 3, 4].map(() => ({ id: 'aji', size: fx.size[1] }))) === 300, 'サイズ点は上位3匹');
const PS = D.PRICE_SCALE; assert(PS === 20 && Tn.prizeFor(1) === 1000 * PS && Tn.prizeFor(2) === 500 * PS && Tn.prizeFor(3) === 250 * PS && Tn.prizeFor(5) === 100 * PS, '賞金は20倍');


// レア度が高い道具ほど、同じ操作で大物を寄せやすい
{ const fish = D.FISH.slice().sort((a, b) => b.difficulty - a.difficulty)[0];
  const run = (rodId, reelId) => { let won = 0; for (let k = 0; k < 200; k++) { const st = Object.assign(C.newState(), { rod: rodId, reel: reelId });
      const fs = { phase: 'fight', rod: D.RODS.find(r => r.id === rodId), reel: D.REELS.find(r => r.id === reelId), fish, size: fish.size[1], fishDist: 6, maxDist: 9, tension: 0.5, danger: 0, mode: 'calm', modeT: 2 };
      let seed = k + 1; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 4000 && fs.phase === 'fight'; i++) F.update(fs, st, 0.3, 0.05, rng);   // ゆっくり巻くだけの雑な操作
      if (fs.result && fs.result.type === 'caught') won++; } return won; };
  const low = run('fune', 'basic'), high = run('ryujin', 'ginrei');
  assert(F.ease({ rod: D.RODS.find(r => r.id === 'ryujin'), reel: D.REELS.find(r => r.id === 'ginrei') }) === 1, 'ease max');
  console.log('rare gear catch', low, '->', high); assert(high > low, 'legendary gear lands big fish more often ' + low + ' -> ' + high); }

// 毎日の依頼とランクのごほうび（#8）
{ const Q = require('./js/quest.js'); let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const s = C.newState(); assert(Q.ensure(s, rng) && s.quests.length === 3 && s.quests.every(q => !q.done && q.coins > 0 && q.exp > 0), '依頼が3件出る');
  const old = JSON.parse(JSON.stringify(C.newState())); delete old.quests; delete old.bonusExp; delete old.questDay; assert(Q.ensure(old, rng) && old.quests.length === 3 && old.bonusExp === 0, '古いセーブ（quests なし）でも動く');
  assert(!Q.ensure(s, rng), '同じ日は出し直さない'); s.day++; assert(Q.ensure(s, rng), '朝（日が変わる）に出し直す');
  // 1日（10〜15匹）で届く: 必要な釣果の見積もりが上限以内、場所はその魚が釣れる場所、文に場所が出る（#11）
  const sim = (q0, t0, tries, rng) => { let ok = 0;   // 条件をそろえて15匹釣る日を、tries 回シミュレーションして、達成した割合
    for (let i = 0; i < tries; i++) { const q = Object.assign({}, q0, { got: 0, done: false }), f = q.fish && D.FISH.find(x => x.id === q.fish);
      const st = Object.assign({}, t0, { location: q.loc, bait: f ? (t0.ownedBaits.find(id => (D.BAITS.find(b => b.id === id) || {}).family && f.baits.includes(D.BAITS.find(b => b.id === id).family))) : 'mimizu', time: f ? f.times[0] : 'noon', weather: f ? f.weather[0] : 'sunny' });
      for (let k = 0; k < 15 && !q.done; k++) { const fi = C.rollFish(st, rng), size = C.rollSize(fi, rng); const t1 = { quests: [q], questDay: 0, day: 0, bonusExp: 0, coins: 0, book: {}, ownedClothes: [], rankSeen: 99 }; Q.onCatch(t1, fi, size, q.loc); } if (q.done) ok++; } return ok / tries; };
  const rate = { count: [], size: [], rarity: [] };
  for (let k = 0; k < 120; k++) { const t = C.newState(); t.day = k + 1; t.bonusExp = [0, 700, 2400, 5100, 9000, 14000][k % 6]; t.worldRank = 12; Q.ensure(t, rng);
    assert(t.quests.length === 3, '3件');
    t.quests.forEach(q => { const txt = Q.describe(q), L = D.LOCATIONS.find(l => l.id === q.loc).name; assert(txt.includes(L), '依頼の文に場所が出る: ' + txt);
      assert(C.areaUnlocked(t, q.loc), '行けない場所の依頼は出さない');
      if (q.type !== 'rarity') { const f = D.FISH.find(x => x.id === q.fish); assert(f && f.locs.includes(q.loc), 'その場所で釣れる魚'); assert(q.hint && q.hint.bait && q.hint.time, 'ヒントがある');
        if (q.type === 'size') assert(q.minSize >= f.size[0] && q.minSize < f.size[1], 'サイズの目標が範囲内'); }
      assert(q.need > 0 && q.need <= 15, '必要な釣果の目安が1日で届く範囲: ' + txt + ' → ' + q.need + '匹');
      if (k < 30) rate[q.type].push(sim(q, t, 30, rng)); }); }
  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;
  console.log('1日15匹で達成できる割合（条件をそろえたとき）', Object.keys(rate).map(k => k + ' ' + Math.round(avg(rate[k]) * 100) + '%').join(' '));
  Object.keys(rate).forEach(k => assert(avg(rate[k]) >= 0.5, k + ' の依頼が1日で届きにくい ' + avg(rate[k])));
  // 達成するとコインと経験値
  const u = C.newState(); u.quests = [{ id: 'a', type: 'count', loc: 'harbor', fish: 'aji', n: 2, got: 0, coins: 100, exp: 50, done: false }, { id: 'b', type: 'size', loc: 'harbor', fish: 'aji', n: 1, got: 0, minSize: 30, coins: 70, exp: 20, done: false }]; u.questDay = u.day; u.bonusExp = 0;
  const aji = D.FISH.find(f => f.id === 'aji'), r0 = C.anglerRank(u).exp;
  let o = Q.onCatch(u, aji, 25, 'harbor'); assert(o.done.length === 0 && u.quests[0].got === 1 && u.coins === 0, '1匹目では未達成');
  o = Q.onCatch(u, aji, 31, 'harbor'); assert(o.done.length === 2 && u.coins === 170 && u.bonusExp === 70 && C.anglerRank(u).exp === r0 + 70, '達成でコインと経験値');
  assert(Q.onCatch(u, aji, 40, 'harbor').done.length === 0 && u.coins === 170, '達成した依頼は二度もらえない');
  // ランクで買える道具
  const kohaku = D.RODS.find(r => r.id === 'kohaku'), ryujin = D.RODS.find(r => r.id === 'ryujin'), v = C.newState(); v.coins = 9999999;
  assert(!C.buy(v, 'rod', 'kohaku') && v.coins === 9999999, 'ランク不足ではエピックの竿が買えない'); v.bonusExp = 2400; v.worldRank = 12; assert(C.anglerRank(v).rank >= 10 && C.rankReq(kohaku) === 10 && C.buy(v, 'rod', 'kohaku'), 'ランク10で買える');
  assert(!C.buy(v, 'rod', 'ryujin') && C.rankReq(ryujin) === 20, '伝説はランク20から'); v.bonusExp = 9000; v.worldRank = 12; assert(C.anglerRank(v).rank >= 20 && C.buy(v, 'rod', 'ryujin'), 'ランク20で買える');
  // 限定の服
  const w = C.newState(); assert(Q.grantRankRewards(w).length === 0 && !C.buyCloth(Object.assign(w, { coins: 9999 }), 'cap_gold'), 'ランク不足ではもらえず、買うこともできない');
  w.bonusExp = 700; w.worldRank = 12; assert(C.anglerRank(w).rank >= 5 && Q.grantRankRewards(w).join() === 'cap_gold' && w.ownedClothes.includes('cap_gold') && Q.grantRankRewards(w).length === 0, 'ランク5でゴールドキャップ（一度だけ）');
  assert(Q.nextUnlock(C.newState()).rank === 5 && Q.titles(C.newState()).length === 0, '次のごほうび・称号');
  const full = C.newState(); D.FISH.filter(f => f.locs.includes('stream')).forEach(f => { full.book[f.id] = { count: 1, maxSize: 1 }; }); assert(Q.titles(full).includes('渓流マスター'), 'エリアの図鑑を埋めると称号');
  // 依頼と関係なく、釣った魚の経験値だけでランクが上がっても知らせとごほうびが出る（#8）
  { const z = C.newState(); z.worldRank = 2; Q.ensure(z, rng); z.quests = []; z.questDay = z.day; assert(Q.checkRank(z) === null && z.rankSeen === 1, '最初は知らせない');
    const lg = D.FISH.find(f => f.rarity === 'legendary' && f.locs.includes('sand')) || D.FISH.find(f => f.rarity === 'legendary'); const ups = [];
    for (let k = 0; k < 5; k++) { C.recordCatch(z, lg, lg.size[1]); const o = Q.onCatch(z, lg, lg.size[1], 'sand'); if (o.rankUp) ups.push(o.rankUp); }
    assert(C.anglerRank(z).rank >= 6 && ups.length >= 1 && ups[0].from === 1, 'ランク1→6に上がったら知らせが出る ' + JSON.stringify(ups.map(u => [u.from, u.to])));
    assert(z.ownedClothes.includes('cap_gold') && ups.some(u => u.clothes.includes('cap_gold')) && ups.some(u => u.areas.includes('harbor')), 'ゴールドキャップと港が知らせに入る');
    assert(Q.checkRank(z) === null, '同じランクの知らせは二度出ない');
    const old = C.newState(); old.worldRank = 12; old.book.aji = { count: 400, maxSize: 20 }; assert(C.anglerRank(old).rank > 5 && Q.checkRank(old) === null && old.rankSeen === C.anglerRank(old).rank && old.ownedClothes.includes('cap_gold'), '古いセーブはいきなり知らせず、ごほうびは静かに入る'); }
  // エリアはランク5ごとに1つ解放
  const ar = C.newState(); assert(C.areaUnlocked(ar, 'sand') && !C.areaUnlocked(ar, 'harbor') && !C.areaUnlocked(ar, 'amazon'), '最初は砂浜だけ');
  assert(new Set(Object.values(C.AREA_RANK)).size === 7 && Object.keys(C.AREA_RANK).length === 7 && Math.max(...Object.values(C.AREA_RANK)) === 30, '7エリアが別々のランクで解放');
  ar.bonusExp = 700; ar.worldRank = 12; assert(C.anglerRank(ar).rank >= 5 && C.areaUnlocked(ar, 'harbor') && !C.areaUnlocked(ar, 'stream'), 'ランク5で港');
  for (let k = 0; k < 200; k++) { const t = C.newState(); t.day = k + 1; Q.ensure(t, rng); t.quests.forEach(q => { const locs = q.type === 'rarity' ? [q.loc] : D.FISH.find(f => f.id === q.fish).locs; assert(locs.some(l => C.areaUnlocked(t, l) || l === 'sandfar'), '行けないエリアの依頼は出さない'); }); C.rollAd(t, rng); assert(!t.ad || t.ad.type !== 'tourney' || C.areaUnlocked(t, t.ad.area), '行けないエリアの大会は出さない'); }
  console.log('依頼', Q.describe(Object.assign(C.newState(), { day: 1 }) && Q.rollQuests(C.newState(), rng)[0])); }

// 昇格試験と世界ランク: 釣り人ランクは 5×世界ランク で止まり、試験に受かると先へ進める
{ const Q = require('./js/quest.js'); let seed = 5; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const s = C.newState(); assert(s.worldRank === 1 && C.anglerRank(s).cap === 5, '最初は世界ランク1・上限5');
  s.bonusExp = 5000; let r = C.anglerRank(s); assert(r.rank === 5 && r.waiting && r.cur === r.next, '経験値が足りていても5で止まり、試験待ち');
  assert(Q.examWaiting(s) && Q.checkRank(s) === null, 'ランク5では上がらず、知らせも出ない');
  for (let k = 0; k < 100; k++) { const t = JSON.parse(JSON.stringify(s)); t.day = k + 1; t.exam = null; const e = Q.startExam(t, rng); assert(e && e.rank === 6 && D.FISH.find(f => f.id === e.fish).locs.includes(e.loc) && C.areaUnlocked(t, e.loc) && e.need <= 20 && e.minSize >= D.FISH.find(f => f.id === e.fish).size[0], '試験の中身 ' + JSON.stringify(e)); }
  assert(Q.startExam(s, rng) && !Q.startExam(s, rng), '受けている間は二度受けられない'); const ex = s.exam, fish = D.FISH.find(f => f.id === ex.fish);
  let o = Q.onCatch(s, fish, ex.minSize - 1, ex.loc); assert(!o.exam && s.worldRank === 1, '基準より小さいと不合格のまま');
  o = Q.onCatch(s, fish, ex.minSize, 'nowhere'); assert(!o.exam, '場所が違うと合格しない');
  o = Q.onCatch(s, fish, ex.minSize, ex.loc); assert(o.exam && s.worldRank === 2 && !s.exam && C.anglerRank(s).rank >= 6, '合格で世界ランク+1、釣り人ランクが先へ進む');
  assert(o.rankUp && o.rankUp.to >= 6, '合格のあとランクアップの知らせ');
  // 日がかわると時間切れ。経験値はそのままで、もう一度受けられる
  const u = C.newState(); u.bonusExp = 5000; Q.ensure(u, rng); Q.startExam(u, rng); u.day++; Q.ensure(u, rng); assert(u.exam && !u.examNote, '受けた次の日もまだ受験中'); u.day++; Q.ensure(u, rng); assert(!u.exam && u.examNote && Q.examWaiting(u), '時間切れ→もう一度受けられる');
  // #16: 陸は夜に釣れないので、試験と依頼のヒントの時間は夜にならない
  for (let w = 1; w <= 6; w++) for (let k = 0; k < 60; k++) { const t = C.newState(); t.worldRank = w; t.bonusExp = 40000; t.day = k + 1; const e = Q.startExam(t, rng); assert(!e || e.hint.time !== '夜', '試験のヒントが夜 ' + JSON.stringify(e));
    Q.rollQuests(t, rng).forEach(q => assert(!q.hint || q.hint.time !== '夜', '依頼のヒントが夜 ' + JSON.stringify(q))); }
  // 古いセーブ（worldRank なし）は、いまのランクまで試験なしで
  assert(Math.ceil(C.anglerRank(Object.assign(C.newState(), { worldRank: 12, bonusExp: 2400 })).rank / 5) === 2, '古いセーブの世界ランクの計算（10→2）'); }

// 登場人物からの依頼（1人1回）
{ const Q = require('./js/quest.js'); const s = C.newState();
  Q.NPCS.forEach(n => { const f = D.FISH.find(x => x.id === n.fish); assert(f && f.locs.includes(n.loc) && C.areaRank(n.area) >= 1 && n.area === n.loc && D.BAITS.some(b => b.id === n.bait[0]) && (n.type === 'count' || (n.minSize > f.size[0] && n.minSize < f.size[1])), '依頼人のデータ ' + n.id); });
  assert(Q.npcAvailable(s).map(n => n.id).join() === 'miyo', '最初は砂浜のミヨさんだけ'); assert(!Q.acceptNpc(s, 'gen'), '行けないエリアの人からは受けられない');
  assert(Q.acceptNpc(s, 'miyo') && !Q.acceptNpc(s, 'miyo'), '受ける（二重には受けない）'); const aji = D.FISH.find(f => f.id === 'aji'); s.quests = [{ type: 'count', fish: 'none', loc: 'none', n: 1, got: 0, done: true }]; s.questDay = s.day;
  Q.onCatch(s, aji, 20, 'harbor'); assert(s.npc.miyo.got === 0, '場所が違うと数えない'); Q.onCatch(s, aji, 20, 'sand'); Q.onCatch(s, aji, 20, 'sand'); assert(s.npc.miyo.got === 2 && s.coins === 0, '3匹未満では未達成');
  const o = Q.onCatch(s, aji, 20, 'sand'); assert(o.npcDone.length === 1 && s.coins === 200 * D.PRICE_SCALE && s.bonusExp === 60 && C.baitLeft(s, 'okiami') === 20 && s.npc.miyo.status === 'done', '達成で報酬（コイン・経験値・餌）');
  assert(Q.onCatch(s, aji, 20, 'sand').npcDone.length === 0 && s.coins === 200 * D.PRICE_SCALE, '二度はもらえない');
  const big = C.newState(); big.worldRank = 12; big.bonusExp = 2400; assert(['miyo', 'gen', 'yuki'].every((id, i) => i < 2 ? Q.npcAvailable(big).some(n => n.id === id) : true) && !Q.npcAvailable(big).some(n => n.id === 'touma'), 'ランクでエリアが開くと依頼人も増える'); }

// お金の桁: 船以外は20倍（船は1000万のまま）
{ assert(D.RODS.find(r => r.id === 'ryujin').price === 9800 * 20 && D.REELS.find(r => r.id === 'ginrei').price === 9200 * 20 && C.BIKE_PRICE === 10000 && C.BIGBOAT_FEE === 6000, '道具・バイク・大型ボートは20倍');
  assert(Math.abs(D.FISH.find(f => f.id === 'kurokajiki').price / (6000 * 20) - 1) <= D.FISH_PRICE_JITTER + 0.001 && D.CLOTHES.find(c => c.id === 'waders').price === 1200 * 20 && C.BOAT_PRICE === 10000000, '魚の売値・服も20倍、船は1000万');
  assert(C.newState().priceScale === 20, '新しいセーブは今の桁');
  // 魚の売値は1の位までばらばら（きりのいい数字ばかりにしない）。魚ごとに毎回同じ
  assert(D.FISH.every(f => f.price % 10 !== 0), '1の位が0の魚がいない');
  assert(new Set(D.FISH.map(f => f.price % 10)).size >= 8, '1の位がいろいろ');
  delete require.cache[require.resolve('./js/data.js')]; const D2 = require('./js/data.js'); assert(D.FISH.every((f, i) => D2.FISH[i].price === f.price), '読み込み直しても同じ値段'); }

// 自家用の船（1000万コイン）。港の堤防の端に売主と船がいて、はじめからいる
{ const h = W.areas.harbor, T = W.T, s = C.newState();
  assert(C.BOAT_PRICE === 10000000 && s.ownedBoat === false, '1000万コイン');
  assert(h.boatSale && h.boatSale.seller && h.boatSale.boat && h.spots.some(p => p.act === 'boatseller'), '売主と船がいる');
  const sp = h.spots.find(p => p.act === 'boatseller'); assert(h.canStand(sp.x, sp.y), '話しかける場所に立てる');
  assert([h.boatSale.seller, h.boatSale.boat].every(o => Math.hypot(o.x - sp.x, o.y - sp.y) < T * 4), '売主と船が近くにある');
  { const m = require('./js/models.js'); let half = 0; assert(m.boat_private && m.boat_private_sign, '売り物の船と札のモデルがある');   // 防波堤に横づけ（render3d.js で +0.35）してもめり込まない
    m.boat_private.parts.forEach(p => { const b = Buffer.from(p[3], 'base64'); for (let i = 0; i < b.length; i += 6) half = Math.max(half, Math.abs(b.readInt16LE(i)) / 1000); });
    assert(half > 1 && h.boatSale.boat.x / T + 0.35 - half >= 153, '船が防波堤にめり込まない ' + half); }
  assert(h.tileAt(Math.floor(sp.x / T), Math.floor(sp.y / T)) === 'c' && Math.floor(sp.y / T) >= 128, '堤防（防波堤）の端にある');
  s.coins = C.BOAT_PRICE - 1; assert(!C.buyBoat(s) && !s.ownedBoat, '足りないと買えない'); s.coins = C.BOAT_PRICE + 5; assert(C.buyBoat(s) && s.ownedBoat && s.coins === 5, '買える'); assert(!C.buyBoat(s) && s.coins === 5, '二度は買えない'); }
// 北の湖のカヤック（10万コイン）。桟橋の先の横に置いてあり、桟橋の上に売主
{ const L = W.areas.biglake, T = W.T, s = C.newState(), k = L.createBoats().find(b => b.kayak), sp = L.spots.find(p => p.act === 'kayakseller');
  assert(C.KAYAK_PRICE === 100000 && s.ownedKayak === false && k && sp, 'カヤックと売主がいる');
  assert(L.boatWater.includes(L.tileAtPx(k.x, k.y)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => L.tileAtPx(k.x + dx * T, k.y + dy * T) === 'd'), 'カヤックは桟橋の横の水の上');
  assert(L.tileAtPx(sp.x, sp.y) === 'd' && L.canStand(sp.x, sp.y) && Math.hypot(k.x - sp.x, k.y - sp.y) < T * 4, '売主は桟橋の上でカヤックの近く');
  s.coins = C.KAYAK_PRICE - 1; assert(!C.buyKayak(s) && !s.ownedKayak, '足りないと買えない'); s.coins = C.KAYAK_PRICE; assert(C.buyKayak(s) && s.ownedKayak && s.coins === 0 && !C.buyKayak(s), '買える・二度は買えない'); }

// 餌は有限（ミミズ・ルアー以外）。1種類999個まで、釣れるたびに1個減る
{ const s = C.newState(); s.coins = 10000000;
  assert(C.baitLeft(s, 'mimizu') === Infinity && C.baitLeft(s, 'spoon') === Infinity && !C.finiteBait(D.BAITS.find(b => b.id === 'spoon')), 'ミミズとルアーは無限');
  assert(!C.buy(s, 'bait', 'aoimushi') && C.buyBait(s, 'aoimushi', 10) && C.baitLeft(s, 'aoimushi') === 10 && s.coins === 10000000 - C.baitPrice(D.BAITS.find(b => b.id === 'aoimushi'), 10), '10個買える');
  assert(C.buyBait(s, 'aoimushi', 980) && C.baitLeft(s, 'aoimushi') === 990 && !C.buyBait(s, 'aoimushi', 10) && C.baitLeft(s, 'aoimushi') === 990, '999個を超えて持てない');
  assert(C.buyBait(s, 'aoimushi', 9) && C.baitLeft(s, 'aoimushi') === 999, '999個ちょうどまで');
  const poor = C.newState(); poor.coins = 5; assert(!C.buyBait(poor, 'okiami', 10) && C.baitLeft(poor, 'okiami') === 0, 'お金が足りないと買えない');
  s.bait = 'aoimushi'; assert(C.useBait(s).left === 998 && C.baitLeft(s, 'aoimushi') === 998, '釣れたら1個減る');
  s.bait = 'mimizu'; assert(C.useBait(s).left === Infinity, 'ミミズは減らない'); s.bait = 'spoon'; assert(!C.useBait(s).empty, 'ルアーは減らない');
  s.bait = 'okiami'; s.baitCount.okiami = 1; s.ownedBaits.push('okiami'); const u = C.useBait(s); assert(u.empty && C.fixBait(s) === 'ミミズ' && s.bait === 'mimizu', 'なくなったらミミズに戻る');
  assert(C.fixBait(s) === null && C.baitUsable(s, 'mimizu') && !C.baitUsable(s, 'okiami'), '使える餌ならそのまま'); }

// アタリの駆け引き（#7）: 寄る → つつく → 食う。食う間にあわせると掛かる。早い・遅いと逃げる
{ const st = C.newState(), mkfs = () => { const fs = F.create(); F.begin(fs, st, 20); return fs; };
  let seed = 3; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const toKind = (fs, kind) => { for (let i = 0; i < 4000 && fs.peck !== kind; i++) F.update(fs, st, 0.0, 0.02, rng); };
  const nib = () => { const fs = mkfs(); for (let i = 0; i < 20000 && !fs.nibble; i++) F.update(fs, st, 0.6, 0.02, rng); return fs; };
  let fs = nib(); assert(fs.phase === 'retrieve' && fs.nibble && fs.peck === 'near', 'アタリはまず魚影が寄るだけ（まだ掛からない）');
  assert(fs.msg === '', 'アタリは文字で教えない');
  assert(F.strike(fs, rng) === 'early' && !fs.nibble && fs.phase === 'retrieve', '寄っている最中のあわせは早すぎ');
  const cool = fs.coolT; assert(cool > 0, '逃げた直後はしばらくアタリが来ない');
  fs = nib(); toKind(fs, 'pre'); assert(fs.peck === 'pre' && F.strike(fs, rng) === 'early', '前アタリの最中のあわせも早すぎ');
  fs = nib(); toKind(fs, 'tap'); assert(fs.peck === 'tap' && F.strike(fs, rng) === 'early', 'つつきの最中のあわせも早すぎ');
  fs = nib(); toKind(fs, 'bite'); assert(fs.peck === 'bite', '最後に食う'); assert(F.strike(fs, rng) === 'hit' && fs.phase === 'fight' && fs.fish && fs.size, '食う間にあわせると掛かる');
  fs = nib(); toKind(fs, 'bite'); for (let i = 0; i < 200 && fs.nibble; i++) F.update(fs, st, 0, 0.02, rng);
  assert(!fs.nibble && fs.phase === 'retrieve' && F.strike(fs, rng) === 'none', 'あわせ遅れは逃げる（何もいない時のあわせは何も起きない）');
  const lo = D.FISH.find(f => f.rarity === 'common'), hi = D.FISH.find(f => f.rarity === 'legendary'), r0 = D.RODS.find(r => r.id === 'keiryu'), l0 = D.REELS.find(r => r.id === 'basic'), r4 = D.RODS.find(r => r.id === 'ryujin'), l4 = D.REELS.find(r => r.id === 'exist');
  const w = (f, r, l) => F.biteWindow(f, r, l);
  assert(w(lo, r0, l0) > w(hi, r0, l0) && w(lo, r0, l0) / w(hi, r0, l0) < 1.6, 'あわせの時間は魚で少し違う程度（レアほど短い）');
  assert(w(hi, r4, l4) > w(hi, r0, l0) && w(hi, r4, l4) / w(hi, r0, l0) <= 1.31, '道具のレア度が高いほど少し長い');
  assert(w(hi, r0, l0) >= 0.4 && w(lo, r4, l4) <= 1.0, 'あわせの時間は0.4〜1秒くらい'); }

// 難しさ = 魚のレア度 − 道具のレア度（#6）
{ const pickF = r => D.FISH.filter(f => f.rarity === r)[0];
  const run = (fish, rodId, reelId, speed, n) => { let won = 0, brk = 0;
    for (let k = 0; k < n; k++) { const fs = { phase: 'fight', rod: D.RODS.find(r => r.id === rodId), reel: D.REELS.find(r => r.id === reelId), fish, size: fish.size[1], fishDist: 6, maxDist: 9, tension: 0.5, danger: 0, mode: 'calm', modeT: 2 };
      let seed = k + 7; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 6000 && fs.phase === 'fight'; i++) F.update(fs, {}, speed * F.vmax(fs.rod) * (1 + fs.reel.drag), 0.05, rng);
      if (fs.result && fs.result.type === 'caught') won++; else brk++; } return won / n; };
  const mk = (rodId, reelId, rar) => ({ rod: D.RODS.find(r => r.id === rodId), reel: D.REELS.find(r => r.id === reelId), fish: { rarity: rar } });
  assert(F.hardness(mk('keiryu', 'basic', 'legendary')) > F.hardness(mk('ryujin', 'exist', 'legendary')), 'hardness falls with gear');
  assert(F.hardness(mk('keiryu', 'basic', 'common')) === 0, 'common fish with starter gear is not hard');
  const easy = run(pickF('common'), 'keiryu', 'basic', 0.9, 40), hard = run(pickF('legendary'), 'keiryu', 'basic', 0.9, 40), hardTop = run(pickF('legendary'), 'ryujin', 'exist', 0.9, 40);
  console.log('difficulty steady', easy, hard, hardTop);
  assert(easy >= 0.95, 'common fish stay easy: ' + easy);
  assert(hard <= 0.1, 'legendary with starter gear needs more than steady reeling: ' + hard);
  assert(hardTop > hard, 'top gear helps vs legendary: ' + hard + ' -> ' + hardTop); }
// 「暴れたら巻くのをやめる」だけでは、少し良い道具でも伝説は釣れない（#10）
{ const fishL = D.FISH.filter(f => f.rarity === 'legendary')[Math.floor(D.FISH.filter(f => f.rarity === 'legendary').length / 2)], fishE = D.FISH.filter(f => f.rarity === 'epic')[3];
  const GEAR = [['keiryu', 'basic'], ['iso', 'hispeed'], ['carbon', 'smooth'], ['kohaku', 'gouriki'], ['ryujin', 'exist']];
  const stopper = (fish, g, n, fast) => { let won = 0;   // 気づくのに0.47秒かかる人が、暴れたら離し（fast なら R=1.2回転/秒）、落ち着いたら巻く（fast なら Shift+R=2.4回転/秒）
    for (let k = 0; k < n; k++) { const rod = D.RODS.find(r => r.id === GEAR[g][0]), reel = D.REELS.find(r => r.id === GEAR[g][1]), hard = F.grip({ fish, rod, reel });
      const fs = { phase: 'fight', rod, reel, fish, size: fish.size[0] + (fish.size[1] - fish.size[0]) * 0.7, fishDist: 6, maxDist: 6 + 3 * (1 - F.TUNE.escape * hard), tension: 0.5, danger: 0, mode: 'calm', modeT: 2 }, hist = [];
      let seed = k * 977 + g + 5; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
      for (let i = 0; i < 3000 && fs.phase === 'fight'; i++) { hist.push(fs.mode); const seen = hist[Math.max(0, hist.length - 15)]; F.update(fs, {}, fast ? (seen === 'run' ? 1.2 : 2.4) : (seen === 'run' ? 0 : 0.8) * F.vmax(rod) * (1 + reel.drag), 1 / 30, rng); }
      if (fs.result && fs.result.type === 'caught') won++; } return won / n; };
  const L = GEAR.map((_, g) => stopper(fishL, g, 60)), E = GEAR.map((_, g) => stopper(fishE, g, 60));
  console.log('暴れたら止める（伝説）', L.join(' '), '（エピック）', E.join(' '));
  assert(L[0] <= 0.05, '最初の道具で伝説は釣れない ' + L[0]); assert(L[1] <= 0.3, 'アンコモンの道具で伝説は3割以下 ' + L[1]);
  assert(L[1] < L[2] && L[2] <= 0.85 && L[3] >= 0.9 && L[4] >= 0.9, '道具が良いほど釣れる ' + L);
  assert(E[0] <= 0.4 && E[1] < 1, 'エピックも待つだけでは確実に釣れない ' + E);
  // #13: 落ち着いている間に Shift+R で速巻きしても、レア以下の道具で伝説は確実には釣れない
  const FL = GEAR.map((_, g) => stopper(fishL, g, 60, true)); console.log('落ち着いたら速巻き（伝説）', FL.join(' '));
  assert(FL[0] === 0 && FL[1] === 0 && FL[2] <= 0.6, 'Shift+R でもレア以下の道具で伝説は確実には釣れない ' + FL); }

// ---- プレイヤーの状態（歩きモーションが釣り中に残らない）----
{
  const Pl = require('./js/player.js'), a = W.areas.sand;
  const g = { area: a, x: a.spawn.x, y: a.spawn.y, face: { x: 0, y: 1 }, boat: null, big: false, riding: false, fs: F.create() };
  const right = { x: 1, y: 0 };
  assert(Pl.mount(g) === 'foot' && Pl.activity(g) === 'free' && Pl.canMove(g));
  Pl.step(g, right, 1, 0.1); assert(g.moving === true, '歩くと moving');
  Pl.step(g, null, 0, 0.1); assert(g.moving === false, '止まると moving=false');
  Pl.step(g, right, 1, 0.1); assert(g.moving);
  g.fs.phase = 'retrieve'; const x0 = g.x;                       // 歩きながらキャスト
  Pl.step(g, right, 1, 0.1); assert(g.moving === false && g.x === x0 && Pl.activity(g) === 'fishing', '釣り中は動かず moving=false');
  g.fs.phase = 'fight'; Pl.step(g, right, 1, 0.1); assert(!g.moving, 'ファイト中も moving=false');
  g.fs.phase = 'idle'; g.showoff = { t: 0 }; Pl.step(g, right, 1, 0.1); assert(!g.moving && Pl.activity(g) === 'showoff');
  g.showoff = null; g.big = true; Pl.step(g, { x: 0, y: -1 }, 1, 0.1); assert(!g.moving && g.face.y === -1, '大型ボートは向きだけ');
  g.big = false; g.riding = true; const xb = g.x; Pl.step(g, right, 1, 0.1); const bikeD = g.x - xb;
  g.riding = false; const xf = g.x; Pl.step(g, right, 1, 0.1); const footD = g.x - xf;
  assert(Math.abs(bikeD / footD - Pl.BIKE_SPEED) < 0.01, 'バイクは速い');
  Pl.step(g, right, 1, 0.1); Pl.halt(g); assert(!g.moving, 'halt');
}

// ---- 1日の流れ: 夜の予告・猶予・自動保存 ----
{
  const Fl = require('./js/flow.js'), s = C.newState(), fl = Fl.create();
  const at = (h) => { s.clock = h; s.time = C.slotOf(h); };
  at(17); assert(Fl.night(fl, s, null, 0.1) === null);
  at(18.3); assert(Fl.night(fl, s, null, 0.1) === 'warn' && Fl.night(fl, s, null, 0.1) === null, '予告は1回');
  at(19.1); assert(Fl.night(fl, s, 'fight', 0.1) === 'grace' && Fl.night(fl, s, 'fight', 0.1) === 'wait', 'ファイト中は待つ');
  for (let i = 0; i < 2000; i++) assert(Fl.night(fl, s, 'fight', 0.1) === 'wait', 'ファイトは終わるまで待つ');
  assert(Fl.night(fl, s, 'showoff', 0.1) === 'wait', '見せびらかし中も待つ');
  assert(Fl.night(fl, s, null, 0.1) === 'home', '終わったら帰る');
  // 巻いている途中は RETRIEVE_GRACE 秒まで
  const f2 = Fl.create(); let t = 0, r;
  while ((r = Fl.night(f2, s, 'retrieve', 0.1)) !== 'home') { t += 0.1; assert(t < 60); }
  assert(Math.abs(t - Fl.RETRIEVE_GRACE) < 0.25, '巻き中の猶予 ' + t);
  // 眠ったら翌日にまた予告される
  Fl.reset(f2); C.sleep(s); assert(Fl.night(f2, s, null, 0.1) === null); at(18.4); assert(Fl.night(f2, s, null, 0.1) === 'warn');
  // 自動保存
  const f3 = Fl.create(); let saves = 0; for (let i = 0; i < 605; i++) if (Fl.autosave(f3, 0.1)) saves++;
  assert(saves === Math.floor(60 / Fl.AUTOSAVE_SEC), '自動保存 ' + saves);
}

// ---- 大会と夜・睡眠の組み合わせ ----
{
  // 大会は 18:00 に終わり、夜（19:00）より前。予告(18:15)よりも前
  const Fl = require('./js/flow.js');
  assert(Tn.END < Fl.WARN_CLOCK && Fl.WARN_CLOCK < 19 && C.slotOf(Tn.END) !== 'night');
  // 1日を通して時計を進めると、大会終了 → 予告 → 夜 の順に来る
  const s = C.newState(), ev = Tn.create({ kind: 'count', area: 'sand', zones: ['sand'], weather: 'sunny' }), fl = Fl.create();
  const order = []; let ended = false;
  for (let i = 0; i < 6000 && order.length < 3; i++) {
    C.tick(s, 0.1, () => 0.99); Tn.tickBots(ev, s.clock);
    if (!ended && s.clock >= ev.end) { ended = true; order.push('end'); }
    const n = Fl.night(fl, s, null, 0.1); if (n === 'warn' || n === 'home') order.push(n);
  }
  assert.deepStrictEqual(order, ['end', 'warn', 'home']);
  // 途中で眠った場合: 終了時刻まで進めて締める（main.js の sleepAndBanner と同じ手順）。翌朝に持ち越さない
  const ev2 = Tn.create({ kind: 'size', area: 'sand', zones: ['sand'], weather: 'sunny' }); Tn.tickBots(ev2, 10);
  Tn.tickBots(ev2, ev2.end); const fin = JSON.stringify(Tn.ranking(ev2)); Tn.tickBots(ev2, 30); assert(JSON.stringify(Tn.ranking(ev2)) === fin);
}

// ---- 建物の中: 出口にドア、ドアからフロント/レジ/階段/ベッド/クローゼットへカーペット ----
{
  const onCarpet = (A, x, y) => A.props.some(p => p.type === 'carpet' && x >= p.c * 32 - 20 && x <= (p.c + p.w) * 32 + 20 && y >= p.r * 32 - 20 && y <= (p.r + p.h) * 32 + 20);
  for (const A of Object.values(W.interiors)) {
    const doors = A.props.filter(p => p.type === 'door');
    const exit = A.spots.find(s => s.act === 'exit' || (A.id === 'room' && s.act === 'door'));
    assert(doors.length === 1 && exit, A.id + ' door');
    const d = doors[0]; assert(exit.x >= d.c * 32 && exit.x <= (d.c + d.w) * 32 && d.r === A.H - 1, A.id + ' 出口の前にドア');
    A.props.filter(p => p.type === 'carpet').forEach(p => { for (let r = p.r; r < p.r + p.h; r++) for (let c = p.c; c < p.c + p.w; c++) assert(A.canStand((c + 0.5) * 32, (r + 0.5) * 32, 'foot'), A.id + ' carpet walkable ' + c + ',' + r); });
    if (A.id === 'shop_in') assert(!A.props.some(p => p.type === 'carpet') && A.theme.floor !== '#cfd6dd', '釣具屋はカーペットなしの木の床'); else assert(onCarpet(A, exit.x, exit.y - 32), A.id + ' ドアの前にカーペット');
    const goals = [A.counter, A.shopCounter, ...A.spots.filter(s => s.act !== 'exit' && !(A.id === 'room' && s.act === 'door'))].filter(Boolean);
    if (A.id !== 'shop_in') goals.forEach(g => assert(onCarpet(A, g.x, g.y), A.id + ' カーペットが ' + (g.label || 'カウンター') + ' まで'));
  }
  assert(W.interiors.room.props.some(p => p.type === 'closet') && W.interiors.room.spots.some(s => s.act === 'closet'), '部屋にクローゼット');
}

// ---- 実物大の建物（1タイル=1m、キャラ約1.7m）: ホテル 14×9m・釣具屋 9×7m、正面に広場 ----
for (const id of W.order) { const A = W.areas[id];
  assert(A.hotel.w >= 12 && A.hotel.h >= 8 && A.shop.w >= 8 && A.shop.h >= 6, id + ' 建物が実物大');
  for (let dx = -2; dx <= 2; dx++) for (let dy = 0; dy <= 2; dy++) assert(A.canStand(A.hotelDoor.x + dx * 32, A.hotelDoor.y + dy * 32, 'foot') && A.canStand(A.shopDoor.x + dx * 32, A.shopDoor.y + dy * 32, 'foot'), id + ' 入口前の広場');
  assert(A.canStand(A.bike.x, A.bike.y, 'foot'), id + ' 駐輪場所');
  // 駐輪場: はじめからホテル前にあり、全体が歩ける。バイクはその区画に止まっていて、入口前の広場とは重ならない
  const P = A.parking, H = A.hotel; assert(P && P.slots.length === 3 && P.r >= H.r + H.h && P.r <= H.r + H.h + 2, id + ' 駐輪場はホテル前');
  for (let y = P.r; y < P.r + P.h; y++) for (let x = P.c; x < P.c + P.w; x++) assert(A.canStand(x * 32 + 16, y * 32 + 16, 'foot'), id + ' 駐輪場は歩ける');
  assert(P.slots.includes(A.bike) && A.bike.x > P.c * 32 && A.bike.x < (P.c + P.w) * 32, id + ' バイクは駐輪場');
  assert(A.hotelDoor.x / 32 > P.c + P.w + 1, id + ' ドアの前はふさがない');
  // バイクの自販機: 駐輪場の横にあり（通れない）、その前に立てて「じはんき」ボタンが出る
  const V = A.vending, vs = A.spots.find(s => s.act === 'vending');
  assert(V && A.tileAt(V.c, V.r) === 'v' && !A.canStand((V.c + 0.5) * 32, (V.r + 0.5) * 32, 'foot') && Math.abs(V.c - P.c) <= 1, id + ' 自販機は駐輪場の横');
  assert(vs && A.canStand(vs.x, vs.y, 'foot'), id + ' 自販機の前に立てる'); }

// 釣具屋の中にはもうバイクを置かない（自販機で買う）
assert(!W.areas.shop_in.props.some(p => p.type === 'bikestand'), '釣具屋にバイクなし');

// ---- 釣り人ランク: 最初は1、釣るほど上がり、60で止まる ----
{ const st = C.newState(), r0 = C.anglerRank(st); assert(r0.rank === 1 && r0.cur === 0 && r0.next > 0, 'ランク1から');
  st.book[D.FISH[0].id] = { count: 5, maxSize: 20 }; const r1 = C.anglerRank(st); assert(r1.exp > 0 && r1.caught === 5 && r1.kinds === 1 && r1.cur < r1.next, 'ランクの経験値');
  D.FISH.forEach(f => st.book[f.id] = { count: 999, maxSize: 1 }); assert(C.anglerRank(st).rank === 5 && C.anglerRank(st).waiting, '試験に受かるまで5で止まる'); st.worldRank = 12; const rm = C.anglerRank(st); assert(rm.rank === 60 && rm.next === 0, 'ランク上限60'); }

// ---- 再読み込みで続きから: いた場所を保存し、大会中は会場から。立てない場所なら岸かホテル前（Duet の issue #4）----
{ const Fl = require('./js/flow.js'), A = W.areas;
  const stand = id => { const a = A[id]; return { x: a.home.x + 32, y: a.home.y + 64 }; };   // ホテルのドアの前の広場
  const game = (area, x, y, o = {}) => Object.assign({ area: A[area], x, y, big: false, outside: null }, o);
  // 場所の取り方: 外ではそのまま、建物の中ならドアの前、大型ボートならホテル前
  const amz = stand('amazon'); assert.deepStrictEqual(Fl.placeOf(game('amazon', amz.x, amz.y), A), { area: 'amazon', x: amz.x, y: amz.y }, '外ではそのまま');
  assert.deepStrictEqual(Fl.placeOf(game('hotel_in', 1, 1, { outside: { area: 'rocks', x: 5, y: 6 } }), A), { area: 'rocks', x: 5, y: 6 }, '建物の中ではドアの前');
  assert.deepStrictEqual(Fl.placeOf(game('hotel_in', 1, 1), A), { area: 'sand', x: A.sand.home.x, y: A.sand.home.y }, '外の記録がなければ砂浜');
  assert.deepStrictEqual(Fl.placeOf(game('harbor', 9, 9, { big: true }), A), { area: 'harbor', x: A.harbor.home.x, y: A.harbor.home.y }, '大型ボートならホテル前');
  // 再開: 保存した場所から
  const st = C.newState(); assert.deepStrictEqual(Fl.resume(st, A), { area: 'sand', x: A.sand.home.x, y: A.sand.home.y }, '初めては砂浜のホテル前');
  st.pos = { area: 'amazon', x: amz.x, y: amz.y }; assert(A.amazon.canStand(amz.x, amz.y, 'foot'), '前提: 立てる場所'); assert.deepStrictEqual(Fl.resume(st, A), st.pos, '保存した場所から');
  // 壊れた・古い保存は砂浜へ
  for (const bad of [{ area: 'nowhere', x: 1, y: 1 }, { area: 'room', x: 1, y: 1 }, { area: 'amazon', x: NaN, y: 1 }, 'x']) { st.pos = bad; assert.deepStrictEqual(Fl.resume(st, A), { area: 'sand', x: A.sand.home.x, y: A.sand.home.y }, '壊れた保存は砂浜'); }
  // 水の上（小型ボート）に保存されていたら、岸かホテル前に立つ
  st.pos = { area: 'amazon', x: 20 * 32, y: 60 * 32 }; { let w = null; for (let y = 3; y < 160 && !w; y++) for (let x = 3; x < 230; x++) if (A.amazon.canStand(x * 32, y * 32, 'boat') && !A.amazon.canStand(x * 32, y * 32, 'foot')) { w = { x: x * 32, y: y * 32 }; break; }
    st.pos = { area: 'amazon', x: w.x, y: w.y }; const r = Fl.resume(st, A); assert(r.area === 'amazon' && A.amazon.canStand(r.x, r.y, 'foot'), '水の上は岸かホテル前に'); }
  // 大会中: 会場から（会場にいたなら、いた所）
  st.event = { area: 'amazon' }; st.pos = { area: 'sand', x: A.sand.home.x, y: A.sand.home.y }; assert.deepStrictEqual(Fl.resume(st, A), { area: 'amazon', x: A.amazon.spawn.x, y: A.amazon.spawn.y }, '大会中は会場の入口から');
  st.pos = { area: 'amazon', x: amz.x, y: amz.y }; assert.deepStrictEqual(Fl.resume(st, A), st.pos, '会場にいたならそこから');
  assert(C.newState().pos === null, 'newState に pos'); }

// ---- 手ごたえの演出: ヒットの振動と画面のゆれ。大物・手ごわい魚ほど強く、ゆれはだんだん小さくなって止まる ----
{ const Fe = require('./js/feel.js');
  const small = D.FISH.find(f => f.difficulty === 1), hard = D.FISH.find(f => f.difficulty === 5);
  const kS = Fe.hitStrength(small, small.size[0]), kB = Fe.hitStrength(hard, hard.size[1]);
  assert(kS > 0 && kS < kB && kB <= 1, '強さ 0〜1、大物ほど強い');
  assert(Fe.hitStrength(small, small.size[1]) > kS, '同じ魚でも大きいほど強い');
  const pS = Fe.vibePattern(kS), pB = Fe.vibePattern(kB);
  assert(pS.length === 3 && pS.every(n => Number.isInteger(n) && n > 0), '振動の配列');
  assert(pB[0] + pB[2] > pS[0] + pS[2], '大物ほど長く振動');
  const sh = Fe.createShake(); assert(!Fe.shaking(sh)); assert.deepStrictEqual(Fe.stepShake(sh, 1 / 60), { x: 0, y: 0 }, 'ゆれていないときはずれなし');
  Fe.startShake(sh, kB); assert(Fe.shaking(sh));
  let maxA = 0, firstA = 0, lastA = 0, n = 0;
  while (Fe.shaking(sh) && n < 600) { const o = Fe.stepShake(sh, 1 / 60, () => 1); const a = Math.hypot(o.x, o.y); if (!n) firstA = a; lastA = a; maxA = Math.max(maxA, a); n++; }
  assert(!Fe.shaking(sh) && n > 10 && n < 60, 'ゆれは1秒以内に止まる');
  assert(maxA <= Fe.SHAKE_PX_BIG * Math.SQRT2 + 1e-9 && lastA < firstA, 'ゆれは大きすぎず、だんだん小さくなる');
  // 広げた分の余白（片側）がゆれの幅より大きい: 横向きスマホ・縦向きスマホ・PC
  for (const [w, h] of [[844, 390], [390, 844], [1920, 1080]]) { const k = Fe.coverScale(Fe.SHAKE_PX_BIG, w, h); assert((k - 1) * Math.min(w, h) / 2 > Fe.SHAKE_PX_BIG && k >= 1.03, 'ゆれてもすき間が出ない ' + w + 'x' + h); } }

// 消した魚: 古いセーブに残っていても、経験値と売値は残して片づける
{ const ids = Object.keys(D.REMOVED_FISH), s = C.newState(), x = { id: 'gogi', size: 20, coins: 70 }, aji = { id: 'aji', size: 20, coins: 30 };
  assert(ids.length === 17 && !D.FISH.some(f => ids.includes(f.id)) && ['オヤニラミ', 'ペーシュカショーロ'].every(n => D.FISH.some(f => f.name === n)), '17種だけ消えている');
  Object.assign(s, { coins: 5, cooler: [x, aji], quests: [{ fish: 'gogi' }, { fish: 'aji' }, { type: 'rarity' }], exam: { fish: 'gogi' }, today: { count: 2, coins: 0, newFish: ['gogi', 'aji'], records: [x] } });
  s.event = { player: { catches: [x, aji] }, bots: [{ catches: [x] }] }; s.book = { gogi: { count: 2, maxSize: 20 }, aji: { count: 1, maxSize: 20 } };
  C.dropRemovedFish(s);
  assert.deepStrictEqual([s.bonusExp, C.anglerRank(s).exp, s.coins, s.cooler, Object.keys(s.book), s.quests.length, s.exam, s.today.newFish, s.today.records, s.event.player.catches, s.event.bots[0].catches],
    [150, 190, 75, [aji], ['aji'], 2, null, ['aji'], [], [aji], []], '消した魚の片づけ'); }

// ---- 明朝体フォント: ソースの文字がすべて同梱フォント（必要な文字だけに絞ったもの）に入っている ----
// 落ちたら文字を足したということ → python3 tools/subset-font.py を実行し直す
{ const fs = require('fs'), path = require('path');
  const have = new Set(fs.readFileSync(__dirname + '/assets/fonts/chars.txt', 'utf8'));
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.name === 'vendor' ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]);
  const files = [__dirname + '/index.html', ...walk(__dirname + '/css'), ...walk(__dirname + '/js')].filter(f => /\.(html|css|js)$/.test(f));
  const missing = new Set();
  for (const f of files) for (const c of fs.readFileSync(f, 'utf8')) if (c >= ' ' && !have.has(c)) missing.add(c);
  assert.deepStrictEqual([...missing].join(''), '', 'フォントに無い文字（tools/subset-font.py を実行し直す）');
  for (const w of [400, 700]) assert(fs.statSync(__dirname + `/assets/fonts/mincho-${w}.woff2`).size > 50000, 'フォント ' + w); }
// ---- 建物のまわりの物は通れず、入口・自販機・駐輪場・掲示板の前には立てる ----
for (const A of Object.values(W.areas).filter(a => a.hotel)) {
  assert(A.solids.length > 5, 'solids ' + A.id);
  for (const [x0, y0, x1, y1] of A.solids) assert(!A.canStand((x0 + x1) / 2, (y0 + y1) / 2, 'foot'), 'solid ' + A.id);
  const open = [...A.spots.filter(s => s.act !== 'boatseller'), ...A.parking.slots, ...A.waypoints, { x: A.bulletin.c * A.T + 16, y: (A.bulletin.r + 1) * A.T + 16 }];
  for (const p of open) assert(A.canStand(p.x, p.y, 'foot'), 'blocked ' + A.id + ' ' + (p.label || p.id || Math.round(p.x) + ',' + Math.round(p.y)));
}
console.log('ALL OK');

// 魚のイラスト: 全種類が壊れずに描け、個別指定の名前（id）がすべて実在する
{
  require('./js/fishart.js'); const A = globalThis.GameFishArt;
  for (const fi of D.FISH) for (const o of [{}, { silhouette: true }, { mask: true }]) { const s = A.svg(fi, o); assert(s.startsWith('<svg') && !/NaN|undefined/.test(s), 'fish svg ' + fi.id); }
  const src = require('fs').readFileSync(__dirname + '/js/fishart.js', 'utf8'), blk = src.slice(src.indexOf('const SPEC = {'), src.indexOf('const PALETTE'));
  const ids = new Set(D.FISH.map(f => f.id)), unknown = [...blk.matchAll(/(\w+): \['/g)].map(m => m[1]).filter(k => !ids.has(k));
  assert.deepStrictEqual(unknown, [], 'SPEC ids exist');
  console.log('fish art', D.FISH.length, 'OK');
}

// #21: 一日のふり返りと明日の天気予報
{ const Q = require('./js/quest.js'), s = C.newState(); let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const aji = D.FISH.find(f => f.id === 'aji');
  C.recordCatch(s, aji, 20); C.recordCatch(s, aji, 25); C.recordCatch(s, aji, 22);
  assert(s.today.count === 3 && s.today.newFish.join() === 'aji' && s.today.records.length === 1 && s.today.records[0].size === 25, '今日の数・新しい魚・自己ベスト');
  const sold = C.sellAll(s).total; assert(s.today.coins === sold && sold > 0, '今日稼いだコイン');
  for (let d = 0; d < 30; d++) { const w = C.forecast(s, rng); assert(C.forecast(s, rng) === w, '予報は一度決まったら変わらない'); C.sleep(s, rng); assert(s.weather === w && s.nextWeather, 'sleep のあとの朝の天気が予報どおり'); }
  assert(s.today.count === 0 && s.today.coins === 0 && !s.today.newFish.length, '今日の数は sleep で0に戻る');
  ['sunny', 'cloudy', 'rainy'].forEach(w => Q.forecastFish(s, w).forEach(x => assert(x.fish.weather.includes(w) && x.fish.locs.includes(x.loc) && C.areaUnlocked(s, x.loc), '予報の魚はその天気で行ける場所に ' + x.fish.id)));
  console.log('ok 一日のふり返りと天気予報'); }

// #19: 時合い
{ const s = C.newState(); s.clock = 10; s.time = 'morning';
  assert(C.jiaiTick(s, 0.1, () => 0) === 'start' && !s.jiai, '昼は起きることがある（場所は呼ぶ側が決める）');
  assert(C.jiaiTick(s, 0.1, () => 0.999) === null, 'めったには起きない');
  s.time = 'night'; assert(C.jiaiTick(s, 0.1, () => 0) === null, '夜は起きない'); s.time = 'noon';
  s.event = { area: 'sand' }; assert(C.jiaiTick(s, 0.1, () => 0) === null, '大会中は起きない'); s.event = null;
  C.startJiai(s, 'sand', 320, 320); const T = W.T;
  assert(C.inJiai(s, 'sand', 320 + (C.JIAI.radius - 0.5) * T, 320, T) && !C.inJiai(s, 'sand', 320 + (C.JIAI.radius + 0.5) * T, 320, T) && !C.inJiai(s, 'harbor', 320, 320, T), '効くのは近くだけ');
  assert(C.jiaiTick(s, 0.1, () => 0) === null && s.jiai, '続いている間は新しく起きない');
  s.clock = s.jiai.until; assert(C.jiaiTick(s, 0.1) === 'end' && !s.jiai, '時間が来たら消える');
  // 仕掛けが時合いの近くにあると、アタリが早い
  const bites = jiai => { let n = 0; for (let k = 0; k < 400; k++) { const fs = F.create(); F.begin(fs, s, 20); fs.jiai = jiai; let seed = k * 7919 + 123457; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3 && !fs.nibble; i++) F.update(fs, s, 0, 1 / 30, rng); if (fs.nibble) n++; } return n; };
  const b0 = bites(false), b1 = bites(true); assert(b1 > b0 * 2.5, '時合いではアタリが早い ' + b0 + ' → ' + b1);
  const fi = D.FISH.find(f => f.id === 'aji'), avg = up => { let seed = 7, a = 0; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 2000; i++) a += C.rollSize(fi, rng, up); return a / 2000; };
  assert(avg(C.JIAI.up) > avg(0) && avg(C.JIAI.up) <= fi.size[1], '時合いは大きいのが出やすい');
  const t = C.newState(); C.startJiai(t, 'sand', 0, 0); C.sleep(t); assert(!t.jiai, '眠ると時合いは終わる');
  console.log('ok 時合い', b0, b1); }

// #20: エリアの主
{ const Q = require('./js/quest.js'), s = C.newState(); s.worldRank = 12; s.bonusExp = 40000;
  let seed = 5; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const n = D.NUSHI.list.find(x => x.id === 'harbor'), bait = D.BAITS.find(b => b.family === n.bait).id;
  const count = st => { let k = 0; for (let i = 0; i < 3000; i++) if (C.rollFish(st, rng).nushi) k++; return k; };
  D.NUSHI.list.forEach(x => { const f = D.FISH.find(y => y.id === x.base); assert(f && f.locs.includes(x.loc) && x.time !== 'night' && D.BAITS.some(b => b.family === x.bait), '主のデータ ' + x.id); });
  Object.assign(s, { location: n.loc, time: n.time, weather: n.weather, bait });
  const hit = count(s); assert(hit > 3000 * D.NUSHI.chance * 0.7 && hit < 3000 * D.NUSHI.chance * 1.3, '条件がそろうと出ることがある ' + hit);
  [['weather', 'sunny'], ['time', 'noon'], ['bait', 'mimizu'], ['location', 'sand']].forEach(([k, v]) => { const t = Object.assign({}, s, { [k]: v }); assert(count(t) === 0, '条件がそろわないと主は出ない: ' + k); });
  const nf = C.nushiFish(n); assert(nf.id === n.base && nf.rarity === 'legendary' && nf.name === n.name && nf.price > D.FISH.find(f => f.id === n.base).price, '主はもとの魚として図鑑に入り、名前・値段は主のもの');
  // ファイト: 最初の2回は いちばん強く・長く暴れる
  const fs = { phase: 'fight', rod: D.RODS[0], reel: D.REELS[0], fish: nf, size: nf.size[0], fishDist: 50, maxDist: 99, tension: 0.5, danger: 0, mode: 'calm', modeT: 0.01 }; const runs = [];
  for (let i = 0; i < 3000 && runs.length < 3; i++) { const was = fs.mode; F.update(fs, s, 0.3, 1 / 30, rng); fs.danger = 0; if (was === 'calm' && fs.mode === 'run') runs.push({ b: fs.burst, t: fs.modeT }); }
  assert(runs.length === 3 && runs[0].b === 1 && runs[1].b === 1 && fs.bigRuns === F.TUNE.nushiRuns, '主は2回大きく暴れる ' + JSON.stringify(runs));
  // うわさ: ランクが上がるごとにヒントが増える。釣ったら記録・称号・もう出ない
  const r0 = C.newState(); r0.bonusExp = 0; const h = st => (Q.nushiRumors(st).find(r => r.nushi.id === 'sand') || { hints: [] }).hints.length;
  const r1 = C.newState(); r1.worldRank = 12; r1.bonusExp = 2000; assert(h(r0) <= h(r1) && h(r1) <= 3, 'ランクでヒントが増える ' + h(r0) + ' ' + h(r1));
  const o = Q.onCatch(s, nf, 100, n.loc); assert(o.nushi === n && s.nushi.harbor.size === 100 && Q.titles(s).includes(n.title), '釣ると記録と称号');
  assert(count(s) === 0 && !Q.nushiRumors(s).some(r => r.nushi === n), '1回釣ったらもう出ない・うわさも消える');
  console.log('ok 主', hit); }

// ---- 泳ぐ魚影（#33）: 近くに投げると、その影が食いつきやすい ----
{ const Sh = require('./js/shoal.js'), K = C.SHOAL, s = C.newState(); let seed = 11; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647, wet = () => true;
  const list = Sh.create(rng); Sh.update(list, s, 0, 0, 0.1, wet, rng);
  assert(list.length === K.count && list.every(x => x.fish && x.size >= x.fish.size[0] && x.wet), '魚影は魚種と大きさを持つ');
  const sh = list[0], c0 = sh.cx; Sh.update(list, s, 3, 3, 1, wet, rng); assert(sh.cx === c0, '魚影は人について来ない');
  Sh.update(list, s, 100, 100, 0.1, wet, rng); assert(Math.hypot(sh.cx - 100, sh.cz - 100) <= K.spread, '遠く離れたら人の近くへ移る');
  assert(Sh.near(list, sh.x, sh.z) && Sh.near(list, sh.x + K.radius * 10, sh.z + K.radius * 10) === null, '近くの影だけ見つかる');
  sh.wet = false; assert(Sh.near([sh], sh.x, sh.z) === null, '見えていない影は数えない');
  const bites = shoal => { let n = 0; for (let k = 0; k < 400; k++) { const fs = F.create(); F.begin(fs, s, 20); fs.shoal = shoal && { fish: sh.fish, size: sh.size }; let sd = k * 7919 + 99991; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 3 && !fs.nibble; i++) F.update(fs, s, 0, 1 / 30, r); if (fs.nibble) n++; } return n; };
  const b0 = bites(false), b1 = bites(true); assert(b1 > b0 * 1.8 && b1 < 400, '影の近くでは食いつきやすい（必ずではない） ' + b0 + ' → ' + b1);
  const fs = F.create(); F.begin(fs, s, 20); const mine = list[1]; mine.taken = false; mine.size = mine.fish.size[1]; fs.shoal = mine; fs.jiai = true;
  for (let i = 0; i < 5000 && !fs.nibble; i++) F.update(fs, s, 0.6, 0.02, rng);
  assert(fs.nibble.size === mine.size, '影の大きさの魚が掛かる（引き直さない）')
  assert(fs.nibble.fish === mine.fish && mine.taken && !fs.shoal, '食いつくのはその影の魚。影は別の場所へ移る');
  const cx = mine.cx; Sh.update(list, s, 0, 0, 0.1, wet, rng); assert(!mine.taken && mine.cx !== cx, '食いついた影は移動する');
  console.log('ok 魚影', b0, '→', b1); }

// ---- カヤック（#38）: 沖では影のない所の魚が大きめ ----
{ const s = C.newState(), avg = off => { let sum = 0, n = 0; for (let k = 0; k < 300; k++) { const fs = F.create(); F.begin(fs, s, 20); fs.offshore = off; let sd = k * 7919 + 4242; const r = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 20000 && !fs.nibble; i++) F.update(fs, s, 0.6, 0.02, r); const f = fs.nibble.fish; sum += (fs.nibble.size - f.size[0]) / (f.size[1] - f.size[0]); n++; } return sum / n; };
  const a0 = avg(false), a1 = avg(true); assert(a1 > a0 * 1.2, '沖では大きい魚が出やすい ' + a0.toFixed(2) + ' → ' + a1.toFixed(2)); console.log('ok 沖', a0.toFixed(2), '→', a1.toFixed(2)); }

// ---- 一定の速さで巻き続けるだけでは、伝説の魚は釣れない（#25）----
{ const legs = D.FISH.filter(f => f.rarity === 'legendary');
  const win = (rod, reel, v, fish, sf, seed) => { let a = seed * 7919 + 13; const rng = () => (a = (a * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const s2 = C.newState(); s2.rod = rod; s2.reel = reel; s2.location = fish.locs[0]; s2.bait = fish.baits[0];
    const fs = F.create(); F.begin(fs, s2, 12); Object.assign(fs, { phase: 'fight', fish, size: fish.size[0] + (fish.size[1] - fish.size[0]) * sf, fishDist: 12, maxDist: 12 + 3 * (1 - F.TUNE.escape * F.grip({ fish, rod: fs.rod, reel: fs.reel })), tension: 0.5, danger: 0, mode: 'calm', modeT: 3, burst: 0 });
    for (let t = 0; t < 180 && fs.phase === 'fight'; t += 1 / 30) F.update(fs, s2, typeof v === 'function' ? v(fs) : v, 1 / 30, rng);
    return fs.result && fs.result.type === 'caught'; };
  const rate = (rod, reel, v) => { let n = 0, k = 0; for (const f of legs) for (const sf of [0.2, 0.5, 0.8]) for (let i = 1; i <= 4; i++) { if (win(rod, reel, v, f, sf, i)) n++; k++; } return n / k; };
  for (const v of [0.6, 0.8, 1.2, 1.6, 2, 2.4]) { const u = rate('iso', 'hispeed', v), r = rate('carbon', 'smooth', v); assert(u <= 0.05 && r <= 0.1, `一定の速さ ${v} で巻き続けても、アンコモン ${u}・レア ${r} の道具では伝説は釣れない`); }
  const skilled = v => fs => fs.mode === 'run' ? F.vmax(fs.rod) * (1 + (fs.reel.drag || 0)) * 0.15 : F.vmax(fs.rod) * (1 + (fs.reel.drag || 0)) * 0.85;
  assert(rate('iso', 'hispeed', skilled()) <= 0.05, 'アンコモンの道具では、上手く巻いても伝説は釣れない'); const sr = rate('carbon', 'smooth', skilled()); assert(sr >= 0.4, 'レアの道具なら、暴れる間ゆるめれば伝説も釣れる ' + sr);
  console.log('ok 伝説の抜け道', sr.toFixed(2)); }

// ---- あわせで竿をあおる合図（#7）: あわせるたびに strikeSeq が増える。何もいない時は増えない ----
{ const st2 = C.newState(), fs = F.create(); F.begin(fs, st2, 20); let seed = 5; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  F.strike(fs, rng); assert(!fs.strikeSeq, '何もいない時のあわせは合図なし');
  for (let i = 0; i < 20000 && !fs.nibble; i++) F.update(fs, st2, 0.6, 0.02, rng);
  F.strike(fs, rng); assert(fs.strikeSeq === 1, '早すぎるあわせにも合図'); console.log('ok あおり合図'); }

// ファイトの左右の走りと竿の倒し
{ let seed = 9; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const mk = (fish, tilt, dir) => ({ phase: 'fight', rod: D.RODS[0], reel: D.REELS[0], fish, size: fish.size[0], fishDist: 20, maxDist: 99, tension: 0.5, danger: 0, mode: 'run', modeT: 99, burst: 0, runDir: dir, lat: 0, tilt });
  const probe = (fish, tilt, dir) => { const fs = mk(fish, tilt, dir); for (let i = 0; i < 20; i++) { F.update(fs, {}, 0.3, 1 / 30, rng); fs.danger = 0; } return { d: fs.fishDist, t: fs.tension, lat: fs.lat }; };
  const hardF = D.FISH.find(f => f.difficulty >= F.TUNE.latFull), easyF = D.FISH.find(f => f.difficulty === 1);
  const none = probe(hardF, 0, 1), against = probe(hardF, -1, 1), along = probe(hardF, 1, 1);
  assert(against.d < none.d && none.d < along.d && against.t < none.t && none.t < along.t, '逆倒しで引き・テンションが下がり、同じ向きで上がる ' + JSON.stringify([against, none, along]));
  assert(Math.abs(probe(hardF, 1, -1).d - against.d) < 1e-9, '向きと倒しの符号の積だけで決まる');
  const e = [probe(easyF, -1, 1), probe(easyF, 0, 1), probe(easyF, 1, 1)];
  assert(Math.abs(e[2].t - e[0].t) < Math.abs(along.t - against.t), '序盤の魚は竿の倒しの効きが弱い');
  assert(none.lat > 0 && probe(hardF, 0, -1).lat < 0 && Math.abs(probe(easyF, 0, 1).lat) < none.lat, '魚は走る向きへ横にふれる（弱い魚は小さい）');
  const calm = mk(hardF, 1, 1); calm.mode = 'calm'; calm.lat = 2; F.update(calm, {}, 0.3, 1 / 30, rng); assert(calm.lat < 2, '落ち着くと戻る');
  // 暴れに入るたびに向きが決まり、左右の両方が出る。主は大暴れの途中で向きが変わることがある
  const seen = new Set(), fs = mk(hardF, 0, 0); fs.mode = 'calm'; fs.modeT = 0.01;
  for (let i = 0; i < 6000; i++) { F.update(fs, {}, 0.3, 1 / 30, rng); fs.danger = 0; fs.fishDist = 20; if (fs.mode === 'run') seen.add(fs.runDir); }
  assert(seen.has(1) && seen.has(-1) && !seen.has(0), '走る向きは左右どちらも出る');
  const nf = D.FISH.find(f => f.difficulty >= 3); let flips = 0;
  for (let sz = 0; sz < 40; sz++) { const q = mk(Object.assign({}, nf, { nushi: true }), 0, 0); q.size = nf.size[0] + sz; q.mode = 'calm'; q.modeT = 0.01; let was = 0;
    for (let i = 0; i < 1500 && (q.bigRuns || 0) < 1 + 0; i++) { F.update(q, {}, 0.3, 1 / 30, rng); q.danger = 0; q.fishDist = 20; }
    for (let i = 0; i < 200 && q.mode === 'run'; i++) { const d0 = q.runDir; F.update(q, {}, 0.3, 1 / 30, rng); q.danger = 0; q.fishDist = 20; if (q.mode === 'run' && q.runDir !== d0) { flips++; break; } } }
  assert(flips > 0 && flips < 40, '主の大暴れは途中で向きが変わることがある ' + flips);
  console.log('ok 左右の走りと竿の倒し'); }

// ゲージの端: 適正付近は0、端（0.95/0.05）で1
{ assert(F.edge(0.5) === 0 && F.edge(0.7) === 0 && F.edge(0.95) > 0.999 && F.edge(0.05) > 0.999 && F.edge(0.85) > 0 && F.edge(0.85) < 1, 'F.edge'); console.log('ok ゲージの端'); }

// 根潜り（根魚・難しい魚が暴れ始めるときに予告→引き剥がすか、根に入られる）
{ let seed = 4; const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647, T = F.TUNE;
  const mk = (fish, rod, reel, k = 0) => ({ phase: 'fight', rod, reel, fish, size: fish.size[0] + (fish.size[1] - fish.size[0]) * (k % 10) / 10, fishDist: 10, maxDist: 13, tension: 0.5, danger: 0, mode: 'calm', modeT: 0.5, burst: 0, root: null, rootN: 0, runDir: 0, lat: 0 });
  const vm = fs => F.vmax(fs.rod) * (1 + fs.reel.drag), base = fs => fs.mode === 'run' ? 0.1 * vm(fs) : 0.8 * vm(fs);
  const warns = (fish, n = 60) => { let w = 0; for (let k = 0; k < n; k++) { const fs = mk(fish, D.RODS[1], D.REELS[1], k); let seen = false; for (let i = 0; i < 6000 && fs.phase === 'fight'; i++) { F.update(fs, {}, base(fs), 1 / 30, rng); if (fs.root) seen = true; } if (seen) w++; } return w; };
  const fid = id => D.FISH.find(f => f.id === id);
  assert(D.FISH.find(f => f.reef && f.difficulty < T.rootMinDiff) && warns(D.FISH.find(f => f.reef && f.difficulty < T.rootMinDiff)) === 0, '序盤の魚（難しさ低）は根潜りしない（根魚でも）');
  assert(warns(D.FISH.find(f => !f.reef && f.difficulty >= T.rootMinDiff && f.difficulty < T.rootHard)) === 0, '根魚でない・難しくない魚は根潜りしない');
  assert(fid('kasago').reef && warns(fid('kasago')) > 5, '根魚（カサゴ）は根潜りする');
  assert(warns(D.FISH.find(f => !f.reef && f.difficulty >= T.rootHard)) > 0, '難しい魚は根魚でなくても根潜りする');
  // 予告中に速巻きで引き剥がす: 根が外れ、テンションが跳ね、距離が縮む
  let fs = mk(fid('kasago'), D.RODS[1], D.REELS[1]); fs.mode = 'run'; fs.modeT = 9; fs.root = { s: 'warn', t: 0, pry: 0, dir: 1 }; const d0 = fs.fishDist, t0 = fs.tension;
  for (let i = 0; i < 90 && fs.root; i++) F.update(fs, {}, vm(fs), 1 / 30, rng);
  assert(!fs.root && fs.rootWon === 1 && fs.tension > t0 + 0.1 && fs.fishDist < d0, '速巻きで引き剥がせる ' + JSON.stringify([fs.rootWon, fs.tension, fs.fishDist]));
  // 画面の文字は、根潜りのときは普段と逆の指示になる
  fs = mk(fid('kasago'), D.RODS[1], D.REELS[1]); fs.mode = 'run'; fs.modeT = 9; fs.root = { s: 'warn', t: 0, pry: 0, dir: 1 }; F.update(fs, {}, 0, 1 / 30, rng);
  assert(fs.msg === '根に潜る！ 一気に巻け！', '予告のときの文字 ' + fs.msg);
  fs.root.s = 'hole'; F.update(fs, {}, 0, 1 / 30, rng); assert(fs.msg === '根に入られた…待て', '根の中の文字 ' + fs.msg);
  fs.root = null; fs.mode = 'run'; F.update(fs, {}, 0, 1 / 30, rng); assert(fs.msg === '暴れてる！ ゆっくり！', '根潜りでなければ今まで通り ' + fs.msg);
  // 何もしないと根に入られる: 巻けない・テンションは下がる・距離が戻る。一定時間でおわる
  fs = mk(fid('kasago'), D.RODS[1], D.REELS[1]); fs.mode = 'run'; fs.modeT = 9; fs.root = { s: 'warn', t: 0, pry: 0, dir: 1 }; fs.tension = 0.7;
  for (let i = 0; i < 200 && fs.root && fs.root.s === 'warn'; i++) F.update(fs, {}, 0, 1 / 30, rng);
  assert(fs.root && fs.root.s === 'hole', '予告のあいだ巻かないと根に入られる');
  const dh = fs.fishDist, th = fs.tension; for (let i = 0; i < 30; i++) F.update(fs, {}, vm(fs), 1 / 30, rng);
  assert(fs.fishDist > dh && fs.tension < th && fs.phase === 'fight', '根の中では巻いても寄らず、距離が戻り、テンションが下がる');
  for (let i = 0; i < 200 && fs.root; i++) F.update(fs, {}, 0, 1 / 30, rng); assert(!fs.root && fs.phase === 'fight', '根の中は一定時間で終わる');
  // 引き剥がしの後も速巻きを続けると切れうる（弱い道具）。ふつうの道具できれいに巻けば釣れる
  const tryIt = (gi, lag) => { const r = {}; for (let k = 0; k < 30; k++) { const f = mk(fid('kasago'), D.RODS[gi], D.REELS[gi], k); let until = -1, t = 0;
    for (let i = 0; i < 6000 && f.phase === 'fight'; i++) { t += 1 / 30; if (f.root && f.root.s === 'warn') until = t + (lag ? 0.5 : 0); F.update(f, {}, f.root && f.root.s === 'warn' || t < until ? vm(f) : base(f), 1 / 30, rng); } r[f.result.type] = (r[f.result.type] || 0) + 1; } return r; };
  const weak = tryIt(0, true), ok = tryIt(1, false);
  assert((weak.break || 0) > 0 && (ok.caught || 0) === 30, '引き剥がし失敗（切れる）もあり、ふつうの道具できれいに巻けば釣れる ' + JSON.stringify([weak, ok]));
  console.log('ok 根潜り', JSON.stringify([weak, ok])); }

// 掲示板は、駐輪場・自販機とは反対側（ホテルのドアの右）にある
for (const id of W.order) { const A = W.areas[id]; if (!A.bulletin || !A.hotel) continue; const door = A.hotelDoor.x / A.T; assert(A.bulletin.c > door && A.vending.c < door && A.parking.c < door, id + ' 掲示板は駐輪場の反対側'); assert(A.bulletin.c + 1 <= A.shop.c, id + ' 掲示板は釣具屋にかぶらない'); } console.log('ok 掲示板の位置');

// ---- 効果音（#1）: 新しい音が、音の出せない環境（Node）でも落ちずに呼べる ----
{ const Sfx = require('./js/sfx.js'); ['strike', 'near', 'flock', 'nushi', 'levelup'].forEach(k => { assert(typeof Sfx[k] === 'function', '効果音 ' + k); Sfx[k](); }); console.log('ok 効果音'); }
