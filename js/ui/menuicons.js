// メニューのタイル・左の帯のアイコン（オリジナルのSVG。色は currentColor ＝ クリーム色）と、プロフィールの顔
(function (root) {
  const svg = inner => `<svg viewBox="0 0 48 48" width="48" height="48" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${inner}</svg>`;
  const S = 'fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"';
  const dim = 'fill="currentColor" fill-opacity=".55"';
  const ICON = {
    // 竿とリール、垂れた糸と針
    equip: svg(`<path d="M6 42 L38 8" ${S}/><circle cx="15" cy="33" r="5.5" fill="currentColor"/><circle cx="15" cy="33" r="2" fill="#4a5470"/><path d="M38 8 Q44 18 41 28" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M41 28 v5 a3 3 0 0 1 -6 0" ${S} stroke-width="2.4"/>`),
    // 開いた本と魚
    book: svg(`<path d="M24 12 Q16 7 5 9 V38 Q16 36 24 41 Q32 36 43 38 V9 Q32 7 24 12Z" fill="currentColor"/><path d="M24 12 V41" stroke="#4a5470" stroke-width="2"/><path d="M9 25 Q14 18 20 22 L22 19 V27 L20 24 Q14 30 9 25Z" fill="#4a5470"/><path d="M28 17 H39 M28 23 H39 M28 29 H36" stroke="#4a5470" stroke-width="2" stroke-linecap="round"/>`),
    // リュック
    bag: svg(`<path d="M18 10 Q18 5 24 5 Q30 5 30 10" ${S}/><rect x="9" y="10" width="30" height="33" rx="9" fill="currentColor"/><rect x="14" y="26" width="20" height="12" rx="3" ${dim} stroke="#4a5470" stroke-width="2"/><path d="M14 20 H34" stroke="#4a5470" stroke-width="2.4" stroke-linecap="round"/><circle cx="24" cy="31" r="2" fill="#4a5470"/>`),
    // ハンガーとシャツ
    wear: svg(`<path d="M24 11 V8 a3 3 0 1 1 3 -3" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M17 13 L24 11 L31 13 L42 19 L38 27 L33 25 V43 H15 V25 L10 27 L6 19Z" fill="currentColor"/><path d="M19 13 Q24 19 29 13" fill="none" stroke="#4a5470" stroke-width="2"/><path d="M24 22 V40" stroke="#4a5470" stroke-width="1.6" stroke-dasharray="2 3"/>`),
    // 折り地図と道のり
    map: svg(`<path d="M5 11 L17 7 L31 11 L43 7 V37 L31 41 L17 37 L5 41Z" fill="currentColor"/><path d="M17 7 V37 M31 11 V41" stroke="#4a5470" stroke-width="1.6" stroke-opacity=".5"/><path d="M10 33 Q15 24 22 27 T34 18" fill="none" stroke="#4a5470" stroke-width="2" stroke-dasharray="1 4" stroke-linecap="round"/><path d="M33 14 l5 5 M38 14 l-5 5" stroke="#4a5470" stroke-width="2.4" stroke-linecap="round"/>`),
    // 記録：魚拓の巻物
    records: svg(`<rect x="9" y="6" width="30" height="36" rx="3" fill="currentColor"/><path d="M6 6 H42 M6 42 H42" ${S}/><path d="M13 23 Q19 14 29 19 L35 14 V30 L29 25 Q19 31 13 23Z" fill="#4a5470"/><circle cx="17" cy="21.5" r="1.3" fill="currentColor"/><path d="M15 35 H33" stroke="#4a5470" stroke-width="2" stroke-linecap="round"/>`),
    // 遊び方：ふきだしと？
    help: svg(`<path d="M8 10 H40 a3 3 0 0 1 3 3 V31 a3 3 0 0 1 -3 3 H22 L13 42 V34 H8 a3 3 0 0 1 -3 -3 V13 a3 3 0 0 1 3 -3Z" fill="currentColor"/><path d="M19 18 Q19 13 24 13 Q29 13 29 18 Q29 21 24 23 V25" fill="none" stroke="#4a5470" stroke-width="3" stroke-linecap="round"/><circle cx="24" cy="30" r="1.9" fill="#4a5470"/>`),
    // クーラーボックス
    cooler: svg(`<path d="M15 13 V9 H33 V13" ${S}/><rect x="5" y="13" width="38" height="10" rx="3" fill="currentColor"/><rect x="7" y="23" width="34" height="18" rx="3" ${dim}/><rect x="7" y="23" width="34" height="18" rx="3" fill="none" stroke="currentColor" stroke-width="2.4"/><path d="M15 31 Q19 27 24 30 L27 28 V34 L24 32 Q19 35 15 31Z" fill="currentColor"/>`),
    // 左の帯
    soundOn: svg(`<path d="M7 19 H15 L25 10 V38 L15 29 H7Z" fill="currentColor"/><path d="M31 17 Q35 24 31 31 M36 12 Q43 24 36 36" ${S}/>`),
    soundOff: svg(`<path d="M7 19 H15 L25 10 V38 L15 29 H7Z" fill="currentColor"/><path d="M32 18 L42 30 M42 18 L32 30" ${S}/>`),
    save: svg(`<path d="M24 6 V27 M16 19 L24 27 L32 19" ${S}/><path d="M8 28 V38 a3 3 0 0 0 3 3 H37 a3 3 0 0 0 3 -3 V28" ${S}/>`),
    exit: svg(`<path d="M27 8 H38 a2 2 0 0 1 2 2 V38 a2 2 0 0 1 -2 2 H27" ${S}/><path d="M30 24 H8 M15 16 L7 24 L15 32" ${S}/>`),
  };

  // プロフィールの顔（今着ている帽子の色を反映）
  function avatar(hatColor) {
    const hat = hatColor == null ? '' : `<path d="M22 46 Q24 24 50 24 Q76 24 78 46 Z" fill="${hatColor}" stroke="#2a2433" stroke-width="2.5"/><path d="M70 44 Q88 44 92 50 Q80 52 68 50Z" fill="${hatColor}" stroke="#2a2433" stroke-width="2.5"/>`;
    return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <defs><radialGradient id="av-bg" cx=".5" cy=".35" r=".7"><stop offset="0" stop-color="#cfe9f4"/><stop offset="1" stop-color="#7fb7cf"/></radialGradient></defs>
      <rect width="100" height="100" fill="url(#av-bg)"/><path d="M0 82 Q25 74 50 82 T100 82 V100 H0Z" fill="#5d9fbc" fill-opacity=".6"/>
      <path d="M26 100 Q28 78 50 76 Q72 78 74 100Z" fill="#6b8f5a" stroke="#2a2433" stroke-width="2.5"/>
      <path d="M24 52 Q22 30 50 28 Q78 30 76 52 Q78 70 70 74 L30 74 Q22 70 24 52Z" fill="#5b3a26"/>
      <ellipse cx="50" cy="56" rx="22" ry="21" fill="#f6d2b4" stroke="#2a2433" stroke-width="2.5"/>
      <path d="M28 48 Q40 40 50 46 Q60 40 72 48 Q70 36 50 34 Q30 36 28 48Z" fill="#5b3a26"/>
      <ellipse cx="41" cy="58" rx="3" ry="4" fill="#2a2433"/><ellipse cx="59" cy="58" rx="3" ry="4" fill="#2a2433"/>
      <circle cx="42" cy="56.5" r="1.1" fill="#fff"/><circle cx="60" cy="56.5" r="1.1" fill="#fff"/>
      <ellipse cx="35" cy="65" rx="4" ry="2.2" fill="#f19a9a" fill-opacity=".6"/><ellipse cx="65" cy="65" rx="4" ry="2.2" fill="#f19a9a" fill-opacity=".6"/>
      <path d="M45 68 Q50 72 55 68" fill="none" stroke="#2a2433" stroke-width="2" stroke-linecap="round"/>${hat}</svg>`;
  }
  root.GameUI = root.GameUI || {};
  root.GameUI.menuIcons = { ICON, avatar };
})(window);
