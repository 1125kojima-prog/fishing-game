// 釣り大会（ボットと競う）。DOM非依存。
// 開催: 参加登録した翌朝 6:00〜18:00（半日=ゲーム内12時間=現実で約5分）
// ルール: 'size' = 釣った魚の「サイズ点」(種ごとの最大サイズに対する%)の上位3匹の合計 / 'count' = 釣った匹数
(function (root) {
  const D = root.GameData || require('./data.js'), C = root.GameCore || require('./core.js');
  const BOT_NAMES = ['ユキ', 'タクミ', 'ナナミ', 'カイト', 'リョウ', 'サクラ', 'ハルト', 'ミオ'];
  const START = 6, END = 18, PRIZES = [1000, 500, 250].map(x => x * D.PRICE_SCALE), PARTICIPATION = 100 * D.PRICE_SCALE;
  const KIND_NAME = { size: 'サイズ勝負', count: '数釣り' };
  const KIND_RULE = { size: '釣った魚の「サイズ点」上位3匹の合計で勝負（サイズ点＝その魚の最大サイズに対する％）', count: '釣った匹数で勝負（同数ならサイズ点の合計）' };

  const sizeScore = (fi, size) => Math.round(100 * size / fi.size[1]);
  function scoreOf(kind, catches) {
    if (kind === 'count') return catches.length;
    return catches.map(c => sizeScore(C.byId(D.FISH, c.id), c.size)).sort((a, b) => b - a).slice(0, 3).reduce((a, b) => a + b, 0);
  }
  const totalSize = catches => catches.reduce((a, c) => a + sizeScore(C.byId(D.FISH, c.id), c.size), 0);

  function create({ kind, area, zones, weather }, rng = Math.random) {
    const pool = BOT_NAMES.slice(), bots = [];
    for (let i = 0; i < 4; i++) {
      const name = pool.splice(Math.floor(rng() * pool.length), 1)[0], skill = 0.45 + rng() * 0.5;
      bots.push({ name, skill, rate: 0.45 + 0.5 * skill, next: START + rng() * 1.5, catches: [] });
    }
    return { kind, area, zones, weather, bots, player: { name: 'あなた', catches: [] }, start: START, end: END };
  }

  const botSize = (fi, skill, rng) => Math.round((fi.size[0] + (fi.size[1] - fi.size[0]) * Math.pow(rng() * rng(), 1 / (0.7 + skill * 0.8))) * 10) / 10;

  // ゲーム内の時刻 clock までボットを進める（ボットの釣果を生成）
  function tickBots(ev, clock, rng = Math.random) {
    const limit = Math.min(clock, ev.end);
    for (const bot of ev.bots) {
      while (bot.next <= limit) {
        const fake = { location: ev.zones[Math.floor(rng() * ev.zones.length)], bait: D.BAITS[Math.floor(rng() * D.BAITS.length)].id, time: C.slotOf(bot.next), weather: ev.weather };
        const fish = C.rollFish(fake, rng);
        if (rng() < bot.skill * (1 - 0.1 * fish.difficulty) + 0.35) bot.catches.push({ id: fish.id, size: botSize(fish, bot.skill, rng) });
        bot.next += (1 / bot.rate) * (0.6 + rng() * 0.8);
      }
    }
  }

  const recordPlayer = (ev, fish, size) => { ev.player.catches.push({ id: fish.id, size }); };

  function ranking(ev) {
    const rows = [...ev.bots, ev.player].map(x => ({ name: x.name, score: scoreOf(ev.kind, x.catches), count: x.catches.length, total: totalSize(x.catches), isPlayer: x === ev.player }));
    rows.sort((a, b) => b.score - a.score || b.total - a.total || b.count - a.count);
    rows.forEach((r, i) => { r.rank = i + 1; });
    return rows;
  }
  const prizeFor = rank => PRIZES[rank - 1] || PARTICIPATION;

  root.GameTournament = { create, tickBots, recordPlayer, ranking, prizeFor, scoreOf, sizeScore, KIND_NAME, KIND_RULE, START, END, PRIZES, PARTICIPATION };
  if (typeof module !== 'undefined') module.exports = root.GameTournament;
})(typeof window !== 'undefined' ? window : globalThis);
