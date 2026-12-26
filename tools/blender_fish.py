# リアルな魚。assets/models/fish_<id>.blend と確認用の画像 preview_fish_<id>_*.png を作る。
# 使い方: blender -b --factory-startup -P tools/blender_fish.py -- yamame   （id は下の FISH。省くと nijimasu）
# 単位は m。どの魚も体長 0.55 で形を作り、最後に実物の全長（len。尾びれの先まで）に合わせる。頭は -Y、背は +Z。
# 口・エラ・目のくぼみは形で彫り、模様・うろこ・ヒレのすじは numpy で描いた画像（.blend の中に入れる）。外の画像は使わない。
# 形の割合と模様は Wikimedia Commons の写真を見て決めた（写真そのものは入れていない）。
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector

assert bpy.app.background, 'blender -b で実行する（開いているファイルを消さないため）'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
MODELS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'models')
L = 0.55  # 形を作るときの体長
DRAFT = os.environ.get('FISH_DRAFT') == '1'  # 途中の確認用に、半分の大きさで速く撮る

# 体長を 1 とした断面表の位置。t=0 が吻の先、t=1 が尾の付け根
T = [0, .015, .05, .10, .16, .25, .35, .45, .55, .65, .75, .85, .93, 1]

# ---------- 魚ごとの設定（ニジマスが基準。ほかの魚は違うところだけ書く）。長さはどれも体長を 1 とした割合 ----------
# len: 全長 (m) / top・bot・hw: 断面（上・下・幅） / nose: 吻の先の高さ（マイナス=低い）
# eye: 目 (t, 角度, 半径, ひとみの割合) / iris: 目の色 (ひとみのふち, 中, 外)
# mouth: 口 (長さ, 下がり, すき間, 上あごの板の太さ, 下あごの出) / lip: 唇の色（なければ体の色のまま）
# gill: エラぶた (後ろの端の t, 弓なりの深さ)
# base: 腹(0)→背(1) の色 / cheek: ほおの色 (色, 強さ) / shine: 銀色の強さ
# scale: うろこ (前後の数（頭のぶんも入る。エラから後ろは約7割）, 片側の段数, 濃さ, 凹凸) / line: 側線の濃さ
# fins: 背とおなかのヒレ [(素材, 背=1 腹=-1, 始まり, 幅, 後ろへの傾き(前,後ろ), 高さ, 前→後ろの高さの形, とげの数)]
# pec: むなびれ (t, 角度, 長さ, 上のふちの向き, 下のふちの向き, 長さの形) / pel: はらびれ (t, 長さ) / fin: 尾 (長さ, 高さ, 付け根の高さ, 切れこみ)
# ヒレの色: dict(c=(付け根, 先), n=すじの数, ray=すじの色, a=膜の不透明度, front=前のふちの色, end=先のふちの色, low=下半分の色, spot=黒点)
def F(c0, c1, n, ray=0x3a3428, a=0.72, **kw):
    return dict(c=(c0, c1), n=n, ray=ray, a=a, **kw)


NIJIMASU = dict(
    len=0.55, nose=-0.008, shine=0.35, scale=(130, 46, 0.14, 0.10), line=0.35,
    top=[0, .022, .043, .064, .084, .108, .124, .126, .114, .094, .073, .056, .048, .046],
    bot=[0, .020, .042, .064, .086, .112, .128, .132, .122, .100, .074, .054, .046, .045],
    hw=[0, .017, .034, .047, .057, .066, .070, .069, .063, .053, .041, .028, .016, .0015],
    eye=(0.088, 24, 0.021, 0.52), iris=(0xe8d9a0, 0xa89a5c, 0x4a4630), mouth=(0.105, 0.022, 0.0035, 0.009, 0), lip=None, gill=(0.225, 0.05),
    base=[(0.0, 0xe9e6df), (0.22, 0xd9d8d2), (0.42, 0xbfc0b4), (0.58, 0x9a9f86), (0.72, 0x6b7252), (0.86, 0x474c34), (1.0, 0x33372a)],
    cheek=(0xb9828a, 0.55),
    dorsal=F(0x6e6b50, 0x8a8264, 13, spot=1), anal=F(0x9a8468, 0xb09478, 11, front=0xe8dfcc), paired=F(0x8c7c5e, 0xa88c70, 13, front=0xddd2bc),
    tail=F(0x666246, 0x6e664c, 22, spot=1), adipose=F(0x5c5a42, 0x34321f, 1, a=1, spot=1),
    fins=[('dorsal', 1, 0.455, 0.12, (0.5, 0.9), 0.115, [0.55, 1, 0.92, 0.75, 0.55], 0), ('anal', -1, 0.765, 0.085, (0.5, 0.9), 0.10, [0.6, 1, 0.85, 0.6, 0.45], 0)],
    pec=(0.232, -48, 0.13, -8, -42, [0.8, 1, 0.9, 0.7, 0.45]), pel=(0.545, 0.095), fin=(0.17, 0.13, 0.043, 0.22), extra=[])
YAMAME = dict(
    NIJIMASU, len=0.25, nose=-0.006, shine=0.4, scale=(125, 44, 0.12, 0.08), line=0.5,
    eye=(0.098, 20, 0.029, 0.5), iris=(0xe6dcae, 0xb59a5a, 0x3e3a2a), mouth=(0.115, 0.026, 0.004, 0.0095, 0), gill=(0.25, 0.055),
    base=[(0.0, 0xece9e2), (0.22, 0xdedbd2), (0.42, 0xc9c2b2), (0.56, 0xb0a88c), (0.70, 0x7e7c58), (0.85, 0x4d5036), (1.0, 0x33372a)],
    cheek=(0xc9bdb4, 0.4),
    dorsal=F(0x6e6a4c, 0x8c8260, 13, front=0x4a4632), anal=F(0xb0804a, 0xc4925c, 11, front=0xf0e8d8), paired=F(0xb87a34, 0xcc9450, 13),
    tail=F(0x5e5a42, 0x5a5038, 22, low=0xb06a3a), adipose=F(0x6a6446, 0x9a6a40, 1, a=1))
