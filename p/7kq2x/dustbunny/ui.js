'use strict';
// ===== Dust Bunny Rumble - UI, input, screens, main loop =====
const UI = { rects: [], down: null, hoverId: null, px: -1, py: -1, t: 0, scroll: 0, scrollMax: 0, clip: null, oy: 0, dragging: false, dragY0: 0, scroll0: 0, moved: false, busy: false, adOn: false, sel: 0, shakeBtn: 0, shakeId: '' };
const T = (s, x, y, size, fill, o) => txt(g, s, x, y, size, fill, o);
const BC = { coral: ['#ffa183', '#e2543d', '#9c3424'], green: ['#97ea aa', '#3dad63', '#21703b'], blue: ['#8fcbff', '#3f8ae0', '#27579b'], yellow: ['#ffe58a', '#f0b02a', '#a9720f'], gray: ['#dcd5e4', '#a79eb6', '#6d647e'], purple: ['#cdb3ff', '#8460e0', '#573aa3'] };
BC.green[0] = '#97eaaa';
const fmtT = (s) => { s = Math.max(0, Math.floor(s)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

function btn(id, x, y, w, h, label, o) {
  o = o || {};
  const dis = !!o.disabled, ry = y + UI.oy;
  UI.rects.push({ id, x, y: ry, w, h, clip: UI.clip, dis });
  const hov = UI.hoverId === id && !dis, dn = UI.down === id && !dis;
  const c = BC[dis ? 'gray' : (o.col || 'coral')];
  let sh = 0; if (UI.shakeId === id && UI.shakeBtn > 0) sh = Math.sin(UI.shakeBtn * 60) * 4 * UI.shakeBtn;
  const pulse = o.pulse ? 1 + Math.sin(UI.t * 5) * 0.025 : 1;
  g.save(); g.translate(x + w / 2 + sh, y + h / 2 + (dn ? 3 : 0)); g.scale(pulse * (hov ? 1.03 : 1), pulse * (hov ? 1.03 : 1));
  const rad = Math.min(h * 0.4, 22);
  g.fillStyle = 'rgba(60,25,35,0.28)'; rr(g, -w / 2, -h / 2 + 7, w, h, rad); g.fill();
  g.fillStyle = c[2]; rr(g, -w / 2, -h / 2 + 5, w, h, rad); g.fill();
  const gr = g.createLinearGradient(0, -h / 2, 0, h / 2); gr.addColorStop(0, c[0]); gr.addColorStop(1, c[1]);
  g.fillStyle = gr; rr(g, -w / 2, -h / 2, w, h - (dn ? 2 : 0), rad); g.fill();
  g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; g.stroke();
  g.fillStyle = 'rgba(255,255,255,0.28)'; rr(g, -w / 2 + 5, -h / 2 + 4, w - 10, h * 0.38, rad * 0.7); g.fill();
  if (hov) { g.fillStyle = 'rgba(255,255,255,0.14)'; rr(g, -w / 2, -h / 2, w, h, rad); g.fill(); }
  const fs = o.size || Math.min(26, h * 0.46);
  let tx = 0;
  if (o.icon) { const is = Math.min(h * 0.72, 40); const lw = label ? (g.font = 'bold ' + fs + 'px ' + FONT, g.measureText(label).width) : 0; const tot = is + (label ? 8 + lw : 0); g.drawImage(o.icon, -tot / 2, -is / 2 - 1, is, is); tx = -tot / 2 + is + 8 + lw / 2; if (label) T(label, tx, 0, fs, dis ? '#efe9f4' : '#fff', { sw: 4 }); }
  else if (o.draw) o.draw(g, w, h);
  else if (o.sub) { T(label, 0, -h * 0.14, fs, '#fff', { sw: 4 }); T(o.sub, 0, h * 0.24, fs * 0.55, '#fff', { sw: 3 }); }
  else T(label, 0, 0, fs, dis ? '#efe9f4' : '#fff', { sw: 4 });
  g.restore();
}
function panel(x, y, w, h, o) {
  o = o || {};
  g.fillStyle = 'rgba(60,25,35,0.3)'; rr(g, x, y + 7, w, h, 24); g.fill();
  g.fillStyle = o.fill || '#fff1d9'; rr(g, x, y, w, h, 24); g.fill();
  g.lineWidth = 3.5; g.strokeStyle = o.border || '#4a2a3a'; g.stroke();
  if (o.head) { const gr = g.createLinearGradient(0, y, 0, y + 6); g.fillStyle = 'rgba(255,255,255,0.5)'; rr(g, x + 8, y + 6, w - 16, 10, 5); g.fill(); }
}
function icon(id, x, y, s) { g.drawImage(iconCanvas(id), x, y, s, s); }
function wrap(s, maxW, size) {
  g.font = 'bold ' + size + 'px ' + FONT;
  const words = s.split(' '), lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}
function coinPill(x, y, amount, align) {
  const s = String(Math.floor(amount)); g.font = 'bold 22px ' + FONT; const w = g.measureText(s).width + 56;
  const bx = align === 'right' ? x - w : x;
  g.fillStyle = 'rgba(60,25,35,0.35)'; rr(g, bx, y + 4, w, 36, 18); g.fill();
  g.fillStyle = '#5a3346'; rr(g, bx, y, w, 36, 18); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#2f1a28'; g.stroke();
  g.drawImage(SP.coin, bx + 4, y + 3, 30, 30);
  T(s, bx + 40, y + 19, 22, '#ffe58a', { align: 'left', sw: 3 });
}
function drawMuteIcon(ctx, x, y, s, muted) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s / 32, s / 32);
  ctx.fillStyle = '#fff'; ctx.strokeStyle = '#4a2a3a'; ctx.lineWidth = 3; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(-10, -5); ctx.lineTo(-4, -5); ctx.lineTo(3, -11); ctx.lineTo(3, 11); ctx.lineTo(-4, 5); ctx.lineTo(-10, 5); ctx.closePath(); ctx.stroke(); ctx.fill();
  ctx.lineWidth = 3; ctx.lineCap = 'round';
  if (muted) { ctx.strokeStyle = '#ff6b6b'; ctx.beginPath(); ctx.moveTo(8, -6); ctx.lineTo(16, 6); ctx.moveTo(16, -6); ctx.lineTo(8, 6); ctx.stroke(); }
  else { ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(4, 0, 8, -0.9, 0.9); ctx.stroke(); ctx.beginPath(); ctx.arc(4, 0, 13, -0.9, 0.9); ctx.stroke(); }
  ctx.restore();
}
function muteBtn(x, y, s) { btn('mute', x, y, s, s, '', { col: 'gray', draw: (q, w, h) => drawMuteIcon(q, 0, 0, w * 0.7, save && save.muted) }); }
function backBtn() { btn('back', 14, 14, 56, 56, '', { col: 'coral', draw: (q) => { q.strokeStyle = '#fff'; q.lineWidth = 7; q.lineCap = 'round'; q.lineJoin = 'round'; q.beginPath(); q.moveTo(7, -14); q.lineTo(-8, 0); q.lineTo(7, 14); q.stroke(); } }); }

