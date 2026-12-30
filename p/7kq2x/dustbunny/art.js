'use strict';
// All art is drawn in code: sprites, icons, floors, walls, props, robots.
const TAU = Math.PI * 2;
const FONT = '"Arial Rounded MT Bold","Trebuchet MS","Segoe UI",Verdana,system-ui,sans-serif';

function mk(w, h, fn, S) {
  S = S || 2;
  const c = document.createElement('canvas');
  c.width = Math.ceil(w * S); c.height = Math.ceil(h * S);
  const q = c.getContext('2d'); q.scale(S, S); fn(q, w, h);
  return c;
}
function flashOf(c, col, a) {
  const f = document.createElement('canvas'); f.width = c.width; f.height = c.height;
  const q = f.getContext('2d'); q.drawImage(c, 0, 0);
  q.globalCompositeOperation = 'source-atop'; q.globalAlpha = a || 0.85; q.fillStyle = col || '#fff';
  q.fillRect(0, 0, f.width, f.height);
  return f;
}
function rr(q, x, y, w, h, r) {
  r = Math.min(r, w / 2, h / 2);
  q.beginPath(); q.moveTo(x + r, y); q.arcTo(x + w, y, x + w, y + h, r); q.arcTo(x + w, y + h, x, y + h, r);
  q.arcTo(x, y + h, x, y, r); q.arcTo(x, y, x + w, y, r); q.closePath();
}
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function txt(q, s, x, y, size, fill, o) {
  o = o || {};
  q.font = (o.weight || 'bold') + ' ' + size + 'px ' + FONT;
  q.textAlign = o.align || 'center'; q.textBaseline = o.base || 'middle';
  q.lineJoin = 'round';
  if (o.stroke !== false) {
    q.lineWidth = o.sw || Math.max(2, size * 0.22); q.strokeStyle = o.stroke || '#4a2a3a'; q.strokeText(s, x, y);
  }
  q.fillStyle = fill; q.fillText(s, x, y);
}

// ---------- faces & fluff ----------
function fluff(q, cx, cy, r, n, br, fill, outl, lw) {
  const pts = [];
  for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  q.fillStyle = outl; q.beginPath(); q.arc(cx, cy, r, 0, TAU);
  for (const p of pts) { q.moveTo(p[0] + br + lw, p[1]); q.arc(p[0], p[1], br + lw, 0, TAU); }
  q.fill();
  q.fillStyle = fill; q.beginPath(); q.arc(cx, cy, r, 0, TAU);
  for (const p of pts) { q.moveTo(p[0] + br, p[1]); q.arc(p[0], p[1], br, 0, TAU); }
  q.fill();
}
function face(q, cx, cy, s, o) {
  o = o || {};
  const ex = s * 0.34, ey = cy - s * 0.04, er = s * 0.17, ec = o.eye || '#35203f';
  for (const sx of [-1, 1]) {
    q.fillStyle = ec; q.beginPath(); q.ellipse(cx + sx * ex, ey, er, er * 1.2, 0, 0, TAU); q.fill();
    q.fillStyle = '#fff'; q.beginPath(); q.arc(cx + sx * ex - er * 0.3, ey - er * 0.45, er * 0.42, 0, TAU); q.fill();
    q.beginPath(); q.arc(cx + sx * ex + er * 0.35, ey + er * 0.45, er * 0.2, 0, TAU); q.fill();
  }
  if (o.angry) {
    q.strokeStyle = ec; q.lineWidth = s * 0.09; q.lineCap = 'round';
    for (const sx of [-1, 1]) {
      q.beginPath(); q.moveTo(cx + sx * (ex + er * 1.5), ey - er * 2.2); q.lineTo(cx + sx * (ex - er * 1.1), ey - er * 1.3); q.stroke();
    }
  }
  q.fillStyle = o.blush || 'rgba(255,120,150,0.55)';
  for (const sx of [-1, 1]) { q.beginPath(); q.ellipse(cx + sx * s * 0.66, ey + s * 0.3, s * 0.15, s * 0.09, 0, 0, TAU); q.fill(); }
  q.strokeStyle = ec; q.lineWidth = s * 0.07; q.lineCap = 'round'; q.lineJoin = 'round';
  const my = ey + s * 0.38;
  switch (o.mouth || 'smile') {
    case 'smile': q.beginPath(); q.arc(cx, my - s * 0.12, s * 0.16, 0.2 * Math.PI, 0.8 * Math.PI); q.stroke(); break;
    case 'o': q.fillStyle = ec; q.beginPath(); q.ellipse(cx, my, s * 0.09, s * 0.12, 0, 0, TAU); q.fill(); break;
    case 'grin':
      q.fillStyle = ec; q.beginPath(); q.arc(cx, my - s * 0.12, s * 0.22, 0, Math.PI); q.closePath(); q.fill();
      q.fillStyle = '#ff7a8a'; q.beginPath(); q.arc(cx, my + s * 0.06, s * 0.1, Math.PI, TAU); q.fill(); break;
    case 'zig': {
      const w = s * 0.5, n = 5; q.beginPath();
      for (let i = 0; i <= n; i++) { const x = cx - w + (2 * w) * i / n, y = my + (i % 2 ? s * 0.1 : -s * 0.08); i ? q.lineTo(x, y) : q.moveTo(x, y); }
      q.stroke();
      q.fillStyle = '#fff';
      for (let i = 1; i < n; i += 2) { const x = cx - w + (2 * w) * i / n; q.beginPath(); q.moveTo(x - s * 0.06, my - s * 0.06); q.lineTo(x + s * 0.06, my - s * 0.06); q.lineTo(x, my + s * 0.08); q.fill(); }
      break; }
  }
}

