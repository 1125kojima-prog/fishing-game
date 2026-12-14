// ゲームロジック（DOM非依存。node でもテスト可能）
(function (root) {
  const D = root.GameData || require('./data.js');
  const RARITY_WEIGHT = { common: 60, uncommon: 25, rare: 12, legendary: 3 };
  const BAIT_BONUS = 3;      // 好みの餌なら出現率3倍
  const TIME_BONUS = 2;      // 好みの時間帯なら2倍
  const WEATHER_BONUS = 1.5; // 好みの天気なら1.5倍

  const byId = (list, id) => list.find(x => x.id === id);

  function newState() {
    return {
      coins: 0,
      ownedRods: ['keiryu'], ownedBaits: ['mimizu'],
      rod: 'keiryu', bait: 'mimizu', location: 'stream',
      time: 'morning', weather: 'sunny',
      book: {}, // fishId -> { count, maxSize }
    };
  }

  const rodOf = s => byId(D.RODS, s.rod);
  const locOf = s => byId(D.LOCATIONS, s.location);
  const canFish = s => rodOf(s).power >= locOf(s).minPower;

  function fishWeights(s) {
    return D.FISH.filter(fi => fi.locs.includes(s.location)).map(fi => ({
      fish: fi,
      w: RARITY_WEIGHT[fi.rarity] * (fi.baits.includes(s.bait) ? BAIT_BONUS : 1)
        * (fi.times.includes(s.time) ? TIME_BONUS : 1)
        * (fi.weather.includes(s.weather) ? WEATHER_BONUS : 1),
    }));
  }

  function rollFish(s, rng = Math.random) {
    const ws = fishWeights(s);
    let r = rng() * ws.reduce((a, x) => a + x.w, 0);
    for (const x of ws) { r -= x.w; if (r <= 0) return x.fish; }
    return ws[ws.length - 1].fish;
  }

  // 大型ほど出にくい（二乗で小さい側に寄せる）
  function rollSize(fi, rng = Math.random) {
    const [min, max] = fi.size;
    return Math.round((min + (max - min) * rng() * rng()) * 10) / 10;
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
    s.coins += coins;
    return { isNew, isRecord, coins };
  }

  function buy(s, kind, id) {
    const item = byId(kind === 'rod' ? D.RODS : D.BAITS, id);
    const owned = kind === 'rod' ? s.ownedRods : s.ownedBaits;
    if (!item || owned.includes(id)) return false;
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

  const progress = s => ({ caught: Object.keys(s.book).length, total: D.FISH.length });

  root.GameCore = { newState, rodOf, locOf, canFish, fishWeights, rollFish, rollSize,
    hitZoneWidth, sellPrice, recordCatch, buy, advance, progress, byId };
  if (typeof module !== 'undefined') module.exports = root.GameCore;
})(typeof window !== 'undefined' ? window : globalThis);
