// 効果音（WebAudio で合成。素材ファイルなし）
// 機械的な「ピコッ」ではなく、ノイズや倍音・ゆらぎを混ぜて、手触りのある音にする
(function (root) {
  let ctx = null, master = null, noiseBuf = null;
  function ac() {
    if (ctx) return ctx;
    const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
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
  const S = {
    unlock() { const c = ac(); if (c && c.state === 'suspended') c.resume(); },
    cast() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.35, 'bandpass', 600, 3500, 0.35, 2.5);   // 竿がしなる「ヒュッ」
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(1800, t + 0.15); o.frequency.exponentialRampToValueAtTime(700, t + 0.75); env(g, t + 0.15, 0.02, 0.04, 0.6); o.connect(g); g.connect(master); o.start(t + 0.15); o.stop(t + 0.9); },   // ラインが出ていく音
    splash(big) { if (!ac()) return; const t = ctx.currentTime; noise(t, big ? 0.5 : 0.28, 'lowpass', big ? 2600 : 3800, 300, big ? 0.55 : 0.35, 0.7);   // 「チャポン」
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(big ? 320 : 700, t); o.frequency.exponentialRampToValueAtTime(big ? 120 : 260, t + 0.12); env(g, t, 0.005, 0.18, 0.12); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.3); },
    hit() { if (!ac()) return; const t = ctx.currentTime; noise(t, 0.4, 'lowpass', 2000, 200, 0.5, 0.8);   // 魚がかかった「バシャッ」＋緊張感のある和音
      tone(t + 0.02, 220, 0.5, 'sawtooth', 0.06, 12); tone(t + 0.02, 330, 0.5, 'sawtooth', 0.05, 9); tone(t + 0.02, 466, 0.45, 'square', 0.025, 5); },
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
    step(sand) { if (!ac()) return; noise(ctx.currentTime, 0.06, sand ? 'highpass' : 'lowpass', sand ? 2500 : 900, sand ? 4000 : 500, 0.05, 0.8); },
    door() { if (!ac()) return; const t = ctx.currentTime; bell(t, 1318.5, 0.09); bell(t + 0.12, 1046.5, 0.09); },
  };
  root.GameSfx = S;
})(typeof window !== 'undefined' ? window : globalThis);
