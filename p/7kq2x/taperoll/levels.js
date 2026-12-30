'use strict';
/* Tape Roll Run - level builder + 30 hand-authored levels (compact token format). */
const Levels = (function () {
  const H = 12;
  const num = (a, i, d) => (a[i] !== undefined && a[i] !== '' ? parseFloat(a[i]) : d);

  // Tape refills + 3 paper clips are placed automatically along the authored sequence.
  function autoPickups(raw) {
    const toks = raw.filter(t => !/^(T|c)(\s|$)/.test(t));
    const out = [], dist = [], len = t => { const a = t.split(/\s+/); return ['flat', 'tunnel', 'scis', 'stap', 'sharp', 'glue', 'fanb', 'gap', 'sgap', 'fanu', 'end'].includes(a[0]) ? (parseFloat(a[1]) || 4) : 0; };
    // candidate clip spots
    const cand = [];
    toks.forEach((t, i) => { const c = t.split(/\s+/)[0]; if (i > 8 && ['gap', 'wall', 'tunnel', 'sgap', 'fanu'].includes(c)) cand.push(i); });
    if (cand.length < 6) toks.forEach((t, i) => { if (i > 8 && t.startsWith('flat') && (parseFloat(t.split(' ')[1]) || 0) >= 5 && cand.indexOf(i) < 0) cand.push(i); });
    cand.sort((a, b) => a - b);
    const want = []; [0.15, 0.55, 0.9].forEach(f => { let k = Math.round(f * (cand.length - 1)); while (want.indexOf(cand[k]) >= 0 && k < cand.length - 1) k++; while (want.indexOf(cand[k]) >= 0 && k > 0) k--; want.push(cand[k]); });
    let since = 0, total = 0;
    toks.forEach((t, i) => {
      out.push(t);
      const a = t.split(/\s+/), c = a[0], n = len(t);
      since += n; total += n;
      if (want.indexOf(i) >= 0) {
        if (c === 'gap') out.push('c 2.6 0.5'); else if (c === 'wall') out.push('c 1.3 0.5'); else if (c === 'tunnel') out.push('c 0.45 0.5');
        else if (c === 'sgap') out.push('c 2.0 0.5'); else if (c === 'flat') out.push('c 1.4 0.5'); else if (c === 'fanu') out.push('c 3.2 0.5');
      }
      if (c === 'flat' && n >= 4) {
        const ahead = toks.slice(i + 1, i + 5).some(x => x.startsWith('tunnel'));
        const afterTunnel = i > 0 && toks[i - 1].startsWith('tunnel');
        if ((since >= 28 && total > 14 && !ahead) || (afterTunnel && since >= 10)) { out.push('T 0.5 1.3'); since = 0; }
      }
    });
    return out;
  }

  function build(def, index) {
    const B = { x: 0, gy: 8, solids: [], hz: [], pk: [], zones: [], hints: [], runX: null, last: null, n: 0 };
    const closeRun = () => { if (B.runX !== null && B.x > B.runX) B.solids.push({ x: B.runX, y: B.gy, w: B.x - B.runX, h: H + 3 - B.gy, k: 'g' }); B.runX = null; };
    const openRun = () => { if (B.runX === null) B.runX = B.x; };
    const flat = n => { openRun(); const x0 = B.x; B.x += n; B.last = { x0, x1: B.x, gy: B.gy, gap: false }; return x0; };
    const ph = () => { B.n++; return (B.n * 0.73) % 1; };
    const seq = autoPickups(def.seq);
    for (const tok of seq) {
      const a = tok.split(/\s+/), c = a[0];
      switch (c) {
        case 'flat': flat(num(a, 1, 4)); break;
        case 'gap': { closeRun(); const x0 = B.x; B.x += num(a, 1, 3); B.last = { x0, x1: B.x, gy: B.gy, gap: true }; break; }
        case 'up': closeRun(); B.gy -= num(a, 1, 1); break;
        case 'down': closeRun(); B.gy += num(a, 1, 1); break;
        case 'wall': { const h = num(a, 1, 3), w = num(a, 2, 2); closeRun(); B.gy -= h; flat(w); closeRun(); B.gy += h; break; }
        case 'tunnel': { const n = num(a, 1, 6), h = num(a, 2, 0.8); const x0 = flat(n); B.solids.push({ x: x0, y: B.gy - h - 3, w: n, h: 3, k: 'c' }); break; }
        case 'sgap': { const n = num(a, 1, 6), h = num(a, 2, 2.9); closeRun(); const x0 = B.x; B.x += n; B.last = { x0, x1: B.x, gy: B.gy, gap: true }; B.solids.push({ x: x0 - 3, y: B.gy - h - 3, w: n + 6, h: 3, k: 'c' }); break; }
        case 'plat': B.solids.push({ x: B.x + num(a, 1, 0), y: B.gy - num(a, 2, 2), w: num(a, 3, 3), h: 0.45, k: 'p' }); break;
        case 'ceil': B.solids.push({ x: B.x + num(a, 1, 0), y: B.gy - num(a, 3, 3) - 3, w: num(a, 2, 4), h: 3, k: 'c' }); break;
        case 'sharp': { const n = num(a, 1, 6); const x0 = flat(n); B.hz.push({ k: 'sharp', x: x0 + n / 2, gy: B.gy }); break; }
        case 'scis': { const n = num(a, 1, 8); const x0 = flat(n); B.hz.push({ k: 'scis', x: x0 + n / 2, gy: B.gy, per: num(a, 2, 2.6), ph: num(a, 3, ph() * 2.6) }); break; }
        case 'stap': { const n = num(a, 1, 8); const x0 = flat(n); B.hz.push({ k: 'stap', x: x0 + n / 2, gy: B.gy, y0: B.gy - 6.5, max: 6.5, per: num(a, 2, 2.8), ph: num(a, 3, ph() * 2.8) }); break; }
        case 'glue': { const n = num(a, 1, 8); const x0 = flat(n); const cnt = num(a, 2, 2); for (let i = 0; i < cnt; i++) B.hz.push({ k: 'glue', x: x0 + (i + 0.5) * n / cnt, gy: B.gy, y0: B.gy - 6.5, per: 2.2, bulge: 0.7, ph: ph() * 2.2 }); break; }
        case 'fanb': { const n = num(a, 1, 8); const x0 = flat(n); B.zones.push({ k: 'back', x: x0, y: B.gy - 7, w: n, h: 8, on: num(a, 2, 99), per: num(a, 3, 99), ph: 0, gy: B.gy }); break; }
        case 'fanu': { const n = num(a, 1, 7); closeRun(); const x0 = B.x; B.x += n; B.last = { x0, x1: B.x, gy: B.gy, gap: true };
          B.zones.push({ k: 'up', x: x0 - 0.2, y: B.gy - 8, w: n + 0.4, h: 8 + H - B.gy + 2, on: num(a, 2, 1.8), per: num(a, 3, 2.8), ph: num(a, 4, 0), gy: B.gy }); break; }
        case 'T': case 'c': {
          const L = B.last; if (!L) break;
          const isT = c === 'T';
          const up = num(a, isT ? 2 : 1, L.gap ? 2.3 : 1.3), fr = num(a, isT ? 1 : 2, 0.5);
          B.pk.push({ type: isT ? 'tape' : 'clip', x: L.x0 + fr * (L.x1 - L.x0), y: L.gy - up }); break;
        }
        case 'hint': B.hints.push({ x: B.x, text: tok.slice(5) }); break;
        case 'end': { flat(num(a, 1, 8)); B.goalX = B.x - 4; break; }
        default: throw new Error('bad token ' + tok);
      }
    }
    closeRun();
    // intro tape: start platform assumed first token flat
    const W = Math.ceil(B.x) + 2;
    const cols = []; for (let i = 0; i <= W; i++) cols.push([]);
    B.solids.forEach((s, id) => { for (let i = Math.max(0, Math.floor(s.x)); i <= Math.min(W, Math.floor(s.x + s.w)); i++) cols[i].push(id); });
    B.pk.forEach((p, i) => { if (i > 30) throw new Error('too many pickups'); });
    return {
      id: index + 1, idx: index, world: def.world, name: def.name, tape: def.tape || 0.9, W, H, solids: B.solids, hz: B.hz, pk: B.pk, zones: B.zones,
      hints: B.hints, cols, mark: new Int32Array(B.solids.length), markN: 0,
      start: { x: 2.5, y: 8 }, goal: { x: B.goalX },
      clipCount: B.pk.filter(p => p.type === 'clip').length
    };
  }

  const WORLDS = [
    { name: 'Desk', tag: 'The Desk' },
    { name: 'Craft Room', tag: 'The Craft Room' },
    { name: 'Office', tag: 'The Office' }
  ];

  const DEFS = []; // filled below
  function L(world, name, seq, tape) { DEFS.push({ world, name, seq, tape }); }
  
  // ---- pattern helpers (expand to plain tokens) ----
  const P = {
    run: (n, t) => ['flat ' + n].concat(t ? ['T'] : []),
    hop: (g, clip) => ['flat 4', 'gap ' + g, 'flat 5'].concat(clip ? ['c 2.6 0.0'] : []),
    hopT: g => ['flat 4', 'gap ' + g, 'flat 5', 'T'],
    step: (u, clip) => ['flat 4', 'up ' + u, 'flat 6'].concat(clip ? ['c 1.4 .5'] : []),
    stepd: d => ['flat 4', 'down ' + d, 'flat 6'],
    wall: (h, clip) => ['flat 5', 'wall ' + h + ' 2', 'flat 5'].concat(clip ? ['c 1.2 .5'] : []),
    tun: (n, h, clip) => ['flat 3', 'tunnel ' + n + ' ' + h, 'flat 4'].concat(clip ? ['c 0.5 .5'] : []),
    stick: (n, clip) => ['flat 4', 'sgap ' + n, 'flat 6'].concat(clip ? ['c 2 0.0'] : []),
    sharp: n => ['flat 3', 'sharp ' + (n || 6), 'flat 3'],
    scis: (per, ph) => ['flat 4', 'scis 8 ' + (per || 2.6) + (ph !== undefined ? ' ' + ph : ''), 'flat 4'],
    stap: (per, ph) => ['flat 4', 'stap 9 ' + (per || 2.8) + (ph !== undefined ? ' ' + ph : ''), 'flat 4'],
    glue: (n, c) => ['flat 3', 'glue ' + (n || 9) + ' ' + (c || 2), 'flat 3'],
    fanu: (n, on, per) => ['flat 4', 'fanu ' + n + ' ' + (on || 2) + ' ' + (per || 2.8), 'flat 6'],
    fanb: (n) => ['flat 3', 'fanb ' + (n || 10), 'flat 3'],
  };
  const S = ['flat 9'];
  const E = ['end 9'];
  const J = (...parts) => [].concat(...parts);
  const T = P.run;

  L(0, 'First Roll', J(S, ['hint TAP or SPACE to jump', 'flat 5'], P.hop(2, 1), T(4, 1), P.hop(2.5), P.step(1), T(4, 1), P.hop(3, 1), P.stepd(1), P.hop(2.5), T(5, 1), P.step(1), P.hop(3), E));
  L(0, 'Pencil Park', J(S, P.hop(2), P.hop(3, 1), T(4, 1), P.step(1), P.hop(3), P.sharp(), T(4, 1), P.hop(3.2), P.step(2, 1), P.hopT(3), P.sharp(7), P.hop(3.2, 1), P.stepd(2), T(3), P.hop(3), E));
  L(0, 'Wall Ride', J(S, P.hop(2), ['hint HOLD at a wall to climb', 'flat 3'], P.wall(2.5, 1), T(3), P.hop(3), P.wall(3.5), T(3, 1), P.step(1), P.wall(4, 1), P.hopT(3), P.sharp(), P.wall(3.5, 1), T(3), E));
  L(0, 'Tiny Tunnel', J(S, ['hint Less tape = smaller roll'], P.hop(3), T(4), P.tun(6, 0.9), P.hop(3, 1), T(4), P.step(1), P.tun(7, 0.85, 1), P.hop(3.2), T(4, 1), P.wall(3), P.tun(8, 0.8), P.hopT(3), P.tun(6, 0.8, 1), E));
  L(0, 'Sticky Ceiling', J(S, P.hop(3), ['hint HOLD while jumping under a ceiling'], P.stick(7), T(3), P.hop(3, 1), P.stick(8, 1), T(3), P.step(1), P.stick(7), T(3), P.hop(3.3), P.stick(9, 1), P.wall(3), T(3), E));
  L(0, 'Snip Snap', J(S, P.hop(3), ['hint HOLD on the ground to slow down'], P.scis(2.6, 0), T(3, 1), P.hop(3), P.scis(2.6, 1), T(3), P.step(1), P.scis(2.4, 0.7), P.hopT(3), P.scis(2.6, 1.5), P.hop(3, 1), T(3), E));
  L(0, 'Staple Gun', J(S, P.hop(3), P.stap(2.8, 0), T(3, 1), P.step(1), P.stap(2.8, 1.1), T(3), P.hop(3), P.stap(2.6, 0.4), P.hopT(3.2), P.sharp(), P.stap(2.6, 2), T(3, 1), P.wall(3), E));
  L(0, 'Glue Drips', J(S, P.hop(3), P.glue(9, 2), T(3, 1), P.step(1), P.glue(10, 3), T(3), P.hop(3.2, 1), P.glue(10, 3), P.hopT(3), P.sharp(), P.glue(11, 3), T(3, 1), P.wall(3), E));
  L(0, 'Desk Mix', J(S, P.hop(3), P.tun(6, 0.85), T(3, 1), P.scis(), P.stick(7), T(3), P.stap(), P.wall(3.5, 1), P.glue(9, 2), T(3), P.hop(3.3), P.tun(7, 0.8), P.sharp(), T(3, 1), P.stick(8), E));
  L(0, 'Desk Boss', J(S, P.wall(3), P.scis(2.4, 0.5), T(3), P.hop(3.3, 1), P.stap(2.6, 0.3), P.stick(8), T(3, 1), P.glue(10, 3), P.tun(7, 0.8), T(3), P.step(2), P.scis(2.4, 1), P.wall(4, 1), P.stap(2.5, 1.7), T(3), P.hop(3.4), P.stick(9, 1), P.sharp(), E));

  L(1, 'Washi Way', J(S, P.hop(3, 1), P.fanu(5, 2.4, 3), T(3), P.step(1), P.fanu(6, 2.4, 3, 0.5), T(3, 1), P.hop(3), P.fanb(10), T(3), P.wall(3), P.fanu(7, 2.2, 3), T(3, 1), E));
  L(1, 'Button Hop', J(S, P.hop(3.2), P.hop(3.4, 1), P.sharp(), T(3), P.fanu(7), P.stepd(1), P.scis(), T(3, 1), P.hop(3.3), P.fanb(11), T(3), P.step(2), P.tun(7, 0.8, 1), P.fanu(7), T(3), E));
  L(1, 'Yarn Tangle', J(S, P.fanb(10), T(3), P.hop(3), P.stick(8, 1), T(3), P.fanb(11), P.wall(3.5), T(3, 1), P.glue(10, 3), P.fanu(7), T(3), P.hop(3.4, 1), P.stick(9), T(3), E));
  L(1, 'Scissor Alley', J(S, P.scis(2.4, 0), P.hop(3), P.scis(2.4, 1.2), T(3), P.hop(3.2, 1), P.scis(2.4, 0.3), P.stap(2.6, 1), T(3), P.step(1), P.scis(2.2, 2), P.fanb(10), T(3, 1), P.hop(3.4), P.scis(2.3, 0.6), T(3), E));
  L(1, 'Glitter Gap', J(S, P.fanu(7, 2.2, 3), T(3, 1), P.fanu(8, 2.2, 3, 0.9), T(3), P.hop(3.3), P.fanu(7, 2.2, 3, 1.8), P.glue(10, 3), T(3, 1), P.fanu(8, 2.0, 3, 0.4), P.sharp(), T(3), P.stick(8, 1), E));
  L(1, 'Craft Crunch', J(S, P.tun(7, 0.8), P.stap(2.6, 0.2), T(3, 1), P.tun(8, 0.8), P.scis(2.4, 0.9), T(3), P.wall(3.5, 1), P.tun(8, 0.78), P.glue(10, 3), T(3), P.stick(8), P.tun(7, 0.78, 1), T(3), E));
  L(1, 'Wind Tunnel', J(S, P.fanb(12), P.hop(3.2), P.fanb(12), T(3, 1), P.step(2), P.fanb(12), P.wall(3.5), T(3), P.fanb(12), P.stick(8, 1), T(3), P.fanb(12), P.hop(3.4), T(3), E));
  L(1, 'Sticky Business', J(S, P.stick(8), P.wall(3.5, 1), T(3), P.stick(9), P.step(2), T(3, 1), P.stick(8), P.stap(2.6, 0.7), T(3), P.stick(9, 1), P.wall(4), P.scis(2.4, 0.2), T(3), P.stick(9), E));
  L(1, 'Hot Glue Gun', J(S, P.glue(10, 3), P.scis(2.4, 0.4), T(3, 1), P.glue(11, 3), P.stap(2.6, 1.4), T(3), P.fanu(7), P.glue(10, 3), T(3, 1), P.tun(7, 0.8), P.glue(11, 4), T(3), P.hop(3.4), P.scis(2.2, 1), T(3), E));
  L(1, 'Craft Boss', J(S, P.fanu(7), P.scis(2.4, 0.5), T(3, 1), P.tun(8, 0.8), P.stap(2.5, 0.9), T(3), P.wall(4, 1), P.fanb(11), P.glue(11, 3), T(3), P.stick(9), P.scis(2.2, 1.4), T(3, 1), P.fanu(8, 2, 3, 1), P.tun(7, 0.78), P.stap(2.5, 1.8), T(3), P.stick(9, 1), E));

  L(2, 'Cubicle Start', J(S, P.hop(3.4), P.scis(2.3, 0), P.wall(3.5, 1), T(3), P.tun(7, 0.8), P.stap(2.5, 1), T(3, 1), P.stick(9), P.glue(10, 3), T(3), P.fanb(11), P.hop(3.4, 1), T(3), E));
  L(2, 'Keyboard Hop', J(S, P.hop(3.4, 1), P.hop(3.5), P.sharp(), P.stick(9), T(3, 1), P.scis(2.3, 1), P.step(2), P.stap(2.4, 0.5), T(3), P.wall(4), P.glue(10, 3), T(3, 1), P.fanu(8, 2, 3), E));
  L(2, 'Paper Jam', J(S, P.tun(8, 0.78), P.scis(2.2, 0.6), T(3, 1), P.glue(11, 4), P.wall(4, 1), T(3), P.stap(2.4, 1.3), P.stick(9), T(3, 1), P.tun(8, 0.78), P.fanb(11), T(3), P.scis(2.2, 1.8), P.hop(3.5, 1), T(3), E));
  L(2, 'Coffee Break', J(S, P.fanu(8, 2, 3), P.scis(2.2, 0.2), T(3, 1), P.stick(9), P.stap(2.4, 0.8), T(3), P.fanb(12), P.wall(4, 1), P.glue(11, 4), T(3), P.fanu(8, 2, 3, 1.4), P.tun(7, 0.78), T(3, 1), P.scis(2.2, 1), E));
  L(2, 'Staple Storm', J(S, P.stap(2.4, 0), P.hop(3), P.stap(2.4, 1.2), T(3), P.hop(3.4, 1), P.stap(2.3, 0.6), P.scis(2.2, 1.5), T(3), P.stick(9), P.stap(2.3, 1.9), T(3, 1), P.wall(4), P.stap(2.3, 0.3), P.glue(11, 4), T(3), P.tun(8, 0.78), E));
  L(2, 'Shredder Run', J(S, P.tun(8, 0.78), P.tun(9, 0.78), T(3, 1), P.scis(2.2, 0.4), P.fanb(11), T(3), P.stick(9, 1), P.stap(2.3, 1.1), T(3), P.wall(4.5), P.glue(11, 4), T(3, 1), P.tun(9, 0.76), P.scis(2.1, 1.7), T(3), E));
  L(2, 'Office Chaos', J(S, P.fanu(8, 2, 3), P.glue(11, 4), T(3, 1), P.scis(2.2, 0.9), P.stap(2.3, 0.2), T(3), P.wall(4, 1), P.fanb(11), P.stick(9), T(3, 1), P.tun(8, 0.76), P.sharp(), P.scis(2.1, 0.5), T(3), P.fanu(8, 1.8, 3, 1.2), E));
  L(2, 'Overtime', J(S, P.scis(2.1, 0), P.stap(2.3, 1), T(3), P.glue(11, 4), P.stick(9, 1), T(3, 1), P.fanb(12), P.wall(4.5), P.stap(2.2, 0.7), T(3), P.tun(9, 0.76), P.scis(2.1, 1.3), T(3, 1), P.fanu(8, 1.8, 3), P.glue(11, 4), T(3), P.stick(9), E));
  L(2, 'Corner Office', J(S, P.tun(9, 0.76), P.stap(2.2, 0.5), T(3, 1), P.scis(2.1, 0.2), P.wall(4.5), T(3), P.stick(9, 1), P.glue(11, 4), P.fanu(8, 1.8, 3), T(3, 1), P.fanb(12), P.stap(2.2, 1.6), T(3), P.tun(9, 0.76), P.scis(2.0, 1), T(3), P.stick(9), E));
  L(2, 'The Boss Desk', J(S, P.scis(2.1, 0.3), P.stap(2.2, 0.9), T(3, 1), P.glue(11, 4), P.tun(9, 0.76), T(3), P.wall(4.5, 1), P.fanu(8, 1.8, 3), P.scis(2.0, 1.1), T(3), P.stick(9), P.stap(2.2, 0.1), P.glue(11, 4), T(3, 1), P.fanb(12), P.tun(9, 0.76), P.stap(2.1, 1.5), T(3), P.stick(9, 1), P.scis(2.0, 0.6), E));


  let cache = [];
  function get(i) { if (!cache[i]) cache[i] = build(DEFS[i], i); return cache[i]; }
  function count() { return DEFS.length; }
  return { get, count, WORLDS, DEFS, build };
})();
if (typeof module !== 'undefined') module.exports = Levels;