# サケ・マス以外の土台
PLAIN = dict(NIJIMASU, adipose=None, cheek=(0x808080, 0))
FISH = {
    'nijimasu': NIJIMASU,
    'yamame': YAMAME,
    # アマゴ: ヤマメに朱点、尾のふちが赤い
    'amago': dict(
        YAMAME,
        top=[0, .022, .044, .067, .089, .116, .133, .134, .120, .098, .075, .057, .048, .046],
        bot=[0, .020, .043, .067, .091, .119, .136, .139, .127, .103, .075, .054, .046, .045],
        eye=(0.098, 20, 0.031, 0.5), tail=F(0x6e6a50, 0x7e6c50, 22, low=0xb4442c, end=0x9a4a34), adipose=F(0x7a7450, 0xb8543a, 1, a=1)),
    # イワナ: 背は虫食い状につながる白い点、腹は橙、ヒレの前のふちが白い、口が目の後ろまで届く
    'iwana': dict(
        NIJIMASU, len=0.30, shine=0.12, scale=(170, 58, 0.12, 0.12),
        top=[0, .021, .040, .057, .073, .091, .102, .102, .093, .078, .062, .049, .043, .042],
        bot=[0, .021, .041, .059, .076, .095, .106, .107, .098, .081, .062, .047, .042, .041],
        eye=(0.092, 27, 0.0225, 0.55), iris=(0xe0b860, 0x7a5c30, 0x2c2618), mouth=(0.125, 0.026, 0.0045, 0.0095, 0), gill=(0.25, 0.055),
        base=[(0.0, 0xe2c9a4), (0.14, 0xd4b084), (0.28, 0xb4936a), (0.45, 0x8f7858), (0.62, 0x6e6248), (0.80, 0x4f4a38), (1.0, 0x3a382c)],
        cheek=(0xa88a60, 0.4),
        dorsal=F(0x6a5a40, 0x86704e, 13), paired=F(0xc07028, 0xd08a3c, 13, front=0xf6f2ea), anal=F(0xb86424, 0xca8238, 11, front=0xf6f2ea),
        tail=F(0x66543a, 0x74563a, 22, low=0x9a5a34), adipose=F(0x6a5a40, 0xa06a3c, 1, a=1), fin=(0.16, 0.12, 0.039, 0.12)),
    # マダイ: 高い体、急なひたい、低い口、赤銅色に青い点、長くとがったむなびれ
    'madai': dict(
        PLAIN, len=0.60, nose=-0.062, shine=0.35, scale=(79, 32, 0.34, 0.45), line=0.55,
        top=[0, .034, .082, .136, .180, .222, .238, .234, .210, .172, .124, .076, .052, .047],
        bot=[0, .022, .050, .084, .118, .160, .192, .200, .190, .158, .112, .066, .048, .045],
        hw=[0, .020, .038, .054, .067, .080, .085, .082, .071, .056, .040, .025, .014, .0015],
        eye=(0.140, 34, 0.031, 0.55), iris=(0xd8b050, 0x5a3a28, 0x3a2620), mouth=(0.088, 0.024, 0.0035, 0.013, 0), lip=0xb87068, gill=(0.300, 0.075),
        base=[(0.0, 0xdcd2ce), (0.15, 0xd0bcb4), (0.32, 0xbe9c92), (0.50, 0xac8076), (0.68, 0x93625a), (0.85, 0x724a46), (1.0, 0x503636)], cheek=(0xa88880, 0.5),
        fins=[('dorsal', 1, 0.345, 0.56, (0.45, 1.3), 0.115, [0.5, 0.95, 1, 0.9, 0.75, 0.62, 0.55, 0.55, 0.52, 0.35], 12), ('anal', -1, 0.72, 0.19, (0.5, 1.3), 0.075, [0.6, 1, 0.9, 0.8, 0.6], 0)],
        dorsal=F(0x8e625a, 0xa67870, 24, a=0.65), anal=F(0xa8706a, 0xb88078, 11), paired=F(0xa8746c, 0xbc9188, 15, a=0.6),
        tail=F(0x8c4c44, 0xa04c42, 22, end=0x3a1c1c), pec=(0.325, -14, 0.31, -3, -30, [0.9, 1, 0.72, 0.5, 0.33, 0.24]), pel=(0.37, 0.15), fin=(0.24, 0.175, 0.045, 0.45), extra=[]),
    # クロマグロ: 紡錘形、紺の背と銀の腹、黒ふちの黄色い小さなヒレの列、三日月形の尾、尾の付け根の横の出っぱり
    'kuromaguro': dict(
        PLAIN, len=2.0, nose=0.004, shine=0.55, scale=(230, 80, 0.06, 0.05), line=0.2,
        top=[0, .022, .052, .082, .108, .136, .150, .148, .130, .101, .068, .036, .019, .014],
        bot=[0, .022, .053, .084, .108, .132, .143, .140, .123, .095, .063, .034, .018, .013],
        hw=[0, .018, .043, .064, .082, .100, .107, .103, .089, .066, .043, .024, .013, .0015],
        eye=(0.125, 8, 0.0185, 0.55), iris=(0xc8ccc8, 0x6a7478, 0x20282c), mouth=(0.112, 0.022, 0.005, 0.011, 0.004), lip=0x3a424c, gill=(0.305, 0.075),
        base=[(0.0, 0xe4e6e6), (0.25, 0xd0d5d8), (0.44, 0xaab4bc), (0.56, 0x7c8a98), (0.64, 0x3c4e68), (0.74, 0x1c2c48), (1.0, 0x101a2e)],
        fins=[('dorsal', 1, 0.32, 0.23, (0.8, 1.2), 0.115, [0.7, 1, 0.75, 0.5, 0.32, 0.2, 0.12], 13), ('dorsal2', 1, 0.565, 0.075, (0.7, 2.6), 0.155, [0.55, 1, 0.55, 0.3, 0.2, 0.2], 0),
              ('dorsal2', -1, 0.625, 0.07, (0.7, 2.6), 0.15, [0.55, 1, 0.55, 0.3, 0.2, 0.2], 0)]
        + [('finlet', side, t0 + 0.0325 * i, 0.020, (0.9, 2.2), 0.026, [0.9, 1, 0.45], 0) for side, t0 in ((1, 0.665), (-1, 0.70)) for i in range(9 if side > 0 else 8)],
        dorsal=F(0x2c3648, 0x46505e, 14, a=0.85), dorsal2=F(0x4a4a4a, 0x8a7440, 12, a=0.95), finlet=F(0xe0b020, 0xe8bc2c, 3, a=1, ray=0xb08818, end=0x1a1a18),
        paired=F(0x28323f, 0x3e4854, 16, a=0.95), tail=F(0x222c3a, 0x38414c, 20, a=0.97),
        pec=(0.325, 6, 0.21, -4, -24, [0.9, 1, 0.66, 0.42, 0.27, 0.2]), pel=(0.345, 0.085), fin=(0.21, 0.20, 0.016, 0.66), extra=['keel']),
    # ブラックバス: 緑の背、ふぞろいな斑点がつながる帯、目の後ろまで裂けた大きな口、出っぱった下あご
    'bass': dict(
        PLAIN, len=0.40, nose=-0.004, shine=0.2, scale=(88, 34, 0.32, 0.35), line=0.3,
        top=[0, .024, .050, .076, .102, .136, .156, .154, .138, .114, .087, .065, .054, .051],
        bot=[0, .026, .054, .080, .102, .126, .138, .137, .126, .104, .078, .058, .050, .048],
        hw=[0, .021, .041, .056, .067, .077, .080, .076, .066, .053, .039, .026, .015, .0015],
        eye=(0.108, 34, 0.0215, 0.55), iris=(0xe0b048, 0x8a5c2c, 0x3c2c1c), mouth=(0.150, 0.040, 0.0045, 0.0125, 0.007), lip=0x9a9a78, gill=(0.300, 0.065),
        base=[(0.0, 0xe8e6dc), (0.24, 0xd6d3c0), (0.40, 0xb4b296), (0.55, 0x8a8a66), (0.70, 0x66694a), (0.85, 0x494d36), (1.0, 0x33372a)],
        fins=[('dorsal', 1, 0.365, 0.21, (0.5, 0.9), 0.075, [0.5, 0.85, 1, 1, 0.85, 0.6, 0.4], 9), ('dorsal2', 1, 0.585, 0.165, (0.4, 1.3), 0.125, [0.6, 0.95, 1, 0.95, 0.8, 0.55], 0),
              ('anal', -1, 0.675, 0.115, (0.6, 1.3), 0.105, [0.5, 0.9, 1, 0.9, 0.65], 0)],
        dorsal=F(0x606844, 0x7e8260, 9, a=0.6), dorsal2=F(0x5e6642, 0x868a68, 13, a=0.55), anal=F(0x7c8060, 0x9a9c7c, 12, a=0.6), paired=F(0x8a8a64, 0xa4a282, 14, a=0.6),
        tail=F(0x5a6240, 0x747a56, 20, a=0.75), pec=(0.315, -34, 0.155, 2, -48, [0.75, 0.95, 1, 0.92, 0.75, 0.55]), pel=(0.345, 0.12), fin=(0.19, 0.135, 0.049, 0.16), extra=[]),
    # コイ: 大きなうろこ、低く小さな口とひげ2対、長い背びれ、尾の下半分と腹側のヒレが橙
    'koi': dict(
        PLAIN, len=0.60, nose=-0.050, shine=0.15, scale=(48, 17, 0.75, 1.0), line=0.4, barbel=True,
        top=[0, .026, .060, .094, .124, .160, .180, .178, .156, .126, .094, .069, .057, .054],
        bot=[0, .020, .040, .064, .088, .120, .142, .146, .134, .108, .080, .060, .052, .050],
        hw=[0, .024, .045, .061, .074, .088, .093, .089, .076, .059, .043, .028, .016, .0015],
        eye=(0.098, 32, 0.0175, 0.45), iris=(0xe8cc70, 0xc09a48, 0x5c4a28), mouth=(0.042, 0.016, 0.0035, 0.0095, -0.004), lip=0xb09868, gill=(0.235, 0.05),
        base=[(0.0, 0xe6d8b0), (0.20, 0xd2b878), (0.40, 0xb09650), (0.58, 0x8a7a40), (0.75, 0x625a34), (0.9, 0x464228), (1.0, 0x353322)],
        fins=[('dorsal', 1, 0.385, 0.40, (0.5, 1.2), 0.105, [0.75, 1, 0.8, 0.62, 0.56, 0.54, 0.54, 0.5, 0.35], 0), ('anal', -1, 0.765, 0.075, (0.6, 1.2), 0.105, [0.65, 1, 0.9, 0.65, 0.45], 0)],
        dorsal=F(0x5e5634, 0x767046, 20, a=0.8), anal=F(0xb06a30, 0xd07c34, 8), paired=F(0x86643c, 0xa87442, 15),
        tail=F(0x6a5c38, 0x82693e, 20, low=0xc8662c), pec=(0.245, -52, 0.155, -4, -46, [0.75, 0.95, 1, 0.9, 0.75, 0.5]), pel=(0.445, 0.12), fin=(0.21, 0.165, 0.051, 0.38), extra=[]),
    # マアジ: 大きな目、エラの上の黒い点、弓なりの側線に沿った「ぜいご」、二股の尾
    'aji': dict(
        PLAIN, len=0.25, nose=-0.010, shine=0.5, scale=(78, 32, 0.12, 0.12), line=0,
        top=[0, .021, .047, .073, .094, .115, .124, .120, .104, .081, .056, .034, .022, .020],
        bot=[0, .022, .050, .078, .099, .118, .125, .121, .104, .079, .053, .031, .021, .019],
        hw=[0, .017, .035, .049, .059, .066, .068, .065, .056, .043, .030, .018, .011, .0015],
        eye=(0.122, 16, 0.0345, 0.55), iris=(0xe4e2d0, 0xb8b49c, 0x7a7a68), mouth=(0.080, 0.030, 0.0035, 0.0115, 0.006), lip=None, gill=(0.265, 0.06),
        base=[(0.0, 0xeeeeea), (0.30, 0xe2e3de), (0.48, 0xccd0c6), (0.60, 0xaeb490), (0.72, 0x7e8a68), (0.86, 0x546450), (1.0, 0x3a4a42)],
        fins=[('dorsal', 1, 0.345, 0.14, (0.5, 1.2), 0.105, [0.6, 1, 0.95, 0.75, 0.45, 0.25], 8), ('dorsal2', 1, 0.50, 0.43, (0.8, 1.6), 0.075, [0.7, 1, 0.65, 0.5, 0.45, 0.42, 0.42, 0.42, 0.5], 0),
              ('dorsal2', -1, 0.56, 0.36, (0.8, 1.6), 0.068, [0.7, 1, 0.65, 0.5, 0.45, 0.42, 0.42, 0.5], 0)],
        dorsal=F(0x8a8c70, 0xa0a082, 8, a=0.5), dorsal2=F(0x9a9a7c, 0xa8a68a, 30, a=0.55), paired=F(0xbcb890, 0xcac6a4, 16, a=0.5),
        tail=F(0x9a9058, 0xa89c5c, 20, a=0.75, end=0x6a6644), pec=(0.275, -6, 0.25, -4, -26, [0.9, 1, 0.75, 0.52, 0.36, 0.26]), pel=(0.31, 0.095), fin=(0.19, 0.155, 0.021, 0.55), extra=['scute']),
}
ID = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'nijimasu'
P = FISH[ID]


