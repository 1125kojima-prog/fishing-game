// ゲームデータ。魚・道具は実在のものを使う（ブランド名は使わず一般名称）。
// rarity: common / uncommon / rare / legendary
// size: [最小cm, 最大cm]  difficulty: 1(易)〜5(難)  price: 基本売値(コイン)
(function (root) {
  const LOCATIONS = [
    { id: 'stream',   name: '渓流',       desc: '澄んだ水の山あいの川。',     minPower: 1 },
    { id: 'harbor',   name: '港',         desc: '堤防と埠頭。足場が良く初心者向け。', minPower: 1 },
    { id: 'biglake',  name: '北の湖',     desc: '冷たく大きな湖。サケ・マス類の宝庫。', minPower: 2 },
    { id: 'rocks',    name: '磯',         desc: '岩場の荒磯。根魚と磯の大物。', minPower: 3 },
    { id: 'sand',     name: '砂浜',       desc: '日本の海岸。砂浜から海へ投げて釣る。', minPower: 2 },
    { id: 'amazon',   name: 'アマゾン川', desc: '密林を流れる南米の大河。',   minPower: 3 },
    { id: 'tropical', name: 'ビーチ',     desc: '南国リゾートの透き通る海。', minPower: 3 },
    { id: 'sandfar',  name: '遠投',       desc: '砂浜から思い切り遠投して届く沖。強い竿が必要。', minPower: 3 },
    { id: 'offshore', name: '沖合',       desc: '大型ボートで出る外洋（ホテルの掲示板の広告から）。', minPower: 4 },
  ];

  const RODS = [
    // rarity は魚と同じ5段階。color は3Dモデルの竿の色。名前は実在の製品名（各社の商標。性能はゲーム用の設定）
    { id: 'keiryu',   name: 'ダイワ 渓流X',            power: 1, price: 0,    rarity: 'common',    color: 0x3a3a52, desc: '軽くて繊細な、渓流向けののべ竿。' },
    { id: 'lure',     name: 'シマノ ゾディアス',        power: 2, price: 300,  rarity: 'common',    color: 0x2b4a6a, desc: '扱いやすいルアーロッド。' },
    { id: 'iso',      name: 'ダイワ 銀狼',              power: 3, price: 900,  rarity: 'uncommon',  color: 0x6a3a2a, desc: 'しなやかで粘る、磯・堤防向けの竿。' },
    { id: 'carbon',   name: 'シマノ エクスプライド',    power: 4, price: 1800, rarity: 'rare',      color: 0x22252e, desc: '軽くて強い、本格派のルアーロッド。' },
    { id: 'fune',     name: 'ダイワ 極鋭',              power: 5, price: 2500, rarity: 'rare',      color: 0x8a6a2a, desc: '大物に耐える、船釣り用の竿。' },
    { id: 'kohaku',   name: 'ダイワ スティーズ',        power: 5, price: 5200, rarity: 'epic',      color: 0xd89a3a, desc: 'あこがれの高級ロッド。どんな引きにも粘る。' },
    { id: 'ryujin',   name: 'シマノ ワールドシャウラ',  power: 6, price: 9800, rarity: 'legendary', color: 0x2fb8a8, desc: '世界の大物を狙う最高峰のロッド。主（ぬし）も寄せる。' },
  ];

  // リール: gear = 巻き取りの速さの倍率、drag = 糸が切れにくくなる度合い（0〜0.4）
  const REELS = [
    // 名前は実在の製品名（各社の商標。性能はゲーム用の設定）
    { id: 'basic',   name: 'シマノ セドナ',          gear: 1.0,  drag: 0,    price: 0,    rarity: 'common',    color: 0xd8dde6, desc: 'くせのない、はじめの1台。' },
    { id: 'hispeed', name: 'ダイワ レブロス',        gear: 1.2,  drag: 0,    price: 450,  rarity: 'uncommon',  color: 0x3a7be0, desc: '1回転で多く巻ける。寄せるのが速い。' },
    { id: 'smooth',  name: 'シマノ ツインパワー',    gear: 1.1,  drag: 0.15, price: 1300, rarity: 'rare',      color: 0x3ac08a, desc: '糸が出るのがなめらかで、切れにくい。' },
    { id: 'gouriki', name: 'ダイワ セルテート',      gear: 1.0,  drag: 0.3,  price: 3600, rarity: 'epic',      color: 0x8a5ad0, desc: '大物の突っ込みにも耐える頑丈なリール。' },
    { id: 'ginrei',  name: 'シマノ ステラ',          gear: 1.3,  drag: 0.35, price: 9200, rarity: 'legendary', color: 0xf0f4ff, desc: '最高峰のスピニングリール。速くて、切れない。' },
    { id: 'exist',   name: 'ダイワ イグジスト',      gear: 1.35, drag: 0.3,  price: 9400, rarity: 'legendary', color: 0x2b2b3a, desc: '軽さと巻きの速さをきわめたフラッグシップ。' },
  ];
  const BAITS = [
    { id: 'mimizu',   name: 'ミミズ',         price: 0,   desc: '定番の生き餌。' },
    { id: 'aoimushi', name: 'アオイソメ',     price: 80,  desc: '海釣りの定番、ゴカイの仲間。' },
    { id: 'okiami',   name: 'オキアミ',       price: 120, desc: '小さなエビ。堤防釣りの撒き餌兼用。' },
    { id: 'neriesa',  name: '練り餌',         price: 60,  desc: '淡水魚向けの練り餌。' },
    { id: 'minnow',   name: 'ミノー',         price: 250, desc: '小魚を模したハードルアー。' },
    { id: 'spinner',  name: 'スピナー',       price: 200, desc: '回転するブレードで誘うルアー。' },
    { id: 'worm',     name: 'ワーム',         price: 220, desc: '柔らかい素材のルアー。' },
    { id: 'egi',      name: 'エギ',           price: 400, desc: 'イカ釣り専用の和製ルアー。' },
    { id: 'jig',      name: 'メタルジグ',     price: 600, desc: '金属製の重いルアー。沖の青物向け。' },
    { id: 'popper',   name: 'ポッパー',       price: 500, desc: '水面でポコポコ音を立てるルアー。大型肉食魚向け。' },
    { id: 'ebi',      name: '生きエビ',       price: 150, desc: '大型魚も好む生き餌。' },
    { id: 'ikagire',  name: 'イカの切り身',   price: 180, desc: '匂いが強い餌。根魚や青物に。' },
    { id: 'sanma',    name: 'サンマの切り身', price: 220, desc: '脂の多い切り身。大物が寄ってくる。' },
    { id: 'zarigani', name: 'ザリガニ',       price: 160, desc: '淡水の肉食魚が好む生き餌。' },
    { id: 'spoon',    name: 'スプーン',       price: 0,   desc: '最初から持っているルアー。ひらひら揺れて誘う。' },
    { id: 'crank',    name: 'クランクベイト', price: 300, desc: '潜りながら泳ぐハードルアー。' },
    { id: 'jighead',  name: 'ジグヘッド',     price: 160, desc: 'ワームを付けて使う小型ルアー。' },
    { id: 'vib',      name: 'バイブレーション', price: 280, desc: '震えながら沈む、よく動くルアー。' },
    { id: 'shad',     name: 'シャッド',       price: 260, desc: '細身で小魚そっくりのルアー。' },
    { id: 'swimbait', name: 'スイムベイト',   price: 420, desc: '大きな魚影のゆったり泳ぐルアー。' },
    { id: 'pencil',   name: 'ペンシルベイト', price: 450, desc: '水面を左右に滑らせる表層ルアー。' },
  ];

  // ルアー（巻いて誘う）か、餌（止めて待つ）か
  const LURES = ['minnow', 'spinner', 'worm', 'egi', 'jig', 'popper', 'spoon', 'crank', 'jighead', 'pencil', 'vib', 'shad', 'swimbait'];
  // 対応サイズ（狙える魚の大きさ cm）。表示のみ
  const BAIT_SIZE = { mimizu: [10, 40], aoimushi: [10, 40], okiami: [5, 30], neriesa: [5, 40], ebi: [20, 100], ikagire: [20, 80], sanma: [40, 150], zarigani: [30, 120],
    vib: [15, 60], shad: [10, 40], swimbait: [30, 100], minnow: [15, 60], spinner: [10, 40], worm: [15, 60], egi: [15, 50], jig: [40, 200], popper: [30, 130], spoon: [10, 45], crank: [20, 70], jighead: [10, 35], pencil: [40, 110] };
  // サイズ区分: SS <15cm / S 15〜30 / M 30〜60 / L 60〜100 / XL 100〜200 / 2XL 200cm〜
  const SIZE_CLASSES = ['SS', 'S', 'M', 'L', 'XL', '2XL'], sizeClass = cm => cm < 15 ? 0 : cm < 30 ? 1 : cm < 60 ? 2 : cm < 100 ? 3 : cm < 200 ? 4 : 5;
  BAITS.forEach(b => { const [lo, hi] = BAIT_SIZE[b.id].map(sizeClass); b.sizeFrom = SIZE_CLASSES[lo]; b.sizeTo = SIZE_CLASSES[hi]; b.size = lo === hi ? SIZE_CLASSES[lo] : SIZE_CLASSES[lo] + '〜' + SIZE_CLASSES[hi]; });
  BAITS.forEach(b => { b.kind = LURES.includes(b.id) ? 'lure' : 'bait'; });

  const f = (id, name, sci, locs, rarity, size, baits, difficulty, price) =>
    ({ id, name, sci, locs, rarity, size, baits, difficulty, price });

  const FISH = [
    // 渓流
    f('iwana',    'イワナ',         'Salvelinus leucomaenis',     ['stream'], 'uncommon',  [15, 40],  ['mimizu', 'spinner'],  3, 120),
    f('yamame',   'ヤマメ',         'Oncorhynchus masou',         ['stream'], 'uncommon',  [12, 35],  ['mimizu', 'minnow'],   3, 110),
    f('amago',    'アマゴ',         'Oncorhynchus masou ishikawae',['stream'], 'rare',     [12, 30],  ['mimizu', 'spinner'],  4, 200),
    f('nijimasu', 'ニジマス',       'Oncorhynchus mykiss',        ['stream'], 'common', [20, 60], ['neriesa', 'spinner'], 2, 80),
    f('kawamutsu','カワムツ',       'Candidia temminckii',        ['stream'], 'common',    [8, 18],   ['mimizu', 'neriesa'],  1, 30),
    // 湖・野池
    f('bass',     'ブラックバス',   'Micropterus salmoides',      ['stream'],   'common',    [25, 60],  ['worm', 'minnow'],     3, 90),
    f('bluegill', 'ブルーギル',     'Lepomis macrochirus',        ['stream'],   'common',    [10, 25],  ['mimizu', 'neriesa'],  1, 25),
    f('koi',      'コイ',           'Cyprinus carpio',            ['stream'],   'uncommon',  [30, 90],  ['neriesa'],            3, 130),
    f('herabuna','ヘラブナ',       'Carassius cuvieri',          ['stream'],   'uncommon',  [20, 45],  ['neriesa'],            2, 100),
    f('wakasagi', 'ワカサギ',       'Hypomesus nipponensis',      ['stream'],   'common',    [6, 14],   ['neriesa'],            1, 35),
    f('raigyo',   'ライギョ',       'Channa argus',               ['stream'],   'rare',      [40, 90],  ['worm'],               4, 240),
    f('ito',      'イトウ',         'Hucho perryi',               ['stream'],   'legendary', [80, 150], ['minnow'],             5, 1200),
    // 港・堤防
    f('aji',      'マアジ',         'Trachurus japonicus',        ['sand', 'harbor'], 'common',    [12, 30],  ['okiami', 'aoimushi'], 1, 40),
    f('iwashi',   'マイワシ',       'Sardinops melanostictus',    ['sand', 'harbor'], 'common',    [10, 22],  ['okiami'],             1, 30),
    f('saba',     'マサバ',         'Scomber japonicus',          ['sand', 'harbor'], 'common',    [20, 45],  ['okiami', 'jig'],      2, 60),
    f('mebaru',   'メバル',         'Sebastes inermis',           ['sand', 'harbor', 'rocks'], 'uncommon',  [12, 28],  ['aoimushi', 'worm'],   2, 110),
    f('kasago',   'カサゴ',         'Sebastiscus marmoratus',     ['sand', 'harbor', 'rocks'], 'uncommon',  [12, 30],  ['aoimushi', 'worm'],   2, 120),
    f('kisu',     'シロギス',       'Sillago japonica',           ['sand'], 'uncommon',  [14, 28],  ['aoimushi'],           2, 100),
    f('kurodai',  'クロダイ',       'Acanthopagrus schlegelii',   ['sand', 'harbor', 'rocks'], 'rare',      [25, 55],  ['okiami', 'aoimushi'], 4, 260),
    f('aori',     'アオリイカ',     'Sepioteuthis lessoniana',    ['sand', 'harbor'], 'rare',      [20, 45],  ['egi'],                4, 280),
    // 沖合
    f('madai',    'マダイ',         'Pagrus major',               ['sandfar', 'offshore'], 'uncommon', [30, 80], ['okiami', 'jig'],      3, 350),
    f('hirame',   'ヒラメ',         'Paralichthys olivaceus',     ['sandfar', 'offshore'], 'rare',     [40, 90], ['minnow', 'jig'],      4, 500),
    f('buri',     'ブリ',           'Seriola quinqueradiata',     ['sandfar', 'offshore'], 'rare',     [60, 100],['jig'],                4, 600),
    f('katsuo',   'カツオ',         'Katsuwonus pelamis',         ['sandfar', 'offshore'], 'uncommon', [40, 80], ['jig'],                3, 300),
    f('kuromaguro','クロマグロ',    'Thunnus orientalis',         ['offshore'], 'legendary',[120,280],['jig'],                5, 3000),
    // アマゾン川
    f('piranha',  'ピラニア',       'Pygocentrus nattereri',      ['amazon'], 'common',    [15, 35],  ['minnow', 'ebi'],      2, 70),
    f('tambaqui', 'タンバキ',       'Colossoma macropomum',       ['amazon'], 'uncommon',  [40, 90],  ['worm', 'neriesa'],    3, 180),
    f('peacock',  'ピーコックバス', 'Cichla temensis',            ['amazon'], 'rare',      [30, 70],  ['minnow', 'popper'],   4, 280),
    f('arowana',  'シルバーアロワナ','Osteoglossum bicirrhosum',  ['amazon'], 'rare',      [50, 100], ['popper', 'minnow'],   4, 320),
    f('redtail',  'レッドテールキャット','Phractocephalus hemioliopterus',['amazon'],'rare',[60, 130], ['ebi', 'mimizu'],      4, 350),
    f('piraiba',  'ピライーバ',     'Brachyplatystoma filamentosum',['amazon'], 'rare',    [90, 200], ['ebi'],                5, 480),
    f('arapaima', 'ピラルク',       'Arapaima gigas',             ['amazon'], 'legendary', [150, 300],['jig', 'ebi'],         5, 3500),
    // ビーチ（南国）
    f('sumeji',   'スズメダイ',     'Abudefduf vaigiensis',       ['tropical'], 'common',  [8, 18],   ['okiami', 'aoimushi'], 1, 25),
    f('dazu',     'ダツ',           'Tylosurus crocodilus',       ['tropical'], 'common',  [50, 100], ['minnow', 'popper'],   2, 80),
    f('hamafue',  'ハマフエフキ',   'Lethrinus nebulosus',        ['tropical'], 'uncommon',[30, 70],  ['okiami', 'ebi'],      3, 200),
    f('barracuda','オニカマス',     'Sphyraena barracuda',        ['tropical'], 'uncommon',[50, 120], ['minnow', 'popper'],   3, 220),
    f('omonhata', 'オオモンハタ',   'Epinephelus areolatus',      ['tropical'], 'rare',    [25, 60],  ['worm', 'ebi'],        4, 300),
    f('isomaguro','イソマグロ',     'Gymnosarda unicolor',        ['tropical'], 'rare',    [70, 150], ['jig'],                5, 520),
    f('gt',       'ロウニンアジ',   'Caranx ignobilis',           ['tropical'], 'rare',    [60, 150], ['popper', 'jig'],      5, 650),
    f('napoleon', 'ナポレオンフィッシュ','Cheilinus undulatus',    ['tropical'], 'legendary',[100, 200],['ebi', 'okiami'],     5, 2800),
    // 沖合（大型ボートのトローリング）
    f('shiira',   'シイラ',         'Coryphaena hippurus',        ['sandfar', 'offshore'], 'uncommon',[60, 130], ['jig'],                3, 320),
    f('kihada',   'キハダ',         'Thunnus albacares',          ['offshore'], 'rare',    [80, 180], ['jig'],                5, 900),
    f('makajiki', 'マカジキ',       'Kajikia audax',              ['offshore'], 'rare',    [150, 280],['jig', 'popper'],      5, 1500),
    f('kurokajiki','クロカジキ',    'Makaira mazara',             ['offshore'], 'legendary',[250, 450],['jig'],               5, 6000),
    // 北の湖（サケ・マス類）
    f('brown',    'ブラウントラウト','Salmo trutta',              ['biglake'], 'common',   [30, 70],  ['spinner', 'minnow', 'mimizu'], 3, 120),
    f('sockeye',  'ベニザケ',       'Oncorhynchus nerka',         ['biglake'], 'uncommon', [45, 80],  ['spinner', 'okiami'],  3, 200),
    f('coho',     'ギンザケ',       'Oncorhynchus kisutch',       ['biglake'], 'uncommon', [50, 90],  ['spinner', 'minnow'],  3, 210),
    f('smallmouth','スモールマウスバス','Micropterus dolomieu',    ['biglake'], 'common',   [25, 55],  ['worm', 'minnow'],     2, 100),
    f('laketrout','レイクトラウト', 'Salvelinus namaycush',       ['biglake'], 'rare',     [60, 120], ['minnow', 'jig'],      4, 420),
    f('pike',     'ノーザンパイク', 'Esox lucius',                ['biglake'], 'rare',     [60, 130], ['minnow', 'popper'],   4, 450),
    f('muskie',   'マスキーパイク', 'Esox masquinongy',           ['biglake'], 'legendary',[90, 160], ['popper', 'minnow'],   5, 2500),
    f('sturgeon', 'シロチョウザメ', 'Acipenser transmontanus',    ['biglake'], 'legendary',[150, 350],['worm', 'mimizu'],     5, 4000),
    // 磯
    f('mejina',   'メジナ',         'Girella punctata',           ['rocks'], 'common',     [20, 45],  ['okiami'],             2, 90),
    f('ainame',   'アイナメ',       'Hexagrammos otakii',         ['rocks'], 'uncommon',   [20, 45],  ['aoimushi', 'worm'],   2, 140),
    f('kurosoi',  'クロソイ',       'Sebastes schlegelii',        ['rocks'], 'uncommon',   [25, 55],  ['worm', 'minnow'],     3, 170),
    f('utsubo',   'ウツボ',         'Gymnothorax kidako',         ['rocks'], 'uncommon',   [40, 80],  ['aoimushi', 'ebi'],    3, 160),
    f('kawahagi', 'カワハギ',       'Stephanolepis cirrhifer',    ['rocks'], 'uncommon',   [15, 30],  ['aoimushi', 'okiami'], 3, 130),
    f('ishidai',  'イシダイ',       'Oplegnathus fasciatus',      ['rocks'], 'rare',       [30, 70],  ['ebi', 'aoimushi'],    4, 400),
    f('hirasuzuki','ヒラスズキ',    'Lateolabrax latus',          ['rocks'], 'rare',       [50, 100], ['minnow', 'popper'],   5, 520),
    f('ishigakidai','イシガキダイ', 'Oplegnathus punctatus',      ['rocks'], 'legendary',  [50, 90],  ['ebi'],                5, 2200),
    // 港
    f('konoshiro','コノシロ',       'Konosirus punctatus',        ['harbor'], 'common',    [12, 25],  ['okiami'],             1, 35),
    f('sayori',   'サヨリ',         'Hyporhamphus sajori',        ['harbor'], 'common',    [20, 40],  ['okiami'],             2, 60),
    f('bora',     'ボラ',           'Mugil cephalus',             ['harbor'], 'common',    [25, 60],  ['neriesa', 'okiami'],  2, 70),
    f('karei',    'マコガレイ',     'Pseudopleuronectes yokohamae',['harbor'], 'uncommon', [20, 40],  ['aoimushi'],           3, 150),
    f('suzuki',   'スズキ',         'Lateolabrax japonicus',      ['harbor'], 'uncommon',  [40, 90],  ['minnow', 'worm', 'aoimushi'], 3, 240),
  ];

  // 時間帯・天気の仕組み。魚ごとの好み（合うと出やすい）。
  const TIMES = [
    { id: 'morning', name: '朝' }, { id: 'noon', name: '昼' },
    { id: 'evening', name: '夕' }, { id: 'night', name: '夜' },
  ];
  const WEATHERS = [
    { id: 'sunny', name: '晴れ', weight: 5 }, { id: 'cloudy', name: '曇り', weight: 3 },
    { id: 'rainy', name: '雨', weight: 2 },
  ];
  const M = 'morning', N = 'noon', E = 'evening', G = 'night', S = 'sunny', C = 'cloudy', R = 'rainy';
  const HABITS = {
    iwana: { times: [M, E], weather: [C, R] }, yamame: { times: [M], weather: [S, C] },
    amago: { times: [M, E], weather: [C] },    nijimasu: { times: [N], weather: [S] },
    kawamutsu: { times: [N], weather: [S] },   bass: { times: [M, E], weather: [C] },
    bluegill: { times: [N], weather: [S] },    koi: { times: [N], weather: [S, C] },
    herabuna: { times: [M], weather: [C] },    wakasagi: { times: [M], weather: [C] },
    raigyo: { times: [E], weather: [R] },      ito: { times: [G], weather: [R, C] },
    aji: { times: [E, G], weather: [C] },      iwashi: { times: [M], weather: [S] },
    saba: { times: [M], weather: [C] },        mebaru: { times: [G], weather: [C, R] },
    kasago: { times: [G], weather: [C, R] },   kisu: { times: [N], weather: [S] },
    kurodai: { times: [G], weather: [R] },     aori: { times: [E, G], weather: [C] },
    madai: { times: [M], weather: [C] },       hirame: { times: [M], weather: [C] },
    buri: { times: [M], weather: [C, R] },     katsuo: { times: [N], weather: [S] },
    kuromaguro: { times: [E], weather: [C] },
    piranha: { times: [N], weather: [S] },     tambaqui: { times: [M, E], weather: [C] },
    peacock: { times: [M], weather: [S] },     arowana: { times: [E, G], weather: [C, R] },
    redtail: { times: [G], weather: [R] },     piraiba: { times: [G], weather: [R, C] },
    arapaima: { times: [M], weather: [C] },    sumeji: { times: [N], weather: [S] },
    dazu: { times: [M], weather: [S] },        hamafue: { times: [N, E], weather: [C] },
    barracuda: { times: [E], weather: [C] },   omonhata: { times: [G], weather: [C] },
    isomaguro: { times: [E], weather: [S, C] },gt: { times: [M], weather: [S] },
    napoleon: { times: [N], weather: [S] },
    shiira: { times: [N], weather: [S] },      kihada: { times: [M], weather: [S, C] },
    makajiki: { times: [M], weather: [C] },    kurokajiki: { times: [E], weather: [C, R] },
    brown: { times: [M, E], weather: [C] },    sockeye: { times: [M], weather: [C, R] },
    coho: { times: [M, E], weather: [C] },     smallmouth: { times: [N], weather: [S] },
    laketrout: { times: [M], weather: [C] },   pike: { times: [E], weather: [C, R] },
    muskie: { times: [G], weather: [R] },      sturgeon: { times: [G], weather: [C] },
    mejina: { times: [M, E], weather: [S, C] },ainame: { times: [M], weather: [C] },
    kurosoi: { times: [G], weather: [C, R] },  utsubo: { times: [G], weather: [R] },
    kawahagi: { times: [N], weather: [S] },    ishidai: { times: [E], weather: [S] },
    hirasuzuki: { times: [G], weather: [R] },  ishigakidai: { times: [M], weather: [S] },
    konoshiro: { times: [M], weather: [C] },   sayori: { times: [M], weather: [S] },
    bora: { times: [N], weather: [S, C] },     karei: { times: [E], weather: [C] },
    suzuki: { times: [G, E], weather: [R, C] },
  };
  // 服（釣具屋のウェアコーナー）。slot: hat/top/bottom/shoes。style で形、color/color2 で色が決まる
  const CLOTHES = [
    { id: 'nohat',   slot: 'hat', name: 'なし',               price: 0,    style: 'none' },
    { id: 'cap',     slot: 'hat', name: 'ベースボールキャップ', price: 0,    style: 'cap', color: 0xe8727a, color2: 0xffffff },
    { id: 'cap_navy',slot: 'hat', name: 'ネイビーキャップ',   price: 250,  style: 'cap', color: 0x2f3f6a, color2: 0xf2b84b },
    { id: 'bucket',  slot: 'hat', name: 'バケットハット',     price: 300,  style: 'bucket', color: 0xc9b48a },
    { id: 'straw',   slot: 'hat', name: '麦わら帽子',         price: 400,  style: 'straw', color: 0xf2d27a, color2: 0xe0503a },
    { id: 'beanie',  slot: 'hat', name: 'ニット帽',           price: 350,  style: 'beanie', color: 0x5cc97a, color2: 0xffffff },
    { id: 'vest',    slot: 'top', name: 'フィッシングベスト', price: 0,    style: 'vest', color: 0xffffff, color2: 0xf2b84b, sleeve: 'short' },
    { id: 'tee',     slot: 'top', name: 'Tシャツ（空色）',    price: 200,  style: 'tee', color: 0x7cc8f6, collar: 0xffffff, sleeve: 'short' },
    { id: 'border',  slot: 'top', name: 'マリンボーダー',     price: 450,  style: 'tee', tex: 'border', color: 0xffffff, color2: 0x2f5fb0, collar: 0x2f5fb0, sleeve: 'long' },
    { id: 'aloha',   slot: 'top', name: 'アロハシャツ',       price: 500,  style: 'tee', tex: 'aloha', color: 0x2fa7a0, color2: 0xffffff, collar: 0xffffff, sleeve: 'short' },
    { id: 'hoodie',  slot: 'top', name: 'パーカー',           price: 600,  style: 'hoodie', color: 0xff8a5c, color2: 0xe86a3c, sleeve: 'long' },
    { id: 'jacket',  slot: 'top', name: 'フィッシングジャケット', price: 900, style: 'jacket', color: 0x3a3a52, color2: 0x2f7fd0, sleeve: 'long' },
    { id: 'jeans',   slot: 'bottom', name: 'デニム',          price: 0,    style: 'long', color: 0x3c6fb5 },
    { id: 'shorts',  slot: 'bottom', name: 'ハーフパンツ',    price: 300,  style: 'shorts', color: 0xc9b48a },
    { id: 'cargo',   slot: 'bottom', name: 'カーゴパンツ',    price: 450,  style: 'cargo', color: 0x6b7a4a, color2: 0x5a6a3a },
    { id: 'waders',  slot: 'bottom', name: 'ウェーダー',      price: 1200, style: 'waders', color: 0x4a5a3a },
    { id: 'boots',   slot: 'shoes', name: 'ブーツ',           price: 0,    style: 'boots', color: 0x5a3b22 },
    { id: 'sneaker', slot: 'shoes', name: 'スニーカー',       price: 300,  style: 'sneaker', color: 0xffffff, color2: 0xe8727a },
    { id: 'sandals', slot: 'shoes', name: 'ビーチサンダル',   price: 200,  style: 'sandals', color: 0x7a5a3a, color2: 0x2fa7a0 },
  ];
  const SLOT_NAME = { hat: '帽子', top: 'トップス', bottom: 'ボトムス', shoes: 'くつ' };
  // ルアーのカラー（実在ルアーに多い定番色の系統。時間帯・天気で効きが変わる）
  const COLORS = [
    { id: 'chart',  name: 'チャート',   hex: '#d4ff3a', times: [],        weather: ['rainy', 'cloudy'] },
    { id: 'pink',   name: 'ピンク',     hex: '#ff8fc0', times: ['morning', 'evening'], weather: [] },
    { id: 'gold',   name: 'ゴールド',   hex: '#f0c040', times: [],        weather: ['cloudy'] },
    { id: 'silver', name: 'シルバー',   hex: '#d8e2ee', times: [],        weather: ['sunny'] },
    { id: 'blue',   name: 'ブルーバック', hex: '#3a7be0', times: ['noon'], weather: ['sunny'] },
    { id: 'glow',   name: 'グロー',     hex: '#b8ffd0', times: ['night', 'evening'], weather: [] },
    { id: 'akakin', name: '赤金',       hex: '#e0503a', times: ['evening'], weather: ['cloudy'] },
  ];
  BAITS.forEach(b => { b.family = b.id; });
  BAITS.filter(b => b.kind === 'lure').slice().forEach(b => {
    b.colorName = 'ナチュラル'; b.hex = '#c8b08a'; b.times = []; b.weather = [];
    COLORS.forEach(c => BAITS.push({ id: b.id + '_' + c.id, family: b.id, name: b.name + '（' + c.name + '）', price: Math.round((b.price * 0.7 + 80) / 10) * 10,
      desc: b.desc, kind: 'lure', size: b.size, sizeFrom: b.sizeFrom, sizeTo: b.sizeTo, colorName: c.name, hex: c.hex, times: c.times, weather: c.weather }));
  });
  // 新しい餌・ルアーの効く魚（似た仲間のルアー・餌に反応する）
  const ALSO = { spinner: ['spoon', 'shad'], minnow: ['crank', 'vib'], worm: ['jighead', 'swimbait'], popper: ['pencil'], jig: ['sanma', 'ikagire'], aoimushi: ['ikagire'], ebi: ['ikagire'] };
  FISH.forEach(fi => { const add = []; fi.baits.forEach(b => (ALSO[b] || []).forEach(x => add.push(x)));
    if (fi.locs.some(l => ['stream', 'biglake', 'amazon'].includes(l)) && fi.baits.includes('worm')) add.push('zarigani');
    add.forEach(x => { if (!fi.baits.includes(x)) fi.baits.push(x); }); });
  FISH.forEach(fi => { fi.times = HABITS[fi.id].times; fi.weather = HABITS[fi.id].weather; });

  root.GameData = { REELS, CLOTHES, SLOT_NAME, LOCATIONS, RODS, BAITS, FISH, TIMES, WEATHERS };
  if (typeof module !== 'undefined') module.exports = root.GameData;
})(typeof window !== 'undefined' ? window : globalThis);
