'use strict';
/* AUTOTEST helpers: beam-search bot that finds recorded inputs for every level (also used as validator). */
const Bot = (function () {
  const SimR = (typeof Sim !== 'undefined') ? Sim : require('./sim.js');
  const FR = 5; // frames per decision
  function applyAct(lv, st, act) {
    for (let i = 0; i < FR && st.status === 'run'; i++) {
      SimR.step(lv, st, { down: act !== 0, pressed: act === 2 && i === 0 });
    }
  }
  function solve(lv, opt) {
    opt = opt || {};
    const K = opt.K || 120, clipW = opt.clipW === undefined ? 5 : opt.clipW, maxSteps = opt.maxSteps || 1400;
    let beam = [{ st: SimR.init(lv), parent: null, act: 0, last: 0 }];
    for (let depth = 0; depth < maxSteps; depth++) {
      const cand = new Map();
      for (const n of beam) {
        for (let act = 0; act < 3; act++) {
          const st = SimR.clone(n.st);
          applyAct(lv, st, act);
          if (st.status === 'dead') continue;
          const node = { st, parent: n, act };
          if (st.status === 'won') return finish(node, st, depth);
          const p = st.p;
          let sc = p.x + st.clips * clipW + p.s * (opt.tapeW || 1.5) - (act === n.act ? 0 : 0.02) - (act === 2 ? 0.5 : 0) - (act === 1 && n.st.p.ground ? 0.08 : 0);
          if (opt.clipFocus) sc = st.clips * 400 + p.x;
          node.sc = sc;
          const key = Math.floor(p.x * 3) * 4096 + Math.floor((p.y + 5) * 2) * 8 + (p.ground ? 1 : 0) + (p.ceil ? 2 : 0) + (p.vy < 0 ? 4 : 0) + (st.got << 20) * 0;
          const old = cand.get(key + '_' + st.got);
          if (!old || old.sc < sc) cand.set(key + '_' + st.got, node);
        }
      }
      if (!cand.size) return { ok: false, reason: 'all dead at depth ' + depth + ' x=' + beam[0].st.p.x.toFixed(1) };
      let arr = Array.from(cand.values()).sort((a, b) => b.sc - a.sc);
      if (arr.length > K) {
        // keep best half by score + stratified remainder by x to preserve waiting strategies
        const top = arr.slice(0, K >> 1), rest = arr.slice(K >> 1);
        const step = rest.length / (K - (K >> 1));
        const pick = []; for (let i = 0; i < K - (K >> 1); i++) pick.push(rest[Math.floor(i * step)]);
        arr = top.concat(pick);
      }
      beam = arr;
    }
    return { ok: false, reason: 'timeout x=' + beam[0].st.p.x.toFixed(1) };
  }
  function finish(node, st, depth) {
    const acts = []; for (let n = node; n.parent; n = n.parent) acts.push(n.act);
    acts.reverse();
    return { ok: true, acts, frames: st.f, time: st.t, tape: st.p.s, clips: st.clips, clipCount: 0 };
  }
  // expand acts to per-frame inputs
  function frameInputs(acts) {
    const out = [];
    for (const a of acts) for (let i = 0; i < FR; i++) out.push({ down: a !== 0, pressed: a === 2 && i === 0 });
    return out;
  }
  function verify(lv, acts) { // deterministic replay
    const st = SimR.init(lv);
    for (const inp of frameInputs(acts)) { SimR.step(lv, st, inp); if (st.status !== 'run') break; }
    return st;
  }
  return { solve, frameInputs, verify, FR };
})();
if (typeof module !== 'undefined') module.exports = Bot;
