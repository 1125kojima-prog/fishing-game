// プレイヤーの状態（DOM非依存。node でもテスト可能）
// 乗り物（mount）: foot / bike / boat / big（大型ボート。向きだけ変えられる）
// 行動（activity）: free（自由に動ける）/ fishing（キャスト〜ファイト）/ showoff（釣った魚を掲げている）
// 歩きモーション用の game.moving は、毎フレーム step() か halt() でだけ更新する。
// （以前は move() の中だけで更新していたため、釣り中や強制帰宅のあとに true のまま残っていた）
(function (root) {
  const FOOT_SPEED = 125, BOAT_SPEED = 95, BIKE_SPEED = 2.3;

  const mount = g => g.big ? 'big' : g.boat ? 'boat' : g.riding ? 'bike' : 'foot';
  const activity = g => g.showoff ? 'showoff' : g.fs && g.fs.phase !== 'idle' ? 'fishing' : 'free';
  const canMove = g => activity(g) === 'free' && mount(g) !== 'big';

  // dir: 進みたい向き（ワールド座標・長さ1）。入力がなければ null。power: スティックの倒し具合（0〜1）
  function step(g, dir, power, dt) {
    g.moving = false;
    if (!dir || activity(g) !== 'free') return false;
    g.face = { x: dir.x, y: dir.y };
    const m = mount(g); if (m === 'big') return false;
    const sp = (m === 'boat' ? BOAT_SPEED : FOOT_SPEED) * (m === 'bike' ? BIKE_SPEED : 1) * Math.min(1, power) * dt, mode = m === 'boat' ? 'boat' : 'foot';
    if (g.area.canStand(g.x + dir.x * sp, g.y, mode)) g.x += dir.x * sp;
    if (g.area.canStand(g.x, g.y + dir.y * sp, mode)) g.y += dir.y * sp;
    if (g.boat) { g.boat.x = g.x; g.boat.y = g.y; }
    g.moving = true;
    return true;
  }
  const halt = g => { g.moving = false; };

  root.GamePlayer = { mount, activity, canMove, step, halt, FOOT_SPEED, BOAT_SPEED, BIKE_SPEED };
  if (typeof module !== 'undefined') module.exports = root.GamePlayer;
})(typeof window !== 'undefined' ? window : globalThis);
