// ゲームの進行とループ。ロジックは GameCore / GameWorld / GameFishing / GameTournament / GamePlayer / GameFlow、
// 画面（UI）は js/ui/*.js（GameUI.hud / input / sale / bulletin / map / menu）。
// app: main と各 UI モジュールが共有するオブジェクト（game・state・save と各モジュールの関数）
// 明朝体の読み込みを待ってから始める（3Dの看板などをキャンバスに明朝体で描くため）
GameFont.ready(function () {
  'use strict';
  const C = GameCore, Wd = GameWorld, F = GameFishing, R = GameRender, Tn = GameTournament, Pl = GamePlayer, Fl = GameFlow, Q = GameQuest, Sh = GameShoal, R3 = window.GameRender3D;
  const { $, Sfx } = GameUI.common;
  const T = Wd.T, KEY = 'fishing-collection-v3';
  let use3d = false; // 3D描画が使えるか（使えなければ2D描画に切り替わる）

  // ---------- セーブ ----------
  let loadFailed = false, state = load();
  const flow = Fl.create();
  function load() {
    try { const raw = JSON.parse(localStorage.getItem(KEY)) || {}, s = Object.assign(C.newState(), raw), D0 = GameData; if (!s.ownedBaits.includes('spoon')) s.ownedBaits.push('spoon'); if (!s.lastBait) s.lastBait = { bait: 'mimizu', lure: 'spoon' };
      ['nohat', 'cap', 'vest', 'jeans', 'boots'].forEach(id => { if (!s.ownedClothes.includes(id)) s.ownedClothes.push(id); });
      if (!s.ownedReels || !s.ownedReels.length) s.ownedReels = ['basic']; if (!s.reel) s.reel = 'basic'; if (raw.worldRank == null) s.worldRank = Math.max(1, Math.ceil(C.anglerRank(Object.assign({}, s, { worldRank: 12 })).rank / 5));   // 古いセーブ: いまのランクまでは試験なしで
      if (raw.priceScale !== D0.PRICE_SCALE) { const k = D0.PRICE_SCALE / (raw.priceScale || 1); s.coins = Math.round((s.coins || 0) * k); s.cooler.forEach(c => { c.coins = Math.round(c.coins * k); }); (s.quests || []).forEach(q => { q.coins = Math.round(q.coins * k); }); s.priceScale = D0.PRICE_SCALE; }   // 古いセーブの所持金も同じ桁に
      if (!raw.baitCount) { s.baitCount = {}; D0.BAITS.forEach(b => { if (C.finiteBait(b) && s.ownedBaits.includes(b.id)) s.baitCount[b.id] = 30; }); }   // 古いセーブ: 持っていた餌は30個ずつ
      if (raw.tipSeen == null && Object.keys(raw).length) s.tipSeen = true;   // 古いセーブには案内を出さない
      if (raw.guide == null && Object.keys(raw).length) s.guide = C.GUIDE.length;   // 同じく、続きの案内も出さない
      C.fixBait(s); Q.ensure(s); Q.checkRank(s); return s; }
    catch (e) {   // 読めないセーブは消さずに別のキーへ残してから、新しく始める（#17）
      try { const old = localStorage.getItem(KEY); if (old != null) { localStorage.setItem(KEY + '-backup', old); loadFailed = true; } } catch (e2) { /* 保存できない環境 */ }
      return C.newState(); }
  }
  const save = () => { try { state.pos = Fl.placeOf(game, Wd.areas); localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 保存できない環境（プライベートモード等）でも遊べるように */ } };
  // 閉じる・別アプリに切り替えるときにも保存（スマホはタブが突然終了することがある）
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  const game = { area: Wd.areas.sand, x: 0, y: 0, face: { x: 0, y: 1 }, boat: null, big: false, boatsByArea: {}, boats: [], riding: false, bikePark: {}, outside: null,
    fs: F.create(), castDir: { x: 0, y: 1 }, aim: null, shoal: Sh.create() };
  const boatsOf = a => game.boatsByArea[a.id] || (game.boatsByArea[a.id] = a.createBoats());
  const DPR = Math.min(Math.max(devicePixelRatio || 1, 2), 3);   // 地図は高解像度で描く（画面が低解像度でも縮小してなめらかに）

  // ---------- 共有オブジェクト（UI モジュールはここから game・state・各関数を引く）----------
  const app = { game, save, DPR };
  Object.defineProperty(app, 'state', { get: () => state });
  Object.defineProperty(app, 'use3d', { get: () => use3d });

  function switchArea(id, x, y) {
    const a = Wd.areas[id]; game.area = a; game.boats = boatsOf(a); game.boat = null; game.big = false; game.riding = false; game.x = x; game.y = y;
    game.fs.phase = 'idle'; game.fs.result = null; Pl.halt(game); app.resetMinimap();
    app.renderHud();
  }

  // ---------- 行動 ----------
  // あわせる（アタリの「食う」の間に押すと魚が掛かる）。ヒットの音と振動は、フェーズが変わった次のフレームの update() が1回だけ出す
  const strike = () => { const r = F.strike(game.fs); if (r !== 'none') Sfx.strike(); if (r === 'early') Sfx.splash(false); return r; };
  const pressAction = () => { if (game.fs.phase === 'idle' && !$('btn-action').hidden) cast(); };
  // 狙う向き: 3Dではカメラの正面（キャラはキャスト時にそちらを向く）。カメラが水と反対（キャラを正面から見ている）なら、キャラの向きで投げる
  const aimDir = () => { if (!use3d) return game.face; const f = R3.camForward(), d = { x: f.x, y: f.y }; return game.area.findCastTarget(game.x, game.y, d, 3 + C.rodOf(state).power, game.big) ? d : game.face; };
  function cast() {
    if (game.riding) { app.say('バイクをおりてからキャストしよう'); return; }
    const rod = C.rodOf(state), dir = aimDir();
    const tg = game.area.findCastTarget(game.x, game.y, dir, 3 + rod.power, game.big);
    if (!tg) { app.say('水の方を向いてキャストしよう'); return; }
    state.location = tg.zone;
    if (!C.canFish(state)) { app.say(`このロッドでは${C.locOf(state).name}は厳しい…もっと強いロッドが必要。`); return; }
    game.castDir = { x: dir.x, y: dir.y }; game.face = { x: dir.x, y: dir.y };
    F.begin(game.fs, state, tg.dist); C.guideDone(state, 0);
    app.say(C.locOf(state).name + 'にキャスト！ 右のボタンをぐるぐる回して巻こう', 4);
  }

  const nearestBoat = () => game.big ? null : game.boats.find(b => (!b.kayak || state.ownedKayak) && Math.hypot(b.x - game.x, b.y - game.y) < T * 1.8) || null;
  // バイク（駐輪場の自販機で C.BIKE_PRICE コイン。どのエリアでも使える。ホテル前の駐輪場に止まっている）
  const bikeSpot = () => game.bikePark[game.area.id] || game.area.bike;
  const nearBike = () => { const b = bikeSpot(); return !!b && state.ownedBike && !game.boat && !game.big && Math.hypot(b.x - game.x, b.y - game.y) < T * 2.4; };
  function toggleBike() {
    if (app.paused() || game.fs.phase !== 'idle') return;
    if (game.riding) {
      game.riding = false; const pk = game.area.parking, inLot = pk && game.x >= pk.c * T && game.x <= (pk.c + pk.w) * T && game.y >= pk.r * T && game.y <= (pk.r + pk.h) * T;
      // 駐輪場の中なら近い区画にきちんと止める（降りた人は区画の手前に立つ）
      if (inLot) { const sl = pk.slots.reduce((a, b) => Math.abs(b.x - game.x) < Math.abs(a.x - game.x) ? b : a); game.bikePark[game.area.id] = { ...sl }; game.x = sl.x; game.y = (pk.r + pk.h + 0.4) * T; app.say('駐輪場にバイクを止めた'); }
      else { game.bikePark[game.area.id] = { x: game.x, y: game.y, yaw: Math.atan2(game.face.x, game.face.y) }; app.say('バイクをおりた'); }
      return;
    }
    if (!nearBike()) return; game.riding = true; app.say('バイクにのった！ スティックで走る。釣るときはおりよう');
  }
  $('btn-bike').onclick = toggleBike;

  // 建物の出入り・ベッド・クローゼット（近くに行くとボタンが出る）
  const nearSpot = () => { let best = null, bd = T * 1.5; (game.area.spots || []).forEach(s => { const d = Math.hypot(s.x - game.x, s.y - game.y); if (d < bd) { bd = d; best = s; } }); return best; };
  function interact() {
    const s = nearSpot(); if (!s || app.paused() || game.fs.phase !== 'idle') return;
    Sfx.door();
    if (s.act === 'door') {
      const to = Wd.areas[s.to];
      if (!game.area.interior) game.outside = { area: game.area.id, x: s.x, y: s.y + T * 0.5 };
      const p = s.tx != null ? { x: s.tx, y: s.ty } : to.spawn; switchArea(s.to, p.x, p.y); game.face = { x: 0, y: -1 };
      app.say({ hotel_in: 'いらっしゃいませ！ フロントで魚を売れる。2階は自分の部屋', shop_in: 'いらっしゃい！ 奥のレジで道具や服が買えるよ', room: '自分の部屋。ベッドで休む・クローゼットで着がえ' }[s.to] || '', 4);
    } else if (s.act === 'exit') {
      const o = game.outside || { area: 'sand', x: Wd.areas.sand.home.x, y: Wd.areas.sand.home.y };
      // 出た直後は、あつ森のようにキャラを正面の斜め上から見る（カメラが建物にめりこまない）
      if (R3 && R3.viewNext) R3.viewNext(Math.PI, 0.72); switchArea(o.area, o.x, o.y); game.face = { x: 0, y: 1 };
    } else if (s.act === 'bed') {
      endDay(true);
    } else if (s.act === 'closet') app.openBag('wear');
    else if (s.act === 'vending') app.openVending();
    else if (s.act === 'boatseller') app.openBoatShop();
    else if (s.act === 'kayakseller') app.openBoatShop('kayak');
  }
  $('btn-interact').onclick = interact;
  function toggleBoat() {
    if (app.paused() || game.fs.phase !== 'idle' || game.riding) return;
    if (game.big) { const from = baseAreaId(), h = Wd.areas[from].home; switchArea(from, h.x, h.y); app.say('大型ボートで港に戻り、ホテルへ帰った'); return; }
    if (game.boat) {
      const land = game.area.findLanding(game.x, game.y, game.face);
      if (!land) { app.say('ここでは降りられない（岸に近づこう）'); return; }
      Sfx.splash(false); game.x = land.x; game.y = land.y; game.boat = null; app.say('ボートから降りた');
    } else {
      const b = nearestBoat(); if (!b) return;
      Sfx.splash(false); game.boat = b; game.x = b.x; game.y = b.y; app.say((b.kayak ? 'カヤック' : 'ボート') + 'に乗った！ 水の上を移動できる');
    }
  }
  $('btn-board').onclick = toggleBoat;

  // スティック入力 → ワールドの向き。実際の移動と歩きモーションは GamePlayer.step()
  function move(dt) {
    const s = app.moveInput(), len = Math.hypot(s.x, s.y);
    let dir = null;
    if (len >= 0.12) {
      let nx = s.x / len, ny = s.y / len;
      if (use3d) { // 3D: スティックの「上」＝カメラの奥方向（カメラは自動では回らない）
        const f = R3.camForward(); nx = f.x * -s.y + -f.y * s.x; ny = f.y * -s.y + f.x * s.x;
        const l = Math.hypot(nx, ny) || 1; nx /= l; ny /= l;
      }
      dir = { x: nx, y: ny };
    }
    Pl.step(game, dir, len, dt);
  }

  function finishFishing() {
    const r = game.fs.result; game.fs.phase = 'idle'; game.fs.result = null;
    if (r.type === 'caught') {
      const rec = C.recordCatch(state, r.fish, r.size); C.guideDone(state, 1);
      if (state.event && game.area.id === state.event.area) Tn.recordPlayer(state.event, r.fish, r.size); // 大会の記録
      const ub = C.useBait(state); game.notes = game.notes || [];
      if (ub.empty) { const alt = C.fixBait(state); game.notes.push(`🪱 ${ub.name}を使い切った。${alt}に切り替えた（ショップで買える）`); }
      const q = Q.onCatch(state, r.fish, r.size, state.location);   // 今日の依頼・ランクアップ
      app.startShowoff(r.fish, r.size, rec);
      q.npcDone.forEach(n => game.notes.push(`💬 ${n.name}\n「${n.thanks}」\n+${n.coins}コイン・経験値+${n.exp}` + (n.bait ? `・${C.byId(GameData.BAITS, n.bait[0]).name}${n.bait[1]}個` : '')));
      if (q.nushi) game.notes.push(`👑 ${q.nushi.name}を釣り上げた！\n${r.size}cm\n称号「${q.nushi.title}」を手に入れた（図鑑に主のページ）`);
      if (q.exam) game.notes.push(`🎓 昇格試験に合格！\n世界ランク ${state.worldRank} になった`);
      if (q.rankUp || q.exam || q.done.length) setTimeout(() => Sfx.levelup(), 1500);   // 釣り上げのファンファーレのあとに
      q.done.forEach(x => game.notes.push(`📋 依頼たっせい！\n${Q.describe(x)}\n+${x.coins}コイン・経験値+${x.exp}`));
      if (q.rankUp) game.notes.push(`🎣 釣り人ランク ${q.rankUp.to} になった！` + q.rankUp.clothes.map(id => `\n「${C.byId(GameData.CLOTHES, id).name}」をもらった`).join('') + q.rankUp.areas.map(id => `\n${Wd.areas[id].name}エリアに行けるようになった！（地図からワープ）`).join(''));
    } else if (r.type === 'break') { app.say('ラインが切れた！ 巻きすぎ注意'); Sfx.fail(); }
    else if (r.type === 'slack') app.say('ラインがたるんで切れた！ もっと巻こう');
    else if (r.type === 'escape') { app.say('逃げられた…'); Sfx.fail(); }
    else if (r.type === 'none') app.say('何も食いつかなかった。もう一度！');
    else app.say('ラインを巻き上げた');
    save(); app.renderHud();
  }

  // ---------- 夜: 拠点（ホテル）に戻って、釣った魚を売り、朝まで休む ----------
  const baseAreaId = () => game.big && game.bigFrom ? game.bigFrom : game.area.interior ? (game.outside ? game.outside.area : 'sand') : game.area.id;
  function goToRoom() { // いまのエリアのホテルの自分の部屋へ（外へ出るとホテルの前）
    const base = baseAreaId(), h = Wd.areas[base].home; game.outside = { area: base, x: h.x, y: h.y };
    const bed = Wd.areas.room.spots.find(s => s.act === 'bed'); switchArea('room', bed.x, bed.y + T * 0.6); game.face = { x: 0, y: -1 };
  }
  function goToHotel() {
    app.endShowoff(); goToRoom();
    endDay();
  }
  // 売る（魚があれば）→ 一日のふり返りと明日の天気予報 → 眠る
  function endDay(byBed) { const rest = () => app.openDaySummary(() => sleepAndBanner(byBed)); if (state.cooler.length) app.openSale(rest); else rest(); }
  function sleepAndBanner(byBed) {
    // 大会の途中で眠ったら、その日の大会はそこで終了（ボットは終了時刻まで釣った扱い）。翌日に持ち越さない
    if (state.event) { Tn.tickBots(state.event, state.event.end); finishEvent(); }
    C.sleep(state); Q.ensure(state); Fl.reset(flow);
    let extra = '';
    if (state.entry && state.entry.day <= state.day) {
      if (state.entry.day === state.day) { startEvent(); extra = `\n\n釣り大会が始まります！（${Wd.areas[state.event.area].name} / ${Tn.KIND_NAME[state.event.kind]}）`; }
      else state.entry = null;
    }
    save(); app.renderHud();
    app.banner(`${byBed === true ? 'ベッドで休みました。' : '夜になったのでホテルに戻りました。（' + Wd.areas[baseAreaId()].name + '）'}\nぐっすり眠って…\n\nDay ${state.day} の朝です${extra}`, 3800);
    if (!extra && state.ad) setTimeout(() => app.say('ホテルの掲示板に広告が出ている！', 6), 3900);
  }

  // ---------- 釣り大会（ボットと競う）----------
  function startEvent() {
    const en = state.entry, area = Wd.areas[en.area];
    const zones = [...new Set(Object.values(area.zones))].filter(z => z !== 'offshore');
    state.event = Tn.create({ kind: en.kind, area: en.area, zones, weather: state.weather }); state.entry = null;
    switchArea(area.id, area.spawn.x, area.spawn.y);
  }
  function finishEvent() {
    const ev = state.event, rows = Tn.ranking(ev), me = rows.find(r => r.isPlayer), prize = Tn.prizeFor(me.rank);
    state.coins += prize; state.event = null; save(); app.renderHud();
    app.showResults(ev, rows, me, prize);
  }

  // ---------- UI モジュールをつなぐ ----------
  Object.assign(app, { switchArea, pressAction, strike, aimDir, nearestBoat, nearBike, nearSpot, toggleBoat, baseAreaId });
  ['hud', 'input', 'sale', 'bulletin', 'map', 'menu', 'vending', 'boatshop', 'day', 'feel'].forEach(k => Object.assign(app, GameUI[k](app)));
  { const r = Fl.resume(state, Wd.areas); switchArea(r.area, r.x, r.y); game.face = { x: 0, y: -1 }; } // 前にいた場所から（初めてなら砂浜のホテル前）。大会中は会場から

  // ---------- ループ ----------
  let cv = $('world'), ctx = null;
  try { use3d = !!R3 && R3.init(cv); } catch (e) { console.warn('3D unavailable, using 2D', e); use3d = false; }
  if (!use3d) { const n = cv.cloneNode(false); cv.parentNode.replaceChild(n, cv); cv = n; ctx = cv.getContext('2d'); }
  function resize() { const d = devicePixelRatio || 1; if (use3d) R3.resize(innerWidth, innerHeight, d); else { cv.width = innerWidth * d; cv.height = innerHeight * d; } }
  addEventListener('resize', resize); resize();
  if (use3d) app.bindCamera(cv);

  let last = performance.now(), hudT = 0, miniT = 0, t0 = last;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!app.paused()) update(dt);
    app.tickShake(dt);
    try { if (use3d) R3.render(game, state, (now - t0) / 1000, dt); else R.draw(ctx, cv.width, cv.height, devicePixelRatio || 1, game, state, (now - t0) / 1000); }
    catch (e) { if (!frame.err) { frame.err = true; console.error(e); document.title = 'ERR ' + e.message; } }
    $('loading').classList.add('done');   // 最初の1枚が描けたらロード画面を消す
    miniT -= dt; if (miniT <= 0) { app.drawMinimap(); miniT = 0.1; }
    app.drawMapIfOpen();
    requestAnimationFrame(frame);
  }
  // 時合いの場所: プレイヤーから少し離れた水の上をさがす
  function jiaiSpot(rng = Math.random) {
    const [lo, hi] = C.JIAI.near;
    for (let i = 0; i < 40; i++) { const a = rng() * Math.PI * 2, r = (lo + rng() * (hi - lo)) * T, x = game.x + Math.cos(a) * r, y = game.y + Math.sin(a) * r; if (game.area.isWaterPx(x, y)) return { x, y }; }
    return null;
  }
  let sfxPhase = 'idle', peckSeq = 0, nibSeen = null;
  function update(dt) {
    app.tickMsg(dt);
    if (game.fs.phase === 'retrieve' && sfxPhase === 'idle') { Sfx.cast(); setTimeout(() => Sfx.splash(false), 650); }
    if (use3d) app.orbitKeys(dt);
    if (game.fs.phase === 'idle') { game.reelV = 0; peckSeq = 0; }
    const ev = C.tick(state, dt); if (ev.slotChanged) { save(); if (state.ad) app.say('ホテルの掲示板に新しい広告が出た！', 5); }
    // 時合い（#19）: 近くの水辺に鳥が集まる。仕掛けがその近くにあるあいだはアタリが早く、大きいのが出やすい
    const jWas = state.jiai, jt = C.jiaiTick(state, dt);
    if (jt === 'start' && !game.area.interior && !game.big) { const p = jiaiSpot(); if (p) { C.startJiai(state, game.area.id, p.x, p.y); Sfx.flock(); app.say('🐦 鳥が集まって魚がはねている！ 急いで投げよう（地図に印）', 6); } }
    else if (jt === 'end' && jWas.area === game.area.id) app.say('鳥がちっていった…', 3);
    // 泳ぐ魚影（#33）: 動きは釣りの側で決める。仕掛けが見えている魚影の近くにあれば、その影が食いつきやすい
    if (!game.area.interior) Sh.update(game.shoal, state, game.x / T, game.y / T, dt, (x, z) => game.area.isWaterPx(x * T, z * T));
    { const fs = game.fs, d = F.lureDist(fs), lx = game.x / T + game.castDir.x * d, lz = game.y / T + game.castDir.y * d, live = fs.phase === 'retrieve' && !game.area.interior;
      fs.shoal = live ? Sh.near(game.shoal, lx, lz) : null;
      // 沖: 仕掛けのまわり（岸から shore タイル）がぜんぶ水
      fs.offshore = live && Array.from({ length: 12 }, (_, k) => k * Math.PI / 6).every(a => game.area.isWaterPx((lx + Math.cos(a) * C.SHOAL.shore) * T, (lz + Math.sin(a) * C.SHOAL.shore) * T)); }
    { const d = F.lureDist(game.fs); game.fs.jiai = game.fs.phase === 'retrieve' && C.inJiai(state, game.area.id, game.x + game.castDir.x * d * T, game.y + game.castDir.y * d * T, T); }
    if (state.event) { Tn.tickBots(state.event, state.clock); if (state.clock >= state.event.end) finishEvent(); }
    const nt = Fl.night(flow, state, game.showoff ? 'showoff' : game.fs.phase === 'idle' ? null : game.fs.phase, dt);
    if (nt === 'warn' && !game.area.interior) app.say('もうすぐ夜（19:00）。夜になるとホテルに戻るよ', 5);
    else if (nt === 'grace') app.say(game.fs.phase === 'fight' ? '夜になった！ この魚を釣り上げたらホテルに戻ろう' : '夜になった！ ラインを巻き終えたらホテルに戻ろう', 5);
    else if (nt === 'home') { const was = game.fs.phase; goToHotel(); if (was === 'retrieve') app.say('夜になったのでラインを巻き上げて戻った', 4); return; }
    if (Fl.autosave(flow, dt)) save();
    move(dt); // 釣り中・見せびらかし中は動かない（GamePlayer が歩きモーションも止める）
    if (game.showoff) { game.showoff.t += dt; if (game.showoff.t > 4.5) app.endShowoff(); }
    else if (game.fs.phase !== 'idle') {
      const v = app.reelSpeed(dt); game.reelV = v;
      if (game.fs.phase === 'fight' && use3d) { const f = R3.camForward(), c = game.castDir; game.fs.tilt = Math.max(-1, Math.min(1, app.moveInput().x)) * Math.sign(f.x * c.x + f.y * c.y); }   // 竿の倒し: 画面の右＝魚から見た右（カメラが投げた向きの前後どちらでも合うように）
      F.update(game.fs, state, v, dt);
      if (game.fs.nibble !== nibSeen) { nibSeen = game.fs.nibble; if (nibSeen) Sfx.near(); }   // 魚影が寄ってきた
      if (game.fs.phase === 'retrieve' && game.fs.peckSeq !== peckSeq) { peckSeq = game.fs.peckSeq; Sfx.peck(game.fs.peck === 'bite'); app.peckFeel(game.fs.peck === 'bite'); }   // つつき／食う
      if (game.fs.phase === 'fight' && sfxPhase === 'retrieve') { Sfx.hit(); if (game.fs.fish.nushi) Sfx.nushi(); app.hitFeel(game.fs.fish, game.fs.size); }   // ヒット: 音・振動・画面のゆれ
      game.reelAcc = (game.reelAcc || 0) + v * dt * 6; if (game.reelAcc > 1) { game.reelAcc = 0; Sfx.reel(v); }
      if (game.fs.phase === 'done') finishFishing();
    }
    game.area.waypoints.forEach(w => { if (!state.waypoints.includes(w.id) && Math.hypot(w.x - game.x, w.y - game.y) < T * 2.5) { state.waypoints.push(w.id); save(); app.say(`ワープポイント「${w.name}」を解放！ 地図からワープできる`, 4); } });
    sfxPhase = game.fs.phase;
    Sfx.ambient(game.area.interior ? null : { stream: 'river', biglake: 'wind', amazon: 'jungle', sand: 'waves', tropical: 'waves', rocks: 'surf', harbor: 'harbor' }[game.area.id]);
    hudT -= dt; if (hudT <= 0) { app.renderHud(); hudT = 0.25; }
    app.updateUi();
  }

  app.renderAll();
  if (loadFailed) app.say('セーブが読めなかったので新しく始めました（元のデータは残してあります）', 7);
  else if (!state.tipSeen) { state.tipSeen = true; save(); app.say('スティックで移動して、水辺でなげよう！ 左上の地図からエリアへワープできる', 7); }   // 初回だけ
  requestAnimationFrame(frame);
  window.__game = { game, flow, state: () => state, app, switchArea, startShowoff: (...a) => app.startShowoff(...a), finishEvent: () => finishEvent(), startEvent: () => startEvent() };
});