// ---------- enemy sprites ----------
const SP = {};
function reg(name, r, R, fn, S, tint) {
  const img = mk(R * 2, R * 2, (q) => fn(q, R, R, r), S || 2);
  SP[name] = { img, flash: flashOf(img, '#fff', 0.85), warn: flashOf(img, '#ff4a3a', 0.55), R, r };
}
function drawBunny(q, cx, cy, r, o) {
  o = o || {};
  const base = o.base || '#e7dff0', dark = o.dark || '#7a6590';
  // ears
  for (const sx of [-1, 1]) {
    q.save(); q.translate(cx + sx * r * 0.55, cy - r * 0.95); q.rotate(sx * 0.25);
    q.fillStyle = dark; q.beginPath(); q.ellipse(0, 0, r * 0.3 + 1.6, r * 0.62 + 1.6, 0, 0, TAU); q.fill();
    q.fillStyle = base; q.beginPath(); q.ellipse(0, 0, r * 0.3, r * 0.62, 0, 0, TAU); q.fill();
    q.fillStyle = '#ffc3d4'; q.beginPath(); q.ellipse(0, r * 0.05, r * 0.14, r * 0.38, 0, 0, TAU); q.fill();
    q.restore();
  }
  fluff(q, cx, cy, r * 0.84, 15, r * 0.3, base, dark, 1.6);
  const gr = q.createRadialGradient(cx - r * 0.3, cy - r * 0.4, 1, cx, cy, r);
  gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.6, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(120,100,150,0.35)');
  q.fillStyle = gr; q.beginPath(); q.arc(cx, cy, r * 0.95, 0, TAU); q.fill();
  face(q, cx, cy + r * 0.05, r * 0.95, { mouth: o.mouth || 'smile', angry: o.angry });
}
function drawCrumb(q, cx, cy, r, o) {
  o = o || {};
  const rnd = mulberry(7), pts = [];
  const n = 9;
  for (let i = 0; i < n; i++) { const a = i / n * TAU; const rad = r * (0.85 + rnd() * 0.3); pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad]); }
  const path = () => { q.beginPath(); pts.forEach((p, i) => { const nx = pts[(i + 1) % n]; const mx = (p[0] + nx[0]) / 2, my = (p[1] + nx[1]) / 2; i ? q.quadraticCurveTo(p[0], p[1], mx, my) : q.moveTo(mx, my); }); const p0 = pts[0], p1 = pts[1]; q.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2); q.closePath(); };
  path(); q.lineJoin = 'round'; q.lineWidth = 3.4; q.strokeStyle = o.dark || '#8a5426'; q.stroke();
  const gr = q.createRadialGradient(cx - r * 0.3, cy - r * 0.3, 1, cx, cy, r * 1.1);
  gr.addColorStop(0, o.l1 || '#ffd78a'); gr.addColorStop(1, o.l2 || '#e0993f');
  q.fillStyle = gr; path(); q.fill();
  q.fillStyle = '#6a3b1b';
  for (let i = 0; i < 3; i++) { q.beginPath(); q.ellipse(cx + (rnd() - 0.5) * r * 1.2, cy + (rnd() - 0.5) * r * 1.2 - r * 0.35, r * 0.13, r * 0.09, rnd() * 3, 0, TAU); q.fill(); }
  face(q, cx, cy + r * 0.08, r * 0.95, { mouth: o.mouth || 'o' });
}
function drawSock(q, cx, cy, r, o) {
  o = o || {};
  const path = () => { q.beginPath(); q.moveTo(cx - r * 0.2, cy - r * 0.95); q.lineTo(cx - r * 0.2, cy + r * 0.35); q.lineTo(cx + r * 0.72, cy + r * 0.5); };
  q.lineCap = 'round'; q.lineJoin = 'round';
  path(); q.strokeStyle = '#6a2a3a'; q.lineWidth = r * 1.25 + 3.4; q.stroke();
  path(); q.strokeStyle = o.c1 || '#fff6ee'; q.lineWidth = r * 1.25; q.stroke();
  // stripes
  q.lineCap = 'butt'; q.strokeStyle = o.c2 || '#ff6b6b'; q.lineWidth = r * 0.24;
  for (const yy of [-0.62, -0.18]) { q.beginPath(); q.moveTo(cx - r * 0.2 - r * 0.62, cy + r * yy); q.lineTo(cx - r * 0.2 + r * 0.62, cy + r * yy); q.stroke(); }
  // toe
  q.fillStyle = o.c2 || '#ff6b6b'; q.beginPath(); q.arc(cx + r * 0.72, cy + r * 0.5, r * 0.62, -Math.PI / 2 - 0.3, Math.PI / 2 + 0.3); q.lineTo(cx + r * 0.72, cy + r * 0.5); q.fill();
  // cuff
  q.fillStyle = o.c3 || '#ffb0b0'; rr(q, cx - r * 0.2 - r * 0.64, cy - r * 1.18, r * 1.28, r * 0.4, r * 0.18); q.fill();
  q.strokeStyle = '#6a2a3a'; q.lineWidth = 1.6; q.stroke();
  // face
  face(q, cx - r * 0.2, cy - r * 0.26, r * 0.95, { mouth: o.mouth || 'zig', blush: 'rgba(255,130,150,0.6)' });
}
function drawLint(q, cx, cy, r) {
  fluff(q, cx, cy, r * 0.6, 9, r * 0.45, '#b9b2d6', '#5f5880', 1.2);
  q.fillStyle = '#2b2040';
  for (const sx of [-1, 1]) { q.beginPath(); q.arc(cx + sx * r * 0.28, cy - r * 0.05, r * 0.14, 0, TAU); q.fill(); }
  q.fillStyle = '#fff';
  for (const sx of [-1, 1]) { q.beginPath(); q.arc(cx + sx * r * 0.28 - 0.5, cy - r * 0.1, r * 0.06, 0, TAU); q.fill(); }
}
function drawTumbler(q, cx, cy, r) {
  fluff(q, cx, cy, r * 0.8, 13, r * 0.34, '#f0b9a8', '#8c4a45', 1.6);
  q.strokeStyle = 'rgba(140,70,70,0.55)'; q.lineWidth = 1.4; q.lineCap = 'round';
  for (let k = 0; k < 3; k++) { q.beginPath(); for (let a = 0; a < 7; a += 0.3) { const rad = a * r * 0.11 + k * 1.2; const x = cx + Math.cos(a + k * 2.1) * rad * 0.9, y = cy + Math.sin(a + k * 2.1) * rad * 0.9; a ? q.lineTo(x, y) : q.moveTo(x, y); } q.stroke(); }
  face(q, cx, cy + r * 0.08, r * 0.9, { angry: true, mouth: 'o' });
}
function drawCrown(q, cx, cy, s) {
  q.fillStyle = '#ffd24a'; q.strokeStyle = '#a8701c'; q.lineWidth = s * 0.08; q.lineJoin = 'round';
  q.beginPath(); q.moveTo(cx - s * 0.5, cy + s * 0.3); q.lineTo(cx - s * 0.5, cy - s * 0.25); q.lineTo(cx - s * 0.22, cy); q.lineTo(cx, cy - s * 0.4);
  q.lineTo(cx + s * 0.22, cy); q.lineTo(cx + s * 0.5, cy - s * 0.25); q.lineTo(cx + s * 0.5, cy + s * 0.3); q.closePath(); q.fill(); q.stroke();
  q.fillStyle = '#ff6b8a'; q.beginPath(); q.arc(cx, cy + s * 0.08, s * 0.1, 0, TAU); q.fill();
}
let CROWN;

