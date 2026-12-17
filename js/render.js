// 描画（仮の図形）。アニメ調の見た目は design ブランチでここを差し替える。
// エリアごとの配色・木の種類は area.theme（world.js）で指定する。
(function (root) {
  const Wd = root.GameWorld, T = Wd.T;
  const DEF = { grass: ['#9bdc8c', '#93d684'], r: '#7fd0f0', p: '#6cc6ec', s: '#58b4ea', o: '#3f93d6', w: '#6fe3d8', m: '#31b6c9', k: '#4fb0d0', f: '#4aa3e0', F: '#e8cfa6', W: '#8a6a4a', X: '#b47a45', x: '#3d8fae', y: '#5fb0c8', q: '#9a9da8', c: '#cfd2d6', a: '#f3e2b0', d: '#d9a86a', tree: 'round' };
  const th = (area, k) => (area.theme && area.theme[k]) || DEF[k];

  function drawTree(ctx, style, x, y, size) {
    if (style === 'palm') {
      ctx.strokeStyle = '#8a5a2b'; ctx.lineWidth = size * .1; ctx.beginPath(); ctx.moveTo(x + size * .5, y + size * .95); ctx.quadraticCurveTo(x + size * .6, y + size * .5, x + size * .5, y + size * .3); ctx.stroke();
      ctx.strokeStyle = '#3fae5a'; ctx.lineWidth = size * .12;
      for (let i = 0; i < 5; i++) { const a = -Math.PI * .9 + i * Math.PI * .45; ctx.beginPath(); ctx.moveTo(x + size * .5, y + size * .3); ctx.quadraticCurveTo(x + size * .5 + Math.cos(a) * size * .3, y + size * .15 + Math.sin(a) * size * .25, x + size * .5 + Math.cos(a) * size * .5, y + size * .3 + Math.sin(a) * size * .3 + size * .12); ctx.stroke(); }
    } else if (style === 'jungle') {
      ctx.fillStyle = '#2f7f45'; ctx.beginPath(); ctx.arc(x + size / 2, y + size * .45, size * .48, 0, 7); ctx.fill();
      ctx.fillStyle = '#3f9a55'; ctx.beginPath(); ctx.arc(x + size * .38, y + size * .38, size * .26, 0, 7); ctx.fill();
      ctx.fillStyle = '#256a3a'; ctx.beginPath(); ctx.arc(x + size * .62, y + size * .55, size * .22, 0, 7); ctx.fill();
    } else {
      ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x + size * .42, y + size * .55, size * .16, size * .35);
      ctx.fillStyle = '#4f9a58'; ctx.beginPath(); ctx.arc(x + size / 2, y + size * .42, size * .38, 0, 7); ctx.fill();
      ctx.fillStyle = '#62b56a'; ctx.beginPath(); ctx.arc(x + size * .42, y + size * .36, size * .2, 0, 7); ctx.fill();
    }
  }

  function drawTile(ctx, area, ch, c, r, size, t, detail) {
    const x = c * size, y = r * size, water = Wd.WATER.includes(ch);
    ctx.fillStyle = (water || ch === 'a' || ch === 'd' || ch === 'q' || ch === 'c') ? th(area, ch) : th(area, 'grass')[(c + r) % 2];
    ctx.fillRect(x, y, size + 0.5, size + 0.5);
    if (!detail) { if (ch === '#') { ctx.fillStyle = area.theme.tree === 'palm' ? '#3fae5a' : '#3f8a4c'; ctx.fillRect(x, y, size, size); } return; }
    if (water) {
      const o = Math.sin(t * 2 + c * 1.3 + r * 0.7) * 3;
      ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(x + 8 + o, y + 16); ctx.lineTo(x + 20 + o, y + 16); ctx.stroke();
    } else if (ch === 'a') {
      ctx.fillStyle = 'rgba(200,170,110,.55)';
      [[7, 9], [20, 6], [14, 20], [25, 24], [5, 26]].forEach(([dx, dy]) => ctx.fillRect(x + dx, y + dy, 2, 2));
    } else if (ch === 'd') {
      ctx.strokeStyle = 'rgba(120,70,20,.5)'; ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x + i * size / 4, y); ctx.lineTo(x + i * size / 4, y + size); ctx.stroke(); }
    } else if (ch === '#') drawTree(ctx, th(area, 'tree'), x, y, size);
  }

  function drawHotel(ctx, size, h, label, wall, roof) {
    label = label || 'HOTEL'; wall = wall || '#fff3d6'; roof = roof || '#e8727a';
    const x = h.c * size, y = h.r * size, w = h.w * size, hh = h.h * size;
    ctx.fillStyle = wall; ctx.fillRect(x, y + hh * .3, w, hh * .7);
    ctx.fillStyle = roof; ctx.beginPath(); ctx.moveTo(x - 4, y + hh * .35); ctx.lineTo(x + w / 2, y - hh * .1); ctx.lineTo(x + w + 4, y + hh * .35); ctx.fill();
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x + w / 2 - size * .3, y + hh - size * .8, size * .6, size * .8);
    ctx.fillStyle = '#fff'; ctx.font = `bold ${size * .4}px ${GameFont.family}`; ctx.textAlign = 'center';
    ctx.fillText(label, x + w / 2, y + hh * .55); ctx.textAlign = 'start';
  }

  // ホテルの掲示板。広告が出ている間は光って「!」が跳ねる
  function drawBoard(ctx, size, B, state, t) {
    const x = B.c * size, y = B.r * size;
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(x + 4, y + 14, 4, size - 14); ctx.fillRect(x + size - 8, y + 14, 4, size - 14);
    ctx.fillStyle = '#c98a4b'; ctx.fillRect(x + 1, y + 3, size - 2, 17);
    ctx.fillStyle = state.ad ? '#fff176' : '#f6efe0'; ctx.fillRect(x + 5, y + 6, 10, 10);
    ctx.fillStyle = '#fff'; ctx.fillRect(x + 18, y + 6, 9, 10);
    if (state.ad) { ctx.fillStyle = '#ff3b3b'; ctx.font = 'bold 20px ' + GameFont.family; ctx.textAlign = 'center'; ctx.fillText('!', x + size / 2, y - 2 + Math.sin(t * 6) * 3); ctx.textAlign = 'start'; }
  }

  // 地形だけを1枚の画像にする（ミニマップ・大きな地図用）。px = 1タイルの大きさ
  function buildBase(area, px) {
    // 1タイル=1ピクセルで色を塗り（陰影・岸のハイライト付き）、なめらかに拡大する（ブロック状にならない）
    const small = document.createElement('canvas'); small.width = area.W; small.height = area.H;
    const sctx = small.getContext('2d'), img = sctx.createImageData(area.W, area.H), hex = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
    const isW = ch => Wd.WATER.includes(ch), nz = (c, r) => { let h = Math.imul(c, 374761393) ^ Math.imul(r, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 - 0.5; };
    for (let r = 0; r < area.H; r++) for (let c = 0; c < area.W; c++) {
      const ch = area.tileAt(c, r), water = isW(ch); let col, k = 1 + nz(c, r) * 0.06;
      if (ch === '#') { col = hex(area.theme.tree === 'palm' ? '#3fae5a' : area.theme.tree === 'jungle' ? '#2a7040' : area.theme.tree === 'pine' ? '#2f7a52' : '#3f8a4c'); k *= 0.92 + nz(c + 7, r) * 0.1; }
      else if (water || 'adqc'.includes(ch)) col = hex(th(area, ch));
      else col = hex(th(area, 'grass')[0]);
      if (water) { let land = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!isW(area.tileAt(c + dx, r + dy))) land++; k *= land ? 1.1 + land * 0.012 : 1; }
      else { let wat = 0; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (isW(area.tileAt(c + dx, r + dy))) wat++; if (wat && ch !== 'd') k *= 1.05; }
      const i = (r * area.W + c) * 4; img.data[i] = Math.min(255, col[0] * k); img.data[i + 1] = Math.min(255, col[1] * k); img.data[i + 2] = Math.min(255, col[2] * k); img.data[i + 3] = 255;
    }
    sctx.putImageData(img, 0, 0);
    const cv = document.createElement('canvas'); cv.width = area.W * px; cv.height = area.H * px;
    const ctx = cv.getContext('2d'); ctx.imageSmoothingEnabled = true; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(small, 0, 0, cv.width, cv.height);
    if (area.hotel) { ctx.fillStyle = '#e8727a'; ctx.fillRect(area.hotel.c * px, area.hotel.r * px, area.hotel.w * px, area.hotel.h * px); }
    if (area.shop) { ctx.fillStyle = '#4aa3df'; ctx.fillRect(area.shop.c * px, area.shop.r * px, area.shop.w * px, area.shop.h * px); }
    return cv;
  }

  function drawMarkers(ctx, area, px, game, state, showPlayer, m = 1) {   // m: 印の大きさの倍率（全体マップは大きく、ミニマップは 1）
    const k = px / T;
    area.waypoints.forEach(w => {
      const on = state.waypoints.includes(w.id), x = w.x * k, y = w.y * k, s = Math.max(11, px * 2) * m;
      ctx.fillStyle = on ? '#31e0ff' : '#9aa4ad'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, px * 0.45) * Math.sqrt(m);
      ctx.beginPath(); ctx.moveTo(x, y - s); ctx.lineTo(x + s * .7, y); ctx.lineTo(x, y + s); ctx.lineTo(x - s * .7, y); ctx.closePath(); ctx.fill(); ctx.stroke();
    });
    if (state.event && state.event.area === area.id && area.spawn) { // 大会の会場マーク
      ctx.fillStyle = '#ffb703'; ctx.font = `bold ${Math.max(12, px * 4)}px ${GameFont.family}`; ctx.fillText('🏆', area.spawn.x * k - 6, area.spawn.y * k - 10);
    }
    // 建物名（原神のマップ風に、建物の上に文字）
    const fsz = Math.max(13, ctx.canvas.width / 38); ctx.font = 'bold ' + fsz + 'px ' + GameFont.family; ctx.textBaseline = 'bottom'; ctx.lineJoin = 'round'; ctx.lineWidth = fsz * 0.28;
    [[area.hotel, 'ホテル', '#e8727a', 'right'], [area.shop, '釣具屋', '#4aa3df', 'left']].forEach(([bd, name, col, align]) => {   // 隣り合う2軒の文字が重ならないよう左右にずらす
      if (!bd) return; ctx.textAlign = align; const x = (bd.c + bd.w / 2) * px + (align === 'right' ? fsz * 0.2 : -fsz * 0.2), y = bd.r * px - fsz * 0.2;
      ctx.strokeStyle = '#fff'; ctx.strokeText(name, x, y); ctx.fillStyle = col; ctx.fillText(name, x, y);
    });
    ctx.textAlign = 'start'; ctx.textBaseline = 'alphabetic';
    if (!showPlayer) return;
    game.boats.forEach(b => { const w = px * 1.4 * m, h = px * m; ctx.fillStyle = '#a0652b'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.5, px * 0.3) * Math.sqrt(m); ctx.beginPath(); ctx.ellipse(b.x * k, b.y * k, w * 0.75, h * 0.6, 0, 0, 7); ctx.fill(); ctx.stroke(); });
    const x = game.x * k, y = game.y * k, a = Math.atan2(game.face.y, game.face.x), s = Math.max(10, px * 2.4) * m;
    ctx.save(); ctx.translate(x, y); ctx.rotate(a);
    ctx.fillStyle = '#ff4d5e'; ctx.strokeStyle = '#fff'; ctx.lineWidth = Math.max(1.2, px * 0.4) * Math.sqrt(m);
    ctx.beginPath(); ctx.moveTo(s, 0); ctx.lineTo(-s * .7, s * .7); ctx.lineTo(-s * .4, 0); ctx.lineTo(-s * .7, -s * .7); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
  }

  function tint(clock) { // 時刻による色味
    if (clock >= 16 && clock < 19) return `rgba(255,140,60,${0.05 + (clock - 16) / 3 * 0.18})`;
    if (clock >= 19 || clock < 5) return 'rgba(10,20,70,.45)';
    if (clock < 6) return 'rgba(255,170,120,.12)';
    return null;
  }

  function draw(ctx, cw, ch, dpr, game, state, t) {
    const area = game.area, Z = 1.6 * dpr, vw = cw / Z, vh = ch / Z, WW = area.W * T, WH = area.H * T;
    const cx = WW <= vw ? WW / 2 : Math.min(WW - vw / 2, Math.max(vw / 2, game.x));
    const cy = WH <= vh ? WH / 2 : Math.min(WH - vh / 2, Math.max(vh / 2, game.y));
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = '#1d2b3a'; ctx.fillRect(0, 0, cw, ch);
    ctx.setTransform(Z, 0, 0, Z, vw / 2 * Z - cx * Z, vh / 2 * Z - cy * Z);
    const c0 = Math.max(0, Math.floor((cx - vw / 2) / T)), c1 = Math.min(area.W - 1, Math.ceil((cx + vw / 2) / T));
    const r0 = Math.max(0, Math.floor((cy - vh / 2) / T)), r1 = Math.min(area.H - 1, Math.ceil((cy + vh / 2) / T));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) drawTile(ctx, area, area.tileAt(c, r), c, r, T, t, true);
    if (area.hotel) drawHotel(ctx, T, area.hotel);
    if (area.shop) drawHotel(ctx, T, area.shop, '釣具', '#dff3ff', '#4aa3df');
    if (area.bulletin) drawBoard(ctx, T, area.bulletin, state, t);
    area.waypoints.forEach(w => { // ワープポイント
      if (w.x < cx - vw / 2 - 40 || w.x > cx + vw / 2 + 40 || w.y < cy - vh / 2 - 40 || w.y > cy + vh / 2 + 40) return;
      const on = state.waypoints.includes(w.id), bob = Math.sin(t * 3) * 2;
      ctx.fillStyle = on ? 'rgba(49,224,255,.35)' : 'rgba(150,160,170,.3)'; ctx.beginPath(); ctx.ellipse(w.x, w.y + 8, 12, 6, 0, 0, 7); ctx.fill();
      ctx.fillStyle = on ? '#31e0ff' : '#9aa4ad'; ctx.beginPath(); ctx.moveTo(w.x, w.y - 18 + bob); ctx.lineTo(w.x + 7, w.y - 6 + bob); ctx.lineTo(w.x, w.y + 4 + bob); ctx.lineTo(w.x - 7, w.y - 6 + bob); ctx.closePath(); ctx.fill();
    });
    game.boats.forEach(b => { // 小型ボート
      ctx.fillStyle = '#a0652b'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 20, 11, 0, 0, 7); ctx.fill();
      ctx.fillStyle = '#c98a4b'; ctx.beginPath(); ctx.ellipse(b.x, b.y, 14, 6, 0, 0, 7); ctx.fill();
    });
    if (game.big && area.bigBoat) { // 大型ボート
      const B = area.bigBoat;
      ctx.fillStyle = '#e9eef5'; ctx.beginPath(); ctx.ellipse(B.x, B.y, 64, 26, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#4a6b8a'; ctx.lineWidth = 3; ctx.stroke();
      ctx.fillStyle = '#ff8a5c'; ctx.fillRect(B.x - 18, B.y - 40, 30, 22); ctx.fillStyle = '#fff'; ctx.fillRect(B.x - 12, B.y - 34, 8, 8); ctx.fillRect(B.x, B.y - 34, 8, 8);
    }
    const fs = game.fs, F = root.GameFishing;
    if (fs.phase === 'idle' && game.aim) { // 狙い位置
      ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 2;
      ctx.beginPath(); ctx.arc(game.aim.x, game.aim.y, 9 + Math.sin(t * 5) * 1.5, 0, 7); ctx.stroke(); ctx.setLineDash([]);
    }
    if (fs.phase === 'retrieve' || fs.phase === 'fight') { // ライン・ルアー・魚影
      const d = F.lureDist(fs) * T, lx = game.x + game.castDir.x * d, ly = game.y + game.castDir.y * d;
      ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.2; ctx.beginPath(); ctx.moveTo(game.x, game.y - 10); ctx.lineTo(lx, ly); ctx.stroke();
      if (fs.phase === 'fight') { ctx.fillStyle = 'rgba(30,50,90,.55)'; ctx.beginPath(); ctx.ellipse(lx, ly, 16 + Math.sin(t * 20) * 2, 7, Math.atan2(game.castDir.y, game.castDir.x), 0, 7); ctx.fill(); }
      ctx.fillStyle = '#ff5a5a'; ctx.beginPath(); ctx.arc(lx, ly, 4, 0, 7); ctx.fill();
    }
    // プレイヤー
    const px = game.x, py = game.y, f = game.face;
    ctx.fillStyle = 'rgba(0,0,0,.2)'; ctx.beginPath(); ctx.ellipse(px, py + 9, 9, 4, 0, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffd36e'; ctx.beginPath(); ctx.arc(px, py + 1, 9, 0, 7); ctx.fill();
    ctx.fillStyle = '#ffe6cf'; ctx.beginPath(); ctx.arc(px, py - 7, 8, 0, 7); ctx.fill();
    ctx.fillStyle = '#e8727a'; ctx.beginPath(); ctx.arc(px, py - 10, 8, Math.PI, 0); ctx.fill();
    ctx.fillStyle = '#333'; ctx.beginPath(); ctx.arc(px + f.x * 3 - 2.5, py - 6 + f.y * 2, 1.4, 0, 7); ctx.arc(px + f.x * 3 + 2.5, py - 6 + f.y * 2, 1.4, 0, 7); ctx.fill();
    if (fs.phase === 'fight' && Math.floor(t * 4) % 2 === 0) { ctx.fillStyle = '#ff3b3b'; ctx.font = 'bold 20px ' + GameFont.family; ctx.textAlign = 'center'; ctx.fillText('!', px, py - 24); ctx.textAlign = 'start'; }
    // 時刻・天気の色味
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const tn = tint(state.clock); if (tn) { ctx.fillStyle = tn; ctx.fillRect(0, 0, cw, ch); }
    if (state.weather === 'rainy') { ctx.strokeStyle = 'rgba(200,220,255,.5)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 70; i++) { const x = (i * 97 + t * 300) % cw, y = (i * 53 + t * 700) % ch; ctx.moveTo(x, y); ctx.lineTo(x - 4, y + 12); } ctx.stroke(); }
    else if (state.weather === 'cloudy') { ctx.fillStyle = 'rgba(80,90,110,.12)'; ctx.fillRect(0, 0, cw, ch); }
  }

  root.GameRender = { draw, buildBase, drawMarkers };
})(typeof window !== 'undefined' ? window : globalThis);
