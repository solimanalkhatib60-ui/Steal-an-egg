(function () {
  'use strict';

  var sdkReady = false;
  var isCrazy = false;
  var listeners = { pause: [], resume: [] };

  function detectCrazyGamesHost() {
    var cfg = window.GAME_CONFIG || {};
    if (cfg.PLATFORM === 'crazygames') return true;
    return /crazygames\.com/i.test(location.hostname);
  }

  async function init() {
    isCrazy = detectCrazyGamesHost();
    if (!window.CrazyGames || !window.CrazyGames.SDK) {
      return { enabled: false, platform: isCrazy ? 'crazygames' : 'render' };
    }
    try {
      await window.CrazyGames.SDK.init();
      sdkReady = true;
      isCrazy = true;
      if (window.CrazyGames.SDK.game && typeof window.CrazyGames.SDK.game.settings === 'object') {
        // Respect CrazyGames muteAudio setting if present
        if (window.CrazyGames.SDK.game.settings.muteAudio && window.SoundFX) {
          window.SoundFX.setMuted(true);
        }
      }
      return { enabled: true, platform: 'crazygames' };
    } catch (err) {
      console.warn('[CrazyGames] SDK init skipped:', err && err.message ? err.message : err);
      return { enabled: false, platform: isCrazy ? 'crazygames' : 'render' };
    }
  }

  function loadingStart() {
    if (!sdkReady) return;
    try { window.CrazyGames.SDK.game.loadingStart(); } catch (_e) {}
  }

  function loadingStop() {
    if (!sdkReady) return;
    try { window.CrazyGames.SDK.game.loadingStop(); } catch (_e) {}
  }

  function gameplayStart() {
    if (!sdkReady) return;
    try { window.CrazyGames.SDK.game.gameplayStart(); } catch (_e) {}
  }

  function gameplayStop() {
    if (!sdkReady) return;
    try { window.CrazyGames.SDK.game.gameplayStop(); } catch (_e) {}
  }

  function happytime() {
    if (!sdkReady) return;
    try { window.CrazyGames.SDK.game.happytime(); } catch (_e) {}
  }

  function getPlatform() {
    return isCrazy ? 'crazygames' : 'render';
  }

  function toggleFullscreen() {
    var doc = document;
    var el = doc.documentElement;
    if (!doc.fullscreenElement && !doc.webkitFullscreenElement) {
      if (el.requestFullscreen) el.requestFullscreen().catch(function () {});
      else if (el.webkitRequestFullscreen) el.webkitRequestFullscreen();
    } else {
      if (doc.exitFullscreen) doc.exitFullscreen().catch(function () {});
      else if (doc.webkitExitFullscreen) doc.webkitExitFullscreen();
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      gameplayStop();
      listeners.pause.forEach(function (fn) { fn(); });
    } else {
      listeners.resume.forEach(function (fn) { fn(); });
    }
  });

  window.CrazyBridge = {
    init: init,
    loadingStart: loadingStart,
    loadingStop: loadingStop,
    gameplayStart: gameplayStart,
    gameplayStop: gameplayStop,
    happytime: happytime,
    getPlatform: getPlatform,
    toggleFullscreen: toggleFullscreen,
    onPause: function (fn) { listeners.pause.push(fn); },
    onResume: function (fn) { listeners.resume.push(fn); },
  };
})();
