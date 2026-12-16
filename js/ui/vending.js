// 駐輪場の自販機: ここでバイクを買う（釣具屋では売らない）
(function (root) {
  root.GameUI.vending = app => {
    const C = root.GameCore, { $, Sfx } = root.GameUI.common;
    const BIKE_SVG = `<svg viewBox="0 0 160 96" width="160" height="96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <g fill="none" stroke="#2a2433" stroke-width="3" stroke-linejoin="round" stroke-linecap="round">
        <circle cx="34" cy="66" r="20" fill="#3a3a52"/><circle cx="34" cy="66" r="9" fill="#c8ccd4"/>
        <circle cx="126" cy="66" r="20" fill="#3a3a52"/><circle cx="126" cy="66" r="9" fill="#c8ccd4"/>
        <path d="M34 66 L62 40 H104 L126 66" stroke="#e8727a" stroke-width="7"/><path d="M34 66 L62 40 H104 L126 66"/>
        <path d="M66 30 Q84 22 100 32 L98 42 H68Z" fill="#f2b84b"/><path d="M44 36 H66 L62 42 H46Z" fill="#3a3a52"/>
        <path d="M104 40 L112 18 M106 18 H120" stroke-width="4"/><circle cx="122" cy="24" r="5" fill="#fff6a8"/>
      </g></svg>`;
    function render() {
      const s = app.state, b = $('vend-body'), short = s.coins < C.BIKE_PRICE;
      b.innerHTML = `<div class="vend-card"><div class="vend-art">${BIKE_SVG}</div>
        <div class="vend-text"><b>バイク</b><p>走って移動が約2.3倍速くなる。一度買えばどのエリアでも使える。<br>買うとホテル前の駐輪場に止まっている。</p>
        <div class="vend-price">${C.BIKE_PRICE.toLocaleString()} コイン <small>（所持 ${s.coins.toLocaleString()}）</small></div></div></div>`;
      const btn = document.createElement('button'); btn.id = 'btn-vend-buy';
      btn.textContent = s.ownedBike ? '購入済み' : short ? 'コインが足りない' : '買う'; btn.disabled = s.ownedBike || short;
      btn.onclick = () => { if (!C.buyBike(s)) return; Sfx.coin(); app.save(); app.renderHud(); $('vend-overlay').hidden = true; app.say('ガコン！ バイクを買った。駐輪場に止まっている（近づいて「バイクにのる」）', 6); };
      b.appendChild(btn);
    }
    function openVending() { $('vend-title').textContent = 'バイクの自販機'; render(); $('vend-overlay').hidden = false; }
    $('btn-vend-close').onclick = () => { $('vend-overlay').hidden = true; };
    return { openVending };
  };
})(window);
