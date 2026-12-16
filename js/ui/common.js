// 画面（UI）モジュールの共通部品。各 UI モジュールは GameUI.<名前> = app => ({ 公開する関数 }) の形で、
// main.js が作る app（game・state・save と各モジュールの関数が入った共有オブジェクト）を受け取る。
// 他モジュールの関数は呼ぶ時点で app.xxx() から引く（読み込み順に依存しないように）。
(function (root) {
  const C = root.GameCore;
  const $ = id => document.getElementById(id);
  const RARITY_JA = { common: 'コモン', uncommon: 'アンコモン', rare: 'レア', epic: 'エピック', legendary: '伝説' };
  const STARS = { common: '★', uncommon: '★★', rare: '★★★', epic: '★★★★', legendary: '★★★★★' };
  // レア度のバッジ（★の数と色）
  const rarBadge = r => `<span class="rar rar-${r}">${STARS[r]} ${RARITY_JA[r]}</span>`;
  const names = (ids, list) => ids.map(i => C.byId(list, i).name).join('・');
  // 魚のイラスト（js/fishart.js）。未発見はシルエット
  const fishSvg = (f, sil) => root.GameFishArt ? root.GameFishArt.svg(f, { silhouette: !!sil }) : '';
  const Sfx = root.GameSfx || new Proxy({}, { get: () => () => {} });

  root.GameUI = root.GameUI || {};
  root.GameUI.common = { $, RARITY_JA, STARS, rarBadge, names, fishSvg, Sfx };
})(window);
