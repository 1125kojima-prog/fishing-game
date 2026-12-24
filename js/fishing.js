// ルアー釣りの状態機械。DOM非依存。
// idle → retrieve（リールを巻いて誘う）→ fight（掛かった魚とやり取り）→ done
// 入力は v = リールを回す速さ（回転/秒）だけ。
(function (root) {
  const C = root.GameCore || require('./core.js');
  const RETRIEVE_TILES = 0.7; // 1回転で巻き取る距離（誘い中）
  const FIGHT_TILES = 1.0;    // 1回転で寄せる距離（ファイト中）
  const DANGER_LIMIT = 0.8;   // 危険ゾーンに居続けて切れるまでの猶予(秒)
  const BITE_RATE = 0.35;     // 1秒あたりの基本アタリ確率

  const vmax = rod => 1.0 + 0.25 * rod.power;
  // 道具のレア度による「ファイトのラクさ」0〜1（竿とリールのレア度の合計で決まる）
  const RAR_LV = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 };
  const ease = fs => ((RAR_LV[fs.rod && fs.rod.rarity] || 0) + (RAR_LV[fs.reel && fs.reel.rarity] || 0)) / 8; // これ以上速く巻くとテンションが危険
  // ---- 難しさ: 「魚のレア度 − 道具のレア度」の差で決める（issue #6）----
  // 魚が道具より上（差が大きい）ほど、暴れる引きが強く・長く、テンションが上がりやすく、切れやすい。道具が魚と同じか上なら、これまでどおり優しい。
  // 釣り上げるまでの時間は、魚のレア度が高いほど長くなる（道具がよいほど短くできる）。数字は simulator（tests / 作業メモ）で合わせた出発点
  const TUNE = { runPull: 0.2, runTension: 0.8, runLen: 0.2, calmCut: 0.1, weight: 0.2, burst: 1, escape: 0.9, slip: 5, slipTh: 0.1, calmTension: 1.2, runLoad: 1.6, runLoadAt: 0.25, nushiRuns: 2, nushiRunLen: 1.6, tilt: 0.25, latMin: 0.4, latFull: 3, latRange: 4, latSpeed: 1.5, nushiFlip: 0.6, rootMinDiff: 2, rootHard: 4, rootChance: 0.3, rootChanceHard: 0.12, rootMax: 2, rootWarn: 1.8, rootNeed: 0.8, rootFast: 0.6, rootLoad: 0.75, rootPull: 0.3, rootSpike: 0.3, rootPry: 1, rootHole: 3, rootBack: 0.5, rootTension: 0.25, rootLat: 1.4 };   // 根潜り: 根魚（reef）か難しい魚（difficulty>=rootHard）が暴れ始めるときに rootChance(Hard) で予告→rootWarn 秒の間に、rootFast 以上の速さで合計 rootNeed 秒巻けば引き剥がせる（テンション +rootSpike、距離 -rootPry）。逃すと rootHole 秒は巻けず、その間テンションは rootTension へ下がり、距離が毎秒 rootBack 戻る。1回のファイトで最大 rootMax 回
     // 左右の走り: 竿を逆に倒すと引き・テンション -tilt、同じ向きだと +tilt。弱い魚（difficulty 1）は latMin 倍、latFull 以上で満額。latRange は魚の横ぶれ（タイル）。主の大暴れは nushiFlip の確率で途中で向きが変わる
     // 主は最初の nushiRuns 回、いちばん強く・nushiRunLen 倍長く暴れる（#20）   // burst: 暴れるたびの引きの強さのばらつき（手ごわい魚ほど大きい。これで「ときどき釣れる」になる）
  const fishLv = fs => RAR_LV[fs.fish && fs.fish.rarity] || 0;
  const gearLv = fs => ((RAR_LV[fs.rod && fs.rod.rarity] || 0) + (RAR_LV[fs.reel && fs.reel.rarity] || 0)) / 2;   // 0〜4
  const hardness = fs => Math.max(0, Math.min(1, (fishLv(fs) - gearLv(fs)) / 4));                                  // 0〜1
  // 巻くのをやめて待つ作戦への効き目（0〜1）。魚のレア度が高いほど、道具との差が同じでも強く効く
  const grip = fs => hardness(fs) * (0.25 + 0.75 * fishLv(fs) / 4);
  const weight = fs => 1 + TUNE.weight * fishLv(fs) / 4 * (1 - 0.5 * ease(fs));                                    // 巻いて寄せるときの重さ
  const create = () => ({ phase: 'idle' });
  const latK = fish => TUNE.latMin + (1 - TUNE.latMin) * Math.max(0, Math.min(1, (fish.difficulty - 1) / (TUNE.latFull - 1)));
  // 走る向き用の乱数。rng を使うと既存の乱数列がずれてバランステストが変わるので、サイズと回数から決める
  const coin = fs => { const x = Math.sin(fs.size * 12.9898 + (fs.runN = (fs.runN || 0) + 1) * 78.233) * 43758.5453; return x - Math.floor(x); };
  const EDGE = { from: 0.3, to: 0.45 };   // 表示用: 適正(0.5)からのずれが from を超えると「端に近い」感じが出始め、to（約0.95/0.05）で最大
  const edge = t => Math.max(0, Math.min(1, (Math.abs(t - 0.5) - EDGE.from) / (EDGE.to - EDGE.from)));
  const lureDist = fs => fs.phase === 'fight' ? fs.fishDist : fs.dist;

  function begin(fs, state, dist) {
    Object.assign(fs, { phase: 'retrieve', dist, rod: C.rodOf(state), reel: C.reelOf(state),
      bait: C.byId(root.GameData.BAITS, state.bait), result: null, msg: '', mode: 'calm', nibble: null, peck: null, peckSeq: 0, coolT: 0 });
  }
  function cancel(fs) { fs.phase = 'done'; fs.result = { type: 'cancel' }; }

  // 誘い方の良し悪し。ルアーは一定の速さで巻く、餌は止めて待つのが効く。
  function biteFactor(bait, v) {
    if (bait.kind === 'lure') return v < 0.5 ? 0.5 : v <= 1.6 ? 1.4 : 0.3;
    return v < 0.5 ? 1.4 : v <= 1.2 ? 0.8 : 0.3;
  }


  // ---- アタリの駆け引き（#7）: 魚影が寄る → つつく（1〜2回）→ 食う。「食う」の間だけ あわせる と掛かる ----
  const PRE = { min: 0.5, span: 0.5 };   // 前アタリ（ウキ・竿がかすかにふるえる）の長さ（秒）
  const BITE_WIN = 0.6;   // あわせを受け付ける基準の秒数
  // 魚ごとに ±2割くらい（レアほど短い）、道具のレア度が高いほど最大3割広い
  const biteWindow = (fish, rod, reel) => BITE_WIN * (1.2 - 0.1 * fishLv({ fish })) * (1 + 0.075 * gearLv({ rod, reel }));
  function startNibble(fs, fish, rng) {
    const taps = 1 + Math.floor(rng() * 2), seq = [{ k: 'near', t: 1.0 + rng() }, { k: 'pre', t: PRE.min + rng() * PRE.span }];
    for (let i = 0; i < taps; i++) { seq.push({ k: 'tap', t: 0.25 }); seq.push({ k: 'gap', t: 0.5 + rng() * 0.7 }); }
    seq.push({ k: 'bite', t: biteWindow(fish, fs.rod, fs.reel) });
    fs.nibble = { fish, size: fs.shoal ? fs.shoal.size : C.rollSize(fish, rng, Math.max(fs.jiai ? C.JIAI.up : 0, fs.offshore ? C.SHOAL.offUp : 0)), seq, i: 0, t: seq[0].t };
    if (fs.shoal) { fs.shoal.taken = true; fs.shoal = null; }   // 食いついた魚影は仕掛けへ寄る。もとの影は別の場所へ移る
    fs.peck = 'near'; fs.msg = '';   // アタリは文字では教えない（ウキ・竿・手ごたえで見分ける）
  }
  function nibbleStep(fs, dt) {
    const n = fs.nibble; n.t -= dt;
    while (n.t <= 0 && fs.nibble) {
      n.i++;
      if (n.i >= n.seq.length) { fs.nibble = null; fs.peck = null; fs.coolT = 2; fs.msg = 'あわせ遅れ…魚は逃げた。もう一度誘おう'; return; }
      const e = n.seq[n.i]; n.t += e.t; fs.peck = e.k; fs.msg = '';
      if (e.k === 'tap' || e.k === 'bite') fs.peckSeq++;
    }
  }
  // あわせる。食う時間なら魚が掛かる。早すぎると逃げる。何もいない時は何も起きない。
  function strike(fs, rng = Math.random) {
    if (fs.phase !== 'retrieve' || !fs.nibble) return 'none';
    fs.strikeSeq = (fs.strikeSeq || 0) + 1;   // 竿をあおる動きの合図（見た目が数の変化を見る）
    if (fs.peck === 'bite') {
      const { fish, size } = fs.nibble; fs.nibble = null; fs.peck = null;
      Object.assign(fs, { phase: 'fight', fish, size, fishDist: fs.dist, maxDist: fs.dist + 3 * (1 - TUNE.escape * grip({ fish, rod: fs.rod, reel: fs.reel })), tension: 0.5, danger: 0, mode: 'calm', modeT: 2 + rng() * 2, burst: 0, runDir: 0, lat: 0, flipT: 0, tilt: 0, root: null, rootN: 0, msg: 'ヒット！ まわして寄せろ！' });
      return 'hit';
    }
    fs.nibble = null; fs.peck = null; fs.coolT = 2; fs.msg = 'あわせが早すぎた！ 魚は逃げた。もう一度誘おう'; return 'early';
  }

  function update(fs, state, v, dt, rng = Math.random) {
    if (fs.phase === 'retrieve') {
      fs.dist -= v * RETRIEVE_TILES * (fs.reel ? fs.reel.gear : 1) * dt;
      if (fs.coolT > 0) fs.coolT -= dt;
      if (fs.dist <= 0.5) { fs.nibble = null; fs.peck = null; fs.phase = 'done'; fs.result = { type: 'none' }; }
      else if (fs.nibble) nibbleStep(fs, dt);
      else if (fs.dist > 1.5 && fs.coolT <= 0 && rng() < BITE_RATE * biteFactor(fs.bait, v) * (fs.jiai ? C.JIAI.bite : 1) * (fs.shoal ? C.SHOAL.bite : 1) * dt) startNibble(fs, fs.shoal ? fs.shoal.fish : C.rollFish(state, rng), rng);
    } else if (fs.phase === 'fight') {
      const rt = fs.root; if (rt && rt.s === 'hole') v = 0;   // 根に入られている間は巻けない
      const { fish, rod } = fs, reel = fs.reel || { gear: 1, drag: 0 }, ratio = v / (vmax(rod) * (1 + reel.drag));
      const sizeK = 0.8 + 0.4 * (fs.size - fish.size[0]) / (fish.size[1] - fish.size[0]);
      const ez = ease(fs), big = Math.max(0, Math.min(1, (fs.size - fish.size[0]) / (fish.size[1] - fish.size[0] || 1)));
      const hard = hardness(fs), burst = 1 + TUNE.burst * hard * (fs.burst || 0);   // fs.burst: -1〜1（暴れが始まるたびに決まる）
      const kt = 1 + TUNE.tilt * latK(fish) * (fs.mode === 'run' ? (fs.tilt || 0) * (fs.runDir || 0) : 0);   // 竿の倒し: 魚と逆なら <1、同じ向きなら >1
      const pull = (fs.mode === 'run' ? kt * Math.max(0.15, 0.35 + 0.18 * fish.difficulty - 0.04 * rod.power) * sizeK * (1 + TUNE.runPull * hard) * burst * (1 + TUNE.slip * grip(fs) * (1 - Math.min(1, ratio / (0.25 + TUNE.slipTh * grip(fs)))))
                                     : 0.05 * fish.difficulty) * (1 - ez * (0.12 + 0.3 * big)) + (rt ? (rt.s === 'warn' ? TUNE.rootPull : TUNE.rootBack) : 0);   // レアな道具ほど、大物の引きに負けない
      fs.fishDist = Math.max(0, fs.fishDist + (pull - v * FIGHT_TILES * reel.gear / weight(fs)) * dt);
      // tension: 0=たるみすぎ(青) / 0.5=ちょうどいい / 1=巻きすぎ(赤)。どちらの端でもラインが切れる
      let target = fs.mode === 'run' ? kt * (0.3 + 0.45 * ratio * (1 + TUNE.runTension * hard * sizeK) + TUNE.runLoad * hard * sizeK * Math.min(1, ratio / TUNE.runLoadAt)) * (1 + 0.03 * fish.difficulty) * (1 - 0.15 * ez) : 0.62 * ratio * (1 + TUNE.calmTension * hard);   // 手ごわい魚ほど、落ち着いている間も速巻きでテンションが上がる（#13）
      if (rt) target = rt.s === 'warn' ? target + TUNE.rootLoad * ratio : TUNE.rootTension;
      fs.tension += (target - fs.tension) * Math.min(1, 1.6 * dt); // ゲージはゆっくり動く
      // 端に触れても少しの間は猶予がある（約0.8秒続いたら切れる）
      const inDanger = fs.tension > 0.95 || fs.tension < 0.05;
      fs.danger = Math.max(0, fs.danger + (inDanger ? dt : -dt * 0.5));
      if (rt) {
        rt.t += dt;
        if (rt.s === 'warn') {
          rt.pry = Math.max(0, rt.pry + (ratio >= TUNE.rootFast ? dt : -dt * 0.5));
          if (rt.pry >= TUNE.rootNeed) { fs.root = null; fs.rootWon = (fs.rootWon || 0) + 1; fs.tension = Math.min(1, fs.tension + TUNE.rootSpike); fs.fishDist = Math.max(0, fs.fishDist - TUNE.rootPry); fs.mode = 'calm'; fs.modeT = 2; }
          else if (rt.t >= TUNE.rootWarn) { rt.s = 'hole'; rt.t = 0; fs.mode = 'calm'; fs.modeT = TUNE.rootHole; }
        } else { fs.fishDist = Math.min(fs.fishDist, fs.maxDist * 0.95); if (rt.t >= TUNE.rootHole) { fs.root = null; fs.mode = 'calm'; fs.modeT = 2; } }
      } else fs.modeT -= dt;
      fs.lat = (fs.lat || 0) + ((fs.root ? fs.root.dir * TUNE.latRange * TUNE.rootLat : fs.mode === 'run' ? (fs.runDir || 0) * TUNE.latRange * latK(fish) : 0) - (fs.lat || 0)) * Math.min(1, TUNE.latSpeed * dt);
      if (fs.flipT > 0 && (fs.flipT -= dt) <= 0) fs.runDir = -fs.runDir;
      if (!fs.root && fs.modeT <= 0) {
        fs.mode = fs.mode === 'calm' ? 'run' : 'calm'; fs.burst = fs.mode === 'run' ? rng() * 2 - 1 : 0; if (fs.mode === 'run') fs.runDir = coin(fs) < 0.5 ? -1 : 1;
        fs.modeT = fs.mode === 'run' ? (1 + rng()) * (1 + TUNE.runLen * hard) : (2.5 + rng() * 2) * (1 - TUNE.calmCut * hard);
        if (fs.mode === 'run' && fish.nushi && (fs.bigRuns || 0) < TUNE.nushiRuns) { fs.bigRuns = (fs.bigRuns || 0) + 1; fs.burst = 1; fs.modeT *= TUNE.nushiRunLen; if (coin(fs) < TUNE.nushiFlip) fs.flipT = fs.modeT * (0.35 + 0.3 * coin(fs)); }
        if (fs.mode === 'run' && (fs.rootN || 0) < TUNE.rootMax && fish.difficulty >= TUNE.rootMinDiff && (fish.reef || fish.difficulty >= TUNE.rootHard) && coin(fs) < (fish.reef ? TUNE.rootChance : TUNE.rootChanceHard)) { fs.rootN = (fs.rootN || 0) + 1; fs.root = { s: 'warn', t: 0, pry: 0, dir: fs.runDir }; }   // 根潜りの予告（暴れが始まるときに判定）
      }
      fs.msg = fs.root ? (fs.root.s === 'warn' ? '根に潜る！ 一気に巻け！' : '根に入られた…待て') : fs.mode === 'run' ? '暴れてる！ ゆっくり！' : '今だ！ 巻け！';   // 根潜りは普段と逆（予告は速巻きが正解、根の中は巻けない）なので先に見る
      // レアな道具ほど、切れるまでの猶予が長い
      if (fs.danger > DANGER_LIMIT * (1 + 0.9 * ez)) { fs.phase = 'done'; fs.result = { type: fs.tension >= 0.5 ? 'break' : 'slack' }; }
      else if (fs.fishDist >= fs.maxDist) { fs.phase = 'done'; fs.result = { type: 'escape' }; }
      else if (fs.fishDist <= 0.5) { fs.phase = 'done'; fs.result = { type: 'caught', fish, size: fs.size }; }
    }
  }

  root.GameFishing = { grip, create, begin, cancel, update, strike, biteWindow, vmax, edge, EDGE, lureDist, biteFactor, ease, hardness, gearLv, fishLv, weight, TUNE };
  if (typeof module !== 'undefined') module.exports = root.GameFishing;
})(typeof window !== 'undefined' ? window : globalThis);