# ---------- 計算の道具（どれも numpy の配列で動く） ----------
def rgb(c):
    return np.array([(c >> s & 255) / 255 for s in (16, 8, 0)])


def step(a, b, x):
    u = np.clip((x - a) / (b - a), 0, 1)
    return u * u * (3 - 2 * u)


def bell(x, w):
    return np.exp(-(x / w) ** 2)


def herm(xs, ys, x):
    """なめらかな補間（接線を前後の点から決める）"""
    xs, ys, x = np.asarray(xs, float), np.asarray(ys, float), np.asarray(x, float)
    k, n = np.arange(len(xs)), len(xs) - 1
    m = (ys[np.minimum(k + 1, n)] - ys[np.maximum(k - 1, 0)]) / (xs[np.minimum(k + 1, n)] - xs[np.maximum(k - 1, 0)])
    i = np.clip(np.searchsorted(xs, x, 'right') - 1, 0, n - 1)
    h = xs[i + 1] - xs[i]
    u = np.clip((x - xs[i]) / h, 0, 1)
    return ys[i] * (2 * u**3 - 3 * u**2 + 1) + h * m[i] * (u**3 - 2 * u**2 + u) + ys[i + 1] * (3 * u**2 - 2 * u**3) + h * m[i + 1] * (u**3 - u**2)


def even(ys, x):
    return herm(np.linspace(0, 1, len(ys)), ys, x)


def noise(x, y, seed, octaves=3):
    """0〜1 のなめらかなむら"""
    tab, out, amp = np.random.default_rng(seed).random((256, 256)), 0, 0.5
    for _ in range(octaves):
        i, j = np.floor(x).astype(int), np.floor(y).astype(int)
        u, v = step(0, 1, x - i), step(0, 1, y - j)
        g = lambda a, b: tab[(i + a) & 255, (j + b) & 255]
        out = out + amp * ((g(0, 0) * (1 - u) + g(1, 0) * u) * (1 - v) + (g(0, 1) * (1 - u) + g(1, 1) * u) * v)
        x, y, amp = x * 2 + 17, y * 2 + 31, amp / 2
    return out / (1 - 0.5 ** octaves)


def dots(x, y, cell, r0, r1, keep, seed, wob=0.3):
    """丸い点。升目ごとに1つ、keep の割合だけ出す。keep は配列でもよい。wob はふちのゆがみ"""
    tab, out = np.random.default_rng(seed).random((5, 256, 256)), np.zeros(np.broadcast(x, y).shape)
    w = 1 + wob * (noise(x / r1, y / r1, seed + 1, 2) - 0.5) * 2
    i0, j0 = np.floor(x / cell).astype(int), np.floor(y / cell).astype(int)
    for a in (-1, 0, 1):
        for b in (-1, 0, 1):
            i, j = i0 + a, j0 + b
            q = tab[:, i & 255, j & 255]
            r = r0 + (r1 - r0) * q[2]
            dx, dy = (i + 0.15 + 0.7 * q[0]) * cell - x, (j + 0.15 + 0.7 * q[1]) * cell - y
            some = keep
            if np.ndim(keep) == 2:  # 点の中心の値で決める（ピクセルごとに決めると点が欠ける）
                kx = np.clip((x + dx) * W, 0, W - 1).astype(int)
                some = keep[ROW[np.clip((y + dy - arc.min()) / np.ptp(arc) * (H - 1), 0, H - 1).astype(int), kx], kx]
            out = np.maximum(out, (1 - step(0.75, 1.1, np.hypot(dx, dy) * w / r)) * (q[3] < some))
    return out


