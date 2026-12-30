'use strict';
// ===== Dust Bunny Rumble - core: state, simulation, world rendering =====
const AW = 1000, AH = 700;
const cv = document.getElementById('c');
const g = cv.getContext('2d');
let W = 1, H = 1, DPR = 1, zoom = 1, uiK = 1, LW = 1, LH = 1;
const QS = new URLSearchParams(location.search);
const AUTOTEST = QS.has('autotest');
const PROMO = QS.get('promo');
const TOUCH = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
let mode = 'boot';
let R = null;
let save = null;
let gTime = 0;
let timeScale = 1;
const dbg = { god: false, dmg: 1, autopick: false, speed: 1, bot: AUTOTEST };

const DEF_SAVE = () => ({ v: 1, coins: 0, shop: { hp: 0, pow: 0, spd: 0, mag: 0, xp: 0, coin: 0, arm: 0 }, owned: ['dusty'], robot: 'dusty', stage: 0, unlocked: 1, best: [0, 0, 0, 0, 0], cleared: [0, 0, 0, 0, 0], muted: false, runs: 0, kills: 0 });
function loadSave() {
  const d = DEF_SAVE();
  try { const s = Platform.load('dbr_save'); if (s) { const o = JSON.parse(s); return Object.assign(d, o, { shop: Object.assign(d.shop, o.shop || {}) }); } } catch (e) {}
  return d;
}
function persist() { Platform.save('dbr_save', JSON.stringify(save)); }

// ---------- items ----------
const WEAPONS = ['suction', 'brush', 'bubble', 'shock', 'mop', 'fresh'];
const PASSIVES = ['magnet', 'speed', 'battery', 'power', 'haste', 'armor'];
const ITEMS = {
  suction: { name: 'Turbo Suction', evo: 'Mega Nozzle', desc: ['Sucks in and hurts nearby dust.', 'Longer, wider cone.', 'More damage and pull.', 'Stronger pull, wider cone.', 'EVOLVE! Swallows weakened foes whole.'] },
  brush: { name: 'Spinning Brush', evo: 'Brush Storm', desc: ['A brush orbits and sweeps foes.', '+1 brush.', 'Faster spin, more damage.', '+1 brush, bigger reach.', 'EVOLVE! Two rings of brushes.'] },
  bubble: { name: 'Bubble Cannon', evo: 'Bubble Burst', desc: ['Shoots a bubble that pops on impact.', '+1 bubble.', 'Bigger pops, more damage.', '+1 bubble.', 'EVOLVE! Bubbles split into minis.'] },
  shock: { name: 'Static Shock', evo: 'Tesla Coil', desc: ['Zaps a foe and chains to others.', 'Longer chains.', 'More damage.', 'Even longer chains.', 'EVOLVE! Twin bolts that stun.'] },
  mop: { name: 'Mop Trail', evo: 'Soap Flood', desc: ['Soapy puddles hurt and slow.', 'Bigger puddles.', 'Puddles last longer.', 'More damage.', 'EVOLVE! Huge super-soapy puddles.'] },
  fresh: { name: 'Air Freshener', evo: 'Spring Bloom', desc: ['Fresh pulses hurt and push foes.', 'Larger aura.', 'Pulses faster.', 'More damage.', 'EVOLVE! Huge aura that heals you.'] },
  magnet: { name: 'Magnet Range', desc: ['+25% pickup range.'] },
  speed: { name: 'Turbo Wheels', desc: ['+8% move speed.'] },
  battery: { name: 'Max Battery', desc: ['+20% max battery and a refill.'] },
  power: { name: 'Power Cell', desc: ['+12% damage.'] },
  haste: { name: 'Quick Charge', desc: ['+10% attack speed.'] },
  armor: { name: 'Rubber Bumper', desc: ['Take 1 less damage per hit.'] },
};
const SHOP = [
  { id: 'hp', name: 'Big Battery', desc: '+10% max battery', icon: 'battery', costs: [60, 120, 200, 320, 500] },
  { id: 'pow', name: 'Power Motor', desc: '+8% damage', icon: 'power', costs: [70, 140, 230, 360, 560] },
  { id: 'spd', name: 'Turbo Axles', desc: '+4% move speed', icon: 'speed', costs: [50, 100, 170, 270, 420] },
  { id: 'mag', name: 'Magnet Coil', desc: '+12% pickup range', icon: 'magnet', costs: [50, 100, 170, 270, 420] },
  { id: 'xp', name: 'Smart Sensor', desc: '+8% dust XP', icon: 'xp', costs: [80, 160, 260, 400, 620] },
  { id: 'coin', name: 'Coin Sniffer', desc: '+10% coins', icon: 'coins', costs: [90, 180, 290, 450, 700] },
  { id: 'arm', name: 'Soft Bumper', desc: '-1 damage taken', icon: 'arm', costs: [120, 240, 400, 640, 960] },
];
const skinOf = (id) => SKINS.find((s) => s.id === id) || SKINS[0];

// ---------- enemies ----------
const ET = {
  bunny: { r: 16, hp: 14, spd: 54, dmg: 6, xp: 1, coin: 0.06 },
  crumb: { r: 11, hp: 7, spd: 82, dmg: 4, xp: 1, coin: 0.07 },
  sock: { r: 18, hp: 46, spd: 44, dmg: 10, xp: 4, coin: 0.1 },
  lint: { r: 7, hp: 4, spd: 98, dmg: 3, xp: 1, coin: 0.01 },
  tumbler: { r: 14, hp: 24, spd: 62, dmg: 8, xp: 3, coin: 0.09 },
};
const enemies = [], enFree = [];
const pickups = [], pkFree = [];
const parts = [], ptFree = [];
const dnums = [], dnFree = [];
const ebul = [], ebFree = [];
const shots = [], shFree = [];
const puddles = [], pdFree = [];
const zaps = [];
const MAXP = 1300, MAXPK = 700, MAXEN = 520;

function popFrom(free) { return free.pop() || {}; }

// ---------- spatial grid ----------
const CS = 56, GX0 = -AW - 160, GY0 = -AH - 160;
const GW = Math.ceil((2 * AW + 320) / CS) + 1, GHt = Math.ceil((2 * AH + 320) / CS) + 1;
const gridHead = new Int32Array(GW * GHt), gridNext = new Int32Array(MAXEN + 80);
function cellX(x) { const c = ((x - GX0) / CS) | 0; return c < 0 ? 0 : c >= GW ? GW - 1 : c; }
function cellY(y) { const c = ((y - GY0) / CS) | 0; return c < 0 ? 0 : c >= GHt ? GHt - 1 : c; }
function buildGrid() {
  gridHead.fill(-1);
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (e.dead) continue;
    const c = cellY(e.y) * GW + cellX(e.x); gridNext[i] = gridHead[c]; gridHead[c] = i;
  }
}
function query(x, y, r, out) {
  let n = 0;
  const x0 = cellX(x - r - 24), x1 = cellX(x + r + 24), y0 = cellY(y - r - 24), y1 = cellY(y + r + 24);
  for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
    for (let i = gridHead[cy * GW + cx]; i >= 0; i = gridNext[i]) {
      const e = enemies[i]; if (e.dead) continue;
      const dx = e.x - x, dy = e.y - y, rr2 = r + e.r;
      if (dx * dx + dy * dy <= rr2 * rr2) out[n++] = e;
    }
  }
  return n;
}
const qA = [], qB = [], qC = [];

// ---------- helpers ----------
const rand = Math.random;
const rr_ = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
function angDiff(a, b) { let d = b - a; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; }
let shake = 0, flashW = 0, flashR = 0, freeze = 0, banner = null;
const cam = { x: 0, y: 0 };
function doShake(v) { shake = Math.max(shake, v); }
function setBanner(t, sub, col, dur) { banner = { t, sub: sub || '', col: col || '#ffd24a', life: dur || 2.2, max: dur || 2.2 }; }

function part(x, y, vx, vy, life, size, col, type, o) {
  if (parts.length >= MAXP) return null;
  const p = popFrom(ptFree);
  p.x = x; p.y = y; p.vx = vx; p.vy = vy; p.life = life; p.max = life; p.size = size; p.col = col; p.type = type || 0;
  p.grow = 0; p.drag = 0; p.grav = 0; p.hom = 0; p.lw = 3; p.rot = rand() * TAU; p.vr = 0;
  if (o) for (const k in o) p[k] = o[k];
  parts.push(p); return p;
}
function burst(x, y, n, col, sp, size, life, o) {
  for (let i = 0; i < n; i++) {
    const a = rand() * TAU, s = sp * (0.35 + rand() * 0.65);
    part(x, y, Math.cos(a) * s, Math.sin(a) * s, life * (0.6 + rand() * 0.5), size * (0.6 + rand() * 0.8), col, 0, Object.assign({ drag: 3 }, o));
  }
}
function ring(x, y, r1, r2, life, col, lw) { part(x, y, 0, 0, life, r1, col, 2, { grow: r2 - r1, lw: lw || 4 }); }
function confetti(x, y, n, sp) {
  const cols = ['#ff6b8a', '#ffd24a', '#6bd6ff', '#8fe28a', '#c59bff', '#ff9f43'];
  for (let i = 0; i < n; i++) { const a = rand() * TAU, s = sp * (0.3 + rand()); part(x, y, Math.cos(a) * s, Math.sin(a) * s - 40, 1.1 + rand() * 0.7, 3 + rand() * 3, cols[i % cols.length], 1, { drag: 1.5, grav: 140, vr: rr_(-8, 8) }); }
}
function dnum(x, y, v, crit, col) {
  if (dnums.length >= 55) return;
  const d = popFrom(dnFree);
  d.x = x + rr_(-6, 6); d.y = y; d.vy = crit ? -70 : -45; d.life = crit ? 0.8 : 0.6; d.max = d.life;
  d.s = v >= 1000 ? Math.round(v / 100) / 10 + 'k' : String(Math.max(1, Math.round(v))); d.crit = crit; d.col = col || '#fff';
  dnums.push(d);
}

