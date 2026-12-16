// 港の堤防の端にいる、自家用の船の売主（話しかけると買える）。船に乗れるようになるのは今後のアップデート
(function (root) {
  root.GameUI.boatshop = app => {
    const C = root.GameCore, { $, Sfx } = root.GameUI.common;
    function render() {
      const s = app.state, b = $('vend-body'), short = s.coins < C.BOAT_PRICE;
      b.innerHTML = `<div class="vend-card"><div class="vend-text"><b>自家用の船（売主の おじさん）</b>
        <p>${s.ownedBoat ? '「毎度あり！ そいつはあんたの船だ。大事にしてくれよ」' : '「いい船だろう？ 自分だけの船で、沖へ好きなときに出られるぞ。…まあ、安い買い物じゃないがね」'}<br><small>※船に乗れるようになるのは、今後のアップデートです。</small></p>
        <div class="vend-price">${C.BOAT_PRICE.toLocaleString()} コイン <small>（所持 ${s.coins.toLocaleString()}）</small></div></div></div>`;
      const btn = document.createElement('button'); btn.id = 'btn-boat-buy';
      btn.textContent = s.ownedBoat ? '購入済み' : short ? 'コインが足りない' : '買う'; btn.disabled = s.ownedBoat || short;
      btn.onclick = () => { if (!C.buyBoat(s)) return; Sfx.coin(); app.save(); app.renderHud(); render(); app.say('自家用の船を手に入れた！', 5); };
      b.appendChild(btn);
    }
    function openBoatShop() { $('vend-title').textContent = '船の売主'; render(); $('vend-overlay').hidden = false; }
    return { openBoatShop };
  };
})(window);