// ---------- backgrounds / hero ----------
function bgFloor(t) {
  const S = STAGES[save.stage] || STAGES[0];
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.fillStyle = S.wall; g.fillRect(0, 0, W * DPR, H * DPR);
  const sc = DPR * Math.max(1, uiK) * 1.15;
  g.setTransform(sc, 0, 0, sc, -t * 14 * DPR, -t * 8 * DPR);
  g.fillStyle = getPattern(g, S.floor); g.fillRect(t * 14 / 1.15, t * 8 / 1.15, W * DPR / sc + 300, H * DPR / sc + 300);
  g.setTransform(1, 0, 0, 1, 0, 0);
  // warm glow
  const gr = g.createRadialGradient(W * DPR / 2, H * DPR * 0.5, 10, W * DPR / 2, H * DPR * 0.5, Math.max(W, H) * DPR * 0.7);
  gr.addColorStop(0, 'rgba(255,240,200,0.55)'); gr.addColorStop(1, 'rgba(90,40,50,0.55)'); g.fillStyle = gr; g.fillRect(0, 0, W * DPR, H * DPR);
}
function setUI() { g.setTransform(DPR * uiK, 0, 0, DPR * uiK, 0, 0); }
function drawHero(cx, cy, sc, t, skin) {
  skin = skin || skinOf(save ? save.robot : 'dusty');
  g.save(); g.translate(cx, cy); g.scale(sc, sc);
  const bob = Math.sin(t * 3) * 2;
  // soft shadow
  g.fillStyle = 'rgba(60,25,35,0.25)'; g.beginPath(); g.ellipse(0, 26, 26, 8, 0, 0, TAU); g.fill();
  // cone
  const L = 190, h = 0.5;
  const gr = g.createRadialGradient(0, 0, 10, 0, 0, L); gr.addColorStop(0, 'rgba(210,252,255,0.6)'); gr.addColorStop(1, 'rgba(210,252,255,0.05)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, L, -h, h); g.closePath(); g.fill();
  g.strokeStyle = 'rgba(255,255,255,0.7)'; g.lineWidth = 2; g.lineCap = 'round';
  for (let i = 0; i < 4; i++) { const f = ((t * 0.9 + i / 4) % 1); g.globalAlpha = f * 0.8; g.beginPath(); g.arc(0, 0, L * (1 - f), -h * 0.9, h * 0.9); g.stroke(); }
  g.globalAlpha = 1;
  // bunnies being sucked
  for (let i = 0; i < 6; i++) {
    const p = ((t * 0.28 + i / 6) % 1), d = 28 + (1 - p) * 165, a = (i - 2.5) * 0.17 + Math.sin(t * 2 + i) * 0.05, s = 0.45 + 0.7 * (1 - p) ** 0.7;
    const x = Math.cos(a) * d, y = Math.sin(a) * d;
    g.save(); g.translate(x, y); g.rotate(p * p * 4 * (i % 2 ? 1 : -1)); g.scale(s, s);
    if (i % 3 === 2) drawCrumb(g, 0, 0, 12, {}); else drawBunny(g, 0, 2, 17, { mouth: p < 0.4 ? 'o' : 'smile' });
    g.restore();
  }
  // sparkles streaming into the robot
  for (let i = 0; i < 14; i++) { const p = ((t * 0.6 + i / 14) % 1), a = ((i * 2.399) % 1 - 0.5) * 0.9, d = 150 * (1 - p) + 24; g.globalAlpha = Math.sin(p * Math.PI); g.fillStyle = i % 3 ? '#9ff3ff' : '#fff'; g.beginPath(); g.arc(Math.cos(a) * d, Math.sin(a) * d, 2.5, 0, TAU); g.fill(); }
  g.globalAlpha = 1;
  // a couple of waiting enemies on the left
  g.save(); g.translate(-70 + Math.sin(t * 2) * 3, 38); g.scale(0.9, 0.9); drawSock(g, 0, 0, 17, {}); g.restore();
  g.save(); g.translate(-60, -50 + Math.abs(Math.sin(t * 4)) * -4); drawLint(g, 0, 0, 9); g.restore();
  g.save(); g.translate(-46, -62); drawLint(g, 0, 0, 8); g.restore();
  g.save(); g.translate(0, bob); drawRobot(g, 0, 0, 24, 0, skin, t, { sq: Math.sin(t * 6) * 0.02 }); g.restore();
  g.restore();
}
function logoText(cx, y, size, t) {
  g.save();
  g.translate(cx, y);
  const wob = Math.sin(t * 2) * 0.012; g.rotate(-0.03 + wob);
  const draw = (s, yy, sz, c1, c2) => {
    g.font = 'bold ' + sz + 'px ' + FONT; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = sz * 0.3; g.strokeStyle = '#4a2a3a'; g.strokeText(s, 0, yy + sz * 0.08);
    g.lineWidth = sz * 0.2; g.strokeStyle = '#fff6e6'; g.strokeText(s, 0, yy);
    const gr = g.createLinearGradient(0, yy - sz * 0.5, 0, yy + sz * 0.5); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
    g.fillStyle = gr; g.fillText(s, 0, yy);
    g.fillStyle = 'rgba(255,255,255,0.35)'; g.save(); g.beginPath(); g.rect(-sz * 8, yy - sz * 0.5, sz * 16, sz * 0.4); g.clip(); g.fillText(s, 0, yy); g.restore();
  };
  draw('DUST BUNNY', 0, size, '#ffd96b', '#ff8f4a');
  draw('RUMBLE', size * 0.95, size * 1.25, '#9ff0ff', '#3a9fe0');
  g.restore();
}

// ---------- screens ----------
function drawMenu() {
  bgFloor(UI.t);
  setUI();
  const land = LW > LH * 1.25;
  const ls = Math.min(LW * 0.105, LH * (land ? 0.105 : 0.062), 62);
  const bw = Math.min(land ? 300 : 320, LW - 60);
  if (land) {
    const lx = LW * 0.3, hs = Math.min(LH / 215, LW / 420);
    drawHero(LW * 0.7, LH * 0.5, hs, UI.t);
    logoText(lx, LH * 0.25, ls, UI.t);
    const py = LH * 0.5;
    btn('play', lx - bw / 2, py, bw, 74, 'PLAY', { col: 'coral', size: 38, pulse: true });
    T('Room ' + (save.stage + 1) + ': ' + STAGES[save.stage].name + '  -  ' + skinOf(save.robot).name, lx, py + 98, 16, '#fff6e6', { sw: 4 });
    const sw = (bw - 20) / 3;
    btn('rooms', lx - bw / 2, py + 118, sw, 52, 'Rooms', { col: 'blue', size: 18 });
    btn('robots', lx - bw / 2 + sw + 10, py + 118, sw, 52, 'Robots', { col: 'purple', size: 18 });
    btn('shop', lx - bw / 2 + (sw + 10) * 2, py + 118, sw, 52, 'Shop', { col: 'green', size: 18 });
    T('PIKZORA', lx, LH - 16, 13, 'rgba(255,246,230,0.9)', { sw: 3 });
  } else {
    const cx = LW / 2;
    logoText(cx, LH * 0.13, ls, UI.t);
    const hs = Math.min(LW / 235, LH / 330);
    drawHero(cx - LW * 0.1, LH * 0.42, hs, UI.t);
    const py = LH - 300;
    btn('play', cx - bw / 2, py, bw, 74, 'PLAY', { col: 'coral', size: 38, pulse: true });
    T('Room ' + (save.stage + 1) + ': ' + STAGES[save.stage].name + '  -  ' + skinOf(save.robot).name, cx, py + 98, 16, '#fff6e6', { sw: 4 });
    const sw = Math.min(150, (LW - 40) / 3 - 10), gap = 10, tot = sw * 3 + gap * 2, bx = cx - tot / 2, by = py + 120;
    btn('rooms', bx, by, sw, 54, 'Rooms', { col: 'blue', size: 20 });
    btn('robots', bx + sw + gap, by, sw, 54, 'Robots', { col: 'purple', size: 20 });
    btn('shop', bx + (sw + gap) * 2, by, sw, 54, 'Shop', { col: 'green', size: 20 });
    T('PIKZORA', cx, LH - 16, 13, 'rgba(255,246,230,0.9)', { sw: 3 });
  }
  muteBtn(LW - 70, 14, 56);
  coinPill(14, 18, save.coins);
}
function drawSimpleBg() { bgFloor(UI.t * 0.5); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(70,30,45,0.45)'; g.fillRect(0, 0, W * DPR, H * DPR); setUI(); }

function colsFor() { return LW >= 900 ? 3 : LW >= 600 ? 2 : 1; }
function listScreen(title, items, cardH, cardFn) {
  drawSimpleBg();
  const cols = colsFor(), pad = 16, top = 84, gap = 14;
  const cw = Math.min(380, (LW - pad * 2 - gap * (cols - 1)) / cols);
  const totW = cw * cols + gap * (cols - 1), x0 = (LW - totW) / 2;
  const rows = Math.ceil(items.length / cols), contentH = rows * (cardH + gap) + 20;
  const viewH = LH - top;
  UI.scrollMax = Math.max(0, contentH - viewH);
  UI.scroll = clamp(UI.scroll, 0, UI.scrollMax);
  g.save(); g.beginPath(); g.rect(0, top, LW, viewH); g.clip();
  UI.clip = [top, LH]; UI.oy = -UI.scroll; g.translate(0, -UI.scroll);
  items.forEach((it, i) => { const c = i % cols, r = Math.floor(i / cols); cardFn(x0 + c * (cw + gap), top + 8 + r * (cardH + gap), cw, cardH, it, i); });
  UI.clip = null; UI.oy = 0; g.restore();
  // header
  const gr = g.createLinearGradient(0, 0, 0, top + 6); gr.addColorStop(0, 'rgba(70,30,45,0.95)'); gr.addColorStop(0.85, 'rgba(70,30,45,0.85)'); gr.addColorStop(1, 'rgba(70,30,45,0)');
  g.fillStyle = gr; g.fillRect(0, 0, LW, top + 6);
  T(title, LW / 2, 42, 34, '#fff6e6', { sw: 8 });
  backBtn();
  coinPill(LW - 14, 18, save.coins, 'right');
  if (UI.scrollMax > 0) { const f = UI.scroll / UI.scrollMax, bh = Math.max(40, viewH * viewH / contentH); g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, LW - 7, top + (viewH - bh) * f, 4, bh, 2); g.fill(); }
}
function pips(x, y, n, max, col) { for (let i = 0; i < max; i++) { g.fillStyle = i < n ? col : 'rgba(74,42,58,0.25)'; g.beginPath(); g.arc(x + i * 16, y, 5.5, 0, TAU); g.fill(); if (i < n) { g.lineWidth = 1.5; g.strokeStyle = '#4a2a3a'; g.stroke(); } } }

function drawShop() {
  listScreen('SHOP', SHOP, 108, (x, y, w, h, it) => {
    const lvl = save.shop[it.id], max = lvl >= 5, cost = it.costs[lvl];
    panel(x, y, w, h);
    g.fillStyle = '#ffe2b8'; rr(g, x + 12, y + 14, 64, 64, 16); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; g.stroke();
    icon(it.icon, x + 16, y + 18, 56);
    T(it.name, x + 90, y + 28, 19, '#fff', { align: 'left', sw: 5 });
    T(it.desc, x + 90, y + 52, 14, '#7a4a58', { align: 'left', stroke: false });
    pips(x + 96, y + 80, lvl, 5, '#ffb347');
    btn('buy:' + it.id, x + w - 108, y + 36, 96, 52, max ? 'MAX' : String(cost), { col: max ? 'gray' : (save.coins >= cost ? 'green' : 'gray'), size: 20, disabled: max, icon: max ? null : SP.coin });
  });
}
function drawRobots() {
  listScreen('ROBOTS', SKINS, 176, (x, y, w, h, sk, i) => {
    const owned = save.owned.includes(sk.id), sel = save.robot === sk.id;
    panel(x, y, w, h, { fill: sel ? '#e4ffe8' : '#fff1d9' });
    g.fillStyle = sk.body + '55'; rr(g, x + 12, y + 14, 92, 92, 18); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; g.stroke();
    if (!owned) { g.save(); g.filter = 'none'; g.restore(); }
    drawRobot(g, x + 58, y + 62, 30, Math.sin(UI.t * 2 + i) * 0.5, sk, UI.t + i, { sq: 0 });
    if (!owned) { g.fillStyle = 'rgba(74,42,58,0.35)'; rr(g, x + 12, y + 14, 92, 92, 18); g.fill(); icon('lock', x + 38, y + 40, 40); }
    T(sk.name, x + 116, y + 28, 22, '#fff', { align: 'left', sw: 5 });
    const ws = wrap(sk.perk, w - 130, 13);
    g.fillStyle = '#7a4a58'; g.font = 'bold 13px ' + FONT; g.textAlign = 'left'; g.textBaseline = 'middle';
    ws.slice(0, 3).forEach((l, k) => g.fillText(l, x + 116, y + 54 + k * 17));
    const bw = w - 28;
    if (sel) btn('robot:' + sk.id, x + 14, y + h - 58, bw, 46, 'SELECTED', { col: 'gray', size: 18, disabled: true });
    else if (owned) btn('robot:' + sk.id, x + 14, y + h - 58, bw, 46, 'SELECT', { col: 'blue', size: 20 });
    else btn('robot:' + sk.id, x + 14, y + h - 58, bw, 46, String(sk.cost), { col: save.coins >= sk.cost ? 'green' : 'gray', size: 20, icon: SP.coin });
  });
}
function drawRooms() {
  listScreen('ROOMS', STAGES, 160, (x, y, w, h, S, i) => {
    const open = i < save.unlocked, sel = save.stage === i, done = save.cleared[i];
    panel(x, y, w, h, { fill: sel ? '#e4ffe8' : '#fff1d9' });
    g.save(); rr(g, x + 12, y + 14, 92, 92, 18); g.clip(); g.translate(x + 12, y + 14); g.fillStyle = getPattern(g, S.floor); g.fillRect(0, 0, 92, 92);
    g.fillStyle = 'rgba(255,255,255,0.0)'; g.restore();
    g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; rr(g, x + 12, y + 14, 92, 92, 18); g.stroke();
    if (!open) { g.fillStyle = 'rgba(74,42,58,0.55)'; rr(g, x + 12, y + 14, 92, 92, 18); g.fill(); icon('lock', x + 38, y + 40, 40); }
    T((i + 1) + '. ' + S.name, x + 116, y + 28, 19, '#fff', { align: 'left', sw: 5 });
    T(open ? S.tag : 'Clear ' + STAGES[i - 1].name + ' to unlock', x + 116, y + 52, 13, '#7a4a58', { align: 'left', stroke: false });
    T('Boss: ' + S.bossName, x + 116, y + 71, 13, '#a8483a', { align: 'left', stroke: false });
    if (open) T(done ? 'CLEARED!  Best ' + fmtT(save.best[i]) : (save.best[i] ? 'Best ' + fmtT(save.best[i]) : 'Not played yet'), x + 116, y + 90, 13, done ? '#2f9a54' : '#7a4a58', { align: 'left', stroke: false });
    if (open) btn('room:' + i, x + 14, y + h - 40, w - 28, 34, sel ? 'SELECTED' : 'SELECT', { col: sel ? 'gray' : 'blue', size: 16, disabled: sel });
  });
}

// ---------- HUD ----------
function drawHUD() {
  const r = R, st = r.st;
  setUI();
  // xp bar
  g.fillStyle = 'rgba(60,25,35,0.55)'; g.fillRect(0, 0, LW, 12);
  const xf = clamp(r.xp / r.xpNext, 0, 1); const gr = g.createLinearGradient(0, 0, LW, 0); gr.addColorStop(0, '#7ae8ff'); gr.addColorStop(1, '#b6ff9a');
  g.fillStyle = gr; g.fillRect(0, 0, LW * xf, 12); g.fillStyle = 'rgba(255,255,255,0.4)'; g.fillRect(0, 1, LW * xf, 3);
  g.fillStyle = '#4a2a3a'; g.fillRect(0, 12, LW, 2);
  // level pill
  g.fillStyle = '#5a3346'; rr(g, 12, 20, 70, 26, 13); g.fill(); g.lineWidth = 2; g.strokeStyle = '#2f1a28'; g.stroke();
  T('LV ' + r.level, 47, 33, 16, '#7ae8ff', { sw: 3 });
  // hp bar
  const hw = Math.min(190, LW * 0.36), hf = clamp(r.hp / st.maxHp, 0, 1);
  g.fillStyle = '#5a3346'; rr(g, 12, 52, hw, 20, 10); g.fill(); g.lineWidth = 2; g.strokeStyle = '#2f1a28'; g.stroke();
  if (hf > 0) { g.fillStyle = hf > 0.5 ? '#6ee08a' : hf > 0.25 ? '#ffd24a' : '#ff6b5a'; if (hf < 0.25 && Math.floor(UI.t * 6) % 2) g.fillStyle = '#ff9a8a'; rr(g, 15, 55, Math.max(14, (hw - 6) * hf), 14, 7); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; rr(g, 18, 57, Math.max(8, (hw - 12) * hf), 4, 2); g.fill(); }
  T(Math.ceil(r.hp) + '/' + st.maxHp, 12 + hw / 2, 62, 12, '#fff', { sw: 3 });
  g.drawImage(iconCanvas('battery'), hw - 2, 48, 28, 28);
  // item icons
  let ix = 12;
  for (const id of WEAPONS) if (r.weapons[id]) { g.fillStyle = 'rgba(90,51,70,0.85)'; rr(g, ix, 82, 30, 30, 8); g.fill(); g.drawImage(iconCanvas(id), ix + 2, 84, 26, 26); T(String(r.weapons[id]), ix + 25, 107, 11, r.weapons[id] >= 5 ? '#ffd24a' : '#fff', { sw: 3 }); ix += 34; }
  ix = 12;
  for (const id of PASSIVES) if (r.passives[id]) { g.fillStyle = 'rgba(90,51,70,0.7)'; rr(g, ix, 118, 24, 24, 7); g.fill(); g.drawImage(iconCanvas(id), ix + 2, 120, 20, 20); T(String(r.passives[id]), ix + 20, 138, 9, '#fff', { sw: 2.5 }); ix += 27; }
  // timer
  const rem = 300 - r.t;
  T(r.bossOn ? 'BOSS!' : fmtT(rem), LW / 2, 36, 28, r.bossOn ? '#ff8a7a' : (rem < 20 ? '#ffd24a' : '#fff'), { sw: 7 });
  // boss bar
  if (r.boss) {
    const bw = Math.min(460, LW - 220), bx = LW / 2 - bw / 2;
    T(STAGES[r.stage].bossName, LW / 2, 66, 16, '#fff', { sw: 5 });
    g.fillStyle = '#5a3346'; rr(g, bx, 78, bw, 18, 9); g.fill(); g.lineWidth = 2; g.strokeStyle = '#2f1a28'; g.stroke();
    const f = clamp(r.bossHpShown, 0, 1); if (f > 0.01) { const g2 = g.createLinearGradient(0, 80, 0, 94); g2.addColorStop(0, '#ff8a7a'); g2.addColorStop(1, '#d93c3c'); g.fillStyle = g2; rr(g, bx + 3, 81, Math.max(10, (bw - 6) * f), 12, 6); g.fill(); }
  }
  // right side
  btn('pause', LW - 62, 22, 46, 46, '', { col: 'gray', draw: (q) => { q.fillStyle = '#fff'; q.strokeStyle = '#4a2a3a'; q.lineWidth = 2.5; rr(q, -11, -12, 8, 24, 3); q.fill(); q.stroke(); rr(q, 3, -12, 8, 24, 3); q.fill(); q.stroke(); } });
  btn('mute', LW - 114, 22, 46, 46, '', { col: 'gray', draw: (q, w) => drawMuteIcon(q, 0, 0, w * 0.75, save.muted) });
  g.drawImage(SP.coin, LW - 62, 76, 26, 26); T(String(Math.floor(r.coins)), LW - 66, 90, 18, '#ffe58a', { align: 'right', sw: 4 });
  g.drawImage(SP.mote[0], LW - 62, 104, 26, 26); T(String(r.kills), LW - 66, 117, 18, '#fff', { align: 'right', sw: 4 });
  // banner
  if (banner) {
    const a = banner.life / banner.max, e = Math.min(1, (1 - a) * 6), fo = Math.min(1, banner.life * 2.5);
    const sc = 0.6 + 0.4 * (1 - (1 - e) ** 3) + Math.sin((1 - a) * 3) * 0.02;
    g.save(); g.globalAlpha = fo; g.translate(LW / 2, LH * 0.33); g.scale(sc, sc);
    T(banner.t, 0, 0, Math.min(40, LW * 0.075), banner.col, { sw: 11 });
    if (banner.sub) T(banner.sub, 0, 36, 18, '#fff', { sw: 6 });
    g.restore();
  }
  // hint
  if (r.hintT < 8 && mode === 'play') {
    const a = Math.min(1, (8 - r.hintT)) * Math.min(1, r.hintT * 2);
    g.globalAlpha = a; T(TOUCH ? 'Drag anywhere to move - your robot cleans automatically!' : 'WASD / Arrows / drag to move - your robot cleans automatically!', LW / 2, LH - 40, Math.min(18, LW * 0.032), '#fff', { sw: 6 }); g.globalAlpha = 1;
  }
  // joystick
  if (joy.active) {
    const sx = joy.sx / uiK, sy = joy.sy / uiK, kx = joy.cx / uiK, ky = joy.cy / uiK;
    g.fillStyle = 'rgba(255,255,255,0.18)'; g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 3; g.beginPath(); g.arc(sx, sy, 56 / uiK * 1.0 + 0, 0, TAU); g.fill(); g.stroke();
    g.fillStyle = 'rgba(255,255,255,0.65)'; g.beginPath(); g.arc(kx, ky, 24, 0, TAU); g.fill(); g.strokeStyle = 'rgba(74,42,58,0.5)'; g.stroke();
  }
}
function overlayFx() {
  g.setTransform(1, 0, 0, 1, 0, 0);
  if (vigW !== W || vigH !== H || !vig) makeVignette();
  g.drawImage(vig, 0, 0, W * DPR, H * DPR);
  if (flashR > 0) { const gr = g.createRadialGradient(W * DPR / 2, H * DPR / 2, Math.min(W, H) * DPR * 0.25, W * DPR / 2, H * DPR / 2, Math.max(W, H) * DPR * 0.7); gr.addColorStop(0, 'rgba(255,40,40,0)'); gr.addColorStop(1, 'rgba(255,40,40,' + Math.min(0.55, flashR) + ')'); g.fillStyle = gr; g.fillRect(0, 0, W * DPR, H * DPR); }
  if (flashW > 0) { g.fillStyle = 'rgba(255,255,255,' + Math.min(0.6, flashW) + ')'; g.fillRect(0, 0, W * DPR, H * DPR); }
  if (R && R.hp / R.st.maxHp < 0.25 && mode === 'play') { const a = (Math.sin(UI.t * 6) * 0.5 + 0.5) * 0.18; const gr = g.createRadialGradient(W * DPR / 2, H * DPR / 2, Math.min(W, H) * DPR * 0.3, W * DPR / 2, H * DPR / 2, Math.max(W, H) * DPR * 0.7); gr.addColorStop(0, 'rgba(255,0,0,0)'); gr.addColorStop(1, 'rgba(255,0,0,' + a + ')'); g.fillStyle = gr; g.fillRect(0, 0, W * DPR, H * DPR); }
}
function dim(a) { g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(50,20,40,' + a + ')'; g.fillRect(0, 0, W * DPR, H * DPR); setUI(); }

function itemInfo(c) {
  if (c.kind === 'w') { const it = ITEMS[c.id], nl = c.lvl + 1; return { name: nl >= 5 ? it.evo : it.name, desc: it.desc[nl - 1], tag: c.lvl === 0 ? 'NEW WEAPON' : nl >= 5 ? 'EVOLVE!' : 'LV ' + c.lvl + ' > ' + nl, lvl: nl, col: nl >= 5 ? '#ffb02a' : c.lvl ? '#3f8ae0' : '#3dad63' }; }
  if (c.kind === 'p') { const it = ITEMS[c.id], nl = c.lvl + 1; return { name: it.name, desc: it.desc[0], tag: c.lvl === 0 ? 'NEW' : 'LV ' + c.lvl + ' > ' + nl, lvl: nl, col: c.lvl ? '#3f8ae0' : '#3dad63' }; }
  if (c.id === 'heal') return { name: 'Recharge', desc: 'Restore 40% battery.', tag: 'BONUS', lvl: 0, col: '#e2543d' };
  return { name: 'Coin Stash', desc: 'Gain 15 coins.', tag: 'BONUS', lvl: 0, col: '#e2a02a' };
}
function drawLevelUp() {
  dim(0.55);
  lvlAnim += 1 / 60;
  const land = LW > LH * 1.05;
  const bounce = Math.sin(UI.t * 4) * 0.03;
  g.save(); g.translate(LW / 2, land ? 54 : 92); g.scale(1 + bounce, 1 - bounce); T('LEVEL UP!', 0, 0, Math.min(52, LW * 0.1), '#ffe14a', { sw: 12 }); g.restore();
  T('Pick an upgrade', LW / 2, land ? 94 : 134, 17, '#fff', { sw: 5 });
  const n = choices.length;
  for (let i = 0; i < n; i++) {
    const c = choices[i], inf = itemInfo(c);
    let w, h, x, y;
    if (land) { w = Math.min(270, (LW - 60) / 3); h = Math.min(290, LH - 190); x = LW / 2 - (w * 3 + 20 * 2) / 2 + i * (w + 20); y = Math.max(120, LH / 2 - h / 2 + 40); }
    else { w = Math.min(440, LW - 32); h = Math.min(170, (LH - 200) / 3 - 12); x = LW / 2 - w / 2; y = 160 + i * (h + 12); }
    const d = clamp((lvlAnim - i * 0.09) * 5, 0, 1), ease = 1 - (1 - d) ** 3;
    if (d <= 0) continue;
    g.save(); g.globalAlpha = ease; g.translate(0, (1 - ease) * 60);
    const hov = UI.hoverId === 'pick:' + i || UI.sel === i;
    if (hov) { g.translate(x + w / 2, y + h / 2); g.scale(1.04, 1.04); g.translate(-x - w / 2, -y - h / 2); }
    panel(x, y, w, h, { fill: c.kind === 'w' && c.lvl === 4 ? '#fff4c2' : '#fff1d9', border: hov ? '#ff8a4a' : '#4a2a3a' });
    UI.rects.push({ id: 'pick:' + i, x, y: y + (1 - ease) * 60, w, h, clip: null });
    // tag ribbon
    g.fillStyle = inf.col; rr(g, x + w - 112, y - 10, 100, 24, 12); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; g.stroke();
    T(inf.tag, x + w - 62, y + 2, 12, '#fff', { sw: 3 });
    if (land) {
      g.fillStyle = '#ffe2b8'; rr(g, x + w / 2 - 44, y + 26, 88, 88, 20); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; g.stroke();
      g.drawImage(iconCanvas(c.id), x + w / 2 - 36, y + 34, 72, 72);
      T(inf.name, x + w / 2, y + 140, 20, '#fff', { sw: 5 });
      const ls = wrap(inf.desc, w - 36, 14); g.fillStyle = '#6a3a48'; g.font = 'bold 14px ' + FONT; g.textAlign = 'center';
      ls.forEach((l, k) => g.fillText(l, x + w / 2, y + 172 + k * 19));
      if (inf.lvl) pips(x + w / 2 - 32, y + h - 28, inf.lvl, 5, inf.lvl >= 5 ? '#ffb02a' : '#3f8ae0');
      T(String(i + 1), x + 18, y + 20, 16, '#b08a98', { stroke: false });
    } else {
      g.fillStyle = '#ffe2b8'; rr(g, x + 12, y + h / 2 - 40, 80, 80, 18); g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#4a2a3a'; g.stroke();
      g.drawImage(iconCanvas(c.id), x + 18, y + h / 2 - 34, 68, 68);
      T(inf.name, x + 106, y + h / 2 - 28, 20, '#fff', { align: 'left', sw: 5 });
      const ls = wrap(inf.desc, w - 126, 14); g.fillStyle = '#6a3a48'; g.font = 'bold 14px ' + FONT; g.textAlign = 'left';
      ls.slice(0, 2).forEach((l, k) => g.fillText(l, x + 106, y + h / 2 + 2 + k * 18));
      if (inf.lvl) pips(x + 112, y + h / 2 + 38, inf.lvl, 5, inf.lvl >= 5 ? '#ffb02a' : '#3f8ae0');
    }
    g.restore();
  }
}
function drawPause() {
  dim(0.6);
  const w = Math.min(340, LW - 40), h = 330, x = LW / 2 - w / 2, y = LH / 2 - h / 2;
  panel(x, y, w, h);
  T('PAUSED', LW / 2, y + 44, 36, '#fff', { sw: 9 });
  btn('resume', x + 30, y + 86, w - 60, 62, 'RESUME', { col: 'green', size: 26 });
  btn('mute', x + 30, y + 166, w - 60, 52, save.muted ? 'SOUND: OFF' : 'SOUND: ON', { col: 'blue', size: 20 });
  btn('quit', x + 30, y + 240, w - 60, 52, 'QUIT TO MENU', { col: 'gray', size: 18 });
}
function drawRevive() {
  dim(0.6);
  const w = Math.min(400, LW - 36), h = 330, x = LW / 2 - w / 2, y = LH / 2 - h / 2;
  panel(x, y, w, h);
  T('Out of battery!', LW / 2, y + 44, 32, '#ffb0a0', { sw: 8 });
  g.save(); g.translate(LW / 2, y + 112); drawRobot(g, 0, 0, 32, 0, skinOf(save.robot), UI.t, { dead: Math.sin(UI.t * 3) * 0.3 }); g.restore();
  T('Watch a short ad to keep going', LW / 2, y + 168, 16, '#7a4a58', { stroke: false });
  btn('revive', x + 24, y + 190, w - 48, 66, 'REVIVE', { col: 'green', size: 26, sub: 'Watch ad', pulse: true });
  btn('norevive', x + 24, y + 266, w - 48, 46, 'No thanks', { col: 'gray', size: 17 });
}
function countUp(v, k) { return Math.round(v * clamp(k, 0, 1)); }
function drawResults() {
  dim(0.62);
  resAnim += 1 / 60;
  const r = R, won = r.won, S = STAGES[r.stage];
  const w = Math.min(430, LW - 24), h = Math.min(LH - 20, 520), x = LW / 2 - w / 2, y = Math.max(10, LH / 2 - h / 2);
  panel(x, y, w, h, { fill: won ? '#fff8d9' : '#fff1d9' });
  const e = Math.min(1, resAnim * 4);
  g.save(); g.translate(LW / 2, y + 48); g.scale(0.6 + 0.4 * e, 0.6 + 0.4 * e);
  T(won ? 'ROOM CLEANED!' : 'Run over', 0, 0, won ? 36 : 38, won ? '#ffe14a' : '#fff', { sw: 9 }); g.restore();
  T(S.name, LW / 2, y + 84, 17, '#7a4a58', { stroke: false });
  const rows = [['Time', fmtT(r.t)], ['Dust cleaned', String(r.kills)], ['Level', String(r.level)], ['Coins collected', String(countUp(Math.round(r.coins), resAnim / 1.2))]];
  if (won) rows.push(['Room bonus', '+' + r.bonus]);
  if (r.doubled) rows.push(['Ad bonus x2', '+' + Math.round(r.coins + r.bonus)]);
  rows.forEach((rw, i) => { const yy = y + 118 + i * 30; T(rw[0], x + 34, yy, 17, '#6a3a48', { align: 'left', stroke: false }); T(rw[1], x + w - 34, yy, 19, '#fff', { align: 'right', sw: 5 }); });
  const by = y + 118 + rows.length * 30 + 8;
  g.drawImage(SP.coin, LW / 2 - 70, by - 2, 28, 28);
  T('+' + countUp(r.banked + (r.doubled ? r.banked / 2 : 0), resAnim / 1.2), LW / 2 - 36, by + 12, 26, '#ffe58a', { align: 'left', sw: 6 });
  let yy = by + 40;
  if (!r.doubled && r.banked > 0) { btn('x2', x + 24, yy, w - 48, 58, 'DOUBLE COINS', { col: 'yellow', size: 22, sub: 'Watch ad: +' + r.banked, pulse: true }); yy += 68; }
  const nextOk = won && r.stage < 4;
  if (nextOk) { btn('next', x + 24, yy, w - 48, 54, 'NEXT ROOM', { col: 'green', size: 22 }); yy += 62; }
  const half = (w - 48 - 10) / 2;
  btn('again', x + 24, yy, half, 50, 'Play again', { col: nextOk ? 'blue' : 'coral', size: 18 });
  btn('menu', x + 24 + half + 10, yy, half, 50, 'Menu', { col: 'gray', size: 18 });
}
function drawAdOverlay() {
  if (!UI.adOn && !UI.busy) return;
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = 'rgba(40,15,30,0.7)'; g.fillRect(0, 0, W * DPR, H * DPR); setUI();
  T('Loading ad' + '.'.repeat(1 + Math.floor(UI.t * 3) % 3), LW / 2, LH / 2, 28, '#fff', { sw: 7 });
}
function drawBoot() {
  g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#ffd9a0'; g.fillRect(0, 0, W * DPR, H * DPR); setUI();
  T('Loading...', LW / 2, LH / 2, 30, '#fff', { sw: 8 });
}

// ---------- promo ----------
let promoShape = 'land';
function drawPromo() {
  renderWorld();
  g.setTransform(1, 0, 0, 1, 0, 0); const gr = g.createLinearGradient(0, 0, 0, H * DPR); gr.addColorStop(0, 'rgba(60,25,50,0.55)'); gr.addColorStop(0.45, 'rgba(60,25,50,0.05)'); gr.addColorStop(1, 'rgba(60,25,50,0.35)'); g.fillStyle = gr; g.fillRect(0, 0, W * DPR, H * DPR);
  overlayFx();
  setUI();
  const k = Math.min(LW / 1000, LH / 560);
  if (promoShape === 'icon') return;
  const land = LW > LH * 1.2, sq = !land && LW > LH * 0.85;
  const ls = land ? Math.min(LW * 0.085, 86) : sq ? LW * 0.1 : LW * 0.115;
  logoText(LW / 2, land ? LH * 0.2 : sq ? LH * 0.16 : LH * 0.12, ls, 1.2);
  const tag = 'A cozy survivor game starring a tiny robot vacuum'; let ts = land ? 26 : 24; g.font = 'bold ' + ts + 'px ' + FONT; const tw = g.measureText(tag).width; if (tw > LW * 0.9) ts *= LW * 0.9 / tw;
  g.save(); g.translate(LW / 2, LH * (land ? 0.9 : 0.93)); T(tag, 0, 0, ts, '#fff', { sw: 8 }); g.restore();
}
function drawIconScene() {
  g.setTransform(1, 0, 0, 1, 0, 0);
  const gr = g.createRadialGradient(W * DPR / 2, H * DPR / 2, 10, W * DPR / 2, H * DPR / 2, W * DPR * 0.75); gr.addColorStop(0, '#ffe7b0'); gr.addColorStop(1, '#ff9a6b'); g.fillStyle = gr; g.fillRect(0, 0, W * DPR, H * DPR);
  setUI();
  const s = LW / 190;
  g.save(); g.translate(LW * 0.47, LH / 2 + 2 * s); g.scale(s * 1.4, s * 1.4);
  g.fillStyle = 'rgba(255,255,255,0.35)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 80, -0.55, 0.55); g.fill();
  g.save(); g.translate(46, -2); g.rotate(0.1); drawBunny(g, 0, 0, 20, { mouth: 'o' }); g.restore();
  g.save(); g.translate(30, 26); g.scale(0.55, 0.55); drawBunny(g, 0, 0, 18, {}); g.restore();
  drawRobot(g, -22, 0, 28, 0, skinOf('dusty'), 0.5, {});
  g.restore();
}

// ---------- actions ----------
function setMute(m) { save.muted = m; Sfx.setMuted(m); persist(); }
function toMenu() { mode = 'menu'; UI.scroll = 0; Platform.gameplayStop(); }
function pauseGame() { if (mode === 'play') { mode = 'pause'; Platform.gameplayStop(); joy.active = false; } }
function resumeGame() { if (mode === 'pause') { mode = 'play'; Platform.gameplayStart(); } }
async function afterAd(fn) {
  if (UI.busy) return; UI.busy = true;
  try { await Platform.midgameAd(); } catch (e) {}
  UI.busy = false; fn();
}
async function onBtn(id) {
  if (UI.busy || UI.adOn) return;
  Sfx.play('click');
  if (id === 'mute') { setMute(!save.muted); return; }
  if (id.startsWith('buy:')) {
    const it = SHOP.find((s) => s.id === id.slice(4)), lvl = save.shop[it.id];
    if (lvl >= 5) return; const cost = it.costs[lvl];
    if (save.coins >= cost) { save.coins -= cost; save.shop[it.id]++; persist(); Sfx.play('buy'); } else { Sfx.play('no'); UI.shakeId = id; UI.shakeBtn = 0.4; }
    return;
  }
  if (id.startsWith('robot:')) {
    const sk = skinOf(id.slice(6));
    if (save.owned.includes(sk.id)) { save.robot = sk.id; persist(); }
    else if (save.coins >= sk.cost) { save.coins -= sk.cost; save.owned.push(sk.id); save.robot = sk.id; persist(); Sfx.play('buy'); confetti(0, 0, 0, 0); }
    else { Sfx.play('no'); UI.shakeId = id; UI.shakeBtn = 0.4; }
    return;
  }
  if (id.startsWith('room:')) { save.stage = +id.slice(5); persist(); return; }
  if (id.startsWith('pick:')) { pickChoice(+id.slice(5)); return; }
  switch (id) {
    case 'play': startRun(save.stage); break;
    case 'rooms': mode = 'rooms'; UI.scroll = 0; break;
    case 'robots': mode = 'robots'; UI.scroll = 0; break;
    case 'shop': mode = 'shop'; UI.scroll = 0; break;
    case 'back': mode = 'menu'; break;
    case 'pause': pauseGame(); break;
    case 'resume': resumeGame(); break;
    case 'quit': { const r = R; save.coins += Math.round(r.coins); save.runs++; save.kills += r.kills; persist(); toMenu(); break; }
    case 'revive': { UI.busy = true; const ok = await Platform.rewardedAd(); UI.busy = false; if (ok) doRevive(); else endRun(false); break; }
    case 'norevive': endRun(false); break;
    case 'x2': { UI.busy = true; const ok = await Platform.rewardedAd(); UI.busy = false; if (ok && !R.doubled) { R.doubled = true; save.coins += R.banked; persist(); Sfx.play('buy'); confetti(0, 0, 0, 0); } break; }
    case 'again': afterAd(() => startRun(R.stage)); break;
    case 'next': afterAd(() => { save.stage = Math.min(4, R.stage + 1); persist(); startRun(save.stage); }); break;
    case 'menu': afterAd(() => toMenu()); break;
  }
}

// ---------- input ----------
function rectAt(x, y) {
  for (let i = UI.rects.length - 1; i >= 0; i--) {
    const r = UI.rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h && (!r.clip || (y >= r.clip[0] && y <= r.clip[1]))) return r;
  }
  return null;
}
function updPointer(e) { UI.px = e.clientX / uiK; UI.py = e.clientY / uiK; const h = rectAt(UI.px, UI.py); UI.hoverId = h && !h.dis ? h.id : null; }
const listMode = () => mode === 'shop' || mode === 'robots' || mode === 'rooms';
cv.addEventListener('pointerdown', (e) => {
  e.preventDefault(); Sfx.resume(); updPointer(e);
  try { cv.setPointerCapture(e.pointerId); } catch (er) {}
  if (UI.busy || UI.adOn) return;
  const h = rectAt(UI.px, UI.py);
  UI.moved = false; UI.downX = e.clientX; UI.downY = e.clientY;
  if (mode === 'play') {
    if (h && (h.id === 'pause' || h.id === 'mute')) { UI.down = h.id; return; }
    if (!joy.active) { joy.active = true; joy.id = e.pointerId; joy.sx = joy.cx = e.clientX; joy.sy = joy.cy = e.clientY; joy.vx = joy.vy = 0; }
    return;
  }
  UI.down = h && !h.dis ? h.id : null;
  if (listMode()) { UI.dragging = true; UI.dragY0 = e.clientY; UI.scroll0 = UI.scroll; }
});
cv.addEventListener('pointermove', (e) => {
  updPointer(e);
  if (joy.active && e.pointerId === joy.id) {
    const dx = e.clientX - joy.sx, dy = e.clientY - joy.sy, l = Math.hypot(dx, dy), MR = 56;
    if (l > MR) { joy.sx += dx / l * (l - MR); joy.sy += dy / l * (l - MR); }
    joy.cx = e.clientX; joy.cy = e.clientY;
    const ddx = joy.cx - joy.sx, ddy = joy.cy - joy.sy, ll = Math.hypot(ddx, ddy);
    if (ll < 6) { joy.vx = joy.vy = 0; } else { const m = Math.min(1, (ll - 6) / (MR - 6)); joy.vx = ddx / ll * m; joy.vy = ddy / ll * m; }
  } else if (UI.dragging) {
    const dy = e.clientY - UI.dragY0;
    if (Math.abs(dy) > 8 || UI.moved) { UI.moved = true; UI.down = null; UI.scroll = clamp(UI.scroll0 - dy / uiK, 0, UI.scrollMax); }
  }
});
function pUp(e) {
  updPointer(e);
  if (joy.active && e.pointerId === joy.id) { joy.active = false; joy.vx = joy.vy = 0; }
  UI.dragging = false;
  const d = UI.down; UI.down = null;
  if (d && !UI.moved) { const h = rectAt(UI.px, UI.py); if (h && h.id === d) onBtn(d); }
  if (!TOUCH_LAST) { } else UI.hoverId = null;
}
let TOUCH_LAST = false;
cv.addEventListener('pointerup', (e) => { TOUCH_LAST = e.pointerType === 'touch'; pUp(e); });
cv.addEventListener('pointercancel', (e) => { joy.active = false; UI.down = null; UI.dragging = false; });
cv.addEventListener('wheel', (e) => { if (listMode()) { UI.scroll = clamp(UI.scroll + e.deltaY / uiK, 0, UI.scrollMax); e.preventDefault(); } }, { passive: false });
cv.addEventListener('contextmenu', (e) => e.preventDefault());
window.addEventListener('keydown', (e) => {
  Sfx.resume();
  const c = e.code;
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(c)) e.preventDefault();
  keys[c] = true;
  if (e.repeat) return;
  if (UI.busy || UI.adOn) return;
  if (c === 'KeyM') { setMute(!save.muted); return; }
  if (mode === 'play' && (c === 'Escape' || c === 'KeyP')) pauseGame();
  else if (mode === 'pause' && (c === 'Escape' || c === 'KeyP' || c === 'Enter' || c === 'Space')) resumeGame();
  else if (mode === 'levelup') {
    if (c === 'Digit1' || c === 'Digit2' || c === 'Digit3') pickChoice(+c.slice(5) - 1);
    else if (c === 'ArrowLeft' || c === 'KeyA' || c === 'ArrowUp' || c === 'KeyW') UI.sel = (UI.sel + 2) % 3;
    else if (c === 'ArrowRight' || c === 'KeyD' || c === 'ArrowDown' || c === 'KeyS') UI.sel = (UI.sel + 1) % 3;
    else if (c === 'Enter' || c === 'Space') pickChoice(UI.sel);
  } else if (mode === 'menu' && (c === 'Enter' || c === 'Space')) onBtn('play');
  else if (mode === 'results' && (c === 'Enter')) onBtn(R.won && R.stage < 4 ? 'next' : 'again');
  else if (mode === 'revive' && c === 'Enter') onBtn('revive');
  else if ((listMode()) && c === 'Escape') mode = 'menu';
});
window.addEventListener('keyup', (e) => { keys[e.code] = false; });
window.addEventListener('blur', () => { for (const k in keys) keys[k] = false; joy.active = false; pauseGame(); });
document.addEventListener('visibilitychange', () => { Sfx.setPaused(document.hidden || UI.adOn); if (document.hidden) pauseGame(); });
Platform.onAdChange = (v) => { UI.adOn = v; Sfx.setPaused(v); };

