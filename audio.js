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


  function noiseBurst(dur, filterFreq, gainVal, delay, qVal, filterType) {
    if (muted) return;
    var ac = ensureCtx();
    if (!ac) return;
    var now = ac.currentTime + (delay || 0);
    var sampleCount = Math.max(1, Math.floor(ac.sampleRate * dur));
    var buf = ac.createBuffer(1, sampleCount, ac.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1);
    }
    var src = ac.createBufferSource();
    src.buffer = buf;
    var filter = ac.createBiquadFilter();
    filter.type = filterType || 'bandpass';
    filter.frequency.setValueAtTime(filterFreq || 900, now);
    filter.Q.setValueAtTime(qVal || 1.6, now);
    var gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal || 0.18, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    src.start(now);
    src.stop(now + dur + 0.02);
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
    monsterRoar: function (monsterName) {
      if (muted) return;
      var n = String(monsterName || '').toLowerCase();
      if (n.indexOf('chicken') !== -1) {
        // Frantic chicken squawk: bawk-bawk-BAWK!
        tone(680, 0.08, 'square', 0.14, 0.00, 980);
        tone(760, 0.08, 'sawtooth', 0.15, 0.09, 1120);
        tone(1180, 0.22, 'sawtooth', 0.20, 0.19, 540);
        noiseBurst(0.18, 2200, 0.08, 0.19, 2.5);
      } else if (n.indexOf('swan') !== -1) {
        // Loud aggressive swan honk + hiss
        tone(420, 0.22, 'sawtooth', 0.18, 0.00, 310);
        tone(490, 0.26, 'square', 0.13, 0.04, 280);
        noiseBurst(0.32, 3000, 0.12, 0.18, 1.8, 'highpass');
      } else if (n.indexOf('scorpion') !== -1 || n.indexOf('pincer') !== -1 || n.indexOf('snapper') !== -1) {
        // Rapid pincer clacks + insect hiss
        tone(950, 0.04, 'square', 0.15, 0.00, 220);
        tone(1100, 0.04, 'square', 0.15, 0.07, 260);
        tone(1250, 0.05, 'square', 0.16, 0.14, 280);
        noiseBurst(0.35, 3800, 0.15, 0.18, 2.2, 'bandpass');
      } else if (n.indexOf('viper') !== -1 || n.indexOf('serpent') !== -1) {
        // Fierce cobra hiss + tail rattle
        noiseBurst(0.45, 4200, 0.20, 0.00, 2.0, 'bandpass');
        noiseBurst(0.28, 2800, 0.16, 0.15, 3.0, 'highpass');
        tone(220, 0.16, 'sawtooth', 0.11, 0.02, 110);
      } else if (n.indexOf('tiger') !== -1 || n.indexOf('stalker') !== -1) {
        // Snarling tiger roar
        tone(180, 0.36, 'sawtooth', 0.22, 0.00, 78);
        tone(240, 0.30, 'triangle', 0.16, 0.02, 95);
        noiseBurst(0.40, 620, 0.22, 0.00, 1.1);
        tone(160, 0.24, 'sawtooth', 0.16, 0.30, 68);
      } else if (n.indexOf('hound') !== -1 || n.indexOf('cerberus') !== -1) {
        // Deep double bark-roar (three-headed beast vibe)
        tone(175, 0.12, 'sawtooth', 0.22, 0.00, 80);
        noiseBurst(0.12, 900, 0.18, 0.00, 1.2);
        tone(145, 0.28, 'sawtooth', 0.24, 0.15, 58);
        noiseBurst(0.28, 700, 0.20, 0.15, 1.0);
      } else if (n.indexOf('yeti') !== -1 || n.indexOf('gorilla') !== -1 || n.indexOf('bruiser') !== -1) {
        // Massive chest-pounding yeti/gorilla roar
        tone(95, 0.09, 'sine', 0.22, 0.00, 48);
        tone(110, 0.09, 'sine', 0.22, 0.11, 52);
        tone(220, 0.48, 'sawtooth', 0.22, 0.18, 72);
        noiseBurst(0.50, 520, 0.22, 0.18, 1.3);
      } else if (n.indexOf('t-rex') !== -1 || n.indexOf('raptor') !== -1 || n.indexOf('sovereign') !== -1 || n.indexOf('dread') !== -1) {
        // Thunderous Jurassic T-Rex bellow
        tone(290, 0.26, 'sawtooth', 0.22, 0.00, 140);
        tone(145, 0.56, 'sawtooth', 0.24, 0.10, 52);
        noiseBurst(0.60, 480, 0.24, 0.04, 0.9);
        tone(820, 0.18, 'square', 0.08, 0.02, 240);
      } else if (n.indexOf('whale') !== -1 || n.indexOf('leviathan') !== -1) {
        // Booming ocean whale horn roar
        tone(120, 0.55, 'triangle', 0.24, 0.00, 62);
        tone(240, 0.48, 'sine', 0.14, 0.04, 98);
        noiseBurst(0.45, 320, 0.14, 0.05, 1.5, 'lowpass');
      } else if (n.indexOf('bull') !== -1) {
        // Angry charging bull snort + bellow
        noiseBurst(0.18, 1100, 0.20, 0.00, 1.4);
        tone(140, 0.42, 'sawtooth', 0.24, 0.10, 75);
        noiseBurst(0.35, 500, 0.16, 0.14, 1.2);
      } else if (n.indexOf('skeleton') !== -1 || n.indexOf('boss') !== -1) {
        // Eerie echoing hollow screech
        tone(560, 0.14, 'square', 0.14, 0.00, 880);
        tone(820, 0.14, 'square', 0.13, 0.12, 420);
        tone(440, 0.36, 'sawtooth', 0.18, 0.24, 150);
        noiseBurst(0.40, 1900, 0.14, 0.20, 2.2);
      } else {
        // Generic powerful monster roar
        tone(165, 0.42, 'sawtooth', 0.22, 0.00, 62);
        noiseBurst(0.42, 650, 0.20, 0.00, 1.1);
      }
    },
  };
})();
