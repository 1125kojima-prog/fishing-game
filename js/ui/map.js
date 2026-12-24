// 地図（全体マップとワープ）とミニマップ
(function (root) {
  root.GameUI.map = app => {
    const C = root.GameCore, Wd = root.GameWorld, R = root.GameRender, T = Wd.T;
    const { $ } = root.GameUI.common;
    const game = app.game, DPR = app.DPR;
    const MARK = 2.2;   // 全体マップの印（ワープポイント・ボート・自分）の大きさの倍率。ミニマップは 1
    let mapArea = 'sand', mapPx = 3, mapBase = null, selectedWp = null;
    const mini = { px: 3 * DPR, base: null, areaId: null };
    { const mc = $('minimap'); mc.width *= DPR; mc.height *= DPR; }   // 表示サイズは CSS（スマホでは小さく）

    const areaUnlocked = id => C.areaUnlocked(app.state, id) && Wd.areas[id].waypoints.some(w => app.state.waypoints.includes(w.id));   // ランクで解放＋ワープポイントを見つけた
    function toggleMap() { if ($('map-overlay').hidden) openMap(); else $('map-overlay').hidden = true; }
    function openMap() { if (!$('menu').hidden) return; mapArea = app.baseAreaId(); selectedWp = null; $('map-overlay').hidden = false; buildTabs(); buildMap(); centerTab(false); paintTabs(); }
    const MAP_SIDE = '(max-height: 520px) and (orientation: landscape)';
    function buildMap() {
      const a = Wd.areas[mapArea], cv = $('map-canvas'), side = matchMedia(MAP_SIDE).matches, maxW = side ? innerWidth * 0.96 - 330 : Math.min(innerWidth * 0.9, 1300), maxH = side ? innerHeight * 0.94 - 56 : innerHeight * 0.52;   // 横持ちの小さい画面は、地図を左いっぱいに・一覧を右に並べる（css の同じ条件）
      mapPx = Math.max(2, Math.min(36, maxW * DPR / a.W, maxH * DPR / a.H));
      cv.width = Math.round(a.W * mapPx); cv.height = Math.round(a.H * mapPx); cv.style.width = cv.width / DPR + 'px'; mapBase = R.buildBase(a, mapPx);
      [...$('map-tabs').children].forEach(b => b.classList.toggle('active', b.dataset.id === mapArea));
      renderWpList(); drawMap();
    }
    // エリアは横にスライドして選ぶ（ルーレット）。まん中で止まったエリアの地図が出る。解放前のエリアは止まっても戻る
    const tabEl = id => [...$('map-tabs').children].find(b => b.dataset.id === id);
    const gap = b => { const t = $('map-tabs').getBoundingClientRect(), r = b.getBoundingClientRect(); return r.left + r.width / 2 - (t.left + t.width / 2); };   // まん中からのずれ
    const slideTo = (b, smooth) => $('map-tabs').scrollTo({ left: $('map-tabs').scrollLeft + gap(b), behavior: smooth ? 'smooth' : 'auto' });
    function centerTab(smooth) { const b = tabEl(mapArea); if (b) slideTo(b, smooth); }
    function buildTabs() {
      const tabs = $('map-tabs'); tabs.innerHTML = '';
      Wd.order.forEach(id => {
        const b = document.createElement('button'); b.textContent = C.areaUnlocked(app.state, id) ? Wd.areas[id].name : '？？？'; b.dataset.id = id;   // ランクが足りないエリアは名前も隠す
         b.className = areaUnlocked(id) ? '' : 'locked';
        b.onclick = () => slideTo(b, true); tabs.appendChild(b);
      });
    }
    // ルーレット: まん中がいちばん大きく明るく、はなれるほど小さく・うすく・少し奥へ傾く
    const WHEEL = { step: 120, shrink: 0.24, fade: 0.42, turn: 38 };   // step: 1つぶんのはば(px)
    function paintTabs() {
      [...$('map-tabs').children].forEach(b => { const d = gap(b) / WHEEL.step, a = Math.min(Math.abs(d), 2.5);
        b.style.transform = `scale(${(1.3 - WHEEL.shrink * a).toFixed(3)}) rotateY(${(-Math.sign(d) * a * WHEEL.turn).toFixed(1)}deg)`; b.style.opacity = (Math.max(0.12, 1 - WHEEL.fade * a) * (b.classList.contains('locked') ? 0.6 : 1)).toFixed(2); });
    }
    let tabTimer = null;
    function settleTab() {
      const b = [...$('map-tabs').children].reduce((best, x) => !best || Math.abs(gap(x)) < Math.abs(gap(best)) ? x : best, null);
      if (!b || b.dataset.id === mapArea) return;
      const id = b.dataset.id;
      if (!areaUnlocked(id)) { if (!C.areaUnlocked(app.state, id)) app.say(`？？？は釣り人ランク${C.areaRank(id)}で行けるようになる`, 4); centerTab(true); return; }
      mapArea = id; selectedWp = null; buildMap();
    }
    function drawMap() {
      const a = Wd.areas[mapArea], cv = $('map-canvas'), ctx = cv.getContext('2d'); ctx.drawImage(mapBase, 0, 0);
      R.drawMarkers(ctx, a, mapPx, game, app.state, game.area.id === mapArea, MARK); drawJiai(ctx, mapArea, mapPx / T);
      if (selectedWp) { const w = a.waypoints.find(x => x.id === selectedWp); if (w) { const k = mapPx / T; ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w.x * k, w.y * k, Math.max(10, mapPx * 2.5) * MARK, 0, 7); ctx.stroke(); } }
    }
    $('map-tabs').addEventListener('scroll', () => { paintTabs(); clearTimeout(tabTimer); tabTimer = setTimeout(settleTab, 150); });
    $('map-tabs').addEventListener('wheel', e => { e.preventDefault(); $('map-tabs').scrollLeft += e.deltaY + e.deltaX; }, { passive: false });   // マウスのホイールでも横にスライド
    const drawMapIfOpen = () => { if (!$('map-overlay').hidden) drawMap(); };
    function renderWpList() {
      const box = $('wp-list'); box.innerHTML = '';
      Wd.areas[mapArea].waypoints.forEach(w => {
        const on = app.state.waypoints.includes(w.id), b = document.createElement('button');
        b.textContent = on ? w.name + (selectedWp === w.id ? ' → ワープ！' : '') : '？？？（未解放）'; b.className = on ? '' : 'locked';
        b.onclick = () => { if (!on) return; if (selectedWp === w.id) { selectedWp = null; warpTo(w.id); } else { selectedWp = w.id; drawMap(); renderWpList(); } };
        box.appendChild(b);
      });
    }
    function warpTo(id) {
      const w = Wd.allWaypoints.find(x => x.id === id);
      if (!w || !app.state.waypoints.includes(id)) return;
      if (!C.areaUnlocked(app.state, w.area)) { app.say(`${Wd.areas[w.area].name}は釣り人ランク${C.areaRank(w.area)}で行けるようになる`, 4); return; }
      if (game.fs.phase !== 'idle') { app.say('釣りの最中はワープできない'); return; }
      if (game.big) { app.say('大型ボートの上ではワープできない（「もどる」で港へ）'); return; }
      app.switchArea(w.area, w.x, w.y); $('map-overlay').hidden = true; app.say(`${Wd.areas[w.area].name}：${w.name}にワープ！`);
    }
    $('map-canvas').addEventListener('click', e => {
      const a = Wd.areas[mapArea], cv = $('map-canvas'), r = cv.getBoundingClientRect(), k = mapPx / T, sx = cv.width / r.width;
      const mx = (e.clientX - r.left) * sx, my = (e.clientY - r.top) * sx;
      const w = a.waypoints.find(w => Math.hypot(w.x * k - mx, w.y * k - my) < Math.max(14, mapPx * 3));
      if (w && app.state.waypoints.includes(w.id)) { selectedWp = w.id; drawMap(); renderWpList(); }
    });
    $('minimap').addEventListener('click', () => { if (!app.paused()) openMap(); });
    $('btn-map-close').onclick = () => { $('map-overlay').hidden = true; };

    function drawMinimap() {
      const cv = $('minimap'), ctx = cv.getContext('2d'), px = mini.px;
      if (!mini.base || mini.areaId !== game.area.id) { mini.base = R.buildBase(game.area, px); mini.areaId = game.area.id; }
      const cw = cv.width, chh = cv.height, k = px / T, a = game.area;
      const sx = Math.min(Math.max(0, game.x * k - cw / 2), Math.max(0, a.W * px - cw)), sy = Math.min(Math.max(0, game.y * k - chh / 2), Math.max(0, a.H * px - chh));
      ctx.clearRect(0, 0, cw, chh); ctx.save(); ctx.translate(-sx, -sy); ctx.drawImage(mini.base, 0, 0); R.drawMarkers(ctx, a, px, game, app.state, true); drawJiai(ctx, a.id, k); ctx.restore();
    }
    // 時合い（#19）の印: 効く範囲の白い輪と鳥
    function drawJiai(ctx, areaId, k) {
      const j = app.state.jiai; if (!j || j.area !== areaId) return;
      ctx.save(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 2 * DPR; ctx.setLineDash([4 * DPR, 3 * DPR]); ctx.beginPath(); ctx.arc(j.x * k, j.y * k, C.JIAI.radius * T * k, 0, 7); ctx.stroke();
      ctx.font = `${Math.round(14 * DPR)}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐦', j.x * k, j.y * k); ctx.restore();
    }
    const resetMinimap = () => { mini.base = null; };
    return { toggleMap, openMap, drawMapIfOpen, drawMinimap, resetMinimap };
  };
})(window);
