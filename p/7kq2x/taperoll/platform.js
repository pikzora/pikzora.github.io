'use strict';
/* Platform adapter: same API for Poki / CrazyGames / local. Never throws. */
const Platform = (function () {
  const P = window.PLATFORM || 'local';
  let muteCb = null, ready = false;
  const withTimeout = (pr, ms, dflt) => new Promise(res => { let done = false; const t = setTimeout(() => { if (!done) { done = true; res(dflt); } }, ms); Promise.resolve(pr).then(v => { if (!done) { done = true; clearTimeout(t); res(v); } }, () => { if (!done) { done = true; clearTimeout(t); res(dflt); } }); });
  const setMute = m => { try { muteCb && muteCb(m); } catch (e) {} };
  const calls = { midgame: 0, rewarded: 0, start: 0, stop: 0, loading: 0 };
  return {
    name: P, calls,
    onMute(cb) { muteCb = cb; },
    async init() {
      try {
        if (P === 'poki' && window.PokiSDK) { await withTimeout(window.PokiSDK.init(), 4000, null); ready = true; }
        else if (P === 'crazygames' && window.CrazyGames) { await withTimeout(window.CrazyGames.SDK.init(), 4000, null); ready = true; }
      } catch (e) {}
    },
    loadingDone() { calls.loading++; try { if (P === 'poki' && window.PokiSDK) window.PokiSDK.gameLoadingFinished(); else if (P === 'crazygames' && ready) window.CrazyGames.SDK.game.loadingStop(); } catch (e) {} },
    gameplayStart() { calls.start++; try { if (P === 'poki' && window.PokiSDK) window.PokiSDK.gameplayStart(); else if (P === 'crazygames' && ready) window.CrazyGames.SDK.game.gameplayStart(); } catch (e) {} },
    gameplayStop() { calls.stop++; try { if (P === 'poki' && window.PokiSDK) window.PokiSDK.gameplayStop(); else if (P === 'crazygames' && ready) window.CrazyGames.SDK.game.gameplayStop(); } catch (e) {} },
    async midgameAd() {
      calls.midgame++;
      try {
        if (P === 'poki' && window.PokiSDK) { await withTimeout(window.PokiSDK.commercialBreak(() => setMute(true)), 90000, null); setMute(false); }
        else if (P === 'crazygames' && ready) {
          await withTimeout(new Promise(res => window.CrazyGames.SDK.ad.requestAd('midgame', { adStarted: () => setMute(true), adFinished: () => { setMute(false); res(); }, adError: () => { setMute(false); res(); } })), 90000, null); setMute(false);
        } else await new Promise(r => setTimeout(r, 200));
      } catch (e) { setMute(false); }
    },
    async rewardedAd() {
      calls.rewarded++;
      try {
        if (P === 'poki' && window.PokiSDK) { const ok = await withTimeout(window.PokiSDK.rewardedBreak(() => setMute(true)), 120000, false); setMute(false); return !!ok; }
        if (P === 'crazygames' && ready) {
          const ok = await withTimeout(new Promise(res => window.CrazyGames.SDK.ad.requestAd('rewarded', { adStarted: () => setMute(true), adFinished: () => res(true), adError: () => res(false) })), 120000, false); setMute(false); return !!ok;
        }
        await new Promise(r => setTimeout(r, 300)); return true;
      } catch (e) { setMute(false); return false; }
    },
    happyTime() { try { if (P === 'crazygames' && ready) window.CrazyGames.SDK.game.happytime(); } catch (e) {} },
    save(k, v) { try { if (P === 'crazygames' && ready) window.CrazyGames.SDK.data.setItem(k, v); } catch (e) {} try { localStorage.setItem(k, v); } catch (e) {} },
    load(k) { let v = null; try { if (P === 'crazygames' && ready) v = window.CrazyGames.SDK.data.getItem(k); } catch (e) {} if (v == null) { try { v = localStorage.getItem(k); } catch (e) {} } return v;}
  };
})();
