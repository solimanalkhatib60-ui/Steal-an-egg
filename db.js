'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_UPGRADES = {
  slots: 0,
  gate: 0,
  shield: 0,
  alarm: 0,
  incubator: 0,
  income: 0,
};

function sanitizeName(raw, fallback = 'HatchPlayer') {
  if (typeof raw !== 'string') return fallback;
  const cleaned = raw.replace(/[^a-zA-Z0-9 _\-'.]/g, '').trim().slice(0, 18);
  return cleaned.length >= 2 ? cleaned : fallback;
}

class GameDB {
  constructor(dbPath) {
    this.dbPath = path.resolve(dbPath || path.join(process.cwd(), 'data', 'hatch-and-snatch-db.json'));
    this.accounts = {};
    this._dirty = false;
    this._load();
  }

  _load() {
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.accounts === 'object') {
          this.accounts = parsed.accounts;
        }
      }
    } catch (err) {
      console.error('[DB] Failed to load DB, starting fresh:', err.message);
      this.accounts = {};
    }
  }

  markDirty() {
    this._dirty = true;
  }

  saveSync() {
    if (!this._dirty) return;
    try {
      const dir = path.dirname(this.dbPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tmpPath = this.dbPath + '.tmp';
      const payload = JSON.stringify({ version: 2, updatedAt: Date.now(), accounts: this.accounts }, null, 2);
      fs.writeFileSync(tmpPath, payload, 'utf8');
      fs.renameSync(tmpPath, this.dbPath);
      this._dirty = false;
    } catch (err) {
      console.error('[DB] Failed to save DB:', err.message);
    }
  }

  getOrCreateAccount(token, displayName) {
    let acc = token && typeof token === 'string' ? this.accounts[token] : null;
    if (!acc) {
      const newToken = token && typeof token === 'string' && token.length >= 16 && token.length <= 64
        ? token
        : crypto.randomBytes(18).toString('hex');
      const playerId = 'p_' + crypto.randomBytes(6).toString('hex');
      const cleanName = sanitizeName(displayName, 'Player' + Math.floor(100 + Math.random() * 900));
      acc = {
        token: newToken,
        playerId,
        displayName: cleanName,
        cash: 150,
        totalEarned: 0,
        playerLevel: 1,
        xp: 0,
        speedLevel: 1,
        speedXp: 0,
        racesWon: 0,
        stealsCompleted: 0,
        stealsDefended: 0,
        hatchesCompleted: 0,
        baseName: `${cleanName}'s Nest`,
        baseTheme: 'emerald',
        upgrades: { ...DEFAULT_UPGRADES },
        inventoryEggs: [],
        placedEggs: [],
        creatures: [],
        discovered: [],
        createdAt: Date.now(),
        updatedAt: Date.now(),
      };
      this.accounts[newToken] = acc;
      this.markDirty();
    } else if (displayName) {
      const cleanName = sanitizeName(displayName, acc.displayName);
      if (cleanName && cleanName !== acc.displayName) {
        acc.displayName = cleanName;
        this.markDirty();
      }
    }

    acc.upgrades = { ...DEFAULT_UPGRADES, ...(acc.upgrades || {}) };
    if (!Array.isArray(acc.inventoryEggs)) acc.inventoryEggs = [];
    if (!Array.isArray(acc.placedEggs)) acc.placedEggs = [];
    if (!Array.isArray(acc.creatures)) acc.creatures = [];
    if (!Array.isArray(acc.discovered)) acc.discovered = [];
    if (typeof acc.cash !== 'number' || Number.isNaN(acc.cash)) acc.cash = 150;
    if (typeof acc.totalEarned !== 'number' || Number.isNaN(acc.totalEarned)) acc.totalEarned = 0;
    if (typeof acc.playerLevel !== 'number' || acc.playerLevel < 1) acc.playerLevel = 1;
    if (typeof acc.xp !== 'number' || acc.xp < 0) acc.xp = 0;
    if (typeof acc.speedLevel !== 'number' || acc.speedLevel < 1) acc.speedLevel = 1;
    if (typeof acc.speedXp !== 'number' || acc.speedXp < 0) acc.speedXp = 0;
    if (typeof acc.racesWon !== 'number') acc.racesWon = 0;

    return acc;
  }

  getGlobalLeaderboard(limit = 20) {
    return Object.values(this.accounts)
      .map((a) => ({
        playerId: a.playerId,
        displayName: a.displayName,
        playerLevel: a.playerLevel || 1,
        speedLevel: a.speedLevel || 1,
        racesWon: a.racesWon || 0,
        cash: Math.floor(a.cash),
        totalEarned: Math.floor(a.totalEarned),
        creaturesCount: a.creatures.length,
        discoveredCount: a.discovered.length,
        stealsCompleted: a.stealsCompleted || 0,
      }))
      .sort((a, b) => b.totalEarned - a.totalEarned || b.playerLevel - a.playerLevel)
      .slice(0, limit);
  }
}

module.exports = { GameDB, sanitizeName };
