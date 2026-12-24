// 手ごたえの演出（DOM非依存）: ヒットしたときのスマホの振動と画面のゆれ
// - 強さ k（0〜1）は魚の手ごわさ（difficulty）と大きさで決まる。大物ほど強い
// - 振動は navigator.vibrate の配列（ms）。画面のゆれは毎フレーム step() でずれ（px）を出す
(function (root) {
  const SHAKE_SEC = 0.35, SHAKE_PX = 14, SHAKE_PX_BIG = 30;   // 一瞬、激しく

  // 魚の手ごわさ（1〜5くらい）と、その魚の中での大きさ（0〜1）から強さ 0〜1
  function hitStrength(fish, size) {
    if (!fish) return 0;
    const [a, b] = fish.size || [0, 1], big = Math.max(0, Math.min(1, (size - a) / ((b - a) || 1)));
    const hard = Math.max(0, Math.min(1, ((fish.difficulty || 1) - 1) / 4));
    return Math.max(0, Math.min(1, 0.25 + 0.45 * hard + 0.3 * big));
  }

  // 振動: ブルッ（休み）ブルルッ。強いほど長い
  const vibePattern = k => [Math.round(40 + 50 * k), 50, Math.round(70 + 130 * k)];

  // 画面のゆれ: start() で始めて、step() が毎フレームのずれ {x, y}（px）を返す。終わると 0
  const createShake = () => ({ t: 0, dur: 0, amp: 0 });
  function startShake(sh, k) { Object.assign(sh, { t: SHAKE_SEC * (0.8 + 0.4 * k), amp: SHAKE_PX + (SHAKE_PX_BIG - SHAKE_PX) * k }); sh.dur = sh.t; }
  function stepShake(sh, dt, rng = Math.random) {
    if (sh.t <= 0) return { x: 0, y: 0 };
    sh.t = Math.max(0, sh.t - dt);
    const a = sh.amp * sh.t / sh.dur;   // だんだん小さく
    return { x: (rng() * 2 - 1) * a, y: (rng() * 2 - 1) * a };
  }
  const shaking = sh => sh.t > 0;
  // ゆらすときの拡大率: ずらしても画面のふちにすき間が出ないよう、ゆれの幅（amp px）より大きく広げる
  // 横向きのスマホ（高さ390px）では 3% だけだと上下の余白が約6pxしかなく、大物（約10px）で足りない
  const coverScale = (amp, w, h) => Math.max(1.03, 1 + 2 * (amp + 1) / Math.max(1, Math.min(w, h)));

  root.GameFeel = { hitStrength, vibePattern, createShake, startShake, stepShake, shaking, coverScale, SHAKE_SEC, SHAKE_PX, SHAKE_PX_BIG };
  if (typeof module !== 'undefined') module.exports = root.GameFeel;
})(typeof window !== 'undefined' ? window : globalThis);
