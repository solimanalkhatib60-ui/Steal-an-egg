(function () {
  'use strict';

  var texCache = {};
  var creatureTexCache = {};
  var crackMatCache = {};

  function shadeHex(hex, percent) {
    var num = parseInt((hex || '#cccccc').replace('#', ''), 16);
    var r = Math.min(255, Math.max(0, (num >> 16) + percent));
    var g = Math.min(255, Math.max(0, ((num >> 8) & 0xff) + percent));
    var b = Math.min(255, Math.max(0, (num & 0xff) + percent));
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  // Procedural surface textures for Creatures (fur, scales, feathers, crystal, stone, nebula)
  function getCreatureTexture(baseColor, accentColor, kind) {
    var key = baseColor + '|' + accentColor + '|' + kind;
    if (creatureTexCache[key]) return creatureTexCache[key];

    var c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    var ctx = c.getContext('2d');
    var grad = ctx.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, shadeHex(baseColor, 18));
    grad.addColorStop(1, shadeHex(baseColor, -22));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);

    ctx.strokeStyle = accentColor;
    ctx.fillStyle = accentColor;
    var i, x, y;
    if (kind === 'scales') {
      ctx.globalAlpha = 0.28;
      ctx.lineWidth = 2;
      for (y = 0; y < 140; y += 16) {
        for (x = (Math.floor(y / 16) % 2) * 10; x < 140; x += 20) {
          ctx.beginPath();
          ctx.arc(x, y, 10, 0, Math.PI);
          ctx.stroke();
        }
      }
    } else if (kind === 'feathers') {
      ctx.globalAlpha = 0.26;
      for (y = 0; y < 128; y += 18) {
        for (x = (Math.floor(y / 18) % 2) * 14; x < 128; x += 28) {
          ctx.beginPath();
          ctx.ellipse(x, y, 10, 14, 0, 0, Math.PI);
          ctx.fill();
        }
      }
    } else if (kind === 'fur') {
      ctx.globalAlpha = 0.2;
      ctx.lineWidth = 2;
      for (i = 0; i < 65; i++) {
        x = (i * 37) % 128;
        y = (i * 53) % 128;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + ((i % 2) ? 4 : -4), y + 12);
        ctx.stroke();
      }
    } else if (kind === 'crystal') {
      ctx.globalAlpha = 0.28;
      for (i = 0; i < 12; i++) {
        x = (i * 43) % 128;
        y = (i * 61) % 128;
        ctx.beginPath();
        ctx.moveTo(x, y - 16);
        ctx.lineTo(x + 14, y);
        ctx.lineTo(x, y + 16);
        ctx.lineTo(x - 14, y);
        ctx.closePath();
        ctx.fill();
      }
    } else if (kind === 'nebula') {
      ctx.globalAlpha = 0.4;
      var g = ctx.createRadialGradient(64, 64, 6, 64, 64, 68);
      g.addColorStop(0, accentColor);
      g.addColorStop(1, 'transparent');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      ctx.fillStyle = '#ffffff';
      for (i = 0; i < 28; i++) {
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.arc((i * 41) % 128, (i * 79) % 128, (i % 2) + 0.9, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      // stone
      ctx.globalAlpha = 0.22;
      for (i = 0; i < 18; i++) {
        x = (i * 29) % 128;
        y = (i * 47) % 128;
        ctx.fillRect(x, y, 8 + (i % 6), 6 + (i % 5));
      }
    }
    ctx.globalAlpha = 1;

    var tex = new THREE.CanvasTexture(c);
    tex.needsUpdate = true;
    creatureTexCache[key] = tex;
    return tex;
  }

  function getEggTexture(eggDef) {
    if (texCache[eggDef.id]) return texCache[eggDef.id];
    var canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    var ctx = canvas.getContext('2d');

    var grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, shadeHex(eggDef.color, 20));
    grad.addColorStop(0.55, eggDef.color);
    grad.addColorStop(1, shadeHex(eggDef.color, -28));
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.fillStyle = eggDef.accent;
    ctx.strokeStyle = eggDef.accent;
    var i, x, y, r;

    switch (eggDef.pattern) {
      case 'speckle':
        for (i = 0; i < 38; i++) {
          x = (i * 59) % 256; y = (i * 97 + 16) % 256; r = 4 + (i % 6) * 2.2;
          ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
        }
        break;
      case 'stripe':
        ctx.lineWidth = 10;
        for (y = 22; y < 256; y += 36) {
          ctx.beginPath(); ctx.moveTo(0, y);
          for (x = 0; x <= 256; x += 32) ctx.lineTo(x, y + (x % 64 === 0 ? 12 : -12));
          ctx.stroke();
        }
        break;
      case 'swirl':
        ctx.lineWidth = 9;
        for (i = 0; i < 5; i++) {
          ctx.beginPath(); ctx.arc(128, 128, 22 + i * 24, i * 0.7, i * 0.7 + Math.PI * 1.4); ctx.stroke();
        }
        break;
      case 'scales':
        ctx.lineWidth = 4;
        for (y = 0; y < 280; y += 28) {
          for (x = (Math.floor(y / 28) % 2) * 18; x < 280; x += 36) {
            ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI);
            ctx.globalAlpha = 0.48; ctx.fill(); ctx.globalAlpha = 1; ctx.stroke();
          }
        }
        break;
      case 'rune':
        ctx.lineWidth = 6;
        for (i = 0; i < 4; i++) {
          x = 32 + i * 64;
          ctx.strokeRect(x - 16, 86, 32, 84);
          ctx.beginPath(); ctx.moveTo(x - 16, 128); ctx.lineTo(x + 16, 128);
          ctx.moveTo(x, 86); ctx.lineTo(x, 170); ctx.stroke();
        }
        break;
      case 'galaxy':
        var g = ctx.createRadialGradient(128, 128, 10, 128, 128, 145);
        g.addColorStop(0, eggDef.accent); g.addColorStop(0.55, shadeHex(eggDef.color, 18)); g.addColorStop(1, '#090d16');
        ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
        ctx.fillStyle = '#ffffff';
        for (i = 0; i < 75; i++) {
          ctx.globalAlpha = 0.4 + (i % 6) * 0.1;
          ctx.beginPath(); ctx.arc((i * 73) % 256, (i * 131) % 256, (i % 3) + 1.2, 0, Math.PI * 2); ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      case 'crack':
        ctx.lineWidth = 7;
        for (i = 0; i < 6; i++) {
          x = (i * 44 + 12) % 256;
          ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 18, 68); ctx.lineTo(x - 10, 140); ctx.lineTo(x + 16, 200); ctx.lineTo(x, 256); ctx.stroke();
        }
        break;
      case 'crystal':
        for (i = 0; i < 16; i++) {
          ctx.globalAlpha = 0.45 + (i % 3) * 0.16;
          x = (i * 49) % 256; y = (i * 67) % 256;
          ctx.beginPath(); ctx.moveTo(x, y - 28); ctx.lineTo(x + 22, y); ctx.lineTo(x, y + 32); ctx.lineTo(x - 22, y); ctx.closePath(); ctx.fill();
        }
        ctx.globalAlpha = 1;
        break;
      case 'ring':
        ctx.fillRect(0, 54, 256, 14);
        ctx.fillRect(0, 120, 256, 16);
        ctx.fillRect(0, 186, 256, 14);
        break;
    }

    var tex = new THREE.CanvasTexture(canvas);
    texCache[eggDef.id] = tex;
    return tex;
  }

  function makeEggSprite(text, bg, color) {
    var canvas = document.createElement('canvas');
    canvas.width = 280;
    canvas.height = 68;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = bg || 'rgba(15,23,42,0.88)';
    roundRect(ctx, 6, 6, 268, 56, 16);
    ctx.fill();
    ctx.strokeStyle = color || '#ffffff';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = color || '#ffffff';
    ctx.font = 'bold 24px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 140, 35);
    var tex = new THREE.CanvasTexture(canvas);
    var mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    var spr = new THREE.Sprite(mat);
    spr.scale.set(3.1, 0.76, 1);
    return spr;
  }

  // PROGRESSIVE 6-TIER 3D EGG SCULPTING (Lv.1 → Lv.120+!)
  function createEggMesh(eggDef, scale) {
    var group = new THREE.Group();
    var s = scale || 1.0;
    var vt = eggDef.visualTier || 1;
    var rar = window.GameCatalog.RARITIES[eggDef.rarity] || window.GameCatalog.RARITIES.common;
    var tex = getEggTexture(eggDef);

    // Sculpted egg profile using LatheGeometry for authentic tapered egg curve!
    var pts = [];
    for (var i = 0; i <= 14; i++) {
      var t = i / 14;
      var ang = t * Math.PI;
      var taper = 1.0 - 0.24 * Math.pow(t, 1.35);
      if (eggDef.shape === 'round') taper = 1.0 - 0.08 * t;
      if (eggDef.shape === 'tall') taper = 0.88 - 0.26 * t;
      var rad = Math.sin(ang) * 0.82 * taper;
      var yy = (1 - Math.cos(ang)) * (eggDef.shape === 'tall' ? 1.12 : 0.98);
      pts.push(new THREE.Vector2(Math.max(0.01, rad), yy));
    }
    var eggGeo = eggDef.shape === 'crystal'
      ? new THREE.OctahedronGeometry(0.84, 1)
      : new THREE.LatheGeometry(pts, 20);
    if (typeof eggGeo.computeBoundingBox === 'function') eggGeo.computeBoundingBox();
    if (typeof eggGeo.computeBoundingSphere === 'function') eggGeo.computeBoundingSphere();

    var mat = new THREE.MeshStandardMaterial({
      map: tex,
      roughness: vt >= 4 ? 0.2 : 0.36,
      metalness: vt >= 5 ? 0.55 : vt >= 3 ? 0.32 : 0.08,
      emissive: new THREE.Color(eggDef.accent),
      emissiveIntensity: vt >= 6 ? 0.48 : vt >= 4 ? 0.28 : vt >= 2 ? 0.12 : 0.03,
    });
    var shell = new THREE.Mesh(eggGeo, mat);
    if (eggDef.shape === 'crystal') {
      shell.scale.set(0.92, 1.32, 0.92);
      shell.position.y = 1.05;
    } else {
      shell.position.y = 0.1;
    }
    shell.castShadow = true;
    shell.receiveShadow = true;
    group.add(shell);

    var accentMat = new THREE.MeshStandardMaterial({
      color: rar.color,
      emissive: rar.color,
      emissiveIntensity: vt >= 4 ? 0.6 : 0.25,
      metalness: 0.72,
      roughness: 0.22,
    });

    // Tier 1+: Nest Cushion Ring
    var nest = new THREE.Mesh(
      new THREE.TorusGeometry(0.68, 0.14, 8, 18),
      new THREE.MeshStandardMaterial({ color: vt >= 4 ? '#f59e0b' : '#92400e', roughness: 0.6 })
    );
    nest.rotation.x = Math.PI / 2;
    nest.position.y = 0.16;
    group.add(nest);

    // Tier 2+: Sculpted Waist Collar Ring
    if (vt >= 2) {
      var collar = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.065, 8, 22), accentMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.y = 0.92;
      group.add(collar);
    }

    // Tier 3+: Crystal Side Fins
    if (vt >= 3) {
      for (var f = 0; f < 4; f++) {
        var fa = (f / 4) * Math.PI * 2;
        var fin = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.68, 5), accentMat);
        fin.position.set(Math.cos(fa) * 0.82, 0.75, Math.sin(fa) * 0.82);
        fin.rotation.z = -Math.cos(fa) * 0.55;
        fin.rotation.x = Math.sin(fa) * 0.55;
        group.add(fin);
      }
    }

    // Tier 4+: Royal Crown / Crest
    if (vt >= 4) {
      var crownRing = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.075, 8, 18), accentMat);
      crownRing.rotation.x = Math.PI / 2;
      crownRing.position.y = 2.08;
      group.add(crownRing);
      var spikes = vt >= 5 ? 6 : 4;
      for (var c = 0; c < spikes; c++) {
        var ca = (c / spikes) * Math.PI * 2;
        var sp = new THREE.Mesh(new THREE.ConeGeometry(0.1, vt >= 5 ? 0.44 : 0.3, 5), accentMat);
        sp.position.set(Math.cos(ca) * 0.42, 2.26, Math.sin(ca) * 0.42);
        group.add(sp);
      }
    }

    // Dynamic FX Group (rings, orbiting prism shards, cosmic halo)
    var fxGroup = new THREE.Group();
    fxGroup.position.y = 1.1;
    if (vt >= 2) {
      var rMat = new THREE.MeshBasicMaterial({ color: rar.glow, transparent: true, opacity: 0.75 });
      var r1 = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 8, 28), rMat);
      r1.rotation.x = Math.PI / 2.4;
      fxGroup.add(r1);
    }
    if (vt >= 4) {
      var r2 = new THREE.Mesh(
        new THREE.TorusGeometry(1.36, 0.045, 8, 28),
        new THREE.MeshBasicMaterial({ color: eggDef.accent, transparent: true, opacity: 0.72 })
      );
      r2.rotation.y = Math.PI / 2.2;
      r2.rotation.x = 0.5;
      fxGroup.add(r2);
    }
    if (vt >= 5) {
      var count = vt >= 6 ? 6 : 4;
      var shMat = new THREE.MeshBasicMaterial({ color: vt >= 6 ? '#2dd4bf' : '#fde047' });
      for (var k = 0; k < count; k++) {
        var ka = (k / count) * Math.PI * 2;
        var sh = new THREE.Mesh(new THREE.OctahedronGeometry(0.16, 0), shMat);
        sh.position.set(Math.cos(ka) * 1.4, Math.sin(k * 1.7) * 0.38, Math.sin(ka) * 1.4);
        fxGroup.add(sh);
      }
    }
    if (vt >= 6) {
      var aura = new THREE.Mesh(
        new THREE.SphereGeometry(1.35, 16, 12),
        new THREE.MeshBasicMaterial({ color: rar.color, transparent: true, opacity: 0.16, depthWrite: false })
      );
      fxGroup.add(aura);
    }
    group.add(fxGroup);

    // Cracks (gradually revealed while hatching)
    var cracks = new THREE.Group();
    cracks.position.y = 1.05;
    if (!crackMatCache.dark) crackMatCache.dark = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    for (var cr = 0; cr < 5; cr++) {
      var cm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.58, 0.06), crackMatCache.dark);
      var angC = cr * 1.25 + 0.2;
      cm.position.set(Math.cos(angC) * 0.7, cr % 2 === 0 ? 0.18 : -0.18, Math.sin(angC) * 0.7);
      cm.rotation.z = cr % 2 === 0 ? 0.45 : -0.45;
      cm.visible = false;
      cracks.add(cm);
    }
    group.add(cracks);

    group.scale.setScalar(s);
    group.frustumCulled = false;
    group.traverse(function (ch) {
      ch.frustumCulled = false;
      if (ch.isMesh && ch.geometry && typeof ch.geometry.computeBoundingSphere === 'function') {
        ch.geometry.computeBoundingSphere();
      }
    });
    group.userData = { eggDef: eggDef, shell: shell, fxGroup: fxGroup, cracks: cracks };
    return group;
  }

  // Helper: Expressive glossy layered eyes with white sclera, dark pupil & highlight dot
  function addStylizedEyes(parent, cx, cy, cz, spread, eyeSize) {
    var r = eyeSize || 0.12;
    var scleraMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });
    var pupilMat = new THREE.MeshBasicMaterial({ color: '#0f172a' });
    [-spread, spread].forEach(function (ox) {
      var s = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), scleraMat);
      s.position.set(cx + ox, cy, cz);
      var p = new THREE.Mesh(new THREE.SphereGeometry(r * 0.62, 8, 8), pupilMat);
      p.position.set(cx + ox, cy - r * 0.05, cz + r * 0.52);
      var h = new THREE.Mesh(new THREE.SphereGeometry(r * 0.24, 6, 6), scleraMat);
      h.position.set(cx + ox + r * 0.22, cy + r * 0.25, cz + r * 0.88);
      parent.add(s, p, h);
    });
  }

  function addQuadLegs(body, mat, pawMat, xSpread, zFront, zBack, legH, legR) {
    [[ -xSpread, zFront ], [ xSpread, zFront ], [ -xSpread, zBack ], [ xSpread, zBack ]].forEach(function (pos, idx) {
      var leg = new THREE.Mesh(new THREE.CapsuleGeometry(legR, legH * 0.65, 5, 8), mat);
      leg.position.set(pos[0], legH * 0.58, pos[1]);
      leg.castShadow = true;
      leg.name = 'leg' + idx;
      var paw = new THREE.Mesh(new THREE.SphereGeometry(legR * 1.18, 8, 8), pawMat);
      paw.scale.set(1.0, 0.55, 1.3);
      paw.position.set(pos[0], legR * 0.55, pos[1] + legR * 0.45);
      body.add(leg, paw);
    });
  }

  function addFeatheredWing(parent, side, mat, accentMat, span, y, z) {
    var wg = new THREE.Group();
    wg.position.set(side * 0.52, y, z);
    for (var i = 0; i < 3; i++) {
      var blade = new THREE.Mesh(new THREE.BoxGeometry(span * (1 - i * 0.18), 0.1, 0.34), i === 0 ? mat : accentMat);
      blade.position.set(side * (span * 0.48 - i * 0.08), -i * 0.08, -i * 0.22);
      blade.rotation.y = side * (-0.12 - i * 0.18);
      blade.castShadow = true;
      wg.add(blade);
    }
    wg.name = side < 0 ? 'wingL' : 'wingR';
    parent.add(wg);
  }

  // 12 COMPLETE STYLIZED MULTI-PART CREATURE RIGS (108 unique species!)
  function createCreatureMesh(crDef, customScale) {
    var group = new THREE.Group();
    var pTex = getCreatureTexture(crDef.primary, crDef.accent, crDef.texture || 'fur');
    var rar = window.GameCatalog.RARITIES[crDef.rarity] || window.GameCatalog.RARITIES.common;

    var pMat = new THREE.MeshLambertMaterial({ color: crDef.primary || '#ffffff', map: pTex, side: THREE.DoubleSide });
    var sMat = new THREE.MeshLambertMaterial({ color: crDef.secondary || '#e2e8f0', side: THREE.DoubleSide });
    var aMat = new THREE.MeshLambertMaterial({ color: crDef.accent || '#facc15', emissive: crDef.accent || '#facc15', emissiveIntensity: rar.fxTier >= 4 ? 0.45 : rar.fxTier >= 2 ? 0.22 : 0.08, side: THREE.DoubleSide });

    var body = new THREE.Group();
    group.add(body);
    var fam = crDef.family || 'fox_canine';

    if (fam === 'fox_canine') {
      var torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.92, 8, 12), pMat);
      torso.rotation.x = Math.PI / 2; torso.position.set(0, 0.85, 0); torso.castShadow = true;
      body.add(torso);
      var chest = new THREE.Mesh(new THREE.SphereGeometry(0.4, 12, 10), sMat);
      chest.position.set(0, 0.92, 0.55); body.add(chest);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 12), pMat);
      head.position.set(0, 1.32, 0.78); head.castShadow = true; body.add(head);
      var snout = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.46, 8), sMat);
      snout.rotation.x = Math.PI / 2; snout.position.set(0, 1.24, 1.22); body.add(snout);
      [-0.24, 0.24].forEach(function (ox) {
        var ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.52, 6), sMat);
        ear.position.set(ox, 1.76, 0.72); ear.rotation.z = ox < 0 ? 0.22 : -0.22; body.add(ear);
      });
      var tail = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.75, 6, 10), pMat);
      tail.position.set(0, 1.15, -0.95); tail.rotation.x = -0.85; body.add(tail);
      var tailTip = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 8), aMat);
      tailTip.position.set(0, 1.48, -1.28); body.add(tailTip);
      addQuadLegs(body, pMat, sMat, 0.28, 0.45, -0.45, 0.65, 0.12);
      addStylizedEyes(body, 0, 1.38, 1.12, 0.18, 0.11);
    } else if (fam === 'feline_panther') {
      var ft = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.12, 8, 12), pMat);
      ft.rotation.x = Math.PI / 2; ft.position.set(0, 0.88, 0); ft.castShadow = true; body.add(ft);
      var fh = new THREE.Mesh(new THREE.SphereGeometry(0.44, 14, 12), pMat);
      fh.scale.set(1.08, 0.96, 1.0); fh.position.set(0, 1.25, 0.82); fh.castShadow = true; body.add(fh);
      var muzzle = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 8), sMat);
      muzzle.scale.set(1.2, 0.75, 1.0); muzzle.position.set(0, 1.12, 1.18); body.add(muzzle);
      [-0.28, 0.28].forEach(function (ox) {
        var ear = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.34, 5), sMat);
        ear.position.set(ox, 1.65, 0.76); body.add(ear);
      });
      var whip = new THREE.Mesh(new THREE.CapsuleGeometry(0.1, 1.1, 6, 8), sMat);
      whip.position.set(0, 1.12, -1.0); whip.rotation.x = -0.7; body.add(whip);
      addQuadLegs(body, pMat, sMat, 0.28, 0.5, -0.5, 0.68, 0.12);
      addStylizedEyes(body, 0, 1.32, 1.18, 0.19, 0.11);
    } else if (fam === 'bird_raptor') {
      var bt = new THREE.Mesh(new THREE.SphereGeometry(0.56, 14, 12), pMat);
      bt.scale.set(0.88, 1.12, 1.08); bt.position.set(0, 1.12, 0); bt.castShadow = true; body.add(bt);
      var bh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), pMat);
      bh.position.set(0, 1.68, 0.32); body.add(bh);
      var beak = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), aMat);
      beak.rotation.x = Math.PI / 1.9; beak.position.set(0, 1.62, 0.72); body.add(beak);
      var crest = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.48, 5), aMat);
      crest.position.set(0, 2.08, 0.18); crest.rotation.x = -0.4; body.add(crest);
      var tailFan = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.08, 0.65), sMat);
      tailFan.position.set(0, 0.92, -0.75); tailFan.rotation.x = -0.35; body.add(tailFan);
      [-0.22, 0.22].forEach(function (ox) {
        var leg = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.05, 0.65, 6), aMat);
        leg.position.set(ox, 0.34, 0.05); body.add(leg);
      });
      addFeatheredWing(body, -1, sMat, aMat, 1.25, 1.28, 0);
      addFeatheredWing(body, 1, sMat, aMat, 1.25, 1.28, 0);
      addStylizedEyes(body, 0, 1.74, 0.62, 0.16, 0.09);
    } else if (fam === 'dragon_wyvern') {
      var dt = new THREE.Mesh(new THREE.CapsuleGeometry(0.48, 1.0, 8, 12), pMat);
      dt.rotation.x = Math.PI / 2.2; dt.position.set(0, 1.02, 0); dt.castShadow = true; body.add(dt);
      var neck = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.68, 6, 8), pMat);
      neck.position.set(0, 1.48, 0.58); neck.rotation.x = 0.45; body.add(neck);
      var dh = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.72), pMat);
      dh.position.set(0, 1.88, 0.85); body.add(dh);
      [-0.22, 0.22].forEach(function (ox) {
        var h = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.55, 6), aMat);
        h.position.set(ox, 2.22, 0.65); h.rotation.x = -0.5; body.add(h);
      });
      var dTail = new THREE.Mesh(new THREE.ConeGeometry(0.22, 1.3, 8), sMat);
      dTail.rotation.x = -Math.PI / 1.8; dTail.position.set(0, 0.85, -1.15); body.add(dTail);
      addQuadLegs(body, pMat, sMat, 0.34, 0.42, -0.42, 0.72, 0.14);
      addFeatheredWing(body, -1, sMat, aMat, 1.55, 1.42, -0.05);
      addFeatheredWing(body, 1, sMat, aMat, 1.55, 1.42, -0.05);
      addStylizedEyes(body, 0, 1.94, 1.2, 0.2, 0.09);
    } else if (fam === 'turtle_beetle') {
      var dome = new THREE.Mesh(new THREE.SphereGeometry(0.84, 14, 10, 0, Math.PI * 2, 0, Math.PI / 2), pMat);
      dome.position.set(0, 0.55, 0); dome.castShadow = true; body.add(dome);
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.12, 8, 18), sMat);
      rim.rotation.x = Math.PI / 2; rim.position.y = 0.55; body.add(rim);
      var th = new THREE.Mesh(new THREE.SphereGeometry(0.38, 12, 10), sMat);
      th.position.set(0, 0.72, 0.92); body.add(th);
      var horn = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.46, 6), aMat);
      horn.rotation.x = 0.6; horn.position.set(0, 1.0, 1.15); body.add(horn);
      addQuadLegs(body, sMat, aMat, 0.55, 0.48, -0.48, 0.48, 0.18);
      addStylizedEyes(body, 0, 0.8, 1.22, 0.16, 0.09);
    } else if (fam === 'serpent_eel') {
      for (var s = 0; s < 6; s++) {
        var seg = new THREE.Mesh(new THREE.SphereGeometry(0.38 - s * 0.04, 12, 10), s % 2 === 0 ? pMat : sMat);
        seg.position.set(Math.sin(s * 0.85) * 0.34, 0.62 + Math.max(0, 2 - s) * 0.25, 0.75 - s * 0.38);
        seg.castShadow = true; body.add(seg);
      }
      var hood = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.72, 0.14), aMat);
      hood.position.set(0, 1.18, 0.62); body.add(hood);
      addStylizedEyes(body, 0, 1.28, 1.06, 0.18, 0.09);
    } else if (fam === 'golem_titan') {
      var gt = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), pMat);
      gt.position.set(0, 1.28, 0); gt.castShadow = true; body.add(gt);
      var core = new THREE.Mesh(new THREE.OctahedronGeometry(0.28, 0), aMat);
      core.position.set(0, 1.28, 0.72); body.add(core);
      [-0.95, 0.95].forEach(function (ox) {
        var pauldron = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.45, 0.55), sMat);
        pauldron.position.set(ox, 1.65, 0); body.add(pauldron);
        var fist = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.92, 0.45), pMat);
        fist.position.set(ox * 1.05, 0.92, 0.15); fist.castShadow = true; body.add(fist);
      });
      [-0.4, 0.4].forEach(function (ox) {
        var leg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.68, 0.46), sMat);
        leg.position.set(ox, 0.34, 0); body.add(leg);
      });
      addStylizedEyes(body, 0, 1.56, 0.68, 0.22, 0.1);
    } else if (fam === 'jelly_aqua') {
      var bell = new THREE.Mesh(new THREE.SphereGeometry(0.74, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), pMat);
      bell.position.set(0, 1.28, 0); body.add(bell);
      var jCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), aMat);
      jCore.position.set(0, 1.18, 0); body.add(jCore);
      for (var t = 0; t < 6; t++) {
        var ta = (t / 6) * Math.PI * 2;
        var tent = new THREE.Mesh(new THREE.CapsuleGeometry(0.08, 0.85, 4, 6), t % 2 === 0 ? sMat : aMat);
        tent.position.set(Math.cos(ta) * 0.42, 0.65, Math.sin(ta) * 0.42);
        body.add(tent);
      }
      addStylizedEyes(body, 0, 1.38, 0.66, 0.22, 0.1);
    } else if (fam === 'griffin_sphinx') {
      var grt = new THREE.Mesh(new THREE.CapsuleGeometry(0.46, 1.0, 8, 12), pMat);
      grt.rotation.x = Math.PI / 2; grt.position.set(0, 0.9, 0); grt.castShadow = true; body.add(grt);
      var mantle = new THREE.Mesh(new THREE.SphereGeometry(0.54, 12, 10), sMat);
      mantle.position.set(0, 1.15, 0.48); body.add(mantle);
      var grh = new THREE.Mesh(new THREE.SphereGeometry(0.42, 12, 10), sMat);
      grh.position.set(0, 1.55, 0.78); body.add(grh);
      var gBeak = new THREE.Mesh(new THREE.ConeGeometry(0.16, 0.44, 6), aMat);
      gBeak.rotation.x = Math.PI / 2; gBeak.position.set(0, 1.48, 1.22); body.add(gBeak);
      addQuadLegs(body, pMat, aMat, 0.32, 0.48, -0.48, 0.68, 0.13);
      addFeatheredWing(body, -1, sMat, aMat, 1.4, 1.32, 0.1);
      addFeatheredWing(body, 1, sMat, aMat, 1.4, 1.32, 0.1);
      addStylizedEyes(body, 0, 1.62, 1.12, 0.18, 0.1);
    } else if (fam === 'deer_stag') {
      var dst = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 1.05, 8, 12), pMat);
      dst.rotation.x = Math.PI / 2; dst.position.set(0, 1.18, 0); dst.castShadow = true; body.add(dst);
      var dNeck = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.28, 0.8, 8), sMat);
      dNeck.position.set(0, 1.62, 0.65); dNeck.rotation.x = 0.25; body.add(dNeck);
      var dHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), pMat);
      dHead.scale.set(0.9, 0.88, 1.25); dHead.position.set(0, 2.02, 0.86); body.add(dHead);
      // Branching Antlers!
      [-0.22, 0.22].forEach(function (ox) {
        var main = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.85, 6), aMat);
        main.position.set(ox * 1.4, 2.48, 0.72); main.rotation.z = ox < 0 ? 0.35 : -0.35; body.add(main);
        var branch = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.04, 0.42, 5), aMat);
        branch.position.set(ox * 2.1, 2.62, 0.85); branch.rotation.z = ox < 0 ? -0.4 : 0.4; body.add(branch);
      });
      addQuadLegs(body, pMat, sMat, 0.28, 0.48, -0.48, 0.98, 0.09);
      addStylizedEyes(body, 0, 2.08, 1.14, 0.16, 0.08);
    } else if (fam === 'moth_fairy') {
      var mBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.82, 8, 10), pMat);
      mBody.position.set(0, 1.2, 0); body.add(mBody);
      var mHead = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 10), sMat);
      mHead.position.set(0, 1.75, 0.15); body.add(mHead);
      [-0.18, 0.18].forEach(function (ox) {
        var ant = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.48, 5), aMat);
        ant.position.set(ox, 2.18, 0.22); ant.rotation.z = ox < 0 ? 0.35 : -0.35; body.add(ant);
      });
      addFeatheredWing(body, -1, pMat, aMat, 1.45, 1.38, -0.1);
      addFeatheredWing(body, 1, pMat, aMat, 1.45, 1.38, -0.1);
      addStylizedEyes(body, 0, 1.78, 0.42, 0.14, 0.09);
    } else {
      // celestial_seraph
      var cBody = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 1), pMat);
      cBody.scale.set(0.85, 1.32, 0.85); cBody.position.set(0, 1.42, 0); cBody.castShadow = true; body.add(cBody);
      var cHead = new THREE.Mesh(new THREE.SphereGeometry(0.34, 12, 10), sMat);
      cHead.position.set(0, 2.15, 0.1); body.add(cHead);
      var halo = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.06, 8, 22), aMat);
      halo.rotation.x = Math.PI / 2; halo.position.set(0, 2.65, 0.08); halo.name = 'halo'; body.add(halo);
      var ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.055, 8, 26), aMat);
      ring.rotation.x = Math.PI / 2.2; ring.position.y = 1.42; ring.name = 'auraRing'; body.add(ring);
      addFeatheredWing(body, -1, sMat, aMat, 1.55, 1.65, -0.15);
      addFeatheredWing(body, 1, sMat, aMat, 1.55, 1.65, -0.15);
      addStylizedEyes(body, 0, 2.18, 0.42, 0.14, 0.09);
    }

    // Rarity pedestal ring for Epic+
    if (rar.fxTier >= 3) {
      var rRing = new THREE.Mesh(
        new THREE.TorusGeometry(1.05, 0.055, 8, 24),
        new THREE.MeshBasicMaterial({ color: rar.color, transparent: true, opacity: 0.72 })
      );
      rRing.rotation.x = Math.PI / 2;
      rRing.position.y = 0.1;
      group.add(rRing);
    }

    var finalScale = (customScale || 1) * Math.min(1.45, Math.max(0.76, (crDef.scale || 1) * 0.72));
    group.scale.setScalar(finalScale);
    group.visible = true;
    group.frustumCulled = false;
    group.renderOrder = 3;
    group.traverse(function (ch) {
      ch.visible = true;
      ch.frustumCulled = false;
      if (ch.isMesh) {
        ch.renderOrder = 3;
        if (ch.geometry && typeof ch.geometry.computeBoundingSphere === 'function') {
          ch.geometry.computeBoundingSphere();
        }
        if (ch.material && !ch.material.transparent) {
          ch.material.side = THREE.DoubleSide;
          ch.material.depthWrite = true;
          ch.material.colorWrite = true;
          ch.material.opacity = 1.0;
          ch.material.needsUpdate = true;
        }
      }
    });
    group.userData = { creatureDef: crDef, body: body };
    return group;
  }

  // REAL ARTICULATED HIERARCHICAL SKELETAL PLAYER RIG (zero sliding, feet touch y=0!)
  function createPlayerAvatar(name, color, isLocal, gender) {
    var isGirl = gender === 'girl';
    var root = new THREE.Group();
    var shirtColor = isGirl ? (color === '#3b82f6' ? '#ec4899' : (color || '#ec4899')) : (color || '#3b82f6');
    var shirtMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.36 });
    var skinMat = new THREE.MeshStandardMaterial({ color: '#fde68a', roughness: 0.48 });
    var pantsMat = new THREE.MeshStandardMaterial({ color: isGirl ? '#312e81' : '#1e293b', roughness: 0.55 });
    var shoeMat = new THREE.MeshStandardMaterial({ color: isGirl ? '#f472b6' : '#f8fafc', roughness: 0.42 });
    var hairMat = new THREE.MeshStandardMaterial({ color: isGirl ? '#4c1d95' : (isLocal ? '#78350f' : '#0f172a'), roughness: 0.62 });

    // Pelvis / Hips root pivot (y = 0.96 so feet rest cleanly on y = 0!)
    var hips = new THREE.Group();
    hips.position.y = 0.96;
    root.add(hips);

    var pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.3, 0.48), pantsMat);
    pelvis.position.y = 0.02; pelvis.castShadow = true; hips.add(pelvis);

    // Spine / Upper Torso pivot
    var spine = new THREE.Group();
    spine.position.y = 0.16;
    hips.add(spine);

    var torso = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.92, 0.52), shirtMat);
    torso.position.y = 0.46; torso.castShadow = true; spine.add(torso);

    // Backpack accent for clear running silhouette
    var pack = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.62, 0.24), new THREE.MeshStandardMaterial({ color: '#fbbf24', roughness: 0.45 }));
    pack.position.set(0, 0.48, -0.34); pack.castShadow = true; spine.add(pack);

    // Neck & Head pivot
    var headPivot = new THREE.Group();
    headPivot.position.y = 0.96;
    spine.add(headPivot);

    var head = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.72), skinMat);
    head.position.y = 0.38; head.castShadow = true; headPivot.add(head);
    var hair = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.26, 0.76), hairMat);
    hair.position.y = 0.68; headPivot.add(hair);
    if (isGirl) {
      // Cute long side locks, ponytail & bright bow!
      var sideL = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.74, 0.42), hairMat);
      sideL.position.set(-0.34, 0.34, -0.1);
      var sideR = sideL.clone(); sideR.position.x = 0.34;
      var pony = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.46, 5, 8), hairMat);
      pony.position.set(0, 0.42, -0.46); pony.rotation.x = 0.45;
      var bowMat = new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#db2777', emissiveIntensity: 0.25 });
      var bowL = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.16, 0.12), bowMat);
      bowL.position.set(-0.14, 0.84, -0.05); bowL.rotation.z = 0.3;
      var bowR = bowL.clone(); bowR.position.x = 0.14; bowR.rotation.z = -0.3;
      var bowC = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 8), new THREE.MeshStandardMaterial({ color: '#fde047' }));
      bowC.position.set(0, 0.84, -0.04);
      var cheekMat = new THREE.MeshBasicMaterial({ color: '#fb7185', transparent: true, opacity: 0.55 });
      var chL = new THREE.Mesh(new THREE.CircleGeometry(0.08, 10), cheekMat);
      chL.position.set(-0.22, 0.26, 0.365);
      var chR = chL.clone(); chR.position.x = 0.22;
      var skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.62, 0.34, 12), shirtMat);
      skirt.position.y = -0.08; hips.add(skirt);
      headPivot.add(sideL, sideR, pony, bowL, bowR, bowC, chL, chR);
    } else {
      // Cool sporty boy cap visor + spiky hair tuft!
      var capMat = new THREE.MeshStandardMaterial({ color: shirtColor, roughness: 0.4 });
      var capCrown = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.2, 0.78), capMat);
      capCrown.position.set(0, 0.79, 0);
      var visor = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.08, 0.34), capMat);
      visor.position.set(0, 0.72, 0.46);
      headPivot.add(capCrown, visor);
    }
    addStylizedEyes(headPivot, 0, 0.42, 0.37, 0.17, 0.085);

    // Articulated Arms (Shoulder -> Upper Arm -> Elbow -> Forearm + Hand)
    function makeArm(side) {
      var shoulder = new THREE.Group();
      shoulder.position.set(side * 0.62, 0.84, 0);
      var upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.32, 5, 8), shirtMat);
      upper.position.y = -0.22; upper.castShadow = true; shoulder.add(upper);

      var elbow = new THREE.Group();
      elbow.position.y = -0.44;
      var fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.115, 0.28, 5, 8), skinMat);
      fore.position.y = -0.2; fore.castShadow = true; elbow.add(fore);
      var hand = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), skinMat);
      hand.position.y = -0.38; elbow.add(hand);

      shoulder.add(elbow);
      spine.add(shoulder);
      return { shoulder: shoulder, elbow: elbow };
    }
    var armL = makeArm(-1);
    var armR = makeArm(1);

    // Articulated Legs (Hip -> Thigh -> Knee -> Shin -> Foot)
    function makeLeg(side) {
      var hip = new THREE.Group();
      hip.position.set(side * 0.25, -0.02, 0);
      var thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.32, 5, 8), pantsMat);
      thigh.position.y = -0.24; thigh.castShadow = true; hip.add(thigh);

      var knee = new THREE.Group();
      knee.position.y = -0.48;
      var shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.14, 0.3, 5, 8), pantsMat);
      shin.position.y = -0.22; shin.castShadow = true; knee.add(shin);
      // Shoe rests flush at y = -0.46 (0.96 - 0.02 - 0.48 - 0.46 = 0.00!)
      var foot = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.16, 0.48), shoeMat);
      foot.position.set(0, -0.4, 0.1); foot.castShadow = true; knee.add(foot);

      hip.add(knee);
      hips.add(hip);
      return { hip: hip, knee: knee };
    }
    var legL = makeLeg(-1);
    var legR = makeLeg(1);

    // Carry socket above head
    var carrySocket = new THREE.Group();
    carrySocket.position.set(0, 3.25, 0.12);
    carrySocket.frustumCulled = false;
    root.add(carrySocket);

    var nameTag = makeNameSprite(name || 'Player', isLocal ? '#fde047' : '#ffffff');
    nameTag.position.y = 5.0;
    root.add(nameTag);

    root.userData = {
      hips: hips, spine: spine, headPivot: headPivot,
      armL: armL, armR: armR, legL: legL, legR: legR,
      carrySocket: carrySocket, carryEggId: null, nameTag: nameTag,
      stridePhase: 0,
    };
        // Prevent non-uniform base scaling (expScale, 1, expScale) from breaking frustum culling on camera rotation
    root.frustumCulled = false;
    root.traverse(function (ch) {
      ch.frustumCulled = false;
      if (ch.isMesh && ch.geometry && typeof ch.geometry.computeBoundingSphere === 'function') {
        ch.geometry.computeBoundingSphere();
      }
    });
    return root;
  }

  // Smooth real-time skeletal animation driver (10 states!)
  function animatePlayerRig(group, anim, speed, dt, tSec) {
    var ud = group.userData;
    if (!ud || !ud.hips) return;

    var hips = ud.hips, spine = ud.spine, head = ud.headPivot;
    var legL = ud.legL, legR = ud.legR, armL = ud.armL, armR = ud.armR;
    var spd = Math.max(0, speed || 0);

    // Advance stride phase proportional to ACTUAL movement speed so feet NEVER slide!
    if (anim === 'walk' || anim === 'run' || anim === 'sprint' || (anim === 'carry' && spd > 0.4)) {
      var factor = anim === 'sprint' ? 0.85 : anim === 'run' ? 0.92 : 1.05;
      ud.stridePhase = (ud.stridePhase || 0) + spd * dt * factor;
    }

    var ph = ud.stridePhase || 0;
    var s = Math.sin(ph);
    var c = Math.cos(ph);

    // Reset full-body hip tilt & outward arm angles on normal states
    if (anim !== 'hit' && anim !== 'knockdown' && anim !== 'stunned' && anim !== 'recover' && anim !== 'slap') {
      hips.rotation.x = 0;
      hips.rotation.z = 0;
      spine.rotation.y = 0;
      armL.shoulder.rotation.z = 0;
      armR.shoulder.rotation.z = 0;
    }

    if (anim === 'hit') {
      // Dramatic mid-air tumble with arms spread cleanly OUTWARD (never clipping inside torso!)
      hips.position.y = 1.05;
      hips.rotation.x = -Math.PI * 0.42 - tSec * 7.2;
      hips.rotation.z = Math.sin(tSec * 13) * 0.42;
      spine.rotation.x = -0.25 + Math.sin(tSec * 18) * 0.18;
      spine.rotation.z = Math.sin(tSec * 22) * 0.22;
      legL.hip.rotation.x = Math.sin(tSec * 20) * 0.75; legL.knee.rotation.x = 0.65;
      legR.hip.rotation.x = -Math.sin(tSec * 20) * 0.75; legR.knee.rotation.x = 0.6;
      armL.shoulder.rotation.x = -1.75 + Math.cos(tSec * 16) * 0.45;
      armL.shoulder.rotation.z = -0.78;
      armL.elbow.rotation.x = -0.25;
      armR.shoulder.rotation.x = -1.75 - Math.cos(tSec * 16) * 0.45;
      armR.shoulder.rotation.z = 0.78;
      armR.elbow.rotation.x = -0.25;
      return;
    }
    if (anim === 'knockdown' || anim === 'stunned') {
      // Lying FLAT on the ground with arms spread cleanly OUTWARD on the ground
      hips.position.y = 0.30 + Math.sin(tSec * 5) * 0.02;
      hips.rotation.x = -Math.PI * 0.49;
      hips.rotation.z = Math.sin(tSec * 6) * 0.06;
      spine.rotation.x = 0.08 + Math.sin(tSec * 4) * 0.04;
      spine.rotation.z = Math.sin(tSec * 9) * 0.06;
      head.rotation.y = Math.sin(tSec * 11) * 0.36;
      legL.hip.rotation.x = 0.15; legL.knee.rotation.x = 0.24 + Math.sin(tSec * 7) * 0.08;
      legR.hip.rotation.x = -0.1; legR.knee.rotation.x = 0.2 - Math.sin(tSec * 7) * 0.08;
      armL.shoulder.rotation.x = -0.25; armL.shoulder.rotation.z = -0.95; armL.elbow.rotation.x = -0.22;
      armR.shoulder.rotation.x = -0.25; armR.shoulder.rotation.z = 0.95; armR.elbow.rotation.x = -0.22;
      return;
    }
    if (anim === 'recover') {
      // Pushing back up off the ground with arms outside the torso!
      var rp = (Math.sin(tSec * 5.2) + 1) * 0.5;
      hips.position.y = 0.36 + rp * 0.54;
      hips.rotation.x = -0.92 * (1 - rp);
      hips.rotation.z = Math.sin(tSec * 10) * 0.1 * (1 - rp);
      spine.rotation.x = 0.42 * (1 - rp * 0.5);
      spine.rotation.z = Math.sin(tSec * 12) * 0.06;
      legL.hip.rotation.x = -0.52 * (1 - rp * 0.4); legL.knee.rotation.x = 1.0 * (1 - rp * 0.5);
      legR.hip.rotation.x = -0.44 * (1 - rp * 0.4); legR.knee.rotation.x = 0.92 * (1 - rp * 0.5);
      armL.shoulder.rotation.x = -0.82 * (1 - rp); armL.shoulder.rotation.z = -0.42 * (1 - rp);
      armR.shoulder.rotation.x = -0.82 * (1 - rp); armR.shoulder.rotation.z = 0.42 * (1 - rp);
      return;
    }
    if (anim === 'slap') {
      // Fast visible Roblox-style slap swing across the body!
      var sw = Math.sin(tSec * 28);
      hips.position.y = 0.96;
      spine.rotation.x = 0.18;
      spine.rotation.y = sw * 0.55;
      armR.shoulder.rotation.x = -1.55;
      armR.shoulder.rotation.z = -0.8 + sw * 1.15;
      armR.elbow.rotation.x = -0.25;
      armL.shoulder.rotation.x = 0.35;
      legL.hip.rotation.x = -0.25; legR.hip.rotation.x = 0.25;
      return;
    }
    if (anim === 'jump') {
      hips.position.y = 1.02;
      spine.rotation.x = -0.15; spine.rotation.z = 0;
      legL.hip.rotation.x = -0.55; legL.knee.rotation.x = 0.75;
      legR.hip.rotation.x = 0.35; legR.knee.rotation.x = 0.55;
      armL.shoulder.rotation.x = ud.carryEggId ? -2.7 : -2.1;
      armR.shoulder.rotation.x = ud.carryEggId ? -2.7 : -2.1;
      armL.elbow.rotation.x = -0.35; armR.elbow.rotation.x = -0.35;
      return;
    }
    if (anim === 'fall') {
      hips.position.y = 0.98;
      spine.rotation.x = 0.18; spine.rotation.z = 0;
      legL.hip.rotation.x = 0.25; legL.knee.rotation.x = 0.35;
      legR.hip.rotation.x = -0.25; legR.knee.rotation.x = 0.35;
      armL.shoulder.rotation.x = ud.carryEggId ? -2.7 : -1.5;
      armR.shoulder.rotation.x = ud.carryEggId ? -2.7 : -1.5;
      return;
    }
    if (anim === 'land') {
      hips.position.y = 0.74;
      spine.rotation.x = 0.32; spine.rotation.z = 0;
      legL.hip.rotation.x = -0.55; legL.knee.rotation.x = 1.05;
      legR.hip.rotation.x = -0.55; legR.knee.rotation.x = 1.05;
      armL.shoulder.rotation.x = ud.carryEggId ? -2.6 : 0.2;
      armR.shoulder.rotation.x = ud.carryEggId ? -2.6 : 0.2;
      return;
    }

    if (anim === 'walk' || anim === 'run' || anim === 'sprint' || (anim === 'carry' && spd > 0.4)) {
      var amp = anim === 'sprint' ? 1.05 : anim === 'run' ? 0.85 : 0.52;
      var bounce = anim === 'sprint' ? 0.14 : anim === 'run' ? 0.1 : 0.045;
      var lean = anim === 'sprint' ? 0.36 : anim === 'run' ? 0.2 : 0.06;

      hips.position.y = 0.94 + Math.abs(c) * bounce;
      spine.rotation.x = lean;
      spine.rotation.z = s * 0.04;
      head.rotation.x = -lean * 0.6;

      // Proper alternating hip swing & forward-only knee bend!
      legL.hip.rotation.x = s * amp;
      legR.hip.rotation.x = -s * amp;
      legL.knee.rotation.x = Math.max(0.08, -c * amp * 1.15);
      legR.knee.rotation.x = Math.max(0.08, c * amp * 1.15);

      if (ud.carryEggId) {
        armL.shoulder.rotation.x = -2.75 + s * 0.1; armL.elbow.rotation.x = -0.45;
        armR.shoulder.rotation.x = -2.75 - s * 0.1; armR.elbow.rotation.x = -0.45;
      } else {
        armL.shoulder.rotation.x = -s * amp * 0.95;
        armR.shoulder.rotation.x = s * amp * 0.95;
        armL.elbow.rotation.x = -0.35 - Math.max(0, s) * 0.65;
        armR.elbow.rotation.x = -0.35 - Math.max(0, -s) * 0.65;
      }
      return;
    }

    // Idle breathing animation
    hips.position.y = 0.95 + Math.sin(tSec * 2.2) * 0.025;
    spine.rotation.x = 0.02 + Math.sin(tSec * 2.2) * 0.02;
    spine.rotation.z = 0;
    head.rotation.y = Math.sin(tSec * 0.9) * 0.12;
    head.rotation.x = 0;
    legL.hip.rotation.x = 0; legL.knee.rotation.x = 0.04;
    legR.hip.rotation.x = 0; legR.knee.rotation.x = 0.04;
    if (ud.carryEggId) {
      armL.shoulder.rotation.x = -2.7; armL.elbow.rotation.x = -0.45;
      armR.shoulder.rotation.x = -2.7; armR.elbow.rotation.x = -0.45;
    } else {
      armL.shoulder.rotation.x = Math.sin(tSec * 1.8) * 0.06; armL.elbow.rotation.x = -0.15;
      armR.shoulder.rotation.x = -Math.sin(tSec * 1.8) * 0.06; armR.elbow.rotation.x = -0.15;
    }
  }

  // 8 DISTINCT 3D MONSTER GUARDIAN FAMILIES (32 unique guardians!)
  function createMonsterMesh(mDef) {
    var root = new THREE.Group();
    var zone = mDef.zoneId || 'meadow';
    var pTex = getCreatureTexture(mDef.primary, mDef.accent, zone === 'frost' ? 'fur' : (zone === 'astral' || zone === 'abyss' || zone === 'nova') ? 'nebula' : 'scales');
    if (pTex) pTex.needsUpdate = true;
    var pMat = new THREE.MeshLambertMaterial({ color: '#ffffff', map: pTex, side: THREE.DoubleSide });
    var sMat = new THREE.MeshLambertMaterial({ color: mDef.secondary, side: THREE.DoubleSide });
    var aMat = new THREE.MeshLambertMaterial({ color: mDef.accent, emissive: mDef.accent, emissiveIntensity: 0.65, side: THREE.DoubleSide });
    var noseMat = new THREE.MeshLambertMaterial({ color: '#0f172a' });
    var eyeMat = new THREE.MeshBasicMaterial({ color: '#ff0026' });
    var eyeWMat = new THREE.MeshBasicMaterial({ color: '#ffffff' });

    var body = new THREE.Group();
    body.scale.set(2.55, 2.55, 2.55);
    var dangerRing = new THREE.Mesh(
      new THREE.RingGeometry(3.6, 4.7, 28),
      new THREE.MeshBasicMaterial({ color: mDef.accent || '#dc2626', transparent: true, opacity: 0.52, side: THREE.DoubleSide })
    );
    // Subtle inner aura ring for towering Roblox-style boss presence
    var innerRing = new THREE.Mesh(
      new THREE.RingGeometry(2.0, 2.7, 24),
      new THREE.MeshBasicMaterial({ color: '#ef4444', transparent: true, opacity: 0.34, side: THREE.DoubleSide })
    );
    innerRing.rotation.x = -Math.PI / 2;
    innerRing.position.y = 0.06;
    root.add(innerRing);
    dangerRing.rotation.x = -Math.PI / 2;
    dangerRing.position.y = 0.08;
    root.add(dangerRing);
    root.add(body);
    root.frustumCulled = false;
    body.frustumCulled = false;
    var fam = mDef.family || 'ogre_brute';

    // === ICONIC ROBLOX STEAL-AN-EGG GUARDIANS: CHICKEN & T-REX ===
    if (mDef.name === 'Chicken') {
      var wMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.55 });
      var rMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.45 });
      var yMat = new THREE.MeshStandardMaterial({ color: '#facc15', roughness: 0.45 });
      var torso = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.9, 2.2), wMat);
      torso.position.y = 1.65; torso.castShadow = true; body.add(torso);
      var head = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.45, 1.5), wMat);
      head.position.set(0, 2.95, 0.72); head.castShadow = true; body.add(head);
      var comb = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.65, 1.05), rMat);
      comb.position.set(0, 3.85, 0.72); body.add(comb);
      var beak = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.68), yMat);
      beak.position.set(0, 2.8, 1.62); body.add(beak);
      var wattle = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.48, 0.34), rMat);
      wattle.position.set(0, 2.42, 1.5); body.add(wattle);
      [-0.42, 0.42].forEach(function (ex) {
        var eye = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.12), noseMat);
        eye.position.set(ex, 3.12, 1.48); body.add(eye);
      });
      var lWing = new THREE.Mesh(new THREE.BoxGeometry(0.38, 1.1, 1.45), wMat);
      lWing.position.set(-1.18, 1.75, 0); body.add(lWing);
      var rWing = lWing.clone(); rWing.position.x = 1.18; body.add(rWing);
      var legL = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.85, 0.32), yMat);
      legL.position.set(-0.52, 0.42, 0.1); body.add(legL);
      var legR = legL.clone(); legR.position.x = 0.52; body.add(legR);
      var footL = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 0.72), yMat);
      footL.position.set(-0.52, 0.09, 0.28); body.add(footL);
      var footR = footL.clone(); footR.position.x = 0.52; body.add(footR);
      root.scale.setScalar((mDef.scale || 1.15) * 1.18);
      var cTail = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.85, 0.65), wMat);
      cTail.position.set(0, 2.35, -1.25); cTail.rotation.x = 0.35; body.add(cTail);
      root.userData = { body: body, armL: lWing, armR: rWing, legL: legL, legR: legR, mDef: mDef };
      root.traverse(function (ch) { ch.frustumCulled = false; });
    return root;
    }
    if (mDef.name === 'Swan') {
      var swW = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.4 });
      var swO = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.45 });
      var swB = new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.35 });
      var swBody = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.9), swW);
      swBody.position.y = 1.45; swBody.castShadow = true; body.add(swBody);
      var swNeck = new THREE.Mesh(new THREE.BoxGeometry(0.75, 2.4, 0.78), swW);
      swNeck.position.set(0, 3.05, 1.25); swNeck.rotation.x = -0.18; body.add(swNeck);
      var swHead = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.95, 1.25), swW);
      swHead.position.set(0, 4.3, 1.65); body.add(swHead);
      var swMask = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.32, 0.2), swB);
      swMask.position.set(0, 4.38, 2.26); body.add(swMask);
      var swBeak = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.82), swO);
      swBeak.position.set(0, 4.12, 2.6); body.add(swBeak);
      var swWL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 2.4), swW);
      swWL.position.set(-1.32, 1.85, -0.15); swWL.rotation.z = 0.22; body.add(swWL);
      var swWR = swWL.clone(); swWR.position.x = 1.32; swWR.rotation.z = -0.22; body.add(swWR);
      var swFL = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.45, 0.8), swO);
      swFL.position.set(-0.55, 0.22, 0.2); body.add(swFL);
      var swFR = swFL.clone(); swFR.position.x = 0.55; body.add(swFR);
      root.scale.setScalar((mDef.scale || 1.2) * 1.15);
      root.userData = { body: body, armL: swWL, armR: swWR, legL: swFL, legR: swFR, mDef: mDef };
      return root;
    }
    if (mDef.name === 'Scorpion') {
      var scM = new THREE.MeshStandardMaterial({ color: '#b45309', roughness: 0.42, metalness: 0.25 });
      var scD = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.5 });
      var scSt = new THREE.MeshStandardMaterial({ color: '#ef4444', emissive: '#dc2626', emissiveIntensity: 0.55 });
      var scBody = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.25, 3.2), scM);
      scBody.position.y = 1.25; scBody.castShadow = true; body.add(scBody);
      var scClawL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.85, 1.9), scD);
      scClawL.position.set(-1.65, 1.4, 2.0); body.add(scClawL);
      var scClawR = scClawL.clone(); scClawR.position.x = 1.65; body.add(scClawR);
      var t1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.6, 0.95), scD);
      t1.position.set(0, 2.25, -1.7); t1.rotation.x = -0.35; body.add(t1);
      var t2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.5, 0.75), scM);
      t2.position.set(0, 3.45, -1.15); t2.rotation.x = 0.55; body.add(t2);
      var stinger = new THREE.Mesh(new THREE.ConeGeometry(0.38, 1.05, 6), scSt);
      stinger.position.set(0, 3.85, -0.35); stinger.rotation.x = Math.PI / 2; body.add(stinger);
      [-0.55, 0.55].forEach(function (ex) {
        var eye = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.16), eyeMat);
        eye.position.set(ex, 1.55, 1.62); body.add(eye);
      });
      var sLL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.85, 1.8), scD);
      sLL.position.set(-1.35, 0.45, 0); body.add(sLL);
      var sLR = sLL.clone(); sLR.position.x = 1.35; body.add(sLR);
      root.scale.setScalar((mDef.scale || 1.25) * 1.15);
      root.userData = { body: body, armL: scClawL, armR: scClawR, legL: sLL, legR: sLR, mDef: mDef };
      return root;
    }
    if (mDef.name === 'Tiger') {
      var tgO = new THREE.MeshStandardMaterial({ color: '#f97316', roughness: 0.5 });
      var tgB = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
      var tgW = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.5 });
      var tgBody = new THREE.Mesh(new THREE.BoxGeometry(2.2, 1.75, 3.4), tgO);
      tgBody.position.y = 1.85; tgBody.castShadow = true; body.add(tgBody);
      [-0.8, 0.0, 0.8].forEach(function (sz) {
        var st = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.35, 0.38), tgB);
        st.position.set(0, 2.55, sz); body.add(st);
      });
      var tgHead = new THREE.Mesh(new THREE.BoxGeometry(1.9, 1.65, 1.75), tgO);
      tgHead.position.set(0, 2.75, 2.15); body.add(tgHead);
      var tgMuz = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.72, 0.55), tgW);
      tgMuz.position.set(0, 2.38, 3.02); body.add(tgMuz);
      [-0.68, 0.68].forEach(function (ex) {
        var ear = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.32), tgO);
        ear.position.set(ex, 3.72, 2.1); body.add(ear);
        var eye = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.28, 0.14), eyeMat);
        eye.position.set(ex * 0.78, 2.92, 3.04); body.add(eye);
      });
      var tgTail = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 2.2), tgO);
      tgTail.position.set(0, 2.15, -2.5); tgTail.rotation.x = 0.28; body.add(tgTail);
      var tlL = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.35, 0.68), tgO);
      tlL.position.set(-0.75, 0.68, 0.9); body.add(tlL);
      var tlR = tlL.clone(); tlR.position.x = 0.75; body.add(tlR);
      var tbL = tlL.clone(); tbL.position.z = -1.0; body.add(tbL);
      var tbR = tlR.clone(); tbR.position.z = -1.0; body.add(tbR);
      root.scale.setScalar((mDef.scale || 1.25) * 1.18);
      root.userData = { body: body, armL: tlL, armR: tlR, legL: tbL, legR: tbR, mDef: mDef };
      return root;
    }
    if (mDef.name === 'Yeti') {
      var ytW = new THREE.MeshStandardMaterial({ color: '#e0f2fe', roughness: 0.75 });
      var ytC = new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#38bdf8', emissiveIntensity: 0.45 });
      var ytBody = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.1, 2.2), ytW);
      ytBody.position.y = 2.85; ytBody.castShadow = true; body.add(ytBody);
      var ytHead = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.9, 1.9), ytW);
      ytHead.position.set(0, 4.95, 0.35); body.add(ytHead);
      [-0.85, 0.85].forEach(function (hx) {
        var horn = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.15, 6), ytC);
        horn.position.set(hx, 6.1, 0.35); horn.rotation.z = hx < 0 ? 0.38 : -0.38; body.add(horn);
        var eye = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.32, 0.16), ytC);
        eye.position.set(hx * 0.58, 5.1, 1.32); body.add(eye);
      });
      var ytAL = new THREE.Mesh(new THREE.BoxGeometry(1.15, 2.9, 1.2), ytW);
      ytAL.position.set(-2.25, 2.65, 0.25); body.add(ytAL);
      var ytAR = ytAL.clone(); ytAR.position.x = 2.25; body.add(ytAR);
      var ytLL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.45, 1.2), ytW);
      ytLL.position.set(-0.95, 0.72, 0); body.add(ytLL);
      var ytLR = ytLL.clone(); ytLR.position.x = 0.95; body.add(ytLR);
      root.scale.setScalar((mDef.scale || 1.3) * 1.15);
      root.userData = { body: body, armL: ytAL, armR: ytAR, legL: ytLL, legR: ytLR, mDef: mDef };
      return root;
    }
    if (mDef.name === 'Cerberus') {
      var cbD = new THREE.MeshStandardMaterial({ color: '#1e1b4b', roughness: 0.45 });
      var cbL = new THREE.MeshStandardMaterial({ color: '#f97316', emissive: '#ef4444', emissiveIntensity: 0.75 });
      var cbBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.1, 3.6), cbD);
      cbBody.position.y = 2.05; cbBody.castShadow = true; body.add(cbBody);
      [-1.05, 0, 1.05].forEach(function (hx, idx) {
        var h = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.15, 1.35), cbD);
        h.position.set(hx, idx === 1 ? 3.55 : 3.25, 2.05); body.add(h);
        var eL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.14), cbL);
        eL.position.set(hx - 0.28, h.position.y + 0.18, 2.74); body.add(eL);
        var eR = eL.clone(); eR.position.x = hx + 0.28; body.add(eR);
      });
      var cbTail = new THREE.Mesh(new THREE.ConeGeometry(0.35, 1.8, 6), cbL);
      cbTail.position.set(0, 2.7, -2.5); cbTail.rotation.x = -0.9; body.add(cbTail);
      var cLL = new THREE.Mesh(new THREE.BoxGeometry(0.75, 1.45, 0.75), cbD);
      cLL.position.set(-0.9, 0.72, 1.1); body.add(cLL);
      var cLR = cLL.clone(); cLR.position.x = 0.9; body.add(cLR);
      var cBL = cLL.clone(); cBL.position.z = -1.1; body.add(cBL);
      var cBR = cLR.clone(); cBR.position.z = -1.1; body.add(cBR);
      root.scale.setScalar((mDef.scale || 1.3) * 1.18);
      root.userData = { body: body, armL: cLL, armR: cLR, legL: cBL, legR: cBR, mDef: mDef };
      return root;
    }
    if (mDef.name === 'Gorilla King') {
      var gkD = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 });
      var gkG = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#eab308', emissiveIntensity: 0.55, metalness: 0.7, roughness: 0.2 });
      var gkBody = new THREE.Mesh(new THREE.BoxGeometry(3.4, 2.9, 2.4), gkD);
      gkBody.position.y = 2.65; gkBody.castShadow = true; body.add(gkBody);
      var gkHead = new THREE.Mesh(new THREE.BoxGeometry(2.0, 1.8, 1.8), gkD);
      gkHead.position.set(0, 4.65, 0.45); body.add(gkHead);
      var crown = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.75, 6), gkG);
      crown.position.set(0, 5.85, 0.45); body.add(crown);
      var gkAL = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.1, 1.25), gkD);
      gkAL.position.set(-2.35, 2.45, 0.4); body.add(gkAL);
      var gkAR = gkAL.clone(); gkAR.position.x = 2.35; body.add(gkAR);
      var gkLL = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.4, 1.15), gkD);
      gkLL.position.set(-0.95, 0.7, -0.1); body.add(gkLL);
      var gkLR = gkLL.clone(); gkLR.position.x = 0.95; body.add(gkLR);
      root.scale.setScalar((mDef.scale || 1.38) * 1.18);
      root.userData = { body: body, armL: gkAL, armR: gkAR, legL: gkLL, legR: gkLR, mDef: mDef };
      return root;
    }
    if (mDef.name === 'T-Rex') {
      var gMat = new THREE.MeshStandardMaterial({ color: '#15803d', roughness: 0.5 });
      var bMat = new THREE.MeshStandardMaterial({ color: '#a3e635', roughness: 0.55 });
      var tMat = new THREE.MeshStandardMaterial({ color: '#fef9c3', roughness: 0.35 });
      var rexBody = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.4, 3.8), gMat);
      rexBody.position.set(0, 2.6, -0.2); rexBody.castShadow = true; body.add(rexBody);
      var belly = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.5, 2.8), bMat);
      belly.position.set(0, 2.1, 0.3); body.add(belly);
      var rexHead = new THREE.Mesh(new THREE.BoxGeometry(2.3, 1.9, 2.7), gMat);
      rexHead.position.set(0, 4.3, 1.95); rexHead.castShadow = true; body.add(rexHead);
      var jaw = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.65, 2.3), bMat);
      jaw.position.set(0, 3.25, 2.05); body.add(jaw);
      [-0.65, 0, 0.65].forEach(function (tx) {
        var tooth = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.25), tMat);
        tooth.position.set(tx, 3.55, 3.05); body.add(tooth);
      });
      [-0.82, 0.82].forEach(function (ex) {
        var eye = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.36, 0.2), eyeMat);
        eye.position.set(ex, 4.72, 3.28); body.add(eye);
      });
      var tail = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.2, 3.6), gMat);
      tail.position.set(0, 2.5, -3.5); tail.rotation.x = 0.14; body.add(tail);
      var aL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 1.1), gMat);
      aL.position.set(-1.35, 2.75, 1.65); body.add(aL);
      var aR = aL.clone(); aR.position.x = 1.35; body.add(aR);
      var rl = new THREE.Mesh(new THREE.BoxGeometry(0.95, 2.0, 1.15), gMat);
      rl.position.set(-0.92, 1.0, -0.5); body.add(rl);
      var rr = rl.clone(); rr.position.x = 0.92; body.add(rr);
      root.scale.setScalar((mDef.scale || 1.3) * 1.28);
      root.userData = { body: body, armL: aL, armR: aR, legL: rl, legR: rr, mDef: mDef };
      return root;
    }

    // === FINAL 3 BIOMES: UNIQUE NON-ANIMAL COSMIC / MYTHIC GUARDIANS ===
    if (zone === 'astral') {
      // Floating Astral Crystal Core Titan
      var core = new THREE.Mesh(new THREE.OctahedronGeometry(1.45, 0), aMat);
      core.position.y = 2.8; core.castShadow = true; body.add(core);
      var r1 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.14, 10, 28), pMat);
      r1.position.y = 2.8; r1.rotation.x = Math.PI / 2.6; body.add(r1);
      var r2 = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.1, 8, 24), sMat);
      r2.position.y = 2.8; r2.rotation.y = Math.PI / 3; r2.rotation.x = Math.PI / 5; body.add(r2);
      [-1.7, 1.7].forEach(function (ox, idx) {
        var shard = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.4, 5), pMat);
        shard.position.set(ox, 2.4, 0.2); shard.rotation.z = ox > 0 ? -0.35 : 0.35;
        shard.name = idx === 0 ? 'mArmL' : 'mArmR'; body.add(shard);
      });
      var eyeC = new THREE.Mesh(new THREE.SphereGeometry(0.46, 12, 10), eyeMat);
      eyeC.position.set(0, 2.85, 1.25); body.add(eyeC);
    } else if (zone === 'abyss') {
      // Abyssal Void Obelisk with Giant Eye & Dark Pillars
      var obelisk = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 1.55, 4.4, 6), sMat);
      obelisk.position.y = 2.4; obelisk.castShadow = true; body.add(obelisk);
      var eyeRim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.14, 8, 20), aMat);
      eyeRim.position.set(0, 3.0, 0.92); body.add(eyeRim);
      var voidEye = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 12), eyeWMat);
      voidEye.position.set(0, 3.0, 0.78); body.add(voidEye);
      var pupil = new THREE.Mesh(new THREE.SphereGeometry(0.32, 10, 10), eyeMat);
      pupil.position.set(0, 3.0, 1.28); body.add(pupil);
      [-1.95, 1.95].forEach(function (ox, idx) {
        var tent = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.36, 3.4, 7), pMat);
        tent.position.set(ox, 1.8, 0.3); tent.rotation.z = ox > 0 ? 0.28 : -0.28;
        tent.name = idx === 0 ? 'mArmL' : 'mArmR'; body.add(tent);
      });
    } else if (zone === 'nova') {
      // Solar Nova Sovereign (Blazing Sun Sphere + Triple Rings + Crown Spikes)
      var sun = new THREE.Mesh(new THREE.IcosahedronGeometry(1.55, 1), aMat);
      sun.position.y = 3.0; sun.castShadow = true; body.add(sun);
      [0, Math.PI / 3, -Math.PI / 3].forEach(function (rz, i) {
        var sr = new THREE.Mesh(new THREE.TorusGeometry(2.35 + i * 0.35, 0.12, 8, 30), i % 2 === 0 ? pMat : sMat);
        sr.position.y = 3.0; sr.rotation.x = Math.PI / 2.2; sr.rotation.z = rz; body.add(sr);
      });
      for (var cs = 0; cs < 6; cs++) {
        var ang = (Math.PI * 2 * cs) / 6;
        var spk = new THREE.Mesh(new THREE.ConeGeometry(0.28, 1.35, 5), pMat);
        spk.position.set(Math.cos(ang) * 1.9, 4.35, Math.sin(ang) * 1.9);
        spk.rotation.z = -Math.cos(ang) * 0.45; body.add(spk);
      }
      [-0.45, 0.45].forEach(function (ox) {
        var e = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), eyeMat);
        e.position.set(ox, 3.1, 1.48); body.add(e);
      });
    } else if (fam === 'ogre_brute' || fam === 'yeti_smasher') {
      // BIG BEAR / LION GUARDIAN
      var torso = new THREE.Mesh(new THREE.CapsuleGeometry(1.05, 1.15, 10, 14), pMat);
      torso.position.y = 2.05; torso.castShadow = true; body.add(torso);
      var mane = new THREE.Mesh(new THREE.DodecahedronGeometry(1.18, 0), sMat);
      mane.position.set(0, 3.15, 0.35); body.add(mane);
      var head = new THREE.Mesh(new THREE.SphereGeometry(0.82, 12, 10), pMat);
      head.position.set(0, 3.2, 0.72); body.add(head);
      var snout = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.46, 0.65), sMat);
      snout.position.set(0, 2.98, 1.35); body.add(snout);
      var nose = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), noseMat);
      nose.position.set(0, 3.08, 1.68); body.add(nose);
      [-0.58, 0.58].forEach(function (ox) {
        var ear = new THREE.Mesh(new THREE.SphereGeometry(0.28, 8, 8), pMat);
        ear.position.set(ox, 3.92, 0.62); body.add(ear);
        var e = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), eyeMat);
        e.position.set(ox * 0.55, 3.35, 1.45); body.add(e);
      });
      var armL = new THREE.Mesh(new THREE.CapsuleGeometry(0.38, 1.15, 8, 10), pMat);
      armL.position.set(-1.35, 2.0, 0.35); armL.castShadow = true; armL.name = 'mArmL';
      var armR = armL.clone(); armR.position.x = 1.35; armR.name = 'mArmR';
      var legL = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.25, 8), sMat);
      legL.position.set(-0.6, 0.62, 0); legL.castShadow = true; legL.name = 'mLegL';
      var legR = legL.clone(); legR.position.x = 0.6; legR.name = 'mLegR';
      body.add(armL, armR, legL, legR);
    } else if (fam === 'crab_crusher') {
      // BIG SHARK / CROC GUARDIAN
      var sBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.88, 2.3, 10, 14), pMat);
      sBody.rotation.x = Math.PI / 2; sBody.position.y = 1.65; sBody.castShadow = true; body.add(sBody);
      var dorsal = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.45, 4), aMat);
      dorsal.position.set(0, 2.75, -0.1); dorsal.rotation.x = -0.3; body.add(dorsal);
      var jaw = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.55, 1.35), sMat);
      jaw.position.set(0, 1.45, 1.65); body.add(jaw);
      var sTail = new THREE.Mesh(new THREE.ConeGeometry(0.65, 1.8, 6), sMat);
      sTail.rotation.x = -Math.PI / 2; sTail.position.set(0, 1.65, -2.15); body.add(sTail);
      [-1.15, 1.15].forEach(function (ox, idx) {
        var fin = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.18, 0.72), aMat);
        fin.position.set(ox, 1.4, 0.45); fin.rotation.z = ox > 0 ? -0.35 : 0.35;
        fin.name = idx === 0 ? 'mArmL' : 'mArmR'; body.add(fin);
        var lg = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.0, 0.48), sMat);
        lg.position.set(ox * 0.55, 0.52, -0.15); lg.name = idx === 0 ? 'mLegL' : 'mLegR'; body.add(lg);
      });
      [-0.42, 0.42].forEach(function (ox) {
        var e = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), eyeMat);
        e.position.set(ox, 1.98, 1.85); body.add(e);
      });
    } else if (fam === 'raptor_stalker' || fam === 'drake_hound') {
      // BIG WOLF / TIGER BEAST
      var wt = new THREE.Mesh(new THREE.CapsuleGeometry(0.76, 1.9, 10, 12), pMat);
      wt.rotation.x = Math.PI / 2; wt.position.set(0, 1.65, 0); wt.castShadow = true; body.add(wt);
      var wh = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 1.0), pMat);
      wh.position.set(0, 2.25, 1.25); body.add(wh);
      var wSnout = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.42, 0.85), sMat);
      wSnout.position.set(0, 2.05, 1.92); body.add(wSnout);
      var wTail = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.35, 6, 8), sMat);
      wTail.rotation.x = -Math.PI / 2.6; wTail.position.set(0, 1.85, -1.75); body.add(wTail);
      [-0.38, 0.38].forEach(function (ox) {
        var ear = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.65, 5), aMat);
        ear.position.set(ox, 2.85, 1.18); body.add(ear);
        var e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), eyeMat);
        e.position.set(ox * 0.72, 2.38, 1.76); body.add(e);
      });
      [-0.58, 0.58].forEach(function (ox, idx) {
        var lgF = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.46), sMat);
        lgF.position.set(ox, 0.68, 0.75); lgF.name = idx === 0 ? 'mLegL' : 'mLegR'; body.add(lgF);
        var lgB = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.35, 0.46), sMat);
        lgB.position.set(ox, 0.68, -0.75); body.add(lgB);
      });
    } else if (fam === 'gargoyle_hunter') {
      // BIG GIANT EAGLE / GRIFFIN
      var eb = new THREE.Mesh(new THREE.CapsuleGeometry(0.88, 1.1, 10, 12), pMat);
      eb.position.y = 2.1; eb.castShadow = true; body.add(eb);
      var eh = new THREE.Mesh(new THREE.SphereGeometry(0.72, 10, 10), sMat);
      eh.position.set(0, 3.25, 0.42); body.add(eh);
      var beak = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.82, 5), aMat);
      beak.rotation.x = Math.PI / 2; beak.position.set(0, 3.15, 1.2); body.add(beak);
      var wL = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.2, 1.35), sMat);
      wL.position.set(-1.95, 2.6, -0.2); wL.rotation.z = 0.24; wL.name = 'mArmL';
      var wR = wL.clone(); wR.position.x = 1.95; wR.rotation.z = -0.24; wR.name = 'mArmR';
      var tl = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.25, 0.5), aMat);
      tl.position.set(-0.48, 0.65, 0); tl.name = 'mLegL';
      var tr = tl.clone(); tr.position.x = 0.48; tr.name = 'mLegR';
      [-0.28, 0.28].forEach(function (ox) {
        var e = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), eyeMat);
        e.position.set(ox, 3.35, 1.04); body.add(e);
      });
      body.add(wL, wR, tl, tr);
    } else {
      // BIG KING COBRA / SERPENT
      for (var i = 0; i < 7; i++) {
        var seg = new THREE.Mesh(new THREE.SphereGeometry(0.82 - i * 0.06, 10, 8), i % 2 === 0 ? pMat : sMat);
        seg.position.set(Math.sin(i * 0.85) * 0.55, 0.95 + Math.max(0, 3.5 - i) * 0.48, 1.05 - i * 0.68);
        seg.castShadow = true; body.add(seg);
      }
      var hood = new THREE.Mesh(new THREE.BoxGeometry(2.35, 1.75, 0.26), aMat);
      hood.position.set(0, 2.65, 0.92); body.add(hood);
      [-0.36, 0.36].forEach(function (ox) {
        var e = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 8), eyeMat);
        e.position.set(ox, 2.85, 1.78); body.add(e);
      });
    }

    var tag = makeNameSprite('⚠ ' + mDef.name + ' (Lv.' + mDef.level + ')', '#fda4af');
    tag.position.y = 10.6;
    root.add(tag);

    // Bigger, more imposing guardian scale across the whole map!
    root.scale.setScalar(Math.max(1.25, (mDef.scale || 1.0) * 1.42));
    root.userData = { mDef: mDef, body: body };
    return root;
  }

  function makeNameSprite(text, color) {
    var canvas = document.createElement('canvas');
    canvas.width = 256; canvas.height = 64;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    roundRect(ctx, 10, 10, 236, 44, 14); ctx.fill();
    ctx.fillStyle = color || '#ffffff';
    ctx.font = 'bold 25px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText((text || 'Player').slice(0, 16), 128, 33);
    var tex = new THREE.CanvasTexture(canvas);
    var spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
    spr.scale.set(3.2, 0.8, 1);
    return spr;
  }

  function makeSignTexture(line1, line2, borderColor) {
    var canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 160;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0f172a'; ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = borderColor || '#fbbf24'; ctx.lineWidth = 10; ctx.strokeRect(6, 6, 500, 148);
    ctx.fillStyle = '#f8fafc'; ctx.font = 'bold 44px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center'; ctx.fillText((line1 || '').slice(0, 20), 256, 68);
    ctx.fillStyle = borderColor || '#38bdf8'; ctx.font = 'bold 30px system-ui, -apple-system, sans-serif';
    ctx.fillText((line2 || '').slice(0, 28), 256, 122);
    return new THREE.CanvasTexture(canvas);
  }

  function buildWorldEnvironment(scene) {
    var C = window.GameCatalog;
    var b = C.WORLD.bounds || { minX: -95, maxX: 95, minZ: -4915, maxZ: 370 };
    var W = b.maxX - b.minX;      // 136 wide
    var L = b.maxZ - b.minZ;      // 1,330 VERY LONG!
    var midZ = (b.minZ + b.maxZ) / 2;

    scene.background = new THREE.Color('#7dd3fc');
    scene.fog = new THREE.Fog('#93c5fd', 140, 440);

    // Side retaining walls / cliff borders framing the entire 1,330-unit straight rectangle
    var cliffMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.92 });
    var wallGeo = new THREE.BoxGeometry(10, 18, L + 40);
    var wallL = new THREE.Mesh(wallGeo, cliffMat); wallL.position.set(b.minX - 5, 4, midZ);
    var wallR = new THREE.Mesh(wallGeo, cliffMat); wallR.position.set(b.maxX + 5, 4, midZ);
    var endBack = new THREE.Mesh(new THREE.BoxGeometry(W + 20, 22, 12), cliffMat); endBack.position.set(0, 6, b.minZ - 6);
    var endSouth = new THREE.Mesh(new THREE.BoxGeometry(W + 20, 16, 12), cliffMat); endSouth.position.set(0, 3, b.maxZ + 6);
    scene.add(wallL, wallR, endBack, endSouth);

    // === SAFE ZONE FLOOR (SOUTH END: z = 205 -> 370) ===
    var safeLen = b.maxZ - C.WORLD.safeLineZ;
    var safeFloor = new THREE.Mesh(
      new THREE.BoxGeometry(W, 1.0, safeLen),
      new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.78 })
    );
    safeFloor.position.set(0, -0.5, (b.maxZ + C.WORLD.safeLineZ) / 2);
    safeFloor.receiveShadow = true;
    scene.add(safeFloor);

    // Glowing green Safe Line stripe separating Safe Zone from the long Monster Corridor!
    var safeLine = new THREE.Mesh(
      new THREE.BoxGeometry(W, 0.14, 2.2),
      new THREE.MeshBasicMaterial({ color: '#22c55e' })
    );
    safeLine.position.set(0, 0.08, C.WORLD.safeLineZ);
    scene.add(safeLine);

    // === 6 SEQUENTIAL BIOME RECTANGLES STACKED NORTHWARD ===
    var biomeStyle = {
      meadow: { floor: '#4ade80', hill: '#22c55e', pool: '#38bdf8', poolEm: '#0284c7', tree: '#16a34a', cry: '#86efac', bridge: '#b45309' },
      coral:  { floor: '#fde68a', hill: '#f59e0b', pool: '#06b6d4', poolEm: '#0891b2', tree: '#10b981', cry: '#67e8f9', bridge: '#d97706' },
      ember:  { floor: '#44403c', hill: '#292524', pool: '#ef4444', poolEm: '#dc2626', tree: '#7c2d12', cry: '#fb923c', bridge: '#57534e' },
      frost:  { floor: '#e0f2fe', hill: '#bae6fd', pool: '#7dd3fc', poolEm: '#0ea5e9', tree: '#0369a1', cry: '#a5f3fc', bridge: '#cbd5e1' },
      sky:    { floor: '#ede9fe', hill: '#c4b5fd', pool: '#a855f7', poolEm: '#7e22ce', tree: '#6d28d9', cry: '#fde047', bridge: '#e9d5ff' },
      astral: { floor: '#1e1b4b', hill: '#0f172a', pool: '#14b8a6', poolEm: '#0d9488', tree: '#312e81', cry: '#f472b6', bridge: '#334155' },
      emerald_rift:    { floor: '#065f46', hill: '#064e3b', pool: '#10b981', poolEm: '#059669', tree: '#047857', cry: '#6ee7b7', bridge: '#334155' },
      crimson_dunes:   { floor: '#991b1b', hill: '#7f1d1d', pool: '#f97316', poolEm: '#ea580c', tree: '#b91c1c', cry: '#fca5a5', bridge: '#451a03' },
      thunder_citadel: { floor: '#1e3a8a', hill: '#172554', pool: '#38bdf8', poolEm: '#0284c7', tree: '#1d4ed8', cry: '#fde047', bridge: '#334155' },
      aurora_tundra:   { floor: '#ccfbf1', hill: '#99f6e4', pool: '#2dd4bf', poolEm: '#14b8a6', tree: '#0f766e', cry: '#c084fc', bridge: '#e2e8f0' },
      obsidian_forge:  { floor: '#18181b', hill: '#09090b', pool: '#ea580c', poolEm: '#f97316', tree: '#27272a', cry: '#fb923c', bridge: '#3f3f46' },
      starlight_reef:  { floor: '#0c4a6e', hill: '#082f49', pool: '#38bdf8', poolEm: '#0ea5e9', tree: '#0369a1', cry: '#f472b6', bridge: '#1e293b' },
      void_sanctum:    { floor: '#2e1065', hill: '#1e1b4b', pool: '#8b5cf6', poolEm: '#7c3aed', tree: '#4c1d95', cry: '#f43f5e', bridge: '#312e81' },
      prisma_kingdom:  { floor: '#fdf2f8', hill: '#fbcfe8', pool: '#ec4899', poolEm: '#db2777', tree: '#db2777', cry: '#22d3ee', bridge: '#f8fafc' },
      astral_crown:    { floor: '#1e1b4b', hill: '#312e81', pool: '#fbbf24', poolEm: '#f59e0b', tree: '#4338ca', cry: '#fde047', bridge: '#fef08a' },
      eternal_apex:    { floor: '#09090b', hill: '#18181b', pool: '#f43f5e', poolEm: '#e11d48', tree: '#27272a', cry: '#fef08a', bridge: '#facc15' },
    };

    C.ZONES.forEach(function (z) {
      var st = biomeStyle[z.id] || biomeStyle.meadow;
      var zLen = Math.abs(z.zMax - z.zMin);
      var zMid = (z.zMax + z.zMin) / 2;

      var zFloor = new THREE.Mesh(
        new THREE.BoxGeometry(W, 1.0, zLen + 0.5),
        new THREE.MeshStandardMaterial({ color: st.floor, roughness: 0.88 })
      );
      zFloor.position.set(0, -0.5, zMid);
      zFloor.receiveShadow = true;
      scene.add(zFloor);

      // Transverse water / lava / ice canal across the corridor with a wide center bridge!
      if (z.id !== 'meadow') {
        var canal = new THREE.Mesh(
          new THREE.BoxGeometry(W, 0.22, 26),
          new THREE.MeshStandardMaterial({ color: st.pool, emissive: st.poolEm, emissiveIntensity: z.id === 'ember' || z.id === 'astral' ? 0.55 : 0.2, roughness: 0.22 })
        );
        canal.position.set(0, 0.04, zMid);
        scene.add(canal);

        var deck = new THREE.Mesh(
          new THREE.BoxGeometry(26, 0.85, 34),
          new THREE.MeshStandardMaterial({ color: st.bridge, roughness: 0.7 })
        );
        deck.position.set(0, 0.75, zMid); deck.receiveShadow = true;
        scene.add(deck);
        [-12.2, 12.2].forEach(function (rx) {
          var rail = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.8, 34), new THREE.MeshStandardMaterial({ color: z.accent }));
          rail.position.set(rx, 1.85, zMid);
          scene.add(rail);
        });
      }

      // Monumental Zone Entry Gate Arch spanning the central highway at z.zMax
      var gate = new THREE.Group();
      var gArch = new THREE.Mesh(
        new THREE.TorusGeometry(13.5, 0.95, 8, 24, Math.PI),
        new THREE.MeshStandardMaterial({ color: z.color, emissive: z.color, emissiveIntensity: 0.42 })
      );
      gArch.position.y = 0.2;
      var pL = new THREE.Mesh(new THREE.BoxGeometry(2.2, 11, 2.2), new THREE.MeshStandardMaterial({ color: st.hill }));
      pL.position.set(-13.5, 5.5, 0);
      var pR = pL.clone(); pR.position.x = 13.5;
      var gSign = new THREE.Mesh(
        new THREE.BoxGeometry(18.5, 3.6, 0.45),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(z.name.toUpperCase(), 'P.Lv.' + z.unlockLevel + ' • S.Lv.' + z.unlockSpeedLevel + ' • Egg ' + z.eggLevelMin + '-' + z.eggLevelMax, z.color) })
      );
      gSign.position.set(0, 14.5, 0);
      gate.add(gArch, pL, pR, gSign);
      gate.position.set(0, 0, z.zMax);
      scene.add(gate);
    });

    // === ONE CONTINUOUS STRAIGHT CENTRAL HIGHWAY (z = +360 -> -8780, zero overlap / zero z-fighting) ===
    var hwMinZ = -13280;
    var hwMaxZ = 360;
    var hwLen = hwMaxZ - hwMinZ;
    var hwMid = (hwMaxZ + hwMinZ) / 2;
    var hwW = (C.SPEED_TRACK.highwayHalfWidth || 13.5) * 2;
    var dashMat = new THREE.MeshBasicMaterial({ color: '#fef08a', side: THREE.DoubleSide });
    var roadMat = new THREE.MeshLambertMaterial({ color: '#475569' });
    var mainRoad = new THREE.Mesh(new THREE.BoxGeometry(hwW, 0.16, hwLen), roadMat);
    mainRoad.position.set(0, 0.06, hwMid);
    mainRoad.receiveShadow = true;
    scene.add(mainRoad);

    // Subtle crisp side curbs along both edges of the road
    var curbMat = new THREE.MeshLambertMaterial({ color: '#cbd5e1' });
    [-hwW / 2 - 0.35, hwW / 2 + 0.35].forEach(function (cx) {
      var curb = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.24, hwLen), curbMat);
      curb.position.set(cx, 0.10, hwMid);
      scene.add(curb);
    });

    // Painted center dashed line every 16 units down the ENTIRE highway to -8780!
    var dashCount = Math.floor((352 - (hwMinZ + 12)) / 16);
    var dashes = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.9, 6.5), dashMat, dashCount);
    var dObj = new THREE.Object3D();
    for (var di = 0; di < dashCount; di++) {
      dObj.position.set(0, 0.17, 352 - di * 16);
      dObj.rotation.set(-Math.PI / 2, 0, 0);
      dObj.updateMatrix();
      dashes.setMatrixAt(di, dObj.matrix);
    }
    scene.add(dashes);

    // Single Rare Timed Event Treadmill (appears 5 min, disappears 15 min)
    var eventTmGroups = [];
    C.SPEED_TRACK.treadmillPos.forEach(function (pad) {
      var pg = new THREE.Group();
      // Sleek treadmill frame matching the player's base treadmill style!
      var deck = new THREE.Mesh(
        new THREE.BoxGeometry(4.2, 0.45, 7.0),
        new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#0284c7', emissiveIntensity: 0.45, roughness: 0.3, metalness: 0.5 })
      );
      deck.position.y = 0.28;
      var belt = new THREE.Mesh(
        new THREE.BoxGeometry(3.1, 0.12, 6.0),
        new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#22d3ee', emissiveIntensity: 0.35 })
      );
      belt.position.y = 0.52;
      var railMat = new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#f59e0b', emissiveIntensity: 0.5, metalness: 0.65, roughness: 0.25 });
      [-1.95, 1.95].forEach(function (rx) {
        var post = new THREE.Mesh(new THREE.BoxGeometry(0.26, 2.8, 0.26), railMat);
        post.position.set(rx, 1.6, -3.1);
        var sideBar = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 3.2), railMat);
        sideBar.position.set(rx, 2.35, -1.6);
        pg.add(post, sideBar);
      });
      var consoleBox = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.4, 0.45), new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: '#38bdf8', emissiveIntensity: 0.4 }));
      consoleBox.position.set(0, 3.05, -3.1);
      var signP = new THREE.Mesh(
        new THREE.BoxGeometry(5.6, 1.45, 0.2),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(pad.label, 'LIMITED 5 MIN!', '#facc15') })
      );
      signP.position.set(0, 4.75, -3.1);
      var aura = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.15, 8, 28), new THREE.MeshBasicMaterial({ color: '#facc15' }));
      aura.rotation.x = Math.PI / 2; aura.position.y = 0.16;
      pg.add(deck, belt, consoleBox, signP, aura);
      pg.position.set(pad.x, 0, pad.z);
      pg.userData.isTimedEvent = !!pad.isTimedEvent;
      scene.add(pg);
      eventTmGroups.push(pg);
    });

    // Central Fountain & 3 Pavilions in the South Safe Zone
    var fountain = new THREE.Group();
    var basin = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.6, 1.1, 20), new THREE.MeshStandardMaterial({ color: '#94a3b8', roughness: 0.6 }));
    basin.position.y = 0.55;
    var water = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.6, 0.9, 20), new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.25, roughness: 0.15 }));
    water.position.y = 0.62;
    var pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.9, 3.2, 12), new THREE.MeshStandardMaterial({ color: '#cbd5e1' }));
    pillar.position.y = 1.9;
    var crystal = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0), new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#14b8a6', emissiveIntensity: 0.65, roughness: 0.12 }));
    crystal.position.y = 4.6;
    fountain.add(basin, water, pillar, crystal);
    fountain.position.set(C.WORLD.fountainPos.x, 0, C.WORLD.fountainPos.z);
    scene.add(fountain);

    var wildHub = buildPavilion('SLAP & STEAL', 'PvP Active Past Line!', '#f97316', '#dc2626');
    wildHub.position.set(C.WORLD.eggShopPos.x, 0, C.WORLD.eggShopPos.z); scene.add(wildHub);
    var upgShop = buildPavilion('UPGRADES', 'Defense & Treadmill', '#38bdf8', '#6366f1');
    upgShop.position.set(C.WORLD.upgradeShopPos.x, 0, C.WORLD.upgradeShopPos.z); scene.add(upgShop);
    var lb = buildPavilion('RICHEST', 'Speed & Cash Ranks', '#34d399', '#0f766e');
    lb.position.set(C.WORLD.leaderboardPos.x, 0, C.WORLD.leaderboardPos.z); scene.add(lb);

    // Grand Astral Omega Altar at the very far North end (z = -946)
    var altar = new THREE.Group();
    var aBase = new THREE.Mesh(new THREE.CylinderGeometry(11, 13, 2.2, 12), new THREE.MeshStandardMaterial({ color: '#1e1b4b', emissive: '#7c3aed', emissiveIntensity: 0.35 }));
    aBase.position.y = 1.1;
    var aGem = new THREE.Mesh(new THREE.OctahedronGeometry(4.5, 0), new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#db2777', emissiveIntensity: 0.75 }));
    aGem.position.y = 9.5;
    altar.add(aBase, aGem);
    altar.position.set(0, 0, (b.minZ || -4915) + 25);
    scene.add(altar);

    // === ANDROID-OPTIMIZED INSTANCED SCENERY LINING BOTH SIDES OF THE LONG CORRIDOR ===
    function seedRand(idx) {
      var x = Math.sin(idx * 12.9898 + 78.233) * 43758.5453;
      return x - Math.floor(x);
    }
    var dummy = new THREE.Object3D();
    var colorTmp = new THREE.Color();

    // 1. DIVERSE 20-BIOME SCENERY & LANDMARKS spanning the FULL 9km map (z = +200 down to -8795!)
    var _addBox = function (w, h, d, col, x, y, z, rz, em) {
      var m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        em ? new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.45 })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      if (rz) m.rotation.z = rz;
      scene.add(m);
    };
    var _addCyl = function (rt, rb, h, seg, col, x, y, z, em) {
      var m = new THREE.Mesh(
        new THREE.CylinderGeometry(rt, rb, h, seg),
        em ? new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.45 })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      scene.add(m);
    };
    var _addCone = function (r, h, seg, col, x, y, z, em) {
      var m = new THREE.Mesh(
        new THREE.ConeGeometry(r, h, seg),
        em ? new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.5 })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      scene.add(m);
    };
    var _addSph = function (r, col, x, y, z, em) {
      var m = new THREE.Mesh(
        new THREE.SphereGeometry(r, 8, 6),
        em ? new THREE.MeshBasicMaterial({ color: col })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      scene.add(m);
    };
    var _addOct = function (r, col, x, y, z, em) {
      var m = new THREE.Mesh(
        new THREE.OctahedronGeometry(r, 0),
        em ? new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.65 })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      scene.add(m);
    };
    var _addRing = function (r, tube, col, x, y, z, rx) {
      var m = new THREE.Mesh(
        new THREE.TorusGeometry(r, tube, 6, 18),
        new THREE.MeshBasicMaterial({ color: col })
      );
      m.position.set(x, y, z);
      m.rotation.x = rx !== undefined ? rx : Math.PI / 2;
      scene.add(m);
    };

    // Variety helper: rotated box / angled cylinder
    var _addBoxR = function (w, h, d, col, x, y, z, rx, ry, rz, em) {
      var m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        em ? new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.5 })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      scene.add(m);
    };
    var _addArch = function (r, tube, col, x, y, z, ry, em) {
      var m = new THREE.Mesh(
        new THREE.TorusGeometry(r, tube, 6, 14, Math.PI),
        em ? new THREE.MeshLambertMaterial({ color: col, emissive: em, emissiveIntensity: 0.45 })
           : new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y, z);
      if (ry) m.rotation.y = ry;
      scene.add(m);
    };

    C.ZONES.forEach(function (bz, zIdx) {
      var id = bz.id;
      var zSpan = Math.max(200, bz.zMax - bz.zMin);
      var countPerSide = 8;
      for (var pi = 0; pi < countPerSide; pi++) {
        for (var side = -1; side <= 1; side += 2) {
          var seed = zIdx * 137 + pi * 17 + (side > 0 ? 9 : 2);
          var pz = bz.zMax - 28 - (pi / Math.max(1, countPerSide - 1)) * (zSpan - 56) + (seedRand(seed + 1) - 0.5) * 14;
          var px = side * (24 + seedRand(seed) * 40);
          var sc = 0.85 + seedRand(seed + 7) * 0.55;
          // Guarantee 4 distinct prop types rotating cleanly with side offset so neighbors never look identical
          var v = (pi + (side > 0 ? 2 : 0)) % 4;
          var ry = (seedRand(seed + 13) - 0.5) * 1.4;

          if (id === 'meadow') {
            if (v === 0) {
              // Cozy wooden cottage with pitched roof & glowing window
              _addBox(4.2 * sc, 3.0 * sc, 3.8 * sc, '#fde68a', px, 1.5 * sc, pz);
              _addCone(3.4 * sc, 2.6 * sc, 4, '#b91c1c', px, 4.3 * sc, pz);
              _addBox(1.1 * sc, 1.7 * sc, 0.2, '#78350f', px, 0.85 * sc, pz + 1.95 * sc);
              _addBox(0.9 * sc, 0.9 * sc, 0.2, '#fef08a', px + 1.2 * sc, 1.8 * sc, pz + 1.95 * sc, 0, '#facc15');
            } else if (v === 1) {
              // Stone wishing well with wooden roof
              _addCyl(1.9 * sc, 2.0 * sc, 1.5 * sc, 8, '#64748b', px, 0.75 * sc, pz);
              _addCyl(1.4 * sc, 1.4 * sc, 0.3, 8, '#0ea5e9', px, 1.42 * sc, pz, '#0284c7');
              _addBox(0.35 * sc, 3.4 * sc, 0.35 * sc, '#78350f', px - 1.5 * sc, 2.5 * sc, pz);
              _addBox(0.35 * sc, 3.4 * sc, 0.35 * sc, '#78350f', px + 1.5 * sc, 2.5 * sc, pz);
              _addCone(2.4 * sc, 1.7 * sc, 4, '#92400e', px, 4.8 * sc, pz);
            } else if (v === 2) {
              // Picnic bench + hay bales & flower tuft
              _addBox(3.6 * sc, 0.35 * sc, 1.8 * sc, '#a16207', px, 1.15 * sc, pz);
              _addBox(0.4 * sc, 1.15 * sc, 1.4 * sc, '#713f12', px - 1.2 * sc, 0.57 * sc, pz);
              _addBox(0.4 * sc, 1.15 * sc, 1.4 * sc, '#713f12', px + 1.2 * sc, 0.57 * sc, pz);
              _addCyl(1.1 * sc, 1.1 * sc, 1.6 * sc, 8, '#eab308', px + 2.8 * sc, 0.8 * sc, pz + 1.2);
              _addSph(0.75 * sc, '#f43f5e', px - 2.2 * sc, 0.65 * sc, pz + 1.5, true);
            } else {
              // Fruit tree (sparse, not every spot)
              _addCyl(0.55 * sc, 0.8 * sc, 4.2 * sc, 6, '#78350f', px, 2.1 * sc, pz);
              _addSph(2.6 * sc, '#22c55e', px, 5.2 * sc, pz);
              _addSph(0.45 * sc, '#ef4444', px + 1.5 * sc, 4.8 * sc, pz + 1.4 * sc, true);
              _addSph(0.42 * sc, '#ef4444', px - 1.3 * sc, 5.5 * sc, pz + 1.5 * sc, true);
            }
          } else if (id === 'coral') {
            if (v === 0) {
              // Beach boat / sailboat on sand
              _addBoxR(2.2 * sc, 1.0 * sc, 5.2 * sc, '#92400e', px, 0.55 * sc, pz, 0, ry, 0);
              _addCyl(0.14 * sc, 0.16 * sc, 5.0 * sc, 6, '#78350f', px, 3.2 * sc, pz);
              _addCone(2.0 * sc, 3.8 * sc, 3, '#f8fafc', px + 0.5 * sc, 3.6 * sc, pz);
            } else if (v === 1) {
              // Striped beach umbrella & lounger
              _addCyl(0.15 * sc, 0.15 * sc, 4.4 * sc, 6, '#e2e8f0', px, 2.2 * sc, pz);
              _addCone(2.8 * sc, 1.3 * sc, 8, '#06b6d4', px, 4.6 * sc, pz);
              _addBox(1.3 * sc, 0.45 * sc, 2.8 * sc, '#facc15', px + 1.8 * sc, 0.35 * sc, pz);
            } else if (v === 2) {
              // Glowing giant clam shell with pearl
              _addArch(2.0 * sc, 0.45 * sc, '#f472b6', px, 0.4 * sc, pz, ry);
              _addCyl(2.1 * sc, 2.2 * sc, 0.4 * sc, 10, '#fbcfe8', px, 0.25 * sc, pz);
              _addSph(0.85 * sc, '#ffffff', px, 1.05 * sc, pz, true);
            } else {
              // Coastal lighthouse mini-beacon
              _addCyl(0.9 * sc, 1.45 * sc, 6.4 * sc, 8, '#f8fafc', px, 3.2 * sc, pz);
              _addCyl(1.0 * sc, 1.15 * sc, 1.3 * sc, 8, '#ef4444', px, 4.2 * sc, pz);
              _addSph(0.85 * sc, '#fde047', px, 6.9 * sc, pz, true);
            }
          } else if (id === 'desert') {
            if (v === 0) {
              // Golden sandstone pyramid with glowing apex
              _addCone(4.8 * sc, 7.2 * sc, 4, '#f59e0b', px, 3.6 * sc, pz);
              _addOct(1.0 * sc, '#fef08a', px, 7.5 * sc, pz, '#facc15');
            } else if (v === 1) {
              // Desert oasis mini-pool + single palm
              _addCyl(3.4 * sc, 3.6 * sc, 0.35, 10, '#0ea5e9', px, 0.2 * sc, pz, '#0284c7');
              _addCyl(0.45 * sc, 0.6 * sc, 5.2 * sc, 6, '#92400e', px + 2.4 * sc, 2.6 * sc, pz);
              _addBox(4.0 * sc, 0.5 * sc, 1.1 * sc, '#16a34a', px + 2.4 * sc, 5.2 * sc, pz, 0.25);
              _addBox(1.1 * sc, 0.5 * sc, 4.0 * sc, '#15803d', px + 2.4 * sc, 5.2 * sc, pz, -0.25);
            } else if (v === 2) {
              // Ancient broken sandstone ruins arch + clay urns
              _addBox(1.3 * sc, 5.5 * sc, 1.3 * sc, '#d97706', px - 2.1 * sc, 2.75 * sc, pz);
              _addBox(1.3 * sc, 4.2 * sc, 1.3 * sc, '#b45309', px + 2.1 * sc, 2.1 * sc, pz);
              _addBox(5.6 * sc, 1.0 * sc, 1.4 * sc, '#f59e0b', px, 5.2 * sc, pz, 0.14);
              _addSph(0.9 * sc, '#9a3412', px - 0.8 * sc, 0.85 * sc, pz + 1.8);
            } else {
              // Desert camp tent + campfire
              _addCone(2.8 * sc, 3.4 * sc, 4, '#fef3c7', px, 1.7 * sc, pz);
              _addOct(0.65 * sc, '#f97316', px + 2.8 * sc, 0.65 * sc, pz + 1.5, '#ea580c');
              _addCyl(0.55 * sc, 0.65 * sc, 4.0 * sc, 6, '#16a34a', px - 3.2 * sc, 2.0 * sc, pz - 1.2);
            }
          } else if (id === 'jungle') {
            if (v === 0) {
              // Carved jungle tiki totem with glowing eyes
              _addBox(2.0 * sc, 7.2 * sc, 2.0 * sc, '#713f12', px, 3.6 * sc, pz);
              _addBox(2.6 * sc, 0.7 * sc, 2.6 * sc, '#b45309', px, 7.3 * sc, pz);
              _addSph(0.42 * sc, '#fde047', px - 0.45 * sc, 5.6 * sc, pz + 1.05 * sc, true);
              _addSph(0.42 * sc, '#fde047', px + 0.45 * sc, 5.6 * sc, pz + 1.05 * sc, true);
            } else if (v === 1) {
              // Giant glowing pink mushroom duo
              _addCyl(0.75 * sc, 1.05 * sc, 5.0 * sc, 7, '#fef3c7', px, 2.5 * sc, pz);
              _addCone(3.4 * sc, 2.4 * sc, 8, '#ec4899', px, 5.5 * sc, pz, '#db2777');
              _addCyl(0.4 * sc, 0.55 * sc, 2.6 * sc, 6, '#fef3c7', px + 2.1 * sc, 1.3 * sc, pz + 1.1);
              _addCone(1.8 * sc, 1.3 * sc, 7, '#a855f7', px + 2.1 * sc, 3.0 * sc, pz + 1.1, '#7e22ce');
            } else if (v === 2) {
              // Explorer camp tent + wooden crate + lantern
              _addCone(2.9 * sc, 3.6 * sc, 3, '#15803d', px, 1.8 * sc, pz);
              _addBox(1.6 * sc, 1.4 * sc, 1.6 * sc, '#a16207', px + 2.6 * sc, 0.7 * sc, pz + 1.0);
              _addSph(0.55 * sc, '#fef08a', px + 2.6 * sc, 1.9 * sc, pz + 1.0, true);
            } else {
              // Mossy jungle shrine arch with emerald crystal
              _addArch(2.6 * sc, 0.55 * sc, '#475569', px, 2.4 * sc, pz, ry);
              _addOct(1.2 * sc, '#10b981', px, 1.6 * sc, pz, '#059669');
            }
          } else if (id === 'ember') {
            if (v === 0) {
              // Volcanic crater with glowing magma core
              _addCyl(2.4 * sc, 4.6 * sc, 4.5 * sc, 8, '#1c1917', px, 2.25 * sc, pz);
              _addCyl(1.9 * sc, 1.9 * sc, 0.4, 8, '#f97316', px, 4.45 * sc, pz, '#ea580c');
              _addSph(0.9 * sc, '#fde047', px, 5.1 * sc, pz, true);
            } else if (v === 1) {
              // Jagged obsidian archway
              _addArch(3.0 * sc, 0.65 * sc, '#292524', px, 2.6 * sc, pz, ry, '#7c2d12');
              _addOct(1.0 * sc, '#ef4444', px, 5.8 * sc, pz, '#dc2626');
            } else if (v === 2) {
              // Forged iron fire brazier cauldron
              _addCyl(0.65 * sc, 1.1 * sc, 3.2 * sc, 6, '#334155', px, 1.6 * sc, pz);
              _addCyl(2.0 * sc, 1.2 * sc, 1.5 * sc, 8, '#1e293b', px, 3.6 * sc, pz);
              _addSph(1.3 * sc, '#f97316', px, 4.6 * sc, pz, true);
            } else {
              // Magma anvil forge & glowing cracked rock
              _addBox(3.4 * sc, 1.4 * sc, 1.8 * sc, '#0f172a', px, 1.1 * sc, pz);
              _addBox(1.8 * sc, 1.0 * sc, 1.4 * sc, '#1e293b', px, 0.5 * sc, pz);
              _addCyl(2.2 * sc, 2.5 * sc, 0.35, 9, '#dc2626', px + 2.8 * sc, 0.2 * sc, pz, '#f97316');
            }
          } else if (id === 'frost') {
            if (v === 0) {
              // Cozy snow igloo with warm glowing doorway
              _addSph(3.2 * sc, '#f8fafc', px, 0.4 * sc, pz);
              _addBox(1.8 * sc, 1.8 * sc, 2.0 * sc, '#e2e8f0', px, 0.9 * sc, pz + 2.8 * sc);
              _addBox(1.0 * sc, 1.2 * sc, 0.3, '#fef08a', px, 0.65 * sc, pz + 3.85 * sc, 0, '#f59e0b');
            } else if (v === 1) {
              // Snowman with carrot nose & red scarf + hat
              _addSph(1.9 * sc, '#f8fafc', px, 1.7 * sc, pz);
              _addSph(1.35 * sc, '#f8fafc', px, 3.9 * sc, pz);
              _addSph(0.95 * sc, '#f8fafc', px, 5.5 * sc, pz);
              _addCyl(1.0 * sc, 1.0 * sc, 0.35, 8, '#ef4444', px, 4.75 * sc, pz);
              _addCyl(0.65 * sc, 0.7 * sc, 1.2 * sc, 8, '#0f172a', px, 6.7 * sc, pz);
              _addCone(0.24 * sc, 1.0 * sc, 6, '#f97316', px, 5.5 * sc, pz + 1.05 * sc);
            } else if (v === 2) {
              // Striped North Pole candy-cane signpost + glowing lantern
              _addCyl(0.32 * sc, 0.36 * sc, 6.0 * sc, 6, '#f8fafc', px, 3.0 * sc, pz);
              _addCyl(0.38 * sc, 0.38 * sc, 1.4 * sc, 6, '#ef4444', px, 2.2 * sc, pz);
              _addCyl(0.38 * sc, 0.38 * sc, 1.4 * sc, 6, '#ef4444', px, 4.4 * sc, pz);
              _addBox(3.4 * sc, 0.9 * sc, 0.35, '#0284c7', px + 1.2 * sc, 5.0 * sc, pz, 0.1);
            } else {
              // Sparkling blue ice crystal cluster
              _addOct(2.8 * sc, '#7dd3fc', px, 3.4 * sc, pz, '#38bdf8');
              _addCone(1.5 * sc, 6.2 * sc, 5, '#bae6fd', px + 1.8 * sc, 3.1 * sc, pz, '#0ea5e9');
              _addCone(1.1 * sc, 4.4 * sc, 5, '#e0f2fe', px - 1.6 * sc, 2.2 * sc, pz + 1.0);
            }
          } else if (id === 'sky') {
            if (v === 0) {
              // Sunken gold treasure chest
              _addBox(3.2 * sc, 1.8 * sc, 2.2 * sc, '#78350f', px, 0.9 * sc, pz);
              _addBox(3.4 * sc, 0.6 * sc, 2.4 * sc, '#facc15', px, 1.9 * sc, pz, 0, '#eab308');
              _addSph(0.65 * sc, '#67e8f9', px, 2.5 * sc, pz, true);
            } else if (v === 1) {
              // Glowing giant jellyfish dome
              _addSph(2.6 * sc, '#22d3ee', px, 6.8 * sc, pz, true);
              _addCyl(0.18 * sc, 0.12 * sc, 4.6 * sc, 5, '#a855f7', px - 1.1 * sc, 3.8 * sc, pz, '#7e22ce');
              _addCyl(0.18 * sc, 0.12 * sc, 4.6 * sc, 5, '#a855f7', px + 1.1 * sc, 3.8 * sc, pz, '#7e22ce');
              _addCyl(0.18 * sc, 0.12 * sc, 4.6 * sc, 5, '#f472b6', px, 3.6 * sc, pz, '#db2777');
            } else if (v === 2) {
              // Giant sunken anchor monument
              _addCyl(0.45 * sc, 0.55 * sc, 6.8 * sc, 6, '#334155', px, 3.4 * sc, pz);
              _addBox(4.2 * sc, 0.7 * sc, 0.7 * sc, '#475569', px, 5.2 * sc, pz);
              _addArch(2.0 * sc, 0.45 * sc, '#64748b', px, 1.6 * sc, pz, 0);
            } else {
              // Coral arch + rising bubble pearls
              _addArch(2.8 * sc, 0.55 * sc, '#0284c7', px, 2.4 * sc, pz, ry, '#0369a1');
              _addSph(0.85 * sc, '#67e8f9', px - 1.2 * sc, 6.0 * sc, pz, true);
              _addSph(0.55 * sc, '#bae6fd', px + 1.0 * sc, 7.6 * sc, pz, true);
            }
          } else if (id === 'storm') {
            if (v === 0) {
              // Giant dino rib-cage skeleton
              _addBoxR(0.85 * sc, 7.8 * sc, 0.85 * sc, '#e5e7eb', px, 3.6 * sc, pz, 0, 0, side * 0.28);
              _addBoxR(0.85 * sc, 6.8 * sc, 0.85 * sc, '#d1d5db', px + side * 2.1, 3.1 * sc, pz + 2.4, 0, 0, side * -0.24);
              _addBoxR(0.85 * sc, 5.8 * sc, 0.85 * sc, '#f3f4f6', px - side * 1.4, 2.6 * sc, pz - 2.2, 0, 0, side * 0.18);
            } else if (v === 1) {
              // Bubbling tar pit + warning rock
              _addCyl(3.4 * sc, 3.7 * sc, 0.4, 10, '#0f172a', px, 0.22 * sc, pz);
              _addSph(0.95 * sc, '#334155', px + 1.0 * sc, 0.65 * sc, pz);
              _addOct(2.0 * sc, '#475569', px - 2.2 * sc, 1.4 * sc, pz + 1.4);
            } else if (v === 2) {
              // Prehistoric stone dolmen arch
              _addBox(1.5 * sc, 5.4 * sc, 1.5 * sc, '#78716c', px - 2.0 * sc, 2.7 * sc, pz);
              _addBox(1.5 * sc, 5.4 * sc, 1.5 * sc, '#78716c', px + 2.0 * sc, 2.7 * sc, pz);
              _addBox(6.2 * sc, 1.3 * sc, 2.0 * sc, '#a8a29e', px, 5.9 * sc, pz);
            } else {
              // Giant prehistoric fern palm
              _addCyl(0.7 * sc, 1.0 * sc, 5.8 * sc, 6, '#57534e', px, 2.9 * sc, pz);
              _addCone(3.4 * sc, 2.6 * sc, 6, '#15803d', px, 6.2 * sc, pz);
              _addCone(2.6 * sc, 2.0 * sc, 6, '#16a34a', px, 7.6 * sc, pz);
            }
          } else if (id === 'astral') {
            if (v === 0) {
              // Tesla lightning pylon
              _addCyl(0.6 * sc, 1.3 * sc, 9.2 * sc, 6, '#1e1b4b', px, 4.6 * sc, pz, '#4338ca');
              _addRing(2.2 * sc, 0.22 * sc, '#60a5fa', px, 6.5 * sc, pz);
              _addSph(1.3 * sc, '#facc15', px, 9.8 * sc, pz, true);
            } else if (v === 1) {
              // Floating rune rock island
              _addOct(2.8 * sc, '#334155', px, 5.2 * sc, pz);
              _addOct(1.2 * sc, '#38bdf8', px, 8.6 * sc, pz, '#0ea5e9');
            } else if (v === 2) {
              // Thunder altar gate
              _addArch(3.0 * sc, 0.5 * sc, '#6366f1', px, 2.8 * sc, pz, ry, '#4f46e5');
              _addBox(3.0 * sc, 1.2 * sc, 1.8 * sc, '#0f172a', px, 0.6 * sc, pz);
            } else {
              // Tall glowing storm crystal shard
              _addCone(2.0 * sc, 10.2 * sc, 4, '#312e81', px, 5.1 * sc, pz, '#6366f1');
              _addOct(1.0 * sc, '#fde047', px, 10.8 * sc, pz, '#eab308');
            }
          } else if (id === 'abyss') {
            if (v === 0) {
              // Ringed cosmic planet
              _addSph(2.5 * sc, '#8b5cf6', px, 7.2 * sc, pz, true);
              _addRing(4.2 * sc, 0.35, '#f472b6', px, 7.2 * sc, pz, 1.15);
            } else if (v === 1) {
              // Glowing UFO saucer floating overhead
              _addCyl(3.0 * sc, 3.6 * sc, 0.9 * sc, 12, '#64748b', px, 7.0 * sc, pz, '#334155');
              _addSph(1.4 * sc, '#22d3ee', px, 7.7 * sc, pz, true);
              _addCyl(0.9 * sc, 2.2 * sc, 6.2 * sc, 8, '#38bdf8', px, 3.4 * sc, pz, '#0ea5e9');
            } else if (v === 2) {
              // Starlight observatory dome
              _addCyl(2.6 * sc, 2.9 * sc, 3.8 * sc, 10, '#1e1b4b', px, 1.9 * sc, pz);
              _addSph(2.6 * sc, '#cbd5e1', px, 3.8 * sc, pz);
              _addCyl(0.45 * sc, 0.55 * sc, 3.6 * sc, 6, '#facc15', px + 1.5 * sc, 5.4 * sc, pz);
            } else {
              // Floating asteroid cluster with neon dust
              _addOct(2.1 * sc, '#475569', px, 5.2 * sc, pz);
              _addOct(1.3 * sc, '#a855f7', px + 2.2 * sc, 7.6 * sc, pz, '#7e22ce');
              _addOct(1.0 * sc, '#ec4899', px - 1.8 * sc, 3.4 * sc, pz, '#db2777');
            }
          } else if (id === 'cyber') {
            if (v === 0) {
              // Red Japanese Torii Gate!
              _addCyl(0.55 * sc, 0.65 * sc, 7.4 * sc, 8, '#dc2626', px - 2.6 * sc, 3.7 * sc, pz);
              _addCyl(0.55 * sc, 0.65 * sc, 7.4 * sc, 8, '#dc2626', px + 2.6 * sc, 3.7 * sc, pz);
              _addBox(7.2 * sc, 0.9 * sc, 1.1 * sc, '#b91c1c', px, 7.3 * sc, pz);
              _addBox(5.8 * sc, 0.6 * sc, 0.7 * sc, '#0f172a', px, 5.8 * sc, pz);
            } else if (v === 1) {
              // Glowing stone pagoda lantern tower
              _addBox(2.2 * sc, 1.6 * sc, 2.2 * sc, '#64748b', px, 0.8 * sc, pz);
              _addBox(1.5 * sc, 2.8 * sc, 1.5 * sc, '#94a3b8', px, 3.0 * sc, pz);
              _addBox(1.7 * sc, 1.6 * sc, 1.7 * sc, '#fef08a', px, 5.2 * sc, pz, 0, '#facc15');
              _addCone(2.6 * sc, 1.8 * sc, 4, '#334155', px, 6.8 * sc, pz);
            } else if (v === 2) {
              // Tea pavilion gazebo
              _addBox(4.0 * sc, 0.45 * sc, 4.0 * sc, '#78350f', px, 0.35 * sc, pz);
              _addCyl(0.3 * sc, 0.3 * sc, 4.2 * sc, 6, '#991b1b', px - 1.6 * sc, 2.4 * sc, pz - 1.6 * sc);
              _addCyl(0.3 * sc, 0.3 * sc, 4.2 * sc, 6, '#991b1b', px + 1.6 * sc, 2.4 * sc, pz - 1.6 * sc);
              _addCyl(0.3 * sc, 0.3 * sc, 4.2 * sc, 6, '#991b1b', px - 1.6 * sc, 2.4 * sc, pz + 1.6 * sc);
              _addCyl(0.3 * sc, 0.3 * sc, 4.2 * sc, 6, '#991b1b', px + 1.6 * sc, 2.4 * sc, pz + 1.6 * sc);
              _addCone(3.8 * sc, 2.2 * sc, 4, '#f472b6', px, 5.5 * sc, pz);
            } else {
              // Cherry blossom tree
              _addCyl(0.6 * sc, 0.85 * sc, 5.2 * sc, 6, '#57534e', px, 2.6 * sc, pz);
              _addSph(3.0 * sc, '#f472b6', px, 6.2 * sc, pz);
              _addSph(2.0 * sc, '#fbcfe8', px + 1.4, 7.1 * sc, pz);
            }
          } else if (id === 'nova') {
            if (v === 0) {
              // Marble column + golden flame brazier
              _addCyl(1.4 * sc, 1.6 * sc, 10.0 * sc, 8, '#e2e8f0', px, 5.0 * sc, pz);
              _addBox(3.6 * sc, 1.0 * sc, 3.6 * sc, '#cbd5e1', px, 10.2 * sc, pz);
              _addOct(1.4 * sc, '#facc15', px, 12.0 * sc, pz, '#f59e0b');
            } else if (v === 1) {
              // Stepped golden altar shrine
              _addBox(5.2 * sc, 1.2 * sc, 5.2 * sc, '#cbd5e1', px, 0.6 * sc, pz);
              _addBox(3.6 * sc, 1.2 * sc, 3.6 * sc, '#e2e8f0', px, 1.8 * sc, pz);
              _addSph(1.4 * sc, '#fef08a', px, 3.8 * sc, pz, true);
            } else if (v === 2) {
              // Grand titan arch gate
              _addArch(3.4 * sc, 0.7 * sc, '#f8fafc', px, 3.2 * sc, pz, ry);
              _addRing(1.6 * sc, 0.25 * sc, '#facc15', px, 4.6 * sc, pz);
            } else {
              // Golden sun obelisk
              _addBox(2.4 * sc, 10.0 * sc, 2.4 * sc, '#f59e0b', px, 5.0 * sc, pz, 0, '#d97706');
              _addCone(2.0 * sc, 3.0 * sc, 4, '#fef08a', px, 11.4 * sc, pz, '#facc15');
            }
          } else if (id === 'shadow') {
            if (v === 0) {
              _addArch(3.0 * sc, 0.65 * sc, '#0f172a', px, 2.8 * sc, pz, ry, '#581c87');
              _addOct(1.1 * sc, '#c084fc', px, 6.2 * sc, pz, '#9333ea');
            } else if (v === 1) {
              _addOct(2.6 * sc, '#7e22ce', px, 2.2 * sc, pz, '#a855f7');
              _addOct(1.8 * sc, '#c084fc', px + 1.8 * sc, 1.6 * sc, pz + 1.2, '#9333ea');
            } else if (v === 2) {
              _addBox(1.8 * sc, 6.2 * sc, 1.8 * sc, '#1e293b', px, 3.1 * sc, pz);
              _addSph(1.0 * sc, '#e879f9', px, 6.8 * sc, pz, true);
            } else {
              _addCone(3.4 * sc, 11.5 * sc, 4, '#0f172a', px, 5.75 * sc, pz);
            }
          } else if (id === 'glacier') {
            if (v === 0) {
              _addArch(3.2 * sc, 0.6 * sc, '#7dd3fc', px, 2.8 * sc, pz, ry, '#0284c7');
            } else if (v === 1) {
              _addOct(3.4 * sc, '#38bdf8', px, 4.0 * sc, pz, '#0284c7');
              _addCone(1.8 * sc, 8.8 * sc, 6, '#bae6fd', px + 2.0, 4.4 * sc, pz, '#0ea5e9');
            } else if (v === 2) {
              _addBox(4.0 * sc, 1.5 * sc, 2.8 * sc, '#e0f2fe', px, 0.75 * sc, pz);
              _addBox(3.8 * sc, 5.2 * sc, 0.9 * sc, '#7dd3fc', px, 3.4 * sc, pz - 1.0 * sc, 0, '#38bdf8');
            } else {
              _addCone(1.4 * sc, 6.5 * sc, 5, '#0ea5e9', px - 1.8, 3.25 * sc, pz, '#0284c7');
              _addCone(1.4 * sc, 6.5 * sc, 5, '#38bdf8', px + 1.8, 3.25 * sc, pz, '#0ea5e9');
              _addSph(1.2 * sc, '#f0f9ff', px, 6.2 * sc, pz, true);
            }
          } else if (id === 'dragon_peak') {
            if (v === 0) {
              _addCone(2.6 * sc, 10.5 * sc, 5, '#450a0a', px, 5.25 * sc, pz, '#dc2626');
              _addSph(1.4 * sc, '#f97316', px, 11.0 * sc, pz, true);
            } else if (v === 1) {
              _addCyl(2.2 * sc, 1.4 * sc, 2.6 * sc, 8, '#1c1917', px, 1.3 * sc, pz);
              _addSph(1.6 * sc, '#fb923c', px, 3.1 * sc, pz, true);
            } else if (v === 2) {
              _addArch(3.2 * sc, 0.7 * sc, '#7f1d1d', px, 3.0 * sc, pz, ry, '#b91c1c');
              _addOct(1.2 * sc, '#fde047', px, 2.0 * sc, pz, '#f59e0b');
            } else {
              _addBox(2.4 * sc, 6.2 * sc, 2.4 * sc, '#292524', px, 3.1 * sc, pz);
              _addCone(1.6 * sc, 3.2 * sc, 4, '#ef4444', px, 7.8 * sc, pz, '#f97316');
            }
          } else if (id === 'infinity') {
            if (v === 0) {
              _addRing(4.0 * sc, 0.42, '#a855f7', px, 6.2 * sc, pz, 0.15);
              _addRing(2.6 * sc, 0.28, '#22d3ee', px, 6.2 * sc, pz, Math.PI / 2);
              _addOct(1.3 * sc, '#f472b6', px, 6.2 * sc, pz, '#db2777');
            } else if (v === 1) {
              _addBoxR(2.8 * sc, 2.8 * sc, 2.8 * sc, '#6366f1', px, 5.4 * sc, pz, 0.6, 0.7, 0.3, '#4f46e5');
              _addBoxR(1.8 * sc, 1.8 * sc, 1.8 * sc, '#22d3ee', px + 2.2, 7.8 * sc, pz, 0.2, 0.5, 0.8, '#06b6d4');
            } else if (v === 2) {
              _addCyl(0.7 * sc, 1.2 * sc, 11.0 * sc, 8, '#e879f9', px, 5.5 * sc, pz, '#c026d3');
            } else {
              _addOct(2.8 * sc, '#1e1b4b', px, 3.5 * sc, pz);
              _addSph(1.5 * sc, '#67e8f9', px, 7.2 * sc, pz, true);
            }
          } else if (id === 'neon_lab') {
            if (v === 0) {
              _addBox(2.4 * sc, 9.6 * sc, 2.4 * sc, '#0f172a', px, 4.8 * sc, pz, 0, '#06b6d4');
              _addBox(3.4 * sc, 0.55, 3.4 * sc, '#22d3ee', px, 9.8 * sc, pz, 0, '#22d3ee');
            } else if (v === 1) {
              _addArch(3.2 * sc, 0.55 * sc, '#ec4899', px, 3.0 * sc, pz, ry, '#db2777');
            } else if (v === 2) {
              _addCyl(1.4 * sc, 1.4 * sc, 5.6 * sc, 10, '#22d3ee', px, 3.2 * sc, pz, '#06b6d4');
              _addCyl(1.7 * sc, 1.7 * sc, 0.7 * sc, 10, '#334155', px, 0.35 * sc, pz);
              _addCyl(1.7 * sc, 1.7 * sc, 0.7 * sc, 10, '#334155', px, 6.2 * sc, pz);
            } else {
              _addBox(3.6 * sc, 3.2 * sc, 1.4 * sc, '#1e293b', px, 2.6 * sc, pz);
              _addBox(3.0 * sc, 2.2 * sc, 0.3, '#f472b6', px, 2.8 * sc, pz + 0.75 * sc, 0, '#ec4899');
            }
          } else if (id === 'celestial') {
            if (v === 0) {
              _addArch(3.2 * sc, 0.55 * sc, '#fefce8', px, 3.0 * sc, pz, ry);
              _addSph(1.3 * sc, '#fde047', px, 6.6 * sc, pz, true);
            } else if (v === 1) {
              _addSph(2.2 * sc, '#fde047', px, 8.8 * sc, pz, true);
              _addRing(3.4 * sc, 0.25, '#facc15', px, 8.8 * sc, pz, 0.5);
            } else if (v === 2) {
              _addCyl(2.8 * sc, 2.0 * sc, 1.4 * sc, 10, '#f8fafc', px, 0.7 * sc, pz);
              _addCyl(2.2 * sc, 2.2 * sc, 0.3, 10, '#38bdf8', px, 1.4 * sc, pz, '#0ea5e9');
            } else {
              _addCyl(1.0 * sc, 1.2 * sc, 8.8 * sc, 8, '#fefce8', px, 4.4 * sc, pz);
              _addBox(5.4 * sc, 0.8 * sc, 1.2 * sc, '#facc15', px, 7.6 * sc, pz, 0.12, '#eab308');
            }
          } else if (id === 'solar_core') {
            if (v === 0) {
              _addRing(3.6 * sc, 0.55, '#f97316', px, 5.4 * sc, pz, 0.1);
              _addSph(1.6 * sc, '#fef08a', px, 5.4 * sc, pz, true);
            } else if (v === 1) {
              _addCone(2.8 * sc, 11.2 * sc, 5, '#ea580c', px, 5.6 * sc, pz, '#f59e0b');
            } else if (v === 2) {
              _addOct(3.0 * sc, '#facc15', px, 4.2 * sc, pz, '#f59e0b');
            } else {
              _addBox(2.4 * sc, 7.8 * sc, 2.4 * sc, '#9a3412', px, 3.9 * sc, pz, 0, '#ea580c');
              _addSph(1.8 * sc, '#fde047', px, 8.8 * sc, pz, true);
            }
          } else if (id === 'emerald_rift') {
            if (v === 0) { _addOct(3.4 * sc, '#10b981', px, 4.0 * sc, pz, '#059669'); _addRing(4.0 * sc, 0.25, '#6ee7b7', px, 4.0 * sc, pz); }
            else if (v === 1) { _addArch(3.4 * sc, 0.65 * sc, '#065f46', px, 3.2 * sc, pz, ry, '#10b981'); }
            else if (v === 2) { _addCyl(1.4 * sc, 1.8 * sc, 8.6 * sc, 6, '#047857', px, 4.3 * sc, pz, '#059669'); _addSph(1.5 * sc, '#a7f3d0', px, 9.2 * sc, pz, true); }
            else { _addCone(3.0 * sc, 9.5 * sc, 5, '#064e3b', px, 4.75 * sc, pz); }
          } else if (id === 'crimson_dunes') {
            if (v === 0) { _addCone(4.8 * sc, 8.5 * sc, 4, '#991b1b', px, 4.25 * sc, pz, '#dc2626'); }
            else if (v === 1) { _addArch(3.2 * sc, 0.65 * sc, '#b91c1c', px, 3.0 * sc, pz, ry); }
            else if (v === 2) { _addBox(2.4 * sc, 7.2 * sc, 2.4 * sc, '#7f1d1d', px, 3.6 * sc, pz); _addOct(1.4 * sc, '#f97316', px, 8.2 * sc, pz, '#ea580c'); }
            else { _addCyl(3.0 * sc, 3.2 * sc, 0.4, 9, '#f97316', px, 0.22 * sc, pz, '#ea580c'); }
          } else if (id === 'thunder_citadel') {
            if (v === 0) { _addBox(2.8 * sc, 11.0 * sc, 2.8 * sc, '#172554', px, 5.5 * sc, pz, 0, '#1d4ed8'); _addSph(1.6 * sc, '#fde047', px, 11.6 * sc, pz, true); }
            else if (v === 1) { _addRing(3.4 * sc, 0.35, '#38bdf8', px, 6.2 * sc, pz, 0.2); _addOct(1.6 * sc, '#fde047', px, 6.2 * sc, pz, '#facc15'); }
            else if (v === 2) { _addArch(3.5 * sc, 0.6 * sc, '#3b82f6', px, 3.2 * sc, pz, ry, '#2563eb'); }
            else { _addCyl(0.8 * sc, 1.4 * sc, 9.6 * sc, 8, '#1e3a8a', px, 4.8 * sc, pz, '#3b82f6'); }
          } else if (id === 'aurora_tundra') {
            if (v === 0) { _addArch(4.0 * sc, 0.45 * sc, '#2dd4bf', px, 3.8 * sc, pz, ry, '#14b8a6'); _addArch(2.8 * sc, 0.35 * sc, '#c084fc', px, 3.0 * sc, pz, ry, '#a855f7'); }
            else if (v === 1) { _addOct(3.2 * sc, '#5eead4', px, 4.0 * sc, pz, '#14b8a6'); }
            else if (v === 2) { _addCone(2.6 * sc, 9.8 * sc, 6, '#e0f2fe', px, 4.9 * sc, pz, '#2dd4bf'); }
            else { _addSph(2.0 * sc, '#c084fc', px, 7.2 * sc, pz, true); _addRing(3.2 * sc, 0.22, '#2dd4bf', px, 7.2 * sc, pz); }
          } else if (id === 'obsidian_forge') {
            if (v === 0) { _addBox(3.6 * sc, 1.6 * sc, 2.0 * sc, '#18181b', px, 1.2 * sc, pz); _addCyl(2.4 * sc, 2.6 * sc, 0.4, 8, '#f97316', px + 2.8 * sc, 0.25, pz, '#ea580c'); }
            else if (v === 1) { _addCyl(2.6 * sc, 4.2 * sc, 5.8 * sc, 8, '#09090b', px, 2.9 * sc, pz, '#7c2d12'); _addSph(1.6 * sc, '#fb923c', px, 6.4 * sc, pz, true); }
            else if (v === 2) { _addArch(3.6 * sc, 0.75 * sc, '#27272a', px, 3.4 * sc, pz, ry, '#ea580c'); }
            else { _addBox(2.2 * sc, 10.2 * sc, 2.2 * sc, '#18181b', px, 5.1 * sc, pz, 0, '#f97316'); }
          } else if (id === 'starlight_reef') {
            if (v === 0) { _addSph(2.6 * sc, '#38bdf8', px, 6.8 * sc, pz, true); _addRing(4.0 * sc, 0.28, '#f472b6', px, 6.8 * sc, pz, 0.8); }
            else if (v === 1) { _addArch(3.4 * sc, 0.55 * sc, '#0ea5e9', px, 3.2 * sc, pz, ry, '#38bdf8'); _addSph(1.0 * sc, '#f472b6', px, 6.8 * sc, pz, true); }
            else if (v === 2) { _addCyl(1.1 * sc, 1.8 * sc, 8.8 * sc, 7, '#0369a1', px, 4.4 * sc, pz, '#0284c7'); }
            else { _addOct(2.4 * sc, '#f472b6', px, 3.8 * sc, pz, '#db2777'); }
          } else if (id === 'void_sanctum') {
            if (v === 0) { _addRing(4.2 * sc, 0.45, '#8b5cf6', px, 6.4 * sc, pz, 0.15); _addOct(1.8 * sc, '#f43f5e', px, 6.4 * sc, pz, '#e11d48'); }
            else if (v === 1) { _addBox(2.6 * sc, 11.4 * sc, 2.6 * sc, '#1e1b4b', px, 5.7 * sc, pz, 0, '#7c3aed'); }
            else if (v === 2) { _addArch(3.6 * sc, 0.7 * sc, '#4c1d95', px, 3.4 * sc, pz, ry, '#8b5cf6'); }
            else { _addCone(2.8 * sc, 10.6 * sc, 4, '#2e1065', px, 5.3 * sc, pz, '#c084fc'); }
          } else if (id === 'prisma_kingdom') {
            if (v === 0) { _addOct(3.2 * sc, '#ec4899', px, 4.2 * sc, pz, '#db2777'); _addOct(2.2 * sc, '#22d3ee', px + 2.2 * sc, 2.8 * sc, pz, '#06b6d4'); }
            else if (v === 1) { _addArch(3.6 * sc, 0.6 * sc, '#f472b6', px, 3.4 * sc, pz, ry, '#ec4899'); }
            else if (v === 2) { _addBox(3.4 * sc, 9.2 * sc, 3.4 * sc, '#f8fafc', px, 4.6 * sc, pz); _addCone(3.0 * sc, 3.4 * sc, 4, '#22d3ee', px, 10.9 * sc, pz, '#06b6d4'); }
            else { _addRing(3.4 * sc, 0.3, '#facc15', px, 6.8 * sc, pz, 0.6); _addSph(1.6 * sc, '#ec4899', px, 6.8 * sc, pz, true); }
          } else if (id === 'astral_crown') {
            if (v === 0) { _addCyl(1.2 * sc, 1.6 * sc, 11.4 * sc, 8, '#fef08a', px, 5.7 * sc, pz, '#f59e0b'); _addRing(3.2 * sc, 0.3, '#818cf8', px, 11.8 * sc, pz); }
            else if (v === 1) { _addArch(4.0 * sc, 0.65 * sc, '#fbbf24', px, 3.8 * sc, pz, ry, '#f59e0b'); }
            else if (v === 2) { _addOct(3.0 * sc, '#818cf8', px, 5.0 * sc, pz, '#6366f1'); }
            else { _addSph(2.4 * sc, '#fde047', px, 9.2 * sc, pz, true); }
          } else if (id === 'eternal_apex') {
            if (v === 0) { _addBox(3.0 * sc, 14.5 * sc, 3.0 * sc, '#09090b', px, 7.25 * sc, pz, 0, '#f43f5e'); _addRing(4.2 * sc, 0.35, '#fef08a', px, 15.0 * sc, pz); }
            else if (v === 1) { _addArch(4.2 * sc, 0.75 * sc, '#fef08a', px, 4.0 * sc, pz, ry, '#facc15'); _addOct(2.0 * sc, '#f43f5e', px, 4.5 * sc, pz, '#e11d48'); }
            else if (v === 2) { _addRing(4.0 * sc, 0.4, '#2dd4bf', px, 7.8 * sc, pz, 0.25); _addRing(2.8 * sc, 0.3, '#f472b6', px, 7.8 * sc, pz, Math.PI / 2); }
            else { _addCone(3.4 * sc, 13.0 * sc, 6, '#18181b', px, 6.5 * sc, pz, '#fef08a'); }
          } else {
            // Omega Horizon
            if (v === 0) {
              _addBox(2.6 * sc, 13.0 * sc, 2.6 * sc, '#18181b', px, 6.5 * sc, pz, 0, '#f472b6');
              _addRing(3.4 * sc, 0.3, '#facc15', px, 13.6 * sc, pz);
            } else if (v === 1) {
              _addArch(3.8 * sc, 0.65 * sc, '#ec4899', px, 3.6 * sc, pz, ry, '#db2777');
              _addOct(1.8 * sc, '#2dd4bf', px, 4.2 * sc, pz, '#14b8a6');
            } else if (v === 2) {
              _addBox(4.8 * sc, 1.8 * sc, 3.2 * sc, '#18181b', px, 0.9 * sc, pz, 0, '#7e22ce');
              _addBox(4.4 * sc, 6.4 * sc, 1.0 * sc, '#27272a', px, 4.2 * sc, pz - 1.1, 0, '#ec4899');
            } else {
              _addCyl(1.0 * sc, 1.5 * sc, 10.5 * sc, 8, '#0f172a', px, 5.25 * sc, pz, '#14b8a6');
              _addRing(2.6 * sc, 0.25, '#facc15', px, 7.8 * sc, pz);
              _addRing(2.0 * sc, 0.25, '#f472b6', px, 10.2 * sc, pz, 0.8);
            }
          }
        }
      }
    });

    // 2. 64 Roadside glowing lanterns flanking the entire straight highway
    var lCount = 328;
    var lPosts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.24, 5.4, 6), new THREE.MeshLambertMaterial({ color: '#1e293b' }), lCount);
    var lBulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 8, 8), new THREE.MeshBasicMaterial({ color: '#fef08a' }), lCount);
    for (var li = 0; li < lCount; li++) {
      var lSide = li % 2 === 0 ? -1 : 1;
      var lz = 340 - Math.floor(li / 2) * 84;
      dummy.position.set(lSide * 15.2, 2.7, lz); dummy.scale.setScalar(1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix();
      lPosts.setMatrixAt(li, dummy.matrix);
      dummy.position.set(lSide * 15.2, 5.6, lz); dummy.updateMatrix();
      lBulbs.setMatrixAt(li, dummy.matrix);
    }
    scene.add(lPosts, lBulbs);

    // 3. 72 Glowing Crystals & Spires marking the deep wild flanks
    var cCount = 120;
    var crystals = new THREE.InstancedMesh(new THREE.OctahedronGeometry(2.6, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#38bdf8', emissiveIntensity: 0.45 }), cCount);
    for (var ci = 0; ci < cCount; ci++) {
      var cs = ci % 2 === 0 ? -1 : 1;
      var cz = 180 - (ci / cCount) * 2180;
      var cx = cs * (48 + seedRand(ci * 5.3) * 16);
      dummy.position.set(cx, 3.0, cz);
      dummy.scale.set(0.9, 1.4 + seedRand(ci) * 1.3, 0.9);
      dummy.rotation.set(0.12, seedRand(ci * 2) * 3, -0.08);
      dummy.updateMatrix();
      crystals.setMatrixAt(ci, dummy.matrix);
      var czObj = C.ZONES.find(function (z) { return cz <= z.zMax && cz >= z.zMin; }) || C.ZONES[0];
      colorTmp.set((biomeStyle[czObj.id] || biomeStyle.meadow).cry);
      crystals.setColorAt(ci, colorTmp);
    }
    if (crystals.instanceColor) crystals.instanceColor.needsUpdate = true;
    scene.add(crystals);

    // 4. 220 Biome-tinted layered boulder clusters along the flanks
    var rockCount = 220;
    var rocks = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1.5, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.88, flatShading: true }), rockCount);
    for (var ri = 0; ri < rockCount; ri++) {
      var rs = ri % 2 === 0 ? -1 : 1;
      var rz = 190 - (ri / rockCount) * 2340;
      var rx = rs * (18 + seedRand(ri * 4.1) * 52);
      var rSc = 0.65 + seedRand(ri * 7.3) * 1.35;
      dummy.position.set(rx, rSc * 0.55, rz);
      dummy.scale.set(rSc * 1.25, rSc * 0.78, rSc);
      dummy.rotation.set(seedRand(ri) * 0.5, seedRand(ri * 2.1) * 6.28, seedRand(ri * 3.1) * 0.4);
      dummy.updateMatrix();
      rocks.setMatrixAt(ri, dummy.matrix);
      var rzObj = C.ZONES.find(function (z) { return rz <= z.zMax && rz >= z.zMin; }) || C.ZONES[0];
      colorTmp.set(rzObj.color).lerp(new THREE.Color('#475569'), 0.62);
      rocks.setColorAt(ri, colorTmp);
    }
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    scene.add(rocks);

    // 5. 300 Glowing biome shrubs / flowers / tufts beside the highway
    var bushCount = 300;
    var bushes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.95, 0), new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#1e293b', emissiveIntensity: 0.2, roughness: 0.72 }), bushCount);
    for (var bi = 0; bi < bushCount; bi++) {
      var bs = bi % 2 === 0 ? -1 : 1;
      var bz2 = 345 - (bi / bushCount) * 2520;
      var bx2 = bs * (13.6 + seedRand(bi * 8.9) * 14);
      var bSc = 0.55 + seedRand(bi * 5.7) * 0.85;
      dummy.position.set(bx2, bSc * 0.42, bz2);
      dummy.scale.set(bSc * 1.2, bSc * 0.72, bSc * 1.2);
      dummy.rotation.set(0, seedRand(bi * 1.7) * 6.28, 0);
      dummy.updateMatrix();
      bushes.setMatrixAt(bi, dummy.matrix);
      var bzObj = C.ZONES.find(function (z) { return bz2 <= z.zMax && bz2 >= z.zMin; }) || C.ZONES[0];
      colorTmp.set((biomeStyle[bzObj.id] || biomeStyle.meadow).cry).lerp(new THREE.Color((biomeStyle[bzObj.id] || biomeStyle.meadow).tree), 0.45);
      bushes.setColorAt(bi, colorTmp);
    }
    if (bushes.instanceColor) bushes.instanceColor.needsUpdate = true;
    scene.add(bushes);

    // 6. Grand Biome Gate Arches marking each biome entrance
    C.ZONES.forEach(function (z) {
      if (z.zMax >= 205) return; // Safe line already has its own gate
      var gate = new THREE.Group();
      var gMat = new THREE.MeshStandardMaterial({ color: '#0f172a', emissive: z.color, emissiveIntensity: 0.35, roughness: 0.35, metalness: 0.45 });
      var lp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12, 1.8), gMat);
      lp.position.set(-16.5, 6, 0);
      var rp = new THREE.Mesh(new THREE.BoxGeometry(1.8, 12, 1.8), gMat);
      rp.position.set(16.5, 6, 0);
      var bar = new THREE.Mesh(new THREE.BoxGeometry(35.2, 1.6, 2.0), gMat);
      bar.position.set(0, 12.2, 0);
      var banner = new THREE.Mesh(
        new THREE.BoxGeometry(12.5, 2.8, 0.32),
        new THREE.MeshBasicMaterial({ map: makeSignTexture(z.name.toUpperCase(), 'WILD ZONE • PvP ON', z.color) })
      );
      banner.position.set(0, 12.2, 1.05);
      var bannerBack = banner.clone();
      bannerBack.position.z = -1.05;
      bannerBack.rotation.y = Math.PI;
      gate.add(lp, rp, bar, banner, bannerBack);
      gate.position.set(0, 0, z.zMax);
      scene.add(gate);
    });

    return { centerCrystal: crystal, omegaGem: aGem, eventTmGroups: eventTmGroups };
  }

  function buildPavilion(title, subtitle, accentColor, roofColor) {
    var g = new THREE.Group();
    var base = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 5.0, 0.5, 16), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 }));
    base.position.y = 0.25; base.receiveShadow = true; g.add(base);
    var pMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', roughness: 0.55 });
    for (var i = 0; i < 4; i++) {
      var a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      var p = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 4.4, 8), pMat);
      p.position.set(Math.cos(a) * 3.4, 2.5, Math.sin(a) * 3.4); p.castShadow = true; g.add(p);
    }
    var roof = new THREE.Mesh(new THREE.ConeGeometry(5.3, 2.6, 8), new THREE.MeshStandardMaterial({ color: roofColor, roughness: 0.45 }));
    roof.position.y = 5.8; roof.castShadow = true; g.add(roof);
    var sign = new THREE.Mesh(new THREE.BoxGeometry(5.4, 1.7, 0.22), new THREE.MeshBasicMaterial({ map: makeSignTexture(title, subtitle, accentColor) }));
    sign.position.set(0, 4.4, 3.3); g.add(sign);
    var gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), new THREE.MeshStandardMaterial({ color: accentColor, emissive: accentColor, emissiveIntensity: 0.6 }));
    gem.position.set(0, 7.6, 0); g.add(gem);
    return g;
  }

  // 30 UNIQUE ROBLOX-INSPIRED 3D TREADMILL MODELS (distinct silhouettes, props & animations!)
  var TREADMILL_TIERS = [
    { name: 'Basic Treadmill',      deck: '#0f172a', belt: '#06b6d4', con: '#0ea5e9', trim: '#22d3ee', style: 'basic' },
    { name: 'Sci-Fi Treadmill',     deck: '#0c4a6e', belt: '#22d3ee', con: '#38bdf8', trim: '#7dd3fc', style: 'rails' },
    { name: 'Flame Treadmill',      deck: '#7c2d12', belt: '#f97316', con: '#ef4444', trim: '#fde047', style: 'flames' },
    { name: 'Celebrity VIP',        deck: '#881337', belt: '#fb7185', con: '#facc15', trim: '#fde047', style: 'vip' },
    { name: 'Golden Treadmill',     deck: '#78350f', belt: '#f59e0b', con: '#fbbf24', trim: '#fef08a', style: 'crown' },
    { name: 'Freeze Treadmill',     deck: '#083344', belt: '#67e8f9', con: '#38bdf8', trim: '#e0f2fe', style: 'spires' },
    { name: 'Lucky Block',          deck: '#713f12', belt: '#eab308', con: '#facc15', trim: '#fef08a', style: 'cubes' },
    { name: 'Hacker Matrix',        deck: '#052e16', belt: '#22c55e', con: '#4ade80', trim: '#86efac', style: 'orbit_cubes' },
    { name: 'Demonic Treadmill',    deck: '#18050a', belt: '#dc2626', con: '#ef4444', trim: '#fb7185', style: 'horns' },
    { name: 'Angelic Treadmill',    deck: '#f8fafc', belt: '#fde047', con: '#ffffff', trim: '#fef08a', style: 'wings' },
    { name: 'Astral Treadmill',     deck: '#1e1b4b', belt: '#a855f7', con: '#818cf8', trim: '#2dd4bf', style: 'rings' },
    { name: 'Guardian Treadmill',   deck: '#1e293b', belt: '#38bdf8', con: '#fbbf24', trim: '#fef08a', style: 'pillars' },
    { name: 'Alien UFO',            deck: '#064e3b', belt: '#4ade80', con: '#22d3ee', trim: '#a3e635', style: 'ufo' },
    { name: 'Candy Swirl',          deck: '#831843', belt: '#f472b6', con: '#fbcfe8', trim: '#38bdf8', style: 'pillars' },
    { name: 'Sakura Blossom',       deck: '#9d174d', belt: '#f9a8d4', con: '#fce7f3', trim: '#fbbf24', style: 'wings' },
    { name: 'Toxic Slime',          deck: '#1a2e05', belt: '#84cc16', con: '#a3e635', trim: '#bef264', style: 'cubes' },
    { name: 'Emerald Dragon',       deck: '#064e3b', belt: '#10b981', con: '#34d399', trim: '#fde047', style: 'horns' },
    { name: 'Ocean Tsunami',        deck: '#0c4a6e', belt: '#0284c7', con: '#38bdf8', trim: '#a5f3fc', style: 'flames' },
    { name: 'Volcano Core',         deck: '#450a0a', belt: '#ea580c', con: '#dc2626', trim: '#fde047', style: 'spires' },
    { name: 'Thunder Volt',         deck: '#1e1b4b', belt: '#facc15', con: '#38bdf8', trim: '#ffffff', style: 'rails' },
    { name: 'Shadow Reaper',        deck: '#09090b', belt: '#6366f1', con: '#312e81', trim: '#e879f9', style: 'horns' },
    { name: 'Diamond Royal',        deck: '#164e63', belt: '#22d3ee', con: '#e0f2fe', trim: '#ffffff', style: 'crown' },
    { name: 'Pirate Galleon',       deck: '#451a03', belt: '#d97706', con: '#92400e', trim: '#fef08a', style: 'vip' },
    { name: 'Synthwave 80s',        deck: '#2e1065', belt: '#e879f9', con: '#06b6d4', trim: '#f472b6', style: 'rings' },
    { name: 'Crystal Cavern',       deck: '#1e1b4b', belt: '#818cf8', con: '#c084fc', trim: '#67e8f9', style: 'spires' },
    { name: 'Solar Flare',          deck: '#7c2d12', belt: '#fbbf24', con: '#f97316', trim: '#ffffff', style: 'orbit_cubes' },
    { name: 'Void Portal',          deck: '#020617', belt: '#7c3aed', con: '#4c1d95', trim: '#2dd4bf', style: 'ufo' },
    { name: 'Phoenix Ascent',       deck: '#7f1d1d', belt: '#f97316', con: '#fbbf24', trim: '#fef08a', style: 'wings' },
    { name: 'Titan Monolith',       deck: '#1e293b', belt: '#e2e8f0', con: '#fbbf24', trim: '#38bdf8', style: 'pillars' },
    { name: 'Omega Infinity',       deck: '#09090b', belt: '#2dd4bf', con: '#f472b6', trim: '#fde047', style: 'omega' },
    { name: 'Neon Pulse',           deck: '#0f172a', belt: '#22d3ee', con: '#a855f7', trim: '#f472b6', style: 'rails' },
    { name: 'Plasma Inferno',       deck: '#450a0a', belt: '#f97316', con: '#ef4444', trim: '#fde047', style: 'flames' },
    { name: 'Royal Velvet',         deck: '#4c0519', belt: '#fb7185', con: '#facc15', trim: '#ffffff', style: 'vip' },
    { name: 'Emperor Gold',         deck: '#451a03', belt: '#fbbf24', con: '#f59e0b', trim: '#ffffff', style: 'crown' },
    { name: 'Glacier Peak',         deck: '#082f49', belt: '#7dd3fc', con: '#bae6fd', trim: '#ffffff', style: 'spires' },
    { name: 'Mystery Cube',         deck: '#422006', belt: '#facc15', con: '#fb923c', trim: '#fef08a', style: 'cubes' },
    { name: 'Quantum Code',         deck: '#022c22', belt: '#34d399', con: '#10b981', trim: '#a7f3d0', style: 'orbit_cubes' },
    { name: 'Crimson Overlord',     deck: '#1f0206', belt: '#ef4444', con: '#b91c1c', trim: '#fde047', style: 'horns' },
    { name: 'Seraphim Wings',       deck: '#f1f5f9', belt: '#fde047', con: '#e0f2fe', trim: '#fbbf24', style: 'wings' },
    { name: 'Nebula Vortex',        deck: '#1e1b4b', belt: '#c084fc', con: '#818cf8', trim: '#38bdf8', style: 'rings' },
    { name: 'Aegis Citadel',        deck: '#0f172a', belt: '#60a5fa', con: '#facc15', trim: '#e2e8f0', style: 'pillars' },
    { name: 'Mothership X',         deck: '#052e16', belt: '#4ade80', con: '#2dd4bf', trim: '#facc15', style: 'ufo' },
    { name: 'Bubblegum Pop',        deck: '#500724', belt: '#f472b6', con: '#38bdf8', trim: '#fef08a', style: 'cubes' },
    { name: 'Jade Lotus',           deck: '#022c22', belt: '#2dd4bf', con: '#4ade80', trim: '#fde047', style: 'wings' },
    { name: 'Acid Reactor',         deck: '#1a2e05', belt: '#a3e635', con: '#22c55e', trim: '#fef08a', style: 'orbit_cubes' },
    { name: 'Obsidian Fang',        deck: '#09090b', belt: '#a855f7', con: '#ef4444', trim: '#fde047', style: 'horns' },
    { name: 'Leviathan Wave',       deck: '#0c4a6e', belt: '#06b6d4', con: '#2563eb', trim: '#e0f2fe', style: 'flames' },
    { name: 'Magma Titan',          deck: '#431407', belt: '#ea580c', con: '#facc15', trim: '#ffedd5', style: 'pillars' },
    { name: 'Lightning Core',       deck: '#172554', belt: '#fde047', con: '#60a5fa', trim: '#ffffff', style: 'rings' },
    { name: 'Phantom Wraith',       deck: '#09090b', belt: '#818cf8', con: '#c084fc', trim: '#2dd4bf', style: 'ufo' },
    { name: 'Sapphire Crown',       deck: '#1e3a8a', belt: '#38bdf8', con: '#e0f2fe', trim: '#fde047', style: 'crown' },
    { name: 'Ruby Throne',          deck: '#7f1d1d', belt: '#f43f5e', con: '#fbbf24', trim: '#ffffff', style: 'vip' },
    { name: 'Retro Laser',          deck: '#3b0764', belt: '#e879f9', con: '#22d3ee', trim: '#fde047', style: 'rails' },
    { name: 'Infinity God',         deck: '#09090b', belt: '#fde047', con: '#2dd4bf', trim: '#f472b6', style: 'omega' },
  ];

  function buildTreadmillStyle(container, lv) {
    while (container.children.length > 0) container.remove(container.children[0]);
    var idx = Math.min(TREADMILL_TIERS.length - 1, Math.max(0, lv || 0));
    var t = TREADMILL_TIERS[idx];
    var matBelt = new THREE.MeshStandardMaterial({ color: t.belt, emissive: t.belt, emissiveIntensity: 0.78, roughness: 0.22 });
    var matCon  = new THREE.MeshStandardMaterial({ color: t.con, emissive: t.con, emissiveIntensity: 0.48, roughness: 0.28 });
    var matTrim = new THREE.MeshBasicMaterial({ color: t.trim });
    container.userData.orbitSpin = 0;

    var st = t.style;
    if (st === 'rails') {
      [-1.8, 1.8].forEach(function (ox) {
        var rail = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.5, 5.2), matBelt);
        rail.position.set(ox, 0.9, 0); container.add(rail);
      });
      var arch = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.14, 8, 24, Math.PI), matTrim);
      arch.position.set(0, 1.1, -0.3); container.add(arch);
    } else if (st === 'flames') {
      for (var fi = 0; fi < 4; fi++) {
        var fz = -1.8 + fi * 1.2;
        [-1.9, 1.9].forEach(function (ox) {
          var fl = new THREE.Mesh(new THREE.ConeGeometry(0.42, 1.45 + (fi % 2) * 0.55, 6), matBelt);
          fl.position.set(ox, 1.0, fz); fl.userData.animBob = fi; container.add(fl);
        });
      }
    } else if (st === 'vip') {
      [-2.0, 2.0].forEach(function (ox) {
        [-2.0, 2.0].forEach(function (oz) {
          var post = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 2.0, 8), matTrim);
          post.position.set(ox, 1.0, oz); container.add(post);
        });
        var rope = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.14, 4.0), matBelt);
        rope.position.set(ox, 1.65, 0); container.add(rope);
      });
      var starBar = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.28, 0.28), matTrim);
      starBar.position.set(0, 4.0, -1.8); container.add(starBar);
    } else if (st === 'crown') {
      [-2.0, 2.0].forEach(function (ox) {
        var bar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.5, 4.6), matCon);
        bar.position.set(ox, 0.38, 0); container.add(bar);
      });
      var crown = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.2, 6, 8), matTrim);
      crown.rotation.x = Math.PI / 2; crown.position.set(0, 4.4, -0.4); crown.userData.animSpin = 1; container.add(crown);
    } else if (st === 'spires') {
      [[-2.0, -1.6, 2.7], [2.0, -1.5, 2.9], [-2.15, 1.3, 2.1], [2.15, 1.4, 2.3]].forEach(function (ic) {
        var sp = new THREE.Mesh(new THREE.ConeGeometry(0.54, ic[2], 5), matBelt);
        sp.position.set(ic[0], ic[2] * 0.5, ic[1]); sp.rotation.z = ic[0] > 0 ? -0.18 : 0.18; container.add(sp);
      });
    } else if (st === 'cubes') {
      [-2.2, 2.2].forEach(function (ox, i) {
        var blk = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1.25, 1.25), matCon);
        blk.position.set(ox, 1.35, -0.4); blk.userData.animSpin = 1; blk.userData.animBob = i; container.add(blk);
      });
    } else if (st === 'orbit_cubes') {
      for (var hi = 0; hi < 6; hi++) {
        var ha = (Math.PI * 2 * hi) / 6;
        var hc = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), matBelt);
        hc.position.set(Math.cos(ha) * 2.55, 1.9 + (hi % 2) * 0.9, Math.sin(ha) * 2.55);
        hc.userData.animSpin = 1; container.add(hc);
      }
      container.userData.orbitSpin = 1.65;
    } else if (st === 'horns') {
      [-1.6, 1.6].forEach(function (ox) {
        var horn = new THREE.Mesh(new THREE.ConeGeometry(0.46, 2.8, 6), matBelt);
        horn.position.set(ox, 2.9, -1.6); horn.rotation.z = ox > 0 ? -0.55 : 0.55; container.add(horn);
      });
      var dRing = new THREE.Mesh(new THREE.TorusGeometry(2.8, 0.14, 8, 28), matTrim);
      dRing.rotation.x = Math.PI / 2; dRing.position.set(0, 0.25, 0); dRing.userData.animSpin = 1; container.add(dRing);
    } else if (st === 'wings') {
      [-2.45, 2.45].forEach(function (ox) {
        var wing = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.2, 0.26), matCon);
        wing.position.set(ox, 2.55, -1.1); wing.rotation.z = ox > 0 ? 0.35 : -0.35; container.add(wing);
      });
      var aHalo = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.15, 8, 28), matTrim);
      aHalo.rotation.x = Math.PI / 2; aHalo.position.set(0, 4.5, -0.3); aHalo.userData.animSpin = 1; container.add(aHalo);
    } else if (st === 'rings') {
      var sr1 = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.15, 8, 30), matBelt);
      sr1.position.set(0, 2.3, 0); sr1.rotation.x = Math.PI / 3; sr1.userData.animSpin = 1; container.add(sr1);
      var sr2 = new THREE.Mesh(new THREE.TorusGeometry(2.35, 0.13, 8, 28), matTrim);
      sr2.position.set(0, 2.3, 0); sr2.rotation.y = Math.PI / 3; sr2.userData.animSpin = -1; container.add(sr2);
    } else if (st === 'pillars') {
      [-2.25, 2.25].forEach(function (ox) {
        var pil = new THREE.Mesh(new THREE.BoxGeometry(0.8, 4.4, 0.8), matCon);
        pil.position.set(ox, 2.2, -1.7); container.add(pil);
      });
      var crest = new THREE.Mesh(new THREE.OctahedronGeometry(1.0, 0), matTrim);
      crest.position.set(0, 4.75, -1.0); crest.userData.animSpin = 1; container.add(crest);
    } else if (st === 'ufo') {
      var ufo = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 2.3, 0.52, 22), matBelt);
      ufo.position.set(0, 0.18, 0); container.add(ufo);
      var dome = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.15, 8, 28), matTrim);
      dome.rotation.x = Math.PI / 2; dome.position.set(0, 4.6, 0); dome.userData.animSpin = 1; container.add(dome);
      for (var bi = 0; bi < 4; bi++) {
        var ba = (Math.PI * 2 * bi) / 4;
        var beam = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.15, 4.6, 6), matTrim);
        beam.position.set(Math.cos(ba) * 2.55, 2.3, Math.sin(ba) * 2.55); container.add(beam);
      }
      container.userData.orbitSpin = 1.25;
    } else if (st === 'omega') {
      // Ultimate Omega Infinity Machine: UFO + Triple Rings + Giant Crown Star + 4 Beams!
      var ou = new THREE.Mesh(new THREE.CylinderGeometry(3.9, 2.4, 0.6, 24), matBelt);
      ou.position.set(0, 0.2, 0); container.add(ou);
      [0, Math.PI / 3, -Math.PI / 3].forEach(function (rz, i) {
        var orng = new THREE.Mesh(new THREE.TorusGeometry(3.0 + i * 0.35, 0.14, 8, 32), i % 2 === 0 ? matCon : matTrim);
        orng.position.set(0, 2.6, 0); orng.rotation.z = rz; orng.userData.animSpin = i % 2 === 0 ? 1 : -1; container.add(orng);
      });
      var star = new THREE.Mesh(new THREE.IcosahedronGeometry(1.15, 0), matTrim);
      star.position.set(0, 5.4, 0); star.userData.animSpin = 2; container.add(star);
      container.userData.orbitSpin = 1.4;
    }
    return t;
  }

  function createBaseStructure(baseIndex) {
    var C = window.GameCatalog;
    var t = C.getBaseTransform(baseIndex);
    var root = new THREE.Group();
    root.position.set(t.x, 0, t.z); root.rotation.y = t.rotY;

    var w = C.WORLD.baseWidth, d = C.WORLD.baseDepth;
    var floorMat = new THREE.MeshStandardMaterial({ color: '#34d399', roughness: 0.72 });
    var wallMat = new THREE.MeshStandardMaterial({ color: '#065f46', roughness: 0.6 });
    var trimMat = new THREE.MeshStandardMaterial({ color: '#a7f3d0', roughness: 0.45 });

    var floor = new THREE.Mesh(new THREE.BoxGeometry(w, 0.24, d), floorMat);
    floor.position.y = 0.06; floor.receiveShadow = true; root.add(floor);

    var backWall = new THREE.Mesh(new THREE.BoxGeometry(w, 2.4, 0.7), wallMat);
    backWall.position.set(0, 1.2, -d / 2); backWall.castShadow = true; root.add(backWall);

    // Cozy 3D Pet House / Animal Barn at the back of the base!
    var petHouse = new THREE.Group();
    var phWallMat = new THREE.MeshStandardMaterial({ color: '#fef3c7', roughness: 0.72 });
    var phRoofMat = new THREE.MeshStandardMaterial({ color: '#ef4444', roughness: 0.55 });
    var phWoodMat = new THREE.MeshStandardMaterial({ color: '#92400e', roughness: 0.8 });
    var phWinMat  = new THREE.MeshBasicMaterial({ color: '#fde047' });
    // Main cabin body
    var phBody = new THREE.Mesh(new THREE.BoxGeometry(10.5, 4.6, 5.2), phWallMat);
    phBody.position.set(0, 2.3, -d / 2 + 1.6); phBody.castShadow = true; phBody.receiveShadow = true;
    petHouse.add(phBody);
    // Warm wooden base trim
    var phTrim = new THREE.Mesh(new THREE.BoxGeometry(10.9, 0.7, 5.6), phWoodMat);
    phTrim.position.set(0, 0.35, -d / 2 + 1.6);
    petHouse.add(phTrim);
    // Pitched red barn roof (two angled slabs)
    var phRoofL = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 6.4), phRoofMat);
    phRoofL.position.set(-2.7, 5.8, -d / 2 + 1.6); phRoofL.rotation.z = 0.46; phRoofL.castShadow = true;
    var phRoofR = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.45, 6.4), phRoofMat);
    phRoofR.position.set(2.7, 5.8, -d / 2 + 1.6); phRoofR.rotation.z = -0.46; phRoofR.castShadow = true;
    var phRidge = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.5, 6.6), phWoodMat);
    phRidge.position.set(0, 7.2, -d / 2 + 1.6);
    petHouse.add(phRoofL, phRoofR, phRidge);
    // Chimney
    var phChim = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 1.1), phWoodMat);
    phChim.position.set(3.2, 6.8, -d / 2 + 0.9);
    petHouse.add(phChim);
    // Cute arched pet doorway + porch awning
    var phDoor = new THREE.Mesh(new THREE.BoxGeometry(2.6, 2.9, 0.35), phWoodMat);
    phDoor.position.set(0, 1.45, -d / 2 + 4.18);
    var phAwning = new THREE.Mesh(new THREE.BoxGeometry(4.0, 0.22, 1.4), phRoofMat);
    phAwning.position.set(0, 3.25, -d / 2 + 4.6); phAwning.rotation.x = 0.25;
    petHouse.add(phDoor, phAwning);
    // Warm glowing side windows
    var phWinL = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.4, 0.28), phWinMat);
    phWinL.position.set(-3.2, 2.6, -d / 2 + 4.18);
    var phWinR = phWinL.clone(); phWinR.position.x = 3.2;
    petHouse.add(phWinL, phWinR);
    // Small hanging paw/house sign over doorway
    var phBadge = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.9, 0.18),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('🐾 PET HOUSE', 'HOME BASE', '#facc15') })
    );
    phBadge.position.set(0, 4.15, -d / 2 + 4.28);
    petHouse.add(phBadge);
    // Cute white picket fence posts along front corners & sides
    var picketMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.6 });
    [[-w/2, -d/2], [w/2, -d/2], [-w/2, d/2], [w/2, d/2]].forEach(function (cp) {
      var kp = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 3.2, 8), picketMat);
      kp.position.set(cp[0], 1.6, cp[1]);
      var cap = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), phWinMat);
      cap.position.set(cp[0], 3.35, cp[1]);
      petHouse.add(kp, cap);
    });
    root.add(petHouse);

    var leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.7, 2.4, d), wallMat);
    leftWall.position.set(-w / 2, 1.2, 0); leftWall.castShadow = true;
    var rightWall = leftWall.clone(); rightWall.position.x = w / 2;
    root.add(leftWall, rightWall);

    var sideLen = (w - C.WORLD.gateWidth) / 2;
    var fLeft = new THREE.Mesh(new THREE.BoxGeometry(sideLen, 2.4, 0.7), wallMat);
    fLeft.position.set(-(C.WORLD.gateWidth / 2 + sideLen / 2), 1.2, d / 2); fLeft.castShadow = true;
    var fRight = fLeft.clone(); fRight.position.x = -fLeft.position.x;
    root.add(fLeft, fRight);

    var archTop = new THREE.Mesh(new THREE.BoxGeometry(C.WORLD.gateWidth + 1.8, 0.8, 1.1), trimMat);
    archTop.position.set(0, 4.7, d / 2); root.add(archTop);

    var gate = new THREE.Mesh(
      new THREE.BoxGeometry(C.WORLD.gateWidth, 3.8, 0.36),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#d97706', emissiveIntensity: 0.22, transparent: true, opacity: 0.88 })
    );
    gate.position.set(0, 2.0, d / 2); gate.visible = false; gate.renderOrder = 2; gate.frustumCulled = false; root.add(gate);

    var shield = new THREE.Mesh(
      new THREE.SphereGeometry(13.8, 22, 14, 0, Math.PI * 2, 0, Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: '#38bdf8', transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false })
    );
    shield.position.y = 0.2; shield.renderOrder = 20; shield.frustumCulled = false; shield.visible = false; root.add(shield);

    var signMesh = new THREE.Mesh(
      new THREE.BoxGeometry(7.2, 2.0, 0.26),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('OPEN BASE', 'Base #' + (baseIndex + 1), '#94a3b8') })
    );
    signMesh.position.set(0, 6.2, d / 2); root.add(signMesh);

    var pedestals = [];
    for (var s = 0; s < C.WORLD.slotOffsets.length; s++) {
      var off = C.WORLD.slotOffsets[s];
      var ped = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 0.45, 16), new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.45 }));
      ped.position.set(off.x, 0.3, off.z); ped.receiveShadow = true; ped.visible = false; root.add(ped);
      pedestals.push(ped);
    }

    // Upgradeable Personal Base Treadmill inside every player base!
    var tmOff = C.WORLD.baseTreadmillOffset || { x: 6.2, z: 6.2 };
    var tmGroup = new THREE.Group();
    var tmDeck = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.36, 5.2),
      new THREE.MeshStandardMaterial({ color: '#0f172a', roughness: 0.45, metalness: 0.35 })
    );
    tmDeck.position.y = 0.22;
    var tmBelt = new THREE.Mesh(
      new THREE.BoxGeometry(2.35, 0.08, 4.4),
      new THREE.MeshStandardMaterial({ color: '#1e293b', emissive: '#06b6d4', emissiveIntensity: 0.55, roughness: 0.35 })
    );
    tmBelt.position.y = 0.42;
    var railL = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 2.2, 8), new THREE.MeshStandardMaterial({ color: '#94a3b8' }));
    railL.position.set(-1.35, 1.35, -1.7);
    var railR = railL.clone(); railR.position.x = 1.35;
    var consoleBox = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.85, 0.35), new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.4 }));
    consoleBox.position.set(0, 2.25, -1.8);
    var tmSign = new THREE.Mesh(
      new THREE.BoxGeometry(3.6, 0.95, 0.14),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('TREADMILL Lv.1', '2.0x SPEED XP', '#22d3ee') })
    );
    tmSign.position.set(0, 3.25, -1.8);
    var tmArch = new THREE.Mesh(
      new THREE.TorusGeometry(2.15, 0.16, 8, 22, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.65 })
    );
    tmArch.position.set(0, 1.1, -0.5); tmArch.visible = false;
    var tmFinL = new THREE.Mesh(
      new THREE.BoxGeometry(0.28, 1.3, 4.0),
      new THREE.MeshStandardMaterial({ color: '#a855f7', emissive: '#7e22ce', emissiveIntensity: 0.6 })
    );
    tmFinL.position.set(-1.78, 0.9, 0); tmFinL.visible = false;
    var tmFinR = tmFinL.clone(); tmFinR.position.x = 1.78; tmFinR.visible = false;
    var tmHalo = new THREE.Mesh(
      new THREE.TorusGeometry(2.45, 0.12, 8, 28),
      new THREE.MeshStandardMaterial({ color: '#fde047', emissive: '#f59e0b', emissiveIntensity: 0.85 })
    );
    tmHalo.rotation.x = Math.PI / 2; tmHalo.position.set(0, 4.15, -0.2); tmHalo.visible = false;
    var tmPillarL = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.3, 4.4, 8),
      new THREE.MeshStandardMaterial({ color: '#2dd4bf', emissive: '#14b8a6', emissiveIntensity: 0.75 })
    );
    tmPillarL.position.set(-2.1, 2.2, -1.9); tmPillarL.visible = false;
    var tmPillarR = tmPillarL.clone(); tmPillarR.position.x = 2.1; tmPillarR.visible = false;

    // Moving glowing belt chevron bars (scroll continuously!)
    var tmChevrons = [];
    for (var ch = 0; ch < 3; ch++) {
      var bar = new THREE.Mesh(
        new THREE.BoxGeometry(2.1, 0.06, 0.24),
        new THREE.MeshBasicMaterial({ color: '#fde047' })
      );
      bar.position.set(0, 0.48, -1.6 + ch * 1.6);
      tmGroup.add(bar);
      tmChevrons.push(bar);
    }

    // Second rear arch (unlocks Lv.5+)
    var tmArch2 = new THREE.Mesh(
      new THREE.TorusGeometry(2.35, 0.16, 8, 24, Math.PI),
      new THREE.MeshStandardMaterial({ color: '#f472b6', emissive: '#db2777', emissiveIntensity: 0.75 })
    );
    tmArch2.position.set(0, 1.15, 1.35); tmArch2.visible = false;

    // 4 Corner pulsing stadium lights (unlocks Lv.3+)
    var tmLights = new THREE.Group(); tmLights.visible = false;
    [[-1.85, -2.2], [1.85, -2.2], [-1.85, 2.2], [1.85, 2.2]].forEach(function (lp) {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 2.5, 6), new THREE.MeshStandardMaterial({ color: '#334155' }));
      pole.position.set(lp[0], 1.25, lp[1]);
      var bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 8), new THREE.MeshBasicMaterial({ color: '#38bdf8' }));
      bulb.position.set(lp[0], 2.55, lp[1]);
      bulb.userData.isBulb = true;
      tmLights.add(pole, bulb);
    });

    // Dual counter-rotating energy rings (unlocks Lv.4+)
    var tmSpinRing1 = new THREE.Mesh(
      new THREE.TorusGeometry(2.65, 0.11, 8, 30),
      new THREE.MeshBasicMaterial({ color: '#22d3ee' })
    );
    tmSpinRing1.position.set(0, 2.6, -0.2); tmSpinRing1.visible = false;
    var tmSpinRing2 = new THREE.Mesh(
      new THREE.TorusGeometry(3.0, 0.09, 8, 30),
      new THREE.MeshBasicMaterial({ color: '#f472b6' })
    );
    tmSpinRing2.position.set(0, 2.6, -0.2); tmSpinRing2.visible = false;

    // 4 Orbiting glowing plasma orbs (unlocks Lv.6+)
    var tmOrbs = new THREE.Group(); tmOrbs.position.set(0, 2.35, -0.2); tmOrbs.visible = false;
    for (var oi = 0; oi < 4; oi++) {
      var oa = (Math.PI * 2 * oi) / 4;
      var orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.32, 0), new THREE.MeshBasicMaterial({ color: '#fde047' }));
      orb.position.set(Math.cos(oa) * 2.55, 0, Math.sin(oa) * 2.55);
      tmOrbs.add(orb);
    }

    // Cosmic Apex Starburst Canopy (unlocks Lv.12 MAX!)
    var tmCanopy = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.85, 0),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    tmCanopy.position.set(0, 5.1, -0.2); tmCanopy.visible = false;

    var tmStyleGroup = new THREE.Group(); tmGroup.add(tmStyleGroup);
    tmGroup.add(tmDeck, tmBelt, railL, railR, consoleBox, tmSign, tmArch, tmArch2, tmFinL, tmFinR, tmLights, tmSpinRing1, tmSpinRing2, tmOrbs, tmHalo, tmPillarL, tmPillarR, tmCanopy);
    tmGroup.position.set(tmOff.x, 0, tmOff.z);
    root.add(tmGroup);

    // Compact 3D Treadmill Upgrade Sign right next to the treadmill (Roblox-style)
    var tmUpGroup = new THREE.Group();
    var tmUpPostMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.45, metalness: 0.5 });
    var tmUpPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 2.9, 8), tmUpPostMat);
    tmUpPostL.position.set(-1.65, 1.45, 0);
    var tmUpPostR = tmUpPostL.clone(); tmUpPostR.position.x = 1.65;
    var tmUpFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.5, 1.85, 0.24),
      new THREE.MeshStandardMaterial({ color: '#0ea5e9', emissive: '#0284c7', emissiveIntensity: 0.4, roughness: 0.35 })
    );
    tmUpFrame.position.set(0, 3.0, 0);
    var tmUpSignMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.15, 1.5, 0.28),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('TREADMILL 1→2', '$10K • [E]', '#22d3ee') })
    );
    tmUpSignMesh.position.set(0, 3.0, 0);
    var tmUpPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 1.55, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: '#22d3ee', emissive: '#0284c7', emissiveIntensity: 0.45 })
    );
    tmUpPad.position.set(0, 0.08, 1.1);
    tmUpGroup.add(tmUpPostL, tmUpPostR, tmUpFrame, tmUpSignMesh, tmUpPad);
    tmUpGroup.position.set(tmOff.x + 4.4, 0, tmOff.z - 0.6);
    root.add(tmUpGroup);

    // Compact 3D Base Upgrade Sign right in front of the base gate (Roblox-style)
    var upOff = C.WORLD.baseUpgradeSignOffset || { x: -6.8, z: 13.6 };
    var upGroup = new THREE.Group();
    var upPostMat = new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.5, metalness: 0.45 });
    var upPostL = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 3.0, 8), upPostMat);
    upPostL.position.set(-1.7, 1.5, 0);
    var upPostR = upPostL.clone(); upPostR.position.x = 1.7;
    var upFrame = new THREE.Mesh(
      new THREE.BoxGeometry(4.6, 1.9, 0.24),
      new THREE.MeshStandardMaterial({ color: '#f59e0b', emissive: '#b45309', emissiveIntensity: 0.35, roughness: 0.35 })
    );
    upFrame.position.set(0, 3.1, 0);
    var upSignMesh = new THREE.Mesh(
      new THREE.BoxGeometry(4.25, 1.55, 0.28),
      new THREE.MeshBasicMaterial({ map: makeSignTexture('BASE 8→10', '$50M • UPGRADE', '#facc15') })
    );
    upSignMesh.position.set(0, 3.1, 0);
    var upPad = new THREE.Mesh(
      new THREE.CylinderGeometry(1.5, 1.65, 0.14, 18),
      new THREE.MeshStandardMaterial({ color: '#facc15', emissive: '#d97706', emissiveIntensity: 0.45 })
    );
    upPad.position.set(0, 0.08, 1.15);
    upGroup.add(upPostL, upPostR, upFrame, upSignMesh, upPad);
    upGroup.position.set(upOff.x, 0, upOff.z);
    root.add(upGroup);

    var eggContainer = new THREE.Group();
    var creatureContainer = new THREE.Group();
    root.add(eggContainer, creatureContainer);

    root.userData = {
      baseIndex: baseIndex, floorMat: floorMat, wallMat: wallMat, trimMat: trimMat,
      gate: gate, shield: shield, signMesh: signMesh, lastSignKey: '',
      baseUpgradeGroup: upGroup, baseUpgradeSign: upSignMesh, lastBaseUpKey: '',
      treadmillGroup: tmGroup, treadmillStyle: tmStyleGroup, treadmillDeck: tmDeck, treadmillBelt: tmBelt, treadmillConsole: consoleBox,
      treadmillChevrons: tmChevrons, treadmillArch: tmArch, treadmillArch2: tmArch2,
      treadmillFinL: tmFinL, treadmillFinR: tmFinR, treadmillLights: tmLights,
      treadmillSpin1: tmSpinRing1, treadmillSpin2: tmSpinRing2, treadmillOrbs: tmOrbs,
      treadmillHalo: tmHalo, treadmillPillarL: tmPillarL, treadmillPillarR: tmPillarR,
      treadmillCanopy: tmCanopy,
      treadmillSign: tmSign, lastTmLevel: -1,
      treadmillUpgradeGroup: tmUpGroup, treadmillUpgradeSign: tmUpSignMesh, lastTmUpKey: '',
      pedestals: pedestals, eggContainer: eggContainer, creatureContainer: creatureContainer,
      eggMeshes: {}, creatureMeshes: {},
    };
    // Fix disappearing eggs, gate & shield when rotating camera left/right (non-uniform base scale)
    root.frustumCulled = false;
    root.traverse(function (ch) {
      ch.frustumCulled = false;
      if (ch.isMesh && ch.geometry && typeof ch.geometry.computeBoundingSphere === 'function') {
        ch.geometry.computeBoundingSphere();
      }
    });
    return root;
  }

  function applyCreatureVariant(mesh, sizeId, mutationId, fusionTier) {
    var C = window.GameCatalog;
    var sz = C.getSizeById ? C.getSizeById(sizeId) : { scale: 1 };
    var mut = C.getMutationById ? C.getMutationById(mutationId) : { id: 'none', color: null, aura: false };
    var fScale = 1 + Math.min(0.45, (fusionTier || 0) * 0.12);
    mesh.scale.setScalar((sz.scale || 1) * fScale);
    if (mut && mut.color) {
      mesh.traverse(function (child) {
        if (child.isMesh && child.material && child.material.color && child.userData.isAura !== true) {
          child.material = child.material.clone();
          if (child.material.emissive) {
            child.material.emissive = new THREE.Color(mut.emissive || mut.color);
            child.material.emissiveIntensity = mut.id === 'glitched' ? 0.6 : mut.id === 'void' ? 0.5 : 0.3;
          }
          if (!child.material.transparent) {
            child.material.side = THREE.DoubleSide;
            child.material.depthWrite = true;
            child.material.colorWrite = true;
            child.material.opacity = 1.0;
          }
          child.material.needsUpdate = true;
        }
      });
    }
    if ((mut && mut.aura) || (fusionTier || 0) > 0) {
      var auraColor = (mut && mut.color) || '#fde047';
      var halo = new THREE.Mesh(
        new THREE.TorusGeometry(0.95, 0.08, 8, 22),
        new THREE.MeshBasicMaterial({ color: auraColor, transparent: true, opacity: 0.78 })
      );
      halo.rotation.x = Math.PI / 2;
      halo.position.y = 0.12;
      halo.userData.isAura = true;
      mesh.add(halo);
    }
    mesh.visible = true;
    mesh.frustumCulled = false;
    mesh.traverse(function (ch) { ch.frustumCulled = false; });
    return mesh;
  }

  // Compact 3D wooden/neon sign standing BESIDE each monster nest showing MIN SPEED
  function createMinSpeedSign(minSpeedText, zoneColor) {
    var g = new THREE.Group();
    var accent = zoneColor || '#facc15';

    // Sturdy little wooden post
    var post = new THREE.Mesh(
      new THREE.CylinderGeometry(0.11, 0.14, 2.55, 8),
      new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.9 })
    );
    post.position.y = 1.27;
    g.add(post);

    // Ground stone base collar
    var collar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.42, 0.22, 8),
      new THREE.MeshStandardMaterial({ color: '#334155', roughness: 0.8 })
    );
    collar.position.y = 0.11;
    g.add(collar);

    // Crisp canvas board texture (front & back so readable from both directions)
    var cvs = document.createElement('canvas');
    cvs.width = 256;
    cvs.height = 140;
    var ctx = cvs.getContext('2d');
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 256, 140);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 10;
    ctx.strokeRect(5, 5, 246, 130);
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MIN SPEED', 128, 46);
    ctx.fillStyle = '#fef08a';
    ctx.font = '900 54px system-ui, sans-serif';
    ctx.fillText(String(minSpeedText || '15'), 128, 108);

    var tex = new THREE.CanvasTexture(cvs);
    var boardMat = new THREE.MeshBasicMaterial({ map: tex });
    var frameMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.55 });
    var board = new THREE.Mesh(
      new THREE.BoxGeometry(2.55, 1.38, 0.16),
      [frameMat, frameMat, frameMat, frameMat, boardMat, boardMat]
    );
    board.position.y = 2.55;
    board.rotation.x = -0.06;
    g.add(board);

    return g;
  }

  window.GameModels = {
    createEggMesh: createEggMesh,
    createCreatureMesh: createCreatureMesh,
    applyCreatureVariant: applyCreatureVariant,
    createPlayerAvatar: createPlayerAvatar,
    animatePlayerRig: animatePlayerRig,
    createMonsterMesh: createMonsterMesh,
    TREADMILL_TIERS: TREADMILL_TIERS,
    buildTreadmillStyle: buildTreadmillStyle,
    makeEggSprite: makeEggSprite,
    makeSignTexture: makeSignTexture,
    createMinSpeedSign: createMinSpeedSign,
    buildWorldEnvironment: buildWorldEnvironment,
    createBaseStructure: createBaseStructure,
  };
})();
