// 一日のふり返りと明日の天気予報（#21）: 夜に売り終わったあと／ベッドで休む前に1枚の画面で出す
(function (root) {
  root.GameUI.day = app => {
    const D = root.GameData, C = root.GameCore, Q = root.GameQuest, { $ } = root.GameUI.common;
    let after = null;
    const fishName = id => C.byId(D.FISH, id).name, esc = t => String(t).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
    function openDaySummary(next) {
      const s = app.state, t = s.today || { count: 0, coins: 0, newFish: [], records: [] }, qs = s.quests || [];
      const w = C.forecast(s), wName = C.byId(D.WEATHERS, w).name, tips = Q.forecastFish(s, w);
      const locName = id => C.byId(D.LOCATIONS, id).name;
      $('day-title').textContent = `Day ${s.day} のふり返り`;
      $('day-body').innerHTML = `<div class="rec-stats">
          <div><span>釣った数</span><b>${t.count}匹</b></div><div><span>稼いだコイン</span><b>${t.coins.toLocaleString()}</b></div>
          <div><span>図鑑に新しく</span><b>${t.newFish.length}種</b></div><div><span>依頼</span><b>${qs.filter(q => q.done).length} / ${qs.length}</b></div></div>
        ${t.newFish.length ? `<p>📖 新しく図鑑に: ${t.newFish.map(fishName).map(esc).join('・')}</p>` : ''}
        ${t.records.length ? `<p>📏 自己ベスト: ${t.records.map(r => `${esc(fishName(r.id))} ${r.size}cm`).join('・')}</p>` : ''}
        <h3>明日の天気予報</h3>
        <p id="day-forecast">明日の朝は<b>${wName}</b>。${tips.length ? tips.map(x => `${locName(x.loc)}の${esc(x.fish.name)}${x.isNew ? '（まだ図鑑にない）' : ''}`).join('、') + 'が釣れやすい' : ''}</p>`;
      after = next; $('day-overlay').hidden = false;
    }
    $('btn-day-sleep').onclick = () => { $('day-overlay').hidden = true; const a = after; after = null; if (a) a(); };
    return { openDaySummary };
  };
})(window);
