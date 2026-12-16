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

  root.GameFlow = { create, reset, night, autosave, WARN_CLOCK, RETRIEVE_GRACE, AUTOSAVE_SEC };
  if (typeof module !== 'undefined') module.exports = root.GameFlow;
})(typeof window !== 'undefined' ? window : globalThis);
