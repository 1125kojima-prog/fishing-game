// 船の売主（港の堤防の端）とカヤックの売主（北の湖の桟橋）。話しかけると買える。船に乗れるようになるのは今後のアップデート
(function (root) {
  root.GameUI.boatshop = app => {
    const C = root.GameCore, { $, Sfx } = root.GameUI.common;
    const SHOPS = {
      boat: { title: '船の売主', name: '自家用の船（売主の おじさん）', price: C.BOAT_PRICE, owned: 'ownedBoat', buy: C.buyBoat, got: '自家用の船を手に入れた！',
        sold: '「毎度あり！ そいつはあんたの船だ。大事にしてくれよ」', pitch: '「いい船だろう？ 自分だけの船で、沖へ好きなときに出られるぞ。…まあ、安い買い物じゃないがね」<br><small>※船に乗れるようになるのは、今後のアップデートです。</small>' },
      kayak: { title: 'カヤックの売主', name: 'カヤック（桟橋の お姉さん）', price: C.KAYAK_PRICE, owned: 'ownedKayak', buy: C.buyKayak, got: 'カヤックを手に入れた！ 桟橋の横で「のる」',
        sold: '「ありがとう！ もうあなたのカヤックよ。いつでも乗ってね」', pitch: '「湖をすいすい進めるカヤックよ。一度買えば、ずっと乗れるわ」' },
    };
    function render(k) {
      const o = SHOPS[k], s = app.state, b = $('vend-body'), owned = s[o.owned], short = s.coins < o.price;
      b.innerHTML = `<div class="vend-card"><div class="vend-text"><b>${o.name}</b>
        <p>${owned ? o.sold : o.pitch}</p>
        <div class="vend-price">${o.price.toLocaleString()} コイン <small>（所持 ${s.coins.toLocaleString()}）</small></div></div></div>`;
      const btn = document.createElement('button'); btn.id = 'btn-boat-buy';
      btn.textContent = owned ? '購入済み' : short ? 'コインが足りない' : '買う'; btn.disabled = owned || short;
      btn.onclick = () => { if (!o.buy(s)) return; Sfx.coin(); app.save(); app.renderHud(); render(k); app.say(o.got, 5); };
      b.appendChild(btn);
    }
    function openBoatShop(k = 'boat') { $('vend-title').textContent = SHOPS[k].title; render(k); $('vend-overlay').hidden = false; }
    return { openBoatShop };
  };
})(window);
