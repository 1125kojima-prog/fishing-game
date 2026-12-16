// 毎日の依頼とランクのごほうび（DOM非依存。node でもテスト可能）
// - 朝（C.sleep のあと／起動時に今日の分がなければ）に Q.ensure() で依頼を3件出す。今日の依頼は、その日の終わりに入れ替わる
// - 釣るたびに Q.onCatch() で進みを数え、達成したらコインと経験値（state.bonusExp）がもらえる
// - 釣り人ランクが上がると、エピック／伝説の道具が買えるようになり、限定の服がもらえる（C.rankReq / Q.grantRankRewards）
(function (root) {
  const D = root.GameData || require('./data.js'), C = root.GameCore || require('./core.js');
  const COUNT = 3;
  const LV = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  const RAR_JA = { common: 'コモン', uncommon: 'アンコモン', rare: 'レア', epic: 'エピック', legendary: '伝説' };
  const byLoc = id => D.LOCATIONS.find(l => l.id === id);
  const ALL_LAND = D.LOCATIONS.filter(l => l.id !== 'offshore' && l.id !== 'sandfar').map(l => l.id);   // 歩いて行ける場所
  const landOf = s => ALL_LAND.filter(l => C.areaUnlocked(s, l));   // いま行ける場所（ランクで解放ずみ）
  const pick = (list, rng) => list[Math.floor(rng() * list.length)];

  // ランクごとに出る依頼のレア度の上限
  const maxLv = rank => rank < 5 ? 1 : rank < 12 ? 2 : rank < 25 ? 3 : 4;

  function rollQuests(s, rng = Math.random) {
    const rank = C.anglerRank(s).rank, top = maxLv(rank), qs = [], LAND = landOf(s), landFish = f => f.locs.some(l => LAND.includes(l));
    // 1) 同じ魚を何匹か（出やすいコモン・アンコモン）
    const easy = D.FISH.filter(f => landFish(f) && LV[f.rarity] <= 1);
    const f1 = pick(easy, rng), n = 2 + Math.floor(rng() * 3);
    qs.push({ type: 'count', fish: f1.id, n, got: 0, coins: Math.round(f1.price * n * 1.2) + 30, exp: 12 * n * (1 + LV[f1.rarity]) });
    // 2) 大きいのを1匹（その魚のサイズ幅の半分より上）
    const mid = D.FISH.filter(f => landFish(f) && LV[f.rarity] <= Math.min(top, 2) && f.id !== f1.id);
    const f2 = pick(mid, rng), min = Math.round(f2.size[0] + (f2.size[1] - f2.size[0]) * 0.5);
    qs.push({ type: 'size', fish: f2.id, n: 1, got: 0, minSize: min, coins: Math.round(f2.price * 1.6) + 50, exp: 40 * (1 + LV[f2.rarity]) });
    // 3) 場所を指定して、一定以上のレア度を1匹
    const rar = top >= 3 ? 'epic' : top >= 2 ? 'rare' : 'uncommon', loc = pick(LAND.filter(l => D.FISH.some(f => f.locs.includes(l) && LV[f.rarity] >= LV[rar])), rng);
    qs.push({ type: 'rarity', rarity: rar, loc, n: 1, got: 0, coins: 120 + 130 * LV[rar], exp: 60 + 70 * LV[rar] });
    qs.forEach((q, i) => { q.id = s.day + '-' + i; q.done = false; });
    return qs;
  }
  // 今日の依頼がなければ出す（古いセーブ・初回起動・朝）
  function ensure(s, rng = Math.random) {
    if (typeof s.bonusExp !== 'number') s.bonusExp = 0;
    if (!Array.isArray(s.quests) || s.questDay !== s.day || !s.quests.length) { s.quests = rollQuests(s, rng); s.questDay = s.day; return true; }
    return false;
  }

  const fishOf = q => D.FISH.find(f => f.id === q.fish);
  function describe(q) {
    if (q.type === 'count') return `${fishOf(q).name}を${q.n}匹釣る`;
    if (q.type === 'size') return `${fishOf(q).name}を${q.minSize}cm以上で1匹釣る`;
    return `${byLoc(q.loc).name}で${RAR_JA[q.rarity]}以上の魚を1匹釣る`;
  }
  const matches = (q, fish, size, loc) => q.type === 'count' ? fish.id === q.fish
    : q.type === 'size' ? fish.id === q.fish && size >= q.minSize
    : LV[fish.rarity] >= LV[q.rarity] && loc === q.loc;

  // ランクのごほうび: 道具のレア度ごとの必要ランク / 限定の服
  const RANK_REQ = { epic: 10, legendary: 20 };
  const rankReq = item => (item && RANK_REQ[item.rarity]) || 0;
  const REWARD_CLOTHES = [{ rank: 5, id: 'cap_gold' }, { rank: 15, id: 'jacket_master' }, { rank: 25, id: 'cargo_black' }];
  function grantRankRewards(s) {
    const rank = C.anglerRank(s).rank, got = [];
    REWARD_CLOTHES.forEach(r => { if (rank >= r.rank && !s.ownedClothes.includes(r.id) && D.CLOTHES.some(c => c.id === r.id)) { s.ownedClothes.push(r.id); got.push(r.id); } });
    return got;
  }
  // 次にランクで手に入るもの { rank, text }
  function nextUnlock(s) {
    const rank = C.anglerRank(s).rank, list = [];
    D.RODS.concat(D.REELS).forEach(it => { const r = rankReq(it); if (r > rank) list.push({ rank: r, text: it.name + 'が買える' }); });
    ALL_LAND.forEach(id => { if (C.areaRank(id) > rank) list.push({ rank: C.areaRank(id), text: byLoc(id).name + 'に行ける' }); });
    REWARD_CLOTHES.forEach(r => { if (r.rank > rank) { const c = D.CLOTHES.find(x => x.id === r.id); if (c) list.push({ rank: r.rank, text: c.name + 'がもらえる' }); } });
    list.sort((a, b) => a.rank - b.rank); return list[0] || null;
  }
  // エリアの図鑑を全部埋めた称号
  function titles(s) {
    return D.LOCATIONS.filter(l => ALL_LAND.includes(l.id))
      .filter(l => { const fs = D.FISH.filter(f => f.locs.includes(l.id)); return fs.length && fs.every(f => s.book[f.id]); }).map(l => l.name + 'マスター');
  }

  // 「前に知らせたランク」と今のランクを比べて、上がっていたらごほうびを渡して知らせの中身を返す（依頼と関係なく、図鑑の経験値で上がったときも）
  function checkRank(s) {
    const now = C.anglerRank(s).rank;
    if (typeof s.rankSeen !== 'number') { s.rankSeen = now; grantRankRewards(s); return null; }   // 古いセーブ・初回: いきなり知らせない
    if (now <= s.rankSeen) return null;
    const from = s.rankSeen; s.rankSeen = now;
    return { from, to: now, clothes: grantRankRewards(s), areas: ALL_LAND.filter(id => C.areaRank(id) > from && C.areaRank(id) <= now) };
  }

  // 釣れたあとに呼ぶ。達成した依頼とランクアップを返す
  function onCatch(s, fish, size, loc) {
    ensure(s); const done = [];
    s.quests.forEach(q => { if (q.done || !matches(q, fish, size, loc)) return; q.got++; if (q.got >= q.n) { q.done = true; s.coins += q.coins; s.bonusExp += q.exp; done.push(q); } });
    return { done, rankUp: checkRank(s) };
  }

  root.GameQuest = { rollQuests, ensure, checkRank, describe, onCatch, rankReq, grantRankRewards, nextUnlock, titles, REWARD_CLOTHES, RANK_REQ, COUNT };
  if (typeof module !== 'undefined') module.exports = root.GameQuest;
})(typeof window !== 'undefined' ? window : globalThis);
