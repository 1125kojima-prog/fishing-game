// カウンターで魚を売る（1匹ずつカードがスライドして、最後に合計）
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
    }
    function showSummary() {
      const c = document.createElement('div'); c.className = 'sell-card';
      c.innerHTML = '<div class="fish-name"></div><div class="fish-sub"></div>';
      c.querySelector('.fish-name').textContent = sale.items.length ? '売却かんりょう！' : '売る魚がありません';
      c.querySelector('.fish-sub').textContent = sale.items.length ? sale.items.length + '匹を売りました' : 'クーラーは空っぽです';
      sale.card = c; slideIn(c); sale.done = true;
      $('sell-size').textContent = sale.items.length ? '合計' : ''; $('sell-price').textContent = sale.items.length ? '+' + sale.total + ' コイン' : '';
      $('sell-count').textContent = ''; $('btn-sell-next').textContent = 'とじる';
    }
    // after: 閉じたあとに呼ぶ（夜の帰宅・ベッドでは、売ってから眠る）
    function openSale(after) {
      const r = C.sellAll(app.state); app.save(); app.renderHud();
      sale = { items: r.items, total: r.total, i: 0, after, busy: false, done: false };
      $('sell-stage').innerHTML = ''; $('sell-overlay').hidden = false;
      if (r.items.length) showFish(0); else showSummary();
    }
    $('btn-sell-next').onclick = () => {
      if (!sale || sale.busy) return;
      if (sale.done) { const a = sale.after; sale = null; $('sell-overlay').hidden = true; if (a) a(); return; }
      sale.busy = true; sale.card.classList.remove('in'); sale.card.classList.add('out'); // 左へスライドアウト
      const old = sale.card;
      setTimeout(() => { old.remove(); sale.busy = false; if (sale.i < sale.items.length - 1) showFish(++sale.i); else showSummary(); }, 450);
    };
    $('btn-counter').onclick = () => { if (!app.paused() && app.game.fs.phase === 'idle') openSale(null); };
    return { openSale };
  };
})(window);
