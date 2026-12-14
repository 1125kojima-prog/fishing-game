// 3Dレンダラー（Three.js）。見た目はアニメ調（トゥーン＋輪郭線）。design ブランチで色・形を磨く。
// 座標: ゲームの1タイル(32px) = 3D空間の1ユニット。ゲームの x→3Dのx、ゲームの y→3Dのz、高さ=y。
(function (root) {
  const THREE = root.THREE, Wd = root.GameWorld, T = Wd.T, U = 1 / T;
  const R3 = { ready: false };
  let renderer, scene, camera, hemi, sun, rain, skyDome, skyU, sunSprite, clouds;
  const cam = { yaw: 0, pitch: 0.42, dist: 5.6, init: false, pivot: new THREE.Vector3() };   // 原神風のオービットカメラ
  const areaViews = {};      // area.id -> { group, hotel, board, waypoints }
  let curArea = null, prevPhase = 'idle', castStart = -9, castDist0 = 0, splashT = -9;
  const WATER_Y = -0.35;

  const V3 = THREE.Vector3;
  const lerp = (a, b, t) => a + (b - a) * t;
  const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
  const hash = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

  // ---- 配色（エリアの theme で上書き）----
  const DEF = { grass: ['#9bdc8c', '#93d684'], r: '#7fd0f0', p: '#6cc6ec', s: '#58b4ea', o: '#3f93d6', w: '#6fe3d8', m: '#31b6c9', k: '#4fb0d0', f: '#4aa3e0', x: '#3d8fae', y: '#5fb0c8', a: '#f3e2b0', d: '#d9a86a', q: '#9a9da8', c: '#cfd2d6', tree: 'round' };
  const th = (area, k) => (area.theme && area.theme[k]) || DEF[k];

  // ---- トゥーン用マテリアル ----
  const toonGrad = (() => { const t = new THREE.DataTexture(new Uint8Array([110, 190, 255]), 3, 1, THREE.RedFormat); t.minFilter = t.magFilter = THREE.NearestFilter; t.needsUpdate = true; return t; })();
  const toon = (color, o = {}) => new THREE.MeshToonMaterial(Object.assign({ color, gradientMap: toonGrad }, o));
  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b1b2b, side: THREE.BackSide });
  // 輪郭線つきの部品（アニメ風）
  function part(geo, color, o = {}) {
    const g = new THREE.Group(), m = new THREE.Mesh(geo, toon(color, o.mat));
    g.add(m);
    if (o.outline !== false) { const ol = new THREE.Mesh(geo, outlineMat); ol.scale.setScalar(o.ol || 1.09); g.add(ol); }
    return g;
  }

  // 水面の波模様テクスチャ
  let _wave = null;
  function waveTexture() {
    if (_wave) return _wave;
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'); x.strokeStyle = 'rgba(255,255,255,0.9)'; x.lineCap = 'round';
    for (let i = 0; i < 16; i++) { const px = (i * 53) % 128, py = (i * 37) % 128, w = 10 + (i % 4) * 5; x.lineWidth = 1.5 + (i % 3) * 0.6; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + w / 2, py - 3, px + w, py); x.stroke(); if (px + w > 128) { x.beginPath(); x.moveTo(px - 128, py); x.quadraticCurveTo(px - 128 + w / 2, py - 3, px - 128 + w, py); x.stroke(); } }
    _wave = new THREE.CanvasTexture(c); _wave.wrapS = _wave.wrapT = THREE.RepeatWrapping; return _wave;
  }
  // ===== 地形 =====
  function buildTerrain(area) {
    const W = area.W, H = area.H, G = area.grid, group = new THREE.Group();
    const lp = [], lc = [], wp = [], wc = [], col = new THREE.Color();
    const isW = ch => Wd.WATER.includes(ch);
    // なめらかな色むら（頂点ごとにノイズで明るさを変える。タイルの市松模様にならない）
    const vn = (x, z, s) => { const xi = Math.floor(x), zi = Math.floor(z), fx = x - xi, fz = z - zi, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
      const a = hash(xi, zi, s), b = hash(xi + 1, zi, s), c2 = hash(xi, zi + 1, s), d = hash(xi + 1, zi + 1, s); return a + (b - a) * u + (c2 - a) * w + (a - b - c2 + d) * u * w; };
    const shade = (x, z) => 1 + (vn(x / 9, z / 9, 41) - 0.5) * 0.22 + (vn(x / 3, z / 3, 42) - 0.5) * 0.08;
    const hue = (x, z) => vn(x / 14, z / 14, 43) - 0.5;   // 草の色を少し黄緑〜青緑へゆらす
    const quad = (P, C, x, y, z, color, grassy) => { // 1タイルの水平な四角
      const v = [x, y, z, x, y, z + 1, x + 1, y, z + 1, x, y, z, x + 1, y, z + 1, x + 1, y, z];
      for (let i = 0; i < 18; i += 3) { col.set(color); const k = shade(v[i], v[i + 2]);
        if (grassy) { const h = hue(v[i], v[i + 2]); col.r *= 1 + h * 0.35; col.b *= 1 - h * 0.3; }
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
      if (ch === '#') trees.push([c, r]);
      if (ch === 'd' || [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => isW(area.tileAt(c + dx, r + dy)))) {
        if (ch === 'd') { const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([dx, dy]) => area.tileAt(c + dx, r + dy)).find(isW); quad(wp, wc, c, WATER_Y, r, th(area, nb || 'w')); }
        [[1, 0, c + 1, r, c + 1, r + 1], [-1, 0, c, r + 1, c, r], [0, 1, c + 1, r + 1, c, r + 1], [0, -1, c, r, c + 1, r]].forEach(([dx, dy, x0, z0, x1, z1]) => {
          if (isW(area.tileAt(c + dx, r + dy))) wall(lp, lc, x0, z0, x1, z1, y, WATER_Y, base);
        });
      }
    }
    const mk = (P, C, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.computeVertexNormals(); return new THREE.Mesh(g, mat); };
    group.add(mk(lp, lc, toon(0xffffff, { vertexColors: true, side: THREE.DoubleSide })));
    const water = mk(wp, wc, toon(0xffffff, { vertexColors: true, transparent: true, opacity: 0.92, side: THREE.DoubleSide })); group.add(water);
    // 水面の波模様（白い筋がゆっくり流れてきらきら見える）。UVはワールド座標
    { const g = water.geometry, p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getX(i) * 0.25; uv[i * 2 + 1] = p.getZ(i) * 0.25; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
      const mkWave = (scale, speed, op) => { const tx = waveTexture().clone(); tx.needsUpdate = true; tx.repeat.set(scale, scale); const o = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tx, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending })); o.position.y = 0.012; o.userData.speed = speed; group.add(o); return o; };
      water.userData.waves = [mkWave(1, [0.02, 0.011], 0.55), mkWave(1.7, [-0.015, 0.02], 0.35)]; }
    // 草地の花と草むら（地面のさみしさを減らす）
    { const fl = [], tf = [], cols = [0xff9ac0, 0xffe066, 0xffffff, 0xc9a7ff, 0xff8a65];
      for (let r = 1; r < H - 1; r++) for (let c = 1; c < W - 1; c++) { if (G[r][c] !== '.') continue; const h = hash(c, r, 21); if (h < 0.05) fl.push([c + 0.2 + hash(c, r, 22) * 0.6, r + 0.2 + hash(c, r, 23) * 0.6, cols[Math.floor(hash(c, r, 24) * cols.length)]]); else if (h < 0.16) tf.push([c + hash(c, r, 25), r + hash(c, r, 26), hash(c, r, 27)]); }
      const dm = new THREE.Object3D();
      if (fl.length) { const im = new THREE.InstancedMesh(new THREE.SphereGeometry(0.07, 6, 4), toon(0xffffff), fl.length); fl.forEach(([x, z, col], i) => { dm.position.set(x, 0.09, z); dm.scale.setScalar(0.8 + hash(i, 1, 28) * 0.7); dm.updateMatrix(); im.setMatrixAt(i, dm.matrix); im.setColorAt(i, new THREE.Color(col)); }); group.add(im); }
      if (tf.length) { const g2 = new THREE.ConeGeometry(0.045, 0.2, 4); g2.translate(0, 0.1, 0); const im = new THREE.InstancedMesh(g2, toon(0xffffff), tf.length * 3); let k = 0;
        tf.forEach(([x, z, h]) => { for (let j = 0; j < 3; j++) { dm.position.set(x + (j - 1) * 0.07, 0, z + (j === 1 ? 0.05 : -0.03)); dm.rotation.set((j - 1) * 0.25, j, (1 - j) * 0.2); dm.scale.setScalar(0.8 + h * 0.8); dm.updateMatrix(); im.setMatrixAt(k, dm.matrix); im.setColorAt(k, new THREE.Color().setHSL(0.27 + h * 0.06, 0.55, 0.42 + h * 0.1)); k++; } }); dm.rotation.set(0, 0, 0); group.add(im); } }

    // 木（インスタンス描画）
    const style = th(area, 'tree'), n = trees.length;
    if (n) {
      if (style === 'pine') { /* 針葉樹は円錐 */ }
      const dm = new THREE.Object3D(), tr = style === 'palm' ? [0.07, 1.5] : style === 'jungle' ? [0.11, 1.1] : [0.09, 0.7];
      const trunkG = new THREE.CylinderGeometry(tr[0] * 0.8, tr[0], tr[1], 6); trunkG.translate(0, tr[1] / 2, 0);
      const crownG = style === 'pine' ? new THREE.ConeGeometry(0.42, 1.3, 7) : style === 'palm' ? new THREE.SphereGeometry(0.62, 8, 5) : style === 'jungle' ? new THREE.IcosahedronGeometry(0.78, 1) : new THREE.SphereGeometry(0.5, 8, 6);
      const trunk = new THREE.InstancedMesh(trunkG, toon(0x8a5a2b), n), crown = new THREE.InstancedMesh(crownG, toon(0xffffff), n);
      const green = style === 'pine' ? [0x2f7a52, 0x3b8c5e] : style === 'palm' ? [0x3fae5a, 0x57c46a] : style === 'jungle' ? [0x2f7f45, 0x256a3a] : [0x4f9a58, 0x62b56a];
      trees.forEach(([c, r], i) => {
        const s = 0.85 + hash(c, r, 3) * 0.5, ry = hash(c, r, 4) * 6.28;
        dm.position.set(c + 0.5 + (hash(c, r, 6) - 0.5) * 0.3, 0, r + 0.5 + (hash(c, r, 7) - 0.5) * 0.3); dm.rotation.set(0, ry, 0); dm.scale.setScalar(s); dm.updateMatrix(); trunk.setMatrixAt(i, dm.matrix);
        dm.position.y = tr[1] + (style === 'pine' ? 0.55 : style === 'palm' ? 0.05 : 0.2) * s; if (style === 'palm') dm.scale.set(s, s * 0.4, s); dm.updateMatrix(); crown.setMatrixAt(i, dm.matrix);
        crown.setColorAt(i, new THREE.Color(green[hash(c, r, 8) < 0.5 ? 0 : 1]));
      });
      group.add(trunk, crown);
    }

    // ホテル・掲示板（町）
    let board = null;
    [[area.hotel, 'HOTEL', 0xfff3d6, 0xe8727a, '#e8727a'], [area.shop, '釣具', 0xdff3ff, 0x4aa3df, '#4aa3df']].forEach(([h, label, wallC, roofC, signC]) => {
      if (!h) return;
      const cx = h.c + h.w / 2, cz = h.r + h.h / 2, g = new THREE.Group();
      const body = part(new THREE.BoxGeometry(h.w, 1.6, h.h), wallC); body.position.set(cx, 0.8, cz); g.add(body);
      const roof = part(new THREE.ConeGeometry(Math.max(h.w, h.h) * 0.78, 1.1, 4), roofC); roof.rotation.y = Math.PI / 4; roof.position.set(cx, 2.15, cz); g.add(roof);
      const door = part(new THREE.BoxGeometry(0.7, 1.0, 0.1), 0x8a5a2b); door.position.set(cx, 0.5, h.r + h.h + 0.03); g.add(door);
      const sc = document.createElement('canvas'); sc.width = 256; sc.height = 96; const sx = sc.getContext('2d');
      sx.fillStyle = signC; sx.fillRect(0, 0, 256, 96); sx.fillStyle = '#fff'; sx.font = 'bold 60px sans-serif'; sx.textAlign = 'center'; sx.fillText(label, 128, 68);
      const sign = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 0.6), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(sc) })); sign.position.set(cx, 1.35, h.r + h.h + 0.04); g.add(sign);
      group.add(g);
    });
    if (area.bulletin) {
      const b = area.bulletin, g = new THREE.Group(); g.position.set(b.c + 0.5, 0, b.r + 0.5);
      [-0.38, 0.38].forEach(x => { const p = part(new THREE.CylinderGeometry(0.05, 0.05, 1.3, 6), 0x8a5a2b); p.position.set(x, 0.65, 0); g.add(p); });
      const mkTex = ad => { const c = document.createElement('canvas'); c.width = 256; c.height = 160; const x = c.getContext('2d');
        x.fillStyle = '#c98a4b'; x.fillRect(0, 0, 256, 160); x.fillStyle = ad ? '#fff176' : '#f6efe0'; x.fillRect(14, 16, 100, 128); x.fillStyle = '#fff'; x.fillRect(132, 16, 110, 128);
        x.fillStyle = '#7a5a2b'; x.font = 'bold 20px sans-serif'; x.fillText(ad ? '大会!' : '', 22, 70); return new THREE.CanvasTexture(c); };
      const texNo = mkTex(false), texAd = mkTex(true), face = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.7, 0.08), new THREE.MeshBasicMaterial({ map: texNo })); face.position.set(0, 1.1, 0); g.add(face);
      const ec = document.createElement('canvas'); ec.width = ec.height = 64; const ex = ec.getContext('2d'); ex.fillStyle = '#ff3b3b'; ex.font = 'bold 60px sans-serif'; ex.textAlign = 'center'; ex.fillText('!', 32, 54);
      const mark = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(ec) })); mark.scale.set(0.7, 0.7, 1); mark.position.set(0, 2.0, 0); g.add(mark);
      group.add(g); board = { face, texNo, texAd, mark, baseY: 2.0 };
    }
    // ワープポイント（光る水晶）
    const wps = area.waypoints.map(w => {
      const g = new THREE.Group(); g.position.set(w.c + 0.5, 0, w.r + 0.5);
      const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.3), new THREE.MeshToonMaterial({ color: 0x31e0ff, emissive: 0x1a90b0, gradientMap: toonGrad })); crystal.scale.y = 1.5; crystal.position.y = 1.1; g.add(crystal);
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.45, 0.6, 24), new THREE.MeshBasicMaterial({ color: 0x31e0ff, transparent: true, opacity: 0.7, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; g.add(ring);
      group.add(g); return { id: w.id, crystal, ring, on: true };
    });
    return { group, board, wps, water };
  }

  // ===== プレイヤー（トゥーン調の3Dキャラ）と竿・リール =====
  const P = { root: null };
  function buildPlayer() {
    const root3 = new THREE.Group(), body = new THREE.Group(); body.position.y = 0.5; root3.add(body);
    const skin = 0xffe0c4, vest = 0xffd36e, pants = 0x3c6fb5, capC = 0xe8727a;
    const mkLeg = x => { const l = new THREE.Group(); l.position.set(x, 0, 0); const m = part(new THREE.CapsuleGeometry(0.085, 0.3, 4, 8), pants); m.position.y = -0.24; l.add(m); const boot = part(new THREE.SphereGeometry(0.1, 8, 6), 0x5a3b22); boot.position.set(0, -0.46, 0.03); boot.scale.set(1, 0.7, 1.3); l.add(boot); body.add(l); return l; };
    P.legL = mkLeg(-0.1); P.legR = mkLeg(0.1);
    const torso = part(new THREE.CapsuleGeometry(0.19, 0.26, 4, 10), vest); torso.position.y = 0.3; body.add(torso); P.torso = torso;
    const belt = part(new THREE.CylinderGeometry(0.2, 0.2, 0.06, 12), 0x5a3b22, { outline: false }); belt.position.y = 0.08; body.add(belt);
    const pack = part(new THREE.BoxGeometry(0.3, 0.26, 0.16), 0x4aa3df); pack.position.set(0, 0.34, -0.24); body.add(pack);   // クーラーボックス
    const head = new THREE.Group(); head.position.y = 0.78; body.add(head); P.head = head;
    const face = part(new THREE.SphereGeometry(0.27, 16, 12), skin); head.add(face);
    const hair = part(new THREE.SphereGeometry(0.285, 16, 12), 0x6b4a2f); hair.position.set(0, 0.02, -0.05); head.add(hair);
    const cap = part(new THREE.SphereGeometry(0.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), capC); cap.position.y = 0.06; head.add(cap);
    const brim = part(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14, 1, false, -Math.PI / 2, Math.PI), capC); brim.rotation.x = 0; brim.position.set(0, 0.08, 0.2); head.add(brim);
    [-0.1, 0.1].forEach(x => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 6), new THREE.MeshBasicMaterial({ color: 0x222233 })); e.position.set(x, -0.02, 0.255); e.scale.set(1, 1.4, 0.6); head.add(e);
      const bl = new THREE.Mesh(new THREE.CircleGeometry(0.045, 10), new THREE.MeshBasicMaterial({ color: 0xff9aa2, transparent: true, opacity: 0.7 })); bl.position.set(x * 1.6, -0.1, 0.245); head.add(bl); });
    const mkArm = x => { const a = new THREE.Group(); a.position.set(x, 0.5, 0); const m = part(new THREE.CapsuleGeometry(0.06, 0.24, 4, 8), vest); m.position.y = -0.16; a.add(m); const hand = part(new THREE.SphereGeometry(0.065, 8, 6), skin); hand.position.y = -0.36; a.add(hand); body.add(a); return a; };
    P.armL = mkArm(-0.26); P.armR = mkArm(0.26);
    // --- 竿とリール ---
    const rod = new THREE.Group(); rod.position.set(0.26, 0.2, 0.12); body.add(rod); P.rod = rod;
    const grip = part(new THREE.CylinderGeometry(0.03, 0.03, 0.4, 8), 0x2b2b3a); grip.rotation.x = Math.PI / 2; grip.position.z = 0.04; rod.add(grip);
    const reel = new THREE.Group(); reel.position.set(0, -0.07, 0.12); rod.add(reel);
    const rb = part(new THREE.CylinderGeometry(0.065, 0.065, 0.1, 14), 0xd8dde6); rb.rotation.z = Math.PI / 2; reel.add(rb);
    const spin = new THREE.Group(); spin.position.set(0.08, 0, 0); reel.add(spin); P.spin = spin;
    const arm = part(new THREE.BoxGeometry(0.02, 0.02, 0.15), 0x9aa4b0, { outline: false }); arm.position.z = 0.075; spin.add(arm);
    const knob = part(new THREE.SphereGeometry(0.03, 8, 6), 0xff5a5a, { outline: false }); knob.position.set(0.02, 0, 0.15); spin.add(knob);
    const N = 7, len = 0.3; P.segs = []; let parent = rod, z = 0.38;
    for (let i = 0; i < N; i++) {
      const s = new THREE.Group(); s.position.z = z; parent.add(s);
      const r0 = lerp(0.024, 0.008, i / N), r1 = lerp(0.024, 0.008, (i + 1) / N), m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 6), toon(i % 2 ? 0x2b2b3a : 0x3a3a52)); m.rotation.x = Math.PI / 2; m.position.z = len / 2; s.add(m);
      P.segs.push(s); parent = s; z = len;
    }
    P.tip = new THREE.Object3D(); P.tip.position.z = len; parent.add(P.tip);
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.34, 16), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.22 })); shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.02; root3.add(shadow); P.shadow = shadow;
    P.body = body; P.root = root3; return root3;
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
  function buildSmallBoat() {
    const g = new THREE.Group();
    const hull = part(new THREE.CapsuleGeometry(0.34, 0.9, 4, 10), 0xa0652b); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.55); g.add(hull);
    const inner = part(new THREE.CapsuleGeometry(0.24, 0.75, 4, 8), 0xc98a4b, { outline: false }); inner.rotation.x = Math.PI / 2; inner.position.y = 0.08; inner.scale.set(1, 1, 0.5); g.add(inner);
    const seat = part(new THREE.BoxGeometry(0.5, 0.05, 0.12), 0x6a4020); seat.position.set(0, 0.17, -0.1); g.add(seat);
    return g;
  }
  function buildBigBoat() {
    const g = new THREE.Group();
    const hull = part(new THREE.CapsuleGeometry(1.1, 3.4, 4, 12), 0xe9eef5); hull.rotation.x = Math.PI / 2; hull.scale.set(1, 1, 0.6); g.add(hull);
    const stripe = part(new THREE.CapsuleGeometry(1.12, 3.4, 4, 12), 0x2f7fd0, { outline: false }); stripe.rotation.x = Math.PI / 2; stripe.scale.set(1, 1, 0.12); stripe.position.y = -0.25; g.add(stripe);
    const cabin = part(new THREE.BoxGeometry(1.3, 0.9, 1.0), 0xff8a5c); cabin.position.set(0, 0.95, -0.9); g.add(cabin);
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.35), new THREE.MeshBasicMaterial({ color: 0xbfe6ff })); win.position.set(0, 1.0, -0.39); win.rotation.y = Math.PI; g.add(win);
    const mast = part(new THREE.CylinderGeometry(0.04, 0.04, 1.6, 6), 0x888fa0); mast.position.set(0, 1.9, -0.9); g.add(mast);
    return g;
  }

  // ===== 釣りの小物（ルアー・ライン・水しぶき・魚影・狙い）=====
  const fx = {};
  function buildFx() {
    const lure = new THREE.Group(); lure.add(part(new THREE.SphereGeometry(0.07, 8, 6), 0xff5a5a, { ol: 1.15 }));
    const tail = part(new THREE.ConeGeometry(0.05, 0.14, 6), 0xdfe6ee, { outline: false }); tail.rotation.x = Math.PI / 2; tail.position.z = -0.1; lure.add(tail); fx.lure = lure;
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3));
    fx.line = new THREE.Line(lg, new THREE.LineBasicMaterial({ color: 0xffffff })); fx.line.frustumCulled = false; fx.lineN = 16;
    const ringG = new THREE.RingGeometry(0.2, 0.28, 24); ringG.rotateX(-Math.PI / 2);
    fx.splash = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, side: THREE.DoubleSide }));
    fx.aim = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    const sg = new THREE.CircleGeometry(0.5, 16); sg.rotateX(-Math.PI / 2); sg.scale(1.6, 1, 0.7);
    fx.fish = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x14305a, transparent: true, opacity: 0.5 }));
    [fx.lure, fx.line, fx.splash, fx.aim, fx.fish].forEach(o => { o.visible = false; scene.add(o); });
    // 水中を泳ぐ魚影（なんとなく見える程度に薄く）
    fx.shoal = [];
    for (let i = 0; i < 14; i++) { const m = new THREE.Mesh(sg, new THREE.MeshBasicMaterial({ color: 0x14305a, transparent: true, opacity: 0.22 })); m.visible = false; m.userData = { a: Math.random() * 6.28, d: 2 + Math.random() * 11, s: 0.25 + Math.random() * 0.45, sp: 0.2 + Math.random() * 0.5, ph: Math.random() * 6 }; scene.add(m); fx.shoal.push(m); }
  }

  // ===== 空・光（時刻と天気）=====
  const KEYS = [ // 時刻, 空色, 太陽色, 太陽の強さ, 環境光の強さ
    [0, 0x0d1530, 0x7788ff, 0.25, 0.55], [5, 0x141c40, 0x8899ff, 0.3, 0.55], [6.5, 0xf2a98c, 0xffb27a, 0.7, 0.75], [8, 0x8fd3f4, 0xffffff, 1.0, 0.85],
    [15.5, 0x8fd3f4, 0xffffff, 1.0, 0.85], [17.5, 0xf7a86a, 0xffa860, 0.85, 0.75], [19, 0x2a2f62, 0x9aa5ff, 0.35, 0.6], [21, 0x0d1530, 0x7788ff, 0.25, 0.55], [24, 0x0d1530, 0x7788ff, 0.25, 0.55]];
  const cA = new THREE.Color(), cB = new THREE.Color();
  function sky(clock, weather) {
    let i = 0; while (i < KEYS.length - 2 && clock >= KEYS[i + 1][0]) i++;
    const a = KEYS[i], b = KEYS[i + 1], t = Math.min(1, Math.max(0, (clock - a[0]) / (b[0] - a[0])));
    const skyC = cA.set(a[1]).lerp(cB.set(b[1]), t).clone(), sunC = new THREE.Color(a[2]).lerp(new THREE.Color(b[2]), t);
    let sunI = lerp(a[3], b[3], t), amb = lerp(a[4], b[4], t);
    if (weather === 'cloudy') { skyC.lerp(new THREE.Color(0x9aa4ad), 0.55); sunI *= 0.7; }
    if (weather === 'rainy') { skyC.lerp(new THREE.Color(0x6a7684), 0.75); sunI *= 0.5; amb *= 0.9; }
    return { skyC, sunC, sunI: sunI * 0.55, amb: amb * 0.52 };   // トゥーンは明るく出やすいので控えめに
  }

  // ===== 初期化・更新 =====
  R3.init = function (canvas) {
    if (!THREE) return false;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    renderer.setClearColor(0x8fd3f4);
    scene = new THREE.Scene(); scene.fog = new THREE.Fog(0x8fd3f4, 22, 80);
    camera = new THREE.PerspectiveCamera(58, 1, 0.1, 200);
    hemi = new THREE.HemisphereLight(0xffffff, 0x88aa88, 0.85); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffffff, 1.0); sun.position.set(-8, 14, 6); scene.add(sun);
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
    buildPlayer(); scene.add(P.root); buildFx();
    const rg = new THREE.BufferGeometry(), rp = new Float32Array(700 * 3); for (let i = 0; i < rp.length; i += 3) { rp[i] = (Math.random() - .5) * 40; rp[i + 1] = Math.random() * 20; rp[i + 2] = (Math.random() - .5) * 40; }
    rg.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain = new THREE.Points(rg, new THREE.PointsMaterial({ color: 0xbfd8ff, size: 0.08, transparent: true, opacity: 0.8 })); rain.visible = false; rain.frustumCulled = false; scene.add(rain);
    R3.boats = {}; R3.ready = true; return true;
  };
  R3.resize = function (w, h, dpr) { if (!R3.ready) return; renderer.setPixelRatio(dpr || 1); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
  R3.camForward = () => ({ x: Math.sin(cam.yaw), y: Math.cos(cam.yaw) });
  R3.orbit = (dyaw, dpitch) => { cam.yaw += dyaw; cam.pitch = Math.min(1.3, Math.max(-0.08, cam.pitch + (dpitch || 0))); };

  const tmp = new V3(), tipPos = new V3(), lurePos = new V3(), camTarget = new V3(), lookAt = new V3();

  function showArea(area, game) {
    if (curArea && areaViews[curArea.id]) scene.remove(areaViews[curArea.id].group);
    const v = areaViews[area.id] || (areaViews[area.id] = buildTerrain(area));
    scene.add(v.group); curArea = area;
    Object.values(R3.boats).forEach(b => { scene.remove(b); }); R3.boats = {};
    cam.yaw = Math.atan2(game.face.x, game.face.y); cam.pitch = 0.42; cam.init = false;
  }

  R3.render = function (game, state, t, dt) {
    if (!R3.ready) return;
    const area = game.area, fs = game.fs;
    if (curArea !== area) showArea(area, game);
    const view = areaViews[area.id];

    // --- 時刻・天気 ---
    const sk = sky(state.clock, state.weather); renderer.setClearColor(sk.skyC); scene.fog.color.copy(sk.skyC);
    sun.color.copy(sk.sunC); sun.intensity = sk.sunI; hemi.intensity = sk.amb; hemi.groundColor.copy(sk.skyC).multiplyScalar(0.5);
    view.water.position.y = Math.sin(t * 1.3) * 0.015;
    (view.water.userData.waves || []).forEach(w => { const o = w.userData.speed; w.material.map.offset.set(t * o[0], t * o[1]); w.position.y = 0.012 + Math.sin(t * 1.3) * 0.015; });
    // 空: カメラに追従。時刻で色が変わる。太陽は昼に高く、夕方に低く
    skyDome.position.copy(camera.position);
    const night = state.clock < 6 || state.clock >= 19, dayT = Math.min(1, Math.max(0, (state.clock - 6) / 13)), ang = dayT * Math.PI;
    skyU.horizon.value.copy(sk.skyC).lerp(new THREE.Color(0xffffff), night ? 0.05 : 0.45); skyU.top.value.copy(sk.skyC).multiplyScalar(night ? 0.55 : 0.78).lerp(new THREE.Color(0x3a7fd0), night ? 0 : 0.35);
    scene.fog.color.copy(skyU.horizon.value); renderer.setClearColor(skyU.horizon.value);
    sunSprite.visible = !night && state.weather !== 'rainy'; sunSprite.position.set(camera.position.x - Math.cos(ang) * 110, camera.position.y + Math.sin(ang) * 80 + 8, camera.position.z - 60); sunSprite.material.color.copy(sk.sunC);
    clouds.forEach(c => { const u = c.userData; u.a += 0.004 * dt; c.position.set(camera.position.x + Math.cos(u.a) * u.d, camera.position.y + u.y - 6, camera.position.z + Math.sin(u.a) * u.d); c.material.opacity = state.weather === 'sunny' ? 0.92 : 1; c.material.color.copy(night ? new THREE.Color(0x44507a) : state.weather === 'rainy' ? new THREE.Color(0x8a94a2) : new THREE.Color(0xffffff)); c.visible = true; });

    // --- 掲示板・ワープポイント ---
    if (view.board) { view.board.face.material.map = state.ad ? view.board.texAd : view.board.texNo; view.board.mark.visible = !!state.ad; view.board.mark.position.y = view.board.baseY + Math.sin(t * 6) * 0.1; }
    view.wps.forEach((w, i) => { const on = state.waypoints.includes(w.id); w.crystal.rotation.y = t * 1.5; w.crystal.position.y = 1.1 + Math.sin(t * 2 + i) * 0.1;
      if (on !== w.on) { w.on = on; w.crystal.material.color.set(on ? 0x31e0ff : 0x9aa4ad); w.crystal.material.emissive.set(on ? 0x1a90b0 : 0x222222); w.ring.material.color.set(on ? 0x31e0ff : 0x9aa4ad); } });

    // --- ボート ---
    const wantIds = new Set();
    game.boats.forEach(b => { wantIds.add(b.id); let m = R3.boats[b.id]; if (!m) { m = R3.boats[b.id] = buildSmallBoat(); scene.add(m); } m.position.set(b.x * U, WATER_Y + 0.12 + Math.sin(t * 1.6 + b.x) * 0.03, b.y * U); if (game.boat !== b) m.rotation.y += 0; else m.rotation.y = Math.atan2(game.face.x, game.face.y); });
    if (area.bigBoat && game.big) { let m = R3.boats.__big; if (!m) { m = R3.boats.__big = buildBigBoat(); scene.add(m); } m.visible = true; wantIds.add('__big'); m.position.set(area.bigBoat.x * U, WATER_Y + 0.3 + Math.sin(t * 1.1) * 0.05, area.bigBoat.y * U); m.rotation.y = Math.atan2(game.face.x, game.face.y); }
    else if (R3.boats.__big) R3.boats.__big.visible = false;

    // --- バイク（乗っているときは一緒に動く。降りたらその場／ホテルの横に止まる）---
    if (!R3.bike) { R3.bike = buildBike(); scene.add(R3.bike); }
    const park = game.bikePark[area.id] || (area.bike && { x: area.bike.x, y: area.bike.y, yaw: Math.PI }), bk = R3.bike;
    bk.visible = !!state.ownedBike && (game.riding || !!park);
    if (bk.visible) { if (game.riding) { bk.position.set(game.x * U, 0, game.y * U); bk.rotation.y = P.root.rotation.y; } else { bk.position.set(park.x * U, 0, park.y * U); bk.rotation.y = park.yaw; } }
    // --- プレイヤー ---
    const fyaw = Math.atan2(game.face.x, game.face.y), px = game.x * U, pz = game.y * U;
    const onBoat = !!game.boat, groundY = game.big ? 0.3 : onBoat ? WATER_Y + 0.2 : (area.tileAtPx(game.x, game.y) === 'd' ? 0.06 : 0);
    P.root.position.set(px, groundY, pz);
    P.root.rotation.y += angDiff(P.root.rotation.y, fyaw) * Math.min(1, 14 * dt);
    const moving = !!game.moving && !game.big, ph = t * 11;
    P.legL.rotation.x = moving && !onBoat ? Math.sin(ph) * 0.8 : 0; P.legR.rotation.x = moving && !onBoat ? -Math.sin(ph) * 0.8 : 0;
    P.body.position.y = 0.5 + (moving && !onBoat ? Math.abs(Math.sin(ph)) * 0.05 : Math.sin(t * 2) * 0.008) - (onBoat || game.big ? 0.12 : 0);
    P.armL.rotation.x = moving && !onBoat ? Math.sin(ph) * 0.7 : 0.1;
    P.head.rotation.y = Math.sin(t * 0.7) * 0.05;
    if (onBoat || game.big) { P.legL.rotation.x = P.legR.rotation.x = -1.2; }
    if (game.riding) { P.legL.rotation.x = P.legR.rotation.x = -0.9; P.body.position.y = 0.55; P.armL.rotation.x = -0.9; P.armR.rotation.x = -0.9; }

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
    else if (phase === 'fight') { rodX = -0.95; bend = 0.25 + 0.75 * Math.min(1, Math.max(0, fs.tension)) + Math.sin(t * 25) * 0.03 * (fs.mode === 'run' ? 1 : 0.3); armX = -1.25; }
    P.rod.rotation.x += (rodX - P.rod.rotation.x) * Math.min(1, 18 * dt);
    P.armR.rotation.x += (armX - P.armR.rotation.x) * Math.min(1, 18 * dt);
    P.segs.forEach((s, i) => { s.rotation.x += ((bend / N) * (0.6 + i * 0.12) - s.rotation.x) * Math.min(1, 18 * dt); });
    P.spin.rotation.x += (fishing ? (game.reelV || 0) : 0) * Math.PI * 2 * dt;     // リールのハンドルが回る
    // 水から遠いときは竿をしまって、両腕を大きく振って歩く/走る
    const stow = !!game.farWater && !fishing && !onBoat && !game.big;
    P.rod.visible = !stow;
    if (stow && !game.riding) { const sw = moving ? Math.sin(ph) * (game.moving ? 1.0 : 0) : 0; P.armL.rotation.x = sw; P.armR.rotation.x = -sw; }
    P.root.updateMatrixWorld(true); P.tip.getWorldPosition(tipPos);

    { const bt = root.GameData.BAITS.find(b => b.id === state.bait); if (bt && bt.hex && fx.lureHex !== bt.hex) { fx.lureHex = bt.hex; fx.lure.children[0].children[0].material.color.set(bt.hex); } }
    fx.lure.visible = fx.line.visible = fishing;
    fx.fish.visible = phase === 'fight';
    if (fishing) {
      const dist = (phase === 'fight' ? fs.fishDist : fs.dist), cd = game.castDir;
      const land = tmp.set((game.x + cd.x * dist * T) * U, WATER_Y + 0.05 + Math.sin(t * 4) * 0.015, (game.y + cd.y * dist * T) * U);
      if (u < 0.3) lurePos.copy(tipPos).y -= 0.25;
      else if (u < 0.8) { const s = (u - 0.3) / 0.5, e = s * s * (3 - 2 * s); lurePos.lerpVectors(tipPos, land, e); lurePos.y += Math.sin(Math.PI * s) * 2.4; }
      else lurePos.copy(land);
      if (u >= 0.8 && splashT < -1) splashT = t;
      fx.lure.position.copy(lurePos); fx.lure.rotation.y = fyaw;
      const pos = fx.line.geometry.attributes.position, sag = phase === 'fight' ? (1 - Math.min(1, fs.tension * 1.2)) * 0.25 : (u < 0.8 ? 0.15 : 0.5);
      for (let i = 0; i < fx.lineN; i++) { const k = i / (fx.lineN - 1); pos.setXYZ(i, lerp(tipPos.x, lurePos.x, k), lerp(tipPos.y, lurePos.y, k) - Math.sin(Math.PI * k) * sag * Math.max(0.3, Math.min(3, tipPos.distanceTo(lurePos) * 0.2)), lerp(tipPos.z, lurePos.z, k)); }
      pos.needsUpdate = true;
      const sp = t - splashT; fx.splash.visible = sp >= 0 && sp < 0.7 || phase === 'fight';
      if (fx.splash.visible) { const k = phase === 'fight' ? (t * 1.5) % 1 : sp / 0.7; fx.splash.position.set(lurePos.x, WATER_Y + 0.03, lurePos.z); fx.splash.scale.setScalar(0.6 + k * 2.2); fx.splash.material.opacity = (1 - k) * 0.85; }
      if (phase === 'fight') { fx.fish.position.set(lurePos.x, WATER_Y + 0.02, lurePos.z); const r = 0.6 + 0.8 * (fs.size - fs.fish.size[0]) / (fs.fish.size[1] - fs.fish.size[0] || 1); fx.fish.scale.setScalar(r); fx.fish.rotation.y = Math.atan2(cd.x, cd.y) + Math.sin(t * 9) * 0.5; }
    } else fx.splash.visible = false;
    fx.shoal.forEach(m => { const u2 = m.userData; u2.a += u2.sp * dt * 0.5; const x = px + Math.cos(u2.a) * u2.d, z = pz + Math.sin(u2.a * 1.3 + u2.ph) * u2.d;
      const wet = area.isWaterPx(x * T, z * T); m.visible = wet && !onBoat === wet; if (!wet) { m.visible = false; return; }
      m.visible = true; m.position.set(x, WATER_Y - 0.05, z); m.scale.setScalar(u2.s * (1 + 0.1 * Math.sin(t * 3 + u2.ph))); m.rotation.y = -u2.a * 1.3 - Math.PI / 2; });
    fx.aim.visible = phase === 'idle' && !!game.aim;
    if (fx.aim.visible) { fx.aim.position.set(game.aim.x * U, WATER_Y + 0.04, game.aim.y * U); fx.aim.scale.setScalar(1 + Math.sin(t * 5) * 0.12); }

    // --- 背後からのカメラ ---
    // カメラは勝手に回らない。注視点（キャラの胸あたり）だけをなめらかに追う。向きはドラッグ/Q・Eの入力どおりに即反映
    camTarget.set(px, groundY + 1.15, pz);
    if (!cam.init) { cam.pivot.copy(camTarget); cam.init = true; } else cam.pivot.lerp(camTarget, 1 - Math.exp(-14 * dt));
    const cp = Math.cos(cam.pitch), sp2 = Math.sin(cam.pitch), fx0 = Math.sin(cam.yaw), fz0 = Math.cos(cam.yaw);
    let dist = cam.dist * (phase === 'fight' ? 0.92 : 1);
    for (let k = 0; k < 10; k++) { // 建物・木・地面に埋まるときは手前に寄る
      const cx = cam.pivot.x - fx0 * cp * dist, cz = cam.pivot.z - fz0 * cp * dist, cy = cam.pivot.y + sp2 * dist, ch = area.tileAt(Math.floor(cx), Math.floor(cz));
      if (cy > groundY + 0.35 && ch !== '#' && ch !== 'h' && ch !== 'b' && ch !== 'g') break; dist = Math.max(1.3, dist - 0.5);
    }
    camera.position.set(cam.pivot.x - fx0 * cp * dist, Math.max(groundY + 0.35, cam.pivot.y + sp2 * dist), cam.pivot.z - fz0 * cp * dist);
    camera.lookAt(cam.pivot.x, cam.pivot.y + 0.1, cam.pivot.z);

    // --- 雨 ---
    rain.visible = state.weather === 'rainy';
    if (rain.visible) { const a = rain.geometry.attributes.position; for (let i = 0; i < a.count; i++) { let y = a.getY(i) - 16 * dt; if (y < 0) y += 20; a.setY(i, y); } a.needsUpdate = true; rain.position.set(camera.position.x, camera.position.y - 6, camera.position.z); }

    renderer.render(scene, camera);
  };

  root.GameRender3D = R3;
})(typeof window !== 'undefined' ? window : globalThis);