// ---------- run setup ----------
function need(l) { return Math.floor(6 + 4 * l + l * l * 0.35); }
function lv(id) { return (R.weapons[id] || R.passives[id] || 0); }
function calcStats() {
  const sk = skinOf(save.robot), sh = save.shop, st = R.st;
  st.maxHp = Math.round(100 * (1 + 0.1 * sh.hp) * (1 + 0.2 * lv('battery')) * sk.hp);
  st.spd = 138 * (1 + 0.04 * sh.spd) * (1 + 0.08 * lv('speed')) * sk.spd;
  st.mag = 78 * (1 + 0.12 * sh.mag) * (1 + 0.25 * lv('magnet'));
  st.pow = (1 + 0.08 * sh.pow) * (1 + 0.12 * lv('power')) * dbg.dmg;
  st.haste = (1 + 0.1 * lv('haste')) * sk.haste;
  st.arm = sh.arm + lv('armor');
  st.xpMul = (1 + 0.08 * sh.xp) * sk.xp;
  st.coinMul = (1 + 0.1 * sh.coin) * sk.coin;
}
function clearWorld() {
  for (const a of [[enemies, enFree], [pickups, pkFree], [parts, ptFree], [dnums, dnFree], [ebul, ebFree], [shots, shFree], [puddles, pdFree]]) {
    while (a[0].length) a[1].push(a[0].pop());
  }
  zaps.length = 0;
}
function startRun(stage) {
  clearWorld();
  const sk = skinOf(save.robot);
  R = {
    stage, t: 0, kills: 0, coins: 0, level: 1, xp: 0, xpNext: need(1), pending: 0,
    x: 0, y: 0, vx: 0, vy: 0, face: 0, hp: 100, inv: 0, hurtT: 0, blink: 0,
    weapons: {}, passives: {}, st: {}, revived: false, doubled: false, banked: 0, won: false,
    spawnAcc: 0, bossOn: false, bossDead: false, boss: null, elites: 0, swarmIdx: 0, lintT: 14,
    sT: 0, sAim: 0, sOn: false, bAng: 0, bCD: 0, zCD: 1, mCD: 0, fCD: 1, bPos: [], brushCD: 0,
    nn: null, nd: 1e9, hintT: 0, sq: 0, stepT: 0, moveMag: 0, clearT: 0, dyingT: 0, bossHpShown: 1, bossMax: 1, magnetT: 0,
    lastKillSfx: 0, lastDn: 0,
  };
  R.weapons[sk.weapon] = 1;
  calcStats(); R.hp = R.st.maxHp;
  cam.x = 0; cam.y = 0; shake = 0; flashW = 0; flashR = 0; freeze = 0; timeScale = 1;
  mode = 'play';
  setBanner('ROOM ' + (stage + 1), STAGES[stage].name, '#fff4e0', 2.4);
  for (let i = 0; i < 14; i++) { const a = rand() * TAU, d = rr_(190, 330); spawnEnemy(i % 4 === 3 ? 'crumb' : 'bunny', clamp(Math.cos(a) * d, -AW + 30, AW - 30), clamp(Math.sin(a) * d, -AH + 30, AH - 30)); }
  Platform.gameplayStart();
}

// ---------- enemy spawning ----------
function spawnEnemy(type, x, y, o) {
  if (enemies.length >= MAXEN) return null;
  const d = ET[type], e = popFrom(enFree), S = STAGES[R.stage];
  const tm = 1 + R.t / 60 * 0.14;
  e.type = type; e.spr = type; e.x = x; e.y = y; e.kx = 0; e.ky = 0; e.dead = false; e.t = rand() * 10; e.ph = rand() * 6;
  e.r = d.r; e.sc = 1; e.boss = -1; e.elite = false; e.flash = 0; e.slow = 0; e.slowF = 1; e.stun = 0; e.bcd = 0; e.warn = false;
  e.mhp = d.hp * S.hpMul * tm; e.hp = e.mhp; e.spd = d.spd * (1 + R.stage * 0.04) * rr_(0.92, 1.1);
  e.dmg = d.dmg * S.dmgMul; e.xp = d.xp; e.coin = d.coin; e.s = 0; e.st = rr_(1.5, 3.5); e.c1 = 0; e.c2 = 0; e.c3 = 0; e.dx = 0; e.dy = 0;
  if (o && o.elite) { e.elite = true; e.sc = 1.7; e.r = d.r * 1.7; e.mhp *= 9; e.hp = e.mhp; e.dmg *= 1.3; e.xp = 12 + d.xp * 4; e.spd *= 0.9; e.coin = 0; }
  enemies.push(e); return e;
}
function spawnBoss(idx) {
  const S = STAGES[R.stage];
  const e = popFrom(enFree);
  const defs = [{ r: 56, spd: 50, dmg: 18 }, { r: 50, spd: 40, dmg: 18 }, { r: 54, spd: 38, dmg: 20 }, { r: 48, spd: 66, dmg: 20 }, { r: 52, spd: 58, dmg: 22 }];
  const d = defs[idx];
  const ang = rand() * TAU;
  e.type = 'boss'; e.spr = 'boss' + idx; e.boss = idx; e.x = clamp(R.x + Math.cos(ang) * 420, -AW + 80, AW - 80); e.y = clamp(R.y + Math.sin(ang) * 420, -AH + 80, AH - 80);
  e.kx = 0; e.ky = 0; e.dead = false; e.t = 0; e.ph = 0; e.r = d.r; e.sc = 1; e.elite = false; e.flash = 0; e.slow = 0; e.slowF = 1; e.stun = 0; e.bcd = 0; e.warn = false;
  e.mhp = S.bossHp; e.hp = e.mhp; e.spd = d.spd; e.dmg = d.dmg * S.dmgMul * 0.8; e.xp = 120; e.coin = 0;
  e.s = 0; e.st = 3; e.c1 = 2; e.c2 = 6; e.c3 = 9; e.dx = 0; e.dy = 0; e.a = 0;
  enemies.push(e);
  R.boss = e; R.bossOn = true; R.bossMax = e.mhp;
  setBanner('BOSS: ' + S.bossName.toUpperCase(), 'Defeat it to clean this room!', '#ff8a7a', 3);
  Sfx.play('boss'); doShake(10); flashW = 0.3;
}
function viewR() { return Math.hypot(W / zoom, H / zoom) / 2 + 40; }
function spawnPos(rad) {
  for (let k = 0; k < 8; k++) {
    const a = rand() * TAU, x = R.x + Math.cos(a) * rad, y = R.y + Math.sin(a) * rad;
    if (x > -AW + 20 && x < AW - 20 && y > -AH + 20 && y < AH - 20) return [x, y];
  }
  // fall back: far side of the room
  return [clamp(-R.x * 0.9, -AW + 30, AW - 30), clamp(-R.y * 0.9, -AH + 30, AH - 30)];
}
function pickType() {
  const t = R.t, s = R.stage;
  const w = { bunny: 10, crumb: 4 + s * 2, sock: 0, lint: 0, tumbler: 0 };
  if (t > 55) w.sock = Math.min(5, (t - 55) / 25) + (s === 2 ? 3 : 0);
  if (t > 85) w.tumbler = Math.min(4, (t - 85) / 30) + (s === 3 ? 2 : 0);
  if (s >= 4) w.lint = 3;
  if (s === 1) w.crumb += 4;
  let tot = 0; for (const k in w) tot += w[k];
  let r = rand() * tot;
  for (const k in w) { r -= w[k]; if (r <= 0) return k; }
  return 'bunny';
}
function runSpawner(dt) {
  const r = R, t = r.t, S = STAGES[r.stage];
  const target = Math.min(MAXEN - 90, (22 + t * 0.95) * (1 + r.stage * 0.06));
  const rate = 2.4 + t / 14;
  if (r.bossOn) { // keep a lighter stream during boss
    if (enemies.length < 70) r.spawnAcc += dt * 6;
  } else r.spawnAcc += dt * rate;
  const rad = viewR();
  let guard = 0;
  while (r.spawnAcc >= 1 && guard++ < 12) {
    r.spawnAcc -= 1;
    if (enemies.length >= target && !r.bossOn) { r.spawnAcc = Math.min(r.spawnAcc, 1); break; }
    const p = spawnPos(rad + rr_(0, 40)); spawnEnemy(pickType(), p[0], p[1]);
  }
  // lint packs
  r.lintT -= dt;
  if (r.lintT <= 0 && !r.bossOn && t > 30) {
    r.lintT = Math.max(10, 24 - r.stage * 2);
    const p = spawnPos(rad + 20), n = 8 + Math.floor(t / 30) + r.stage * 2;
    for (let i = 0; i < n; i++) spawnEnemy('lint', p[0] + rr_(-40, 40), p[1] + rr_(-40, 40));
  }
  // swarm rings
  const swT = [60, 130, 200, 255];
  if (r.swarmIdx < swT.length && t >= swT[r.swarmIdx] && !r.bossOn) {
    r.swarmIdx++;
    setBanner('SWARM!', 'They are surrounding you', '#ffb36b', 2); Sfx.play('warn');
    const n = 26 + r.swarmIdx * 6, tp = r.stage >= 2 ? 'crumb' : 'bunny';
    for (let i = 0; i < n; i++) { const a = i / n * TAU; spawnEnemy(i % 3 ? tp : 'crumb', clamp(r.x + Math.cos(a) * (rad + 10), -AW + 20, AW - 20), clamp(r.y + Math.sin(a) * (rad + 10), -AH + 20, AH - 20)); }
  }
  // elites
  const elT = [95, 175, 235];
  if (r.elites < elT.length && t >= elT[r.elites] && !r.bossOn) {
    r.elites++;
    const p = spawnPos(rad); const tp = ['sock', 'bunny', 'tumbler'][r.elites - 1];
    const e = spawnEnemy(tp, p[0], p[1], { elite: true });
    if (e) setBanner('BIG ONE!', 'Crowned dust incoming', '#ffd24a', 1.8);
  }
  if (!r.bossOn && t >= 300) spawnBoss(S.boss);
}

