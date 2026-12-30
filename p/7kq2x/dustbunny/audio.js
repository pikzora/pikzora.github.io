'use strict';
// Tiny WebAudio sfx generator. No files, no music.
const Sfx = (() => {
  let ctx = null, master = null, noiseBuf = null, muted = false, paused = false;
  const last = {};
  const gap = { pop: 0.035, hit: 0.045, suck: 0.1, zap: 0.1, shoot: 0.07, bpop: 0.05, coin: 0.04, hurt: 0.15, brush: 0.08 };
  function init() {
    if (ctx) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      master = ctx.createGain(); master.connect(ctx.destination);
      const n = ctx.sampleRate * 0.5, b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
      for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
      noiseBuf = b; apply();
    } catch (e) { ctx = null; }
  }
  function apply() { if (master) master.gain.value = (muted || paused) ? 0 : 0.55; }
  function resume() { init(); try { if (ctx && ctx.state === 'suspended') ctx.resume(); } catch (e) {} }
  function tone(f, d, type, v, to, delay) {
    const t = ctx.currentTime + (delay || 0);
    const o = ctx.createOscillator(), gn = ctx.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + d);
    gn.gain.setValueAtTime(0.0001, t); gn.gain.exponentialRampToValueAtTime(v, t + 0.008);
    gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(gn); gn.connect(master); o.start(t); o.stop(t + d + 0.02);
  }
  function noise(d, v, f0, f1, type, delay) {
    const t = ctx.currentTime + (delay || 0);
    const s = ctx.createBufferSource(); s.buffer = noiseBuf;
    const fl = ctx.createBiquadFilter(); fl.type = type || 'bandpass';
    fl.frequency.setValueAtTime(f0, t); if (f1) fl.frequency.exponentialRampToValueAtTime(f1, t + d);
    const gn = ctx.createGain();
    gn.gain.setValueAtTime(v, t); gn.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl); fl.connect(gn); gn.connect(master); s.start(t, Math.random() * 0.3); s.stop(t + d + 0.02);
  }
  function play(n, p) {
    if (!ctx || muted || paused) return;
    const now = ctx.currentTime;
    if (gap[n] && last[n] && now - last[n] < gap[n]) return;
    last[n] = now; p = p || 1;
    try {
      switch (n) {
        case 'click': tone(620, 0.07, 'triangle', 0.18, 880); break;
        case 'pop': tone(420 * p, 0.09, 'sine', 0.16, 140); noise(0.05, 0.05, 2400, 800); break;
        case 'hit': noise(0.04, 0.09, 1800 * p, 900); break;
        case 'suck': noise(0.14, 0.05, 500, 1400, 'bandpass'); break;
        case 'brush': noise(0.06, 0.06, 3000, 1500, 'highpass'); break;
        case 'shoot': tone(520, 0.09, 'sine', 0.12, 900); break;
        case 'bpop': tone(900, 0.1, 'sine', 0.14, 380); break;
        case 'zap': tone(900, 0.16, 'sawtooth', 0.07, 90); noise(0.12, 0.08, 4000, 800); break;
        case 'coin': tone(988, 0.07, 'square', 0.06); tone(1319, 0.12, 'square', 0.06, 0, 0.06); break;
        case 'mote': tone(660 * p, 0.05, 'sine', 0.05, 990 * p); break;
        case 'hurt': tone(220, 0.22, 'sawtooth', 0.14, 70); noise(0.15, 0.1, 900, 200, 'lowpass'); break;
        case 'levelup': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.18, 'triangle', 0.16, 0, i * 0.07)); break;
        case 'evolve': [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.25, 'triangle', 0.16, 0, i * 0.07)); break;
        case 'boss': tone(90, 0.7, 'sawtooth', 0.2, 50); tone(135, 0.7, 'square', 0.08, 70); break;
        case 'warn': tone(300, 0.15, 'square', 0.08, 220); tone(300, 0.15, 'square', 0.08, 220, 0.2); break;
        case 'win': [523, 659, 784, 1046, 784, 1046, 1318].forEach((f, i) => tone(f, 0.22, 'triangle', 0.17, 0, i * 0.1)); break;
        case 'lose': [440, 392, 330, 262].forEach((f, i) => tone(f, 0.3, 'triangle', 0.15, f * 0.9, i * 0.14)); break;
        case 'buy': tone(784, 0.1, 'triangle', 0.16); tone(1046, 0.18, 'triangle', 0.16, 0, 0.09); break;
        case 'no': tone(200, 0.15, 'square', 0.08, 150); break;
        case 'whoosh': noise(0.3, 0.1, 400, 3000, 'bandpass'); break;
        case 'revive': [330, 440, 554, 740].forEach((f, i) => tone(f, 0.2, 'sine', 0.16, f * 1.2, i * 0.08)); break;
      }
    } catch (e) {}
  }
  return {
    init, resume, play,
    setMuted(m) { muted = !!m; apply(); },
    isMuted() { return muted; },
    setPaused(p) { paused = !!p; apply(); },
  };
})();
