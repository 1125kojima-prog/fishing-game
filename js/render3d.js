// 3Dレンダラー（Three.js）。見た目はアニメ調（トゥーン＋輪郭線）。design ブランチで色・形を磨く。
// 座標: ゲームの1タイル(32px) = 3D空間の1ユニット。ゲームの x→3Dのx、ゲームの y→3Dのz、高さ=y。
(function (root) {
  const THREE = root.THREE, Wd = root.GameWorld, T = Wd.T, U = 1 / T;
  const R3 = { ready: false };
  let renderer, scene, camera, hemi, sun, rain, skyDome, skyU, sunSprite, clouds;
  const cam = { yaw: 0, pitch: 0.42, dist: 5.6, init: false, pivot: new THREE.Vector3() };   // 原神風のオービットカメラ
  const areaViews = {};      // area.id -> { group, hotel, board, waypoints }
  let curArea = null, prevPhase = 'idle', strikeSeen = 0, strikeT = -9, strikeK = 1, castStart = -9, castDist0 = 0, splashT = -9;
  const WATER_Y = -0.35;

  const V3 = THREE.Vector3;
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---- 配色（エリアの theme で上書き）----
  const DEF = { grass: ['#a1cd90', '#9ac788'], r: '#87cce8', p: '#76c2e2', s: '#63b1df', o: '#4a92cb', w: '#78dad1', m: '#3cadbe', k: '#59abc6', f: '#55a1d5', x: '#458ba6', y: '#67acc0', a: '#e7dab0', d: '#c7a473', q: '#979ca1', c: '#c9cdcf' };
  // ===== エリアごとの雰囲気（空・霧・地面・水・木・小物・生きもの）=====
  // theme は world.js の配色より優先。sky は昼の空をその色へ k だけ寄せる。treeProp は木の一部を別の物（岩・コンテナなど）に置きかえる
  const ATMOS = {
    stream:   { theme: { grass: ['#8fc07f'], r: '#58b8bf', p: '#49a9ba', q: '#889488' }, sky: { top: 0x5098d5, hor: 0xdcf2fb, k: 0.3 }, fog: [26, 90],
      treeProp: { kind: 'boulder', rate: 0.18 }, reeds: true, flowers: [0xf7f7f7, 0xebd270, 0xc4a7f2], fx: 'fireflies' },
    biglake:  { theme: { grass: ['#a1af95'], a: '#d0cbbe', k: '#32688e', d: '#998361', q: '#8b9599' }, sky: { top: 0x8da8c1, hor: 0xebf0f3, k: 0.55 }, fog: [16, 62], sunTint: 0xdfe8ff,
      snow: true, treeProp: { kind: 'snowrock', rate: 0.08 }, reeds: true, flowers: [0xf7f7f7, 0xc9d9f7], flowerRate: 0.015, tuftHue: 0.17, fx: 'snow' },
    amazon:   { theme: { grass: ['#649961'], r: '#8a784b', a: '#aa956f' }, sky: { top: 0x75a289, hor: 0xebeecc, k: 0.42 }, fog: [12, 52], murk: 0.85, sunTint: 0xfff2c0,
      ferns: true, flowers: [0xe5574a, 0xe3943d, 0xe5c24a, 0xc858e7], flowerRate: 0.07, tuftHue: 0.3, fx: 'fireflies', fireflyDay: true },
    sand:     { theme: { grass: ['#a9ca8e'], a: '#f2e5c8', s: '#46bdbd', f: '#36a0c4', o: '#2b7db8' }, sky: { top: 0x428dd5, hor: 0xdaf4fb, k: 0.35 }, fog: [30, 100],
      parasols: 0.0035, shells: true, fx: 'gulls' },
    tropical: { theme: { grass: ['#b9d9a2'], a: '#f9f2dd', w: '#5be4d3', m: '#24a3c2' }, sky: { top: 0x3486d7, hor: 0xcaf2f9, k: 0.45 }, fog: [32, 110], sunTint: 0xfff6dc,
      parasols: 0.006, shells: true, flowers: [0xe54a70, 0xed81ad, 0xe5c24a], flowerRate: 0.08, fx: 'gulls' },
    rocks:    { theme: { grass: ['#8b9f81'], q: '#5e656a', x: '#26597b', a: '#c6bfae' }, sky: { top: 0x7292b4, hor: 0xdee6ec, k: 0.45 }, fog: [18, 72],
      treeProp: { kind: 'crag', rate: 0.35 }, lighthouse: true, flowerRate: 0.02, fx: 'gulls' },
    harbor:   { theme: { grass: ['#a6bc8c'], c: '#bfc3c5', y: '#40838a', d: '#a18b64' }, sky: { top: 0x679ad1, hor: 0xf3e8db, k: 0.25 }, fog: [22, 85], murk: 0.45,
      treeProp: { kind: null, rate: 0.6 }, harborProps: true, flowerRate: 0.025, fx: 'gulls' },
  };
  const th = (area, k) => { const a = ATMOS[area.id]; return (a && a.theme[k]) || (area.theme && area.theme[k]) || DEF[k]; };

  // ---- 材質: なめらかな陰影（輪郭線なし）----
  // 太陽の影: キャラの周り（±range タイル）だけ。スマホ（指で触る画面）は軽くするため解像度を下げる
  const SUNSHADOW = { size: 1024, sizeCoarse: 512, range: 15, off: /[?&]shadow=0\b/.test(location.search), near: 1, far: 60, bias: -0.0005, normalBias: 0.03, exposure: 1 };
  // あわせの竿のあおり（秒・角度）。early は早すぎたときの小さい動き
  // アタリの見せ方。餌釣りはウキ（前アタリ＝かすかにふるえる／つつき＝ちょん／食う＝ぐっと沈む）、ルアーは竿のしなり
  // 見やすさ: 竿は太く・自分で少し光らせ、ウキは大きく、ラインは画面でいつも約2pxの太さのリボンにする
  // 一人称視点: 目の高さ（注視点から上へ）と少し前、まっすぐ前を向くときの cam.pitch（これより小さいと見上げ、大きいと見下ろす）
  const FPV = { eye: 0.5, fwd: 0.12, level: 0.35, turnSec: 0.8, rodSide: 0.42, rodUp: 0.4, rodFwd: 0.3 };   // rodSide/rodUp/rodFwd: 竿の根もとを目の前（画面の右下）へ寄せる量
  const SWIM = { turn: 0.9 };   // ファイト中、横へ走る魚が走る向きへ頭を向ける量（ラジアン）
  const EDGE_BEND = { add: 0.15, shake: 0.07, hz: 48 };   // 端に近いとき、竿が余計にしなって細かく震える量
  const ROOT_FX = { bend: 0.3, holeBend: 0.15, shake: 0.06, hz: 55, dip: 0.12, sink: 0.4 };   // 根潜り: 予告で竿先が沈み、根に入られると竿がぐっと曲がったまま震える。ウキ・魚は沈む
  const RUNFX = { view: 1.5, shadow: 1.5, shadowRun: 0.4, splash: 1.2, wakeLen: 4.5, wakeW: 1.8, wakeAlpha: 1, minLen: 2.4 };   // 魚の走る向きを見やすく: 横ぶれの見た目の倍率・ファイト中の魚影の倍率（走るときさらに）・水しぶきの増え方・走る向きの後ろに伸びる白い航跡
  const SEE = { rod: 2.2, rodGlow: 0.45, float: 1.8, linePx: 2.2, lineMin: 0.012 };
  const FLOAT = { pre: 0.015, tap: 0.1, bite: 0.5, biteSec: 0.07 }, ROD_BITE = { pre: 0.04, tap: 0.3, bite: 1.2, biteSec: 0.08 };
  const nibPhase = fs => { const n = fs.nibble, e = n.seq[n.i]; return { el: e.t - n.t, k: Math.min(1, Math.max(0, (e.t - n.t) / e.t)) }; };
  const STRIKE = { dur: 0.4, rod: 1.0, arm: 0.8, bend: 0.5, early: 0.6 };
  const MAT = { roughness: 0.8, metalness: 0 }, LIGHT = { sun: 0.7, amb: 0.65 };   // LIGHT: 昼夜の光の強さにかける倍率
  const toon = (color, o = {}) => new THREE.MeshStandardMaterial(Object.assign({ color }, MAT, o));
  // 木の「見通し」: カメラのすぐ近くと、カメラ→キャラの線の周りにある部分を網点で消す。
  // 実物大の木の葉や幹が画面をふさいだり、キャラを隠したりしないように（uPlayer は毎フレーム更新）
  const seeThru = { uPlayer: { value: new THREE.Vector3(0, -999, 0) } };
  function nearFade(mat, floor = -999, radius = 1.2) {   // floor より下は消さない（ボートの甲板）
    mat.onBeforeCompile = sh => {
      sh.uniforms.uPlayer = seeThru.uPlayer; sh.uniforms.uFloor = { value: floor }; sh.uniforms.uRadius = { value: radius };
      sh.vertexShader = 'varying vec3 vWPos;\n' + sh.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wpF = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpF = instanceMatrix * wpF;
        #endif
        vWPos = (modelMatrix * wpF).xyz;`);
      sh.fragmentShader = 'varying vec3 vWPos;\nuniform vec3 uPlayer;\nuniform float uFloor;\nuniform float uRadius;\n' + sh.fragmentShader.replace('void main() {', `void main() {
        vec3 abF = uPlayer - cameraPosition; float tF = clamp(dot(vWPos - cameraPosition, abF) / max(dot(abF, abF), 0.001), 0.0, 1.0);
        float segF = distance(vWPos, cameraPosition + abF * tF);
        float keepF = min(smoothstep(uRadius, uRadius + 0.3, segF) + step(0.98, tF), 1.0);            // キャラとの間は消す
        keepF = min(keepF, smoothstep(2.0, 4.0, distance(vWPos, cameraPosition)));       // カメラのすぐ近くも消す
        vec2 qF = mod(floor(gl_FragCoord.xy), 4.0); float thF = (mod(qF.x + qF.y * 2.0, 4.0) * 4.0 + qF.y) / 16.0 + 0.03;
        if (vWPos.y > uFloor && keepF < thF) discard;`);
    };
    return mat;
  }
  // 部品（ひとつのメッシュ）
  function part(geo, color, o = {}) {
    const g = new THREE.Group(); g.add(new THREE.Mesh(geo, toon(color, o.mat)));
    return g;
  }

  // ===== 水面シェーダー（波のゆらぎ・空の映り込み・太陽のきらめき・岸の白波・深さで色が変わる）=====
  const waterU = { time: { value: 0 }, sunDir: { value: new THREE.Vector3(-0.5, 0.8, 0.3).normalize() }, sunColor: { value: new THREE.Color(0xffffff) },
    skyTop: { value: new THREE.Color(0x4a9ee8) }, skyHorizon: { value: new THREE.Color(0xbfe9ff) }, light: { value: 1 } };
  function waterMaterial() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: true, vertexColors: true,
      uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, {}]),
      vertexShader: `
        attribute float shore; varying float vShore; varying vec3 vColor; varying vec3 vWorld;
        uniform float time;
        #include <fog_pars_vertex>
        void main() {
          vShore = shore; vColor = color;
          vec4 wp = modelMatrix * vec4(position, 1.0);
          wp.y += (sin(wp.x * 1.3 + time * 1.4) + sin(wp.z * 1.1 - time * 1.1)) * 0.012 * smoothstep(0.0, 0.4, shore);
          vWorld = wp.xyz;
          vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
          #include <fog_vertex>
        }`,
      fragmentShader: `
        uniform float time; uniform vec3 sunDir; uniform vec3 sunColor; uniform vec3 skyTop; uniform vec3 skyHorizon; uniform float light; uniform float murk;
        varying float vShore; varying vec3 vColor; varying vec3 vWorld;
        #include <fog_pars_fragment>
        float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
        void main() {
          vec2 p = vWorld.xz;
          // 波の法線（いくつかの方向の波を重ねる）
          vec2 g = vec2(0.0);
          g += vec2(0.8, 0.6) * cos(dot(p, vec2(0.8, 0.6)) * 2.1 + time * 1.6) * 0.09;
          g += vec2(-0.5, 0.9) * cos(dot(p, vec2(-0.5, 0.9)) * 3.3 + time * 2.1) * 0.06;
          g += vec2(0.2, -1.0) * cos(dot(p, vec2(0.2, -1.0)) * 5.7 + time * 2.7) * 0.035;
          g += (vec2(n2(p * 3.0 + time * 0.4), n2(p * 3.0 - time * 0.35)) - 0.5) * 0.12;
          vec3 n = normalize(vec3(-g.x, 1.0, -g.y));
          vec3 v = normalize(cameraPosition - vWorld);
          float fres = pow(1.0 - max(dot(n, v), 0.0), 4.0);
          // 色: 浅いところは明るく透明感、深いところは濃い
          float depth = smoothstep(0.0, 1.0, vShore);
          vec3 shallow = mix(vColor * 1.08, vec3(0.25, 0.72, 0.72), 0.3);
          vec3 deep = vColor * 0.62 + vec3(0.0, 0.02, 0.06);
          vec3 col = mix(shallow, deep, depth); col = mix(col, vColor * mix(1.0, 0.8, depth), murk);   // 濁った水は自分の色のまま
          // 空の映り込み
          vec3 r = reflect(-v, n); vec3 sky = mix(skyHorizon, skyTop, clamp(r.y * 1.6, 0.0, 1.0));
          col = mix(col, sky, clamp(fres * 0.7 + 0.05, 0.0, 0.55) * (1.0 - murk * 0.7));
          // 太陽のきらめき（アニメ調にくっきり）
          float sp = pow(max(dot(reflect(-sunDir, n), v), 0.0), 120.0);
          float glint = step(0.35, sp) * 0.9 + sp * 0.6;
          float sparkle = step(0.993, n2(p * 9.0 + time * 0.8) * n2(p * 7.0 - time * 0.6) * 1.9) * 0.5;
          col += sunColor * (glint * (1.0 - murk * 0.5) + sparkle * light * (1.0 - murk)) * light;
          // 岸の白波（ゆっくり寄せては返す）
          float sh = 1.0 - smoothstep(0.0, 0.1, vShore);
          float band = smoothstep(0.55, 0.95, sin(vShore * 40.0 - time * 2.2 + n2(p * 2.0) * 4.0) * 0.5 + 0.5);
          float foam = clamp(sh * (0.55 + band * 0.8) * (0.7 + n2(p * 6.0 + time) * 0.5), 0.0, 1.0);
          col = mix(col, vec3(1.0), foam * 0.6);
          col *= mix(0.45, 1.0, light);
          float alpha = mix(0.8, 0.96, depth) + foam * 0.2;
          gl_FragColor = vec4(col, clamp(alpha, 0.0, 1.0));
          #include <fog_fragment>
        }`,
    });
  }
  function addShore(area, geo) {   // 各頂点で「岸からの距離」（0=岸 … 1=6タイル以上沖）
    const W = area.W, H = area.H, isW = ch => Wd.WATER.includes(ch), D = Array.from({ length: H }, () => new Float32Array(W).fill(99)), q = [];
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) if (!isW(area.grid[r][c])) { D[r][c] = 0; q.push(c, r); }
    for (let i = 0; i < q.length; i += 2) { const c = q[i], r = q[i + 1], d = D[r][c]; if (d >= 6) continue;
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const cc = c + dx, rr = r + dy; if (cc >= 0 && rr >= 0 && cc < W && rr < H && D[rr][cc] > d + 1) { D[rr][cc] = d + 1; q.push(cc, rr); } }); }
    const p = geo.attributes.position, s = new Float32Array(p.count);
    for (let i = 0; i < p.count; i++) { const x = Math.round(p.getX(i)), z = Math.round(p.getZ(i)); let sum = 0, n = 0;
      for (const [c, r] of [[x - 1, z - 1], [x, z - 1], [x - 1, z], [x, z]]) if (c >= 0 && r >= 0 && c < W && r < H) { sum += Math.min(6, D[r][c]); n++; }
      s[i] = Math.min(1, Math.max(0, (sum / Math.max(1, n) - 0.5) / 5)); }
    geo.setAttribute('shore', new THREE.BufferAttribute(s, 1));
  }
  // 水面の波模様テクスチャ
  let _wave = null;
  function waveTexture() {
    if (_wave) return _wave;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineCap = 'round';
    for (let i = 0; i < 16; i++) { const px = (i * 53) % 128, py = (i * 37) % 128, w = 10 + (i % 4) * 5; x.lineWidth = 1.5 + (i % 3) * 0.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + w / 2, py - 3, px + w, py); x.stroke(); if (px + w > 128) { x.beginPath(); x.moveTo(px - 128, py); x.quadraticCurveTo(px - 128 + w / 2, py - 3, px - 128 + w, py); x.stroke(); } }
    _wave = new THREE.CanvasTexture(c); _wave.wrapS = _wave.wrapT = THREE.RepeatWrapping; return _wave;
  }
  // ===== Blender で作ったモデル（js/models.js。形は tools/blender_*.py で直す）=====
  function canvasTex(w, h, draw) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; }
  const modelCache = {};
  const unpack = (s, T) => { const bin = atob(s), u = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return new T(u.buffer); };
  function labelMesh(l) {
    const rows = l.t.split('\n'), lh = 0.95, n = Math.max(...rows.map(r => [...r].length)), px = 64;
    const tex = canvasTex(Math.ceil((n + 0.4) * px), Math.ceil((rows.length * lh + 0.3) * px), (x, w, h) => {
      x.fillStyle = '#' + l.c.toString(16).padStart(6, '0'); x.font = 'bold ' + px + 'px ' + GameFont.family; x.textAlign = 'center'; x.textBaseline = 'middle';
      rows.forEach((r, i) => x.fillText(r, w / 2, h / 2 + (i - (rows.length - 1) / 2) * lh * px, w)); });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(tex.image.width / px * l.s, tex.image.height / px * l.s), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
    const [xx, xy, xz, yx, yy, yz, zx, zy, zz, ox, oy, oz] = l.m;
    m.applyMatrix4(new THREE.Matrix4().makeBasis(new V3(xx, xy, xz), new V3(yx, yy, yz), new V3(zx, zy, zz)).setPosition(ox, oy, oz));
    return m;
  }
  // seeThrough: カメラとキャラの間にある部分を網点で消す（大型ボートの操縦席など）
  function model(name, seeThrough) {
    const key = name + (seeThrough ? '*' : '');
    if (!modelCache[key]) {
      const data = root.GameModels[name], g = new THREE.Group(), fade = m => (seeThrough ? nearFade(m, 2.15, 2.4) : m);
      data.parts.forEach(([color, glow, , p, n, ix]) => {
        const pos = Float32Array.from(unpack(p, Int16Array), v => v / 1000), nor = unpack(n, Int8Array), index = new THREE.BufferAttribute(unpack(ix, Uint32Array), 1);
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); geo.setIndex(index);
        g.add(new THREE.Mesh(geo, fade(glow ? new THREE.MeshBasicMaterial({ color }) : toon(color, { side: THREE.DoubleSide }))));
      });
      g.traverse(m => { if (m.isMesh) m.castShadow = true; });
      data.labels.forEach(l => g.add(labelMesh(l)));
      modelCache[key] = g;
    }
    return modelCache[key].clone();
  }
  // 木は1本を1回の描画にまとめる（色は頂点に持たせる）。fade は近くの木だけに使う、見通し用の重いほう
  const treeCache = {};
  function treeModel(name) {
    if (treeCache[name]) return treeCache[name];
    const pos = [], nor = [], colors = [], index = [], col = new THREE.Color();
    model(name).children.forEach(m => { const g = m.geometry, base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal; col.copy(m.material.color);
      for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); colors.push(col.r, col.g, col.b); }
      for (let i = 0; i < g.index.count; i++) index.push(base + g.index.getX(i)); });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3)); geo.setIndex(index);
    const mat = () => toon(0xffffff, { vertexColors: true, side: /tropical|amazon_b/.test(name) ? THREE.DoubleSide : THREE.FrontSide });   // ヤシの葉は裏からも見える
    return (treeCache[name] = { geo, plain: mat(), fade: nearFade(mat(), -999, 2.4) });
  }
  // 建物（外観）。敷地 h の中央に置く（正面は +z）
  function placeBuilding(group, h, name) { const g = model(name); g.position.set(h.c + h.w / 2, 0, h.r + h.h / 2); group.add(g); }

  // ===== 建物の中（ポケモンセンターや妖怪ウォッチのお店のような、明るく楽しい店内）=====
  function npc(color, hair) {
    const g = new THREE.Group();
    const body = part(new THREE.CapsuleGeometry(0.2, 0.35, 4, 10), color); body.position.y = 0.75; g.add(body);
    const apron = part(new THREE.BoxGeometry(0.3, 0.32, 0.05), 0xffffff); apron.position.set(0, 0.7, 0.19); g.add(apron);
    const head = part(new THREE.SphereGeometry(0.27, 16, 12), 0xffe0c4); head.position.y = 1.3; g.add(head);
    const hr = part(new THREE.SphereGeometry(0.285, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55), hair); hr.position.set(0, 1.33, -0.02); g.add(hr);
    [-0.1, 0.1].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x222233 })); e.position.set(x, 1.28, 0.25); e.scale.set(1, 1.4, 0.6); g.add(e); });
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 4, 10, Math.PI), new THREE.MeshBasicMaterial({ color: 0x8a3b3b })); smile.rotation.z = Math.PI; smile.position.set(0, 1.2, 0.26); g.add(smile);
    return g;
  }
  // 豪華なカーペット（ベルベット調の深い色＋金の編み込みのふち＋内側に金の点線、角は丸い）。
  // area.props の 'carpet'（長方形）を1枚の床テクスチャに描く。隣り合う長方形は継ぎ目なしの1枚につながる
  function buildCarpet(group, area, W, H) {
    const list = area.props.filter(p => p.type === 'carpet'); if (!list.length) return;
    const PX = 64, cv = document.createElement('canvas'); cv.width = W * PX; cv.height = H * PX; const x = cv.getContext('2d');
    const base = new THREE.Color(list[0].color), css = c => '#' + c.getHexString();
    const B = 0.2, D = 0.33, RAD = 0.38, E = 1e-6;   // ふちの幅・点線の位置・角の丸み（タイル単位）
    const span = (R, sd) => sd === 'l' || sd === 'r' ? [R.r, R.r + R.h] : [R.c, R.c + R.w];
    // その辺のうち、ほかの長方形とくっついている区間
    const cover = (R, sd) => list.filter(S => S !== R && (sd === 'l' ? Math.abs(S.c + S.w - R.c) < E : sd === 'r' ? Math.abs(S.c - R.c - R.w) < E : sd === 't' ? Math.abs(S.r + S.h - R.r) < E : Math.abs(S.r - R.r - R.h) < E))
      .map(S => { const a = span(S, sd), b = span(R, sd); return [Math.max(a[0], b[0]), Math.min(a[1], b[1])]; }).filter(i => i[1] - i[0] > E);
    const full = (R, sd) => { const sp = span(R, sd); return cover(R, sd).some(i => i[0] <= sp[0] + E && i[1] >= sp[1] - E); };
    const box = (R, d, e) => { const j = { l: full(R, 'l'), r: full(R, 'r'), t: full(R, 't'), b: full(R, 'b') };
      return { x0: R.c + (j.l ? -e : d), x1: R.c + R.w - (j.r ? -e : d), z0: R.r + (j.t ? -e : d), z1: R.r + R.h - (j.b ? -e : d), j }; };
    const path = (b, rad) => { const r = [b.j.t || b.j.l, b.j.t || b.j.r, b.j.b || b.j.r, b.j.b || b.j.l].map(sq => sq ? 0 : rad * PX);
      if (x.roundRect) x.roundRect(b.x0 * PX, b.z0 * PX, (b.x1 - b.x0) * PX, (b.z1 - b.z0) * PX, r); else x.rect(b.x0 * PX, b.z0 * PX, (b.x1 - b.x0) * PX, (b.z1 - b.z0) * PX); };
    const fillAll = (d, e, rad, style) => { x.beginPath(); list.forEach(R => path(box(R, d, e), rad)); x.fillStyle = style; x.fill(); };
    // 金の編み込み模様
    const braid = (() => { const t = document.createElement('canvas'); t.width = t.height = 16; const g = t.getContext('2d');
      g.fillStyle = '#c9962e'; g.fillRect(0, 0, 16, 16); g.strokeStyle = '#7a5414'; g.lineWidth = 3; for (let i = -16; i < 32; i += 8) { g.beginPath(); g.moveTo(i, 16); g.lineTo(i + 16, 0); g.stroke(); }
      g.strokeStyle = '#f6d77a'; g.lineWidth = 1.5; for (let i = -14; i < 32; i += 8) { g.beginPath(); g.moveTo(i, 16); g.lineTo(i + 16, 0); g.stroke(); } return x.createPattern(t, 'repeat'); })();
    fillAll(-0.05, 0, RAD + 0.05, 'rgba(0,0,0,0.28)');                    // 床に落ちる影
    fillAll(0, 0, RAD, braid);                                             // 金のふち
    fillAll(B - 0.035, B, RAD - B + 0.035, css(base.clone().multiplyScalar(0.35)));   // ふちと布のあいだの暗い線
    // ベルベットの布地（毛並みの粒・ゆるい光沢・ふち寄りの陰）
    x.save(); x.beginPath(); list.forEach(R => path(box(R, B, B), RAD - B)); x.clip();
    x.fillStyle = css(base); x.fillRect(0, 0, cv.width, cv.height);
    let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < W * H * 260; i++) { x.fillStyle = rnd() < 0.5 ? 'rgba(0,0,0,0.07)' : 'rgba(255,220,220,0.05)'; x.fillRect(rnd() * cv.width, rnd() * cv.height, 1 + rnd() * 3, 1 + rnd() * 3); }
    const sh = x.createLinearGradient(0, 0, cv.width, cv.height); sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(0.45, 'rgba(255,240,240,0.10)'); sh.addColorStop(0.55, 'rgba(255,240,240,0.10)'); sh.addColorStop(1, 'rgba(0,0,0,0.10)');
    x.fillStyle = sh; x.fillRect(0, 0, cv.width, cv.height);
    x.restore();
    // 内側の金の点線（つながっている所では切らずに続ける）
    x.strokeStyle = '#e8bf52'; x.lineWidth = 3; x.setLineDash([7, 5]); x.lineCap = 'round';
    list.forEach(R => ['l', 'r', 't', 'b'].forEach(sd => {
      if (full(R, sd)) return;
      const vert = sd === 'l' || sd === 'r', [a0, a1] = span(R, vert ? 'l' : 't'), ends = vert ? ['t', 'b'] : ['l', 'r'];
      const s0 = a0 + (full(R, ends[0]) ? -D : D), s1 = a1 - (full(R, ends[1]) ? -D : D);
      const pos = sd === 'l' ? R.c + D : sd === 'r' ? R.c + R.w - D : sd === 't' ? R.r + D : R.r + R.h - D;
      let segs = [[s0, s1]];
      cover(R, sd).forEach(([c0, c1]) => { const k0 = c0 + D, k1 = c1 - D; segs = segs.flatMap(([u, v]) => [[u, Math.min(v, k0)], [Math.max(u, k1), v]]).filter(([u, v]) => v - u > E); });
      segs.forEach(([u, v]) => { x.beginPath(); if (vert) { x.moveTo(pos * PX, u * PX); x.lineTo(pos * PX, v * PX); } else { x.moveTo(u * PX, pos * PX); x.lineTo(v * PX, pos * PX); } x.stroke(); });
    }));
    const tex = new THREE.CanvasTexture(cv); tex.anisotropy = 4;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(W, H), toon(0xffffff, { map: tex, transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2; m.position.set(W / 2, 0.02, H / 2); m.renderOrder = 1; group.add(m);
  }
  function buildInterior(area) {
    const W = area.W, H = area.H, group = new THREE.Group(), th2 = area.theme;
    // 床
    const floorTex = canvasTex(256, 256, (x, w, h) => {
      x.fillStyle = th2.floor; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { x.fillStyle = i % 2 ? 'rgba(120,70,30,0.08)' : 'rgba(255,255,255,0.08)'; x.fillRect(0, i * 32, w, 32); x.strokeStyle = 'rgba(90,50,20,0.25)'; x.beginPath(); x.moveTo(0, i * 32); x.lineTo(w, i * 32); x.stroke(); x.beginPath(); x.moveTo(((i * 97) % 256), i * 32); x.lineTo(((i * 97) % 256), i * 32 + 32); x.stroke(); }
    });
    floorTex.repeat.set((W - 2) / 2, (H - 2) / 2);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W - 2, H - 2), toon(0xffffff, { map: floorTex })); floor.rotation.x = -Math.PI / 2; floor.position.set(W / 2, 0, H / 2); group.add(floor);
    // 壁（奥と左右は高く、手前は低くして中が見えるように）
    const wallTex = canvasTex(128, 256, (x, w, h) => { x.fillStyle = th2.wall; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 4; i++) x.fillRect(i * 32 + 4, 0, 10, h * 0.62);
      x.fillStyle = th2.accent; x.fillRect(0, h * 0.62, w, 10); x.fillStyle = 'rgba(0,0,0,0.12)'; x.fillRect(0, h * 0.66, w, h * 0.34); });
    const wallM = toon(0xffffff, { map: wallTex }), WH = 2.6;
    const wall = (x, z, w, d, hh, rep) => { const tx = wallTex.clone(); tx.needsUpdate = true; tx.repeat.set(rep, 1); const m = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), toon(0xffffff, { map: tx })); m.position.set(x, hh / 2, z); group.add(m); };
    wall(W / 2, 0.5, W, 1, WH, W / 2); wall(0.5, H / 2, 1, H - 1, WH, H / 2); wall(W - 0.5, H / 2, 1, H - 1, WH, H / 2);
    // 手前の低い壁（中が見えるように低い）。ドアの所はあける
    { const gaps = area.props.filter(p => p.type === 'door').map(p => [p.c, p.c + p.w]).sort((a, b) => a[0] - b[0]); let x0 = 0;
      [...gaps, [W, W]].forEach(([g0, g1]) => { if (g0 - x0 > 0.01) { const low = new THREE.Mesh(new THREE.BoxGeometry(g0 - x0, 0.35, 0.6), toon(new THREE.Color(th2.accent))); low.position.set((x0 + g0) / 2, 0.17, H - 0.7); group.add(low); } x0 = g1; }); }
    const ceilLight = new THREE.PointLight(0xffe8c0, 0.45, 26); ceilLight.position.set(W / 2, 4, H / 2); group.add(ceilLight);
    let board = null;
    const C = (c) => new THREE.Color(c);
    const add = (m, x, y, z) => { m.position.set(x, y, z); group.add(m); return m; };
    const signText = (text, col, w = 2.2) => new THREE.Mesh(new THREE.PlaneGeometry(w, 0.5), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(256, 64, (x, ww, hh) => {
      x.fillStyle = col; x.beginPath(); x.roundRect ? x.roundRect(4, 4, ww - 8, hh - 8, 26) : x.rect(4, 4, ww - 8, hh - 8); x.fill(); x.fillStyle = '#fff'; x.font = 'bold 34px ' + GameFont.family; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, ww / 2, hh / 2 + 2); }) }));
    area.props.forEach(p => {
      const cx = p.c + p.w / 2, cz = p.r + p.h / 2;
      switch (p.type) {
        case 'counter': {
          add(part(new THREE.BoxGeometry(p.w, 0.95, p.h * 0.8), 0xffffff, { mat: { color: C(th2.accent) } }), cx, 0.48, cz);
          add(part(new THREE.BoxGeometry(p.w + 0.15, 0.08, p.h * 0.95), 0xfff6e6), cx, 0.98, cz);
          add(new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.2, 0.12, 0.02), toon(0xffffff)), cx, 0.65, cz + p.h * 0.41);
          const s = signText(area.id === 'shop_in' ? 'レジ' : 'フロント', th2.accent, 1.6); s.position.set(cx, 2.1, 1.02); group.add(s); break; }
        case 'clerk': { const n = npc(p.color, 0x6b4a2f); n.position.set(cx, 0, cz + 0.1); group.add(n); break; }
        case 'stairs': for (let i = 0; i < 4; i++) { const hh = 0.3 + i * 0.32; add(part(new THREE.BoxGeometry(p.w, hh, p.h / 4), 0xc98a4b), cx, hh / 2, p.r + p.h - (i + 0.5) * p.h / 4); }
          add(part(new THREE.BoxGeometry(0.06, 0.06, p.h), 0x8a5a2b), p.c + p.w - 0.05, 1.5, cz).rotation.x = 0.55; break;
        case 'board': { const tNo = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#c98a4b'; x.fillRect(0, 0, w, h); x.fillStyle = '#f6efe0'; x.fillRect(16, 14, 90, 100); x.fillStyle = '#fff'; x.fillRect(130, 20, 100, 80); });
          const tAd = canvasTex(256, 128, (x, w, h) => { x.fillStyle = '#c98a4b'; x.fillRect(0, 0, w, h); x.fillStyle = '#fff176'; x.fillRect(16, 14, 90, 100); x.fillStyle = '#e8727a'; x.font = 'bold 28px ' + GameFont.family; x.fillText('NEW', 24, 70); x.fillStyle = '#fff'; x.fillRect(130, 20, 100, 80); });
          const face = add(new THREE.Mesh(new THREE.PlaneGeometry(p.w * 0.9, 1.0), new THREE.MeshBasicMaterial({ map: tNo })), cx, 1.45, 1.02);
          const ec = canvasTex(64, 64, (x) => { x.fillStyle = '#ff3b3b'; x.font = 'bold 60px ' + GameFont.family; x.textAlign = 'center'; x.fillText('!', 32, 54); });
          const mark = add(new THREE.Sprite(new THREE.SpriteMaterial({ map: ec })), cx, 2.3, 1.2); mark.scale.set(0.6, 0.6, 1);
          board = { face, texNo: tNo, texAd: tAd, mark, baseY: 2.3 }; const s = signText('けいじばん', '#c98a4b', 1.6); s.position.set(cx, 2.2, 1.03); group.add(s); break; }
        case 'sofa': add(part(new THREE.BoxGeometry(p.w, 0.4, 0.8), 0x5cc97a), cx, 0.2, cz); add(part(new THREE.BoxGeometry(p.w, 0.6, 0.25), 0x4ab36a), cx, 0.55, cz + 0.35);
          [-1, 1].forEach(s => add(part(new THREE.BoxGeometry(0.22, 0.55, 0.8), 0x4ab36a), cx + s * (p.w / 2 - 0.11), 0.4, cz)); break;
        case 'table': if (area.id === 'shop_in') { add(part(new THREE.BoxGeometry(p.w, 0.7, 0.8), 0xfff6e6), cx, 0.35, cz);
            for (let i = 0; i < p.w * 3; i++) { const b = part(new THREE.BoxGeometry(0.22, 0.14, 0.16), [0xe8727a, 0x4aa3df, 0xf2b84b, 0x5cc97a, 0x8a6bd0][i % 5]); add(b, p.c + 0.2 + i * 0.3, 0.77, cz + ((i % 2) - 0.5) * 0.3); } }
          else { add(part(new THREE.CylinderGeometry(0.4, 0.4, 0.06, 16), 0xfff6e6), cx, 0.55, cz); add(part(new THREE.CylinderGeometry(0.05, 0.08, 0.55, 8), 0x8a5a2b), cx, 0.27, cz); add(part(new THREE.CylinderGeometry(0.08, 0.06, 0.15, 8), 0xffffff), cx, 0.65, cz); } break;
        case 'plant': add(part(new THREE.CylinderGeometry(0.22, 0.17, 0.35, 10), 0xd2733f), cx, 0.18, cz); [[0, 0.65, 0], [0.15, 0.55, 0.08], [-0.13, 0.58, -0.05]].forEach(([dx, y, dz]) => add(part(new THREE.SphereGeometry(0.28, 10, 8), 0x4fae5c), cx + dx, y, cz + dz)); break;
        case 'rug': { const m = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.2, 0.02, p.h - 0.2), toon(p.color)); add(m, cx, 0.012, cz); const inner = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.6, 0.025, p.h - 0.6), toon(0xfff6e6)); add(inner, cx, 0.014, cz); break; }
        // 出口のドア: 開いたドア・枠・上に看板・足もとに「→でぐち」の矢印（手前の壁の切れ目に立つ）
        // 出口のドア: 開いたドア・枠・上に看板・足もとに「→でぐち」の矢印（手前の壁の切れ目に立つ）
        // カメラとキャラの間に来ると半透明になる（R3.render の「ドアのフェード」）。輪郭線は共有マテリアルなので付けない
        case 'door': { const z = H - 0.7, x0 = p.c, x1 = p.c + p.w, fc = C(th2.accent), dg = new THREE.Group(), da = (m, x, y, zz) => { m.position.set(x, y, zz); dg.add(m); return m; };
          [x0, x1].forEach(x => da(new THREE.Mesh(new THREE.BoxGeometry(0.16, 2.3, 0.34), toon(fc)), x, 1.15, z));
          da(new THREE.Mesh(new THREE.BoxGeometry(p.w + 0.32, 0.22, 0.34), toon(fc)), (x0 + x1) / 2, 2.38, z);
          const hinge = new THREE.Object3D(); hinge.position.set(x0 + 0.08, 0, z + 0.1); hinge.rotation.y = -1.25; dg.add(hinge);   // 外向きに開いている
          const panel = new THREE.Mesh(new THREE.BoxGeometry(p.w - 0.16, 2.15, 0.08), toon(0xc98a4b)); panel.position.set((p.w - 0.16) / 2, 1.08, 0); hinge.add(panel);
          const knob = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), toon(0xf2c94c)); knob.position.set(p.w - 0.32, 1.05, 0.06); hinge.add(knob);
          da(new THREE.Mesh(new THREE.PlaneGeometry(p.w - 0.16, 2.15), new THREE.MeshBasicMaterial({ color: 0xfff3c4 })), (x0 + x1) / 2, 1.08, z + 0.17); // 外の光
          const s = signText(p.label || 'でぐち', '#3aa76d', Math.max(1.5, p.w + 0.2)); da(s, (x0 + x1) / 2, 2.8, z + 0.2); s.userData.keep = 0.5;    // 看板は薄くしすぎない（出口の目印）
          dg.traverse(o => { if (o.material) { o.material.transparent = true; o.userData.op = o.material.opacity; } });
          dg.userData.door = { x: (x0 + x1) / 2, z, fade: 1 }; group.add(dg); (group.userData.doors = group.userData.doors || []).push(dg);
          const arrow = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({ transparent: true, map: canvasTex(128, 128, (x, w, h) => {
            x.fillStyle = '#3aa76d'; x.beginPath(); x.moveTo(64, 118); x.lineTo(14, 62); x.lineTo(44, 62); x.lineTo(44, 10); x.lineTo(84, 10); x.lineTo(84, 62); x.lineTo(114, 62); x.closePath(); x.fill();
            x.strokeStyle = '#fff'; x.lineWidth = 6; x.stroke(); }) }));
          arrow.rotation.x = -Math.PI / 2; add(arrow, (x0 + x1) / 2, 0.03, z - 1.1); break; }
        // 通り道のカーペット（ふちは金色。重なった所でふちが上に出ないよう、中身を少し高くする）
        case 'sign': { const s = signText(p.text, p.color || th2.accent, Math.max(1.6, p.w)); s.position.set(cx, 2.45, cz); group.add(s); break; }
        case 'mat': add(new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.03, 0.7), toon(0x8a6bd0)), cx, 0.015, cz + 0.2); break;
        case 'window': { add(new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.85, 1.0, 0.05), toon(0xffffff)), cx, 1.55, 1.01); add(new THREE.Mesh(new THREE.PlaneGeometry(p.w * 0.75, 0.88), new THREE.MeshBasicMaterial({ color: 0xbfe9ff })), cx, 1.55, 1.04);
          add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.88, 0.02), toon(0xffffff)), cx, 1.55, 1.05); add(new THREE.Mesh(new THREE.BoxGeometry(p.w * 0.95, 0.18, 0.12), toon(C(th2.accent))), cx, 2.08, 1.06); break; }
        case 'bed': add(part(new THREE.BoxGeometry(p.w, 0.35, p.h), 0x8a5a2b), cx, 0.18, cz); add(part(new THREE.BoxGeometry(p.w - 0.1, 0.2, p.h - 0.1), 0xffffff), cx, 0.45, cz);
          add(part(new THREE.BoxGeometry(p.w - 0.2, 0.22, 2.0), 0x7cc8f6), cx, 0.5, cz + 0.4); add(part(new THREE.CapsuleGeometry(0.17, 0.8, 4, 8), 0xfff6e6), cx, 0.62, p.r + 0.4).rotation.z = Math.PI / 2;
          add(part(new THREE.BoxGeometry(p.w, 0.9, 0.15), 0x8a5a2b), cx, 0.45, p.r + 0.05); break;
        case 'closet': add(part(new THREE.BoxGeometry(p.w, 2.1, 0.8), 0xc98a4b), cx, 1.05, cz); add(new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.9, 0.02), toon(0x5a3b1b)), cx, 1.05, cz + 0.41);
          [-0.12, 0.12].forEach(dx => add(new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), toon(0xf2c94c)), cx + dx, 1.05, cz + 0.43));
          { const shirt = canvasTex(64, 64, (x) => { x.fillStyle = '#fff6e6'; x.beginPath(); x.moveTo(20, 8); x.lineTo(4, 22); x.lineTo(12, 30); x.lineTo(18, 26); x.lineTo(18, 58); x.lineTo(46, 58); x.lineTo(46, 26); x.lineTo(52, 30); x.lineTo(60, 22); x.lineTo(44, 8); x.lineTo(38, 12); x.lineTo(26, 12); x.closePath(); x.fill(); });
            [-0.5, 0.5].forEach(dx => add(new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.42), new THREE.MeshBasicMaterial({ map: shirt, transparent: true })), cx + dx * p.w * 0.5, 1.5, cz + 0.42)); }
          if (p.label) { const s = signText(p.label, '#c98a4b', 1.7); s.position.set(cx, 2.4, cz + 0.42); group.add(s); } break;
        case 'desk': add(part(new THREE.BoxGeometry(p.w, 0.08, 0.8), 0xc98a4b), cx, 0.75, cz); [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([a, b]) => add(part(new THREE.BoxGeometry(0.07, 0.75, 0.07), 0x8a5a2b), cx + a * (p.w / 2 - 0.1), 0.37, cz + b * 0.32));
          add(part(new THREE.BoxGeometry(0.35, 0.05, 0.25), 0xe8727a), cx - 0.3, 0.82, cz); add(part(new THREE.BoxGeometry(0.3, 0.2, 0.2), 0x4aa3df), cx + 0.35, 0.89, cz - 0.1); break;
        case 'chair': add(part(new THREE.BoxGeometry(0.45, 0.06, 0.45), 0xc98a4b), cx, 0.45, cz - 0.1); add(part(new THREE.BoxGeometry(0.45, 0.45, 0.06), 0xc98a4b), cx, 0.7, cz + 0.12); break;
        case 'lamp': add(part(new THREE.CylinderGeometry(0.05, 0.12, 1.4, 8), 0x9aa4b0), cx, 0.7, cz); add(new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.35, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3a8, side: THREE.DoubleSide })), cx, 1.5, cz); break;
        case 'rodrack': { add(part(new THREE.BoxGeometry(p.w, 0.15, 0.5), 0x8a5a2b), cx, 0.08, cz); add(part(new THREE.BoxGeometry(p.w, 0.1, 0.3), 0x8a5a2b), cx, 1.9, cz - 0.1);
          const cols = [0xe8727a, 0x2b2b3a, 0x4aa3df, 0xf2b84b, 0x5cc97a, 0x8a6bd0, 0xd8dde6];
          for (let i = 0; i < p.w * 3; i++) { const x = p.c + 0.18 + i * (p.w / (p.w * 3)); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.025, 2.2, 6), toon(cols[i % cols.length])); r.position.set(x, 1.1, cz - 0.05); r.rotation.x = -0.12; group.add(r);
            const rl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 10), toon(0xd8dde6)); rl.rotation.z = Math.PI / 2; rl.position.set(x, 0.55, cz + 0.05); group.add(rl); }
          const s = signText('ロッド', '#2b2b3a', 1.4); s.position.set(cx, 2.3, 1.03); group.add(s); break; }
        case 'lurewall': { add(new THREE.Mesh(new THREE.BoxGeometry(p.w, 1.6, 0.06), toon(0xf6efe0)), cx, 1.3, 1.03);
          const cols = [0xd4ff3a, 0xff8fc0, 0xf0c040, 0xd8e2ee, 0x3a7be0, 0xb8ffd0, 0xe0503a, 0xc8b08a];
          for (let i = 0; i < p.w * 4; i++) for (let j = 0; j < 4; j++) { const l = new THREE.Mesh(new THREE.CapsuleGeometry(0.04, 0.12, 3, 6), toon(cols[(i + j * 3) % cols.length])); l.rotation.z = Math.PI / 2; l.position.set(p.c + 0.15 + i * 0.24, 0.75 + j * 0.36, 1.1); group.add(l); }
          const s = signText('ルアー', '#e8727a', 1.4); s.position.set(cx, 2.3, 1.03); group.add(s); break; }
        case 'fridge': add(part(new THREE.BoxGeometry(0.85, 1.8, p.h), 0xffffff), cx, 0.9, cz); add(new THREE.Mesh(new THREE.PlaneGeometry(p.h - 0.2, 1.4), new THREE.MeshBasicMaterial({ color: 0xbfe9ff })), cx + 0.44, 0.95, cz).rotation.y = Math.PI / 2;
          { const s = signText('エサ', '#4aa3df', 0.9); s.position.set(cx + 0.45, 1.95, cz); s.rotation.y = Math.PI / 2; group.add(s); } break;
        case 'register': add(part(new THREE.BoxGeometry(0.45, 0.22, 0.35), 0x3a3a52), cx, 1.12, cz); add(new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), new THREE.MeshBasicMaterial({ color: 0x8fffb0 })), cx, 1.3, cz + 0.05).rotation.x = -0.4; break;
        case 'mannequin': add(part(new THREE.CylinderGeometry(0.2, 0.25, 0.08, 12), 0x9aa4b0), cx, 0.04, cz); add(part(new THREE.CylinderGeometry(0.03, 0.03, 0.6, 6), 0x9aa4b0), cx, 0.35, cz);
          add(part(new THREE.CapsuleGeometry(0.2, 0.35, 4, 10), p.color), cx, 0.95, cz); add(part(new THREE.SphereGeometry(0.17, 12, 8), 0xf6efe0), cx, 1.5, cz); add(part(new THREE.SphereGeometry(0.19, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), 0x2b2b3a), cx, 1.56, cz); break;
        case 'clothrack': { add(part(new THREE.CylinderGeometry(0.03, 0.03, p.w, 6), 0x9aa4b0), cx, 1.5, cz).rotation.z = Math.PI / 2; [-1, 1].forEach(s => add(part(new THREE.CylinderGeometry(0.03, 0.03, 1.5, 6), 0x9aa4b0), cx + s * p.w / 2, 0.75, cz));
          const cols = [0xff8a5c, 0x5cc97a, 0x4aa3df, 0xf2b84b, 0xe8727a, 0x8a6bd0, 0xffffff, 0x2b2b3a]; for (let i = 0; i < p.w * 3; i++) add(part(new THREE.BoxGeometry(0.08, 0.6, 0.45), cols[i % cols.length]), p.c + 0.2 + i * 0.33, 1.15, cz);
          const s = signText('ウェア', '#ff8a5c', 1.4); s.position.set(cx, 2.1, cz); group.add(s); break; }
        case 'bikestand': { const b = buildBike(); b.position.set(cx, 0, cz); b.rotation.y = 0.6; group.add(b); const s = signText('バイク 500', '#f2b84b', 1.6); s.position.set(cx, 1.4, cz + 0.3); group.add(s); break; }
      }
    });
    buildCarpet(group, area, W, H);
    const water = new THREE.Object3D(); water.userData.waves = [];
    return { group, board, wps: [], water, interior: true };
  }
  // ホテル前の駐輪場: アスファルトに白線の区画、奥（ホテル側）に輪止めのラック、手前の角に「P 駐輪場」の看板
  function buildParking(group, pk) {
    const n = pk.slots.length, px = 64, tex = canvasTex(pk.w * px, pk.h * px, (x, w, h) => {
      x.fillStyle = '#5d636e'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 2600; i++) { const v = 70 + Math.random() * 60 | 0; x.fillStyle = `rgba(${v},${v + 4},${v + 12},.55)`; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); }
      x.strokeStyle = '#f4f1e8'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
      for (let i = 1; i < n; i++) { const lx = Math.round(w * i / n); x.beginPath(); x.moveTo(lx, 0); x.lineTo(lx, h * 0.82); x.stroke(); }
      x.fillStyle = 'rgba(244,241,232,.9)'; x.font = 'bold 30px ' + GameFont.family; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('駐 輪 場', w / 2, h - 22);
    });
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(pk.w, pk.h), new THREE.MeshLambertMaterial({ map: tex }));
    ground.rotation.x = -Math.PI / 2; ground.position.set(pk.c + pk.w / 2, 0.025, pk.r + pk.h / 2); ground.receiveShadow = true; group.add(ground);
    // 縁石（ホテル側）と、区画ごとの輪止め（U字のラック）
    const curb = part(new THREE.BoxGeometry(pk.w, 0.12, 0.18), 0xd8d4c8); curb.position.set(pk.c + pk.w / 2, 0.06, pk.r + 0.09); group.add(curb);
    pk.slots.forEach(sl => {
      const hoop = part(new THREE.TorusGeometry(0.28, 0.035, 6, 16, Math.PI), 0x9aa3ad); hoop.position.set(sl.x / T, 0.02, pk.r + 0.45); group.add(hoop);
    });
    // 看板（青い P と「駐輪場」）
    const sign = new THREE.Group(); sign.position.set(pk.c + 0.2, 0, pk.r + pk.h - 0.2);
    const pole = part(new THREE.CylinderGeometry(0.04, 0.04, 2.0, 8), 0x9aa3ad); pole.position.y = 1.0; sign.add(pole);
    const st = canvasTex(128, 192, (x, w, h) => {
      x.fillStyle = '#2f6fc0'; x.beginPath(); x.roundRect ? x.roundRect(4, 4, w - 8, h - 8, 14) : x.rect(4, 4, w - 8, h - 8); x.fill();
      x.strokeStyle = '#fff'; x.lineWidth = 5; x.stroke(); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.font = 'bold 96px ' + GameFont.family; x.fillText('P', w / 2, 72); x.font = 'bold 26px ' + GameFont.family; x.fillText('駐輪場', w / 2, 158);
    });
    st.wrapS = st.wrapT = THREE.ClampToEdgeWrapping;
    const board = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.75, 0.04), new THREE.MeshBasicMaterial({ map: st })); board.position.set(0, 2.05, 0.03); sign.add(board);
    group.add(sign);
  }
  // バイクの自販機（駐輪場の左。正面＝南を向く）: 赤い箱に、光る看板・バイクの見本の窓・ボタン・取り出し口
  function buildVending(group, v) {
    const g = new THREE.Group(); g.position.set(v.c + 0.5, 0, v.r + 0.55);
    const body = part(new THREE.BoxGeometry(0.95, 1.85, 0.72), 0xd9473f); body.position.y = 0.925; g.add(body);
    const top = part(new THREE.BoxGeometry(1.0, 0.08, 0.78), 0xb83a33); top.position.y = 1.89; g.add(top);
    const face = canvasTex(192, 352, (x, w, h) => {
      x.fillStyle = '#d9473f'; x.fillRect(0, 0, w, h);
      x.fillStyle = '#fff8dc'; x.fillRect(12, 12, w - 24, 52); x.fillStyle = '#d9473f'; x.font = 'bold 34px ' + GameFont.family; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('バイク', w / 2, 40);
      const gr = x.createLinearGradient(0, 76, 0, 212); gr.addColorStop(0, '#d8f0ff'); gr.addColorStop(1, '#8cc8e8'); x.fillStyle = gr; x.fillRect(16, 76, w - 32, 136);
      x.strokeStyle = '#2a2433'; x.lineWidth = 5; x.fillStyle = '#3a3a52';   // 見本のバイク
      [[56, 178], [136, 178]].forEach(([cx, cy]) => { x.beginPath(); x.arc(cx, cy, 20, 0, 7); x.fill(); x.stroke(); });
      x.strokeStyle = '#e8727a'; x.lineWidth = 9; x.beginPath(); x.moveTo(56, 178); x.lineTo(80, 146); x.lineTo(116, 146); x.lineTo(136, 178); x.stroke();
      x.fillStyle = '#f2b84b'; x.beginPath(); x.ellipse(98, 138, 20, 10, 0, 0, 7); x.fill();
      x.fillStyle = '#fff'; x.font = 'bold 22px ' + GameFont.family; x.fillText('500コイン', w / 2, 236);
      x.fillStyle = '#ffe14a'; x.beginPath(); x.arc(w / 2, 266, 12, 0, 7); x.fill(); x.fillStyle = '#2a2433'; x.fillRect(150, 252, 8, 28);   // ボタン・投入口
      x.fillStyle = '#2a2433'; x.fillRect(24, 296, w - 48, 40); x.fillStyle = '#555'; x.fillRect(30, 302, w - 60, 10);   // 取り出し口
    });
    face.wrapS = face.wrapT = THREE.ClampToEdgeWrapping;
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 1.6), new THREE.MeshBasicMaterial({ map: face })); panel.position.set(0, 0.95, 0.365); g.add(panel);
    group.add(g);
  }
  // ===== 地形 =====
  // ===== エリアの小物（木の置きかえ・景観の目印・足元の散らし物）=====
  function buildProps(group, area, atm, swaps) {
    const W = area.W, H = area.H, G = area.grid, isW = ch => Wd.WATER.includes(ch), nearW = (c, r) => [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isW(area.tileAt(c + dx, r + dy)));
    const rects = [area.hotel, area.shop, area.parking].filter(Boolean), wps = area.waypoints || [];
    const far = (c, r, m) => rects.every(h => c < h.c - m || c > h.c + h.w + m || r < h.r - m || r > h.r + h.h + m) && wps.every(w => Math.hypot(w.x / T - c, w.y / T - r) > m) && (!area.bike || Math.hypot(area.bike.x / T - c, area.bike.y / T - r) > m);
    const put = (o, c, r, rot) => { o.position.set(c + 0.5, 0, r + 0.5); o.rotation.y = rot || 0; group.add(o); };
    // 木の代わりに置く物（通れない場所なので大きくてもよい）
    swaps.forEach(([c, r]) => {
      const h = hash(c, r, 71), g = new THREE.Group(), k = atm.treeProp.kind;
      if (k === 'boulder' || k === 'crag' || k === 'snowrock') {
        const n = k === 'crag' ? 2 : 1;
        for (let i = 0; i < n; i++) { const s = (k === 'crag' ? 0.7 : 0.45) + hash(c, r, 72 + i) * 0.4, b = part(new THREE.DodecahedronGeometry(s, 0), k === 'crag' ? 0x585c68 : 0x8d949a);
          b.position.set((i - 0.5) * 0.4 * (n - 1), s * 0.55, (hash(c, r, 74) - 0.5) * 0.3); b.scale.set(1, k === 'crag' ? 1.3 : 0.75, 1); b.rotation.set(h, h * 3, 0); g.add(b);
          if (k === 'snowrock') { const sn = part(new THREE.SphereGeometry(s * 0.85, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6), 0xf4f8ff); sn.position.copy(b.position); sn.position.y += s * 0.18; sn.scale.set(1, 0.55, 1); g.add(sn); }
          if (k === 'boulder' && i === 0) { const moss = part(new THREE.SphereGeometry(s * 0.8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 3), 0x6a9a4a); moss.position.copy(b.position); moss.position.y += s * 0.2; moss.scale.set(1, 0.5, 1); g.add(moss); } }
      } else if (k === 'containers') {
        const cols = [0xbd5848, 0x4479af, 0x479067, 0xd39c4a, 0x8561ba], n = 1 + Math.floor(h * 2.5);
        for (let i = 0; i < n; i++) { const b = part(new THREE.BoxGeometry(0.95, 0.8, 1.9), cols[Math.floor(hash(c, r, 80 + i) * cols.length)]); b.position.set(0, 0.4 + i * 0.82, 0); g.add(b);
          const rib = part(new THREE.BoxGeometry(0.97, 0.06, 1.92), 0xffffff); rib.position.set(0, 0.62 + i * 0.82, 0); rib.scale.set(1, 1, 1); rib.children[0].material.opacity = 0.3; rib.children[0].material.transparent = true; g.add(rib); }
      }
      put(g, c, r, h * 6.28);
    });
    // 灯台（磯）: 建物から一番遠い岩場の水ぎわ
    if (atm.lighthouse) {
      let best = null, bd = -1; const hc = rects[0] ? rects[0].c : W / 2, hr = rects[0] ? rects[0].r : H / 2;
      for (let r = 2; r < H - 2; r += 2) for (let c = 2; c < W - 2; c += 2) if ('#q'.includes(G[r][c]) && nearW(c, r) && far(c, r, 5)) { const d = Math.hypot(c - hc, r - hr); if (d > bd && d < 70) { bd = d; best = [c, r]; } }
      if (best) { const g = model('lighthouse');
        const beam = new THREE.Mesh(new THREE.ConeGeometry(1.2, 9, 16, 1, true), new THREE.MeshBasicMaterial({ color: 0xfff3b0, transparent: true, opacity: 0.18, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
        beam.geometry.translate(0, -4.5, 0); beam.rotation.z = Math.PI / 2; const bp = new THREE.Group(); bp.position.y = 5.5; bp.add(beam); g.add(bp); g.userData.beam = bp;
        put(g, best[0], best[1]); group.userData.lighthouse = g; }
    }
    // インスタンスで散らす小物
    const dm = new THREE.Object3D(), inst = (geo, color, list, f) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, toon(color), list.length); list.forEach((p, i) => { dm.position.set(0, 0, 0); dm.rotation.set(0, 0, 0); dm.scale.setScalar(1); f(dm, p, i); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); }); group.add(im); };
    const reeds = [], ferns = [], shells = [], pars = [];
    for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) {
      const ch = G[r][c], h = hash(c, r, 91);
      if (atm.reeds && ch === '.' && nearW(c, r) && h < 0.35) reeds.push([c, r]);
      if (atm.ferns && ch === '.' && h > 0.9 && far(c, r, 2)) ferns.push([c, r]);
      if (atm.shells && ch === 'a' && h < 0.03) shells.push([c, r]);
      if (atm.parasols && ch === 'a' && h > 1 - atm.parasols && !nearW(c, r) && far(c, r, 4)) pars.push([c, r]);
    }
    if (reeds.length) { const g = new THREE.ConeGeometry(0.03, 0.9, 4); g.translate(0, 0.45, 0);
      inst(g, 0x7a9a4a, reeds.flatMap(p => [0, 1, 2, 3].map(j => [p[0], p[1], j])), (d, [c, r, j]) => { d.position.set(c + hash(c, r, 92 + j), 0, r + hash(c, r, 96 + j)); d.rotation.set((hash(c, r, j) - 0.5) * 0.4, 0, (hash(r, c, j) - 0.5) * 0.4); d.scale.set(1, 0.7 + hash(c, j, r) * 0.7, 1); });
      const cat = new THREE.CapsuleGeometry(0.035, 0.12, 2, 5); inst(cat, 0x6a4a2a, reeds, (d, [c, r]) => { d.position.set(c + hash(c, r, 92), 0.82, r + hash(c, r, 96)); }); }
    if (ferns.length) { const g = new THREE.PlaneGeometry(0.35, 1.1); g.translate(0, 0.55, 0); g.rotateX(-0.9);
      inst(g, 0x2f8a3a, ferns.flatMap(p => [0, 1, 2, 3, 4].map(j => [p[0], p[1], j])), (d, [c, r, j]) => { d.position.set(c + 0.5, 0, r + 0.5); d.rotation.set(0, j * 1.26 + hash(c, r, 3), 0); d.scale.setScalar(0.8 + hash(c, r, j) * 0.6); }); }
    if (shells.length) inst(new THREE.SphereGeometry(0.06, 6, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0xffd8c8, shells, (d, [c, r]) => { d.position.set(c + hash(c, r, 1), 0.01, r + hash(c, r, 2)); d.scale.set(1, 0.5, 1.3); });
    pars.forEach(([c, r], i) => { const g = new THREE.Group(), cols = [0xcb5949, 0x3f8ec2, 0xdfb64a, 0x4aa37f];
      const pole = part(new THREE.CylinderGeometry(0.03, 0.03, 1.9, 6), 0xffffff); pole.position.y = 0.95; pole.rotation.z = 0.12; g.add(pole);
      const top = part(new THREE.ConeGeometry(1.0, 0.4, 8, 1, true), cols[i % cols.length], { mat: { side: THREE.DoubleSide } }); top.position.set(0.12, 1.85, 0); g.add(top);
      const towel = part(new THREE.BoxGeometry(0.6, 0.02, 1.2), cols[(i + 1) % cols.length]); towel.position.set(0.7, 0.02, 0.2); g.add(towel);
      put(g, c, r, hash(c, r, 5) * 6.28); });
    // 港: 岸壁にビット（係船柱）と街灯、つないだ遊漁船
    if (atm.harborProps) { let n = 0; const moored = [];
      for (let r = 2; r < H - 2; r++) for (let c = 2; c < W - 2; c++) { const ch = G[r][c]; if (!'cd'.includes(ch) || !nearW(c, r) || !far(c, r, 2)) continue; const h = hash(c, r, 111);
        if (h < 0.12 && n < 60) { n++; const g = new THREE.Group(); const b = part(new THREE.CylinderGeometry(0.12, 0.14, 0.35, 8), 0x3a3a52); b.position.y = 0.18; g.add(b); const t = part(new THREE.SphereGeometry(0.15, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), 0x3a3a52); t.position.y = 0.35; g.add(t); put(g, c, r); }
        else if (h > 0.96) { const g = new THREE.Group(); const p = part(new THREE.CylinderGeometry(0.05, 0.07, 2.6, 6), 0x2b3a4a); p.position.y = 1.3; g.add(p); const arm = part(new THREE.BoxGeometry(0.5, 0.05, 0.05), 0x2b3a4a); arm.position.set(0.22, 2.55, 0); g.add(arm);
          const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff0b0 })); bulb.position.set(0.45, 2.48, 0); g.add(bulb); (group.userData.lamps = group.userData.lamps || []).push(bulb.material); put(g, c, r); }
        if (moored.length < 4 && h > 0.5) {   // 全長約8m・幅2.4m。船が入る広さの水面がある岸だけ
          const dir = [[1, 0], [-1, 0], [0, 1], [0, -1]].find(([dx, dy]) => [1, 2, 3].every(out => [-4, -2, 0, 2, 4].every(a => isW(area.tileAt(c + dx * out + dy * a, r + dy * out + dx * a)))));
          if (!dir || moored.some(([mc, mr]) => Math.hypot(mc - c, mr - r) < 14)) continue; moored.push([c, r]);
          const g = new THREE.Group(), boat = model('boat_yugyo'); boat.position.y = WATER_Y + 0.15; g.add(boat);
          g.position.set(c + 0.5 + dir[0] * 2.1, 0, r + 0.5 + dir[1] * 2.1); g.rotation.y = Math.atan2(dir[1], -dir[0]); g.userData.bob = hash(c, r, 1) * 6; group.add(g); (group.userData.boats = group.userData.boats || []).push(g); } }
    }
  }
  // ===== 生きもの・天気の粒（ホタル・雪・カモメ）=====
  const life = { fireflies: null, snow: null, gulls: [] };
  function dotTex(core, glow) { return canvasTex(64, 64, (x) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, core); g.addColorStop(0.25, glow); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); }); }
  function buildLife() {
    const mkPts = (n, tex, size, color) => { const g = new THREE.BufferGeometry(), p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (Math.random() - 0.5) * 30; p[i * 3 + 1] = Math.random() * 8; p[i * 3 + 2] = (Math.random() - 0.5) * 30; }
      g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.PointsMaterial({ map: tex, size, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true })); m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
    life.fireflies = mkPts(70, dotTex('rgba(255,255,220,1)', 'rgba(200,255,120,0.6)'), 0.35, 0xd8ff80); life.fireflies.userData.ph = Array.from({ length: 70 }, () => Math.random() * 6.28);
    life.snow = mkPts(500, dotTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.5)'), 0.18, 0xffffff); life.snow.material.blending = THREE.NormalBlending;
    const gt = canvasTex(64, 32, (x) => { x.strokeStyle = '#3a3a48'; x.lineWidth = 4; x.lineCap = 'round'; x.beginPath(); x.moveTo(4, 12); x.quadraticCurveTo(18, 2, 32, 16); x.quadraticCurveTo(46, 2, 60, 12); x.stroke(); });
    for (let i = 0; i < 5; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, depthWrite: false })); s.userData = { a: i * 1.3, r: 6 + i * 2.2, y: 6 + (i % 3) * 1.5, sp: 0.25 + (i % 3) * 0.08 }; s.visible = false; scene.add(s); life.gulls.push(s); }
  }
  function updateLife(atm, cx, cz, t, dt, clock, weather, indoor) {
    if (!life.fireflies) buildLife();
    const kind = indoor ? '' : atm.fx || '', night = clock < 5.5 || clock >= 18.5, dusk = clock >= 17.5 || clock < 6;
    const ff = life.fireflies; ff.visible = kind === 'fireflies' && (dusk || (atm.fireflyDay && weather !== 'sunny')) && weather !== 'rainy';
    if (ff.visible) { const p = ff.geometry.attributes.position, ph = ff.userData.ph; ff.position.set(cx, 0, cz);
      for (let i = 0; i < p.count; i++) { p.setXYZ(i, p.getX(i) + Math.sin(t * 0.7 + ph[i]) * dt * 0.6, 0.4 + 1.2 * (0.5 + 0.5 * Math.sin(t * 0.5 + ph[i] * 2)), p.getZ(i) + Math.cos(t * 0.6 + ph[i]) * dt * 0.6); }
      p.needsUpdate = true; ff.material.opacity = (night ? 1 : 0.6) * (0.55 + 0.45 * Math.sin(t * 3)); }
    const sn = life.snow; sn.visible = kind === 'snow' && weather !== 'sunny' || kind === 'snow' && weather === 'sunny' && night;
    if (sn.visible) { const p = sn.geometry.attributes.position, sp = weather === 'rainy' ? 2.2 : 0.8; sn.position.set(cx, 0, cz);
      for (let i = 0; i < p.count; i++) { let y = p.getY(i) - sp * dt; if (y < 0) y += 8; p.setXYZ(i, p.getX(i) + Math.sin(t + i) * dt * 0.3, y, p.getZ(i)); } p.needsUpdate = true; }
    life.gulls.forEach((g, i) => { g.visible = kind === 'gulls' && !night && weather !== 'rainy'; if (!g.visible) return; const u = g.userData, a = u.a + t * u.sp;
      g.position.set(cx + Math.cos(a) * u.r, u.y + Math.sin(t * 0.8 + i) * 0.5, cz + Math.sin(a) * u.r); const flap = 0.7 + 0.3 * Math.abs(Math.sin(t * 6 + i)); g.scale.set(0.9, 0.45 * flap, 1); });
  }
  // ===== 時合いの鳥の群れと水しぶき（state.jiai の場所。#19）=====
  // birds: 数 / y: 飛ぶ高さ / span: はねの先まで（m） / dive: 突っこむ間かくと時間（秒） / leap: 小魚がはねる場所の数 / far: 集まる前の遠さ
  const FLOCK = { birds: 9, y: [2.4, 4.6], span: 0.68, dive: [4.5, 1.5], leap: 7, drops: 9, far: 5, inT: 2, outT: 3 };
  const flock = { k: 0, area: null, x: 0, z: 0, birds: null };
  function buildFlock() {
    const mat = toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide }), col = new THREE.Color();
    const geoOf = (pos, colors, index) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(colors.flatMap(c => col.set(c).toArray()), 3)); g.setIndex(index); g.computeVertexNormals(); return g; };
    // 体: くちばし（+z）から尾へ、輪切りを並べる [z, 横, 縦, 高さ, 色]
    const rings = [[0.36, 0.004, 0.004, 0.02, 0xf0a030], [0.27, 0.022, 0.022, 0.03, 0xf0a030], [0.265, 0.04, 0.04, 0.035, 0xffffff], [0.2, 0.06, 0.06, 0.04, 0xffffff], [0.12, 0.06, 0.06, 0.02, 0xffffff], [0, 0.085, 0.085, 0, 0xffffff], [-0.14, 0.065, 0.06, 0, 0xf2f4f8], [-0.24, 0.05, 0.02, 0.01, 0xf2f4f8], [-0.38, 0.1, 0.006, 0.01, 0xffffff]], SEG = 8;
    const bp = [], bc = [], bi = [];
    rings.forEach(([z, w, h, y, c], r) => { for (let s = 0; s < SEG; s++) { const a = s / SEG * Math.PI * 2; bp.push(Math.cos(a) * w, y + Math.sin(a) * h, z); bc.push(c); if (r) { const n = (s + 1) % SEG, p = (r - 1) * SEG, q = r * SEG; bi.push(p + s, p + n, q + s, p + n, q + n, q + s); } } });
    // はね: 付け根→ひじ→先（先は黒い）。左右は別の形にして、面の向きをそろえる
    const wing = s => { const L = FLOCK.span, p = [[0.04, 0.02, 0.1], [0.04, 0.02, -0.1], [L * 0.45, 0.07, 0.15], [L * 0.45, 0.07, -0.07], [L * 0.8, 0.05, 0.06], [L * 0.8, 0.05, -0.07], [L, 0.03, -0.09]];
      const f = [0, 2, 1, 1, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5]; return geoOf(p.flatMap(v => [v[0] * s, v[1], v[2]]), [0xdfe5ee, 0xffffff, 0xb9c3d2, 0xdfe5ee, 0x3a3f4c, 0x3a3f4c, 0x22252e], s > 0 ? f : f.slice().reverse()); };
    const inst = (g, m, n) => { const im = new THREE.InstancedMesh(g, m, n); im.frustumCulled = false; im.visible = false; scene.add(im); return im; };
    flock.birds = [geoOf(bp, bc, bi), wing(1), wing(-1)].map(g => inst(g, mat, FLOCK.birds));
    const n = FLOCK.birds + FLOCK.leap; flock.rings = inst(new THREE.RingGeometry(0.6, 1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false, toneMapped: false }), n);
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * FLOCK.drops * 3), 3));
    flock.drops = new THREE.Points(dg, new THREE.PointsMaterial({ map: dotTex('rgba(255,255,255,1)', 'rgba(255,255,255,0.8)'), color: 0xffffff, size: 0.32, transparent: true, depthWrite: false, toneMapped: false })); flock.drops.frustumCulled = false; flock.rings.renderOrder = flock.drops.renderOrder = 3;   // 水面（半透明）より後に描く。前に描くと水に塗りつぶされる
    flock.drops.visible = false; scene.add(flock.drops);
  }
  const flockM = new THREE.Matrix4(), flockW = new THREE.Matrix4(), flockE = new THREE.Euler(0, 0, 0, 'YXZ'), flockQ = new THREE.Quaternion(), flockP = new V3(), flockS = new V3(1, 1, 1);
  // 鳥 i の時刻 t の位置。すべて t だけで決まる（前のフレームを覚えない）
  function birdAt(i, t, out) {
    const R = root.GameCore.JIAI.radius, away = 1 - flock.k, far = 1 + away * away * FLOCK.far, dir = i % 3 ? 1 : -1, a = i * 2.4 + dir * t * (0.75 + (i % 4) * 0.12), r = R * (0.3 + 0.55 * hash(i, 1, 7)) * far;
    const u = (t + i * 1.7) % (FLOCK.dive[0] + i * 0.6), d = u < FLOCK.dive[1] ? Math.sin(u / FLOCK.dive[1] * Math.PI) ** 2 : 0, y = FLOCK.y[0] + (FLOCK.y[1] - FLOCK.y[0]) * hash(i, 2, 7) + Math.sin(t * 1.1 + i) * 0.25;
    out.set(flock.x + Math.cos(a) * r, y + away * 7, flock.z + Math.sin(a) * r); out.y += (WATER_Y + 0.12 - out.y) * d * (away < 0.3 ? 1 : 0); return u;
  }
  function updateFlock(j, area, t, dt, hide) {
    if (!flock.birds) { if (!j) return; buildFlock(); }
    const on = !!j && j.area === area.id && !hide;
    if (flock.area !== area || hide) { flock.area = area; flock.k = 0; }
    if (on) { flock.x = j.x * U; flock.z = j.y * U; }
    flock.k = Math.min(1, Math.max(0, flock.k + (on ? dt / FLOCK.inT : -dt / FLOCK.outT)));
    const show = flock.k > 0; [...flock.birds, flock.rings, flock.drops].forEach(o => { o.visible = show; }); if (!show) return;
    const next = new V3(), dp = flock.drops.geometry.attributes.position, wet = (x, z) => area.isWaterPx(x * T, z * T);
    // しぶき n: (x, z) で age 秒前に上がった
    const splash = (n, x, z, age, size) => { const ok = age >= 0 && age < 0.8 && wet(x, z), k = age / 0.8;
      flockS.setScalar(ok ? size * (0.25 + k * 0.9) * Math.min(1, (1 - k) * 3) : 0); flockM.compose(flockP.set(x, WATER_Y + 0.05, z), flockQ.identity(), flockS); flock.rings.setMatrixAt(n, flockM);
      for (let q = 0; q < FLOCK.drops; q++) { const a = q * 2.4 + n, v = size * (0.5 + 0.6 * hash(n, q, 3)); dp.setXYZ(n * FLOCK.drops + q, x + Math.cos(a) * v * age, ok ? Math.max(WATER_Y, WATER_Y + (2.8 + 1.8 * hash(q, n, 5)) * size * age - 4.9 * age * age) : -50, z + Math.sin(a) * v * age); } };
    for (let i = 0; i < FLOCK.birds; i++) {
      const u = birdAt(i, t, flockP), diving = u < FLOCK.dive[1]; birdAt(i, t + 0.05, next); next.sub(flockP);
      const yaw = Math.atan2(next.x, next.z), pitch = -Math.atan2(next.y, Math.hypot(next.x, next.z)) * 0.8, flap = diving && u < FLOCK.dive[1] / 2 ? 0.75 : Math.sin(t * (8 + i % 3) + i * 2) * 0.55 + 0.12;   // 突っこむときははねをすぼめて上げる
      flockM.compose(flockP, flockQ.setFromEuler(flockE.set(pitch, yaw, (i % 3 ? 1 : -1) * 0.25)), flockS.setScalar(1)); flock.birds[0].setMatrixAt(i, flockM);
      flock.birds[1].setMatrixAt(i, flockW.makeRotationZ(flap).premultiply(flockM)); flock.birds[2].setMatrixAt(i, flockW.makeRotationZ(-flap).premultiply(flockM));
      const age = u - FLOCK.dive[1] / 2; birdAt(i, t - age, next); splash(i, next.x, next.z, flock.k > 0.7 ? age : -1, 1);
    }
    for (let i = 0; i < FLOCK.leap; i++) { const P = 1.1 + i * 0.17, n = Math.floor(t / P), a = hash(n, i, 11) * 6.28, r = root.GameCore.JIAI.radius * 0.8 * Math.sqrt(hash(n, i, 12));   // 小魚がはねる
      splash(FLOCK.birds + i, flock.x + Math.cos(a) * r, flock.z + Math.sin(a) * r, on ? t - n * P : -1, 0.8); }
    [...flock.birds, flock.rings].forEach(o => { o.instanceMatrix.needsUpdate = true; }); dp.needsUpdate = true;
  }
  function buildTerrain(area) {
    if (area.interior) return buildInterior(area);
    const W = area.W, H = area.H, G = area.grid, group = new THREE.Group();
    const lp = [], lc = [], wp = [], wc = [], col = new THREE.Color(), atm = ATMOS[area.id] || { theme: {} }, WHITE = new THREE.Color(0xf4f8ff), swaps = [];
    const isW = ch => Wd.WATER.includes(ch);
    // なめらかな色むら（頂点ごとにノイズで明るさを変える。タイルの市松模様にならない）
    const vn = (x, z, s) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
      const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c2 = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s); return a + (b - a) * u + (c2 - a) * w + (a - b - c2 + d) * u * w; };
    const shade = (x, z) => 1 + (vn(x / 9, z / 9, 41) - 0.5) * 0.22 + (vn(x / 3, z / 3, 42) - 0.5) * 0.08;
    const hue = (x, z) => vn(x / 14, z / 14, 43) - 0.5;   // 草の色を少し黄緑〜青緑へゆらす
    const quad = (P, C, x, y, z, color, grassy) => { // 1タイルの水平な四角
      const v = [x, y, z, x, y, z + 1, x + 1, y, z + 1, x, y, z, x + 1, y, z + 1, x + 1, y, z];
      for (let i = 0; i < 18; i += 3) { col.set(color); const k = shade(v[i], v[i + 2]);
        if (grassy) { const h = hue(v[i], v[i + 2]); col.r *= 1 + h * 0.35; col.b *= 1 - h * 0.3;
          if (atm.snow) { const sn = vn(v[i] / 4, v[i + 2] / 4, 77); if (sn > 0.55) col.lerp(WHITE, Math.min(1, (sn - 0.55) * 4) * 0.9); } }   // まだらの雪
        P.push(v[i], v[i + 1], v[i + 2]); C.push(Math.min(1, col.r * k), Math.min(1, col.g * k), Math.min(1, col.b * k)); }
    };
    const wall = (P, C, x0, z0, x1, z1, y0, y1, color) => { // 縦の壁（岸の段差）
      col.set(color); col.multiplyScalar(0.72);
      const v = [x0, y0, z0, x1, y0, z1, x1, y1, z1, x0, y0, z0, x1, y1, z1, x0, y1, z0];
      for (let i = 0; i < 18; i += 3) { P.push(v[i], v[i + 1], v[i + 2]); C.push(col.r, col.g, col.b); }
    };
    const trees = [];
    const tint = (hex, c, r) => { col.set(hex); const k = 1 + (hash(c, r, 5) - 0.5) * 0.07; col.multiplyScalar(k); return '#' + col.getHexString(); };
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const ch = G[r][c];
      if (isW(ch)) { quad(wp, wc, c, WATER_Y, r, th(area, ch)); continue; }
      let base = 'adqc'.includes(ch) ? th(area, ch) : th(area, 'grass')[0];
      const y = ch === 'd' ? 0.06 : ch === 'q' ? 0.04 + hash(c, r, 9) * 0.1 : 0;
      quad(lp, lc, c, y, r, ch === 'q' ? tint(base, c, r) : base, !'adqc'.includes(ch));
      if (ch === '#') { if (atm.treeProp && hash(c, r, 61) < atm.treeProp.rate) { if (atm.treeProp.kind) swaps.push([c, r]); } else trees.push([c, r]); }   // kind が null なら、その木は何も置かずに空き地にする
      if (ch === 'd' || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isW(area.tileAt(c + dx, r + dy)))) {
        if (ch === 'd') { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => area.tileAt(c + dx, r + dy)).find(isW); quad(wp, wc, c, WATER_Y, r, th(area, nb || 'w')); }
        [[1, 0, c + 1, r, c + 1, r + 1], [-1, 0, c, r + 1, c, r], [0, 1, c + 1, r + 1, c, r + 1], [0, -1, c, r, c + 1, r]].forEach(([dx, dy, x0, z0, x1, z1]) => {
          if (isW(area.tileAt(c + dx, r + dy))) wall(lp, lc, x0, z0, x1, z1, y, WATER_Y, base);
        });
      }
    }
    const mk = (P, C, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat); };
    { const land = mk(lp, lc, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide })); land.receiveShadow = true; group.add(land); group.userData.land = land; }
    const water = mk(wp, wc, waterMaterial()); addShore(area, water.geometry); water.material.uniforms = Object.assign(water.material.uniforms, waterU, { murk: { value: atm.murk || 0 } }); water.renderOrder = 1; group.add(water);
    // 水面の波模様（白い筋がゆっくり流れてきらきら見える）。UVはワールド座標
    { const g = water.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.25; uv[i * 2 + 1] = p.getZ(i) * 0.25; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mkWave = (scale, speed, op) => { const tx = waveTexture().clone(); tx.needsUpdate = true; tx.repeat.set(scale, scale); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.y = 0.012; o.userData.speed = speed; group.add(o); return o; };
      const wk = 1 - (atm.murk || 0) * 0.8; water.userData.waves = [mkWave(1, [0.02, 0.011], 0.22 * wk), mkWave(1.7, [-0.015, 0.02], 0.14 * wk)]; }
    // 草地の花と草むら（地面のさみしさを減らす）
    { const fl = [], tf = [], cols = atm.flowers || [0xff9ac0, 0xffe066, 0xffffff, 0xc9a7ff, 0xff8a65], fRate = atm.flowerRate != null ? atm.flowerRate : 0.05;
      const pk = area.parking, onLot = (c, r) => pk && c >= pk.c - 1 && c <= pk.c + pk.w && r >= pk.r - 1 && r <= pk.r + pk.h;   // 駐輪場の上には花・草を生やさない
      for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) { if (G[r][c] !== '.' || onLot(c, r)) continue; const h = hash(c, r, 21); if (h < fRate) fl.push([c + 0.2 + hash(c, r, 22) * 0.6, r + 0.2 + hash(c, r, 23) * 0.6, cols[Math.floor(hash(c, r, 24) * cols.length)]]); else if (h < fRate + 0.11) tf.push([c + hash(c, r, 25), r + hash(c, r, 26), hash(c, r, 27)]); }
      const dm = new THREE.Object3D();
      if (fl.length) { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), toon(0xffffff), fl.length); fl.forEach(([x, z, col], i) => { dm.position.set(x, 0.09, z); dm.scale.setScalar(0.8 + hash(i, 1, 28) * 0.7); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, new THREE.Color(col)); }); group.add(im); }
      if (tf.length) { const g2 = new THREE.ConeGeometry(0.045, 0.2, 4); g2.translate(0, 0.1, 0); const im = new THREE.InstancedMesh(g2, toon(0xffffff), tf.length * 3); let k = 0;
        tf.forEach(([x, z, h]) => { for (let j = 0; j < 3; j++) { dm.position.set(x + (j - 1) * 0.07, 0, z + (j === 1 ? 0.05 : -0.03)); dm.rotation.set((j - 1) * 0.25, j, (1 - j) * 0.2); dm.scale.setScalar(0.8 + h * 0.8); dm.updateMatrix(); im.setMatrixAt(k, dm.matrix); im.setColorAt(k, new THREE.Color().setHSL((atm.tuftHue || 0.27) + h * 0.06, atm.snow ? 0.3 : 0.55, 0.42 + h * 0.1)); k++; } }); dm.rotation.set(0, 0, 0); group.add(im); } }

    // 木: エリアごとの2種類（tools/blender_trees.py）をインスタンス描画。画面の外は描かないように 32 タイル四方で分ける
    const chunks = new Map(), dm = new THREE.Object3D();
    trees.forEach(([c, r]) => { const key = (hash(c, r, 8) < 0.5 ? 'a' : 'b') + ',' + (c >> 5) + ',' + (r >> 5); if (!chunks.has(key)) chunks.set(key, []); chunks.get(key).push([c, r]); });
    group.userData.trees = [];
    chunks.forEach((list, key) => { const tree = treeModel('tree_' + area.id + '_' + key[0]), geo = tree.geo.clone(), im = new THREE.InstancedMesh(geo, tree.plain, list.length);
      list.forEach(([c, r], i) => { dm.position.set(c + 0.5 + (hash(c, r, 6) - 0.5) * 0.3, 0, r + 0.5 + (hash(c, r, 7) - 0.5) * 0.3); dm.rotation.set(0, hash(c, r, 4) * 6.28, 0); dm.scale.setScalar(0.85 + hash(c, r, 3) * 0.3); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); });
      // 画面外の判定に使う球を、並べた木ぜんぶを包む大きさにする
      const center = new V3((list[0][0] >> 5) * 32 + 16, 11, (list[0][1] >> 5) * 32 + 16);
      geo.boundingSphere = new THREE.Sphere(center, 34);
      im.castShadow = true; group.userData.trees.push({ im, center, tree }); group.add(im); });

    if (swaps.length || atm.lighthouse || atm.reeds || atm.ferns || atm.shells || atm.parasols || atm.harborProps) buildProps(group, area, atm, swaps);
    // ホテル・掲示板（町）
    let board = null;
    if (area.hotel) placeBuilding(group, area.hotel, 'hotel_' + area.id);
    if (area.shop) placeBuilding(group, area.shop, 'tackle_shop');
    if (area.parking) buildParking(group, area.parking);
    if (area.vending) buildVending(group, area.vending);
    if (area.kayakSale) { const s = area.kayakSale.seller, n = npc(0x3aa0a0, 0x5a3a28); n.position.set(s.x / T, 0.06, s.y / T); n.rotation.y = Math.PI; group.add(n); }   // 仮の売主（見た目担当が作り直す）
    // 自家用の船（港の売り物）。防波堤に横づけ（boat.yaw は海へ向く横腹の向き）。看板は買うまで
    let saleSign = null;
    if (area.boatSale) { const s = area.boatSale.boat, g = new THREE.Group(), boat = model('boat_private'); saleSign = model('boat_private_sign'); [boat, saleSign].forEach(m => { m.position.y = WATER_Y + 0.15; g.add(m); });
      g.position.set(s.x / T + 0.35, 0, s.y / T); g.rotation.y = s.yaw - Math.PI / 2; g.userData.bob = 0; group.add(g); (group.userData.boats = group.userData.boats || []).push(g); }
    if (area.bulletin) {
      const b = area.bulletin, g = new THREE.Group(); g.position.set(b.c + 0.5, 0, b.r + 0.5); g.scale.setScalar(1.5);
      [-0.38, 0.38].forEach(x => { const p = part(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), 0x8a5a2b); p.position.set(x, 0.65, 0); g.add(p); });
      const mkTex = ad => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
        x.fillStyle = '#c98a4b'; x.fillRect(0, 0, 256, 160); x.fillStyle = ad ? '#fff176' : '#f6efe0'; x.fillRect(14, 16, 100, 128); x.fillStyle = '#fff'; x.fillRect(132, 16, 110, 128);
        x.fillStyle = '#7a5a2b'; x.font = 'bold 20px ' + GameFont.family; x.fillText(ad ? '大会!' : '', 22, 70); return new THREE.CanvasTexture(c); };
      const texNo = mkTex(false), texAd = mkTex(true), face = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.08), new THREE.MeshBasicMaterial({ map: texNo })); face.position.set(0, 1.1, 0); g.add(face);
      const ec = document.createElement('canvas'); ec.width = ec.height = 64; const ex = ec.getContext('2d'); ex.fillStyle = '#ff3b3b'; ex.font = 'bold 60px ' + GameFont.family; ex.textAlign = 'center'; ex.fillText('!', 32, 54);
      const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(ec) })); mark.scale.set(0.7, 0.7, 1); mark.position.set(0, 2.0, 0); g.add(mark);
      group.add(g); board = { face, texNo, texAd, mark, baseY: 2.0 };
    }
    // ワープポイント（光る水晶）
    const wps = area.waypoints.map(w => {
      const g = new THREE.Group(); g.position.set(w.c + 0.5, 0, w.r + 0.5);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshStandardMaterial({ color: 0x31e0ff, emissive: 0x1a90b0, roughness: 0.4 })); crystal.scale.y = 1.5; crystal.position.y = 1.1; g.add(crystal);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0x31e0ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
      group.add(g); return { id: w.id, crystal, ring, on: true };
    });
    return { group, board, wps, water, saleSign };
  }

  // ===== プレイヤー（原神のようなアニメ調の3Dキャラ。約5.5頭身）と竿・リール =====
  // outfit: { hat, top, bottom, shoes }（GameData.CLOTHES の id）。服を着がえるとモデルを作り直す
  const P = { root: null, key: '' };
  function faceTexture(eye) {
    return canvasTex(256, 128, (x, w, h) => {
      x.clearRect(0, 0, w, h);
      const drawEye = cx => {
        const cy = 60, k = 1.45;
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(cx, cy, 16 * k, 21 * k, 0, 0, Math.PI * 2); x.fill();
        const g = x.createLinearGradient(0, cy - 20 * k, 0, cy + 20 * k); g.addColorStop(0, '#141a33'); g.addColorStop(0.5, eye); g.addColorStop(1, '#d8f6ff');
        x.fillStyle = g; x.beginPath(); x.ellipse(cx, cy + 3, 13 * k, 18 * k, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#0e1222'; x.beginPath(); x.ellipse(cx, cy + 2, 6 * k, 9 * k, 0, 0, Math.PI * 2); x.fill();
        x.fillStyle = '#ffffff'; x.beginPath(); x.ellipse(cx - 6 * k, cy - 8 * k, 5 * k, 6 * k, -0.3, 0, Math.PI * 2); x.fill(); x.beginPath(); x.arc(cx + 6 * k, cy + 9 * k, 2.8 * k, 0, Math.PI * 2); x.fill();
        x.strokeStyle = '#1e1414'; x.lineCap = 'round'; x.lineWidth = 8; x.beginPath(); x.ellipse(cx, cy + 3, 17 * k, 21 * k, 0, Math.PI * 1.06, Math.PI * 1.94); x.stroke();   // まつげ（上の太い線）
        x.lineWidth = 4; x.beginPath(); x.moveTo(cx + 15 * k, cy - 12 * k); x.lineTo(cx + 22 * k, cy - 17 * k); x.stroke();
        x.lineWidth = 2.5; x.strokeStyle = 'rgba(60,30,30,0.6)'; x.beginPath(); x.ellipse(cx, cy + 3, 15 * k, 20 * k, 0, Math.PI * 0.25, Math.PI * 0.75); x.stroke();
      };
      drawEye(78); drawEye(178);
      x.fillStyle = 'rgba(255,120,130,0.4)'; [52, 204].forEach(cx => { x.beginPath(); x.ellipse(cx, 104, 16, 8, 0, 0, Math.PI * 2); x.fill(); });
      x.strokeStyle = '#a0484a'; x.lineWidth = 3.5; x.lineCap = 'round'; x.beginPath(); x.moveTo(118, 114); x.quadraticCurveTo(128, 121, 138, 114); x.stroke();
    });
  }
  function buildPlayer(outfit, st) {
    const rodD = (st && root.GameData.RODS.find(r => r.id === st.rod)) || { color: 0x3a3a52, rarity: 'common' }, reelD = (st && (root.GameData.REELS || []).find(r => r.id === st.reel)) || { color: 0xd8dde6 };
    const D = root.GameData, C = (slot, def) => (D.CLOTHES || []).find(c => c.id === (outfit && outfit[slot])) || (D.CLOTHES || []).find(c => c.id === def) || {};
    const hat = C('hat', 'cap'), top = C('top', 'vest'), bot = C('bottom', 'jeans'), shoes = C('shoes', 'boots');
    const skin = 0xffe3cc, hairC = 0x5a3a28, HIP = 0.8;
    const root3 = new THREE.Group(), body = new THREE.Group(); body.position.y = HIP; root3.add(body);
    // --- 脚（太もも＋すね＋くつ）---
    const longBottom = bot.style !== 'shorts';
    const mkLeg = x => {
      const l = new THREE.Group(); l.position.set(x, -0.02, 0); body.add(l);
      const th = part(new THREE.CapsuleGeometry(0.075, 0.24, 4, 10), bot.color); th.position.y = -0.18; l.add(th);
      const knee = new THREE.Group(); knee.position.y = -0.38; l.add(knee);
      const sh = part(new THREE.CapsuleGeometry(0.06, 0.24, 4, 10), longBottom ? bot.color : skin); sh.position.y = -0.17; knee.add(sh);
      if (bot.style === 'cargo') { const pk = part(new THREE.BoxGeometry(0.06, 0.1, 0.1), bot.color2); pk.position.set(x > 0 ? 0.07 : -0.07, -0.2, 0); l.add(pk); }
      const boot = shoes.style === 'sandals' ? part(new THREE.BoxGeometry(0.11, 0.03, 0.22), shoes.color) : part(new THREE.CapsuleGeometry(0.065, shoes.style === 'boots' ? 0.12 : 0.04, 4, 8), shoes.color);
      if (shoes.style === 'sandals') { boot.position.set(0, -0.38, 0.03); const st = part(new THREE.BoxGeometry(0.1, 0.03, 0.03), shoes.color2); st.position.set(0, -0.34, 0.06); knee.add(st); }
      else if (shoes.style === 'boots') boot.position.set(0, -0.33, 0.01); else { boot.rotation.x = Math.PI / 2; boot.scale.set(1, 1.3, 0.8); boot.position.set(0, -0.37, 0.04); const sole = part(new THREE.BoxGeometry(0.12, 0.03, 0.22), shoes.color2); sole.position.set(0, -0.41, 0.04); knee.add(sole); }
      knee.add(boot); l.userData.knee = knee; return l;
    };
    P.legL = mkLeg(-0.09); P.legR = mkLeg(0.09);
    const hips = part(new THREE.CylinderGeometry(0.15, 0.16, 0.16, 14), bot.color); hips.position.y = 0.02; body.add(hips);
    if (bot.style === 'waders') { const bib = part(new THREE.BoxGeometry(0.26, 0.3, 0.2), bot.color); bib.position.y = 0.24; body.add(bib); }
    // --- 胴（服）---
    const torso = part(new THREE.CylinderGeometry(0.15, 0.135, 0.38, 14), top.color, top.tex ? { mat: { map: clothTex(top) } } : {}); torso.position.y = 0.28; body.add(torso); P.torso = torso;
    const chest = part(new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), top.color, top.tex ? { mat: { map: clothTex(top) } } : {}); chest.position.y = 0.46; chest.scale.y = 0.6; body.add(chest);
    if (top.style === 'vest' || top.style === 'jacket') {   // 前の開いたベスト／ジャケット（ポケットつき）
      [-1, 1].forEach(s => { const v = part(new THREE.BoxGeometry(0.12, 0.36, 0.05), top.color2); v.position.set(s * 0.085, 0.29, 0.13); v.rotation.y = s * 0.25; body.add(v);
        const pk = part(new THREE.BoxGeometry(0.07, 0.06, 0.02), top.color2); pk.position.set(s * 0.09, 0.22, 0.16); body.add(pk); });
      const back = part(new THREE.BoxGeometry(0.3, 0.36, 0.05), top.color2); back.position.set(0, 0.29, -0.13); body.add(back);
    }
    if (top.style === 'hoodie') { const hood = part(new THREE.TorusGeometry(0.11, 0.05, 6, 12), top.color2); hood.rotation.x = Math.PI / 2.4; hood.position.set(0, 0.5, -0.06); body.add(hood);
      const pk = part(new THREE.BoxGeometry(0.18, 0.08, 0.03), top.color2); pk.position.set(0, 0.18, 0.14); body.add(pk); }
    const collar = part(new THREE.TorusGeometry(0.075, 0.025, 6, 14), top.collar || top.color2 || 0xffffff); collar.rotation.x = Math.PI / 2; collar.position.y = 0.5; body.add(collar);
    const belt = part(new THREE.CylinderGeometry(0.145, 0.145, 0.04, 14), 0x5a3b22); belt.position.y = 0.1; body.add(belt);
    const pack = part(new THREE.BoxGeometry(0.26, 0.24, 0.14), 0x4aa3df); pack.position.set(0, 0.3, -0.2); body.add(pack);   // クーラーボックス
    const strap = part(new THREE.BoxGeometry(0.03, 0.42, 0.02), 0x3a3a52); strap.position.set(0.06, 0.3, 0.15); strap.rotation.z = 0.45; body.add(strap);
    // --- 首・頭 ---
    const neck = part(new THREE.CylinderGeometry(0.045, 0.05, 0.08, 10), skin); neck.position.y = 0.55; body.add(neck);
    const head = new THREE.Group(); head.position.y = 0.74; head.scale.setScalar(1.2); body.add(head); P.head = head;
    const skinMat = { emissive: 0x5a3a28 }, face = part(new THREE.SphereGeometry(0.155, 20, 16), skin, { mat: skinMat }); face.scale.set(0.95, 1.05, 1); head.add(face);
    const chin = part(new THREE.SphereGeometry(0.1, 12, 10), skin, { mat: skinMat }); chin.position.set(0, -0.08, 0.04); chin.scale.set(1.05, 0.9, 1); head.add(chin);
    const decal = new THREE.Mesh(new THREE.SphereGeometry(0.1585, 24, 16, Math.PI / 2 - 0.66, 1.32, Math.PI * 0.4, Math.PI * 0.3), new THREE.MeshBasicMaterial({ map: faceTexture(top.eye || '#3fa7c9'), transparent: true }));
    decal.scale.set(0.95, 1.05, 1); head.add(decal);
    // 髪（ベース＋前髪の束＋横髪＋後ろ髪）
    const hb = part(new THREE.SphereGeometry(0.168, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58), hairC); hb.position.y = 0.012; hb.scale.set(1, 1.05, 1.04); head.add(hb);
    const back = part(new THREE.SphereGeometry(0.165, 16, 12), hairC); back.position.set(0, -0.02, -0.035); back.scale.set(1.02, 1.02, 0.95); head.add(back);
    const strand = (x, y, z, rx, rz, len, wid) => { const g = new THREE.ConeGeometry(wid, len, 5); g.translate(0, -len / 2, 0); const m = part(g, hairC); m.position.set(x, y, z); m.rotation.set(rx, 0, rz); m.scale.z = 0.55; head.add(m); };
    [[-0.1, 0.45, 0.075], [-0.05, 0.2, 0.09], [0.0, -0.05, 0.095], [0.055, -0.25, 0.085], [0.1, -0.45, 0.07]].forEach(([x, rz, len]) => strand(x, 0.1, 0.135, -0.75, rz, len, 0.042));   // 前髪（目にかからない長さ）
    [-1, 1].forEach(s => strand(s * 0.15, 0.06, 0.02, 0, s * 0.12, 0.19, 0.038));   // 横髪
    [[-0.08, 0.25], [0, 0], [0.08, -0.25]].forEach(([x, rz]) => strand(x, 0.02, -0.14, 0.5, rz, 0.15, 0.05));   // 後ろ髪
    // shortcut: 女性は長い後ろ髪を足しただけの仮モデル、持ち主が用意するアバターに差し替える
    if (st && st.gender === 'f') [[-0.1, 0.12], [0, 0], [0.1, -0.12]].forEach(([x, rz]) => strand(x, 0.0, -0.13, 0.5, rz, 0.3, 0.07));   // 背中のクーラーボックスに隠れない角度
    // 帽子
    if (hat.style === 'cap') { const c = part(new THREE.SphereGeometry(0.172, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat.color); c.position.y = 0.04; c.scale.y = 0.95; head.add(c);
      const br = part(new THREE.CylinderGeometry(0.12, 0.12, 0.02, 16, 1, false, -Math.PI / 2, Math.PI), hat.color); br.position.set(0, 0.05, 0.13); br.rotation.x = 0.12; head.add(br);
      const lg = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), new THREE.MeshBasicMaterial({ color: hat.color2 || 0xffffff })); lg.position.set(0, 0.13, 0.15); lg.rotation.x = -0.6; head.add(lg); }
    else if (hat.style === 'bucket') { const c = part(new THREE.CylinderGeometry(0.15, 0.175, 0.12, 16), hat.color); c.position.y = 0.13; head.add(c); const br = part(new THREE.CylinderGeometry(0.175, 0.25, 0.05, 18, 1, true), hat.color); br.position.y = 0.06; head.add(br); }
    else if (hat.style === 'straw') { const c = part(new THREE.CylinderGeometry(0.13, 0.16, 0.1, 16), hat.color); c.position.y = 0.14; head.add(c); const br = part(new THREE.CylinderGeometry(0.33, 0.33, 0.015, 22), hat.color); br.position.y = 0.09; head.add(br);
      const rib = part(new THREE.CylinderGeometry(0.162, 0.162, 0.035, 16), hat.color2); rib.position.y = 0.11; head.add(rib); }
    else if (hat.style === 'beanie') { const c = part(new THREE.SphereGeometry(0.178, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), hat.color); c.position.y = 0.03; c.scale.y = 1.15; head.add(c);
      const f = part(new THREE.CylinderGeometry(0.178, 0.178, 0.06, 16), hat.color2); f.position.y = 0.04; head.add(f); const pom = part(new THREE.SphereGeometry(0.05, 8, 6), hat.color2); pom.position.y = 0.24; head.add(pom); }
    // --- 腕（上腕＋前腕＋手）---
    const longSleeve = top.sleeve === 'long';
    const mkArm = x => { const a = new THREE.Group(); a.position.set(x, 0.44, 0); body.add(a);
      const up = part(new THREE.CapsuleGeometry(0.05, 0.18, 4, 8), top.color); up.position.y = -0.12; a.add(up);
      const fo = part(new THREE.CapsuleGeometry(0.044, 0.17, 4, 8), longSleeve ? top.color : skin); fo.position.y = -0.34; a.add(fo);
      const hand = part(new THREE.SphereGeometry(0.05, 10, 8), skin, { mat: { emissive: 0x5a3a28 } }); hand.position.y = -0.48; hand.scale.set(0.9, 1.1, 0.8); a.add(hand); return a; };
    P.armL = mkArm(-0.2); P.armR = mkArm(0.2);
    // --- 竿とリール（右手）---
    const rod = new THREE.Group(); rod.position.set(0.12, 0.18, 0.32); body.add(rod); P.rod = rod;   // 左手（+x 側。モデルは +z を向くので armR が左腕）で持つ
    const grip = part(new THREE.CylinderGeometry(0.025, 0.025, 0.36, 8), 0x2b2b3a); grip.rotation.x = Math.PI / 2; grip.position.z = 0.02; rod.add(grip);
    const cork = part(new THREE.CylinderGeometry(0.03, 0.03, 0.14, 8), 0xc9a06a); cork.rotation.x = Math.PI / 2; cork.position.z = -0.08; rod.add(cork);
    const reel = new THREE.Group(); reel.position.set(0, -0.065, 0.1); rod.add(reel);
    const rb = part(new THREE.CylinderGeometry(0.055, 0.055, 0.085, 16), reelD.color); rb.rotation.z = Math.PI / 2; reel.add(rb);
    const spool = part(new THREE.CylinderGeometry(0.045, 0.045, 0.05, 16), 0xe8727a); spool.rotation.x = Math.PI / 2; spool.position.z = 0.06; reel.add(spool);
    const spin = new THREE.Group(); spin.position.set(-0.07, 0, 0); reel.add(spin); P.spin = spin;   // ハンドルは右手側
    const arm = part(new THREE.BoxGeometry(0.018, 0.018, 0.13), 0x9aa4b0); arm.position.z = 0.065; spin.add(arm);
    const knob = part(new THREE.SphereGeometry(0.026, 8, 6), 0xff5a5a); knob.position.set(-0.02, 0, 0.13); spin.add(knob); P.knob = knob;
    const N = 7, len = 0.3; P.segs = []; let parent = rod, z = 0.2;
    for (let i = 0; i < N; i++) {
      const s = new THREE.Group(); s.position.z = z; parent.add(s);
      const r0 = lerp(0.02, 0.007, i / N) * SEE.rod, r1 = lerp(0.02, 0.007, (i + 1) / N) * SEE.rod, m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 6), toon(i % 2 ? new THREE.Color(rodD.color).multiplyScalar(0.8).getHex() : rodD.color, { emissive: new THREE.Color(rodD.color).multiplyScalar(rodD.rarity === 'legendary' || rodD.rarity === 'epic' ? 0.25 + SEE.rodGlow * 0.5 : SEE.rodGlow) })); m.rotation.x = Math.PI / 2; m.position.z = len / 2; s.add(m);
      if (i % 2 === 1) { const gd = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.004, 4, 8), toon(rodD.rarity === 'legendary' || rodD.rarity === 'epic' ? 0xffd23a : 0xd8dde6)); gd.position.set(0, -0.02, len / 2); s.add(gd); }
      P.segs.push(s); parent = s; z = len;
    }
    P.tip = new THREE.Object3D(); P.tip.position.z = len; parent.add(P.tip);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.3, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root3.add(shadow); P.shadow = shadow;
    root3.traverse(m => { if (m.isMesh) m.castShadow = true; }); P.body = body; P.root = root3; P.hip = HIP; return root3;
  }
  // 服の柄（アロハ・ボーダー）
  const _clothTex = {};
  function clothTex(top) {
    if (_clothTex[top.id]) return _clothTex[top.id];
    const hex = n => '#' + new THREE.Color(n).getHexString();
    const t = canvasTex(128, 128, (x, w, h) => {
      x.fillStyle = hex(top.color); x.fillRect(0, 0, w, h);
      if (top.tex === 'border') { x.fillStyle = hex(top.color2); for (let i = 0; i < 8; i += 2) x.fillRect(0, i * 16, w, 9); }
      if (top.tex === 'aloha') { const cols = ['#ffffff', '#ffe066', '#ff8fc0']; for (let i = 0; i < 14; i++) { const cx = (i * 47) % 128, cy = (i * 71) % 128; x.fillStyle = cols[i % 3]; for (let k = 0; k < 5; k++) { x.beginPath(); x.ellipse(cx + Math.cos(k * 1.26) * 6, cy + Math.sin(k * 1.26) * 6, 5, 3, k * 1.26, 0, 7); x.fill(); } x.fillStyle = '#e8a020'; x.beginPath(); x.arc(cx, cy, 2.5, 0, 7); x.fill(); } }
    });
    t.repeat.set(2, 1); _clothTex[top.id] = t; return t;
  }

  // ===== バイク =====
  function buildBike() {
    const g = new THREE.Group();
    const wheel = z => { const w = part(new THREE.TorusGeometry(0.27, 0.07, 8, 16), 0x2b2b3a); w.rotation.y = Math.PI / 2; w.position.set(0, 0.34, z); g.add(w); };
    wheel(0.5); wheel(-0.5);
    const frame = part(new THREE.BoxGeometry(0.16, 0.14, 0.95), 0xe8727a); frame.position.set(0, 0.5, 0); g.add(frame);
    const tank = part(new THREE.CapsuleGeometry(0.11, 0.25, 4, 8), 0xf2b84b); tank.rotation.x = Math.PI / 2; tank.position.set(0, 0.64, 0.15); g.add(tank);
    const seat = part(new THREE.BoxGeometry(0.22, 0.07, 0.4), 0x3a3a52); seat.position.set(0, 0.62, -0.25); g.add(seat);
    const bar = part(new THREE.CylinderGeometry(0.025, 0.025, 0.56, 6), 0x9aa4b0); bar.rotation.z = Math.PI / 2; bar.position.set(0, 0.86, 0.48); g.add(bar);
    const fork = part(new THREE.CylinderGeometry(0.025, 0.025, 0.55, 6), 0x9aa4b0); fork.position.set(0, 0.6, 0.5); fork.rotation.x = -0.25; g.add(fork);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xfff3a8 })); lamp.position.set(0, 0.8, 0.6); g.add(lamp);
    return g;
  }
  // ===== ボート =====
  const CRUISER_CHAIR = 4.3, CRUISER_SEAT = 1.59, CRUISER_Y = WATER_Y + 0.25;   // 船尾のいすの位置と座面の高さ（tools/blender_boats.py と合わせる）

  // ===== 釣りの小物（ルアー・ライン・水しぶき・魚影・狙い）=====
  const fx = {};
  // ===== 釣った魚を掲げる（見せびらかし）用の3Dの魚 =====
  // ===== 魚の3Dモデル =====
  // 図鑑のイラスト（GameFishArt）から作る: イラストの「体の型」を縦に輪切りにして厚みのある胴体を作り、
  // 模様のテクスチャを側面に貼る。ひれ・尾はイラストを薄い板にして胴体に差し込む。尾に近いほど大きくくねって泳ぐ
  const fishU = { time: { value: 0 } }, fishArt = {}, Art = window.GameFishArt;
  // 魚影の濃さ（釣り中／泳いでいる魚）・大物とみなす大きさ（種の最小〜最大の割合）・背びれの色・寄ってくる距離
  const OPENSEA = { fog: [16, 56] };   // 大型ボートで沖に出たとき。岸の木は描かず、この霧で隠す
  const SHADOW = { alpha: 0.9, shoalAlpha: 0.65, bigFrac: 0.7, fin: 0x1b2433, nearDist: 1.5 };
  function swimShader(mat, amp, speed) {
    mat.onBeforeCompile = sh => {
      sh.uniforms.uTime = fishU.time; sh.uniforms.uAmp = { value: amp }; sh.uniforms.uSpd = { value: speed };
      sh.vertexShader = 'uniform float uTime; uniform float uAmp; uniform float uSpd;\n' + sh.vertexShader.replace('#include <begin_vertex>',
        `#include <begin_vertex>
        float k = clamp(position.x + 0.35, 0.0, 1.4);          // 頭（-0.5）付近は動かず、尾に向かって大きく
        float w = sin(uTime * uSpd - position.x * 5.0);
        transformed.z += w * uAmp * k * k;
        transformed.x -= abs(w) * uAmp * 0.25 * k * k;`);
    };
    mat.customProgramCacheKey = () => 'swim' + amp + '_' + speed;
    return mat;
  }
  // イラストと体の型を読み込み、体の輪郭（列ごとの上端・下端）を取り出す
  function loadFishArt(fish, cb) {
    let e = fishArt[fish.id];
    if (e) { if (e.ready) cb(e); else e.wait.push(cb); return; }
    e = fishArt[fish.id] = { wait: [cb] };
    let left = 2; const done = () => { if (--left) return; e.ready = true; e.wait.forEach(f => f(e)); e.wait = []; };
    Art.toCanvas(fish, c => { e.tex = new THREE.CanvasTexture(c); e.tex.anisotropy = 4; if (THREE.SRGBColorSpace) e.tex.colorSpace = THREE.SRGBColorSpace; done(); }, { w: 512 });
    Art.toCanvas(fish, c => {
      const W = c.width, H = c.height, N = 40, prof = [];
      let px = null; try { px = c.getContext('2d').getImageData(0, 0, W, H).data; } catch (err) { px = null; }
      for (let i = 0; i <= N; i++) {
        const x = Math.min(W - 1, Math.round(i / N * (W - 1))); let top = -1, bot = -1;
        if (px) { for (let y = 0; y < H; y++) if (px[(y * W + x) * 4 + 3] > 100) { if (top < 0) top = y; bot = y; } }
        else { const u = i / N * 2 - 1, r = Math.sqrt(Math.max(0, 1 - u * u)) * 0.28 * H; if (r > 1) { top = H / 2 - r; bot = H / 2 + r; } }
        prof.push(top < 0 ? null : { x: i / N, top: top / H, bot: (bot + 1) / H });
      }
      e.prof = prof; done();
    }, { w: 200, mask: true });
  }
  // 体の輪郭から胴体のジオメトリを作る（座標: 全長1、頭が -X、背が +Y、側面が ±Z）
  function fishBodyGeo(prof, thick) {
    const AR = Art.ASPECT, M = 18, rows = prof.filter(Boolean), pos = [], uv = [], idx = [];
    if (rows.length < 2) return null;
    const x0 = rows[0].x, x1 = rows[rows.length - 1].x;
    const ring = (p, end) => {
      const yc = (p.top + p.bot) / 2, hh = (p.bot - p.top) / 2, t = (p.x - x0) / (x1 - x0 || 1);
      const round = Math.pow(Math.sin(Math.min(1, Math.max(0.02, t)) * Math.PI), 0.35);   // 頭と尾の付け根を丸く
      const hw = end ? 0 : hh * thick * round;
      for (let j = 0; j <= M; j++) {
        const a = j / M * Math.PI * 2, y = yc - Math.cos(a) * hh * (end ? 0.2 : 1), z = Math.sin(a) * hw * (1 - 0.18 * Math.cos(a));   // 腹側をやや平らに
        pos.push(p.x - 0.5, (0.5 - y) * AR, z); uv.push(p.x, 1 - y);
      }
    };
    rows.forEach((p, i) => ring(p, i === 0 || i === rows.length - 1));
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < M; j++) {
      const a = i * (M + 1) + j, b = a + M + 1; idx.push(a, a + 1, b, b, a + 1, b + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  function inflate(geo, d) {   // 法線方向にふくらませた輪郭線用のジオメトリ
    const g = geo.clone(), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + n.getX(i) * d, p.getY(i) + n.getY(i) * d, p.getZ(i) + n.getZ(i) * d);
    return g;
  }
  // 魚のモデル（全長1）。読み込みが終わるまでは空のグループで、終わりしだい中身が入る
  function buildFish3D(fish, o = {}) {
    const g = new THREE.Group(), amp = o.amp || 0.07, spd = o.speed || 9;
    loadFishArt(fish, e => {
      const sp = Art.spec(fish), thick = Art.THICK[sp.shape] || 0.5;
      // ひれ・尾（イラストの板。胴体の中に隠れた部分は見えない）
      const card = new THREE.Mesh(new THREE.PlaneGeometry(1, Art.ASPECT, 24, 1), swimShader(new THREE.MeshStandardMaterial({ map: e.tex, roughness: 0.8, transparent: false, alphaTest: 0.5, side: THREE.DoubleSide }), amp, spd));
      g.add(card);
      const geo = fishBodyGeo(e.prof, thick);
      if (geo) {
        const bodyM = swimShader(new THREE.MeshStandardMaterial({ map: e.tex, roughness: 0.8, emissive: 0x222222 }), amp, spd);
        g.add(new THREE.Mesh(geo, bodyM));
        g.add(new THREE.Mesh(inflate(geo, 0.012), swimShader(new THREE.MeshBasicMaterial({ color: 0x1b1b2b, side: THREE.BackSide }), amp, spd)));
        // ぷっくりした目（光る白目と黒目）: イラストの目の位置に合わせる
        if (!['ray', 'octopus', 'squid', 'flat', 'eel', 'eelsilver', 'shrimp', 'sunfish'].includes(sp.shape)) {
          const S = Art.shapeOf(sp), ex = (S.x0 + S.L * 0.1 + 4) / 200, ey = (50 - S.H * 0.05 - Art.VB_Y) / Art.VB_H, er = Math.max(4.2, Math.min(7, S.H * 0.2)) / 200;
          const near = e.prof[Math.round(ex * 40)] || { top: 0.4, bot: 0.6 }, hw = (near.bot - near.top) / 2 * thick * 0.55;
          [-1, 1].forEach(s => {
            const eye = new THREE.Mesh(new THREE.SphereGeometry(er, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff })); eye.scale.z = 0.5;
            eye.position.set(ex - 0.5, (0.5 - ey) * Art.ASPECT, s * Math.max(0.01, hw)); g.add(eye);
            const pu = new THREE.Mesh(new THREE.SphereGeometry(er * 0.58, 10, 8), new THREE.MeshBasicMaterial({ color: 0x111120 })); pu.position.set(ex - 0.5 - er * 0.1, (0.5 - ey) * Art.ASPECT, s * (Math.max(0.01, hw) + er * 0.32)); g.add(pu);
            const hl = new THREE.Mesh(new THREE.SphereGeometry(er * 0.2, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff })); hl.position.set(ex - 0.5 - er * 0.3, (0.5 - ey) * Art.ASPECT + er * 0.3, s * (Math.max(0.01, hw) + er * 0.55)); g.add(hl);
          });
        }
      }
      if (o.onReady) o.onReady(g);
    });
    return g;
  }
  // 魚のサイズ(cm) → 画面上の全長
  const fishLen = (size, k = 1) => Math.min(1.7, Math.max(0.5, 0.3 + size / 70)) * k;
  function buildTrophy(fish, size) {
    const g = new THREE.Group(), fishG = buildFish3D(fish, { amp: 0.09, speed: 14 });
    fishG.scale.setScalar(fishLen(size, 1.05)); g.add(fishG); g.userData.tail = new THREE.Object3D();
    const star = canvasTex(64, 64, (x, w) => { x.fillStyle = '#fff6b0'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 11 : 30, a = -Math.PI / 2 + i * Math.PI / 5; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r); } x.fill(); });
    g.userData.stars = [];
    for (let i = 0; i < 10; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: star, transparent: true, depthWrite: false, color: i % 3 ? 0xfff3a0 : 0xffffff })); s.userData = { a: i / 10 * Math.PI * 2, r: 0.7 + (i % 3) * 0.25, y: (i % 4) * 0.15 - 0.2, sp: 1 + (i % 3) * 0.4 }; g.add(s); g.userData.stars.push(s); }
    return g;
  }
  function buildFx() {
    const lure = new THREE.Group(); lure.add(part(new THREE.SphereGeometry(0.07, 8, 6), 0xff5a5a));
    const tail = part(new THREE.ConeGeometry(0.05, 0.14, 6), 0xdfe6ee); tail.rotation.x = Math.PI / 2; tail.position.z = -0.1; lure.add(tail); fx.lure = lure;
    const fl = new THREE.Group(), flB = part(new THREE.SphereGeometry(0.08, 8, 6), 0xffffff), flC = part(new THREE.SphereGeometry(0.083, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2.4), 0xe5392e), flS = part(new THREE.CylinderGeometry(0.01, 0.01, 0.2, 5), 0xe5392e);
    flB.scale.y = 1.3; flC.scale.y = 1.3; flC.position.y = 0.02; flS.position.y = 0.2; [flB, flC, flS].forEach(o => fl.add(o)); fl.scale.setScalar(SEE.float); fx.float = fl;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3));
    fx.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffffff })); fx.line.frustumCulled = false; fx.lineN = 16; fx.line.visible = false;
    { const n = fx.lineN, ix = []; for (let i = 0; i < n - 1; i++) ix.push(2 * i, 2 * i + 1, 2 * i + 2, 2 * i + 1, 2 * i + 3, 2 * i + 2);   // ラインのリボン（細い線だと遠くで見えない）
      const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 2 * 3), 3)); rg.setIndex(ix);
      fx.ribbon = new THREE.Mesh(rg, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide })); fx.ribbon.frustumCulled = false; }
    const ringG = new THREE.RingGeometry(0.2, 0.28, 24); ringG.rotateX(-Math.PI / 2);
    fx.splash = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide }));
    { const wg = new THREE.PlaneGeometry(1, 1); wg.rotateX(-Math.PI / 2); fx.wake = new THREE.Mesh(wg, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false })); fx.wake.renderOrder = 5; }
    fx.aim = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    // 魚影: 魚種ごとのシルエット（頭が -X）。大物は背びれが水面から出る
    const sg = new THREE.PlaneGeometry(1, Art.ASPECT); sg.rotateX(-Math.PI / 2);
    const finG = new THREE.BufferGeometry(); finG.setAttribute('position', new THREE.Float32BufferAttribute([-0.1, 0, 0, 0.14, 0, 0, 0.1, 0.22, 0], 3));
    const finM = new THREE.MeshBasicMaterial({ color: SHADOW.fin, side: THREE.DoubleSide });
    const shadowMesh = alpha => { const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ transparent: true, opacity: alpha, depthWrite: false })); m.renderOrder = 2; m.userData.fin = new THREE.Mesh(finG, finM); m.add(m.userData.fin); return m; };
    fx.fish = shadowMesh(SHADOW.alpha);
    [fx.lure, fx.float, fx.line, fx.ribbon, fx.splash, fx.wake, fx.aim, fx.fish].forEach(o => { o.visible = false; scene.add(o); });
    // 水中を泳ぐ魚影（なんとなく見える程度に薄く）
    fx.shoal = [];
    for (let i = 0; i < root.GameCore.SHOAL.count; i++) { const m = shadowMesh(SHADOW.shoalAlpha); m.visible = false; scene.add(m); fx.shoal.push(m); }
  }
  // 影の形を魚種 fish・大きさ size にする（シルエットを読み込むまでは見せない）
  const shadowTex = {};
  function setShadow(m, fish, size) {
    const u = m.userData; u.fin.visible = (size - fish.size[0]) / (fish.size[1] - fish.size[0] || 1) >= SHADOW.bigFrac; u.len = fishLen(size);
    if (u.fid === fish.id) return; u.fid = fish.id; u.ready = false;
    let e = shadowTex[fish.id];
    const apply = () => { if (u.fid !== fish.id) return; m.material.map = e.tex; m.material.needsUpdate = true; u.ready = true; };
    if (!e) { e = shadowTex[fish.id] = { wait: [] }; Art.toCanvas(fish, c => { e.tex = new THREE.CanvasTexture(c); e.wait.forEach(f => f()); e.wait = null; }, { w: 256, silhouette: true, alpha: 1 }); }
    if (e.tex) apply(); else e.wait.push(apply);
  }

  // ===== 空・光（時刻と天気）=====
  const KEYS = [ // 時刻, 空色, 太陽色, 太陽の強さ, 環境光の強さ
    [0, 0x0d1530, 0x7788ff, 0.25, 0.55], [5, 0x141c40, 0x8899ff, 0.3, 0.55], [6.5, 0xf2a98c, 0xffb27a, 0.7, 0.75], [8, 0x9ccfe7, 0xffffff, 1.0, 0.85],
    [15.5, 0x9ccfe7, 0xffffff, 1.0, 0.85], [17.5, 0xf7a86a, 0xffa860, 0.85, 0.75], [19, 0x2a2f62, 0x9aa5ff, 0.35, 0.6], [21, 0x0d1530, 0x7788ff, 0.25, 0.55], [24, 0x0d1530, 0x7788ff, 0.25, 0.55]];
  const cA = new THREE.Color(), cB = new THREE.Color(), tmpC = new THREE.Color();
  function sky(clock, weather) {
    let i = 0; while (i < KEYS.length - 2 && clock >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (clock - a[0]) / (b[0] - a[0])));
    const skyC = cA.set(a[1]).lerp(cB.set(b[1]), t).clone(), sunC = new THREE.Color(a[2]).lerp(new THREE.Color(b[2]), t);
    let sunI = lerp(a[3], b[3], t), amb = lerp(a[4], b[4], t);
    if (weather === 'cloudy') { skyC.lerp(new THREE.Color(0x9aa4ad), 0.55); sunI *= 0.7; }
    if (weather === 'rainy') { skyC.lerp(new THREE.Color(0x6a7684), 0.75); sunI *= 0.5; amb *= 0.9; }
    return { skyC, sunC, sunI: sunI * LIGHT.sun, amb: amb * LIGHT.amb };
  }

  // ===== 初期化・更新 =====
  R3.init = function (canvas) {
    if (!THREE) return false;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setClearColor(0x8fd3f4);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = SUNSHADOW.exposure;   // sRGBEncoding は色が白っぽくなる（色の値を線形で持っていないため）。色の見直し（#41）のときに合わせて試す
    renderer.shadowMap.enabled = !SUNSHADOW.off; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x8fd3f4, 22, 80);
    camera = new THREE.PerspectiveCamera(58, 1, 0.1, 200);
    hemi = new THREE.HemisphereLight(0xffffff, 0x88aa88, 0.85); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(-8, 14, 6); scene.add(sun, sun.target);
    { const sc = sun.shadow, r = SUNSHADOW.range, px = matchMedia('(pointer: coarse)').matches ? SUNSHADOW.sizeCoarse : SUNSHADOW.size;
      sun.castShadow = !SUNSHADOW.off; sc.mapSize.set(px, px); Object.assign(sc.camera, { left: -r, right: r, top: r, bottom: -r, near: SUNSHADOW.near, far: SUNSHADOW.far }); sc.camera.updateProjectionMatrix(); sc.bias = SUNSHADOW.bias; sc.normalBias = SUNSHADOW.normalBias; }
    // 空のドーム（上は濃い青、地平線は明るく）・太陽・ふわふわの雲
    skyU = { top: { value: new THREE.Color(0x4a9ee8) }, horizon: { value: new THREE.Color(0xbfe9ff) } };
    skyDome = new THREE.Mesh(new THREE.SphereGeometry(140, 24, 12), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: skyU,
      vertexShader: 'varying float h; void main(){ h = normalize(position).y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: 'uniform vec3 top; uniform vec3 horizon; varying float h; void main(){ gl_FragColor = vec4(mix(horizon, top, pow(clamp(h*1.4,0.0,1.0),0.7)),1.0); }' }));
    skyDome.renderOrder = -10; scene.add(skyDome);
    const glow = document.createElement('canvas'); glow.width = glow.height = 128; { const x = glow.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,255,230,1)'); g.addColorStop(0.25, 'rgba(255,240,180,0.7)'); g.addColorStop(1, 'rgba(255,230,160,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
    sunSprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(glow), fog: false, depthWrite: false, transparent: true })); sunSprite.scale.set(40, 40, 1); scene.add(sunSprite);
    const cloudC = document.createElement('canvas'); cloudC.width = 256; cloudC.height = 128; { const x = cloudC.getContext('2d'); x.fillStyle = '#fff'; [[70, 80, 40], [115, 62, 48], [165, 74, 44], [200, 88, 32], [100, 92, 36]].forEach(([cx, cy, r]) => { x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); }); }
    const cloudTex = new THREE.CanvasTexture(cloudC); clouds = [];
    for (let i = 0; i < 9; i++) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, fog: false, depthWrite: false, transparent: true, opacity: 0.92 })); const a = i / 9 * 6.28 + 0.3; sp.userData = { a, d: 85 + (i % 3) * 8, y: 22 + (i % 4) * 7, s: 0.6 + (i % 3) * 0.2 }; sp.scale.set(36 * sp.userData.s, 18 * sp.userData.s, 1); scene.add(sp); clouds.push(sp); }
    buildFx();
    const rg = new THREE.BufferGeometry(), rp = new Float32Array(700 * 3); for (let i = 0; i < rp.length; i += 3) { rp[i] = (Math.random() - .5) * 40; rp[i + 1] = Math.random() * 20; rp[i + 2] = (Math.random() - .5) * 40; }
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.08, transparent: true, opacity: 0.8 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
    R3.boats = {}; R3.ready = true; return true;
  };
  R3.resize = function (w, h, dpr) { if (!R3.ready) return; renderer.setPixelRatio(dpr || 1); renderer.setSize(w, h, false); camera.aspect = w / h;
    // 縦長の画面では横の見える範囲が狭くなりすぎないよう、縦の視野角を広げる
    camera.fov = w / h >= 0.9 ? 58 : Math.min(76, 2 * Math.atan(Math.tan(29 * Math.PI / 180) * 0.9 / (w / h)) * 180 / Math.PI); camera.updateProjectionMatrix(); };
  // 一人称のときは、ロッド以外のキャラのメッシュを隠す（元の見え方は userData._v に覚えておく）
  let fpvOn = null, fpvRoot = null;
  function applyFpv(on) {
    if (on === fpvOn && P.root === fpvRoot) return; fpvOn = on; fpvRoot = P.root;
    P.rod.position.set(on ? FPV.rodSide : 0.12, on ? 0.18 + FPV.rodUp : 0.18, on ? 0.32 + FPV.rodFwd : 0.32);
    P.root.traverse(m => { if (!m.isMesh) return;
      if (on) { if (m.userData._v === undefined) m.userData._v = m.visible; let inRod = false; for (let o = m; o; o = o.parent) if (o === P.rod) { inRod = true; break; } m.visible = inRod ? m.userData._v : false; }
      else if (m.userData._v !== undefined) { m.visible = m.userData._v; delete m.userData._v; } });
  }
  R3.camForward = () => ({ x: Math.sin(cam.yaw), y: Math.cos(cam.yaw) });
  R3.playerRig = () => P;   // テスト・デバッグ用
  R3.cameraPos = () => camera && { x: camera.position.x, y: camera.position.y, z: camera.position.z, yaw: cam.yaw };   // テスト・デバッグ用
  R3.runFx = () => ({ wake: fx.wake.visible, dx: fx.wake.position.x - fx.fish.position.x, dz: fx.wake.position.z - fx.fish.position.z, shadow: fx.fish.visible });   // テスト・デバッグ用
  R3.flockInfo = () => ({ k: flock.k, visible: !!flock.birds && flock.birds[0].visible, x: flock.x, z: flock.z });   // テスト・デバッグ用
  R3.fishPos = () => fx.fightFish && fx.fightFish.visible ? { x: fx.fightFish.position.x, z: fx.fightFish.position.z, sx: fx.fightFish.position.clone().project(camera).x } : null;   // テスト・デバッグ用
  R3.zoom = k => { cam.dist = Math.min(10, Math.max(2.2, cam.dist * k)); };   // ホイール／ピンチでズーム
  R3.snap = () => { cam.init = false; };
  // 確認用: 魚の3Dモデルをカメラの前に並べる（R3.previewFish(['madai', ...], 列数)）
  let preview = null;
  R3.previewFish = (ids, cols = 4, yaw = 0.5) => {
    if (preview) scene.remove(preview); preview = new THREE.Group(); preview.userData.yaw = yaw;
    ids.forEach((id, i) => { const f = window.GameData.FISH.find(x => x.id === id), m = buildFish3D(f, { amp: 0.06, speed: 6 });
      m.position.set((i % cols - (cols - 1) / 2) * 1.25, -Math.floor(i / cols) * 0.9, 0); m.rotation.y = yaw; preview.add(m); });
    scene.add(preview);
  };
  // 次にエリアを表示するときのカメラの向き（yaw: 0 = 北向きの背後から、π = キャラの正面から）
  R3.viewNext = (yaw, pitch) => { cam.pending = { yaw, pitch }; };
  R3.orbit = (dyaw, dpitch) => { cam.yaw += dyaw; cam.pitch = Math.min(1.3, Math.max(-0.08, cam.pitch + (dpitch || 0))); };

  const tmp = new V3(), knobPos = new V3(), tipPos = new V3(), lurePos = new V3(), camTarget = new V3(), lookAt = new V3();

  function showArea(area, game) {
    if (curArea && areaViews[curArea.id]) scene.remove(areaViews[curArea.id].group);
    const v = areaViews[area.id] || (areaViews[area.id] = buildTerrain(area));
    scene.add(v.group); curArea = area;
    Object.values(R3.boats).forEach(b => { scene.remove(b); }); R3.boats = {};
    if (cam.pending) { cam.yaw = cam.pending.yaw; cam.pitch = cam.pending.pitch; cam.pending = null; }   // 建物から出たときなど、決まった向きで始める
    else { cam.yaw = Math.atan2(game.face.x, game.face.y); cam.pitch = 0.42; } cam.init = false;
  }

  R3.render = function (game, state, t, dt) {
    if (!R3.ready) return;
    const area = game.area, fs = game.fs;
    if (curArea !== area) showArea(area, game);
    { const key = JSON.stringify(state.outfit || {}) + state.rod + state.reel + state.gender; if (key !== P.key) { const old = P.root, ry = old ? old.rotation.y : 0; if (old) scene.remove(old); buildPlayer(state.outfit, state); P.root.rotation.y = ry; scene.add(P.root); P.key = key; } }
    const view = areaViews[area.id];

    // --- 時刻・天気 ---
    const sk = sky(state.clock, state.weather); renderer.setClearColor(sk.skyC); scene.fog.color.copy(sk.skyC);
    sun.color.copy(sk.sunC); sun.intensity = sk.sunI; hemi.intensity = sk.amb; hemi.groundColor.copy(sk.skyC).multiplyScalar(0.5);
    view.water.position.y = Math.sin(t * 1.3) * 0.015;
    waterU.time.value = t; fishU.time.value = t; waterU.sunColor.value.copy(sk.sunC); waterU.light.value = Math.min(1, 0.35 + sk.sunI * 1.4); waterU.sunDir.value.set(-Math.cos(Math.min(1, Math.max(0, (state.clock - 6) / 13)) * Math.PI), 0.55, -0.6).normalize();
    (view.water.userData.waves || []).forEach(w => { const o = w.userData.speed; w.material.map.offset.set(t * o[0], t * o[1]); w.position.y = 0.012 + Math.sin(t * 1.3) * 0.015; });
    // 空: カメラに追従。時刻で色が変わる。太陽は昼に高く、夕方に低く
    skyDome.position.copy(camera.position);
    const night = state.clock < 6 || state.clock >= 19, dayT = Math.min(1, Math.max(0, (state.clock - 6) / 13)), ang = dayT * Math.PI;
    skyU.horizon.value.copy(sk.skyC).lerp(new THREE.Color(0xffffff), night ? 0.05 : 0.45); skyU.top.value.copy(sk.skyC).multiplyScalar(night ? 0.55 : 0.78).lerp(new THREE.Color(0x3a7fd0), night ? 0 : 0.35);
    const atm = ATMOS[area.id];
    if (atm && atm.sky) { const k = atm.sky.k * (night ? 0.25 : 1); skyU.top.value.lerp(tmpC.set(atm.sky.top), k); skyU.horizon.value.lerp(tmpC.set(atm.sky.hor), k); if (atm.sunTint && !night) sun.color.lerp(tmpC.set(atm.sunTint), 0.5); }
    scene.fog.color.copy(skyU.horizon.value); renderer.setClearColor(skyU.horizon.value); waterU.skyTop.value.copy(skyU.top.value); waterU.skyHorizon.value.copy(skyU.horizon.value);
    sunSprite.visible = !night && state.weather !== 'rainy'; sunSprite.position.set(camera.position.x - Math.cos(ang) * 110, camera.position.y + Math.sin(ang) * 80 + 8, camera.position.z - 60); sunSprite.material.color.copy(sk.sunC);
    // 建物の中: 空や雨は見せず、あたたかい室内の明かり
    const indoor = !!view.interior;
    skyDome.visible = !indoor; clouds.forEach(c => { c.visible = !indoor; });
    if (indoor) { sunSprite.visible = false; renderer.setClearColor(0x2b2230); scene.fog.near = 200; scene.fog.far = 400; sun.color.set(0xfff0d8); sun.intensity = 0.38; hemi.intensity = 0.46; hemi.color.set(0xfff6ea); hemi.groundColor.set(0xb89a7a); }
    else { const fg = game.big ? OPENSEA.fog : (atm && atm.fog) || [22, 80], wet = state.weather === 'rainy' ? 0.6 : state.weather === 'cloudy' ? 0.85 : 1; scene.fog.near = fg[0] * wet; scene.fog.far = fg[1] * wet; hemi.color.set(0xffffff); }
    updateLife(atm || {}, camera.position.x, camera.position.z, t, dt, state.clock, state.weather, indoor);
    updateFlock(state.jiai, area, t, dt, indoor || !!game.big);
    { const lh = view.group && view.group.userData.lighthouse; if (lh) { lh.userData.beam.rotation.y = t * 0.8; lh.userData.beam.visible = night || state.clock >= 17.5 || state.weather !== 'sunny'; }
      const lamps = view.group && view.group.userData.lamps; if (lamps) lamps.forEach(m => m.color.set(night || state.clock >= 17.5 ? 0xfff0b0 : 0xd8d8d0));
      const bts = view.group && view.group.userData.boats; if (bts) bts.forEach(b => { b.position.y = Math.sin(t * 1.2 + b.userData.bob) * 0.05; b.rotation.z = Math.sin(t * 0.9 + b.userData.bob) * 0.04; }); }
    // 木: 霧の向こうは描かない。プレイヤーに近いかたまりだけ、見通し用の材質にする
    if (view.group && view.group.userData.land) view.group.userData.land.visible = !game.big;   // 沖では陸（海の外の緑の縁）を描かない
    (view.group && view.group.userData.trees || []).forEach(({ im, center, tree }) => {
      const flat = (a) => Math.hypot(a.x - center.x, a.z - center.z);
      im.visible = !game.big && flat(camera.position) - 26 < scene.fog.far;
      im.material = flat({ x: game.x * U, z: game.y * U }) < 34 ? tree.fade : tree.plain; });
    if (!indoor) clouds.forEach(c => { const u = c.userData; u.a += 0.004 * dt; c.position.set(camera.position.x + Math.cos(u.a) * u.d, camera.position.y + u.y - 6, camera.position.z + Math.sin(u.a) * u.d); c.material.opacity = state.weather === 'sunny' ? 0.92 : 1; c.material.color.copy(night ? new THREE.Color(0x44507a) : state.weather === 'rainy' ? new THREE.Color(0x8a94a2) : new THREE.Color(0xffffff)); c.visible = true; });

    seeThru.uPlayer.value.set(game.x * U, (game.big ? 1.0 : 0) + 1.0, game.y * U);   // 木の見通し用
    // --- ドアのフェード: カメラとキャラの間にドアがあるときは半透明にして、キャラを隠さない ---
    { const doors = view.group && view.group.userData.doors; if (doors) doors.forEach(dg => { const d = dg.userData.door, pz = game.y * U, px = game.x * U;
      const between = pz < d.z && camera.position.z > d.z - 0.5 && Math.abs(px - d.x) < 3.2 && d.z - pz < 5;
      d.fade += ((between ? 0.3 : 1) - d.fade) * Math.min(1, 8 * dt);
      dg.traverse(o => { if (o.material) o.material.opacity = o.userData.op * Math.max(d.fade, o.userData.keep || 0); }); }); }
    // --- 掲示板・ワープポイント ---
    if (view.saleSign) view.saleSign.visible = !state.ownedBoat;
    if (view.board) { view.board.face.material.map = state.ad ? view.board.texAd : view.board.texNo; view.board.mark.visible = !!state.ad; view.board.mark.position.y = view.board.baseY + Math.sin(t * 6) * 0.1; }
    view.wps.forEach((w, i) => { const on = state.waypoints.includes(w.id); w.crystal.rotation.y = t * 1.5; w.crystal.position.y = 1.1 + Math.sin(t * 2 + i) * 0.1;
      if (on !== w.on) { w.on = on; w.crystal.material.color.set(on ? 0x31e0ff : 0x9aa4ad); w.crystal.material.emissive.set(on ? 0x1a90b0 : 0x222222); w.ring.material.color.set(on ? 0x31e0ff : 0x9aa4ad); } });

    // --- ボート ---
    const wantIds = new Set();
    game.boats.forEach(b => { wantIds.add(b.id); let m = R3.boats[b.id]; if (!m) { m = R3.boats[b.id] = model('boat_kayak'); scene.add(m); } m.position.set(b.x * U, WATER_Y + 0.12 + Math.sin(t * 1.6 + b.x) * 0.03, b.y * U); if (game.boat !== b) m.rotation.y += 0; else m.rotation.y = Math.atan2(game.face.x, game.face.y); });
    if (area.bigBoat && game.big) { let m = R3.boats.__big; if (!m) { m = R3.boats.__big = model('boat_cruiser', true); scene.add(m); } m.visible = true; wantIds.add('__big'); const yaw = Math.atan2(game.face.x, game.face.y); m.position.set(game.x * U - Math.sin(yaw) * CRUISER_CHAIR, CRUISER_Y + Math.sin(t * 1.1) * 0.05, game.y * U - Math.cos(yaw) * CRUISER_CHAIR); m.rotation.y = yaw + Math.PI; }
    else if (R3.boats.__big) R3.boats.__big.visible = false;

    // --- バイク（乗っているときは一緒に動く。降りたらその場／ホテル前の駐輪場に止まる）---
    if (!R3.bike) { R3.bike = buildBike(); scene.add(R3.bike); }
    const park = game.bikePark[area.id] || (area.bike && { x: area.bike.x, y: area.bike.y, yaw: area.bike.yaw != null ? area.bike.yaw : Math.PI }), bk = R3.bike;
    bk.visible = !!state.ownedBike && (game.riding || !!park);
    if (bk.visible) { if (game.riding) { bk.position.set(game.x * U, 0, game.y * U); bk.rotation.y = P.root.rotation.y; } else { bk.position.set(park.x * U, 0, park.y * U); bk.rotation.y = park.yaw; } }
    // --- プレイヤー ---
    const fyaw = Math.atan2(game.face.x, game.face.y), px = game.x * U, pz = game.y * U;
    sun.target.position.set(px, 0, pz); sun.position.set(px - 8, 14, pz + 6);   // 影の範囲がキャラについていく（光の向きは変えない）
    const onBoat = !!game.boat, groundY = game.big ? 1.0 : onBoat ? WATER_Y + 0.2 : (area.tileAtPx(game.x, game.y) === 'd' ? 0.06 : 0);
    // 船では、腰が座る場所（カヤックの座席・大型ボートのいす）に来る高さに立たせる
    const seatY = game.big ? CRUISER_Y + CRUISER_SEAT + 0.08 : onBoat ? WATER_Y + 0.25 : null;
    P.root.position.set(px, seatY === null ? groundY : seatY - (P.hip - 0.3), pz);
    if (game.big) P.root.rotation.y = fyaw;   // いすと船の向きをそろえる
    P.root.rotation.y += angDiff(P.root.rotation.y, fyaw) * Math.min(1, 14 * dt);
    const moving = !!game.moving && !game.big, ph = t * 11;
    P.legL.rotation.x = moving && !onBoat ? Math.sin(ph) * 0.8 : 0; P.legR.rotation.x = moving && !onBoat ? -Math.sin(ph) * 0.8 : 0;
    P.body.position.y = P.hip + (moving && !onBoat ? Math.abs(Math.sin(ph)) * 0.04 : Math.sin(t * 2) * 0.006) - (onBoat || game.big ? 0.3 : 0);
    { const walk = moving && !onBoat && !game.riding; P.legL.userData.knee.rotation.x = walk ? Math.max(0, -Math.sin(ph)) * 1.1 : 0; P.legR.userData.knee.rotation.x = walk ? Math.max(0, Math.sin(ph)) * 1.1 : 0; }
    P.armL.rotation.x = moving && !onBoat ? Math.sin(ph) * 0.7 : 0.1;
    P.head.rotation.y = Math.sin(t * 0.7) * 0.05;
    if (onBoat || game.big) { P.legL.rotation.x = P.legR.rotation.x = -1.4; P.legL.userData.knee.rotation.x = P.legR.userData.knee.rotation.x = onBoat ? 0.2 : 1.4; }
    if (game.riding) { P.legL.rotation.x = P.legR.rotation.x = -1.1; P.legL.userData.knee.rotation.x = P.legR.userData.knee.rotation.x = 1.2; P.body.position.y = 0.66; P.armL.rotation.x = -0.9; P.armR.rotation.x = -0.9; }

    // --- 竿・リール・ライン・ルアー ---
    const phase = fs.phase, fishing = phase === 'retrieve' || phase === 'fight';
    if (prevPhase === 'idle' && phase === 'retrieve') { castStart = t; castDist0 = fs.dist; splashT = -9; }
    prevPhase = phase;
    const u = t - castStart, N = P.segs.length;
    let rodX = -0.7, bend = 0.06 + Math.sin(t * 2) * 0.01, armX = -1.05;
    if (fishing && u < 0.75) {                                  // キャストのモーション
      if (u < 0.3) { const k = u / 0.3; rodX = lerp(-0.7, -2.35, k); armX = lerp(-1.05, -2.3, k); bend = lerp(0.06, -0.2, k); }
      else if (u < 0.5) { const k = (u - 0.3) / 0.2; rodX = lerp(-2.35, 0.15, k); armX = lerp(-2.3, -1.0, k); bend = lerp(-0.2, 0.7, k); }
      else { const k = (u - 0.5) / 0.25; rodX = lerp(0.15, -0.6, k); armX = -1.0; bend = lerp(0.7, 0.1, k); }
    } else if (phase === 'retrieve') { rodX = -0.55 + Math.sin(t * 3) * 0.02; bend = 0.1; }
    else if (phase === 'fight') { rodX = -0.95; bend = 0.25 + 0.75 * Math.min(1, Math.max(0, fs.tension)) + Math.sin(t * 25) * 0.03 * (fs.mode === 'run' ? 1 : 0.3) + (fs.root ? ROOT_FX.bend * (fs.root.s === 'warn' ? 1 : 1 + ROOT_FX.holeBend) + Math.sin(t * ROOT_FX.hz) * ROOT_FX.shake : 0) + root.GameFishing.edge(fs.tension) * (EDGE_BEND.add + Math.sin(t * EDGE_BEND.hz) * EDGE_BEND.shake); armX = -1.25; }
    const isLure = !!fs.bait && fs.bait.kind === 'lure', nibbling = phase === 'retrieve' && !!fs.nibble;
    if (nibbling && isLure) { const { el, k } = nibPhase(fs); bend += fs.peck === 'pre' ? Math.sin(t * 35) * ROD_BITE.pre * Math.sin(Math.PI * k) : fs.peck === 'tap' ? ROD_BITE.tap * Math.sin(Math.PI * k) : fs.peck === 'bite' ? ROD_BITE.bite * Math.min(1, el / ROD_BITE.biteSec) + Math.sin(t * 40) * 0.06 : 0; }   // ルアー: アタリは竿に出る
    if ((fs.strikeSeq || 0) !== strikeSeen) { strikeSeen = fs.strikeSeq || 0; strikeT = t; strikeK = phase === 'fight' ? 1 : STRIKE.early; }   // あわせ: 竿を上へあおる
    if (fishing && t - strikeT < STRIKE.dur) { const f = Math.sin((t - strikeT) / STRIKE.dur * Math.PI) * strikeK; rodX -= STRIKE.rod * f; armX -= STRIKE.arm * f; bend += STRIKE.bend * f; }
    P.rod.rotation.x += (rodX - P.rod.rotation.x) * Math.min(1, 18 * dt);
    P.armR.rotation.x += (armX - P.armR.rotation.x) * Math.min(1, 18 * dt);
    P.segs.forEach((s, i) => { s.rotation.x += ((bend / N) * (0.6 + i * 0.12) - s.rotation.x) * Math.min(1, 18 * dt); });
    P.spin.rotation.x += (fishing ? (game.reelV || 0) : 0) * Math.PI * 2 * dt;     // リールのハンドルが回る
    // 水から遠いときは竿をしまって、両腕を大きく振って歩く/走る
    const stow = !!game.farWater && !fishing && !onBoat && !game.big;
    P.rod.visible = !stow;
    if (stow && !game.riding) { const sw = moving ? Math.sin(ph) * (game.moving ? 1.0 : 0) : 0; P.armL.rotation.x = sw; P.armR.rotation.x = -sw; }
    // --- 見せびらかし（釣り上げた魚を頭の上に掲げる）---
    const so = game.showoff;
    if (so) {
      if (!fx.trophy || fx.trophyKey !== so) { if (fx.trophy) P.root.remove(fx.trophy); fx.trophy = buildTrophy(so.fish, so.size); fx.trophyKey = so; P.root.add(fx.trophy); }
      const k = so.t, up = Math.min(1, k / 0.35), hop = k > 0.3 && k < 0.75 ? Math.sin((k - 0.3) / 0.45 * Math.PI) * 0.25 : 0;
      P.root.rotation.y = cam.yaw + Math.PI;
      P.armL.rotation.x = P.armR.rotation.x = lerp(0, -3.0, up); P.armL.rotation.z = -0.3 * up; P.armR.rotation.z = 0.3 * up;
      P.legL.rotation.x = P.legR.rotation.x = 0; P.legL.userData.knee.rotation.x = P.legR.userData.knee.rotation.x = hop > 0 ? 0.5 : 0;
      P.body.position.y = P.hip + hop; P.rod.visible = false; P.head.rotation.x = -0.15 * up;
      const tr = fx.trophy; tr.visible = true; tr.position.set(0, P.hip + hop + 1.57 * up - 0.3, 0.12); tr.rotation.z = Math.sin(t * 9) * 0.12; tr.userData.tail.rotation.y = Math.sin(t * 16) * 0.5;
      tr.userData.stars.forEach(s => { const d = s.userData, a = d.a + t * d.sp; s.position.set(Math.cos(a) * d.r, d.y + Math.sin(t * 3 + d.a) * 0.1, Math.sin(a) * d.r * 0.4); s.scale.setScalar((0.16 + Math.sin(t * 8 + d.a * 3) * 0.06) * Math.min(1, k * 2)); });
    } else { if (fx.trophy) fx.trophy.visible = false; P.armL.rotation.z = P.armR.rotation.z = 0; P.head.rotation.x = 0; }
    // 左手（armR）でロッドを持ち、釣り中は右手（armL）がリールのハンドルのノブを追って巻く（腕をノブの方へ向ける）
    if (!so && P.rod.visible && !game.riding) {
      P.armR.rotation.z = -0.18;
      if (fishing) { P.root.updateMatrixWorld(true); const k = P.body.worldToLocal(P.knob.getWorldPosition(knobPos)).sub(P.armL.position).normalize();
        P.armL.rotation.z = Math.asin(k.x); P.armL.rotation.x = Math.atan2(-k.z, -k.y); }
    }
    P.root.updateMatrixWorld(true); P.tip.getWorldPosition(tipPos);

    { const bt = root.GameData.BAITS.find(b => b.id === state.bait); if (bt && bt.hex && fx.lureHex !== bt.hex) { fx.lureHex = bt.hex; fx.lure.children[0].children[0].material.color.set(bt.hex); } }
    fx.ribbon.visible = fishing; fx.lure.visible = fishing && !(fs.bait && fs.bait.kind !== 'lure'); fx.float.visible = fishing && !!fs.bait && fs.bait.kind !== 'lure';
    const nib = phase === 'retrieve' && fs.nibble, shadowFish = phase === 'fight' ? fs : nib;
    if (shadowFish) setShadow(fx.fish, shadowFish.fish, shadowFish.size);
    fx.fish.visible = !!shadowFish && fx.fish.userData.ready; if (fx.fightFish && phase !== 'fight') fx.fightFish.visible = false;
    if (fishing) {
      const dist = (phase === 'fight' ? fs.fishDist : fs.dist), cd = game.castDir;
      const land = tmp.set((game.x + cd.x * dist * T) * U, WATER_Y + 0.05 + Math.sin(t * 4) * 0.015, (game.y + cd.y * dist * T) * U);
      const rk = phase === 'fight' ? Math.min(1, Math.abs(fs.lat || 0) / root.GameFishing.TUNE.latRange) : 0;   // 走っている強さ 0〜1
      let lat = phase === 'fight' ? (fs.lat || 0) * RUNFX.view : 0;   // 走る向き（右＝投げた向きから見て右）へ魚が横にふれる。陸にはみ出さないよう、水の上までに止める
      { const wet = k => game.area.isWaterPx((land.x - cd.y * lat * k) * T, (land.z + cd.x * lat * k) * T); let k = 1; while (k > 0 && !wet(k)) k -= 0.25; fx.latK = (fx.latK == null ? k : fx.latK) + (k - (fx.latK == null ? k : fx.latK)) * Math.min(1, 8 * dt); lat *= fx.latK; }
      land.x -= cd.y * lat; land.z += cd.x * lat; if (phase === 'fight' && fs.root) land.y -= ROOT_FX.dip;
      if (u < 0.3) lurePos.copy(tipPos).y -= 0.25;
      else if (u < 0.8) { const s = (u - 0.3) / 0.5, e = s * s * (3 - 2 * s); lurePos.lerpVectors(tipPos, land, e); lurePos.y += Math.sin(Math.PI * s) * 2.4; }
      else lurePos.copy(land);
      if (u >= 0.8 && splashT < -1) splashT = t;
      fx.lure.position.copy(lurePos); fx.lure.rotation.y = fyaw;
      let fdy = 0; if (nib && !isLure) { const { el, k } = nibPhase(fs); fdy = fs.peck === 'pre' ? Math.sin(t * 35) * FLOAT.pre * Math.sin(Math.PI * k) : fs.peck === 'tap' ? -FLOAT.tap * Math.sin(Math.PI * k) : fs.peck === 'bite' ? -FLOAT.bite * Math.min(1, el / FLOAT.biteSec) + Math.sin(t * 50) * 0.01 : 0; }   // 餌: アタリはウキに出る（食うとぐっと沈む）
      fx.float.position.set(lurePos.x, lurePos.y + 0.04 + fdy, lurePos.z);
      const pos = fx.line.geometry.attributes.position, sag = phase === 'fight' ? (1 - Math.min(1, fs.tension * 1.2)) * 0.25 : (u < 0.8 ? 0.15 : 0.5);
      for (let i = 0; i < fx.lineN; i++) { const k = i / (fx.lineN - 1); pos.setXYZ(i, lerp(tipPos.x, lurePos.x, k), lerp(tipPos.y, lurePos.y, k) - Math.sin(Math.PI * k) * sag * Math.max(0.3, Math.min(3, tipPos.distanceTo(lurePos) * 0.2)), lerp(tipPos.z, lurePos.z, k)); }
      pos.needsUpdate = true;
      { const rp = fx.ribbon.geometry.attributes.position, n = fx.lineN, a = new THREE.Vector3(), b = new THREE.Vector3(), tg = new THREE.Vector3(), vw = new THREE.Vector3(), sd = new THREE.Vector3();
        for (let i = 0; i < n; i++) { a.fromBufferAttribute(pos, i); b.fromBufferAttribute(pos, Math.min(n - 1, i + 1)); tg.copy(b).sub(a.fromBufferAttribute(pos, Math.max(0, i - 1))); a.fromBufferAttribute(pos, i); vw.copy(a).sub(camera.position);
          sd.crossVectors(tg, vw).normalize().multiplyScalar(Math.max(SEE.lineMin, vw.length() * SEE.linePx * 0.0016) / 2); rp.setXYZ(2 * i, a.x - sd.x, a.y - sd.y, a.z - sd.z); rp.setXYZ(2 * i + 1, a.x + sd.x, a.y + sd.y, a.z + sd.z); }
        rp.needsUpdate = true; }
      const sp = t - splashT; fx.splash.visible = sp >= 0 && sp < 0.7 || phase === 'fight';
      if (fx.splash.visible) { const k = phase === 'fight' ? (t * 1.5) % 1 : sp / 0.7; fx.splash.position.set(lurePos.x, WATER_Y + 0.03, lurePos.z); fx.splash.scale.setScalar((0.6 + k * 2.2) * (1 + RUNFX.splash * rk)); fx.splash.material.opacity = Math.min(1, (1 - k) * (0.85 + 0.3 * rk)); }
      if (phase === 'fight') {
        if (fx.fightKey !== fs.fish.id + fs.size) { if (fx.fightFish) scene.remove(fx.fightFish); fx.fightKey = fs.fish.id + fs.size;
          const ff = new THREE.Group(), m = buildFish3D(fs.fish, { amp: 0.14, speed: 20 }); m.scale.setScalar(fishLen(fs.size, 0.95)); ff.add(m); fx.fightFish = ff; scene.add(ff); }
        const ff = fx.fightFish, jumpT = (t * 0.55 + (fs.size % 7) * 0.13) % 1, jump = jumpT < 0.18 ? Math.sin(jumpT / 0.18 * Math.PI) : 0;
        ff.visible = true; ff.position.set(lurePos.x, WATER_Y - 0.06 - (fs.root ? ROOT_FX.sink : 0) + jump * (0.5 + 0.3 * Math.min(1, fs.size / 100)), lurePos.z);
        ff.rotation.set(0, Math.atan2(cd.x, cd.y) + Math.PI / 2 + Math.sin(t * 5) * 0.6 + Math.max(-1, Math.min(1, lat / root.GameFishing.TUNE.latRange)) * SWIM.turn, jump ? (jumpT / 0.18 - 0.5) * -1.4 : Math.sin(t * 7) * 0.25, 'YXZ');
      }
      if (phase === 'fight') { fx.fish.position.set(lurePos.x, WATER_Y + 0.02, lurePos.z); fx.fish.rotation.y = fx.fightFish.rotation.y; }
      // アタリ中: 沖側から仕掛けへ寄ってきて、つつく間は小さく揺れる（頭は仕掛けの方）
      if (nib) { const n = fs.nibble, k = fs.peck === 'near' ? n.t / n.seq[0].t : 0, off = SHADOW.nearDist * k + fx.fish.userData.len * 0.5 + (fs.peck === 'tap' ? Math.sin(t * 40) * 0.04 : 0);
        fx.fish.position.set(lurePos.x + cd.x * off, WATER_Y + 0.01, lurePos.z + cd.y * off); fx.fish.rotation.y = Math.atan2(-cd.y, cd.x) + Math.sin(t * 6) * 0.08; }
      fx.fish.scale.setScalar(phase === 'fight' ? Math.max(RUNFX.minLen, fx.fish.userData.len * RUNFX.shadow) * (1 + RUNFX.shadowRun * rk) : fx.fish.userData.len);
      { const w = fx.wake, dir = phase === 'fight' && fs.lat ? Math.sign(fs.lat) : 0, on = rk > 0.15 && dir;   // 走る向きの後ろへ白い航跡（魚が進む向きがひと目で分かる）
        w.visible = !!on; if (on) { const dx = -cd.y * dir, dz = cd.x * dir, L = RUNFX.wakeLen * rk; w.position.set(lurePos.x - dx * L / 2, WATER_Y + 0.06, lurePos.z - dz * L / 2); w.rotation.y = -Math.atan2(dz, dx); w.scale.set(L, 1, RUNFX.wakeW); w.material.opacity = RUNFX.wakeAlpha * Math.min(1, rk * 1.3) * (0.8 + 0.2 * Math.sin(t * 12)); } }
    } else { fx.splash.visible = false; fx.wake.visible = false; }
    // 泳いでいる魚影は釣りの側（game.shoal）が持っている。ここは描くだけ
    fx.shoal.forEach((m, i) => { const sh = game.shoal[i], u2 = m.userData;
      if (!sh || !sh.wet || game.area.interior) { m.visible = false; return; }
      setShadow(m, sh.fish, sh.size);
      m.visible = !!u2.ready; m.position.set(sh.x, WATER_Y + 0.01, sh.z); m.scale.setScalar(u2.len * (1 + 0.05 * Math.sin(t * 3 + sh.ph))); m.rotation.y = sh.rot; });
    fx.aim.visible = phase === 'idle' && !!game.aim;
    if (fx.aim.visible) { fx.aim.position.set(game.aim.x * U, WATER_Y + 0.04, game.aim.y * U); fx.aim.scale.setScalar(1 + Math.sin(t * 5) * 0.12); }

    // --- 背後からのカメラ ---
    // カメラは勝手に回らない。注視点（キャラの胸あたり）だけをなめらかに追う。向きはドラッグ/Q・Eの入力どおりに即反映
    if (indoor) { cam.yaw = Math.PI; cam.pitch = 0.74; }   // 室内は奥の壁の方を、少し上から見る（手前の壁は低い）
    camTarget.set(px, groundY + (so ? 1.9 : 1.15), pz);
    if (!cam.init) { cam.pivot.copy(camTarget); cam.init = true; } else cam.pivot.lerp(camTarget, 1 - Math.exp(-14 * dt));
    const fpv = !!state.fpv && !indoor && !so;
    if (fpv && fishing && u < FPV.turnSec) cam.yaw += angDiff(cam.yaw, fyaw) * Math.min(1, 6 * dt);   // 投げた直後は、投げた方（ウキの方）へ顔を向ける
    const pitch = so ? lerp(cam.pitch, 0.06, Math.min(1, so.t * 2.5)) : cam.pitch, cp = Math.cos(pitch), sp2 = Math.sin(pitch), fx0 = Math.sin(cam.yaw), fz0 = Math.cos(cam.yaw);
    let dist = indoor ? 8.4 * (camera.aspect < 0.9 ? 1.25 : 1) : camera.aspect < 0.9 && !so ? cam.dist * 0.78 * (phase === 'fight' ? 0.92 : 1) : so ? lerp(cam.dist, 5, Math.min(1, so.t * 2.5)) : cam.dist * (phase === 'fight' ? 0.92 : 1);
    for (let k = 0; k < 10 && !indoor; k++) { // 建物・地面に埋まるときは手前に寄る
      const cx = cam.pivot.x - fx0 * cp * dist, cz = cam.pivot.z - fz0 * cp * dist, cy = cam.pivot.y + sp2 * dist, ch = area.tileAt(Math.floor(cx), Math.floor(cz));
      if (cy > groundY + 0.35 && ch !== 'h' && ch !== 'b' && ch !== 'g') break;   // 木は透けるので寄らない
      dist = Math.max(1.3, dist - 0.5);
    }
    applyFpv(fpv);
    if (fpv) { const el = FPV.level - cam.pitch, ce = Math.cos(el); camera.position.set(cam.pivot.x + fx0 * FPV.fwd, cam.pivot.y + FPV.eye, cam.pivot.z + fz0 * FPV.fwd);
      camera.lookAt(camera.position.x + fx0 * ce, camera.position.y + Math.sin(el), camera.position.z + fz0 * ce); }
    else {
    camera.position.set(cam.pivot.x - fx0 * cp * dist, Math.max(groundY + 0.35, cam.pivot.y + sp2 * dist), cam.pivot.z - fz0 * cp * dist);
    if (indoor) camera.lookAt(cam.pivot.x, cam.pivot.y + 0.1, cam.pivot.z - 1.6); else camera.lookAt(cam.pivot.x, cam.pivot.y + 0.1 - (so ? Math.min(1, so.t * 2.5) * 1.1 : 0), cam.pivot.z);
    }

    // --- 雨 ---
    rain.visible = state.weather === 'rainy' && !view.interior;
    if (rain.visible) { const a = rain.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - 16 * dt; if (y < 0) y += 20; a.setY(i, y); } a.needsUpdate = true; rain.position.set(camera.position.x, camera.position.y - 6, camera.position.z); }

    if (preview) { const fw = new THREE.Vector3(); camera.getWorldDirection(fw); preview.position.copy(camera.position).addScaledVector(fw, 4.2); preview.quaternion.copy(camera.quaternion); preview.translateY(0.9); }
    renderer.render(scene, camera);
  };

  root.GameRender3D = R3;
})(typeof window !== 'undefined' ? window : globalThis);