// ---------- damage / kill ----------
function hurtEnemy(e, d, kx, ky, srcCol) {
  if (e.dead) return;
  let crit = false;
  if (rand() < 0.1) { d *= 2; crit = true; }
  e.hp -= d; e.flash = 0.09;
  const kb = e.boss >= 0 ? 0.08 : (e.elite ? 0.3 : 1);
  e.kx += kx * kb; e.ky += ky * kb;
  if (R.t - R.lastDn > 0.02 || crit) { dnum(e.x, e.y - e.r * e.sc * 0.7, d, crit, crit ? '#ffe14a' : (srcCol || '#fff')); R.lastDn = R.t; }
  if (e.hp <= 0) killEnemy(e, false);
  else Sfx.play('hit', 0.9 + rand() * 0.3);
}
const DEATH_COL = { bunny: '#e7dff0', crumb: '#e0993f', sock: '#ff8f8f', lint: '#b9b2d6', tumbler: '#f0b9a8', boss: '#ffe0ff' };
function dropPickup(kind, x, y, v, vx, vy) {
  if (pickups.length >= MAXPK) {
    if (kind === 'mote') { addXp(v); return; }
    if (kind === 'coin') { R.coins += v; return; }
    return;
  }
  const p = popFrom(pkFree);
  p.kind = kind; p.x = x; p.y = y; p.v = v; p.vx = vx || 0; p.vy = vy || 0; p.t = rand() * 6; p.att = false; p.life = kind === 'mote' || kind === 'coin' ? 1e9 : 25; p.sp = 0;
  pickups.push(p);
}
function killEnemy(e, swallowed) {
  if (e.dead) return;
  e.dead = true; R.kills++;
  const col = DEATH_COL[e.type] || '#fff';
  if (e.boss >= 0) { bossDefeated(e); return; }
  const n = e.elite ? 24 : 7;
  burst(e.x, e.y, n, col, e.elite ? 220 : 130, e.elite ? 5 : 3.2, 0.5);
  if (!swallowed) part(e.x, e.y, 0, 0, 0.25, e.r * 0.8, '#fff', 2, { grow: e.r * 1.2, lw: 2 });
  if (R.t - R.lastKillSfx > 0.03) { Sfx.play('pop', 0.8 + rand() * 0.6); R.lastKillSfx = R.t; }
  const xpv = e.xp * R.st.xpMul;
  const big = xpv >= 8;
  if (big) { const cnt = e.elite ? 5 : 2; for (let i = 0; i < cnt; i++) dropPickup('mote', e.x + rr_(-14, 14), e.y + rr_(-14, 14), xpv / cnt, rr_(-60, 60), rr_(-60, 60)); }
  else dropPickup('mote', e.x, e.y, xpv, rr_(-30, 30), rr_(-30, 30));
  if (rand() < e.coin) dropPickup('coin', e.x + rr_(-8, 8), e.y + rr_(-8, 8), 1, rr_(-50, 50), rr_(-50, 50));
  if (e.elite) {
    const nc = 4 + R.stage * 2; for (let i = 0; i < nc; i++) dropPickup('coin', e.x, e.y, 1, rr_(-110, 110), rr_(-110, 110));
    dropPickup('bat', e.x, e.y, 35, 0, 0); if (rand() < 0.5) dropPickup('mag', e.x + 20, e.y, 0, 0, 0);
    confetti(e.x, e.y, 18, 200); doShake(5);
  } else if (rand() < 0.006) dropPickup('bat', e.x, e.y, 25, 0, 0);
  else if (rand() < 0.003) dropPickup('mag', e.x, e.y, 0, 0, 0);
}
function bossDefeated(e) {
  R.bossDead = true; R.boss = null;
  for (let k = 0; k < 6; k++) burst(e.x + rr_(-30, 30), e.y + rr_(-30, 30), 18, ['#fff', '#ffd24a', '#ff8fb0', '#8fe0ff'][k % 4], 300, 6, 0.9);
  ring(e.x, e.y, 20, 360, 0.7, '#fff', 8); ring(e.x, e.y, 10, 260, 0.9, '#ffd24a', 5);
  confetti(e.x, e.y, 70, 360);
  const nc = 24 + R.stage * 6; for (let i = 0; i < nc; i++) dropPickup('coin', e.x, e.y, 2, rr_(-200, 200), rr_(-200, 200));
  for (let i = 0; i < 12; i++) dropPickup('mote', e.x, e.y, 12, rr_(-160, 160), rr_(-160, 160));
  doShake(16); flashW = 0.5; freeze = 0.18; Sfx.play('win'); Platform.happyTime();
  // all other enemies poof
  for (const o of enemies) if (!o.dead && o !== e) { o.dead = true; R.kills++; burst(o.x, o.y, 4, DEATH_COL[o.type] || '#fff', 100, 3, 0.45); dropPickup('mote', o.x, o.y, o.xp * R.st.xpMul, rr_(-30, 30), rr_(-30, 30)); }
  ebul.length = 0;
  R.won = true; R.clearT = 3.2;
  setBanner('ROOM CLEANED!', STAGES[R.stage].name, '#fff4a8', 3);
  timeScale = 0.5;
  mode = 'clear';
}
function addXp(v) {
  R.xp += v;
  while (R.xp >= R.xpNext) { R.xp -= R.xpNext; R.level++; R.xpNext = need(R.level); R.pending++; }
}
function fireBullet(x, y, ang, sp, dmg, kind) {
  if (ebul.length > 260) return;
  const b = popFrom(ebFree);
  b.x = x; b.y = y; b.vx = Math.cos(ang) * sp; b.vy = Math.sin(ang) * sp; b.dmg = dmg; b.kind = kind; b.life = 6; b.r = 8; b.t = 0;
  ebul.push(b);
}

// ---------- boss AI ----------
function bossAI(e, dt, dx, dy, d) {
  const b = e.boss, S = STAGES[R.stage];
  e.c1 -= dt; e.c2 -= dt; e.c3 -= dt;
  const bd = e.dmg * 0.55;
  const dir = Math.atan2(dy, dx);
  const frac = e.hp / e.mhp;
  if (e.s === 1) { // wind-up
    e.st -= dt; e.warn = true;
    if (e.st <= 0) { e.s = 2; e.st = e.dashT || 0.55; e.dx = dx / d; e.dy = dy / d; e.warn = false; Sfx.play('whoosh'); }
    return 0;
  }
  if (e.s === 2) { // dash
    e.st -= dt; e.x += e.dx * 520 * dt; e.y += e.dy * 520 * dt;
    if (rand() < 0.6) part(e.x, e.y, rr_(-30, 30), rr_(-30, 30), 0.4, e.r * 0.5, 'rgba(255,255,255,0.6)', 0, { grow: 10 });
    if (e.st <= 0) {
      e.s = 0; e.c1 = 2.2; doShake(7); ring(e.x, e.y, 10, 120, 0.4, '#fff', 4);
      if (b === 0 || b === 4) for (let i = 0; i < 10; i++) fireBullet(e.x, e.y, i / 10 * TAU + e.a, 150, bd, b);
    }
    return 0;
  }
  e.a += dt * 0.7;
  let sp = e.spd * (frac < 0.4 ? 1.25 : 1);
  switch (b) {
    case 0:
      if (e.c1 <= 0) { e.s = 1; e.st = 0.7; e.c1 = 4; }
      break;
    case 1:
      if (e.c1 <= 0) { e.c1 = frac < 0.5 ? 1.8 : 2.6; const n = 12; for (let i = 0; i < n; i++) fireBullet(e.x, e.y, i / n * TAU + e.a * 3, 150, bd, 1); Sfx.play('shoot'); }
      if (e.c3 <= 0) { e.c3 = 9; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU; spawnEnemy('crumb', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70); } }
      break;
    case 2:
      if (e.c1 <= 0) { e.c1 = frac < 0.5 ? 1.4 : 2.0; for (let k = -2; k <= 2; k++) fireBullet(e.x, e.y, dir + k * 0.26, 190, bd, 2); Sfx.play('shoot'); }
      if (e.c3 <= 0) { e.c3 = 8; for (let i = 0; i < 4; i++) { const a = i / 4 * TAU; spawnEnemy('sock', e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70); } }
      break;
    case 3:
      if (e.c1 <= 0) { e.c1 = 1.5; const n = 8; for (let i = 0; i < n; i++) fireBullet(e.x, e.y, i / n * TAU + e.a * 2, 140, bd, 3); Sfx.play('shoot'); }
      if (e.c2 <= 0) { e.c2 = 6.5; e.s = 1; e.st = 0.6; }
      if (e.c3 <= 0) { e.c3 = 10; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; spawnEnemy('lint', e.x + Math.cos(a) * 60, e.y + Math.sin(a) * 60); } }
      break;
    case 4:
      if (e.c1 <= 0) { e.c1 = 2.0; for (let k = -2; k <= 2; k++) fireBullet(e.x, e.y, dir + k * 0.3, 200, bd, 4); Sfx.play('shoot'); }
      if (e.c2 <= 0) { e.c2 = 6; const n = 16; for (let i = 0; i < n; i++) fireBullet(e.x, e.y, i / n * TAU + e.a, 130, bd, 4); }
      if (e.c3 <= 0) { e.c3 = 8; e.s = 1; e.st = 0.6; }
      break;
  }
  return sp;
}

