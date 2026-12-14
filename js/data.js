// ゲームデータ。魚・道具は実在のものを使う（ブランド名は使わず一般名称）。
// rarity: common / uncommon / rare / legendary
// size: [最小cm, 最大cm]  difficulty: 1(易)〜5(難)  price: 基本売値(コイン)
(function (root) {
  const LOCATIONS = [
    { id: 'stream',   name: '渓流',       desc: '澄んだ水の山あいの川。',   minPower: 1 },
    { id: 'lake',     name: '湖・野池',   desc: '穏やかな淡水の湖。',       minPower: 1 },
    { id: 'harbor',   name: '砂浜',       desc: '砂浜から海へ投げて釣る。', minPower: 2 },
    { id: 'offshore', name: '沖合',       desc: '大型ボートで出る外洋（ホテルの掲示板の広告から）。', minPower: 4 },
  ];

  const RODS = [
    { id: 'keiryu',   name: '渓流竿',       power: 1, price: 0,    desc: '軽くて繊細な、渓流向けの竿。' },
    { id: 'lure',     name: 'ルアーロッド', power: 2, price: 300,  desc: '汎用性の高い疑似餌用の竿。' },
    { id: 'iso',      name: '磯竿',         power: 3, price: 900,  desc: 'しなやかで粘る、海釣り用の竿。' },
    { id: 'fune',     name: '船竿',         power: 5, price: 2500, desc: '大物に耐える、船釣り用の竿。' },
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
  ];

  // ルアー（巻いて誘う）か、餌（止めて待つ）か
  const LURES = ['minnow', 'spinner', 'worm', 'egi', 'jig'];
  BAITS.forEach(b => { b.kind = LURES.includes(b.id) ? 'lure' : 'bait'; });

  const f = (id, name, sci, locs, rarity, size, baits, difficulty, price) =>
    ({ id, name, sci, locs, rarity, size, baits, difficulty, price });

  const FISH = [
    // 渓流
    f('iwana',    'イワナ',         'Salvelinus leucomaenis',     ['stream'], 'uncommon',  [15, 40],  ['mimizu', 'spinner'],  3, 120),
    f('yamame',   'ヤマメ',         'Oncorhynchus masou',         ['stream'], 'uncommon',  [12, 35],  ['mimizu', 'minnow'],   3, 110),
    f('amago',    'アマゴ',         'Oncorhynchus masou ishikawae',['stream'], 'rare',     [12, 30],  ['mimizu', 'spinner'],  4, 200),
    f('nijimasu', 'ニジマス',       'Oncorhynchus mykiss',        ['stream', 'lake'], 'common', [20, 60], ['neriesa', 'spinner'], 2, 80),
    f('kawamutsu','カワムツ',       'Candidia temminckii',        ['stream'], 'common',    [8, 18],   ['mimizu', 'neriesa'],  1, 30),
    // 湖・野池
    f('bass',     'ブラックバス',   'Micropterus salmoides',      ['lake'],   'common',    [25, 60],  ['worm', 'minnow'],     3, 90),
    f('bluegill', 'ブルーギル',     'Lepomis macrochirus',        ['lake'],   'common',    [10, 25],  ['mimizu', 'neriesa'],  1, 25),
    f('koi',      'コイ',           'Cyprinus carpio',            ['lake'],   'uncommon',  [30, 90],  ['neriesa'],            3, 130),
    f('herabuna','ヘラブナ',       'Carassius cuvieri',          ['lake'],   'uncommon',  [20, 45],  ['neriesa'],            2, 100),
    f('wakasagi', 'ワカサギ',       'Hypomesus nipponensis',      ['lake'],   'common',    [6, 14],   ['neriesa'],            1, 35),
    f('raigyo',   'ライギョ',       'Channa argus',               ['lake'],   'rare',      [40, 90],  ['worm'],               4, 240),
    f('ito',      'イトウ',         'Hucho perryi',               ['lake'],   'legendary', [80, 150], ['minnow'],             5, 1200),
    // 港・堤防
    f('aji',      'マアジ',         'Trachurus japonicus',        ['harbor'], 'common',    [12, 30],  ['okiami', 'aoimushi'], 1, 40),
    f('iwashi',   'マイワシ',       'Sardinops melanostictus',    ['harbor'], 'common',    [10, 22],  ['okiami'],             1, 30),
    f('saba',     'マサバ',         'Scomber japonicus',          ['harbor'], 'common',    [20, 45],  ['okiami', 'jig'],      2, 60),
    f('mebaru',   'メバル',         'Sebastes inermis',           ['harbor'], 'uncommon',  [12, 28],  ['aoimushi', 'worm'],   2, 110),
    f('kasago',   'カサゴ',         'Sebastiscus marmoratus',     ['harbor'], 'uncommon',  [12, 30],  ['aoimushi', 'worm'],   2, 120),
    f('kisu',     'シロギス',       'Sillago japonica',           ['harbor'], 'uncommon',  [14, 28],  ['aoimushi'],           2, 100),
    f('kurodai',  'クロダイ',       'Acanthopagrus schlegelii',   ['harbor'], 'rare',      [25, 55],  ['okiami', 'aoimushi'], 4, 260),
    f('aori',     'アオリイカ',     'Sepioteuthis lessoniana',    ['harbor'], 'rare',      [20, 45],  ['egi'],                4, 280),
    // 沖合
    f('madai',    'マダイ',         'Pagrus major',               ['offshore'], 'uncommon', [30, 80], ['okiami', 'jig'],      3, 350),
    f('hirame',   'ヒラメ',         'Paralichthys olivaceus',     ['offshore'], 'rare',     [40, 90], ['minnow', 'jig'],      4, 500),
    f('buri',     'ブリ',           'Seriola quinqueradiata',     ['offshore'], 'rare',     [60, 100],['jig'],                4, 600),
    f('katsuo',   'カツオ',         'Katsuwonus pelamis',         ['offshore'], 'uncommon', [40, 80], ['jig'],                3, 300),
    f('kuromaguro','クロマグロ',    'Thunnus orientalis',         ['offshore'], 'legendary',[120,280],['jig'],                5, 3000),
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
  };
  FISH.forEach(fi => { fi.times = HABITS[fi.id].times; fi.weather = HABITS[fi.id].weather; });

  root.GameData = { LOCATIONS, RODS, BAITS, FISH, TIMES, WEATHERS };
  if (typeof module !== 'undefined') module.exports = root.GameData;
})(typeof window !== 'undefined' ? window : globalThis);
