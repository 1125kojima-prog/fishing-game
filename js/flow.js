// 1日の流れ（DOM非依存）: 夜の予告・夜になったときの猶予・自動保存のタイミング
// - 18:15 に「もうすぐ夜」と予告する
// - 夜（19:00〜）になっても、ファイト中・釣り上げた魚を掲げている間は終わるまで待つ
// - ルアーを巻いている途中なら RETRIEVE_GRACE 秒まで待つ（それを過ぎたらラインを回収して帰る）
(function (root) {
  const C = root.GameCore || require('./core.js');
  const WARN_CLOCK = 18.25, RETRIEVE_GRACE = 20, AUTOSAVE_SEC = 15;

  const create = () => ({ warned: false, graceNoted: false, waitT: 0, saveT: AUTOSAVE_SEC });
  const reset = fl => Object.assign(fl, { warned: false, graceNoted: false, waitT: 0 });

  // busy: null / 'retrieve' / 'fight' / 'showoff'
  // 返り値: null / 'warn'（予告）/ 'grace'（夜だが待つ。最初の1回だけ）/ 'wait'（待っている）/ 'home'（ホテルへ戻す）
  function night(fl, s, busy, dt) {
    if (!C.isNight(s)) {
      if (!fl.warned && s.clock >= WARN_CLOCK && s.clock < 19) { fl.warned = true; return 'warn'; }
      return null;
    }
    const wait = busy === 'fight' || busy === 'showoff' || (busy === 'retrieve' && fl.waitT < RETRIEVE_GRACE);
    if (wait) {
      if (busy === 'retrieve') fl.waitT += dt;
      if (!fl.graceNoted) { fl.graceNoted = true; return 'grace'; }
      return 'wait';
    }
    reset(fl); fl.warned = true;
    return 'home';
  }

  // 自動保存: AUTOSAVE_SEC 秒ごとに true
  function autosave(fl, dt) { fl.saveT -= dt; if (fl.saveT > 0) return false; fl.saveT = AUTOSAVE_SEC; return true; }

  // ---- 再読み込み（タブが落ちた・閉じた）のあとに、いた場所から再開する（DOM非依存）----
  // 保存する場所 { area, x, y } は、いつも「外」の場所: 建物の中なら入ったドアの前、大型ボートならホテル前
  function placeOf(game, areas) {
    const a = game.area, home = id => ({ area: id, x: areas[id].home.x, y: areas[id].home.y });
    if (a.interior) { const o = game.outside; return o && areas[o.area] ? { area: o.area, x: o.x, y: o.y } : home('sand'); }
    if (game.big) return home(a.id);
    return { area: a.id, x: game.x, y: game.y };
  }
  // 再開する場所。大会中は会場（会場にいたなら、いた所。別のエリアなら会場の入口）、そうでなければ保存した場所。だめなら砂浜のホテル前
  // 保存した場所に立てないとき（小型ボートの上など）は、近くの岸、なければそのエリアのホテル前
  function resume(state, areas) {
    const sandHome = { area: 'sand', x: areas.sand.home.x, y: areas.sand.home.y };
    const ok = p => p && areas[p.area] && !areas[p.area].interior && Number.isFinite(p.x) && Number.isFinite(p.y);
    const usable = p => { const A = areas[p.area]; if (A.canStand(p.x, p.y, 'foot')) return p; const l = A.findLanding && A.findLanding(p.x, p.y, { x: 0, y: 1 }); return l ? { area: p.area, x: l.x, y: l.y } : { area: p.area, x: A.home.x, y: A.home.y }; };
    const pos = ok(state.pos) ? state.pos : null, ev = state.event && areas[state.event.area];
    if (ev) return pos && pos.area === state.event.area ? usable(pos) : { area: state.event.area, x: ev.spawn.x, y: ev.spawn.y };
    return pos ? usable(pos) : sandHome;
  }

  root.GameFlow = { create, reset, night, autosave, placeOf, resume, WARN_CLOCK, RETRIEVE_GRACE, AUTOSAVE_SEC };
  if (typeof module !== 'undefined') module.exports = root.GameFlow;
})(typeof window !== 'undefined' ? window : globalThis);