// ---------- resize / loop ----------
function resize() {
  DPR = Math.min(window.devicePixelRatio || 1, 2);
  W = Math.max(1, window.innerWidth); H = Math.max(1, window.innerHeight);
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); cv.style.width = W + 'px'; cv.style.height = H + 'px';
  zoom = Math.max(0.45, Math.min(W, H) / (TOUCH ? 500 : 600));
  uiK = clamp(Math.min(W, H) / 560, 0.72, 1.5);
  LW = W / uiK; LH = H / uiK;
  vig = null;
}
window.addEventListener('resize', resize);
let last = 0, fpsFrames = 0;
window.__frames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  window.__frames++;
  let dt = Math.min(0.05, (now - last) / 1000); last = now; if (!(dt > 0)) dt = 1 / 60;
  UI.t += dt; if (UI.shakeBtn > 0) UI.shakeBtn -= dt;
  const live = mode === 'play' || mode === 'dying' || mode === 'clear';
  if (live && !UI.adOn) { const n = Math.max(1, dbg.speed | 0); for (let i = 0; i < n; i++) { if (mode === 'levelup') break; update(dt); if (mode === 'levelup' && dbg.autopick) pickChoice(autoIdx()); } }
  else if (R && (mode === 'levelup' || mode === 'pause' || mode === 'revive' || mode === 'results') && !UI.adOn) { if (mode !== 'pause') stepFx(dt * (mode === 'levelup' ? 1 : 0.6)); }
  UI.rects.length = 0;
  render();
}
function render() {
  switch (mode) {
    case 'boot': drawBoot(); break;
    case 'menu': drawMenu(); break;
    case 'shop': drawShop(); break;
    case 'robots': drawRobots(); break;
    case 'rooms': drawRooms(); break;
    case 'promo': if (promoShape === 'icon') drawIconScene(); else drawPromo(); break;
    default:
      if (!R) return;
      renderWorld(); overlayFx(); drawHUD();
      if (mode === 'levelup') drawLevelUp();
      else if (mode === 'pause') drawPause();
      else if (mode === 'revive') drawRevive();
      else if (mode === 'results') drawResults();
  }
  if (mode !== 'boot') drawAdOverlay();
}
window.__btn = (id) => { const r = UI.rects.find((q) => q.id === id); if (!r) return null; return { x: (r.x + r.w / 2) * uiK, y: (r.y + r.h / 2) * uiK }; };
window.__ui = UI;

