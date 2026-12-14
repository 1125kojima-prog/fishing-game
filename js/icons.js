// ルアー・餌・竿・リールの小さな絵（SVG）。名前の横に実物のイメージを出す
(function (root) {
  let uid = 0;
  const shade = (hex, k) => {   // k>0 で明るく、k<0 で暗く
    const n = parseInt(hex.slice(1), 16), f = c => Math.max(0, Math.min(255, Math.round(k > 0 ? c + (255 - c) * k : c * (1 + k))));
    return '#' + [n >> 16 & 255, n >> 8 & 255, n & 255].map(f).map(v => v.toString(16).padStart(2, '0')).join('');
  };
  const svg = (inner, w = 64, h = 32) => `<svg class="icon" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  const OL = 'stroke="#2a2433" stroke-width="1.3" stroke-linejoin="round"';
  // 体の色: 背中が濃く、おなかが明るいグラデーション
  const grad = (hex) => { const id = 'g' + (++uid); return [id, `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(hex, -0.35)}"/><stop offset=".5" stop-color="${hex}"/><stop offset="1" stop-color="${shade(hex, 0.6)}"/></linearGradient></defs>`]; };
  const eye = (x, y, r = 2.6) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" ${OL}/><circle cx="${x + 0.4}" cy="${y}" r="${r * 0.5}" fill="#111"/>`;
  const treble = (x, y) => `<path d="M${x} ${y} v4 M${x} ${y + 4} q-3 0 -3 -3 M${x} ${y + 4} q3 0 3 -3" fill="none" stroke="#8a8f99" stroke-width="1.2" stroke-linecap="round"/><circle cx="${x}" cy="${y}" r="1" fill="none" stroke="#8a8f99"/>`;
  const shine = (d) => `<path d="${d}" fill="none" stroke="#fff" stroke-opacity=".75" stroke-width="1.6" stroke-linecap="round"/>`;

  const LURE = {
    minnow: (c, g) => `<path d="M12 16 Q14 8 34 8 Q50 8 54 15 Q50 22 34 23 Q14 23 12 16Z" fill="url(#${g})" ${OL}/><path d="M54 15 L62 19 L60 21 L52 18Z" fill="#e8f0f8" fill-opacity=".85" ${OL}/><path d="M12 16 L5 11 L5 21Z" fill="${shade(c, -0.2)}" ${OL}/>${eye(46, 13)}${shine('M20 11 Q32 9 44 10')}${treble(24, 23)}${treble(40, 23)}`,
    shad: (c, g) => `<path d="M12 16 Q14 5 32 5 Q50 6 54 15 Q50 25 32 26 Q14 26 12 16Z" fill="url(#${g})" ${OL}/><path d="M54 15 L61 20 L59 22 L52 18Z" fill="#e8f0f8" fill-opacity=".85" ${OL}/><path d="M12 16 L6 11 L6 21Z" fill="${shade(c, -0.2)}" ${OL}/>${eye(45, 12)}${shine('M20 9 Q32 7 44 9')}${treble(26, 26)}`,
    crank: (c, g) => `<path d="M16 16 Q16 5 32 5 Q48 5 50 16 Q48 27 32 27 Q16 27 16 16Z" fill="url(#${g})" ${OL}/><path d="M49 18 L61 24 L58 27 L47 21Z" fill="#e8f0f8" fill-opacity=".85" ${OL}/><path d="M16 16 L10 12 L10 20Z" fill="${shade(c, -0.2)}" ${OL}/>${eye(42, 12, 3)}${shine('M22 9 Q31 7 40 8')}${treble(26, 27)}`,
    vib: (c, g) => `<path d="M8 18 Q10 6 34 4 Q52 4 56 14 Q52 26 30 27 Q12 26 8 18Z" fill="url(#${g})" ${OL}/><circle cx="34" cy="3.5" r="1.6" fill="none" stroke="#8a8f99"/>${eye(48, 12)}${shine('M16 11 Q30 6 44 7')}${treble(22, 27)}${treble(44, 25)}`,
    pencil: (c, g) => `<path d="M6 16 Q10 10 34 10 Q54 10 60 16 Q54 22 34 22 Q10 22 6 16Z" fill="url(#${g})" ${OL}/>${eye(52, 14, 2.2)}${shine('M14 13 Q34 11 50 12')}${treble(22, 22)}${treble(42, 22)}`,
    popper: (c, g) => `<path d="M12 16 Q14 7 32 7 L52 8 Q49 16 52 24 L32 25 Q14 25 12 16Z" fill="url(#${g})" ${OL}/><ellipse cx="52" cy="16" rx="2.4" ry="8" fill="${shade(c, -0.45)}" ${OL}/>${eye(44, 12)}<path d="M12 16 L4 10 M12 16 L3 16 M12 16 L4 22" stroke="#ff6a8a" stroke-width="2" stroke-linecap="round"/>${shine('M20 10 Q32 9 42 10')}${treble(30, 25)}`,
    spoon: (c, g) => `<path d="M10 16 Q14 6 34 7 Q52 9 54 16 Q52 23 34 25 Q14 26 10 16Z" fill="url(#${g})" ${OL}/><path d="M18 14 Q30 10 46 13" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="2.2" stroke-linecap="round"/><circle cx="57" cy="16" r="2.2" fill="none" stroke="#8a8f99" stroke-width="1.2"/><path d="M10 16 h-3" stroke="#8a8f99" stroke-width="1.2"/>${treble(5, 16)}`,
    spinner: (c, g) => `<path d="M4 16 H60" stroke="#8a8f99" stroke-width="1.2"/><ellipse cx="44" cy="11" rx="11" ry="6" transform="rotate(-18 44 11)" fill="url(#${g})" ${OL}/>${shine('M36 10 Q44 6 51 8')}<circle cx="30" cy="16" r="2.6" fill="#ffd23a" ${OL}/><circle cx="24" cy="16" r="2.6" fill="#e8503a" ${OL}/><path d="M20 16 Q16 9 8 10 M20 16 Q14 16 6 16 M20 16 Q16 23 8 22" stroke="${shade(c, 0.2)}" stroke-width="2.4" stroke-linecap="round" fill="none"/>${treble(18, 16)}`,
    worm: (c, g) => `<path d="M6 18 Q14 8 22 16 T38 16 T54 14 Q60 13 61 16" fill="none" stroke="${shade(c, -0.5)}" stroke-width="7.5" stroke-linecap="round"/><path d="M6 18 Q14 8 22 16 T38 16 T54 14 Q60 13 61 16" fill="none" stroke="url(#${g})" stroke-width="5.5" stroke-linecap="round"/><path d="M16 12 v4 M20 13 v5 M26 17 v5 M31 18 v5 M42 15 v4" stroke="${shade(c, -0.3)}" stroke-width=".8"/>`,
    jighead: (c, g) => `<circle cx="52" cy="15" r="6" fill="#c8ccd4" ${OL}/>${eye(54, 14, 2)}<path d="M46 16 Q34 13 22 17 Q14 20 8 15 Q12 22 6 24" fill="none" stroke="${shade(c, -0.5)}" stroke-width="7" stroke-linecap="round"/><path d="M46 16 Q34 13 22 17 Q14 20 8 15 Q12 22 6 24" fill="none" stroke="url(#${g})" stroke-width="5" stroke-linecap="round"/><path d="M50 21 Q46 30 38 24" fill="none" stroke="#8a8f99" stroke-width="1.4"/>`,
    swimbait: (c, g) => `<path d="M16 16 Q18 6 36 6 Q52 7 56 16 Q52 25 36 26 Q18 26 16 16Z" fill="url(#${g})" ${OL}/><path d="M16 16 Q10 16 8 12 L3 8 L3 24 L8 20 Q10 16 16 16Z" fill="${shade(c, -0.15)}" ${OL}/>${eye(48, 13)}<path d="M28 9 Q30 16 28 23 M36 8 Q38 16 36 24" stroke="${shade(c, -0.25)}" fill="none" stroke-width=".8"/>${shine('M22 10 Q34 8 46 10')}`,
    jig: (c, g) => `<path d="M6 16 Q16 11 38 10 Q56 11 60 16 Q56 21 38 22 Q16 21 6 16Z" fill="url(#${g})" ${OL}/><path d="M14 14 L54 13 M14 18 L54 19" stroke="#fff" stroke-opacity=".5" stroke-width="1"/>${eye(52, 15, 2.2)}<path d="M60 16 Q64 22 58 24" fill="none" stroke="#8a8f99" stroke-width="1.4"/>`,
    egi: (c, g) => `<path d="M14 16 Q16 8 34 8 Q50 9 56 14 L60 12 L58 18 Q50 24 34 24 Q16 24 14 16Z" fill="url(#${g})" ${OL}/><path d="M24 10 L30 22 M32 9 L38 23 M40 10 L45 22" stroke="${shade(c, -0.35)}" stroke-width="1.2"/><path d="M40 8 L44 2 L48 9 Z M40 24 L44 30 L48 23Z" fill="${shade(c, 0.3)}" ${OL}/>${eye(50, 14, 2.2)}<path d="M14 16 L8 12 M14 16 L7 14 M14 16 L7 16 M14 16 L7 18 M14 16 L8 20" stroke="#ff6a8a" stroke-width="1.3"/>`,
  };
  const BAIT = {
    mimizu: () => `<path d="M6 20 Q14 8 24 16 T42 18 T58 12" fill="none" stroke="#a04a5a" stroke-width="7" stroke-linecap="round"/><path d="M6 20 Q14 8 24 16 T42 18 T58 12" fill="none" stroke="#e8899a" stroke-width="5" stroke-linecap="round"/><path d="M30 17 h6" stroke="#c86a7a" stroke-width="5"/>`,
    aoimushi: () => `<path d="M6 18 Q16 10 26 17 T46 16 T60 14" fill="none" stroke="#3a5a3a" stroke-width="6.5" stroke-linecap="round"/><path d="M6 18 Q16 10 26 17 T46 16 T60 14" fill="none" stroke="#7aa86a" stroke-width="4.5" stroke-linecap="round"/><path d="M12 13 l-2 -3 M18 13 l0 -4 M24 15 l1 -4 M30 18 l1 4 M36 18 l0 4 M42 16 l0 -4 M50 15 l1 -4" stroke="#e8a85a" stroke-width="1"/>`,
    okiami: () => `<path d="M14 18 Q20 8 36 10 Q48 12 50 18 Q44 24 30 23 Q20 23 14 18Z" fill="#ffb0a0" ${OL}/><path d="M20 14 Q30 12 40 13" stroke="#ff7a6a" fill="none"/><path d="M50 16 L60 10 M50 17 L61 15" stroke="#e85a4a" stroke-width="1"/>${eye(46, 14, 1.8)}<path d="M14 18 L8 14 L8 22Z" fill="#ff9a8a" ${OL}/>`,
    neriesa: () => `<circle cx="32" cy="17" r="11" fill="#e8c87a" ${OL}/><circle cx="28" cy="13" r="3" fill="#fff" fill-opacity=".6"/><circle cx="36" cy="20" r="1.5" fill="#b8944a"/><circle cx="27" cy="21" r="1.2" fill="#b8944a"/>`,
    ebi: () => `<path d="M10 20 Q16 6 34 8 Q50 10 52 18 Q46 26 30 25 Q16 25 10 20Z" fill="#d8b0a8" fill-opacity=".9" ${OL}/><path d="M22 10 v14 M30 9 v16 M38 10 v14" stroke="#b07a70" stroke-width=".9"/><path d="M52 16 L62 6 M52 17 L63 13 M50 22 L58 28" stroke="#a05a50" stroke-width="1"/>${eye(47, 14, 2)}<path d="M10 20 L3 14 L4 26Z" fill="#c8908a" ${OL}/>`,
    ikagire: () => `<path d="M8 12 Q32 6 56 12 L54 22 Q32 26 10 22Z" fill="#fbf6ee" ${OL}/><path d="M14 14 Q32 10 50 14" stroke="#e8d8c8" fill="none" stroke-width="1.5"/>`,
    sanma: () => `<path d="M8 13 L56 11 L56 22 L8 21Z" fill="#e8eef4" ${OL}/><path d="M8 13 L56 11 L56 15 L8 16Z" fill="#3a5a8a"/><path d="M10 18 H54" stroke="#fff" stroke-width="1"/>`,
    zarigani: () => `<path d="M18 17 Q24 9 38 10 Q48 12 48 17 Q48 22 38 24 Q24 25 18 17Z" fill="#d8402a" ${OL}/><path d="M18 17 L8 12 L8 22Z" fill="#c8301a" ${OL}/><path d="M46 13 Q54 6 60 8 Q58 12 52 12 M46 21 Q54 28 60 26 Q58 22 52 22" fill="#e8503a" ${OL}/><path d="M26 11 v12 M32 10 v14 M38 10 v14" stroke="#a02a1a" stroke-width=".9"/>${eye(45, 15, 1.6)}`,
  };
  const I = {
    lure(family, hex) { const f = LURE[family] || LURE.minnow, [g, defs] = grad(hex || '#c8b08a'); return svg(defs + f(hex || '#c8b08a', g)); },
    bait(id) { const f = BAIT[id]; return f ? svg(f()) : ''; },
    item(b) { return b.kind === 'lure' ? I.lure(b.family, b.hex) : I.bait(b.id); },
    rod(r) { const c = '#' + r.color.toString(16).padStart(6, '0'), gold = r.rarity === 'legendary' || r.rarity === 'epic';
      return svg(`<path d="M4 28 L60 4" stroke="#2a2433" stroke-width="4.4" stroke-linecap="round"/><path d="M4 28 L60 4" stroke="${c}" stroke-width="2.8" stroke-linecap="round"/><path d="M4 28 L16 23" stroke="#c9a06a" stroke-width="4.6" stroke-linecap="round"/>${[24, 36, 48].map(x => `<circle cx="${x}" cy="${28 - (x - 4) * 24 / 56}" r="1.8" fill="none" stroke="${gold ? '#ffd23a' : '#c8ccd4'}" stroke-width="1.2"/>`).join('')}<circle cx="18" cy="26" r="4" fill="#d8dde6" stroke="#2a2433" stroke-width="1.2"/>`); },
    reel(r) { const c = '#' + r.color.toString(16).padStart(6, '0');
      return svg(`<path d="M10 6 H54" stroke="#2a2433" stroke-width="3"/><path d="M30 6 V12" stroke="#5a5f6a" stroke-width="3"/><rect x="18" y="12" width="26" height="16" rx="7" fill="${c}" stroke="#2a2433" stroke-width="1.3"/><rect x="21" y="14" width="10" height="12" rx="4" fill="${shade(c, -0.25)}"/><path d="M44 20 H52 V26" stroke="#5a5f6a" stroke-width="2" fill="none"/><circle cx="52" cy="27" r="3" fill="#e8503a" stroke="#2a2433" stroke-width="1"/>${shine('M34 15 Q40 15 41 19')}`); },
  };
  root.GameIcons = I;
})(typeof window !== 'undefined' ? window : globalThis);
