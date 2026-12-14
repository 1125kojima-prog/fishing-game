// 画面制御。ロジックは GameCore、データは GameData。
(function () {
  const D = GameData, C = GameCore, KEY = 'fishing-collection-v1';
  const $ = id => document.getElementById(id);
  const RARITY_JA = { common: 'コモン', uncommon: 'アンコモン', rare: 'レア', legendary: '伝説' };

  let state = load();
  function load() {
    try { return Object.assign(C.newState(), JSON.parse(localStorage.getItem(KEY))); }
    catch (e) { return C.newState(); }
  }
  const save = () => localStorage.setItem(KEY, JSON.stringify(state));

  // ---- 釣りの進行: idle → waiting → bite → (結果) → idle ----
  let phase = 'idle', timer = null, raf = null, current = null;

  function setMessage(t) { $('message').textContent = t; }

  function cast() {
    if (!C.canFish(state)) { setMessage('この竿では ' + C.locOf(state).name + ' は厳しい…もっと強い竿が必要。'); return; }
    phase = 'waiting'; $('result').hidden = true;
    $('btn-action').textContent = '待機中…'; $('btn-action').disabled = true;
    setMessage('ウキを見つめる…');
    timer = setTimeout(bite, 1500 + Math.random() * 3000);
  }

  function bite() {
    const fish = C.rollFish(state);
    const rod = C.rodOf(state);
    const width = C.hitZoneWidth(fish, rod), start = Math.random() * (1 - width);
    current = { fish, size: C.rollSize(fish), start, width };
    $('zone').style.left = start * 100 + '%'; $('zone').style.width = width * 100 + '%';
    $('meter').hidden = false; phase = 'bite';
    $('btn-action').disabled = false; $('btn-action').textContent = '合わせる！';
    setMessage('アタリ！ 緑のゾーンで押せ！');
    const t0 = performance.now(), speed = 700 + fish.difficulty * 150; // 往復周期(ms)
    (function tick(now) {
      const p = ((now - t0) % speed) / speed; current.pos = p < .5 ? p * 2 : (1 - p) * 2;
      $('marker').style.left = current.pos * 96 + '%';
      raf = requestAnimationFrame(tick);
    })(t0);
  }

  function hook() {
    cancelAnimationFrame(raf); $('meter').hidden = true;
    const ok = current.pos >= current.start && current.pos <= current.start + current.width;
    phase = 'idle'; $('btn-action').textContent = 'キャスト';
    C.advance(state);
    if (!ok) { save(); render(); setMessage('逃げられた…'); return; }
    const { fish, size } = current, r = C.recordCatch(state, fish, size);
    save(); render();
    setMessage(fish.name + ' ' + size + 'cm を釣った！');
    const el = $('result'); el.hidden = false;
    el.className = 'card rarity-' + fish.rarity;
    el.textContent = `${fish.name}（${RARITY_JA[fish.rarity]}） ${size}cm  +${r.coins}コイン`
      + (r.isNew ? '  ★図鑑に登録！' : r.isRecord ? '  ☆自己ベスト更新！' : '');
  }

  $('btn-action').onclick = () => { if (phase === 'idle') cast(); else if (phase === 'bite') hook(); };

  // ---- セレクタ ----
  function fillSelect(id, items, value, labelFn) {
    const sel = $(id); sel.innerHTML = '';
    items.forEach(it => { const o = document.createElement('option'); o.value = it.id; o.textContent = labelFn(it); sel.appendChild(o); });
    sel.value = value;
  }
  function renderSelectors() {
    fillSelect('sel-location', D.LOCATIONS, state.location, l => l.name);
    fillSelect('sel-rod', D.RODS.filter(r => state.ownedRods.includes(r.id)), state.rod, r => r.name);
    fillSelect('sel-bait', D.BAITS.filter(b => state.ownedBaits.includes(b.id)), state.bait, b => b.name);
    $('loc-desc').textContent = C.locOf(state).desc;
  }
  [['sel-location', 'location'], ['sel-rod', 'rod'], ['sel-bait', 'bait']].forEach(([id, k]) =>
    $(id).onchange = e => { if (phase !== 'idle') { renderSelectors(); return; } state[k] = e.target.value; save(); renderSelectors(); });

  // ---- 図鑑・ショップ ----
  function renderBook() {
    $('book-list').innerHTML = '';
    D.FISH.forEach(f => {
      const e = state.book[f.id], d = document.createElement('div');
      d.className = 'card rarity-' + f.rarity + (e ? '' : ' unknown');
      d.textContent = e
        ? `${f.name}（${f.sci}） ${RARITY_JA[f.rarity]} / 釣った数 ${e.count} / 最大 ${e.maxSize}cm / ${f.locs.map(l => C.byId(D.LOCATIONS, l).name).join('・')}
          / 好む時間 ${f.times.map(t => C.byId(D.TIMES, t).name).join('・')} / 好む天気 ${f.weather.map(t => C.byId(D.WEATHERS, t).name).join('・')}`
        : '？？？（未発見）';
      $('book-list').appendChild(d);
    });
  }
  function renderShop() {
    $('shop-list').innerHTML = '';
    [['rod', D.RODS], ['bait', D.BAITS]].forEach(([kind, list]) => list.forEach(it => {
      const owned = (kind === 'rod' ? state.ownedRods : state.ownedBaits).includes(it.id);
      const d = document.createElement('div'); d.className = 'card';
      d.textContent = `[${kind === 'rod' ? '竿' : '餌'}] ${it.name} — ${it.desc} `;
      const b = document.createElement('button');
      b.textContent = owned ? '所持済み' : it.price + 'コイン';
      b.disabled = owned || state.coins < it.price;
      b.onclick = () => { if (C.buy(state, kind, it.id)) { save(); render(); } };
      d.appendChild(b); $('shop-list').appendChild(d);
    }));
  }

  function render() {
    const p = C.progress(state);
    $('coins').textContent = state.coins + ' コイン'; $('progress').textContent = `図鑑 ${p.caught}/${p.total}`;
    $('env').textContent = C.byId(D.TIMES, state.time).name + ' / ' + C.byId(D.WEATHERS, state.weather).name;
    renderSelectors(); renderBook(); renderShop();
  }

  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => {
    document.querySelectorAll('#tabs button').forEach(x => x.classList.toggle('active', x === b));
    ['fishing', 'book', 'shop'].forEach(t => $('tab-' + t).hidden = t !== b.dataset.tab);
  });

  render();
})();