function buildBosses() {
  // Giant Dust Bunny
  reg('boss0', 58, 118, (q, cx, cy, r) => { drawBunny(q, cx, cy + 6, r, { angry: true, mouth: 'grin', base: '#efe6f6' }); drawCrown(q, cx, cy - r * 1.2, 34); }, 1.5);
  // Crumb King
  reg('boss1', 52, 106, (q, cx, cy, r) => {
    drawCrumb(q, cx, cy + 6, r, { mouth: 'grin', l1: '#ffe0a0', l2: '#d98a33' });
    drawCrown(q, cx, cy - r * 0.95, 44);
    q.strokeStyle = '#6a3b1b'; q.lineWidth = 5; q.lineCap = 'round'; q.beginPath(); q.moveTo(cx - 22, cy + r * 0.35); q.quadraticCurveTo(cx, cy + r * 0.18, cx + 22, cy + r * 0.35); q.stroke();
  }, 1.5);
  // Sock Hydra: 3 socks on one stack
  reg('boss2', 56, 124, (q, cx, cy, r) => {
    drawSock(q, cx - r * 0.12, cy + r * 0.35, r * 0.85, { mouth: 'grin', c2: '#6b9bff', c3: '#b8d0ff' });
    for (const [dx, dy, s, c2, c3] of [[-0.62, -0.5, 0.62, '#ff6b6b', '#ffb0b0'], [0.55, -0.55, 0.62, '#ffb347', '#ffd9a0'], [-0.02, -0.95, 0.58, '#7ad87a', '#bff0bf']]) {
      drawSock(q, cx + dx * r, cy + dy * r, r * s, { mouth: 'zig', c2, c3 });
    }
  }, 1.5);
  // Web Weaver spider
  reg('boss3', 52, 124, (q, cx, cy, r) => {
    q.lineCap = 'round'; q.lineJoin = 'round';
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) {
      const ang = (-0.55 + i * 0.4) * (i < 2 ? 1 : 1); const a0 = Math.PI * (sx > 0 ? 0 : 1) + sx * (-0.7 + i * 0.5);
      const kx = cx + Math.cos(a0) * r * 1.25, ky = cy + Math.sin(a0) * r * 1.25 - 14, ex = cx + Math.cos(a0) * r * 1.85, ey = cy + Math.sin(a0) * r * 1.6 + 8;
      q.strokeStyle = '#3a2a55'; q.lineWidth = 11; q.beginPath(); q.moveTo(cx + Math.cos(a0) * r * 0.6, cy + Math.sin(a0) * r * 0.5); q.lineTo(kx, ky); q.lineTo(ex, ey); q.stroke();
      q.strokeStyle = '#8a73c9'; q.lineWidth = 7; q.stroke();
    }
    fluff(q, cx, cy, r * 0.82, 16, r * 0.26, '#9e86d9', '#3a2a55', 2);
    const gr = q.createRadialGradient(cx - r * 0.3, cy - r * 0.4, 1, cx, cy, r); gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(60,30,110,0.35)');
    q.fillStyle = gr; q.beginPath(); q.arc(cx, cy, r * 0.9, 0, TAU); q.fill();
    face(q, cx, cy + 4, r * 1.0, { angry: true, mouth: 'zig' });
    q.fillStyle = '#35203f'; for (const sx of [-1, 1]) { q.beginPath(); q.arc(cx + sx * r * 0.15, cy - r * 0.5, 4, 0, TAU); q.arc(cx + sx * r * 0.5, cy - r * 0.45, 3.4, 0, TAU); q.fill(); }
  }, 1.5);
  // Moth Queen
  reg('boss4', 56, 132, (q, cx, cy, r) => {
    for (const sx of [-1, 1]) {
      q.save(); q.translate(cx + sx * r * 0.55, cy - r * 0.1); q.rotate(sx * 0.35);
      q.fillStyle = '#5b3f78'; q.beginPath(); q.ellipse(sx * r * 0.55, 0, r * 0.9 + 3, r * 0.75 + 3, 0, 0, TAU); q.fill();
      const g2 = q.createRadialGradient(sx * r * 0.5, -r * 0.2, 2, sx * r * 0.55, 0, r); g2.addColorStop(0, '#f6d9ff'); g2.addColorStop(1, '#b58ae0');
      q.fillStyle = g2; q.beginPath(); q.ellipse(sx * r * 0.55, 0, r * 0.9, r * 0.75, 0, 0, TAU); q.fill();
      q.fillStyle = '#fff3c4'; q.beginPath(); q.arc(sx * r * 0.7, -r * 0.05, r * 0.28, 0, TAU); q.fill();
      q.fillStyle = '#7a4aa8'; q.beginPath(); q.arc(sx * r * 0.7, -r * 0.05, r * 0.15, 0, TAU); q.fill();
      q.restore();
    }
    q.strokeStyle = '#5b3f78'; q.lineWidth = 4; q.lineCap = 'round';
    for (const sx of [-1, 1]) { q.beginPath(); q.moveTo(cx + sx * r * 0.2, cy - r * 0.7); q.quadraticCurveTo(cx + sx * r * 0.5, cy - r * 1.3, cx + sx * r * 0.75, cy - r * 1.15); q.stroke(); q.fillStyle = '#ffd24a'; q.beginPath(); q.arc(cx + sx * r * 0.75, cy - r * 1.15, 5, 0, TAU); q.fill(); }
    fluff(q, cx, cy, r * 0.66, 14, r * 0.26, '#d7bda3', '#5b3f78', 2);
    face(q, cx, cy + 2, r * 0.82, { mouth: 'grin' });
    drawCrown(q, cx, cy - r * 0.78, 30);
  }, 1.5);
}

function buildSprites() {
  reg('bunny', 16, 28, (q, cx, cy, r) => drawBunny(q, cx, cy + 3, r));
  reg('crumb', 11, 17, (q, cx, cy, r) => drawCrumb(q, cx, cy, r));
  reg('sock', 18, 32, (q, cx, cy, r) => drawSock(q, cx, cy + 3, r));
  reg('lint', 7, 12, (q, cx, cy, r) => drawLint(q, cx, cy, r));
  reg('tumbler', 14, 23, (q, cx, cy, r) => drawTumbler(q, cx, cy, r));
  buildBosses();
  CROWN = mk(30, 30, (q) => drawCrown(q, 15, 15, 24));
  // glows & small things
  SP.shadow = null;
  SP.glow = mk(64, 64, (q) => { const gr = q.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.25)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); q.fillStyle = gr; q.fillRect(0, 0, 64, 64); }, 1);
  const moteCols = [['#9ff3ff', '#2fb6d6'], ['#b6ffb0', '#3cbf6a'], ['#ffd0f0', '#e05aa8']];
  SP.mote = moteCols.map((c, i) => mk(26, 26, (q) => {
    const gr = q.createRadialGradient(13, 13, 0, 13, 13, 13); gr.addColorStop(0, c[0] + 'cc'); gr.addColorStop(1, c[0] + '00'); q.fillStyle = gr; q.fillRect(0, 0, 26, 26);
    q.fillStyle = c[1]; q.beginPath(); q.moveTo(13, 4.5); q.lineTo(19, 13); q.lineTo(13, 21.5); q.lineTo(7, 13); q.closePath(); q.fill();
    q.fillStyle = c[0]; q.beginPath(); q.moveTo(13, 6.5); q.lineTo(17, 13); q.lineTo(13, 13); q.lineTo(9.5, 12); q.closePath(); q.fill();
  }));
  SP.coin = mk(26, 26, (q) => {
    const gr = q.createRadialGradient(13, 13, 0, 13, 13, 13); gr.addColorStop(0, 'rgba(255,230,120,0.8)'); gr.addColorStop(1, 'rgba(255,230,120,0)'); q.fillStyle = gr; q.fillRect(0, 0, 26, 26);
    q.fillStyle = '#b8730f'; q.beginPath(); q.arc(13, 13.6, 8.4, 0, TAU); q.fill();
    q.fillStyle = '#ffcf2e'; q.beginPath(); q.arc(13, 13, 8, 0, TAU); q.fill();
    q.fillStyle = '#ffe98a'; q.beginPath(); q.arc(13, 13, 5.2, 0, TAU); q.fill();
    q.fillStyle = '#e29a1b'; q.font = 'bold 9px ' + FONT; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('$', 13, 13.6);
    q.fillStyle = 'rgba(255,255,255,0.8)'; q.beginPath(); q.ellipse(10, 9, 2.4, 1.3, -0.6, 0, TAU); q.fill();
  });
  SP.battery = mk(34, 34, (q) => {
    q.fillStyle = '#2e8a4a'; rr(q, 7, 8, 20, 20, 5); q.fill(); rr(q, 13, 4, 8, 6, 2); q.fill();
    q.fillStyle = '#6ee08a'; rr(q, 8.5, 9.5, 17, 17, 4); q.fill();
    q.fillStyle = '#fff'; q.beginPath(); q.moveTo(18, 11); q.lineTo(12, 19); q.lineTo(16, 19); q.lineTo(15, 25); q.lineTo(22, 16); q.lineTo(18, 16); q.closePath(); q.fill();
  });
  SP.magnet = mk(34, 34, (q) => {
    q.lineCap = 'butt'; q.lineWidth = 8; q.strokeStyle = '#e8453c'; q.beginPath(); q.arc(17, 18, 8.5, Math.PI, 0); q.lineTo(25.5, 27); q.moveTo(8.5, 18); q.lineTo(8.5, 27); q.stroke();
    q.strokeStyle = '#f2f2f2'; q.lineWidth = 8; q.beginPath(); q.moveTo(8.5, 25); q.lineTo(8.5, 29); q.moveTo(25.5, 25); q.lineTo(25.5, 29); q.stroke();
    q.strokeStyle = 'rgba(255,255,255,0.5)'; q.lineWidth = 2; q.beginPath(); q.arc(17, 18, 8.5, Math.PI * 1.05, Math.PI * 1.6); q.stroke();
  });
  SP.bubble = mk(32, 32, (q) => {
    const gr = q.createRadialGradient(13, 12, 1, 16, 16, 14); gr.addColorStop(0, 'rgba(255,255,255,0.55)'); gr.addColorStop(0.7, 'rgba(160,230,255,0.28)'); gr.addColorStop(1, 'rgba(120,200,255,0.65)');
    q.fillStyle = gr; q.beginPath(); q.arc(16, 16, 13, 0, TAU); q.fill();
    q.strokeStyle = 'rgba(255,255,255,0.9)'; q.lineWidth = 1.6; q.stroke();
    q.fillStyle = 'rgba(255,255,255,0.9)'; q.beginPath(); q.ellipse(11, 10, 4, 2.2, -0.7, 0, TAU); q.fill();
    q.strokeStyle = 'rgba(255,170,220,0.6)'; q.lineWidth = 1.5; q.beginPath(); q.arc(16, 16, 10, 0.3, 1.2); q.stroke();
  });
  SP.ebul = [['#e7dff0', '#7a6590'], ['#e0993f', '#6a3b1b'], ['#ff6b6b', '#6a2a3a'], ['#ffffff', '#6f7fa8'], ['#d6a8ff', '#5b3f78']].map((c) => mk(24, 24, (q) => {
    fluff(q, 12, 12, 5, 8, 4, c[0], c[1], 1.4);
    q.fillStyle = 'rgba(255,255,255,0.7)'; q.beginPath(); q.arc(10, 10, 2, 0, TAU); q.fill();
  }));
}

