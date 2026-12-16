// 文字のフォント（明朝体）。画面の文字は css/style.css、キャンバスに描く文字（3Dの看板・地図・ゲージ）はここの family を使う。
// GameMincho = assets/fonts/ のしっぽり明朝 B1（ゲームで使う文字だけ。tools/subset-font.py で作る）。無いときは端末の明朝体
(function (root) {
  const family = '"GameMincho", "Hiragino Mincho ProN", "Yu Mincho", "YuMincho", "Noto Serif JP", "Noto Serif CJK JP", serif';
  // フォントの読み込みを待ってから cb（看板などのテクスチャを明朝体で描くため）。最大 ms ミリ秒で諦めて進む
  function ready(cb, ms = 3000) {
    let done = false; const go = () => { if (!done) { done = true; cb(); } };
    if (!root.document || !document.fonts || !document.fonts.load) return go();
    Promise.all(['400', '700'].map(w => document.fonts.load(`${w} 20px GameMincho`, 'あ漢'))).then(go, go); setTimeout(go, ms);
  }
  root.GameFont = { family, ready };
})(typeof window !== 'undefined' ? window : globalThis);
