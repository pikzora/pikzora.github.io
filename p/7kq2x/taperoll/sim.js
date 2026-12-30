'use strict';
/* Tape Roll Run - deterministic simulation (pure, no DOM). Units: tiles, seconds. */
const Sim = (function () {
  const DT = 1 / 60, H = 12;
  const radius = s => 0.28 + 0.27 * s;
  const hbox = s => radius(s) * 0.9;
  const speedT = s => 4.2 + (1 - s) * 2.2;
  const grav = s => 40 + 8 * s;
  const jumpV = s => 16.2 - 0.6 * s;
  const DRAIN = (typeof process !== "undefined" && process.env && process.env.DRAIN) ? +process.env.DRAIN : 0.009;
  const TAPE_GAIN = 0.35;

  function init(lv) {
    const hb = hbox(lv.tape);
    return {
      t: 0, f: 0, status: 'run', cause: '', got: 0, clips: 0, ev: null,
      p: { x: lv.start.x, y: lv.start.y - hb, vx: 0, vy: 0, s: lv.tape, ground: true, ceil: false, stick: 1,
        buf: 0, coy: 0, wallT: 0, wallBlock: false, jumping: false, inv: 0, climbing: false, air: 0, dist: 0 }
    };
  }
  function clone(st) { const c = Object.assign({}, st); c.p = Object.assign({}, st.p); return c; }

  const near = [];
  function nearSolids(lv, x0, x1) {
    near.length = 0;
    const a = Math.max(0, Math.floor(x0)), b = Math.min(lv.cols.length - 1, Math.floor(x1));
    lv.markN++;
    for (let i = a; i <= b; i++) {
      const c = lv.cols[i];
      for (let k = 0; k < c.length; k++) {
        const id = c[k];
        if (lv.mark[id] !== lv.markN) { lv.mark[id] = lv.markN; near.push(lv.solids[id]); }
      }
    }
    return near;
  }
  const E = 1e-6;
  function overlaps(sl, x, y, hb) {
    return x + hb > sl.x + E && x - hb < sl.x + sl.w - E && y + hb > sl.y + E && y - hb < sl.y + sl.h - E;
  }
  function probe(lv, x, y, hb) {
    const l = nearSolids(lv, x - hb, x + hb);
    for (let i = 0; i < l.length; i++) if (overlaps(l[i], x, y, hb)) return true;
    return false;
  }

  // hazards ---------------------------------------------------------------
  function scisOpen(h, t) { // 1 open .. 0 closed
    const q = ((t + h.ph) % h.per) / h.per;
    if (q < 0.45) return 1; if (q < 0.55) return 1 - (q - 0.45) / 0.1;
    if (q < 0.7) return 0; if (q < 0.85) return (q - 0.7) / 0.15; return 1;
  }
  function stapLen(h, t) { // length of head below ceiling
    const q = ((t + h.ph) % h.per) / h.per, up = 1.5, dn = h.max;
    if (q < 0.5) return up; if (q < 0.57) return up + (dn - up) * ((q - 0.5) / 0.07);
    if (q < 0.74) return dn; if (q < 0.95) return dn - (dn - up) * ((q - 0.74) / 0.21); return up;
  }
  function glueDrop(h, t) { // y of falling drop or null
    const tau = ((t + h.ph) % h.per) - h.bulge; if (tau <= 0) return null;
    const y = h.y0 + 0.4 + 8 * tau * tau; return y < h.gy - 0.1 ? y : null;
  }
  function zoneOn(z, t) { return z.on >= z.per || ((t + z.ph) % z.per) < z.on; }
  function hazHit(lv, t, x, y, hb) {
    for (let i = 0; i < lv.hz.length; i++) {
      const h = lv.hz[i];
      if (Math.abs(h.x - x) > 4) continue;
      let bx, by, bw, bh;
      switch (h.k) {
        case 'sharp': bx = h.x - 0.62; by = h.gy - 0.95; bw = 1.24; bh = 0.95; break;
        case 'scis': if (scisOpen(h, t) >= 0.55) continue; bx = h.x - 0.42; by = h.gy - 5.5; bw = 0.84; bh = 5.5; break;
        case 'stap': bx = h.x - 0.95; by = h.y0; bw = 1.9; bh = stapLen(h, t); break;
        case 'glue': { const d = glueDrop(h, t); if (d === null) continue; bx = h.x - 0.17; by = d - 0.2; bw = 0.34; bh = 0.45; break; }
        default: continue;
      }
      if (x + hb > bx && x - hb < bx + bw && y + hb > by && y - hb < by + bh) return h;
    }
    return null;
  }

  function ev(st, type, o) { if (st.ev) { const e = o || {}; e.type = type; st.ev.push(e); } }

  function step(lv, st, inp) {
    if (st.status !== 'run') return;
    const p = st.p; st.t += DT; st.f++;
    let s = p.s, hb = hbox(s);
    const hold = !!inp.down;
    if (inp.pressed) p.buf = 0.12; else if (p.buf > 0) p.buf -= DT;
    if (p.ground) p.coy = 0.1; else if (p.coy > 0) p.coy -= DT;
    if (p.wallT > 0) p.wallT -= DT;
    if (p.inv > 0) p.inv -= DT;

    let tv = speedT(s), wind = 0, upf = 0;
    for (let i = 0; i < lv.zones.length; i++) {
      const z = lv.zones[i];
      if (p.x > z.x && p.x < z.x + z.w && p.y > z.y && p.y < z.y + z.h && zoneOn(z, st.t)) {
        if (z.k === 'up') upf = 1; else if (z.k === 'back') wind = -1;
      }
    }
    if (wind < 0) tv *= 0.5; // headwind
    if (p.ground && hold) tv *= 0.4;
    const acc = p.ground ? 55 : 28;
    const dvx = tv - p.vx;
    p.vx += Math.max(-acc * DT, Math.min(acc * DT, dvx));
    p.climbing = false;

    if (p.ceil) {
      p.vy = 0; p.vx = tv * 0.95 + 0.0; if (wind < 0) p.vx *= 0.7;
      p.stick -= DT / 1.5;
      if (!hold || p.stick <= 0 || !probe(lv, p.x, p.y - 0.05, hb)) { p.ceil = false; p.jumping = false; }
    } else if (p.wallBlock && hold && p.stick > 0) {
      p.vy = -5.2; p.stick -= DT / 1.0; p.climbing = true; p.jumping = false;
    } else {
      p.vy = Math.min(p.vy + grav(s) * DT, 21);
      if (upf) p.vy -= (grav(s) + 15 + (1 - s) * 8) * DT, p.vy = Math.max(p.vy, -6.5);
    }
    if (p.jumping) {
      if (p.vy >= 0) p.jumping = false;
      else if (!hold) { p.vy *= 0.5; p.jumping = false; }
    }
    // jump
    if (p.buf > 0 && (p.coy > 0 || p.wallT > 0) && !p.ceil) {
      p.vy = -jumpV(s); p.buf = 0; p.coy = 0; p.wallT = 0; p.ground = false; p.jumping = true; p.climbing = false;
      ev(st, 'jump', { x: p.x, y: p.y + hb });
    }

    const ox = p.x, oy = p.y, prevGround = p.ground, impact = p.vy;
    // move x
    p.wallBlock = false;
    let nx = p.x + p.vx * DT;
    if (p.vx > 0) {
      const l = nearSolids(lv, p.x - hb, nx + hb);
      for (let i = 0; i < l.length; i++) {
        const sl = l[i];
        if (overlaps(sl, nx, p.y, hb)) { nx = sl.x - hb; p.wallBlock = true; p.vx = 0; }
      }
    }
    p.x = nx;
    if (p.wallBlock) p.wallT = 0.1;
    // move y
    let ny = p.y + p.vy * DT, hitUp = false, hitDown = false;
    {
      const l = nearSolids(lv, p.x - hb, p.x + hb);
      for (let i = 0; i < l.length; i++) {
        const sl = l[i];
        if (overlaps(sl, p.x, ny, hb)) {
          if (p.vy >= 0) { ny = sl.y - hb; hitDown = true; }
          else { ny = sl.y + sl.h + hb; hitUp = true; }
        }
      }
    }
    p.y = ny;
    if (hitUp) {
      if (hold && p.stick > 0 && !p.ceil) { p.ceil = true; p.jumping = false; ev(st, 'stick', { x: p.x, y: p.y - hb }); }
      p.vy = 0;
    }
    if (hitDown) p.vy = 0;
    p.ground = !p.ceil && p.vy >= 0 && probe(lv, p.x, p.y + 0.03, hb);
    if (p.ground && !prevGround) ev(st, 'land', { x: p.x, y: p.y + hb, v: impact });
    if (p.ground) { p.stick = Math.min(1, p.stick + DT * 3); p.air = 0; } else p.air += DT;

    // tape drain
    const dx = p.x - ox, dy = Math.abs(p.y - oy);
    const rolling = p.ground || p.ceil || p.climbing;
    let drain = (dx + (p.climbing ? dy : 0)) * DRAIN * (rolling ? 1 : 0.4);
    if (p.wallBlock && !p.climbing && !p.ground) drain += 0.1 * DT;
    if (p.wallBlock && !p.climbing && p.ground) drain += 0.1 * DT;
    p.s = Math.max(0, p.s - drain); p.dist += dx;

    // pickups
    hb = hbox(p.s);
    for (let i = 0; i < lv.pk.length; i++) {
      const k = lv.pk[i];
      if (st.got & (1 << i)) continue;
      if (Math.abs(k.x - p.x) < 1.2 && Math.abs(k.y - p.y) < 1.2 && Math.hypot(k.x - p.x, k.y - p.y) < radius(p.s) + 0.5) {
        st.got |= (1 << i);
        if (k.type === 'tape') { p.s = Math.min(1, p.s + TAPE_GAIN); ev(st, 'tape', { x: k.x, y: k.y, i }); }
        else { st.clips++; ev(st, 'clip', { x: k.x, y: k.y, i }); }
      }
    }
    // end conditions
    if (p.x >= lv.goal.x) { st.status = 'won'; ev(st, 'won', { x: p.x, y: p.y }); return; }
    if (p.y > H + 1.5) { st.status = 'dead'; st.cause = 'fell'; ev(st, 'dead', { x: p.x, y: H, cause: 'fell' }); return; }
    if (p.s <= 0.05) { st.status = 'dead'; st.cause = 'tape'; ev(st, 'dead', { x: p.x, y: p.y, cause: 'tape' }); return; }
    const hh = p.inv <= 0 ? hazHit(lv, st.t, p.x, p.y, hb * 0.92) : null;
    if (hh) { st.status = 'dead'; st.cause = hh.k; ev(st, 'dead', { x: p.x, y: p.y, cause: hh.k }); }
  }

  return { DT, H, init, clone, step, radius, hbox, speedT, scisOpen, stapLen, glueDrop, zoneOn, TAPE_GAIN, DRAIN };
})();
if (typeof module !== 'undefined') module.exports = Sim;