(async function boot() {
  resize();
  buildSprites(); buildFloors(); buildProps();
  requestAnimationFrame(frame);
  await Platform.init();
  save = loadSave(); Sfx.setMuted(save.muted);
  Platform.loadingDone();
  if (PROMO) {
    promoShape = QS.get('shape') || 'land';
    save.stage = +(QS.get('stage') || 0);
    save.robot = QS.get('robot') || 'dusty';
    if (promoShape === 'icon') { mode = 'promo'; return; }
    startRun(save.stage);
    dbg.god = true; dbg.autopick = true; dbg.bot = true; dbg.dmg = 3;
    const sim = +(QS.get('sim') || 150);
    R.t = Math.max(0, sim - 40);
    for (let i = 0; i < 40 * 60; i++) { if (mode === 'levelup') pickChoice(autoIdx()); update(1 / 60); }
    for (const k of ['suction','bubble','brush','shock']) R.weapons[k] = 3; R.passives.magnet = 2; calcStats(); R.hp = R.st.maxHp;
    dbg.bot = false; dbg.dmg = 1; calcStats();
    R.x = 0; R.y = 60; R.vx = R.vy = 0; cam.x = 0; cam.y = 60; R.face = -0.5;
    const nEn = promoShape === 'land' ? 110 : 55; for (let i = 0; i < nEn; i++) { const a = rand() * TAU, d = rr_(70, 330); spawnEnemy(['bunny', 'bunny', 'crumb', 'sock', 'bunny', 'tumbler'][i % 6], R.x + Math.cos(a) * d, R.y + Math.sin(a) * d * 0.8); }
    for (let i = 0; i < 70; i++) { if (mode === 'levelup') pickChoice(autoIdx()); update(1 / 60); }
    zoom *= promoShape === 'land' ? 0.9 : 0.8; flashW = 0; shake = 0; dnums.length = 0;
    mode = 'promo'; dbg.god = true; banner = null;
    return;
  }
  mode = 'menu';
})();
