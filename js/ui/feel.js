// 手ごたえの演出（画面側）: ヒットでスマホを振動させ、画面（#world）をゆらす。強さは GameFeel（js/feel.js）
// - 振動は navigator.vibrate がある端末だけ（iPhone の Safari には無い）
// - 「視差効果を減らす」設定（prefers-reduced-motion）の端末では画面はゆらさない（振動はする）
(function (root) {
  root.GameUI.feel = app => {
    const Fe = root.GameFeel, { $ } = root.GameUI.common;
    const shake = Fe.createShake();
    const calm = () => !!(root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches);

    function hitFeel(fish, size) {
      const k = Fe.hitStrength(fish, size);
      try { if (root.navigator && typeof navigator.vibrate === 'function') navigator.vibrate(Fe.vibePattern(k)); } catch (e) { /* 振動できない環境でも遊べるように */ }
      if (!calm()) Fe.startShake(shake, k);
      return k;
    }
    // アタリ: つつき（短く）／食う（長め）
    function peckFeel(bite) { try { if (root.navigator && typeof navigator.vibrate === 'function') navigator.vibrate(bite ? [60, 30, 60] : [25]); } catch (e) { /* 振動なしでも遊べる */ } }
    // 毎フレーム（止めている間も）呼ぶ。ゆれが終わったら元に戻す
    function tickShake(dt) {
      const cv = $('world'); if (!cv) return;
      if (!Fe.shaking(shake)) { if (cv.style.transform) cv.style.transform = ''; return; }
      const o = Fe.stepShake(shake, dt);
      // ゆれの幅より大きく広げてからずらす（画面のふちにすき間が見えないように。横向きのスマホでも）
      const k = Fe.coverScale(shake.amp, root.innerWidth || cv.clientWidth, root.innerHeight || cv.clientHeight);
      cv.style.transform = Fe.shaking(shake) ? `translate(${o.x.toFixed(1)}px, ${o.y.toFixed(1)}px) scale(${k.toFixed(4)})` : '';
    }
    return { hitFeel, peckFeel, tickShake, shaking: () => Fe.shaking(shake) };
  };
})(typeof window !== 'undefined' ? window : globalThis);
