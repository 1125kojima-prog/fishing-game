// 魚のイラスト（SVG）。図鑑・売却画面・3Dモデルの模様に使う
// 魚ごとに「形・背の色・腹の色・ひれの色・模様」を決めて、そこから描く。頭は左向き。座標は 200×110
(function (root) {
  let uid = 0; const ASPECT = 134 / 200;
  const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; };
  const mix = (a, b, t) => { const p = x => [parseInt(x.slice(1, 3), 16), parseInt(x.slice(3, 5), 16), parseInt(x.slice(5, 7), 16)], A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };

  // ---- 形（名前から推定。下の SPEC で個別に上書き）----
  const RULES = [
    [/イカ$/, 'squid'], [/タコ/, 'octopus'], [/エイ|スティングレイ|モトロ/, 'ray'], [/エビ/, 'shrimp'], [/マンボウ/, 'sunfish'],
    [/ハコフグ/, 'box'], [/フグ|ハリセンボン|パファー/, 'puffer'], [/ザメ|サメ/, 'shark'], [/カジキ/, 'billfish'],
    [/カレイ|ガレイ|ヒラメ|ビラメ|シタビラメ/, 'flat'], [/ウナギ|アナゴ|ウツボ|ヤツメ|ギンポ|ドジョウ/, 'eel'],
    [/ナマズ|キャット|ギギ|ゴンズイ|ブルヘッド|ジャウー|スルビン|ピラムターバ|ドウラード|ピライーバ|ショベル|ピメロ|バーボット/, 'catfish'],
    [/ハゼ|ヨシノボリ|ドンコ|チチブ|ウキゴリ|カジカ|スカルピン|ゴチ|コチ|トラギス|カマツカ/, 'goby'],
    [/カサゴ|オコゼ|メバル|ソイ|アイナメ|クジメ/, 'scorpion'], [/ハタ|クエ|スジアラ|タマカイ|アコウ/, 'grouper'],
    [/パイク|マスキー/, 'long'], [/タチウオ|ダツ|サヨリ|ヤガラ|ガー|カマス|エソ|バラクーダ/, 'long'],
    [/マグロ|カツオ|ガツオ|スマ|ブリ|カンパチ|ヒラマサ|サワラ|ツムブリ/, 'tuna'],
    [/チョウチョウ|ヤッコ|ディスカス|エンゼル|ツノダシ|ハタタテ|アカククリ|マトウ|ナンヨウハギ|カワハギ|ハギ|マツカサ/, 'disc'],
    [/ダイ|タイ|フエダイ|ブナ|タナゴ|ピラニア|ピラヤ|タンバキ|パクー|ブルーギル|パーチ|クラッピー|パンプキン|シルバーダラー|メチニス|ウアル|セベラム|オスカー/, 'deep'],
    [/マス|イワナ|ヤマメ|アマゴ|サケ|サーモン|トラウト|オショロコマ|ゴギ|スチールヘッド|ヒメマス|イトウ|アメマス/, 'trout'],
  ];
  // 個別の見た目: [形, 背, 腹, ひれ, 模様, 模様の色]
  const SPEC = {
    kakurekumanomi: ['clown', '#ff7a1a', '#ff9a3a', '#ff7a1a', 'clown', '#ffffff'], hamakumanomi: ['clown', '#d83a1a', '#ff6a2a', '#d83a1a', 'oneband', '#ffffff'],
    nanyouhagi: ['disc', '#1a4ad8', '#3a7af0', '#ffd21a', 'hagi', '#0a1a4a'], tsunodashi: ['disc', '#f8f0d8', '#fff8e8', '#ffd21a', 'vbands', '#1a1a1a'],
    chouchouuo: ['disc', '#ffd84a', '#fff0a0', '#ffc21a', 'diag', '#e8a020'], togechouchouuo: ['disc', '#f4f0e8', '#ffffff', '#ffd21a', 'diag', '#3a3a3a'],
    hatatatedai: ['disc', '#f4f0e8', '#ffffff', '#ffd21a', 'vbands', '#1a1a1a'], sazanamiyakko: ['disc', '#1a2a6a', '#2a3a8a', '#1a2a6a', 'rings', '#ffffff'],
    tatejimakinchaku: ['disc', '#2a4ab8', '#3a5ad8', '#ffd21a', 'hlines', '#ffd21a'], nishikiyakko: ['disc', '#f0a020', '#ffc040', '#2a4ab8', 'vbands', '#ffffff'],
    rurisuzumedai: ['clown', '#1a6af0', '#3a9aff', '#1a6af0', 'none'], debasuzumedai: ['clown', '#5ad8c0', '#a0f0e0', '#5ad8c0', 'none'],
    misujiryukyu: ['clown', '#ffffff', '#ffffff', '#1a1a1a', 'vbands', '#1a1a1a'], sorasuzumedai: ['clown', '#2a6af0', '#ffe04a', '#ffe04a', 'none'],
    neontetra: ['fusiform', '#3a4a6a', '#e83a3a', '#c8d0e0', 'neon', '#3af0ff'], cardinal: ['fusiform', '#3a4a6a', '#e83a3a', '#c8d0e0', 'cardinal', '#3af0ff'],
    discus: ['disc', '#c85a2a', '#e8803a', '#c85a2a', 'wavy', '#3ab0d8'], angelfish: ['disc', '#d8d8d0', '#f0f0e8', '#d8d8d0', 'vbands', '#2a2a2a'],
    madai: ['deep', '#e8708a', '#fff0f0', '#e8708a', 'dots', '#6ac8f0'], kinmedai: ['deep', '#e8302a', '#ff7a5a', '#e8302a', 'none'], akamutsu: ['fusiform', '#e8403a', '#ffb0a0', '#e8403a', 'none'],
    ishidai: ['deep', '#d8d0c0', '#f0ece0', '#5a5a5a', 'vbands', '#1a1a1a'], ishigakidai: ['deep', '#d8d0c0', '#f0ece0', '#5a5a5a', 'spots', '#1a1a1a'],
    kurodai: ['deep', '#4a4a58', '#c8ccd4', '#3a3a48', 'none'], mejina: ['deep', '#3a4a5a', '#6a7a8a', '#2a3a4a', 'none'], kuromejina: ['deep', '#2a3038', '#4a5058', '#1a2028', 'none'],
    kagokakidai: ['disc', '#ffe04a', '#fff0a0', '#ffe04a', 'diag', '#1a1a1a'], takanohadai: ['deep', '#c8b8a0', '#e8e0d0', '#e8a040', 'diag', '#3a2a1a'],
    iwana: ['trout', '#5a6a5a', '#e8d8c0', '#8a7a5a', 'spots', '#f0e8d0'], yamame: ['trout', '#7a8a7a', '#f4f0e8', '#8a8a7a', 'parr', '#4a5a6a'],
    amago: ['trout', '#7a8a7a', '#f4f0e8', '#8a8a7a', 'parrred', '#4a5a6a'], nijimasu: ['trout', '#6a7a5a', '#f0f0e8', '#8a8a6a', 'rainbow', '#e8607a'],
    sakuramasu: ['trout', '#6a7a8a', '#f4f0f0', '#8a8a8a', 'rainbow', '#ff8aa0'], ito: ['trout', '#6a5a4a', '#e8d8c8', '#a05a3a', 'dots', '#3a2a1a'],
    kingsalmon: ['trout', '#4a6a7a', '#e8eef4', '#5a6a7a', 'dots', '#1a2a3a'], sockeye: ['trout', '#d8302a', '#e8502a', '#3a6a3a', 'none'],
    koi: ['fusiform', '#8a7a3a', '#d8c890', '#7a6a3a', 'scales', '#5a4a2a'], bass: ['fusiform', '#5a7a4a', '#e8ecd8', '#5a7a4a', 'bassline', '#2a3a2a'],
    aji: ['fusiform', '#5a8ab0', '#f0f4f8', '#c8d0d8', 'scute', '#e8d8a0'], iwashi: ['fusiform', '#3a5a8a', '#f0f4f8', '#c8d0d8', 'iwashi', '#1a2a4a'],
    saba: ['tuna', '#3a8a8a', '#f0f4f8', '#4a6a7a', 'mackerel', '#1a3a4a'], kuromaguro: ['tuna', '#1a2a4a', '#e8ecf0', '#2a3a5a', 'none'],
    kihada: ['tuna', '#1a3a6a', '#f0f0e8', '#ffd21a', 'hline', '#ffd21a'], katsuo: ['tuna', '#2a3a6a', '#f0f4f8', '#2a3a5a', 'katsuo', '#3a4a7a'],
    buri: ['tuna', '#3a6a9a', '#f0f4f8', '#c8b040', 'hline', '#ffd23a'], shiira: ['deep', '#3ab07a', '#ffe04a', '#3a8ad8', 'dots', '#2a6a3a'],
    makajiki: ['billfish', '#1a3a6a', '#e8ecf0', '#1a3a6a', 'vbands', '#6ab0f0'], kurokajiki: ['billfish', '#1a2030', '#c8ccd4', '#1a2030', 'none'],
    mekajiki: ['billfish', '#3a3a4a', '#c8ccd4', '#3a3a4a', 'none'], bashoukajiki: ['billfish', '#1a3a6a', '#e8ecf0', '#2a5ab0', 'dots', '#6ab0f0'],
    piranha: ['deep', '#7a8a8a', '#e83a2a', '#5a6a6a', 'dots', '#c8d0d0'], redtail: ['catfish', '#2a2a2a', '#f0f0e8', '#ff6a2a', 'redtail', '#ff6a2a'],
    arapaima: ['long', '#3a4a3a', '#c8b8a0', '#c83a2a', 'pirarucu', '#c83a2a'], arowana: ['long', '#c8d0d8', '#f0f4f8', '#a0a8b0', 'scales', '#8a98a8'],
    blackarowana: ['long', '#3a3a48', '#8a8a98', '#2a2a38', 'scales', '#2a2a38'], peacock: ['fusiform', '#a0b030', '#ffe04a', '#e8502a', 'peacock', '#2a2a2a'],
    temensis: ['fusiform', '#a0a040', '#ffe880', '#e8502a', 'peacock', '#2a2a2a'], azul: ['fusiform', '#4a8ab0', '#d8e8a0', '#e8502a', 'peacock', '#2a2a2a'],
    oscar: ['deep', '#3a3a3a', '#6a5a4a', '#3a3a3a', 'blotch', '#ff6a2a'], denkiunagi: ['eel', '#4a4a3a', '#e8803a', '#4a4a3a', 'none'],
    napoleon: ['deep', '#2a8a7a', '#5ab0a0', '#2a6a7a', 'napo', '#1a5a6a'], gt: ['deep', '#4a5a6a', '#c8ccd4', '#3a4a5a', 'none'],
    hanaminokasago: ['scorpion', '#e8d0c0', '#fff0e8', '#c84a3a', 'vbands', '#a03a2a'], minokasago: ['scorpion', '#e8d0c0', '#fff0e8', '#c84a3a', 'vbands', '#a03a2a'],
    harisenbon: ['puffer', '#c8b890', '#f0ece0', '#c8b890', 'spines', '#5a4a3a'], kusafugu: ['puffer', '#6a7a5a', '#ffffff', '#6a7a5a', 'dots', '#e8e8d0'],
    torafugu: ['puffer', '#3a4a4a', '#ffffff', '#3a4a4a', 'tora', '#1a1a1a'], minamihakofugu: ['box', '#ffd21a', '#ffe880', '#ffd21a', 'dots', '#1a1a1a'],
    hakofugu: ['box', '#c8a050', '#e8d090', '#c8a050', 'dots', '#3a6ab0'], manbou: ['sunfish', '#8a98a8', '#d8dde4', '#8a98a8', 'none'],
    medaka: ['fusiform', '#c8b880', '#f0ecd8', '#c8b880', 'none'], ayu: ['trout', '#7a8a6a', '#f0f0e0', '#d8c040', 'ayu', '#ffd23a'],
    gogi: ['trout', '#5a5a5a', '#e8d8c0', '#8a7a5a', 'spots', '#ffffff'], kue: ['grouper', '#6a5a4a', '#a89a8a', '#5a4a3a', 'diag', '#3a2a1a'],
    akahata: ['grouper', '#e8503a', '#ffa080', '#e8503a', 'vbands', '#c83a2a'], kijihata: ['grouper', '#a08060', '#d8c0a0', '#e8a040', 'dots', '#e8a040'],
    yukatahata: ['grouper', '#e8402a', '#ff7a5a', '#e8402a', 'dots', '#6ac8f0'], sujiara: ['grouper', '#e8603a', '#ff9a6a', '#e8603a', 'dots', '#3a9af0'],
    aobudai: ['deep', '#2a8ac8', '#6ac0e8', '#2a6ab0', 'none'], nanyoubudai: ['deep', '#2a6a8a', '#4a8aa8', '#1a5a7a', 'none'], budai: ['deep', '#8a4a3a', '#c88a6a', '#7a3a2a', 'none'],
    akakamasu: ['long', '#a08070', '#f0e8e0', '#c8a080', 'none'], barracuda: ['long', '#6a7a8a', '#e8ecf0', '#4a5a6a', 'bars', '#2a3a4a'],
    tachiuo: ['eelsilver', '#d8e0e8', '#f8fbff', '#c8d0d8', 'none'], karei: ['flat', '#8a7a5a', '#8a7a5a', '#7a6a4a', 'spots', '#5a4a3a'], sumeji: ['clown', '#5a6a5a', '#8a9a8a', '#4a5a4a', 'none'], sturgeon: ['catfish', '#6a7a7a', '#d8dcd8', '#5a6a6a', 'dotline', '#e8e8e0'], dazu: ['long', '#3a7ac8', '#e8f0f8', '#3a6ab0', 'none'],
    kensakiika: ['squid', '#e8907a', '#ffd8c8', '#e8907a', 'dots', '#a04a3a'], aori: ['squid', '#d8b0a0', '#f8e8e0', '#d8b0a0', 'dots', '#8a5a4a'],
    madako: ['octopus', '#c8603a', '#e89070', '#c8603a', 'none'], tenagaebi: ['shrimp', '#8a8a6a', '#c8c8a8', '#6a6a4a', 'none'],
    unagi: ['eel', '#3a4a3a', '#e8e0c0', '#3a4a3a', 'none'], anago: ['eel', '#8a7a5a', '#f0ece0', '#8a7a5a', 'dotline', '#ffffff'],
    utsubo: ['eel', '#8a6a3a', '#c8a060', '#8a6a3a', 'blotch', '#3a2a1a'], dokuutsubo: ['eel', '#7a7a4a', '#a8a870', '#7a7a4a', 'spots', '#3a3a1a'],
    akaei: ['ray', '#a06a4a', '#f0d8c8', '#a06a4a', 'none'], motoro: ['ray', '#6a5a3a', '#d8c8b0', '#6a5a3a', 'eyespots', '#ffa03a'], polkadot: ['ray', '#1a1a1a', '#e8e8e8', '#1a1a1a', 'spots', '#ffffff'],
    shumokuzame: ['shark', '#6a7a8a', '#e8ecf0', '#6a7a8a', 'none'], yoshikirizame: ['shark', '#2a5ac8', '#f0f4f8', '#2a5ac8', 'none'], aozame: ['shark', '#2a4a8a', '#f0f4f8', '#2a4a8a', 'none'],
    hirame: ['flat', '#8a7a5a', '#8a7a5a', '#7a6a4a', 'spots', '#5a4a3a'], hoshigarei: ['flat', '#8a8a6a', '#8a8a6a', '#7a7a5a', 'spots', '#3a3a2a'],
    shiroguchi: ['fusiform', '#a8b0b8', '#f0f4f8', '#c8c0b0', 'none'], suzuki: ['fusiform', '#5a6a7a', '#f0f4f8', '#7a8a9a', 'none'], hirasuzuki: ['fusiform', '#3a4a5a', '#e8ecf0', '#5a6a7a', 'none'],
    ojisan: ['fusiform', '#e88a6a', '#ffc8b0', '#e88a6a', 'vbands', '#3a2a2a'], gurukun: ['fusiform', '#2a6ad8', '#ff8aa0', '#ff6a8a', 'hline', '#ffd23a'],
  };
  const PALETTE = {   // 生息地ごとの色の候補（個別指定がない魚）
    fresh: [['#6a7a5a', '#e8e4d0', '#8a8a6a'], ['#8a8a7a', '#f0f0e8', '#9a9a8a'], ['#5a6a6a', '#d8dcd0', '#7a8a7a'], ['#8a7a5a', '#e8dcc0', '#9a8a6a']],
    sea: [['#4a6a9a', '#f0f4f8', '#8a9ab0'], ['#6a7a8a', '#eef2f6', '#8a9aaa'], ['#8a6a5a', '#f0e0d0', '#a07a6a'], ['#c84a3a', '#ffc0a8', '#c84a3a'], ['#5a6a4a', '#d8dcc8', '#6a7a5a']],
    reef: [['#ffb02a', '#ffe08a', '#ff8a2a'], ['#2a8ae8', '#8ac8ff', '#2a6ad8'], ['#e84a6a', '#ffb0c0', '#e84a6a'], ['#3ab08a', '#a0f0d0', '#2a8a6a'], ['#8a5ad8', '#d0b0ff', '#6a3ab0']],
    amazon: [['#8a8a6a', '#e8e0c8', '#c86a3a'], ['#5a6a5a', '#d8d0b0', '#8a5a3a'], ['#c8b060', '#f0e8c0', '#e8803a'], ['#6a7a8a', '#e0e4e8', '#e84a3a']],
  };
  const PATS = ['none', 'none', 'dots', 'vbands', 'hline', 'bars', 'spots', 'none'];
  function spec(fi) {
    if (SPEC[fi.id]) { const s = SPEC[fi.id]; return { shape: s[0], back: s[1], belly: s[2], fin: s[3], pat: s[4], patC: s[5] || '#2a2a2a', hk: 1 }; }
    const h = hashStr(fi.id), rule = RULES.find(([re]) => re.test(fi.name));
    const shape = rule ? rule[1] : 'fusiform', l = fi.locs[0];
    const pal = PALETTE[l === 'tropical' ? 'reef' : l === 'amazon' ? 'amazon' : ['stream', 'biglake'].includes(l) ? 'fresh' : 'sea'];
    const c = pal[h % pal.length], pat = PATS[(h >>> 5) % PATS.length], tint = ['#3a7ac8', '#c8a03a', '#3aa86a', '#c85a3a', '#8a5ac8', '#5a5a5a'][(h >>> 9) % 6], tk = ((h >>> 13) % 5) * 0.07;
    const back = mix(c[0], tint, tk);
    return { shape, back, belly: c[1], fin: mix(c[2], tint, tk), pat, patC: mix(back, '#000000', 0.45), hk: 0.86 + ((h >>> 17) % 7) * 0.045 };
  }

  // ---- 体の輪郭 ----
  const SHAPES = {   // L=全長(体), H=背の高さ, B=腹の深さ, tail=尾の形, dor=背びれ
    fusiform: { x0: 14, L: 150, H: 26, B: 24, tail: 'fork', dor: 'two' }, trout: { x0: 14, L: 150, H: 25, B: 23, tail: 'notch', dor: 'adipose' },
    deep: { x0: 20, L: 135, H: 38, B: 34, tail: 'fork', dor: 'spiny' }, disc: { x0: 28, L: 118, H: 46, B: 44, tail: 'round', dor: 'tall' },
    clown: { x0: 22, L: 135, H: 32, B: 30, tail: 'round', dor: 'spiny' }, tuna: { x0: 12, L: 156, H: 30, B: 30, tail: 'lunate', dor: 'tuna' },
    grouper: { x0: 14, L: 150, H: 30, B: 28, tail: 'round', dor: 'spiny' }, scorpion: { x0: 16, L: 140, H: 32, B: 26, tail: 'round', dor: 'spiny' },
    goby: { x0: 12, L: 156, H: 18, B: 18, tail: 'round', dor: 'two' }, catfish: { x0: 10, L: 158, H: 22, B: 22, tail: 'round', dor: 'adipose' },
    long: { x0: 8, L: 168, H: 13, B: 12, tail: 'fork', dor: 'rear' }, shark: { x0: 10, L: 152, H: 24, B: 22, tail: 'shark', dor: 'shark' },
    billfish: { x0: 34, L: 136, H: 22, B: 22, tail: 'lunate', dor: 'sail' }, puffer: { x0: 34, L: 118, H: 36, B: 38, tail: 'round', dor: 'small' },
    box: { x0: 34, L: 112, H: 30, B: 30, tail: 'round', dor: 'small' },
  };
  const shapeOf = sp => { const S = SHAPES[sp.shape]; return S && Object.assign({ base: S }, S, { H: S.H * (sp.hk || 1), B: S.B * (sp.hk || 1) }); };
  function bodyPath(S) {
    const x0 = S.x0, x1 = x0 + S.L, m = 56, H = S.H, B = S.B, st = Math.max(5, H * 0.24);
    if (S.base === SHAPES.box) return `M${x0} ${m - H * 0.6} Q${x0} ${m - H} ${x0 + 20} ${m - H} L${x1 - 14} ${m - H} Q${x1} ${m - H} ${x1} ${m - st} L${x1} ${m + st} Q${x1} ${m + B} ${x1 - 14} ${m + B} L${x0 + 20} ${m + B} Q${x0} ${m + B} ${x0} ${m + B * 0.6}Z`;
    return `M${x0} ${m + 2} C${x0 + 3} ${m - H * 0.8} ${x0 + S.L * 0.3} ${m - H * 1.12} ${x0 + S.L * 0.5} ${m - H} C${x0 + S.L * 0.75} ${m - H * 0.85} ${x1 - 10} ${m - st * 1.2} ${x1} ${m - st}`
      + ` L${x1} ${m + st} C${x1 - 10} ${m + st * 1.2} ${x0 + S.L * 0.75} ${m + B * 0.85} ${x0 + S.L * 0.5} ${m + B} C${x0 + S.L * 0.28} ${m + B * 1.1} ${x0 + 4} ${m + B * 0.7} ${x0} ${m + 2}Z`;
  }
  function tailPath(S) {
    const x1 = S.x0 + S.L, m = 56, st = Math.max(5, S.H * 0.24), T = Math.min(34, 200 - x1 - 2), F = S.H * 0.95;
    switch (S.tail) {
      case 'lunate': return `M${x1 - 2} ${m - st} Q${x1 + T * 0.5} ${m - F * 0.6} ${x1 + T} ${m - F * 1.1} Q${x1 + T * 0.45} ${m} ${x1 + T} ${m + F * 1.1} Q${x1 + T * 0.5} ${m + F * 0.6} ${x1 - 2} ${m + st}Z`;
      case 'round': return `M${x1 - 2} ${m - st} Q${x1 + T * 0.4} ${m - F * 0.9} ${x1 + T * 0.85} ${m - F * 0.5} Q${x1 + T * 1.05} ${m} ${x1 + T * 0.85} ${m + F * 0.5} Q${x1 + T * 0.4} ${m + F * 0.9} ${x1 - 2} ${m + st}Z`;
      case 'notch': return `M${x1 - 2} ${m - st} L${x1 + T * 0.9} ${m - F * 0.8} Q${x1 + T * 0.7} ${m} ${x1 + T * 0.9} ${m + F * 0.8} L${x1 - 2} ${m + st}Z`;
      case 'shark': return `M${x1 - 2} ${m - st} L${x1 + T} ${m - F * 1.5} Q${x1 + T * 0.6} ${m - F * 0.2} ${x1 + T * 0.55} ${m + F * 0.3} L${x1 + T * 0.7} ${m + F * 0.75} L${x1 - 2} ${m + st}Z`;
      default: return `M${x1 - 2} ${m - st} L${x1 + T} ${m - F * 1.0} Q${x1 + T * 0.45} ${m} ${x1 + T} ${m + F * 1.0} L${x1 - 2} ${m + st}Z`;
    }
  }
  function finPaths(S) {
    const x0 = S.x0, L = S.L, m = 56, H = S.H, B = S.B, top = x => m - H * (x < 0.5 ? 1.05 : 1 - (x - 0.5) * 1.1), out = [];
    const fin = (a, b, h) => `M${x0 + L * a} ${top(a) + 3} Q${x0 + L * (a + 0.1)} ${top(a) - h} ${x0 + L * b} ${top(b) - h * 0.4} L${x0 + L * b} ${top(b) + 3}Z`;
    switch (S.dor) {
      case 'two': out.push(fin(0.3, 0.45, H * 0.55), fin(0.55, 0.75, H * 0.45)); break;
      case 'adipose': out.push(fin(0.32, 0.5, H * 0.6), `M${x0 + L * 0.8} ${top(0.8) + 2} q6 -9 12 0Z`); break;
      case 'spiny': out.push(`M${x0 + L * 0.28} ${top(0.28) + 3} L${x0 + L * 0.3} ${top(0.3) - H * 0.55} L${x0 + L * 0.38} ${top(0.38) - H * 0.45} L${x0 + L * 0.46} ${top(0.46) - H * 0.5} L${x0 + L * 0.56} ${top(0.56) - H * 0.4} Q${x0 + L * 0.72} ${top(0.7) - H * 0.55} ${x0 + L * 0.8} ${top(0.8) + 2}Z`); break;
      case 'tall': out.push(`M${x0 + L * 0.3} ${top(0.3) + 3} Q${x0 + L * 0.5} ${top(0.4) - H * 0.75} ${x0 + L * 0.85} ${top(0.85) - 4} L${x0 + L * 0.8} ${top(0.8) + 3}Z`); break;
      case 'tuna': out.push(fin(0.25, 0.4, H * 0.7), fin(0.55, 0.65, H * 0.55)); for (let i = 0; i < 5; i++) out.push(`M${x0 + L * (0.72 + i * 0.05)} ${top(0.72 + i * 0.05) + 2} l3 -6 l3 6Z`); break;
      case 'rear': out.push(fin(0.68, 0.82, H * 0.9)); break;
      case 'shark': out.push(`M${x0 + L * 0.3} ${top(0.3) + 3} L${x0 + L * 0.42} ${top(0.4) - H * 1.3} Q${x0 + L * 0.45} ${top(0.45) - H * 0.4} ${x0 + L * 0.52} ${top(0.52) + 2}Z`, fin(0.75, 0.82, H * 0.3)); break;
      case 'sail': out.push(`M${x0 + L * 0.05} ${top(0.05) + 3} Q${x0 + L * 0.3} ${top(0.2) - H * 2.2} ${x0 + L * 0.65} ${top(0.6) - H * 0.4} L${x0 + L * 0.65} ${top(0.65) + 2}Z`); break;
      case 'small': out.push(fin(0.55, 0.68, H * 0.4)); break;
    }
    // しりびれ・胸びれ
    out.push(`M${x0 + L * 0.6} ${m + B * 0.8} Q${x0 + L * 0.68} ${m + B * 1.3} ${x0 + L * 0.78} ${m + B * 0.55}Z`);
    return out;
  }
  // ---- 模様 ----
  function pattern(sp, S, h) {
    const c = sp.patC, x0 = S.x0, L = S.L, m = 56, H = S.H, B = S.B, r = i => ((h >> (i % 24)) & 255) / 255;
    switch (sp.pat) {
      case 'vbands': return [0.18, 0.42, 0.66, 0.86].map(t => `<rect x="${x0 + L * t - 5}" y="0" width="10" height="110" fill="${c}" opacity=".85"/>`).join('');
      case 'bars': return Array.from({ length: 8 }, (_, i) => `<rect x="${x0 + L * (0.25 + i * 0.085)}" y="0" width="3.5" height="110" fill="${c}" opacity=".55"/>`).join('');
      case 'diag': return Array.from({ length: 7 }, (_, i) => `<path d="M${x0 + i * 26} 0 l30 110" stroke="${c}" stroke-width="6" opacity=".6"/>`).join('');
      case 'hline': case 'bassline': return `<path d="M${x0 + 8} ${m - 2} Q${x0 + L / 2} ${m - 6} ${x0 + L} ${m}" stroke="${c}" stroke-width="${sp.pat === 'bassline' ? 7 : 4}" fill="none" opacity=".85"/>`;
      case 'hlines': return [0, 1, 2, 3, 4, 5].map(i => `<path d="M0 ${m - H + i * 13} Q100 ${m - H + i * 13 - 6} 200 ${m - H + i * 13}" stroke="${c}" stroke-width="3" fill="none"/>`).join('');
      case 'dots': return Array.from({ length: 26 }, (_, i) => `<circle cx="${x0 + 20 + r(i * 3) * (L - 30)}" cy="${m - H * 0.8 + r(i * 7 + 1) * (H + B) * 0.8}" r="${1.8 + r(i) * 1.6}" fill="${c}" opacity=".8"/>`).join('');
      case 'spots': return Array.from({ length: 16 }, (_, i) => `<circle cx="${x0 + 22 + r(i * 5) * (L - 34)}" cy="${m - H * 0.85 + r(i * 11 + 2) * (H + B) * 0.75}" r="${3 + r(i + 4) * 3}" fill="${c}" opacity=".85"/>`).join('');
      case 'dotline': return Array.from({ length: 14 }, (_, i) => `<circle cx="${x0 + 18 + i * (L - 24) / 14}" cy="${m - 2}" r="1.8" fill="${c}"/>`).join('');
      case 'parr': case 'parrred': return Array.from({ length: 8 }, (_, i) => `<ellipse cx="${x0 + L * (0.22 + i * 0.085)}" cy="${m}" rx="5" ry="${H * 0.5}" fill="${c}" opacity=".45"/>`).join('')
        + (sp.pat === 'parrred' ? Array.from({ length: 9 }, (_, i) => `<circle cx="${x0 + L * (0.25 + i * 0.07)}" cy="${m - H * 0.35 + (i % 2) * 6}" r="2.2" fill="#e8402a"/>`).join('') : '');
      case 'rainbow': return `<path d="M${x0 + 10} ${m} Q${x0 + L / 2} ${m - 4} ${x0 + L} ${m}" stroke="${c}" stroke-width="10" fill="none" opacity=".7"/>` + pattern({ pat: 'dots', patC: '#3a3a2a' }, S, h);
      case 'neon': return `<path d="M${x0 + 18} ${m - 6} L${x0 + L * 0.8} ${m - 4}" stroke="${c}" stroke-width="6"/><rect x="${x0 + L * 0.5}" y="${m + 2}" width="${L * 0.5}" height="40" fill="#e83a3a"/>`;
      case 'cardinal': return `<path d="M${x0 + 18} ${m - 6} L${x0 + L} ${m - 4}" stroke="${c}" stroke-width="6"/><rect x="${x0}" y="${m + 2}" width="${L}" height="40" fill="#e83a3a"/>`;
      case 'clown': return [0.18, 0.5, 0.88].map((t, i) => `<rect x="${x0 + L * t - 7}" y="0" width="${i === 1 ? 16 : 12}" height="110" fill="#fff" stroke="#1a1a1a" stroke-width="2"/>`).join('');
      case 'oneband': return `<rect x="${x0 + L * 0.18 - 5}" y="0" width="11" height="110" fill="#fff" stroke="#1a1a1a" stroke-width="2"/>`;
      case 'hagi': return `<path d="M${x0 + 20} ${m - 10} Q${x0 + L * 0.5} ${m - H} ${x0 + L * 0.85} ${m - 4} Q${x0 + L * 0.5} ${m + 10} ${x0 + L * 0.3} ${m + 6} Q${x0 + L * 0.5} ${m - 8} ${x0 + 20} ${m - 10}Z" fill="${c}"/>`;
      case 'wavy': return Array.from({ length: 8 }, (_, i) => `<path d="M0 ${m - H + i * 12} q25 -6 50 0 t50 0 t50 0 t50 0" stroke="${c}" stroke-width="3" fill="none" opacity=".8"/>`).join('');
      case 'rings': return [10, 20, 30, 40].map(rr => `<circle cx="${x0 + L * 0.55}" cy="${m}" r="${rr}" fill="none" stroke="${c}" stroke-width="2.5" opacity=".8"/>`).join('');
      case 'mackerel': return Array.from({ length: 9 }, (_, i) => `<path d="M${x0 + 20 + i * 15} ${m - H} q6 10 0 ${H * 0.7}" stroke="${c}" stroke-width="3" fill="none"/>`).join('');
      case 'katsuo': return [0, 1, 2, 3].map(i => `<path d="M${x0 + 30} ${m + 4 + i * 6} L${x0 + L - 10} ${m + 2 + i * 4}" stroke="${c}" stroke-width="2.5"/>`).join('');
      case 'iwashi': return Array.from({ length: 7 }, (_, i) => `<circle cx="${x0 + 25 + i * 12}" cy="${m - 2}" r="2.4" fill="${c}"/>`).join('');
      case 'scute': return `<path d="M${x0 + L * 0.45} ${m} L${x0 + L} ${m}" stroke="${c}" stroke-width="5" stroke-dasharray="3 2"/>`;
      case 'scales': return Array.from({ length: 30 }, (_, i) => `<path d="M${x0 + 24 + (i % 10) * 12} ${m - H * 0.6 + Math.floor(i / 10) * 14} q6 6 12 0" stroke="${c}" stroke-width="1.6" fill="none" opacity=".6"/>`).join('');
      case 'peacock': return [0.3, 0.5, 0.7].map(t => `<rect x="${x0 + L * t - 4}" y="0" width="8" height="110" fill="${c}" opacity=".7"/>`).join('') + `<circle cx="${x0 + L - 4}" cy="${m}" r="6" fill="${c}" stroke="#ffd23a" stroke-width="2"/>`;
      case 'redtail': return `<rect x="${x0}" y="${m + 4}" width="${L}" height="50" fill="#f0f0e8"/>`;
      case 'pirarucu': return `<rect x="${x0 + L * 0.6}" y="0" width="${L}" height="110" fill="${c}" opacity=".55"/>` + pattern({ pat: 'scales', patC: '#1a2a1a' }, S, h);
      case 'blotch': return Array.from({ length: 9 }, (_, i) => `<ellipse cx="${x0 + 20 + r(i * 3) * (L - 30)}" cy="${m - H * 0.6 + r(i * 5 + 1) * (H + B) * 0.7}" rx="${6 + r(i) * 6}" ry="${4 + r(i + 2) * 4}" fill="${c}" opacity=".7"/>`).join('');
      case 'eyespots': return Array.from({ length: 12 }, (_, i) => `<circle cx="${40 + r(i * 3) * 120}" cy="${25 + r(i * 7) * 60}" r="5" fill="${c}" stroke="#1a1a1a" stroke-width="2"/>`).join('');
      case 'tora': return `<circle cx="${x0 + L * 0.5}" cy="${m}" r="9" fill="${c}" stroke="#fff" stroke-width="3"/>`;
      case 'napo': return Array.from({ length: 14 }, (_, i) => `<path d="M${x0 + 30 + i * 8} ${m - H} q4 ${H} 0 ${H * 2}" stroke="${c}" stroke-width="1.5" fill="none" opacity=".5"/>`).join('') + `<path d="M${x0 + 10} ${m - 14} q-2 -20 20 -30" stroke="${c}" stroke-width="3" fill="none"/>`;
      case 'ayu': return `<ellipse cx="${x0 + L * 0.3}" cy="${m - 4}" rx="7" ry="4" fill="${c}"/>`;
      case 'spines': return Array.from({ length: 22 }, (_, i) => `<path d="M${x0 + 10 + r(i * 3) * (L - 10)} ${m - H + r(i * 5) * (H + B)} l4 -4" stroke="${c}" stroke-width="2"/>`).join('');
      default: return '';
    }
  }
  const eye = (x, y, r = 5.5) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" stroke="#1d1d2b" stroke-width="2"/><circle cx="${x - 0.8}" cy="${y}" r="${r * 0.55}" fill="#151520"/><circle cx="${x - 2}" cy="${y - 1.8}" r="${r * 0.22}" fill="#fff"/>`;
  const OL = 'stroke="#1d1d2b" stroke-width="2.6" stroke-linejoin="round"';

  // ---- 特別な形（イカ・タコ・エイ・カレイ・ウナギ・エビ・マンボウ）----
  function special(sp, g, opts) {
    const c = sp, body = `url(#${g}b)`;
    switch (sp.shape) {
      case 'eel': case 'eelsilver': {
        const d = 'M12 58 C40 30 70 78 100 52 S160 36 192 56', w = sp.shape === 'eelsilver' ? 14 : 18;
        return `<path d="${d}" stroke="#1d1d2b" stroke-width="${w + 5}" fill="none" stroke-linecap="round"/><path d="${d}" stroke="${body}" stroke-width="${w}" fill="none" stroke-linecap="round"/>`
          + `<path d="M40 40 C70 60 90 36 140 40" stroke="${c.fin}" stroke-width="3" fill="none" opacity=".7"/>${eye(20, 52, 4)}`;
      }
      case 'flat': return `<ellipse cx="100" cy="56" rx="84" ry="44" fill="${c.fin}" ${OL}/><ellipse cx="96" cy="56" rx="72" ry="36" fill="${body}" ${OL}/><path d="M168 56 L192 40 L192 72Z" fill="${c.fin}" ${OL}/>`
        + `<g clip-path="url(#${g}c)">${pattern(sp, SHAPES.deep, hashStr(g))}</g>${eye(42, 42, 5)}${eye(52, 34, 5)}`;
      case 'ray': return `<path d="M100 14 L186 54 L100 92 L14 54Z" fill="${body}" ${OL}/><path d="M100 92 Q104 104 140 106" stroke="#1d1d2b" stroke-width="3" fill="none"/><g clip-path="url(#${g}c)">${pattern(sp, SHAPES.deep, hashStr(g))}</g>${eye(88, 40, 3.5)}${eye(112, 40, 3.5)}`;
      case 'squid': return `<path d="M120 56 C150 24 186 34 196 56 C186 78 150 88 120 56Z" fill="${body}" ${OL}/><path d="M180 40 L198 30 L196 56Z M180 72 L198 82 L196 56Z" fill="${c.fin}" ${OL}/>`
        + Array.from({ length: 8 }, (_, i) => `<path d="M124 ${48 + i * 2} Q80 ${30 + i * 8} ${20 + (i % 3) * 10} ${36 + i * 6}" stroke="${c.back}" stroke-width="${i < 2 ? 3 : 5}" fill="none" stroke-linecap="round"/>`).join('') + eye(128, 52, 5);
      case 'octopus': return `<ellipse cx="128" cy="40" rx="44" ry="32" fill="${body}" ${OL}/>` + Array.from({ length: 6 }, (_, i) => `<path d="M${96 + i * 10} 62 Q${70 + i * 16} 96 ${30 + i * 24} ${88 + (i % 2) * 10}" stroke="${c.back}" stroke-width="8" fill="none" stroke-linecap="round"/>`).join('') + eye(110, 52, 5) + eye(140, 52, 5);
      case 'shrimp': return `<path d="M30 60 C60 28 130 26 160 46 C176 58 170 76 150 78 C110 84 60 84 30 60Z" fill="${body}" ${OL}/>` + [60, 80, 100, 120, 140].map(x => `<path d="M${x} 36 q6 22 0 44" stroke="${c.fin}" stroke-width="2" fill="none"/>`).join('')
        + `<path d="M30 60 L6 50 M30 62 L4 66 M40 52 L10 20 M44 54 L20 14" stroke="${c.fin}" stroke-width="2"/><path d="M160 60 L192 48 L190 76Z" fill="${c.fin}" ${OL}/>${eye(40, 50, 4)}`;
      case 'sunfish': return `<path d="M70 8 L92 30 L116 30 L132 6 L126 40 L190 56 L126 72 L132 104 L116 82 L92 82 L70 104 L80 72 Q20 80 18 56 Q20 30 80 40Z" fill="${body}" ${OL}/>${eye(42, 50, 5)}`;
    }
    return null;
  }

  // 3D用: 体の部分だけを黒で塗った型（ひれ・尾を含まない）
  function maskInner(sp) {
    const S = shapeOf(sp), k = 'fill="#000"';
    if (S) return `<path d="${bodyPath(S)}" ${k}/>`;
    switch (sp.shape) {
      case 'eel': case 'eelsilver': return `<path d="M12 58 C40 30 70 78 100 52 S160 36 192 56" stroke="#000" stroke-width="${sp.shape === 'eelsilver' ? 14 : 18}" fill="none" stroke-linecap="round"/>`;
      case 'flat': return `<ellipse cx="96" cy="56" rx="72" ry="36" ${k}/>`;
      case 'ray': return `<path d="M100 18 L176 54 L100 88 L24 54Z" ${k}/>`;
      case 'squid': return `<path d="M120 56 C150 24 186 34 196 56 C186 78 150 88 120 56Z" ${k}/><ellipse cx="124" cy="54" rx="12" ry="13" ${k}/>`;
      case 'octopus': return `<ellipse cx="128" cy="42" rx="44" ry="32" ${k}/>`;
      case 'shrimp': return `<path d="M30 60 C60 28 130 26 160 46 C176 58 170 76 150 78 C110 84 60 84 30 60Z" ${k}/>`;
      case 'sunfish': return `<ellipse cx="90" cy="56" rx="72" ry="30" ${k}/>`;
    }
    return `<ellipse cx="100" cy="56" rx="84" ry="30" ${k}/>`;
  }
  // 体の厚み（体の高さに対する横幅の割合）
  const THICK = { fusiform: 0.55, trout: 0.5, deep: 0.36, disc: 0.24, clown: 0.42, tuna: 0.7, grouper: 0.6, scorpion: 0.62, goby: 0.8, catfish: 0.78,
    long: 0.8, shark: 0.75, billfish: 0.6, puffer: 0.9, box: 0.85, eel: 0.85, eelsilver: 0.35, flat: 0.16, ray: 0.14, squid: 0.62, octopus: 0.85, shrimp: 0.6, sunfish: 0.28 };
  function svg(fi, opts = {}) {
    if (opts.mask) return `<svg viewBox="0 -12 200 134" width="${opts.w || 200}" height="${opts.h || 134}" xmlns="http://www.w3.org/2000/svg">${maskInner(spec(fi))}</svg>`;
    const sp = spec(fi), id = 'fa' + (++uid), sil = !!opts.silhouette, w = opts.w || 200, h = opts.h || 134;
    const grad = sil ? '' : `<linearGradient id="${id}b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sp.back}"/><stop offset=".55" stop-color="${mix(sp.back, sp.belly, 0.55)}"/><stop offset="1" stop-color="${sp.belly}"/></linearGradient>`;
    let inner;
    const S = shapeOf(sp);
    if (S) {
      const bp = bodyPath(S), fins = finPaths(S).map(d => `<path d="${d}" fill="${sp.fin}" ${OL} opacity=".95"/>`).join('');
      const mouthY = 58, extra = sp.shape === 'catfish' ? `<path d="M${S.x0 + 4} ${mouthY} q-10 8 -12 22 M${S.x0 + 6} ${mouthY - 2} q-12 -2 -14 -14 M${S.x0 + 8} ${mouthY + 2} q-8 14 -4 26" stroke="#1d1d2b" stroke-width="1.6" fill="none"/>`
        : sp.shape === 'billfish' ? `<path d="M${S.x0 + 2} 55 L0 52 L${S.x0 + 2} 59Z" fill="${sp.back}" ${OL}/>` : sp.shape === 'shark' ? [0, 1, 2, 3].map(i => `<path d="M${S.x0 + 30 + i * 5} 46 q2 10 0 18" stroke="#1d1d2b" stroke-width="1.4" fill="none"/>`).join('') : '';
      inner = `<path d="${tailPath(S)}" fill="${sp.fin}" ${OL}/>${fins}<path d="${bp}" fill="url(#${id}b)" ${OL}/>`
        + `<g clip-path="url(#${id}c)">${pattern(sp, S, hashStr(fi.id))}<path d="M${S.x0 + 10} ${56 - S.H * 0.6} Q${S.x0 + S.L * 0.5} ${56 - S.H * 1.0} ${S.x0 + S.L * 0.85} ${56 - S.H * 0.5}" stroke="#fff" stroke-opacity=".45" stroke-width="3" fill="none"/></g>`
        + `<path d="M${S.x0 + S.L * 0.22} ${56 - S.H * 0.6} q8 ${S.H * 0.6} 0 ${S.H * 1.2}" stroke="#1d1d2b" stroke-opacity=".5" stroke-width="2" fill="none"/>`
        + `<path d="M${S.x0 + S.L * 0.28} ${60} q12 4 18 14 q-14 0 -18 -14Z" fill="${sp.fin}" stroke="#1d1d2b" stroke-width="1.5"/>`
        + extra + eye(S.x0 + S.L * 0.1 + 4, 50 - S.H * 0.05, Math.max(4.2, Math.min(7, S.H * 0.2)));
      inner = `<defs>${grad}<clipPath id="${id}c"><path d="${bp}"/></clipPath></defs>` + inner;
    } else {
      inner = `<defs>${grad}<clipPath id="${id}c"><ellipse cx="100" cy="56" rx="84" ry="44"/></clipPath></defs>` + special(sp, id, opts);
    }
    if (sil) inner = `<g fill="#3a3a52" stroke="#3a3a52" style="filter:brightness(0)" opacity="${opts.alpha || .55}">${inner.replace(/url\(#[a-z0-9]+b\)/g, '#3a3a52')}</g>`;
    return `<svg class="fish-svg" viewBox="0 -12 200 134" width="${w}" height="${h}" xmlns="http://www.w3.org/2000/svg">${inner}</svg>`;
  }
  // 3D用: イラストを画像にして、読み込めたら cb(canvas) を呼ぶ
  function toCanvas(fi, cb, opts = {}) {
    if (typeof Image === 'undefined') return;
    const W = opts.w || 512, H = Math.round(W * ASPECT), img = new Image(), s = svg(fi, Object.assign({}, opts, { w: W, h: H }));
    img.onload = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; c.getContext('2d').drawImage(img, 0, 0, W, H); cb(c); };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }
  root.GameFishArt = { spec, svg, toCanvas, SHAPES, THICK, shapeOf, ASPECT, VB_Y: -12, VB_H: 134 };
})(typeof window !== 'undefined' ? window : globalThis);