# ---------- 体の形 ----------
rad = np.radians
EYE_T, EYE_A, EYE_R, PUPIL = P['eye']
GILL_T, GILL_BOW = P['gill']


def surf(t, th):
    """体のなめらかな面 (x, y, z)。th=0 が右の脇腹(+x)、90° が背、-90° が腹"""
    c, s = np.cos(th), np.sin(th)
    pw = lambda v: np.sign(v) * np.abs(v) ** (2 / 2.3)
    z = P['nose'] * (1 - np.clip(t / 0.32, 0, 1)) ** 2 + np.where(s > 0, herm(T, P['top'], t), herm(T, P['bot'], t)) * pw(s)
    x = herm(T, P['hw'], t) * pw(c)
    if 'keel' in P['extra']:  # 尾の付け根の横の出っぱり
        x = x + np.sign(c) * 0.013 * bell(t - 0.955, 0.035) * bell(z, 0.007)
    x = x * (1 - 0.95 * step(0.95, 1.0, t))  # 端を尾びれの厚みの中へ沈め、境目の段をなくす
    y = t - 0.5 + 0.008 * np.clip((t - 0.9) / 0.1, 0, 1) ** 2 * c * c  # 尾の付け根は後ろへ丸くふくらむ
    return np.stack(np.broadcast_arrays(x * L, y * L, z * L), -1)


def at(t, th):
    return Vector(surf(np.float64(t), np.float64(th)))


EYE_Z = float(surf(EYE_T, rad(EYE_A))[2]) / L


def features(t, a):
    """頭の彫り。a は度（-90 腹 〜 90 背）。返り値: 面からの出っぱり, 影の濃さ, 口の中, 唇, 前後にずらす量, エラより後ろか"""
    z = surf(t, rad(a))[..., 2] / L
    ml, drop, gap, thick, jut = P['mouth']
    # 口: 吻の先から後ろへ下がる線。上に上あごの板、下に下唇
    k = np.clip(t / ml, 0, 1)
    zm = P['nose'] - drop * k ** 1.5
    d = z - zm
    inside = 1 - step(ml * 0.97, ml * 1.03, t)
    w = gap * (1 - k) ** 0.7
    slit = (1 - step(w, w + 0.0018, np.abs(d))) * inside * (1 - 0.6 * k)
    near = np.hypot(np.maximum(0, t - ml), 0) / thick
    up, lo = thick * (0.32 + 0.68 * k ** 1.3), thick * (0.60 - 0.35 * k)  # 上あごの板は後ろほど広い
    plate = (1 - step(0.35, 1.15, np.hypot((d - w - up * 0.65) / (up * 0.95), near * 0.95)))
    lip = (1 - step(0.2, 1.2, np.hypot((d + w + lo * 0.8) / lo, near * 2))) * (d < 0) * (1 - 0.7 * k)
    rim = bell(np.hypot((d - w - up * 0.65) / (up * 0.95), near * 0.95) - 1.2, 0.16) * (d > -0.5 * up) * step(0.01, 0.03, t)
    # エラぶた: 後ろの端は弓なり。手前にもう1本の溝
    bow = lambda q: ((q - 8) / 65) ** 2
    te = GILL_T - GILL_BOW * bow(a) * np.where(a < 8, 1.0, 0.8) + 0.006 * bell(a - 14, 12) + 0.003 * np.sin(a / 9)
    s, fade = t - te, step(-86, -72, a) * (1 - step(22, 58, a))
    flap = step(-0.07, -0.004, s) * (1 - step(0, 0.007, s)) * fade
    slot = bell(s - 0.0065, 0.0055) * fade
    pre = bell(t - (te - 0.30 * GILL_T - 0.012 + 0.02 * np.clip(-a / 60, 0, 1)), 0.0055) * step(-62, -48, a) * (1 - step(18, 34, a))
    mid = bell(a + 22 + 260 * (s + 0.05), 2.2) * step(-0.075, -0.06, s) * (1 - step(-0.012, -0.004, s))  # エラぶたの骨の継ぎ目
    # 目のくぼみと鼻のあな
    e = np.hypot(t - EYE_T, z - EYE_Z) / EYE_R
    socket, ring = 1 - step(0.86, 1.02, e), bell(e - 1.16, 0.14)
    nose = sum(bell(np.hypot(t - EYE_T + EYE_R * f + 0.004, (z - EYE_Z - EYE_R * 0.15) * 1.2), 0.0026) for f in (1.35, 1.75))
    hw = herm(T, P['hw'], t)
    out = (-np.minimum(0.020, 0.012 + 0.35 * hw) * slit + 0.0042 * plate + 0.0030 * lip - 0.0018 * rim + 0.0050 * flap - 0.0030 * slot
           - 0.0013 * pre - 0.0006 * mid - 0.0065 * socket + 0.0016 * ring - 0.0028 * nose)
    dark = np.clip(0.42 * slot + 0.18 * pre + 0.08 * mid + 0.34 * rim + 0.85 * nose + 0.35 * bell(e - 1.03, 0.05), 0, 1)
    shift = -jut * (1 - step(0, 0.09, t)) * (1 - step(-0.004, 0.003, d))
    return out, dark, slit, np.maximum(plate * (1 - k * 0.4), lip), shift, step(0.0, 0.004, s)


