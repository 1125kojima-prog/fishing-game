// 泳ぐ魚影（#33）。DOM非依存。位置・魚種・大きさを持ち、釣りの計算と見た目が同じものを使う。単位はタイル。
(function (root) {
  const C = root.GameCore || require('./core.js');
  const K = C.SHOAL;
  const create = (rng = Math.random) => Array.from({ length: K.count }, () => ({
    a: rng() * 6.28, d: K.dMin + rng() * K.dSpan, sp: K.spMin + rng() * K.spSpan, ph: rng() * 6,
    cx: null, cz: 0, x: 0, z: 0, rot: 0, wet: false, fish: null, size: 0, loc: null, taken: false }));
  // 今の条件（場所・時間・天気・餌）で釣れない魚の影は、別の魚に替える
  const valid = (sh, state, ws) => sh.loc === state.location && sh.fish && (sh.fish.nushi ? (C.nushiHere(state) || {}).id === sh.fish.nushi : ws.some(x => x.fish === sh.fish));
  // px,pz: プレイヤー位置。wet(x,z): そこが水面か。魚は自分の場所を泳ぎ、遠く離れたら人の近くの別の場所へ移る
  function update(list, state, px, pz, dt, wet, rng = Math.random) {
    const ws = C.fishWeights(state);
    list.forEach(sh => {
      if (sh.taken) { sh.taken = false; sh.cx = null; sh.fish = null; }
      if (ws.length && !valid(sh, state, ws)) { sh.fish = C.rollFish(state, rng); sh.size = C.rollSize(sh.fish, rng); sh.loc = state.location; }
      if (sh.cx == null || Math.hypot(sh.cx - px, sh.cz - pz) > K.far) { sh.cx = px + (rng() - 0.5) * K.spread; sh.cz = pz + (rng() - 0.5) * K.spread; }
      sh.a += sh.sp * dt * K.wave;
      sh.x = sh.cx + Math.cos(sh.a) * sh.d; sh.z = sh.cz + Math.sin(sh.a * 1.3 + sh.ph) * sh.d;
      sh.rot = Math.atan2(1.3 * Math.cos(sh.a * 1.3 + sh.ph), Math.sin(sh.a));   // 頭(-X)を進む向きへ
      sh.wet = !!sh.fish && wet(sh.x, sh.z);
    });
  }
  // 仕掛け(x,z)の近くにいる、いちばん近い魚影（見えているもののみ）
  function near(list, x, z) {
    let best = null, bd = K.radius;
    list.forEach(sh => { const d = Math.hypot(sh.x - x, sh.z - z); if (sh.wet && d <= bd) { best = sh; bd = d; } });
    return best;
  }
  root.GameShoal = { create, update, near };
  if (typeof module !== 'undefined') module.exports = root.GameShoal;
})(typeof window !== 'undefined' ? window : globalThis);