// ---------- icons for items ----------
const ICONS = {};
function iconCanvas(id) {
  if (ICONS[id]) return ICONS[id];
  const c = mk(64, 64, (q) => {
    q.lineCap = 'round'; q.lineJoin = 'round';
    const L = '#4a2a3a';
    switch (id) {
      case 'suction':
        q.fillStyle = '#7ad8ec'; q.beginPath(); q.moveTo(8, 32); q.lineTo(54, 10); q.lineTo(54, 54); q.closePath(); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke();
        q.strokeStyle = '#fff'; q.lineWidth = 3; for (const y of [22, 32, 42]) { q.beginPath(); q.moveTo(46, y); q.lineTo(30, 32); q.stroke(); }
        q.fillStyle = '#ff8f4a'; q.beginPath(); q.arc(12, 32, 8, 0, TAU); q.fill(); q.stroke(); break;
      case 'brush':
        q.strokeStyle = '#ff7aa8'; q.lineWidth = 5; for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; q.beginPath(); q.moveTo(32 + Math.cos(a) * 9, 32 + Math.sin(a) * 9); q.lineTo(32 + Math.cos(a + 0.35) * 25, 32 + Math.sin(a + 0.35) * 25); q.stroke(); }
        q.fillStyle = '#ffd24a'; q.beginPath(); q.arc(32, 32, 9, 0, TAU); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke(); break;
      case 'bubble':
        q.fillStyle = 'rgba(150,225,255,0.65)'; q.beginPath(); q.arc(30, 34, 20, 0, TAU); q.fill(); q.strokeStyle = '#2a8ab5'; q.lineWidth = 3; q.stroke();
        q.fillStyle = '#fff'; q.beginPath(); q.ellipse(23, 26, 6, 3.4, -0.7, 0, TAU); q.fill();
        q.fillStyle = 'rgba(150,225,255,0.8)'; q.beginPath(); q.arc(49, 14, 8, 0, TAU); q.fill(); q.stroke(); break;
      case 'shock':
        q.fillStyle = '#ffe14a'; q.beginPath(); q.moveTo(36, 5); q.lineTo(14, 36); q.lineTo(28, 36); q.lineTo(22, 59); q.lineTo(50, 24); q.lineTo(34, 24); q.lineTo(42, 5); q.closePath(); q.fill();
        q.strokeStyle = L; q.lineWidth = 3; q.stroke(); break;
      case 'mop':
        q.strokeStyle = '#a8703a'; q.lineWidth = 6; q.beginPath(); q.moveTo(50, 8); q.lineTo(26, 36); q.stroke();
        q.fillStyle = '#7fe0d0'; q.beginPath(); q.ellipse(22, 44, 16, 11, -0.5, 0, TAU); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke();
        q.fillStyle = '#fff'; for (const [x, y] of [[44, 52], [52, 44], [50, 56]]) { q.beginPath(); q.arc(x, y, 3.4, 0, TAU); q.fill(); } break;
      case 'fresh':
        for (let i = 0; i < 6; i++) { q.save(); q.translate(32, 32); q.rotate(i / 6 * TAU); q.fillStyle = i % 2 ? '#ffb0d4' : '#c9a8ff'; q.beginPath(); q.ellipse(0, -14, 8, 13, 0, 0, TAU); q.fill(); q.strokeStyle = L; q.lineWidth = 2; q.stroke(); q.restore(); }
        q.fillStyle = '#ffe14a'; q.beginPath(); q.arc(32, 32, 7, 0, TAU); q.fill(); q.strokeStyle = L; q.lineWidth = 2.5; q.stroke(); break;
      case 'magnet':
        q.lineCap = 'butt'; q.lineWidth = 13; q.strokeStyle = '#e8453c'; q.beginPath(); q.arc(32, 30, 15, Math.PI, 0); q.lineTo(47, 48); q.moveTo(17, 30); q.lineTo(17, 48); q.stroke();
        q.strokeStyle = '#eee'; q.beginPath(); q.moveTo(17, 44); q.lineTo(17, 54); q.moveTo(47, 44); q.lineTo(47, 54); q.stroke(); break;
      case 'speed':
        q.fillStyle = '#6ab7ff'; q.beginPath(); q.arc(34, 34, 17, 0, TAU); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke();
        q.fillStyle = '#fff'; q.beginPath(); q.arc(34, 34, 6, 0, TAU); q.fill();
        q.strokeStyle = '#ffd24a'; q.lineWidth = 4; for (const y of [22, 34, 46]) { q.beginPath(); q.moveTo(4, y); q.lineTo(14, y); q.stroke(); } break;
      case 'battery':
        q.fillStyle = '#6ee08a'; rr(q, 12, 14, 36, 38, 8); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke(); rr(q, 22, 7, 16, 9, 3); q.fillStyle = '#4a2a3a'; q.fill();
        q.fillStyle = '#fff'; q.beginPath(); q.moveTo(33, 20); q.lineTo(22, 36); q.lineTo(29, 36); q.lineTo(27, 48); q.lineTo(39, 30); q.lineTo(32, 30); q.closePath(); q.fill(); break;
      case 'power':
        q.fillStyle = '#ff7a5a'; q.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rad = i % 2 ? 12 : 27; q.lineTo(32 + Math.cos(a) * rad, 33 + Math.sin(a) * rad); } q.closePath(); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke();
        q.fillStyle = '#ffe14a'; q.beginPath(); q.arc(32, 33, 7, 0, TAU); q.fill(); break;
      case 'haste':
        q.fillStyle = '#fff'; q.beginPath(); q.arc(32, 34, 22, 0, TAU); q.fill(); q.strokeStyle = L; q.lineWidth = 3.5; q.stroke();
        q.strokeStyle = '#ff7a5a'; q.lineWidth = 4; q.beginPath(); q.moveTo(32, 34); q.lineTo(32, 20); q.moveTo(32, 34); q.lineTo(43, 40); q.stroke();
        q.fillStyle = '#ffd24a'; q.beginPath(); q.moveTo(50, 8); q.lineTo(60, 8); q.lineTo(55, 18); q.closePath(); q.fill(); break;
      case 'armor':
        q.fillStyle = '#9fb4ff'; q.beginPath(); q.moveTo(32, 6); q.lineTo(54, 14); q.lineTo(52, 36); q.quadraticCurveTo(48, 52, 32, 59); q.quadraticCurveTo(16, 52, 12, 36); q.lineTo(10, 14); q.closePath(); q.fill();
        q.strokeStyle = L; q.lineWidth = 3; q.stroke(); q.fillStyle = '#e4ebff'; q.beginPath(); q.moveTo(32, 12); q.lineTo(32, 52); q.quadraticCurveTo(20, 46, 17, 34); q.lineTo(16, 19); q.closePath(); q.fill(); break;
      case 'heal':
        q.fillStyle = '#ff6b8a'; q.beginPath(); q.moveTo(32, 54); q.bezierCurveTo(4, 34, 10, 8, 32, 22); q.bezierCurveTo(54, 8, 60, 34, 32, 54); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke(); break;
      case 'coins':
        q.fillStyle = '#ffcf2e'; q.beginPath(); q.arc(32, 32, 22, 0, TAU); q.fill(); q.strokeStyle = '#a8701c'; q.lineWidth = 3.5; q.stroke();
        q.fillStyle = '#fff3a8'; q.beginPath(); q.arc(32, 32, 14, 0, TAU); q.fill(); txt(q, '$', 32, 33, 22, '#d58a12', { stroke: false }); break;
      case 'xp':
        q.fillStyle = '#7ad8ec'; q.beginPath(); q.moveTo(32, 6); q.lineTo(50, 32); q.lineTo(32, 58); q.lineTo(14, 32); q.closePath(); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke();
        q.fillStyle = '#e8fcff'; q.beginPath(); q.moveTo(32, 12); q.lineTo(42, 30); q.lineTo(32, 30); q.lineTo(24, 28); q.closePath(); q.fill(); break;
      case 'arm':
        q.fillStyle = '#ffb347'; q.beginPath(); q.arc(32, 36, 22, Math.PI, 0); q.lineTo(54, 44); q.lineTo(10, 44); q.closePath(); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke(); break;
      case 'lock':
        q.strokeStyle = L; q.lineWidth = 9; q.beginPath(); q.arc(32, 26, 11, Math.PI, 0); q.lineTo(43, 32); q.moveTo(21, 26); q.lineTo(21, 32); q.stroke();
        q.strokeStyle = '#d8d0e8'; q.lineWidth = 4.5; q.stroke();
        q.fillStyle = '#ffd24a'; rr(q, 12, 30, 40, 28, 8); q.fill(); q.strokeStyle = L; q.lineWidth = 3; q.stroke();
        q.fillStyle = L; q.beginPath(); q.arc(32, 42, 4.2, 0, TAU); q.fill(); q.fillRect(30.5, 44, 3, 8); break;
    }
  });
  ICONS[id] = c; return c;
}

