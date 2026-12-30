'use strict';
/* Tape Roll Run - all art is drawn in code (canvas). World units = tiles. */
const Art = (function () {
  const TAU = Math.PI * 2;
  const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
  function rr(c, x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
  function shade(hex, f) { // f -1..1
    const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    if (f < 0) { r *= 1 + f; g *= 1 + f; b *= 1 + f; } else { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }

  // ---------------- skins ----------------
  const SKINS = [
    { id: 'classic', name: 'Classic Blue', price: 0, base: '#4aa8ff', pat: 'plain' },
    { id: 'masking', name: 'Masking Tape', price: 15, base: '#ead7a4', pat: 'crinkle' },
    { id: 'duct', name: 'Duct Tape', price: 35, base: '#a9b0b8', pat: 'duct' },
    { id: 'dots', name: 'Washi Dots', price: 55, base: '#ff9ec4', pat: 'dots' },
    { id: 'stripes', name: 'Washi Stripes', price: 55, base: '#7fe0c0', pat: 'stripes' },
    { id: 'hearts', name: 'Washi Hearts', price: 80, base: '#c7a6ff', pat: 'hearts' },
    { id: 'glitter', name: 'Glitter Tape', price: 120, base: '#ff6fd8', pat: 'glitter' },
    { id: 'gold', name: 'Golden Tape', price: 220, base: '#ffc928', pat: 'gold' }
  ];
  const skinById = id => SKINS.find(s => s.id === id) || SKINS[0];

  function heart(c, x, y, s) { c.beginPath(); c.moveTo(x, y + s * 0.9); c.bezierCurveTo(x - s * 1.4, y - s * 0.1, x - s * 0.7, y - s * 1.0, x, y - s * 0.35); c.bezierCurveTo(x + s * 0.7, y - s * 1.0, x + s * 1.4, y - s * 0.1, x, y + s * 0.9); c.fill(); }
  function sparkle(c, x, y, s) { c.beginPath(); c.moveTo(x, y - s); c.quadraticCurveTo(x, y, x + s, y); c.quadraticCurveTo(x, y, x, y + s); c.quadraticCurveTo(x, y, x - s, y); c.quadraticCurveTo(x, y, x, y - s); c.fill(); }

  // pattern mark at local pos (used on roll and on trail) ; seed varies marks
  function mark(c, skin, x, y, s, seed, t) {
    switch (skin.pat) {
      case 'dots': c.fillStyle = 'rgba(255,255,255,.9)'; c.beginPath(); c.arc(x, y, s * 0.55, 0, TAU); c.fill(); break;
      case 'hearts': c.fillStyle = 'rgba(255,255,255,.9)'; heart(c, x, y, s * 0.6); break;
      case 'glitter': { const tw = 0.6 + 0.4 * Math.sin(t * 8 + seed * 7); c.fillStyle = seed % 2 ? 'rgba(255,255,255,' + tw + ')' : 'rgba(255,240,120,' + tw + ')'; sparkle(c, x, y, s * 0.8 * tw); break; }
      case 'gold': c.fillStyle = 'rgba(255,255,230,.8)'; c.beginPath(); c.arc(x, y, s * 0.3, 0, TAU); c.fill(); break;
    }
  }

  // ---------------- roll ----------------
  function drawRoll(c, x, y, r, o) {
    const skin = o.skin, base = skin.base;
    c.save();
    const ax = o.ax || 0, ay = o.ay === undefined ? 1 : o.ay;
    const px = x + ax * r, py = y + ay * r;
    c.translate(px, py); c.scale(o.sqx || 1, o.sqy || 1); c.translate(-px, -py);
    if (o.alpha !== undefined) c.globalAlpha = o.alpha;
    // shadow-ish outline
    c.lineJoin = 'round';
    let g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, r * 0.1, x, y, r);
    if (skin.pat === 'gold') { g.addColorStop(0, '#fff6b0'); g.addColorStop(0.5, '#ffc928'); g.addColorStop(1, '#c78a00'); }
    else { g.addColorStop(0, shade(base, 0.45)); g.addColorStop(0.6, base); g.addColorStop(1, shade(base, -0.28)); }
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.lineWidth = Math.max(0.035, r * 0.07); c.strokeStyle = shade(base, -0.55); c.stroke();
    // texture (rotating)
    c.save(); c.beginPath(); c.arc(x, y, r * 0.97, 0, TAU); c.clip();
    c.translate(x, y); c.rotate(o.ang || 0);
    if (skin.pat === 'stripes') { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = r * 0.22; for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(i * r * 0.5 - r, -r); c.lineTo(i * r * 0.5 + r, r); c.stroke(); } }
    else if (skin.pat === 'duct') { c.strokeStyle = 'rgba(70,76,84,.35)'; c.lineWidth = r * 0.04; for (let i = -6; i <= 6; i++) { c.beginPath(); c.moveTo(-r, i * r * 0.18); c.lineTo(r, i * r * 0.18 + r * 0.3); c.stroke(); c.beginPath(); c.moveTo(i * r * 0.18, -r); c.lineTo(i * r * 0.18 + r * 0.3, r); c.stroke(); } }
    else if (skin.pat === 'crinkle') { c.strokeStyle = 'rgba(150,120,60,.32)'; c.lineWidth = r * 0.04; for (let i = 0; i < 9; i++) { const a = i * 0.7; c.beginPath(); c.moveTo(Math.cos(a) * r * 0.6, Math.sin(a) * r * 0.6); c.lineTo(Math.cos(a + 0.3) * r * 0.95, Math.sin(a + 0.3) * r * 0.95); c.stroke(); } }
    else if (skin.pat !== 'plain') { for (let i = 0; i < 7; i++) { const a = i * (TAU / 7), rad = r * (i % 2 ? 0.78 : 0.62); mark(c, skin, Math.cos(a) * rad, Math.sin(a) * rad, r * 0.2, i, o.t || 0); } }
    // spiral layers
    c.strokeStyle = 'rgba(0,0,0,.16)'; c.lineWidth = r * 0.04;
    for (let k = 0; k < 2; k++) { c.beginPath(); c.arc(0, 0, r * (0.88 - k * 0.14), 0.5 + k, 4.2 + k); c.stroke(); }
    // loose end tab
    c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = r * 0.07; c.lineCap = 'round'; c.beginPath(); c.arc(0, 0, r * 0.74, 2.2, 3.2); c.stroke();
    c.restore();
    // core ring
    c.strokeStyle = 'rgba(120,80,40,.5)'; c.lineWidth = r * 0.06; c.beginPath(); c.arc(x, y, r * 0.2, 0, TAU); c.stroke();
    // highlight
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(x - r * 0.42, y - r * 0.5, r * 0.22, r * 0.12, -0.7, 0, TAU); c.fill();
    // face
    if (o.face !== false) drawFace(c, x, y, r, o);
    c.restore();
  }

  function drawFace(c, x, y, r, o) {
    const mood = o.mood || 'happy', blink = o.blink || 0;
    const ex = r * 0.3, ey = y - r * 0.04, er = r * 0.17;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const lx = (o.look || 0.35) * er * 0.5, ly = (o.lookY || 0) * er * 0.4;
    if (mood === 'dead') {
      c.strokeStyle = '#3a2a22'; c.lineWidth = r * 0.07;
      for (const sx of [-1, 1]) { const cx = x + sx * ex; c.beginPath(); c.moveTo(cx - er * 0.7, ey - er * 0.7); c.lineTo(cx + er * 0.7, ey + er * 0.7); c.moveTo(cx + er * 0.7, ey - er * 0.7); c.lineTo(cx - er * 0.7, ey + er * 0.7); c.stroke(); }
    } else if (mood === 'win') {
      c.strokeStyle = '#3a2a22'; c.lineWidth = r * 0.075;
      for (const sx of [-1, 1]) { const cx = x + sx * ex; c.beginPath(); c.arc(cx, ey + er * 0.3, er * 0.8, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); }
    } else {
      for (const sx of [-1, 1]) {
        const cx = x + sx * ex;
        c.fillStyle = '#fff'; c.beginPath(); c.ellipse(cx, ey, er * 0.95, er * 1.15 * (1 - blink * 0.92), 0, 0, TAU); c.fill();
        c.strokeStyle = 'rgba(58,42,34,.9)'; c.lineWidth = r * 0.035; c.stroke();
        if (blink < 0.6) { c.fillStyle = '#3a2a22'; c.beginPath(); c.arc(cx + lx, ey + ly, er * (mood === 'scared' ? 0.4 : 0.58), 0, TAU); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(cx + lx - er * 0.18, ey + ly - er * 0.2, er * 0.17, 0, TAU); c.fill(); }
      }
      if (mood === 'scared' || mood === 'sad') { c.strokeStyle = '#3a2a22'; c.lineWidth = r * 0.06; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(x + sx * ex - sx * er * 0.9, ey - er * 1.9 + (sx > 0 ? 0 : 0)); c.lineTo(x + sx * ex + sx * er * 0.9, ey - er * 1.5 - sx * 0.0); c.stroke(); } }
      if (mood === 'determined') { c.strokeStyle = '#3a2a22'; c.lineWidth = r * 0.07; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(x + sx * ex - sx * er * 0.2, ey - er * 1.9); c.lineTo(x + sx * ex + sx * er * 1.1, ey - er * 1.3); c.stroke(); } }
    }
    // cheeks
    c.fillStyle = 'rgba(255,90,120,.35)';
    for (const sx of [-1, 1]) { c.beginPath(); c.ellipse(x + sx * r * 0.52, y + r * 0.28, r * 0.13, r * 0.08, 0, 0, TAU); c.fill(); }
    // mouth
    const my = y + r * 0.38;
    c.strokeStyle = '#3a2a22'; c.fillStyle = '#7a2b2b'; c.lineWidth = r * 0.07;
    if (mood === 'air' || mood === 'scared') { c.beginPath(); c.ellipse(x + r * 0.05, my, r * 0.11, r * (mood === 'scared' ? 0.15 : 0.12), 0, 0, TAU); c.fill(); c.stroke(); }
    else if (mood === 'determined') { c.beginPath(); c.moveTo(x - r * 0.2, my); c.lineTo(x + r * 0.22, my); c.stroke(); c.lineWidth = r * 0.03; for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(x + i * r * 0.1, my - r * 0.04); c.lineTo(x + i * r * 0.1, my + r * 0.04); c.stroke(); } }
    else if (mood === 'dead' || mood === 'sad') { c.beginPath(); c.arc(x, my + r * 0.12, r * 0.18, Math.PI * 1.15, Math.PI * 1.85); c.stroke(); }
    else if (mood === 'win') { c.beginPath(); c.moveTo(x - r * 0.28, my - r * 0.04); c.quadraticCurveTo(x, my + r * 0.4, x + r * 0.28, my - r * 0.04); c.closePath(); c.fill(); c.stroke(); }
    else { c.beginPath(); c.arc(x + r * 0.03, my - r * 0.08, r * 0.2, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); }
    c.restore();
  }

  // ---------------- trail ----------------
  function drawTrail(c, pts, skin, t, tailFade) {
    const n = pts.length; if (n < 2) return;
    const w = 0.2;
    c.save(); c.lineCap = 'round'; c.lineJoin = 'round';
    const path = () => { c.beginPath(); c.moveTo(pts[0].x, pts[0].y); for (let i = 1; i < n; i++) c.lineTo(pts[i].x, pts[i].y); };
    c.globalAlpha = 0.9;
    path(); c.strokeStyle = shade(skin.base, -0.5); c.lineWidth = w + 0.07; c.stroke();
    c.globalAlpha = 1;
    path(); c.strokeStyle = skin.pat === 'gold' ? '#ffc928' : skin.base; c.lineWidth = w; c.stroke();
    path(); c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = w * 0.28; c.save(); c.translate(0, -w * 0.22); c.stroke(); c.restore();
    // pattern marks
    if (skin.pat !== 'plain') {
      const step = 0.5; let last = Math.floor(pts[0].d / step);
      for (let i = 1; i < n; i++) {
        const k = Math.floor(pts[i].d / step);
        if (k !== last) {
          last = k; const p = pts[i];
          if (skin.pat === 'stripes') { c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.09; c.beginPath(); c.moveTo(p.x - 0.03, p.y - w * 0.5); c.lineTo(p.x + 0.03, p.y + w * 0.5); c.stroke(); }
          else if (skin.pat === 'duct') { c.strokeStyle = 'rgba(60,66,74,.45)'; c.lineWidth = 0.02; c.beginPath(); c.moveTo(p.x - 0.07, p.y - w * 0.5); c.lineTo(p.x + 0.07, p.y + w * 0.5); c.stroke(); }
          else if (skin.pat === 'crinkle') { c.strokeStyle = 'rgba(150,120,60,.4)'; c.lineWidth = 0.02; c.beginPath(); c.moveTo(p.x, p.y - w * 0.5); c.lineTo(p.x + 0.03, p.y + w * 0.5); c.stroke(); }
          else mark(c, skin, p.x, p.y, 0.1, k, t);
        }
      }
    }
    c.restore();
  }

  // ---------------- palettes ----------------
  const PAL = [
    { top: '#ffeccb', bot: '#ffc78f', g1: '#d79a58', g2: '#b9783c', gtop: '#f0bb7c', gdark: '#8a5528', plat: '#f6d155', ceil: '#c0594b', far: '#f4c690', mid: '#e8a870', accent: '#ff7a4f' },
    { top: '#e4f8f0', bot: '#bfe7ff', g1: '#e0bd8b', g2: '#c79d66', gtop: '#f2d5a8', gdark: '#9a7544', plat: '#ff9ec4', ceil: '#7a6cd6', far: '#cfe0f5', mid: '#a8d5f2', accent: '#ff6fa8' },
    { top: '#e9f0fb', bot: '#bcd0ec', g1: '#8da6bf', g2: '#6f8aa6', gtop: '#c9d6e3', gdark: '#4a6178', plat: '#f4f6f9', ceil: '#46566a', far: '#d3deee', mid: '#a9bdd9', accent: '#3d9bff' }
  ];

  // ---------------- background ----------------
  function drawBackground(c, W, Hh, world, camX, camY, S, t) {
    const pal = PAL[world];
    const g = c.createLinearGradient(0, 0, 0, Hh); g.addColorStop(0, pal.top); g.addColorStop(1, pal.bot);
    c.fillStyle = g; c.fillRect(0, 0, W, Hh);
    const base = (wy, f) => (wy - camY * f) * S + Hh / 2; // screen y of world y with y-parallax f
    // far layer
    layer(c, W, Hh, world, camX * 0.12, S, 9.5, base(8, 0.55), 0, pal, t);
    layer(c, W, Hh, world, camX * 0.3, S, 5.2, base(8, 0.8), 1, pal, t);
  }
  function layer(c, W, Hh, world, off, S, spacing, baseY, ly, pal, t) {
    const i0 = Math.floor((off * S - 100) / (spacing * S)) - 1, i1 = Math.ceil((off * S + W + 100) / (spacing * S)) + 1;
    for (let i = i0; i <= i1; i++) {
      const hr = hash(i * 3.1 + world * 17 + ly * 5);
      const x = i * spacing * S - off * S + hr * spacing * S * 0.5;
      const kind = Math.floor(hash(i * 1.7 + world * 9 + ly * 3) * 6);
      c.save(); c.translate(x, baseY); c.scale(S, S);
      c.globalAlpha = ly === 0 ? 0.8 : 0.95;
      decor(c, world, ly, kind, hr, pal, t);
      c.restore();
    }
  }
  function decor(c, world, ly, kind, hr, pal, t) {
    const col = ly === 0 ? pal.far : pal.mid, dk = shade(col, -0.18), lt = shade(col, 0.3);
    if (world === 0) {
      if (ly === 0) { // window / bookshelf
        if (kind % 2 === 0) { c.fillStyle = shade('#fff7e0', 0); rr(c, -1.8, -8.6, 3.6, 5.4, 0.3); c.fill(); c.fillStyle = '#ffe9a8'; rr(c, -1.5, -8.3, 3, 4.8, 0.2); c.fill(); c.fillStyle = col; c.fillRect(-0.05, -8.3, 0.1, 4.8); c.fillRect(-1.5, -6, 3, 0.1); c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0.6, -7.2, 0.6, 0, TAU); c.fill(); }
        else { c.fillStyle = col; rr(c, -2, -7, 4, 7, 0.2); c.fill(); for (let r = 0; r < 3; r++) { c.fillStyle = dk; c.fillRect(-1.8, -6.5 + r * 2.2, 3.6, 0.12); for (let k = 0; k < 6; k++) { c.fillStyle = ['#e4725a', '#6fa8dc', '#f2c14e', '#8fc487'][(k + r + (hr * 5 | 0)) % 4]; c.fillRect(-1.7 + k * 0.58, -6.4 + r * 2.2 + (k % 3) * 0.15, 0.44, 1.6 - (k % 3) * 0.15); } } }
      } else {
        const x = 0;
        if (kind === 0) { c.fillStyle = '#e07a5f'; rr(c, -0.7, -1.6, 1.4, 1.6, 0.2); c.fill(); for (let k = 0; k < 4; k++) { c.fillStyle = ['#ffd24a', '#6fb1e8', '#ee6c6c', '#8ad1a0'][k]; c.save(); c.translate(-0.5 + k * 0.33, -1.6); c.rotate(-0.3 + k * 0.2); c.fillRect(-0.1, -1.6, 0.2, 1.6); c.restore(); } }
        else if (kind === 1) { c.strokeStyle = shade('#8a6a4a', -0.1); c.lineWidth = 0.18; c.lineCap = 'round'; c.beginPath(); c.moveTo(-0.8, 0); c.lineTo(-0.2, -2.6); c.lineTo(1.4, -3.6); c.stroke(); c.fillStyle = '#ffd24a'; c.beginPath(); c.moveTo(0.9, -3.3); c.lineTo(2.1, -3.1); c.lineTo(1.7, -4.2); c.closePath(); c.fill(); c.fillStyle = '#6b4f36'; rr(c, -1.2, -0.3, 1.4, 0.3, 0.1); c.fill(); }
        else if (kind === 2) { for (let k = 0; k < 3; k++) { c.fillStyle = ['#e4725a', '#6fa8dc', '#f2c14e'][k]; rr(c, -1.3 + k * 0.1, -0.5 - k * 0.5, 2.6 - k * 0.2, 0.5, 0.1); c.fill(); } }
        else if (kind === 3) { c.fillStyle = '#fff'; rr(c, -0.6, -1.3, 1.2, 1.3, 0.25); c.fill(); c.strokeStyle = '#ffc9a8'; c.lineWidth = 0.1; c.beginPath(); c.arc(0.7, -0.65, 0.35, -1.5, 1.5); c.stroke(); c.fillStyle = '#6b4f36'; c.fillRect(-0.5, -1.2, 1, 0.2); }
        else if (kind === 4) { c.fillStyle = '#6aa86a'; for (let k = 0; k < 5; k++) { c.beginPath(); c.ellipse(Math.cos(k * 1.3) * 0.5, -1.4 - k * 0.15, 0.25, 0.9, k * 1.3 - 1.5, 0, TAU); c.fill(); } c.fillStyle = '#c0714b'; rr(c, -0.6, -0.9, 1.2, 0.9, 0.12); c.fill(); }
        else { c.fillStyle = '#7ec0ee'; c.beginPath(); c.arc(0, -1.3, 1.2, 0, TAU); c.fill(); c.strokeStyle = '#4f8fbd'; c.lineWidth = 0.08; c.beginPath(); c.ellipse(0, -1.3, 0.5, 1.2, 0, 0, TAU); c.stroke(); c.fillStyle = '#4f8fbd'; c.fillRect(-0.1, -0.1, 0.2, 0.1); }
      }
    } else if (world === 1) {
      const cols = ['#ff9ec4', '#ffd36b', '#8fd6c4', '#b79bff', '#ff8d6b'];
      if (ly === 0) { c.fillStyle = col; if (kind % 2 === 0) { rr(c, -2.4, -7.6, 4.8, 6.2, 0.4); c.fill(); c.fillStyle = lt; for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(-1.4 + (k % 2) * 2.8, -6.3 + ((k / 2) | 0) * 2.6, 0.8, 0, TAU); c.fill(); } } else { c.strokeStyle = col; c.lineWidth = 0.16; for (let k = 0; k < 5; k++) { c.beginPath(); c.moveTo(-3, -7 + k * 0.5); c.quadraticCurveTo(0, -8.4 + k * 0.5 + Math.sin(t + k) * 0.1, 3, -7 + k * 0.5); c.stroke(); } c.fillStyle = col; c.fillRect(-3.1, -7.6, 0.2, 2.4); c.fillRect(2.9, -7.6, 0.2, 2.4); } }
      else {
        if (kind % 3 === 0) { const cc = cols[(hr * 5 | 0) % 5]; c.fillStyle = cc; c.beginPath(); c.arc(0, -1.1, 1.1, 0, TAU); c.fill(); c.strokeStyle = shade(cc, -0.25); c.lineWidth = 0.07; for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(0, -1.1, 0.25 + k * 0.2, 0.3 * k, 0.3 * k + 2.4); c.stroke(); } }
        else if (kind % 3 === 1) { const cc = cols[(hr * 7 | 0) % 5]; c.fillStyle = cc; c.beginPath(); c.arc(0, -0.9, 0.9, 0, TAU); c.fill(); c.fillStyle = shade(cc, -0.3); for (const [a, b] of [[-0.25, -1.15], [0.25, -1.15], [-0.25, -0.65], [0.25, -0.65]]) { c.beginPath(); c.arc(a, b, 0.09, 0, TAU); c.fill(); } }
        else { c.fillStyle = '#fff'; rr(c, -0.5, -2, 1, 2, 0.25); c.fill(); c.fillStyle = cols[(hr * 3 | 0) % 5]; c.fillRect(-0.5, -1.2, 1, 0.7); c.fillStyle = '#9aa7b3'; c.fillRect(-0.3, -2.3, 0.6, 0.35); }
      }
    } else {
      if (ly === 0) { c.fillStyle = col; rr(c, -2.6, -8.2, 5.2, 8.2, 0.2); c.fill(); c.fillStyle = lt; for (let a = 0; a < 3; a++) for (let b = 0; b < 4; b++) { c.fillRect(-2.0 + a * 1.4, -7.6 + b * 1.7, 1.0, 1.1); } }
      else {
        if (kind % 3 === 0) { c.fillStyle = '#5f6f86'; rr(c, -1.5, -2.6, 3, 2, 0.15); c.fill(); c.fillStyle = '#9fd0ff'; rr(c, -1.3, -2.4, 2.6, 1.6, 0.1); c.fill(); c.fillStyle = '#5f6f86'; c.fillRect(-0.2, -0.6, 0.4, 0.6); c.fillRect(-0.8, -0.1, 1.6, 0.1); }
        else if (kind % 3 === 1) { c.fillStyle = '#9fb0c4'; rr(c, -0.9, -3, 1.8, 3, 0.1); c.fill(); c.fillStyle = '#8397ad'; for (let k = 0; k < 3; k++) c.fillRect(-0.75, -2.8 + k * 0.95, 1.5, 0.8); c.fillStyle = '#d3dcea'; for (let k = 0; k < 3; k++) c.fillRect(-0.25, -2.4 + k * 0.95, 0.5, 0.08); }
        else { c.fillStyle = '#e2e8f0'; rr(c, -0.7, -1.2, 1.4, 1.2, 0.15); c.fill(); c.fillStyle = '#7bd389'; c.beginPath(); c.arc(0, -1.5, 0.6, 0, TAU); c.fill(); c.fillStyle = '#5ab36a'; c.beginPath(); c.arc(0.3, -1.7, 0.35, 0, TAU); c.fill(); }
      }
    }
  }

  // ---------------- solids ----------------
  function drawSolid(c, s, world, t, camL, camR) {
    const pal = PAL[world];
    if (s.k === 'g') {
      const bot = Math.max(s.y + s.h, 18);
      const g = c.createLinearGradient(0, s.y, 0, s.y + 4); g.addColorStop(0, pal.g1); g.addColorStop(1, pal.g2);
      c.fillStyle = g; c.fillRect(s.x, s.y, s.w, bot - s.y);
      c.fillStyle = pal.gtop; c.fillRect(s.x, s.y, s.w, 0.26);
      c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(s.x, s.y, s.w, 0.07);
      c.fillStyle = pal.gdark; c.fillRect(s.x, s.y + 0.26, s.w, 0.06);
      // side face edges
      const x0 = Math.max(s.x, camL - 1), x1 = Math.min(s.x + s.w, camR + 1);
      c.save(); c.beginPath(); c.rect(s.x, s.y, s.w, bot - s.y); c.clip();
      if (world === 0) { c.strokeStyle = 'rgba(110,60,20,.22)'; c.lineWidth = 0.05; for (let gx = Math.floor(x0 / 2.2) * 2.2; gx < x1; gx += 2.2) { const hh = hash(gx * 3.3 + s.y); for (let k = 0; k < 3; k++) { const y = s.y + 0.7 + k * 1.1 + hh * 0.4; c.beginPath(); c.moveTo(gx, y); c.bezierCurveTo(gx + 0.7, y - 0.15, gx + 1.5, y + 0.15, gx + 2.2, y); c.stroke(); } } }
      else if (world === 1) { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 0.07; c.setLineDash([0.28, 0.2]); c.beginPath(); c.moveTo(s.x, s.y + 0.55); c.lineTo(s.x + s.w, s.y + 0.55); c.stroke(); c.setLineDash([]); c.strokeStyle = 'rgba(120,80,40,.18)'; c.lineWidth = 0.06; for (let gx = Math.floor(x0); gx < x1; gx += 1) { c.beginPath(); c.moveTo(gx, s.y + 1); c.lineTo(gx, bot); c.stroke(); } }
      else { c.strokeStyle = 'rgba(255,255,255,.2)'; c.lineWidth = 0.05; for (let gx = Math.floor(x0 / 3) * 3; gx < x1; gx += 3) { c.beginPath(); c.moveTo(gx, s.y + 0.4); c.lineTo(gx, bot); c.stroke(); } c.fillStyle = 'rgba(0,0,0,.08)'; c.fillRect(s.x, s.y + 0.32, s.w, 0.5); }
      c.restore();
      // left edge highlight
      c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(s.x, s.y, 0.08, bot - s.y);
    } else if (s.k === 'p') { // platform
      if (world === 0) { c.fillStyle = '#f2c94c'; rr(c, s.x, s.y, s.w, s.h, 0.12); c.fill(); c.strokeStyle = '#8a6a1a'; c.lineWidth = 0.04; c.stroke(); c.fillStyle = '#5a4510'; for (let k = 0; k <= s.w * 4; k++) { const hx = s.x + 0.1 + k * 0.25; if (hx > s.x + s.w - 0.1) break; c.fillRect(hx, s.y + 0.02, 0.025, k % 4 === 0 ? 0.26 : 0.14); } c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(s.x + 0.1, s.y + 0.03, s.w - 0.2, 0.05); }
      else if (world === 1) { const cols = ['#ff9ec4', '#ffd36b', '#8fd6c4', '#b79bff']; const n = Math.max(1, Math.round(s.w / 1.2)), w = s.w / n; for (let k = 0; k < n; k++) { c.fillStyle = cols[(Math.floor(s.x) + k) % 4]; rr(c, s.x + k * w + 0.02, s.y, w - 0.04, s.h, 0.2); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.035; c.stroke(); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(s.x + k * w + 0.12, s.y + 0.05, w - 0.24, 0.06); } }
      else { const n = Math.max(1, Math.round(s.w / 0.95)), w = s.w / n; for (let k = 0; k < n; k++) { c.fillStyle = '#4a5a70'; rr(c, s.x + k * w + 0.02, s.y, w - 0.04, s.h + 0.12, 0.12); c.fill(); c.fillStyle = '#f4f6f9'; rr(c, s.x + k * w + 0.04, s.y, w - 0.08, s.h, 0.12); c.fill(); c.fillStyle = '#7d8aa0'; c.font = 'bold 0.28px sans-serif'; c.textAlign = 'center'; c.fillText('QWERTYUIOPASDFGHJKL'[(Math.floor(s.x) * 3 + k * 5) % 19], s.x + k * w + w / 2, s.y + 0.32); } }
    } else { // ceiling slab
      const bot = s.y + s.h;
      if (world === 0) { const cols = ['#c0594b', '#4d7fb3', '#e0a93b', '#5e9e6e', '#8a5fb0']; let x = s.x, i = 0; while (x < s.x + s.w) { const w = 1 + hash(Math.floor(s.x) + i * 1.9) * 1.4; const ww = Math.min(w, s.x + s.w - x); c.fillStyle = cols[(i + Math.floor(s.x)) % 5]; c.fillRect(x, s.y - 4, ww, s.h + 4); c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(x + 0.1, s.y, ww - 0.2, 0.08); c.fillRect(x + 0.1, bot - 0.4, ww - 0.2, 0.08); c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 0.04; c.beginPath(); c.moveTo(x, s.y - 4); c.lineTo(x, bot); c.stroke(); x += w; i++; } c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(s.x, bot - 0.1, s.w, 0.1); }
      else if (world === 1) { c.fillStyle = '#d9a86a'; c.fillRect(s.x, s.y - 4, s.w, s.h + 4); c.strokeStyle = 'rgba(120,70,20,.35)'; c.lineWidth = 0.05; for (let gx = Math.floor(s.x / 2) * 2; gx < s.x + s.w; gx += 2) { c.beginPath(); c.moveTo(gx, s.y - 4); c.lineTo(gx, bot); c.stroke(); } c.fillStyle = 'rgba(255,255,255,.6)'; c.fillRect(s.x, bot - 0.55, s.w, 0.2); c.fillStyle = '#ff9ec4'; for (let gx = s.x + 0.3; gx < s.x + s.w; gx += 0.6) c.fillRect(gx, bot - 0.55, 0.28, 0.2); c.fillStyle = 'rgba(0,0,0,.18)'; c.fillRect(s.x, bot - 0.1, s.w, 0.1); }
      else { c.fillStyle = '#3d4b5f'; c.fillRect(s.x, s.y - 4, s.w, s.h + 4); c.fillStyle = '#566882'; c.fillRect(s.x, bot - 0.5, s.w, 0.5); c.fillStyle = '#7fc2ff'; for (let gx = s.x + 0.6; gx < s.x + s.w - 1; gx += 2.4) { rr(c, gx, bot - 2.3, 1.7, 1.5, 0.12); c.fill(); } c.fillStyle = 'rgba(255,255,255,.25)'; c.fillRect(s.x, bot - 0.5, s.w, 0.06); c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(s.x, bot - 0.1, s.w, 0.1); }
    }
  }

  // ---------------- hazards ----------------
  function drawHazard(c, h, t, Sim, world) {
    switch (h.k) {
      case 'sharp': {
        const x = h.x, y = h.gy;
        c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(x, y, 0.95, 0.12, 0, 0, TAU); c.fill();
        c.fillStyle = '#e8473f'; rr(c, x - 0.75, y - 1.05, 1.5, 1.05, 0.2); c.fill(); c.strokeStyle = '#7d1d19'; c.lineWidth = 0.05; c.stroke();
        c.fillStyle = '#ff7a70'; rr(c, x - 0.65, y - 1.0, 1.3, 0.28, 0.12); c.fill();
        c.fillStyle = '#2b2b33'; c.beginPath(); c.arc(x - 0.2, y - 0.5, 0.2, 0, TAU); c.fill();
        c.fillStyle = '#d6dbe3'; c.beginPath(); c.moveTo(x - 0.55, y - 0.2); c.lineTo(x + 0.05, y - 0.62); c.lineTo(x + 0.05, y - 0.32); c.closePath(); c.fill();
        // crank
        c.save(); c.translate(x + 0.75, y - 0.55); c.rotate(t * 5); c.strokeStyle = '#9aa3ad'; c.lineWidth = 0.09; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(0.3, 0); c.stroke(); c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0.3, 0, 0.1, 0, TAU); c.fill(); c.restore();
        // teeth/spikes warning
        c.fillStyle = '#c9cfd8'; for (let k = 0; k < 3; k++) { c.beginPath(); c.moveTo(x - 0.5 + k * 0.4, y - 1.05); c.lineTo(x - 0.3 + k * 0.4, y - 1.4); c.lineTo(x - 0.1 + k * 0.4, y - 1.05); c.fill(); }
        break; }
      case 'scis': {
        const op = Sim.scisOpen(h, t), len = 5.5, top = h.gy - len;
        const ang = 0.02 + 0.27 * op;
        c.strokeStyle = 'rgba(80,70,60,.6)'; c.lineWidth = 0.07; c.beginPath(); c.moveTo(h.x, top - 12); c.lineTo(h.x, top - 1.1); c.stroke();
        for (const sg of [-1, 1]) {
          c.save(); c.translate(h.x, top); c.rotate(sg * ang);
          // blade
          const gr = c.createLinearGradient(-0.3, 0, 0.3, 0); gr.addColorStop(0, '#f2f5f9'); gr.addColorStop(1, '#a9b3bf');
          c.fillStyle = gr; c.beginPath(); c.moveTo(-0.28, 0); c.lineTo(0.28, 0); c.lineTo(sg > 0 ? 0.08 : 0.0, len); c.lineTo(sg > 0 ? 0.0 : -0.08, len); c.closePath(); c.fill();
          c.strokeStyle = '#6a7380'; c.lineWidth = 0.04; c.stroke();
          // handle ring
          c.strokeStyle = sg > 0 ? '#ff7a4f' : '#ff9a3c'; c.lineWidth = 0.2; c.beginPath(); c.ellipse(sg * -0.38, -0.55, 0.38, 0.5, sg * 0.4, 0, TAU); c.stroke();
          c.restore();
        }
        c.fillStyle = '#6a7380'; c.beginPath(); c.arc(h.x, top, 0.2, 0, TAU); c.fill(); c.fillStyle = '#c5ccd6'; c.beginPath(); c.arc(h.x, top, 0.1, 0, TAU); c.fill();
        // warning flash when about to close
        const q = ((t + h.ph) % h.per) / h.per; if (q > 0.3 && q < 0.45) { c.fillStyle = 'rgba(255,60,60,' + (0.25 + 0.2 * Math.sin(t * 30)) + ')'; c.fillRect(h.x - 0.45, top + 0.4, 0.9, len - 0.4); }
        break; }
      case 'stap': {
        const len = Sim.stapLen(h, t), y0 = h.y0;
        const q = ((t + h.ph) % h.per) / h.per; const warn = q > 0.36 && q < 0.5;
        const sh = warn ? Math.sin(t * 60) * 0.05 : 0;
        // target marker
        c.fillStyle = warn ? 'rgba(255,60,60,.55)' : 'rgba(0,0,0,.12)'; c.fillRect(h.x - 0.9, h.gy - 0.08, 1.8, 0.08);
        c.save(); c.translate(sh, 0);
        c.fillStyle = '#9aa3ad'; c.fillRect(h.x - 0.28, y0 - 12, 0.56, 12 + len - 0.3);
        c.fillStyle = '#c4ccd6'; c.fillRect(h.x - 0.28, y0 - 12, 0.12, 12 + len - 0.3);
        // head
        c.fillStyle = '#e8473f'; rr(c, h.x - 1.0, y0 + len - 1.0, 2.0, 0.85, 0.22); c.fill(); c.strokeStyle = '#7d1d19'; c.lineWidth = 0.05; c.stroke();
        c.fillStyle = '#ff8a80'; rr(c, h.x - 0.9, y0 + len - 0.95, 1.8, 0.22, 0.1); c.fill();
        c.fillStyle = '#c9cfd8'; c.fillRect(h.x - 0.9, y0 + len - 0.2, 1.8, 0.2);
        c.fillStyle = '#2b2b33'; for (let k = -1; k <= 1; k += 2) c.fillRect(h.x + k * 0.5 - 0.05, y0 + len - 0.05, 0.1, 0.12);
        c.restore();
        break; }
      case 'glue': {
        const per = h.per, tau = ((t + h.ph) % per) - h.bulge;
        c.fillStyle = '#ff9a3c'; rr(c, h.x - 0.4, h.y0 - 12, 0.8, 12, 0.1); c.fill(); c.fillStyle = '#ffb870'; c.fillRect(h.x - 0.4, h.y0 - 12, 0.15, 12);
        c.fillStyle = '#6a5a4a'; c.beginPath(); c.moveTo(h.x - 0.45, h.y0); c.lineTo(h.x + 0.45, h.y0); c.lineTo(h.x + 0.14, h.y0 + 0.45); c.lineTo(h.x - 0.14, h.y0 + 0.45); c.closePath(); c.fill();
        let dy = null;
        if (tau <= 0) { const k = (tau + h.bulge) / h.bulge; c.fillStyle = '#fff3b0'; c.beginPath(); c.ellipse(h.x, h.y0 + 0.5 + k * 0.1, 0.1 + 0.14 * k, 0.12 + 0.2 * k, 0, 0, TAU); c.fill(); }
        else { dy = Sim.glueDrop(h, t); if (dy !== null) { c.fillStyle = '#fff3b0'; c.strokeStyle = '#e0b84a'; c.lineWidth = 0.04; c.beginPath(); c.moveTo(h.x, dy - 0.35); c.quadraticCurveTo(h.x + 0.3, dy + 0.1, h.x, dy + 0.25); c.quadraticCurveTo(h.x - 0.3, dy + 0.1, h.x, dy - 0.35); c.fill(); c.stroke(); c.fillStyle = '#fff'; c.beginPath(); c.arc(h.x - 0.07, dy, 0.05, 0, TAU); c.fill(); } }
        // puddle
        const sp = tau > 0 ? Math.min(1, Math.max(0, 1 - (tau - 0.8) * 1.2)) : 0;
        c.fillStyle = 'rgba(255,225,120,' + (0.25 + 0.4 * sp) + ')'; c.beginPath(); c.ellipse(h.x, h.gy, 0.25 + 0.2 * sp, 0.06, 0, 0, TAU); c.fill();
        break; }
    }
  }
  function drawZone(c, z, t, Sim) {
    const on = Sim.zoneOn(z, t);
    if (z.k === 'back') {
      c.save(); c.globalAlpha = 0.5; c.strokeStyle = '#ffffff'; c.lineWidth = 0.07; c.lineCap = 'round';
      for (let k = 0; k < 14; k++) { const yy = z.gy - 0.6 - hash(k * 4.1 + z.x) * 5, sp = 5 + hash(k) * 4, ph = ((t * sp + hash(k * 9) * 20) % (z.w + 2)); const xx = z.x + z.w - ph; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx + 1.1, yy); c.stroke(); }
      c.restore();
      // fan on the wall at end
      fan(c, z.x + z.w - 0.2, z.gy - 5.2, 1.3, t * 14, -1);
    } else {
      const cx = z.x + z.w / 2, by = 12 - 0.2;
      fan(c, cx, by - 0.2, Math.min(2.2, z.w * 0.3), t * (on ? 18 : 3), 0);
      c.save(); c.globalAlpha = on ? 0.5 : 0.12; c.strokeStyle = '#fff'; c.lineWidth = 0.08; c.lineCap = 'round';
      for (let k = 0; k < 16; k++) { const xx = z.x + 0.5 + hash(k * 3.3 + z.x) * (z.w - 1), sp = 6 + hash(k) * 4, ph = (t * sp + hash(k * 7) * 30) % 13; const yy = by - ph; c.beginPath(); c.moveTo(xx, yy); c.lineTo(xx, yy - 0.9); c.stroke(); }
      c.restore();
    }
  }
  function fan(c, x, y, r, ang, dir) {
    c.save(); c.translate(x, y);
    c.fillStyle = '#7d8794'; if (dir === 0) { c.fillRect(-0.15, 0, 0.3, 1.2); c.beginPath(); c.ellipse(0, 1.2, r * 0.6, 0.12, 0, 0, TAU); c.fill(); }
    c.fillStyle = '#dfe5ec'; c.strokeStyle = '#7d8794'; c.lineWidth = 0.08; c.beginPath(); c.ellipse(0, 0, dir === 0 ? r : r * 0.45, r, 0, 0, TAU); c.fill(); c.stroke();
    c.save(); if (dir === 0) c.scale(1, 0.35); c.rotate(ang); c.fillStyle = '#4aa8ff'; for (let k = 0; k < 4; k++) { c.rotate(Math.PI / 2); c.beginPath(); c.ellipse(r * 0.45, 0, r * 0.42, r * 0.17, 0, 0, TAU); c.fill(); } c.restore();
    c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(0, 0, r * 0.14, 0, TAU); c.fill();
    c.restore();
  }

  // ---------------- pickups / goal ----------------
  function drawPickup(c, k, t, skin) {
    const bob = Math.sin(t * 3 + k.x) * 0.1;
    if (k.type === 'tape') {
      const x = k.x, y = k.y + bob;
      c.save(); c.translate(x, y);
      const g = c.createRadialGradient(0, 0, 0.2, 0, 0, 0.95); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 0.95, 0, TAU); c.fill();
      c.fillStyle = '#ffd24a'; c.strokeStyle = '#a2700a'; c.lineWidth = 0.06; c.beginPath(); c.arc(0, 0, 0.42, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#fff4c4'; c.beginPath(); c.arc(0, 0, 0.19, 0, TAU); c.fill(); c.stroke();
      c.fillStyle = '#a2700a'; c.fillRect(-0.025, -0.46 - 0.0, 0.0, 0);
      c.fillStyle = '#3aa655'; c.fillRect(-0.1, -0.03, 0.2, 0.06); c.fillRect(-0.03, -0.1, 0.06, 0.2);
      c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 0.05; c.beginPath(); c.arc(0, 0, 0.32, 3.6, 4.6); c.stroke();
      c.restore();
    } else {
      const x = k.x, y = k.y + bob;
      c.save(); c.translate(x, y); c.rotate(Math.sin(t * 2 + k.x) * 0.15);
      c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 0.15; c.lineCap = 'round'; c.lineJoin = 'round'; clipPath(c); c.stroke();
      c.strokeStyle = '#c9d2dc'; c.lineWidth = 0.1; clipPath(c); c.stroke();
      c.strokeStyle = '#ffffff'; c.lineWidth = 0.03; c.save(); c.translate(-0.015, -0.02); clipPath(c); c.stroke(); c.restore();
      c.restore();
    }
  }
  function clipPath(c) { c.beginPath(); c.moveTo(-0.2, 0.15); c.lineTo(-0.2, -0.3); c.arc(0, -0.3, 0.2, Math.PI, 0); c.lineTo(0.2, 0.3); c.arc(0.02, 0.3, 0.18, 0, Math.PI); c.lineTo(-0.16, -0.12); c.arc(-0.01, -0.12, 0.15, Math.PI, 0); c.lineTo(0.14, 0.1); }

  function drawGoal(c, x, gy, t, skin) {
    // tape dispenser with cutter teeth
    c.save(); c.translate(x, gy);
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(1.2, 0, 2.0, 0.14, 0, 0, TAU); c.fill();
    c.fillStyle = '#ff6a5c'; rr(c, -0.6, -2.2, 3.6, 2.2, 0.5); c.fill(); c.strokeStyle = '#8e2a22'; c.lineWidth = 0.07; c.stroke();
    c.fillStyle = '#ff9a8f'; rr(c, -0.4, -2.1, 3.2, 0.5, 0.25); c.fill();
    c.fillStyle = '#e8e8ee'; c.beginPath(); for (let k = 0; k < 8; k++) { c.lineTo(-0.7 + k * 0.1, -1.3 + (k % 2 ? 0.15 : -0.15)); } c.lineTo(-0.1, -0.2); c.lineTo(-0.6, -0.2); c.closePath(); c.fill();
    c.fillStyle = '#ffd24a'; c.beginPath(); c.arc(1.5, -1.1, 0.55, 0, TAU); c.fill(); c.strokeStyle = '#a2700a'; c.stroke(); c.fillStyle = '#fff4c4'; c.beginPath(); c.arc(1.5, -1.1, 0.25, 0, TAU); c.fill();
    c.fillStyle = '#fff'; c.font = 'bold 0.5px sans-serif'; c.textAlign = 'center'; c.fillText('GOAL', 1.5, -1.65);
    // flag bunting
    c.strokeStyle = '#6a5a4a'; c.lineWidth = 0.06; c.beginPath(); c.moveTo(-2.4, -4.4); c.lineTo(4.2, -4.4); c.stroke();
    const cols = ['#ff7a4f', '#ffd24a', '#6fd0a8', '#6fb1e8', '#c79bff'];
    for (let k = 0; k < 7; k++) { c.fillStyle = cols[k % 5]; c.beginPath(); c.moveTo(-2.2 + k * 0.95, -4.4); c.lineTo(-1.7 + k * 0.95, -3.7 + Math.sin(t * 4 + k) * 0.06); c.lineTo(-1.3 + k * 0.95, -4.4); c.fill(); }
    c.restore();
  }

  function drawHint(c, x, y, text, alpha, t) {
    c.save(); c.globalAlpha = alpha; c.translate(x, y); c.rotate(-0.03 + Math.sin(t) * 0.01);
    c.font = 'bold 0.55px "Trebuchet MS", system-ui, sans-serif'; const w = c.measureText(text).width + 0.9;
    c.fillStyle = 'rgba(0,0,0,.18)'; rr(c, -w / 2 + 0.07, -0.43 + 0.1, w, 1.1, 0.2); c.fill();
    c.fillStyle = '#fff2a0'; rr(c, -w / 2, -0.43, w, 1.1, 0.2); c.fill(); c.strokeStyle = '#d9b93a'; c.lineWidth = 0.05; c.stroke();
    c.fillStyle = '#5a4a1a'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 0.14);
    c.restore();
  }

  return { rr, shade, hash, SKINS, skinById, drawRoll, drawTrail, drawBackground, drawSolid, drawHazard, drawZone, drawPickup, drawGoal, drawHint, PAL, mark, heart, sparkle, TAU };
})();