// ---------- weapons ----------
function nearestEnemies(k, maxD, out) {
  out.length = 0;
  const px = R.x, py = R.y;
  for (let j = 0; j < k; j++) {
    let best = null, bd = maxD * maxD;
    for (let i = 0; i < enemies.length; i++) {
      const e = enemies[i]; if (e.dead) continue;
      let used = false; for (let m = 0; m < out.length; m++) if (out[m] === e) { used = true; break; }
      if (used) continue;
      const dx = e.x - px, dy = e.y - py, d2 = dx * dx + dy * dy;
      if (d2 < bd) { bd = d2; best = e; }
    }
    if (!best) break; out.push(best);
  }
  return out;
}
const tmpT = [];
function updateWeapons(dt) {
  const r = R, st = r.st, w = r.weapons;
  const px = r.x, py = r.y;
  // nearest enemy
  let nn = null, nd = 1e18;
  for (let i = 0; i < enemies.length; i++) { const e = enemies[i]; if (e.dead) continue; const dx = e.x - px, dy = e.y - py, d2 = dx * dx + dy * dy; if (d2 < nd) { nd = d2; nn = e; } }
  r.nn = nn; r.nd = Math.sqrt(nd);

  // --- suction ---
  if (w.suction) {
    const L = (125 + w.suction * 20) * (w.suction >= 5 ? 1.2 : 1), half = 0.42 + 0.05 * w.suction + (w.suction >= 5 ? 0.12 : 0);
    r.sL = L; r.sHalf = half;
    r.sOn = !!nn && r.nd < L * 1.5;
    if (r.sOn) {
      const ta = Math.atan2(nn.y - py, nn.x - px);
      r.sAim += angDiff(r.sAim, ta) * Math.min(1, dt * 10);
    }
    r.sAct = lerp(r.sAct || 0, r.sOn ? 1 : 0, Math.min(1, dt * 8));
    if (r.sOn) {
      const n = query(px, py, L, qA), ca = Math.cos(r.sAim), sa = Math.sin(r.sAim), cosH = Math.cos(half);
      const pull = 70 + 14 * w.suction;
      r.sT -= dt; const tick = r.sT <= 0; if (tick) r.sT = 0.22 / st.haste;
      const dmg = (4.5 + 2.3 * w.suction) * st.pow;
      let any = false;
      for (let i = 0; i < n; i++) {
        const e = qA[i]; const dx = e.x - px, dy = e.y - py, d = Math.hypot(dx, dy) || 1;
        if ((dx * ca + dy * sa) / d < cosH) continue;
        any = true;
        const pf = e.boss >= 0 ? 0.12 : e.elite ? 0.4 : 1;
        e.x -= dx / d * pull * pf * dt; e.y -= dy / d * pull * pf * dt;
        if (e.boss < 0 && d < 30 + e.r * 0.5 && e.hp <= dmg * (w.suction >= 5 ? 6 : 2.2)) {
          part(e.x, e.y, 0, 0, 0.2, e.r, '#fff', 4, { tx: 1 });
          killEnemy(e, true); Sfx.play('suck'); doShake(1.2); r.sq = 0.12; continue;
        }
        if (tick) hurtEnemy(e, dmg, -dx / d * 14, -dy / d * 14, '#bff3ff');
      }
      if (any && tick) Sfx.play('suck');
      // inflow particles
      for (let k = 0; k < 2; k++) {
        const a = r.sAim + rr_(-half, half), dd = rr_(0.35, 1) * L;
        part(px + Math.cos(a) * dd, py + Math.sin(a) * dd, 0, 0, 0.5, rr_(1.6, 3), Math.random() < 0.5 ? '#ffffff' : '#bff3ff', 4, { tx: 1, hom: 520 });
      }
    }
  }
  // --- brushes ---
  if (w.brush) {
    const lvl = w.brush, evo = lvl >= 5;
    const spd = 3.0 + 0.3 * lvl, dmg = (8 + 3.2 * lvl) * st.pow;
    r.bAng += dt * spd;
    r.bPos.length = 0;
    const rings = evo ? [[4, 68, 1], [4, 118, -1.3]] : [[[2, 2, 3, 3][lvl - 1], 60 + lvl * 5, 1]];
    for (const rg of rings) {
      for (let i = 0; i < rg[0]; i++) {
        const a = r.bAng * rg[2] + i / rg[0] * TAU, bx = px + Math.cos(a) * rg[1], by = py + Math.sin(a) * rg[1];
        r.bPos.push(bx, by);
        const br = 17 + lvl;
        const n = query(bx, by, br, qB);
        for (let j = 0; j < n; j++) {
          const e = qB[j];
          if (e.bcd > r.t) continue;
          e.bcd = r.t + 0.32;
          const dx = e.x - bx, dy = e.y - by, d = Math.hypot(dx, dy) || 1;
          hurtEnemy(e, dmg, dx / d * 180, dy / d * 180, '#ffc3de'); Sfx.play('brush');
          part(e.x, e.y, dx / d * 90, dy / d * 90, 0.3, 2.4, '#ffc3de', 0, { drag: 3 });
        }
      }
    }
  }
  // --- bubbles ---
  if (w.bubble) {
    r.bCD -= dt;
    if (r.bCD <= 0 && nn) {
      const lvl = w.bubble, cnt = [1, 2, 2, 3, 4][lvl - 1];
      const tg = nearestEnemies(cnt, 420, tmpT);
      if (tg.length) {
        r.bCD = 1.15 / st.haste;
        for (let i = 0; i < cnt; i++) {
          const t = tg[i % tg.length];
          const a = Math.atan2(t.y - py, t.x - px) + (tg.length < cnt ? (i - (cnt - 1) / 2) * 0.28 : 0);
          const s = popFrom(shFree); s.x = px; s.y = py; s.vx = Math.cos(a) * 250; s.vy = Math.sin(a) * 250; s.life = 1.8; s.lvl = lvl; s.mini = false; s.r = 10; s.t = rand() * 6; s.dmg = (11 + 4 * lvl) * st.pow;
          shots.push(s);
        }
        Sfx.play('shoot');
      }
    }
  }
  // --- static shock ---
  if (w.shock) {
    r.zCD -= dt;
    if (r.zCD <= 0 && nn) {
      const lvl = w.shock, evo = lvl >= 5, bolts = evo ? 2 : 1, chain = 2 + lvl + (evo ? 3 : 0), dmg = (13 + 4.5 * lvl) * st.pow;
      const tg = nearestEnemies(6, 300, tmpT);
      if (tg.length) {
        r.zCD = 1.5 / st.haste;
        for (let b = 0; b < bolts; b++) {
          let cur = tg[Math.floor(rand() * tg.length)];
          const pts = [px, py], hit = [];
          for (let j = 0; j < chain && cur; j++) {
            pts.push(cur.x, cur.y); hit.push(cur);
            hurtEnemy(cur, dmg, 0, 0, '#fff39a'); if (evo) cur.stun = 0.7;
            part(cur.x, cur.y, 0, 0, 0.2, 5, '#fff7b0', 3, { grow: 10 });
            const n = query(cur.x, cur.y, 125, qC); let nx = null, bd = 1e9;
            for (let m = 0; m < n; m++) { const o = qC[m]; if (hit.indexOf(o) >= 0) continue; const d2 = (o.x - cur.x) ** 2 + (o.y - cur.y) ** 2; if (d2 < bd) { bd = d2; nx = o; } }
            cur = nx;
          }
          zaps.push({ pts, t: 0.2, max: 0.2 });
        }
        Sfx.play('zap');
      }
    }
  }
  // --- mop trail ---
  if (w.mop) {
    const lvl = w.mop, evo = lvl >= 5;
    r.mCD -= dt;
    if (r.moveMag > 0.2 && r.mCD <= 0) {
      r.mCD = 0.24;
      if (puddles.length < 120) {
        const p = popFrom(pdFree); p.x = px - Math.cos(r.face) * 4; p.y = py - Math.sin(r.face) * 4;
        p.r = (22 + lvl * 3) * (evo ? 1.45 : 1); p.max = (2.4 + 0.5 * lvl) * (evo ? 1.7 : 1); p.life = p.max; p.tick = rand() * 0.3; p.dmg = (5 + 2.2 * lvl) * st.pow * (evo ? 1.4 : 1); p.slow = evo ? 0.4 : 0.58;
        puddles.push(p);
      }
    }
  }
  for (let i = puddles.length - 1; i >= 0; i--) {
    const p = puddles[i]; p.life -= dt; p.tick -= dt;
    if (p.life <= 0) { pdFree.push(p); puddles[i] = puddles[puddles.length - 1]; puddles.pop(); continue; }
    if (p.tick <= 0) {
      p.tick = 0.33;
      const n = query(p.x, p.y, p.r, qB);
      for (let j = 0; j < n; j++) { const e = qB[j]; e.slow = 0.5; e.slowF = Math.min(e.slowF, p.slow); hurtEnemy(e, p.dmg, 0, 0, '#aef4e6'); }
      if (rand() < 0.5) part(p.x + rr_(-p.r, p.r) * 0.6, p.y + rr_(-p.r, p.r) * 0.6, 0, -20, 0.9, rr_(3, 6), 'rgba(200,255,250,0.9)', 5);
    }
  }
  // --- air freshener ---
  if (w.fresh) {
    const lvl = w.fresh, evo = lvl >= 5;
    const rad = (72 + 10 * lvl) * (evo ? 1.35 : 1);
    r.fRad = rad;
    r.fCD -= dt;
    if (r.fCD <= 0) {
      r.fCD = [1.7, 1.7, 1.45, 1.45, 1.1][lvl - 1] / st.haste;
      const n = query(px, py, rad, qB), dmg = (7 + 3.2 * lvl) * st.pow;
      for (let j = 0; j < n; j++) { const e = qB[j]; const dx = e.x - px, dy = e.y - py, d = Math.hypot(dx, dy) || 1; hurtEnemy(e, dmg, dx / d * 220, dy / d * 220, '#e6c9ff'); }
      ring(px, py, 10, rad, 0.5, 'rgba(230,200,255,0.9)', 6); ring(px, py, 6, rad * 0.8, 0.6, 'rgba(255,200,230,0.8)', 3);
      for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; part(px + Math.cos(a) * 20, py + Math.sin(a) * 20, Math.cos(a) * rad * 1.3, Math.sin(a) * rad * 1.3, 0.55, 3, i % 2 ? '#ffc3e8' : '#d9c3ff', 3, { drag: 3.5 }); }
      if (evo) r.hp = Math.min(st.maxHp, r.hp + 2);
      Sfx.play('bpop');
    }
  }
  // bubble projectiles
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.life -= dt; s.t += dt;
    s.x += s.vx * dt; s.y += s.vy * dt;
    let pop = s.life <= 0;
    if (!pop) { const n = query(s.x, s.y, s.r, qB); if (n > 0) pop = true; }
    if (pop) {
      const aoe = s.mini ? 30 : 40 + 5 * s.lvl;
      const n = query(s.x, s.y, aoe, qB);
      for (let j = 0; j < n; j++) { const e = qB[j]; const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy) || 1; hurtEnemy(e, s.dmg * (s.mini ? 0.5 : 1), dx / d * 140, dy / d * 140, '#bfeaff'); }
      ring(s.x, s.y, 4, aoe, 0.3, 'rgba(200,240,255,0.95)', 3);
      burst(s.x, s.y, 8, '#cdf1ff', 120, 2.6, 0.4);
      Sfx.play('bpop');
      if (!s.mini && s.lvl >= 5) {
        for (let k = 0; k < 4; k++) {
          const a = s.t * 3 + k / 4 * TAU, m = popFrom(shFree); m.x = s.x; m.y = s.y; m.vx = Math.cos(a) * 200; m.vy = Math.sin(a) * 200; m.life = 0.5; m.lvl = s.lvl; m.mini = true; m.r = 7; m.t = 0; m.dmg = s.dmg * 0.7;
          shots.push(m);
        }
      }
      shFree.push(s); shots[i] = shots[shots.length - 1]; shots.pop();
    }
  }
  for (let i = zaps.length - 1; i >= 0; i--) { zaps[i].t -= dt; if (zaps[i].t <= 0) { zaps[i] = zaps[zaps.length - 1]; zaps.pop(); } }
}

