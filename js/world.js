// エリア（別マップ）と移動判定。DOM非依存。
// タイル: '.'草地 '#'木 'r'川 'p'池 's'海 'o'沖 'w'浅い南国の海 'm'深い南国の海 'a'砂 'd'桟橋 'h'ホテル 'b'掲示板 'v'自販機
(function (root) {
  const T = 32, WATER = 'rpsowmkxyf';   // k=北の湖 x=磯の海 y=港の海

  function makeArea(id, name, W, H, opts = {}) {
    const grid = Array.from({ length: H }, () => Array(W).fill('.'));
    const A = { id, name, W, H, T, grid, theme: opts.theme || {}, zones: opts.zones || {}, boatWater: opts.boatWater || '',
      waypoints: [], boatSpots: [], hotel: null, bulletin: null, bigBoat: null, spawn: null };
    const set = (c, r, ch) => { if (r >= 0 && r < H && c >= 0 && c < W) grid[r][c] = ch; };
    A.set = set;
    A.rect = (c0, r0, c1, r1, ch) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(c, r, ch); };
    A.ellipse = (cx, cy, rx, ry, ch) => { for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { const dx = (c - cx) / rx, dy = (r - cy) / ry; if (dx * dx + dy * dy <= 1) set(c, r, ch); } };
    A.border = () => { for (let i = 0; i < W; i++) { set(i, 0, '#'); set(i, H - 1, '#'); } for (let i = 0; i < H; i++) { set(0, i, '#'); set(W - 1, i, '#'); } };
    A.trees = list => list.forEach(([c, r]) => { if (grid[r] && grid[r][c] === '.') set(c, r, '#'); });
    A.addWaypoint = (wid, wname, c, r) => { const w = { id: wid, name: wname, area: id, c, r, x: (c + 0.5) * T, y: (r + 0.5) * T }; A.waypoints.push(w); return w; };
    A.tileAt = (c, r) => (r >= 0 && r < H && c >= 0 && c < W) ? grid[r][c] : '#';
    A.tileAtPx = (x, y) => A.tileAt(Math.floor(x / T), Math.floor(y / T));
    A.zoneAtPx = (x, y) => A.zones[A.tileAtPx(x, y)] || null;
    A.isWaterPx = (x, y) => WATER.includes(A.tileAtPx(x, y));
    // mode: 'foot'（草地・砂・桟橋）/ 'boat'（小型ボートが入れる水面）。判定は体の四隅。
    A.solids = [];   // 建物の外に出ている物（[x0, y0, x1, y1] ピクセル）。歩き・バイクは通れない
    A.canStand = (x, y, mode, half = 8) => {
      if (mode !== 'boat' && A.solids.some(([x0, y0, x1, y1]) => x + half > x0 && x - half < x1 && y + half > y0 && y - half < y1)) return false;
      const ok = mode === 'boat' ? A.boatWater : '.adqcF';   // F=屋内の床   // q=岩場 c=コンクリート（歩ける）
      return ok !== '' && [[-half, -half], [half, -half], [-half, half], [half, half]].every(([dx, dy]) => ok.includes(A.tileAtPx(x + dx, y + dy)));
    };
    A.createBoats = () => A.boatSpots.map(b => ({ id: b.id, kayak: !!b.kayak, x: (b.c + 0.5) * T, y: (b.r + 0.5) * T }));
    A.findLanding = (x, y, face) => { // ボートの近くの陸（向いている方向を優先）
      const base = Math.atan2(face.y, face.x);
      for (const rad of [40, 48, 56, 30]) for (let k = 0; k < 16; k++) {
        const ang = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
        if (A.canStand(px, py, 'foot')) return { x: px, y: py };
      }
      return null;
    };
    // キャスト地点: 向いている方向で、最大距離から手前へ向かって最初の水面。
    // 沖(offshore)は大型ボートの上でしか届かない（大型ボートなら全部が沖）
    A.findCastTarget = (x, y, face, maxTiles, bigBoat = false) => {
      for (let d = maxTiles; d >= 2; d -= 0.5) {
        const px = x + face.x * d * T, py = y + face.y * d * T;
        if (!A.isWaterPx(px, py)) continue;
        const z = A.zoneAtPx(px, py);
        if (bigBoat) return { x: px, y: py, dist: d, zone: 'offshore' };
        if (z === 'offshore') continue;
        return { x: px, y: py, dist: d, zone: z };
      }
      return null;
    };
    return A;
  }
  // ---- 地形の自動生成（シード固定なので毎回同じ地図）----
  const hash = (x, y, seed) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
  const smooth = t => t * t * (3 - 2 * t);
  function vnoise(x, y, seed) {
    const x0 = Math.floor(x), y0 = Math.floor(y), u = smooth(x - x0), v = smooth(y - y0);
    const a = hash(x0, y0, seed), b = hash(x0 + 1, y0, seed), c = hash(x0, y0 + 1, seed), d = hash(x0 + 1, y0 + 1, seed);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, seed) => 0.6 * vnoise(x, y, seed) + 0.3 * vnoise(x * 2, y * 2, seed + 1) + 0.1 * vnoise(x * 4, y * 4, seed + 2);

  function addTools(A) {
    A.disk = (cx, cy, rad, ch) => { for (let r = Math.floor(cy - rad); r <= cy + rad; r++) for (let c = Math.floor(cx - rad); c <= cx + rad; c++) if (r > 0 && c > 0 && r < A.H - 1 && c < A.W - 1 && (c - cx) ** 2 + (r - cy) ** 2 <= rad * rad) A.grid[r][c] = ch; };
    A.forest = (thr, seed, scale, density = 0.75) => { for (let r = 1; r < A.H - 1; r++) for (let c = 1; c < A.W - 1; c++) if (A.grid[r][c] === '.' && fbm(c / scale, r / scale, seed) > thr && hash(c, r, seed + 9) < density) A.grid[r][c] = '#'; };
    // 水辺で歩ける場所にワープポイントを自動配置（最初が入口。あとは遠いところ優先でばらけさせる）
    A.placeWaypoints = (prefix, names, anchor) => {
      const near = (c, r) => { for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) if (WATER.includes(A.tileAt(c + dx, r + dy))) return true; return false; };
      const ok = (c, r) => { if (!'.aqc'.includes(A.tileAt(c, r))) return false; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (!'.adqc'.includes(A.tileAt(c + dx, r + dy))) return false; return near(c, r); };
      const cands = []; for (let r = 4; r < A.H - 4; r += 2) for (let c = 4; c < A.W - 4; c += 2) if (ok(c, r)) cands.push([c, r]);
      let first = cands[0], bd = 1e9; cands.forEach(p => { const d = Math.hypot(p[0] - anchor[0], p[1] - anchor[1]); if (d < bd) { bd = d; first = p; } });
      const picked = [first];
      while (picked.length < names.length) {
        let best = null, bestD = 0; cands.forEach(p => { const d = Math.min(...picked.map(q => Math.hypot(p[0] - q[0], p[1] - q[1]))); if (d > bestD) { bestD = d; best = p; } });
        if (!best || bestD < 25) break; picked.push(best);
      }
      picked.forEach((p, i) => { const w = A.addWaypoint(i === 0 ? prefix + '_gate' : prefix + '_' + i, names[i], p[0], p[1]); if (i === 0) A.spawn = w;
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) if (A.tileAt(p[0] + dx, p[1] + dy) === '#' && p[0] + dx > 0 && p[1] + dy > 0) A.grid[p[1] + dy][p[0] + dx] = '.'; });
    };
    // 各ワープポイントの近くの岸に小型ボートを置く
    A.placeBoats = (maxCount) => {
      if (!A.boatWater) return;
      const used = [];
      for (const w of A.waypoints) { if (used.length >= maxCount) break;
        let spot = null;
        for (let rad = 2; rad <= 14 && !spot; rad++) for (let dy = -rad; dy <= rad && !spot; dy++) for (let dx = -rad; dx <= rad && !spot; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dy)) !== rad) continue;
          const c = w.c + dx, r = w.r + dy;
          if (A.boatWater.includes(A.tileAt(c, r)) && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([x, y]) => '.adqc'.includes(A.tileAt(c + x, r + y)))) spot = { c, r };
        }
        if (spot) { used.push(spot); A.boatSpots.push({ id: A.id + '_boat' + used.length, c: spot.c, r: spot.r }); }
      }
    };
    return A;
  }

  // ---- 渓流エリア（山あいの川と池が点在する広い谷）----
  const stream = addTools(makeArea('stream', '渓流', 180, 140, { zones: { r: 'stream', p: 'stream' }, boatWater: 'r' }));
  stream.forest(0.66, 3, 8, 0.6);
  for (let y = 1; y < 139; y += 0.5) { stream.disk(60 + 24 * Math.sin(y / 22 + 0.5) + 8 * Math.sin(y / 7), y, 2.4, 'r'); stream.disk(140 + 16 * Math.sin(y / 18 + 2) + 6 * Math.sin(y / 6), y, 2.1, 'r'); }
  for (let x = 1; x < 179; x += 0.5) stream.disk(x, 75 + 18 * Math.sin(x / 26) + 7 * Math.sin(x / 9), 1.9, 'r');
  [[30, 30, 9, 6], [110, 35, 11, 7], [95, 110, 12, 8], [160, 105, 9, 6], [30, 110, 10, 7], [140, 60, 8, 5], [75, 12, 7, 4]].forEach(([cx, cy, rx, ry]) => stream.ellipse(cx, cy, rx, ry, 'p'));
  stream.border();
  stream.placeWaypoints('stream', ['渓流の入口', '上流の滝つぼ', 'せせらぎの岸', '森の池', '峡谷のほとり', '中流の瀬', '朝霧の池', '下流の河原', '山あいの湖畔'], [40, 70]);
  stream.placeBoats(8);

  // ---- アマゾン川エリア（密林と大河・支流）----
  const amazon = addTools(makeArea('amazon', 'アマゾン川', 240, 170, { zones: { r: 'amazon' }, boatWater: 'r',
    theme: { grass: ['#6fbf73', '#68b86c'], r: '#a9b87c', tree: 'jungle' } }));
  amazon.forest(0.6, 5, 7, 0.65);
  const mainY = x => 85 + 28 * Math.sin(x / 38) + 10 * Math.sin(x / 11);
  for (let x = 1; x < 239; x += 0.5) amazon.disk(x, mainY(x), 7.5 + 1.5 * Math.sin(x / 17), 'r');
  [[50, 1], [120, 1], [190, 1], [80, -1], [160, -1]].forEach(([sx, dir]) => {
    const endY = mainY(sx), y0 = dir > 0 ? 1 : 168;
    for (let t = 0; t <= 1; t += 0.002) { const y = y0 + (endY - y0) * t; amazon.disk(sx + 10 * Math.sin(y / 15 + sx), y, 3.2, 'r'); }
  });
  [[20, 30, 8, 5], [210, 140, 9, 6], [150, 25, 7, 5], [45, 140, 8, 5]].forEach(([cx, cy, rx, ry]) => amazon.ellipse(cx, cy, rx, ry, 'r'));
  amazon.border();
  amazon.placeWaypoints('amazon', ['密林の入口', '大河の北岸', '大河の南岸', '支流の合流点', 'ワニ沼のほとり', '筏の船着き場', '雨林の奥地', '滝の見える岸'], [20, 60]);
  amazon.placeBoats(8);

  // ---- 砂浜エリア（日本の海岸。沖は大型ボートで）----
  const sand = addTools(makeArea('sand', '砂浜', 240, 140, { zones: { s: 'sand', f: 'sandfar', o: 'offshore' } }));
  const coast = y => 96 + 14 * Math.sin(y / 19) + 6 * Math.sin(y / 6);
  for (let r = 1; r < 139; r++) { const cx = coast(r); for (let c = 1; c < 239; c++) sand.grid[r][c] = c < cx - 6 ? '.' : c <= cx ? 'a' : c < cx + 6 ? 's' : c < cx + 55 ? 'f' : 'o'; }
  sand.forest(0.68, 9, 9, 0.6); sand.border();
  sand.placeWaypoints('sand', ['砂浜', '北の砂浜', '南の砂浜', '夕日ヶ浜', '岩礁の見える浜', '灯台の浜', '漁港のそば', '松林の浜'], [96, 70]);
  sand.bigBoat = { x: 195 * T, y: 70 * T };

  // ---- ビーチエリア（南国リゾート）----
  const tropical = addTools(makeArea('tropical', 'ビーチ', 220, 150, { zones: { w: 'tropical', m: 'tropical' },
    theme: { grass: ['#b9e6a1', '#b1e099'], a: '#fff1cc', w: '#6fe3d8', m: '#31b6c9', d: '#e0b377', tree: 'palm' } }));
  const tcoast = x => Math.round(70 + 9 * Math.sin(x / 23) + 4 * Math.sin(x / 7));
  for (let c = 1; c < 219; c++) { const cy = tcoast(c), shallow = 14 + Math.round(3 * vnoise(c / 9, 1, 4));
    for (let r = 1; r < 149; r++) tropical.grid[r][c] = r < cy - 7 ? '.' : r <= cy ? 'a' : r <= cy + shallow ? 'w' : 'm'; }
  tropical.forest(0.66, 11, 8, 0.6);
  for (let c = 1; c < 219; c++) for (let r = tcoast(c) - 6; r <= tcoast(c) - 3; r++) if (tropical.grid[r][c] === 'a' && hash(c, r, 21) < 0.03) tropical.grid[r][c] = '#';
  const piers = [30, 70, 110, 150, 190]; piers.forEach(x => { for (let r = tcoast(x) - 1; r <= tcoast(x) + 17; r++) tropical.grid[r][x] = 'd'; });
  tropical.border();
  tropical.placeWaypoints('tropical', ['ビーチ', 'ヤシ並木のビーチ', '東のビーチ', '西のビーチ', 'リゾートの浜', 'サンセットビーチ'], [60, 70]);
  piers.forEach((x, i) => tropical.addWaypoint('tropical_pier' + (i + 1), '桟橋の先 ' + (i + 1), x, tcoast(x) + 17));

  // ---- 北の湖エリア（冷たく大きな湖。サケ・マス類）----
  const biglake = addTools(makeArea('biglake', '北の湖', 220, 160, { zones: { k: 'biglake' }, boatWater: 'k',
    theme: { grass: ['#8fc98a', '#87c282'], a: '#e8dcc0', k: '#4fb0d0', d: '#c9a06a', tree: 'pine' } }));
  for (let r = 1; r < 159; r++) for (let c = 1; c < 219; c++) { const dx = (c - 110) / 72, dy = (r - 80) / 50, d = Math.sqrt(dx * dx + dy * dy) + (fbm(c / 14, r / 14, 31) - 0.5) * 0.55; if (d < 1) biglake.grid[r][c] = 'k'; else if (d < 1.06) biglake.grid[r][c] = 'a'; }
  biglake.forest(0.62, 31, 8, 0.55); biglake.border();
  const dock = (A, sx, sy, dx, dy, len) => { let x = sx, y = sy; for (let i = 0; i < 200 && A.tileAt(x, y) !== 'k'; i++) { x += dx; y += dy; } for (let i = 0; i < len && A.tileAt(x, y) === 'k'; i++) { A.grid[y][x] = 'd'; x += dx; y += dy; } return { c: x - dx, r: y - dy }; };   // 桟橋の先のタイル
  const docks = [[80, 2, 0, 1], [140, 2, 0, 1], [100, 157, 0, -1], [2, 65, 1, 0], [217, 95, 0 - 1, 0], [2, 100, 1, 0]].map(([x, y, dx, dy]) => dock(biglake, x, y, dx, dy, 12));
  // 南の桟橋の先の横にカヤック（買った人だけ乗れる）、桟橋の上に売主（3Dのモデルは見た目担当が作り直す）
  const kd = docks[2]; biglake.boatSpots.push({ id: 'biglake_kayak', kayak: true, c: kd.c + 1, r: kd.r });
  biglake.kayakSale = { seller: { x: (kd.c + 0.5) * T, y: (kd.r + 3.5) * T } };
  biglake.extraSpots = [{ act: 'kayakseller', label: 'カヤックの売主に話しかける', x: (kd.c + 0.5) * T, y: (kd.r + 2.5) * T }];
  biglake.placeWaypoints('biglake', ['北の湖の入口', '松林の湖畔', '桟橋のある岸', '東の入り江', '南の砂浜', '朝もやの岸', '西の船着き場', '北東の岬'], [30, 80]);

  // ---- 磯エリア（岩場の荒磯）----
  const rocks = addTools(makeArea('rocks', '磯', 220, 150, { zones: { x: 'rocks' },
    theme: { grass: ['#8fb98a', '#87b282'], q: '#9a9da8', x: '#3d8fae', tree: 'pine' } }));
  const rc = y => 85 + 18 * Math.sin(y / 17) + 9 * Math.sin(y / 6) + 6 * Math.sin(y / 2.7);
  for (let r = 1; r < 149; r++) { const edge = rc(r), band = 4 + Math.round(4 * fbm(r / 6, 3, 41));
    for (let c = 1; c < 219; c++) rocks.grid[r][c] = c > edge ? 'x' : c > edge - band ? 'q' : '.'; }
  for (let r = 2; r < 148; r++) for (let c = 2; c < 218; c++) if (rocks.grid[r][c] === 'x' && c < rc(r) + 7 && fbm(c / 4, r / 4, 43) > 0.62) rocks.grid[r][c] = 'q';   // 沖の岩礁
  rocks.forest(0.64, 45, 8, 0.55); rocks.border();
  rocks.placeWaypoints('rocks', ['磯の入口', '北の荒磯', '南の荒磯', '岩礁の先', '釣り人の岩場', '灯台下の磯', '荒波の磯'], [88, 70]);

  // ---- 港エリア（堤防と埠頭。初心者向け）----
  const harbor = addTools(makeArea('harbor', '港', 200, 140, { zones: { y: 'harbor' },
    theme: { grass: ['#a8c98a', '#a0c282'], y: '#5fb0c8', c: '#cfd2d6', tree: 'round' } }));
  harbor.rect(90, 1, 198, 138, 'y'); harbor.rect(84, 1, 89, 138, 'c'); harbor.rect(150, 8, 152, 132, 'c');   // 港の海・岸壁・防波堤
  [20, 45, 70, 95, 120].forEach(r => harbor.rect(90, r, 130, r + 2, 'c'));   // 埠頭
  [[30, 16], [60, 12], [14, 90], [50, 120], [30, 60], [66, 100]].forEach(([c, r]) => harbor.rect(c, r, c + 7, r + 4, 'c'));   // 倉庫の敷地
  harbor.forest(0.7, 51, 8, 0.5); harbor.border();
  harbor.placeWaypoints('harbor', ['港の入口', '第一埠頭', '岸壁の南', '防波堤の根元', '漁協のそば', '灯台の見える岸'], [86, 60]);
  [20, 45, 70, 95, 120].forEach((r, i) => harbor.addWaypoint('harbor_pier' + (i + 1), '第' + (i + 1) + '埠頭の先', 130, r + 1));
  harbor.waypoints = harbor.waypoints.filter(w => w.id.startsWith('harbor_pier') || !harbor.waypoints.some(q => q.id.startsWith('harbor_pier') && Math.hypot(q.c - w.c, q.r - w.r) < 4));   // 埠頭の先と重なる自動配置の印は、埠頭の方だけ残す

  // 防波堤（堤防）の南の端: 自家用の船と、売主が1人。話しかけると買える（はじめからいる。3Dのモデルは見た目担当）
  harbor.boatSale = { seller: { x: 150.6 * T, y: 131.6 * T, yaw: Math.PI / 2 }, boat: { x: 154.2 * T, y: 131.2 * T, yaw: Math.PI / 2 } };
  harbor.extraSpots = [{ act: 'boatseller', label: '船の売主に話しかける', x: 151.6 * T, y: 130.6 * T }];

  // ---- 建物のまわりの物の当たり判定（m）。位置は tools/blender_hotels.py・blender_shop.py と合わせる ----
  // [建物の中心からの左右, 正面の壁から前への距離, 半分の幅, 半分の奥行き]
  const SHOP_SOLIDS = [[-4.9, 1.2, 0.55, 0.3], [-5.8, 1.2, 0.55, 0.3], [5.75, 1.2, 0.45, 0.3],   // のぼり
    [-3.35, 0.5, 0.6, 0.4], [-3.3, 1.35, 0.65, 0.4],   // エサの自販機・活きエサの水槽
    [3.55, 0.65, 0.8, 0.2], [4.55, 0.2, 0.5, 0.15], [3.54, 1.35, 0.45, 0.25], [5, -0.75, 0.45, 0.7]];   // ロッドスタンド・タモ網・バケツ・クーラー
  const flagAt = (x, front = 0) => [x, front, 0.1, 0.1], pair = (x, front, hw, hd) => [[-x, front, hw, hd], [x, front, hw, hd]];
  const HOTEL_SOLIDS = {
    sand: [...pair(5.9, 0.3, 0.6, 0.6), flagAt(8)],
    stream: [flagAt(8)],
    biglake: [...pair(2.55, 0.85, 0.2, 0.2), [7.7, -5.5, 0.75, 0.5], flagAt(-8.8)],
    amazon: [...pair(7.9, 0, 0.2, 0.2), flagAt(-9.8, 1)],
    tropical: [...pair(2.7, 0.65, 0.15, 0.15), ...pair(7.3, 0.65, 0.15, 0.15), ...pair(3.6, 0.6, 0.15, 0.15), [-6.2, 0.6, 0.7, 0.15], flagAt(9, 1.5)],
    rocks: [flagAt(8)],
    harbor: [...pair(6.4, 0.55, 0.35, 0.35), ...pair(2.9, 0.55, 0.35, 0.35), flagAt(-8.8)],
  };
  const addSolids = (A, h, list) => list.forEach(([x, front, hw, hd]) => { const cx = h.c + h.w / 2 + x, cy = h.r + h.h + front; A.solids.push([(cx - hw) * T, (cy - hd) * T, (cx + hw) * T, (cy + hd) * T]); });

  // ---- 各エリアにホテル（カウンター・掲示板つき）。入口のワープポイントの近くの空き地に建てる ----
  [stream, biglake, amazon, sand, rocks, harbor, tropical].forEach(A => {
    const g = A.spawn, gc = Math.floor(g.x / T), gr = Math.floor(g.y / T), landOk = ch => '.aqc#'.includes(ch);
    // 実物大: ホテル 14×9m（3階建て）、その右に釣具屋 9×7m。正面（南）に広場、ホテルの左に駐輪場、右手前に掲示板
    const BULLETIN_DX = 11;   // 掲示板はホテルのドアの右手前（駐輪場・自販機は左）
    const X0 = -4, X1 = 29, Y0 = -2, Y1 = 13;   // 建物と広場で使う範囲（c, r からの相対）
    let best = null, bd = 1e9;
    for (let r = gr - 30; r <= gr + 30; r++) for (let c = gc - 30; c <= gc + 30; c++) {
      let ok = true;
      for (let dy = Y0; dy <= Y1 && ok; dy++) for (let dx = X0; dx <= X1 && ok; dx++) if (!landOk(A.tileAt(c + dx, r + dy))) ok = false;
      if (ok && A.waypoints.some(w => w.c >= c + X0 && w.c <= c + X1 && w.r >= r + Y0 && w.r <= r + 10)) ok = false;   // ワープポイントの上には建てない
      const d = Math.hypot(c + 7 - gc, r + 11 - gr); if (ok && d >= 4 && d < bd) { bd = d; best = [c, r]; }
    }
    if (!best) throw new Error('no hotel spot ' + A.id);
    const [c, r] = best;
    for (let dy = Y0; dy <= Y1; dy++) for (let dx = X0; dx <= X1; dx++) { const ch = A.tileAt(c + dx, r + dy); if (ch === '#') A.grid[r + dy][c + dx] = '.'; }
    // どちらも正面のドアから中に入れる
    A.rect(c, r, c + 13, r + 8, 'h'); A.set(c + BULLETIN_DX, r + 10, 'b'); A.rect(c + 17, r + 2, c + 25, r + 8, 'g');   // g=釣具屋
    A.hotel = { c, r, w: 14, h: 9 }; A.bulletin = { c: c + BULLETIN_DX, r: r + 10 };
    A.shop = { c: c + 17, r: r + 2, w: 9, h: 7 };
    A.hotelDoor = { x: (c + 7) * T, y: (r + 9.8) * T }; A.shopDoor = { x: (c + 21.5) * T, y: (r + 9.8) * T };
    addSolids(A, A.hotel, HOTEL_SOLIDS[A.id]); addSolids(A, A.shop, SHOP_SOLIDS);
    A.home = A.hotelDoor;   // 外に出たとき・大型ボートから戻ったときの場所
    // ホテル前の駐輪場（はじめからある。バイクを買っていなくても）。ドアの左手前、4m×3m に3台分
    // バイクはまん中の区画に、前輪をホテル側に向けて止まっている。駐輪場の中で降りると近い区画にきちんと止まる
    A.parking = { c: c + 1, r: r + 10, w: 4, h: 3, slots: [1, 2, 3].map(i => ({ x: (c + 1 + i * 4 / 3 - 2 / 3) * T, y: (r + 11.35) * T, yaw: Math.PI })) };
    A.bike = A.parking.slots[1];
    // 駐輪場の左にバイクの自販機（ここでバイクを買う）。正面（南）に立つと「じはんき」ボタン
    A.set(c, r + 10, 'v'); A.vending = { c, r: r + 10 };
    A.spots = [{ act: 'door', to: 'hotel_in', label: 'ホテルに入る', x: A.hotelDoor.x, y: A.hotelDoor.y }, { act: 'door', to: 'shop_in', label: '釣具屋に入る', x: A.shopDoor.x, y: A.shopDoor.y },
      { act: 'vending', label: 'じはんき（バイク）', x: (c + 0.5) * T, y: (r + 11.3) * T }].concat(A.extraSpots || []);
  });
  // ---- 木を間引く（外周の木が消えても、地図の外は tileAt が '#' を返すので出られない）。建物や桟橋を置いたあとなので、ほかの配置は変わらない ----
  const TREE_THIN = 0.875, JUNGLE_THIN = 0.925, EDGE_THIN = 0.5;   // 密林は木が大きいので多めに
  [stream, biglake, amazon, sand, rocks, harbor, tropical].forEach(A => { for (let r = 0; r < A.H; r++) for (let c = 0; c < A.W; c++) { const edge = !r || !c || r === A.H - 1 || c === A.W - 1; if (A.grid[r][c] === '#' && hash(c, r, 97) < (edge ? EDGE_THIN : A === amazon ? JUNGLE_THIN : TREE_THIN)) A.grid[r][c] = '.'; } });

  // ---- 建物の中（どのエリアのホテル・釣具屋も同じ間取り。出口から元のエリアへ戻る）----
  // F=床 W=壁 X=家具など（通れない）。props は3D描画用の家具、spots は話しかけ・出入りできる場所
  function makeRoom(id, name, W, H, opts) {
    const A = makeArea(id, name, W, H, opts); A.interior = true; A.props = []; A.spots = [];
    A.rect(0, 0, W - 1, H - 1, 'W'); A.rect(1, 1, W - 2, H - 2, 'F');
    A.prop = (type, c, r, w = 1, h = 1, o = {}) => { A.props.push(Object.assign({ type, c, r, w, h }, o)); if (!o.walk) A.rect(c, r, c + w - 1, r + h - 1, 'X'); };
    A.spot = (act, label, c, r, o = {}) => { const s = Object.assign({ act, label, x: c * T, y: r * T }, o); A.spots.push(s); return s; };
    return A;
  }
  // ホテルのロビー（ポケモンセンター風: 正面にカウンター、左に階段、右に掲示板とソファ）
  const lobby = makeRoom('hotel_in', 'ホテル ロビー', 15, 11, { theme: { floor: '#e8cfa6', wall: '#fbe6c8', accent: '#e8727a' } });
  lobby.prop('counter', 4, 2, 7, 1); lobby.prop('clerk', 7, 1, 1, 1, { walk: true, color: 0xe8727a, name: 'フロント' });
  lobby.prop('stairs', 1, 1, 2, 3); lobby.prop('board', 12, 1, 2, 1); lobby.prop('sofa', 11, 6, 3, 1); lobby.prop('table', 12, 5, 1, 1);
  lobby.prop('plant', 1, 8); lobby.prop('plant', 13, 8); lobby.prop('plant', 3, 1);
  lobby.prop('window', 5, 0, 2, 1, { walk: true }); lobby.prop('window', 9, 0, 2, 1, { walk: true });
  // 出口のドアと、ドア→フロント・ドア→階段（自分の部屋）のカーペット（walk: true は上を歩ける）
  lobby.prop('door', 6.7, 10, 1.6, 1, { walk: true, label: 'でぐち' });
  lobby.prop('carpet', 5, 3, 5, 7, { walk: true, color: 0x8e1b2a }); lobby.prop('carpet', 1, 4, 4, 3, { walk: true, color: 0x8e1b2a });   // 隣り合う長方形は1枚のカーペットとしてつながって描かれる
  lobby.prop('sign', 1, 3.6, 2, 1, { walk: true, text: '2F 自分の部屋', color: '#4aa3df' });
  lobby.spawn = { x: 7.5 * T, y: 8.6 * T };
  lobby.counter = { x: 7.5 * T, y: 3.8 * T }; lobby.bulletin = { c: 12, r: 1 };
  lobby.spot('exit', '外に出る', 7.5, 9.5); lobby.spot('door', '自分の部屋へ（2階）', 2, 4.6, { to: 'room', tx: 5 * T, ty: 5.6 * T });
  // 自分の部屋（ベッドで休む・クローゼットで着がえ）
  const room = makeRoom('room', '自分の部屋', 10, 8, { theme: { floor: '#d9b48a', wall: '#dff0ff', accent: '#4aa3df' } });
  room.prop('bed', 1, 1, 2, 3); room.prop('closet', 7, 1, 2, 1, { label: 'クローゼット' }); room.prop('desk', 4, 1, 2, 1); room.prop('chair', 4, 2, 1, 1, { walk: true });
  room.prop('plant', 8, 6);
  // ドア（ロビーへ）と、ドア→ベッド・クローゼットのカーペット
  room.prop('door', 4.2, 7, 1.6, 1, { walk: true, label: 'ロビーへ' });
  room.prop('carpet', 3, 2, 5, 5, { walk: true, color: 0x1f3a6b }); room.prop('window', 4, 0, 2, 1, { walk: true }); room.prop('lamp', 3, 1);
  room.spawn = { x: 5 * T, y: 5.6 * T };
  room.spot('bed', 'ベッドで休む（朝まで）', 3.6, 2.6); room.spot('closet', 'クローゼット（着がえ）', 8, 2.6); room.spot('door', 'ロビーへ（1階）', 5, 6.6, { to: 'hotel_in', tx: 2.2 * T, ty: 5 * T });
  // 釣具屋の中（実際の釣具店風: 竿のラック、ルアーの壁、餌の冷蔵庫、ウェアのコーナー、レジ）
  const shopIn = makeRoom('shop_in', '釣具屋', 15, 11, { theme: { floor: '#c8935a', wall: '#f4f1e8', accent: '#4aa3df' } });
  shopIn.prop('rodrack', 1, 1, 5, 1); shopIn.prop('lurewall', 6, 1, 4, 1); shopIn.prop('fridge', 1, 4, 1, 3);
  shopIn.prop('counter', 11, 3, 3, 1); shopIn.prop('register', 12, 3, 1, 1, { walk: true }); shopIn.prop('clerk', 12, 2, 1, 1, { walk: true, color: 0x4aa3df, name: '店長' });
  shopIn.prop('table', 5, 5, 2, 1); shopIn.prop('table', 8, 5, 2, 1); shopIn.prop('mannequin', 12, 7, 1, 1, { color: 0xff8a5c }); shopIn.prop('mannequin', 13, 7, 1, 1, { color: 0x5cc97a });
  shopIn.prop('clothrack', 11, 9, 3, 1); shopIn.prop('window', 4, 0, 1, 1, { walk: true }); shopIn.prop('window', 11, 0, 2, 1, { walk: true });
  // 出口のドアと、ドア→レジのカーペット
  shopIn.prop('door', 6.7, 10, 1.6, 1, { walk: true, label: 'でぐち' });
  
  shopIn.spawn = { x: 7.5 * T, y: 8.6 * T };
  shopIn.shopCounter = { x: 12.5 * T, y: 4.9 * T };
  shopIn.spot('exit', '外に出る', 7.5, 9.5);
  const interiors = { hotel_in: lobby, room, shop_in: shopIn };

  const areas = { stream, biglake, amazon, sand, rocks, harbor, tropical, hotel_in: lobby, room, shop_in: shopIn };
  const order = ['stream', 'biglake', 'amazon', 'sand', 'rocks', 'harbor', 'tropical'];
  const allWaypoints = order.flatMap(id => areas[id].waypoints);
  // 最初から使えるワープポイント（各エリアの入口）
  const START_WAYPOINTS = ['stream_gate', 'biglake_gate', 'amazon_gate', 'sand_gate', 'rocks_gate', 'harbor_gate', 'tropical_gate'];

  root.GameWorld = { interiors, T, WATER, areas, order, allWaypoints, START_WAYPOINTS };
  if (typeof module !== 'undefined') module.exports = root.GameWorld;
})(typeof window !== 'undefined' ? window : globalThis);
