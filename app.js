(function () {
  'use strict';

  var C = window.GameCatalog;
  var M = window.GameModels;
  var SFX = window.SoundFX;
  var CG = window.CrazyBridge;

  // Persistent local identity token so player progress saves across Render/CrazyGames sessions
  var STORAGE_TOKEN = 'hs_account_token_v1';
  var STORAGE_NAME = 'hs_player_name_v1';

  var state = {
    connected: false,
    inRoom: false,
    ws: null,
    token: localStorage.getItem(STORAGE_TOKEN) || '',
    autoSaveEnabled: true,
    playerId: null,
    baseIndex: 0,
    roomCode: '',
    profile: null,
    snapshot: null,
    localPos: { x: 0, y: 0, z: 292, rotY: Math.PI },
    velX: 0,
    velZ: 0,
    velY: 0,
    onGround: true,
    landTimer: 0,
    hitUntil: 0,
    recoverUntil: 0,
    localAnim: 'idle',
    localSpeed: 0,
    camYaw: 0,
    camPitch: 0.42,
    camDist: 16.5,
    avatarGender: (function () { try { return localStorage.getItem('hs_avatar_gender') === 'girl' ? 'girl' : 'boy'; } catch (e) { return 'boy'; } })(),
    keys: {},
    joyVec: { x: 0, y: 0 },
    carrying: null,
    stunnedUntil: 0,
    activeModal: null,
    shopFilter: 'meadow',
    lbMode: 'cash',
    indexFilter: 'all',
    contextAction: null,
    lastMoveSent: 0,
    lastFrame: performance.now(),
    alertTimer: null,
  };

  // Three.js scene objects
  var renderer, scene, camera, envRefs;
  var baseStructures = [];
  var avatarMeshes = {}; // playerId -> { group, targetX, targetY, targetZ, targetRotY, anim, carryingId, stunned }
  var eggLabels = {};    // eggUid -> { sprite, lastText }
  var burstParticles = [];
  var monsterMeshes = {}; // nestId -> { group, nestGroup, eggMesh, droppedMesh, tx, tz, rotY, st }
  var wildMonstersState = [];

  // DOM helpers
  function $(id) { return document.getElementById(id); }

  function showToast(text, level) {
    var box = $('toast-container');
    if (!box) return;
    var el = document.createElement('div');
    el.className = 'toast ' + (level || 'info');
    el.textContent = text;
    box.appendChild(el);
    setTimeout(function () {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.3s';
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, 3400);
  }

  function showAlert(text, ms) {
    var banner = $('alert-banner');
    if (!banner) return;
    banner.textContent = text;
    banner.classList.add('show');
    if (state.alertTimer) clearTimeout(state.alertTimer);
    state.alertTimer = setTimeout(function () {
      banner.classList.remove('show');
    }, ms || 5000);
  }

  function setLobbyStatus(text, isError) {
    var el = $('lobby-status');
    if (!el) return;
    el.textContent = text;
    el.className = isError ? 'status-msg error' : 'status-msg';
  }

  function initThree() {
    var canvas = $('game-canvas');
    if (!window.THREE) {
      setLobbyStatus('Three.js failed to load. Please check your internet connection.', true);
      return false;
    }

    renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    scene = new THREE.Scene();

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.4, 650);

    // Balanced daylight lighting optimized for mid-range Android GPUs
    var hemi = new THREE.HemisphereLight('#f0f9ff', '#166534', 0.95);
    scene.add(hemi);

    var sun = new THREE.DirectionalLight('#fffbeb', 1.15);
    window._hsSun = sun;
    scene.add(sun.target);
    sun.position.set(45, 72, 38);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 10;
    sun.shadow.camera.far = 190;
    var d = 75;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    scene.add(sun);

    envRefs = M.buildWorldEnvironment(scene);
    applyGfxSettings(loadGfxSettings());

    for (var i = 0; i < C.WORLD.baseCount; i++) {
      var bs = M.createBaseStructure(i);
      scene.add(bs);
      baseStructures.push(bs);
    }

    // Grand 10-Minute Secret Egg Event Beacon (visible across the entire map!)
    var secEggDef = C.getEggById('egg_lv_100') || C.EGGS[C.EGGS.length - 1];
    var secGroup = new THREE.Group();
    secGroup.visible = false;
    var secEggMesh = M.createEggMesh(secEggDef, 2.65);
    secEggMesh.position.y = 2.4;
    secGroup.add(secEggMesh);
    var secHalo = new THREE.Mesh(
      new THREE.TorusGeometry(4.2, 0.28, 12, 36),
      new THREE.MeshBasicMaterial({ color: '#fde047' })
    );
    secHalo.rotation.x = Math.PI / 2;
    secHalo.position.y = 0.3;
    secGroup.add(secHalo);
    var secCrown = new THREE.Mesh(
      new THREE.TorusGeometry(2.6, 0.22, 10, 28),
      new THREE.MeshBasicMaterial({ color: '#fbbf24' })
    );
    secCrown.rotation.x = Math.PI / 2;
    secCrown.position.y = 6.2;
    secGroup.add(secCrown);
    var secBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(1.4, 3.2, 180, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: '#f472b6', transparent: true, opacity: 0.30, side: THREE.DoubleSide, depthWrite: false })
    );
    secBeam.position.y = 90;
    secGroup.add(secBeam);
    var secLbl = M.makeEggSprite('🌟 SECRET EGG! [E]', 'rgba(131,24,67,0.95)', '#fef08a');
    secLbl.position.y = 7.4;
    secLbl.scale.set(5.2, 1.35, 1);
    secGroup.add(secLbl);
    scene.add(secGroup);
    state.secretEggGroup = secGroup;
    state.secretEggHalo = secHalo;
    state.secretEggMesh = secEggMesh;
    state.secretEggBeam = secBeam;
    state.secretEggCrown = secCrown;

    // Authentic Roblox Steal-an-Egg painted "SAFE ZONE" ground strip & glowing boundary line
    var szCvs = document.createElement('canvas');
    szCvs.width = 1024;
    szCvs.height = 192;
    var szCtx = szCvs.getContext('2d');
    szCtx.fillStyle = 'rgba(22, 163, 74, 0.18)';
    szCtx.fillRect(0, 0, 1024, 192);
    szCtx.fillStyle = '#4ade80';
    szCtx.fillRect(0, 0, 1024, 22);
    szCtx.fillRect(0, 170, 1024, 22);
    szCtx.font = '900 108px system-ui, sans-serif';
    szCtx.textAlign = 'center';
    szCtx.textBaseline = 'middle';
    szCtx.lineWidth = 14;
    szCtx.strokeStyle = 'rgba(5, 46, 22, 0.9)';
    szCtx.strokeText('SAFE ZONE', 512, 98);
    szCtx.fillStyle = '#dcfce7';
    szCtx.fillText('SAFE ZONE', 512, 98);
    var szTex = new THREE.CanvasTexture(szCvs);
    var szStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(34, 6.4),
      new THREE.MeshBasicMaterial({ map: szTex, transparent: true, depthWrite: false })
    );
    szStrip.rotation.x = -Math.PI / 2;
    szStrip.position.set(0, 0.16, (C.WORLD.safeLineZ || 205) + 3.4);
    scene.add(szStrip);
    var szGlowLine = new THREE.Mesh(
      new THREE.BoxGeometry(190, 0.18, 0.65),
      new THREE.MeshBasicMaterial({ color: '#4ade80' })
    );
    szGlowLine.position.set(0, 0.12, (C.WORLD.safeLineZ || 205));
    scene.add(szGlowLine);

    // Build 12 live Monster-Guarded Wild Egg Nests on the outer danger ring!
    C.WILD_NESTS.forEach(function (nest) {
      var mDef = C.getMonsterById(nest.monsterId);
      var eggDef = C.getEggById(nest.eggId);
      var zone = C.getZoneById(nest.zoneId);

      var nestGroup = new THREE.Group();
      nestGroup.position.set(nest.x, 0, nest.z);
      var dangerRing = new THREE.Mesh(
        new THREE.RingGeometry(2.2, 3.1, 24),
        new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
      );
      dangerRing.rotation.x = -Math.PI / 2;
      dangerRing.position.y = 0.08;
      var ped = new THREE.Mesh(
        new THREE.CylinderGeometry(1.5, 1.8, 0.5, 16),
        new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.6 })
      );
      ped.position.y = 0.25;
      nestGroup.add(dangerRing, ped);

      var eggMesh = new THREE.Group();
      var eggNodes = [];
      var centerEgg = M.createEggMesh(eggDef, 1.12);
      centerEgg.position.y = 0.55;
      centerEgg.userData.eggId = eggDef.id;
      centerEgg.userData.eggLv = eggDef.level;
      centerEgg.userData.sizeTag = ''; centerEgg.userData.eggScale = 1.12;
      var lbl = M.makeEggSprite('Lv.' + eggDef.level + ' (Pick Egg!)', 'rgba(127,29,29,0.9)', '#fde047');
      lbl.position.y = 3.15;
      lbl.frustumCulled = false;
      centerEgg.add(lbl);
      eggMesh.add(centerEgg);
      eggNodes.push(centerEgg);

      var clusterOffsets = [
        { x: -4.4, z:  2.5, sc: 0.78, dLv: -2, tag: '' },
        { x:  4.4, z:  2.4, sc: 1.02, dLv: -1, tag: '' },
        { x: -4.8, z: -2.3, sc: 1.26, dLv:  1, tag: 'BIG ' },
        { x:  4.8, z: -2.2, sc: 1.52, dLv:  2, tag: 'GIANT ' },
      ];
      clusterOffsets.forEach(function (co) {
        var cLv = Math.max(1, Math.min(100, eggDef.level + co.dLv));
        var cDef = C.getEggById('egg_lv_' + cLv) || eggDef;
        var ce = M.createEggMesh(cDef, co.sc);
        ce.position.set(co.x, 0.42, co.z);
        ce.userData.eggId = cDef.id;
        ce.userData.eggLv = cDef.level;
        ce.userData.sizeTag = co.tag; ce.userData.eggScale = co.sc;
        var cWkg = C.getEggWeightKg ? C.getEggWeightKg(cDef, co.sc) : Number((co.sc * 2.5).toFixed(1)); var cLbl = M.makeEggSprite(co.tag + 'Lv.' + cDef.level + ' (' + cWkg + ' kg)', co.tag ? 'rgba(180,83,9,0.92)' : 'rgba(15,23,42,0.82)', co.tag ? '#fef08a' : '#e2e8f0');
        cLbl.position.y = 2.0 + co.sc * 0.75;
        cLbl.frustumCulled = false;
        ce.add(cLbl);
        eggMesh.add(ce);
        eggNodes.push(ce);
      });

      eggMesh.userData.eggNodes = eggNodes;
      eggMesh.userData.labelSprite = lbl;
      eggMesh.userData.eggLv = eggDef.level;
      nestGroup.add(eggMesh);
      if (M.createMinSpeedSign && C.getMinSpeedForMonster) {
        var minSpdNum = C.getMinSpeedForMonster(mDef);
        var minSign = M.createMinSpeedSign(C.formatCompact(minSpdNum), zone ? zone.color : '#facc15');
        var signSide = nest.x < 0 ? 7.2 : -7.2;
        minSign.position.set(signSide, 0, 4.6);
        minSign.rotation.y = nest.x < 0 ? 0.22 : -0.22;
        nestGroup.add(minSign);
      }
      scene.add(nestGroup);

      // Dropped egg visual (hidden unless knocked out of player's hands!)
      var droppedMesh = M.createEggMesh(eggDef, 0.9);
      droppedMesh.visible = false;
      var dLbl = M.makeEggSprite('DROPPED! [E]', 'rgba(154,52,18,0.95)', '#fef08a');
      dLbl.position.y = 2.4;
      droppedMesh.add(dLbl);
      scene.add(droppedMesh);

      var mGroup = M.createMonsterMesh(mDef);
      mGroup.scale.setScalar(2.65);
      mGroup.position.set(nest.x + 2.8, 0, nest.z + 2.6);

      var zzzSprite = M.makeEggSprite('💤 Zzz...', 'rgba(15,23,42,0.78)', '#7dd3fc');
      zzzSprite.position.y = 4.6;
      zzzSprite.scale.set(3.2, 0.95, 1);
      mGroup.add(zzzSprite);

      var alertSprite = M.makeEggSprite('❗ AWAKE!', 'rgba(185,28,28,0.95)', '#fde047');
      alertSprite.position.y = 5.2;
      alertSprite.scale.set(3.5, 1.0, 1);
      alertSprite.visible = false;
      mGroup.add(alertSprite);

      scene.add(mGroup);

      monsterMeshes[nest.id] = {
        group: mGroup, nestGroup: nestGroup, eggMesh: eggMesh, droppedMesh: droppedMesh,
        zzzSprite: zzzSprite, alertSprite: alertSprite,
        tx: nest.x + 2.8, tz: nest.z + 2.6, rotY: 0, st: 'sleep', dropped: null, phase: Math.random() * 6,
      };
    });

    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    return true;
  }

  function spawnBurst(x, y, z, color, count) {
    count = Math.max(1, Math.round((count || 6) * (state.gfxParticleScale || 1)));
    var mat = new THREE.MeshBasicMaterial({ color: color || '#fde047' });
    var geo = new THREE.OctahedronGeometry(0.24, 0);
    for (var i = 0; i < (count || 18); i++) {
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(x, y, z);
      var a = Math.random() * Math.PI * 2;
      var spd = 3 + Math.random() * 6;
      scene.add(mesh);
      burstParticles.push({
        mesh: mesh,
        vx: Math.cos(a) * spd,
        vy: 5 + Math.random() * 7,
        vz: Math.sin(a) * spd,
        life: 1.0,
      });
    }
  }


  // Automatic HTTPS Realtime Fallback when WebSocket (/ws) is blocked (code 1006)
  function startHttpFallback(onOpenAction) {
    var base = ((window.GAME_CONFIG && window.GAME_CONFIG.BACKEND_URL) || location.origin).replace(/\/+$/, '');
    setLobbyStatus('Switching to HTTPS Live Sync...');
    fetch(base + '/api/rt/open', { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (d) {
        var cid = d.cid;
        var outbox = [];
        var pollTimer = null;
        var closed = false;
        var fakeWs = {
          readyState: 1,
          isHttpFallback: true,
          send: function (str) {
            if (closed) return;
            outbox.push(str);
          },
          close: function () {
            closed = true;
            this.readyState = 3;
            if (pollTimer) clearInterval(pollTimer);
          }
        };
        function flushAndPoll() {
          if (closed) return;
          if (outbox.length) {
            var batch = outbox.splice(0, outbox.length);
            fetch(base + '/api/rt/send', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ cid: cid, msgs: batch }),
            })
              .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
              .then(function (res) {
                (res.msgs || []).forEach(function (m) {
                  try { handleServerMessage(JSON.parse(m)); } catch (_e) {}
                });
              })
              .catch(function () {});
          } else {
            fetch(base + '/api/rt/poll?cid=' + encodeURIComponent(cid), { cache: 'no-store' })
              .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
              .then(function (res) {
                (res.msgs || []).forEach(function (m) {
                  try { handleServerMessage(JSON.parse(m)); } catch (_e) {}
                });
              })
              .catch(function () {});
          }
        }
        state.ws = fakeWs;
        state.connected = true;
        state.usingHttpFallback = true;
        pollTimer = setInterval(flushAndPoll, 120);
        setLobbyStatus('Connected via HTTPS Live Sync!');
        showToast('🟢 Connected via HTTPS Live Sync!', 'success');
        if (onOpenAction) onOpenAction();
        setTimeout(flushAndPoll, 40);
      })
      .catch(function (e) {
        setLobbyStatus('Server unreachable (' + (e && e.message ? e.message : 'offline') + '). Tap retry.', true);
      });
  }

  // WebSocket Networking
  function connectWebSocket(onOpenAction) {
    var wsUrl = window.GAME_CONFIG.getWsUrl();
    setLobbyStatus('Connecting to ' + wsUrl + ' ...');

    if (state.ws && (state.ws.readyState === 0 || state.ws.readyState === 1)) {
      if (onOpenAction) onOpenAction();
      return;
    }

    var ws;
    try {
      var WSImpl = window.LocalPreviewWS || WebSocket;
      ws = new WSImpl(wsUrl);
    } catch (err) {
      setLobbyStatus('WebSocket error: ' + err.message, true);
      return;
    }
    state.ws = ws;

    ws.onopen = function () {
      state.connected = true;
      setLobbyStatus('Connected! Pick a room to play.');
      if (onOpenAction) onOpenAction();
    };

    ws.onmessage = function (ev) {
      var msg;
      try { msg = JSON.parse(ev.data); } catch (_e) { return; }
      handleServerMessage(msg);
    };

    ws.onclose = function (ev) {
      state.connected = false;
      if (state.inRoom) {
        setLobbyStatus('Disconnected — trying to reconnect...', true);
        showToast('Connection lost. Reconnecting...', 'warn');
        setTimeout(function () {
          if (state.inRoom && !state.connected) {
            connectWebSocket(function () {
              send({
                type: 'join_room',
                roomCode: state.roomCode,
                token: state.token,
                displayName: getChosenName(),
                gender: state.avatarGender,
                platform: CG.getPlatform(),
              });
            });
          }
        }, 2500);
      } else {
        if (location.protocol === 'file:') {
          setLobbyStatus('Opened as local file (no server). Use hatch-and-snatch-preview.html or host on Render.', true);
        } else if (!state.usingHttpFallback && !window.LocalPreviewWS) {
          startHttpFallback(onOpenAction);
        } else {
          var curUrl = (window.GAME_CONFIG && window.GAME_CONFIG.BACKEND_URL) || location.origin;
          setLobbyStatus('Server unreachable at ' + curUrl + '. Tap Online Multiplayer to retry.', true);
        }
      }
    };

    ws.onerror = function () {
      setLobbyStatus('Could not reach multiplayer server.', true);
    };
  }

  function send(obj) {
    if (state.ws && state.ws.readyState === 1) {
      state.ws.send(JSON.stringify(obj));
    }
  }

  function getChosenName() {
    var input = $('player-name');
    var v = (input ? input.value : '').trim();
    if (v.length >= 2) {
      localStorage.setItem(STORAGE_NAME, v);
      return v;
    }
    return localStorage.getItem(STORAGE_NAME) || ('Player' + Math.floor(100 + Math.random() * 899));
  }

  function getLocalPosInOwnBase() {
    if (state.baseIndex < 0 || !C.getBaseTransform) return null;
    var t = C.getBaseTransform(state.baseIndex);
    var sc = (baseStructures[state.baseIndex] && baseStructures[state.baseIndex].scale) ? baseStructures[state.baseIndex].scale.x : 1.20;
    var dx = state.localPos.x - t.x;
    var dz = state.localPos.z - t.z;
    var cos = Math.cos(t.rotY), sin = Math.sin(t.rotY);
    return { lx: (dx * cos - dz * sin) / sc, lz: (dx * sin + dz * cos) / sc };
  }

  function placeEggAtPlayerSpot(eggUid) {
    var lp = getLocalPosInOwnBase();
    var halfW = (C.WORLD.baseWidth || 20) / 2 + 1.5;
    var halfD = (C.WORLD.baseDepth || 20) / 2 + 1.5;
    if (!lp || Math.abs(lp.lx) > halfW || Math.abs(lp.lz) > halfD) {
      showToast('ادخل داخل بيتك أولاً ثم اضغط على البيضة لوضعها في أي مكان!', 'warn');
      return;
    }
    SFX.place();
    send({ type: 'place_egg', eggUid: eggUid, lx: lp.lx, lz: lp.lz });
    showToast('🥚 تم وضع البيضة في مكانك!', 'success');
  }

  function renderEggHotbar() {
    var bar = $('egg-hotbar');
    if (!bar) return;
    var inv = (state.profile && state.profile.inventoryEggs) || [];
    var storedPets = ((state.profile && state.profile.creatures) || []).filter(function (c) { return !!c.stored; });
    if (!state.inRoom || (inv.length === 0 && storedPets.length === 0)) {
      bar.style.display = 'none';
      bar.innerHTML = '';
      return;
    }
    bar.style.display = 'flex';
    bar.innerHTML = '';
    var combined = [];
    inv.forEach(function (item) { combined.push({ kind: 'egg', data: item }); });
    storedPets.forEach(function (cr) { combined.push({ kind: 'pet', data: cr }); });

    function makeHotbarItemBtn(entry) {
      var btn = document.createElement('button');
      btn.className = 'hotbar-slot';
      if (entry.kind === 'egg') {
        var egg = C.getEggById(entry.data.eggId);
        if (!egg) return null;
        var rar = C.RARITIES[egg.rarity] || { color: '#94a3b8' };
        btn.style.borderColor = rar.color;
        btn.innerHTML = '<span class="hb-emoji">🥚</span><span>Lv.' + egg.level + '</span><span class="hb-sub">ضعها هنا</span>';
        btn.onclick = function () { placeEggAtPlayerSpot(entry.data.uid); };
      } else {
        var cDef = C.getCreatureById(entry.data.creatureId);
        if (!cDef) return null;
        var pRar = C.RARITIES[cDef.rarity] || { color: '#94a3b8' };
        btn.style.borderColor = pRar.color;
        btn.style.background = 'rgba(15,23,42,0.92)';
        btn.innerHTML = '<span class="hb-emoji">🐾</span><span>' + cDef.name.slice(0, 10) + '</span><span class="hb-sub">محفوظ (ضعه بالبيت)</span>';
        btn.onclick = function () { send({ type: 'place_stored_pet', creatureUid: entry.data.uid }); };
      }
      return btn;
    }

    // Only 1-2 items -> keep them directly at the bottom! More than 2 -> put the rest in the Backpack!
    if (combined.length <= 2) {
      combined.forEach(function (entry) {
        var b = makeHotbarItemBtn(entry);
        if (b) bar.appendChild(b);
      });
    } else {
      var bagBtn = document.createElement('button');
      bagBtn.className = 'hotbar-slot';
      bagBtn.style.borderColor = '#fbbf24';
      bagBtn.style.background = 'linear-gradient(135deg, rgba(180,83,9,0.92), rgba(15,23,42,0.95))';
      bagBtn.innerHTML = '<span class="hb-emoji">🎒</span><span>الشنطة</span><span class="hb-sub">' + combined.length + ' عنصر</span>';
      bagBtn.onclick = function () { openModal('backpack'); };
      bar.appendChild(bagBtn);
    }
  }

  function handleServerMessage(msg) {
    switch (msg.type) {
      case 'welcome':
        setLobbyStatus('Ready! Shared multiplayer world online.');
        break;
      case 'joined':
        state.inRoom = true;
        state.roomCode = msg.roomCode;
        state.playerId = msg.playerId;
        state.baseIndex = msg.baseIndex;
        if (msg.token) {
          state.token = msg.token;
          localStorage.setItem(STORAGE_TOKEN, msg.token);
        }
        var spawn = C.localToWorld(msg.baseIndex, 0, 11.5);
        var bt = C.getBaseTransform(msg.baseIndex);
        state.localPos.x = spawn.x;
        state.localPos.y = 0;
        state.localPos.z = spawn.z;
        state.localPos.rotY = bt.rotY;
        state.camYaw = bt.rotY;

        $('lobby-overlay').style.display = 'none';
        $('hud').classList.remove('hidden');
        $('hud-room-code').textContent = state.roomCode;
        CG.gameplayStart();
        showToast('Joined room ' + state.roomCode + '! Base #' + (msg.baseIndex + 1), 'success');
        SFX.buy();
        break;
      case 'join_error':
        setLobbyStatus(msg.message || 'Could not join room.', true);
        SFX.error();
        break;
      case 'profile':
        state.profile = msg;
        renderEggHotbar();
        if (msg.token) {
          state.token = msg.token;
          localStorage.setItem(STORAGE_TOKEN, msg.token);
        }
        updateHudFromProfile();
        if (state.activeModal) renderActiveModal();
        break;
      case 'snapshot':
        state.snapshot = msg;
        if (msg.secretEvent) state.secretEvent = msg.secretEvent;
        syncWorldFromSnapshot(msg);
        break;
      case 'poses':
        applyPoses(msg.p || [], msg.m || []);
        break;
      case 'level_up':
        // Keep cash reward & particles silently — no Level text clutter!
        spawnBurst(state.localPos.x, 2.5, state.localPos.z, '#c084fc', 18);
        break;
      case 'speed_level_up':
        SFX.buy();
        var bigSpdTxt = C.formatCompact(Math.floor(getCurrentLiveSpeed()));
        showToast('⚡ Speed: ' + bigSpdTxt + (msg.trailUnlocked ? ' • ' + msg.trailUnlocked + '!' : ''), 'success');
        if (msg.trailColor) spawnBurst(state.localPos.x, 1.5, state.localPos.z, msg.trailColor, 18);
        break;
      case 'race_started':
        SFX.alarm();
        showAlert(msg.message || '🏁 Sprint Race Started!', 5500);
        break;
      case 'race_finished':
        SFX.stealSuccess();
        showToast('🏁 ' + msg.playerName + ' finished #' + msg.place + '! +' + msg.speedReward + ' Speed XP, +$' + msg.cashReward, 'success');
        break;
      case 'wild_egg_grabbed':
        if (avatarMeshes[msg.playerId] && msg.eggId) {
          setAvatarCarriedEgg(avatarMeshes[msg.playerId], msg.eggId);
        }
        if (msg.playerId === state.playerId) {
          state.carrying = { eggId: msg.eggId, isWild: true, nestId: msg.nestId };
          SFX.alarm();
          showAlert('🚨 ' + msg.monsterName.toUpperCase() + ' IS CHASING YOU! RUN TO SAFE PLAZA OR YOUR BASE!', 6000);
        } else {
          showToast('⚠ ' + msg.playerName + ' grabbed ' + msg.eggName + '! ' + msg.monsterName + ' is chasing!', 'warn');
        }
        break;
      case 'monster_attack':
        SFX.catchHit();
        var maX = msg.targetX != null ? msg.targetX : state.localPos.x;
        var maY = msg.targetY != null ? msg.targetY : state.localPos.y;
        var maZ = msg.targetZ != null ? msg.targetZ : state.localPos.z;
        spawnBurst(maX, maY + 1.4, maZ, '#fb7185', 30);
        if (msg.targetId === state.playerId) {
          state.velX = msg.kx || 0;
          state.velZ = msg.kz || 0;
          state.velY = msg.ky || 14.5;
          state.onGround = false;
          state.isMonsterLaunch = true;
          state.hitUntil = Date.now() + 1450;
          state.knockdownUntil = Date.now() + 2450;
          state.recoverUntil = Date.now() + 3150;
          state.stunnedUntil = Date.now() + 2600;
          state.carrying = null;
          showAlert('💥 ' + msg.monsterName.toUpperCase() + ' FLUNG YOU BACK TO BASE!', 3800);
        } else {
          showToast('💥 ' + msg.monsterName + ' flung ' + msg.targetName + ' back toward base!', 'warn');
        }
        break;
      case 'player_hit':
        if (msg.attackerId === state.playerId) {
          state.slapAnimUntil = Date.now() + 380;
        } else if (msg.attackerId && avatarMeshes[msg.attackerId]) {
          avatarMeshes[msg.attackerId].slapUntil = Date.now() + 380;
          avatarMeshes[msg.attackerId].anim = 'slap';
        }
        if (msg.hit) {
          SFX.catchHit();
          spawnBurst(msg.x != null ? msg.x : state.localPos.x, 1.6, msg.z != null ? msg.z : state.localPos.z, '#fde047', 16);
          if (msg.targetId === state.playerId) {
            state.velX = msg.kx || 0;
            state.velZ = msg.kz || 0;
            state.velY = msg.ky || 8.8;
            state.onGround = false;
            state.isMonsterLaunch = false;
            state.hitUntil = Date.now() + 450;
            state.knockdownUntil = Date.now() + 820;
            state.recoverUntil = Date.now() + 1200;
            state.stunnedUntil = Date.now() + 1150;
            if (msg.droppedEgg) state.carrying = null;
            showToast('👋 ' + msg.attackerName + ' slapped you!' + (msg.droppedEgg ? ' Egg dropped!' : ''), 'warn');
          } else if (msg.attackerId === state.playerId) {
            showToast('👋 BONK! Slapped ' + msg.targetName + (msg.droppedEgg ? ' & dropped their egg!' : '!'), 'success');
          }
        }
        break;
      case 'info_toast':
        showToast(msg.message || '', 'info');
        break;
      case 'secret_egg_spawned':
        if (msg.event) {
          state.secretEvent = { active: msg.event, nextSpawnAt: msg.event.expiresAt };
          SFX.alarm();
          var evLabel = msg.event.label || 'SECRET EGG';
          var evBadge = msg.event.badge || '🌟 SECRET';
          var _evCnt = (msg.event.maxEggs && msg.event.maxEggs > 1) ? (msg.event.maxEggs + '× ') : '';
          showAlert(evBadge + ' ' + _evCnt + evLabel + ' SPAWNED IN ' + msg.event.zoneName.toUpperCase() + '!', 8500);
          showToast(evBadge + ' dropped in ' + msg.event.zoneName + '! Follow the light beam!', 'success');
          if (state.secretEggBeam && msg.event.beamColor) state.secretEggBeam.material.color.set(msg.event.beamColor);
          if (state.secretEggHalo && msg.event.color) state.secretEggHalo.material.color.set(msg.event.color);
        }
        break;
      case 'secret_egg_claimed':
        if (msg.remainingEggs > 0 && msg.activeEvent) {
          state.secretEvent = { active: msg.activeEvent, nextSpawnAt: msg.activeEvent.expiresAt };
        } else {
          state.secretEvent = { active: null, nextSpawnAt: msg.nextSpawnAt || (Date.now() + 300000) };
        }
        if (msg.playerId === state.playerId) {
          SFX.stealSuccess();
          showAlert('👑 YOU GRABBED THE SECRET EGG! RUN TO SAFE ZONE!', 5500);
        } else {
          showToast('👑 ' + msg.playerName + ' claimed the Secret Egg in ' + msg.zoneName + '!', 'warn');
        }
        break;
      case 'secret_egg_expired':
        state.secretEvent = { active: null, nextSpawnAt: msg.nextSpawnAt || (Date.now() + 300000) };
        showToast('⌛ The Secret Egg in ' + msg.zoneName + ' vanished! Next drop in 5 min.', 'info');
        break;
      case 'wild_egg_secured':
        if (msg.playerId === state.playerId) {
          SFX.stealSuccess();
          CG.happytime();
          showToast('🎉 ESCAPED! ' + msg.eggName + ' secured! +$' + C.formatCompact(msg.cashBonus) + ' • +' + msg.xpBonus + ' XP • +' + msg.speedBonus + ' S.XP', 'success');
        } else {
          showToast(msg.playerName + ' escaped with ' + msg.eggName + '!', 'success');
        }
        break;
      case 'wild_egg_returned':
        showToast('A dropped wild egg returned to its monster nest.', 'info');
        break;
      case 'egg_bought':
        SFX.buy();
        showToast(msg.autoPlaced ? 'Egg bought & placed in your base!' : 'Egg bought & added to your Bag!', 'success');
        break;
      case 'creatures_fused':
        if (msg.playerId === state.playerId) {
          SFX.hatch('mythical');
          CG.happytime();
          var fSz = C.getSizeById(msg.sizeId);
          var fMut = C.getMutationById(msg.mutationId);
          showHatchReveal({
            creatureId: msg.creatureId,
            creatureName: (fMut.name ? fMut.name + ' ' : '') + msg.creatureName + ' ★F' + msg.fusionTier,
            rarity: msg.rarity,
            income: msg.income,
            isNew: false,
            sizeId: msg.sizeId,
            mutationId: msg.mutationId,
            fusionTier: msg.fusionTier,
          });
          showToast('FUSED 3 → 1! ' + fSz.name + ' ' + (fMut.name || '') + ' ' + msg.creatureName + ' (+$' + C.formatCompact(msg.income) + '/s)', 'success');
        } else {
          showToast(msg.playerName + ' fused a ★F' + msg.fusionTier + ' ' + msg.creatureName + '!', 'info');
        }
        break;
      case 'night_restock':
        state.isNight = !!msg.isNight;
        if (state.isNight) {
          if (state.localPos.z < C.WORLD.safeLineZ) {
            state.localPos.z = C.WORLD.safeLineZ + 6;
            state.velZ = 0;
          }
          showToast('🌙 الليل بدأ! أُعدت لمنطقة الأمان لإعادة تعبئة البيضات!', 'warn');
          if (scene && scene.background) scene.background.set('#0b1120');
          if (scene && scene.fog) scene.fog.color.set('#0b1120');
          state.isNightNow = true; state.phaseChangeAt = Date.now() + 35000;
          var tpN = $('hud-time-pill'); if (tpN) tpN.textContent = '🌙 NIGHT';
        } else {
          showAlert('🥚 ALL EGGS RESET! Go steal!', 3200); showToast('☀️ طلع النهار! كل البيضات تجددت!', 'success');
          if (scene && scene.background) scene.background.set('#87ceeb');
          if (scene && scene.fog) scene.fog.color.set('#87ceeb');
          state.isNightNow = false; state.phaseChangeAt = Date.now() + 300000;
          var tpD = $('hud-time-pill'); if (tpD) tpD.textContent = '☀️ DAY';
        }
        break;
      case 'monster_woke_up':
        SFX.alarm();
        var wm = monsterMeshes[msg.nestId];
        if (wm) spawnBurst(wm.group.position.x, 2.5, wm.group.position.z, '#ef4444', 22);
        if (msg.targetId === state.playerId) {
          showAlert('😱 ' + msg.monsterName.toUpperCase() + ' WOKE UP! RUN TO THE SAFE ZONE!', 5500);
        } else {
          showToast('😱 ' + msg.monsterName + ' woke up and is chasing ' + msg.targetName + '!', 'warn');
        }
        break;
      case 'egg_hatched':
        if (msg.playerId === state.playerId) {
          SFX.hatch(msg.rarity);
          if (msg.rarity === 'legendary' || msg.rarity === 'mythical' || msg.rarity === 'secret') {
            CG.happytime();
          }
          showHatchReveal(msg);
        } else {
          showToast(msg.playerName + ' hatched ' + msg.creatureName + ' (' + msg.rarity.toUpperCase() + ')!', 'info');
        }
        var hatchOff = C.WORLD.slotOffsets[msg.slotIndex] || { x: 0, z: 0 };
        var hw = C.localToWorld(msg.baseIndex, hatchOff.x, hatchOff.z);
        var rar = C.RARITIES[msg.rarity] || C.RARITIES.common;
        spawnBurst(hw.x, 1.8, hw.z, rar.color, msg.rarity === 'secret' ? 34 : 20);
        break;
      case 'steal_started':
        if (msg.ownerId === state.playerId) {
          SFX.alarm();
          showAlert('🚨 ' + msg.thiefName + ' IS STEALING YOUR ' + msg.eggName.toUpperCase() + '!', 7000);
        } else if (msg.thiefId === state.playerId) {
          SFX.stealGrab();
          showAlert('🏃 RUN BACK TO YOUR BASE WITH ' + msg.eggName.toUpperCase() + '!', 7000);
        } else {
          showToast(msg.thiefName + ' grabbed ' + msg.ownerName + "'s " + msg.eggName + '!', 'warn');
        }
        break;
      case 'thief_caught':
        SFX.catchHit();
        if (msg.ownerId === state.playerId) {
          showToast('Caught ' + msg.thiefName + '! Egg returned (+$' + msg.reward + ')', 'success');
        } else if (msg.thiefId === state.playerId) {
          showAlert('⛔ CAUGHT! STUNNED & EGG RETURNED!', 3000);
          state.stunnedUntil = Date.now() + 2200;
        } else {
          showToast(msg.ownerName + ' stopped ' + msg.thiefName + '!', 'info');
        }
        break;
      case 'steal_completed':
        if (msg.thiefId === state.playerId) {
          SFX.stealSuccess();
          CG.happytime();
          showToast('STOLEN! ' + msg.eggName + ' is now yours (+$' + msg.bonus + ')!', 'success');
        } else if (msg.ownerId === state.playerId) {
          SFX.error();
          showAlert('💔 ' + msg.thiefName + ' stole your ' + msg.eggName + '!', 5000);
        } else {
          showToast(msg.thiefName + ' stole ' + msg.eggName + ' from ' + msg.ownerName + '!', 'warn');
        }
        break;
      case 'kicked_from_base':
        state.localPos.x = msg.x;
        state.localPos.z = msg.z;
        state.velX = 0;
        state.velZ = 0;
        state.carrying = null;
        showToast('🔒 ' + (msg.ownerName || 'Owner') + ' locked their base — kicked outside!', 'warn');
        break;
      case 'gate_changed':
        if (msg.ownerId === state.playerId) {
          SFX.gate(msg.locked);
          showToast(msg.locked ? 'Base gate LOCKED!' : 'Base gate UNLOCKED.', 'info');
        }
        break;
      case 'shield_activated':
        if (msg.ownerId === state.playerId) {
          SFX.shield();
          showToast('Shield ACTIVE for ' + msg.durationSec + 's!', 'success');
        }
        break;
      case 'chat':
        showToast(msg.playerName + ': ' + msg.text, 'info');
        break;
      case 'treadmill_afk_eject': {
        if (state.localPos) {
          if (typeof msg.x === 'number') state.localPos.x = msg.x;
          if (typeof msg.z === 'number') state.localPos.z = msg.z;
          else state.localPos.z = Math.min((C.WORLD.bounds.maxZ || 475) - 6, state.localPos.z + 6.5);
        }
        state._lastInputAt = Date.now();
        break;
      }
      case 'toast':
        showToast(msg.message, msg.level || 'info');
        break;
      case 'error':
        SFX.error();
        showToast(msg.message || 'Action blocked.', 'error');
        break;
      default:
        break;
    }
  }

  function updateHudFromProfile() {
    var p = state.profile;
    if (!p) return;
    $('hud-cash').textContent = C.formatCompact(p.cash);
    if (window._refreshTmUpg) window._refreshTmUpg();
    if ($('hud-player-lv')) $('hud-player-lv').textContent = p.playerLevel || 1;
    if ($('hud-xp-fill')) {
      var need = p.xpNeeded || C.getXpForNextLevel(p.playerLevel || 1);
      $('hud-xp-fill').style.width = Math.min(100, Math.round(((p.xp || 0) / Math.max(1, need)) * 100)) + '%';
    }
    var sLv = p.speedLevel || 1;
    if ($('hud-speed-lv')) $('hud-speed-lv').textContent = sLv;
    if ($('hud-speed-val')) $('hud-speed-val').textContent = C.formatCompact(Math.floor(getCurrentLiveSpeed())) + ' (' + Math.round(getPhysicalSpeedFromLive()) + ' u/s)';
    if ($('hud-spd-fill')) {
      var sNeed = p.speedXpNeeded || C.getSpeedXpForNextLevel(sLv);
      $('hud-spd-fill').style.width = Math.min(100, Math.round(((p.speedXp || 0) / Math.max(1, sNeed)) * 100)) + '%';
    }
  }

  function syncWorldFromSnapshot(snap) {
    $('hud-player-count').textContent = snap.players.length;
    var activeIds = {};
    var ownedBaseMap = {};

    snap.players.forEach(function (pl) {
      activeIds[pl.id] = true;
      ownedBaseMap[pl.baseIndex] = pl;

      if (pl.id === state.playerId) {
        $('hud-cash').textContent = C.formatCompact(pl.cash);
        $('hud-income').textContent = C.formatCompact(pl.incomePerSec);
        state.carrying = pl.carrying;
        state.stunnedUntil = pl.stunnedUntil || 0;
      }

      // Create or update avatar mesh
      var wantedGender = pl.gender || (pl.id === state.playerId ? state.avatarGender : 'boy');
      var entry = avatarMeshes[pl.id];
      if (entry && entry.gender !== wantedGender) {
        scene.remove(entry.group);
        delete avatarMeshes[pl.id];
        entry = null;
      }
      if (!entry) {
        var grp = M.createPlayerAvatar(pl.name, pl.avatarColor, pl.id === state.playerId, wantedGender);
        scene.add(grp);
        entry = {
          group: grp,
          gender: wantedGender,
          targetX: pl.x,
          targetY: pl.y,
          targetZ: pl.z,
          targetRotY: pl.rotY,
          anim: pl.anim,
          carryingId: null,
          stunned: false,
        };
        avatarMeshes[pl.id] = entry;
      }
      setAvatarCarriedEgg(entry, pl.carrying ? pl.carrying.eggId : null);
    });

    // Remove departed players (keep local Smart AI competitors alive in Solo Mode)
    Object.keys(avatarMeshes).forEach(function (id) {
      if (!activeIds[id] && !(state.soloMode && id.indexOf('ai_') === 0)) {
        scene.remove(avatarMeshes[id].group);
        delete avatarMeshes[id];
      }
    });

    // Update all 8 physical bases
    for (var i = 0; i < baseStructures.length; i++) {
      var bs = baseStructures[i];
      var ud = bs.userData;
      var owner = ownedBaseMap[i] || null;

      if (!owner) {
        ud.gate.visible = false;
        ud.shield.visible = false;
        if (ud.lastSignKey !== 'OPEN_' + i) {
          ud.signMesh.material.map = M.makeSignTexture('OPEN BASE', 'Base #' + (i + 1), '#94a3b8');
          ud.signMesh.material.needsUpdate = true;
          ud.lastSignKey = 'OPEN_' + i;
        }
        clearGroupMap(ud.eggContainer, ud.eggMeshes);
        clearGroupMap(ud.creatureContainer, ud.creatureMeshes);
        continue;
      }

      // Theme colors
      var theme = C.BASE_THEMES[owner.baseTheme] || C.BASE_THEMES.emerald;
      ud.floorMat.color.set(theme.floor);
      ud.wallMat.color.set(theme.wall);
      ud.trimMat.color.set(theme.trim);

      // Gate & Shield
      ud.gate.visible = !!owner.base.gateLocked;
      ud.shield.visible = owner.base.shieldUntil > snap.serverTime;

      // Signboard
      var signStatus = owner.base.shieldUntil > snap.serverTime
        ? '🛡 SHIELDED'
        : owner.base.gateLocked
        ? '🔒 LOCKED'
        : owner.name;
      var totalBaseInc = 0;
      if (owner.creatures) {
        owner.creatures.forEach(function (c) {
          totalBaseInc += C.getCreatureIncome ? C.getCreatureIncome(c) : ((C.getCreatureById(c.creatureId) || {}).income || 0);
        });
      }
      var signSub = signStatus + ' • TOTAL +$' + C.formatCompact(totalBaseInc) + '/s';
      var signKey = owner.baseName + '|' + signSub + '|' + theme.accent;
      if (ud.lastSignKey !== signKey) {
        ud.signMesh.material.map = M.makeSignTexture(owner.baseName, signSub, theme.accent);
        ud.signMesh.material.needsUpdate = true;
        ud.lastSignKey = signKey;
      }
      var tmLv = (owner.base && owner.base.treadmillLevel) || 0;
      var _signTrailKey = (owner.id === state.playerId && state.profile && state.profile.equippedTrail) ? state.profile.equippedTrail : '';
      if (ud.treadmillSign && (ud.lastTmLevel !== tmLv || ud.lastTmTrailKey !== _signTrailKey)) {
        var tmPal = [
          { deck: '#0f172a', belt: '#06b6d4', con: '#0ea5e9', trim: '#22d3ee' },
          { deck: '#064e3b', belt: '#10b981', con: '#34d399', trim: '#4ade80' },
          { deck: '#1e3a8a', belt: '#3b82f6', con: '#60a5fa', trim: '#38bdf8' },
          { deck: '#312e81', belt: '#6366f1', con: '#818cf8', trim: '#a5b4fc' },
          { deck: '#4c1d95', belt: '#a855f7', con: '#c084fc', trim: '#d8b4fe' },
          { deck: '#831843', belt: '#ec4899', con: '#f472b6', trim: '#fbcfe8' },
          { deck: '#7f1d1d', belt: '#ef4444', con: '#fb7185', trim: '#fca5a5' },
          { deck: '#78350f', belt: '#f59e0b', con: '#fbbf24', trim: '#fde047' },
          { deck: '#365314', belt: '#84cc16', con: '#a3e635', trim: '#d9f99d' },
          { deck: '#134e4a', belt: '#14b8a6', con: '#2dd4bf', trim: '#99f6e4' },
          { deck: '#581c87', belt: '#e879f9', con: '#f0abfc', trim: '#fde047' },
          { deck: '#1e293b', belt: '#facc15', con: '#fde047', trim: '#38bdf8' },
          { deck: '#09090b', belt: '#2dd4bf', con: '#f472b6', trim: '#fde047' },
        ];
        var tp = tmPal[Math.min(tmPal.length - 1, Math.max(0, tmLv))];
        if (ud.treadmillDeck && ud.treadmillDeck.material) ud.treadmillDeck.material.color.set(tp.deck);
        if (ud.treadmillBelt && ud.treadmillBelt.material) ud.treadmillBelt.material.emissive.set(tp.belt);
        if (ud.treadmillConsole && ud.treadmillConsole.material) { ud.treadmillConsole.material.color.set(tp.con); ud.treadmillConsole.material.emissive.set(tp.belt); }
        // treadmillGroup counter-scaled every frame below so base expansion never stretches it!
        if (ud.treadmillArch) { ud.treadmillArch.visible = tmLv >= 1; ud.treadmillArch.material.color.set(tp.trim); ud.treadmillArch.material.emissive.set(tp.belt); }
        if (ud.treadmillFinL) { ud.treadmillFinL.visible = tmLv >= 2; ud.treadmillFinL.material.color.set(tp.con); ud.treadmillFinL.material.emissive.set(tp.belt); }
        if (ud.treadmillFinR) { ud.treadmillFinR.visible = tmLv >= 2; ud.treadmillFinR.material.color.set(tp.con); ud.treadmillFinR.material.emissive.set(tp.belt); }
        if (ud.treadmillLights) { ud.treadmillLights.visible = tmLv >= 3; }
        if (ud.treadmillSpin1) { ud.treadmillSpin1.visible = tmLv >= 4; ud.treadmillSpin1.material.color.set(tp.trim); }
        if (ud.treadmillArch2) { ud.treadmillArch2.visible = tmLv >= 5; ud.treadmillArch2.material.color.set(tp.con); ud.treadmillArch2.material.emissive.set(tp.belt); }
        if (ud.treadmillOrbs) { ud.treadmillOrbs.visible = tmLv >= 6; }
        if (ud.treadmillSpin2) { ud.treadmillSpin2.visible = tmLv >= 7; ud.treadmillSpin2.material.color.set(tp.belt); }
        if (ud.treadmillHalo) { ud.treadmillHalo.visible = tmLv >= 8; ud.treadmillHalo.material.color.set(tp.trim); ud.treadmillHalo.material.emissive.set(tp.con); }
        if (ud.treadmillPillarL) { ud.treadmillPillarL.visible = tmLv >= 10; ud.treadmillPillarL.material.color.set(tp.trim); ud.treadmillPillarL.material.emissive.set(tp.belt); }
        if (ud.treadmillPillarR) { ud.treadmillPillarR.visible = tmLv >= 10; ud.treadmillPillarR.material.color.set(tp.trim); ud.treadmillPillarR.material.emissive.set(tp.belt); }
        if (ud.treadmillCanopy) { ud.treadmillCanopy.visible = tmLv >= 11; ud.treadmillCanopy.material.color.set(tp.trim); }
        if (ud.treadmillChevrons) { ud.treadmillChevrons.forEach(function (cb) { cb.material.color.set(tp.trim); }); }
        var tmInfo = (M.buildTreadmillStyle && ud.treadmillStyle) ? M.buildTreadmillStyle(ud.treadmillStyle, tmLv) : { name: 'Treadmill Lv.' + (tmLv + 1), trim: tp.trim };
        ud.treadmillSign.material.map = M.makeSignTexture(tmInfo.name, '+' + C.formatCompact(getTmRatePerSec(tmLv)) + '/s SPEED', tmInfo.trim || tp.trim);
        ud.treadmillSign.material.needsUpdate = true;
        ud.lastTmLevel = tmLv;
        ud.lastTmTrailKey = _signTrailKey;
      }
      var tNowTm = Date.now() * 0.001;
      var tmAnimSpd = 1.0 + tmLv * 0.22;
      if (ud.treadmillBelt && ud.treadmillBelt.material) {
        ud.treadmillBelt.material.emissiveIntensity = 0.55 + Math.sin(tNowTm * (6 + tmLv)) * 0.35;
      }
      if (ud.treadmillChevrons) {
        for (var ci = 0; ci < ud.treadmillChevrons.length; ci++) {
          var cz = ((tNowTm * (2.6 + tmLv * 0.45) + ci * 1.45) % 4.35) - 2.15;
          ud.treadmillChevrons[ci].position.z = cz;
        }
      }
      if (ud.treadmillSpin1 && ud.treadmillSpin1.visible) {
        ud.treadmillSpin1.rotation.z = tNowTm * (1.2 + tmAnimSpd * 0.4);
        ud.treadmillSpin1.rotation.x = Math.sin(tNowTm * 1.1) * 0.45;
      }
      if (ud.treadmillSpin2 && ud.treadmillSpin2.visible) {
        ud.treadmillSpin2.rotation.y = -tNowTm * (1.4 + tmAnimSpd * 0.4);
        ud.treadmillSpin2.rotation.x = Math.PI / 3 + Math.cos(tNowTm * 0.9) * 0.35;
      }
      if (ud.treadmillOrbs && ud.treadmillOrbs.visible) {
        ud.treadmillOrbs.rotation.y = tNowTm * (1.8 + tmLv * 0.15);
        ud.treadmillOrbs.position.y = 2.35 + Math.sin(tNowTm * 3.0) * 0.28;
      }
      if (ud.treadmillHalo && ud.treadmillHalo.visible) {
        ud.treadmillHalo.rotation.z = tNowTm * 2.2;
        ud.treadmillHalo.position.y = 4.15 + Math.sin(tNowTm * 2.6) * 0.22;
      }
      if (ud.treadmillCanopy && ud.treadmillCanopy.visible) {
        ud.treadmillCanopy.rotation.y = tNowTm * 3.0;
        ud.treadmillCanopy.rotation.x = tNowTm * 1.5;
        ud.treadmillCanopy.position.y = 5.1 + Math.sin(tNowTm * 3.5) * 0.26;
      }
      if (ud.treadmillStyle) {
        if (ud.treadmillStyle.userData.orbitSpin) {
          ud.treadmillStyle.rotation.y = tNowTm * ud.treadmillStyle.userData.orbitSpin;
        } else {
          ud.treadmillStyle.rotation.y = 0;
        }
        ud.treadmillStyle.children.forEach(function (cp) {
          if (cp.userData && cp.userData.animSpin) cp.rotation.y = tNowTm * 2.2 * cp.userData.animSpin;
          if (cp.userData && typeof cp.userData.animBob === 'number') {
            cp.position.y += Math.sin(tNowTm * 5 + cp.userData.animBob) * 0.008;
          }
        });
      }
      if (ud.treadmillLights && ud.treadmillLights.visible) {
        ud.treadmillLights.children.forEach(function (ch, idx) {
          if (ch.userData && ch.userData.isBulb && ch.material) {
            ch.material.color.setHSL(((tNowTm * 0.35 + idx * 0.18) % 1), 0.95, 0.62);
          }
        });
      }

      // Visual base expansion (starts at 8 slots, grows smoothly up to 20 slots)
      var curMaxSlots = owner.maxSlots || (C.WORLD.baseStartSlots || 8);
      var expScale = 1.25 + Math.max(0, curMaxSlots - 8) * 0.11;
      bs.scale.set(expScale, 1, expScale);
      // Counter-scale eggs, pets, treadmill & sign so they NEVER stretch wide when the base expands!
      var _invS = 1 / expScale;
      if (ud.eggMeshes) {
        Object.keys(ud.eggMeshes).forEach(function (_eu) {
          var _em = ud.eggMeshes[_eu];
          if (_em) _em.scale.set(_invS, 1, _invS);
        });
      }
      if (ud.creatureMeshes) {
        Object.keys(ud.creatureMeshes).forEach(function (_cu) {
          var _cm = ud.creatureMeshes[_cu];
          if (_cm) {
            var _cs = (_cm.userData && _cm.userData.baseScale) ? _cm.userData.baseScale : 1;
            _cm.scale.set(_cs * _invS, _cs, _cs * _invS);
          }
        });
      }
      if (ud.baseTreadmill) ud.baseTreadmill.scale.set(_invS, 1, _invS);
      if (ud.treadmillGroup) ud.treadmillGroup.scale.set(_invS, 1, _invS);
      if (ud.baseUpgradeSign) ud.baseUpgradeSign.scale.set(_invS, 1, _invS);
      if (ud.treadmillUpgradeGroup) ud.treadmillUpgradeGroup.scale.set(_invS, 1, _invS);

      // Update compact 3D Base Upgrade Sign in front of base
      if (ud.baseUpgradeSign) {
        var upSlotsLv = Math.max(0, Math.round((curMaxSlots - (C.WORLD.baseStartSlots || 8)) / 2));
        var isOwnBase = owner.id === state.playerId;
        if (isOwnBase && state.profile && state.profile.upgrades) {
          upSlotsLv = state.profile.upgrades.slots || 0;
        }
        var nextUpCost = C.getUpgradeCost ? C.getUpgradeCost('slots', upSlotsLv) : null;
        var upTop = nextUpCost !== null ? ('BASE ' + curMaxSlots + ' → ' + (curMaxSlots + 2)) : ('BASE MAX (' + curMaxSlots + ')');
        var upSub = nextUpCost !== null ? ('$' + C.formatCompact(nextUpCost) + ' • [E]') : 'ALL SLOTS OPEN';
        var upCol = nextUpCost !== null ? '#facc15' : '#4ade80';
        var upKey = upTop + '|' + upSub;
        if (ud.lastBaseUpKey !== upKey) {
          ud.lastBaseUpKey = upKey;
          if (ud.baseUpgradeSign.material && ud.baseUpgradeSign.material.map) {
            ud.baseUpgradeSign.material.map.dispose();
          }
          ud.baseUpgradeSign.material.map = M.makeSignTexture(upTop, upSub, upCol);
          ud.baseUpgradeSign.material.needsUpdate = true;
        }
      }

      // Update compact 3D Treadmill Upgrade Sign next to treadmill
      if (ud.treadmillUpgradeSign) {
        var isOwnBaseTm = owner.id === state.playerId;
        var tmUpLv = (owner.base && owner.base.treadmillLevel) || 0;
        if (isOwnBaseTm && state.profile && state.profile.upgrades) {
          tmUpLv = state.profile.upgrades.treadmill || 0;
        }
        var nextTmCost = C.getUpgradeCost ? C.getUpgradeCost('treadmill', tmUpLv) : null;
        var tmTop = nextTmCost !== null ? ('TREADMILL ' + (tmUpLv + 1) + '→' + (tmUpLv + 2)) : ('TREADMILL MAX');
        var tmSub = nextTmCost !== null ? ('$' + C.formatCompact(nextTmCost) + ' • [E]') : ('Lv.' + (tmUpLv + 1));
        var tmCol = nextTmCost !== null ? '#22d3ee' : '#4ade80';
        var tmKey = tmTop + '|' + tmSub;
        if (ud.lastTmUpKey !== tmKey) {
          ud.lastTmUpKey = tmKey;
          if (ud.treadmillUpgradeSign.material && ud.treadmillUpgradeSign.material.map) {
            ud.treadmillUpgradeSign.material.map.dispose();
          }
          ud.treadmillUpgradeSign.material.map = M.makeSignTexture(tmTop, tmSub, tmCol);
          ud.treadmillUpgradeSign.material.needsUpdate = true;
        }
      }

      // Pedestal visibility based on expansion level
      for (var p = 0; p < ud.pedestals.length; p++) {
        ud.pedestals[p].visible = false;
      }

      // Sync placed eggs
      var seenEggs = {};
      owner.placedEggs.forEach(function (eggObj) {
        if (eggObj.stolenBy) return; // Currently carried by thief!
        seenEggs[eggObj.uid] = true;
        var mesh = ud.eggMeshes[eggObj.uid];
        var eggDef = C.getEggById(eggObj.eggId);
        if (!mesh && eggDef) {
          mesh = M.createEggMesh(eggDef, 0.92);
          var off = (typeof eggObj.lx === 'number' && typeof eggObj.lz === 'number')
            ? { x: eggObj.lx, z: eggObj.lz }
            : (C.WORLD.slotOffsets[eggObj.slotIndex] || { x: 0, z: 0 });
          mesh.position.set(off.x, 0.45, off.z);
          var lbl = M.makeEggSprite('...', 'rgba(15,23,42,0.82)', C.RARITIES[eggDef.rarity].color);
          lbl.position.y = 2.65;
          lbl.frustumCulled = false;
          mesh.add(lbl);
          mesh.userData.labelSprite = lbl;
          ud.eggContainer.add(mesh);
          ud.eggMeshes[eggObj.uid] = mesh;
        }
        if (mesh) {
          mesh.userData.eggObj = eggObj;
          var remSec = Math.max(0, Math.ceil((eggObj.hatchAt - snap.serverTime) / 1000));
          var txt = 'Lv.' + (eggDef ? eggDef.level : 1) + ' • ' + (eggObj.ready ? 'READY!' : remSec + 's');
          var totalMs = Math.max(1000, eggObj.hatchAt - eggObj.placedAt);
          var progress = Math.min(1, Math.max(0, (snap.serverTime - eggObj.placedAt) / totalMs));
          mesh.userData.progress = progress;
          mesh.userData.ready = eggObj.ready;

          // Progressive cracks
          if (mesh.userData.cracks) {
            mesh.userData.cracks.children.forEach(function (cMesh, idx) {
              cMesh.visible = progress > 0.25 + idx * 0.18;
            });
          }

          if (eggLabels[eggObj.uid] !== txt && mesh.userData.labelSprite) {
            eggLabels[eggObj.uid] = txt;
            var rar = C.RARITIES[eggDef.rarity] || C.RARITIES.common;
            var newSpr = M.makeEggSprite(txt, eggObj.ready ? 'rgba(6,95,70,0.92)' : 'rgba(15,23,42,0.82)', eggObj.ready ? '#6ee7b7' : rar.color);
            mesh.userData.labelSprite.material.map.dispose();
            mesh.userData.labelSprite.material.map = newSpr.material.map;
            mesh.userData.labelSprite.material.needsUpdate = true;
          }
        }
      });
      Object.keys(ud.eggMeshes).forEach(function (uid) {
        if (!seenEggs[uid]) {
          ud.eggContainer.remove(ud.eggMeshes[uid]);
          delete ud.eggMeshes[uid];
          delete eggLabels[uid];
        }
      });

      // Sync creatures
      var seenCr = {};
      owner.creatures.forEach(function (crObj) {
        if (crObj.stored) return; // Stored in bottom hotbar until space opens in the house!
        seenCr[crObj.uid] = true;
        var cm = ud.creatureMeshes[crObj.uid];
        if (!cm) {
          var crDef = C.getCreatureById(crObj.creatureId);
          if (crDef) {
            cm = M.createCreatureMesh(crDef, 1.0);
            if (M.applyCreatureVariant) M.applyCreatureVariant(cm, crObj.sizeId, crObj.mutationId, crObj.fusionTier);
            var co = C.WORLD.creatureOffsets[crObj.slotIndex] || { x: 0, z: 0 };
            var safeZ = Math.max(-5.2, Math.min(6.8, co.z));
            cm.position.set(co.x, 0.0, safeZ);
            cm.userData.baseX = co.x;
            cm.userData.baseZ = safeZ;
            cm.userData.wx = (Math.random() - 0.5) * 14;
            cm.userData.wz = -5.2 + Math.random() * 11.2;
            cm.userData.waitUntil = 0;
            cm.userData.phase = Math.random() * Math.PI * 2;
            var crInc = C.getCreatureIncome ? C.getCreatureIncome(crObj) : crDef.income;
            var crMut = C.getMutationById ? C.getMutationById(crObj.mutationId) : { name: '' };
            var crSz = C.getSizeById ? C.getSizeById(crObj.sizeId) : { name: 'Normal' };
            var crLblTxt = (crMut.name ? crMut.name + ' ' : '') + crDef.name + ' • +$' + C.formatCompact(crInc) + '/s';
            var crLbl = M.makeEggSprite(crLblTxt, 'rgba(6,78,59,0.9)', '#6ee7b7');
            crLbl.position.y = 2.65;
            crLbl.scale.set(3.4, 0.88, 1);
            cm.add(crLbl);
            // Scale creature size smoothly by its value/price: cheap pets stay small, expensive/Secret pets grow HUGE!
            var _cVal = Math.max(10, Number(crDef.value || 0) + Number(crInc || 0) * 18);
            var _cLog = Math.log10(_cVal);
            var _cPriceScale = Math.max(0.78, Math.min(3.35, 0.78 + Math.max(0, _cLog - 2.4) * 0.22));
            var _curVarSc = (cm.scale && cm.scale.x) ? cm.scale.x : 1.0;
            cm.userData.baseScale = Number((_cPriceScale * Math.max(0.85, Math.min(1.35, _curVarSc))).toFixed(2));
            // Keep label readable and proportional above giant expensive pets
            var _lblComp = Math.max(0.42, 1 / Math.max(1, cm.userData.baseScale * 0.78));
            crLbl.scale.set(3.4 * _lblComp, 0.88 * _lblComp, 1);
            crLbl.position.y = 2.65 + (cm.userData.baseScale > 1.8 ? 0.35 : 0);
            cm.userData.incomeVal = crInc;
            cm.traverse(function (ch) { ch.frustumCulled = false; });
            ud.creatureContainer.add(cm);
            ud.creatureMeshes[crObj.uid] = cm;
          }
        }
      });
      Object.keys(ud.creatureMeshes).forEach(function (uid) {
        if (!seenCr[uid]) {
          ud.creatureContainer.remove(ud.creatureMeshes[uid]);
          delete ud.creatureMeshes[uid];
        }
      });
    }
  }

  function clearGroupMap(container, map) {
    Object.keys(map).forEach(function (k) {
      container.remove(map[k]);
      delete map[k];
    });
  }

  function setAvatarCarriedEgg(entry, eggId) {
    if (entry.carryingId === eggId) return;
    entry.carryingId = eggId;
    var socket = entry.group.userData.carrySocket;
    while (socket.children.length) socket.remove(socket.children[0]);
    if (eggId) {
      var def = C.getEggById(eggId);
      if (def) {
        var eggM = M.createEggMesh(def, 0.92);
        eggM.position.set(0, 0.15, 0);
        eggM.frustumCulled = false;
        eggM.traverse(function (ch) { ch.frustumCulled = false; });
        socket.add(eggM);
        socket.visible = true;
        socket.frustumCulled = false;
      }
    }
  }

  function applyPoses(list, monsters) {
    if (Array.isArray(monsters)) {
      wildMonstersState = monsters;
      monsters.forEach(function (ms) {
        var mm = monsterMeshes[ms.id];
        if (!mm) return;
        mm.tx = ms.x; mm.tz = ms.z; mm.rotY = ms.rotY; mm.st = ms.st;
        var leftCnt = (typeof ms.ec === 'number') ? ms.ec : (ms.egg ? 5 : 0);
        mm.eggMesh.frustumCulled = false;
        mm.eggMesh.visible = leftCnt > 0;
        var en = mm.eggMesh.userData.eggNodes;
        if (en) {
          for (var ei = 0; ei < en.length; ei++) {
            en[ei].visible = ei < leftCnt;
            en[ei].frustumCulled = false;
          }
        }
        if (mm.eggMesh.userData.labelSprite && mm.lastEc !== leftCnt) {
          mm.lastEc = leftCnt;
          var newMap = M.makeEggSprite(leftCnt + ' EGG' + (leftCnt === 1 ? '' : 'S') + ' • Lv.' + mm.eggMesh.userData.eggLv + ' (Touch)', 'rgba(127,29,29,0.9)', '#fde047').material.map;
          mm.eggMesh.userData.labelSprite.material.map = newMap;
          mm.eggMesh.userData.labelSprite.material.needsUpdate = true;
        }
        if (ms.de) {
          mm.dropped = ms.de;
          mm.droppedMesh.visible = true;
          mm.droppedMesh.position.set(ms.de.x, 0.35, ms.de.z);
        } else {
          mm.dropped = null;
          mm.droppedMesh.visible = false;
        }
      });
    }
    list.forEach(function (item) {
      var entry = avatarMeshes[item.id];
      if (!entry) return;
      entry.targetX = item.x;
      entry.targetY = item.y;
      entry.targetZ = item.z;
      entry.targetRotY = item.rotY;
      entry.anim = item.anim;
      entry.stunned = !!item.s;
      setAvatarCarriedEgg(entry, item.c || null);
    });
  }

  // Context Interaction Finder
  function computeContextAction() {
    if (!state.inRoom || !state.snapshot) return null;
    var px = state.localPos.x;
    var pz = state.localPos.z;
    var best = null;

    // 1. Check nearby egg thief carrying OUR egg (highest priority)
    for (var i = 0; i < state.snapshot.players.length; i++) {
      var pl = state.snapshot.players[i];
      if (pl.id !== state.playerId && pl.carrying && pl.carrying.fromOwnerId === state.playerId) {
        var dThief = Math.hypot(px - pl.x, pz - pl.z);
        if (dThief <= C.WORLD.catchRange + 0.6) {
          return { label: '✋ Catch ' + pl.name + ' [E]', action: 'catch', thiefId: pl.id };
        }
      }
    }

    // 2. Check our own ready eggs to hatch
    var me = state.snapshot.players.find(function (p) { return p.id === state.playerId; });
    if (me) {
      for (var e = 0; e < me.placedEggs.length; e++) {
        var myEgg = me.placedEggs[e];
        if (!myEgg.ready || myEgg.stolenBy) continue;
        var off = (typeof myEgg.lx === 'number' && typeof myEgg.lz === 'number') ? { x: myEgg.lx, z: myEgg.lz } : (C.WORLD.slotOffsets[myEgg.slotIndex] || { x: 0, z: 0 });
        var w = C.localToWorld(me.baseIndex, off.x, off.z);
        if (Math.hypot(px - w.x, pz - w.z) <= C.WORLD.stealRange + 3.0) {
          return { label: '🐣 Hatch Egg [E]', action: 'hatch', eggUid: myEgg.uid, worldPos: { x: w.x, y: 2.3, z: w.z } };
        }
      }
    }

    // 3. Check enemy eggs to steal (if not carrying)
    if (!state.carrying) {
      for (var p = 0; p < state.snapshot.players.length; p++) {
        var other = state.snapshot.players[p];
        if (other.id === state.playerId) continue;
        if (other.base.gateLocked || other.base.shieldUntil > state.snapshot.serverTime) continue;
        for (var j = 0; j < other.placedEggs.length; j++) {
          var oe = other.placedEggs[j];
          if (oe.stolenBy) continue;
          var oo = (typeof oe.lx === 'number' && typeof oe.lz === 'number') ? { x: oe.lx, z: oe.lz } : (C.WORLD.slotOffsets[oe.slotIndex] || { x: 0, z: 0 });
          var ow = C.localToWorld(other.baseIndex, oo.x, oo.z);
          if (Math.hypot(px - ow.x, pz - ow.z) <= C.WORLD.stealRange) {
            var def = C.getEggById(oe.eggId);
            return {
              label: '🥚 Steal ' + (def ? def.name : 'Egg') + ' [E]',
              action: 'steal',
              ownerId: other.id,
              eggUid: oe.uid,
            };
          }
        }
      }
    }

    // 3a. Check active 10-minute Secret Egg Event!
    if (!state.carrying && state.secretEvent && state.secretEvent.active) {
      var sev = state.secretEvent.active;
      if (Math.hypot(px - sev.x, pz - sev.z) <= 22.0) {
        return { label: '🌟 GRAB SECRET EGG! [E]', action: 'grab_secret', zoneName: sev.zoneName };
      }
    }

    // 3b. Check Wild Monster-Guarded Egg Nests & Dropped Eggs!
    if (!state.carrying) {
      for (var wIdx = 0; wIdx < C.WILD_NESTS.length; wIdx++) {
        var wn = C.WILD_NESTS[wIdx];
        var mm = monsterMeshes[wn.id];
        if (!mm) continue;
        if (mm.dropped && Math.hypot(px - mm.dropped.x, pz - mm.dropped.z) <= 6.2) {
          return { label: '🥚 Recover Dropped Egg [E]', action: 'grab_wild', nestId: wn.id };
        }
        if (mm.eggMesh.visible && Math.hypot(px - wn.x, pz - wn.z) <= 22.0) {
          var bestNode = null, bestNd = Infinity;
          var eNodes = mm.eggMesh.userData.eggNodes || [];
          for (var eni = 0; eni < eNodes.length; eni++) {
            var nd = eNodes[eni];
            if (!nd.visible) continue;
            var ndd = Math.hypot(px - (wn.x + nd.position.x), pz - (wn.z + nd.position.z));
            if (ndd < bestNd) { bestNd = ndd; bestNode = nd; }
          }
          if (bestNode && bestNd <= 22.0) {
            var chosenId = bestNode.userData.eggId || wn.eggId;
            var wed = C.getEggById(chosenId);
            var tag = bestNode.userData.sizeTag || '';
            return { label: '🥚 Grab ' + tag + (wed ? wed.name : 'Egg') + ' Lv.' + (wed ? wed.level : 1) + ' [E]', action: 'grab_wild', nestId: wn.id, chosenEggId: chosenId, chosenEggScale: bestNode.userData.eggScale || 1.0, worldPos: { x: wn.x + bestNode.position.x, y: 2.2 + (bestNode.scale ? bestNode.scale.y * 0.5 : 0.6), z: wn.z + bestNode.position.z } };
          }
          var wedFb = C.getEggById(wn.eggId);
          return { label: '🥚 Grab ' + (wedFb ? wedFb.name : 'Egg') + ' Lv.' + (wedFb ? wedFb.level : 1) + ' [E]', action: 'grab_wild', nestId: wn.id, chosenEggId: wn.eggId, chosenEggScale: 1.0, worldPos: { x: wn.x, y: 2.4, z: wn.z } };
        }
      }
    }

    // 4. Compact 3D Base Upgrade Sign right in front of own base
    if (state.baseIndex >= 0 && C.localToWorld) {
      var upOffC = C.WORLD.baseUpgradeSignOffset || { x: -6.8, z: 13.6 };
      var bsScU = (baseStructures[state.baseIndex] && baseStructures[state.baseIndex].scale) ? baseStructures[state.baseIndex].scale.x : 1.20;
      var upW = C.localToWorld(state.baseIndex, upOffC.x * bsScU, upOffC.z * bsScU);
      if (Math.hypot(px - upW.x, pz - upW.z) <= 7.5) {
        var curLvS = (state.profile && state.profile.upgrades && state.profile.upgrades.slots) || 0;
        var curSlotsS = C.getBaseMaxSlots ? C.getBaseMaxSlots(curLvS) : (8 + curLvS * 2);
        var costS = C.getUpgradeCost ? C.getUpgradeCost('slots', curLvS) : null;
        if (costS !== null) {
          best = {
            label: '⬆ Upgrade Base ' + curSlotsS + '→' + (curSlotsS + 2) + ' ($' + C.formatCompact(costS) + ') [E]',
            action: 'upgrade_base',
            worldPos: { x: upW.x, y: 4.2, z: upW.z },
          };
        } else {
          best = {
            label: '✅ Base MAX (' + curSlotsS + ' Pets)',
            action: 'upgrade_base',
            worldPos: { x: upW.x, y: 4.2, z: upW.z },
          };
        }
      }
    }

    // 4b. Compact 3D Treadmill Upgrade Sign right next to own treadmill
    if (!best && state.baseIndex >= 0 && C.localToWorld) {
      var tmOffU = C.WORLD.baseTreadmillOffset || { x: 8.2, z: 14.8 };
      var bsScTU = (baseStructures[state.baseIndex] && baseStructures[state.baseIndex].scale) ? baseStructures[state.baseIndex].scale.x : 1.20;
      var tmUpW = C.localToWorld(state.baseIndex, (tmOffU.x + 4.4) * bsScTU, (tmOffU.z - 0.6) * bsScTU);
      if (Math.hypot(px - tmUpW.x, pz - tmUpW.z) <= 7.5) {
        var curTmLv = (state.profile && state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
        var tmCostS = C.getUpgradeCost ? C.getUpgradeCost('treadmill', curTmLv) : null;
        if (tmCostS !== null) {
          best = {
            label: '⬆ Upgrade Treadmill Lv.' + (curTmLv + 1) + '→' + (curTmLv + 2) + ' ($' + C.formatCompact(tmCostS) + ') [E]',
            action: 'upgrade_treadmill',
            worldPos: { x: tmUpW.x, y: 4.1, z: tmUpW.z },
          };
        } else {
          best = {
            label: '✅ Treadmill MAX (Lv.' + (curTmLv + 1) + ')',
            action: 'upgrade_treadmill',
            worldPos: { x: tmUpW.x, y: 4.1, z: tmUpW.z },
          };
        }
      }
    }

    // 5. Leaderboard Stand only (extra central shops removed)
    if (!best && Math.hypot(px - C.WORLD.leaderboardPos.x, pz - C.WORLD.leaderboardPos.z) <= C.WORLD.shopRange) {
      best = { label: '🏆 Leaderboard [E]', action: 'open_leaderboard' };
    }

    return best;
  }

  function triggerSlap() {
    if (!state.inRoom) return;
    var now = Date.now();
    if (now < (state.slapCooldownUntil || 0)) return;
    state.slapCooldownUntil = now + 650;
    var btn = $('touch-hit');
    if (btn) {
      btn.classList.add('cooldown');
      setTimeout(function () { if (btn) btn.classList.remove('cooldown'); }, 650);
    }
    if (state.localPos.z >= (C.WORLD.safeLineZ || 205)) {
      showToast('🛡 Safe Zone — PvP slap works past the line!', 'info');
      return;
    }
    // Small comic slap puff right in front of player
    var fx = state.localPos.x + Math.sin(state.localPos.rotY || 0) * 1.9;
    var fz = state.localPos.z + Math.cos(state.localPos.rotY || 0) * 1.9;
    spawnBurst(fx, 1.5, fz, '#fde047', 10);
    SFX.jump();
    send({ type: 'player_hit' });
  }

  function triggerContextAction(forceType) {
    if (forceType === 'catch') {
      var nearestThief = null, bestD = Infinity;
      if (state.snapshot && state.snapshot.players) {
        for (var ti = 0; ti < state.snapshot.players.length; ti++) {
          var tp = state.snapshot.players[ti];
          if (tp.id !== state.playerId && tp.carrying && tp.carrying.fromOwnerId === state.playerId) {
            var td = Math.hypot(state.localPos.x - tp.x, state.localPos.z - tp.z);
            if (td < bestD) { bestD = td; nearestThief = tp; }
          }
        }
      }
      send(nearestThief ? { type: 'catch_thief', thiefId: nearestThief.id } : { type: 'catch_thief' });
      return;
    }
    var ctx = computeContextAction();
    if (!ctx && forceType === 'steal') {
      // Fallback: hatch any ready egg inside own base if tapped near it
      var meP = state.snapshot && state.snapshot.players ? state.snapshot.players.find(function (p) { return p.id === state.playerId; }) : null;
      if (meP && meP.placedEggs) {
        for (var ri = 0; ri < meP.placedEggs.length; ri++) {
          var re = meP.placedEggs[ri];
          if (re.ready && !re.stolenBy) {
            var ro = (typeof re.lx === 'number' && typeof re.lz === 'number') ? { x: re.lx, z: re.lz } : (C.WORLD.slotOffsets[re.slotIndex] || { x: 0, z: 0 });
            var rw = C.localToWorld(meP.baseIndex, ro.x, ro.z);
            if (Math.hypot(state.localPos.x - rw.x, state.localPos.z - rw.z) <= C.WORLD.stealRange + 6.0) {
              SFX.crack();
              send({ type: 'hatch_egg', eggUid: re.uid });
              return;
            }
          }
        }
      }
      showToast('Walk near an egg to steal/hatch!', 'info');
      return;
    }
    if (!ctx) return;

    if (ctx.action === 'grab_secret') {
      send({ type: 'grab_secret_egg' });
    } else if (ctx.action === 'grab_wild') {
      send({ type: 'grab_wild_egg', nestId: ctx.nestId, chosenEggId: ctx.chosenEggId, chosenEggScale: ctx.chosenEggScale || 1.0 });
      state.camShakeUntil = Date.now() + 360;
      try {
        var gNest = C.WILD_NESTS ? C.WILD_NESTS.find(function (w) { return w.id === ctx.nestId; }) : null;
        var gMon = (gNest && C.getMonsterById) ? C.getMonsterById(gNest.monsterId) : null;
        if (SFX && SFX.monsterRoar) SFX.monsterRoar(gMon ? gMon.name : '');
        if (gNest) spawnBurst(gNest.x, 3.6, gNest.z, '#ef4444', 18);
      } catch (_e) {}
    } else if (ctx.action === 'steal') {
      send({ type: 'steal_egg', ownerId: ctx.ownerId, eggUid: ctx.eggUid });
    } else if (ctx.action === 'catch') {
      send({ type: 'catch_thief', thiefId: ctx.thiefId });
    } else if (ctx.action === 'hatch') {
      SFX.crack();
      send({ type: 'hatch_egg', eggUid: ctx.eggUid });
    } else if (ctx.action === 'open_shop') {
      openModal('shop');
    } else if (ctx.action === 'upgrade_base') {
      var uLv = (state.profile && state.profile.upgrades && state.profile.upgrades.slots) || 0;
      var uSlots = C.getBaseMaxSlots ? C.getBaseMaxSlots(uLv) : (8 + uLv * 2);
      var uCost = C.getUpgradeCost ? C.getUpgradeCost('slots', uLv) : null;
      if (uCost === null) { showToast('البيت وصل للحد الأقصى (' + uSlots + ' حيوان)!', 'info'); return; }
      var uCash = (state.profile && state.profile.cash) || 0;
      if (uCash < uCost) { showToast('تحتاج $' + C.formatCompact(uCost) + ' لتكبير البيت (' + uSlots + '→' + (uSlots + 2) + ')', 'warn'); return; }
      send({ type: 'buy_upgrade', upgradeId: 'slots' });
      spawnBurst(state.localPos.x, 2.0, state.localPos.z, '#facc15', 22);
      showToast('🏠 تم تكبير البيت! السعة الآن ' + (uSlots + 2) + ' حيوان', 'success');
    } else if (ctx.action === 'upgrade_treadmill') {
      var tLv = (state.profile && state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
      var tCost = C.getUpgradeCost ? C.getUpgradeCost('treadmill', tLv) : null;
      if (tCost === null) { showToast('السير وصل للحد الأقصى!', 'info'); return; }
      var tCash = (state.profile && state.profile.cash) || 0;
      if (tCash < tCost) { showToast('تحتاج $' + C.formatCompact(tCost) + ' لتطوير السير (Lv.' + (tLv + 1) + '→' + (tLv + 2) + ')', 'warn'); return; }
      send({ type: 'buy_upgrade', upgradeId: 'treadmill' });
      spawnBurst(state.localPos.x, 2.0, state.localPos.z, '#22d3ee', 20);
      showToast('🏃 تم تطوير السير إلى Lv.' + (tLv + 2) + '!', 'success');
    } else if (ctx.action === 'open_upgrades') {
      openModal('upgrades');
    } else if (ctx.action === 'open_leaderboard') {
      openModal('leaderboard');
    }
  }

  // Minimap Rendering
  function drawMinimap() {
    var wrap = $('minimap-wrap');
    if (!wrap || wrap.classList.contains('hidden')) return;
    var canvas = $('minimap-canvas');
    if (!canvas) return;
    var ctx = canvas.getContext('2d');
    var w = canvas.width, h = canvas.height;
    var b = C.WORLD.bounds || { minX: -68, maxX: 68, minZ: -960, maxZ: 370 };
    var rectW = Math.round(w * 0.44);
    var rectX = (w - rectW) / 2;
    var padY = 8;
    var rectH = h - padY * 2;
    function mx(x) { return rectX + ((x - b.minX) / (b.maxX - b.minX)) * rectW; }
    function mz(z) { return padY + ((z - b.minZ) / (b.maxZ - b.minZ)) * rectH; }

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(rectX - 3, padY - 3, rectW + 6, rectH + 6);

    C.ZONES.forEach(function (z) {
      ctx.fillStyle = z.color;
      ctx.globalAlpha = 0.45;
      var y1 = mz(z.zMin), y2 = mz(z.zMax);
      ctx.fillRect(rectX, y1, rectW, y2 - y1);
    });
    ctx.globalAlpha = 1;

    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(rectX, mz(C.WORLD.safeLineZ), rectW, mz(b.maxZ) - mz(C.WORLD.safeLineZ));
    ctx.fillStyle = '#22c55e';
    ctx.fillRect(rectX, mz(C.WORLD.safeLineZ) - 1, rectW, 2);

    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(mx(-13), padY, mx(13) - mx(-13), rectH);

    for (var i = 0; i < C.WORLD.baseCount; i++) {
      var bt = C.getBaseTransform(i);
      ctx.fillStyle = i === state.baseIndex ? '#fde047' : '#64748b';
      ctx.fillRect(mx(bt.x) - 3, mz(bt.z) - 2, 6, 4);
    }

    if (state.snapshot && state.snapshot.monsters) {
      state.snapshot.monsters.forEach(function (m) {
        ctx.fillStyle = (m.state === 'chase' || m.state === 'attack' || m.state === 'wake') ? '#ef4444' : '#60a5fa';
        ctx.beginPath();
        ctx.arc(mx(m.x), mz(m.z), m.state === 'chase' ? 3 : 2, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Pulsing Secret Egg Marker on Minimap so you can ALWAYS spot it!
    var mmSec = state.secretEvent && state.secretEvent.active;
    if (mmSec) {
      var sx = mx(mmSec.x);
      var sy = mz(mmSec.z);
      var pulse = 5 + Math.sin(Date.now() * 0.008) * 2.5;
      ctx.save();
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(sx, sy, pulse, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = mmSec.color || '#f472b6';
      ctx.beginPath();
      ctx.arc(sx, sy, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = 'bold 9px sans-serif';
      ctx.fillStyle = '#fef08a';
      ctx.fillText('★ SEC', Math.min(w - 34, Math.max(2, sx + 6)), Math.max(10, sy + 3));
      ctx.restore();
    }

    if (state.snapshot) {
      state.snapshot.players.forEach(function (pl) {
        ctx.fillStyle = pl.id === state.playerId ? '#ffffff' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(mx(pl.x), mz(pl.z), pl.id === state.playerId ? 4 : 3, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  }


  // ===================== GRAPHICS SETTINGS SYSTEM =====================
  var GFX_PRESET_ORDER = ['low', 'medium', 'high', 'ultra', 'extreme'];
  var GFX_PRESETS = {
    low:     { label: 'Low',     texture: 'low',    shadow: 'off',   lighting: 'low',    viewDist: 'near',     detail: 'low',    water: 'low',    reflect: 'off',    aa: 'off', particles: 'low',    grass: 'low',    envFx: 'off',   anim: 'low',    pixelRatio: 0.75, far: 280,  fogNear: 75,  fogFar: 220,  shadowSize: 0,    exposure: 0.98, pScale: 0.25 },
    medium:  { label: 'Medium',  texture: 'medium', shadow: 'low',   lighting: 'medium', viewDist: 'medium',   detail: 'medium', water: 'medium', reflect: 'low',    aa: 'off', particles: 'medium', grass: 'medium', envFx: 'low',   anim: 'medium', pixelRatio: 1.0,  far: 440,  fogNear: 120, fogFar: 360,  shadowSize: 512,  exposure: 1.04, pScale: 0.55 },
    high:    { label: 'High',    texture: 'high',   shadow: 'high',  lighting: 'high',   viewDist: 'far',      detail: 'high',   water: 'high',   reflect: 'medium', aa: 'on',  particles: 'high',   grass: 'high',   envFx: 'high',  anim: 'high',   pixelRatio: 1.5,  far: 650,  fogNear: 165, fogFar: 560,  shadowSize: 1024, exposure: 1.10, pScale: 1.0  },
    ultra:   { label: 'Ultra',   texture: 'ultra',  shadow: 'ultra', lighting: 'ultra',  viewDist: 'very_far', detail: 'ultra',  water: 'ultra',  reflect: 'high',   aa: 'on',  particles: 'ultra',  grass: 'ultra',  envFx: 'ultra', anim: 'ultra',  pixelRatio: 2.0,  far: 1100, fogNear: 240, fogFar: 940,  shadowSize: 2048, exposure: 1.14, pScale: 1.4  },
    extreme: { label: 'Extreme', texture: 'ultra',  shadow: 'ultra', lighting: 'ultra',  viewDist: 'max',      detail: 'ultra',  water: 'ultra',  reflect: 'high',   aa: 'on',  particles: 'ultra',  grass: 'ultra',  envFx: 'ultra', anim: 'ultra',  pixelRatio: 2.5,  far: 1650, fogNear: 340, fogFar: 1450, shadowSize: 2048, exposure: 1.18, pScale: 1.8  },
  };
  var GFX_VIEW_FAR = { near: 280, medium: 440, far: 650, very_far: 1100, max: 1650 };
  var GFX_SHADOW_SIZE = { off: 0, low: 512, medium: 512, high: 1024, ultra: 2048 };
  var GFX_P_SCALE = { low: 0.25, medium: 0.55, high: 1.0, ultra: 1.4 };

  function detectGfxPreset() {
    var mem = navigator.deviceMemory || 4;
    var cores = navigator.hardwareConcurrency || 4;
    var isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '');
    if (isMobile && (mem <= 3 || cores <= 4)) return 'low';
    if (isMobile || mem <= 4) return 'medium';
    if (mem >= 8 && cores >= 8) return 'ultra';
    return 'high';
  }

  function makeGfxFromPreset(presetKey, prev) {
    var p = GFX_PRESETS[presetKey] || GFX_PRESETS.high;
    return {
      preset: presetKey,
      texture: p.texture,
      shadow: p.shadow,
      lighting: p.lighting,
      viewDist: p.viewDist,
      detail: p.detail,
      water: p.water,
      reflect: p.reflect,
      aa: p.aa,
      particles: p.particles,
      grass: p.grass,
      envFx: p.envFx,
      anim: p.anim,
      showFps: prev ? !!prev.showFps : false,
      fpsLimit: prev ? (parseInt(prev.fpsLimit, 10) || 0) : 0,
      autoAdjust: prev ? (prev.autoAdjust !== false) : true,
    };
  }

  function loadGfxSettings() {
    try {
      var raw = localStorage.getItem('hs_gfx_settings');
      if (raw) {
        var obj = JSON.parse(raw);
        if (obj && typeof obj === 'object') return obj;
      }
    } catch (e) {}
    return makeGfxFromPreset(detectGfxPreset(), null);
  }

  function saveGfxSettings(gfx) {
    try { localStorage.setItem('hs_gfx_settings', JSON.stringify(gfx)); } catch (e) {}
  }

  function applyGfxSettings(gfx) {
    if (!gfx) gfx = loadGfxSettings();
    state.gfx = gfx;
    saveGfxSettings(gfx);
    state.gfxParticleScale = GFX_P_SCALE[gfx.particles] || 1.0;

    var badge = $('fps-badge');
    if (badge) badge.classList.toggle('hidden', !gfx.showFps);

    if (!renderer || !camera || !scene) return;
    var preset = GFX_PRESETS[gfx.preset] || GFX_PRESETS.high;
    var dprCap = gfx.aa === 'off' ? Math.min(1.0, preset.pixelRatio) : Math.min(window.devicePixelRatio || 1, preset.pixelRatio);
    renderer.setPixelRatio(Math.max(0.65, dprCap));
    renderer.setSize(window.innerWidth, window.innerHeight);

    var shSize = GFX_SHADOW_SIZE[gfx.shadow] !== undefined ? GFX_SHADOW_SIZE[gfx.shadow] : 1024;
    var wantShadows = shSize > 0;
    renderer.shadowMap.enabled = wantShadows;
    renderer.shadowMap.type = gfx.shadow === 'low' ? THREE.BasicShadowMap : THREE.PCFSoftShadowMap;
    var sun = window._hsSun;
    if (sun) {
      sun.castShadow = wantShadows;
      if (wantShadows && sun.shadow && sun.shadow.mapSize.width !== shSize) {
        if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
        sun.shadow.mapSize.width = shSize;
        sun.shadow.mapSize.height = shSize;
      }
    }

    var farDist = GFX_VIEW_FAR[gfx.viewDist] || 650;
    camera.far = farDist;
    camera.updateProjectionMatrix();
    if (scene.fog) {
      scene.fog.near = Math.round(farDist * 0.22);
      scene.fog.far = Math.round(farDist * 0.88);
    }

    var expMap = { low: 0.98, medium: 1.04, high: 1.10, ultra: 1.16 };
    if (THREE.NoToneMapping !== undefined && renderer.toneMappingExposure !== undefined) {
      renderer.toneMappingExposure = expMap[gfx.lighting] || 1.08;
    }

    // Toggle vegetation density cleanly without rebuilding world
    var vegRatio = gfx.grass === 'low' ? 0.35 : gfx.grass === 'medium' ? 0.65 : 1.0;
    if (scene && scene.children) {
      var vIdx = 0;
      scene.traverse(function (obj) {
        if (obj.userData && obj.userData.isExtraVeg) {
          vIdx++;
          obj.visible = (vIdx % 10) < Math.round(vegRatio * 10);
        }
      });
    }
  }

  // ===================== SINGLE-PLAYER SMART AI COMPETITORS =====================
  var AI_DIFF_CFG = {
    easy:   { label: 'Easy',   speedMult: 0.72, reactDelay: 2.2, cashRate: 0.7, stealChance: 0.35 },
    normal: { label: 'Normal', speedMult: 1.00, reactDelay: 1.3, cashRate: 1.0, stealChance: 0.60 },
    hard:   { label: 'Hard',   speedMult: 1.28, reactDelay: 0.8, cashRate: 1.5, stealChance: 0.82 },
    expert: { label: 'Expert', speedMult: 1.58, reactDelay: 0.45, cashRate: 2.2, stealChance: 0.95 },
  };
  var AI_ROSTER = [
    { id: 'ai_zaid',   name: 'Zaid [AI]',   color: '#f97316', gender: 'boy',  personality: 'Aggressive' },
    { id: 'ai_maya',   name: 'Maya [AI]',   color: '#ec4899', gender: 'girl', personality: 'Economic'   },
    { id: 'ai_kareem', name: 'Kareem [AI]', color: '#06b6d4', gender: 'boy',  personality: 'Explorer'   },
    { id: 'ai_noor',   name: 'Noor [AI]',   color: '#a855f7', gender: 'girl', personality: 'Defensive'  },
  ];

  function initSoloAiCompetitors() {
    if (!state.soloMode) { state.aiPlayers = []; return; }
    var diffKey = state.aiDifficulty || 'normal';
    var diff = AI_DIFF_CFG[diffKey] || AI_DIFF_CFG.normal;
    var usedBases = {};
    if (state.baseIndex >= 0) usedBases[state.baseIndex] = true;
    var list = [];
    for (var i = 0; i < AI_ROSTER.length; i++) {
      var r = AI_ROSTER[i];
      var bIdx = -1;
      for (var bi = 0; bi < C.WORLD.baseCount; bi++) {
        if (!usedBases[bi]) { bIdx = bi; usedBases[bi] = true; break; }
      }
      if (bIdx < 0) continue;
      var slot = C.getBaseTransform(bIdx);
      list.push({
        id: r.id,
        name: r.name,
        avatarColor: r.color,
        gender: r.gender || 'boy',
        personality: r.personality,
        baseIndex: bIdx,
        homeX: slot.x,
        homeZ: slot.z,
        x: slot.x,
        y: 0,
        z: slot.z + 2,
        rotY: Math.PI,
        anim: 'idle',
        cash: 250 + i * 180,
        incomePerSec: Math.round((25 + i * 15) * diff.cashRate),
        speed: Math.round((16 + i * 3) * diff.speedMult),
        carrying: null,
        stunnedUntil: 0,
        aiState: 'idle',
        targetX: slot.x,
        targetZ: slot.z - 80,
        targetNestId: null,
        timer: 0.8 + i * 0.6,
        eggsCount: 0,
        creatures: [],
        placedEggs: [],
        treadmillLevel: Math.min(3, i),
        gateLocked: false,
        baseScale: 1.2,
      });
    }
    state.aiPlayers = list;
    showToast('🤖 Solo Mode: 4 Smart AI Competitors (' + diff.label + ')', 'success');
  }

  function updateSoloAiCompetitors(dt, nowMs) {
    if (!state.soloMode || !state.aiPlayers || !state.aiPlayers.length || !state.snapshot) return;
    var diff = AI_DIFF_CFG[state.aiDifficulty || 'normal'] || AI_DIFF_CFG.normal;
    var isNight = (Date.now() % 335000) >= 300000;

    for (var i = 0; i < state.aiPlayers.length; i++) {
      var ai = state.aiPlayers[i];
      ai.cash += ai.incomePerSec * dt;
      ai.timer -= dt;

      if (nowMs < (ai.stunnedUntil || 0)) {
        ai.anim = 'stunned';
        continue;
      }

      if (isNight && ai.aiState !== 'return') {
        ai.aiState = 'return';
        ai.targetX = ai.homeX;
        ai.targetZ = ai.homeZ;
      }

      if (ai.aiState === 'idle' && ai.timer <= 0) {
        if (!isNight && Math.random() < diff.stealChance) {
          // Pick a reachable wild nest (never teleport)
          var nests = (state.snapshot && state.snapshot.wildNests) || [];
          var pick = null;
          if (nests.length) {
            var maxIdx = ai.personality === 'Explorer' ? nests.length : Math.min(nests.length, 6);
            var nIdx = Math.floor(Math.random() * Math.max(1, maxIdx));
            pick = nests[nIdx];
          }
          if (pick) {
            ai.aiState = 'to_nest';
            ai.targetNestId = pick.id;
            ai.targetX = pick.x + (Math.random() - 0.5) * 4;
            ai.targetZ = pick.z + 2;
          } else {
            ai.aiState = 'train';
            ai.timer = 2.5 + Math.random() * 2;
          }
        } else {
          ai.aiState = 'train';
          ai.timer = 2.5 + Math.random() * 2.5;
        }
      } else if (ai.aiState === 'train') {
        ai.x += (ai.homeX - ai.x) * Math.min(1, dt * 3);
        ai.z += (ai.homeZ + 3 - ai.z) * Math.min(1, dt * 3);
        ai.anim = 'run';
        ai.speed = Math.min(C.SPEED_CAP || 168, ai.speed + dt * 0.25 * diff.speedMult);
        if (ai.timer <= 0) {
          ai.aiState = 'idle';
          ai.timer = diff.reactDelay;
        }
      } else if (ai.aiState === 'to_nest' || ai.aiState === 'return') {
        var dx = ai.targetX - ai.x;
        var dz = ai.targetZ - ai.z;
        var dist = Math.hypot(dx, dz);
        var moveSpd = (ai.carrying ? ai.speed * 0.78 : ai.speed) * 0.85;
        if (dist > 2.2) {
          var step = Math.min(dist, moveSpd * dt);
          ai.x += (dx / dist) * step;
          ai.z += (dz / dist) * step;
          ai.rotY = Math.atan2(dx, dz);
          ai.anim = ai.carrying ? 'carry' : 'run';
        } else {
          if (ai.aiState === 'to_nest') {
            var eggPick = C.EGGS[Math.min(C.EGGS.length - 1, Math.floor(Math.random() * 12))];
            ai.carrying = { eggId: eggPick.id, eggName: eggPick.name };
            ai.aiState = 'return';
            ai.targetX = ai.homeX;
            ai.targetZ = ai.homeZ;
          } else {
            // Deposited egg at own base -> increase income & cash
            if (ai.carrying) {
              ai.eggsCount += 1;
              ai.incomePerSec = Math.round(ai.incomePerSec + 18 * diff.cashRate);
              ai.cash += 120 * diff.cashRate;
              ai.carrying = null;
            }
            ai.aiState = 'idle';
            ai.timer = diff.reactDelay + Math.random() * 1.8;
          }
        }
      }

      // Keep AI lightweight in state.aiPlayers (do NOT mutate server snapshot.players every frame!)
    }
  }


  // Automatic Silent Save (runs every 5s + on page close/hide — zero buttons required!)
  var STORAGE_AUTOSAVE = 'hs_autosave_profile_v1';
  function saveProfileLocal() {
    if (!state.profile) return;
    try {
      var snap = {
        savedAt: Date.now(),
        token: state.token || '',
        displayName: state.profile.displayName || '',
        cash: state.profile.cash || 0,
        totalEarned: state.profile.totalEarned || 0,
        playerLevel: state.profile.playerLevel || 1,
        xp: state.profile.xp || 0,
        speedLevel: state.profile.speedLevel || 1,
        speedXp: state.profile.speedXp || 0,
        liveSpeedValue: state.liveSpeedValue || 0,
        upgrades: state.profile.upgrades || {},
        ownedTrails: state.profile.ownedTrails || [],
        equippedTrail: state.profile.equippedTrail || null,
        discovered: state.profile.discovered || [],
        creatures: state.profile.creatures || [],
        placedEggs: state.profile.placedEggs || [],
        inventoryEggs: state.profile.inventoryEggs || [],
      };
      localStorage.setItem(STORAGE_AUTOSAVE, JSON.stringify(snap));
    } catch (_e) {}
  }
  function loadProfileLocal() {
    try {
      var raw = localStorage.getItem(STORAGE_AUTOSAVE);
      if (!raw) return null;
      return JSON.parse(raw);
    } catch (_e) { return null; }
  }
  // Automatically save every 5 seconds & immediately when leaving/hiding the tab
  setInterval(saveProfileLocal, 5000);
  window.addEventListener('beforeunload', saveProfileLocal);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') saveProfileLocal();
  });

  // Main Animation Loop
  function animate(now) {
    requestAnimationFrame(animate);
    if (!renderer) return;
    var dt = Math.min(0.05, (now - state.lastFrame) / 1000);
    state.lastFrame = now;
    var tSec = now * 0.001;

    // Spin central crystal
    if (envRefs && envRefs.centerCrystal) {
      envRefs.centerCrystal.rotation.y = tSec * 0.9;
      envRefs.centerCrystal.position.y = 4.6 + Math.sin(tSec * 2) * 0.25;
    }
    if (envRefs && envRefs.omegaGem) {
      envRefs.omegaGem.rotation.y = -tSec * 0.7;
      envRefs.omegaGem.position.y = 9.5 + Math.sin(tSec * 1.6) * 0.8;
    }
    // Live 10-minute Secret Egg Beacon animation & HUD countdown
    if (state.secretEggGroup) {
      var sEv = state.secretEvent && state.secretEvent.active;
      state.secretEggGroup.visible = !!sEv;
      if (sEv) {
        state.secretEggGroup.position.set(sEv.x, 0, sEv.z);
        if (state.secretEggMesh) {
          state.secretEggMesh.rotation.y = tSec * 1.4;
          state.secretEggMesh.position.y = 1.9 + Math.sin(tSec * 2.8) * 0.55;
        }
        if (state.secretEggHalo) state.secretEggHalo.rotation.z = tSec * 1.8;
        if (state.secretEggCrown) state.secretEggCrown.rotation.z = -tSec * 2.2;
        if (state.secretEggBeam) state.secretEggBeam.material.opacity = 0.2 + Math.sin(tSec * 3.5) * 0.08;
      }
    }
    // Authentic Roblox Steal-an-Egg top-center Day/Night countdown (SINGLE synchronized clock)
    var topTimerEl = $('top-cycle-timer');
    if (topTimerEl) {
      var _cyc = Date.now() % 335000;
      var isN = _cyc >= 300000;
      var dnRem = Math.ceil((isN ? (335000 - _cyc) : (300000 - _cyc)) / 1000);
      if (dnRem !== state.lastDnSec || isN !== state.lastDnNight) {
        state.lastDnSec = dnRem;
        state.lastDnNight = isN;
        var dmm = String(Math.floor(dnRem / 60)).padStart(2, '0');
        var dss = String(dnRem % 60).padStart(2, '0');
        topTimerEl.classList.toggle('night', isN);
        topTimerEl.classList.toggle('warn', !isN && dnRem <= 15);
        var dispT = dnRem >= 60 ? (Math.floor(dnRem / 60) + ':' + String(dnRem % 60).padStart(2, '0')) : (dnRem + 's');
        topTimerEl.textContent = isN ? ('☀️ in ' + dispT) : ('🌙 in ' + dispT);
      }
    }
    var secPill = $('hud-secret-pill');
    if (secPill) {
      var sa = state.secretEvent && state.secretEvent.active;
      if (sa) {
        secPill.textContent = (sa.badge || '🌟 SECRET') + ': ' + sa.zoneName.toUpperCase() + '!';
        secPill.style.background = 'linear-gradient(90deg, rgba(190,24,93,0.92), rgba(217,119,6,0.92))';
        secPill.style.color = '#fef08a';
      } else {
        // Use real fixed clock if server nextSpawnAt isn't initialized yet so it NEVER freezes on 10:00!
        var remS = 0;
        if (state.secretEvent && state.secretEvent.nextSpawnAt && state.secretEvent.nextSpawnAt > Date.now()) {
          remS = Math.ceil((state.secretEvent.nextSpawnAt - Date.now()) / 1000);
        } else {
          remS = Math.ceil((600000 - (Date.now() % 600000)) / 1000);
        }
        var mm = String(Math.floor(remS / 60)).padStart(2, '0');
        var ss = String(remS % 60).padStart(2, '0');
        secPill.textContent = '🌟 SECRET: ' + mm + ':' + ss;
        secPill.style.background = '';
        secPill.style.color = '#fbcfe8';
      }
    }
    // Live Biome Name pill & zone-entry notification
    if (state.inRoom && C.getZoneAtZ) {
      var curZObj = C.getZoneAtZ(state.localPos.z);
      if (curZObj && curZObj.id !== state.lastZoneId) {
        if (state.lastZoneId) {
          showToast('📍 ' + curZObj.name + (curZObj.id === 'safe' ? ' (PvP OFF)' : ' (PvP ON)'), 'info');
        }
        state.lastZoneId = curZObj.id;
        var zPill = $('hud-zone-pill');
        if (zPill) {
          zPill.textContent = (curZObj.id === 'safe' ? '🛡 ' : '📍 ') + curZObj.name;
          zPill.style.borderColor = curZObj.color || '#4ade80';
        }
      }
    }

    // Local Player Physics (Smooth Acceleration, Deceleration, Knockback Launch & 10-State Skeletal Anim!)
    if (state.inRoom) {
      var nowMs = Date.now();
      var canControl = nowMs >= state.stunnedUntil && !state.activeModal;
      var ix = 0, iz = 0;
      if (canControl) {
        ix = state.joyVec.x; iz = state.joyVec.y;
        if (state.keys.KeyW || state.keys.ArrowUp) iz -= 1;
        if (state.keys.KeyS || state.keys.ArrowDown) iz += 1;
        if (state.keys.KeyA || state.keys.ArrowLeft) ix -= 1;
        if (state.keys.KeyD || state.keys.ArrowRight) ix += 1;
      }

      var inputLen = Math.hypot(ix, iz);
      var mySpdLv = (state.profile && state.profile.speedLevel) || 1;
      var maxSpd = state.slowMode ? 18.0 : (getPhysicalSpeedFromLive() * (state.carrying ? C.WORLD.carrySpeedMult : 1.0));
      var targetVX = 0, targetVZ = 0;
      if (inputLen > 0.08) {
        var mag = Math.min(1, inputLen);
        ix /= inputLen; iz /= inputLen;
        var sinY = Math.sin(state.camYaw), cosY = Math.cos(state.camYaw);
        var wx = ix * cosY + iz * sinY;
        var wz = -ix * sinY + iz * cosY;
        targetVX = wx * maxSpd * mag;
        targetVZ = wz * maxSpd * mag;
      }

      // Smooth acceleration / deceleration (natural damping during knockback)
      var accel = nowMs < state.hitUntil ? (state.isMonsterLaunch ? 0.12 : 1.8) : (nowMs < (state.knockdownUntil || 0) ? 4.8 : (inputLen > 0.08 ? 14.0 : 12.0));
      state.velX += (targetVX - state.velX) * Math.min(1, dt * accel);
      state.velZ += (targetVZ - state.velZ) * Math.min(1, dt * accel);

      state.localPos.x += state.velX * dt;
      state.localPos.z += state.velZ * dt;

      var hSpeed = Math.hypot(state.velX, state.velZ);
      state.localSpeed = hSpeed;
      if (hSpeed > 0.6 && canControl) {
        var desiredRot = Math.atan2(state.velX, state.velZ);
        var diff = desiredRot - state.localPos.rotY;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        state.localPos.rotY += diff * Math.min(1, dt * 14);
      }

      // World bounds clamp
      var wb = C.WORLD.bounds || { minX: -68, maxX: 68, minZ: -2030, maxZ: 370 };
      // Solid client-side barrier: NEVER let player walk into another player's locked or shielded base!
      if (state.snapshot && state.snapshot.players) {
        for (var bi = 0; bi < state.snapshot.players.length; bi++) {
          var bOwner = state.snapshot.players[bi];
          if (!bOwner || bOwner.id === state.playerId || !bOwner.base) continue;
          var bBlocked = !!(bOwner.base.gateLocked || (bOwner.base.shieldUntil && bOwner.base.shieldUntil > (state.snapshot.serverTime || Date.now())));
          if (!bBlocked) continue;
          var bT = C.getBaseTransform ? C.getBaseTransform(bOwner.baseIndex) : null;
          if (!bT) continue;
          var bSc = (baseStructures[bOwner.baseIndex] && baseStructures[bOwner.baseIndex].scale) ? baseStructures[bOwner.baseIndex].scale.x : 1.20;
          var dxB = state.localPos.x - bT.x;
          var dzB = state.localPos.z - bT.z;
          var cosB = Math.cos(bT.rotY), sinB = Math.sin(bT.rotY);
          var lxB = dxB * cosB - dzB * sinB;
          var lzB = dxB * sinB + dzB * cosB;
          var hwB = ((C.WORLD.baseWidth || 20) / 2) * bSc + 1.1;
          var hdB = ((C.WORLD.baseDepth || 20) / 2) * bSc + 1.1;
          if (Math.abs(lxB) < hwB && Math.abs(lzB) < hdB) {
            var pushLz = hdB + 1.4;
            var outW = C.localToWorld(bOwner.baseIndex, lxB, pushLz);
            state.localPos.x = outW.x;
            state.localPos.z = outW.z;
          }
        }
      }
      var _bVelObj = { vx: state.velX };
      resolveBridgeRailings(state.localPos, _bVelObj);
      state.velX = _bVelObj.vx;
      state.localPos.x = Math.max(wb.minX + 1.5, Math.min(wb.maxX - 1.5, state.localPos.x));
      state.localPos.z = Math.max(wb.minZ + 1.5, Math.min(wb.maxZ - 1.5, state.localPos.z));

      // === TREADMILL / TURBO PAD RUN-IN-PLACE TRAINING ===
      var onPad = null;
      var padMult = 0;
      var padLabel = '';
      var onEventPad = false;
      var tmOffC = C.WORLD.baseTreadmillOffset || { x: 8.2, z: 14.8 };
      var bIdxC = state.baseIndex >= 0 ? state.baseIndex : 0;
      var bsScC = (baseStructures[bIdxC] && baseStructures[bIdxC].scale) ? baseStructures[bIdxC].scale.x : 1.20;
      var myTmW = C.localToWorld(bIdxC, tmOffC.x * bsScC, tmOffC.z * bsScC);
      if (Math.hypot(state.localPos.x - myTmW.x, state.localPos.z - myTmW.z) <= 3.9) {
        onPad = myTmW;
        var myTmLv = (state.profile && state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
        padMult = C.getBaseTreadmillMult ? C.getBaseTreadmillMult(myTmLv) : (2 + myTmLv * 1.25);
        padLabel = 'BASE TREADMILL Lv.' + (myTmLv + 1);
      } else {
        var _evTmActive = (Date.now() % 1200000) < 300000; // 5 min ON, 15 min OFF
        if (envRefs && envRefs.eventTmGroups) {
          envRefs.eventTmGroups.forEach(function (g) { g.visible = _evTmActive; });
        }
        if (_evTmActive) {
          for (var pi = 0; pi < C.SPEED_TRACK.treadmillPos.length; pi++) {
            var pd = C.SPEED_TRACK.treadmillPos[pi];
            if (Math.hypot(state.localPos.x - pd.x, state.localPos.z - pd.z) <= 5.2) {
              onPad = pd;
              padMult = pd.mult;
              padLabel = pd.label;
              onEventPad = !!pd.isTimedEvent;
              break;
            }
          }
        }
      }
      var tmPoseNow = getBaseTreadmillPose();
      var nearBaseTm = Math.hypot(state.localPos.x - tmPoseNow.x, state.localPos.z - tmPoseNow.z) <= 6.8;
      var trainBarEl = document.querySelector('.bottom-train-bar');
      if (trainBarEl) {
        var showTrainBar = !state.carrying && (nearBaseTm || state.isTraining);
        trainBarEl.style.display = showTrainBar ? 'flex' : 'none';
      }
      var trainTopBtn = $('btn-train');
      if (trainTopBtn) {
        trainTopBtn.style.opacity = (!state.carrying && (nearBaseTm || state.isTraining)) ? '1' : '0.42';
      }
      var trainBanner = $('train-banner');
      var hasMoveInput = Math.abs(ix) > 0.1 || Math.abs(iz) > 0.1 || !!(state.keys && state.keys['Space']);
      if (onPad && !state.carrying) {
        if (!hasMoveInput || state.isTraining) {
          if (!hasMoveInput) {
            state.isTraining = true;
            // Hold player centered on the treadmill facing FORWARD into the console screen!
            state.localPos.x += (onPad.x - state.localPos.x) * Math.min(1, dt * 10);
            state.localPos.z += (onPad.z - state.localPos.z) * Math.min(1, dt * 10);
            state.localPos.y = 0.46;
            state.localPos.rotY = nearBaseTm ? tmPoseNow.rotY : Math.PI;
            hSpeed = Math.max(26, maxSpd);
            state.localSpeed = hSpeed;
            state.localAnim = 'sprint';
          } else if (state.keys && state.keys['Space']) {
            state.isTraining = false;
          }
        }
        if (state.isTraining) {
          var tmLvNow = (state.profile && state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
          var baseRateNow = getTmRatePerSec(tmLvNow);
          var baseMultNow = C.getBaseTreadmillMult ? C.getBaseTreadmillMult(tmLvNow) : (2.0 + tmLvNow * 1.25);
          var eqTrNow = (state.profile && state.profile.equippedTrail) || null;
          var trMultNow = C.getTrailMult ? C.getTrailMult(eqTrNow) : 1.0;
          var sLvNow = (state.profile && state.profile.speedLevel) || 1;
          var sXpNow = (state.profile && state.profile.speedXp) || 0;
          var reqXpNow = C.getSpeedXpForNextLevel ? C.getSpeedXpForNextLevel(sLvNow) : 100;
          var effBaseNow = onEventPad ? baseMultNow : Math.max(baseMultNow, padMult);
          var totMultNow = effBaseNow * trMultNow * (onEventPad ? padMult : 1.0);
          var _multBoostCap = Math.min(0.45, 0.05 * Math.max(1, trMultNow) * (onEventPad ? Math.min(3, padMult / 5) : 1));
          var tickXpNow = Math.min(2.5 * totMultNow, reqXpNow * _multBoostCap);
          var xpPerSecNow = tickXpNow / 0.32;
          var curDispNow = C.getDisplaySpeedNumber ? C.getDisplaySpeedNumber(sLvNow, 0) : 15;
          var nxtDispNow = C.getDisplaySpeedNumber ? C.getDisplaySpeedNumber(sLvNow + 1, 0) : (curDispNow + 55);
          var realGainPerSec = Math.max(1, Math.round((nxtDispNow - curDispNow) * Math.min(1, xpPerSecNow / Math.max(1, reqXpNow))));
          var liveBig = C.formatCompact(Math.floor(getCurrentLiveSpeed()));
          if ($('hud-speed-val')) $('hud-speed-val').textContent = liveBig + ' (' + Math.round(getPhysicalSpeedFromLive()) + ' u/s)';
          if (trainBanner) {
            var _tagParts = [];
            if (trMultNow > 1) _tagParts.push('Trail ×' + trMultNow);
            if (onEventPad && padMult > 1) _tagParts.push('Event ×' + padMult);
            var _tagStr = _tagParts.length ? (' • ' + _tagParts.join(' • ')) : '';
            trainBanner.style.display = 'block';
            trainBanner.textContent = '🏃 ⚡ ' + liveBig + ' (+' + C.formatCompact(realGainPerSec) + '/s' + _tagStr + ')';
          }
          if (!state._lastTrainTick || nowMs - state._lastTrainTick >= 320) {
            send({ type: 'move', x: state.localPos.x, y: state.localPos.y, z: state.localPos.z, rotY: state.localPos.rotY, anim: 'sprint' });
            state._lastTrainTick = nowMs;
            send({ type: 'train_tick' });
            spawnBurst(state.localPos.x, 0.35, state.localPos.z, '#22d3ee', 2);
          }
        }
      } else {
        state.isTraining = false;
        if (trainBanner) trainBanner.style.display = 'none';
        var bTr = $('btn-train'); if (bTr) { bTr.textContent = '🏃 Train'; bTr.classList.remove('active'); }
        var bBig = $('btn-train-big'); if (bBig) { bBig.textContent = '🏃 TRAIN'; bBig.style.background = 'linear-gradient(135deg,#0ea5e9,#10b981)'; }
      }

      // Smooth Day/Night sky cycle & countdown pill (5 min Day -> 35s Night)
      var cycPos = Date.now() % 335000;
      var nightNow = cycPos >= 300000;
      var remSec = Math.ceil((nightNow ? (335000 - cycPos) : (300000 - cycPos)) / 1000);
      var remMin = Math.floor(remSec / 60);
      var remRem = remSec % 60;
      var remTxt = remMin > 0 ? (remMin + ':' + (remRem < 10 ? '0' : '') + remRem) : (remSec + 's');
      var timePill = $('hud-time-pill');
      if (timePill) {
        timePill.textContent = (nightNow ? '🌙 NIGHT ' : '☀️ DAY ') + remTxt;
      }
      if (state._lastNightState !== nightNow) {
        var wasInit = state._lastNightState !== undefined;
        state._lastNightState = nightNow;
        state.isNight = nightNow;
        if (wasInit) {
          var sp = $('cycle-splash');
          var spT = $('cycle-splash-title');
          var spS = $('cycle-splash-sub');
          if (sp && spT && spS) {
            sp.classList.toggle('day', !nightNow);
            spT.textContent = nightNow ? '🌙 NIGHT' : '☀️ DAY';
            spS.textContent = nightNow ? 'Eggs are resetting...' : 'All eggs have reset!';
            sp.classList.add('show');
            clearTimeout(state._splashTimer);
            state._splashTimer = setTimeout(function () { sp.classList.remove('show'); }, 3200);
          }
        }
        var _curSeason = C.getCurrentSeason ? C.getCurrentSeason(Date.now()) : null;
        if (_curSeason && state.lastSeasonId !== _curSeason.id) {
          state.lastSeasonId = _curSeason.id;
          showToast(_curSeason.icon + ' ' + _curSeason.name + ' (' + _curSeason.bonusLabel + ')!', 'success');
        }
        var _daySky = (_curSeason && _curSeason.sky) || '#87ceeb';
        var _dayFog = (_curSeason && _curSeason.fog) || '#93c5fd';
        if (scene && scene.background) scene.background.set(nightNow ? '#0b1120' : _daySky);
        if (scene && scene.fog) scene.fog.color.set(nightNow ? '#0b1120' : _dayFog);
        if (nightNow && state.localPos.z < C.WORLD.safeLineZ) {
          state.localPos.z = C.WORLD.safeLineZ + 6;
          state.velZ = 0;
        }
      }
      // During Night, keep player strictly behind the Safe Zone line while eggs refill!
      if (nightNow && state.localPos.z < C.WORLD.safeLineZ + 1) {
        state.localPos.z = C.WORLD.safeLineZ + 1;
        if (state.velZ < 0) state.velZ = 0;
        if (!state._lastNightBlockToast || nowMs - state._lastNightBlockToast > 2200) {
          state._lastNightBlockToast = nowMs;
          showToast('🌙 الليل! انتظر في منطقة الأمان حتى يطلع النهار!', 'warn');
        }
      }

      // Authentic Roblox-style 3D Ribbon Trail (FaceCamera + Attachment0/1 + Additive Glow + WidthScale/Alpha taper)
      var _eqTrailId = (state.profile && state.profile.equippedTrail) || null;
      var _shopTrail = (_eqTrailId && C.getTrailById) ? C.getTrailById(_eqTrailId) : null;
      var myTrail = _shopTrail || C.getSpeedTrailForLevel(mySpdLv);
      var _tMult = (_shopTrail && _shopTrail.mult) ? _shopTrail.mult : 1;
      var _tId = (_shopTrail && _shopTrail.id) ? _shopTrail.id : '';
      var _tColor = (myTrail && myTrail.color) ? myTrail.color : '#38bdf8';
      var _tMaxPts = _tMult >= 7 ? 40 : (_tMult >= 3 ? 34 : 28);
      var _tLife = _tMult >= 7 ? 1.65 : (_tMult >= 3 ? 1.35 : 1.15);
      var _tHalfW = _tMult >= 10 ? 1.05 : (_tMult >= 4 ? 0.88 : 0.72);

      if (!window._robloxTrail && typeof THREE !== 'undefined' && scene) {
        var _rtGeo = new THREE.BufferGeometry();
        var _rtMaxV = 42 * 2;
        var _rtPos = new Float32Array(_rtMaxV * 3);
        var _rtCol = new Float32Array(_rtMaxV * 3);
        var _rtIdx = [];
        for (var _ri = 0; _ri < 41; _ri++) {
          var _b = _ri * 2;
          _rtIdx.push(_b, _b + 1, _b + 2, _b + 1, _b + 3, _b + 2);
        }
        _rtGeo.setAttribute('position', new THREE.BufferAttribute(_rtPos, 3));
        _rtGeo.setAttribute('color', new THREE.BufferAttribute(_rtCol, 3));
        _rtGeo.setIndex(_rtIdx);
        var _rtMat = new THREE.MeshBasicMaterial({
          vertexColors: true,
          transparent: true,
          opacity: 0.92,
          blending: THREE.NormalBlending,
          side: THREE.DoubleSide,
          depthWrite: false,
        });
        var _rtMesh = new THREE.Mesh(_rtGeo, _rtMat);
        _rtMesh.frustumCulled = false;
        _rtMesh.renderOrder = 10;
        scene.add(_rtMesh);
        window._robloxTrail = {
          geo: _rtGeo, pos: _rtPos, col: _rtCol, mesh: _rtMesh,
          pts: [], tmpC: new THREE.Color(), tmpC2: new THREE.Color(),
        };
      }

      if (window._robloxTrail) {
        var _rt = window._robloxTrail;
        var _tSec = nowMs * 0.001;
        // Record new Attachment point behind the player while moving or running on treadmill
        if (hSpeed > 0.6 || state.isTraining) {
          var _backX = state.localPos.x - Math.sin(state.localPos.rotY || 0) * 0.35;
          var _backZ = state.localPos.z - Math.cos(state.localPos.rotY || 0) * 0.35;
          var _backY = (state.localPos.y || 0) + 1.45;
          var _head = _rt.pts[0];
          if (!_head || Math.hypot(_backX - _head.x, _backZ - _head.z) >= 0.14 || state.isTraining) {
            _rt.pts.unshift({ x: _backX, y: _backY, z: _backZ, t: _tSec });
            if (_rt.pts.length > _tMaxPts) _rt.pts.length = _tMaxPts;
          }
          // Subtle sparkles for Epic+ trails (mult >= 3)
          if (_tMult >= 3 && Math.random() < 0.32) {
            spawnBurst(_backX + (Math.random() - 0.5) * 0.9, _backY + (Math.random() - 0.5) * 0.7, _backZ + (Math.random() - 0.5) * 0.9, _tColor, 1);
          }
        }
        // Expire old segments based on Lifetime
        while (_rt.pts.length > 0 && (_tSec - _rt.pts[_rt.pts.length - 1].t) > _tLife) {
          _rt.pts.pop();
        }
        // If standing on treadmill, stream points backward smoothly so the ribbon still flows!
        if (state.isTraining && _rt.pts.length >= 2) {
          var _fBx = Math.sin(state.localPos.rotY || 0);
          var _fBz = Math.cos(state.localPos.rotY || 0);
          for (var _si = 1; _si < _rt.pts.length; _si++) {
            _rt.pts[_si].x -= _fBx * dt * 10.5;
            _rt.pts[_si].z -= _fBz * dt * 10.5;
          }
        }
        var _nPts = _rt.pts.length;
        if (_nPts >= 2 && camera) {
          _rt.mesh.visible = true;
          var _camX = camera.position.x, _camY = camera.position.y, _camZ = camera.position.z;
          // ColorSequence gradient endpoints per Trail
          var _isRainbow = _tId === 'divine' || _tId === 'rainbow';
          var _isGalaxy = _tId === 'galaxy';
          var _isSecret = _tId === 'secret';
          var _isEternal = _tId === 'eternal';
          var _isMoon = _tId === 'moonbloom';
          var _isAlien = _tId === 'alien';
          _rt.tmpC.set(_tColor);
          if (_isGalaxy) _rt.tmpC2.set('#f472b6');
          else if (_isSecret) _rt.tmpC2.set('#fde047');
          else if (_isEternal) _rt.tmpC2.set('#ef4444');
          else if (_isMoon) _rt.tmpC2.set('#38bdf8');
          else if (_isAlien) _rt.tmpC2.set('#a3e635');
          else _rt.tmpC2.copy(_rt.tmpC).multiplyScalar(0.65);

          for (var _pi = 0; _pi < _nPts; _pi++) {
            var _pt = _rt.pts[_pi];
            var _age = Math.max(0, Math.min(1, (_tSec - _pt.t) / _tLife));
            var _u = _nPts > 1 ? (_pi / (_nPts - 1)) : 0;
            var _fade = Math.pow(1 - Math.max(_age, _u), 1.35);
            var _w = _tHalfW * (1 - _u * 0.92);

            // Tangent direction along the ribbon
            var _pPrev = _rt.pts[Math.max(0, _pi - 1)];
            var _pNext = _rt.pts[Math.min(_nPts - 1, _pi + 1)];
            var _tx = _pNext.x - _pPrev.x, _ty = _pNext.y - _pPrev.y, _tz = _pNext.z - _pPrev.z;
            if (_tx * _tx + _ty * _ty + _tz * _tz < 0.0001) { _tx = 0; _ty = 0; _tz = 1; }
            // FaceCamera perpendicular vector = tangent × toCamera
            var _cx = _camX - _pt.x, _cy = _camY - _pt.y, _cz = _camZ - _pt.z;
            var _sx = _ty * _cz - _tz * _cy;
            var _sy = _tz * _cx - _tx * _cz;
            var _sz = _tx * _cy - _ty * _cx;
            var _slen = Math.hypot(_sx, _sy, _sz) || 1;
            _sx = (_sx / _slen) * _w;
            _sy = (_sy / _slen) * _w;
            _sz = (_sz / _slen) * _w;

            var _vi = _pi * 6;
            _rt.pos[_vi]     = _pt.x + _sx; _rt.pos[_vi + 1] = _pt.y + _sy; _rt.pos[_vi + 2] = _pt.z + _sz;
            _rt.pos[_vi + 3] = _pt.x - _sx; _rt.pos[_vi + 4] = _pt.y - _sy; _rt.pos[_vi + 5] = _pt.z - _sz;

            var _r, _g, _b;
            if (_isRainbow) {
              var _hue = ((_tSec * 0.8 + _u * 0.9) % 1);
              _rt.tmpC.setHSL(_hue, 1.0, 0.62);
              _r = _rt.tmpC.r * _fade; _g = _rt.tmpC.g * _fade; _b = _rt.tmpC.b * _fade;
            } else {
              var _mix = Math.min(1, _u * 1.1);
              var _bright = 0.35 + 0.65 * Math.pow(1 - _u, 0.7);
              _r = (_rt.tmpC.r * (1 - _mix) + _rt.tmpC2.r * _mix) * _bright;
              _g = (_rt.tmpC.g * (1 - _mix) + _rt.tmpC2.g * _mix) * _bright;
              _b = (_rt.tmpC.b * (1 - _mix) + _rt.tmpC2.b * _mix) * _bright;
            }
            _rt.col[_vi]     = _r; _rt.col[_vi + 1] = _g; _rt.col[_vi + 2] = _b;
            _rt.col[_vi + 3] = _r; _rt.col[_vi + 4] = _g; _rt.col[_vi + 5] = _b;
          }
          _rt.geo.setDrawRange(0, (_nPts - 1) * 6);
          _rt.geo.attributes.position.needsUpdate = true;
          _rt.geo.attributes.color.needsUpdate = true;
        } else {
          _rt.mesh.visible = false;
        }
      }

      // Gravity, jumping, falling & landing (with real 3D bridge deck elevation!)
      var _gY = state.isTraining ? 0.46 : getWorldGroundY(state.localPos.x, state.localPos.z);
      if (state.onGround && !state.isTraining) {
        if (state.localPos.y > _gY + 0.35) {
          state.onGround = false; // walked off elevated bridge edge -> fall with gravity!
        } else {
          state.localPos.y = _gY;
        }
      }
      if (!state.onGround) {
        state.velY -= 28 * dt;
        state.localPos.y += state.velY * dt;
        if (state.localPos.y <= _gY) {
          state.localPos.y = _gY;
          state.velY = 0;
          state.onGround = true;
          state.landTimer = 0.16;
        }
      } else if (state.landTimer > 0) {
        state.landTimer -= dt;
      }

      // Pick exact animation state (10 distinct states!)
      var anim = 'idle';
      if (nowMs < state.hitUntil) anim = 'hit';
      else if (nowMs < (state.knockdownUntil || 0)) anim = state.onGround ? 'knockdown' : 'hit';
      else if (nowMs < state.recoverUntil) anim = 'recover';
      else if (nowMs < (state.slapAnimUntil || 0)) anim = 'slap';
      else if (!state.onGround) anim = state.velY > 0.5 ? 'jump' : 'fall';
      else if (state.landTimer > 0) anim = 'land';
      else if (state.carrying) anim = 'carry';
      else if (hSpeed >= 18.0) anim = 'sprint';
      else if (hSpeed >= 7.5) anim = 'run';
      else if (hSpeed >= 0.7) anim = 'walk';
      state.localAnim = anim;

      if (now - state.lastMoveSent > 80) {
        state.lastMoveSent = now;
        send({ type: 'move', x: state.localPos.x, y: state.localPos.y, z: state.localPos.z, rotY: state.localPos.rotY, anim: anim });
      }
    }

    // Animate ALL player avatars using the REAL hierarchical skeletal rig!
    Object.keys(avatarMeshes).forEach(function (id) {
      var e = avatarMeshes[id];
      var grp = e.group;
      var moveSpd = 0;
      if (id === state.playerId) {
        grp.position.set(state.localPos.x, state.localPos.y, state.localPos.z);
        grp.rotation.y = state.localPos.rotY;
        moveSpd = state.isTraining ? Math.max(28, state.localSpeed || 28) : state.localSpeed;
        e.anim = state.isTraining ? 'sprint' : state.localAnim;
      } else {
        var dx = e.targetX - grp.position.x;
        var dz = e.targetZ - grp.position.z;
        moveSpd = Math.hypot(dx, dz) / Math.max(0.016, dt);
        grp.position.x += dx * Math.min(1, dt * 11);
        grp.position.y += (e.targetY - grp.position.y) * Math.min(1, dt * 11);
        grp.position.z += dz * Math.min(1, dt * 11);
        grp.rotation.y = e.targetRotY;
      }
      M.animatePlayerRig(grp, (id === state.playerId && state.isTraining) ? 'sprint' : e.anim, (id === state.playerId && state.isTraining) ? 30 : Math.min(36, moveSpd), dt, tSec);
    });

    // Animate 12 live Monster Guardians (guard wobble, chase stride, fierce attack lunge!)
    Object.keys(monsterMeshes).forEach(function (nid) {
      var mm = monsterMeshes[nid];
      var mg = mm.group;
      mg.position.x += (mm.tx - mg.position.x) * Math.min(1, dt * 9);
      mg.position.z += (mm.tz - mg.position.z) * Math.min(1, dt * 9);
      mg.rotation.y = mm.rotY;
      var body = mg.userData.body;
      var legL = body.getObjectByName('mLegL'), legR = body.getObjectByName('mLegR');
      var armL = body.getObjectByName('mArmL'), armR = body.getObjectByName('mArmR');
      var isSleeping = mm.st === 'sleep' || mm.st === 'guard';
      var isWaking = mm.st === 'wake';
      if (mm.zzzSprite) {
        mm.zzzSprite.visible = isSleeping;
        if (isSleeping) {
          mm.zzzSprite.position.y = 4.5 + Math.sin(tSec * 2.2 + mm.phase) * 0.45;
        }
      }
      if (mm.alertSprite) {
        mm.alertSprite.visible = !isSleeping && mm.st !== 'return';
        if (mm.alertSprite.visible) {
          mm.alertSprite.position.y = 5.15 + Math.abs(Math.sin(tSec * 9)) * 0.35;
        }
      }
      if (isSleeping) {
        var breath = 1 + Math.sin(tSec * 1.45 + mm.phase) * 0.055;
        // Truly lying flat on the ground fast asleep with calm breathing until you steal its egg!
        body.position.y = 0.55;
        body.position.z = 0;
        body.rotation.x = 0.12;
        body.rotation.z = 1.46;
        body.scale.set(1.0 * breath, 1.0 / Math.sqrt(breath), 1.0 * breath);
        if (legL && legR) { legL.rotation.x = 0.35; legR.rotation.x = -0.25; }
        if (armL && armR) { armL.rotation.x = 0.55; armR.rotation.x = -0.15; }
        if (mm.zzzSprite) {
          mm.zzzSprite.position.y = 3.2 + ((tSec * 0.75 + mm.phase) % 1.8);
          mm.zzzSprite.position.x = Math.sin(tSec * 1.8 + mm.phase) * 0.35;
        }
      } else if (isWaking) {
        body.position.y = 0.55 + Math.abs(Math.sin(tSec * 18)) * 0.35;
        body.position.z = 0.2;
        body.rotation.x = -0.18;
        body.rotation.z = 0;
        body.scale.set(1.08, 1.12, 1.08);
        if (legL && legR) { legL.rotation.x = 0; legR.rotation.x = 0; }
        if (armL && armR) { armL.rotation.x = -2.2; armR.rotation.x = -2.2; }
      } else {
        var isChase = mm.st === 'chase';
        var freq = isChase ? 18 : 10;
        var swing = isChase ? 1.05 : 0.62;
        var wave = Math.sin(tSec * freq + mm.phase);
        var bob = Math.abs(Math.cos(tSec * freq + mm.phase)) * (isChase ? 0.34 : 0.14);
        body.position.y = bob;
        body.rotation.x = isChase ? 0.22 : 0.06;
        body.rotation.z = Math.sin(tSec * freq + mm.phase) * (isChase ? 0.08 : 0.04);
        body.scale.set(1, 1, 1);
        if (legL && legR) {
          legL.rotation.x = wave * swing;
          legR.rotation.x = -wave * swing;
        }
        if (mm.st === 'attack') {
          body.position.z = 0.78;
          if (armL && armR) { armL.rotation.x = -1.85; armR.rotation.x = -1.85; }
        } else {
          body.position.z = 0;
          if (armL && armR) {
            armL.rotation.x = -wave * swing * 0.95;
            armR.rotation.x = wave * swing * 0.95;
          }
        }
      }
    });

    // Animate eggs & creatures in bases
    for (var b = 0; b < baseStructures.length; b++) {
      var bud = baseStructures[b].userData;
      Object.keys(bud.eggMeshes).forEach(function (uid) {
        var em = bud.eggMeshes[uid];
        var prog = em.userData.progress || 0;
        var shakeAmp = em.userData.ready ? 0.22 : prog > 0.6 ? 0.12 : prog > 0.2 ? 0.04 : 0.015;
        var shakeSpd = em.userData.ready ? 14 : 6;
        em.rotation.z = Math.sin(tSec * shakeSpd + uid.length) * shakeAmp;
        if (em.userData.fxGroup) {
          em.userData.fxGroup.rotation.y = tSec * 1.4;
        }
      });
      Object.keys(bud.creatureMeshes).forEach(function (uid) {
        var cm = bud.creatureMeshes[uid];
        var def = cm.userData.creatureDef;
        var ph = cm.userData.phase || 0;
        var body = cm.userData.body;
        // Roam playfully around inside the player's base pen!
        var wdx = (cm.userData.wx || 0) - cm.position.x;
        var wdz = (cm.userData.wz || -4) - cm.position.z;
        var wd = Math.hypot(wdx, wdz);
        cm.visible = true;
        if (wd > 0.45) {
          var wspd = 2.4;
          cm.position.x += (wdx / wd) * wspd * dt;
          cm.position.z += (wdz / wd) * wspd * dt;
          cm.position.x = Math.max(-8.2, Math.min(8.2, cm.position.x));
          cm.position.z = Math.max(-5.2, Math.min(7.5, cm.position.z));
          cm.rotation.y = Math.atan2(wdx, wdz);
        } else if (now > (cm.userData.waitUntil || 0)) {
          cm.userData.wx = (Math.random() - 0.5) * 14.5;
          cm.userData.wz = -5.2 + Math.random() * 11.5;
          cm.userData.waitUntil = now + 900 + Math.random() * 2000;
        }
        if (def.anim === 'hop') {
          cm.position.y = Math.abs(Math.sin(tSec * 3.8 + ph)) * 0.42;
          cm.rotation.z = 0;
        } else if (def.anim === 'float') {
          cm.position.y = 0.28 + Math.sin(tSec * 2.4 + ph) * 0.18;
        } else if (def.anim === 'flap') {
          cm.position.y = 0.55 + Math.sin(tSec * 3.1 + ph) * 0.28;
          var wl = body.getObjectByName('wingL');
          var wr = body.getObjectByName('wingR');
          if (wl && wr) {
            var fl = Math.sin(tSec * 9 + ph) * 0.55;
            wl.rotation.z = fl;
            wr.rotation.z = -fl;
          }
        } else if (def.anim === 'slither') {
          cm.position.y = 0.0;
          cm.rotation.y += Math.sin(tSec * 3.0 + ph) * 0.04;
          cm.rotation.z = Math.sin(tSec * 4.5 + ph) * 0.06;
        } else if (def.anim === 'glide') {
          cm.position.y = 0.52 + Math.sin(tSec * 2.1 + ph) * 0.24;
          var gwl = body.getObjectByName('wingL'), gwr = body.getObjectByName('wingR');
          if (gwl && gwr) { var gfl = Math.sin(tSec * 5 + ph) * 0.35; gwl.rotation.z = gfl; gwr.rotation.z = -gfl; }
        } else if (def.anim === 'prowl') {
          cm.position.y = Math.abs(Math.sin(tSec * 3.4 + ph)) * 0.08;
          cm.rotation.z = Math.sin(tSec * 3.4 + ph) * 0.05;
        } else if (def.anim === 'stomp') {
          cm.position.y = Math.max(0, Math.sin(tSec * 2.2 + ph)) * 0.12;
          cm.rotation.z = Math.sin(tSec * 2.2 + ph) * 0.03;
        } else if (def.anim === 'waddle') {
          cm.position.y = Math.abs(Math.sin(tSec * 4.4 + ph)) * 0.07;
          cm.rotation.z = Math.sin(tSec * 4.4 + ph) * 0.14;
        } else {
          cm.position.y = 0.0;
          cm.rotation.z = Math.sin(tSec * 3.5 + ph) * 0.07;
        }
        var halo = body.getObjectByName('halo');
        if (halo) halo.rotation.z = tSec * 1.8;
        var ar = body.getObjectByName('auraRing');
        if (ar) ar.rotation.y = tSec * 1.5;
      });
    }

    // Burst particles
    for (var i = burstParticles.length - 1; i >= 0; i--) {
      var pt = burstParticles[i];
      pt.vy -= 18 * dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.life -= dt * 1.1;
      pt.mesh.scale.setScalar(Math.max(0.01, pt.life));
      if (pt.life <= 0) {
        scene.remove(pt.mesh);
        burstParticles.splice(i, 1);
      }
    }

    // Third-person chase camera
    var targetX = state.localPos.x;
    var targetY = state.localPos.y + 2.4;
    var targetZ = state.localPos.z;
    if (window._hsSun) {
      window._hsSun.position.set(state.localPos.x + 45, 72, state.localPos.z + 38);
      window._hsSun.target.position.set(state.localPos.x, 0, state.localPos.z);
    }
    var camX = targetX + Math.sin(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
    var camY = targetY + Math.sin(state.camPitch) * state.camDist;
    var camZ = targetZ + Math.cos(state.camYaw) * Math.cos(state.camPitch) * state.camDist;
    var shakeAmt = (state.camShakeUntil && Date.now() < state.camShakeUntil) ? 0.36 * ((state.camShakeUntil - Date.now()) / 360) : 0;
    camera.position.set(
      camX + (shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0),
      camY + (shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0),
      camZ + (shakeAmt ? (Math.random() - 0.5) * shakeAmt : 0)
    );
    var targetFov = 60 + Math.min(18, Math.max(0, (hSpeed - 12) * 0.55));
    if (Math.abs(camera.fov - targetFov) > 0.08) {
      camera.fov += (targetFov - camera.fov) * Math.min(1, dt * 6);
      camera.updateProjectionMatrix();
    }
    camera.lookAt(targetX, targetY, targetZ);

    // Update context prompt pill
    var ctx = computeContextAction();
    var touchStealEl = $('touch-steal');
    if (touchStealEl) {
      if (ctx && ctx.action === 'hatch') {
        touchStealEl.innerHTML = '🐣<span>HATCH</span>';
      } else if (ctx && ctx.action === 'grab_wild') {
        touchStealEl.innerHTML = '🥚<span>GRAB</span>';
      } else {
        touchStealEl.innerHTML = '🥚<span>STEAL</span>';
      }
    }
    var promptEl = $('context-prompt');
    if (ctx) {
      var cpt = $('context-prompt-text'); if (cpt) cpt.textContent = ctx.label.replace(/\s*\[E\]\s*/g, '').replace(/^[^A-Za-z0-9]+/, '').trim(); else promptEl.textContent = ctx.label;
      if (ctx.worldPos && camera && typeof THREE !== 'undefined') {
        var wp = new THREE.Vector3(ctx.worldPos.x, ctx.worldPos.y, ctx.worldPos.z);
        wp.project(camera);
        if (wp.z >= -1 && wp.z <= 1) {
          var sx = Math.max(95, Math.min(window.innerWidth - 95, (wp.x * 0.5 + 0.5) * window.innerWidth));
          var sy = Math.max(90, Math.min(window.innerHeight - 105, (-wp.y * 0.5 + 0.5) * window.innerHeight));
          promptEl.style.left = Math.round(sx) + 'px';
          promptEl.style.top = Math.round(sy) + 'px';
          promptEl.style.bottom = 'auto';
          promptEl.style.transform = 'translate(-50%, -50%) scale(var(--ui-scale))';
        } else {
          promptEl.style.left = '50%';
          promptEl.style.top = 'auto';
          promptEl.style.bottom = '98px';
          promptEl.style.transform = 'translateX(-50%) scale(var(--ui-scale))';
        }
      } else {
        promptEl.style.left = '50%';
        promptEl.style.top = 'auto';
        promptEl.style.bottom = '98px';
        promptEl.style.transform = 'translateX(-50%) scale(var(--ui-scale))';
      }
      promptEl.classList.add('show');
    } else {
      promptEl.classList.remove('show');
    }

    if (state.soloMode && state.snapshot) {
      if (!state._soloInitDone && state.baseIndex >= 0) {
        state._soloInitDone = true;
        initSoloAiCompetitors();
      }
      // Throttle AI simulation to ~12 Hz (smoothly interpolated by avatarMeshes every frame!)
      if (!state._lastAiTickAt || (now - state._lastAiTickAt) >= 85) {
        var _aiDt = state._lastAiTickAt ? Math.min(0.2, (now - state._lastAiTickAt) * 0.001) : 0.085;
        state._lastAiTickAt = now;
        updateSoloAiCompetitors(_aiDt, now);
        if (state.aiPlayers && state.aiPlayers.length) {
          var _myZ = state.localPos.z;
          var _aiVisDist = ((camera && camera.far) || 500) + 120;
          for (var _aiI = 0; _aiI < state.aiPlayers.length; _aiI++) {
            var _ai = state.aiPlayers[_aiI];
            var _ae = avatarMeshes[_ai.id];
            if (!_ae) {
              var _ag = M.createPlayerAvatar(_ai.name, _ai.avatarColor, false, _ai.gender || 'boy');
              scene.add(_ag);
              _ae = { group: _ag, gender: _ai.gender || 'boy', targetX: _ai.x, targetY: 0, targetZ: _ai.z, targetRotY: _ai.rotY, anim: _ai.anim, carryingId: null, stunned: false };
              avatarMeshes[_ai.id] = _ae;
            }
            _ae.targetX = _ai.x; _ae.targetY = 0; _ae.targetZ = _ai.z; _ae.targetRotY = _ai.rotY; _ae.anim = _ai.anim;
            _ae.group.visible = Math.abs(_ai.z - _myZ) <= _aiVisDist;
            if (_ae.group.visible && _ae.carryingId !== (_ai.carrying ? _ai.carrying.eggId : null)) {
              setAvatarCarriedEgg(_ae, _ai.carrying ? _ai.carrying.eggId : null);
            }
          }
        }
      }
    }

    // Lightweight distance culling (keeps 9+ km 20-biome map super smooth on tablets!)
    if (!state._lastCullAt || (now - state._lastCullAt) > 380) {
      state._lastCullAt = now;
      var _cullDist = ((camera && camera.far) || 650) + 180;
      var _pz = state.localPos.z;
      for (var _cn in monsterMeshes) {
        var _cmm = monsterMeshes[_cn];
        if (!_cmm || !_cmm.nestGroup) continue;
        var _nestVis = Math.abs(_cmm.nestGroup.position.z - _pz) <= _cullDist;
        _cmm.nestGroup.visible = _nestVis;
        if (_cmm.group) {
          var _isChasing = _cmm.st === 'chase' || _cmm.st === 'attack' || _cmm.st === 'wake';
          var _monVis = _isChasing || (Math.abs(_cmm.group.position.z - _pz) <= _cullDist);
          _cmm.group.visible = _monVis;
        }
      }
    }

    if (!state._lastMmAt || nowMs - state._lastMmAt >= 180) { state._lastMmAt = nowMs; drawMinimap(); }
    // Weak-device 8-player optimization: hide far-away biomes (renders only ~4-6 closest biomes instead of 50!)
    if (envRefs && envRefs.biomeGroups && (!state._lastCullAt || nowMs - state._lastCullAt >= 250)) {
      state._lastCullAt = nowMs;
      var _pz = (state.localPos && typeof state.localPos.z === 'number') ? state.localPos.z : 300;
      for (var _bi = 0; _bi < envRefs.biomeGroups.length; _bi++) {
        var _bg = envRefs.biomeGroups[_bi];
        var _vis = Math.abs(_pz - _bg.zMid) <= 1350;
        if (_bg._vis !== _vis) {
          _bg._vis = _vis;
          for (var _mi = 0; _mi < _bg.meshes.length; _mi++) {
            var _bm = _bg.meshes[_mi]; if (_bm && !_bm.isLight && !_bm.isCamera) _bm.visible = _vis;
          }
        }
      }
    }

    // FPS Limit, Live FPS Counter & Auto-Adjust Quality
    var _gfx = state.gfx || loadGfxSettings();
    var _fpsLim = parseInt(_gfx.fpsLimit, 10) || 0;
    if (_fpsLim > 0 && state._lastRenderAt && (now - state._lastRenderAt) < (1000 / _fpsLim - 1.5)) {
      return;
    }
    state._lastRenderAt = now;
    state._fpsFrames = (state._fpsFrames || 0) + 1;
    state._fpsTimer = (state._fpsTimer || 0) + dt;
    if (state._fpsTimer >= 0.5) {
      var _curFps = Math.round(state._fpsFrames / state._fpsTimer);
      state._fpsFrames = 0;
      state._fpsTimer = 0;
      var _badge = $('fps-badge');
      if (_badge && _gfx.showFps) {
        var _pLbl = (GFX_PRESETS[_gfx.preset] && GFX_PRESETS[_gfx.preset].label) || 'Custom';
        _badge.textContent = 'FPS: ' + _curFps + ' • ' + _pLbl;
      }
      if (_gfx.autoAdjust && _curFps < 22) {
        state._lowFpsSec = (state._lowFpsSec || 0) + 0.5;
        if (state._lowFpsSec >= 4.0) {
          state._lowFpsSec = 0;
          var _ci = GFX_PRESET_ORDER.indexOf(_gfx.preset);
          if (_ci > 0) {
            var _nextP = GFX_PRESET_ORDER[_ci - 1];
            applyGfxSettings(makeGfxFromPreset(_nextP, _gfx));
            showToast('⚙ Auto-adjusted graphics to ' + GFX_PRESETS[_nextP].label, 'info');
          }
        }
      } else {
        state._lowFpsSec = 0;
      }
    }

    renderer.render(scene, camera);
  }

  var TM_SPEED_PER_SEC = [50, 120, 250, 500, 1000, 2000, 4000, 8000, 15000, 28000, 50000, 90000, 160000, 280000, 500000, 850000, 1500000, 2600000, 4500000, 8000000, 14000000, 24000000, 40000000, 70000000, 120000000, 210000000, 360000000, 600000000, 1000000000, 2000000000];
  function getTmRatePerSec(tmLevel, overrideMult) {
    var lv = Math.max(0, Math.floor(tmLevel || 0));
    var eqTr = (state.profile && state.profile.equippedTrail) || null;
    var trM = (typeof overrideMult === 'number') ? overrideMult : (C.getTrailMult ? C.getTrailMult(eqTr) : 1.0);
    if (lv < TM_SPEED_PER_SEC.length) return Math.round(TM_SPEED_PER_SEC[lv] * trM);
    return Math.round(TM_SPEED_PER_SEC[TM_SPEED_PER_SEC.length - 1] * Math.pow(1.45, lv - (TM_SPEED_PER_SEC.length - 1)) * trM);
  }
  function getBaseTreadmillPose() {
    var bIdx = state.baseIndex >= 0 ? state.baseIndex : 0;
    var t = C.getBaseTransform ? C.getBaseTransform(bIdx) : { x: 0, z: 0, rotY: 0 };
    var tmOffB = C.WORLD.baseTreadmillOffset || { x: 8.2, z: 14.8 };
    var bsScB = (baseStructures[bIdx] && baseStructures[bIdx].scale) ? baseStructures[bIdx].scale.x : 1.20;
    var tmW = C.localToWorld(bIdx, tmOffB.x * bsScB, tmOffB.z * bsScB);
    // Treadmill console is at base local -z, so facing forward into it is t.rotY + Math.PI
    return { x: tmW.x, z: tmW.z, rotY: (t.rotY || 0) + Math.PI };
  }

  // === 3D BRIDGE PHYSICS (solid decks, smooth ramps & railing collision) ===
  function getBridgeInfoAt(z) {
    if (!C || !C.ZONES) return null;
    for (var i = 0; i < C.ZONES.length; i++) {
      var zn = C.ZONES[i];
      if (zn.id === 'meadow') continue;
      var zMid = (zn.zMax + zn.zMin) * 0.5;
      if (Math.abs(z - zMid) <= 23) {
        return { zMid: zMid, dz: Math.abs(z - zMid) };
      }
    }
    return null;
  }
  function getWorldGroundY(_x, _z) { return 0; }
  function resolveBridgeRailings(_pos, _vel) { /* clean open Steal-An-Egg corridor (no bridges) */ }

  function getPhysicalSpeedFromLive() {
    var lv = (state.profile && state.profile.speedLevel) || 1;
    var baseSpd = C.getSpeedForLevel ? C.getSpeedForLevel(lv) : 14.5;
    var big = getCurrentLiveSpeed();
    // Exact 1:1 inverse of catalog's _displaySpeedBase(L): guarantees if displayed speed > monster sign, you outrun it!
    var approxLv = lv;
    if (big > 15) {
      approxLv = Math.max(lv, Math.min(C.SPEED_MAX_LEVEL || 1000, Math.floor(1 + Math.log(Math.max(1, big / 15)) / Math.log(1.045))));
    }
    var matchedSpd = C.getSpeedForLevel ? C.getSpeedForLevel(approxLv) : baseSpd;
    return Math.min(C.SPEED_CAP || 320.0, Math.max(baseSpd, matchedSpd));
  }
  function getCurrentLiveSpeed() {
    var sLv = (state.profile && state.profile.speedLevel) || 1;
    var sXp = (state.profile && state.profile.speedXp) || 0;
    var serverDisp = C.getDisplaySpeedNumber ? C.getDisplaySpeedNumber(sLv, sXp) : 15;
    state.liveSpeedValue = serverDisp;
    return serverDisp;
  }

  // Modals
  function openModal(type) {
    state.activeModal = type;
    $('modal-backdrop').classList.add('open');
    renderActiveModal();
  }

  function closeModal() {
    state.activeModal = null;
    $('modal-backdrop').classList.remove('open');
  }

  function renderActiveModal() {
    var titleEl = $('modal-title');
    var tabsEl = $('modal-tabs');
    var bodyEl = $('modal-body');
    tabsEl.innerHTML = '';
    bodyEl.innerHTML = '';

    if (state.activeModal === 'backpack') {
      titleEl.textContent = '🎒 الشنطة (البيض والحيوانات المحفوظة)';
      var bInv = (state.profile && state.profile.inventoryEggs) || [];
      var bPets = ((state.profile && state.profile.creatures) || []).filter(function (c) { return !!c.stored; });
      if (bInv.length === 0 && bPets.length === 0) {
        bodyEl.innerHTML = '<div style="text-align:center;color:#94a3b8;padding:24px;">الشنطة فاضية حالياً.</div>';
        return;
      }
      var bh = '<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(130px,1fr));gap:10px;padding:6px;">';
      bInv.forEach(function (item) {
        var eg = C.getEggById(item.eggId);
        if (!eg) return;
        var er = C.RARITIES[eg.rarity] || { color: '#94a3b8', name: eg.rarity };
        bh += '<div class="card" style="border:2px solid ' + er.color + ';text-align:center;padding:10px;">';
        bh += '<div style="font-size:28px;">🥚</div>';
        bh += '<div style="font-weight:900;font-size:13px;margin:4px 0;">Lv.' + eg.level + ' ' + eg.name + '</div>';
        bh += '<div style="font-size:11px;color:' + er.color + ';margin-bottom:8px;">' + (er.name || eg.rarity) + '</div>';
        bh += '<button class="btn btn-primary" data-bp-egg="' + item.uid + '" style="width:100%;padding:6px 8px;font-size:12px;">ضعها هنا</button>';
        bh += '</div>';
      });
      bPets.forEach(function (cr) {
        var cd = C.getCreatureById(cr.creatureId);
        if (!cd) return;
        var pr = C.RARITIES[cd.rarity] || { color: '#94a3b8', name: cd.rarity };
        bh += '<div class="card" style="border:2px solid ' + pr.color + ';text-align:center;padding:10px;">';
        bh += '<div style="font-size:28px;">🐾</div>';
        bh += '<div style="font-weight:900;font-size:13px;margin:4px 0;">' + cd.name + '</div>';
        bh += '<div style="font-size:11px;color:' + pr.color + ';margin-bottom:8px;">' + (pr.name || cd.rarity) + '</div>';
        bh += '<button class="btn btn-secondary" data-bp-pet="' + cr.uid + '" style="width:100%;padding:6px 8px;font-size:12px;">ضعه بالبيت</button>';
        bh += '</div>';
      });
      bh += '</div>';
      bodyEl.innerHTML = bh;
      bodyEl.querySelectorAll('[data-bp-egg]').forEach(function (b) {
        b.onclick = function () { placeEggAtPlayerSpot(b.getAttribute('data-bp-egg')); closeModal(); };
      });
      bodyEl.querySelectorAll('[data-bp-pet]').forEach(function (b) {
        b.onclick = function () { send({ type: 'place_stored_pet', creatureUid: b.getAttribute('data-bp-pet') }); closeModal(); };
      });
      return;
    }

    if (state.activeModal === 'settings') {
      titleEl.textContent = '⚙ Settings & Graphics';
      var curScale = parseFloat(localStorage.getItem('hs_ui_scale') || '1') || 1;
      var curTouch = localStorage.getItem('hs_touch_mode') || 'auto';
      var gfx = state.gfx || loadGfxSettings();
      function optHtml(id, label, curVal, opts) {
        var h = '<div class="gfx-opt"><label for="' + id + '">' + label + '</label><select id="' + id + '">';
        for (var oi = 0; oi < opts.length; oi++) {
          var ov = opts[oi][0], ol = opts[oi][1];
          h += '<option value="' + ov + '"' + (curVal === ov ? ' selected' : '') + '>' + ol + '</option>';
        }
        return h + '</select></div>';
      }
      var q4 = [['low','Low'],['medium','Medium'],['high','High'],['ultra','Ultra']];
      var qOff = [['off','Off'],['low','Low'],['high','High'],['ultra','Ultra']];
      bodyEl.innerHTML =
        '<div class="settings-row">' +
          '<div class="settings-label"><span>🎮 Graphics Preset</span><span id="set-gfx-preset-val">' + ((GFX_PRESETS[gfx.preset] && GFX_PRESETS[gfx.preset].label) || 'Custom') + '</span></div>' +
          '<div class="gfx-preset-grid">' +
            ['low','medium','high','ultra','extreme'].map(function (pk) {
              return '<button data-preset="' + pk + '" class="btn ' + (gfx.preset === pk ? 'btn-primary' : 'btn-dark') + '" style="padding:7px 8px;font-size:11px;">' + GFX_PRESETS[pk].label + '</button>';
            }).join('') +
          '</div>' +
          '<div class="settings-btn-row" style="margin-top:8px;">' +
            '<button id="set-gfx-auto" class="btn btn-secondary" style="padding:6px 12px;font-size:11px;">Auto-Detect</button>' +
            '<button id="set-gfx-reset" class="btn btn-dark" style="padding:6px 12px;font-size:11px;">Restore Defaults</button>' +
          '</div>' +
        '</div>' +
        '<div class="settings-row">' +
          '<div class="settings-label"><span>📊 Performance & FPS</span><span>Live</span></div>' +
          '<div class="gfx-custom-grid">' +
            optHtml('gfx-show-fps', 'FPS Display', gfx.showFps ? 'on' : 'off', [['off','Off'],['on','On']]) +
            optHtml('gfx-fps-limit', 'FPS Limit', String(gfx.fpsLimit || 0), [['30','30 FPS'],['45','45 FPS'],['60','60 FPS'],['0','Unlimited']]) +
            optHtml('gfx-auto-adj', 'Auto-Adjust Quality', gfx.autoAdjust ? 'on' : 'off', [['on','On'],['off','Off']]) +
          '</div>' +
        '</div>' +
        '<div class="settings-row">' +
          '<div class="settings-label"><span>🛠 Custom Graphics Settings</span><span>12 Options</span></div>' +
          '<div class="gfx-custom-grid">' +
            optHtml('gfx-texture', 'Texture Quality', gfx.texture, q4) +
            optHtml('gfx-shadow', 'Shadow Quality', gfx.shadow, qOff) +
            optHtml('gfx-lighting', 'Lighting Quality', gfx.lighting, q4) +
            optHtml('gfx-viewdist', 'View Distance', gfx.viewDist, [['near','Near'],['medium','Medium'],['far','Far'],['very_far','Very Far'],['max','Maximum']]) +
            optHtml('gfx-detail', 'Object Detail', gfx.detail, q4) +
            optHtml('gfx-water', 'Water Quality', gfx.water, q4) +
            optHtml('gfx-reflect', 'Reflection Quality', gfx.reflect, [['off','Off'],['low','Low'],['medium','Medium'],['high','High']]) +
            optHtml('gfx-aa', 'Anti-Aliasing', gfx.aa, [['off','Off'],['on','On']]) +
            optHtml('gfx-particles', 'Particle Effects', gfx.particles, q4) +
            optHtml('gfx-grass', 'Grass & Vegetation', gfx.grass, q4) +
            optHtml('gfx-envfx', 'Environmental Effects', gfx.envFx, qOff) +
            optHtml('gfx-anim', 'Animation Quality', gfx.anim, q4) +
          '</div>' +
        '</div>' +
        '<div class="settings-row">' +
          '<div class="settings-label"><span>Button & Joystick Size</span><span id="set-scale-val">' + Math.round(curScale * 100) + '%</span></div>' +
          '<input id="set-ui-scale" class="settings-slider" type="range" min="0.7" max="1.6" step="0.05" value="' + curScale + '" />' +
          '<div class="settings-btn-row" style="margin-top:10px;">' +
            '<button id="set-scale-sm" class="btn btn-dark" style="padding:7px 12px;font-size:12px;">Small (0.85×)</button>' +
            '<button id="set-scale-md" class="btn btn-secondary" style="padding:7px 12px;font-size:12px;">Normal (1.0×)</button>' +
            '<button id="set-scale-lg" class="btn btn-primary" style="padding:7px 12px;font-size:12px;">Large (1.3×)</button>' +
            '<button id="set-scale-xl" class="btn btn-success" style="padding:7px 12px;font-size:12px;">XL (1.5×)</button>' +
          '</div>' +
        '</div>' +
        '<div class="settings-row">' +
          '<div class="settings-label"><span>Touch Controls (Joystick + Camera)</span><span id="set-touch-val">' + (curTouch === 'always' ? 'Always On' : 'Auto') + '</span></div>' +
          '<div class="settings-btn-row">' +
            '<button id="set-touch-auto" class="btn ' + (curTouch === 'auto' ? 'btn-primary' : 'btn-dark') + '" style="padding:8px 14px;font-size:12px;">Auto</button>' +
            '<button id="set-touch-always" class="btn ' + (curTouch === 'always' ? 'btn-primary' : 'btn-dark') + '" style="padding:8px 14px;font-size:12px;">Always Show</button>' +
          '</div>' +
        '</div>';

      // Bind Graphics Presets
      bodyEl.querySelectorAll('[data-preset]').forEach(function (btn) {
        btn.onclick = function () {
          applyGfxSettings(makeGfxFromPreset(btn.getAttribute('data-preset'), gfx));
          renderActiveModal();
        };
      });
      $('set-gfx-auto').onclick = function () {
        var det = detectGfxPreset();
        applyGfxSettings(makeGfxFromPreset(det, gfx));
        showToast('Auto-detected: ' + GFX_PRESETS[det].label, 'success');
        renderActiveModal();
      };
      $('set-gfx-reset').onclick = function () {
        applyGfxSettings(makeGfxFromPreset('high', { showFps: false, fpsLimit: 0, autoAdjust: true }));
        renderActiveModal();
      };
      function bindGfxSel(id, key, transform) {
        var el = $(id);
        if (!el) return;
        el.onchange = function () {
          var next = Object.assign({}, state.gfx || loadGfxSettings());
          next[key] = transform ? transform(el.value) : el.value;
          if (key !== 'showFps' && key !== 'fpsLimit' && key !== 'autoAdjust') next.preset = 'custom';
          applyGfxSettings(next);
          var lbl = $('set-gfx-preset-val');
          if (lbl) lbl.textContent = (GFX_PRESETS[next.preset] && GFX_PRESETS[next.preset].label) || 'Custom';
        };
      }
      bindGfxSel('gfx-show-fps', 'showFps', function (v) { return v === 'on'; });
      bindGfxSel('gfx-fps-limit', 'fpsLimit', function (v) { return parseInt(v, 10) || 0; });
      bindGfxSel('gfx-auto-adj', 'autoAdjust', function (v) { return v === 'on'; });
      bindGfxSel('gfx-texture', 'texture');
      bindGfxSel('gfx-shadow', 'shadow');
      bindGfxSel('gfx-lighting', 'lighting');
      bindGfxSel('gfx-viewdist', 'viewDist');
      bindGfxSel('gfx-detail', 'detail');
      bindGfxSel('gfx-water', 'water');
      bindGfxSel('gfx-reflect', 'reflect');
      bindGfxSel('gfx-aa', 'aa');
      bindGfxSel('gfx-particles', 'particles');
      bindGfxSel('gfx-grass', 'grass');
      bindGfxSel('gfx-envfx', 'envFx');
      bindGfxSel('gfx-anim', 'anim');

      function applyUiScale(v) {
        var clamped = Math.max(0.7, Math.min(1.6, parseFloat(v) || 1));
        document.documentElement.style.setProperty('--ui-scale', String(clamped));
        try { localStorage.setItem('hs_ui_scale', String(clamped)); } catch (e) {}
        var sl = $('set-ui-scale'); if (sl) sl.value = String(clamped);
        var lb = $('set-scale-val'); if (lb) lb.textContent = Math.round(clamped * 100) + '%';
      }
      function applyTouchMode(mode) {
        document.body.classList.toggle('force-touch', mode === 'always');
        try { localStorage.setItem('hs_touch_mode', mode); } catch (e) {}
        renderActiveModal();
      }
      $('set-ui-scale').oninput = function (e) { applyUiScale(e.target.value); };
      $('set-scale-sm').onclick = function () { applyUiScale(0.85); };
      $('set-scale-md').onclick = function () { applyUiScale(1.0); };
      $('set-scale-lg').onclick = function () { applyUiScale(1.3); };
      $('set-scale-xl').onclick = function () { applyUiScale(1.5); };
      $('set-touch-auto').onclick = function () { applyTouchMode('auto'); };
      $('set-touch-always').onclick = function () { applyTouchMode('always'); };
      return;
    }

    if (state.activeModal === 'shop') { closeModal(); showToast('Steal eggs from the wild — no Egg Shop!', 'info'); return; } if (false) {
      var myLv = (state.profile && state.profile.playerLevel) || 1;
      var mySpd = (state.profile && state.profile.speedLevel) || 1;
      titleEl.textContent = 'Egg Shop • ⚡ ' + C.formatCompact(Math.floor(getCurrentLiveSpeed()));
      C.ZONES.forEach(function (z) {
        var unlocked = myLv >= z.unlockLevel && mySpd >= z.unlockSpeedLevel;
        var b = document.createElement('button');
        b.className = 'tab-btn' + (state.shopFilter === z.id ? ' active' : '');
        b.textContent = (unlocked ? '' : '🔒 ') + z.name + ' (Lv.' + z.eggLevelMin + '-' + z.eggLevelMax + ')';
        b.onclick = function () { state.shopFilter = z.id; renderActiveModal(); };
        tabsEl.appendChild(b);
      });

      var grid = document.createElement('div');
      grid.className = 'card-grid';
      var eggs = C.EGGS.filter(function (e) { return e.zoneId === state.shopFilter; });
      eggs.forEach(function (egg) {
        var rar = C.RARITIES[egg.rarity];
        var reqSpd = C.getZoneUnlockSpeed(egg.zoneId);
        var locked = myLv < egg.unlockPlayerLevel || mySpd < reqSpd;
        var card = document.createElement('div');
        card.className = 'item-card' + (locked ? ' locked' : '');
        card.style.borderColor = rar.color;
        card.innerHTML =
          '<div class="item-swatch" style="background:linear-gradient(135deg,' + egg.color + ',' + egg.accent + ')">🥚</div>' +
          '<div><span class="lv-chip lv-egg">EGG Lv.' + egg.level + '</span><span class="rarity-tag" style="background:' + rar.bg + ';color:' + rar.color + '">' + rar.label + '</span></div>' +
          '<div class="item-name">' + egg.name + '</div>' +
          '<div class="item-meta">Hatch: ' + egg.hatchSec + 's • +' + egg.xpReward + ' XP • Tier ' + egg.visualTier + '</div>' +
          '<button class="btn ' + (locked ? 'btn-dark' : 'btn-primary') + ' btn-full" ' + (locked ? 'disabled' : '') + '>' +
          (locked ? ('Need P.Lv.' + egg.unlockPlayerLevel + ' & S.Lv.' + reqSpd) : ('Buy $' + C.formatCompact(egg.price))) + '</button>';
        if (!locked) {
          card.querySelector('button').onclick = function () {
            send({ type: 'buy_egg', eggId: egg.id, autoPlace: true });
          };
        }
        grid.appendChild(card);
      });
      bodyEl.appendChild(grid);
    } else if (state.activeModal === 'trails') {
      titleEl.textContent = '✨ Speed Trails';
      tabsEl.innerHTML = '';
      var ownedT = (state.profile && state.profile.ownedTrails) || [];
      var eqT = (state.profile && state.profile.equippedTrail) || null;
      var curMult = C.getTrailMult ? C.getTrailMult(eqT) : 1;
      var th = '<div style="margin-bottom:10px;font-size:13px;color:#cbd5e1;">Active Treadmill Multiplier: <strong style="color:#fde047;">' + curMult + 'x</strong></div><div class="grid">';
      (C.SHOP_TRAILS || []).forEach(function (tr) {
        var isOwned = ownedT.indexOf(tr.id) !== -1;
        var isEq = eqT === tr.id;
        th += '<div class="card" style="border:2px solid ' + tr.color + ';">';
        th += '<div style="display:flex;align-items:center;gap:8px;margin-bottom:6px;"><span style="width:16px;height:16px;border-radius:50%;background:' + tr.color + ';box-shadow:0 0 10px ' + tr.color + ';display:inline-block;"></span><strong>' + tr.name + '</strong></div>';
        th += '<div style="font-size:12px;color:#94a3b8;margin-bottom:8px;">' + tr.rarity + ' • <strong style="color:#fef08a;">' + tr.mult + 'x Speed</strong></div>';
        if (isEq) {
          th += '<button class="btn btn-secondary btn-full" disabled>EQUIPPED ✓</button>';
        } else if (isOwned) {
          th += '<button class="btn btn-primary btn-full" data-equip-trail="' + tr.id + '">EQUIP</button>';
        } else {
          th += '<button class="btn btn-success btn-full" data-buy-trail="' + tr.id + '">$' + C.formatCompact(tr.cost) + '</button>';
        }
        th += '</div>';
      });
      th += '</div>';
      bodyEl.innerHTML = th;
      bodyEl.querySelectorAll('[data-buy-trail]').forEach(function (b) {
        b.onclick = function () {
          var tid = b.getAttribute('data-buy-trail');
          if (window._robloxTrail) window._robloxTrail.pts = [];
          send({ type: 'buy_trail', trailId: tid });
        };
      });
      bodyEl.querySelectorAll('[data-equip-trail]').forEach(function (b) {
        b.onclick = function () {
          var tid = b.getAttribute('data-equip-trail');
          if (window._robloxTrail) window._robloxTrail.pts = [];
          if (state.profile) {
            state.profile.equippedTrail = tid;
            var tLvEq = (state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
            var bNo = getTmRatePerSec(tLvEq, 1.0);
            var bYes = getTmRatePerSec(tLvEq);
            var tM = C.getTrailMult ? C.getTrailMult(tid) : 1.0;
            if (baseStructures[state.baseIndex] && baseStructures[state.baseIndex].userData) {
              baseStructures[state.baseIndex].userData.lastTmTrailKey = '__FORCE__';
            }
            showToast('⚡ السير الآن: +' + C.formatCompact(bYes) + '/s (' + C.formatCompact(bNo) + '×' + tM + ')', 'success');
          }
          send({ type: 'equip_trail', trailId: tid });
          renderModal();
        };
      });
    } else if (state.activeModal === 'bag') {
      titleEl.textContent = 'My Bag & Placed Eggs';
      var inv = (state.profile && state.profile.inventoryEggs) || [];
      if (inv.length === 0) {
        bodyEl.innerHTML = '<p style="color:#94a3b8;">No unplaced eggs in bag. Bought eggs automatically go onto open pedestals in your base!</p>';
      } else {
        var bGrid = document.createElement('div');
        bGrid.className = 'card-grid';
        inv.forEach(function (item) {
          var egg = C.getEggById(item.eggId);
          if (!egg) return;
          var rar = C.RARITIES[egg.rarity];
          var c = document.createElement('div');
          c.className = 'item-card';
          c.style.borderColor = rar.color;
          c.innerHTML =
            '<div class="item-swatch" style="background:' + egg.color + '">🥚</div>' +
            '<div class="item-name">' + egg.name + '</div>' +
            '<button class="btn btn-success btn-full">Place in Base</button>';
          c.querySelector('button').onclick = function () {
            placeEggAtPlayerSpot(item.uid);
          };
          bGrid.appendChild(c);
        });
        bodyEl.appendChild(bGrid);
      }

      // Owned pets (Roblox-style Pets & Sell panel)
      var myCr = (state.profile && state.profile.creatures) || [];
      var slotsLvBag = (state.profile && state.profile.upgrades && state.profile.upgrades.slots) || 0;
      var maxSlotsBag = C.getBaseMaxSlots ? C.getBaseMaxSlots(slotsLvBag) : (8 + slotsLvBag * 2);
      titleEl.textContent = '🐾 Pets (' + myCr.length + '/' + maxSlotsBag + ')';
      var h = document.createElement('h3');
      h.textContent = 'My Pets (' + myCr.length + '/' + maxSlotsBag + ')';
      bodyEl.appendChild(h);
      var cGrid = document.createElement('div');
      cGrid.className = 'card-grid';
      myCr.forEach(function (crObj) {
        var def = C.getCreatureById(crObj.creatureId);
        if (!def) return;
        var rar = C.RARITIES[def.rarity];
        var cc = document.createElement('div');
        cc.className = 'item-card';
        cc.style.borderColor = rar.color;
        var sz = C.getSizeById ? C.getSizeById(crObj.sizeId) : { id: 'normal', name: 'Normal', color: '#e2e8f0' };
        var mut = C.getMutationById ? C.getMutationById(crObj.mutationId) : { name: '', color: null };
        var inc = C.getCreatureIncome ? C.getCreatureIncome(crObj) : def.income;
        var fBadge = (crObj.fusionTier || 0) > 0 ? ' <span class="lv-chip" style="background:#f59e0b;color:#0f172a">★F' + crObj.fusionTier + '</span>' : '';
        var mBadge = mut.name ? ' <span class="lv-chip" style="background:' + mut.color + ';color:#0f172a">' + mut.name + '</span>' : '';
        var sBadge = sz.id !== 'normal' ? ' <span class="lv-chip" style="background:' + sz.color + ';color:#0f172a">' + sz.name + '</span>' : '';
        var sellVal = Math.round(def.value * 0.75);
        cc.innerHTML =
          '<div class="item-swatch" style="background:linear-gradient(135deg,' + (def.primary || '#1e293b') + ',' + (def.secondary || '#334155') + ')">🐾</div>' +
          '<div><span class="rarity-tag" style="background:' + rar.bg + ';color:' + rar.color + '">' + rar.label + '</span></div>' +
          '<div class="item-name">' + def.name + fBadge + mBadge + sBadge + '</div>' +
          '<div class="item-meta">+$' + C.formatCompact(inc) + '/s</div>' +
          '<div class="item-meta" style="color:#fde047;font-weight:900;">Sell: $' + C.formatCompact(sellVal) + '</div>' +
          '<button class="btn btn-danger btn-full">Sell</button>';
        cc.querySelector('button').onclick = function () {
          send({ type: 'sell_creature', creatureUid: crObj.uid });
        };
        cGrid.appendChild(cc);
      });
      bodyEl.appendChild(cGrid);
    } else if (state.activeModal === 'index') {
      var discovered = (state.profile && state.profile.discovered) || [];
      titleEl.textContent = 'Creature Index (' + discovered.length + '/' + C.CREATURES.length + ')';
      ['all', 'common', 'uncommon', 'rare', 'epic', 'legendary', 'mythical', 'secret'].forEach(function (rf) {
        var tb = document.createElement('button');
        tb.className = 'tab-btn' + (state.indexFilter === rf ? ' active' : '');
        tb.textContent = rf.toUpperCase();
        tb.onclick = function () { state.indexFilter = rf; renderActiveModal(); };
        tabsEl.appendChild(tb);
      });
      var iGrid = document.createElement('div');
      iGrid.className = 'card-grid';
      C.CREATURES.filter(function (c) { return state.indexFilter === 'all' || c.rarity === state.indexFilter; }).forEach(function (cr) {
        var found = discovered.indexOf(cr.id) !== -1;
        var rar = C.RARITIES[cr.rarity];
        var card = document.createElement('div');
        card.className = 'item-card';
        card.style.borderColor = found ? rar.color : '#1e293b';
        card.style.opacity = found ? '1' : '0.58';
        card.innerHTML =
          '<div class="item-swatch" style="background:linear-gradient(135deg,' + (found ? cr.primary : '#0f172a') + ',' + (found ? cr.secondary : '#1e293b') + ')">' + (found ? '🐾' : '?') + '</div>' +
          '<div><span class="lv-chip lv-pet">PET Lv.' + cr.baseLevel + '</span><span class="rarity-tag" style="background:' + rar.bg + ';color:' + rar.color + '">' + rar.label + '</span></div>' +
          '<div class="item-name">' + (found ? cr.name : 'Undiscovered') + '</div>' +
          '<div class="item-meta">' + (found ? ('+$' + C.formatCompact(cr.income) + '/s • ' + cr.family.replace('_', ' ')) : 'Family: ' + cr.family.replace('_', ' ')) + '</div>';
        iGrid.appendChild(card);
      });
      bodyEl.appendChild(iGrid);
    } else if (state.activeModal === 'fuse') {
      titleEl.textContent = '🧬 Creature Fusion (3 → 1 Upgraded)';
      var fMyCr = (state.profile && state.profile.creatures) || [];
      var groups = {};
      fMyCr.forEach(function (cr) {
        if (!groups[cr.creatureId]) groups[cr.creatureId] = [];
        groups[cr.creatureId].push(cr);
      });
      var infoP = document.createElement('div');
      infoP.className = 'item-meta';
      infoP.style.marginBottom = '10px';
      infoP.textContent = 'Combine 3 matching creatures to create 1 stronger creature with upgraded Size, higher Mutation tier, ★Fusion bonus income (+115% per tier), and Player XP!';
      bodyEl.appendChild(infoP);

      var keys = Object.keys(groups).sort(function (a, b) { return groups[b].length - groups[a].length; });
      if (keys.length === 0) {
        var emptyF = document.createElement('div');
        emptyF.className = 'item-meta';
        emptyF.textContent = 'Hatch some eggs first to start fusing creatures!';
        bodyEl.appendChild(emptyF);
      } else {
        var fGrid = document.createElement('div');
        fGrid.className = 'card-grid';
        keys.forEach(function (cid) {
          var list = groups[cid];
          var def = C.getCreatureById(cid);
          if (!def) return;
          var rar = C.RARITIES[def.rarity];
          var ready = list.length >= (C.FUSE_REQUIRED_COUNT || 3);
          var card = document.createElement('div');
          card.className = 'item-card';
          card.style.borderColor = ready ? '#f59e0b' : rar.color;
          card.innerHTML =
            '<div class="item-swatch" style="background:linear-gradient(135deg,' + def.primary + ',' + def.secondary + ')">' + (ready ? '🧬' : '🐾') + '</div>' +
            '<div class="item-name">' + def.name + '</div>' +
            '<div class="item-meta">Owned: ' + list.length + ' / 3 • Base +$' + C.formatCompact(def.income) + '/s</div>' +
            '<button class="btn ' + (ready ? 'btn-primary' : 'btn-dark') + ' btn-full"' + (ready ? '' : ' disabled') + '>' + (ready ? 'FUSE 3 → 1' : 'Need ' + (3 - list.length) + ' more') + '</button>';
          if (ready) {
            card.querySelector('button').onclick = function () {
              send({ type: 'fuse_creatures', creatureId: cid });
            };
          }
          fGrid.appendChild(card);
        });
        bodyEl.appendChild(fGrid);
      }
    } else if (state.activeModal === 'upgrades') {
      titleEl.textContent = 'Base Defense, Expansion & Style';
      var p = state.profile || { upgrades: {}, baseName: 'My Nest', baseTheme: 'emerald' };
      var uGrid = document.createElement('div');
      uGrid.className = 'card-grid';
      Object.keys(C.UPGRADES).forEach(function (k) {
        var u = C.UPGRADES[k];
        var lvl = (p.upgrades && p.upgrades[k]) || 0;
        var cost = C.getUpgradeCost(k, lvl);
        var card = document.createElement('div');
        card.className = 'item-card';
        var extraMeta = '';
        if (k === 'treadmill') {
          var tmNow = getTmRatePerSec(lvl);
          var tmNext = cost !== null ? getTmRatePerSec(lvl + 1) : tmNow;
          extraMeta = '<div style="margin-top:4px;font-weight:800;color:#2dd4bf;font-size:12px;">' +
            (cost === null
              ? '⚡ يعطيك الآن: +' + C.formatCompact(tmNow) + '/s (MAX)'
              : '⚡ +' + C.formatCompact(tmNow) + '/s ← +' + C.formatCompact(tmNext) + '/s') +
            '</div>';
        }
        card.innerHTML =
          '<div class="item-name">' + u.name + ' (Lv.' + lvl + '/' + u.maxLevel + ')</div>' +
          '<div class="item-meta">' + u.description + extraMeta + '</div>' +
          '<button class="btn ' + (cost === null ? 'btn-dark' : 'btn-primary') + ' btn-full" ' + (cost === null ? 'disabled' : '') + '>' +
          (cost === null ? 'MAXED' : 'Upgrade $' + cost.toLocaleString()) + '</button>';
        if (cost !== null) {
          card.querySelector('button').onclick = function () {
            send({ type: 'buy_upgrade', upgradeId: k });
            if (k === 'treadmill') {
              showToast('⬆ تم تطوير السير! الآن يعطيك ⚡ +' + C.formatCompact(getTmRatePerSec(lvl + 1)) + '/s', 'success');
            }
          };
        }
        uGrid.appendChild(card);
      });
      bodyEl.appendChild(uGrid);

      // Quick Base Customization
      var cust = document.createElement('div');
      cust.style.marginTop = '16px';
      cust.innerHTML =
        '<h3>Customize Base</h3>' +
        '<div class="lobby-row">' +
        '<input id="cust-base-name" type="text" maxlength="22" value="' + (p.baseName || 'My Nest') + '" />' +
        '<select id="cust-base-theme">' +
        Object.keys(C.BASE_THEMES).map(function (tid) {
          var th = C.BASE_THEMES[tid];
          return '<option value="' + tid + '" ' + (p.baseTheme === tid ? 'selected' : '') + '>' + th.name + '</option>';
        }).join('') +
        '</select></div>' +
        '<button id="btn-save-base" class="btn btn-secondary" style="margin-top:8px;">Save Base Style</button>';
      bodyEl.appendChild(cust);
      cust.querySelector('#btn-save-base').onclick = function () {
        send({
          type: 'customize_base',
          baseName: cust.querySelector('#cust-base-name').value,
          baseTheme: cust.querySelector('#cust-base-theme').value,
        });
      };
    } else if (state.activeModal === 'leaderboard') {
      titleEl.textContent = 'Leaderboards (Richest & Fastest)';
      var bCash = document.createElement('button');
      bCash.className = 'tab-btn' + (state.lbMode === 'cash' ? ' active' : '');
      bCash.textContent = '💰 Richest Players';
      bCash.onclick = function () { state.lbMode = 'cash'; renderActiveModal(); };
      var bSpd = document.createElement('button');
      bSpd.className = 'tab-btn' + (state.lbMode === 'speed' ? ' active' : '');
      bSpd.textContent = '⚡ Fastest Players';
      bSpd.onclick = function () { state.lbMode = 'speed'; renderActiveModal(); };
      tabsEl.appendChild(bCash); tabsEl.appendChild(bSpd);

      var list = ((state.snapshot && state.snapshot.leaderboard) || []).slice();
      if (state.lbMode === 'speed') {
        list.sort(function (a, b) { return (b.speedLevel || 1) - (a.speedLevel || 1); });
      }
      var table = document.createElement('table');
      table.className = 'list-table';
      table.innerHTML = '<thead><tr><th>#</th><th>Player</th><th>⚡ Speed</th><th>Cash</th><th>Platform</th></tr></thead><tbody></tbody>';
      var tb = table.querySelector('tbody');
      list.forEach(function (row, idx) {
        var tr = document.createElement('tr');
        tr.innerHTML =
          '<td>' + (idx + 1) + '</td>' +
          '<td><strong>' + row.name + '</strong></td>' +
          '<td><span class="lv-chip lv-player">Lv.' + (row.playerLevel || 1) + '</span></td>' +
          '<td><span class="lv-chip lv-speed">Lv.' + (row.speedLevel || 1) + '</span></td>' +
          '<td style="color:#fde047">$' + C.formatCompact(row.cash) + '</td>' +
          '<td>' + (row.platform === 'crazygames' ? 'CrazyGames' : 'Render') + '</td>';
        tb.appendChild(tr);
      });
      bodyEl.appendChild(table);
    }
  }

  function showHatchReveal(msg) {
    var rar = C.RARITIES[msg.rarity] || C.RARITIES.common;
    var steps = [
      { key: 'common',    label: '1 in 2',       color: '#cbd5e1', icon: '🥚', dur: 320 },
      { key: 'uncommon',  label: '1 in 5',       color: '#4ade80', icon: '🥚', dur: 340 },
      { key: 'rare',      label: '1 in 18',      color: '#38bdf8', icon: '🥚', dur: 380 },
      { key: 'epic',      label: '1 in 65',      color: '#c084fc', icon: '🥚', dur: 420 },
      { key: 'legendary', label: '1 in 250',     color: '#fbbf24', icon: '✨', dur: 460 },
      { key: 'mythical',  label: '1 in 1,000',   color: '#fb7185', icon: '🔥', dur: 520 },
      { key: 'omega',     label: '1 in 10,000',  color: '#2dd4bf', icon: '💥', dur: 580 },
    ];
    var targetIdx = 0;
    for (var si = 0; si < steps.length; si++) {
      if (steps[si].key === msg.rarity) targetIdx = si;
    }
    // True luck-based odds: never force common/uncommon eggs to jump to 1 in 1,000!
    if (msg.mutationId && msg.mutationId !== 'normal' && Math.random() < 0.12 && targetIdx < 5) {
      targetIdx = Math.min(5, targetIdx + 1);
    }

    var backdrop = $('hatch-backdrop');
    var card = $('hatch-card');
    var eggEl = $('hatch-egg-icon');
    var ringEl = $('hatch-burst-ring');
    var sparksEl = $('hatch-sparks');
    var rollEl = $('hatch-roll-odds');
    var badgeEl = $('hatch-badge');
    var nameEl = $('hatch-name');
    var statsEl = $('hatch-stats');
    var okBtn = $('hatch-ok');

    if (sparksEl) sparksEl.innerHTML = '';
    if (ringEl) { ringEl.classList.remove('flash'); void ringEl.offsetWidth; }
    if (eggEl) { eggEl.textContent = '🥚'; eggEl.className = 'hatch-egg-icon shaking'; eggEl.style.opacity = '1'; }
    if (badgeEl) { badgeEl.textContent = 'HATCHING...'; badgeEl.style.color = '#fde047'; }
    if (nameEl) nameEl.textContent = '';
    if (statsEl) statsEl.innerHTML = '';
    if (okBtn) okBtn.style.display = 'none';
    card.style.borderColor = '#fde047';
    backdrop.classList.add('open');

    if (state._hatchTimer) clearTimeout(state._hatchTimer);
    var cur = 0;
    function runStep() {
      var st = steps[cur];
      if (rollEl) {
        rollEl.textContent = st.label;
        rollEl.style.color = st.color;
        rollEl.style.borderColor = st.color;
        rollEl.style.transform = 'scale(' + (1.06 + cur * 0.04) + ')';
        setTimeout(function () { if (rollEl) rollEl.style.transform = 'scale(1)'; }, 120);
      }
      if (eggEl) {
        eggEl.style.filter = 'drop-shadow(0 0 ' + (12 + cur * 6) + 'px ' + st.color + ')';
        if (cur >= 3) eggEl.style.animationDuration = Math.max(0.08, 0.24 - cur * 0.025) + 's';
      }
      card.style.borderColor = st.color;
      try { SFX.crack(); } catch (e) {}

      if (cur < targetIdx) {
        cur++;
        state._hatchTimer = setTimeout(runStep, st.dur);
      } else {
        // BOOM! Explode & reveal the hatched creature!
        state._hatchTimer = setTimeout(function () {
          if (eggEl) { eggEl.className = 'hatch-egg-icon exploding'; }
          if (ringEl) { ringEl.style.borderColor = st.color; ringEl.classList.add('flash'); }
          if (sparksEl) {
            sparksEl.innerHTML = '';
            var cols = [st.color, '#fde047', '#ffffff', '#38bdf8', '#f472b6'];
            for (var p = 0; p < 18; p++) {
              var ang = (Math.PI * 2 * p) / 18;
              var dist = 55 + Math.random() * 55;
              var sp = document.createElement('div');
              sp.className = 'hatch-spark';
              sp.style.background = cols[p % cols.length];
              sp.style.setProperty('--sx', Math.round(Math.cos(ang) * dist) + 'px');
              sp.style.setProperty('--sy', Math.round(Math.sin(ang) * dist) + 'px');
              sparksEl.appendChild(sp);
            }
          }
          try { SFX.hatch(msg.rarity); } catch (e) {}
          var szTxt = msg.sizeId ? (' • ' + String(msg.sizeId).toUpperCase()) : '';
          var mutTxt = (msg.mutationId && msg.mutationId !== 'normal') ? (' • ' + String(msg.mutationId).toUpperCase()) : '';
          if (badgeEl) { badgeEl.textContent = rar.label + (msg.isNew ? ' • NEW!' : '') + szTxt + mutTxt; badgeEl.style.color = rar.color; }
          if (nameEl) nameEl.textContent = msg.creatureName;
          if (statsEl) {
            statsEl.textContent = (msg.soldForOverflow > 0 ? 'Base full — sold for $' + C.formatCompact(msg.soldForOverflow) : '+$' + C.formatCompact(msg.income) + '/s') +
              (msg.xpGain ? ' • +' + msg.xpGain + ' XP' : '');
          }
          if (okBtn) okBtn.style.display = 'block';
        }, 380);
      }
    }
    runStep();
  }

  // Input Bindings (Desktop + Mobile/Tablet)
  function bindInputs() {
    window.addEventListener('keydown', function (e) {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') {
        if (e.code === 'Enter' && document.activeElement.id === 'chat-input') {
          sendChat();
        }
        return;
      }
      state.keys[e.code] = true;
      if (e.code === 'Space' && state.onGround && state.inRoom) {
        state.velY = C.WORLD.jumpVelocity;
        state.onGround = false;
        SFX.jump();
      } else if (e.code === 'KeyE') {
        triggerContextAction();
      } else if (e.code === 'KeyF') {
        triggerSlap();
      } else if (e.code === 'KeyL' && state.inRoom) {
        send({ type: 'toggle_gate' });
      } else if (e.code === 'KeyM' && state.inRoom) {
        $('minimap-wrap').classList.toggle('hidden');
        $('btn-map').classList.toggle('active');
      }
    });
    window.addEventListener('keyup', function (e) { state.keys[e.code] = false; });

    // Mouse camera drag on canvas (desktop/mouse only — never collides with multi-touch)
    var dragging = false, dragPointerId = null, lastX = 0, lastY = 0;
    var canvas = $('game-canvas');
    canvas.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') return;
      SFX.unlock();
      dragging = true;
      dragPointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
    });
    window.addEventListener('pointermove', function (e) {
      if (!dragging || !state.inRoom || e.pointerType === 'touch' || e.pointerId !== dragPointerId) return;
      var dx = e.clientX - lastX;
      var dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      state.camYaw -= dx * 0.0065;
      state.camPitch = Math.max(0.18, Math.min(1.05, state.camPitch + dy * 0.005));
    });
    window.addEventListener('pointerup', function (e) {
      if (e.pointerId === dragPointerId) { dragging = false; dragPointerId = null; }
    });
    window.addEventListener('pointercancel', function (e) {
      if (e.pointerId === dragPointerId) { dragging = false; dragPointerId = null; }
    });

    // Mobile Independent Camera Zone (works simultaneously with joystick & buttons)
    var camZone = $('camera-zone');
    var camTouchId = null, cx = 0, cy = 0;
    camZone.addEventListener('touchstart', function (e) {
      if (camTouchId !== null) return;
      var t = e.changedTouches[0];
      if (!t) return;
      camTouchId = t.identifier;
      cx = t.clientX;
      cy = t.clientY;
    }, { passive: true });
    camZone.addEventListener('touchmove', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        var t = e.changedTouches[i];
        if (t.identifier === camTouchId) {
          state.camYaw -= (t.clientX - cx) * 0.008;
          state.camPitch = Math.max(0.18, Math.min(1.05, state.camPitch + (t.clientY - cy) * 0.006));
          cx = t.clientX;
          cy = t.clientY;
        }
      }
    }, { passive: true });
    function endCam(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === camTouchId) camTouchId = null;
      }
    }
    camZone.addEventListener('touchend', endCam, { passive: true });
    camZone.addEventListener('touchcancel', endCam, { passive: true });

    // Boy / Girl Avatar Selector on Lobby
    var gBoy = $('gender-boy'), gGirl = $('gender-girl');
    function setAvatarGender(g) {
      state.avatarGender = g === 'girl' ? 'girl' : 'boy';
      try { localStorage.setItem('hs_avatar_gender', state.avatarGender); } catch (e) {}
      if (gBoy) gBoy.classList.toggle('active', state.avatarGender === 'boy');
      if (gGirl) gGirl.classList.toggle('active', state.avatarGender === 'girl');
    }
    setAvatarGender(state.avatarGender);
    if (gBoy) gBoy.onclick = function () { setAvatarGender('boy'); };
    if (gGirl) gGirl.onclick = function () { setAvatarGender('girl'); };

    // Camera Zoom (Mouse Wheel, Two-Finger Pinch, and + / - HUD buttons)
    function clampCamDist(v) { return Math.max(7.0, Math.min(34.0, v)); }
    window.addEventListener('wheel', function (e) {
      if (!state.inRoom || state.activeModal) return;
      state.camDist = clampCamDist(state.camDist + (e.deltaY > 0 ? 1.8 : -1.8));
    }, { passive: true });
    var zIn = $('btn-zoom-in'), zOut = $('btn-zoom-out');
    if (zIn) zIn.onclick = function () { state.camDist = clampCamDist(state.camDist - 2.6); };
    if (zOut) zOut.onclick = function () { state.camDist = clampCamDist(state.camDist + 2.6); };
    var pinchDist0 = 0;
    camZone.addEventListener('touchstart', function (e) {
      if (e.touches && e.touches.length === 2) {
        pinchDist0 = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
      }
    }, { passive: true });
    camZone.addEventListener('touchmove', function (e) {
      if (e.touches && e.touches.length === 2 && pinchDist0 > 0) {
        var nd = Math.hypot(
          e.touches[0].clientX - e.touches[1].clientX,
          e.touches[0].clientY - e.touches[1].clientY
        );
        state.camDist = clampCamDist(state.camDist - (nd - pinchDist0) * 0.045);
        pinchDist0 = nd;
      }
    }, { passive: true });
    camZone.addEventListener('touchend', function () { pinchDist0 = 0; }, { passive: true });

    // Mobile Independent Left Joystick
    var joyZone = $('joystick-zone');
    var joyKnob = $('joystick-knob');
    var joyId = null;
    function updateJoy(touch) {
      var rect = joyZone.getBoundingClientRect();
      var dx = touch.clientX - (rect.left + rect.width / 2);
      var dy = touch.clientY - (rect.top + rect.height / 2);
      var maxR = rect.width * 0.38;
      var dist = Math.hypot(dx, dy);
      if (dist > maxR) { dx = (dx / dist) * maxR; dy = (dy / dist) * maxR; }
      joyKnob.style.transform = 'translate(' + dx + 'px, ' + dy + 'px)';
      state.joyVec.x = dx / maxR;
      state.joyVec.y = dy / maxR;
    }
    joyZone.addEventListener('touchstart', function (e) {
      e.stopPropagation();
      SFX.unlock();
      if (joyId !== null) return;
      joyId = e.changedTouches[0].identifier;
      updateJoy(e.changedTouches[0]);
    }, { passive: true });
    joyZone.addEventListener('touchmove', function (e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyId) updateJoy(e.changedTouches[i]);
      }
    }, { passive: true });
    function endJoy(e) {
      for (var i = 0; i < e.changedTouches.length; i++) {
        if (e.changedTouches[i].identifier === joyId) {
          joyId = null;
          joyKnob.style.transform = 'translate(0px, 0px)';
          state.joyVec.x = 0;
          state.joyVec.y = 0;
        }
      }
    }
    joyZone.addEventListener('touchend', endJoy);
    joyZone.addEventListener('touchcancel', endJoy);

    // Buttons
    if ($('btn-play-solo')) {
      $('btn-play-solo').onclick = function () {
        SFX.unlock();
        state.soloMode = true;
        state._soloInitDone = false;
        state._lastAiTickAt = 0;
        state.aiDifficulty = ($('ai-difficulty') && $('ai-difficulty').value) || 'normal';
        connectWebSocket(function () {
          send({ type: 'join_public', token: state.token, displayName: getChosenName(), gender: state.avatarGender, platform: CG.getPlatform(), localBackup: loadProfileLocal() });
        });
      };
    }
    $('btn-play-public').onclick = function () {
      SFX.unlock();
      state.soloMode = false;
      state._soloInitDone = false;
      state.aiPlayers = [];
      connectWebSocket(function () {
        send({ type: 'join_public', token: state.token, displayName: getChosenName(), gender: state.avatarGender, platform: CG.getPlatform(), localBackup: loadProfileLocal() });
      });
    };
    $('btn-create-room').onclick = function () {
      SFX.unlock();
      state.soloMode = false;
      state._soloInitDone = false;
      state.aiPlayers = [];
      connectWebSocket(function () {
        send({ type: 'create_room', token: state.token, displayName: getChosenName(), gender: state.avatarGender, platform: CG.getPlatform(), localBackup: loadProfileLocal() });
      });
    };
    $('btn-join-room').onclick = function () {
      SFX.unlock();
      state.soloMode = false;
      state._soloInitDone = false;
      state.aiPlayers = [];
      var code = ($('join-code-input').value || '').trim().toUpperCase();
      if (code.length !== 6) {
        setLobbyStatus('Enter a valid 6-character room code.', true);
        return;
      }
      connectWebSocket(function () {
        send({ type: 'join_room', roomCode: code, token: state.token, displayName: getChosenName(), gender: state.avatarGender, platform: CG.getPlatform(), localBackup: loadProfileLocal() });
      });
    };
    $('btn-copy-code').onclick = function () {
      if (navigator.clipboard && state.roomCode) {
        navigator.clipboard.writeText(state.roomCode).catch(function () {});
      }
      showToast('Room code copied: ' + state.roomCode, 'success');
    };
    $('btn-fullscreen-lobby').onclick = function () { CG.toggleFullscreen(); };
    $('btn-fullscreen').onclick = function () { CG.toggleFullscreen(); };
    if ($('btn-fullscreen-top')) $('btn-fullscreen-top').onclick = function () { CG.toggleFullscreen(); };
    $('btn-mute').onclick = function () {
      var m = SFX.toggleMute();
      $('btn-mute').textContent = m ? '🔇' : '🔊';
    };

    if ($('btn-shop')) $('btn-shop').onclick = function () { openModal('shop'); };
    if ($('btn-trails')) $('btn-trails').onclick = function () { openModal('trails'); };
    if ($('btn-toggle-top-hud')) {
      var _savedHide = localStorage.getItem('hs_top_hud_hidden') === '1';
      document.body.classList.toggle('top-hud-collapsed', _savedHide);
      $('btn-toggle-top-hud').textContent = _savedHide ? '☰ SHOW' : '👁 HIDE';
      $('btn-toggle-top-hud').onclick = function () {
        var nowH = document.body.classList.toggle('top-hud-collapsed');
        this.textContent = nowH ? '☰ SHOW' : '👁 HIDE';
        try { localStorage.setItem('hs_top_hud_hidden', nowH ? '1' : '0'); } catch (_e) {}
      };
    }
    function applyAutoUiScale() {
      if (localStorage.getItem('hs_ui_scale')) return; // Respect manual user slider if set
      var minDim = Math.min(window.innerWidth || 1280, window.innerHeight || 720);
      var sc = minDim < 460 ? 0.78 : minDim < 700 ? 0.90 : 1.0;
      document.documentElement.style.setProperty('--ui-scale', String(sc));
    }
    applyAutoUiScale();
    window.addEventListener('resize', applyAutoUiScale);
    $('btn-bag').onclick = function () { openModal('bag'); };
    if ($('btn-index')) $('btn-index').onclick = function () { openModal('index'); };
    if ($('btn-upgrades')) $('btn-upgrades').onclick = function () { openModal('upgrades'); };
    if ($('btn-race')) $('btn-race').onclick = function () { send({ type: 'join_race' }); };
    if ($('btn-fuse')) $('btn-fuse').onclick = function () { openModal('fuse'); };
    function syncTrainButtons(on) {
      var b1 = $('btn-train');
      var b2 = $('btn-train-big');
      if (b1) {
        b1.textContent = on ? '⏹ Stop' : '🏃 Train';
        b1.classList.toggle('active', !!on);
      }
      if (b2) {
        b2.textContent = on ? '⏹ STOP' : '🏃 TRAIN';
        b2.style.background = on
          ? 'linear-gradient(135deg,#ef4444,#f97316)'
          : 'linear-gradient(135deg,#0ea5e9,#10b981)';
      }
    }
    function toggleTraining() {
      if (state.isTraining) {
        state.isTraining = false;
        state.localSpeed = 0;
        state.localAnim = 'idle';
        state.localPos.y = 0;
        syncTrainButtons(false);
        var tb = $('train-banner'); if (tb) tb.style.display = 'none';
        showToast('Training stopped.', 'info');
        return;
      }
      if (state.carrying) {
        showToast('لا يمكنك التدريب وأنت تحمل بيضة!', 'warn');
        return;
      }
      var tmW = getBaseTreadmillPose();
      var distToTm = Math.hypot(state.localPos.x - tmW.x, state.localPos.z - tmW.z);
      if (distToTm > 7.2) {
        showToast('اقترب من السير في قاعدتك أولاً للتدريب!', 'warn');
        return;
      }
      state.localPos.x = tmW.x;
      state.localPos.y = 0.46;
      state.localPos.z = tmW.z;
      state.localPos.rotY = tmW.rotY;
      state.camYaw = tmW.rotY + Math.PI;
      state.isTraining = true;
      state.localSpeed = 30;
      state.localAnim = 'sprint';
      state.velX = 0; state.velZ = 0;
      syncTrainButtons(true);
      send({ type: 'move', x: tmW.x, y: 0.46, z: tmW.z, rotY: tmW.rotY, anim: 'sprint' });
      send({ type: 'train_tick' });
      showToast('🏃 التدريب بدأ! شاهد سرعتك تزيد للأمام!', 'success');
    }
    function bindFastTap(el, fn) {
      if (!el) return;
      var lastTouchTs = 0;
      el.addEventListener('touchstart', function (e) {
        e.preventDefault();
        e.stopPropagation();
        lastTouchTs = Date.now();
        SFX.unlock();
        fn();
      }, { passive: false });
      el.addEventListener('click', function (e) {
        e.stopPropagation();
        if (Date.now() - lastTouchTs < 450) return;
        SFX.unlock();
        fn();
      });
    }
    function toggleSlowMode() {
      state.slowMode = !state.slowMode;
      var sb = $('btn-slow-mode');
      if (sb) {
        sb.textContent = state.slowMode ? '🚶 Walk' : '⚡ Fast';
        sb.style.background = state.slowMode ? '#10b981' : '';
        sb.style.color = state.slowMode ? '#0f172a' : '';
        sb.style.fontWeight = state.slowMode ? '900' : '';
      }
      showToast(state.slowMode ? '🚶 Walk Mode ON (Normal speed — easy treadmill control)' : '⚡ Fast Mode ON (Full speed!)', 'info');
    }
    bindFastTap($('btn-slow-mode'), toggleSlowMode);
    bindFastTap($('btn-train'), toggleTraining);
    bindFastTap($('btn-train-big'), toggleTraining);
    function refreshTmUpgradeBtn() {
      var bu = $('btn-upg-tm');
      if (!bu) return;
      var lv = (state.profile && state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
      var cost = C.getUpgradeCost ? C.getUpgradeCost('treadmill', lv) : null;
      var curRate = getTmRatePerSec(lv);
      if (cost === null) {
        bu.innerHTML = '★ MAX<br><span style="font-size:10px;opacity:0.9;">⚡ +' + C.formatCompact(curRate) + '/s</span>';
        bu.disabled = true;
        bu.style.opacity = '0.78';
      } else {
        var nextRate = getTmRatePerSec(lv + 1);
        bu.innerHTML = '⬆ $' + C.formatCompact(cost) + '<br><span style="font-size:10px;opacity:0.95;">⚡ ' + C.formatCompact(curRate) + '→' + C.formatCompact(nextRate) + '/s</span>';
        bu.disabled = false;
        bu.style.opacity = '1';
      }
      bu.style.lineHeight = '1.1';
      bu.style.padding = '7px 16px';
    }
    window._refreshTmUpg = refreshTmUpgradeBtn;
    bindFastTap($('btn-upg-tm'), function () {
      var lv = (state.profile && state.profile.upgrades && state.profile.upgrades.treadmill) || 0;
      var cost = C.getUpgradeCost ? C.getUpgradeCost('treadmill', lv) : null;
      if (cost === null) { showToast('السير MAX! ⚡ +' + C.formatCompact(getTmRatePerSec(lv)) + '/s', 'info'); return; }
      var cash = (state.profile && state.profile.cash) || 0;
      if (cash < cost) { showToast('تحتاج $' + C.formatCompact(cost) + ' (بعد التطوير: +' + C.formatCompact(getTmRatePerSec(lv + 1)) + '/s)', 'warn'); return; }
      var nextRate = getTmRatePerSec(lv + 1);
      send({ type: 'buy_upgrade', upgradeId: 'treadmill' });
      spawnBurst(state.localPos.x, 1.5, state.localPos.z, '#fde047', 18);
      showToast('⬆ تم تطوير السير! الآن يعطيك ⚡ +' + C.formatCompact(nextRate) + '/s', 'success');
    });
    $('btn-leaderboard').onclick = function () { openModal('leaderboard'); };
    if ($('btn-home')) $('btn-home').onclick = function () {
      var sp = C.localToWorld(state.baseIndex, 0, 11.5);
      state.localPos.x = sp.x;
      state.localPos.z = sp.z;
      state.localPos.y = 0;
      SFX.click();
    };
    if ($('btn-map')) $('btn-map').onclick = function () {
      $('minimap-wrap').classList.toggle('hidden');
      $('btn-map').classList.toggle('active');
    };
    if ($('btn-settings')) bindFastTap($('btn-settings'), function () { openModal('settings'); });
    bindFastTap($('context-prompt'), function () { triggerContextAction(); });
    $('modal-close').onclick = closeModal;
    $('hatch-ok').onclick = function () { $('hatch-backdrop').classList.remove('open'); };

    bindFastTap($('touch-jump'), function () {
      if (state.onGround && state.inRoom) {
        state.velY = C.WORLD.jumpVelocity;
        state.onGround = false;
        SFX.jump();
      }
    });
    bindFastTap($('touch-steal'), function () { triggerContextAction('steal'); });
    bindFastTap($('touch-catch'), function () { triggerContextAction('catch'); });
    bindFastTap($('touch-gate'), function () { send({ type: 'toggle_gate' }); });
    bindFastTap($('touch-shield'), function () { send({ type: 'activate_shield' }); });
    if ($('touch-hit')) bindFastTap($('touch-hit'), function () { triggerSlap(); });
    bindFastTap($('touch-shop'), function () { openModal('shop'); });

    $('btn-chat-send').onclick = sendChat;
  }

  function sendChat() {
    var inp = $('chat-input');
    var txt = (inp.value || '').trim();
    if (!txt) return;
    send({ type: 'chat', text: txt });
    inp.value = '';
  }

  // Boot
  window.addEventListener('DOMContentLoaded', async function () {
    try {
      var savedScale = parseFloat(localStorage.getItem('hs_ui_scale') || '1');
      if (isFinite(savedScale) && savedScale >= 0.7 && savedScale <= 1.6) {
        document.documentElement.style.setProperty('--ui-scale', String(savedScale));
      }
      if (localStorage.getItem('hs_touch_mode') === 'always') {
        document.body.classList.add('force-touch');
      }
      var savedLiveSpd = parseFloat(localStorage.getItem('hs_live_speed') || '0');
      if (isFinite(savedLiveSpd) && savedLiveSpd > 0) state.liveSpeedValue = savedLiveSpd;
    } catch (e) {}
    var savedName = localStorage.getItem(STORAGE_NAME);
    if (savedName) $('player-name').value = savedName;

    var cgInfo = await CG.init();
    CG.loadingStart();
    $('platform-pill').textContent = cgInfo.platform === 'crazygames'
      ? 'CrazyGames • Cross-Play With Render'
      : 'Render • Cross-Play With CrazyGames';

    if (initThree()) {
      bindInputs();
      connectWebSocket();
      requestAnimationFrame(animate);
    }
    CG.loadingStop();
  });
})();