// ---------- update ----------
function inputVec() {
  let x = 0, y = 0;
  if (keys.ArrowLeft || keys.KeyA) x -= 1; if (keys.ArrowRight || keys.KeyD) x += 1;
  if (keys.ArrowUp || keys.KeyW) y -= 1; if (keys.ArrowDown || keys.KeyS) y += 1;
  if (x || y) { const l = Math.hypot(x, y); return [x / l, y / l]; }
  if (joy.active) return [joy.vx, joy.vy];
  if (dbg.bot && !keysAny()) return botVec();
  return [0, 0];
}
function keysAny() { for (const k in keys) if (keys[k]) return true; return joy.active; }
const keys = {};
const joy = { active: false, id: -1, sx: 0, sy: 0, cx: 0, cy: 0, vx: 0, vy: 0 };
let botT = 0, botV = [0, 0];
function botVec() {
  botT -= 1 / 60;
  if (botT > 0) return botV;
  botT = 0.08;
  let fx = 0, fy = 0;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (e.dead) continue;
    const dx = R.x - e.x, dy = R.y - e.y, d2 = dx * dx + dy * dy;
    if (d2 < 220 * 220) { const d = Math.sqrt(d2) + 1; const w = (e.boss >= 0 ? 3 : 1) / (d * d) * 6000; fx += dx / d * w; fy += dy / d * w; }
  }
  for (let i = 0; i < ebul.length; i++) { const b = ebul[i]; const dx = R.x - b.x, dy = R.y - b.y, d2 = dx * dx + dy * dy; if (d2 < 150 * 150) { const d = Math.sqrt(d2) + 1; fx += dx / d * 14000 / (d * d); fy += dy / d * 14000 / (d * d); } }
  // pickups
  let best = null, bd = 260 * 260;
  for (let i = 0; i < pickups.length; i++) { const p = pickups[i]; const dx = p.x - R.x, dy = p.y - R.y, d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; best = p; } }
  if (best) { const dx = best.x - R.x, dy = best.y - R.y, d = Math.hypot(dx, dy) + 1; fx += dx / d * 0.5; fy += dy / d * 0.5; }
  // walls
  const m = 150;
  if (R.x < -AW + m) fx += (-AW + m - R.x) / m * 1.5; if (R.x > AW - m) fx -= (R.x - AW + m) / m * 1.5;
  if (R.y < -AH + m) fy += (-AH + m - R.y) / m * 1.5; if (R.y > AH - m) fy -= (R.y - AH + m) / m * 1.5;
  // a bit of orbit around center so it doesn't stall
  fx += -R.y * 0.0006; fy += R.x * 0.0006;
  const l = Math.hypot(fx, fy);
  botV = l > 0.05 ? [fx / l, fy / l] : [0, 0];
  return botV;
}

function hurtPlayer(d, srcx, srcy) {
  const r = R;
  if (r.inv > 0 || dbg.god) return;
  d = Math.max(1, d - r.st.arm);
  r.hp -= d; r.inv = 0.55; r.hurtT = 0.35; flashR = 0.4;
  doShake(7); Sfx.play('hurt'); dnum(r.x, r.y - 24, d, false, '#ff7a7a');
  burst(r.x, r.y, 8, '#ff8a8a', 160, 3, 0.4);
  if (srcx !== undefined) { const dx = r.x - srcx, dy = r.y - srcy, l = Math.hypot(dx, dy) || 1; r.vx += dx / l * 180; r.vy += dy / l * 180; }
  if (r.hp <= 0 && mode === 'play') { r.hp = 0; mode = 'dying'; r.dyingT = 1.0; timeScale = 0.35; Platform.gameplayStop(); Sfx.play('lose'); doShake(12); burst(r.x, r.y, 24, '#fff', 260, 4, 0.8); }
}

