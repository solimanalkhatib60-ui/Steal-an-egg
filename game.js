'use strict';

const crypto = require('crypto');
const Catalog = require('./catalog');
const { sanitizeName } = require('./db');

const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const AVATAR_COLORS = ['#ef4444', '#3b82f6', '#22c55e', '#f59e0b', '#a855f7', '#ec4899', '#14b8a6', '#f97316'];

function dist2D(ax, az, bx, bz) {
  return Math.hypot(ax - bx, az - bz);
}

function makeRoomCode(existingSet) {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    for (let i = 0; i < 6; i++) {
      code += CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)];
    }
    if (!existingSet.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function makeUid(prefix = 'u') {
  return `${prefix}_${crypto.randomBytes(5).toString('hex')}`;
}

class Room {
  constructor(code, isPrivate, maxPlayers = 8) {
    this.code = code;
    this.isPrivate = !!isPrivate;
    this.maxPlayers = maxPlayers;
    this.createdAt = Date.now();
    this.players = new Map(); // playerId -> PlayerState
    this.bases = new Array(Catalog.WORLD.baseCount).fill(null).map((_, idx) => ({
      index: idx,
      ownerId: null,
      gateLocked: false,
      gateLockUntil: 0,
      gateCooldownUntil: 0,
      shieldUntil: 0,
      shieldCooldownUntil: 0,
      alarmUntil: 0,
    }));
    this.pendingTimers = new Map(); // playerId -> disconnect cleanup timeout
    this.secretEvent = {
      nextSpawnAt: Date.now() + 15000, // First drop in 15s, then every 10 min
      active: null,
    };
    this.monsters = Catalog.WILD_NESTS.map((nest) => {
      const def = Catalog.getMonsterById(nest.monsterId);
      return {
        nestId: nest.id,
        monsterId: nest.monsterId,
        zoneId: nest.zoneId,
        eggId: nest.eggId,
        homeX: nest.x,
        homeZ: nest.z,
        x: nest.x + 2.6,
        z: nest.z + 2.6,
        rotY: 0,
        state: 'sleep',
        awake: false,
        wakingUntil: 0, // 'guard' | 'chase' | 'attack' | 'return'
        targetId: null,
        eggAvailable: true,
        eggsLeft: 5,
        maxEggs: 5,
        eggRespawnAt: 0,
        droppedEgg: null, // { x, z, dropAt, returnAt, eggId }
        lastAttackAt: 0,
        attackUntil: 0,
        patrolAngle: Math.random() * Math.PI * 2,
        speed: Number((def.speed * 1.28).toFixed(2)),
        detectRange: Math.round(def.detectRange * 1.22),
        knockback: def.knockback,
        launchY: def.launchY,
        intelligence: def.intelligence,
      };
    });
  }

  getPlayerCount() {
    return this.players.size;
  }

  getFirstFreeBaseIndex() {
    const free = this.bases.find((b) => !b.ownerId);
    return free ? free.index : -1;
  }

  broadcast(payload, excludePlayerId = null) {
    const str = JSON.stringify(payload);
    for (const p of this.players.values()) {
      if (excludePlayerId && p.id === excludePlayerId) continue;
      if (p.ws && !p.ws.closed) p.ws.send(str);
    }
  }

  serializeSummary() {
    return {
      code: this.code,
      isPrivate: this.isPrivate,
      playerCount: this.players.size,
      maxPlayers: this.maxPlayers,
    };
  }

  serializeSnapshot(now) {
    const players = [];
    for (const p of this.players.values()) {
      const base = this.bases[p.baseIndex];
      const maxSlots = Catalog.WORLD.baseStartSlots + (p.account.upgrades.slots || 0);
      const incomePerSec = this._calcIncome(p);
      players.push({
        id: p.id,
        name: p.account.displayName,
        platform: p.platform,
        baseIndex: p.baseIndex,
        baseName: p.account.baseName,
        baseTheme: p.account.baseTheme,
        avatarColor: p.avatarColor,
        x: Number(p.x.toFixed(2)),
        y: Number(p.y.toFixed(2)),
        z: Number(p.z.toFixed(2)),
        rotY: Number(p.rotY.toFixed(2)),
        anim: p.anim,
        cash: Math.floor(p.account.cash),
        totalEarned: Math.floor(p.account.totalEarned),
        playerLevel: p.account.playerLevel || 1,
        xp: Math.floor(p.account.xp || 0),
        xpNeeded: Catalog.getXpForNextLevel(p.account.playerLevel || 1),
        speedLevel: p.account.speedLevel || 1,
        speedXp: Math.floor(p.account.speedXp || 0),
        speedXpNeeded: Catalog.getSpeedXpForNextLevel(p.account.speedLevel || 1),
        currentSpeed: Catalog.getSpeedForLevel(p.account.speedLevel || 1),
        racesWon: p.account.racesWon || 0,
        trail: (Catalog.getSpeedTrailForLevel(p.account.speedLevel || 1) || {}).color || null,
        incomePerSec: Number(incomePerSec.toFixed(1)),
        stealsCompleted: p.account.stealsCompleted || 0,
        creaturesCount: p.account.creatures.length,
        discoveredCount: p.account.discovered.length,
        maxSlots,
        stunnedUntil: p.stunnedUntil > now ? p.stunnedUntil : 0,
        carrying: p.carrying
          ? {
              eggUid: p.carrying.eggUid,
              eggId: p.carrying.eggId,
              fromOwnerId: p.carrying.fromOwnerId,
              fromBaseIndex: p.carrying.fromBaseIndex,
            }
          : null,
        connected: !!(p.ws && !p.ws.closed),
        placedEggs: p.account.placedEggs.map((e) => ({
          uid: e.uid,
          eggId: e.eggId,
          slotIndex: e.slotIndex,
          placedAt: e.placedAt,
          hatchAt: e.hatchAt,
          hatched: !!e.hatched,
          ready: !e.hatched && now >= e.hatchAt,
          stolenBy: e.stolenBy || null,
        })),
        creatures: p.account.creatures.map((c) => ({
          uid: c.uid,
          creatureId: c.creatureId,
          slotIndex: c.slotIndex,
          level: c.level || 1,
          sizeId: c.sizeId || 'normal',
          mutationId: c.mutationId || 'none',
          fusionTier: c.fusionTier || 0,
        })),
        base: {
          gateLocked: base.gateLocked,
          gateLockUntil: base.gateLockUntil,
          gateCooldownUntil: base.gateCooldownUntil,
          shieldUntil: base.shieldUntil,
          shieldCooldownUntil: base.shieldCooldownUntil,
          alarmUntil: base.alarmUntil,
          alarmLevel: p.account.upgrades.alarm || 0,
          treadmillLevel: p.account.upgrades.treadmill || 0,
        },
      });
    }

    const leaderboard = players
      .map((p) => ({
        id: p.id,
        name: p.name,
        playerLevel: p.playerLevel || 1,
        speedLevel: p.speedLevel || 1,
        currentSpeed: p.currentSpeed || 13.5,
        racesWon: p.racesWon || 0,
        cash: p.cash,
        totalEarned: p.totalEarned,
        incomePerSec: p.incomePerSec,
        creaturesCount: p.creaturesCount,
        platform: p.platform,
      }))
      .sort((a, b) => b.cash - a.cash || b.totalEarned - a.totalEarned);

    return {
      type: 'snapshot',
      serverTime: now,
      roomCode: this.code,
      isPrivate: this.isPrivate,
      maxPlayers: this.maxPlayers,
      players,
      leaderboard,
    };
  }

  _calcIncome(player) {
    let sum = 0;
    for (const c of player.account.creatures) {
      sum += Catalog.getCreatureIncome(c);
    }
    return sum * Catalog.getIncomeMultiplier(player.account.upgrades.income || 0);
  }
}

class GameServer {
  constructor(db, options = {}) {
    this.db = db;
    this.maxPlayersPerRoom = Number(options.maxPlayersPerRoom) || 8;
    this.reconnectGraceMs = Number(options.reconnectGraceMs) || 45000;
    this.rooms = new Map(); // code -> Room
    this.clientToSession = new Map(); // ws.id -> { room, player }

    // Create default public room so someone is always ready to connect immediately
    this._createRoom(false);

    // Authoritative simulation tick (10 Hz)
    this._tickInterval = setInterval(() => this._tick(), 100);
    this._tickInterval.unref();

    // Passive income & state sync tick (1 Hz)
    this._incomeInterval = setInterval(() => this._incomeTick(), 1000);
    this._incomeInterval.unref();

    // Persistent DB flush (10s)
    this._saveInterval = setInterval(() => this.db.saveSync(), Number(options.saveIntervalMs) || 10000);
    this._saveInterval.unref();
  }

  shutdown() {
    clearInterval(this._tickInterval);
    clearInterval(this._incomeInterval);
    clearInterval(this._saveInterval);
    this.db.saveSync();
  }

  _createRoom(isPrivate) {
    const existing = new Set(this.rooms.keys());
    const code = makeRoomCode(existing);
    const room = new Room(code, isPrivate, this.maxPlayersPerRoom);
    this.rooms.set(code, room);
    return room;
  }

  _findPublicRoom() {
    for (const room of this.rooms.values()) {
      if (!room.isPrivate && room.getPlayerCount() < room.maxPlayers) {
        return room;
      }
    }
    return this._createRoom(false);
  }

  getPublicRoomsList() {
    const out = [];
    for (const room of this.rooms.values()) {
      if (!room.isPrivate) out.push(room.serializeSummary());
    }
    return out;
  }

  getStats() {
    let playersOnline = 0;
    for (const r of this.rooms.values()) {
      for (const p of r.players.values()) {
        if (p.ws && !p.ws.closed) playersOnline++;
      }
    }
    return {
      roomsCount: this.rooms.size,
      playersOnline,
      accountsTotal: Object.keys(this.db.accounts).length,
    };
  }

  handleConnection(ws) {
    ws.send({ type: 'welcome', serverTime: Date.now() });

    ws.on('message', (raw) => {
      if (!ws.allowRate(45)) {
        ws.send({ type: 'error', message: 'Rate limit exceeded. Slow down!' });
        return;
      }
      let msg;
      try {
        msg = JSON.parse(raw);
      } catch (_err) {
        return;
      }
      if (!msg || typeof msg.type !== 'string') return;
      this._handleMessage(ws, msg);
    });

    ws.on('close', () => {
      this._handleDisconnect(ws);
    });
  }

  _handleDisconnect(ws) {
    const session = this.clientToSession.get(ws.id);
    if (!session) return;
    this.clientToSession.delete(ws.id);
    const { room, player } = session;
    if (player.ws !== ws) return;

    // Immediately return any stolen egg being carried so it is never lost/duplicated
    if (player.carrying) {
      this._returnCarriedEgg(room, player, 'disconnected');
    }

    player.ws = null;
    this.db.markDirty();

    // Grace period for reconnection
    if (room.pendingTimers.has(player.id)) {
      clearTimeout(room.pendingTimers.get(player.id));
    }
    const timer = setTimeout(() => {
      room.pendingTimers.delete(player.id);
      if (player.ws && !player.ws.closed) return;
      this._removePlayerFromRoom(room, player);
    }, this.reconnectGraceMs);
    timer.unref();
    room.pendingTimers.set(player.id, timer);

    room.broadcast({
      type: 'toast',
      level: 'info',
      message: `${player.account.displayName} disconnected.`,
    });
  }

  _removePlayerFromRoom(room, player) {
    if (player.carrying) {
      this._returnCarriedEgg(room, player, 'left');
    }
    const base = room.bases[player.baseIndex];
    if (base && base.ownerId === player.id) {
      base.ownerId = null;
      base.gateLocked = false;
      base.gateLockUntil = 0;
      base.shieldUntil = 0;
      base.alarmUntil = 0;
    }
    room.players.delete(player.id);
    this.db.markDirty();
    this.db.saveSync();

    // Clean up empty private rooms (keep at least 1 public room)
    if (room.players.size === 0 && (room.isPrivate || this.getPublicRoomsList().length > 1)) {
      this.rooms.delete(room.code);
    } else {
      room.broadcast({
        type: 'toast',
        level: 'info',
        message: `${player.account.displayName} left the room.`,
      });
    }
  }

  _awardSpeedXp(room, player, amount) {
    const acc = player.account;
    if (!acc.speedLevel || acc.speedLevel < 1) acc.speedLevel = 1;
    if (!acc.speedXp || acc.speedXp < 0) acc.speedXp = 0;
    if (acc.speedLevel >= Catalog.SPEED_MAX_LEVEL) return;

    acc.speedXp += Math.max(0, amount || 0);
    let leveled = false;
    while (acc.speedLevel < Catalog.SPEED_MAX_LEVEL && acc.speedXp >= Catalog.getSpeedXpForNextLevel(acc.speedLevel)) {
      acc.speedXp -= Catalog.getSpeedXpForNextLevel(acc.speedLevel);
      acc.speedLevel += 1;
      leveled = true;
      const trail = Catalog.getSpeedTrailForLevel(acc.speedLevel);
      const isMilestone = trail && trail.minLevel === acc.speedLevel;
      if (player.ws && !player.ws.closed && (acc.speedLevel % 5 === 0 || acc.speedLevel <= 10 || isMilestone)) {
        player.ws.send({
          type: 'speed_level_up',
          speedLevel: acc.speedLevel,
          currentSpeed: Catalog.getSpeedForLevel(acc.speedLevel),
          trailUnlocked: isMilestone ? trail.name : null,
          trailColor: isMilestone ? trail.color : null,
        });
      }
      if (isMilestone) {
        room.broadcast({
          type: 'toast',
          level: 'success',
          message: `⚡ ${acc.displayName} reached Speed Lv.${acc.speedLevel} & unlocked ${trail.name} trail!`,
        });
      }
    }
    this.db.markDirty();
    if (leveled) this._sendPrivateProfile(player);
  }

  _handleGrabWildEgg(room, player, msg, now) {
    if (player.stunnedUntil > now) return;
    if (player.carrying) {
      player.ws.send({ type: 'error', message: 'You are already carrying an egg! Escape to a Safe Zone!' });
      return;
    }
    const m = room.monsters.find((x) => x.nestId === msg.nestId);
    if (!m) {
      player.ws.send({ type: 'error', message: 'Egg nest not found.' });
      return;
    }

    // Grabbing either from the nest OR recovering a dropped egg on the ground
    let grabX = m.homeX;
    let grabZ = m.homeZ;
    let isRecover = false;
    if (m.droppedEgg) {
      grabX = m.droppedEgg.x;
      grabZ = m.droppedEgg.z;
      isRecover = true;
    } else if (!m.eggAvailable) {
      player.ws.send({ type: 'error', message: 'That egg was already grabbed! Wait for respawn.' });
      return;
    }

    if (dist2D(player.x, player.z, grabX, grabZ) > 7.5) {
      player.ws.send({ type: 'error', message: 'Get closer to the egg nest!' });
      return;
    }

    if (typeof m.eggsLeft !== 'number') m.eggsLeft = 5;
    if (!isRecover) m.eggsLeft = Math.max(0, m.eggsLeft - 1);
    m.eggAvailable = m.eggsLeft > 0;
    if (m.eggsLeft <= 0 && !m.eggRespawnAt) m.eggRespawnAt = now + 30000;
    m.droppedEgg = null;
    m.awake = true;
    m.wakingUntil = now + 750;
    m.state = 'wake';
    m.targetId = player.id;

    let chosenId = m.eggId;
    if (msg.chosenEggId && Catalog.getEggById(msg.chosenEggId)) {
      const baseDef = Catalog.getEggById(m.eggId);
      const pickDef = Catalog.getEggById(msg.chosenEggId);
      if (baseDef && pickDef && Math.abs(pickDef.level - baseDef.level) <= 5) {
        chosenId = pickDef.id;
      }
    }
    const eggSc = Math.max(0.7, Math.min(1.8, Number(msg.chosenEggScale) || 1.0));
    player.carrying = {
      isWild: true,
      nestId: m.nestId,
      eggId: chosenId,
      eggScale: eggSc,
      fromOwnerId: null,
      startedAt: now,
    };
    player.anim = 'carry';

    const eggDef = Catalog.getEggById(chosenId);
    const mDef = Catalog.getMonsterById(m.monsterId);
    room.broadcast({
      type: 'monster_woke_up',
      nestId: m.nestId,
      monsterId: m.monsterId,
      monsterName: mDef ? mDef.name : 'Monster',
      targetId: player.id,
      targetName: player.account.displayName,
    });
    room.broadcast({
      type: 'wild_egg_grabbed',
      playerId: player.id,
      playerName: player.account.displayName,
      nestId: m.nestId,
      eggId: m.eggId,
      eggName: eggDef ? eggDef.name : 'Wild Egg',
      monsterId: m.monsterId,
      monsterName: mDef ? mDef.name : 'Guardian',
      isRecover,
    });
  }

  _completeWildEggEscape(room, player, now) {
    if (!player.carrying || !player.carrying.isWild) return;
    const { nestId, eggId } = player.carrying;
    player.carrying = null;
    player.anim = 'idle';

    const m = room.monsters.find((x) => x.nestId === nestId);
    if (m) {
      m.eggRespawnAt = 0;
      m.state = 'return';
      m.targetId = null;
    }

    const eggDef = Catalog.getEggById(eggId);
    const uid = makeUid('egg');
    const maxSlots = Catalog.WORLD.baseStartSlots + (player.account.upgrades.slots || 0);
    const usedSlots = new Set(player.account.placedEggs.filter((e) => !e.hatched).map((e) => e.slotIndex));
    let freeSlot = -1;
    for (let i = 0; i < maxSlots; i++) {
      if (!usedSlots.has(i)) { freeSlot = i; break; }
    }

    if (freeSlot !== -1) {
      const dur = Catalog.getHatchDuration(eggId, player.account.upgrades.incubator || 0);
      player.account.placedEggs.push({ uid, eggId, slotIndex: freeSlot, placedAt: now, hatchAt: now + dur * 1000, hatched: false });
    } else {
      player.account.inventoryEggs.push({ uid, eggId, boughtAt: now });
    }

    const cashBonus = eggDef ? Math.max(40, Math.round(eggDef.price * 0.45)) : 50;
    const xpBonus = eggDef ? Math.round(eggDef.xpReward * 1.4) : 45;
    const speedBonus = eggDef ? Math.round(28 + eggDef.level * 1.5) : 30;
    player.account.cash += cashBonus;
    player.account.totalEarned += cashBonus;
    player.account.stealsCompleted = (player.account.stealsCompleted || 0) + 1;
    this._awardXp(room, player, xpBonus, 'wild_egg');
    this._awardSpeedXp(room, player, speedBonus);
    this._sendPrivateProfile(player);

    room.broadcast({
      type: 'wild_egg_secured',
      playerId: player.id,
      playerName: player.account.displayName,
      nestId,
      eggId,
      eggName: eggDef ? eggDef.name : 'Wild Egg',
      cashBonus,
      xpBonus,
      speedBonus,
      autoPlaced: freeSlot !== -1,
    });
  }

  _updateMonsters(room, now, dt) {
    // Day/Night cycle: 5 minutes (300s) Day -> 35s Night. During Night, players return to Safe Zone & eggs refill!
    const cycleMs = 335000;
    const isNight = (now % cycleMs) >= 300000;
    if (room._wasNight === false && isNight) {
      for (const rm of room.monsters) {
        if (!rm.droppedEgg) {
          rm.eggsLeft = rm.maxEggs || 5;
          rm.eggAvailable = true;
          rm.eggRespawnAt = 0;
        }
      }
      for (const rp of room.players.values()) {
        if (rp.z < Catalog.WORLD.safeLineZ) {
          rp.z = Catalog.WORLD.safeLineZ + 6;
        }
      }
      room.broadcast({ type: 'night_restock', isNight: true });
    } else if (room._wasNight === true && !isNight) {
      room.broadcast({ type: 'night_restock', isNight: false });
    }
    room._wasNight = isNight;
    for (const m of room.monsters) {
      // Eggs ONLY restock when Night falls (handled by room Day/Night cycle below — like Roblox!).

      // Return dropped egg back to nest after 10 seconds
      if (m.droppedEgg && now >= m.droppedEgg.returnAt) {
        m.droppedEgg = null;
        m.eggAvailable = true;
        m.awake = false;
        m.state = 'sleep';
        room.broadcast({ type: 'wild_egg_returned', nestId: m.nestId });
      }

      // If sleeping peacefully and egg is still in nest, STAY ASLEEP until stolen!
      if (!m.awake && m.eggAvailable && !m.droppedEgg) {
        m.state = 'sleep';
        m.targetId = null;
        continue;
      }

      // Brief dramatic wake-up roar pause before full sprint chase!
      if (m.wakingUntil && now < m.wakingUntil) {
        m.state = 'wake';
        continue;
      }

      // Find best valid target (ONLY when awake: prioritize player carrying THIS monster's egg!)
      let target = null;
      let bestDist = Infinity;
      for (const p of room.players.values()) {
        if (!p.ws || p.ws.closed) continue;
        if (Catalog.isSafeZone(p.x, p.z, p.baseIndex)) continue;
        const d = dist2D(m.x, m.z, p.x, p.z);
        // STRICT RULE: ONLY chase the player who actually touched/stole THIS monster's egg!
        const hasMyEgg = p.carrying && p.carrying.isWild && p.carrying.nestId === m.nestId;
        if (hasMyEgg) {
          target = p;
          bestDist = d;
          break;
        }
      }

      if (m.eggRespawnAt && now >= m.eggRespawnAt) {
        m.eggsLeft = m.maxEggs || 5;
        m.eggAvailable = true;
        m.eggRespawnAt = 0;
  , player, 'disconnected');
    }

    player.ws = null;
    this.db.markDirty();

    // Grace period for reconnection
    if (room.pendingTimers.has(player.id)) {
      clearTimeout(room.pendingTimers.get(player.id));
    }
    const timer = setTimeout(() => {
      room.pendingTimers.delete(player.id);
      if (player.ws && !player.ws.closed) return;
      this._removePlayerFromRoom(room, player);
    }, this.reconnectGraceMs);
    timer.unref();
    room.pendingTimers.set(player.id, timer);

    room.broadcast({
      type: 'toast',
      level: 'info',
      message: `${player.account.displayName} disconnected.`,
    });
  }

  _removePlayerFromRoom(room, player) {
    if (player.carrying) {
      this._returnCarriedEgg(room, player, 'left');
    }
    const base = room.bases[player.baseIndex];
    if (base && base.ownerId === player.id) {
      base.ownerId = null;
      base.gateLocked = false;
      base.gateLockUntil = 0;
      base.shieldUntil = 0;
      base.alarmUntil = 0;
    }
    room.players.delete(player.id);
    this.db.markDirty();
    this.db.saveSync();

    // Clean up empty private rooms (keep at least 1 public room)
    if (room.players.size === 0 && (room.isPrivate || this.getPublicRoomsList().length > 1)) {
      this.rooms.delete(room.code);
    } else {
      room.broadcast({
        type: 'toast',
        level: 'info',
        message: `${player.account.displayName} left the room.`,
      });
    }
  }

  _awardSpeedXp(room, player, amount) {
    const acc = player.account;
    if (!acc.speedLevel || acc.speedLevel < 1) acc.speedLevel = 1;
    if (!acc.speedXp || acc.speedXp < 0) acc.speedXp = 0;
    if (acc.speedLevel >= Catalog.SPEED_MAX_LEVEL) return;

    acc.speedXp += Math.max(0, amount || 0);
    let leveled = false;
    while (acc.speedLevel < Catalog.SPEED_MAX_LEVEL && acc.speedXp >= Catalog.getSpeedXpForNextLevel(acc.speedLevel)) {
      acc.speedXp -= Catalog.getSpeedXpForNextLevel(acc.speedLevel);
      acc.speedLevel += 1;
      leveled = true;
      const trail = Catalog.getSpeedTrailForLevel(acc.speedLevel);
      const isMilestone = trail && trail.minLevel === acc.speedLevel;
      if (player.ws && !player.ws.closed && (acc.speedLevel % 5 === 0 || acc.speedLevel <= 10 || isMilestone)) {
        player.ws.send({
          type: 'speed_level_up',
          speedLevel: acc.speedLevel,
          currentSpeed: Catalog.getSpeedForLevel(acc.speedLevel),
          trailUnlocked: isMilestone ? trail.name : null,
          trailColor: isMilestone ? trail.color : null,
        });
      }
      if (isMilestone) {
        room.broadcast({
          type: 'toast',
          level: 'success',
          message: `⚡ ${acc.displayName} reached Speed Lv.${acc.speedLevel} & unlocked ${trail.name} trail!`,
        });
      }
    }
    this.db.markDirty();
    if (leveled) this._sendPrivateProfile(player);
  }

  _handleGrabWildEgg(room, player, msg, now) {
    if (player.stunnedUntil > now) return;
    if (player.carrying) {
      player.ws.send({ type: 'error', message: 'You are already carrying an egg! Escape to a Safe Zone!' });
      return;
    }
    const m = room.monsters.find((x) => x.nestId === msg.nestId);
    if (!m) {
      player.ws.send({ type: 'error', message: 'Egg nest not found.' });
      return;
    }

    // Grabbing either from the nest OR recovering a dropped egg on the ground
    let grabX = m.homeX;
    let grabZ = m.homeZ;
    let isRecover = false;
    if (m.droppedEgg) {
      grabX = m.droppedEgg.x;
      grabZ = m.droppedEgg.z;
      isRecover = true;
    } else if (!m.eggAvailable) {
      player.ws.send({ type: 'error', message: 'That egg was already grabbed! Wait for respawn.' });
      return;
    }

    if (dist2D(player.x, player.z, grabX, grabZ) > 7.5) {
      player.ws.send({ type: 'error', message: 'Get closer to the egg nest!' });
      return;
    }

    if (typeof m.eggsLeft !== 'number') m.eggsLeft = 5;
    if (!isRecover) m.eggsLeft = Math.max(0, m.eggsLeft - 1);
    m.eggAvailable = m.eggsLeft > 0;
    m.droppedEgg = null;
    m.awake = true;
    m.wakingUntil = now + 750;
    m.state = 'wake';
    m.targetId = player.id;

    let chosenId = m.eggId;
    if (msg.chosenEggId && Catalog.getEggById(msg.chosenEggId)) {
      const baseDef = Catalog.getEggById(m.eggId);
      const pickDef = Catalog.getEggById(msg.chosenEggId);
      if (baseDef && pickDef && Math.abs(pickDef.level - baseDef.level) <= 5) {
        chosenId = pickDef.id;
      }
    }
    const eggSc = Math.max(0.7, Math.min(1.8, Number(msg.chosenEggScale) || 1.0));
    player.carrying = {
      isWild: true,
      nestId: m.nestId,
      eggId: chosenId,
      eggScale: eggSc,
      fromOwnerId: null,
      startedAt: now,
    };
    player.anim = 'carry';

    const eggDef = Catalog.getEggById(chosenId);
    const mDef = Catalog.getMonsterById(m.monsterId);
    room.broadcast({
      type: 'monster_woke_up',
      nestId: m.nestId,
      monsterId: m.monsterId,
      monsterName: mDef ? mDef.name : 'Monster',
      targetId: player.id,
      targetName: player.account.displayName,
    });
    room.broadcast({
      type: 'wild_egg_grabbed',
      playerId: player.id,
      playerName: player.account.displayName,
      nestId: m.nestId,
      eggId: m.eggId,
      eggName: eggDef ? eggDef.name : 'Wild Egg',
      monsterId: m.monsterId,
      monsterName: mDef ? mDef.name : 'Guardian',
      isRecover,
    });
  }

  _completeWildEggEscape(room, player, now) {
    if (!player.carrying || !player.carrying.isWild) return;
    const { nestId, eggId } = player.carrying;
    player.carrying = null;
    player.anim = 'idle';

    const m = room.monsters.find((x) => x.nestId === nestId);
    if (m) {
      m.eggRespawnAt = 0;
      m.state = 'return';
      m.targetId = null;
    }

    const eggDef = Catalog.getEggById(eggId);
    const uid = makeUid('egg');
    const maxSlots = Catalog.WORLD.baseStartSlots + (player.account.upgrades.slots || 0);
    const usedSlots = new Set(player.account.placedEggs.filter((e) => !e.hatched).map((e) => e.slotIndex));
    let freeSlot = -1;
    for (let i = 0; i < maxSlots; i++) {
      if (!usedSlots.has(i)) { freeSlot = i; break; }
    }

    if (freeSlot !== -1) {
      const dur = Catalog.getHatchDuration(eggId, player.account.upgrades.incubator || 0);
      player.account.placedEggs.push({ uid, eggId, slotIndex: freeSlot, placedAt: now, hatchAt: now + dur * 1000, hatched: false });
    } else {
      player.account.inventoryEggs.push({ uid, eggId, boughtAt: now });
    }

    const cashBonus = eggDef ? Math.max(40, Math.round(eggDef.price * 0.45)) : 50;
    const xpBonus = eggDef ? Math.round(eggDef.xpReward * 1.4) : 45;
    const speedBonus = eggDef ? Math.round(28 + eggDef.level * 1.5) : 30;
    player.account.cash += cashBonus;
    player.account.totalEarned += cashBonus;
    player.account.stealsCompleted = (player.account.stealsCompleted || 0) + 1;
    this._awardXp(room, player, xpBonus, 'wild_egg');
    this._awardSpeedXp(room, player, speedBonus);
    this._sendPrivateProfile(player);

    room.broadcast({
      type: 'wild_egg_secured',
      playerId: player.id,
      playerName: player.account.displayName,
      nestId,
      eggId,
      eggName: eggDef ? eggDef.name : 'Wild Egg',
      cashBonus,
      xpBonus,
      speedBonus,
      autoPlaced: freeSlot !== -1,
    });
  }

  _updateMonsters(room, now, dt) {
    // Day/Night cycle: 5 minutes (300s) Day -> 35s Night. During Night, players return to Safe Zone & eggs refill!
    const cycleMs = 335000;
    const isNight = (now % cycleMs) >= 300000;
    if (room._wasNight === false && isNight) {
      for (const rm of room.monsters) {
        if (!rm.droppedEgg) {
          rm.eggsLeft = rm.maxEggs || 5;
          rm.eggAvailable = true;
          rm.eggRespawnAt = 0;
        }
      }
      for (const rp of room.players.values()) {
        if (rp.z < Catalog.WORLD.safeLineZ) {
          rp.z = Catalog.WORLD.safeLineZ + 6;
        }
      }
      room.broadcast({ type: 'night_restock', isNight: true });
    } else if (room._wasNight === true && !isNight) {
      room.broadcast({ type: 'night_restock', isNight: false });
    }
    room._wasNight = isNight;
    for (const m of room.monsters) {
      // Eggs ONLY restock when Night falls (handled by room Day/Night cycle below — like Roblox!).

      // Return dropped egg back to nest after 10 seconds
      if (m.droppedEgg && now >= m.droppedEgg.returnAt) {
        m.droppedEgg = null;
        m.eggAvailable = true;
        m.awake = false;
        m.state = 'sleep';
        room.broadcast({ type: 'wild_egg_returned', nestId: m.nestId });
      }

      // If sleeping peacefully and egg is still in nest, STAY ASLEEP until stolen!
      if (!m.awake && m.eggAvailable && !m.droppedEgg) {
        m.state = 'sleep';
        m.targetId = null;
        continue;
      }

      // Brief dramatic wake-up roar pause before full sprint chase!
      if (m.wakingUntil && now < m.wakingUntil) {
        m.state = 'wake';
        continue;
      }

      // Find best valid target (ONLY when awake: prioritize player carrying THIS monster's egg!)
      let target = null;
      let bestDist = Infinity;
      for (const p of room.players.values()) {
        if (!p.ws || p.ws.closed) continue;
        if (Catalog.isSafeZone(p.x, p.z, p.baseIndex)) continue;
        const d = dist2D(m.x, m.z, p.x, p.z);
        // STRICT RULE: ONLY chase the player who actually touched/stole THIS monster's egg!
        const hasMyEgg = p.carrying && p.carrying.isWild && p.carrying.nestId === m.nestId;
        if (hasMyEgg) {
          target = p;
          bestDist = d;
          break;
        }
      }

      if (m.attackUntil > now) {
        m.state = 'attack';
        continue;
      }

      if (target) {
        m.state = 'chase';
        m.targetId = target.id;
        // Predictive intercept for smarter monsters!
        let tx = target.x;
        let tz = target.z;
        if (m.intelligence === 'intercept') {
          const lead = Math.min(0.42, bestDist / Math.max(10, m.speed * 2));
          tx += Math.sin(target.rotY) * lead * 8.0;
          tz += Math.cos(target.rotY) * lead * 8.0;
        }
        const dx = tx - m.x;
        const dz = tz - m.z;
        const d = Math.hypot(dx, dz) || 0.001;
        let spd = m.speed;
        if (m.intelligence === 'accelerate' && d > 8) spd *= 1.12;
        if (m.intelligence === 'intercept' && d > 6) spd *= 1.18;

        const step = Math.min(d, spd * dt);
        const nx = m.x + (dx / d) * step;
        const nz = m.z + (dz / d) * step;
        // Chase ALL the way right up to the Safe Line before the player bases!
        m.x = nx;
        m.z = Math.min(Catalog.WORLD.safeLineZ - 0.5, nz);
        m.rotY = Math.atan2(dx, dz);

        // Attack & knockback if close enough!
        if (bestDist <= 3.1 && now - m.lastAttackAt > 1800) {
          m.lastAttackAt = now;
          m.attackUntil = now + 520;
          m.state = 'attack';

          // Aim monster smash straight back toward the player's Base / Safe Zone!
          const bt = Catalog.getBaseTransform(target.baseIndex >= 0 ? target.baseIndex : 0);
          const aimX = bt ? bt.x : 0;
          const aimZ = bt ? bt.z : (Catalog.WORLD.safeLineZ + 35);
          const kdx = aimX - target.x;
          const kdz = Math.max(25, aimZ - target.z);
          const kd = Math.hypot(kdx, kdz) || 1;
          const launchPower = Math.max(105, Math.min(260, kd * 0.92));
          const kx = (kdx / kd) * launchPower;
          const kz = (kdz / kd) * launchPower;
          const ky = 13.5;

          // Drop carried wild egg onto the ground!
          let droppedInfo = null;
          if (target.carrying) {
            if (target.carrying.isWild) {
              const carriedM = room.monsters.find((x) => x.nestId === target.carrying.nestId);
              if (carriedM) {
                carriedM.droppedEgg = {
                  x: Number(target.x.toFixed(2)),
                  z: Number(target.z.toFixed(2)),
                  dropAt: now,
                  returnAt: now + 10000,
                  eggId: target.carrying.eggId,
                };
                droppedInfo = { nestId: carriedM.nestId, x: carriedM.droppedEgg.x, z: carriedM.droppedEgg.z, eggId: carriedM.eggId };
              }
              target.carrying = null;
            } else {
              this._returnCarriedEgg(room, target, 'caught');
            }
          }

          target.stunnedUntil = now + 2600;
          target.knockedUntil = now + 2900;
          target.anim = 'hit';

          const mDef = Catalog.getMonsterById(m.monsterId);
          room.broadcast({
            type: 'monster_attack',
            monsterId: m.monsterId,
            monsterName: mDef ? mDef.name : 'Monster',
            nestId: m.nestId,
            targetId: target.id,
            targetName: target.account.displayName,
            targetX: Number(target.x.toFixed(2)),
            targetY: Number(target.y.toFixed(2)),
            targetZ: Number(target.z.toFixed(2)),
            kx: Number(kx.toFixed(2)),
            ky: Number(ky.toFixed(2)),
            kz: Number(kz.toFixed(2)),
            droppedEgg: droppedInfo,
          });
        }
      } else {
        m.targetId = null;
        const dh = dist2D(m.x, m.z, m.homeX, m.homeZ);
        if (dh > 5.2) {
          m.state = 'return';
          const dx = m.homeX - m.x;
          const dz = m.homeZ - m.z;
          const step = Math.min(dh, m.speed * 0.72 * dt);
          m.x += (dx / dh) * step;
          m.z += (dz / dh) * step;
          m.rotY = Math.atan2(dx, dz);
        } else {
          m.state = 'sleep';
          m.awake = false;
          m.wakingUntil = 0;
          m.x = m.homeX;
          m.z = m.homeZ;
        }
      }
    }
  }

  _handleStartRace(room, player, now) {
    if (room.activeRace && now < room.activeRace.endsAt) {
      player.ws.send({ type: 'error', message: 'A race is already running!' });
      return;
    }
    const startAngle = Math.atan2(player.z, player.x);
    room.activeRace = {
      id: makeUid('race'),
      startedAt: now,
      endsAt: now + 45000,
      startAngle,
      participants: new Map(), // playerId -> { progressAngle, lastAngle, finished }
    };
    room.activeRace.participants.set(player.id, { progress: 0, lastAngle: startAngle, finished: false });
    room.broadcast({
      type: 'race_started',
      starterName: player.account.displayName,
      endsAt: room.activeRace.endsAt,
      message: `🏁 ${player.account.displayName} started a Ring Sprint Race! Run the Speed Track for huge Speed XP!`,
    });
  }

  _handleJoinRace(room, player, now) {
    if (!room.activeRace || now >= room.activeRace.endsAt) {
      this._handleStartRace(room, player, now);
      return;
    }
    const ang = Math.atan2(player.z, player.x);
    if (!room.activeRace.participants.has(player.id)) {
      room.activeRace.participants.set(player.id, { progress: 0, lastAngle: ang, finished: false });
      player.ws.send({ type: 'toast', level: 'success', message: 'Joined the Sprint Race! Run 1 full lap on the ring!' });
    }
  }

  _awardXp(room, player, amount, reason) {
    const acc = player.account;
    if (!acc.playerLevel || acc.playerLevel < 1) acc.playerLevel = 1;
    if (!acc.xp || acc.xp < 0) acc.xp = 0;
    acc.xp += Math.max(0, Math.round(amount || 0));
    let leveledUp = false;
    while (acc.xp >= Catalog.getXpForNextLevel(acc.playerLevel)) {
      acc.xp -= Catalog.getXpForNextLevel(acc.playerLevel);
      acc.playerLevel += 1;
      leveledUp = true;
      const reward = Catalog.getPlayerLevelReward(acc.playerLevel);
      acc.cash += reward.cashBonus;
      acc.totalEarned += reward.cashBonus;
      if (player.ws && !player.ws.closed) {
        player.ws.send({
          type: 'level_up',
          playerLevel: acc.playerLevel,
          cashBonus: reward.cashBonus,
          zoneUnlocked: reward.zoneUnlocked,
          zoneId: reward.zoneId,
          reason: reason || 'xp',
        });
      }
      if (reward.zoneUnlocked) {
        room.broadcast({
          type: 'toast',
          level: 'success',
          message: `${acc.displayName} reached Player Lv.${acc.playerLevel} & unlocked ${reward.zoneUnlocked}!`,
        });
      }
    }
    this.db.markDirty();
    if (leveledUp) this._sendPrivateProfile(player);
  }

  _sendPrivateProfile(player) {
    if (!player.ws || player.ws.closed) return;
    const acc = player.account;
    player.ws.send({
      type: 'profile',
      token: acc.token,
      playerId: acc.playerId,
      displayName: acc.displayName,
      cash: Math.floor(acc.cash),
      totalEarned: Math.floor(acc.totalEarned),
      playerLevel: acc.playerLevel || 1,
      xp: Math.floor(acc.xp || 0),
      xpNeeded: Catalog.getXpForNextLevel(acc.playerLevel || 1),
      speedLevel: acc.speedLevel || 1,
      speedXp: Math.floor(acc.speedXp || 0),
      speedXpNeeded: Catalog.getSpeedXpForNextLevel(acc.speedLevel || 1),
      currentSpeed: Catalog.getSpeedForLevel(acc.speedLevel || 1),
      racesWon: acc.racesWon || 0,
      stealsCompleted: acc.stealsCompleted || 0,
      stealsDefended: acc.stealsDefended || 0,
      hatchesCompleted: acc.hatchesCompleted || 0,
      baseName: acc.baseName,
      baseTheme: acc.baseTheme,
      upgrades: acc.upgrades,
      ownedTrails: acc.ownedTrails || [],
      equippedTrail: acc.equippedTrail || null,
      inventoryEggs: acc.inventoryEggs,
      discovered: acc.discovered,
      creatures: acc.creatures,
      placedEggs: acc.placedEggs,
    });
  }

  _handleMessage(ws, msg) {
    if (msg.type === 'ping') {
      ws.send({ type: 'pong', t: msg.t || Date.now() });
      return;
    }

    if (msg.type === 'join_public' || msg.type === 'create_room' || msg.type === 'join_room') {
      this._handleJoin(ws, msg);
      return;
    }

    const session = this.clientToSession.get(ws.id);
    if (!session) {
      ws.send({ type: 'error', message: 'Join a room first.' });
      return;
    }
    const { room, player } = session;
    const now = Date.now();

    switch (msg.type) {
      case 'move':
        this._handleMove(room, player, msg, now);
        break;
      case 'buy_egg':
        this._handleBuyEgg(room, player, msg, now);
        break;
      case 'place_egg':
        this._handlePlaceEgg(room, player, msg, now);
        break;
      case 'hatch_egg':
        this._handleHatchEgg(room, player, msg, now);
        break;
      case 'sell_creature':
        this._handleSellCreature(room, player, msg);
        break;
      case 'train_tick':
        this._handleTrainTick(room, player, msg, now);
        break;
      case 'fuse_creatures':
        this._handleFuseCreatures(room, player, msg, now);
        break;
      case 'steal_egg':
        this._handleStealEgg(room, player, msg, now);
        break;
      case 'catch_thief':
        this._handleCatchThief(room, player, msg, now);
        break;
      case 'player_hit':
        this._handlePlayerHit(room, player, now);
        break;
      case 'toggle_gate':
        this._handleToggleGate(room, player, now);
        break;
      case 'activate_shield':
        this._handleActivateShield(room, player, now);
        break;
      case 'buy_upgrade':
        this._handleBuyUpgrade(room, player, msg);
        break;
      case 'buy_trail':
        this._handleBuyTrail(room, player, msg);
        break;
      case 'equip_trail':
        this._handleEquipTrail(room, player, msg);
        break;
      case 'customize_base':
        this._handleCustomizeBase(room, player, msg);
        break;
      case 'grab_wild_egg':
        this._handleGrabWildEgg(room, player, msg, now);
        break;
      case 'grab_secret_egg':
        this._handleGrabSecretEgg(room, player, now);
        break;
      case 'start_race':
        this._handleStartRace(room, player, now);
        break;
      case 'join_race':
        this._handleJoinRace(room, player, now);
        break;
      case 'chat':
        this._handleChat(room, player, msg);
        break;
      case 'leave_room':
        this._handleDisconnect(ws);
        ws.send({ type: 'left_room' });
        break;
      default:
        break;
    }
  }

  _handleJoin(ws, msg) {
    // Leave previous room if already in one
    if (this.clientToSession.has(ws.id)) {
      this._handleDisconnect(ws);
    }

    const platform = msg.platform === 'crazygames' ? 'crazygames' : 'render';
    const account = this.db.getOrCreateAccount(msg.token, msg.displayName);

    let room = null;
    if (msg.type === 'create_room') {
      room = this._createRoom(true);
    } else if (msg.type === 'join_room') {
      const code = String(msg.roomCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
      room = this.rooms.get(code) || null;
      if (!room) {
        ws.send({ type: 'join_error', message: `Room "${code}" not found.` });
        return;
      }
      if (room.getPlayerCount() >= room.maxPlayers && !room.players.has(account.playerId)) {
        ws.send({ type: 'join_error', message: `Room "${code}" is full (${room.maxPlayers}/${room.maxPlayers}).` });
        return;
      }
    } else {
      // Public matchmaking — check if player is already reserved in a public room first
      for (const r of this.rooms.values()) {
        if (!r.isPrivate && r.players.has(account.playerId)) {
          room = r;
          break;
        }
      }
      if (!room) room = this._findPublicRoom();
    }

    // Reconnection handling
    let player = room.players.get(account.playerId);
    if (player) {
      if (room.pendingTimers.has(player.id)) {
        clearTimeout(room.pendingTimers.get(player.id));
        room.pendingTimers.delete(player.id);
      }
      if (player.ws && player.ws !== ws && !player.ws.closed) {
        player.ws.close(4000, 'Replaced by new session');
      }
      player.ws = ws;
      player.platform = platform;
    } else {
      const baseIndex = room.getFirstFreeBaseIndex();
      if (baseIndex === -1) {
        ws.send({ type: 'join_error', message: 'No free bases available in this room.' });
        return;
      }
      const spawn = Catalog.localToWorld(baseIndex, 0, 11.5);
      const baseT = Catalog.getBaseTransform(baseIndex);
      player = {
        id: account.playerId,
        ws,
        account,
        platform,
        baseIndex,
        avatarColor: AVATAR_COLORS[baseIndex % AVATAR_COLORS.length],
        x: spawn.x,
        y: 0,
        z: spawn.z,
        rotY: baseT.rotY,
        anim: 'idle',
        lastMoveAt: Date.now(),
        carrying: null,
        stunnedUntil: 0,
      };
      room.players.set(player.id, player);
      room.bases[baseIndex].ownerId = player.id;
      room.bases[baseIndex].gateLocked = false;
      room.bases[baseIndex].gateLockUntil = 0;
      room.bases[baseIndex].shieldUntil = 0;
    }

    // Ensure no stale stolenBy flags on player's own eggs on fresh join
    for (const e of player.account.placedEggs) {
      if (e.stolenBy && !room.players.has(e.stolenBy)) {
        delete e.stolenBy;
      }
    }

    this.clientToSession.set(ws.id, { room, player });

    ws.send({
      type: 'joined',
      roomCode: room.code,
      isPrivate: room.isPrivate,
      playerId: player.id,
      baseIndex: player.baseIndex,
      token: account.token,
      platform,
      maxPlayers: room.maxPlayers,
    });
    this._sendPrivateProfile(player);
    ws.send(room.serializeSnapshot(Date.now()));

    room.broadcast(
      {
        type: 'toast',
        level: 'info',
        message: `${account.displayName} joined on ${platform === 'crazygames' ? 'CrazyGames' : 'Render'}!`,
      },
      player.id
    );
  }

  _handleMove(room, player, msg, now) {
    const isKnocked = (player.knockedUntil || 0) > now;
    if (player.stunnedUntil > now && !isKnocked) {
      player.anim = 'knockdown';
      return;
    }

    const tx = Number(msg.x);
    const ty = Number(msg.y);
    const tz = Number(msg.z);
    const trotY = Number(msg.rotY);
    if (!Number.isFinite(tx) || !Number.isFinite(ty) || !Number.isFinite(tz)) return;

    const dt = Math.max(0.03, Math.min(0.4, (now - player.lastMoveAt) / 1000));
    player.lastMoveAt = now;

    // Anti-cheat speed clamping (accounts for carrying slowdown & alarm slow trap)
    let speedMult = player.carrying ? Catalog.WORLD.carrySpeedMult : 1.0;
    for (const b of room.bases) {
      if (b.ownerId && b.ownerId !== player.id) {
        const owner = room.players.get(b.ownerId);
        if (owner && owner.account.upgrades.alarm > 0) {
          const local = Catalog.worldToLocal(b.index, player.x, player.z);
          if (Math.abs(local.x) < Catalog.WORLD.baseWidth / 2 && Math.abs(local.z) < Catalog.WORLD.baseDepth / 2) {
            speedMult *= Math.max(0.62, 1 - owner.account.upgrades.alarm * 0.08);
          }
        }
      }
    }

    const basePlayerSpeed = Catalog.getSpeedForLevel(player.account.speedLevel || 1);
    const maxStep = basePlayerSpeed * speedMult * dt * 1.45 + 0.75;
    const dx = tx - player.x;
    const dz = tz - player.z;
    const dist = Math.hypot(dx, dz);

    let nx = tx;
    let nz = tz;
    if (dist > maxStep) {
      nx = player.x + (dx / dist) * maxStep;
      nz = player.z + (dz / dist) * maxStep;
    }

    // Clamp to world radius
    const b = Catalog.WORLD.bounds || { minX: -68, maxX: 68, minZ: -960, maxZ: 370 };
    nx = Math.max(b.minX + 1.5, Math.min(b.maxX - 1.5, nx));
    nz = Math.max(b.minZ + 1.5, Math.min(b.maxZ - 1.5, nz));

    // Enforce locked gate / active shield barriers for non-owners
    for (const base of room.bases) {
      if (!base.ownerId || base.ownerId === player.id) continue;
      const blocked = base.gateLocked || base.shieldUntil > now;
      if (!blocked) continue;
      const prevLocal = Catalog.worldToLocal(base.index, player.x, player.z);
      const nextLocal = Catalog.worldToLocal(base.index, nx, nz);
      const hw = Catalog.WORLD.baseWidth / 2;
      const hd = Catalog.WORLD.baseDepth / 2;
      const wasInside = Math.abs(prevLocal.x) < hw && Math.abs(prevLocal.z) < hd;
      const nowInside = Math.abs(nextLocal.x) < hw && Math.abs(nextLocal.z) < hd;
      if (!wasInside && nowInside) {
        // Push back outside
        nx = player.x;
        nz = player.z;
      }
    }

    // Earn active Speed XP while actually moving (boosted on Speed Track & Turbo Pads)
    const movedDist = Math.hypot(nx - player.x, nz - player.z);
    if (movedDist > 0.12) {
      let mult = 1.0;
      const hwHalf = Catalog.SPEED_TRACK.highwayHalfWidth || 13.5;
      if (Math.abs(nx) <= hwHalf) {
        const routes = Catalog.SPEED_TRACK.routes || [];
        for (const rt of routes) {
          if (nz >= rt.zMin && nz <= rt.zMax) {
            mult = Math.max(mult, rt.xpMult || 2.2);
          }
        }
      }
      for (const pad of Catalog.SPEED_TRACK.treadmillPos) {
        if (Math.hypot(nx - pad.x, nz - pad.z) <= 4.5) {
          mult = Math.max(mult, pad.mult);
        }
      }
      // Personal upgradeable Base Treadmill inside player's own base!
      const tmOff = Catalog.WORLD.baseTreadmillOffset || { x: 6.2, z: 6.2 };
      const tmPos = Catalog.localToWorld(player.baseIndex, tmOff.x, tmOff.z);
      if (Math.hypot(nx - tmPos.x, nz - tmPos.z) <= 3.4) {
        mult = Math.max(mult, Catalog.getBaseTreadmillMult(player.account.upgrades.treadmill || 0));
      }
      // Speed XP is now earned strictly on Treadmills & Turbo Pads via train_tick!
    }

    // Track multiplayer race lap progress
    if (room.activeRace && now < room.activeRace.endsAt) {
      const part = room.activeRace.participants.get(player.id);
      if (part && !part.finished) {
        const ang = Math.atan2(nz, nx);
        let dAng = ang - part.lastAngle;
        if (dAng > Math.PI) dAng -= Math.PI * 2;
        if (dAng < -Math.PI) dAng += Math.PI * 2;
        part.progress += Math.abs(dAng);
        part.lastAngle = ang;
        if (part.progress >= Math.PI * 1.85) {
          part.finished = true;
          const finishCount = Array.from(room.activeRace.participants.values()).filter((x) => x.finished).length;
          const speedReward = finishCount === 1 ? 260 : finishCount === 2 ? 170 : 110;
          const cashReward = finishCount === 1 ? 180 : finishCount === 2 ? 110 : 60;
          if (finishCount === 1) player.account.racesWon = (player.account.racesWon || 0) + 1;
          player.account.cash += cashReward;
          player.account.totalEarned += cashReward;
          this._awardSpeedXp(room, player, speedReward);
          this._awardXp(room, player, finishCount === 1 ? 65 : 35, 'race');
          this._sendPrivateProfile(player);
          room.broadcast({
            type: 'race_finished',
            playerId: player.id,
            playerName: player.account.displayName,
            place: finishCount,
            speedReward,
            cashReward,
          });
        }
      }
    }

    player.x = nx;
    player.z = nz;
    player.y = Math.max(0, Math.min(12, ty));
    if (Number.isFinite(trotY)) player.rotY = trotY;
    player.anim = ['idle', 'walk', 'run', 'sprint', 'jump', 'fall', 'land', 'carry', 'hit', 'recover', 'stunned'].includes(msg.anim) ? msg.anim : 'idle';
    if (player.carrying && player.anim !== 'hit' && player.anim !== 'knockdown' && player.anim !== 'recover' && player.anim !== 'stunned') player.anim = 'carry';

    // Check if player carrying an egg reached a Safe Zone!
    if (player.carrying) {
      if (player.carrying.isWild) {
        if (Catalog.isSafeZone(player.x, player.z, player.baseIndex)) {
          this._completeWildEggEscape(room, player, now);
        }
      } else {
        const local = Catalog.worldToLocal(player.baseIndex, player.x, player.z);
        if (Math.abs(local.x) < Catalog.WORLD.baseWidth / 2 - 0.5 && Math.abs(local.z) < Catalog.WORLD.baseDepth / 2 - 0.5) {
          this._completeSteal(room, player, now);
        }
      }
    }
  }

  _handleBuyEgg(room, player, msg, now) {
    const eggDef = Catalog.getEggById(msg.eggId);
    if (!eggDef) {
      player.ws.send({ type: 'error', message: 'Egg not found.' });
      return;
    }
    const reqLv = eggDef.unlockPlayerLevel || 1;
    const reqSpd = Catalog.getZoneUnlockSpeed(eggDef.zoneId);
    if ((player.account.playerLevel || 1) < reqLv || (player.account.speedLevel || 1) < reqSpd) {
      const z = Catalog.getZoneById(eggDef.zoneId);
      player.ws.send({ type: 'error', message: `Unlock ${z ? z.name : 'this zone'}: need Player Lv.${reqLv} & Speed Lv.${reqSpd}!` });
      return;
    }
    if (player.account.cash < eggDef.price) {
      player.ws.send({ type: 'error', message: `Need $${eggDef.price} for ${eggDef.name}.` });
      return;
    }

    player.account.cash -= eggDef.price;
    const eggUid = makeUid('egg');

    // Auto-place immediately if an open pedestal exists, otherwise store in inventory
    const maxSlots = Catalog.WORLD.baseStartSlots + (player.account.upgrades.slots || 0);
    const usedSlots = new Set(player.account.placedEggs.filter((e) => !e.hatched).map((e) => e.slotIndex));
    let freeSlot = -1;
    for (let i = 0; i < maxSlots; i++) {
      if (!usedSlots.has(i)) {
        freeSlot = i;
        break;
      }
    }

    let autoPlaced = false;
    if (freeSlot !== -1 && msg.autoPlace !== false) {
      const dur = Catalog.getHatchDuration(eggDef.id, player.account.upgrades.incubator || 0);
      player.account.placedEggs.push({
        uid: eggUid,
        eggId: eggDef.id,
        slotIndex: freeSlot,
        placedAt: now,
        hatchAt: now + dur * 1000,
        hatched: false,
      });
      autoPlaced = true;
    } else {
      player.account.inventoryEggs.push({
        uid: eggUid,
        eggId: eggDef.id,
        boughtAt: now,
      });
    }

    this.db.markDirty();
    this._sendPrivateProfile(player);
    player.ws.send({
      type: 'egg_bought',
      eggUid,
      eggId: eggDef.id,
      autoPlaced,
      slotIndex: freeSlot,
      cash: Math.floor(player.account.cash),
    });
  }

  _handlePlaceEgg(room, player, msg, now) {
    const invIdx = player.account.inventoryEggs.findIndex((e) => e.uid === msg.eggUid);
    if (invIdx === -1) {
      player.ws.send({ type: 'error', message: 'Egg not in your inventory.' });
      return;
    }

    const maxSlots = Catalog.WORLD.baseStartSlots + (player.account.upgrades.slots || 0);
    const usedSlots = new Set(player.account.placedEggs.filter((e) => !e.hatched).map((e) => e.slotIndex));
    let slotIndex = Number.isInteger(msg.slotIndex) ? msg.slotIndex : -1;
    if (slotIndex < 0 || slotIndex >= maxSlots || usedSlots.has(slotIndex)) {
      slotIndex = -1;
      for (let i = 0; i < maxSlots; i++) {
        if (!usedSlots.has(i)) {
          slotIndex = i;
          break;
        }
      }
    }
    if (slotIndex === -1) {
      player.ws.send({ type: 'error', message: 'No free egg pedestals! Expand your base or hatch an egg.' });
      return;
    }

    const [invEgg] = player.account.inventoryEggs.splice(invIdx, 1);
    const dur = Catalog.getHatchDuration(invEgg.eggId, player.account.upgrades.incubator || 0);
    player.account.placedEggs.push({
      uid: invEgg.uid,
      eggId: invEgg.eggId,
      slotIndex,
      placedAt: now,
      hatchAt: now + dur * 1000,
      hatched: false,
    });

    this.db.markDirty();
    this._sendPrivateProfile(player);
    room.broadcast({
      type: 'egg_placed',
      playerId: player.id,
      baseIndex: player.baseIndex,
      eggId: invEgg.eggId,
      slotIndex,
    });
  }

  _handleHatchEgg(room, player, msg, now) {
    const idx = player.account.placedEggs.findIndex((e) => e.uid === msg.eggUid);
    if (idx === -1) return;
    const egg = player.account.placedEggs[idx];
    if (egg.stolenBy) {
      player.ws.send({ type: 'error', message: 'That egg is being stolen!' });
      return;
    }
    if (now < egg.hatchAt) {
      player.ws.send({ type: 'error', message: 'Egg is not ready to hatch yet.' });
      return;
    }

    const creatureDef = Catalog.rollCreatureForEgg(egg.eggId);
    const maxSlots = Catalog.WORLD.baseStartSlots + (player.account.upgrades.slots || 0);
    const usedCreatureSlots = new Set(player.account.creatures.map((c) => c.slotIndex));
    let creatureSlot = -1;
    for (let i = 0; i < maxSlots; i++) {
      if (!usedCreatureSlots.has(i)) {
        creatureSlot = i;
        break;
      }
    }

    // Remove egg from pedestal
    player.account.placedEggs.splice(idx, 1);
    player.account.hatchesCompleted = (player.account.hatchesCompleted || 0) + 1;

    const eggDefObj = Catalog.getEggById(egg.eggId);
    const crLevel = Math.max(1, (eggDefObj && eggDefObj.level) || creatureDef.baseLevel || 1);
    const rolledSize = Catalog.rollCreatureSize();
    const rolledMut = Catalog.rollCreatureMutation();
    const creatureObj = {
      uid: makeUid('cr'),
      creatureId: creatureDef.id,
      slotIndex: creatureSlot >= 0 ? creatureSlot : player.account.creatures.length % Catalog.WORLD.maxBaseSlots,
      level: crLevel,
      sizeId: rolledSize.id,
      mutationId: rolledMut.id,
      fusionTier: 0,
      hatchedAt: now,
    };

    // If full, auto-replace only if none free? Better: keep creature in array if under maxBaseSlots or pay instant value
    let soldForOverflow = 0;
    if (creatureSlot === -1) {
      soldForOverflow = creatureDef.value;
      player.account.cash += soldForOverflow;
      player.account.totalEarned += soldForOverflow;
    } else {
      player.account.creatures.push(creatureObj);
    }

    const isNew = !player.account.discovered.includes(creatureDef.id);
    if (isNew) player.account.discovered.push(creatureDef.id);

    const xpGain = ((eggDefObj && eggDefObj.xpReward) || 25) + (isNew ? 45 : 0);
    this._awardXp(room, player, xpGain, 'hatch');
    this.db.markDirty();
    this._sendPrivateProfile(player);

    room.broadcast({
      type: 'egg_hatched',
      creatureLevel: crLevel,
      xpGain,
      playerId: player.id,
      playerName: player.account.displayName,
      baseIndex: player.baseIndex,
      eggId: egg.eggId,
      slotIndex: egg.slotIndex,
      creatureId: creatureDef.id,
      creatureName: creatureDef.name,
      rarity: creatureDef.rarity,
      income: Catalog.getCreatureIncome(creatureObj),
      sizeId: rolledSize.id,
      mutationId: rolledMut.id,
      fusionTier: 0,
      isNew,
      soldForOverflow,
    });
  }


  _handleTrainTick(room, player, msg, now) {
    if (player._lastTrainAt && now - player._lastTrainAt < 280) return;
    player._lastTrainAt = now;
    let mult = 0;
    for (const pad of Catalog.SPEED_TRACK.treadmillPos) {
      if (Math.hypot(player.x - pad.x, player.z - pad.z) <= 5.5) {
        mult = Math.max(mult, pad.mult);
      }
    }
    const tmOff = Catalog.WORLD.baseTreadmillOffset || { x: 6.2, z: 6.2 };
    const tmPos = Catalog.localToWorld(player.baseIndex, tmOff.x, tmOff.z);
    if (Math.hypot(player.x - tmPos.x, player.z - tmPos.z) <= 4.5) {
      mult = Math.max(mult, Catalog.getBaseTreadmillMult(player.account.upgrades.treadmill || 0));
    }
    if (mult <= 0) return;
    const xp = Number((10 * mult).toFixed(1));
    player.anim = player.account.speedLevel >= 20 ? 'sprint' : 'run';
    this._awardSpeedXp(room, player, xp);
  }

  _handleFuseCreatures(room, player, msg, now) {
    const targetId = msg.creatureId;
    const req = Catalog.FUSE_REQUIRED_COUNT || 3;
    const matches = player.account.creatures.filter((c) => c.creatureId === targetId);
    if (matches.length < req) {
      player.ws.send({ type: 'error', message: `Need ${req} matching creatures to fuse!` });
      return;
    }
    const chosen = matches.slice(0, req);
    const chosenUids = new Set(chosen.map((c) => c.uid));
    const slotKeep = chosen[0].slotIndex;
    const maxTier = Math.max(...chosen.map((c) => c.fusionTier || 0));
    const bestSize = chosen.map((c) => c.sizeId || 'normal').sort((a, b) =>
      Catalog.SIZES.findIndex((s) => s.id === b) - Catalog.SIZES.findIndex((s) => s.id === a)
    )[0];
    const bestMut = chosen.map((c) => c.mutationId || 'none').sort((a, b) =>
      Catalog.MUTATIONS.findIndex((m) => m.id === b) - Catalog.MUTATIONS.findIndex((m) => m.id === a)
    )[0];

    player.account.creatures = player.account.creatures.filter((c) => !chosenUids.has(c.uid));

    const def = Catalog.getCreatureById(targetId);
    const fused = {
      uid: makeUid('cr'),
      creatureId: targetId,
      slotIndex: slotKeep,
      level: Math.max(...chosen.map((c) => c.level || 1)) + 1,
      sizeId: Catalog.upgradeSizeId(bestSize),
      mutationId: Catalog.upgradeMutationId(bestMut),
      fusionTier: maxTier + 1,
      hatchedAt: now,
    };
    player.account.creatures.push(fused);

    const xpGain = 120 * (fused.fusionTier);
    this._awardXp(room, player, xpGain, 'fuse');
    this.db.markDirty();
    this._sendPrivateProfile(player);

    room.broadcast({
      type: 'creatures_fused',
      playerId: player.id,
      playerName: player.account.displayName,
      creatureId: targetId,
      creatureName: def ? def.name : targetId,
      rarity: def ? def.rarity : 'common',
      sizeId: fused.sizeId,
      mutationId: fused.mutationId,
      fusionTier: fused.fusionTier,
      income: Catalog.getCreatureIncome(fused),
      xpGain,
    });
  }

  _handleSellCreature(room, player, msg) {
    const idx = player.account.creatures.findIndex((c) => c.uid === msg.creatureUid);
    if (idx === -1) {
      player.ws.send({ type: 'error', message: 'Creature not found.' });
      return;
    }
    const [cr] = player.account.creatures.splice(idx, 1);
    const def = Catalog.getCreatureById(cr.creatureId);
    const sellPrice = def ? Math.round(def.value * 0.75) : 25;
    player.account.cash += sellPrice;
    player.account.totalEarned += sellPrice;
    this.db.markDirty();
    this._sendPrivateProfile(player);
    player.ws.send({
      type: 'toast',
      level: 'success',
      message: `Sold ${def ? def.name : 'creature'} for $${sellPrice}!`,
    });
  }

  _handleStealEgg(room, player, msg, now) {
    if (player.stunnedUntil > now) {
      player.ws.send({ type: 'error', message: 'You are stunned!' });
      return;
    }
    if (player.carrying) {
      player.ws.send({ type: 'error', message: 'You are already carrying an egg! Bring it to your base.' });
      return;
    }

    const targetOwner = room.players.get(msg.ownerId);
    if (!targetOwner || targetOwner.id === player.id) {
      player.ws.send({ type: 'error', message: 'Cannot steal from that base.' });
      return;
    }

    const targetBase = room.bases[targetOwner.baseIndex];
    if (targetBase.shieldUntil > now) {
      player.ws.send({ type: 'error', message: 'That base has an active Shield!' });
      return;
    }
    if (targetBase.gateLocked) {
      player.ws.send({ type: 'error', message: 'That base gate is locked!' });
      return;
    }

    const egg = targetOwner.account.placedEggs.find((e) => e.uid === msg.eggUid && !e.hatched && !e.stolenBy);
    if (!egg) {
      player.ws.send({ type: 'error', message: 'Egg is unavailable or already stolen.' });
      return;
    }

    const slotOffset = Catalog.WORLD.slotOffsets[egg.slotIndex] || { x: 0, z: 0 };
    const eggWorld = Catalog.localToWorld(targetOwner.baseIndex, slotOffset.x, slotOffset.z);
    if (dist2D(player.x, player.z, eggWorld.x, eggWorld.z) > Catalog.WORLD.stealRange + 1.5) {
      player.ws.send({ type: 'error', message: 'Move closer to the egg to steal it!' });
      return;
    }

    // Lock egg atomically so nobody else can grab/duplicate it
    egg.stolenBy = player.id;
    player.carrying = {
      eggUid: egg.uid,
      eggId: egg.eggId,
      fromOwnerId: targetOwner.id,
      fromBaseIndex: targetOwner.baseIndex,
      fromSlotIndex: egg.slotIndex,
      startedAt: now,
    };
    player.anim = 'carry';
    targetBase.alarmUntil = now + 10000;

    const eggDef = Catalog.getEggById(egg.eggId);
    room.broadcast({
      type: 'steal_started',
      thiefId: player.id,
      thiefName: player.account.displayName,
      ownerId: targetOwner.id,
      ownerName: targetOwner.account.displayName,
      eggId: egg.eggId,
      eggName: eggDef ? eggDef.name : 'Egg',
      rarity: eggDef ? eggDef.rarity : 'common',
      ownerBaseIndex: targetOwner.baseIndex,
    });
  }

  _handleCatchThief(room, player, msg, now) {
    let targetThief = msg.thiefId ? room.players.get(msg.thiefId) : null;
    if (!targetThief) {
      // Find closest thief carrying one of our eggs (or any thief nearby)
      let bestDist = Infinity;
      for (const p of room.players.values()) {
        if (!p.carrying || p.id === player.id) continue;
        const d = dist2D(player.x, player.z, p.x, p.z);
        if (d < bestDist) {
          bestDist = d;
          targetThief = p;
        }
      }
    }

    if (!targetThief || !targetThief.carrying || targetThief.id === player.id) {
      player.ws.send({ type: 'error', message: 'No egg thief in range.' });
      return;
    }

    if (dist2D(player.x, player.z, targetThief.x, targetThief.z) > Catalog.WORLD.catchRange + 1.0) {
      player.ws.send({ type: 'error', message: 'Get closer to catch the thief!' });
      return;
    }

    // Only the original owner (or anyone if very close) — prioritizing original owner
    if (targetThief.carrying.fromOwnerId !== player.id) {
      player.ws.send({ type: 'error', message: 'Only the egg owner can stop that thief!' });
      return;
    }

    const carriedEggId = targetThief.carrying.eggId;
    this._returnCarriedEgg(room, targetThief, 'caught');
    targetThief.stunnedUntil = now + 2200;
    targetThief.anim = 'stunned';

    player.account.stealsDefended = (player.account.stealsDefended || 0) + 1;
    const reward = 25;
    player.account.cash += reward;
    player.account.totalEarned += reward;
    this._awardXp(room, player, 40, 'catch');
    this.db.markDirty();
    this._sendPrivateProfile(player);

    room.broadcast({
      type: 'thief_caught',
      ownerId: player.id,
      ownerName: player.account.displayName,
      thiefId: targetThief.id,
      thiefName: targetThief.account.displayName,
      eggId: carriedEggId,
      reward,
    });
  }

  _returnCarriedEgg(room, thief, reason) {
    if (!thief.carrying) return;
    const { eggUid, fromOwnerId } = thief.carrying;
    thief.carrying = null;
    thief.anim = 'idle';

    const owner = room.players.get(fromOwnerId);
    if (owner) {
      const egg = owner.account.placedEggs.find((e) => e.uid === eggUid);
      if (egg) delete egg.stolenBy;
      this._sendPrivateProfile(owner);
      if (reason === 'disconnected' || reason === 'left') {
        room.broadcast({
          type: 'egg_returned',
          ownerId: owner.id,
          thiefId: thief.id,
          reason,
        });
      }
    }
    this.db.markDirty();
  }

  _completeSteal(room, thief, now) {
    if (!thief.carrying) return;
    const { eggUid, fromOwnerId, eggId } = thief.carrying;
    thief.carrying = null;
    thief.anim = 'idle';

    const owner = room.players.get(fromOwnerId);
    let transferredEgg = null;
    if (owner) {
      const idx = owner.account.placedEggs.findIndex((e) => e.uid === eggUid);
      if (idx !== -1) {
        [transferredEgg] = owner.account.placedEggs.splice(idx, 1);
        delete transferredEgg.stolenBy;
      }
    }
    if (!transferredEgg) return;

    const maxSlots = Catalog.WORLD.baseStartSlots + (thief.account.upgrades.slots || 0);
    const usedSlots = new Set(thief.account.placedEggs.filter((e) => !e.hatched).map((e) => e.slotIndex));
    let freeSlot = -1;
    for (let i = 0; i < maxSlots; i++) {
      if (!usedSlots.has(i)) {
        freeSlot = i;
        break;
      }
    }

    if (freeSlot !== -1) {
      transferredEgg.slotIndex = freeSlot;
      // Preserve remaining hatch progress (min 5s left)
      const rem = Math.max(5000, transferredEgg.hatchAt - now);
      transferredEgg.hatchAt = now + rem;
      thief.account.placedEggs.push(transferredEgg);
    } else {
      thief.account.inventoryEggs.push({
        uid: transferredEgg.uid,
        eggId: transferredEgg.eggId,
        boughtAt: now,
      });
    }

    const bonus = 40;
    thief.account.stealsCompleted = (thief.account.stealsCompleted || 0) + 1;
    thief.account.cash += bonus;
    thief.account.totalEarned += bonus;
    this._awardXp(room, thief, 75, 'steal');
    this.db.markDirty();

    this._sendPrivateProfile(thief);
    if (owner) this._sendPrivateProfile(owner);

    const eggDef = Catalog.getEggById(eggId);
    room.broadcast({
      type: 'steal_completed',
      thiefId: thief.id,
      thiefName: thief.account.displayName,
      ownerId: fromOwnerId,
      ownerName: owner ? owner.account.displayName : 'Player',
      eggId,
      eggName: eggDef ? eggDef.name : 'Egg',
      rarity: eggDef ? eggDef.rarity : 'common',
      bonus,
    });
  }

  _handlePlayerHit(room, attacker, now) {
    if (now - (attacker.lastSlapAt || 0) < 650) return;
    attacker.lastSlapAt = now;

    // Safe Zone: PvP slap is completely disabled behind the safe line
    if (attacker.z >= Catalog.WORLD.safeLineZ) {
      attacker.ws.send({ type: 'info_toast', message: '🛡 Safe Zone — you can only slap players past the line!' });
      return;
    }

    let target = null;
    let bestDist = 6.5;
    for (const p of room.players.values()) {
      if (p.id === attacker.id) continue;
      if (p.z >= Catalog.WORLD.safeLineZ) continue; // Target protected in Safe Zone
      const d = dist2D(attacker.x, attacker.z, p.x, p.z);
      if (d <= bestDist) {
        bestDist = d;
        target = p;
      }
    }

    if (!target) {
      attacker.slapAnimUntil = now + 380;
      attacker.anim = 'slap';
      // Broadcast swing miss so everyone sees the slap animation
      room.broadcast({
        type: 'player_hit',
        attackerId: attacker.id,
        attackerName: attacker.account.displayName,
        targetId: null,
        hit: false,
      });
      return;
    }

    const dx = target.x - attacker.x;
    const dz = target.z - attacker.z;
    const d = Math.hypot(dx, dz) || 1;
    // Moderate Roblox-style non-lethal slap (much softer than a monster smash!)
    const slapPower = 19.0;
    const kx = (dx / d) * slapPower;
    const kz = (dz / d) * slapPower;
    const ky = 8.8;

    let droppedInfo = null;
    if (target.carrying) {
      if (target.carrying.isWild) {
        const carriedM = room.monsters.find((x) => x.nestId === target.carrying.nestId);
        if (carriedM) {
          carriedM.droppedEgg = {
            x: Number(target.x.toFixed(2)),
            z: Number(target.z.toFixed(2)),
            dropAt: now,
            returnAt: now + 10000,
            eggId: target.carrying.eggId,
          };
          droppedInfo = { nestId: carriedM.nestId, x: carriedM.droppedEgg.x, z: carriedM.droppedEgg.z, eggId: carriedM.eggId };
        }
        target.carrying = null;
      } else {
        this._returnCarriedEgg(room, target, 'caught');
      }
    }

    target.stunnedUntil = now + 1150;
    target.knockedUntil = now + 1350;
    target.anim = 'hit';
    attacker.slapAnimUntil = now + 380;
    attacker.anim = 'slap';

    room.broadcast({
      type: 'player_hit',
      attackerId: attacker.id,
      attackerName: attacker.account.displayName,
      targetId: target.id,
      targetName: target.account.displayName,
      hit: true,
      kx: Number(kx.toFixed(2)),
      ky,
      kz: Number(kz.toFixed(2)),
      x: Number(target.x.toFixed(2)),
      z: Number(target.z.toFixed(2)),
      droppedEgg: droppedInfo,
    });
  }

  _updateSecretEvent(room, now) {
    if (!room.secretEvent) {
      room.secretEvent = { nextSpawnAt: now + 15000, active: null };
    }
    if (room.secretEvent.active) {
      if (now >= room.secretEvent.active.expiresAt) {
        const expiredZone = room.secretEvent.active.zoneName;
        room.secretEvent.active = null;
        room.secretEvent.nextSpawnAt = now + (Catalog.SECRET_DROP_INTERVAL_MS || 600000);
        room.broadcast({
          type: 'secret_egg_expired',
          zoneName: expiredZone,
          nextSpawnAt: room.secretEvent.nextSpawnAt,
        });
      }
      return;
    }
    if (now >= room.secretEvent.nextSpawnAt) {
      const z = Catalog.ZONES[Math.floor(Math.random() * Catalog.ZONES.length)] || Catalog.ZONES[0];
      const zMid = Math.round((z.zMax + z.zMin) * 0.5);
      const sx = Math.random() < 0.5 ? -8 : 8;
      const evPool = Catalog.EVENT_EGG_TYPES || [{ id: 'secret', label: 'SECRET EGG', badge: '🌟 SECRET', color: '#f472b6', beam: '#f472b6' }];
      const evType = evPool[Math.floor(Math.random() * evPool.length)];
      room.secretEvent.active = {
        id: 'sec_' + now,
        eggId: 'egg_lv_100',
        eventType: evType.id,
        label: evType.label,
        badge: evType.badge,
        color: evType.color,
        beamColor: evType.beam,
        zoneId: z.id,
        zoneName: z.name,
        zoneColor: z.color,
        x: sx,
        z: zMid,
        spawnedAt: now,
        expiresAt: now + 180000, // 3 minutes to grab it
      };
      room.broadcast({
        type: 'secret_egg_spawned',
        event: room.secretEvent.active,
      });
    }
  }

  _handleGrabSecretEgg(room, player, now) {
    if (!room.secretEvent || !room.secretEvent.active) return;
    if (player.carrying) {
      player.ws.send({ type: 'error', message: 'You are already carrying an egg!' });
      return;
    }
    const ev = room.secretEvent.active;
    if (dist2D(player.x, player.z, ev.x, ev.z) > 11.5) {
      player.ws.send({ type: 'error', message: 'Move closer to the Secret Egg!' });
      return;
    }
    player.carrying = {
      isWild: true,
      isSecretEvent: true,
      nestId: null,
      eggId: 'egg_lv_100',
      chosenEggScale: 1.9,
      sizeTag: 'SECRET ',
      grabbedAt: now,
    };
    const claimedZone = ev.zoneName;
    room.secretEvent.active = null;
    room.secretEvent.nextSpawnAt = now + (Catalog.SECRET_DROP_INTERVAL_MS || 600000);
    room.broadcast({
      type: 'secret_egg_claimed',
      playerId: player.id,
      playerName: player.account.displayName,
      zoneName: claimedZone,
      nextSpawnAt: room.secretEvent.nextSpawnAt,
    });
    this._sendPrivateProfile(player);
  }

  _handleToggleGate(room, player, now) {
    const base = room.bases[player.baseIndex];
    if (!base) return;

    if (base.gateLocked) {
      base.gateLocked = false;
      base.gateLockUntil = 0;
      room.broadcast({ type: 'gate_changed', baseIndex: base.index, ownerId: player.id, locked: false });
      return;
    }

    if (base.gateCooldownUntil > now) {
      const waitSec = Math.ceil((base.gateCooldownUntil - now) / 1000);
      player.ws.send({ type: 'error', message: `Gate lock recharging (${waitSec}s).` });
      return;
    }

    const stats = Catalog.getGateStats(player.account.upgrades.gate || 0);
    base.gateLocked = true;
    base.gateLockUntil = now + stats.lockDurationSec * 1000;
    base.gateCooldownUntil = base.gateLockUntil + stats.cooldownSec * 1000;

    // Kick any intruders out past the front gate when locking
    for (const other of room.players.values()) {
      if (other.id === player.id) continue;
      const local = Catalog.worldToLocal(base.index, other.x, other.z);
      if (Math.abs(local.x) < Catalog.WORLD.baseWidth / 2 && Math.abs(local.z) < Catalog.WORLD.baseDepth / 2) {
        if (other.carrying && other.carrying.fromOwnerId === player.id) {
          this._returnCarriedEgg(room, other, 'caught');
        }
        const outside = Catalog.localToWorld(base.index, 0, Catalog.WORLD.baseDepth / 2 + 2.8);
        other.x = outside.x;
        other.z = outside.z;
      }
    }

    room.broadcast({
      type: 'gate_changed',
      baseIndex: base.index,
      ownerId: player.id,
      locked: true,
      until: base.gateLockUntil,
    });
  }

  _handleActivateShield(room, player, now) {
    const base = room.bases[player.baseIndex];
    if (!base) return;
    if (base.shieldUntil > now) {
      player.ws.send({ type: 'error', message: 'Shield is already active!' });
      return;
    }
    if (base.shieldCooldownUntil > now) {
      const waitSec = Math.ceil((base.shieldCooldownUntil - now) / 1000);
      player.ws.send({ type: 'error', message: `Shield recharging (${waitSec}s).` });
      return;
    }

    const stats = Catalog.getShieldStats(player.account.upgrades.shield || 0);
    if (player.account.cash < stats.cost) {
      player.ws.send({ type: 'error', message: `Need $${stats.cost} to activate shield.` });
      return;
    }

    player.account.cash -= stats.cost;
    base.shieldUntil = now + stats.durationSec * 1000;
    base.shieldCooldownUntil = base.shieldUntil + stats.cooldownSec * 1000;
    this.db.markDirty();
    this._sendPrivateProfile(player);

    room.broadcast({
      type: 'shield_activated',
      baseIndex: base.index,
      ownerId: player.id,
      ownerName: player.account.displayName,
      until: base.shieldUntil,
      durationSec: stats.durationSec,
    });
  }

  _handleBuyTrail(room, player, msg) {
    const tDef = Catalog.getTrailById && Catalog.getTrailById(msg.trailId);
    if (!tDef) return;
    if (!Array.isArray(player.account.ownedTrails)) player.account.ownedTrails = [];
    if (player.account.ownedTrails.includes(tDef.id)) {
      player.account.equippedTrail = tDef.id;
      this.db.markDirty();
      this._sendPrivateProfile(player);
      return;
    }
    if (player.account.cash < tDef.cost) {
      player.ws.send({ type: 'error', message: `Need $${Catalog.formatCompact(tDef.cost)} for ${tDef.name}.` });
      return;
    }
    player.account.cash -= tDef.cost;
    player.account.ownedTrails.push(tDef.id);
    player.account.equippedTrail = tDef.id;
    this.db.markDirty();
    this._sendPrivateProfile(player);
    player.ws.send({ type: 'toast', level: 'success', message: `Equipped ${tDef.name} (${tDef.mult}x Speed)!` });
  }

  _handleEquipTrail(room, player, msg) {
    const tDef = Catalog.getTrailById && Catalog.getTrailById(msg.trailId);
    if (!tDef) return;
    if (!Array.isArray(player.account.ownedTrails) || !player.account.ownedTrails.includes(tDef.id)) return;
    player.account.equippedTrail = tDef.id;
    this.db.markDirty();
    this._sendPrivateProfile(player);
  }

  _handleBuyUpgrade(room, player, msg) {
    const upgradeId = msg.upgradeId;
    const def = Catalog.UPGRADES[upgradeId];
    if (!def) return;

    const currentLevel = player.account.upgrades[upgradeId] || 0;
    const cost = Catalog.getUpgradeCost(upgradeId, currentLevel);
    if (cost === null) {
      player.ws.send({ type: 'error', message: `${def.name} is already maxed!` });
      return;
    }
    if (player.account.cash < cost) {
      player.ws.send({ type: 'error', message: `Need $${cost} for ${def.name}.` });
      return;
    }

    player.account.cash -= cost;
    player.account.upgrades[upgradeId] = currentLevel + 1;
    this._awardXp(room, player, 30, 'upgrade');
    this.db.markDirty();
    this._sendPrivateProfile(player);
    player.ws.send({
      type: 'toast',
      level: 'success',
      message: `${def.name} upgraded to Lv.${currentLevel + 1}!`,
    });
  }

  _handleCustomizeBase(room, player, msg) {
    if (typeof msg.baseName === 'string') {
      player.account.baseName = sanitizeName(msg.baseName, player.account.baseName).slice(0, 22);
    }
    if (typeof msg.baseTheme === 'string' && Catalog.BASE_THEMES[msg.baseTheme]) {
      player.account.baseTheme = msg.baseTheme;
    }
    this.db.markDirty();
    this._sendPrivateProfile(player);
    player.ws.send({ type: 'toast', level: 'success', message: 'Base updated!' });
  }

  _handleChat(room, player, msg) {
    if (typeof msg.text !== 'string') return;
    const clean = msg.text.replace(/[<>]/g, '').trim().slice(0, 120);
    if (!clean) return;
    room.broadcast({
      type: 'chat',
      playerId: player.id,
      playerName: player.account.displayName,
      text: clean,
      at: Date.now(),
    });
  }

  _tick() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.players.size === 0) continue;
      this._updateMonsters(room, now, 0.1);
      this._updateSecretEvent(room, now);

      // Auto-unlock expired gate locks
      for (const base of room.bases) {
        if (base.gateLocked && base.gateLockUntil > 0 && now >= base.gateLockUntil) {
          base.gateLocked = false;
          base.gateLockUntil = 0;
          room.broadcast({ type: 'gate_changed', baseIndex: base.index, ownerId: base.ownerId, locked: false });
        }
      }

      // Broadcast lightweight position updates (10 Hz)
      const poses = [];
      for (const p of room.players.values()) {
        if (!p.ws || p.ws.closed) continue;
        poses.push({
          id: p.id,
          x: Number(p.x.toFixed(2)),
          y: Number(p.y.toFixed(2)),
          z: Number(p.z.toFixed(2)),
          rotY: Number(p.rotY.toFixed(2)),
          anim: p.anim,
          c: p.carrying ? p.carrying.eggId : null,
          s: p.stunnedUntil > now ? 1 : 0,
          sl: p.account.speedLevel || 1,
        });
      }
      if (poses.length > 0) {
        const monsters = room.monsters.map((m) => ({
        id: m.nestId,
        mid: m.monsterId,
        x: Number(m.x.toFixed(2)),
        z: Number(m.z.toFixed(2)),
        rotY: Number(m.rotY.toFixed(2)),
        st: m.state,
        egg: (typeof m.eggsLeft === 'number' ? m.eggsLeft : (m.eggAvailable ? 5 : 0)) > 0 ? 1 : 0,
        ec: typeof m.eggsLeft === 'number' ? m.eggsLeft : (m.eggAvailable ? 5 : 0),
        de: m.droppedEgg ? { x: m.droppedEgg.x, z: m.droppedEgg.z, eid: m.droppedEgg.eggId } : null,
      }));
      room.broadcast({ type: 'poses', t: now, p: poses, m: monsters });
      }
    }
  }

  _incomeTick() {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.players.size === 0) continue;
      for (const p of room.players.values()) {
        const inc = room._calcIncome(p);
        if (inc > 0) {
          p.account.cash += inc;
          p.account.totalEarned += inc;
          this.db.markDirty();
        }
      }
      room.broadcast(room.serializeSnapshot(now));
    }
  }
}

module.exports = { GameServer };
