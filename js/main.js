// 画面制御・入力・ゲームループ。ロジックは GameCore / GameWorld / GameFishing / GameTournament。
(function () {
  'use strict';
  const D = GameData, C = GameCore, Wd = GameWorld, F = GameFishing, R = GameRender, Tn = GameTournament, Pl = GamePlayer, Fl = GameFlow, R3 = window.GameRender3D;
  let use3d = false; // 3D描画が使えるか（使えなければ2D描画に切り替わる）
  const T = Wd.T, KEY = 'fishing-collection-v3';
  const Sfx = window.GameSfx || new Proxy({}, { get: () => () => {} });
  const $ = id => document.getElementById(id);
  const RARITY_JA = { common: 'コモン', uncommon: 'アンコモン', rare: 'レア', epic: 'エピック', legendary: '伝説' };
  const Ic = window.GameIcons;
  // レア度のバッジ（★の数と色）
  const rarBadge = r => `<span class="rar rar-${r}">${{ common: '★', uncommon: '★★', rare: '★★★', epic: '★★★★', legendary: '★★★★★' }[r]} ${RARITY_JA[r]}</span>`;
  const names = (ids, list) => ids.map(i => C.byId(list, i).name).join('・');

  let state = load();
  const flow = Fl.create();
  function load() {
    try { const s = Object.assign(C.newState(), JSON.parse(localStorage.getItem(KEY)) || {}); if (!s.ownedBaits.includes('spoon')) s.ownedBaits.push('spoon'); if (!s.lastBait) s.lastBait = { bait: 'mimizu', lure: 'spoon' };
      ['nohat', 'cap', 'vest', 'jeans', 'boots'].forEach(id => { if (!s.ownedClothes.includes(id)) s.ownedClothes.push(id); });
      if (!s.ownedReels || !s.ownedReels.length) s.ownedReels = ['basic']; if (!s.reel) s.reel = 'basic'; return s; }
    catch (e) { return C.newState(); }
  }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* 保存できない環境（プライベートモード等）でも遊べるように */ } };
  // 閉じる・別アプリに切り替えるときにも保存（スマホはタブが突然終了することがある）
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });

  const game = { area: Wd.areas.sand, x: 0, y: 0, face: { x: 0, y: 1 }, boat: null, big: false, boatsByArea: {}, boats: [], riding: false, bikePark: {}, outside: null,
    fs: F.create(), castDir: { x: 0, y: 1 }, aim: null };
  const boatsOf = a => game.boatsByArea[a.id] || (game.boatsByArea[a.id] = a.createBoats());
  const DPR = Math.min(Math.max(devicePixelRatio || 1, 2), 3);   // 地図は高解像度で描く（画面が低解像度でも縮小してなめらかに）
  const mini = { px: 3 * DPR, base: null, areaId: null };
  { const mc = $('minimap'); mc.width *= DPR; mc.height *= DPR; }   // 表示サイズは CSS（スマホでは小さく）
  function switchArea(id, x, y) {
    const a = Wd.areas[id]; game.area = a; game.boats = boatsOf(a); game.boat = null; game.big = false; game.riding = false; game.x = x; game.y = y;
    game.fs.phase = 'idle'; game.fs.result = null; Pl.halt(game); mini.base = null;
    renderHud();
  }
  { const h = Wd.areas.sand.home; switchArea('sand', h.x, h.y); game.face = { x: 0, y: -1 }; } // 砂浜のホテル前から始まる

  // ---------- メッセージ ----------
  let msgTimer = 0;
  function say(t, sec = 3) { $('message').textContent = t; msgTimer = sec; }
  function banner(t, ms) { const b = $('banner'); b.textContent = t; b.hidden = false; setTimeout(() => { b.hidden = true; }, ms); }

  // ---------- 入力 ----------
  const keys = new Set();
  const stick = { x: 0, y: 0, id: null };
  let dialAccum = 0, dialV = 0, dialId = null, dialLast = 0;

  addEventListener('keydown', e => {
    const k = e.key.toLowerCase(); if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (e.repeat) return; keys.add(k);
    if (k === ' ' || k === 'enter') { if (!paused()) pressAction(); }
    if (k === 'b') toggleBoat();
    if (k === 'm') toggleMap();
    if (k === 'escape') ['bag-overlay', 'menu', 'map-overlay', 'bulletin-overlay'].forEach(id => { $(id).hidden = true; });
  });
  addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));

  function bindStick() {
    const el = $('stick'), knob = $('stick-knob');
    const upd = e => {
      const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R0 = r.width / 2;
      let dx = (e.clientX - cx) / R0, dy = (e.clientY - cy) / R0; const l = Math.hypot(dx, dy);
      if (l > 1) { dx /= l; dy /= l; }
      stick.x = dx; stick.y = dy; knob.style.transform = `translate(${dx * 35}px,${dy * 35}px)`;
    };
    el.addEventListener('pointerdown', e => { stick.id = e.pointerId; el.setPointerCapture(e.pointerId); upd(e); });
    el.addEventListener('pointermove', e => { if (e.pointerId === stick.id) upd(e); });
    const end = e => { if (e.pointerId === stick.id) { stick.id = null; stick.x = stick.y = 0; knob.style.transform = ''; } };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
  }
  function moveInput() {
    let x = stick.x, y = stick.y;
    if (keys.has('arrowleft') || keys.has('a')) x -= 1; if (keys.has('arrowright') || keys.has('d')) x += 1;
    if (keys.has('arrowup') || keys.has('w')) y -= 1; if (keys.has('arrowdown') || keys.has('s')) y += 1;
    return { x, y };
  }

  // 右のボタン: 待機中はタップでキャスト、釣り中は指でぐるぐる回してリール
  let padAngle = 0;
  function bindPad() {
    const el = $('btn-action'), ring = $('pad-ring');
    const ang = e => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)); };
    el.addEventListener('pointerdown', e => {
      if (paused()) return;
      el.setPointerCapture(e.pointerId);
      if (game.fs.phase === 'idle') { pressAction(); return; }
      dialId = e.pointerId; dialLast = ang(e);
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== dialId) return;
      const a = ang(e); let d = a - dialLast; dialLast = a;
      if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI;
      if (d > 0) { dialAccum += d / (2 * Math.PI); padAngle += d; ring.style.transform = `rotate(${padAngle}rad)`; } // 時計回りだけ巻ける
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

  // ---------- 行動 ----------
  const paused = () => ['bag-overlay', 'menu', 'map-overlay', 'banner', 'sell-overlay', 'bulletin-overlay', 'results-overlay'].some(id => !$(id).hidden);
  const pressAction = () => { if (game.fs.phase === 'idle' && !$('btn-action').hidden) cast(); };

  // 狙う向き: 3Dではカメラの正面（キャラはキャスト時にそちらを向く）
  const aimDir = () => { if (!use3d) return game.face; const f = R3.camForward(); return { x: f.x, y: f.y }; };
  function cast() {
    if (game.riding) { say('バイクをおりてからキャストしよう'); return; }
    const rod = C.rodOf(state), dir = aimDir();
    const tg = game.area.findCastTarget(game.x, game.y, dir, 3 + rod.power, game.big);
    if (!tg) { say('水の方を向いてキャストしよう'); return; }
    state.location = tg.zone;
    if (!C.canFish(state)) { say(`この竿では${C.locOf(state).name}は厳しい…もっと強い竿が必要。`); return; }
    game.castDir = { x: dir.x, y: dir.y }; game.face = { x: dir.x, y: dir.y };
    F.begin(game.fs, state, tg.dist);
    say(C.locOf(state).name + 'にキャスト！ 右のボタンをぐるぐる回して巻こう', 4);
  }

  const nearestBoat = () => game.big ? null : game.boats.find(b => Math.hypot(b.x - game.x, b.y - game.y) < T * 1.8) || null;
  // ---------- バイク（500コインで購入。どのエリアでも使える。ホテルの横に止まっている）----------
    const bikeSpot = () => game.bikePark[game.area.id] || game.area.bike;
  const nearBike = () => { const b = bikeSpot(); return !!b && state.ownedBike && !game.boat && !game.big && Math.hypot(b.x - game.x, b.y - game.y) < T * 2.4; };
  function toggleBike() {
    if (paused() || game.fs.phase !== 'idle') return;
    if (game.riding) { game.riding = false; game.bikePark[game.area.id] = { x: game.x, y: game.y, yaw: Math.atan2(game.face.x, game.face.y) }; say('バイクをおりた'); return; }
    if (!nearBike()) return; game.riding = true; say('バイクにのった！ スティックで走る。釣るときはおりよう');
  }
  $('btn-bike').onclick = toggleBike;

  // ---------- 建物の出入り・ベッド・クローゼット（近くに行くとボタンが出る）----------
  const nearSpot = () => { let best = null, bd = T * 1.5; (game.area.spots || []).forEach(s => { const d = Math.hypot(s.x - game.x, s.y - game.y); if (d < bd) { bd = d; best = s; } }); return best; };
  function interact() {
    const s = nearSpot(); if (!s || paused() || game.fs.phase !== 'idle') return;
    Sfx.door();
    if (s.act === 'door') {
      const to = Wd.areas[s.to];
      if (!game.area.interior) game.outside = { area: game.area.id, x: s.x, y: s.y + T * 0.5 };
      const p = s.tx != null ? { x: s.tx, y: s.ty } : to.spawn; switchArea(s.to, p.x, p.y); game.face = { x: 0, y: -1 };
      say({ hotel_in: 'いらっしゃいませ！ フロントで魚を売れる。2階は自分の部屋', shop_in: 'いらっしゃい！ 奥のレジで道具や服が買えるよ', room: '自分の部屋。ベッドで休む・クローゼットで着がえ' }[s.to] || '', 4);
    } else if (s.act === 'exit') {
      const o = game.outside || { area: 'sand', x: Wd.areas.sand.home.x, y: Wd.areas.sand.home.y };
      // 出た直後は、あつ森のようにキャラを正面の斜め上から見る（カメラが建物にめりこまない）
      if (R3 && R3.viewNext) R3.viewNext(Math.PI, 0.72); switchArea(o.area, o.x, o.y); game.face = { x: 0, y: 1 };
    } else if (s.act === 'bed') {
      if (state.cooler.length) openSale(() => sleepAndBanner(true)); else sleepAndBanner(true);
    } else if (s.act === 'closet') { bagTab = 'wear'; renderBag(); $('bag-overlay').hidden = false; }
  }
  $('btn-interact').onclick = interact;
  function toggleBoat() {
    if (paused() || game.fs.phase !== 'idle' || game.riding) return;
    if (game.big) { const h = game.area.home; switchArea(game.area.id, h.x, h.y); say('大型ボートで港に戻り、ホテルへ帰った'); return; }
    if (game.boat) {
      const land = game.area.findLanding(game.x, game.y, game.face);
      if (!land) { say('ここでは降りられない（岸に近づこう）'); return; }
      game.x = land.x; game.y = land.y; game.boat = null; say('ボートから降りた');
    } else {
      const b = nearestBoat(); if (!b) return;
      game.boat = b; game.x = b.x; game.y = b.y; say('ボートに乗った！ 水の上を移動できる');
    }
  }

  // スティック入力 → ワールドの向き。実際の移動と歩きモーションは GamePlayer.step()
  function move(dt) {
    const s = moveInput(), len = Math.hypot(s.x, s.y);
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
      const rec = C.recordCatch(state, r.fish, r.size), el = $('result');
      if (state.event && game.area.id === state.event.area) Tn.recordPlayer(state.event, r.fish, r.size); // 大会の記録
      startShowoff(r.fish, r.size, rec);
    } else if (r.type === 'break') { say('ラインが切れた！ 巻きすぎ注意'); Sfx.fail(); }
    else if (r.type === 'slack') say('ラインがたるんで切れた！ もっと巻こう');
    else if (r.type === 'escape') { say('逃げられた…'); Sfx.fail(); }
    else if (r.type === 'none') say('何も食いつかなかった。もう一度！');
    else say('ラインを巻き上げた');
    save(); renderHud();
  }

  // ---------- 見せびらかし（釣った魚を頭の上に掲げて、名前とサイズをどーんと出す）----------
  const STARS = { common: '★', uncommon: '★★', rare: '★★★', epic: '★★★★', legendary: '★★★★★' };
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
  function endShowoff() { if (!game.showoff) return; game.showoff = null; $('showoff').hidden = true; $('showoff').classList.remove('on'); document.body.classList.remove('showing'); Sfx.click(); }

  // 夜になったら拠点（ホテル）に戻って、釣った魚を売り、朝まで休む
  const baseAreaId = () => game.area.interior ? (game.outside ? game.outside.area : 'sand') : game.area.id;
  function goToRoom() { // いまのエリアのホテルの自分の部屋へ（外へ出るとホテルの前）
    const base = baseAreaId(), h = Wd.areas[base].home; game.outside = { area: base, x: h.x, y: h.y };
    const bed = Wd.areas.room.spots.find(s => s.act === 'bed'); switchArea('room', bed.x, bed.y + T * 0.6); game.face = { x: 0, y: -1 };
  }
  function goToHotel() {
    endShowoff(); goToRoom();
    if (state.cooler.length) openSale(sleepAndBanner); else sleepAndBanner();
  }
  function sleepAndBanner(byBed) {
    // 大会の途中で眠ったら、その日の大会はそこで終了（ボットは終了時刻まで釣った扱い）。翌日に持ち越さない
    if (state.event) { Tn.tickBots(state.event, state.event.end); finishEvent(); }
    C.sleep(state); Fl.reset(flow);
    let extra = '';
    if (state.entry && state.entry.day <= state.day) {
      if (state.entry.day === state.day) { startEvent(); extra = `\n\n釣り大会が始まります！（${Wd.areas[state.event.area].name} / ${Tn.KIND_NAME[state.event.kind]}）`; }
      else state.entry = null;
    }
    save(); renderHud();
    banner(`${byBed === true ? 'ベッドで休みました。' : '夜になったのでホテルに戻りました。（' + Wd.areas[baseAreaId()].name + '）'}\nぐっすり眠って…\n\nDay ${state.day} の朝です${extra}`, 3800);
    if (!extra && state.ad) setTimeout(() => say('ホテルの掲示板に広告が出ている！', 6), 3900);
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
    state.coins += prize; state.event = null; save(); renderHud();
    const unit = ev.kind === 'count' ? '匹' : '点', body = $('results-body'); body.innerHTML = '';
    rows.forEach(r => { const d = document.createElement('div'); d.className = 'card' + (r.isPlayer ? ' me' : ''); d.textContent = `${r.rank}位  ${r.name}  ${r.score}${unit}（${r.count}匹）`; body.appendChild(d); });
    $('results-title').textContent = `🏆 ${Wd.areas[ev.area].name} ${Tn.KIND_NAME[ev.kind]} 結果発表`;
    $('results-prize').textContent = `あなたは ${me.rank}位！ 賞金 +${prize} コイン`;
    $('results-overlay').hidden = false;
  }
  $('btn-results-close').onclick = () => { $('results-overlay').hidden = true; };

  // ---------- カウンターで魚を売る ----------
  const FISH_COLOR = { common: '#8ecae6', uncommon: '#90be6d', rare: '#b39cff', epic: '#c77dff', legendary: '#ffb703' };
  // 魚のイラスト（js/fishart.js）。未発見はシルエット
  const fishSvg = (f, sil) => window.GameFishArt ? GameFishArt.svg(f, { silhouette: !!sil }) : '';
  let sale = null;
  function makeCard(item) {
    const f = C.byId(D.FISH, item.id), d = document.createElement('div');
    d.className = 'sell-card rarity-' + f.rarity;
    d.innerHTML = '<div class="fish-art">' + fishSvg(f) + '</div><div class="fish-name"></div><div class="fish-sub"></div>';
    d.querySelector('.fish-name').textContent = f.name; d.querySelector('.fish-sub').textContent = f.sci + ' / ' + RARITY_JA[f.rarity];
    return d;
  }
  function slideIn(card) { $('sell-stage').appendChild(card); card.getBoundingClientRect(); card.classList.add('in'); }
  function showFish(i) {
    const it = sale.items[i], n = sale.items.length;
    sale.card = makeCard(it); slideIn(sale.card);
    $('sell-size').textContent = 'サイズ ' + it.size + 'cm'; $('sell-price').textContent = '+' + it.coins + ' コイン';
    $('sell-count').textContent = (i + 1) + ' / ' + n; $('btn-sell-next').textContent = i === n - 1 ? 'おわり' : '次へ';
  }
  function showSummary() {
    const c = document.createElement('div'); c.className = 'sell-card';
    c.innerHTML = '<div class="fish-name"></div><div class="fish-sub"></div>';
    c.querySelector('.fish-name').textContent = sale.items.length ? '売却かんりょう！' : '売る魚がありません';
    c.querySelector('.fish-sub').textContent = sale.items.length ? sale.items.length + '匹を売りました' : 'クーラーは空っぽです';
    sale.card = c; slideIn(c); sale.done = true;
    $('sell-size').textContent = sale.items.length ? '合計' : ''; $('sell-price').textContent = sale.items.length ? '+' + sale.total + ' コイン' : '';
    $('sell-count').textContent = ''; $('btn-sell-next').textContent = 'とじる';
  }
  function openSale(after) {
    const r = C.sellAll(state); save(); renderHud();
    sale = { items: r.items, total: r.total, i: 0, after, busy: false, done: false };
    $('sell-stage').innerHTML = ''; $('sell-overlay').hidden = false;
    if (r.items.length) showFish(0); else showSummary();
  }
  $('btn-sell-next').onclick = () => {
    if (!sale || sale.busy) return;
    if (sale.done) { const a = sale.after; sale = null; $('sell-overlay').hidden = true; if (a) a(); return; }
    sale.busy = true; sale.card.classList.remove('in'); sale.card.classList.add('out'); // 左へスライドアウト
    const old = sale.card;
    setTimeout(() => { old.remove(); sale.busy = false; if (sale.i < sale.items.length - 1) showFish(++sale.i); else showSummary(); }, 450);
  };
  // 餌 ⇄ ルアー の切り替え（持っている中から選ぶ）
  const baitKind = () => C.byId(D.BAITS, state.bait).kind;
  const ownedOf = k => D.BAITS.filter(b => b.kind === k && state.ownedBaits.includes(b.id));
  function setBait(id) { const k = C.byId(D.BAITS, id).kind; state.bait = id; (state.lastBait = state.lastBait || {})[k === 'lure' ? 'lure' : 'bait'] = id; save(); renderHud(); }
  $('btn-kind').onclick = () => {
    if (paused() || game.fs.phase !== 'idle') return;
    const to = baitKind() === 'lure' ? 'bait' : 'lure', list = ownedOf(to);
    if (!list.length) { say((to === 'lure' ? 'ルアー' : '餌') + 'をまだ持っていない（メニューのショップで買える）'); return; }
    const last = (state.lastBait || {})[to === 'lure' ? 'lure' : 'bait']; setBait(list.some(b => b.id === last) ? last : list[0].id);
    say(C.byId(D.BAITS, state.bait).name + ' に切り替えた');
  };
  $('btn-next').onclick = () => {
    if (paused() || game.fs.phase !== 'idle') return;
    const list = ownedOf(baitKind()); if (list.length < 2) { say('同じ種類で他に持っているものがない'); return; }
    setBait(list[(list.findIndex(b => b.id === state.bait) + 1) % list.length].id); say(C.byId(D.BAITS, state.bait).name + ' に切り替えた');
  };
  $('btn-counter').onclick = () => { if (!paused() && game.fs.phase === 'idle') openSale(null); };

  // ---------- ホテルの掲示板（大型ボート釣り・釣り大会の広告）----------
  function bigBoatState() {
    const fee = C.BIGBOAT_FEE, minPower = C.byId(D.LOCATIONS, 'offshore').minPower;
    const noRod = false, noCoin = state.coins < fee;
    return { fee, minPower, noRod, noCoin, ok: !noRod && !noCoin };
  }
  const posterHtml = (h, lines) => '<div class="poster"><h3>' + h + '</h3>' + lines.map(l => '<p>' + l + '</p>').join('') + '</div>';
  const note = t => t ? '<p class="note">' + t + '</p>' : '';
  function renderBulletin() {
    const body = $('bulletin-body'), go = $('btn-bulletin-go'), ad = state.ad;
    go.hidden = true;
    let html = '';
    if (state.event) html += note('いま釣り大会の開催中です！');
    if (state.entry) html += posterHtml('🏆 参加登録ずみ', [`${Wd.areas[state.entry.area].name} ${Tn.KIND_NAME[state.entry.kind]}大会`, `開催: Day ${state.entry.day} の朝6:00〜18:00 に自動で会場へ向かいます（夜はホテルで眠ってね）`]);
    if (!ad) { body.innerHTML = html + '<p>いまは新しい広告がありません。時間がたつと貼られるかも？</p>'; return; }
    if (ad.type === 'bigboat') {
      const b = bigBoatState();
      html += posterHtml('⚓ 大型ボート釣りツアー ⚓', ['沖合の大物を狙おう！<br>マダイ・ヒラメ・ブリ・カツオ・クロマグロ', `参加費 ${b.fee}コイン ／ 竿はどれでもOK（強い竿ほど大物に強い）<br>※この時間帯だけの募集`])
        + (b.noRod ? note('いまの竿では参加できません（パワーの強い竿を買おう）') : b.noCoin ? note('コインが足りません') : '');
      go.hidden = false; go.textContent = '出発する'; go.disabled = !b.ok; go.onclick = () => {
        const s = bigBoatState(); if (!s.ok) return;
        state.coins -= s.fee; state.ad = null; const bb = Wd.areas.sand.bigBoat; switchArea('sand', bb.x, bb.y); game.big = true;
        $('bulletin-overlay').hidden = true; save(); renderHud(); say('大型ボートで沖合へ出港！ 向きを変えてキャスト。戻るときは「もどる」', 7);
      };
    } else {
      const a = Wd.areas[ad.area], lo = C.byId(D.LOCATIONS, Object.values(a.zones).find(z => z !== 'offshore')).minPower;
      html += posterHtml(`🏆 ${a.name} 釣り大会（${Tn.KIND_NAME[ad.kind]}）`, [Tn.KIND_RULE[ad.kind], `開催: 参加登録の翌朝 6:00〜18:00（半日）／会場: ${a.name}エリア`,
        `賞金 1位${Tn.PRIZES[0]}・2位${Tn.PRIZES[1]}・3位${Tn.PRIZES[2]}コイン（参加賞${Tn.PARTICIPATION}）<br>参加は自由です。ボットの釣り人たちと競おう！`]);
      go.hidden = false; go.textContent = state.entry ? '登録ずみ' : '参加登録する（無料）'; go.disabled = !!state.entry || !!state.event;
      go.onclick = () => { if (state.entry || state.event) return; state.entry = { kind: ad.kind, area: ad.area, day: state.day + 1 }; state.ad = null; save(); renderBulletin(); say('大会に参加登録した！ 明日の朝6時に会場へ向かう（夜はホテルで眠ろう）', 6); };
    }
    body.innerHTML = html;
  }
  $('btn-bulletin').onclick = () => { if (paused() || game.fs.phase !== 'idle') return; renderBulletin(); $('bulletin-overlay').hidden = false; };
  $('btn-bulletin-close').onclick = () => { $('bulletin-overlay').hidden = true; };

  // ---------- 地図とワープ ----------
  let mapArea = 'sand', mapPx = 3, mapBase = null, selectedWp = null;
  const areaUnlocked = id => Wd.areas[id].waypoints.some(w => state.waypoints.includes(w.id));
  function toggleMap() { if ($('map-overlay').hidden) openMap(); else $('map-overlay').hidden = true; }
  function openMap() { if (!$('menu').hidden) return; mapArea = baseAreaId(); selectedWp = null; $('map-overlay').hidden = false; buildMap(); }
  function buildMap() {
    const a = Wd.areas[mapArea], cv = $('map-canvas'), maxW = Math.min(innerWidth * 0.9, 1300), maxH = innerHeight * 0.52;
    mapPx = Math.max(2, Math.min(36, maxW * DPR / a.W, maxH * DPR / a.H));
    cv.width = Math.round(a.W * mapPx); cv.height = Math.round(a.H * mapPx); cv.style.width = cv.width / DPR + 'px'; mapBase = R.buildBase(a, mapPx);
    const tabs = $('map-tabs'); tabs.innerHTML = '';
    Wd.order.forEach(id => {
      const b = document.createElement('button'); b.textContent = Wd.areas[id].name; b.className = (id === mapArea ? 'active ' : '') + (areaUnlocked(id) ? '' : 'locked');
      b.onclick = () => { if (!areaUnlocked(id)) return; mapArea = id; selectedWp = null; buildMap(); }; tabs.appendChild(b);
    });
    renderWpList(); drawMap();
  }
  function drawMap() {
    const a = Wd.areas[mapArea], cv = $('map-canvas'), ctx = cv.getContext('2d'); ctx.drawImage(mapBase, 0, 0);
    R.drawMarkers(ctx, a, mapPx, game, state, game.area.id === mapArea);
    if (selectedWp) { const w = a.waypoints.find(x => x.id === selectedWp); if (w) { const k = mapPx / T; ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(w.x * k, w.y * k, Math.max(10, mapPx * 2.5), 0, 7); ctx.stroke(); } }
  }
  function renderWpList() {
    const box = $('wp-list'); box.innerHTML = '';
    Wd.areas[mapArea].waypoints.forEach(w => {
      const on = state.waypoints.includes(w.id), b = document.createElement('button');
      b.textContent = on ? w.name + (selectedWp === w.id ? ' → ワープ！' : '') : '？？？（未解放）'; b.className = on ? '' : 'locked';
      b.onclick = () => { if (!on) return; if (selectedWp === w.id) { selectedWp = null; warpTo(w.id); } else { selectedWp = w.id; drawMap(); renderWpList(); } };
      box.appendChild(b);
    });
  }
  function warpTo(id) {
    const w = Wd.allWaypoints.find(x => x.id === id);
    if (!w || !state.waypoints.includes(id)) return;
    if (game.fs.phase !== 'idle') { say('釣りの最中はワープできない'); return; }
    if (game.big) { say('大型ボートの上ではワープできない（「もどる」で港へ）'); return; }
    switchArea(w.area, w.x, w.y); $('map-overlay').hidden = true; say(`${Wd.areas[w.area].name}：${w.name}にワープ！`);
  }
  $('map-canvas').addEventListener('click', e => {
    const a = Wd.areas[mapArea], cv = $('map-canvas'), r = cv.getBoundingClientRect(), k = mapPx / T, sx = cv.width / r.width;
    const mx = (e.clientX - r.left) * sx, my = (e.clientY - r.top) * sx;
    const w = a.waypoints.find(w => Math.hypot(w.x * k - mx, w.y * k - my) < Math.max(14, mapPx * 3));
    if (w && state.waypoints.includes(w.id)) { selectedWp = w.id; drawMap(); renderWpList(); }
  });
  $('minimap').addEventListener('click', () => { if (!paused()) openMap(); });
  $('btn-map-close').onclick = () => { $('map-overlay').hidden = true; };

  function drawMinimap() {
    const cv = $('minimap'), ctx = cv.getContext('2d'), px = mini.px;
    if (!mini.base || mini.areaId !== game.area.id) { mini.base = R.buildBase(game.area, px); mini.areaId = game.area.id; }
    const cw = cv.width, chh = cv.height, k = px / T, a = game.area;
    const sx = Math.min(Math.max(0, game.x * k - cw / 2), Math.max(0, a.W * px - cw)), sy = Math.min(Math.max(0, game.y * k - chh / 2), Math.max(0, a.H * px - chh));
    ctx.clearRect(0, 0, cw, chh); ctx.save(); ctx.translate(-sx, -sy); ctx.drawImage(mini.base, 0, 0); R.drawMarkers(ctx, a, px, game, state, true); ctx.restore();
  }

  // ---------- メニュー ----------
  function fillSelect(id, items, value) {
    const sel = $(id); sel.innerHTML = '';
    items.forEach(it => { const o = document.createElement('option'); o.value = it.id; o.textContent = it.name + (it.kind ? (it.kind === 'lure' ? '（ルアー）' : '（餌）') : ''); sel.appendChild(o); });
    sel.value = value;
  }
  function renderEquip() {
    fillSelect('sel-rod', D.RODS.filter(r => state.ownedRods.includes(r.id)), state.rod);
    fillSelect('sel-bait', D.BAITS.filter(b => state.ownedBaits.includes(b.id)), state.bait);
  }
  [['sel-rod', 'rod'], ['sel-bait', 'bait']].forEach(([id, k]) => $(id).onchange = e => {
    if (game.fs.phase !== 'idle') { renderEquip(); return; } state[k] = e.target.value; save();
  });
  // 図鑑: 場所で絞り込み、魚のイラストのカードを並べる。カードを押すとくわしい情報
  let bookLoc = 'all';
  function renderBook() {
    const list = $('book-list'); list.innerHTML = '';
    const bar = document.createElement('div'); bar.className = 'book-filter';
    [['all', 'すべて'], ...D.LOCATIONS.map(l => [l.id, l.name])].forEach(([id, nm]) => {
      const fishes = D.FISH.filter(f => id === 'all' || f.locs.includes(id)), got = fishes.filter(f => state.book[f.id]).length;
      const b = document.createElement('button'); b.className = 'chip' + (bookLoc === id ? ' on' : ''); b.textContent = `${nm} ${got}/${fishes.length}`;
      b.onclick = () => { bookLoc = id; renderBook(); }; bar.appendChild(b);
    });
    list.appendChild(bar);
    const grid = document.createElement('div'); grid.className = 'book-grid'; list.appendChild(grid);
    D.FISH.filter(f => bookLoc === 'all' || f.locs.includes(bookLoc)).forEach(f => {
      const e = state.book[f.id], d = document.createElement('div'), no = D.FISH.indexOf(f) + 1;
      d.className = 'book-card rarity-' + f.rarity + (e ? '' : ' unknown');
      d.innerHTML = `<div class="bk-no">No.${no}</div><div class="bk-art">${fishSvg(f, !e)}</div><div class="bk-name"></div>`;
      d.querySelector('.bk-name').innerHTML = e ? f.name + ' ' + rarBadge(f.rarity) : '？？？';
      d.onclick = () => {
        const open = d.classList.toggle('open'), info = d.querySelector('.bk-info');
        if (!open) { if (info) info.remove(); return; }
        const p = document.createElement('div'); p.className = 'bk-info';
        p.textContent = e ? `${f.sci} / 釣った数 ${e.count} / 最大 ${e.maxSize}cm（${f.size[0]}〜${f.size[1]}cm） / ${names(f.locs, D.LOCATIONS)} / 時間 ${names(f.times, D.TIMES)} / 天気 ${names(f.weather, D.WEATHERS)}`
          : `まだ釣っていない。場所: ${names(f.locs, D.LOCATIONS)} / 時間 ${names(f.times, D.TIMES)}`;
        d.appendChild(p);
      };
      grid.appendChild(d);
    });
  }
  function renderShop() {
    $('shop-list').innerHTML = '';
    { const d = document.createElement('div'); d.className = 'card'; d.textContent = `[乗り物] バイク — 走って移動が速くなる。一度買えばどのエリアでも使える（ホテルの横に止まっている）。`;
      const b = document.createElement('button'); b.textContent = state.ownedBike ? '所持済み' : C.BIKE_PRICE + 'コイン'; b.disabled = state.ownedBike || state.coins < C.BIKE_PRICE;
      b.onclick = () => { if (C.buyBike(state)) { save(); renderAll(); renderHud(); say('バイクを買った！ ホテルの横に止めてある', 5); } };
      d.appendChild(b); $('shop-list').appendChild(d); }
    // ウェア（服）: 部位ごとに並べる。買ったらバッグの「服」かクローゼットで着がえ
    ['hat', 'top', 'bottom', 'shoes'].forEach(slot => D.CLOTHES.filter(c => c.slot === slot && c.price > 0).forEach(c => {
      const d = document.createElement('div'); d.className = 'card'; const sw = document.createElement('span'); sw.className = 'bag-chip'; sw.style.display = 'inline-block'; sw.style.marginRight = '6px'; sw.style.background = '#' + c.color.toString(16).padStart(6, '0');
      d.appendChild(sw); d.appendChild(document.createTextNode(`[ウェア・${D.SLOT_NAME[slot]}] ${c.name} `));
      const owned = state.ownedClothes.includes(c.id), b = document.createElement('button'); b.textContent = owned ? '所持済み' : c.price + 'コイン'; b.disabled = owned || state.coins < c.price;
      b.onclick = () => { if (C.buyCloth(state, c.id)) { C.wear(state, c.id); save(); renderAll(); renderHud(); say(c.name + ' を買って着てみた！', 4); } };
      d.appendChild(b); $('shop-list').appendChild(d); }));
    // ルアーは種類ごとに1枚にまとめ、色ごとのボタンで買う
    D.BAITS.filter(b => b.kind === 'lure' && b.family === b.id).forEach(base => {
      const d = document.createElement('div'); d.className = 'card';
      d.classList.add('shop-item'); d.innerHTML = `<div class="si-icon">${Ic.lure(base.id, base.hex)}</div><div class="si-text"><div class="si-name">[ルアー] ${base.name}</div><div class="si-desc">対応サイズ ${base.size} — ${base.desc}</div></div>`;
      const row = document.createElement('div'); row.className = 'colors';
      D.BAITS.filter(x => x.family === base.id).forEach(it => {
        const owned = state.ownedBaits.includes(it.id), b = document.createElement('button');
        b.className = 'color-btn'; b.innerHTML = `${Ic.lure(it.family, it.hex)}<span>${it.colorName}<br><small>${owned ? '所持済み' : it.price + 'コイン'}</small></span>`;
        b.disabled = owned || state.coins < it.price; b.onclick = () => { if (C.buy(state, 'bait', it.id)) { Sfx.coin(); save(); renderAll(); renderHud(); } };
        row.appendChild(b);
      });
      d.appendChild(row); $('shop-list').appendChild(d);
    });
    [['rod', D.RODS], ['reel', D.REELS], ['bait', D.BAITS.filter(b => b.kind !== 'lure')]].forEach(([kind, list]) => list.forEach(it => {
      if (kind === 'reel' && !it.price) return;
      const owned = (kind === 'rod' ? state.ownedRods : kind === 'reel' ? state.ownedReels : state.ownedBaits).includes(it.id);
      const d = document.createElement('div'); d.className = 'card shop-item' + (it.rarity ? ' r-' + it.rarity : '');
      const icon = kind === 'rod' ? Ic.rod(it) : kind === 'reel' ? Ic.reel(it) : Ic.bait(it.id);
      const stat = kind === 'rod' ? `パワー ${'▮'.repeat(it.power)}${it.rarity !== 'common' ? '・大物ファイト ' + '★'.repeat({ uncommon: 1, rare: 2, epic: 3, legendary: 4 }[it.rarity]) : ''}` : kind === 'reel' ? `巻き ${Math.round(it.gear * 100)}%${it.drag ? '・切れにくさ +' + Math.round(it.drag * 100) + '%' : ''}` : '対応サイズ ' + it.size;
      d.innerHTML = `<div class="si-icon">${icon}</div><div class="si-text"><div class="si-name">[${kind === 'rod' ? '竿' : kind === 'reel' ? 'リール' : '餌'}] ${it.name} ${it.rarity ? rarBadge(it.rarity) : ''}</div><div class="si-desc">${stat} — ${it.desc}</div></div>`;
      const b = document.createElement('button'); b.textContent = owned ? '所持済み' : it.price + 'コイン';
      b.disabled = owned || state.coins < it.price; b.onclick = () => { if (C.buy(state, kind, it.id)) { if (kind === 'reel') state.reel = it.id; if (kind === 'rod') state.rod = it.id; Sfx.coin(); save(); renderAll(); renderHud(); } };
      d.appendChild(b); $('shop-list').appendChild(d);
    }));
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x === b));
    ['equip', 'book', 'shop'].forEach(t => $('tab-' + t).hidden = t !== b.dataset.tab);
  });
  // ---------- バッグ（所持品をカテゴリーごとに見る・装備する）----------
  let bagTab = 'rod';
  const BAG_TABS = [['rod', '竿'], ['reel', 'リール'], ['bait', '餌'], ['lure', 'ルアー'], ['wear', '服'], ['fish', 'クーラーの魚']];
  function renderBag() {
    const tabs = $('bag-tabs'), body = $('bag-body'); tabs.innerHTML = ''; body.innerHTML = '';
    BAG_TABS.forEach(([id, label]) => { const b = document.createElement('button'); b.textContent = label; b.classList.toggle('active', id === bagTab); b.onclick = () => { bagTab = id; renderBag(); }; tabs.appendChild(b); });
    const idle = game.fs.phase === 'idle';
    const item = (text, equipped, chip, onclick, icon, rar) => { const b = document.createElement('button'); b.className = 'bag-item' + (equipped ? ' equipped' : '') + (rar ? ' r-' + rar : '');
      if (icon) { const s = document.createElement('span'); s.className = 'si-icon'; s.innerHTML = icon; b.appendChild(s); }
      else if (chip) { const c = document.createElement('span'); c.className = 'bag-chip'; c.style.background = chip; b.appendChild(c); }
      const t = document.createElement('span'); t.className = 'bi-text'; t.innerHTML = (rar ? text.replace(/(<br>|$)/, ' ' + rarBadge(rar) + '$1') : text) + (equipped ? '　<b class="eq">装備中</b>' : ''); b.appendChild(t); b.onclick = onclick; body.appendChild(b); };
    if (bagTab === 'rod') D.RODS.filter(r => state.ownedRods.includes(r.id)).forEach(r => item(r.name + '<br><small>パワー ' + '▮'.repeat(r.power) + ' — ' + r.desc + '</small>', state.rod === r.id, null, () => { if (!idle) return; state.rod = r.id; save(); renderBag(); }, Ic.rod(r), r.rarity));
    else if (bagTab === 'reel') D.REELS.filter(r => state.ownedReels.includes(r.id)).forEach(r => item(r.name + '<br><small>巻き ' + Math.round(r.gear * 100) + '%' + (r.drag ? '・切れにくさ +' + Math.round(r.drag * 100) + '%' : '') + ' — ' + r.desc + '</small>', state.reel === r.id, null, () => { if (!idle) return; state.reel = r.id; save(); renderBag(); }, Ic.reel(r), r.rarity));
    else if (bagTab === 'bait') D.BAITS.filter(b => b.kind === 'bait' && state.ownedBaits.includes(b.id)).forEach(b => item(b.name + '<br><small>対応サイズ ' + b.size + ' — ' + b.desc + '</small>', state.bait === b.id, null, () => { if (idle) setBait(b.id); renderBag(); }, Ic.bait(b.id)));
    else if (bagTab === 'lure') D.BAITS.filter(b => b.kind === 'lure' && state.ownedBaits.includes(b.id)).forEach(b => item(b.name + '<br><small>対応サイズ ' + b.size + '</small>', state.bait === b.id, b.hex, () => { if (idle) setBait(b.id); renderBag(); }, Ic.lure(b.family, b.hex)));
    else if (bagTab === 'wear') {
      ['hat', 'top', 'bottom', 'shoes'].forEach(slot => { const h = document.createElement('h3'); h.textContent = D.SLOT_NAME[slot]; h.style.margin = '8px 0 2px'; body.appendChild(h);
        D.CLOTHES.filter(c => c.slot === slot && state.ownedClothes.includes(c.id)).forEach(c => item(c.name, state.outfit[slot] === c.id, c.color != null ? '#' + c.color.toString(16).padStart(6, '0') : null, () => { if (C.wear(state, c.id)) { save(); renderBag(); } })); });
    }
    else {
      if (!state.cooler.length) body.textContent = 'クーラーは空です。';
      const by = {}; state.cooler.forEach(c => { (by[c.id] = by[c.id] || []).push(c.size); });
      Object.keys(by).forEach(id => { const f = C.byId(D.FISH, id), d = document.createElement('div'); d.className = 'card'; d.textContent = f.name + ' × ' + by[id].length + '（' + by[id].map(s => s + 'cm').join('、') + '）'; body.appendChild(d); });
    }
    if (!body.children.length) body.textContent = 'まだ持っていません。';
    if (!idle && bagTab !== 'fish') { const n = document.createElement('p'); n.textContent = '※ 釣り中は持ち替えられません'; body.prepend(n); }
  }
  $('btn-bag').onclick = () => { if (!paused()) { renderBag(); $('bag-overlay').hidden = false; } };
  $('btn-bag-close').onclick = () => { $('bag-overlay').hidden = true; };
  function openMenu(tab, shopMode) {
    if (!$('banner').hidden) return; renderAll(); $('tab-btn-shop').hidden = !shopMode;
    const t = tab || 'equip'; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x.dataset.tab === t));
    ['equip', 'book', 'shop'].forEach(k => $('tab-' + k).hidden = k !== t); $('menu').hidden = false;
  }
  $('btn-menu').onclick = () => openMenu('equip', false);
  $('btn-shop').onclick = () => { if (!paused() && game.fs.phase === 'idle') openMenu('shop', true); };
  $('btn-menu-close').onclick = () => { $('menu').hidden = true; };
  $('btn-board').onclick = toggleBoat;

  function renderHud() {
    const p = C.progress(state);
    $('area').textContent = game.area.name;
    $('datetime').textContent = `Day ${state.day} ${C.clockText(state)}（${C.byId(D.TIMES, state.time).name}）`;
    $('env').textContent = C.byId(D.WEATHERS, state.weather).name;
    $('cooler').textContent = 'クーラー ' + state.cooler.length + '匹';
    $('coins').textContent = state.coins + ' コイン'; $('progress').textContent = `図鑑 ${p.caught}/${p.total}`;
    const ev = state.event, el = $('event-hud');
    if (!ev) { el.hidden = true; return; }
    const rows = Tn.ranking(ev), me = rows.find(r => r.isPlayer), unit = ev.kind === 'count' ? '匹' : '点';
    const remain = Math.max(0, (ev.end - state.clock) * C.DAY_SECONDS / 24), mm = Math.floor(remain / 60), ss = String(Math.floor(remain % 60)).padStart(2, '0');
    el.hidden = false;
    el.textContent = `🏆 ${Wd.areas[ev.area].name} ${Tn.KIND_NAME[ev.kind]}  残り ${mm}:${ss}  あなた ${me.rank}位（${me.score}${unit}） / 1位 ${rows[0].name} ${rows[0].score}${unit}` + (game.area.id !== ev.area ? '  ※会場外（記録されません）' : '');
  }
  function renderAll() { renderHud(); renderEquip(); renderBook(); renderShop(); }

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
    g.font = 'bold 15px sans-serif'; g.textAlign = 'center'; g.lineWidth = 3; g.strokeStyle = 'rgba(0,0,0,.6)';
    [['たるむ', 30, '#9cc3ff'], ['巻きすぎ', 310, '#ff9c9c']].forEach(([t, x, c]) => { g.strokeText(t, x, 195); g.fillStyle = c; g.fillText(t, x, 195); });
  }

  // 画面の状態（ボタンの文言など）
  function updateUi() {
    const fs = game.fs, fishing = fs.phase !== 'idle';
    $('btn-action').classList.toggle('reeling', fishing);
    // 「なげる」ボタンは、水辺（竿の届く範囲に水がある場所）にいるときだけ表示。釣り中はリールのボタンとして常に表示
    let water = game.big || !!game.boat;
    if (!water && !game.riding) { const rg = 3 + C.rodOf(state).power; for (let k = 0; k < 16 && !water; k++) { const a = k * Math.PI / 8; if (game.area.findCastTarget(game.x, game.y, { x: Math.cos(a), y: Math.sin(a) }, rg)) water = true; } }
    $('btn-action').hidden = !fishing && !water; game.farWater = !fishing && !water;
    $('pad-label').textContent = fishing ? 'まわす' : 'なげる';
    const b = nearestBoat(); $('btn-board').hidden = fishing || game.riding || !(game.boat || b || game.big);
    $('btn-bike').hidden = fishing || !state.ownedBike || !(game.riding || nearBike()); $('btn-bike').textContent = game.riding ? 'バイクをおりる' : 'バイクにのる';
    $('btn-board').textContent = game.big ? 'もどる（港へ）' : game.boat ? 'おりる' : 'のる';
    const home = game.area.counter; $('btn-counter').hidden = fishing || !home || Math.hypot(home.x - game.x, home.y - game.y) > T * 1.8;
    const bd = game.area.bulletin; $('btn-bulletin').hidden = fishing || !bd || Math.hypot((bd.c + 0.5) * T - game.x, (bd.r + 0.5) * T - game.y) > T * 2.6;
    const sp = game.area.shopCounter; $('btn-shop').hidden = fishing || !sp || Math.hypot(sp.x - game.x, sp.y - game.y) > T * 1.8;
    const spot = nearSpot(); $('btn-interact').hidden = fishing || !spot || !$('banner').hidden; if (spot) $('btn-interact').textContent = spot.label;
    const bt = C.byId(D.BAITS, state.bait); $('bait-bar').hidden = fishing;
    $('btn-kind').textContent = (bt.kind === 'lure' ? 'ルアー：' : '餌：') + bt.name; $('btn-kind').classList.toggle('lure', bt.kind === 'lure');
    $('btn-bulletin').textContent = state.ad ? '掲示板（新着！）' : '掲示板';
    $('meters').hidden = fs.phase !== 'fight'; $('arch').hidden = fs.phase !== 'fight';
    if (fs.phase === 'fight') { drawArch(fs.tension); $('bar-dist').style.width = Math.max(0, 100 - (fs.fishDist / fs.maxDist) * 100) + '%'; }
    if (fishing) say(fs.msg + (C.isNight(state) ? '　🌙 夜：終わったらホテルへ' : ''), 1); else if (msgTimer <= 0) $('message').textContent = '';
    game.aim = null;
    if (!fishing) { const tg = game.area.findCastTarget(game.x, game.y, aimDir(), 3 + C.rodOf(state).power, game.big); if (tg) game.aim = tg; }
  }

  // ---------- ループ ----------
  let cv = $('world'), ctx = null;
  try { use3d = !!R3 && R3.init(cv); } catch (e) { console.warn('3D unavailable, using 2D', e); use3d = false; }
  if (!use3d) { const n = cv.cloneNode(false); cv.parentNode.replaceChild(n, cv); cv = n; ctx = cv.getContext('2d'); }
  function resize() { const d = devicePixelRatio || 1; if (use3d) R3.resize(innerWidth, innerHeight, d); else { cv.width = innerWidth * d; cv.height = innerHeight * d; } }
  addEventListener('resize', resize); resize();
  // カメラ操作（原神風）: 画面のどこかをドラッグすると、キャラの周りをカメラが回る（左右=向き、上下=見下ろし/見上げ）。
  // カメラは勝手には回らない。キャラは歩く向きを向き、キャストするときだけカメラの正面を向く。Q/E でも回せる。
  if (use3d) {
    let od = null, lx = 0, ly = 0;
    cv.addEventListener('wheel', e => { e.preventDefault(); R3.zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    const touches = new Map(); let pinch = 0;
    cv.addEventListener('pointerdown', e => { touches.set(e.pointerId, [e.clientX, e.clientY]); }, true);
    cv.addEventListener('pointermove', e => { if (!touches.has(e.pointerId)) return; touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [p, q] = [...touches.values()], d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (pinch) R3.zoom(pinch / d); pinch = d; } }, true);
    const tEnd = e => { touches.delete(e.pointerId); pinch = 0; }; cv.addEventListener('pointerup', tEnd, true); cv.addEventListener('pointercancel', tEnd, true);
    document.addEventListener('pointerdown', () => Sfx.unlock(), true); document.addEventListener('keydown', () => Sfx.unlock(), true);
    $('showoff').addEventListener('pointerdown', () => { if (game.showoff && game.showoff.t > 0.9) endShowoff(); });
    cv.addEventListener('pointerdown', e => { if (game.showoff && game.showoff.t > 0.9) { endShowoff(); return; } if (paused() || od !== null) return; od = e.pointerId; lx = e.clientX; ly = e.clientY; cv.setPointerCapture(e.pointerId); });
    cv.addEventListener('pointermove', e => { if (e.pointerId !== od) return; R3.orbit(-(e.clientX - lx) * 0.0055, (e.clientY - ly) * 0.0045); lx = e.clientX; ly = e.clientY; });
    const end = e => { if (e.pointerId === od) od = null; }; cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }
  let last = performance.now(), hudT = 0, miniT = 0, t0 = last;
  function frame(now) {
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
    if (!paused()) update(dt);
    try { if (use3d) R3.render(game, state, (now - t0) / 1000, dt); else R.draw(ctx, cv.width, cv.height, devicePixelRatio || 1, game, state, (now - t0) / 1000); }
    catch (e) { if (!frame.err) { frame.err = true; console.error(e); document.title = 'ERR ' + e.message; } }
    miniT -= dt; if (miniT <= 0) { drawMinimap(); miniT = 0.1; }
    if (!$('map-overlay').hidden) drawMap();
    requestAnimationFrame(frame);
  }
  let sfxPhase = 'idle';
  function update(dt) {
    msgTimer -= dt;
    if (game.fs.phase === 'retrieve' && sfxPhase === 'idle') { Sfx.cast(); setTimeout(() => Sfx.splash(false), 650); }
    if (use3d && (keys.has('q') || keys.has('e'))) { R3.orbit(((keys.has('e') ? 1 : 0) - (keys.has('q') ? 1 : 0)) * 1.8 * dt, 0); }
    if (game.fs.phase === 'idle') game.reelV = 0;
    const ev = C.tick(state, dt); if (ev.slotChanged) { save(); if (state.ad) say('ホテルの掲示板に新しい広告が出た！', 5); }
    if (state.event) { Tn.tickBots(state.event, state.clock); if (state.clock >= state.event.end) finishEvent(); }
    const nt = Fl.night(flow, state, game.showoff ? 'showoff' : game.fs.phase === 'idle' ? null : game.fs.phase, dt);
    if (nt === 'warn' && !game.area.interior) say('もうすぐ夜（19:00）。夜になるとホテルに戻るよ', 5);
    else if (nt === 'grace') say(game.fs.phase === 'fight' ? '夜になった！ この魚を釣り上げたらホテルに戻ろう' : '夜になった！ ラインを巻き終えたらホテルに戻ろう', 5);
    else if (nt === 'home') { const was = game.fs.phase; goToHotel(); if (was === 'retrieve') say('夜になったのでラインを巻き上げて戻った', 4); return; }
    if (Fl.autosave(flow, dt)) save();
    move(dt); // 釣り中・見せびらかし中は動かない（GamePlayer が歩きモーションも止める）
    if (game.showoff) { game.showoff.t += dt; if (game.showoff.t > 4.5) endShowoff(); }
    else if (game.fs.phase !== 'idle') {
      const v = reelSpeed(dt); game.reelV = v; F.update(game.fs, state, v, dt);
      if (game.fs.phase === 'fight' && sfxPhase === 'retrieve') Sfx.hit();
      game.reelAcc = (game.reelAcc || 0) + v * dt * 6; if (game.reelAcc > 1) { game.reelAcc = 0; Sfx.reel(v); }
      if (game.fs.phase === 'done') finishFishing();
    }
    game.area.waypoints.forEach(w => { if (!state.waypoints.includes(w.id) && Math.hypot(w.x - game.x, w.y - game.y) < T * 2.5) { state.waypoints.push(w.id); save(); say(`ワープポイント「${w.name}」を解放！ 地図からワープできる`, 4); } });
    sfxPhase = game.fs.phase;
    Sfx.ambient(game.area.interior ? null : { stream: 'river', biglake: 'wind', amazon: 'jungle', sand: 'waves', tropical: 'waves', rocks: 'surf', harbor: 'harbor' }[game.area.id]);
    hudT -= dt; if (hudT <= 0) { renderHud(); hudT = 0.25; }
    updateUi();
  }

  bindStick(); bindPad(); renderAll();
  say('スティックで移動して、水辺でなげよう！ 左上の地図からエリアへワープできる', 7);
  requestAnimationFrame(frame);
  window.__game = { game, state: () => state, switchArea, startShowoff, finishEvent: () => finishEvent(), startEvent: () => startEvent() };
})();
