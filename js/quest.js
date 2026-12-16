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

  // ---- 出やすさ（無理な依頼を出さないための見積もり）----
  const famOf = id => { const b = D.BAITS.find(x => x.id === id); return b ? b.family : id; };
  // その魚にいちばん合う、持っている餌（なければ null）
  const bestBait = (s, f) => (s.ownedBaits || []).find(id => f.baits.includes(famOf(id))) || (D.BAITS.find(b => b.family === f.baits[0]) || {}).id || null;   // 持っていなければ、店で買える合う餌
  // 陸の釣り場は19時にホテルへ戻るので、夜はねらえない。ねらい目は朝・昼・夕のうち、その魚が好きな時間（なければ昼）
  const dayTime = f => f.times.find(t => t !== 'night') || 'noon';
  // その場所で、その魚の好きな餌・時間・天気にそろえたとき、釣れた魚のうちその魚になる割合
  // plain: ふつうの1日（ほとんどが昼で、天気はその日しだい）で見積もる。試験はこちら（#16）
  const shareAt = (loc, f, bait, time, weather) => { const ws = C.fishWeights({ location: loc, bait, time, weather }), tot = ws.reduce((a, x) => a + x.w, 0), me = ws.find(x => x.fish === f); return me ? me.w / tot : 0; };
  function shareOf(s, loc, f, plain) {
    const bait = bestBait(s, f); if (!bait) return 0;
    const one = (time, weather) => shareAt(loc, f, bait, time, weather);
    if (!plain) return one(dayTime(f), f.weather[0]);
    const wt = D.WEATHERS.reduce((a, w) => a + w.weight, 0);
    return D.WEATHERS.reduce((a, w) => a + one('noon', w.id) * w.weight, 0) / wt;
  }
  const timeName = f => D.TIMES.find(t => t.id === dayTime(f)).name;
  // 場所で、レア度が lv 以上の魚が釣れる割合（条件をそろえない、ふつうの状態）
  const rarityShare = (loc, lv) => { const ws = C.fishWeights({ location: loc, bait: 'mimizu', time: 'noon', weather: 'sunny' }).filter(x => x.w > 0), tot = ws.reduce((a, x) => a + x.w, 0); return ws.filter(x => LV[x.fish.rarity] >= lv).reduce((a, x) => a + x.w, 0) / tot; };
  // 大きさが、その魚の幅の frac（0〜1）以上になる確率。C.rollSize は rng()*rng() なので 1 - a + a ln a
  const sizeShare = frac => frac <= 0 ? 1 : 1 - frac + frac * Math.log(frac);
  const BUDGET = 9, MIN_SHARE = 0.1;   // 1日（10〜15匹）で届く目安: 必要な釣果が BUDGET 匹くらい

  function rollQuests(s, rng = Math.random) {
    const rank = C.anglerRank(s).rank, top = maxLv(rank), qs = [], LAND = landOf(s);
    const cands = (maxLvl) => { const out = []; LAND.forEach(loc => D.FISH.forEach(f => { if (f.locs.includes(loc) && LV[f.rarity] <= maxLvl) { const p = shareOf(s, loc, f); if (p >= MIN_SHARE) out.push({ loc, f, p }); } })); return out; };
    const common = cands(1); let pool = common.length ? common : cands(4);
    if (!pool.length) pool = LAND.map(loc => ({ loc, f: D.FISH.filter(f => f.locs.includes(loc)).sort((a, b) => shareOf(s, loc, b) - shareOf(s, loc, a))[0] })).map(x => Object.assign(x, { p: Math.max(0.05, shareOf(s, x.loc, x.f)) }));
    const hintOf = (f, loc) => ({ bait: (D.BAITS.find(b => b.id === (bestBait(s, f) || f.baits[0])) || D.BAITS.find(b => b.family === f.baits[0]) || {}).name || f.baits[0], time: timeName(f) });
    // 1) 場所を決めて、そこでよく釣れる魚を何匹か
    const c1 = pick(pool, rng), n = Math.max(1, Math.min(3, Math.floor(BUDGET * c1.p)));
    qs.push({ type: 'count', loc: c1.loc, fish: c1.f.id, n, got: 0, need: Math.round(n / c1.p * 10) / 10, hint: hintOf(c1.f, c1.loc), coins: Math.round(c1.f.price * n * 1.3) + 40 * D.PRICE_SCALE, exp: 14 * n * (1 + LV[c1.f.rarity]) });
    // 2) 大きいのを1匹。サイズの基準は、必要な釣果が BUDGET 匹くらいになるように決める（幅の1〜4割以上）
    const pool1 = pool.filter(x => x.f.id !== c1.f.id), pool2 = pool1.filter(x => x.p * sizeShare(0.1) >= 1 / BUDGET), c2 = pick(pool2.length ? pool2 : pool1.length ? pool1 : pool, rng);
    let frac = 0.4; while (frac > 0.1 && 1 / (c2.p * sizeShare(frac)) > BUDGET) frac -= 0.05; frac = Math.max(0.1, frac);
    qs.push({ type: 'size', loc: c2.loc, fish: c2.f.id, n: 1, got: 0, minSize: Math.round(c2.f.size[0] + (c2.f.size[1] - c2.f.size[0]) * frac), need: Math.round(1 / (c2.p * sizeShare(frac)) * 10) / 10, hint: hintOf(c2.f, c2.loc), coins: Math.round(c2.f.price * 1.6) + 50 * D.PRICE_SCALE, exp: 40 * (1 + LV[c2.f.rarity]) });
    // 3) 場所を指定して、一定以上のレア度を1匹（出やすさに合わせて、高すぎるレア度は下げる）
    const loc3 = pick(LAND, rng); let lv = Math.min(top, 3); while (lv > 1 && 1 / rarityShare(loc3, lv) > BUDGET) lv--;
    const rar = Object.keys(LV).find(k => LV[k] === lv);
    qs.push({ type: 'rarity', rarity: rar, loc: loc3, n: 1, got: 0, need: Math.round(10 / rarityShare(loc3, lv)) / 10, coins: (120 + 130 * LV[rar]) * D.PRICE_SCALE, exp: 60 + 70 * LV[rar] });
    qs.forEach((q, i) => { q.id = s.day + '-' + i; q.done = false; });
    return qs;
  }
  // ---- 天気予報（#21）: 明日の朝、その天気で釣れやすい魚を n 匹（行ける場所から。まだ図鑑にない魚を先に、場所はばらばらに）----
  function forecastFish(s, weather, n = 2) {
    const all = [], out = [];
    landOf(s).forEach(loc => D.FISH.forEach(f => { if (!f.locs.includes(loc) || !f.weather.includes(weather)) return;   // 時間の得意不得意は p（朝で計算）に入る
      const bait = bestBait(s, f); if (bait) all.push({ loc, fish: f, p: shareAt(loc, f, bait, 'morning', weather), isNew: !s.book[f.id] }); }));
    all.sort((a, b) => (b.isNew - a.isNew) || (b.p - a.p));
    all.forEach(x => { if (out.length < n && !out.some(y => y.fish === x.fish || y.loc === x.loc)) out.push(x); });
    return out;
  }
  // ---- 昇格試験: 釣り人ランクが 5×世界ランク に達して経験値がたまると受けられる。その日のうちに指定の魚を釣れば合格→世界ランク+1 ----
  const EXAM_BUDGET = 20, EXAM_DAYS = 2;   // 締め切りは、受けた日を入れて EXAM_DAYS 日目の終わり
  function rollExam(s, rng = Math.random) {
    const tier = Math.max(1, s.worldRank || 1), want = Math.min(3, Math.ceil(tier / 2)), LAND = landOf(s), out = [];
    LAND.forEach(loc => D.FISH.forEach(f => { if (f.locs.includes(loc) && LV[f.rarity] <= want) { const p = shareOf(s, loc, f, true); if (p >= 0.06) out.push({ loc, f, p }); } }));
    const ok = out.filter(x => x.p * sizeShare(0.1) >= 1 / EXAM_BUDGET), cand = ok.length ? ok : out;   // 1日で届く魚だけ
    const best = Math.max(...cand.map(x => LV[x.f.rarity])), c = pick(cand.filter(x => LV[x.f.rarity] === best), rng);   // そのうちで、いちばんレアな魚
    let frac = 0.5; while (frac > 0.1 && 1 / (c.p * sizeShare(frac)) > EXAM_BUDGET) frac -= 0.05; frac = Math.max(0.1, frac);
    return { rank: C.anglerRank(s).rank + 1, loc: c.loc, fish: c.f.id, minSize: Math.round(c.f.size[0] + (c.f.size[1] - c.f.size[0]) * frac), day: s.day,
      need: Math.round(1 / (c.p * sizeShare(frac)) * 10) / 10, hint: { bait: (D.BAITS.find(b => b.id === bestBait(s, c.f)) || {}).name, time: timeName(c.f) } };
  }
  const examWaiting = s => C.anglerRank(s).waiting && !s.exam;
  function startExam(s, rng = Math.random) { if (!examWaiting(s)) return null; s.exam = rollExam(s, rng); s.examNote = null; return s.exam; }
  const describeExam = e => `${byLoc(e.loc).name}で${fishOf(e).name}を${e.minSize}cm以上で1匹釣る（Day ${e.day + EXAM_DAYS - 1} のうちに）`;

  // ---- 登場人物からの依頼（1人1回・期限なし）。受けると進みを数え、達成で報酬（コイン・経験値・餌）----
  const NPCS = [
    { id: 'miyo', name: 'ミヨばあちゃん', area: 'sand', type: 'count', fish: 'aji', loc: 'sand', n: 3, coins: 200, exp: 60, bait: ['okiami', 20],
      ask: 'ねえ、今夜の煮つけにマアジが食べたいんだよ。浜で3匹、釣ってきてくれんかね。', thanks: 'まあ立派なアジだこと！ ありがとうね。これは餌のお礼だよ。' },
    { id: 'gen', name: '漁師のゲンさん', area: 'harbor', type: 'size', fish: 'suzuki', loc: 'harbor', minSize: 55, coins: 700, exp: 160, bait: ['aoimushi', 30],
      ask: '港のヌシみたいなスズキがいるんだ。55cm以上のやつを1匹、見せてくれ。', thanks: 'おお、でかい！ 腕を上げたな。若いのに大したもんだ。' },
    { id: 'yuki', name: '山小屋のユキ', area: 'stream', type: 'count', fish: 'iwana', loc: 'stream', n: 2, coins: 500, exp: 140, bait: ['zarigani', 15],
      ask: '渓流のイワナで塩焼きをしたいの。2匹お願いできる？ 冷たい水に気をつけてね。', thanks: 'わあ、きれいなイワナ！ 今夜は塩焼きね。ありがとう！' },
    { id: 'touma', name: '研究者のトウマ', area: 'biglake', type: 'size', fish: 'nijimasu', loc: 'biglake', minSize: 48, coins: 900, exp: 250, bait: ['ebi', 20],
      ask: '湖のニジマスの成長を調べているんだ。48cm以上の個体を1匹、記録させてほしい。', thanks: '素晴らしい…！ 立派な個体だ。貴重なデータになるよ。' },
  ];
  NPCS.forEach(n => { n.coins *= D.PRICE_SCALE; });   // お金の桁（data.js の PRICE_SCALE）
  const npcStatus = (s, id) => (s.npc && s.npc[id]) || null;
  const npcAvailable = s => NPCS.filter(n => !npcStatus(s, n.id) && C.areaUnlocked(s, n.area));
  const npcDescribe = n => n.type === 'count' ? `${byLoc(n.loc).name}で${D.FISH.find(f => f.id === n.fish).name}を${n.n}匹` : `${byLoc(n.loc).name}で${D.FISH.find(f => f.id === n.fish).name}を${n.minSize}cm以上で1匹`;
  function acceptNpc(s, id) { const n = NPCS.find(x => x.id === id); if (!n || npcStatus(s, id) || !C.areaUnlocked(s, n.area)) return false; s.npc = s.npc || {}; s.npc[id] = { status: 'active', got: 0 }; return true; }
  function npcCatch(s, fish, size, loc) {
    const done = [];
    NPCS.forEach(n => { const st = npcStatus(s, n.id); if (!st || st.status !== 'active' || fish.id !== n.fish || loc !== n.loc) return;
      if (n.type === 'size' && size < n.minSize) return; st.got++;
      if (st.got >= (n.n || 1)) { st.status = 'done'; s.coins += n.coins; s.bonusExp += n.exp; if (n.bait) { const b = n.bait; s.baitCount = s.baitCount || {}; s.baitCount[b[0]] = Math.min(C.BAIT_MAX, (s.baitCount[b[0]] || 0) + b[1]); if (!s.ownedBaits.includes(b[0])) s.ownedBaits.push(b[0]); } done.push(n); } });
    return done;
  }

  // 今日の依頼がなければ出す（古いセーブ・初回起動・朝）
  function ensure(s, rng = Math.random) {
    if (s.exam && s.day >= s.exam.day + EXAM_DAYS) { s.exam = null; s.examNote = '昇格試験は時間切れでした。経験値はそのままなので、もう一度受けられます'; }
    if (typeof s.bonusExp !== 'number') s.bonusExp = 0;
    if (!Array.isArray(s.quests) || s.questDay !== s.day || !s.quests.length) { s.quests = rollQuests(s, rng); s.questDay = s.day; return true; }
    return false;
  }

  const fishOf = q => D.FISH.find(f => f.id === q.fish);
  function describe(q) {
    if (q.type === 'count') return `${byLoc(q.loc).name}で${fishOf(q).name}を${q.n}匹釣る`;
    if (q.type === 'size') return `${byLoc(q.loc).name}で${fishOf(q).name}を${q.minSize}cm以上で1匹釣る`;
    return `${byLoc(q.loc).name}で${RAR_JA[q.rarity]}以上の魚を1匹釣る`;
  }
  const matches = (q, fish, size, loc) => q.type === 'count' ? fish.id === q.fish && loc === q.loc
    : q.type === 'size' ? fish.id === q.fish && size >= q.minSize && loc === q.loc
    : LV[fish.rarity] >= LV[q.rarity] && loc === q.loc;

  // ランクのごほうび: 道具のレア度ごとの必要ランク / 限定の服
  const REWARD_CLOTHES = [{ rank: 5, id: 'cap_gold' }, { rank: 15, id: 'jacket_master' }, { rank: 25, id: 'cargo_black' }];
  function grantRankRewards(s) {
    const rank = C.anglerRank(s).rank, got = [];
    REWARD_CLOTHES.forEach(r => { if (rank >= r.rank && !s.ownedClothes.includes(r.id) && D.CLOTHES.some(c => c.id === r.id)) { s.ownedClothes.push(r.id); got.push(r.id); } });
    return got;
  }
  // 次にランクで手に入るもの { rank, text }
  function nextUnlock(s) {
    const rank = C.anglerRank(s).rank, list = [];
    D.RODS.concat(D.REELS).forEach(it => { const r = C.rankReq(it); if (r > rank) list.push({ rank: r, text: it.name + 'が買える' }); });
    ALL_LAND.forEach(id => { if (C.areaRank(id) > rank) list.push({ rank: C.areaRank(id), text: byLoc(id).name + 'に行ける' }); });
    REWARD_CLOTHES.forEach(r => { if (r.rank > rank) { const c = D.CLOTHES.find(x => x.id === r.id); if (c) list.push({ rank: r.rank, text: c.name + 'がもらえる' }); } });
    list.sort((a, b) => a.rank - b.rank); return list[0] || null;
  }
  // エリアの図鑑を全部埋めた称号
  function titles(s) {
    return D.LOCATIONS.filter(l => ALL_LAND.includes(l.id))
      .filter(l => { const fs = D.FISH.filter(f => f.locs.includes(l.id)); return fs.length && fs.every(f => s.book[f.id]); }).map(l => l.name + 'マスター')
      .concat(D.NUSHI.list.filter(n => (s.nushi || {})[n.id]).map(n => n.title));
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
    ensure(s); const done = []; let exam = null; const npcDone = npcCatch(s, fish, size, loc);
    if (s.exam && fish.id === s.exam.fish && size >= s.exam.minSize && loc === s.exam.loc) { exam = s.exam; s.exam = null; s.worldRank = (s.worldRank || 1) + 1; s.examNote = null; }   // 合格
    s.quests.forEach(q => { if (q.done || !matches(q, fish, size, loc)) return; q.got++; if (q.got >= q.n) { q.done = true; s.coins += q.coins; s.bonusExp += q.exp; done.push(q); } });
    let nushi = null; if (fish.nushi) { nushi = D.NUSHI.list.find(n => n.id === fish.nushi); s.nushi = s.nushi || {}; s.nushi[nushi.id] = { size, day: s.day }; }   // 主（#20）
    return { done, exam, npcDone, nushi, rankUp: checkRank(s) };
  }

  // ---- 主のうわさ（#20）: 行けるエリアの主について、掲示板の人たちが話す。そのエリアに行けるようになってからランクが1上がるごとに、ヒント（時間・天気・餌）が1つずつ増える ----
  function nushiRumors(s) {
    const rank = C.anglerRank(s).rank;
    return D.NUSHI.list.filter(n => C.areaUnlocked(s, n.loc) && !(s.nushi || {})[n.id]).map(n => {
      const k = Math.max(0, Math.min(3, rank - C.areaRank(n.loc) + 1));
      const hints = [`${D.TIMES.find(t => t.id === n.time).name}に`, `${D.WEATHERS.find(w => w.id === n.weather).name}の日`, `${(D.BAITS.find(b => b.family === n.bait) || {}).name}で`].slice(0, k);
      return { nushi: n, who: NPCS[D.NUSHI.list.indexOf(n) % NPCS.length].name, hints, text: `${byLoc(n.loc).name}には主がいるらしい。` + (hints.length ? hints.join('、') + 'ねらうと出るとか…' : 'くわしいことは、まだ誰も知らない') };
    });
  }

  root.GameQuest = { NPCS, npcAvailable, npcStatus, npcDescribe, acceptNpc, rollQuests, rollExam, startExam, examWaiting, describeExam, EXAM_DAYS, forecastFish, shareOf, rarityShare, sizeShare, BUDGET, ensure, checkRank, describe, onCatch, grantRankRewards, nextUnlock, titles, nushiRumors, REWARD_CLOTHES, COUNT };
  if (typeof module !== 'undefined') module.exports = root.GameQuest;
})(typeof window !== 'undefined' ? window : globalThis);
