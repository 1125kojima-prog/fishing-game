// ゲームロジック（DOM非依存。node でもテスト可能）
(function (root) {
  const D = root.GameData || require('./data.js');
  const RARITY_WEIGHT = { common: 60, uncommon: 25, rare: 12, epic: 6, legendary: 3 };
  const BAIT_BONUS = 3;      // 好みの餌なら出現率3倍
  const TIME_BONUS = 2;      // 好みの時間帯なら2倍
  const WEATHER_BONUS = 1.5; // 好みの天気なら1.5倍

  const byId = (list, id) => list.find(x => x.id === id);

  const newToday = () => ({ count: 0, coins: 0, newFish: [], records: [] });
  function newState() {
    return {
      coins: 0,
      ownedRods: ['keiryu'], ownedReels: ['basic'], reel: 'basic', ownedBike: false, ownedClothes: ['nohat', 'cap', 'vest', 'jeans', 'boots'], outfit: { hat: 'cap', top: 'vest', bottom: 'jeans', shoes: 'boots' }, ownedBaits: ['mimizu', 'spoon'], lastBait: { bait: 'mimizu', lure: 'spoon' },
      gender: 'm',   // 'm' | 'f'（クローゼットでいつでも変えられる。見た目は render3d.js の buildPlayer）
      rod: 'keiryu', bait: 'mimizu', location: 'stream',
      time: 'morning', weather: 'sunny',
      clock: 6, day: 1, waypoints: ['sand_gate', 'stream_gate', 'biglake_gate', 'amazon_gate', 'rocks_gate', 'harbor_gate', 'tropical_gate'], // clock = ゲーム内の時刻(時)。1日=現実の10分
      fpv: false,   // 一人称視点（false は三人称。画面右上のボタンで切りかえ）
      tipSeen: false,   // はじめの案内を出したか（初回だけ出す。古いセーブは出さない）
      pos: null,   // 最後にいた場所 { area, x, y }（再読み込みで続きから。main.js の save() が入れる）
      ad: null,    // ホテルの掲示板の広告 { type:'bigboat' } / { type:'tourney', kind:'size'|'count', area }
      entry: null, // 釣り大会の参加登録 { kind, area, day }（開催日の朝に始まる）
      event: null, // 開催中の釣り大会
      cooler: [], // 釣ったまま未売却の魚 { id, size, coins }
      today: newToday(), nextWeather: null, jiai: null, nushi: {},   // 今日のふり返り（眠ると0に戻る）・明日の朝の天気（予報。#21）
      book: {}, // fishId -> { count, maxSize }
      priceScale: D.PRICE_SCALE,   // お金の桁（古いセーブの所持金を、いまの桁に合わせるため）
      ownedKayak: false,  // 北の湖のカヤック（桟橋の売主から買う。買えばいつでも乗れる）
      ownedBoat: false,   // 自家用の船（港の堤防の端の売主から買う。乗れるようになるのは今後）
      worldRank: 1,   // 世界ランク。昇格試験に合格すると+1。釣り人ランクは 5×世界ランク までしか上がれない
      exam: null, examNote: null,   // 受けている昇格試験（js/quest.js）／前回の結果のひとこと
      npc: {},   // 登場人物からの依頼 id -> { status: 'active'|'done', got }（js/quest.js）
      baitCount: {},   // 餌の残り（ミミズ・ルアー以外は有限。1種類 BAIT_MAX 個まで）
      quests: [], questDay: 0, bonusExp: 0, rankSeen: null,   // rankSeen: 最後に知らせたランク（null は未設定。js/quest.js の checkRank が今のランクを入れる）
   // 今日の依頼（js/quest.js）／依頼でもらった経験値
    };
  }

  const rodOf = s => byId(D.RODS, s.rod);
  const reelOf = s => byId(D.REELS, s.reel) || D.REELS[0];
  const locOf = s => byId(D.LOCATIONS, s.location);
  const canFish = s => true;   // どの竿でもどこでも投げられる（強い竿ほど遠くまで飛び、大物に耐える）

  const familyOf = id => { const b = byId(D.BAITS, id); return b ? b.family : id; };
  // ルアーの色が今の時間帯・天気に合っていれば少し有利（時間×1.4 / 天気×1.3）
  function colorBonus(s) { const b = byId(D.BAITS, s.bait); if (!b || b.kind !== 'lure') return 1; return (b.times.includes(s.time) ? 1.4 : 1) * (b.weather.includes(s.weather) ? 1.3 : 1); }
  function fishWeights(s) {
    return D.FISH.filter(fi => fi.locs.includes(s.location)).map(fi => ({
      fish: fi,
      w: RARITY_WEIGHT[fi.rarity] * (fi.baits.includes(familyOf(s.bait)) ? BAIT_BONUS : 1) * colorBonus(s)
        * (fi.times.includes(s.time) ? TIME_BONUS : 1)
        * (fi.weather.includes(s.weather) ? WEATHER_BONUS : 1),
    }));
  }

  // ---- 主（#20）: 条件がそろっているときだけ、先に主の抽選をする ----
  const nushiHere = s => D.NUSHI.list.find(n => n.loc === s.location && n.time === s.time && n.weather === s.weather && n.bait === familyOf(s.bait) && !(s.nushi || {})[n.id]);
  const nushiCache = {};
  // 主の魚: もとの魚の id・絵のまま、名前・大きさ・値段・レア度だけ主のもの
  const nushiFish = n => nushiCache[n.id] || (nushiCache[n.id] = Object.assign({}, byId(D.FISH, n.base), { name: n.name, size: n.size, rarity: 'legendary', price: byId(D.FISH, n.base).price * D.NUSHI.price, nushi: n.id }));
  function rollFish(s, rng = Math.random) {
    const nu = nushiHere(s); if (nu && rng() < D.NUSHI.chance) return nushiFish(nu);
    const ws = fishWeights(s);
    let r = rng() * ws.reduce((a, x) => a + x.w, 0);
    for (const x of ws) { r -= x.w; if (r <= 0) return x.fish; }
    return ws[ws.length - 1].fish;
  }

  // 大型ほど出にくい（二乗で小さい側に寄せる）
  function rollSize(fi, rng = Math.random, up = 0) {   // up: 0〜1。大きい側へ寄せる（時合い）
    const [min, max] = fi.size, r = rng() * rng();
    return Math.round((min + (max - min) * (r + (1 - r) * up)) * 10) / 10;
  }

  // タイミング判定の幅（0〜1）。難しい魚ほど狭く、強い竿ほど広い。
  function hitZoneWidth(fi, rod) {
    return Math.min(0.5, Math.max(0.08, 0.34 - fi.difficulty * 0.04 + rod.power * 0.03));
  }

  const sellPrice = (fi, size) =>
    Math.round(fi.price * (0.7 + 0.6 * (size - fi.size[0]) / (fi.size[1] - fi.size[0] || 1)));

  function recordCatch(s, fi, size) {
    const e = s.book[fi.id];
    const isNew = !e;
    const isRecord = !e || size > e.maxSize;
    s.book[fi.id] = { count: (e ? e.count : 0) + 1, maxSize: isRecord ? size : e.maxSize };
    const coins = sellPrice(fi, size);
    s.cooler.push({ id: fi.id, size, coins }); // お金になるのはホテルのカウンターで売ったとき
    const t = s.today || (s.today = newToday()); t.count++; if (isNew) t.newFish.push(fi.id); else if (isRecord) t.records.push({ id: fi.id, size });
    return { isNew, isRecord, coins };
  }

  // クーラーの魚をすべて売る。売った内容を返す（売却画面の演出用）
  function sellAll(s) {
    const items = s.cooler.splice(0), total = items.reduce((a, x) => a + x.coins, 0);
    s.coins += total; (s.today || (s.today = newToday())).coins += total;
    return { items, total };
  }

  function buyCloth(s, id) { const c = byId(D.CLOTHES, id); if (!c || c.rank || s.ownedClothes.includes(id) || s.coins < c.price) return false; s.coins -= c.price; s.ownedClothes.push(id); return true; }
  function wear(s, id) { const c = byId(D.CLOTHES, id); if (!c || !s.ownedClothes.includes(id)) return false; s.outfit = Object.assign({}, s.outfit, { [c.slot]: id }); return true; }
  const BIKE_PRICE = 500 * D.PRICE_SCALE;
  function buyBike(s) { if (s.ownedBike || s.coins < BIKE_PRICE) return false; s.coins -= BIKE_PRICE; s.ownedBike = true; return true; }
  const RANK_REQ = { epic: 10, legendary: 20 };
  const rankReq = item => (item && RANK_REQ[item.rarity]) || 0;   // 道具を買えるようになる釣り人ランク
  // エリアは釣り人ランクが上がるごとに1つずつ解放（5ランクにつき1つ）。最初は砂浜（ホテルのあるエリア）
  const AREA_RANK = { sand: 1, harbor: 5, stream: 10, biglake: 15, rocks: 20, tropical: 25, amazon: 30 };
  const areaRank = id => AREA_RANK[id] || 1;
  const areaUnlocked = (s, id) => anglerRank(s).rank >= areaRank(id);
  // ---- 餌は有限（ミミズとルアーは無限）。1種類999個まで。釣れるたびに1個減る ----
  const BAIT_MAX = 999, BAIT_PACK = 10;
  const finiteBait = b => !!b && b.kind === 'bait' && b.id !== 'mimizu';
  const baitLeft = (s, id) => finiteBait(byId(D.BAITS, id)) ? ((s.baitCount || {})[id] || 0) : Infinity;
  const baitUsable = (s, id) => (s.ownedBaits.includes(id) || id === 'mimizu') && baitLeft(s, id) > 0;
  const baitPrice = (b, n) => Math.ceil(b.price * n / BAIT_PACK);   // price は10個の値段
  function buyBait(s, id, n) {
    const b = byId(D.BAITS, id); if (!finiteBait(b) || !(n > 0)) return false;
    s.baitCount = s.baitCount || {}; const cur = s.baitCount[id] || 0, cost = baitPrice(b, n);
    if (cur + n > BAIT_MAX || s.coins < cost) return false;
    s.coins -= cost; s.baitCount[id] = cur + n; if (!s.ownedBaits.includes(id)) s.ownedBaits.push(id); return true;
  }
  // 魚が釣れたときに呼ぶ。使っている餌が1個減る。なくなったら { empty: true, name }
  function useBait(s) {
    const b = byId(D.BAITS, s.bait); if (!finiteBait(b)) return { left: Infinity, empty: false };
    s.baitCount = s.baitCount || {}; s.baitCount[b.id] = Math.max(0, (s.baitCount[b.id] || 0) - 1);
    return { left: s.baitCount[b.id], empty: s.baitCount[b.id] === 0, name: b.name };
  }
  // 使えない餌をつけたままなら、持っている別の餌（なければミミズ）に替える。替えたら名前を返す
  function fixBait(s) {
    if (baitUsable(s, s.bait)) return null;
    const last = (s.lastBait || {}).bait, alt = D.BAITS.find(b => b.kind === 'bait' && b.id === last && baitUsable(s, b.id)) || D.BAITS.find(b => b.id === 'mimizu');
    s.bait = alt.id; (s.lastBait = s.lastBait || {}).bait = alt.id; return alt.name;
  }
  const BOAT_PRICE = 10000000;
  function buyBoat(s) { if (s.ownedBoat || s.coins < BOAT_PRICE) return false; s.coins -= BOAT_PRICE; s.ownedBoat = true; return true; }
  const KAYAK_PRICE = 100000;
  function buyKayak(s) { if (s.ownedKayak || s.coins < KAYAK_PRICE) return false; s.coins -= KAYAK_PRICE; s.ownedKayak = true; return true; }
  function buy(s, kind, id) {
    const item = byId(kind === 'rod' ? D.RODS : kind === 'reel' ? D.REELS : D.BAITS, id);
    const owned = kind === 'rod' ? s.ownedRods : kind === 'reel' ? s.ownedReels : s.ownedBaits;
    if (!item || owned.includes(id) || finiteBait(item)) return false;   // 有限の餌は buyBait で買う
    if (kind !== 'bait' && anglerRank(s).rank < rankReq(item)) return false;   // エピックはランク10、伝説はランク20から
    if (s.coins < item.price) return false;
    s.coins -= item.price; owned.push(id);
    return true;
  }

  // 1回の釣りが終わるごとに時間が進み、天気は変わることがある
  function advance(s, rng = Math.random) {
    const i = D.TIMES.findIndex(t => t.id === s.time);
    s.time = D.TIMES[(i + 1) % D.TIMES.length].id;
    if (rng() < 0.5) {
      let r = rng() * D.WEATHERS.reduce((a, w) => a + w.weight, 0);
      for (const w of D.WEATHERS) { r -= w.weight; if (r <= 0) { s.weather = w.id; break; } }
    }
  }

  // ---- ゲーム内時計: 1日(24時間)=現実の10分。19時で夜、ホテルで朝まで休む ----
  const DAY_SECONDS = 600;
  const slotOf = h => h >= 6 && h < 11 ? 'morning' : h >= 11 && h < 16 ? 'noon' : h >= 16 && h < 19 ? 'evening' : 'night';
  function rerollWeather(s, rng = Math.random) {
    let r = rng() * D.WEATHERS.reduce((a, w) => a + w.weight, 0);
    for (const w of D.WEATHERS) { r -= w.weight; if (r <= 0) { s.weather = w.id; break; } }
  }
  // 明日の朝の天気（予報）。まだ決まっていなければ決める。朝のあとは、これまでどおり時間帯ごとに変わることがある
  const forecast = (s, rng = Math.random) => s.nextWeather || (s.nextWeather = (t => (rerollWeather(t, rng), t.weather))({}));
  // ホテルの掲示板: 時間帯が変わるたびに、ときどき大型ボート釣りの広告が出る
  const AD_CHANCE = 0.4, BIGBOAT_FEE = 300 * D.PRICE_SCALE, TOURNEY_AREAS = ['stream', 'biglake', 'amazon', 'sand', 'rocks', 'harbor', 'tropical'];
  function rollAd(s, rng = Math.random) {
    const open = TOURNEY_AREAS.filter(a => areaUnlocked(s, a));   // 行けないエリアの大会は出さない
    if (rng() >= AD_CHANCE) { s.ad = null; return; }
    s.ad = rng() < 0.4 ? { type: 'bigboat' }
      : { type: 'tourney', kind: rng() < 0.5 ? 'size' : 'count', area: open[Math.floor(rng() * open.length)] };
  }
  function tick(s, dt, rng = Math.random) {
    s.clock += dt * 24 / DAY_SECONDS;
    const prev = s.time; s.time = slotOf(s.clock);
    const slotChanged = prev !== s.time;
    if (slotChanged) { if (rng() < 0.5) rerollWeather(s, rng); rollAd(s, rng); }
    return { slotChanged };
  }
  const isNight = s => s.time === 'night';
  // ---- 時合い（#19）: ときどき、いまいるエリアの水辺の1か所に、少しのあいだ鳥が集まる。そこではアタリが早く、大きいのが出やすい ----
  // perHour: ゲーム内1時間に起きる確率 / hours: 続く長さ（ゲーム内。1時間=現実の約25秒）/ bite: アタリの確率の倍率 / up: 大きさを大きい側へ寄せる割合 / radius: 効く範囲（タイル）
  const JIAI = { perHour: 0.2, hours: 1, bite: 4, up: 0.35, radius: 4, near: [5, 14] };   // near: 起きる場所の、プレイヤーからの距離（タイル）
  // 毎フレーム呼ぶ。'end' = 時間切れで消えた / 'start' = 起こしてよい（場所は呼ぶ側が水辺から選んで startJiai）。夜と大会中は起こさない
  function jiaiTick(s, dt, rng = Math.random) {
    if (s.jiai && s.clock >= s.jiai.until) { s.jiai = null; return 'end'; }
    if (!s.jiai && s.time !== 'night' && !s.event && rng() < JIAI.perHour * dt * 24 / DAY_SECONDS) return 'start';
    return null;
  }
  const startJiai = (s, area, x, y) => { s.jiai = { area, x, y, until: s.clock + JIAI.hours }; return s.jiai; };
  // 泳ぐ魚影（#33）: 仕掛けが魚影の radius タイル以内にあると、その魚影が bite 倍で食いつく
  const SHOAL = { count: 14, bite: 3, radius: 2.5, far: 18, spread: 24, dMin: 2, dSpan: 11, spMin: 0.2, spSpan: 0.5, wave: 0.5, shore: 6, offUp: 0.3 };   // shore: 岸からこのタイル数より遠い沖では、影のない所の魚が大きめ（offUp）
  const inJiai = (s, area, x, y, tile) => !!s.jiai && s.jiai.area === area && Math.hypot(x - s.jiai.x, y - s.jiai.y) <= JIAI.radius * tile;   // tile: 1タイルの長さ（world.js の T）
  function sleep(s, rng = Math.random) { s.jiai = null; s.day += 1; s.clock = 6; s.time = 'morning'; s.weather = forecast(s, rng); s.nextWeather = null; forecast(s, rng); s.today = newToday(); rollAd(s, rng); }
  const clockText = s => { const h = Math.floor(s.clock) % 24, m = Math.floor((s.clock % 1) * 60); return String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'); };

  const progress = s => ({ caught: Object.keys(s.book).length, total: D.FISH.length });

  // 釣り人ランク（メニューに出す）: 新しい種類 +30、1匹ごとにレア度に応じた経験値。最大60
  const RANK_STEP = 5;   // 世界ランク1つにつき、釣り人ランクが5上がれる
  const RANK_EXP = { common: 10, uncommon: 25, rare: 60, epic: 120, legendary: 250 }, RANK_MAX = 60;
  const rankNeed = r => 100 + (r - 1) * 40;   // ランク r → r+1 に必要な経験値
  // 古いセーブに残っている、消した魚をのぞく。経験値は残し、クーラーの魚は売値ぶんのコインにする
  function dropRemovedFish(s) {
    const gone = id => id in D.REMOVED_FISH, keep = x => !gone(x.id);
    for (const id of Object.keys(s.book).filter(gone)) { s.bonusExp = (s.bonusExp || 0) + 30 + (s.book[id].count || 0) * RANK_EXP[D.REMOVED_FISH[id]]; delete s.book[id]; }
    s.cooler.forEach(x => { if (gone(x.id)) s.coins += x.coins; }); s.cooler = s.cooler.filter(keep);
    if (s.today) { s.today.newFish = (s.today.newFish || []).filter(id => !gone(id)); s.today.records = (s.today.records || []).filter(keep); }
    s.quests = (s.quests || []).filter(q => !gone(q.fish)); if (s.exam && gone(s.exam.fish)) s.exam = null;   // 試験は受け直せる
    if (s.event) [s.event.player, ...s.event.bots].forEach(x => { x.catches = x.catches.filter(keep); });
  }
  function anglerRank(state) {
    let exp = state.bonusExp || 0, caught = 0, kinds = 0;
    for (const id in state.book) { const f = byId(D.FISH, id); if (!f) continue; const n = state.book[id].count || 0; caught += n; kinds++; exp += 30 + n * (RANK_EXP[f.rarity] || 10); }
    const cap = Math.min(RANK_MAX, RANK_STEP * Math.max(1, state.worldRank || 1));   // 試験に合格するまで、ここより上には上がれない
    let rank = 1, base = 0; while (rank < cap && exp >= base + rankNeed(rank)) { base += rankNeed(rank); rank++; }
    const waiting = rank < RANK_MAX && rank >= cap && exp >= base + rankNeed(rank);   // 経験値は足りているが、昇格試験待ち
    return { rank, exp, cur: Math.min(exp - base, rankNeed(rank)), next: rank >= RANK_MAX ? 0 : rankNeed(rank), caught, kinds, max: RANK_MAX, waiting, world: Math.max(1, state.worldRank || 1), cap };
  }

  root.GameCore = { nushiHere, nushiFish, JIAI, SHOAL, jiaiTick, startJiai, inJiai, forecast, rankReq, anglerRank, buyCloth, wear, BIKE_PRICE, buyBike, newState, rodOf, reelOf, locOf, canFish, fishWeights, rollFish, rollSize,
    dropRemovedFish, BOAT_PRICE, buyBoat, KAYAK_PRICE, buyKayak,BAIT_MAX, BAIT_PACK, finiteBait, baitLeft, baitUsable, baitPrice, buyBait, useBait, fixBait, AREA_RANK, areaRank, areaUnlocked, hitZoneWidth, sellPrice, recordCatch, sellAll, buy, advance, tick, rollAd, BIGBOAT_FEE, TOURNEY_AREAS, isNight, sleep, slotOf, clockText, DAY_SECONDS, progress, byId };
  if (typeof module !== 'undefined') module.exports = root.GameCore;
})(typeof window !== 'undefined' ? window : globalThis);