# ---------- 模様（横軸 t、縦軸 角度の画像） ----------
W, H = (1536, 512) if DRAFT else (3072, 1024)
tt, aa = np.meshgrid((np.arange(W) + 0.5) / W, -90 + 180 * (np.arange(H) + 0.5) / H)
pos = surf(tt, rad(aa)) / L
dv = 0.5 + 0.5 * np.sin(rad(aa))
arc = np.cumsum(np.linalg.norm(np.diff(pos, axis=0, prepend=pos[:1]), axis=2), axis=0)  # 腹の中心からの長さ
girth = arc[-1]
arc = arc - arc[H // 2] + 1.0  # 脇腹のまん中を基準にする
ROW = np.stack([np.interp(np.linspace(arc.min(), arc.max(), H), arc[:, c], np.arange(H)) for c in range(W)], 1).astype(int)  # 長さ→画像の行
relief, dark, slit, lips, _, behind = features(tt, aa)


def lay(col, c, m):
    return col + (rgb(c) - col) * np.clip(m, 0, 1)[..., None]


def scales(n, rows):
    """瓦のように重なるうろこ。返り値: ふちまでの近さ(0 根もと〜1 ふち), うろこごとの乱数"""
    size = np.maximum(girth, girth.max() * 0.42)
    p = np.cumsum(1 / size)
    p = (p / p[-1] * n)[None, :]
    q = rows * (arc - 1.0) / size[None, :] + 200
    best, near, idr = np.full(q.shape, 1e9), np.zeros(q.shape), np.zeros(q.shape)
    tab = np.random.default_rng(7).random((256, 256))
    j0 = np.round(q).astype(int)
    for dj in (-1, 0, 1):
        j = j0 + dj
        off = (j & 1) * 0.5
        i0 = np.floor(p - off).astype(int)
        for di in (-1, 0):
            c = i0 + di + off
            r = np.hypot((p - c) / 1.12, (q - j) / 1.02)
            hit = (r < 1) & (c < best)  # 頭側のうろこが上に重なる
            best, near, idr = np.where(hit, c, best), np.where(hit, r, near), np.where(hit, tab[(i0 + di) & 255, j & 255], idr)
    return near, idr


def fin_paint(part, s, r, spines=0):
    """ヒレの色と、すじ（先で枝分かれ）の濃さ。s は前→後ろ、r は付け根→先"""
    q = P[part]
    n = spines or q['n']
    f = (s * n) % 1
    if spines:  # とげは1本の太いすじ。歯の前側に立つ
        ray = bell(f - 0.09, 0.075)
    else:
        split = 0.20 * step(0.35, 1.0, r)
        ray = np.maximum(bell(f - 0.5 - split, 0.085), bell(f - 0.5 + split, 0.085)) * (1 - 0.35 * r)
    col = np.stack([np.interp(r, [0, 1], [rgb(c)[k] for c in q['c']]) for k in range(3)], -1)
    if 'low' in q:  # 尾の下半分（s=0 が下）
        col = lay(col, q['low'], 0.75 * (1 - step(0.12, 0.5, s)) * step(0.1, 0.7, r))
    col = lay(col, q['ray'], 0.42 * ray)
    col = col * (1 + 0.18 * (noise(s * 9, r * 5, 81) - 0.5) + 0.10 * (np.sin(r * 90) > 0.6) * ray)[..., None]  # 節のあるすじ
    if 'front' in q:
        col = lay(col, q['front'], 0.95 * (1 - step(0.05, 0.11, s)))
    if 'end' in q:
        col = lay(col, q['end'], 0.9 * step(0.86, 0.96, r + 0.04 * (noise(s * 20, r * 4, 82) - 0.5)))
    if 'spot' in q:
        col = lay(col, 0x1c1e18, 0.9 * dots(s, r * 0.8, 0.09 if part != 'adipose' else 0.3, 0.018, 0.030, 0.8, 83))
    return col, ray


def paint_body():
    base = P['base']
    wob = noise(tt * 14, arc * 14, 1) - 0.5
    d = np.clip(dv + 0.07 * wob, 0, 1)
    col = np.stack([np.interp(d, [p for p, _ in base], [rgb(c)[k] for _, c in base]) for k in range(3)], -1)
    col = lay(col, P['cheek'][0], P['cheek'][1] * step(0.10, 0.15, tt) * (1 - behind) * step(0.2, 0.36, dv) * (1 - step(0.55, 0.72, dv)))
    back = step(0.5, 0.62, dv)
    x, y = tt, arc
    # うろこ
    n, rows, deep, high = P['scale']
    near, idr = scales(n, rows)
    cover = behind * (1 - step(0.93, 0.98, tt))
    if ID in ('madai', 'bass'):  # ほおにもうろこがある
        cover = np.maximum(cover, 0.6 * step(EYE_T + EYE_R * 1.5, EYE_T + EYE_R * 2.2, tt) * step(0.25, 0.35, dv) * (1 - step(0.7, 0.8, dv)))
    edge = step(0.80, 0.97, near)
    if ID == 'koi':  # 根もとが黒く、ふちが明るい
        tone = 1 - deep * (0.62 * (1 - step(0.15, 0.80, near)) + 0.60 * step(0.90, 1.0, near)) + 0.10 * (idr - 0.5)
    else:
        tone = 1 + deep * (0.35 * step(0.45, 0.85, near) - 0.55 * step(0.88, 1.0, near) - 0.10) + 0.5 * deep * (idr - 0.5)
    col = np.clip(col * (1 + (tone - 1) * cover)[..., None], 0, 1)
    bump = high * cover * (near - 1.0 * step(0.94, 1.0, near))

    # 魚ごとの模様
    if ID == 'nijimasu':
        col = lay(col, 0xb8808a, 0.62 * bell(dv - 0.53 - 0.03 * wob, 0.10) * step(0.20, 0.30, tt) * (1 - 0.5 * step(0.8, 1, tt)))
        keep = 0.86 * step(0.44, 0.66, dv + 0.10 * step(0.6, 0.95, tt)) * (0.35 + 0.65 * step(0.12, 0.3, tt))
        col = lay(col, 0x1c1e18, 0.92 * dots(x, y, 0.0150, 0.0026, 0.0046, keep, 11, wob=0.2))
    if ID in ('yamame', 'amago'):
        col = lay(col, 0xd08878, (0.42 if ID == 'yamame' else 0.25) * bell(dv - 0.52, 0.09) * step(0.24, 0.34, tt))
        num, fat, seed = (9, 1, 5) if ID == 'yamame' else (8, 1.18, 23)  # 数と太さは個体差。2匹が同じ並びに見えないように変える
        rng = np.random.default_rng(seed)
        marks = np.zeros(tt.shape)
        for i in range(num):  # パーマーク: 大きさのそろわない縦長の小判形
            tc = 0.315 + 0.584 / (num - 1) * i + rng.uniform(-0.009, 0.009)
            tall = np.interp(tc, [0.3, 0.55, 0.9], [0.056, 0.054, 0.028]) * rng.uniform(0.85, 1.12)
            wide = np.interp(tc, [0.3, 0.9], [0.0195, 0.0155]) * fat * rng.uniform(0.85, 1.15)
            r = np.hypot((x - tc - 0.06 * (y - 1)) / wide, (y - 1.0 - rng.uniform(-0.004, 0.006)) / tall) + 0.5 * (noise(x * 60, y * 40, 21) - 0.5)
            marks = np.maximum(marks, 1 - step(0.72, 1.08, r))
        col = lay(col, 0x4a585e, 0.70 * marks)
        keep = 0.62 * step(0.62, 0.78, dv)
        col = lay(col, 0x22241c, 0.88 * dots(x, y, 0.021, 0.0030, 0.0055, keep, seed + 7))
        col = lay(col, 0x55606a, 0.65 * dots(x, y, 0.036, 0.0045, 0.0085, 0.55 * step(0.2, 0.26, dv) * (1 - step(0.34, 0.4, dv)) * behind, seed + 9))  # 腹側の薄い点
        if ID == 'amago':
            keep = 0.62 * step(0.42, 0.50, dv) * (1 - step(0.80, 0.9, dv)) * behind
            m = dots(x, y, 0.030, 0.0034, 0.0056, keep, 31, wob=0.2)
            col = lay(lay(col, 0xe8b8a0, 0.35 * dots(x, y, 0.030, 0.0050, 0.0078, keep, 31, wob=0.2)), 0xd03820, 0.95 * m)
    if ID == 'iwana':
        m = dots(x, y, 0.0225, 0.0040, 0.0068, 0.9 * step(0.30, 0.42, dv) * step(0.2, 0.27, tt), 41, wob=0.35)
        worm = (1 - step(0.035, 0.065, np.abs(noise(x * 48, y * 75, 43, 2) - 0.5))) * step(0.76, 0.88, dv) * step(0.08, 0.16, tt)  # 背の虫食い模様
        col = lay(col, 0xc8c4a4, 0.66 * np.maximum(m * (1 - 0.6 * step(0.74, 0.86, dv)), 0.8 * worm))
        m = dots(x, y, 0.036, 0.0036, 0.0052, 0.65 * step(0.24, 0.30, dv) * (1 - step(0.5, 0.56, dv)) * behind, 44, wob=0.2)
        col = lay(col, 0xe08a30, 0.85 * m)
    if ID == 'madai':
        col = lay(col, 0x3f7ce0, 0.92 * dots(x, y, 0.030, 0.0026, 0.0046, 0.62 * step(0.50, 0.60, dv) * step(0.17, 0.3, tt), 51, wob=0.15))
        col = lay(col, 0x7a4640, 0.35 * bell(tt - EYE_T + 0.01, 0.05) * step(0.72, 0.85, dv))  # 目の上の暗い帯
        col = lay(col, 0xb89088, 0.3 * (1 - step(0.22, 0.5, dv)) * (1 - behind))
    if ID == 'kuromaguro':
        pale = np.maximum(bell((tt * 26 + 1.2 * wob) % 1 - 0.5, 0.10) * noise(x * 60, y * 90, 61), 0)
        col = lay(col, 0xf4f6f6, 0.55 * pale * (1 - step(0.34, 0.46, dv)) * step(0.4, 0.5, tt))  # 腹の白いすじと点
        col = lay(col, 0xf4f6f6, 0.5 * dots(x, y, 0.022, 0.003, 0.005, 0.7 * (1 - step(0.30, 0.42, dv)) * step(0.35, 0.45, tt), 62))
        col = lay(col, 0xb09a58, 0.30 * bell(dv - 0.63, 0.025) * step(0.15, 0.3, tt))  # 背と脇の境の金色
    if ID == 'bass':
        mid = 0.545 - 0.045 * step(0.5, 0.95, tt)
        blot = noise(x * 58, y * 20, 71, 3) + 0.10 * (noise(x * 9, y * 3, 72, 1) - 0.5)
        band = step(0.44, 0.53, blot + 0.36 * bell(dv - mid, 0.080 - 0.030 * step(0.45, 0.95, tt)) - 0.17 + 0.10 * step(0.6, 0.95, tt))
        col = lay(col, 0x23281a, 0.86 * band * step(0.20, 0.30, tt) * (1 - step(0.13, 0.17, np.abs(dv - mid))))
        col = lay(col, 0x343c22, 0.60 * step(0.56, 0.63, noise(x * 46, y * 40, 73)) * step(0.62, 0.72, dv) * step(0.16, 0.26, tt))  # 背のまだら
        for slope, h0 in ((-0.10, 0.0), (-0.42, -0.012)):  # 目から後ろへのびる暗いすじ
            ln = pos[..., 2] - EYE_Z - h0 - slope * (tt - EYE_T)
            col = lay(col, 0x3a4224, 0.55 * bell(ln, 0.0075) * step(EYE_T + EYE_R, EYE_T + EYE_R * 1.5, tt) * (1 - behind) * step(0.42, 0.52, noise(x * 40, y * 40, 74)))
    if ID == 'aji':
        spot = np.hypot((tt - GILL_T + 0.004) / 0.014, (pos[..., 2] - 0.032) / 0.019)
        col = lay(col, 0x14140f, 0.92 * (1 - step(0.7, 1.05, spot)))
        col = lay(col, 0xc8b860, 0.35 * bell(dv - 0.60, 0.05) * behind)  # 脇の黄色み

    # 側線
    if P['line']:
        lz = 0.55 + (0.12 if ID == 'madai' else 0.02) * np.sin(np.pi * np.clip((tt - 0.25) / 0.8, 0, 1))
        line = bell(dv - lz, 0.007) * behind * (1 - step(0.96, 0.98, tt))
        col = lay(col, 0x3a362c, P['line'] * line * (0.5 + 0.5 * (np.sin(tt * n * 2 * np.pi) > -0.2)))
        bump = bump + 0.25 * line
    if 'scute' in P['extra']:  # ぜいご: エラの後ろから弓なりに下がり、尾まで続く板の列。まっすぐな所ほど大きい
        az = 27 * (1 - step(0.42, 0.60, tt))
        half = np.interp(tt, [0.27, 0.45, 0.62, 0.8, 1], [0.003, 0.004, 0.0095, 0.0095, 0.006])
        off = (pos[..., 2] - surf(tt[:1], rad(az[:1]))[..., 2] / L)
        u = np.abs(off) / half
        saw = (tt * 74 - 0.35 * u) % 1  # 後ろ向きにとがる板
        plate = (1 - step(0.85, 1.02, u)) * step(0.27, 0.285, tt) * (1 - step(0.985, 0.995, tt))
        col = lay(col, 0xccccb8, 0.40 * plate)
        col = lay(col, 0x4e5444, 0.60 * plate * step(0.80, 0.97, saw))
        bump = bump * (1 - plate) + plate * (0.5 + 1.1 * saw * (1 - step(0.93, 1, saw)) + 0.8 * bell(u, 0.18))
        col = lay(col, 0x4e5444, 0.3 * bell(u - 1.0, 0.12) * step(0.27, 0.285, tt))

    if P['lip']:
        col = lay(col, P['lip'], 0.7 * lips)
    # 尾びれの色とすじを体の端まで続ける（tail() の式を逆にたどって同じ場所に描く）
    long, tall, foot, fork = P['fin']
    z = pos[..., 2] / foot
    for _ in range(3):
        r = np.clip((pos[..., 1] - 0.5 + 0.03 / L) / long / (1 - fork + fork * np.abs(z) ** 1.5), 0, 1)
        z = np.clip(pos[..., 2] / (foot * 0.96 + r ** 0.62 * (tall - foot)), -1, 1)
    c, ray = fin_paint('tail', (z + 1) / 2, r)
    m = step(0.948, 0.985, tt + 0.05 * wob)
    col = col + (c - col) * m[..., None]
    bump = bump * (1 - m) + 1.4 * ray * m
    col = col * (1 - 0.72 * dark)[..., None]
    col = lay(col, 0x4a2622, slit)
    grain = noise(tt * 420, arc * 420, 3, 2) - 0.5
    col = np.clip(col * (1 + 0.10 * grain + 0.14 * wob)[..., None], 0, 1)
    # 銀色: 腹と脇は金属の反射、背とエラの影は弱く
    metal = P['shine'] * (1 - 0.75 * back) * (1 - dark) * (1 - slit) * (1 - 0.5 * edge * cover) * (1 - step(0.92, 0.97, tt))
    return col, np.clip(0.5 + 0.16 * bump + 0.03 * grain, 0, 1), np.clip(metal, 0, 1)


# ---------- 部品づくり ----------
root = bpy.data.objects.new('fish_' + ID, None)
S.collection.objects.link(root)


def picture(name, col, alpha=None, data=False):
    h, w = col.shape[:2]
    im = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    if data:
        im.colorspace_settings.name = 'Non-Color'
    px = np.ones((h, w, 4), np.float32)
    px[..., :3] = col if col.ndim == 3 else col[..., None]
    if alpha is not None:
        px[..., 3] = alpha
    im.pixels.foreach_set(px.ravel())
    im.pack()
    return im


def put(name, me, m):
    me.materials.append(m)
    me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    o.parent = root
    S.collection.objects.link(o)
    return o


def grid(name, pts, uv, m, wrap=False):
    """点の並び (行, 列, 3) から面を張る。wrap で列を輪につなぐ"""
    R, C = pts.shape[:2]
    a = np.arange(R * C).reshape(R, C)
    b = np.roll(a, -1, 1) if wrap else a[:, 1:]
    a = a if wrap else a[:, :-1]
    faces = np.stack([a[:-1], b[:-1], b[1:], a[1:]], -1).reshape(-1, 4)
    me = bpy.data.meshes.new(name)
    me.from_pydata(pts.reshape(-1, 3).tolist(), [], faces.tolist())
    me.uv_layers.new(name='UVMap').data.foreach_set('uv', uv.reshape(-1, 2)[faces.ravel()].astype(np.float32).ravel())
    return put(name, me, m)


def tube(name, pts, r0, r1, m):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', 1, 3, True
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for i, (q, v) in enumerate(zip(sp.points, pts)):
        q.co, q.radius = (*v, 1), r0 + (r1 - r0) * i / (len(pts) - 1)
    cu.materials.append(m)
    o = bpy.data.objects.new(name, cu)
    o.parent = root
    S.collection.objects.link(o)


def new_mat(name, rough, coat=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Roughness'].default_value, b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = rough, coat, 0.15
    return m, m.node_tree, b


def tex(nt, im):
    n = nt.nodes.new('ShaderNodeTexImage')
    n.image, n.extension = im, 'EXTEND'
    return n


def bumpy(nt, b, im, strength, dist):
    n = nt.nodes.new('ShaderNodeBump')
    n.inputs['Strength'].default_value, n.inputs['Distance'].default_value = strength, dist
    nt.links.new(tex(nt, im).outputs['Color'], n.inputs['Height'])
    nt.links.new(n.outputs['Normal'], b.inputs['Normal'])


# ---------- 体 ----------
col, high, metal = paint_body()
m, nt, b = new_mat('fish_body', 0.38, 0.25)
nt.links.new(tex(nt, picture('body_color', col)).outputs['Color'], b.inputs['Base Color'])
nt.links.new(tex(nt, picture('body_metal', metal, data=True)).outputs['Color'], b.inputs['Metallic'])
bumpy(nt, b, picture('body_height', high, data=True), 0.55, 0.006)
N1, N2, M = (130, 70, 200) if DRAFT else (240, 110, 320)  # 頭を細かく、体は粗く
ts = np.concatenate([0.34 * (1 - np.cos(np.linspace(0, np.pi / 2, N1)))[:-1], np.linspace(0.34, 1, N2)])
g, th = np.meshgrid(ts, np.linspace(-np.pi, np.pi, M, endpoint=False), indexing='ij')
side = np.degrees(np.arctan2(np.sin(th), np.abs(np.cos(th))))
pts = surf(g, th)
out, _, _, _, shift, _ = features(g, side)
du = np.gradient(pts, axis=0)
dw = np.roll(pts, -1, 1) - np.roll(pts, 1, 1)
nor = np.cross(dw, du)
ln = np.linalg.norm(nor, axis=2, keepdims=True)
nor = np.where(ln > 1e-12, nor / np.maximum(ln, 1e-12), [0, -1, 0])
nor *= np.where((nor[..., 0] * np.cos(th)).mean() < 0, -1, 1)
nor[0] = (0, -1, 0)
pts = pts + nor * (out * L)[..., None]
pts[..., 1] += shift * L
body = grid('body', pts, np.stack([g, (side + 90) / 180], -1), m, wrap=True)
bm = bmesh.new()
bm.from_mesh(body.data)
bmesh.ops.holes_fill(bm, edges=[e for e in bm.edges if e.is_boundary])  # 尾の側のふた
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
bm.to_mesh(body.data)
bm.free()


# ---------- ヒレ ----------
def fin_mat(part, spines=0):
    q = P[part]
    s, r = np.meshgrid((np.arange(768) + 0.5) / 768, (np.arange(384) + 0.5) / 384)
    col, ray = fin_paint(part, s, r, spines)
    solid = 1 - (step(0.4, 0.8, r) if part == 'tail' else step(0.0, 0.25, r))  # 尾は体の端が届く所まで透けない（境目が見えないように）
    alpha = np.clip(q['a'] + (1 - q['a']) * np.maximum(ray, solid) - 0.12 * r * (1 - ray), 0, 1)
    if 'front' in q:
        alpha = np.maximum(alpha, 1 - step(0.05, 0.11, s))
    if part == 'paired':  # 付け根は体の色へ溶けこませる
        alpha = alpha * step(0.02, 0.13, r)
    m, nt, b = new_mat('fish_' + part, 0.42, 0.1)
    t = tex(nt, picture(part + '_color', np.clip(col, 0, 1), alpha))
    nt.links.new(t.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    bumpy(nt, b, picture(part + '_height', ray, data=True), 0.5, 0.0015)
    return m


MAT = {}


def fin(name, part, f, ns=48, nr=14, mirror=False, thick=0.0013, spines=0):
    key = (part, spines)
    if key not in MAT:
        MAT[key] = fin_mat(part, spines)
    s, r = np.meshgrid(np.linspace(0, 1, ns + 1), np.linspace(0, 1, nr + 1), indexing='ij')
    pts = np.stack(np.broadcast_arrays(*f(s, r)), -1).astype(float)
    if mirror:
        pts[..., 0] *= -1
    md = grid(name, pts, np.stack([s, r], -1), MAT[key]).modifiers.new('thick', 'SOLIDIFY')
    md.thickness, md.offset = thick, 0


def rounded(s, front=0.12, back=0.16):
    """先の前後の角を丸める"""
    arc_ = lambda x: np.sqrt(1 - (1 - np.minimum(1, x)) ** 2)
    return (0.45 + 0.55 * arc_(s / front)) * (0.45 + 0.55 * arc_((1 - s) / back))


def ragged(s, n):
    """すじの間が少しへこむ、自然なふち"""
    return 1 - 0.022 * np.abs(np.cos(np.pi * s * n)) - 0.03 * (noise(s * 7, s * 0 + 3, 91, 2) - 0.5)


def median(part, up, t0, span, lean, height, shape, spines):
    def f(s, r):
        long = height * L * even(shape, s) * rounded(s)
        if spines:  # とげの先が立ち、間の膜がへこむ
            k = (s * spines) % 1
            long = long * (1 - 0.34 * np.sin(np.pi / 2 * np.clip((k - 0.09) / 0.8, 0, 1)) * (1 - 0.6 * step(0.8, 1, k)))
        else:
            long = long * ragged(s, P[part]['n'])
        base = surf(t0 + span * s, np.full_like(s, up * np.pi / 2))
        ly = lean[0] + (lean[1] - lean[0]) * s
        k = 1 / np.hypot(ly, 1)
        # 先ほど後ろへ反る。付け根は体に少しもぐらせる
        return (0.0015 * np.sin(s * 9) * r, base[..., 1] + long * r * (ly * k + 0.18 * r), base[..., 2] + up * (long * r * k * (1 - 0.08 * r) - 0.004))
    fin(part, part, f, ns=(18 * spines if spines else 72), spines=spines)


for q in P['fins']:
    median(*q)
if P['adipose']:  # あぶらびれ
    fin('adipose', 'adipose', lambda s, r: (0 * s, surf(0.865 + 0.028 * s, np.full_like(s, np.pi / 2))[..., 1] + r * 0.030 * L,
                                            surf(0.865 + 0.028 * s, np.full_like(s, np.pi / 2))[..., 2] - 0.002 + r * 0.030 * L * np.sin(np.pi * (0.22 + 0.7 * s))), 16, 8, thick=0.003)


def pectoral(s, r):
    t0, a0, long, p0, p1, shape = P['pec']
    wide = 1.1 / herm(T, P['bot'], t0)  # 付け根の角度の幅。高い体の魚でも同じ長さになる
    base = surf(t0 + 0.012 * s - 0.010 * np.sin(np.pi * s), rad(a0 - wide * s))  # 細く丸い付け根から扇形に広がる
    phi = rad(p0 + (p1 - p0) * s)
    d = long * L * even(shape, s) * rounded(s, 0.06, 0.12) * ragged(s, P['paired']['n']) * r
    return base[..., 0] - 0.003 + d * (0.30 - 0.10 * r) + 0.004 * np.sin(np.pi * s) * r, base[..., 1] + d * np.cos(phi) * 0.96, base[..., 2] + d * (np.sin(phi) - 0.12 * r)


def pelvic(s, r):
    t0, long = P['pel']
    base = surf(t0 + 0.028 * s, np.full_like(s, rad(-66)))
    phi = rad(-34 + 24 * s)
    d = long * L * even([0.75, 1, 0.9, 0.7, 0.45], s) * rounded(s) * ragged(s, 9) * r
    return base[..., 0] - 0.002 + d * 0.22, base[..., 1] + d * np.cos(phi), base[..., 2] + 0.003 + d * np.sin(phi)


for sgn in (1, -1):
    fin('pectoral', 'paired', pectoral, 60, 20, sgn < 0)
    fin('pelvic', 'paired', pelvic, 48, 14, sgn < 0)


# 尾びれ（付け根は尾の筒に少しもぐらせる）。s=0 が下、1 が上
def tail(s, r):
    z = 2 * s - 1
    long, tall, foot, fork = P['fin']
    d = r * (1 - fork + fork * np.abs(z) ** 1.5) * (1 - 0.05 * np.abs(z) ** 10) * (1 - (1 - ragged(s, P['tail']['n'])) * r)
    return 0.0015 * np.sin(z * 4) * r, L * (0.5 - 0.03 / L + d * long), L * z * (foot * 0.96 + r ** 0.62 * (tall - foot)) * (1 - 0.10 * r * np.abs(z) ** 6)


fin('caudal', 'tail', tail, 96, 24, thick=0.0016)


# ---------- 目・ひげ ----------
def eye_mat():
    """中心からの距離で、ひとみ・明るいふち・虹彩を描く（横が角度、縦が中心→外）"""
    a, r = np.meshgrid((np.arange(512) + 0.5) / 512, (np.arange(128) + 0.5) / 128)
    c = np.stack([np.interp(r, [PUPIL, PUPIL + 0.07, PUPIL + 0.16, 0.80, 0.93, 1.0], [rgb(q)[k] for q in (P['iris'][0], P['iris'][0], P['iris'][1], P['iris'][1], P['iris'][2], 0x15120e)]) for k in range(3)], -1)
    ang = a * 2 * np.pi
    c = c * (0.72 + 0.55 * noise(np.cos(ang) * 9 + 20, np.sin(ang) * 9 + r * 6 + 20, 95))[..., None]
    c = lay(c, P['iris'][2], 0.55 * step(0.2, 0.9, np.sin(ang)) * step(PUPIL + 0.08, PUPIL + 0.2, r))  # 上側は暗い
    c = lay(c, 0x040404, 1 - step(PUPIL - 0.02, PUPIL + 0.01, r))
    m, nt, b = new_mat('eye', 0.25, 0.5)
    b.inputs['Coat Roughness'].default_value = 0.02
    nt.links.new(tex(nt, picture('eye_color', np.clip(c, 0, 1))).outputs['Color'], b.inputs['Base Color'])
    return m


EYE_M = eye_mat()
p, e = at(EYE_T, rad(EYE_A)), 0.01
n = (at(EYE_T, rad(EYE_A) + e) - at(EYE_T, rad(EYE_A) - e)).cross(at(EYE_T + e, rad(EYE_A)) - at(EYE_T - e, rad(EYE_A))).normalized()
n *= math.copysign(1, n.x)
fwd = (Vector((0, 1, 0)) - n * n.y).normalized()
upv = n.cross(fwd)
upv *= math.copysign(1, upv.z)
ang, r = np.meshgrid(np.linspace(0, 2 * np.pi, 65), np.linspace(0.001, 1, 25), indexing='ij')
dome = 0.34 * np.sqrt(np.clip(1 - (r * 0.98) ** 2, 0, 1)) - 0.24  # くぼみの中に、少しだけふくらんで収まる
eye = np.array(p) + EYE_R * L * (np.cos(ang) * r)[..., None] * np.array(fwd) + EYE_R * L * (np.sin(ang) * r)[..., None] * np.array(upv) + EYE_R * L * dome[..., None] * np.array(n)
for sgn in (1, -1):
    grid('eye', eye * [sgn, 1, 1], np.stack([ang / (2 * np.pi), r], -1), EYE_M)
    if P.get('barbel'):
        m, nt, b = new_mat('barbel', 0.5)
        b.inputs['Base Color'].default_value = (0.36, 0.22, 0.08, 1)
        for t, size in ((0.016, 0.020), (0.040, 0.042)):  # 上くちびるに短いのと長いの
            q = at(t, rad(4 if t < 0.03 else -6))
            u = np.linspace(0, 1, 12)
            tube('barbel', [(sgn * (q.x + size * L * 0.45 * k), q.y + size * L * 0.55 * k * k, q.z - size * L * (k ** 1.4)) for k in u], 0.0016, 0.0004, m)


# ---------- 確認用の撮影 ----------
def shoot(name, eye, target, lens=85, size=(1400, 800)):
    cam = bpy.data.objects.new('cam_' + name, bpy.data.cameras.new('cam_' + name))
    S.collection.objects.link(cam)
    cam.location = Vector(eye)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    S.camera = cam
    S.render.resolution_x, S.render.resolution_y = size
    S.render.filepath = os.path.join(MODELS, 'preview_fish_%s_%s.png' % (ID, name))
    bpy.ops.render.render(write_still=True)


def light(name, at_, energy, size):
    d = bpy.data.lights.new(name, 'AREA')
    d.energy, d.size = energy, size
    o = bpy.data.objects.new(name, d)
    o.location = at_
    S.collection.objects.link(o)
    o.rotation_euler = (-Vector(at_)).to_track_quat('-Z', 'Y').to_euler()


light('key', (1.3, -0.7, 1.5), 75, 1.6)
light('fill', (1.6, 0.9, -0.2), 16, 1.8)
light('rim', (-0.6, 0.8, 1.3), 45, 0.9)
wo = bpy.data.worlds.new('studio')
wo.use_nodes = True
bg = next(n for n in wo.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs['Color'].default_value, bg.inputs['Strength'].default_value = (0.72, 0.76, 0.80, 1), 0.42
S.world = wo
S.render.engine = 'CYCLES'
S.render.resolution_percentage = 50 if DRAFT else 100
S.cycles.samples, S.cycles.use_denoising = 12 if DRAFT else 40, True
S.cycles.transparent_max_bounces = 16
S.view_settings.view_transform = 'Standard'
if os.environ.get('FISH_NO_RENDER') != '1':
    dy = (P['fin'][0] - 0.17) * L  # 尾が長い魚は、そのぶん後ろを撮る
    shoot('side', (1.7, dy, 0.06), (0, dy, 0))
    if not DRAFT:
        shoot('three_quarter', (1.0, -1.15 + dy, 0.5), (0, 0.02 + dy, 0))
    shoot('head', (0.95, -0.62, 0.16), (0, -0.36 * L, P['nose'] * L * 0.4), 150)
ys = [v.co.y for o in root.children if o.type == 'MESH' for v in o.data.vertices]
total = max(ys) - min(ys)  # 吻の先から尾びれの先まで
root.scale = [P['len'] / total] * 3  # 撮り終えてから実物の大きさにする
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(MODELS, 'fish_%s.blend' % ID), compress=True)
