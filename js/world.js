// フィールド（タイルマップ）と移動判定。DOM非依存。
// タイル: '.'草地 '#'木/壁 'r'川 'p'池 's'海 'o'沖 'd'桟橋
(function (root) {
  const T = 32, W = 48, H = 28;
  const grid = Array.from({ length: H }, () => Array(W).fill('.'));
  const set = (c, r, ch) => { if (r >= 0 && r < H && c >= 0 && c < W) grid[r][c] = ch; };
  const rect = (c0, r0, c1, r1, ch) => { for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) set(c, r, ch); };

  rect(1, 1, 46, 3, 'r');                                   // 川（北）
  for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) { // 池（西）
    const dx = (c - 10) / 5.5, dy = (r - 13) / 3.8;
    if (dx * dx + dy * dy <= 1) set(c, r, 'p');
  }
  rect(26, 5, 28, 26, 'a'); rect(29, 5, 46, 5, 'a');         // 砂浜
  rect(29, 6, 46, 26, 's'); rect(38, 6, 46, 26, 'o');       // 海（東）と沖（沖は大型ボートでのみ）
  for (let i = 0; i < W; i++) { set(i, 0, '#'); set(i, H - 1, '#'); }
  for (let i = 0; i < H; i++) { set(0, i, '#'); set(W - 1, i, '#'); }
  [[3, 6], [6, 7], [15, 6], [20, 10], [22, 18], [4, 20], [12, 22], [18, 24], [8, 18],
   [25, 8], [25, 22], [14, 9], [2, 12], [19, 15], [27, 11]].forEach(([c, r]) => { if (grid[r][c] === '.') set(c, r, '#'); });
  set(21, 7, 'b');                                          // 掲示板
  rect(22, 5, 24, 6, 'h');                                  // ホテル（拠点）

  const ZONE = { r: 'stream', p: 'lake', s: 'harbor', o: 'offshore' };
  const WATER = 'rpso';
  const tileAt = (c, r) => (r >= 0 && r < H && c >= 0 && c < W) ? grid[r][c] : '#';
  const tileAtPx = (x, y) => tileAt(Math.floor(x / T), Math.floor(y / T));
  const zoneAtPx = (x, y) => ZONE[tileAtPx(x, y)] || null;
  const isWaterPx = (x, y) => WATER.includes(tileAtPx(x, y));

  // mode: 'foot'（草地・桟橋）/ 'boat'（水面）。判定は体の四隅。
  function canStand(x, y, mode, half = 8) {
    const ok = mode === 'boat' ? 'rp' : '.a'; // 小型ボートは川と池だけ
    return [[-half, -half], [half, -half], [-half, half], [half, half]]
      .every(([dx, dy]) => ok.includes(tileAtPx(x + dx, y + dy)));
  }

  // ワープポイント（近づくと解放）。home はホテルの入口。
  const WAYPOINTS = [
    { id: 'home',    name: 'ホテル前',   c: 23, r: 7 },
    { id: 'river',   name: '川のほとり', c: 8,  r: 4 },
    { id: 'pond',    name: '池のほとり', c: 4,  r: 13 },
    { id: 'beach',   name: '砂浜',       c: 27, r: 14 },
  ];
  WAYPOINTS.forEach(w => { w.x = (w.c + 0.5) * T; w.y = (w.r + 0.5) * T; });
  const BIG_BOAT = { x: 42.5 * T, y: 16.5 * T }; // 大型ボートの定位置（沖）
  const BULLETIN = { c: 21, r: 7 };                  // ホテルの掲示板
  const spawn = { x: WAYPOINTS[0].x, y: WAYPOINTS[0].y };
  const createBoats = () => [
    { id: 'river', x: 8.5 * T, y: 2.5 * T },
    { id: 'pond', x: 10.5 * T, y: 13.5 * T },
  ];

  // ボートの近くの陸を探す（向いている方向を優先）
  function findLanding(x, y, face) {
    const base = Math.atan2(face.y, face.x);
    for (const rad of [30, 42, 54]) for (let k = 0; k < 16; k++) {
      const ang = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8;
      const px = x + Math.cos(ang) * rad, py = y + Math.sin(ang) * rad;
      if (canStand(px, py, 'foot')) return { x: px, y: py };
    }
    return null;
  }

  // キャスト地点: 向いている方向で、最大距離から手前に向かって最初の水面を探す
  function findCastTarget(x, y, face, maxTiles, bigBoat = false) {
    for (let d = maxTiles; d >= 2; d -= 0.5) {
      const px = x + face.x * d * T, py = y + face.y * d * T;
      if (!isWaterPx(px, py)) continue;
      const z = zoneAtPx(px, py);
      if (bigBoat) return { x: px, y: py, dist: d, zone: 'offshore' }; // 大型ボートの上ならどこでも沖
      if (z === 'offshore') continue;                                  // 陸・小型ボートからは沖に届かない
      return { x: px, y: py, dist: d, zone: z };
    }
    return null;
  }

  root.GameWorld = { T, W, H, grid, tileAt, tileAtPx, zoneAtPx, isWaterPx, canStand, spawn,
    createBoats, findLanding, findCastTarget, WAYPOINTS, BIG_BOAT, BULLETIN };
  if (typeof module !== 'undefined') module.exports = root.GameWorld;
})(typeof window !== 'undefined' ? window : globalThis);
