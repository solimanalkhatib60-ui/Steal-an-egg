(function () {
  'use strict';

  var ctx = null;
  var muted = false;

  function ensureCtx() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(function () {});
    }
    return ctx;
  }

  function tone(freq, dur, type, gainVal, delay, slideTo) {
    if (muted) return;
    var ac = ensureCtx();
    if (!ac) return;
    var now = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal || 0.14, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  window.SoundFX = {
    unlock: function () { ensureCtx(); },
    isMuted: function () { return muted; },
    setMuted: function (m) { muted = !!m; },
    toggleMute: function () { muted = !muted; return muted; },

    click: function () { tone(560, 0.07, 'triangle', 0.1, 0, 720); },
    jump: function () { tone(240, 0.16, 'sine', 0.1, 0, 520); },
    buy: function () {
      tone(523, 0.09, 'triangle', 0.14, 0);
      tone(659, 0.11, 'triangle', 0.14, 0.07);
      tone(784, 0.16, 'triangle', 0.16, 0.14);
    },
    place: function () {
      tone(220, 0.12, 'sine', 0.14, 0, 140);
      tone(440, 0.08, 'triangle', 0.08, 0.06);
    },
    crack: function () {
      tone(880, 0.05, 'square', 0.06, 0, 320);
      tone(620, 0.06, 'sawtooth', 0.05, 0.05, 220);
    },
    hatch: function (rarity) {
      var order = { common: 1, uncommon: 2, rare: 3, epic: 4, legendary: 5, mythical: 6, secret: 7 }[rarity] || 1;
      var notes = order >= 5
        ? [523, 659, 784, 1046, 1318, 1568]
        : order >= 3
        ? [440, 554, 659, 880]
        : [440, 554, 659];
      notes.forEach(function (f, i) {
        tone(f, order >= 5 ? 0.28 : 0.18, order >= 5 ? 'triangle' : 'sine', 0.13, i * 0.08);
      });
    },
    stealGrab: function () {
      tone(300, 0.1, 'sawtooth', 0.12, 0, 460);
      tone(460, 0.12, 'sawtooth', 0.12, 0.09, 620);
    },
    alarm: function () {
      for (var i = 0; i < 3; i++) {
        tone(740, 0.18, 'square', 0.09, i * 0.24, 520);
      }
    },
    catchHit: function () {
      tone(190, 0.18, 'sawtooth', 0.18, 0, 75);
      tone(520, 0.1, 'triangle', 0.1, 0.08, 780);
    },
    stealSuccess: function () {
      [587, 740, 880, 1175].forEach(function (f, i) {
        tone(f, 0.22, 'triangle', 0.15, i * 0.08);
      });
    },
    gate: function (locked) {
      tone(locked ? 320 : 240, 0.14, 'square', 0.09, 0, locked ? 180 : 420);
    },
    shield: function () {
      tone(220, 0.35, 'sine', 0.12, 0, 660);
      tone(440, 0.35, 'triangle', 0.08, 0.05, 880);
    },
    error: function () {
      tone(190, 0.14, 'sawtooth', 0.1, 0, 140);
    },
  };
})();
