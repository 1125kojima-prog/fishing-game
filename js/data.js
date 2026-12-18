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
    { id: 'sandfar',  name: '遠投',       desc: '砂浜から思い切り遠投して届く沖。強いロッドが必要。', minPower: 3 },
    { id: 'offshore', name: '沖合',       desc: '大型ボートで出る外洋（ホテルの掲示板の広告から）。', minPower: 4 },
  ];

  const RODS = [
    // rarity は魚と同じ5段階。color は3Dモデルの竿の色。名前はゲームオリジナル（id はセーブに入っているので変えない）
    { id: 'keiryu',   name: 'フローネ', power: 1, price: 0,    rarity: 'common',    color: 0x3a3a52, desc: '軽くて繊細な、渓流向けのロッド。' },
    { id: 'lure',     name: 'ヴェリス', power: 2, price: 300,  rarity: 'common',    color: 0x2b4a6a, desc: '扱いやすいルアーロッド。' },
    { id: 'iso',      name: 'ガルディオ', power: 3, price: 900,  rarity: 'uncommon',  color: 0x6a3a2a, desc: 'しなやかで粘る、磯・堤防向けのロッド。' },
    { id: 'carbon',   name: 'シエルヴァ', power: 4, price: 1800, rarity: 'rare',      color: 0x22252e, desc: '軽くて強い、本格派のルアーロッド。' },
    { id: 'fune',     name: 'プロフォンダ', power: 5, price: 2500, rarity: 'rare',      color: 0x8a6a2a, desc: '大物に耐える、船釣り用のロッド。' },
    { id: 'kohaku',   name: 'アルヴェスタ', power: 5, price: 5200, rarity: 'epic',      color: 0xd89a3a, desc: 'あこがれの高級ロッド。どんな引きにも粘る。' },
    { id: 'ryujin',   name: 'アステリオン', power: 6, price: 9800, rarity: 'legendary', color: 0x2fb8a8, desc: '世界の大物を狙う最高峰のロッド。主（ぬし）も寄せる。' },
  ];

  // リール: gear = 巻き取りの速さの倍率、drag = 糸が切れにくくなる度合い（0〜0.4）
  const REELS = [
    // 名前はゲームオリジナル（id はセーブに入っているので変えない）
    { id: 'basic',   name: 'リプリア', gear: 1.0,  drag: 0,    price: 0,    rarity: 'common',    color: 0xd8dde6, desc: 'くせのない、はじめの1台。' },
    { id: 'hispeed', name: 'スピラス', gear: 1.2,  drag: 0,    price: 450,  rarity: 'uncommon',  color: 0x3a7be0, desc: '1回転で多く巻ける。寄せるのが速い。' },
    { id: 'smooth',  name: 'シルクレア', gear: 1.1,  drag: 0.15, price: 1300, rarity: 'rare',      color: 0x3ac08a, desc: '糸が出るのがなめらかで、切れにくい。' },
    { id: 'gouriki', name: 'フォルティア', gear: 1.0,  drag: 0.3,  price: 3600, rarity: 'epic',      color: 0x8a5ad0, desc: '大物の突っ込みにも耐える頑丈なリール。' },
    { id: 'ginrei',  name: 'ルナストラ', gear: 1.3,  drag: 0.35, price: 9200, rarity: 'legendary', color: 0xf0f4ff, desc: '最高峰のスピニングリール。速くて、切れない。' },
    { id: 'exist',   name: 'ノッテ', gear: 1.35, drag: 0.3,  price: 9400, rarity: 'legendary', color: 0x2b2b3a, desc: '軽さと巻きの速さをきわめたフラッグシップ。' },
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
    // 釣り人ランクで手に入る限定の服（rank: 必要ランク。店には並ばず、ランクが上がるともらえる）
    { id: 'cap_gold',      slot: 'hat',    name: 'ゴールドキャップ',   price: 0, rank: 5,  style: 'cap', color: 0xd9a21b, color2: 0xfff1b8 },
    { id: 'jacket_master', slot: 'top',    name: 'マスターのジャケット', price: 0, rank: 15, style: 'jacket', color: 0x1f2a44, color2: 0xd9a21b, sleeve: 'long' },
    { id: 'cargo_black',   slot: 'bottom', name: 'ブラックカーゴ',     price: 0, rank: 25, style: 'cargo', color: 0x2a2a30, color2: 0x1c1c22 },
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
  // 追加の魚（1エリアに約50種）。1行 = id|名前|学名|場所|レア度|サイズ|好きな餌|むずかしさ|基本の売値|時間帯|天気
  //   時間帯 M=朝 N=昼 E=夕 G=夜 / 天気 S=晴れ C=曇り R=雨
  const MORE_FISH = `
oikawa|オイカワ|Opsariichthys platypus|stream|common|8-16|mimizu,neriesa|1|30|N|S
ugui|ウグイ|Pseudaspius hakonensis|stream|common|12-35|mimizu,neriesa,spinner|1|40|M|C
aburahaya|アブラハヤ|Rhynchocypris lagowskii steindachneri|stream|common|6-14|mimizu|1|25|N|C
takahaya|タカハヤ|Rhynchocypris oxycephala jouyi|stream|common|6-12|mimizu|1|25|M|S
kajika|カジカ|Cottus pollux|stream|uncommon|8-17|mimizu,ebi|2|90|G|C,R
donko|ドンコ|Odontobutis obscura|stream|common|10-25|mimizu,ebi|1|45|G|R
yoshinobori|ヨシノボリ|Rhinogobius sp.|stream|common|4-9|mimizu|1|20|N|S
kamatsuka|カマツカ|Pseudogobio esocinus|stream|common|10-22|mimizu|1|35|N|S
nigoi|ニゴイ|Hemibarbus barbus|stream|common|25-60|mimizu,neriesa|2|50|N|C
ginbuna|ギンブナ|Carassius sp.|stream|common|10-30|neriesa,mimizu|1|40|N|S
yaritanago|ヤリタナゴ|Tanakia lanceolata|stream|uncommon|5-10|neriesa|1|80|N|S
kanehira|カネヒラ|Acheilognathus rhombeus|stream|uncommon|8-15|neriesa|1|90|N|S
motsugo|モツゴ|Pseudorasbora parva|stream|common|5-9|neriesa,mimizu|1|20|N|S
tamoroko|タモロコ|Gnathopogon elongatus|stream|common|6-12|neriesa,mimizu|1|25|N|C
honmoroko|ホンモロコ|Gnathopogon caerulescens|stream|uncommon|8-14|neriesa|1|120|M|C
mugitsuku|ムギツク|Pungtungia herzi|stream|common|8-14|mimizu|1|30|N|S
dojou|ドジョウ|Misgurnus anguillicaudatus|stream|common|8-18|mimizu|1|35|G|R
shimadojou|シマドジョウ|Cobitis biwae|stream|uncommon|6-12|mimizu|1|60|N|S
gigi|ギギ|Tachysurus nudiceps|stream|uncommon|15-30|mimizu,ebi|2|110|G|R
namazu|ナマズ|Silurus asotus|stream|uncommon|30-70|mimizu,zarigani,popper|3|150|G|R
biwakoonamazu|ビワコオオナマズ|Silurus biwaensis|stream|epic|70-130|zarigani,popper,swimbait|5|900|G|R
unagi|ニホンウナギ|Anguilla japonica|stream|rare|40-100|mimizu,ebi|4|400|G|R
ayu|アユ|Plecoglossus altivelis|stream|uncommon|12-28|minnow,spinner|2|150|M|S
sakuramasu|サクラマス|Oncorhynchus masou masou|stream|epic|40-70|minnow,spoon|5|800|M|R
biwamasu|ビワマス|Oncorhynchus masou subsp.|stream|epic|35-70|spoon,minnow|4|750|M|C
gogi|ゴギ|Salvelinus leucomaenis imbrius|stream|rare|15-35|mimizu,spinner|3|300|M|C,R
oyanirami|オヤニラミ|Coreoperca kawamebari|stream|rare|8-14|mimizu,minnow|2|220|N|S
medaka|メダカ|Oryzias latipes|stream|common|2-4|neriesa|1|10|N|S
hasu|ハス|Opsariichthys uncirostris|stream|uncommon|15-30|minnow,spinner|2|90|N|S
kawamasu|カワマス|Salvelinus fontinalis|stream,biglake|uncommon|20-45|spinner,minnow|3|160|M|C
channel|チャネルキャットフィッシュ|Ictalurus punctatus|stream,biglake|uncommon|30-80|mimizu,sanma|3|130|G|R
hakuren|ハクレン|Hypophthalmichthys molitrix|stream|uncommon|50-100|neriesa|3|100|N|S
sougyo|ソウギョ|Ctenopharyngodon idella|stream|rare|60-120|neriesa|4|260|N|S
aouo|アオウオ|Mylopharyngodon piceus|stream|legendary|80-150|neriesa,zarigani|5|1500|G|C
ukigori|ウキゴリ|Gymnogobius urotaenia|stream|common|6-12|mimizu|1|25|N|C
numachichibu|ヌマチチブ|Tridentiger brevispinis|stream|common|5-10|mimizu|1|20|N|S
akame|アカメ|Lates japonicus|stream|legendary|60-130|minnow,swimbait|5|1800|G|R
tenagaebi|テナガエビ|Macrobrachium nipponense|stream|common|5-12|mimizu|1|40|G|C
wataka|ワタカ|Ischikauia steenackeri|stream|uncommon|15-30|neriesa|1|80|N|S
hokkyokuiwana|ホッキョクイワナ|Salvelinus alpinus|biglake|rare|30-70|spoon,minnow|4|450|M|C
walleye|ウォールアイ|Sander vitreus|biglake|uncommon|30-70|jighead,worm,minnow|3|220|E,G|C
yellowperch|イエローパーチ|Perca flavescens|biglake|common|15-30|mimizu,jighead|1|60|N|S
whitefish|レイクホワイトフィッシュ|Coregonus clupeaformis|biglake|common|30-60|mimizu,neriesa|2|90|M|C
kingsalmon|キングサーモン|Oncorhynchus tshawytscha|biglake|epic|70-130|spoon,minnow|5|1000|M|R
shirozake|シロザケ|Oncorhynchus keta|biglake|uncommon|50-90|spoon|3|200|M|R
karafutomasu|カラフトマス|Oncorhynchus gorbuscha|biglake|common|40-65|spoon,spinner|2|120|M|C
steelhead|スチールヘッド|Oncorhynchus mykiss|biglake|rare|50-100|spoon,minnow|4|480|M|R
cutthroat|カットスロートトラウト|Oncorhynchus clarkii|biglake|rare|30-70|spinner,minnow|3|380|M|C
oshorokoma|オショロコマ|Salvelinus malma|biglake,stream|uncommon|15-35|spinner,mimizu|2|150|M|C
kawahimemasu|カワヒメマス|Thymallus arcticus|biglake|rare|25-50|spinner|3|350|N|S
lakesturgeon|レイクスタージョン|Acipenser fulvescens|biglake|epic|100-200|mimizu,sanma|5|1200|G|C
burbot|バーボット|Lota lota|biglake|uncommon|30-80|sanma,jighead|3|160|G|C
rockbass|ロックバス|Ambloplites rupestris|biglake|common|15-30|worm,spinner|1|50|N|S
crappie|ブラッククラッピー|Pomoxis nigromaculatus|biglake|common|15-35|jighead,minnow|1|60|E|C
pumpkinseed|パンプキンシード|Lepomis gibbosus|biglake|common|10-25|mimizu|1|40|N|S
bullhead|ブラウンブルヘッド|Ameiurus nebulosus|biglake|common|20-40|mimizu|1|50|G|R
longnosegar|ロングノーズガー|Lepisosteus osseus|biglake|rare|60-150|minnow,swimbait|4|420|N|S
bowfin|ボウフィン|Amia calva|biglake|rare|45-90|minnow,worm|4|380|E|C
fwdrum|フレッシュウォータードラム|Aplodinotus grunniens|biglake|common|30-60|mimizu|2|70|N|C
buffalo|ビッグマウスバッファロー|Ictiobus cyprinellus|biglake|uncommon|50-100|neriesa|3|150|N|S
himemasu|ヒメマス|Oncorhynchus nerka|biglake|uncommon|25-40|spoon,neriesa|2|180|M|C
amemasu|アメマス|Salvelinus leucomaenis leucomaenis|biglake|rare|40-80|spoon,minnow|4|400|M|R
sauger|ソーガー|Sander canadensis|biglake|uncommon|25-50|jighead|2|140|E|C
whitebass|ホワイトバス|Morone chrysops|biglake|common|25-45|spinner,crank|2|80|N|S
stripedbass|ストライプドバス|Morone saxatilis|biglake|rare|60-120|swimbait,pencil|4|500|E|C
goldenshiner|ゴールデンシャイナー|Notemigonus crysoleucas|biglake|common|8-20|neriesa|1|20|N|S
fathead|ファットヘッドミノー|Pimephales promelas|biglake|common|4-8|neriesa|1|10|N|S
sculpin|スリミースカルピン|Cottus cognatus|biglake|common|5-10|mimizu|1|20|G|C
cisco|シスコ|Coregonus artedi|biglake|common|20-40|spoon|2|70|M|C
umiyatsume|ウミヤツメ|Petromyzon marinus|biglake|uncommon|40-80|mimizu|2|90|G|R
americaunagi|アメリカウナギ|Anguilla rostrata|biglake|rare|50-100|mimizu|3|350|G|R
eurperch|ヨーロピアンパーチ|Perca fluviatilis|biglake|common|15-35|spinner,worm|1|60|N|C
tigermuskie|タイガーマスキー|Esox masquinongy × Esox lucius|biglake|epic|80-130|swimbait,crank|5|1100|E|C
blackpiranha|ブラックピラニア|Serrasalmus rhombeus|amazon|uncommon|20-45|ikagire,spinner|3|220|N|S
piraya|ピラヤ|Pygocentrus piraya|amazon|rare|25-50|ikagire,sanma|3|350|N|S
pacu|パクー|Piaractus brachypomus|amazon|uncommon|30-80|neriesa|3|200|N|S
toraira|トライーラ|Hoplias malabaricus|amazon|uncommon|25-60|minnow,worm,zarigani|3|200|E|C
payara|ペーシュカショーロ|Hydrolycus scomberoides|amazon|rare|40-90|minnow,spoon|4|450|M|S
jau|ジャウー|Zungaro zungaro|amazon|epic|80-150|sanma,zarigani|5|900|G|R
tigershovel|タイガーショベルノーズ|Pseudoplatystoma fasciatum|amazon|rare|50-110|sanma,zarigani|4|480|G|C
dorado|ドラド|Salminus brasiliensis|amazon|epic|50-100|minnow,spoon,swimbait|5|950|M|S
blackarowana|ブラックアロワナ|Osteoglossum ferreirai|amazon|epic|50-90|popper,minnow|4|1000|E|C
leaffish|アマゾンリーフフィッシュ|Monocirrhus polyacanthus|amazon|uncommon|5-10|ebi|1|120|N|C
neontetra|ネオンテトラ|Paracheirodon innesi|amazon|common|2-4|neriesa|1|15|N|S
cardinal|カーディナルテトラ|Paracheirodon axelrodi|amazon|common|2-5|neriesa|1|20|N|S
discus|ディスカス|Symphysodon aequifasciatus|amazon|rare|12-20|ebi,neriesa|2|400|N|S
angelfish|エンゼルフィッシュ|Pterophyllum scalare|amazon|uncommon|8-15|neriesa,ebi|1|130|N|S
oscar|オスカー|Astronotus ocellatus|amazon|common|20-35|ebi,worm|2|90|N|C
motoro|モトロ|Potamotrygon motoro|amazon|rare|40-90|sanma,ebi|4|420|G|C
denkiunagi|デンキウナギ|Electrophorus electricus|amazon|epic|100-220|ikagire,zarigani|5|1100|G|R
corydoras|コリドラス・パレアタス|Corydoras paleatus|amazon|common|4-7|neriesa|1|20|N|S
pleco|セイルフィンプレコ|Pterygoplichthys gibbiceps|amazon|common|20-45|neriesa|2|80|G|C
hatchet|ハチェットフィッシュ|Gasteropelecus sternicla|amazon|common|3-6|neriesa|1|20|N|S
blackghost|ブラックゴースト|Apteronotus albifrons|amazon|uncommon|15-45|ebi|2|160|G|C
apisto|アピストグラマ|Apistogramma agassizii|amazon|common|4-8|neriesa|1|30|N|S
piramutaba|ピラムターバ|Brachyplatystoma vaillantii|amazon|rare|50-90|sanma|4|400|G|R
dourada|ドウラード|Brachyplatystoma rousseauxii|amazon|epic|90-180|sanma,ikagire|5|1200|G|R
surubim|スルビン|Pseudoplatystoma corruscans|amazon|rare|60-130|sanma,zarigani|4|500|G|C
silverdollar|シルバーダラー|Metynnis argenteus|amazon|common|8-15|neriesa|1|40|N|S
azul|ピーコックバス・アズール|Cichla piquiti|amazon|rare|30-60|popper,minnow|4|480|M|S
temensis|ピーコックバス・テメンシス|Cichla temensis|amazon|epic|50-100|pencil,popper,swimbait|5|1100|M|S
rummynose|ラミーノーズテトラ|Hemigrammus rhodostomus|amazon|common|3-5|neriesa|1|20|N|S
pencilfish|ペンシルフィッシュ|Nannostomus eques|amazon|common|3-5|neriesa|1|20|N|S
severum|セベラム|Heros severus|amazon|common|12-20|ebi,worm|1|60|N|C
uaru|ウアル|Uaru amphiacanthoides|amazon|uncommon|15-25|neriesa|2|140|N|S
aimara|アイマラ|Hoplias aimara|amazon|rare|50-100|swimbait,zarigani|4|520|E|C
corvina|コルビナ|Plagioscion squamosissimus|amazon|uncommon|30-60|jighead,ebi|3|180|E|C
matrinxa|マトリンシャン|Brycon amazonicus|amazon|uncommon|30-60|spinner,neriesa|3|170|N|S
jacunda|ジャクンダ|Crenicichla lugubris|amazon|uncommon|20-40|minnow,worm|2|150|M|C
amazonpuffer|アマゾンパファー|Colomesus asellus|amazon|common|5-10|ebi|1|50|N|S
pimelodus|ピメロドゥス・ピクタス|Pimelodus pictus|amazon|common|8-15|mimizu|1|40|G|C
headstander|ヘッドスタンダー|Abramites hypselonotus|amazon|common|8-14|neriesa|1|40|N|S
redhook|レッドフックメチニス|Myloplus rubripinnis|amazon|uncommon|15-25|neriesa|2|120|N|S
blackphantom|ブラックファントムテトラ|Hyphessobrycon megalopterus|amazon|common|3-5|neriesa|1|20|N|S
zebrapleco|インペリアルゼブラプレコ|Hypancistrus zebra|amazon|rare|6-9|neriesa|2|500|G|C
polkadot|ポルカドットスティングレイ|Potamotrygon leopoldi|amazon|epic|40-80|sanma,ebi|5|900|G|C
kakurekumanomi|カクレクマノミ|Amphiprion ocellaris|tropical|uncommon|5-10|okiami|1|120|N|S
hamakumanomi|ハマクマノミ|Amphiprion frenatus|tropical|common|6-12|okiami|1|80|N|S
nanyouhagi|ナンヨウハギ|Paracanthurus hepatus|tropical|uncommon|12-25|okiami|1|150|N|S
chouchouuo|チョウチョウウオ|Chaetodon auripes|tropical|common|10-18|okiami,aoimushi|1|60|N|S
togechouchouuo|トゲチョウチョウウオ|Chaetodon auriga|tropical|common|10-20|okiami|1|70|N|S
tsunodashi|ツノダシ|Zanclus cornutus|tropical|uncommon|12-20|okiami|1|140|N|S
rurisuzumedai|ルリスズメダイ|Chrysiptera cyanea|tropical|common|4-8|okiami|1|30|N|S
debasuzumedai|デバスズメダイ|Chromis viridis|tropical|common|4-8|okiami|1|30|N|S
misujiryukyu|ミスジリュウキュウスズメダイ|Dascyllus aruanus|tropical|common|4-8|okiami|1|30|N|S
minamihakofugu|ミナミハコフグ|Ostracion cubicus|tropical|uncommon|8-25|okiami,ebi|1|120|N|S
harisenbon|ハリセンボン|Diodon holocanthus|tropical,rocks|common|15-30|ebi,okiami|1|60|N|C
gomamongara|ゴマモンガラ|Balistoides viridescens|tropical|rare|40-75|ebi,ikagire|4|400|N|S
mongarakawahagi|モンガラカワハギ|Balistoides conspicillum|tropical|rare|25-45|ebi,ikagire|3|420|N|S
gurukun|グルクン（タカサゴ）|Pterocaesio digramma|tropical|common|15-30|okiami|1|60|N|S
himefuedai|ヒメフエダイ|Lutjanus gibbus|tropical|uncommon|25-45|ebi,ikagire|2|180|G|C
akamatsukasa|アカマツカサ|Myripristis berndti|tropical|common|15-28|ebi|1|80|G|C
hanaminokasago|ハナミノカサゴ|Pterois volitans|tropical|uncommon|20-35|ebi|2|160|E|C
aobudai|アオブダイ|Scarus ovifrons|tropical|uncommon|30-70|ebi|2|200|N|S
nanyoubudai|ナンヨウブダイ|Chlorurus microrhinos|tropical|rare|40-70|ebi|3|320|N|S
shirokurabera|シロクラベラ|Choerodon schoenleinii|tropical|rare|40-90|ebi,ikagire|4|450|M|C
sujiara|スジアラ|Plectropomus leopardus|tropical|rare|40-80|minnow,ebi|4|500|M|C
yukatahata|ユカタハタ|Cephalopholis miniata|tropical|uncommon|25-45|ebi|2|220|N|S
azahata|アザハタ|Cephalopholis sonnerati|tropical|uncommon|25-55|ebi|2|200|G|C
kanmonhata|カンモンハタ|Epinephelus merra|tropical|common|15-30|ebi|1|80|N|S
yaitohata|ヤイトハタ|Epinephelus malabaricus|tropical|epic|60-150|ikagire,swimbait|5|1000|G|R
tamakai|タマカイ|Epinephelus lanceolatus|tropical|legendary|150-270|sanma,ikagire|5|2500|G|R
kasumiaji|カスミアジ|Caranx melampygus|tropical|uncommon|40-80|popper,minnow|3|260|M|S
gingameaji|ギンガメアジ|Caranx sexfasciatus|tropical|uncommon|40-90|popper,jig|3|240|E|C
gomafuedai|ゴマフエダイ|Lutjanus argentimaculatus|tropical|rare|40-90|minnow,ebi|4|420|G|C
madaratarumi|マダラタルミ|Macolor niger|tropical|uncommon|30-60|ebi|2|180|N|S
tsumuburi|ツムブリ|Elagatis bipinnulata|tropical,offshore|uncommon|50-100|jig,popper|3|260|M|S
dokuutsubo|ドクウツボ|Gymnothorax javanicus|tropical|rare|100-250|ikagire,sanma|4|380|G|R
sazanamiyakko|サザナミヤッコ|Pomacanthus semicirculatus|tropical|uncommon|15-35|okiami|1|180|N|S
tatejimakinchaku|タテジマキンチャクダイ|Pomacanthus imperator|tropical|rare|20-40|okiami|2|350|N|S
nishikiyakko|ニシキヤッコ|Pygoplites diacanthus|tropical|rare|15-25|okiami|2|380|N|S
herayagara|ヘラヤガラ|Aulostomus chinensis|tropical|common|30-80|minnow|2|70|N|S
akakukuri|アカククリ|Platax pinnatus|tropical|rare|20-45|okiami,ebi|2|300|N|C
hatatatedai|ハタタテダイ|Heniochus acuminatus|tropical|common|12-25|okiami|1|60|N|S
hirenagakanpachi|ヒレナガカンパチ|Seriola rivoliana|tropical,offshore|rare|60-120|jig|4|500|M|S
ittoudai|イットウダイ|Sargocentron spinosissimum|tropical|common|12-20|ebi|1|50|G|C
nisekurohoshi|ニセクロホシフエダイ|Lutjanus fulviflamma|tropical|common|15-30|ebi|1|60|N|S
hanagoi|ハナゴイ|Pseudanthias pascalus|tropical|common|6-12|okiami|1|40|N|S
ojisan|オジサン|Parupeneus multifasciatus|tropical|common|15-30|okiami|1|60|N|S
kuromejina|クロメジナ|Girella leonina|rocks|uncommon|30-60|okiami|3|200|E|C
kue|クエ|Epinephelus bruneus|rocks|epic|50-120|sanma,ikagire|5|1200|G|R
kagokakidai|カゴカキダイ|Microcanthus strigatus|rocks|common|8-18|okiami|1|50|N|S
kobudai|コブダイ|Semicossyphus reticulatus|rocks|rare|50-100|ebi,sanma|4|450|N|C
murasoi|ムラソイ|Sebastes pachycephalus|rocks|common|15-30|aoimushi,worm|1|70|G|C
shimaaji|シマアジ|Pseudocaranx dentex|rocks,sand|rare|40-90|okiami,jig|4|550|M|C
budai|ブダイ|Calotomus japonicus|rocks|common|25-45|ebi,aoimushi|2|80|N|S
isuzumi|イスズミ|Kyphosus vaigiensis|rocks|common|30-60|okiami|2|60|N|C
nizadai|ニザダイ|Prionurus scalprum|rocks|common|25-45|okiami|2|50|N|S
takanohadai|タカノハダイ|Goniistius zonatus|rocks|common|20-40|aoimushi|1|50|N|C
sasanohabera|ササノハベラ|Pseudolabrus eoethinus|rocks|common|10-22|aoimushi|1|30|N|S
kyusen|キュウセン|Parajulis poecileptera|rocks,sand|common|12-25|aoimushi|1|50|N|S
ohagurobera|オハグロベラ|Pteragogus aurigarius|rocks|common|8-18|aoimushi|1|30|N|S
haokoze|ハオコゼ|Paracentropogon rubripinnis|rocks,harbor|common|5-10|aoimushi|1|20|G|C
oniokoze|オニオコゼ|Inimicus japonicus|rocks|rare|15-25|ebi|3|380|G|C
akahata|アカハタ|Epinephelus fasciatus|rocks|uncommon|20-40|ebi,worm|2|200|N|C
kijihata|キジハタ（アコウ）|Epinephelus akaara|rocks|rare|20-45|ebi,worm|3|420|G|C
mahata|マハタ|Hyporthodus septemfasciatus|rocks|rare|40-90|ikagire,swimbait|4|480|G|R
hakofugu|ハコフグ|Ostracion immaculatum|rocks|common|10-25|okiami|1|40|N|S
kusafugu|クサフグ|Takifugu alboplumbeus|rocks,harbor,sand|common|8-15|aoimushi|1|10|N|S
shousaifugu|ショウサイフグ|Takifugu snyderi|rocks,sand|uncommon|20-35|aoimushi,ebi|2|180|N|C
torafugu|トラフグ|Takifugu rubripes|rocks|epic|40-70|ebi,ikagire|4|1100|G|C
sorasuzumedai|ソラスズメダイ|Pomacentrus coelestis|rocks|common|5-8|okiami|1|15|N|S
nenbutsudai|ネンブツダイ|Ostorhinchus semilineatus|rocks,harbor|common|6-12|okiami|1|15|G|C
gonzui|ゴンズイ|Plotosus japonicus|rocks,harbor|common|12-25|aoimushi|1|20|G|C
akayagara|アカヤガラ|Fistularia petimba|rocks|uncommon|50-150|minnow|2|220|N|S
hedai|ヘダイ|Rhabdosargus sarba|rocks|uncommon|25-45|okiami,aoimushi|2|160|M|C
ishigakifugu|イシガキフグ|Chilomycterus reticulatus|rocks|uncommon|30-55|ebi|2|140|N|S
koshoudai|コショウダイ|Plectorhinchus cinctus|rocks|uncommon|30-60|ebi|3|200|G|C
korodai|コロダイ|Diagramma pictum|rocks|rare|40-80|ebi,ikagire|4|380|G|C
ira|イラ|Choerodon azurio|rocks|common|25-40|ebi|2|60|N|S
tengudai|テングダイ|Evistias acutirostris|rocks|rare|30-60|ebi|3|400|N|C
matsukasauo|マツカサウオ|Monocentris japonica|rocks|uncommon|10-15|ebi|1|150|G|C
minokasago|ミノカサゴ|Pterois lunulata|rocks|uncommon|20-30|ebi|2|150|E|C
tachiuo|タチウオ|Trichiurus lepturus|harbor|uncommon|60-130|sanma,jig,minnow|3|260|E,G|C
anago|マアナゴ|Conger myriaster|harbor|uncommon|30-90|aoimushi,sanma|2|180|G|R
haze|マハゼ|Acanthogobius flavimanus|harbor|common|8-22|aoimushi,mimizu|1|40|N|S
umitanago|ウミタナゴ|Ditrema temminckii|harbor,rocks|common|12-25|okiami,aoimushi|1|50|M|C
kensakiika|ケンサキイカ|Uroteuthis edulis|harbor|uncommon|15-40|egi|3|200|G|S
madako|マダコ|Octopus sinensis|harbor,rocks|rare|40-90|ebi,egi|4|380|N|C
akaei|アカエイ|Hemitrygon akajei|harbor|rare|50-120|sanma,aoimushi|4|300|G|C
shiroguchi|イシモチ（シログチ）|Pennahia argentata|harbor,sand|common|15-35|aoimushi|1|60|E,G|C
hiiragi|ヒイラギ|Nuchequula nuchalis|harbor|common|5-12|aoimushi|1|15|N|S
katakuchi|カタクチイワシ|Engraulis japonica|harbor,sand|common|8-15|okiami|1|10|M|S
urumeiwashi|ウルメイワシ|Etrumeus micropus|harbor|common|10-25|okiami|1|30|M|S
sappa|サッパ|Sardinella zunasi|harbor|common|8-15|okiami|1|15|N|S
kibinago|キビナゴ|Spratelloides gracilis|harbor|common|6-10|okiami|1|15|M|S
tougorou|トウゴロウイワシ|Hypoatherina valenciennei|harbor|common|6-12|okiami|1|10|N|S
meitagarei|メイタガレイ|Pleuronichthys lighti|harbor|uncommon|15-30|aoimushi|2|180|N|C
ishigarei|イシガレイ|Platichthys bicoloratus|harbor,sand|uncommon|25-50|aoimushi|2|200|N|C
hoshigarei|ホシガレイ|Verasper variegatus|harbor|epic|30-60|aoimushi,ebi|4|1000|M|C
aigo|アイゴ|Siganus fuscescens|harbor,rocks|common|20-40|okiami,neriesa|2|50|N|S
ginpo|ギンポ|Pholis nebulosa|harbor|common|10-25|aoimushi|1|40|G|C
dainanginpo|ダイナンギンポ|Dictyosoma burgeri|harbor,rocks|common|15-30|aoimushi|1|30|G|C
anahaze|アナハゼ|Pseudoblennius percoides|harbor|common|8-15|aoimushi|1|30|N|C
magochi|マゴチ|Platycephalus sp.|harbor,sand|rare|35-70|minnow,worm,jighead|3|380|M|S
kouika|コウイカ|Sepia esculenta|harbor|uncommon|15-25|egi|2|220|N|C
yariika|ヤリイカ|Heterololigo bleekeri|harbor|uncommon|20-40|egi|2|200|G|C
surumeika|スルメイカ|Todarodes pacificus|harbor|common|20-30|egi|2|120|G|S
akakamasu|アカカマス|Sphyraena pinguis|harbor|uncommon|20-35|minnow,jig|2|140|M|S
umazurahagi|ウマヅラハギ|Thamnaconus modestus|harbor|common|20-35|aoimushi,okiami|1|70|N|C
shirosabafugu|シロサバフグ|Lagocephalus spadiceus|harbor|uncommon|20-35|aoimushi|2|150|N|S
maruta|マルタ|Pseudaspius brandtii maruta|harbor|common|30-50|minnow|2|50|M|C
takenokomebaru|タケノコメバル|Sebastes oblongus|harbor|uncommon|20-40|worm,aoimushi|2|220|G|C
kujime|クジメ|Hexagrammos agrammus|harbor|common|15-25|aoimushi|1|50|N|C
shimaisaki|シマイサキ|Rhynchopelates oxyrhynchus|harbor|common|15-25|aoimushi|1|50|N|S
houbou|ホウボウ|Chelidonichthys spinosus|sand|uncommon|20-40|aoimushi,jighead|2|160|N|C
nezumigochi|ネズミゴチ（メゴチ）|Repomucenus curvicornis|sand|common|10-20|aoimushi|1|40|N|S
toragisu|トラギス|Parapercis pulchella|sand|common|10-20|aoimushi|1|40|N|S
akashitabirame|アカシタビラメ|Cynoglossus joyneri|sand|uncommon|15-25|aoimushi|2|160|G|C
kanagashira|カナガシラ|Lepidotrigla microptera|sand|common|15-30|aoimushi|1|60|N|C
maeso|マエソ|Saurida macrolepis|sand|common|20-40|minnow,aoimushi|2|50|N|S
nibe|ニベ|Nibea mitsukurii|sand|uncommon|30-60|aoimushi|3|180|E|C
kaiwari|カイワリ|Kaiwarinus equula|sand|uncommon|15-30|okiami|2|160|N|S
tamaganzou|タマガンゾウビラメ|Pseudorhombus pentophthalmus|sand|common|12-25|aoimushi|1|50|N|C
sawara|サワラ|Scomberomorus niphonius|sandfar|uncommon|50-100|jig,minnow|3|250|M|C
kanpachi|カンパチ|Seriola dumerili|sandfar,offshore|rare|60-120|jig|4|500|N|S
hiramasa|ヒラマサ|Seriola lalandi|sandfar,offshore,rocks|epic|70-150|jig,popper|5|900|M|S
soudagatsuo|ソウダガツオ|Auxis thazard|sandfar|common|30-50|jig|2|70|M|S
hagatsuo|ハガツオ|Sarda orientalis|sandfar|uncommon|40-80|jig,minnow|3|180|M|C
suma|スマ|Euthynnus affinis|sandfar,offshore|rare|40-80|jig|3|420|M|S
mekajiki|メカジキ|Xiphias gladius|offshore|epic|150-350|sanma,jig|5|1500|G|C
bashoukajiki|バショウカジキ|Istiophorus platypterus|offshore|epic|150-300|jig,popper,sanma|5|1200|M|S
shumokuzame|アカシュモクザメ|Sphyrna lewini|offshore|rare|150-300|sanma|4|600|N|C
akamutsu|アカムツ（ノドグロ）|Doederleinia berycoides|offshore|rare|20-40|sanma,ikagire|3|700|G|C
yoshikirizame|ヨシキリザメ|Prionace glauca|offshore|rare|150-300|sanma|4|500|N|S
aozame|アオザメ|Isurus oxyrinchus|offshore|epic|180-350|sanma,swimbait|5|1300|M|C
kinmedai|キンメダイ|Beryx splendens|offshore|rare|25-50|ikagire|3|650|G|C
akaamadai|アカアマダイ|Branchiostegus japonicus|sandfar|rare|30-50|aoimushi,okiami|3|550|N|C
matoudai|マトウダイ|Zeus faber|sandfar|uncommon|30-60|minnow,ikagire|3|220|N|C
manbou|マンボウ|Mola mola|offshore|legendary|150-330|ikagire|5|3000|N|S
`;
  { const TM = { M, N, E, G }, WM = { S, C, R };
    MORE_FISH.trim().split(/\r?\n/).forEach(line => { const [id, name, sci, locs, rarity, size, baits, diff, price, tm, wt] = line.split('|');
      FISH.push(f(id, name, sci, locs.split(','), rarity, size.split('-').map(Number), baits.split(','), Number(diff), Number(price)));
      HABITS[id] = { times: tm.split(',').map(k => TM[k]), weather: wt.split(',').map(k => WM[k]) }; }); }
  // 既存の魚: ほかのエリアでも釣れるように（同じ魚がいる水域）
  { const SHARE = { koi: ['biglake'], wakasagi: ['biglake'], bass: ['biglake'], bluegill: ['biglake'], nijimasu: ['biglake'], itou: ['biglake'], mejina: ['harbor'], ugui: ['biglake'], kawahagi: ['harbor'], aoriika: ['rocks'] };
    FISH.forEach(fi => (SHARE[fi.id] || []).forEach(l => { if (!fi.locs.includes(l)) fi.locs.push(l); })); }
  // レア度の見直し（エピックを追加）
  FISH.forEach(fi => { if (['piraiba', 'makajiki', 'gt'].includes(fi.id)) fi.rarity = 'epic'; });
  // 新しい餌・ルアーの効く魚（似た仲間のルアー・餌に反応する）
  const ALSO = { spinner: ['spoon', 'shad'], minnow: ['crank', 'vib'], worm: ['jighead', 'swimbait'], popper: ['pencil'], jig: ['sanma', 'ikagire'], aoimushi: ['ikagire'], ebi: ['ikagire'] };
  FISH.forEach(fi => { const add = []; fi.baits.forEach(b => (ALSO[b] || []).forEach(x => add.push(x)));
    if (fi.locs.some(l => ['stream', 'biglake', 'amazon'].includes(l)) && fi.baits.includes('worm')) add.push('zarigani');
    add.forEach(x => { if (!fi.baits.includes(x)) fi.baits.push(x); }); });
  FISH.forEach(fi => { fi.reef = /^(Sebastes|Sebastiscus|Epinephelus|Cephalopholis|Hyporthodus|Hexagrammos|Plectropomus|Pterois|Scorpaena)\b/.test(fi.sci); });   // 根魚（岩やサンゴの穴に潜る。ファイトの「根潜り」に使う）
  FISH.forEach(fi => { fi.times = HABITS[fi.id].times; fi.weather = HABITS[fi.id].weather; });

  // お金の桁（2026-12: 船の1000万コインに合わせて、船以外の値段・売値をまとめて20倍にした）。ここで一度だけ掛ける
  const PRICE_SCALE = 20;
  [RODS, REELS, BAITS, CLOTHES, FISH].forEach(list => list.forEach(x => { if (x.price) x.price *= PRICE_SCALE; }));
  // 魚の売値は、きりのいい数字ばかりにならないよう、1の位までばらつかせる。魚の id から決まるので毎回同じ値（セーブと食い違わない）
  const FISH_PRICE_JITTER = 0.08;   // 基準の値段から ±8% まで
  const idHash = id => { let h = 2166136261; for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };   // 0〜1
  FISH.forEach(f => { const h = idHash(f.id); let p = Math.round(f.price * (1 + FISH_PRICE_JITTER * (2 * h - 1)));
    if (p % 10 === 0) p += 1 + Math.floor(h * 1000) % 9;   // 1の位が0なら、1〜9をずらす
    f.price = p; });

  // ---- エリアの主（ぬし）（#20）: 場所・時間帯・天気・餌（系統）がすべてそろったときだけ、アタリのうち NUSHI.chance の割合で出る。1回釣ったらもう出ない ----
  // base: もとになる魚（絵・図鑑・クーラーはこの魚として扱う）/ size: 主の大きさ(cm) / time は陸で釣れる朝・昼・夕から
  const NUSHI = { chance: 0.15, price: 5, list: [
    { id: 'sand',     loc: 'sand',     name: '砂浜の主・大シマアジ',       title: '浜の主を釣った者',   base: 'shimaaji',    size: [95, 120],  time: 'morning', weather: 'cloudy', bait: 'sanma' },
    { id: 'harbor',   loc: 'harbor',   name: '港の主・大スズキ',           title: '港の主を釣った者',   base: 'suzuki',      size: [95, 120],  time: 'evening', weather: 'rainy',  bait: 'minnow' },
    { id: 'stream',   loc: 'stream',   name: '渓流の主・大イトウ',         title: '渓流の主を釣った者', base: 'ito',         size: [155, 180], time: 'evening', weather: 'rainy',  bait: 'minnow' },
    { id: 'biglake',  loc: 'biglake',  name: '北の湖の主・大キングサーモン', title: '湖の主を釣った者',   base: 'kingsalmon',  size: [135, 160], time: 'morning', weather: 'rainy',  bait: 'spoon' },
    { id: 'rocks',    loc: 'rocks',    name: '磯の主・大イシガキダイ',     title: '磯の主を釣った者',   base: 'ishigakidai', size: [95, 115],  time: 'morning', weather: 'sunny',  bait: 'ebi' },
    { id: 'tropical', loc: 'tropical', name: 'ビーチの主・大ナポレオン',   title: '南の海の主を釣った者', base: 'napoleon',  size: [210, 250], time: 'noon',    weather: 'sunny',  bait: 'ebi' },
    { id: 'amazon',   loc: 'amazon',   name: 'アマゾンの主・大ピラルク',   title: '大河の主を釣った者', base: 'arapaima',    size: [310, 360], time: 'morning', weather: 'cloudy', bait: 'jig' },
  ] };
  root.GameData = { PRICE_SCALE, NUSHI, FISH_PRICE_JITTER, REELS, CLOTHES, SLOT_NAME, LOCATIONS, RODS, BAITS, FISH, TIMES, WEATHERS };
  if (typeof module !== 'undefined') module.exports = root.GameData;
})(typeof window !== 'undefined' ? window : globalThis);
