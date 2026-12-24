// メニュー（装備・図鑑・ショップ）、バッグ、餌⇄ルアーの切り替えボタン
(function (root) {
  root.GameUI.menu = app => {
    const D = root.GameData, C = root.GameCore, Q = root.GameQuest, Ic = root.GameIcons;
    const { $, rarBadge, names, fishSvg, Sfx } = root.GameUI.common;
    const game = app.game, idle = () => game.fs.phase === 'idle';

    // ---------- 餌 ⇄ ルアー の切り替え（持っている中から選ぶ）----------
    const baitKind = () => C.byId(D.BAITS, app.state.bait).kind;
    const ownedOf = k => D.BAITS.filter(b => b.kind === k && C.baitUsable(app.state, b.id));
    function setBait(id) { const state = app.state, k = C.byId(D.BAITS, id).kind; state.bait = id; (state.lastBait = state.lastBait || {})[k === 'lure' ? 'lure' : 'bait'] = id; app.save(); app.renderHud(); }
    $('btn-kind').onclick = () => {
      if (app.paused() || !idle()) return;
      const to = baitKind() === 'lure' ? 'bait' : 'lure', list = ownedOf(to);
      if (!list.length) { app.say((to === 'lure' ? 'ルアー' : '餌') + 'をまだ持っていない（メニューのショップで買える）'); return; }
      const last = (app.state.lastBait || {})[to === 'lure' ? 'lure' : 'bait']; setBait(list.some(b => b.id === last) ? last : list[0].id);
      app.say(C.byId(D.BAITS, app.state.bait).name + ' に切り替えた');
    };
    $('btn-next').onclick = () => {
      if (app.paused() || !idle()) return;
      const list = ownedOf(baitKind()); if (list.length < 2) { app.say('同じ種類で他に持っているものがない'); return; }
      setBait(list[(list.findIndex(b => b.id === app.state.bait) + 1) % list.length].id); app.say(C.byId(D.BAITS, app.state.bait).name + ' に切り替えた');
    };

    // ---------- 装備: 今の竿・リール・餌（ルアー）・服をカードで見せ、「かえる」でバッグのそのタブを開く ----------
    function renderEquip() {
      const s = app.state, rod = C.byId(D.RODS, s.rod), reel = C.byId(D.REELS, s.reel), bait = C.byId(D.BAITS, s.bait), lure = bait.kind === 'lure';
      const wear = ['hat', 'top', 'bottom', 'shoes'].map(k => C.byId(D.CLOTHES, s.outfit[k])).filter(c => c && c.style !== 'none').map(c => c.name).join('・');
      const rows = [
        ['ロッド', Ic.rod(rod), rod.name + (rod.rarity ? ' ' + rarBadge(rod.rarity) : ''), 'パワー ' + '▮'.repeat(rod.power) + ' — ' + rod.desc, 'rod'],
        ['リール', Ic.reel(reel), reel.name, '巻き ' + Math.round(reel.gear * 100) + '%' + (reel.drag ? '・切れにくさ +' + Math.round(reel.drag * 100) + '%' : '') + ' — ' + reel.desc, 'reel'],
        [lure ? 'ルアー' : '餌', lure ? Ic.lure(bait.family, bait.hex) : Ic.bait(bait.id), bait.name, '対応サイズ ' + bait.size + (lure ? ' — 一定の速さで巻く' : ' — 止めて待つと食いつきやすい'), lure ? 'lure' : 'bait'],
        ['服', '', wear || 'なし', '着がえはバッグの「服」かホテルの部屋のクローゼットで', 'wear']];
      const body = $('equip-body'); body.innerHTML = '';
      rows.forEach(([kind, icon, name, desc, tab]) => {
        const d = document.createElement('div'); d.className = 'eq-card';
        d.innerHTML = `<div class="eq-kind">${kind}</div><div class="eq-icon">${icon}</div><div class="eq-text"><b>${name}</b><small>${desc}</small></div>`;
        const b = document.createElement('button'); b.textContent = 'かえる'; b.onclick = () => { $('menu').hidden = true; openBag(tab, 'equip'); }; d.appendChild(b); body.appendChild(d);
      });
    }

    // ---------- 図鑑: 表紙（全国図鑑とエリアごとの図鑑。埋めた割合つき）→ 選んだ図鑑の魚のカード。カードを押すとくわしい情報 ----------
    let bookLoc = null;   // null は表紙
    const BOOKS = () => [['all', '全国図鑑'], ...D.LOCATIONS.map(l => [l.id, l.name + 'の図鑑'])];
    const bookStat = id => { const fishes = D.FISH.filter(f => id === 'all' || f.locs.includes(id)), got = fishes.filter(f => app.state.book[f.id]).length;
      return { got, all: fishes.length, pct: fishes.length ? Math.floor(got / fishes.length * 100) : 0 }; };   // 全部そろうまで100%にしない
    function renderCover(list) {
      const cv = document.createElement('div'); cv.className = 'book-cover';
      BOOKS().forEach(([id, nm]) => { const st = bookStat(id), b = document.createElement('button'); b.className = 'bc-book' + (id === 'all' ? ' bc-all' : ''); b.dataset.loc = id;
        b.innerHTML = `<span class="bc-name">${nm}</span><b class="bc-pct">${st.pct}%</b><small>${st.got} / ${st.all}</small><i class="bc-bar"><i style="width:${st.pct}%"></i></i>`;
        b.onclick = () => { Sfx.click(); bookLoc = id; renderBook(); $('menu-main').scrollTop = 0; }; cv.appendChild(b); });
      { const got = D.NUSHI.list.filter(n => (app.state.nushi || {})[n.id]).length, b = document.createElement('button'); b.className = 'bc-book bc-nushi'; b.dataset.loc = 'nushi';
        b.innerHTML = `<span class="bc-name">👑 主の図鑑</span><b class="bc-pct">${got} / ${D.NUSHI.list.length}</b><small>エリアの主（ぬし）</small>`;
        b.onclick = () => { Sfx.click(); bookLoc = 'nushi'; renderBook(); $('menu-main').scrollTop = 0; }; cv.appendChild(b); }
      list.appendChild(cv);
    }
    // 主の図鑑（#20）: 釣った主は名前・大きさ・日。まだの主はシルエットと、うわさで分かったヒント
    function renderNushi(list) {
      const s = app.state, rum = Q.nushiRumors(s), grid = document.createElement('div'); grid.className = 'book-grid'; list.appendChild(grid);
      D.NUSHI.list.forEach(n => {
        const e = (s.nushi || {})[n.id], f = C.byId(D.FISH, n.base), r = rum.find(x => x.nushi === n), d = document.createElement('div');
        d.className = 'book-card rarity-legendary' + (e ? '' : ' unknown');
        d.innerHTML = `<div class="bk-no">${C.byId(D.LOCATIONS, n.loc).name}</div><div class="bk-art">${fishSvg(f, !e)}</div><div class="bk-name"></div><div class="bk-info"></div>`;
        d.querySelector('.bk-name').textContent = e ? n.name : '？？？';
        d.querySelector('.bk-info').textContent = e ? `${e.size}cm / Day ${e.day} に釣った / 称号「${n.title}」` : r && r.hints.length ? 'うわさ: ' + r.hints.join('、') : C.areaUnlocked(s, n.loc) ? 'うわさはまだない' : 'まだ行けないエリア';
        grid.appendChild(d);
      });
    }
    function renderBook() {
      const list = $('book-list'); list.innerHTML = '';
      if (!bookLoc) { renderCover(list); return; }
      const state = app.state, st = bookStat(bookLoc), bar = document.createElement('div'); bar.className = 'book-filter';
      const back = document.createElement('button'); back.className = 'chip'; back.id = 'btn-book-cover'; back.textContent = '‹ 表紙'; back.onclick = () => { bookLoc = null; renderBook(); };
      const t = document.createElement('b'); t.textContent = bookLoc === 'nushi' ? '主の図鑑' : `${BOOKS().find(x => x[0] === bookLoc)[1]}　${st.got} / ${st.all}（${st.pct}%）`;
      bar.append(back, t); list.appendChild(bar);
      if (bookLoc === 'nushi') { renderNushi(list); return; }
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

    // ---------- ショップ ----------
    function renderShop() {
      const state = app.state, bought = () => { app.save(); renderAll(); };
      $('shop-list').innerHTML = '';
      // ウェア（服）: 部位ごとに並べる。買ったらバッグの「服」かクローゼットで着がえ
      ['hat', 'top', 'bottom', 'shoes'].forEach(slot => D.CLOTHES.filter(c => c.slot === slot && c.price > 0).forEach(c => {
        const d = document.createElement('div'); d.className = 'card'; const sw = document.createElement('span'); sw.className = 'bag-chip'; sw.style.display = 'inline-block'; sw.style.marginRight = '6px'; sw.style.background = '#' + c.color.toString(16).padStart(6, '0');
        d.appendChild(sw); d.appendChild(document.createTextNode(`[ウェア・${D.SLOT_NAME[slot]}] ${c.name} `));
        const owned = state.ownedClothes.includes(c.id), b = document.createElement('button'); b.textContent = owned ? '所持済み' : c.price + 'コイン'; b.disabled = owned || state.coins < c.price;
        b.onclick = () => { if (C.buyCloth(state, c.id)) { C.wear(state, c.id); bought(); app.say(c.name + ' を買って着てみた！', 4); } };
        d.appendChild(b); $('shop-list').appendChild(d); }));
      // ルアーは種類ごとに1枚にまとめ、色ごとのボタンで買う
      D.BAITS.filter(b => b.kind === 'lure' && b.family === b.id).forEach(base => {
        const d = document.createElement('div'); d.className = 'card';
        d.classList.add('shop-item'); d.innerHTML = `<div class="si-icon">${Ic.lure(base.id, base.hex)}</div><div class="si-text"><div class="si-name">[ルアー] ${base.name}</div><div class="si-desc">対応サイズ ${base.size} — ${base.desc}</div></div>`;
        const row = document.createElement('div'); row.className = 'colors';
        D.BAITS.filter(x => x.family === base.id).forEach(it => {
          const owned = state.ownedBaits.includes(it.id), b = document.createElement('button');
          b.className = 'color-btn'; b.innerHTML = `${Ic.lure(it.family, it.hex)}<span>${it.colorName}<br><small>${owned ? '所持済み' : it.price + 'コイン'}</small></span>`;
          b.disabled = owned || state.coins < it.price; b.onclick = () => { if (C.buy(state, 'bait', it.id)) { Sfx.coin(); bought(); } };
          row.appendChild(b);
        });
        d.appendChild(row); $('shop-list').appendChild(d);
      });
      D.BAITS.filter(b => C.finiteBait(b)).forEach(it => {   // 餌は10個・100個の単位で買う（1種類999個まで）
        const d = document.createElement('div'), have = C.baitLeft(state, it.id); d.className = 'card shop-item';
        d.innerHTML = `<div class="si-icon">${Ic.bait(it.id)}</div><div class="si-text"><div class="si-name">[餌] ${it.name}　<small>持っている ${have} / ${C.BAIT_MAX}</small></div><div class="si-desc">${it.desc} 釣れるたびに1個減る。</div></div>`;
        const row = document.createElement('div'); row.className = 'colors';
        [10, 100].forEach(n => { const b = document.createElement('button'), cost = C.baitPrice(it, n); b.textContent = `${n}個 ${cost}コイン`; b.disabled = state.coins < cost || have + n > C.BAIT_MAX;
          b.onclick = () => { if (C.buyBait(state, it.id, n)) { Sfx.coin(); bought(); } }; row.appendChild(b); });
        d.appendChild(row); $('shop-list').appendChild(d);
      });
      [['rod', D.RODS], ['reel', D.REELS]].forEach(([kind, list]) => list.forEach(it => {
        if (kind === 'reel' && !it.price) return;
        const owned = (kind === 'rod' ? state.ownedRods : kind === 'reel' ? state.ownedReels : state.ownedBaits).includes(it.id);
        const d = document.createElement('div'); d.className = 'card shop-item' + (it.rarity ? ' r-' + it.rarity : '');
        const icon = kind === 'rod' ? Ic.rod(it) : kind === 'reel' ? Ic.reel(it) : Ic.bait(it.id);
        const stat = kind === 'rod' ? `パワー ${'▮'.repeat(it.power)}${it.rarity !== 'common' ? '・大物ファイト ' + '★'.repeat({ uncommon: 1, rare: 2, epic: 3, legendary: 4 }[it.rarity]) : ''}` : kind === 'reel' ? `巻き ${Math.round(it.gear * 100)}%${it.drag ? '・切れにくさ +' + Math.round(it.drag * 100) + '%' : ''}` : '対応サイズ ' + it.size;
        d.innerHTML = `<div class="si-icon">${icon}</div><div class="si-text"><div class="si-name">[${kind === 'rod' ? 'ロッド' : kind === 'reel' ? 'リール' : '餌'}] ${it.name} ${it.rarity ? rarBadge(it.rarity) : ''}</div><div class="si-desc">${stat} — ${it.desc}</div></div>`;
        const b = document.createElement('button'); b.textContent = owned ? '所持済み' : it.price + 'コイン';
        const need = kind === 'bait' ? 0 : C.rankReq(it), lock = !owned && C.anglerRank(state).rank < need; if (lock) b.textContent = `ランク${need}から`;
        b.disabled = owned || lock || state.coins < it.price; b.onclick = () => { if (C.buy(state, kind, it.id)) { if (kind === 'reel') state.reel = it.id; if (kind === 'rod') state.rod = it.id; Sfx.coin(); bought(); } };
        d.appendChild(b); $('shop-list').appendChild(d);
      }));
    }
    const VIEWS = ['equip', 'book', 'shop', 'records', 'help'];
    const showView = t => VIEWS.forEach(k => $('tab-' + k).hidden = k !== t);
    document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
      document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x === b)); showView(b.dataset.tab);
    });

    // ---------- バッグ（所持品をカテゴリーごとに見る・装備する）----------
    let bagTab = 'rod';
    const BAG_TABS = [['rod', 'ロッド'], ['reel', 'リール'], ['bait', '餌'], ['lure', 'ルアー'], ['wear', '服'], ['fish', 'クーラーの魚']];
    function renderBag() {
      const state = app.state, tabs = $('bag-tabs'), body = $('bag-body'); tabs.innerHTML = ''; body.innerHTML = '';
      BAG_TABS.forEach(([id, label]) => { const b = document.createElement('button'); b.textContent = label; b.classList.toggle('active', id === bagTab); b.onclick = () => { bagTab = id; renderBag(); }; tabs.appendChild(b); });
      const free = idle();
      const item = (text, equipped, chip, onclick, icon, rar) => { const b = document.createElement('button'); b.className = 'bag-item' + (equipped ? ' equipped' : '') + (rar ? ' r-' + rar : '');
        if (icon) { const s = document.createElement('span'); s.className = 'si-icon'; s.innerHTML = icon; b.appendChild(s); }
        else if (chip) { const c = document.createElement('span'); c.className = 'bag-chip'; c.style.background = chip; b.appendChild(c); }
        const t = document.createElement('span'); t.className = 'bi-text'; t.innerHTML = (rar ? text.replace(/(<br>|$)/, ' ' + rarBadge(rar) + '$1') : text) + (equipped ? '　<b class="eq">装備中</b>' : ''); b.appendChild(t); b.onclick = () => { onclick(); picked(); }; body.appendChild(b); };
      if (bagTab === 'rod') D.RODS.filter(r => state.ownedRods.includes(r.id)).forEach(r => item(r.name + '<br><small>パワー ' + '▮'.repeat(r.power) + ' — ' + r.desc + '</small>', state.rod === r.id, null, () => { if (!free) return; state.rod = r.id; app.save(); renderBag(); }, Ic.rod(r), r.rarity));
      else if (bagTab === 'reel') D.REELS.filter(r => state.ownedReels.includes(r.id)).forEach(r => item(r.name + '<br><small>巻き ' + Math.round(r.gear * 100) + '%' + (r.drag ? '・切れにくさ +' + Math.round(r.drag * 100) + '%' : '') + ' — ' + r.desc + '</small>', state.reel === r.id, null, () => { if (!free) return; state.reel = r.id; app.save(); renderBag(); }, Ic.reel(r), r.rarity));
      else if (bagTab === 'bait') D.BAITS.filter(b => b.kind === 'bait' && C.baitUsable(state, b.id)).forEach(b => item(b.name + (C.finiteBait(b) ? '　<b>×' + C.baitLeft(state, b.id) + '</b>' : '') + '<br><small>対応サイズ ' + b.size + ' — ' + b.desc + '</small>', state.bait === b.id, null, () => { if (free) setBait(b.id); renderBag(); }, Ic.bait(b.id)));
      else if (bagTab === 'lure') D.BAITS.filter(b => b.kind === 'lure' && state.ownedBaits.includes(b.id)).forEach(b => item(b.name + '<br><small>対応サイズ ' + b.size + '</small>', state.bait === b.id, b.hex, () => { if (free) setBait(b.id); renderBag(); }, Ic.lure(b.family, b.hex)));
      else if (bagTab === 'wear') {
        const gh = document.createElement('h3'); gh.textContent = '性別'; gh.style.margin = '8px 0 2px'; body.appendChild(gh);
        [['m', '男'], ['f', '女']].forEach(([g, label]) => item(label, state.gender === g, null, () => { state.gender = g; app.save(); renderBag(); }));
        ['hat', 'top', 'bottom', 'shoes'].forEach(slot => { const h = document.createElement('h3'); h.textContent = D.SLOT_NAME[slot]; h.style.margin = '8px 0 2px'; body.appendChild(h);
          D.CLOTHES.filter(c => c.slot === slot && state.ownedClothes.includes(c.id)).forEach(c => item(c.name, state.outfit[slot] === c.id, c.color != null ? '#' + c.color.toString(16).padStart(6, '0') : null, () => { if (C.wear(state, c.id)) { app.save(); renderBag(); } })); });
      }
      else {
        if (!state.cooler.length) body.textContent = 'クーラーは空です。';
        const by = {}; state.cooler.forEach(c => { (by[c.id] = by[c.id] || []).push(c.size); });
        Object.keys(by).forEach(id => { const f = C.byId(D.FISH, id), d = document.createElement('div'); d.className = 'card'; d.textContent = f.name + ' × ' + by[id].length + '（' + by[id].map(s => s + 'cm').join('、') + '）'; body.appendChild(d); });
      }
      if (!body.children.length) body.textContent = 'まだ持っていません。';
      if (!free && bagTab !== 'fish') { const n = document.createElement('p'); n.textContent = '※ 釣り中は持ち替えられません'; body.prepend(n); }
    }
    // tab を指定するとそのタブで開く（クローゼット → 'wear'）
    // from: メニューから開いたとき、閉じたらメニューに戻る（'equip'＝そうび画面 / 'hub'＝メニューの最初）
    let returnTo = null;
    function openBag(tab, from) { if (tab) bagTab = tab; returnTo = from || null; renderBag(); $('bag-overlay').hidden = false; }
    function backToMenu() { const to = returnTo; returnTo = null; $('bag-overlay').hidden = true; if (to) openMenu(to === 'equip' ? 'equip' : undefined); }
    // そうび画面の「かえる」から開いて1つ選んだら、すぐそうび画面に戻る（服は何枚か選ぶので、閉じたときに戻る）
    function picked() { if (returnTo === 'equip' && bagTab !== 'wear' && bagTab !== 'fish' && idle()) backToMenu(); }
    $('btn-bag').onclick = () => { if (!app.paused()) openBag(); };
    $('btn-bag-close').onclick = () => backToMenu();

    // ---------- メニュー（プロフィール＋タイル）----------
    const MI = root.GameUI.menuIcons, panel = $('menu-panel');
    const hex = n => '#' + n.toString(16).padStart(6, '0');
    function renderProfile() {
      const s = app.state, r = C.anglerRank(s), p = C.progress(s), hat = C.byId(D.CLOTHES, s.outfit.hat);
      const where = app.game.area ? app.game.area.name : '', nu = Q.nextUnlock(s), ti = Q.titles(s);
      $('menu-profile').innerHTML = `
        <div class="mp-left"><div class="mp-avatar">${MI.avatar(hat && hat.color != null ? hex(hat.color) : null)}</div><div class="mp-day">Day ${s.day}</div></div>
        <div class="mp-right">
          <div class="mp-name"><b></b><button id="btn-rename" aria-label="名前を変える">✎</button></div>
          <div class="mp-status">${where}にいる・${C.clockText(s)}</div>
          <div class="mp-row"><span>釣り人ランク</span><b class="mp-big">${r.rank}</b><span>世界ランク</span><b class="mp-big">${r.world}</b></div>
          <div class="mp-exp"><span>経験</span><div class="mp-bar"><i style="width:${r.next ? Math.round(r.cur / r.next * 100) : 100}%"></i></div><small>${r.waiting ? '昇格試験待ち（掲示板）' : r.next ? r.cur + ' / ' + r.next : 'MAX'}</small></div>
          <div class="mp-row"><span>魚図鑑</span><b>${p.caught} / ${p.total}</b></div>
          <div class="mp-row"><span>次のごほうび</span><b class="mp-next">${nu ? 'ランク' + nu.rank + '：' + nu.text : 'すべて手に入れた'}</b></div>
          ${ti.length ? `<div class="mp-row"><span>称号</span><b>${ti.join('・')}</b></div>` : ''}
          <div class="mp-row"><span>所持コイン</span><b>${s.coins.toLocaleString()}</b></div>
        </div>`;
      $('menu-profile').querySelector('.mp-name b').textContent = s.name || '釣り人';
      $('btn-rename').onclick = () => { const n = root.prompt('名前（12文字まで）', s.name || '釣り人'); if (n && n.trim()) { s.name = n.trim().slice(0, 12); app.save(); renderProfile(); } };
    }
    const close = () => { $('menu').hidden = true; };
    // タイル: view は同じ枠の中で開く、go は別の画面へ
    const TILES = [
      ['equip', 'そうび', { view: 'equip' }], ['book', '魚図鑑', { view: 'book' }], ['bag', 'バッグ', { go: () => openBag(null, 'hub') }], ['wear', '着がえ', { go: () => openBag('wear', 'hub') }],
      ['map', '地図', { go: () => app.openMap() }], ['cooler', 'クーラー', { go: () => openBag('fish', 'hub') }], ['records', '釣り記録', { view: 'records' }], ['help', '操作手順書', { view: 'help' }],
    ];
    TILES.forEach(([id, label, t]) => {
      const b = document.createElement('button'); b.className = 'tile'; b.id = 'tile-' + id; b.innerHTML = `${MI.ICON[id]}<span>${label}</span>`;
      b.onclick = () => { Sfx.click(); if (t.go) { close(); t.go(); } else openView(t.view, label); };
      $('menu-grid').appendChild(b);
    });
    function setMode(m) { panel.classList.remove('mode-hub', 'mode-view', 'mode-shop'); panel.classList.add('mode-' + m); $('menu-main').scrollTop = 0; }
    function openView(v, title) {
      if (v === 'records') renderRecords(); if (v === 'help') renderHelp(); if (v === 'book') { bookLoc = null; renderBook(); }
      $('menu-view-title').textContent = title; showView(v); setMode('view');
    }
    $('btn-menu-back').onclick = () => { renderProfile(); setMode('hub'); };

    function renderRecords() {
      const s = app.state, r = C.anglerRank(s), body = $('records-body');
      const RAR = ['common', 'uncommon', 'rare', 'epic', 'legendary'], byR = {}; RAR.forEach(k => byR[k] = { got: 0, all: 0 });
      D.FISH.forEach(f => { if (!byR[f.rarity]) return; byR[f.rarity].all++; if (s.book[f.id]) byR[f.rarity].got++; });
      const big = Object.keys(s.book).map(id => ({ f: C.byId(D.FISH, id), e: s.book[id] })).filter(x => x.f).sort((a, b) => b.e.maxSize - a.e.maxSize).slice(0, 5);
      body.innerHTML = `<div class="rec-stats">
          <div><span>釣った数</span><b>${r.caught}匹</b></div><div><span>釣った種類</span><b>${r.kinds}種</b></div>
          <div><span>釣り人ランク</span><b>${r.rank}</b></div><div><span>旅の日数</span><b>${s.day}日目</b></div></div>
        <h3>レア度ごとの図鑑</h3><div class="rec-rar">${RAR.filter(k => byR[k].all).map(k => `<div>${rarBadge(k)}<b>${byR[k].got} / ${byR[k].all}</b></div>`).join('')}</div>
        <h3>大物ランキング</h3>` + (big.length ? `<ol class="rec-big">${big.map(x => `<li><span class="rb-art">${fishSvg(x.f)}</span><span class="rb-name">${x.f.name} ${rarBadge(x.f.rarity)}</span><b>${x.e.maxSize}cm</b></li>`).join('')}</ol>` : '<p>まだ魚を釣っていない。</p>');
    }
    function renderHelp() {
      const G = [
        ['釣りの手順', [
          ['1. 水辺に立つ', '水の近くに行くと、右下に丸い「なげる」ボタンが出る'],
          ['2. なげる', 'カメラを水の方へ向けて「なげる」（Space）。カメラの正面へ飛ぶ'],
          ['3. さそう', 'ルアーは「まわす」ボタンを指で時計回りにぐるぐる回して、一定の速さで巻く（R、Shift+R で速く）。餌は止めて待つと食いつきやすい'],
          ['4. あわせる', '「コツン！」はまだ待つ。「いまだ！」と出たら、すぐに「あわせる！」（Space）。早すぎても遅すぎても逃げる'],
          ['5. 寄せる', '魚が暴れたらゆっくり、落ち着いたら速く巻く。逆U字ゲージの針が左右の端に行ったままだとラインが切れる'],
          ['6. 売る', '釣った魚はクーラーに入る。ホテルのカウンターで売るとコインになる']]],
        ['動かし方', [
          ['移動', '左のスティック（WASD・矢印キー）'],
          ['カメラ', '画面をドラッグで回す（Q / E）。2本の指でつまむ・広げると遠近が変わる（マウスはホイール）'],
          ['餌とルアー', '右下の「餌／ルアー」ボタンで切り替え、「つぎ」で種類をかえる'],
          ['建物・人・ボート', '近づくと右下にボタンが出る。ボートの乗り降りは「のる」「おりる」（B）'],
          ['バイク', 'ホテル前の駐輪場の自販機で買える（' + C.BIKE_PRICE.toLocaleString() + 'コイン）。近づいて「バイクにのる」。釣るときはおりる'],
          ['地図とワープ', '左上のミニマップをタップ（M）。見つけたワープポイントを2回押すと移動できる']]],
        ['1日の流れ', [
          ['夜', '19時になるとホテルに戻り、魚を売って朝まで休む'],
          ['掲示板', 'ホテル横の掲示板で、依頼・昇格試験・大型ボート釣り・釣り大会を確かめられる'],
          ['セーブ', '自動で保存される。メニュー左の「セーブ」でも保存できる'],
          ['画面をとじる', '右上の ×（メニュー・バッグ・地図・掲示板は Esc でもとじる）']]]];
      $('help-body').innerHTML = G.map(([g, H]) => `<h3>${g}</h3>` + H.map(([h, t]) => `<div class="help-item"><b>${h}</b><p>${t}</p></div>`).join('')).join('');
    }
    function renderRail() {
      const m = Sfx.muted && Sfx.muted(); $('rail-sound').innerHTML = MI.ICON[m ? 'soundOff' : 'soundOn'] + `<span>${m ? 'オフ' : 'サウンド'}</span>`;
      $('rail-save').innerHTML = MI.ICON.save + '<span>セーブ</span>'; $('rail-exit').innerHTML = MI.ICON.exit + '<span>とじる</span>';
    }
    $('rail-sound').onclick = () => { if (Sfx.setMuted) Sfx.setMuted(!Sfx.muted()); renderRail(); Sfx.click(); };
    $('rail-save').onclick = () => { app.save(); app.say('セーブした'); Sfx.coin(); };
    $('rail-exit').onclick = close;

    function renderAll() { app.renderHud(); renderEquip(); renderBook(); renderShop(); }
    // tab なし → メニュー（プロフィール＋タイル）。tab あり → その画面。shopMode → 釣具屋（上のタブで切り替え）
    function openMenu(tab, shopMode) {
      if (!$('banner').hidden) return; renderAll(); $('tab-btn-shop').hidden = !shopMode;
      if (shopMode) { const t = tab || 'shop'; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x.dataset.tab === t)); showView(t); setMode('shop'); }
      else if (tab) { const tl = TILES.find(x => x[2].view === tab); openView(tab, tl ? tl[1] : ''); }
      else { renderProfile(); renderRail(); showView(null); setMode('hub'); }
      $('menu').hidden = false;
    }
    $('btn-menu').onclick = () => openMenu();
    $('progress').onclick = () => openMenu('book');   // 上の「図鑑」を押すと図鑑の表紙
    $('progress').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openMenu('book'); } };
    $('btn-shop').onclick = () => { if (!app.paused() && idle()) openMenu('shop', true); };
    $('btn-menu-close').onclick = close;

    return { setBait, renderAll, openMenu, openBag };
  };
})(window);
