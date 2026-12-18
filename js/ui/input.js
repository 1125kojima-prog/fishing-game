// 入力: キーボード・左下のスティック・右下のリール（ぐるぐる回す）・カメラ操作（ドラッグ／ピンチ／ホイール）
(function (root) {
  root.GameUI.input = app => {
    const { $, Sfx } = root.GameUI.common;
    const game = app.game, R3 = root.GameRender3D;
    const keys = new Set();
    const stick = { x: 0, y: 0, id: null };
    let dialAccum = 0, dialV = 0, dialId = null, dialLast = 0, padAngle = 0;

    addEventListener('keydown', e => {
      const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (e.repeat) return; keys.add(k);
      if (k === ' ' || k === 'enter') { if (!app.paused()) { if (game.fs.phase === 'idle') app.pressAction(); else app.strike(); } }
      if (k === 'b') app.toggleBoat();
      if (k === 'm') app.toggleMap();
      if (k === 'escape') ['bag-overlay', 'menu', 'map-overlay', 'bulletin-overlay', 'vend-overlay'].forEach(id => { $(id).hidden = true; });
    });
    addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

    function bindStick() {
      const el = $('stick'), knob = $('stick-knob');
      const upd = e => {
        const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R0 = r.width / 2;
        let dx = (e.clientX - cx) / R0, dy = (e.clientY - cy) / R0; const l = Math.hypot(dx, dy);
        if (l > 1) { dx /= l; dy /= l; }
        stick.x = dx; stick.y = dy; const trv = R0 - knob.offsetWidth / 2; knob.style.transform = `translate(${dx * trv}px,${dy * trv}px)`;
      };
      el.addEventListener('pointerdown', e => { stick.id = e.pointerId; el.setPointerCapture(e.pointerId); upd(e); });
      el.addEventListener('pointermove', e => { if (e.pointerId === stick.id) upd(e); });
      const end = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
    // スティック＋WASD/矢印キー。画面上の向き（x=右, y=下）
    function moveInput() {
      let x = stick.x, y = stick.y;
      if (keys.has('arrowleft') || keys.has('a')) x -= 1; if (keys.has('arrowright') || keys.has('d')) x += 1;
      if (keys.has('arrowup') || keys.has('w')) y -= 1; if (keys.has('arrowdown') || keys.has('s')) y += 1;
      return { x, y };
    }

    // 右のボタン: 待機中はタップでキャスト、釣り中は指でぐるぐる回してリール
    function bindPad() {
      const el = $('btn-action'), ring = $('pad-ring');
      const ang = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
      el.addEventListener('pointerdown', e => {
        if (app.paused()) return;
        el.setPointerCapture(e.pointerId);
        if (game.fs.phase === 'idle') { app.pressAction(); return; }
        dialId = e.pointerId; dialLast = ang(e);
      });
      el.addEventListener('pointermove', e => {
        if (e.pointerId !== dialId) return;
        const a = ang(e); let d = a - dialLast; dialLast = a;
        if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
        dialAccum += Math.abs(d) / (2 * Math.PI); padAngle += d; ring.style.transform = `rotate(${padAngle}rad)`;   // どちら回りでも巻ける
      });
      const end = e => { if (e.pointerId === dialId) dialId = null; };
      el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    }
    // リールを回す速さ(回転/秒)。ダイヤルの回転を平滑化。キーボード: R=普通 / Shift+R=速い
    function reelSpeed(dt) {
      dialV += (dialAccum / dt - dialV) * Math.min(1, 10 * dt); dialAccum = 0;
      const kv = keys.has('r') ? (keys.has('shift') ? 2.4 : 1.2) : 0;
      return Math.max(dialV, kv);
    }

    // カメラ操作（原神風）: 画面のどこかをドラッグすると、キャラの周りをカメラが回る（左右=向き、上下=見下ろし/見上げ）。
    // カメラは勝手には回らない。キャラは歩く向きを向き、キャストするときだけカメラの正面を向く。Q/E でも回せる。
    function bindCamera(cv) {
      let od = null, lx = 0, ly = 0;
      cv.addEventListener('wheel', e => { e.preventDefault(); R3.zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
      const touches = new Map(); let pinch = 0;
      cv.addEventListener('pointerdown', e => { touches.set(e.pointerId, [e.clientX, e.clientY]); }, true);
      cv.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [p, q] = [...touches.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) R3.zoom(pinch / d); pinch = d; } }, true);
      const tEnd = e => { touches.delete(e.pointerId); pinch = 0; }; cv.addEventListener('pointerup', tEnd, true); cv.addEventListener('pointercancel', tEnd, true);
      cv.addEventListener('pointerdown', e => { if (game.showoff && game.showoff.t > 0.9) { app.endShowoff(); return; } if (app.paused() || od !== null) return; od = e.pointerId; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
      cv.addEventListener('pointermove', e => { if (e.pointerId !== od) return; R3.orbit(-(e.clientX - lx) * 0.0055, (e.clientY - ly) * 0.0045); lx = e.clientX; ly = e.clientY; });
      const end = e => { if (e.pointerId === od) od = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    }
    // Q/E でカメラを回す（毎フレーム）
    function orbitKeys(dt) { if (keys.has('q') || keys.has('e')) R3.orbit(((keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0)) * 1.8 * dt, 0); }

    $('btn-strike').addEventListener('pointerdown', e => { e.preventDefault(); if (!app.paused()) app.strike(); });
    $('btn-view').addEventListener('click', () => { app.state.fpv = !app.state.fpv; app.save(); app.renderHud(); });
    $('btn-stop').addEventListener('pointerdown', e => { e.preventDefault(); if (!app.paused() && app.game.fs.phase === 'retrieve') root.GameFishing.cancel(app.game.fs); });   // 巻き上げてやめる（ファイト中は出さない）
    document.addEventListener('pointerdown', () => Sfx.unlock(), true); document.addEventListener('keydown', () => Sfx.unlock(), true);
    bindStick(); bindPad();
    return { moveInput, reelSpeed, bindCamera, orbitKeys };
  };
})(window);