// ---------- floors ----------
const STAGES = [
  { name: "Living Room", floor: 'wood', wall: '#f3d3a2', base: '#c98f5a', shade: [90, 50, 30], hpMul: 1, dmgMul: 1, boss: 0, bossName: 'Giant Dust Bunny', bossHp: 2600, tag: 'Cozy start' },
  { name: "Kitchen", floor: 'tile', wall: '#ffd8c8', base: '#e9a98f', shade: [80, 60, 60], hpMul: 1.55, dmgMul: 1.2, boss: 1, bossName: 'Crumb King', bossHp: 4400, tag: 'Crumbs everywhere' },
  { name: "Kid's Bedroom", floor: 'carpet', wall: '#cfe4ff', base: '#8fb2e8', shade: [50, 60, 110], hpMul: 2.2, dmgMul: 1.45, boss: 2, bossName: 'Sock Hydra', bossHp: 6800, tag: 'Sock monsters!' },
  { name: "Garage", floor: 'concrete', wall: '#9aa0b5', base: '#6f7590', shade: [40, 45, 70], hpMul: 3.0, dmgMul: 1.7, boss: 3, bossName: 'Web Weaver', bossHp: 9500, tag: 'Dusty & dark' },
  { name: "Attic", floor: 'attic', wall: '#7c5444', base: '#4e3228', shade: [50, 25, 20], hpMul: 4.0, dmgMul: 2.0, boss: 4, bossName: 'Moth Queen', bossHp: 13500, tag: 'The final dust' },
];
const FLOOR = {};
function buildFloors() {
  FLOOR.wood = mk(128, 128, (q) => {
    const cols = ['#efbd85', '#e9b177', '#f3c692', '#e7ab6e', '#ecb77c'];
    const rnd = mulberry(3);
    for (let r = 0; r < 4; r++) {
      const off = (r % 2) * 64;
      for (let k = -1; k < 3; k++) {
        const x = k * 64 + off - (r % 2 ? 0 : 0), y = r * 32;
        q.fillStyle = cols[Math.floor(rnd() * cols.length)]; q.fillRect(x, y, 64, 32);
        q.strokeStyle = 'rgba(150,90,40,0.10)'; q.lineWidth = 1;
        for (let l = 0; l < 3; l++) { const yy = y + 6 + rnd() * 20; q.beginPath(); q.moveTo(x + 4, yy); q.bezierCurveTo(x + 20, yy + 2, x + 40, yy - 2, x + 60, yy + 1); q.stroke(); }
        q.strokeStyle = 'rgba(160,100,55,0.55)'; q.lineWidth = 1.4; q.strokeRect(x + 0.5, y + 0.5, 64, 32);
        q.fillStyle = 'rgba(255,255,255,0.10)'; q.fillRect(x + 1, y + 1, 63, 3);
      }
    }
  });
  FLOOR.tile = mk(128, 128, (q) => {
    for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) {
      q.fillStyle = (i + j) % 2 ? '#c6ece0' : '#fff5e2'; q.fillRect(i * 64, j * 64, 64, 64);
      q.fillStyle = 'rgba(255,255,255,0.35)'; q.beginPath(); q.moveTo(i * 64 + 8, j * 64 + 8); q.lineTo(i * 64 + 26, j * 64 + 8); q.lineTo(i * 64 + 8, j * 64 + 26); q.closePath(); q.fill();
    }
    q.strokeStyle = 'rgba(150,170,160,0.5)'; q.lineWidth = 2; q.strokeRect(1, 1, 126, 126); q.beginPath(); q.moveTo(64, 0); q.lineTo(64, 128); q.moveTo(0, 64); q.lineTo(128, 64); q.stroke();
  });
  FLOOR.carpet = mk(128, 128, (q) => {
    q.fillStyle = '#c0d9f7'; q.fillRect(0, 0, 128, 128);
    const rnd = mulberry(5);
    for (let i = 0; i < 420; i++) { q.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(110,150,210,0.18)'; q.fillRect(rnd() * 128, rnd() * 128, 2, 2); }
    q.fillStyle = 'rgba(255,214,102,0.7)'; q.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, rad = i % 2 ? 4 : 9; q.lineTo(30 + Math.cos(a) * rad, 30 + Math.sin(a) * rad); } q.fill();
    q.fillStyle = 'rgba(255,170,200,0.7)'; q.beginPath(); q.arc(96, 94, 5, 0, TAU); q.fill();
    q.fillStyle = 'rgba(180,235,200,0.8)'; q.beginPath(); q.arc(94, 32, 3.4, 0, TAU); q.fill(); q.beginPath(); q.arc(32, 98, 3.4, 0, TAU); q.fill();
  });
  FLOOR.concrete = mk(128, 128, (q) => {
    q.fillStyle = '#b4b9c6'; q.fillRect(0, 0, 128, 128);
    const rnd = mulberry(9);
    for (let i = 0; i < 520; i++) { q.fillStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(60,70,100,0.14)'; q.fillRect(rnd() * 128, rnd() * 128, 1.6, 1.6); }
    q.strokeStyle = 'rgba(80,90,120,0.45)'; q.lineWidth = 2; q.strokeRect(1, 1, 126, 126);
    q.strokeStyle = 'rgba(80,90,120,0.18)'; q.lineWidth = 1; q.beginPath(); q.moveTo(20, 40); q.lineTo(44, 52); q.lineTo(60, 80); q.stroke();
  });
  FLOOR.attic = mk(128, 128, (q) => {
    const cols = ['#c99562', '#bf8b58', '#d19d6a', '#b98454'];
    const rnd = mulberry(11);
    for (let k = 0; k < 4; k++) {
      q.fillStyle = cols[Math.floor(rnd() * 4)]; q.fillRect(k * 32, 0, 32, 128);
      q.strokeStyle = 'rgba(80,45,25,0.55)'; q.lineWidth = 1.4; q.beginPath(); q.moveTo(k * 32 + 0.5, 0); q.lineTo(k * 32 + 0.5, 128); q.stroke();
      q.strokeStyle = 'rgba(90,50,30,0.12)'; q.lineWidth = 1;
      for (let l = 0; l < 4; l++) { const xx = k * 32 + 5 + rnd() * 22; q.beginPath(); q.moveTo(xx, 0); q.bezierCurveTo(xx + 3, 40, xx - 3, 80, xx + 1, 128); q.stroke(); }
      q.fillStyle = 'rgba(70,40,20,0.55)'; q.beginPath(); q.arc(k * 32 + 6, 8 + (k % 2) * 64, 1.4, 0, TAU); q.arc(k * 32 + 26, 8 + (k % 2) * 64, 1.4, 0, TAU); q.fill();
    }
    q.fillStyle = 'rgba(60,30,15,0.5)'; q.beginPath(); q.ellipse(70, 50, 5, 3, 0.4, 0, TAU); q.fill();
  });
}
const PATTERNS = {};
function getPattern(g, name) {
  const key = name;
  if (!PATTERNS[key]) { const p = g.createPattern(FLOOR[name], 'repeat'); try { p.setTransform(new DOMMatrix().scale(0.5)); } catch (e) {} PATTERNS[key] = p; }
  return PATTERNS[key];
}

