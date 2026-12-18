// HUD: メッセージ・バナー・上部の表示・ボタンの出し分け・テンションゲージ・見せびらかし・大会の結果
(function (root) {
  root.GameUI.hud = app => {
    const D = root.GameData, C = root.GameCore, Wd = root.GameWorld, Tn = root.GameTournament, T = Wd.T;
    const { $, RARITY_JA, STARS, Sfx } = root.GameUI.common;
    const game = app.game;

    // ---------- メッセージ ----------
    let msgTimer = 0;
    function say(t, sec = 3) { $('message').textContent = t; msgTimer = sec; }
    function banner(t, ms) { const b = $('banner'); b.textContent = t; b.hidden = false; setTimeout(() => { b.hidden = true; }, ms); }
    const tickMsg = dt => { msgTimer -= dt; };
    // 画面を覆うウィンドウが開いている間はゲームを止める
    const paused = () => ['bag-overlay', 'menu', 'map-overlay', 'banner', 'sell-overlay', 'bulletin-overlay', 'results-overlay', 'vend-overlay', 'day-overlay'].some(id => !$(id).hidden);

    function renderHud() {
      const state = app.state;
      $('area').textContent = game.area.name;
      $('datetime').textContent = `Day ${state.day} ${C.clockText(state)}（${C.byId(D.TIMES, state.time).name}）`;
      $('env').textContent = C.byId(D.WEATHERS, state.weather).name;
      $('coins').textContent = state.coins + ' コイン'; $('btn-view').textContent = state.fpv ? '一人称' : '三人称';   // クーラー・図鑑・バッグはメニューの中
      const ev = state.event, el = $('event-hud');
      if (!ev) { el.hidden = true; return; }
      const rows = Tn.ranking(ev), me = rows.find(r => r.isPlayer), unit = ev.kind === 'count' ? '匹' : '点';
      const remain = Math.max(0, (ev.end - state.clock) * C.DAY_SECONDS / 24), mm = Math.floor(remain / 60), ss = String(Math.floor(remain % 60)).padStart(2, '0');
      el.hidden = false;
      el.textContent = `🏆 ${Wd.areas[ev.area].name} ${Tn.KIND_NAME[ev.kind]}  残り ${mm}:${ss}  あなた ${me.rank}位（${me.score}${unit}） / 1位 ${rows[0].name} ${rows[0].score}${unit}` + (game.area.id !== ev.area ? '  ※会場外（記録されません）' : '');
    }

    // 逆U字ゲージ。左端=たるみすぎ(青)、右端=巻きすぎ(赤)、頂点付近=ちょうどいい(緑)
    function drawArch(T0) {
      const cv = $('arch'), g = cv.getContext('2d'), cx = 170, cy = 175, rad = 130, a = p => Math.PI + p * Math.PI;
      g.clearRect(0, 0, cv.width, cv.height); g.lineCap = 'round';
      const arc = (p0, p1, col, w) => { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.arc(cx, cy, rad, a(p0), a(p1)); g.stroke(); };
      arc(0, 1, 'rgba(0,0,0,.35)', 34); arc(0, 1, 'rgba(255,255,255,.55)', 26);
      arc(0.38, 0.62, '#7ddc7a', 26);
      const blue = Math.max(0, (0.5 - T0) / 0.5), red = Math.max(0, (T0 - 0.5) / 0.5);
      if (blue > 0.02) arc(0, blue * 0.5, '#3b7bff', 26);
      if (red > 0.02) arc(1 - red * 0.5, 1, '#ff3b3b', 26);
      const nx = cx + Math.cos(a(T0)) * rad, ny = cy + Math.sin(a(T0)) * rad;
      g.fillStyle = '#fff'; g.strokeStyle = '#333'; g.lineWidth = 3; g.beginPath(); g.arc(nx, ny, 9, 0, 7); g.fill(); g.stroke();
      g.font = 'bold 15px ' + GameFont.family; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)';
      [['たるむ', 30, '#9cc3ff'], ['巻きすぎ', 310, '#ff9c9c']].forEach(([t, x, c]) => { g.strokeText(t, x, 195); g.fillStyle = c; g.fillText(t, x, 195); });
    }

    // 画面の状態（ボタンの文言など）。毎フレーム
    function updateUi() {
      const state = app.state, fs = game.fs, fishing = fs.phase !== 'idle';
      $('btn-action').classList.toggle('reeling', fishing);
      // 「なげる」ボタンは、水辺（竿の届く範囲に水がある場所）にいるときだけ表示。釣り中はリールのボタンとして常に表示
      let water = game.big || !!game.boat;
      if (!water && !game.riding) { const rg = 3 + C.rodOf(state).power; for (let k = 0; k < 16 && !water; k++) { const a = k * Math.PI / 8; if (game.area.findCastTarget(game.x, game.y, { x: Math.cos(a), y: Math.sin(a) }, rg)) water = true; } }
      $('btn-action').hidden = !fishing && !water; game.farWater = !fishing && !water;
      const nib = fs.phase === 'retrieve' && !!fs.nibble; $('btn-strike').hidden = $('btn-stop').hidden = fs.phase !== 'retrieve';   // 食う間だけ光らせない（アタリは見て・感じて判断する）
      $('pad-label').textContent = fishing ? 'まわす' : 'なげる';
      const b = app.nearestBoat(); $('btn-board').hidden = fishing || game.riding || !(game.boat || b || game.big);
      $('btn-bike').hidden = fishing || !state.ownedBike || !(game.riding || app.nearBike()); $('btn-bike').textContent = game.riding ? 'バイクをおりる' : 'バイクにのる';
      $('btn-board').textContent = game.big ? 'もどる（港へ）' : game.boat ? 'おりる' : 'のる';
      const home = game.area.counter; $('btn-counter').hidden = fishing || !home || Math.hypot(home.x - game.x, home.y - game.y) > T * 1.8;
      const bd = game.area.bulletin; $('btn-bulletin').hidden = fishing || !bd || Math.hypot((bd.c + 0.5) * T - game.x, (bd.r + 0.5) * T - game.y) > T * 2.6;
      const sp = game.area.shopCounter; $('btn-shop').hidden = fishing || !sp || Math.hypot(sp.x - game.x, sp.y - game.y) > T * 1.8;
      const spot = app.nearSpot(); $('btn-interact').hidden = fishing || !spot || !$('banner').hidden; if (spot) $('btn-interact').textContent = spot.label;
      const bt = C.byId(D.BAITS, state.bait); $('bait-bar').hidden = fishing;
      $('btn-kind').textContent = (bt.kind === 'lure' ? 'ルアー：' : '餌：') + bt.name + (C.finiteBait(bt) ? ` ×${C.baitLeft(state, bt.id)}` : ''); $('btn-kind').classList.toggle('lure', bt.kind === 'lure');
      { const many = D.BAITS.filter(b => b.kind === bt.kind && C.baitUsable(state, b.id)).length > 1; $('btn-next').hidden = !many; $('btn-next').textContent = (bt.kind === 'lure' ? 'ルアー' : '餌') + 'つぎ ▶'; }   // 同じ種類で1つしか持っていないときは隠す
      $('btn-bulletin').textContent = state.ad ? '掲示板（新着！）' : '掲示板';
      $('meters').hidden = fs.phase !== 'fight'; $('arch').hidden = fs.phase !== 'fight';
      if (fs.phase === 'fight') { drawArch(fs.tension); $('bar-dist').style.width = Math.max(0, 100 - (fs.fishDist / fs.maxDist) * 100) + '%'; }
      if (fishing) { if (fs.msg || msgTimer <= 0) say(fs.msg + (C.isNight(state) ? '　🌙 夜：終わったらホテルへ' : ''), 1); }   // 釣りの文が空のあいだは、時合いなどのニュースを消さない
      else if (msgTimer <= 0) $('message').textContent = '';
      game.aim = null;
      if (!fishing) { const tg = game.area.findCastTarget(game.x, game.y, app.aimDir(), 3 + C.rodOf(state).power, game.big); if (tg) game.aim = tg; }
    }

    // ---------- 見せびらかし（釣った魚を頭の上に掲げて、名前とサイズをどーんと出す）----------
    function startShowoff(fish, size, rec) {
      game.showoff = { fish, size, t: 0 }; Sfx.catch(fish.rarity); Sfx.splash(true);
      const el = $('showoff'), q = s => el.querySelector(s);
      el.className = 'so-' + fish.rarity; el.hidden = false; void el.offsetWidth; el.classList.add('on');
      q('.so-badge').textContent = rec.isNew ? 'NEW!  図鑑に登録' : rec.isRecord ? '自己ベスト更新！' : STARS[fish.rarity] || '★';
      q('.so-name').textContent = fish.name + ' を釣り上げた！';
      q('.so-size').innerHTML = `<b>${size}</b><small>cm</small>`;
      q('.so-line').textContent = `${RARITY_JA[fish.rarity]}　売値 ${rec.coins} コイン → クーラーへ`;
      document.body.classList.add('showing');
    }
    function endShowoff() { if (!game.showoff) return; game.showoff = null; $('showoff').hidden = true; $('showoff').classList.remove('on'); document.body.classList.remove('showing'); Sfx.click();
      const notes = game.notes && game.notes.splice(0); if (notes && notes.length) { Sfx.coin(); banner(notes.join('\n\n'), 4000); } }
    $('showoff').addEventListener('pointerdown', () => { if (game.showoff && game.showoff.t > 0.9) endShowoff(); });

    // ---------- 大会の結果発表 ----------
    function showResults(ev, rows, me, prize) {
      const unit = ev.kind === 'count' ? '匹' : '点', body = $('results-body'); body.innerHTML = '';
      rows.forEach(r => { const d = document.createElement('div'); d.className = 'card' + (r.isPlayer ? ' me' : ''); d.textContent = `${r.rank}位  ${r.name}  ${r.score}${unit}（${r.count}匹）`; body.appendChild(d); });
      $('results-title').textContent = `🏆 ${Wd.areas[ev.area].name} ${Tn.KIND_NAME[ev.kind]} 結果発表`;
      $('results-prize').textContent = `あなたは ${me.rank}位！ 賞金 +${prize} コイン`;
      $('results-overlay').hidden = false;
    }
    $('btn-results-close').onclick = () => { $('results-overlay').hidden = true; };

    return { say, banner, tickMsg, paused, renderHud, updateUi, startShowoff, endShowoff, showResults };
  };
})(window);