function update(dt) {
  const r = R, st = r.st;
  if (freeze > 0) { freeze -= dt; return; }
  const sdt = dt * timeScale;
  gTime += sdt;
  if (mode === 'play') r.t += sdt;
  if (mode === 'dying') { r.dyingT -= dt; if (r.dyingT <= 0) afterDeath(); }
  if (mode === 'clear') { r.clearT -= dt; if (r.clearT <= 0) endRun(true); }
  dt = sdt;
  r.hintT += dt;
  // sweep dead
  for (let i = enemies.length - 1; i >= 0; i--) { if (enemies[i].dead) { enFree.push(enemies[i]); enemies[i] = enemies[enemies.length - 1]; enemies.pop(); } }
  // player move
  let ix = 0, iy = 0;
  if (mode === 'play' || mode === 'clear') { const v = inputVec(); ix = v[0]; iy = v[1]; }
  const tvx = ix * st.spd, tvy = iy * st.spd, k = Math.min(1, dt * 12);
  r.vx += (tvx - r.vx) * k; r.vy += (tvy - r.vy) * k;
  r.x = clamp(r.x + r.vx * dt, -AW + 28, AW - 28); r.y = clamp(r.y + r.vy * dt, -AH + 28, AH - 28);
  const spd = Math.hypot(r.vx, r.vy); r.moveMag = spd / st.spd;
  if (spd > 8) { const fa = Math.atan2(r.vy, r.vx); r.face += angDiff(r.face, fa) * Math.min(1, dt * 10); }
  r.sq += ((r.moveMag > 0.3 ? Math.sin(gTime * 14) * 0.03 : 0) - r.sq) * Math.min(1, dt * 12);
  if (r.inv > 0) r.inv -= dt; if (r.hurtT > 0) r.hurtT -= dt;
  if (r.moveMag > 0.3 && rand() < dt * 18) part(r.x - Math.cos(r.face) * 18, r.y - Math.sin(r.face) * 18 + 8, rr_(-10, 10), rr_(-10, 10), 0.5, rr_(2, 4), 'rgba(255,255,255,0.55)', 0, { grow: 4 });
  buildGrid();
  updateWeapons(dt);

  // enemies
  const px = r.x, py = r.y, odd = (gTime * 60 | 0) & 1;
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i]; if (e.dead) continue;
    e.t += dt; if (e.flash > 0) e.flash -= dt;
    const dx = px - e.x, dy = py - e.y, d = Math.hypot(dx, dy) || 1;
    let sp = e.spd;
    if (e.slow > 0) { e.slow -= dt; sp *= e.slowF; if (e.slow <= 0) e.slowF = 1; }
    if (e.stun > 0) { e.stun -= dt; sp = 0; }
    if (e.boss >= 0) { if (e.stun > 0) sp = 0; else { const bs = bossAI(e, dt, dx, dy, d); sp = e.slow > 0 ? bs * e.slowF : bs; } }
    else if (e.type === 'tumbler' && e.stun <= 0) {
      e.st -= dt;
      if (e.s === 0 && e.st <= 0) { e.s = 1; e.st = 0.45; }
      else if (e.s === 1) { sp = 0; e.warn = true; if (e.st <= 0) { e.s = 2; e.st = 0.7; e.dx = dx / d; e.dy = dy / d; e.warn = false; } }
      else if (e.s === 2) { sp = e.spd * 3.6; if (e.st <= 0) { e.s = 0; e.st = rr_(2.5, 4); } }
    }
    let mx, my;
    if (e.type === 'tumbler' && e.s === 2) { mx = e.dx; my = e.dy; } else { mx = dx / d; my = dy / d; }
    if (e.boss >= 0 && e.s === 2) { mx = 0; my = 0; sp = 0; }
    e.x += (mx * sp + e.kx) * dt; e.y += (my * sp + e.ky) * dt;
    const df = Math.min(1, dt * 7); e.kx -= e.kx * df; e.ky -= e.ky * df;
    if (e.x < -AW + e.r) e.x = -AW + e.r; else if (e.x > AW - e.r) e.x = AW - e.r;
    if (e.y < -AH + e.r) e.y = -AH + e.r; else if (e.y > AH - e.r) e.y = AH - e.r;
    // separation (alternate frames)
    if (e.boss < 0 && ((i + odd) & 1) === 0) {
      const cx = cellX(e.x), cy = cellY(e.y);
      for (let yy = cy - 1; yy <= cy + 1; yy++) { if (yy < 0 || yy >= GHt) continue; for (let xx = cx - 1; xx <= cx + 1; xx++) { if (xx < 0 || xx >= GW) continue;
        for (let j = gridHead[yy * GW + xx]; j >= 0; j = gridNext[j]) {
          if (j === i) continue; const o = enemies[j]; if (o.dead) continue;
          const ox = e.x - o.x, oy = e.y - o.y, md = (e.r + o.r) * 0.78, d2 = ox * ox + oy * oy;
          if (d2 < md * md && d2 > 0.01) { const dd = Math.sqrt(d2), push = (md - dd) * (o.boss >= 0 ? 0.9 : 0.5); e.x += ox / dd * push; e.y += oy / dd * push; }
        } } }
    }
  }
  // contact
  if (mode === 'play') {
    const n = query(px, py, 14, qA);
    for (let i = 0; i < n; i++) { const e = qA[i]; hurtPlayer(e.dmg, e.x, e.y); if (r.inv > 0.5) { e.kx -= (px - e.x) * 2; e.ky -= (py - e.y) * 2; break; } }
  }
  // enemy bullets
  for (let i = ebul.length - 1; i >= 0; i--) {
    const b = ebul[i]; b.life -= dt; b.t += dt; b.x += b.vx * dt; b.y += b.vy * dt;
    let dead = b.life <= 0 || b.x < -AW - 40 || b.x > AW + 40 || b.y < -AH - 40 || b.y > AH + 40;
    if (!dead && mode === 'play') { const dx = b.x - px, dy = b.y - py; if (dx * dx + dy * dy < (b.r + 14) ** 2) { hurtPlayer(b.dmg, b.x, b.y); if (r.inv > 0.5) dead = true; } }
    if (dead) { ebFree.push(b); ebul[i] = ebul[ebul.length - 1]; ebul.pop(); }
  }
  // pickups
  const magR = st.mag;
  for (let i = pickups.length - 1; i >= 0; i--) {
    const p = pickups[i]; p.t += dt;
    const dx = px - p.x, dy = py - p.y, d2 = dx * dx + dy * dy, d = Math.sqrt(d2) || 1;
    p.life -= dt;
    let remove = p.life <= 0;
    if (p.kind === 'mote' || p.kind === 'coin') {
      if (!p.att && (d < magR || r.magnetT > 0)) p.att = true;
      if (p.att) { p.sp = Math.min(900, p.sp + 1500 * dt + 100); p.x += dx / d * p.sp * dt; p.y += dy / d * p.sp * dt; }
      else { p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.min(1, dt * 5); p.vx -= p.vx * f; p.vy -= p.vy * f; }
      if (d < 16) {
        remove = true;
        if (p.kind === 'mote') { addXp(p.v); Sfx.play('mote', 0.9 + Math.min(0.6, r.xp / r.xpNext)); }
        else { r.coins += p.v * st.coinMul; Sfx.play('coin'); part(px, py - 8, 0, -50, 0.5, 3, '#ffe14a', 3, { grow: 4 }); }
      }
    } else {
      p.x += p.vx * dt; p.y += p.vy * dt; const f = Math.min(1, dt * 5); p.vx -= p.vx * f; p.vy -= p.vy * f;
      if (d < 26) {
        remove = true;
        if (p.kind === 'bat') { r.hp = Math.min(st.maxHp, r.hp + p.v); dnum(px, py - 26, p.v, false, '#7dff9a'); burst(px, py, 12, '#7dff9a', 150, 3, 0.6); Sfx.play('revive'); }
        else if (p.kind === 'mag') { r.magnetT = 1.2; ring(px, py, 10, 300, 0.5, '#ff7a7a', 5); Sfx.play('whoosh'); }
      }
    }
    if (remove) { pkFree.push(p); pickups[i] = pickups[pickups.length - 1]; pickups.pop(); }
  }
  if (r.magnetT > 0) r.magnetT -= dt;
  // spawner
  if (mode === 'play') runSpawner(dt);
  // boss hp ui
  if (r.boss) r.bossHpShown += (r.boss.hp / r.boss.mhp - r.bossHpShown) * Math.min(1, dt * 8);
  stepFx(dt);
  if (timeScale < 1 && mode === 'play') timeScale = Math.min(1, timeScale + dt * 1.5);
  // camera
  cam.x += (r.x - cam.x) * Math.min(1, dt * 7); cam.y += (r.y - cam.y) * Math.min(1, dt * 7);
  // level-up
  if (r.pending > 0 && mode === 'play') openLevelUp();
  if (r.hp <= 0 && mode === 'play') hurtPlayer(1e9);
}

function stepFx(dt) {
  const px = R.x, py = R.y;
  // particles
  for (let i = parts.length - 1; i >= 0; i--) {
    const p = parts[i]; p.life -= dt;
    if (p.life <= 0) { ptFree.push(p); parts[i] = parts[parts.length - 1]; parts.pop(); continue; }
    if (p.type === 4) {
      const dx = px - p.x, dy = py - p.y, d = Math.hypot(dx, dy) || 1;
      p.vx += dx / d * p.hom * dt; p.vy += dy / d * p.hom * dt; p.vx *= 1 - Math.min(1, dt * 4); p.vy *= 1 - Math.min(1, dt * 4);
      if (d < 12) p.life = 0;
    } else if (p.drag) { const f = Math.max(0, 1 - p.drag * dt); p.vx *= f; p.vy *= f; }
    p.vy += p.grav * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.rot += p.vr * dt;
  }
  for (let i = dnums.length - 1; i >= 0; i--) { const d = dnums[i]; d.life -= dt; d.y += d.vy * dt; d.vy *= 0.96; if (d.life <= 0) { dnFree.push(d); dnums[i] = dnums[dnums.length - 1]; dnums.pop(); } }
  if (banner) { banner.life -= dt; if (banner.life <= 0) banner = null; }
  shake *= Math.pow(0.002, dt); if (shake < 0.1) shake = 0;
  if (flashW > 0) flashW -= dt * 1.8; if (flashR > 0) flashR -= dt * 1.6;
}

// ---------- level up ----------
let choices = [];
function rollChoices() {
  const r = R, pool = [];
  const wc = Object.keys(r.weapons).length, pc = Object.keys(r.passives).length;
  for (const id of WEAPONS) { const l = r.weapons[id] || 0; if (l >= 5) continue; if (!l && wc >= 6) continue; pool.push({ id, kind: 'w', lvl: l, w: l ? 1.6 : 1 }); }
  for (const id of PASSIVES) { const l = r.passives[id] || 0; if (l >= 5) continue; if (!l && pc >= 6) continue; pool.push({ id, kind: 'p', lvl: l, w: l ? 1.3 : 0.9 }); }
  const out = [];
  while (out.length < 3 && pool.length) {
    let tot = 0; for (const p of pool) tot += p.w;
    let x = rand() * tot, idx = 0;
    for (let i = 0; i < pool.length; i++) { x -= pool[i].w; if (x <= 0) { idx = i; break; } }
    out.push(pool.splice(idx, 1)[0]);
  }
  while (out.length < 3) out.push(out.length % 2 ? { id: 'coins', kind: 'x', lvl: 0 } : { id: 'heal', kind: 'x', lvl: 0 });
  return out;
}
let lvlAnim = 0;
function openLevelUp() {
  R.pending--; choices = rollChoices(); mode = 'levelup'; lvlAnim = 0;
  Sfx.play('levelup'); flashW = 0.25; ring(R.x, R.y, 10, 260, 0.6, '#fff', 6); ring(R.x, R.y, 10, 180, 0.8, '#ffe14a', 4); confetti(R.x, R.y, 36, 280);
  R.hp = Math.min(R.st.maxHp, R.hp + R.st.maxHp * 0.08);
  if (dbg.autopick) { setTimeout(() => { if (mode === 'levelup') pickChoice(autoIdx()); }, 30); }
}
function autoIdx() { let b = 0, bl = -1; choices.forEach((c, i) => { const s = c.kind === 'w' ? 10 + c.lvl : c.lvl; if (s > bl) { bl = s; b = i; } }); return b; }
function pickChoice(i) {
  const c = choices[i]; if (!c || mode !== 'levelup') return;
  const r = R;
  if (c.kind === 'w') { r.weapons[c.id] = c.lvl + 1; if (c.lvl + 1 >= 5) { setBanner('EVOLVED!', ITEMS[c.id].evo, '#ffd24a', 2.4); Sfx.play('evolve'); confetti(r.x, r.y, 50, 320); flashW = 0.4; } }
  else if (c.kind === 'p') { r.passives[c.id] = c.lvl + 1; const old = r.st.maxHp; calcStats(); if (c.id === 'battery') r.hp = Math.min(r.st.maxHp, r.hp + (r.st.maxHp - old) + r.st.maxHp * 0.2); }
  else if (c.id === 'heal') r.hp = Math.min(r.st.maxHp, r.hp + r.st.maxHp * 0.4);
  else if (c.id === 'coins') r.coins += 15;
  calcStats();
  Sfx.play('click');
  mode = 'play'; timeScale = 1;
}

