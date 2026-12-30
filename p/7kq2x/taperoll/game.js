'use strict';
/* Tape Roll Run - by Pikzora. Game logic, UI and audio. */
(function () {
  const qs = new URLSearchParams(location.search);
  if (qs.get('autotest')) window.AUTOTEST = 1;
  const TAU = Math.PI * 2, DT = Sim.DT;
  const cv = document.getElementById('c'), ctx = cv.getContext('2d');
  const NL = Levels.count();
  const FONT = '"Trebuchet MS","Segoe UI",system-ui,-apple-system,sans-serif';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const ease = t => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const backOut = t => { t = clamp(t, 0, 1) - 1; return 1 + t * t * (2.7 * t + 1.7); };
  const isTouch = ('ontouchstart' in window) || navigator.maxTouchPoints > 0;

  // ------------------------------------------------------------ save
  const SAVE_KEY = 'trr_save_v1';
  let save = { unlocked: 0, stars: [], clipMask: [], clips: 0, skins: ['classic'], skin: 'classic', muted: false, played: 0 };
  try { const raw = Platform.load(SAVE_KEY); if (raw) Object.assign(save, JSON.parse(raw)); } catch (e) {}
  function persist() { try { Platform.save(SAVE_KEY, JSON.stringify(save)); } catch (e) {} }

  // ------------------------------------------------------------ audio
  const Snd = {
    ctx: null, master: null, noiseBuf: null, muted: !!save.muted, adMuted: false,
    init() {
      if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
      try {
        const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
        this.ctx = new AC(); this.master = this.ctx.createGain(); this.master.connect(this.ctx.destination); this.applyMute();
        const n = this.ctx.sampleRate * 0.5, b = this.ctx.createBuffer(1, n, this.ctx.sampleRate), d = b.getChannelData(0);
        for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; this.noiseBuf = b;
      } catch (e) {}
    },
    applyMute() { if (this.master) this.master.gain.value = (this.muted || this.adMuted) ? 0 : 0.55; },
    tone(f0, f1, dur, type, vol, delay) {
      if (!this.ctx || this.muted || this.adMuted) return;
      try {
        const c = this.ctx, t = c.currentTime + (delay || 0), o = c.createOscillator(), g = c.createGain();
        o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
        g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.3, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
      } catch (e) {}
    },
    noise(dur, vol, freq, delay) {
      if (!this.ctx || this.muted || this.adMuted || !this.noiseBuf) return;
      try {
        const c = this.ctx, t = c.currentTime + (delay || 0), s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
        s.buffer = this.noiseBuf; f.type = 'bandpass'; f.frequency.value = freq || 1500; f.Q.value = 0.8;
        g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.02);
      } catch (e) {}
    },
    play(n, v) {
      v = v || 1; const r = 0.94 + Math.random() * 0.12;
      switch (n) {
        case 'jump': this.tone(330 * r, 720 * r, 0.14, 'sine', 0.28); break;
        case 'land': this.tone(150 * r, 60, 0.11, 'sine', 0.35 * v); this.noise(0.06, 0.1 * v, 700); break;
        case 'stick': this.tone(220, 420, 0.12, 'sawtooth', 0.12); this.noise(0.1, 0.14, 2500); break;
        case 'tape': this.tone(520, 520, 0.08, 'triangle', 0.3); this.tone(780, 780, 0.1, 'triangle', 0.3, 0.07); this.tone(1040, 1040, 0.14, 'triangle', 0.28, 0.14); break;
        case 'clip': this.tone(1300, 1900, 0.1, 'sine', 0.25); this.tone(1900, 2400, 0.12, 'sine', 0.18, 0.06); break;
        case 'snip': this.noise(0.08, 0.5, 4500); this.tone(900, 300, 0.1, 'square', 0.15); break;
        case 'staple': this.tone(120, 50, 0.16, 'square', 0.35); this.noise(0.08, 0.4, 900); break;
        case 'splat': this.tone(300, 90, 0.2, 'sawtooth', 0.2); this.noise(0.15, 0.25, 600); break;
        case 'out': this.tone(400, 100, 0.4, 'triangle', 0.3); break;
        case 'fall': this.tone(500, 90, 0.5, 'sine', 0.25); break;
        case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.16, 'triangle', 0.3, i * 0.09)); break;
        case 'star': this.tone(700 + v * 140, 900 + v * 140, 0.16, 'sine', 0.3); break;
        case 'click': this.tone(600, 800, 0.05, 'sine', 0.2); break;
        case 'buy': this.tone(880, 880, 0.08, 'triangle', 0.3); this.tone(1320, 1320, 0.14, 'triangle', 0.3, 0.08); break;
        case 'no': this.tone(200, 140, 0.15, 'square', 0.18); break;
      }
    }
  };
  Platform.onMute(m => { Snd.adMuted = m; Snd.applyMute(); });

  // ------------------------------------------------------------ canvas / layout
  let W = 800, Hh = 600, DPR = 1, U = 1, S = 40, Wu = 800, Hu = 600;
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2.5);
    W = window.innerWidth; Hh = window.innerHeight;
    cv.width = Math.round(W * DPR); cv.height = Math.round(Hh * DPR);
    U = clamp(Math.min(W / 520, Hh / 560), 0.62, 1.7); Wu = W / U; Hu = Hh / U;
    S = Math.min(Hh / 10.2, W / (Hh > W ? 11 : 13));
  }
  window.addEventListener('resize', resize); window.addEventListener('orientationchange', () => setTimeout(resize, 100));
  resize();

  // ------------------------------------------------------------ state
  const G = {
    scene: 'title', overlay: null, t: 0, lvIdx: 0, lv: null, st: null, prev: null, trail: [], parts: [], floats: [],
    cam: { x: 0, y: 5, init: false }, shake: 0, sq: { y: 1, vy: 0 }, blink: 0, nextBlink: 2, flash: 0,
    deaths: 0, deathsLevel: -1, deathT: 0, doneT: 0, snaps: [], face: 'happy', runDustT: 0, clipPop: 0,
    world: 0, btns: [], pointers: new Map(), pressQueued: false, down: false, bot: null,
    adsSince: 0, lastAd: 0, fade: { a: 0, dir: 0, cb: null }, msg: null, tipT: 0, hudClip: 0, stars: 0, newClips: 0, busy: false, skinsScroll: 0,
    totalFrames: 0, skipped: false
  };
  function curSkin() { return Art.skinById(save.skin); }
  function skinsAfford() { return Art.SKINS.some(s => save.skins.indexOf(s.id) < 0 && s.price <= save.clips); }

  // ------------------------------------------------------------ transitions
  function goto(fn) { if (G.fade.dir !== 0) return; G.fade.dir = 1; G.fade.cb = fn; }
  function updateFade(dt) {
    const f = G.fade;
    if (f.dir === 1) { f.a += dt * 7; if (f.a >= 1) { f.a = 1; f.dir = -1; const cb = f.cb; f.cb = null; try { cb && cb(); } catch (e) { console.error(e); } } }
    else if (f.dir === -1) { f.a -= dt * 6; if (f.a <= 0) { f.a = 0; f.dir = 0; } }
  }

  // ------------------------------------------------------------ level control
  function startLevel(idx, keepFade) {
    G.lvIdx = idx; G.lv = Levels.get(idx); G.world = G.lv.world;
    G.st = Sim.init(G.lv); G.st.ev = []; G.prev = { x: G.st.p.x, y: G.st.p.y };
    G.trail = []; G.parts = []; G.floats = []; G.snaps = []; G.overlay = null; G.scene = 'play';
    G.sq = { y: 1, vy: 0 }; G.cam.init = false; G.shake = 0; G.doneT = 0; G.deathT = 0; G.newClips = 0; G.skipped = false;
    G.hudClip = 0; G.tipT = 0; G.flash = 0.35; G.down = false; G.pressQueued = false; G.pointers.clear();
    if (G.deathsLevel !== idx) { G.deaths = 0; G.deathsLevel = idx; }
    G.levelTitleT = 2.2; G.ang = 0;
    Platform.gameplayStart();
  }
  function retry() { Platform.gameplayStop(); startLevel(G.lvIdx); }
  function toMap() { Platform.gameplayStop(); G.scene = 'map'; G.overlay = null; G.world = Math.min(2, Math.floor(Math.min(save.unlocked, NL - 1) / 10)); if (G.lv && G.lvIdx < NL) G.world = Math.floor(G.lvIdx / 10); }
  function toTitle() { Platform.gameplayStop(); G.scene = 'title'; G.overlay = null; }

  function finishLevel(skipped) {
    const st = G.st, lv = G.lv, p = st.p;
    let stars = skipped ? 1 : 1 + (p.s >= 0.35 ? 1 : 0) + (st.clips >= lv.clipCount ? 1 : 0);
    G.stars = stars; G.skipped = !!skipped;
    const i = G.lvIdx;
    save.stars[i] = Math.max(save.stars[i] || 0, stars);
    let gain = 0;
    if (!skipped) { gain = st.clips + 2; } else gain = 0;
    G.newClips = gain; save.clips += gain;
    save.clipMask[i] = (save.clipMask[i] || 0) | st.got;
    save.unlocked = Math.max(save.unlocked, Math.min(NL - 1, i + 1));
    save.played++; persist();
    G.overlay = 'complete'; G.doneT = 0; G.adsSince++;
    Platform.gameplayStop(); if (!skipped) Platform.happyTime();
  }

  async function nextLevel() {
    if (G.busy) return; G.busy = true;
    const nxt = G.lvIdx + 1;
    try {
      if (G.adsSince >= 3 && Date.now() - G.lastAd > 125000) {
        G.overlay = 'ad'; G.adsSince = 0;
        await Platform.midgameAd(); G.lastAd = Date.now();
      }
    } catch (e) {}
    G.busy = false;
    if (nxt >= NL) { goto(() => { toMap(); G.world = 2; }); return; }
    goto(() => startLevel(nxt));
  }

  async function adContinue() {
    if (G.busy) return; G.busy = true; const prevOv = G.overlay; G.overlay = 'ad';
    const ok = await Platform.rewardedAd(); G.lastAd = Date.now(); G.busy = false;
    if (ok) { revive(); } else { G.overlay = prevOv; G.msg = { t: 2, text: 'Ad not available' }; }
  }
  async function adSkip() {
    if (G.busy) return; G.busy = true; G.overlay = 'ad';
    const ok = await Platform.rewardedAd(); G.lastAd = Date.now(); G.busy = false;
    if (ok) { G.st.status = 'won'; finishLevel(true); } else { G.overlay = 'dead'; G.msg = { t: 2, text: 'Ad not available' }; }
  }
  function revive() {
    const st = G.st; let snap = null;
    for (let i = G.snaps.length - 1; i >= 0; i--) { if (st.t - G.snaps[i].st.t >= 1.4) { snap = G.snaps[i]; break; } }
    if (!snap && G.snaps.length) snap = G.snaps[0];
    if (snap) {
      const got = st.got, clips = st.clips; G.st = Sim.clone(snap.st); G.st.ev = []; G.st.got = got; G.st.clips = clips; G.trail.length = Math.min(G.trail.length, snap.tl);
    } else { G.st.status = 'run'; }
    const p = G.st.p; p.s = Math.max(p.s, 0.7); p.inv = 2.2; p.buf = 0; G.st.status = 'run'; G.st.cause = '';
    G.overlay = null; G.prev = { x: p.x, y: p.y }; G.deathT = 0; G.snaps.length = 0; G.sq = { y: 1, vy: 0 };
    Platform.gameplayStart(); Snd.play('tape');
  }

  // ------------------------------------------------------------ particles
  function puff(x, y, n, col, spd, up, size, life) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (0.3 + Math.random()) * spd; G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, life: 0, max: (life || 0.5) * (0.6 + Math.random() * 0.6), size: size * (0.6 + Math.random() * 0.7), col, g: 6, type: 0 }); }
  }
  function confetti(x, y, n) {
    const cols = ['#ff7a4f', '#ffd24a', '#6fd0a8', '#6fb1e8', '#c79bff', '#ff9ec4'];
    for (let i = 0; i < n; i++) { const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2, v = 5 + Math.random() * 9; G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0, max: 1.6 + Math.random(), size: 0.12 + Math.random() * 0.12, col: cols[i % 6], g: 14, type: 1, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 14 }); }
  }
  function tapeBits(x, y, n, skin, spd) {
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, v = (0.4 + Math.random()) * spd; G.parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, life: 0, max: 0.9 + Math.random() * 0.6, size: 0.2 + Math.random() * 0.25, col: skin.base, g: 16, type: 2, rot: Math.random() * 6, vr: (Math.random() - 0.5) * 20 }); }
  }
  function floatText(x, y, text, col) { G.floats.push({ x, y, text, col, life: 0, max: 1.1 }); }
  function updateParts(dt) {
    for (let i = G.parts.length - 1; i >= 0; i--) {
      const p = G.parts[i]; p.life += dt; if (p.life >= p.max) { G.parts.splice(i, 1); continue; }
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; if (p.type === 0) { p.vx *= 0.96; } if (p.vr) p.rot += p.vr * dt;
    }
    for (let i = G.floats.length - 1; i >= 0; i--) { const f = G.floats[i]; f.life += dt; if (f.life > f.max) G.floats.splice(i, 1); }
  }

  // ------------------------------------------------------------ sim step wrapper
  function hazardNear(p, st, lv) {
    for (let i = 0; i < lv.hz.length; i++) { const h = lv.hz[i]; const dx = h.x - p.x; if (dx > -0.5 && dx < 3.2) return true; }
    return false;
  }
  function stepGame() {
    const st = G.st, lv = G.lv; if (!st || st.status !== 'run') return;
    let inp;
    if (G.bot) { const b = G.bot; inp = b.inputs[Math.min(b.i, b.inputs.length - 1)] || { down: false, pressed: false }; b.i++; if (b.i > b.inputs.length + 600) { G.bot = null; } }
    else { inp = { down: G.down, pressed: G.pressQueued }; if (G.pressQueued) { G.pressQueued = false; if (G.releasePending) { G.down = false; G.releasePending = false; } } }
    G.prev.x = st.p.x; G.prev.y = st.p.y;
    Sim.step(lv, st, inp); G.totalFrames++;
    const p = st.p, hb = Sim.hbox(p.s), r = Sim.radius(p.s);
    G.ang += (p.x - G.prev.x) / r * (p.ceil ? 1 : 1) + (p.climbing ? -(p.y - G.prev.y) / r : 0);
    // snapshots for revive
    if (p.ground && st.f % 12 === 0) { G.snaps.push({ st: Sim.clone(st), tl: G.trail.length }); G.snaps[G.snaps.length - 1].st.ev = null; if (G.snaps.length > 14) G.snaps.shift(); }
    // trail
    const cp = p.ground ? { x: p.x, y: p.y + hb } : p.ceil ? { x: p.x, y: p.y - hb } : p.climbing ? { x: p.x + hb, y: p.y } : { x: p.x - r * 0.3, y: p.y + hb * 0.55 };
    const tl = G.trail, last = tl[tl.length - 1];
    if (!last || Math.hypot(cp.x - last.x, cp.y - last.y) >= 0.1) { tl.push({ x: cp.x, y: cp.y, d: last ? last.d + Math.hypot(cp.x - last.x, cp.y - last.y) : 0 }); if (tl.length > 900) tl.splice(0, 100); }
    // dust while running
    if (p.ground && st.f % 7 === 0) puff(p.x - r * 0.6, p.y + hb, 1, 'rgba(255,255,255,.7)', 0.8, 0.8, 0.12, 0.4);
    // events
    for (const e of st.ev) {
      switch (e.type) {
        case 'jump': G.sq.y = 1.4; G.sq.vy = 0; puff(e.x, e.y, 5, 'rgba(255,255,255,.8)', 1.6, 0.5, 0.16); Snd.play('jump'); break;
        case 'land': { const k = clamp(e.v / 21, 0, 1); if (e.v > 3) { G.sq.y = 1 - 0.42 * k; G.sq.vy = 0; puff(e.x, e.y, 3 + (k * 7 | 0), 'rgba(255,255,255,.8)', 2.2, 0.4, 0.17); Snd.play('land', 0.4 + k); if (k > 0.5) G.shake = Math.max(G.shake, 0.06); } break; }
        case 'stick': G.sq.y = 0.7; puff(e.x, e.y, 6, '#fff', 2, 0, 0.14); Snd.play('stick'); break;
        case 'tape': Snd.play('tape'); puff(e.x, e.y, 14, '#ffd24a', 4, 1, 0.16, 0.6); floatText(e.x, e.y - 0.6, '+TAPE', '#ffe27a'); break;
        case 'clip': Snd.play('clip'); puff(e.x, e.y, 10, '#dfe6ee', 3.5, 1, 0.12, 0.6); G.hudClip = 0.6; floatText(e.x, e.y - 0.6, 'CLIP!', '#ffffff'); break;
        case 'won': onWon(); break;
        case 'dead': onDead(e); break;
      }
    }
    st.ev.length = 0;
  }
  function onWon() {
    const p = G.st.p; G.sq.y = 0.7; confetti(p.x + 1, p.y - 1, 60); G.shake = 0.12; Snd.play('win'); G.winT = 0;
    G.overlay = 'winning'; G.doneT = 0;
  }
  function onDead(e) {
    const p = G.st.p; G.deaths++; G.overlay = 'dying'; G.deathT = 0;
    const skin = curSkin(); G.shake = 0.35;
    if (e.cause === 'scis') { Snd.play('snip'); tapeBits(p.x, p.y, 22, skin, 7); }
    else if (e.cause === 'stap') { Snd.play('staple'); tapeBits(p.x, p.y, 16, skin, 6); G.parts.push({ x: p.x, y: p.y + 0.4, vx: 0, vy: 0, life: 0, max: 0.4, size: 0.2, col: '#ff4040', g: 0, type: 0 }); }
    else if (e.cause === 'glue') { Snd.play('splat'); puff(p.x, p.y, 20, '#fff3b0', 4, 2, 0.2, 0.8); }
    else if (e.cause === 'sharp') { Snd.play('snip'); tapeBits(p.x, p.y, 28, skin, 8); }
    else if (e.cause === 'tape') { Snd.play('out'); puff(p.x, p.y, 10, '#d8c7a0', 2, 1, 0.14, 0.6); }
    else { Snd.play('fall'); G.shake = 0.1; }
    Platform.gameplayStop();
  }
  const DEATH_MSG = { scis: 'Snip! Scissors got you', stap: 'Stapled!', glue: 'Stuck in hot glue!', sharp: 'Sharpened!', tape: 'Out of tape!', fell: 'Fell off the desk!' };

  // ------------------------------------------------------------ input
  function pressDown() { if (G.scene !== 'play' || G.overlay) return; G.down = true; G.pressQueued = true; G.releasePending = false; }
  function pressUp() { if (G.scene !== 'play') return; if (G.pressQueued) G.releasePending = true; else G.down = false; }
  function hitButton(x, y) { for (let i = G.btns.length - 1; i >= 0; i--) { const b = G.btns[i]; if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b; } return null; }
  cv.addEventListener('pointerdown', e => {
    e.preventDefault(); Snd.init(); try { cv.setPointerCapture(e.pointerId); } catch (x) {}
    const b = hitButton(e.clientX, e.clientY);
    if (b) { G.pressedBtn = b; b.pt = 0.12; b.fn && b.fn(); if (b.sfx !== false) Snd.play('click'); return; }
    G.pointers.set(e.pointerId, 1);
    if (G.scene === 'play') {
      if (G.overlay === 'dying' && G.deathT > 0.12) { retry(); return; }
      if (G.overlay === 'dead') { retry(); return; }
      if (!G.overlay) pressDown();
    }
  });
  const upH = e => { if (G.pointers.has(e.pointerId)) { G.pointers.delete(e.pointerId); if (G.pointers.size === 0) pressUp(); } };
  cv.addEventListener('pointerup', upH); cv.addEventListener('pointercancel', upH);
  cv.addEventListener('contextmenu', e => e.preventDefault());
  window.addEventListener('keydown', e => {
    const k = e.code;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(k)) e.preventDefault();
    Snd.init();
    if (e.repeat) return;
    if (k === 'KeyM') { toggleMute(); return; }
    if (G.scene === 'play') {
      if (k === 'Escape' || k === 'KeyP') { togglePause(); return; }
      if (k === 'KeyR') { retry(); return; }
      if (G.overlay === 'dead' || (G.overlay === 'dying' && G.deathT > 0.12)) { if (['Space', 'Enter', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyX'].includes(k)) retry(); return; }
      if (G.overlay === 'complete') { if (k === 'Enter' || k === 'Space') nextLevel(); return; }
      if (G.overlay === 'pause') { if (k === 'Enter' || k === 'Space') togglePause(); return; }
      if (!G.overlay && ['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyX', 'Enter'].includes(k)) pressDown();
    } else if (G.scene === 'title' && (k === 'Enter' || k === 'Space')) { goto(() => { G.scene = 'map'; }); }
  });
  window.addEventListener('keyup', e => { if (['Space', 'ArrowUp', 'KeyW', 'KeyZ', 'KeyX', 'Enter'].includes(e.code)) pressUp(); });
  function toggleMute() { Snd.muted = !Snd.muted; save.muted = Snd.muted; Snd.applyMute(); persist(); }
  function togglePause() {
    if (G.scene !== 'play') return;
    if (G.overlay === 'pause') { G.overlay = null; Platform.gameplayStart(); }
    else if (!G.overlay && G.st.status === 'run') { G.overlay = 'pause'; G.down = false; G.pressQueued = false; G.pointers.clear(); Platform.gameplayStop(); }
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) { if (G.scene === 'play' && !G.overlay && G.st && G.st.status === 'run' && !G.bot) togglePause(); } });
  window.addEventListener('blur', () => { if (G.scene === 'play' && !G.overlay && G.st && G.st.status === 'run' && !G.bot) togglePause(); });

  // ------------------------------------------------------------ UI helpers (units = U px)
  function T(str, x, y, size, col, align, o) {
    o = o || {}; ctx.font = (o.weight || '800') + ' ' + size + 'px ' + FONT; ctx.textAlign = align || 'center'; ctx.textBaseline = o.base || 'middle';
    if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || size * 0.18; ctx.strokeStyle = o.stroke; ctx.strokeText(str, x, y); }
    if (o.shadow) { ctx.fillStyle = o.shadow; ctx.fillText(str, x, y + size * 0.08); }
    ctx.fillStyle = col; ctx.fillText(str, x, y);
  }
  const COL = { orange: ['#ffa24a', '#e0701a'], green: ['#5ed07a', '#2e9c4a'], blue: ['#5bb4ff', '#2f7fd0'], gray: ['#b4bfcc', '#7d8a99'], red: ['#ff7a6e', '#d0453a'], purple: ['#b79bff', '#7f5fd6'], gold: ['#ffd84a', '#d79a00'] };
  function button(id, x, y, w, h, label, col, fn, o) {
    o = o || {}; const c = COL[col] || COL.orange;
    let b = G.btns.find(q => q.id === id && false);
    const rect = { id, x: x * U, y: y * U, w: w * U, h: h * U, fn, sfx: o.sfx, pt: 0 };
    const press = G.pressedBtn && G.pressedBtn.id === id && G.pressedBtn.pt > 0 ? 1 : 0;
    const dis = o.disabled; const cc = dis ? COL.gray : c;
    const off = press ? 3 : 0, dep = 5;
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.22)'; Art.rr(ctx, x, y + dep + 2, w, h, h * 0.3); ctx.fill();
    ctx.fillStyle = cc[1]; Art.rr(ctx, x, y + dep - off, w, h, h * 0.3); ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, cc[0]); g.addColorStop(1, Art.shade(cc[0], -0.08));
    ctx.fillStyle = g; Art.rr(ctx, x, y + off, w, h, h * 0.3); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; Art.rr(ctx, x + 4, y + off + 3, w - 8, h * 0.32, h * 0.16); ctx.fill();
    if (o.draw) o.draw(x, y + off, w, h);
    if (label) T(label, x + w / 2 + (o.dx || 0), y + off + h / 2 + 1, o.size || Math.min(26, h * 0.46), '#fff', 'center', { stroke: cc[1], sw: (o.size || 26) * 0.2 });
    ctx.restore();
    if (!dis || o.alwaysHit) G.btns.push(rect);
    return rect;
  }
  function hit(id, x, y, w, h, fn) { G.btns.push({ id, x: x * U, y: y * U, w: w * U, h: h * U, fn, pt: 0 }); }
  function clipIcon(x, y, s, col) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.strokeStyle = col || '#dfe6ee'; ctx.lineWidth = 0.13; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-0.2, 0.15); ctx.lineTo(-0.2, -0.3); ctx.arc(0, -0.3, 0.2, Math.PI, 0); ctx.lineTo(0.2, 0.3); ctx.arc(0.02, 0.3, 0.18, 0, Math.PI); ctx.lineTo(-0.16, -0.12); ctx.arc(-0.01, -0.12, 0.15, Math.PI, 0); ctx.lineTo(0.14, 0.1); ctx.stroke(); ctx.restore(); }
  function star(x, y, r, fill, stroke) { ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rad = i % 2 ? r * 0.48 : r; ctx.lineTo(x + Math.cos(a) * rad, y + Math.sin(a) * rad); } ctx.closePath(); ctx.fillStyle = fill; ctx.fill(); if (stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = r * 0.14; ctx.strokeStyle = stroke; ctx.stroke(); } }
  function panel(x, y, w, h, title) {
    ctx.save(); ctx.fillStyle = 'rgba(0,0,0,.25)'; Art.rr(ctx, x, y + 8, w, h, 26); ctx.fill();
    const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#fff8e6'); g.addColorStop(1, '#ffe6bd'); ctx.fillStyle = g; Art.rr(ctx, x, y, w, h, 26); ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = '#c98a4b'; ctx.stroke();
    if (title) { ctx.fillStyle = '#ff8a3d'; Art.rr(ctx, x + w / 2 - 130, y - 24, 260, 48, 18); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#b8560f'; ctx.stroke(); T(title, x + w / 2, y + 1, 26, '#fff', 'center', { stroke: '#b8560f', sw: 5 }); }
    ctx.restore();
  }
  function soundBtn(x, y, s) { button('snd', x, y, s, s, '', 'blue', toggleMute, { sfx: false, draw: (bx, by, bw, bh) => { ctx.save(); ctx.translate(bx + bw / 2, by + bh / 2); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-9, -4); ctx.lineTo(-4, -4); ctx.lineTo(2, -10); ctx.lineTo(2, 10); ctx.lineTo(-4, 4); ctx.lineTo(-9, 4); ctx.closePath(); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.lineCap = 'round'; if (!Snd.muted) { ctx.beginPath(); ctx.arc(2, 0, 6, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(2, 0, 11, -0.9, 0.9); ctx.stroke(); } else { ctx.beginPath(); ctx.moveTo(7, -6); ctx.lineTo(15, 6); ctx.moveTo(15, -6); ctx.lineTo(7, 6); ctx.stroke(); } ctx.restore(); } }); }

  // ------------------------------------------------------------ title
  function drawTitle(dt) {
    const t = G.t;
    const camX = t * 3.2, vh = Hh / S;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    Art.drawBackground(ctx, W, Hh, 0, camX, 6, S, t);
    // ground strip + roll
    const gy = Hh * 0.8, gS = S;
    ctx.setTransform(DPR * gS, 0, 0, DPR * gS, -camX * gS * DPR, gy * DPR);
    Art.drawSolid(ctx, { x: camX - 2, y: 0, w: W / gS + 4, h: 6, k: 'g' }, 0, t, camX, camX + W / gS);
    const rx = camX + W / gS * 0.5 + Math.sin(t * 0.7) * 2, r = 0.55, hop = Math.max(0, Math.sin(t * 3.1)) * 1.1 * Math.max(0, Math.sin(t * 3.1) > 0 ? 1 : 0);
    // trail
    const skin = curSkin(), pts = []; for (let i = 0; i < 60; i++) { const xx = rx - 0.14 * (60 - i); pts.push({ x: xx, y: -0.05, d: i * 0.14 }); }
    Art.drawTrail(ctx, pts, skin, t);
    const k = Math.sin(t * 3.1); const air = k > 0;
    Art.drawRoll(ctx, rx, -r - (air ? k * 1.1 : 0), r, { skin, ang: rx / r, sqx: air ? 0.9 : 1 + Math.abs(k) * 0.1, sqy: air ? 1.1 : 1 - Math.abs(k) * 0.1, mood: air ? 'air' : 'happy', blink: 0, t });
    ctx.setTransform(DPR * U, 0, 0, DPR * U, 0, 0);
    // logo
    const cx = Wu / 2, ly = Hu * 0.24;
    const sz = Math.min(92, Wu / 6.4, Hu / 6);
    logo(cx, ly, sz, t);
    T('One-tap sticky platformer', cx, ly + sz * 1.05, Math.max(15, sz * 0.26), '#7a4a1f', 'center', { weight: '700' });
    const pb = Math.sin(t * 3) * 0.04 + 1;
    ctx.save(); ctx.translate(cx, Hu * 0.52); ctx.scale(pb, pb); ctx.translate(-cx, -Hu * 0.52);
    button('play', cx - 110, Hu * 0.52 - 36, 220, 72, 'PLAY', 'orange', () => goto(() => { G.scene = 'map'; G.world = Math.min(2, Math.floor(save.unlocked / 10)); }), { size: 40 });
    ctx.restore();
    soundBtn(Wu - 62, 14, 48);
    button('skinsT', 14, 14, 48, 48, '', 'purple', () => goto(() => { G.skinsFrom = 'title'; G.scene = 'skins'; }), { draw: (x, y, w, h) => { Art.drawRoll(ctx, x + w / 2, y + h / 2 + 1, 15, { skin: curSkin(), ang: G.t * 2, mood: 'happy', t: G.t }); } });
    if (skinsAfford()) { ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(60, 18, 8, 0, TAU); ctx.fill(); T('!', 60, 19, 12, '#fff'); }
    T('by Pikzora', cx, Hu - 18, 14, 'rgba(90,50,20,.7)', 'center', { weight: '700' });
  }
  function logo(cx, cy, sz, t) {
    const words = ['TAPE', 'ROLL', 'RUN'];
    ctx.save(); ctx.translate(cx, cy);
    const rowW = Math.min(Wu - 30, sz * 7.2);
    // draw "TAPE ROLL RUN" in one line if wide, else two lines
    const one = Wu > 560;
    const lines = one ? [words.join(' ')] : ['TAPE ROLL', 'RUN'];
    let yy = one ? 0 : -sz * 0.45;
    lines.forEach((ln, li) => {
      const fs = one ? sz : sz * 0.95;
      ctx.font = '900 ' + fs + 'px ' + FONT;
      const w = ctx.measureText(ln).width; let x = -w / 2;
      for (let i = 0; i < ln.length; i++) {
        const ch = ln[i], cw = ctx.measureText(ch).width; const wob = Math.sin(t * 2.5 + i * 0.6 + li) * 3;
        ctx.save(); ctx.translate(x + cw / 2, yy + wob); ctx.rotate(Math.sin(t * 1.5 + i) * 0.04);
        const col = ['#ff7a4f', '#ffb21f', '#3d9bff', '#3dc47a'][(i + li * 2) % 4];
        ctx.font = '900 ' + fs + 'px ' + FONT; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
        ctx.lineWidth = fs * 0.26; ctx.strokeStyle = '#5a2f12'; ctx.strokeText(ch, 0, fs * 0.06);
        ctx.lineWidth = fs * 0.16; ctx.strokeStyle = '#fff6df'; ctx.strokeText(ch, 0, 0);
        ctx.fillStyle = col; ctx.fillText(ch, 0, 0);
        ctx.restore(); x += cw;
      }
      yy += sz * 1.0;
    });
    ctx.restore();
  }

  // ------------------------------------------------------------ map
  function nodePos(i) {
    const portrait = Wu < 600; const cols = portrait ? 3 : 5, rows = Math.ceil(10 / cols);
    const left = 70, right = Wu - 70, top = portrait ? Hu * 0.3 : 170, bottom = portrait ? Hu - 90 : Hu - 80;
    const row = Math.floor(i / cols); let col = i % cols; if (row % 2) col = cols - 1 - col;
    const x = left + (cols === 1 ? 0 : col * (right - left) / (cols - 1));
    const y = top + (rows === 1 ? 0 : row * (bottom - top) / (rows - 1));
    return { x, y: y + Math.sin(col * 1.7 + row) * 6 };
  }
  function drawMap(dt) {
    const t = G.t, w = G.world;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    Art.drawBackground(ctx, W, Hh, w, t * 1.2, 6, S * 0.8, t);
    ctx.setTransform(DPR * U, 0, 0, DPR * U, 0, 0);
    const pal = Art.PAL[w];
    // header
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, Wu, 70);
    button('back', 12, 10, 50, 50, '', 'gray', () => goto(() => { G.scene = 'title'; }), { draw: (x, y, bw, bh) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x + bw * 0.6, y + bh * 0.28); ctx.lineTo(x + bw * 0.38, y + bh / 2); ctx.lineTo(x + bw * 0.6, y + bh * 0.72); ctx.stroke(); } });
    // world tabs
    const names = Levels.WORLDS.map(q => q.name), tw = Math.min(130, (Wu - 330) / 3 + 20);
    const tabX = Wu / 2 - (tw * 3 + 16) / 2 + (Wu < 600 ? 0 : 0);
    const tabY = Wu < 600 ? 78 : 12;
    for (let i = 0; i < 3; i++) {
      const locked = save.unlocked < i * 10, act = i === w;
      const bx = Wu < 600 ? Wu / 2 - (tw * 3 + 16) / 2 + i * (tw + 8) : Wu / 2 - (tw * 3 + 16) / 2 - 20 + i * (tw + 8);
      button('wt' + i, bx, tabY, tw, 44, names[i], act ? 'orange' : 'gray', () => { if (locked) { Snd.play('no'); G.msg = { t: 1.6, text: 'Finish World ' + i + ' first' }; } else G.world = i; }, { size: tw < 110 ? 15 : 18, disabled: false });
      if (locked) { ctx.fillStyle = 'rgba(0,0,0,.35)'; Art.rr(ctx, bx, tabY + 2, tw, 44, 13); ctx.fill(); lock(bx + tw - 12, tabY + 12, 0.6); }
    }
    // clips + skins
    ctx.fillStyle = 'rgba(0,0,0,.35)'; Art.rr(ctx, Wu - 150, 14, 138, 42, 21); ctx.fill();
    clipIcon(Wu - 130, 36, 28, '#fff'); T(String(save.clips), Wu - 108, 36, 24, '#fff', 'left', { stroke: 'rgba(0,0,0,.2)', sw: 3 });
    button('skinsM', Wu - 62 - 0, 70 + (Wu < 600 ? 0 : 0), 48, 48, '', 'purple', () => goto(() => { G.skinsFrom = 'map'; G.scene = 'skins'; }), { draw: (x, y, bw, bh) => { Art.drawRoll(ctx, x + bw / 2, y + bh / 2 + 1, 15, { skin: curSkin(), ang: G.t * 2, mood: 'happy', t: G.t }); } });
    if (skinsAfford()) { ctx.fillStyle = '#ff4d4d'; ctx.beginPath(); ctx.arc(Wu - 18, 76, 8, 0, TAU); ctx.fill(); T('!', Wu - 18, 77, 12, '#fff'); }
    T('World ' + (w + 1) + ': ' + Levels.WORLDS[w].tag, Wu / 2, Wu < 600 ? 160 : 100, 30, '#fff', 'center', { stroke: Art.shade(pal.accent, -0.35), sw: 7 });
    // path
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 16; ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = nodePos(i); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke();
    ctx.strokeStyle = Art.shade(pal.accent, 0.1); ctx.lineWidth = 8; ctx.setLineDash([10, 10]); ctx.beginPath(); for (let i = 0; i < 10; i++) { const q = nodePos(i); i ? ctx.lineTo(q.x, q.y) : ctx.moveTo(q.x, q.y); } ctx.stroke(); ctx.setLineDash([]);
    for (let i = 0; i < 10; i++) {
      const idx = w * 10 + i, q = nodePos(i), locked = idx > save.unlocked, cur = idx === save.unlocked, done = (save.stars[idx] || 0) > 0;
      const boss = i === 9, rad = boss ? 38 : 31;
      const bob = cur ? Math.sin(t * 4) * 3 : 0;
      ctx.save(); ctx.translate(q.x, q.y);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, rad * 0.9 + 4, rad * 0.9, rad * 0.3, 0, 0, TAU); ctx.fill();
      const col = locked ? ['#b4bfcc', '#7d8a99'] : done ? COL.green : cur ? COL.orange : COL.blue;
      ctx.fillStyle = col[1]; ctx.beginPath(); ctx.arc(0, 5, rad, 0, TAU); ctx.fill();
      ctx.fillStyle = col[0]; ctx.beginPath(); ctx.arc(0, 0, rad, 0, TAU); ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#fff'; ctx.stroke();
      if (locked) lock(0, 0, 1.1); else T(String(i + 1), 0, 2, boss ? 34 : 28, '#fff', 'center', { stroke: col[1], sw: 6 });
      if (boss && !locked) { ctx.fillStyle = '#ff4d4d'; ctx.fillRect(rad * 0.4, -rad - 14, 3, 20); ctx.beginPath(); ctx.moveTo(rad * 0.4 + 3, -rad - 14); ctx.lineTo(rad * 0.4 + 20, -rad - 8); ctx.lineTo(rad * 0.4 + 3, -rad - 2); ctx.fill(); }
      if (!locked) { const sv = save.stars[idx] || 0; for (let s = 0; s < 3; s++) star(-20 + s * 20, rad + 18, 9, s < sv ? '#ffd24a' : 'rgba(0,0,0,.25)', s < sv ? '#b8860b' : null); }
      if (cur) { Art.drawRoll(ctx, 0, -rad - 18 + bob, 16, { skin: curSkin(), ang: t * 2, mood: 'happy', t, sqy: 1 + Math.sin(t * 8) * 0.05 }); }
      ctx.restore();
      hit('lv' + idx, q.x - rad, q.y - rad - 2, rad * 2, rad * 2 + 30, () => {
        if (locked) { Snd.play('no'); G.msg = { t: 1.5, text: 'Locked - finish the previous level' }; return; }
        goto(() => startLevel(idx));
      });
    }
    if (G.msg && G.msg.t > 0) { ctx.globalAlpha = Math.min(1, G.msg.t); ctx.fillStyle = 'rgba(0,0,0,.7)'; Art.rr(ctx, Wu / 2 - 150, Hu - 58, 300, 40, 20); ctx.fill(); T(G.msg.text, Wu / 2, Hu - 38, 16, '#fff'); ctx.globalAlpha = 1; }
  }
  function lock(x, y, s) { ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.fillStyle = '#fff'; Art.rr(ctx, -9, -4, 18, 14, 3); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(0, -4, 6, Math.PI, 0); ctx.stroke(); ctx.fillStyle = '#7d8a99'; ctx.beginPath(); ctx.arc(0, 3, 2.2, 0, TAU); ctx.fill(); ctx.restore(); }

  // ------------------------------------------------------------ skins
  function drawSkins(dt) {
    const t = G.t;
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); Art.drawBackground(ctx, W, Hh, 1, t * 1.2, 6, S * 0.8, t);
    ctx.setTransform(DPR * U, 0, 0, DPR * U, 0, 0);
    ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(0, 0, Wu, 70);
    button('backS', 12, 10, 50, 50, '', 'gray', () => goto(() => { G.scene = G.skinsFrom || 'map'; }), { draw: (x, y, bw, bh) => { ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(x + bw * 0.6, y + bh * 0.28); ctx.lineTo(x + bw * 0.38, y + bh / 2); ctx.lineTo(x + bw * 0.6, y + bh * 0.72); ctx.stroke(); } });
    T('Tape Skins', Wu / 2, 36, 32, '#fff', 'center', { stroke: '#7a4aa8', sw: 7 });
    ctx.fillStyle = 'rgba(0,0,0,.35)'; Art.rr(ctx, Wu - 150, 14, 138, 42, 21); ctx.fill(); clipIcon(Wu - 130, 36, 28, '#fff'); T(String(save.clips), Wu - 108, 36, 24, '#fff', 'left');
    const cw = 134, ch = 200, gap = 10; const cols = Math.max(2, Math.min(4, Math.floor((Wu - 20) / (cw + gap)))); const rows = Math.ceil(Art.SKINS.length / cols);
    const gw = cols * cw + (cols - 1) * gap, x0 = (Wu - gw) / 2, y0 = 80 + Math.max(0, (Hu - 80 - rows * (ch + gap)) / 2 - 6);
    Art.SKINS.forEach((sk, i) => {
      const cx = x0 + (i % cols) * (cw + gap), cy = y0 + Math.floor(i / cols) * (ch + gap);
      const owned = save.skins.indexOf(sk.id) >= 0, eq = save.skin === sk.id;
      ctx.fillStyle = 'rgba(0,0,0,.2)'; Art.rr(ctx, cx, cy + 5, cw, ch, 20); ctx.fill();
      ctx.fillStyle = eq ? '#fff3c4' : '#fff'; Art.rr(ctx, cx, cy, cw, ch, 20); ctx.fill(); ctx.lineWidth = eq ? 5 : 3; ctx.strokeStyle = eq ? '#ffb21f' : '#d9c7a5'; ctx.stroke();
      Art.drawRoll(ctx, cx + cw / 2, cy + 40, 28, { skin: sk, ang: t * 1.5, mood: eq ? 'win' : 'happy', t });
      ctx.save(); ctx.beginPath(); ctx.rect(cx + 10, cy + 70, cw - 20, 8); ctx.clip(); Art.drawTrail(ctx, (() => { const a = []; for (let k = 0; k < 20; k++) a.push({ x: cx + 10 + k * 6.2, y: cy + 74, d: k * 6.2 / 22 }); return a; })().map(q => ({ x: q.x / 1, y: q.y, d: q.d })), sk, t); ctx.restore();
      T(sk.name, cx + cw / 2, cy + 92, 14, '#5a3a1a', 'center', { weight: '800' });
      if (owned) {
        button('sk' + sk.id, cx + 14, cy + ch - 62, cw - 28, 42, eq ? 'EQUIPPED' : 'USE', eq ? 'green' : 'blue', () => { save.skin = sk.id; persist(); }, { size: 16 });
      } else {
        const can = save.clips >= sk.price;
        button('bk' + sk.id, cx + 14, cy + ch - 90, cw - 28, 36, '', can ? 'orange' : 'gray', () => {
          if (can) { save.clips -= sk.price; save.skins.push(sk.id); save.skin = sk.id; persist(); Snd.play('buy'); } else { Snd.play('no'); G.msg = { t: 1.6, text: 'Need ' + (sk.price - save.clips) + ' more clips - collect them in levels!' }; }
        }, { size: 15, alwaysHit: true, draw: (x, y, w, h) => { clipIcon(x + w / 2 - 22, y + h / 2, 22, '#fff'); T(String(sk.price), x + w / 2 + 2, y + h / 2 + 1, 18, '#fff', 'left', { stroke: 'rgba(0,0,0,.25)', sw: 3 }); } });
        button('ad' + sk.id, cx + 14, cy + ch - 44, cw - 28, 30, 'Free (ad)', 'purple', async () => {
          if (G.busy) return; G.busy = true; const ok = await Platform.rewardedAd(); G.lastAd = Date.now(); G.busy = false;
          if (ok) { save.skins.push(sk.id); save.skin = sk.id; persist(); Snd.play('buy'); }
        }, { size: 13 });
      }
    });
    if (G.msg && G.msg.t > 0) { ctx.globalAlpha = Math.min(1, G.msg.t); ctx.fillStyle = 'rgba(0,0,0,.75)'; Art.rr(ctx, Wu / 2 - 190, Hu - 54, 380, 38, 19); ctx.fill(); T(G.msg.text, Wu / 2, Hu - 35, 15, '#fff'); ctx.globalAlpha = 1; }
  }

  // ------------------------------------------------------------ play rendering
  function worldTransform(sx, sy) {
    ctx.setTransform(DPR * S, 0, 0, DPR * S, (-G.cam.x * S + (sx || 0)) * DPR, (-G.cam.y * S + Hh / 2 + (sy || 0)) * DPR);
  }
  function drawPlay(dt) {
    const lv = G.lv, st = G.st, p = st.p, t = G.t;
    const a = clamp(G.acc / DT, 0, 1);
    const px = lerp(G.prev.x, p.x, a), py = lerp(G.prev.y, p.y, a);
    const vw = W / S, vh = Hh / S;
    // camera
    const cam = G.cam;
    let tx = px - vw * (vw < 14 ? 0.3 : 0.28) + 0.4; tx = clamp(tx, -1.5, Math.max(-1.5, lv.W - vw + 1));
    const minC = -9 + vh / 2, maxC = 13.4 - vh / 2;
    let ty = vh >= 22.4 ? 8 - 0.12 * vh : clamp(lerp(py, 5.4, 0.35), minC, maxC);
    if (!cam.init) { cam.x = tx; cam.y = ty; cam.init = true; }
    const k = 1 - Math.exp(-dt * 9); cam.x += (tx - cam.x) * k; cam.y += (ty - cam.y) * (1 - Math.exp(-dt * 5));
    G.shake = Math.max(0, G.shake - dt);
    const shk = G.shake > 0 ? G.shake * 22 * S / 40 : 0, shx = (Math.random() - 0.5) * shk, shy = (Math.random() - 0.5) * shk;
    // background
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    Art.drawBackground(ctx, W, Hh, lv.world, cam.x, cam.y, S, t);
    worldTransform(shx, shy);
    const L = cam.x - 2, R = cam.x + vw + 2, pal = Art.PAL[lv.world];
    // void floor
    const fg = ctx.createLinearGradient(0, 12.2, 0, 15); fg.addColorStop(0, ['#5a3a24', '#6f5a8c', '#37455a'][lv.world]); fg.addColorStop(1, ['#2d1c10', '#3a2d52', '#1a2230'][lv.world]);
    ctx.fillStyle = fg; ctx.fillRect(cam.x - 3, 12.2, vw + 6, 60);
    ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(cam.x - 3, 12.2, vw + 6, 0.08);
    // pits between desk sections
    { const gs = lv.solids.filter(s => s.k === 'g'); const pg = ctx.createLinearGradient(0, 8, 0, 14); pg.addColorStop(0, ['#7a4a26', '#8c6aa6', '#4c5d75'][lv.world]); pg.addColorStop(1, ['#2d1c10', '#3a2d52', '#1a2230'][lv.world]);
      for (let i = 0; i + 1 < gs.length; i++) { const a = gs[i], b = gs[i + 1], x0 = a.x + a.w, x1 = b.x; if (x1 - x0 > 0.2 && x1 > L && x0 < R) { ctx.fillStyle = pg; ctx.fillRect(x0, Math.min(a.y, b.y), x1 - x0, 20); } } }
    // hints
    for (const h of lv.hints) { const d = px - h.x; if (d > -8 && d < 9) { let tx2 = h.text; if (tx2.startsWith('TAP or SPACE')) tx2 = isTouch ? 'TAP to jump' : 'TAP / CLICK / SPACE to jump'; if (tx2.startsWith('HOLD')) tx2 = tx2.replace('HOLD', isTouch ? 'HOLD' : 'HOLD'); Art.drawHint(ctx, h.x + 1.5, 3.6, tx2, clamp(1 - Math.abs(d - 0.5) / 8, 0, 1), t); } }
    // goal
    Art.drawGoal(ctx, lv.goal.x + 2.2, 8, t, curSkin());
    for (const s of lv.solids) if (s.x < R && s.x + s.w > L) Art.drawSolid(ctx, s, lv.world, t, L, R);
    for (const z of lv.zones) if (z.x < R && z.x + z.w > L) Art.drawZone(ctx, z, st.t, Sim);
    for (const h of lv.hz) if (Math.abs(h.x - cam.x - vw / 2) < vw / 2 + 4) Art.drawHazard(ctx, h, st.t, Sim, lv.world);
    lv.pk.forEach((k2, i) => { if (!(st.got & (1 << i)) && k2.x > L && k2.x < R) Art.drawPickup(ctx, k2, t, curSkin()); });
    // trail
    const skin = curSkin(), r = Sim.radius(p.s), hb = Sim.hbox(p.s);
    let tr = G.trail, i0 = tr.length; while (i0 > 0 && tr[i0 - 1].x > L - 1) i0--; i0 = Math.max(0, i0 - 1);
    const seg = tr.slice(i0);
    const contact = p.ground ? { x: px, y: py + hb } : p.ceil ? { x: px, y: py - hb } : p.climbing ? { x: px + hb, y: py } : { x: px - r * 0.3, y: py + hb * 0.55 };
    if (seg.length) { const lastp = seg[seg.length - 1]; seg.push({ x: contact.x, y: contact.y, d: lastp.d + Math.hypot(contact.x - lastp.x, contact.y - lastp.y) }); }
    if (st.status !== 'dead' || G.overlay === 'dying') Art.drawTrail(ctx, seg, skin, t);
    // roll
    G.blink -= dt; if (G.blink < -0.12) { G.blink = 2 + Math.random() * 2.5; }
    const blink = G.blink < 0 ? clamp(1 - Math.abs(G.blink + 0.06) / 0.06, 0, 1) : 0;
    let mood = 'happy';
    if (st.status === 'won') mood = 'win'; else if (st.status === 'dead') mood = 'dead'; else if (p.ceil || p.climbing) mood = 'determined'; else if (hazardNear(p, st, lv)) mood = 'scared'; else if (p.s < 0.2) mood = 'sad'; else if (!p.ground) mood = 'air';
    const sqy = G.sq.y, sqx = clamp(1 / Math.sqrt(sqy), 0.75, 1.35);
    let ax = 0, ay = 1; if (p.ceil) ay = -1; else if (p.climbing) { ax = 1; ay = 0; }
    let ry = py, alpha = 1, rr = r;
    if (G.overlay === 'winning' || G.overlay === 'complete') { const wt = G.doneT; ry = py - Math.abs(Math.sin(wt * 7)) * 0.8 * Math.max(0, 1 - wt * 0.5); }
    if (st.status === 'dead') { alpha = clamp(1 - G.deathT * 3, 0, 1); }
    const ang = G.ang;
    if (alpha > 0.02 && !(st.status === 'dead' && st.cause === 'fell' && false)) {
      const inv = p.inv > 0 && Math.floor(t * 14) % 2 === 0 ? 0.45 : 1;
      Art.drawRoll(ctx, px, ry, rr, { skin, ang, sqx, sqy, ax, ay, mood, blink, alpha: alpha * inv, t, look: p.ceil ? 0.2 : 0.4, lookY: p.vy > 2 ? 0.7 : p.vy < -2 ? -0.7 : 0 });
    }
    // particles
    for (const q of G.parts) {
      const f = q.life / q.max;
      if (q.type === 0) { ctx.globalAlpha = (1 - f) * 0.9; ctx.fillStyle = q.col; ctx.beginPath(); ctx.arc(q.x, q.y, q.size * (1 + f * 0.6), 0, TAU); ctx.fill(); }
      else if (q.type === 1) { ctx.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.col; ctx.fillRect(-q.size, -q.size * 0.5, q.size * 2, q.size); ctx.restore(); }
      else { ctx.globalAlpha = f > 0.7 ? (1 - f) / 0.3 : 1; ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.fillStyle = q.col; ctx.fillRect(-q.size, -0.06, q.size * 2, 0.12); ctx.restore(); }
    }
    ctx.globalAlpha = 1;
    for (const f of G.floats) { const e = f.life / f.max; ctx.globalAlpha = 1 - e * e; ctx.font = '800 0.5px ' + FONT; ctx.textAlign = 'center'; ctx.lineWidth = 0.1; ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.strokeText(f.text, f.x, f.y - e * 1.2); ctx.fillStyle = f.col; ctx.fillText(f.text, f.x, f.y - e * 1.2); }
    ctx.globalAlpha = 1;
    ctx.setTransform(DPR * U, 0, 0, DPR * U, 0, 0);
    if (!qs.get('nohud')) drawHUD(dt, px);
    if (G.flash > 0) { ctx.fillStyle = 'rgba(255,255,255,' + G.flash + ')'; ctx.fillRect(0, 0, Wu, Hu); G.flash = Math.max(0, G.flash - dt * 2); }
  }

  function drawHUD(dt, px) {
    const lv = G.lv, st = G.st, p = st.p, t = G.t;
    const m = 12;
    // tape meter
    const bw = Math.min(190, Wu * 0.36), bx = m + 40, by = m + 8;
    ctx.fillStyle = 'rgba(0,0,0,.35)'; Art.rr(ctx, m, m, bw + 58, 44, 22); ctx.fill();
    Art.drawRoll(ctx, m + 24, m + 22, 8 + 10 * p.s, { skin: curSkin(), ang: t, mood: 'happy', t, face: p.s > 0.3 });
    ctx.fillStyle = 'rgba(255,255,255,.2)'; Art.rr(ctx, bx + 6, by + 6, bw, 18, 9); ctx.fill();
    const f = clamp(p.s, 0, 1), col = f > 0.5 ? '#6fe08a' : f > 0.25 ? '#ffc93c' : '#ff5a4d';
    if (f > 0.01) { ctx.fillStyle = col; Art.rr(ctx, bx + 6, by + 6, Math.max(14, bw * f), 18, 9); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; Art.rr(ctx, bx + 10, by + 8, Math.max(8, bw * f - 8), 5, 3); ctx.fill(); }
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(bx + 6 + bw * 0.35, by + 3); ctx.lineTo(bx + 6 + bw * 0.35, by + 27); ctx.stroke();
    if (f < 0.22) { ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 12); T('LOW TAPE!', bx + 6 + bw / 2, by + 41, 13, '#ff8a80', 'center', { stroke: 'rgba(0,0,0,.5)', sw: 3 }); ctx.globalAlpha = 1; }
    // clips
    const cy = m + 62; ctx.fillStyle = 'rgba(0,0,0,.35)'; Art.rr(ctx, m, cy, 20 + lv.clipCount * 30, 32, 16); ctx.fill();
    for (let i = 0; i < lv.clipCount; i++) { const got = i < st.clips; const sc = 24 * (1 + (got && i === st.clips - 1 ? Math.max(0, G.hudClip) * 0.6 : 0)); clipIcon(m + 24 + i * 30, cy + 16, sc, got ? '#ffffff' : 'rgba(255,255,255,.3)'); }
    G.hudClip = Math.max(0, G.hudClip - dt);
    // progress
    const pw = Math.min(260, Wu * 0.34), pxx = Wu / 2 - pw / 2;
    if (Wu > 560) {
      ctx.fillStyle = 'rgba(0,0,0,.35)'; Art.rr(ctx, pxx, m + 4, pw, 14, 7); ctx.fill();
      const pr = clamp(px / lv.goal.x, 0, 1); ctx.fillStyle = '#ffd24a'; Art.rr(ctx, pxx + 2, m + 6, Math.max(10, (pw - 4) * pr), 10, 5); ctx.fill();
      T((lv.world + 1) + '-' + ((lv.idx % 10) + 1) + '  ' + lv.name, Wu / 2, m + 32, 14, '#fff', 'center', { stroke: 'rgba(0,0,0,.45)', sw: 4, weight: '700' });
    }
    // buttons
    soundBtn(Wu - 62, m, 46);
    button('pause', Wu - 62 - 54, m, 46, 46, '', 'gray', togglePause, { sfx: true, draw: (x, y, w, h) => { ctx.fillStyle = '#fff'; Art.rr(ctx, x + w * 0.3, y + h * 0.26, w * 0.15, h * 0.48, 3); ctx.fill(); Art.rr(ctx, x + w * 0.55, y + h * 0.26, w * 0.15, h * 0.48, 3); ctx.fill(); } });
    // level title banner
    if (G.levelTitleT > 0 && Wu <= 560) { ctx.globalAlpha = clamp(G.levelTitleT, 0, 1); T((lv.world + 1) + '-' + ((lv.idx % 10) + 1) + '  ' + lv.name, Wu / 2, Hu * 0.2, 22, '#fff', 'center', { stroke: 'rgba(0,0,0,.5)', sw: 6 }); ctx.globalAlpha = 1; }
    G.levelTitleT -= dt;
    // overlays
    if (G.overlay === 'pause') drawPause();
    else if (G.overlay === 'dead') drawDead(dt);
    else if (G.overlay === 'complete') drawComplete(dt);
    else if (G.overlay === 'ad') { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(0, 0, Wu, Hu); T('Loading...', Wu / 2, Hu / 2, 30, '#fff'); }
    if (G.overlay === 'dying' && G.deathT > 0.35) { /* panel appears via dead */ }
  }

  function drawPause() {
    ctx.fillStyle = 'rgba(30,15,5,.55)'; ctx.fillRect(0, 0, Wu, Hu);
    const w = 300, h = 300, x = Wu / 2 - w / 2, y = Hu / 2 - h / 2;
    panel(x, y, w, h, 'PAUSED');
    button('resume', x + 40, y + 52, w - 80, 56, 'RESUME', 'orange', togglePause, { size: 26 });
    button('restart', x + 40, y + 124, w - 80, 48, 'Restart', 'blue', () => { retry(); }, { size: 20 });
    button('tomap', x + 40, y + 190, w - 80, 48, 'Level map', 'gray', () => goto(toMap), { size: 20 });
    T('Space / tap = jump   Hold = stick', Wu / 2, y + h - 22, 13, '#7a4a1f', 'center', { weight: '700' });
  }
  function drawDead(dt) {
    const w = Math.min(340, Wu - 30), h = G.deaths >= 3 ? 340 : 280, x = Wu / 2 - w / 2, y = Hu / 2 - h / 2 + 10;
    const e = ease(G.deathT2 || 0); G.deathT2 = (G.deathT2 || 0) + dt * 4;
    ctx.fillStyle = 'rgba(30,15,5,' + 0.35 * e + ')'; ctx.fillRect(0, 0, Wu, Hu);
    ctx.save(); const sc = 0.7 + 0.3 * backOut(G.deathT2); ctx.translate(Wu / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-Wu / 2, -(y + h / 2)); ctx.globalAlpha = e;
    panel(x, y, w, h, 'OOPS!');
    T(DEATH_MSG[G.st.cause] || 'Oops!', Wu / 2, y + 52, 22, '#7a3a1f', 'center');
    button('retry', x + 30, y + 78, w - 60, 66, 'RETRY', 'orange', retry, { size: 36 });
    button('contad', x + 30, y + 160, w - 60, 48, 'Continue +tape (ad)', 'purple', adContinue, { size: 17 });
    if (G.deaths >= 3) button('skipad', x + 30, y + 222, w - 60, 44, 'Skip level (ad)', 'green', adSkip, { size: 17 });
    button('mapd', x + w / 2 - 70, y + h - 54, 140, 38, 'Level map', 'gray', () => goto(toMap), { size: 15 });
    ctx.restore();
  }
  function drawComplete(dt) {
    const t = G.doneT; G.doneT += dt;
    const w = Math.min(380, Wu - 24), h = 410, x = Wu / 2 - w / 2, y = Hu / 2 - h / 2 + 6;
    const e = ease(t * 3);
    ctx.fillStyle = 'rgba(30,15,5,' + 0.4 * e + ')'; ctx.fillRect(0, 0, Wu, Hu);
    ctx.save(); const sc = 0.6 + 0.4 * backOut(t * 2.5); ctx.translate(Wu / 2, y + h / 2); ctx.scale(sc, sc); ctx.translate(-Wu / 2, -(y + h / 2)); ctx.globalAlpha = e;
    panel(x, y, w, h, G.skipped ? 'SKIPPED' : 'COMPLETE!');
    // stars
    for (let i = 0; i < 3; i++) {
      const st0 = 0.45 + i * 0.32, k = clamp((t - st0) * 4, 0, 1), got = i < G.stars;
      const sx = Wu / 2 + (i - 1) * 78, sy = y + 82 - (i === 1 ? 10 : 0);
      star(sx, sy, 38, 'rgba(120,80,40,.25)');
      if (got && k > 0) { const s2 = backOut(k); ctx.save(); ctx.translate(sx, sy); ctx.scale(s2, s2); ctx.rotate((1 - k) * 0.8); star(0, 0, 38, '#ffd24a', '#c98a00'); ctx.restore(); if (!G['sp' + i] && k > 0.2) { G['sp' + i] = 1; Snd.play('star', i); puff(0, 0, 0, '', 0, 0, 0); } }
    }
    if (t < 0.05) { G.sp0 = G.sp1 = G.sp2 = 0; }
    const lv = G.lv, st = G.st, p = st.p;
    const rows = [['Finish the level', true], ['Tape left 35%+   (' + Math.round(p.s * 100) + '%)', p.s >= 0.35 && !G.skipped], ['All paper clips   (' + st.clips + '/' + lv.clipCount + ')', st.clips >= lv.clipCount && !G.skipped]];
    rows.forEach((r, i) => { const ry = y + 150 + i * 28; ctx.fillStyle = r[1] ? '#3aa655' : '#b9a58a'; ctx.beginPath(); ctx.arc(x + 40, ry, 9, 0, TAU); ctx.fill(); if (r[1]) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x + 35, ry); ctx.lineTo(x + 39, ry + 4); ctx.lineTo(x + 46, ry - 4); ctx.stroke(); } T(r[0], x + 58, ry + 1, 15, r[1] ? '#3a2a1a' : '#9a8a72', 'left', { weight: '700' }); });
    if (!G.skipped) { clipIcon(Wu / 2 - 52, y + 246, 28, '#7a8896'); T('+' + G.newClips + ' clips', Wu / 2 - 30, y + 247, 22, '#7a4a1f', 'left'); }
    const last = G.lvIdx >= NL - 1;
    button('next', x + 28, y + 276, w - 56, 62, last ? 'FINISH' : 'NEXT', 'orange', nextLevel, { size: 34 });
    button('again', x + 28, y + 352, (w - 56) / 2 - 6, 40, 'Replay', 'blue', retry, { size: 17 });
    button('mapc', x + 28 + (w - 56) / 2 + 6, y + 352, (w - 56) / 2 - 6, 40, 'Map', 'gray', () => goto(toMap), { size: 17 });
    ctx.restore();
  }

  // ------------------------------------------------------------ main loop
  G.acc = 0; let lastT = performance.now(), fpsFrames = 0;
  window.__fps = 0; let fpsT = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - lastT) / 1000; lastT = now; if (dt > 0.1) dt = 0.1; if (dt < 0) dt = 0;
    G.t += dt; fpsT += dt; fpsFrames++; if (fpsT >= 0.5) { window.__fps = fpsFrames / fpsT; fpsFrames = 0; fpsT = 0; }
    window.__frames = (window.__frames || 0) + 1;
    updateFade(dt);
    if (G.msg) G.msg.t -= dt;
    if (G.scene === 'play') {
      if (!G.overlay || G.overlay === 'winning' || G.overlay === 'dying') {
        G.acc += dt;
        let n = 0;
        while (G.acc >= DT && n < 6) { if (G.st.status === 'run') stepGame(); G.acc -= DT; n++; }
        if (n >= 6) G.acc = 0;
        if (G.st.status === 'run') { G.sq.vy += ((1 - G.sq.y) * 260 - G.sq.vy * 13) * dt; G.sq.y += G.sq.vy * dt; }
        else { G.sq.vy += ((1 - G.sq.y) * 260 - G.sq.vy * 13) * dt; G.sq.y += G.sq.vy * dt; }
      } else G.acc = 0;
      updateParts(dt);
      if (G.overlay === 'winning') { G.doneT += dt; if (G.doneT > 1.0) { G.doneT = 0; finishLevel(false); } }
      if (G.overlay === 'dying') { G.deathT += dt; if (G.deathT > 0.55) { G.overlay = 'dead'; G.deathT2 = 0; } }
      if (G.overlay === 'dead') G.deathT += dt;
    }
    G.btns = [];
    if (G.btnsPt) G.btnsPt = null;
    if (G.pressedBtn && G.pressedBtn.pt > 0) G.pressedBtn.pt -= dt;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    try {
      if (G.scene === 'title') drawTitle(dt);
      else if (G.scene === 'map') drawMap(dt);
      else if (G.scene === 'skins') drawSkins(dt);
      else if (G.scene === 'play') drawPlay(dt);
    } catch (e) { console.error('draw error', e); }
    if (G.fade.a > 0) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.fillStyle = 'rgba(255,238,205,' + G.fade.a + ')'; ctx.fillRect(0, 0, cv.width, cv.height); }
  }

  // ------------------------------------------------------------ autotest hooks
  window.__game = {
    G, save, Snd,
    startLevel: i => { Snd.init(); startLevel(i); }, retry, toMap, toTitle, nextLevel, togglePause,
    press: () => { pressDown(); }, release: () => pressUp(),
    status: () => G.st ? { status: G.st.status, cause: G.st.cause, x: G.st.p.x, y: G.st.p.y, s: G.st.p.s, clips: G.st.clips, t: G.st.t, overlay: G.overlay, scene: G.scene, stars: G.stars, deaths: G.deaths } : { scene: G.scene },
    botRun(idx, acts, maxSec) {
      return new Promise(res => {
        startLevel(idx); G.bot = { inputs: Bot.frameInputs(acts), i: 0 };
        const t0 = performance.now();
        const iv = setInterval(() => {
          const done = G.overlay === 'complete' || G.overlay === 'dead';
          if (done || (maxSec && performance.now() - t0 > maxSec * 1000)) { clearInterval(iv); G.bot = null; res({ done, overlay: G.overlay, ms: performance.now() - t0 }); }
        }, 100);
      });
    },
    buttons: () => G.btns.map(b => ({ id: b.id, x: b.x, y: b.y, w: b.w, h: b.h })),
    warp(idx, acts, frames) {
      startLevel(idx); G.bot = { inputs: Bot.frameInputs(acts), i: 0 };
      for (let i = 0; i < frames && G.st.status === 'run'; i++) { stepGame(); }
      G.cam.init = false; G.trail.length = Math.max(0, G.trail.length); return G.st.status;
    },
    setSave(o) { Object.assign(save, o); persist(); },
    finishNow() { G.st.status = 'won'; finishLevel(false); },
    fastKill() { G.st.p.y = 99; },
    spent: () => Platform.calls,
    NL
  };
  window.__game.Platform = Platform;

  // init
  Platform.init().then(() => { Platform.loadingDone(); });
  requestAnimationFrame(t => { lastT = t; requestAnimationFrame(frame); });
})();
