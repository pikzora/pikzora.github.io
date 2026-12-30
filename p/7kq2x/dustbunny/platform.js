'use strict';
// Platform adapter: CrazyGames SDK v3 / Poki SDK v2 / local stub. Never throws.
const Platform = (() => {
  const P = window.PLATFORM || 'local';
  const log = (window.__platformLog = []);
  const qs = new URLSearchParams(location.search);
  let capMs = 120000;
  if (P === 'local' && qs.has('adcap')) capMs = +qs.get('adcap') || 0;
  let lastMid = performance.now();
  let adActive = false, playing = false, sdkOk = false;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const withTimeout = (p, ms, def) => Promise.race([p, wait(ms).then(() => def)]);
  const api = { name: P, onAdChange: null };
  function setAd(v) { adActive = v; try { api.onAdChange && api.onAdChange(v); } catch (e) {} }
  const CG = () => (window.CrazyGames && window.CrazyGames.SDK) || null;

  api.init = async function () {
    try {
      if (P === 'crazygames' && CG()) {
        await withTimeout(Promise.resolve(CG().init()), 4000);
        sdkOk = true;
        try { CG().game.loadingStart(); } catch (e) {}
      } else if (P === 'poki' && window.PokiSDK) {
        await withTimeout(new Promise((res) => { try { window.PokiSDK.init().then(res).catch(res); } catch (e) { res(); } }), 4000);
        sdkOk = true;
      }
    } catch (e) {}
    lastMid = performance.now();
    log.push('init:' + P + ':' + sdkOk);
  };
  api.loadingDone = function () {
    try {
      if (P === 'crazygames' && sdkOk) CG().game.loadingStop();
      else if (P === 'poki' && sdkOk) window.PokiSDK.gameLoadingFinished();
    } catch (e) {}
    log.push('loadingDone');
  };
  api.gameplayStart = function () {
    if (playing) return; playing = true;
    try {
      if (P === 'crazygames' && sdkOk) CG().game.gameplayStart();
      else if (P === 'poki' && sdkOk) window.PokiSDK.gameplayStart();
    } catch (e) {}
    log.push('gameplayStart');
  };
  api.gameplayStop = function () {
    if (!playing) return; playing = false;
    try {
      if (P === 'crazygames' && sdkOk) CG().game.gameplayStop();
      else if (P === 'poki' && sdkOk) window.PokiSDK.gameplayStop();
    } catch (e) {}
    log.push('gameplayStop');
  };
  api.happyTime = function () {
    try {
      if (P === 'crazygames' && sdkOk) CG().game.happytime();
      else if (P === 'poki' && sdkOk) window.PokiSDK.happyTime(1);
    } catch (e) {}
    log.push('happyTime');
  };
  api.midgameAd = async function () {
    if (adActive) return false;
    if (performance.now() - lastMid < capMs) { log.push('midgame_skip'); return false; }
    let shown = false;
    setAd(true);
    try {
      if (P === 'crazygames' && sdkOk) {
        shown = await withTimeout(new Promise((res) => {
          CG().ad.requestAd('midgame', { adStarted: () => {}, adFinished: () => res(true), adError: () => res(false) });
        }), 90000, false);
      } else if (P === 'poki' && sdkOk) {
        await withTimeout(window.PokiSDK.commercialBreak(() => {}), 90000, null);
        shown = true;
      } else if (P === 'local') { await wait(250); shown = true; }
    } catch (e) { shown = false; }
    lastMid = performance.now();
    setAd(false);
    log.push('midgame');
    return shown;
  };
  api.rewardedAd = async function () {
    if (adActive) return false;
    let ok = false;
    setAd(true);
    try {
      if (P === 'crazygames' && sdkOk) {
        ok = await withTimeout(new Promise((res) => {
          CG().ad.requestAd('rewarded', { adStarted: () => {}, adFinished: () => res(true), adError: () => res(false) });
        }), 90000, false);
      } else if (P === 'poki' && sdkOk) {
        ok = !!(await withTimeout(window.PokiSDK.rewardedBreak(() => {}), 90000, false));
      } else if (P === 'local') { await wait(300); ok = true; }
    } catch (e) { ok = false; }
    lastMid = performance.now();
    setAd(false);
    log.push('rewarded:' + ok);
    return ok;
  };
  api.save = function (k, v) {
    try { localStorage.setItem(k, v); } catch (e) {}
    try { if (P === 'crazygames' && sdkOk) CG().data.setItem(k, v); } catch (e) {}
  };
  api.load = function (k) {
    try { if (P === 'crazygames' && sdkOk) { const v = CG().data.getItem(k); if (v) return v; } } catch (e) {}
    try { return localStorage.getItem(k); } catch (e) {}
    return null;
  };
  return api;
})();