// ---------- run end ----------
function afterDeath() {
  if (!R.revived) { mode = 'revive'; } else endRun(false);
}
function endRun(won) {
  const r = R; r.won = won;
  Platform.gameplayStop();
  let bonus = 0;
  if (won) bonus = 60 * (r.stage + 1) + Math.floor(r.coins * 0.0);
  r.bonus = bonus;
  r.banked = Math.round(r.coins) + bonus;
  save.coins += r.banked; save.runs++; save.kills += r.kills;
  const tsec = Math.floor(r.t); if (tsec > (save.best[r.stage] || 0)) save.best[r.stage] = tsec;
  if (won) { save.cleared[r.stage] = 1; save.unlocked = Math.max(save.unlocked, Math.min(5, r.stage + 2)); }
  persist();
  mode = 'results'; resAnim = 0;
  if (!won) Sfx.play('lose'); else Sfx.play('win');
}
let resAnim = 0;
function doRevive() {
  const r = R; r.revived = true; r.hp = r.st.maxHp * 0.6; r.inv = 2.5; mode = 'play'; timeScale = 1;
  for (const e of enemies) if (!e.dead && e.boss < 0 && Math.hypot(e.x - r.x, e.y - r.y) < 380) { e.dead = true; burst(e.x, e.y, 4, '#fff', 120, 3, 0.4); dropPickup('mote', e.x, e.y, e.xp, 0, 0); }
  ebul.length = 0;
  ring(r.x, r.y, 10, 380, 0.7, '#fff', 8); ring(r.x, r.y, 10, 260, 0.9, '#7dff9a', 5); confetti(r.x, r.y, 30, 240);
  Sfx.play('revive'); flashW = 0.4; Platform.gameplayStart();
  setBanner('BACK IN ACTION!', '', '#7dff9a', 1.5);
}

