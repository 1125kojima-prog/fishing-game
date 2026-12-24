// 効果音（WebAudio で合成。素材ファイルなし）
// 機械的な「ピコッ」ではなく、ノイズや倍音・ゆらぎを混ぜて、手触りのある音にする
(function (root) {
  let ctx = null, master = null, noiseBuf = null;
  let muted = false; try { muted = root.localStorage && localStorage.getItem('fishing-sound') === 'off'; } catch (e) {}
  const VOL = 0.5;
  function ac() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = muted ? 0 : VOL; master.connect(ctx.destination);
    noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 1.5, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }
  const env = (g, t, a, peak, dcy) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + dcy); };
  function noise(t, dur, type, f0, f1, peak, q) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = 0.9 + Math.random() * 0.2;
    const f = ctx.createBiquadFilter(); f.type = type; f.Q.value = q || 1; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain(); env(g, t, Math.min(0.03, dur * 0.2), peak, dur); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + dur + 0.1);
  }
  function tone(t, freq, dur, type, peak, detune) {   // 少しずらした2つの音を重ねて、あたたかい響きに
    [0, detune || 7].forEach((dt, i) => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'triangle'; o.frequency.value = freq; o.detune.value = dt * (i ? 1 : -0.3);
      env(g, t, 0.012, peak * (i ? 0.5 : 1), dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.1); });
  }
  function bell(t, freq, peak) { tone(t, freq, 0.9, 'sine', peak, 3); tone(t, freq * 2.76, 0.35, 'sine', peak * 0.25, 2); tone(t, freq * 5.4, 0.15, 'sine', peak * 0.1, 1); }
  // ---- 環境音（エリアごとに、ずっと小さく流れる）----
  let ambKind = null, ambLayers = [], ambTimer = null;
  function layer(type, freq, q, vol, lfoRate, lfoDepth) {
    const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true; s.loopStart = Math.random() * 0.5;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ctx.createGain(); g.gain.value = 0; g.gain.setTargetAtTime(vol, ctx.currentTime, 1.2);
    s.connect(f); f.connect(g); g.connect(master); s.start();
    let lfo = null; if (lfoRate) { lfo = ctx.createOscillator(); lfo.frequency.value = lfoRate; const lg = ctx.createGain(); lg.gain.value = lfoDepth; lfo.connect(lg); lg.connect(g.gain); lfo.start(); }
    return { s, g, lfo };
  }
  function chirp(t, f0, f1, dur, vol, type) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur); env(g, t, 0.01, vol, dur); o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05); }
  const EVENTS = {   // ときどき鳴る音（鳥・虫・カエル・カモメ・汽笛）
    bird() { const t = ctx.currentTime, b = 2400 + Math.random() * 1400; for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) chirp(t + i * 0.13, b, b * (1.3 + Math.random() * 0.3), 0.09, 0.025); },
    gull() { const t = ctx.currentTime, b = 1300 + Math.random() * 300; for (let i = 0; i < 3; i++) { chirp(t + i * 0.28, b * 1.25, b * 0.8, 0.24, 0.02, 'triangle'); } },
    insect() { const t = ctx.currentTime, f = 4200 + Math.random() * 1500; for (let i = 0; i < 14; i++) chirp(t + i * 0.035, f, f * 0.97, 0.025, 0.008, 'square'); },
    frog() { const t = ctx.currentTime, f = 180 + Math.random() * 60; chirp(t, f * 1.4, f, 0.09, 0.05, 'sawtooth'); chirp(t + 0.14, f * 1.5, f, 0.1, 0.05, 'sawtooth'); },
    crash() { noise(ctx.currentTime, 1.6, 'lowpass', 1800, 250, 0.09, 0.6); },
    horn() { const t = ctx.currentTime; [110, 138.6].forEach(f => { const o = ctx.createOscillator(), g = ctx.createGain(), lp = ctx.createBiquadFilter(); o.type = 'sawtooth'; o.frequency.value = f; lp.type = 'lowpass'; lp.frequency.value = 500; env(g, t, 0.3, 0.03, 2.2); o.connect(lp); lp.connect(g); g.connect(master); o.start(t); o.stop(t + 2.8); }); },
    creak() { const t = ctx.currentTime; chirp(t, 300, 420, 0.35, 0.012, 'sawtooth'); },
  };
  const AMB = {
    waves:  { layers: [['lowpass', 520, 0.7, 0.09, 0.13, 0.07], ['highpass', 3000, 0.5, 0.012, 0.13, 0.01]], ev: [['gull', 0.05]] },
    river:  { layers: [['bandpass', 1300, 0.5, 0.05], ['lowpass', 320, 0.7, 0.04, 0.3, 0.01]], ev: [['bird', 0.1]] },
    wind:   { layers: [['lowpass', 360, 0.8, 0.06, 0.07, 0.045], ['bandpass', 850, 5, 0.01, 0.11, 0.009]], ev: [['bird', 0.02]] },
    jungle: { layers: [['lowpass', 400, 0.7, 0.03], ['bandpass', 5200, 3, 0.006, 2.5, 0.004]], ev: [['insect', 0.25], ['frog', 0.1], ['bird', 0.08]] },
    surf:   { layers: [['lowpass', 650, 0.7, 0.1, 0.1, 0.08]], ev: [['crash', 0.12], ['gull', 0.04]] },
    harbor: { layers: [['lowpass', 450, 0.7, 0.05, 0.12, 0.035]], ev: [['gull', 0.06], ['creak', 0.06], ['horn', 0.008]] },
  };
  function applyAmb() {
    ambLayers.forEach(l => { l.g.gain.setTargetAtTime(0, ctx.currentTime, 0.6); setTimeout(() => { try { l.s.stop(); if (l.lfo) l.lfo.stop(); } catch (e) {} }, 3000); }); ambLayers = [];
    clearInterval(ambTimer); const a = AMB[ambKind]; if (!a) return;
    ambLayers = a.layers.map(p => layer(...p));
    ambTimer = setInterval(() => { if (document.hidden || !ctx || ctx.state !== 'running') return; a.ev.forEach(([e, p]) => { if (Math.random() < p) EVENTS[e](); }); }, 500);
  }
  const S = {
    unlock() { const fresh = !ctx, c = ac(); if (c && c.state === 'suspended') c.resume(); if (c && fresh && ambKind) applyAmb(); },
    ambient(kind) { if (kind === ambKind) return; ambKind = kind; if (ctx) applyAmb(); },
    cast() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.35, 'bandpass', 600, 3500, 0.35, 2.5);   // 竿がしなる「ヒュッ」
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(1800, t + 0.15); o.frequency.exponentialRampToValueAtTime(700, t + 0.75); env(g, t + 0.15, 0.02, 0.04, 0.6); o.connect(g); g.connect(master); o.start(t + 0.15); o.stop(t + 0.9); },   // ラインが出ていく音
    splash(big) { if (!ac()) return; const t = ctx.currentTime; noise(t, big ? 0.5 : 0.28, 'lowpass', big ? 2600 : 3800, 300, big ? 0.55 : 0.35, 0.7);   // 「チャポン」
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(big ? 320 : 700, t); o.frequency.exponentialRampToValueAtTime(big ? 120 : 260, t + 0.12); env(g, t, 0.005, 0.18, 0.12); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.3); },
    hit() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.4, 'lowpass', 2000, 200, 0.5, 0.8);   // 魚がかかった「バシャッ」＋緊張感のある和音
      tone(t + 0.02, 220, 0.5, 'sawtooth', 0.06, 12); tone(t + 0.02, 330, 0.5, 'sawtooth', 0.05, 9); tone(t + 0.02, 466, 0.45, 'square', 0.025, 5); },
    peck(bite) { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.08, 'bandpass', 900, 1400, 0.25, 3); tone(t, bite ? 520 : 380, 0.12, 'sine', bite ? 0.08 : 0.05, 6); },   // コツン／ググッ
    click() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.04, 'highpass', 3000, 5000, 0.15, 1); tone(t, 1320, 0.06, 'triangle', 0.05, 4); },
    reel(v) { if (!ac() || !v) return; const t = ctx.currentTime; noise(t, 0.03, 'bandpass', 2600 + v * 600, 2800, 0.04 + Math.min(0.06, v * 0.02), 6); },   // カリカリ（ギアの音）
    catch(rarity) { if (!ac()) return; const t = ctx.currentTime;   // 釣り上げのファンファーレ（レアほど華やか）
      noise(t, 0.6, 'lowpass', 3000, 400, 0.5, 0.7);
      const notes = [523.3, 659.3, 784, 1046.5], lv = { common: 0, uncommon: 1, rare: 2, epic: 3, legendary: 4 }[rarity] || 0;
      notes.forEach((f, i) => bell(t + 0.18 + i * 0.09, f, 0.16));
      tone(t + 0.18, 261.6, 1.1, 'triangle', 0.08, 6); tone(t + 0.18, 392, 1.1, 'triangle', 0.06, 6);
      if (lv >= 2) [1318.5, 1568, 2093].forEach((f, i) => bell(t + 0.62 + i * 0.07, f, 0.1));
      if (lv >= 3) for (let i = 0; i < 10; i++) bell(t + 0.9 + i * 0.045, 2093 * Math.pow(2, (i % 5) / 12), 0.05);
    },
    fail() { if (!ac()) return; const t = ctx.currentTime; tone(t, 392, 0.25, 'triangle', 0.08, 8); tone(t + 0.18, 311, 0.45, 'triangle', 0.08, 8); },
    coin() { if (!ac()) return; const t = ctx.currentTime; bell(t, 1567.98, 0.12); bell(t + 0.07, 2093, 0.12); },
    strike() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.22, 'bandpass', 500, 2600, 0.3, 2.5); },   // あわせ: 竿を上へあおる「ヒュッ」
    near() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.5, 'bandpass', 500, 900, 0.07, 1.2); },   // 魚影が寄ってくる、水の小さなゆれ
    flock() { if (!ac()) return; const t = ctx.currentTime; for (let i = 0; i < 6; i++) chirp(t + i * 0.11, 2600 + (i % 3) * 300, 3600, 0.09, 0.03); noise(t + 0.2, 0.6, 'lowpass', 2400, 500, 0.12, 0.7); },   // 時合い: 鳥の群れ・魚のはね
    nushi() { if (!ac()) return; const t = ctx.currentTime; noise(t, 1.2, 'lowpass', 400, 60, 0.4, 0.8); tone(t, 55, 1.2, 'sawtooth', 0.08, 10); tone(t + 0.1, 82.4, 1.0, 'sawtooth', 0.05, 8); },   // 主: 低いうなり
    levelup() { if (!ac()) return; const t = ctx.currentTime; [523.3, 659.3, 784, 1046.5, 1318.5].forEach((f, i) => bell(t + i * 0.1, f, 0.12)); },   // ランクアップ・昇格試験の合格
    step(sand) { if (!ac()) return; noise(ctx.currentTime, 0.06, sand ? 'highpass' : 'lowpass', sand ? 2500 : 900, sand ? 4000 : 500, 0.05, 0.8); },
    door() { if (!ac()) return; const t = ctx.currentTime; bell(t, 1318.5, 0.09); bell(t + 0.12, 1046.5, 0.09); },
  };
  // サウンドのオン・オフ（メニュー）。端末に覚えておく
  S.muted = () => muted;
  S.setMuted = m => { muted = !!m; try { localStorage.setItem('fishing-sound', muted ? 'off' : 'on'); } catch (e) {} if (master) master.gain.setTargetAtTime(muted ? 0 : VOL, ctx.currentTime, 0.05); };
  root.GameSfx = S;
  if (typeof module !== 'undefined') module.exports = S;
})(typeof window !== 'undefined' ? window : globalThis);
