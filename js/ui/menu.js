// メニュー（装備・図鑑・ショップ）、バッグ、餌⇄ルアーの切り替えボタン
(function (root) {
  root.GameUI.menu = app => {
    const D = root.GameData, C = root.GameCore, Ic = root.GameIcons;
    const { $, rarBadge, names, fishSvg, Sfx } = root.GameUI.common;
    const game = app.game, idle = () => game.fs.phase === 'idle';

    // ---------- 餌 ⇄ ルアー の切り替え（持っている中から選ぶ）----------
    const baitKind = () => C.byId(D.BAITS, app.state.bait).kind;
    const ownedOf = k => D.BAITS.filter(b => b.kind === k && app.state.ownedBaits.includes(b.id));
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

    // ---------- 装備 ----------
    function fillSelect(id, items, value) {
      const sel = $(id); sel.innerHTML = '';
      items.forEach(it => { const o = document.createElement('option'); o.value = it.id; o.textContent = it.name + (it.kind ? (it.kind === 'lure' ? '（ルアー）' : '（餌）') : ''); sel.appendChild(o); });
      sel.value = value;
    }
    function renderEquip() {
      const state = app.state;
      fillSelect('sel-rod', D.RODS.filter(r => state.ownedRods.includes(r.id)), state.rod);
      fillSelect('sel-bait', D.BAITS.filter(b => state.ownedBaits.includes(b.id)), state.bait);
    }
    [['sel-rod', 'rod'], ['sel-bait', 'bait']].forEach(([id, k]) => $(id).onchange = e => {
      if (!idle()) { renderEquip(); return; } app.state[k] = e.target.value; app.save();
    });

    // ---------- 図鑑: 場所で絞り込み、魚のイラストのカードを並べる。カードを押すとくわしい情報 ----------
    let bookLoc = 'all';
    function renderBook() {
      const state = app.state, list = $('book-list'); list.innerHTML = '';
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

    // ---------- ショップ ----------
    function renderShop() {
      const state = app.state, bought = () => { app.save(); renderAll(); };
      $('shop-list').innerHTML = '';
      { const d = document.createElement('div'); d.className = 'card'; d.textContent = `[乗り物] バイク — 走って移動が速くなる。一度買えばどのエリアでも使える（ホテルの横に止まっている）。`;
        const b = document.createElement('button'); b.textContent = state.ownedBike ? '所持済み' : C.BIKE_PRICE + 'コイン'; b.disabled = state.ownedBike || state.coins < C.BIKE_PRICE;
        b.onclick = () => { if (C.buyBike(state)) { bought(); app.say('バイクを買った！ ホテルの横に止めてある', 5); } };
        d.appendChild(b); $('shop-list').appendChild(d); }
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
      [['rod', D.RODS], ['reel', D.REELS], ['bait', D.BAITS.filter(b => b.kind !== 'lure')]].forEach(([kind, list]) => list.forEach(it => {
        if (kind === 'reel' && !it.price) return;
        const owned = (kind === 'rod' ? state.ownedRods : kind === 'reel' ? state.ownedReels : state.ownedBaits).includes(it.id);
        const d = document.createElement('div'); d.className = 'card shop-item' + (it.rarity ? ' r-' + it.rarity : '');
        const icon = kind === 'rod' ? Ic.rod(it) : kind === 'reel' ? Ic.reel(it) : Ic.bait(it.id);
        const stat = kind === 'rod' ? `パワー ${'▮'.repeat(it.power)}${it.rarity !== 'common' ? '・大物ファイト ' + '★'.repeat({ uncommon: 1, rare: 2, epic: 3, legendary: 4 }[it.rarity]) : ''}` : kind === 'reel' ? `巻き ${Math.round(it.gear * 100)}%${it.drag ? '・切れにくさ +' + Math.round(it.drag * 100) + '%' : ''}` : '対応サイズ ' + it.size;
        d.innerHTML = `<div class="si-icon">${icon}</div><div class="si-text"><div class="si-name">[${kind === 'rod' ? '竿' : kind === 'reel' ? 'リール' : '餌'}] ${it.name} ${it.rarity ? rarBadge(it.rarity) : ''}</div><div class="si-desc">${stat} — ${it.desc}</div></div>`;
        const b = document.createElement('button'); b.textContent = owned ? '所持済み' : it.price + 'コイン';
        b.disabled = owned || state.coins < it.price; b.onclick = () => { if (C.buy(state, kind, it.id)) { if (kind === 'reel') state.reel = it.id; if (kind === 'rod') state.rod = it.id; Sfx.coin(); bought(); } };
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
      const state = app.state, tabs = $('bag-tabs'), body = $('bag-body'); tabs.innerHTML = ''; body.innerHTML = '';
      BAG_TABS.forEach(([id, label]) => { const b = document.createElement('button'); b.textContent = label; b.classList.toggle('active', id === bagTab); b.onclick = () => { bagTab = id; renderBag(); }; tabs.appendChild(b); });
      const free = idle();
      const item = (text, equipped, chip, onclick, icon, rar) => { const b = document.createElement('button'); b.className = 'bag-item' + (equipped ? ' equipped' : '') + (rar ? ' r-' + rar : '');
        if (icon) { const s = document.createElement('span'); s.className = 'si-icon'; s.innerHTML = icon; b.appendChild(s); }
        else if (chip) { const c = document.createElement('span'); c.className = 'bag-chip'; c.style.background = chip; b.appendChild(c); }
        const t = document.createElement('span'); t.className = 'bi-text'; t.innerHTML = (rar ? text.replace(/(<br>|$)/, ' ' + rarBadge(rar) + '$1') : text) + (equipped ? '　<b class="eq">装備中</b>' : ''); b.appendChild(t); b.onclick = onclick; body.appendChild(b); };
      if (bagTab === 'rod') D.RODS.filter(r => state.ownedRods.includes(r.id)).forEach(r => item(r.name + '<br><small>パワー ' + '▮'.repeat(r.power) + ' — ' + r.desc + '</small>', state.rod === r.id, null, () => { if (!free) return; state.rod = r.id; app.save(); renderBag(); }, Ic.rod(r), r.rarity));
      else if (bagTab === 'reel') D.REELS.filter(r => state.ownedReels.includes(r.id)).forEach(r => item(r.name + '<br><small>巻き ' + Math.round(r.gear * 100) + '%' + (r.drag ? '・切れにくさ +' + Math.round(r.drag * 100) + '%' : '') + ' — ' + r.desc + '</small>', state.reel === r.id, null, () => { if (!free) return; state.reel = r.id; app.save(); renderBag(); }, Ic.reel(r), r.rarity));
      else if (bagTab === 'bait') D.BAITS.filter(b => b.kind === 'bait' && state.ownedBaits.includes(b.id)).forEach(b => item(b.name + '<br><small>対応サイズ ' + b.size + ' — ' + b.desc + '</small>', state.bait === b.id, null, () => { if (free) setBait(b.id); renderBag(); }, Ic.bait(b.id)));
      else if (bagTab === 'lure') D.BAITS.filter(b => b.kind === 'lure' && state.ownedBaits.includes(b.id)).forEach(b => item(b.name + '<br><small>対応サイズ ' + b.size + '</small>', state.bait === b.id, b.hex, () => { if (free) setBait(b.id); renderBag(); }, Ic.lure(b.family, b.hex)));
      else if (bagTab === 'wear') {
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
    function openBag(tab) { if (tab) bagTab = tab; renderBag(); $('bag-overlay').hidden = false; }
    $('btn-bag').onclick = () => { if (!app.paused()) openBag(); };
    $('btn-bag-close').onclick = () => { $('bag-overlay').hidden = true; };

    function renderAll() { app.renderHud(); renderEquip(); renderBook(); renderShop(); }
    function openMenu(tab, shopMode) {
      if (!$('banner').hidden) return; renderAll(); $('tab-btn-shop').hidden = !shopMode;
      const t = tab || 'equip'; document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x.dataset.tab === t));
      ['equip', 'book', 'shop'].forEach(k => $('tab-' + k).hidden = k !== t); $('menu').hidden = false;
    }
    $('btn-menu').onclick = () => openMenu('equip', false);
    $('btn-shop').onclick = () => { if (!app.paused() && idle()) openMenu('shop', true); };
    $('btn-menu-close').onclick = () => { $('menu').hidden = true; };

    return { setBait, renderAll, openMenu, openBag };
  };
})(window);