// ---------- world rendering ----------
let vig = null, vigW = 0, vigH = 0;
function makeVignette() {
  vig = document.createElement('canvas'); vig.width = Math.max(2, W >> 1); vig.height = Math.max(2, H >> 1); vigW = W; vigH = H;
  const q = vig.getContext('2d'), gr = q.createRadialGradient(vig.width / 2, vig.height / 2, Math.min(vig.width, vig.height) * 0.45, vig.width / 2, vig.height / 2, Math.hypot(vig.width, vig.height) * 0.62);
  gr.addColorStop(0, 'rgba(60,25,30,0)'); gr.addColorStop(1, 'rgba(60,25,30,0.38)'); q.fillStyle = gr; q.fillRect(0, 0, vig.width, vig.height);
}
function drawFloor(s, x0, y0, x1, y1) {
  const S = STAGES[s];
  g.fillStyle = S.wall; g.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
  // wall decor on each side
  g.save(); // top
  g.translate(0, -AH); g.scale(1, -1); if (y0 < -AH + 10) drawWallDecor(g, s, x0, x1); g.restore();
  g.save(); g.translate(0, AH); if (y1 > AH - 10) drawWallDecor(g, s, x0, x1); g.restore();
  g.save(); g.translate(-AW, 0); g.rotate(Math.PI / 2); if (x0 < -AW + 10) drawWallDecor(g, s, y0, y1); g.restore();
  g.save(); g.translate(AW, 0); g.rotate(-Math.PI / 2); if (x1 > AW - 10) drawWallDecor(g, s, -y1, -y0); g.restore();
  // baseboard
  g.fillStyle = S.base;
  g.fillRect(-AW - 26, -AH - 26, 2 * AW + 52, 26); g.fillRect(-AW - 26, AH, 2 * AW + 52, 26); g.fillRect(-AW - 26, -AH - 26, 26, 2 * AH + 52); g.fillRect(AW, -AH - 26, 26, 2 * AH + 52);
  g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(-AW - 26, -AH - 26, 2 * AW + 52, 4); g.fillRect(-AW - 26, AH + 22, 2 * AW + 52, 4);
  // floor
  g.fillStyle = getPattern(g, S.floor); g.fillRect(-AW, -AH, 2 * AW, 2 * AH);
  // props
  for (const p of PROPS[s]) {
    const hw = (p.w || 60) / 2 + 30, hh = (p.h || 60) / 2 + 30;
    if (p.x + hw < x0 || p.x - hw > x1 || p.y + hh < y0 || p.y - hh > y1) continue;
    drawProp(g, p);
  }
  // inner edge shadow
  const sh = 70;
  let gr = g.createLinearGradient(0, -AH, 0, -AH + sh); gr.addColorStop(0, 'rgba(50,25,20,0.32)'); gr.addColorStop(1, 'rgba(50,25,20,0)'); g.fillStyle = gr; g.fillRect(-AW, -AH, 2 * AW, sh);
  gr = g.createLinearGradient(0, AH, 0, AH - sh); gr.addColorStop(0, 'rgba(50,25,20,0.32)'); gr.addColorStop(1, 'rgba(50,25,20,0)'); g.fillStyle = gr; g.fillRect(-AW, AH - sh, 2 * AW, sh);
  gr = g.createLinearGradient(-AW, 0, -AW + sh, 0); gr.addColorStop(0, 'rgba(50,25,20,0.32)'); gr.addColorStop(1, 'rgba(50,25,20,0)'); g.fillStyle = gr; g.fillRect(-AW, -AH, sh, 2 * AH);
  gr = g.createLinearGradient(AW, 0, AW - sh, 0); gr.addColorStop(0, 'rgba(50,25,20,0.32)'); gr.addColorStop(1, 'rgba(50,25,20,0)'); g.fillStyle = gr; g.fillRect(AW - sh, -AH, sh, 2 * AH);
}
function zapPath(pts) {
  g.beginPath(); g.moveTo(pts[0], pts[1]);
  for (let i = 2; i < pts.length; i += 2) {
    const x0 = pts[i - 2], y0 = pts[i - 1], x1 = pts[i], y1 = pts[i + 1], n = 4;
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l;
    for (let k = 1; k < n; k++) { const f = k / n, o = (Math.random() - 0.5) * 16; g.lineTo(x0 + dx * f + nx * o, y0 + dy * f + ny * o); }
    g.lineTo(x1, y1);
  }
}
function drawEnemy(e, x0, y0, x1, y1) {
  const sp = SP[e.spr];
  const m = sp.R * e.sc + 4;
  if (e.x < x0 - m || e.x > x1 + m || e.y < y0 - m || e.y > y1 + m) return;
  const k = (e.r / sp.r) * (e.boss >= 0 ? 1 : 1);
  let sz = sp.R * 2 * k * (e.boss >= 0 ? 1 : 1);
  const bob = Math.sin(e.t * (e.type === 'lint' ? 14 : 8) + e.ph);
  let sx = 1 + bob * 0.07, sy = 1 - bob * 0.07;
  if (e.boss >= 0) { sx = 1 + bob * 0.03; sy = 1 - bob * 0.03; }
  if (e.warn) { const f = Math.sin(e.t * 40) > 0; sx *= 1.08; sy *= 1.08; if (f) { g.drawImage(sp.warn, e.x - sz * sx / 2, e.y - sz * sy / 2 - 3, sz * sx, sz * sy); return; } }
  const img = e.flash > 0 ? sp.flash : sp.img;
  const hop = e.boss >= 0 ? 0 : -Math.abs(bob) * 3 * k;
  if (e.type === 'tumbler' && e.s === 2) { sx *= 1.2; sy *= 0.85; }
  g.drawImage(img, e.x - sz * sx / 2, e.y - sz * sy / 2 + hop - e.r * 0.15, sz * sx, sz * sy);
  if (e.elite) {
    g.drawImage(CROWN, e.x - 14, e.y - sz * 0.5 + 2 + hop, 28, 28);
  }
}
function renderWorld() {
  const r = R;
  const sx = shake ? rr_(-1, 1) * shake : 0, sy = shake ? rr_(-1, 1) * shake : 0;
  const s = DPR * zoom;
  const vw = W / zoom, vh = H / zoom;
  const cx = cam.x + sx / zoom * 0.6, cy = cam.y + sy / zoom * 0.6;
  g.setTransform(s, 0, 0, s, (W / 2 - cx * zoom) * DPR, (H / 2 - cy * zoom) * DPR);
  const x0 = cx - vw / 2 - 20, x1 = cx + vw / 2 + 20, y0 = cy - vh / 2 - 20, y1 = cy + vh / 2 + 20;
  drawFloor(r.stage, x0, y0, x1, y1);
  // puddles
  for (const p of puddles) {
    const a = Math.min(1, p.life / 0.6) * 0.42;
    g.globalAlpha = a; g.fillStyle = '#bff4ea'; g.beginPath(); g.ellipse(p.x, p.y, p.r, p.r * 0.78, 0, 0, TAU); g.fill();
    g.globalAlpha = a * 0.8; g.strokeStyle = '#6fd6c4'; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fff'; g.beginPath(); g.ellipse(p.x - p.r * 0.3, p.y - p.r * 0.3, p.r * 0.25, p.r * 0.12, -0.5, 0, TAU); g.fill();
  }
  g.globalAlpha = 1;
  // shadows
  g.fillStyle = 'rgba(70,35,35,0.2)'; g.beginPath();
  for (const e of enemies) { if (e.dead || e.x < x0 || e.x > x1 || e.y < y0 || e.y > y1) continue; const rr = e.r; g.moveTo(e.x + rr, e.y + rr * 0.7); g.ellipse(e.x, e.y + rr * 0.7, rr * 0.95, rr * 0.38, 0, 0, TAU); }
  g.moveTo(r.x + 22, r.y + 14); g.ellipse(r.x, r.y + 14, 22, 9, 0, 0, TAU);
  g.fill();
  // suction cone
  if (r.weapons.suction && (r.sAct || 0) > 0.03) {
    const L = r.sL, h = r.sHalf, a = r.sAim, act = r.sAct;
    g.save(); g.translate(r.x, r.y); g.rotate(a);
    const gr = g.createRadialGradient(0, 0, 10, 0, 0, L); gr.addColorStop(0, 'rgba(200,250,255,' + 0.5 * act + ')'); gr.addColorStop(1, 'rgba(200,250,255,' + 0.06 * act + ')');
    g.fillStyle = gr; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, L, -h, h); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,' + 0.55 * act + ')'; g.lineWidth = 2; g.lineCap = 'round';
    for (let i = 0; i < 4; i++) { const f = ((gTime * 1.6 + i / 4) % 1); const rad = L * (1 - f); g.beginPath(); g.arc(0, 0, rad, -h * 0.9, h * 0.9); g.globalAlpha = f * 0.9 * act; g.stroke(); }
    g.globalAlpha = 1; g.restore();
  }
  // pickups
  for (const p of pickups) {
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    const bob = Math.sin(p.t * 5) * 1.5;
    if (p.kind === 'mote') { const i = p.v >= 8 ? 2 : p.v >= 3 ? 1 : 0, sc = i === 2 ? 1.5 : i === 1 ? 1.15 : 0.9; g.drawImage(SP.mote[i], p.x - 13 * sc, p.y - 13 * sc + bob, 26 * sc, 26 * sc); }
    else if (p.kind === 'coin') { const w = Math.abs(Math.cos(p.t * 4)) * 0.7 + 0.3; g.drawImage(SP.coin, p.x - 13 * w, p.y - 13 + bob, 26 * w, 26); }
    else if (p.kind === 'bat') { const pu = 1 + Math.sin(p.t * 6) * 0.08; g.drawImage(SP.battery, p.x - 17 * pu, p.y - 17 * pu + bob, 34 * pu, 34 * pu); }
    else { const pu = 1 + Math.sin(p.t * 6) * 0.08; g.drawImage(SP.magnet, p.x - 17 * pu, p.y - 17 * pu + bob, 34 * pu, 34 * pu); }
  }
  // freshener aura
  if (r.weapons.fresh && r.fRad) {
    const p = (Math.sin(gTime * 3) * 0.5 + 0.5);
    g.strokeStyle = 'rgba(220,190,255,' + (0.3 + p * 0.2) + ')'; g.lineWidth = 3; g.setLineDash([10, 10]); g.lineDashOffset = -gTime * 20;
    g.beginPath(); g.arc(r.x, r.y, r.fRad * (0.97 + p * 0.03), 0, TAU); g.stroke(); g.setLineDash([]);
    g.fillStyle = 'rgba(235,215,255,0.1)'; g.beginPath(); g.arc(r.x, r.y, r.fRad, 0, TAU); g.fill();
  }
  // enemies (bosses last)
  for (const e of enemies) if (!e.dead && e.boss < 0) drawEnemy(e, x0, y0, x1, y1);
  for (const e of enemies) if (!e.dead && e.boss >= 0) drawEnemy(e, x0, y0, x1, y1);
  // enemy bullets
  for (const b of ebul) { const im = SP.ebul[b.kind]; const pu = 1 + Math.sin(b.t * 12) * 0.1; g.drawImage(im, b.x - 14 * pu, b.y - 14 * pu, 28 * pu, 28 * pu); }
  // brushes
  if (r.weapons.brush) {
    const lvl = r.weapons.brush, bp = r.bPos;
    for (let i = 0; i < bp.length; i += 2) {
      const bx = bp[i], by = bp[i + 1], br = 15 + lvl;
      g.save(); g.translate(bx, by); g.rotate(gTime * 9);
      g.fillStyle = '#9a2f66'; for (let k = 0; k < 10; k++) { g.rotate(TAU / 10); g.beginPath(); g.ellipse(br * 0.75, 0, br * 0.42, br * 0.12, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#ff7fb0'; for (let k = 0; k < 10; k++) { g.rotate(TAU / 10); g.beginPath(); g.ellipse(br * 0.72, 0, br * 0.36, br * 0.09, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#ffe14a'; g.beginPath(); g.arc(0, 0, br * 0.38, 0, TAU); g.fill(); g.strokeStyle = '#9a2f66'; g.lineWidth = 1.5; g.stroke();
      g.restore();
    }
  }
  // bubble shots
  for (const sh of shots) { const sc = sh.mini ? 18 : 28 + Math.sin(sh.t * 12) * 2; g.drawImage(SP.bubble, sh.x - sc / 2, sh.y - sc / 2, sc, sc); }
  // zaps
  for (const z of zaps) {
    const a = z.t / z.max;
    g.lineCap = 'round'; g.lineJoin = 'round';
    zapPath(z.pts); g.strokeStyle = 'rgba(255,230,80,' + 0.5 * a + ')'; g.lineWidth = 9; g.stroke();
    zapPath(z.pts); g.strokeStyle = 'rgba(255,255,230,' + a + ')'; g.lineWidth = 2.6; g.stroke();
  }
  // player
  const sk = skinOf(save.robot);
  if (mode !== 'revive' && mode !== 'results' || true) {
    const blinkOn = r.inv > 0 && Math.floor(gTime * 20) % 2 === 0 && r.hp > 0;
    if (!blinkOn) drawRobot(g, r.x, r.y, 21, r.face, sk, gTime, { sq: r.sq, hurt: r.hurtT, dead: (mode === 'dying' || mode === 'revive') ? (1 - Math.max(0, r.dyingT)) * 0.6 : 0 });
  }
  // particles
  for (const p of parts) {
    if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue;
    const f = p.life / p.max;
    switch (p.type) {
      case 0: g.globalAlpha = Math.min(1, f * 1.6); g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.size + p.grow * (1 - f), 0, TAU); g.fill(); break;
      case 1: g.globalAlpha = Math.min(1, f * 2); g.fillStyle = p.col; g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.fillRect(-p.size, -p.size * 0.5, p.size * 2, p.size); g.restore(); break;
      case 2: g.globalAlpha = f; g.strokeStyle = p.col; g.lineWidth = p.lw * f + 0.5; g.beginPath(); g.arc(p.x, p.y, p.size + p.grow * (1 - f), 0, TAU); g.stroke(); break;
      case 3: { g.globalAlpha = Math.min(1, f * 2); g.fillStyle = p.col; const sz = p.size + p.grow * (1 - f); g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.beginPath(); for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, rad = i % 2 ? sz * 0.3 : sz; g.lineTo(Math.cos(a) * rad, Math.sin(a) * rad); } g.fill(); g.restore(); break; }
      case 4: g.globalAlpha = 0.9; g.fillStyle = p.col; g.beginPath(); g.arc(p.x, p.y, p.size * (0.5 + f), 0, TAU); g.fill(); break;
      case 5: g.globalAlpha = f; g.strokeStyle = p.col; g.lineWidth = 1.2; g.beginPath(); g.arc(p.x, p.y, p.size, 0, TAU); g.stroke(); break;
    }
  }
  g.globalAlpha = 1;
  // damage numbers
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
  for (const d of dnums) {
    const f = d.life / d.max, sc = d.crit ? 15 : 11;
    g.globalAlpha = Math.min(1, f * 2.5);
    g.font = 'bold ' + (d.crit ? sc * (1 + (1 - f) * 0.0) : sc) + 'px ' + FONT;
    g.lineWidth = 3; g.strokeStyle = 'rgba(60,20,40,0.9)'; g.strokeText(d.s, d.x, d.y); g.fillStyle = d.col; g.fillText(d.s, d.x, d.y);
  }
  g.globalAlpha = 1;
}

// debug / test hooks
window.__game = {
  get R() { return R; }, get mode() { return mode; }, get save() { return save; }, dbg, enemies, pickups,
  get choices() { return choices; },
  setTime(t) { if (R) R.t = t; }, startRun, pickChoice, endRun,
  addXp(v) { addXp(v); }, killAll() { for (const e of enemies) if (e.boss < 0) killEnemy(e, false); },
  hurt(v) { hurtPlayer(v); }, get timeScale() { return timeScale; },
  stepFast(n, dt) { for (let i = 0; i < n; i++) { if (mode === 'levelup' && dbg.autopick) pickChoice(autoIdx()); if (mode === 'play' || mode === 'dying' || mode === 'clear') update(dt || 1 / 60); } },
  giveCoins(n) { save.coins += n; persist(); },
};