// props on the floor (non-colliding decoration), per stage
const PROPS = [];
function buildProps() {
  for (let s = 0; s < 5; s++) {
    const rnd = mulberry(100 + s), list = [];
    // big rug
    list.push({ k: 'rug', x: 0, y: 0, w: 640, h: 420, s });
    list.push({ k: 'rug', x: -560, y: 330, w: 300, h: 200, s: s + 10 });
    list.push({ k: 'rug', x: 600, y: -300, w: 280, h: 190, s: s + 10 });
    for (let i = 0; i < 46; i++) list.push({ k: 'decal', x: (rnd() * 2 - 1) * 940, y: (rnd() * 2 - 1) * 640, r: rnd(), v: Math.floor(rnd() * 4), s });
    PROPS[s] = list;
  }
}
const RUG = [
  ['#e86a5a', '#ffd9a8', '#b8483c'], ['#78c8c0', '#fff1d6', '#4aa49c'], ['#ffb347', '#ffe9a8', '#e98a1a'], ['#6b7ea8', '#ffd24a', '#4a5a88'], ['#a8604a', '#e8c48a', '#7a3f30'],
];
function drawProp(q, p) {
  if (p.k === 'rug') {
    const c = RUG[p.s % 5];
    const small = p.s >= 10;
    const cc = small ? RUG[(p.s - 10 + 2) % 5] : c;
    q.save(); q.translate(p.x, p.y);
    q.fillStyle = 'rgba(0,0,0,0.12)'; rr(q, -p.w / 2 + 6, -p.h / 2 + 10, p.w, p.h, 60); q.fill();
    q.fillStyle = cc[2]; rr(q, -p.w / 2, -p.h / 2, p.w, p.h, 60); q.fill();
    q.fillStyle = cc[0]; rr(q, -p.w / 2 + 14, -p.h / 2 + 14, p.w - 28, p.h - 28, 48); q.fill();
    q.strokeStyle = cc[1]; q.lineWidth = 5; q.setLineDash([14, 12]); rr(q, -p.w / 2 + 30, -p.h / 2 + 30, p.w - 60, p.h - 60, 36); q.stroke(); q.setLineDash([]);
    q.fillStyle = cc[1]; q.globalAlpha = 0.35;
    for (let i = -2; i <= 2; i++) { q.beginPath(); q.arc(i * p.w * 0.14, 0, Math.min(p.h * 0.18, 30), 0, TAU); q.fill(); }
    q.globalAlpha = 1; q.restore(); return;
  }
  q.save(); q.translate(p.x, p.y); q.rotate(p.r * 6);
  const s = p.s;
  if (s === 0) { // living room: toy ball, book, cushion, slipper
    if (p.v === 0) { q.fillStyle = '#ff7a8a'; q.beginPath(); q.arc(0, 0, 13, 0, TAU); q.fill(); q.fillStyle = '#fff'; q.fillRect(-13, -3, 26, 6); }
    else if (p.v === 1) { q.fillStyle = '#5b86d6'; rr(q, -14, -10, 28, 20, 3); q.fill(); q.fillStyle = '#fff'; q.fillRect(-11, -7, 22, 14); }
    else if (p.v === 2) { q.fillStyle = '#ffd24a'; rr(q, -16, -16, 32, 32, 9); q.fill(); q.fillStyle = 'rgba(255,255,255,0.4)'; q.fillRect(-12, -12, 12, 6); }
    else { q.fillStyle = 'rgba(80,50,30,0.2)'; q.beginPath(); q.ellipse(0, 0, 14, 8, 0, 0, TAU); q.fill(); }
  } else if (s === 1) { // kitchen: apple, spill, fork, leaf
    if (p.v === 0) { q.fillStyle = '#e85a4a'; q.beginPath(); q.arc(0, 0, 10, 0, TAU); q.fill(); q.fillStyle = '#4ea85a'; q.fillRect(-1, -14, 2, 5); }
    else if (p.v === 1) { q.fillStyle = 'rgba(255,200,90,0.5)'; q.beginPath(); q.ellipse(0, 0, 20, 12, 0.3, 0, TAU); q.fill(); }
    else if (p.v === 2) { q.fillStyle = '#cfd5dd'; rr(q, -14, -2, 28, 4, 2); q.fill(); }
    else { q.fillStyle = 'rgba(120,200,255,0.5)'; q.beginPath(); q.ellipse(0, 0, 16, 10, 0.5, 0, TAU); q.fill(); }
  } else if (s === 2) { // bedroom: blocks, car, teddy
    if (p.v === 0) { q.fillStyle = ['#ff6b6b', '#6bc7ff', '#ffd24a', '#7ad87a'][Math.floor(p.r * 4)]; rr(q, -11, -11, 22, 22, 3); q.fill(); txt(q, 'A', 0, 1, 14, '#fff', { stroke: false }); }
    else if (p.v === 1) { q.fillStyle = '#ff9f43'; rr(q, -16, -8, 32, 16, 5); q.fill(); q.fillStyle = '#333'; q.beginPath(); q.arc(-9, 8, 4, 0, TAU); q.arc(9, 8, 4, 0, TAU); q.fill(); }
    else if (p.v === 2) { q.fillStyle = '#c98a5a'; q.beginPath(); q.arc(0, 0, 11, 0, TAU); q.arc(-9, -9, 5, 0, TAU); q.arc(9, -9, 5, 0, TAU); q.fill(); }
    else { q.fillStyle = 'rgba(255,255,255,0.4)'; q.beginPath(); q.arc(0, 0, 12, 0, TAU); q.fill(); }
  } else if (s === 3) { // garage: oil, bolt, tire mark, cone
    if (p.v === 0) { q.fillStyle = 'rgba(40,40,60,0.28)'; q.beginPath(); q.ellipse(0, 0, 24, 14, 0.3, 0, TAU); q.fill(); }
    else if (p.v === 1) { q.fillStyle = '#7d8397'; q.beginPath(); for (let i = 0; i < 6; i++) q.lineTo(Math.cos(i / 6 * TAU) * 8, Math.sin(i / 6 * TAU) * 8); q.fill(); }
    else if (p.v === 2) { q.strokeStyle = 'rgba(40,40,60,0.22)'; q.lineWidth = 8; q.beginPath(); q.moveTo(-30, 0); q.quadraticCurveTo(0, 10, 30, -4); q.stroke(); }
    else { q.fillStyle = '#ff9f2e'; q.beginPath(); q.moveTo(0, -12); q.lineTo(10, 10); q.lineTo(-10, 10); q.fill(); q.fillStyle = '#fff'; q.fillRect(-5, 0, 10, 4); }
  } else { // attic: box, dust blob, marbles, moth hole
    if (p.v === 0) { q.fillStyle = '#d8a86a'; rr(q, -18, -14, 36, 28, 3); q.fill(); q.strokeStyle = '#8a5a2a'; q.lineWidth = 2; q.stroke(); q.fillStyle = '#f2d9a8'; q.fillRect(-4, -14, 8, 28); }
    else if (p.v === 1) { q.fillStyle = 'rgba(230,220,240,0.55)'; q.beginPath(); q.arc(0, 0, 14, 0, TAU); q.arc(10, 4, 8, 0, TAU); q.fill(); }
    else if (p.v === 2) { q.fillStyle = '#6bc7ff'; q.beginPath(); q.arc(-6, 0, 5, 0, TAU); q.fill(); q.fillStyle = '#ff7a8a'; q.beginPath(); q.arc(6, 2, 5, 0, TAU); q.fill(); }
    else { q.fillStyle = 'rgba(40,20,10,0.35)'; q.beginPath(); q.ellipse(0, 0, 13, 8, 0, 0, TAU); q.fill(); }
  }
  q.restore();
}
// wall decor drawn along an edge; local coords: x along the wall, y outward (0 = floor edge)
function drawWallDecor(q, s, x0, x1) {
  const step = 280;
  const wall = STAGES[s];
  for (let x = Math.floor(x0 / step) * step; x < x1; x += step) {
    const i = Math.round(x / step), odd = ((i % 2) + 2) % 2;
    q.save(); q.translate(x + step / 2, 0);
    if (s === 0) {
      if (odd) { q.fillStyle = '#6a4a3a'; rr(q, -70, 52, 140, 120, 8); q.fill(); const gr = q.createLinearGradient(0, 60, 0, 164); gr.addColorStop(0, '#8fd4ff'); gr.addColorStop(1, '#d9f3ff'); q.fillStyle = gr; rr(q, -62, 60, 124, 104, 4); q.fill(); q.fillStyle = '#6a4a3a'; q.fillRect(-2, 60, 4, 104); q.fillRect(-62, 110, 124, 4); q.fillStyle = '#ff9a8a'; rr(q, -86, 48, 30, 130, 8); q.fill(); rr(q, 56, 48, 30, 130, 8); q.fill(); }
      else { q.fillStyle = '#6a4a3a'; rr(q, -50, 62, 100, 80, 6); q.fill(); q.fillStyle = '#ffe9c4'; rr(q, -43, 69, 86, 66, 3); q.fill(); q.fillStyle = '#78c8c0'; q.beginPath(); q.arc(-14, 100, 18, 0, TAU); q.fill(); q.fillStyle = '#ff9a8a'; q.beginPath(); q.arc(18, 108, 14, 0, TAU); q.fill(); }
    } else if (s === 1) {
      q.fillStyle = odd ? '#fff3e0' : '#d9f2ea'; rr(q, -110, 40, 220, 130, 8); q.fill(); q.strokeStyle = '#b89a86'; q.lineWidth = 3; q.stroke();
      q.beginPath(); q.moveTo(0, 40); q.lineTo(0, 170); q.stroke(); q.fillStyle = '#b89a86'; rr(q, -16, 70, 8, 26, 3); q.fill(); rr(q, 8, 70, 8, 26, 3); q.fill();
      if (odd) { q.fillStyle = '#ff9a8a'; q.beginPath(); q.arc(-70, 28, 14, 0, TAU); q.fill(); q.fillStyle = '#78c8c0'; q.fillRect(40, 8, 36, 28); }
    } else if (s === 2) {
      if (odd) { q.fillStyle = '#fff'; rr(q, -50, 50, 100, 120, 8); q.fill(); q.fillStyle = '#ffd24a'; q.beginPath(); for (let k = 0; k < 10; k++) { const a = k / 10 * TAU - Math.PI / 2, rad = k % 2 ? 14 : 34; q.lineTo(Math.cos(a) * rad, 110 + Math.sin(a) * rad); } q.fill(); }
      else { q.fillStyle = '#c98a5a'; rr(q, -90, 56, 180, 12, 4); q.fill(); const cs = ['#ff6b6b', '#6bc7ff', '#ffd24a', '#7ad87a']; for (let k = 0; k < 4; k++) { q.fillStyle = cs[k]; rr(q, -80 + k * 42, 24, 34, 32, 4); q.fill(); } q.fillStyle = '#7a5ac8'; q.beginPath(); q.arc(0, 120, 36, 0, TAU); q.fill(); q.fillStyle = '#ffe9a8'; q.beginPath(); q.arc(10, 114, 28, 0, TAU); q.fill(); }
    } else if (s === 3) {
      q.fillStyle = odd ? '#7a8099' : '#868ca6'; rr(q, -125, 30, 250, 150, 6); q.fill();
      q.strokeStyle = 'rgba(30,35,60,0.35)'; q.lineWidth = 3; for (let k = 0; k < 4; k++) { q.beginPath(); q.moveTo(-125, 62 + k * 30); q.lineTo(125, 62 + k * 30); q.stroke(); }
      if (odd) { q.fillStyle = '#ffb347'; q.fillRect(-90, 70, 12, 70); q.fillStyle = '#cfd5dd'; rr(q, -40, 80, 14, 60, 4); q.fill(); q.fillStyle = '#e8453c'; rr(q, 20, 80, 30, 40, 5); q.fill(); }
      else { q.fillStyle = '#ffd24a'; q.fillRect(-125, 30, 250, 12); }
    } else {
      q.fillStyle = '#5a3a30'; q.fillRect(-140, 30, 280, 150);
      q.fillStyle = '#6a463a'; for (let k = 0; k < 6; k++) q.fillRect(-140 + k * 47, 30, 4, 150);
      if (odd) { q.fillStyle = '#ffe9b0'; q.beginPath(); q.arc(0, 110, 40, 0, TAU); q.fill(); q.strokeStyle = '#3a2420'; q.lineWidth = 6; q.stroke(); q.beginPath(); q.moveTo(-40, 110); q.lineTo(40, 110); q.moveTo(0, 70); q.lineTo(0, 150); q.stroke(); }
      else { q.fillStyle = '#c89a62'; rr(q, -50, 40, 100, 60, 4); q.fill(); rr(q, -34, 100, 70, 50, 4); q.fill(); q.fillStyle = '#e8c48a'; q.fillRect(-4, 40, 8, 60); }
    }
    q.restore();
  }
}

