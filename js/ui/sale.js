// カウンターで魚を売る（1匹ずつカードがスライドして、最後に合計）
// 「⏩ 早送り」で自動・高速に進み（もう一度押すと止まる）、「⏭ 一気に売る」で合計までとばす
(function (root) {
  root.GameUI.sale = app => {
    const D = root.GameData, C = root.GameCore;
    const { $, RARITY_JA, fishSvg } = root.GameUI.common;
    let sale = null;
    function makeCard(item) {
      const f = C.byId(D.FISH, item.id), d = document.createElement('div');
      d.className = 'sell-card rarity-' + f.rarity;
      d.innerHTML = '<div class="fish-art">' + fishSvg(f) + '</div><div class="fish-name"></div><div class="fish-sub"></div>';
      d.querySelector('.fish-name').textContent = f.name; d.querySelector('.fish-sub').textContent = f.sci + ' / ' + RARITY_JA[f.rarity];
      return d;
    }
    function slideIn(card) { $('sell-stage').appendChild(card); card.getBoundingClientRect(); card.classList.add('in'); }
    function showFish(i) {
      const it = sale.items[i], n = sale.items.length;
      sale.card = makeCard(it); slideIn(sale.card);
      $('sell-size').textContent = 'サイズ ' + it.size + 'cm'; $('sell-price').textContent = '+' + it.coins + ' コイン';
      $('sell-count').textContent = (i + 1) + ' / ' + n; $('btn-sell-next').textContent = i === n - 1 ? 'おわり' : '次へ';
      if (sale.ff) sale.timer = setTimeout(next, 260);
    }
    function showSummary() {
      const c = document.createElement('div'); c.className = 'sell-card';
      c.innerHTML = '<div class="fish-name"></div><div class="fish-sub"></div>';
      c.querySelector('.fish-name').textContent = sale.items.length ? '売却かんりょう！' : '売る魚がありません';
      c.querySelector('.fish-sub').textContent = sale.items.length ? sale.items.length + '匹を売りました' : 'クーラーは空っぽです';
      sale.card = c; slideIn(c); sale.done = true;
      $('sell-size').textContent = sale.items.length ? '合計' : ''; $('sell-price').textContent = sale.items.length ? '+' + sale.total + ' コイン' : '';
      $('sell-count').textContent = ''; $('btn-sell-next').textContent = 'とじる'; subBtns();
    }
    // after: 閉じたあとに呼ぶ（夜の帰宅・ベッドでは、売ってから眠る）
    function openSale(after) {
      const r = C.sellAll(app.state); if (r.items.length) C.guideDone(app.state, 2); app.save(); app.renderHud();
      sale = { items: r.items, total: r.total, i: 0, after, busy: false, done: false, ff: false, timer: 0 };
      $('sell-stage').innerHTML = ''; $('sell-stage').classList.remove('fast'); subBtns(); $('sell-overlay').hidden = false;
      if (r.items.length) showFish(0); else showSummary();
    }
    // 早送り・一気に売るは2匹以上のときだけ出す。売り終わったら隠す
    function subBtns() { const show = !!sale && !sale.done && sale.items.length > 1; $('btn-sell-ff').hidden = $('btn-sell-all').hidden = !show; $('btn-sell-ff').classList.toggle('on', !!(sale && sale.ff)); }
    function next() {
      if (!sale || sale.busy || sale.done) return;
      clearTimeout(sale.timer); sale.busy = true; sale.card.classList.remove('in'); sale.card.classList.add('out'); // 左へスライドアウト
      const old = sale.card;
      setTimeout(() => { old.remove(); if (!sale || sale.done) return; sale.busy = false; if (sale.i < sale.items.length - 1) showFish(++sale.i); else showSummary(); }, sale.ff ? 180 : 450);
    }
    $('btn-sell-next').onclick = () => {
      if (!sale || sale.busy) return;
      if (sale.done) { const a = sale.after; sale = null; $('sell-overlay').hidden = true; if (a) a(); return; }
      if (sale.ff) { sale.ff = false; $('sell-stage').classList.remove('fast'); subBtns(); }
      next();
    };
    $('btn-sell-ff').onclick = () => {
      if (!sale || sale.done) return;
      sale.ff = !sale.ff; $('sell-stage').classList.toggle('fast', sale.ff); subBtns(); clearTimeout(sale.timer);
      if (sale.ff) next();
    };
    $('btn-sell-all').onclick = () => {
      if (!sale || sale.done) return;
      clearTimeout(sale.timer); sale.ff = false; sale.busy = false; $('sell-stage').classList.remove('fast');
      const old = sale.card; if (old) { old.classList.remove('in'); old.classList.add('out'); setTimeout(() => old.remove(), 450); }
      sale.i = sale.items.length - 1; showSummary();
    };
    $('btn-counter').onclick = () => { if (!app.paused() && app.game.fs.phase === 'idle') openSale(null); };
    return { openSale };
  };
})(window);