// ---------- robots (player skins) ----------
const SKINS = [
  { id: 'dusty', name: 'Dusty', weapon: 'suction', body: '#ffb86b', body2: '#ff8f4a', dark: '#b85a2b', acc: '#fff3d6', cost: 0, desc: 'Balanced all-rounder.', perk: 'Starts with Turbo Suction', hp: 1, spd: 1, haste: 1, coin: 1, xp: 1 },
  { id: 'bubbles', name: 'Bubbles', weapon: 'bubble', body: '#8fd8ff', body2: '#4aaee8', dark: '#2a6f9a', acc: '#e6fbff', cost: 300, desc: 'Fires soapy bubbles.', perk: 'Starts with Bubble Cannon, +10% attack speed', hp: 1, spd: 1, haste: 1.1, coin: 1, xp: 1 },
  { id: 'spinner', name: 'Spinner', weapon: 'brush', body: '#ff9bc4', body2: '#ee5f9b', dark: '#9a2f66', acc: '#fff0f6', cost: 600, desc: 'Bristles on a rampage.', perk: 'Starts with Spinning Brush, +15% battery', hp: 1.15, spd: 1, haste: 1, coin: 1, xp: 1 },
  { id: 'sparky', name: 'Sparky', weapon: 'shock', body: '#ffe45e', body2: '#f5b82a', dark: '#a8741a', acc: '#fffbe0', cost: 1000, desc: 'Static electricity pal.', perk: 'Starts with Static Shock, +10% speed', hp: 1, spd: 1.1, haste: 1, coin: 1, xp: 1 },
  { id: 'mopsy', name: 'Mopsy', weapon: 'mop', body: '#8fe6b4', body2: '#44c486', dark: '#1f7a50', acc: '#f0fff7', cost: 1600, desc: 'Leaves a soapy trail.', perk: 'Starts with Mop Trail, +15% coins', hp: 1, spd: 1, haste: 1, coin: 1.15, xp: 1 },
  { id: 'fresh', name: 'Blossom', weapon: 'fresh', body: '#cdb0ff', body2: '#9a72ea', dark: '#5a3aa0', acc: '#f6efff', cost: 2500, desc: 'Smells like a spring meadow.', perk: 'Starts with Air Freshener, +15% dust XP', hp: 1, spd: 1, haste: 1, coin: 1, xp: 1.15 },
];
function drawRobot(q, x, y, r, face, skin, t, o) {
  o = o || {};
  q.save(); q.translate(x, y);
  const sq = o.sq || 0; q.scale(1 + sq, 1 - sq);
  if (o.dead) q.rotate(o.dead);
  // side brushes
  const fx = Math.cos(face), fy = Math.sin(face);
  for (const sd of [-1, 1]) {
    const bx = fx * r * 0.78 + (-fy) * sd * r * 0.62, by = fy * r * 0.78 + fx * sd * r * 0.62;
    q.save(); q.translate(bx, by); q.rotate(t * 9 * sd);
    q.fillStyle = skin.dark; for (let i = 0; i < 3; i++) { q.rotate(TAU / 3); q.beginPath(); q.ellipse(0, r * 0.2, r * 0.07, r * 0.2, 0, 0, TAU); q.fill(); }
    q.fillStyle = skin.acc; q.beginPath(); q.arc(0, 0, r * 0.1, 0, TAU); q.fill();
    q.restore();
  }
  // bumper
  q.fillStyle = skin.dark; q.beginPath(); q.arc(0, 0, r + 1.5, 0, TAU); q.fill();
  q.fillStyle = skin.acc; q.beginPath(); q.arc(0, 0, r - 1, 0, TAU); q.fill();
  const gr = q.createRadialGradient(-r * 0.35, -r * 0.45, r * 0.1, 0, 0, r);
  gr.addColorStop(0, skin.body); gr.addColorStop(1, skin.body2);
  q.fillStyle = gr; q.beginPath(); q.arc(0, 0, r * 0.88, 0, TAU); q.fill();
  // highlight
  q.fillStyle = 'rgba(255,255,255,0.35)'; q.beginPath(); q.ellipse(-r * 0.3, -r * 0.52, r * 0.38, r * 0.16, -0.5, 0, TAU); q.fill();
  // visor
  const vx = fx * r * 0.22, vy = fy * r * 0.15 + r * 0.05;
  q.fillStyle = '#2f2140'; rr(q, vx - r * 0.56, vy - r * 0.3, r * 1.12, r * 0.62, r * 0.28); q.fill();
  q.fillStyle = 'rgba(255,255,255,0.12)'; rr(q, vx - r * 0.5, vy - r * 0.26, r * 1.0, r * 0.2, r * 0.1); q.fill();
  const blink = (Math.sin(t * 1.3) > 0.985 || (o.blink || 0) > 0) ? 0.2 : 1;
  const hurt = (o.hurt || 0) > 0;
  q.fillStyle = hurt ? '#ff8a8a' : '#7af0ff';
  const ex = r * 0.2, ey = vy - r * 0.02;
  if (o.dead) { q.strokeStyle = '#7af0ff'; q.lineWidth = r * 0.07; for (const sx of [-1, 1]) { q.beginPath(); q.moveTo(vx + sx * ex - 3, ey - 3); q.lineTo(vx + sx * ex + 3, ey + 3); q.moveTo(vx + sx * ex + 3, ey - 3); q.lineTo(vx + sx * ex - 3, ey + 3); q.stroke(); } }
  else if (hurt) { q.strokeStyle = '#ff8a8a'; q.lineWidth = r * 0.07; q.lineCap = 'round'; for (const sx of [-1, 1]) { q.beginPath(); q.moveTo(vx + sx * ex - sx * 3, ey - 3); q.lineTo(vx + sx * ex + sx * 3, ey); q.lineTo(vx + sx * ex - sx * 3, ey + 3); q.stroke(); } }
  else for (const sx of [-1, 1]) { q.beginPath(); q.ellipse(vx + sx * ex, ey, r * 0.1, r * 0.15 * blink, 0, 0, TAU); q.fill(); }
  q.fillStyle = 'rgba(255,140,170,0.7)'; for (const sx of [-1, 1]) { q.beginPath(); q.ellipse(vx + sx * r * 0.36, vy + r * 0.16, r * 0.07, r * 0.045, 0, 0, TAU); q.fill(); }
  q.strokeStyle = '#7af0ff'; q.lineWidth = r * 0.05; q.lineCap = 'round';
  if (!o.dead && !hurt) { q.beginPath(); q.arc(vx, vy + r * 0.04, r * 0.09, 0.15 * Math.PI, 0.85 * Math.PI); q.stroke(); }
  // badge on back
  q.save(); q.translate(-fx * r * 0.45, -fy * r * 0.45 - r * 0.12); q.scale(r / 64 * 0.5, r / 64 * 0.5);
  q.drawImage(iconCanvas(skin.weapon), -32, -32, 64, 64); q.restore();
  // status light
  q.fillStyle = (Math.sin(t * 5) > 0) ? '#7dff9a' : '#3ba85a'; q.beginPath(); q.arc(-fx * r * 0.62 + 0, -fy * r * 0.62 + r * 0.38, r * 0.06, 0, TAU); q.fill();
  q.restore();
}
