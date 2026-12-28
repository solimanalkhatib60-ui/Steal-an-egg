(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.GameCatalog = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const RARITIES = {
    common:    { id: 'common',    label: 'Common',    order: 1, color: '#cbd5e1', bg: '#334155', glow: '#e2e8f0', fxTier: 0 },
    uncommon:  { id: 'uncommon',  label: 'Uncommon',  order: 2, color: '#4ade80', bg: '#065f46', glow: '#86efac', fxTier: 1 },
    rare:      { id: 'rare',      label: 'Rare',      order: 3, color: '#38bdf8', bg: '#075985', glow: '#7dd3fc', fxTier: 2 },
    epic:      { id: 'epic',      label: 'Epic',      order: 4, color: '#c084fc', bg: '#581c87', glow: '#e9d5ff', fxTier: 3 },
    legendary: { id: 'legendary', label: 'Legendary', order: 5, color: '#fbbf24', bg: '#78350f', glow: '#fde68a', fxTier: 4 },
    mythical:  { id: 'mythical',  label: 'Mythical',  order: 6, color: '#fb7185', bg: '#881337', glow: '#fecdd3', fxTier: 5 },
    secret:    { id: 'secret',    label: 'Secret',    order: 7, color: '#2dd4bf', bg: '#134e4a', glow: '#99f6e4', fxTier: 6 },
  };

  // 6 Unlockable Worlds / Zones tied to Player Level
  const ZONES = [
    { id: 'forest', name: 'Forest', unlockLevel: 1, unlockSpeedLevel: 1, eggLevelMin: 1, eggLevelMax: 3, zMin: -90, zMax: 205, color: '#22c55e', accent: '#4ade80', desc: 'Forest biome in Steal An Egg.' },
    { id: 'lake', name: 'Lake', unlockLevel: 3, unlockSpeedLevel: 15, eggLevelMin: 3, eggLevelMax: 5, zMin: -384, zMax: -90, color: '#0ea5e9', accent: '#38bdf8', desc: 'Lake biome in Steal An Egg.' },
    { id: 'desert', name: 'Desert', unlockLevel: 5, unlockSpeedLevel: 29, eggLevelMin: 5, eggLevelMax: 7, zMin: -678, zMax: -384, color: '#eab308', accent: '#fde047', desc: 'Desert biome in Steal An Egg.' },
    { id: 'jungle', name: 'Jungle', unlockLevel: 7, unlockSpeedLevel: 43, eggLevelMin: 7, eggLevelMax: 9, zMin: -973, zMax: -678, color: '#15803d', accent: '#4ade80', desc: 'Jungle biome in Steal An Egg.' },
    { id: 'snow', name: 'Snow', unlockLevel: 9, unlockSpeedLevel: 57, eggLevelMin: 9, eggLevelMax: 11, zMin: -1268, zMax: -973, color: '#bae6fd', accent: '#e0f2fe', desc: 'Snow biome in Steal An Egg.' },
    { id: 'volcano', name: 'Volcano', unlockLevel: 11, unlockSpeedLevel: 71, eggLevelMin: 11, eggLevelMax: 13, zMin: -1562, zMax: -1268, color: '#ea580c', accent: '#fb923c', desc: 'Volcano biome in Steal An Egg.' },
    { id: 'abyss_ocean', name: 'Abyss Ocean', unlockLevel: 13, unlockSpeedLevel: 85, eggLevelMin: 13, eggLevelMax: 15, zMin: -1856, zMax: -1562, color: '#0369a1', accent: '#06b6d4', desc: 'Abyss Ocean biome in Steal An Egg.' },
    { id: 'prehistoric', name: 'Prehistoric', unlockLevel: 15, unlockSpeedLevel: 99, eggLevelMin: 15, eggLevelMax: 17, zMin: -2151, zMax: -1856, color: '#65a30d', accent: '#a3e635', desc: 'Prehistoric biome in Steal An Egg.' },
    { id: 'stormlands', name: 'Stormlands', unlockLevel: 17, unlockSpeedLevel: 113, eggLevelMin: 17, eggLevelMax: 19, zMin: -2446, zMax: -2151, color: '#4f46e5', accent: '#818cf8', desc: 'Stormlands biome in Steal An Egg.' },
    { id: 'cosmic', name: 'Cosmic', unlockLevel: 19, unlockSpeedLevel: 127, eggLevelMin: 19, eggLevelMax: 21, zMin: -2740, zMax: -2446, color: '#7c3aed', accent: '#c084fc', desc: 'Cosmic biome in Steal An Egg.' },
    { id: 'cherry_blossom', name: 'Cherry Blossom', unlockLevel: 21, unlockSpeedLevel: 141, eggLevelMin: 21, eggLevelMax: 23, zMin: -3034, zMax: -2740, color: '#f472b6', accent: '#fbcfe8', desc: 'Cherry Blossom biome in Steal An Egg.' },
    { id: 'titan_temple', name: 'Titan Temple', unlockLevel: 23, unlockSpeedLevel: 155, eggLevelMin: 23, eggLevelMax: 25, zMin: -3329, zMax: -3034, color: '#d97706', accent: '#fbbf24', desc: 'Titan Temple biome in Steal An Egg.' },
    { id: 'angels_demons', name: 'Angels & Demons', unlockLevel: 25, unlockSpeedLevel: 169, eggLevelMin: 25, eggLevelMax: 27, zMin: -3624, zMax: -3329, color: '#e11d48', accent: '#fef08a', desc: 'Angels & Demons biome in Steal An Egg.' },
    { id: 'enchanted_forest', name: 'Enchanted Forest', unlockLevel: 27, unlockSpeedLevel: 183, eggLevelMin: 27, eggLevelMax: 29, zMin: -3918, zMax: -3624, color: '#10b981', accent: '#6ee7b7', desc: 'Enchanted Forest biome in Steal An Egg.' },
    { id: 'alien_planet', name: 'Alien Planet', unlockLevel: 29, unlockSpeedLevel: 197, eggLevelMin: 29, eggLevelMax: 31, zMin: -4212, zMax: -3918, color: '#14b8a6', accent: '#5eead4', desc: 'Alien Planet biome in Steal An Egg.' },
    { id: 'coral_cove', name: 'Coral Cove', unlockLevel: 31, unlockSpeedLevel: 211, eggLevelMin: 31, eggLevelMax: 33, zMin: -4507, zMax: -4212, color: '#f43f5e', accent: '#fda4af', desc: 'Coral Cove biome in Steal An Egg.' },
    { id: 'bamboo_vale', name: 'Bamboo Vale', unlockLevel: 33, unlockSpeedLevel: 225, eggLevelMin: 33, eggLevelMax: 35, zMin: -4802, zMax: -4507, color: '#4d7c0f', accent: '#bef264', desc: 'Bamboo Vale biome in Steal An Egg.' },
    { id: 'amber_canyon', name: 'Amber Canyon', unlockLevel: 35, unlockSpeedLevel: 239, eggLevelMin: 35, eggLevelMax: 37, zMin: -5096, zMax: -4802, color: '#b45309', accent: '#fcd34d', desc: 'Amber Canyon biome in Steal An Egg.' },
    { id: 'frost_peaks', name: 'Frost Peaks', unlockLevel: 37, unlockSpeedLevel: 253, eggLevelMin: 37, eggLevelMax: 39, zMin: -5390, zMax: -5096, color: '#0284c7', accent: '#7dd3fc', desc: 'Frost Peaks biome in Steal An Egg.' },
    { id: 'magma_core', name: 'Magma Core', unlockLevel: 39, unlockSpeedLevel: 267, eggLevelMin: 39, eggLevelMax: 41, zMin: -5685, zMax: -5390, color: '#b91c1c', accent: '#f87171', desc: 'Magma Core biome in Steal An Egg.' },
    { id: 'sunken_ruins', name: 'Sunken Ruins', unlockLevel: 41, unlockSpeedLevel: 281, eggLevelMin: 41, eggLevelMax: 43, zMin: -5980, zMax: -5685, color: '#0e7490', accent: '#67e8f9', desc: 'Sunken Ruins biome in Steal An Egg.' },
    { id: 'dino_valley', name: 'Dino Valley', unlockLevel: 43, unlockSpeedLevel: 295, eggLevelMin: 43, eggLevelMax: 45, zMin: -6274, zMax: -5980, color: '#3f6212', accent: '#a3e635', desc: 'Dino Valley biome in Steal An Egg.' },
    { id: 'thunder_ridge', name: 'Thunder Ridge', unlockLevel: 45, unlockSpeedLevel: 309, eggLevelMin: 45, eggLevelMax: 47, zMin: -6568, zMax: -6274, color: '#4338ca', accent: '#a5b4fc', desc: 'Thunder Ridge biome in Steal An Egg.' },
    { id: 'starlight_bay', name: 'Starlight Bay', unlockLevel: 47, unlockSpeedLevel: 323, eggLevelMin: 47, eggLevelMax: 49, zMin: -6863, zMax: -6568, color: '#6d28d9', accent: '#d8b4fe', desc: 'Starlight Bay biome in Steal An Egg.' },
    { id: 'sakura_shrine', name: 'Sakura Shrine', unlockLevel: 49, unlockSpeedLevel: 337, eggLevelMin: 49, eggLevelMax: 51, zMin: -7158, zMax: -6863, color: '#db2777', accent: '#f9a8d4', desc: 'Sakura Shrine biome in Steal An Egg.' },
    { id: 'golden_ruins', name: 'Golden Ruins', unlockLevel: 51, unlockSpeedLevel: 351, eggLevelMin: 52, eggLevelMax: 54, zMin: -7452, zMax: -7158, color: '#ca8a04', accent: '#fde047', desc: 'Golden Ruins biome in Steal An Egg.' },
    { id: 'heaven_gate', name: 'Heaven Gate', unlockLevel: 53, unlockSpeedLevel: 365, eggLevelMin: 54, eggLevelMax: 56, zMin: -7746, zMax: -7452, color: '#f59e0b', accent: '#fef9c3', desc: 'Heaven Gate biome in Steal An Egg.' },
    { id: 'inferno_pit', name: 'Inferno Pit', unlockLevel: 55, unlockSpeedLevel: 379, eggLevelMin: 56, eggLevelMax: 58, zMin: -8041, zMax: -7746, color: '#991b1b', accent: '#fb923c', desc: 'Inferno Pit biome in Steal An Egg.' },
    { id: 'mystic_grove', name: 'Mystic Grove', unlockLevel: 57, unlockSpeedLevel: 393, eggLevelMin: 58, eggLevelMax: 60, zMin: -8336, zMax: -8041, color: '#059669', accent: '#a7f3d0', desc: 'Mystic Grove biome in Steal An Egg.' },
    { id: 'nebula_rift', name: 'Nebula Rift', unlockLevel: 59, unlockSpeedLevel: 407, eggLevelMin: 60, eggLevelMax: 62, zMin: -8630, zMax: -8336, color: '#9333ea', accent: '#e879f9', desc: 'Nebula Rift biome in Steal An Egg.' },
    { id: 'crystal_caves', name: 'Crystal Caves', unlockLevel: 61, unlockSpeedLevel: 421, eggLevelMin: 62, eggLevelMax: 64, zMin: -8924, zMax: -8630, color: '#0891b2', accent: '#a5f3fc', desc: 'Crystal Caves biome in Steal An Egg.' },
    { id: 'emerald_spire', name: 'Emerald Spire', unlockLevel: 63, unlockSpeedLevel: 435, eggLevelMin: 64, eggLevelMax: 66, zMin: -9219, zMax: -8924, color: '#047857', accent: '#34d399', desc: 'Emerald Spire biome in Steal An Egg.' },
    { id: 'crimson_waste', name: 'Crimson Waste', unlockLevel: 65, unlockSpeedLevel: 449, eggLevelMin: 66, eggLevelMax: 68, zMin: -9514, zMax: -9219, color: '#881337', accent: '#fb7185', desc: 'Crimson Waste biome in Steal An Egg.' },
    { id: 'aurora_ice', name: 'Aurora Ice', unlockLevel: 67, unlockSpeedLevel: 463, eggLevelMin: 68, eggLevelMax: 70, zMin: -9808, zMax: -9514, color: '#0d9488', accent: '#99f6e4', desc: 'Aurora Ice biome in Steal An Egg.' },
    { id: 'obsidian_gate', name: 'Obsidian Gate', unlockLevel: 69, unlockSpeedLevel: 477, eggLevelMin: 70, eggLevelMax: 72, zMin: -10102, zMax: -9808, color: '#334155', accent: '#94a3b8', desc: 'Obsidian Gate biome in Steal An Egg.' },
    { id: 'plasma_zone', name: 'Plasma Zone', unlockLevel: 71, unlockSpeedLevel: 491, eggLevelMin: 72, eggLevelMax: 74, zMin: -10397, zMax: -10102, color: '#7e22ce', accent: '#f0abfc', desc: 'Plasma Zone biome in Steal An Egg.' },
    { id: 'sunfire_oasis', name: 'Sunfire Oasis', unlockLevel: 73, unlockSpeedLevel: 505, eggLevelMin: 74, eggLevelMax: 76, zMin: -10692, zMax: -10397, color: '#d97706', accent: '#fde68a', desc: 'Sunfire Oasis biome in Steal An Egg.' },
    { id: 'glacial_arch', name: 'Glacial Arch', unlockLevel: 75, unlockSpeedLevel: 519, eggLevelMin: 76, eggLevelMax: 78, zMin: -10986, zMax: -10692, color: '#0369a1', accent: '#bae6fd', desc: 'Glacial Arch biome in Steal An Egg.' },
    { id: 'neon_grid', name: 'Neon Grid', unlockLevel: 77, unlockSpeedLevel: 533, eggLevelMin: 78, eggLevelMax: 80, zMin: -11280, zMax: -10986, color: '#06b6d4', accent: '#67e8f9', desc: 'Neon Grid biome in Steal An Egg.' },
    { id: 'prism_garden', name: 'Prism Garden', unlockLevel: 79, unlockSpeedLevel: 547, eggLevelMin: 80, eggLevelMax: 82, zMin: -11575, zMax: -11280, color: '#ec4899', accent: '#f9a8d4', desc: 'Prism Garden biome in Steal An Egg.' },
    { id: 'shadow_realm', name: 'Shadow Realm', unlockLevel: 81, unlockSpeedLevel: 561, eggLevelMin: 82, eggLevelMax: 84, zMin: -11870, zMax: -11575, color: '#312e81', accent: '#818cf8', desc: 'Shadow Realm biome in Steal An Egg.' },
    { id: 'solar_flare', name: 'Solar Flare', unlockLevel: 83, unlockSpeedLevel: 575, eggLevelMin: 84, eggLevelMax: 86, zMin: -12164, zMax: -11870, color: '#ea580c', accent: '#fde047', desc: 'Solar Flare biome in Steal An Egg.' },
    { id: 'void_edge', name: 'Void Edge', unlockLevel: 85, unlockSpeedLevel: 589, eggLevelMin: 86, eggLevelMax: 88, zMin: -12458, zMax: -12164, color: '#1e1b4b', accent: '#c084fc', desc: 'Void Edge biome in Steal An Egg.' },
    { id: 'lunar_crown', name: 'Lunar Crown', unlockLevel: 87, unlockSpeedLevel: 603, eggLevelMin: 88, eggLevelMax: 90, zMin: -12753, zMax: -12458, color: '#475569', accent: '#e2e8f0', desc: 'Lunar Crown biome in Steal An Egg.' },
    { id: 'comet_trail', name: 'Comet Trail', unlockLevel: 89, unlockSpeedLevel: 617, eggLevelMin: 90, eggLevelMax: 92, zMin: -13048, zMax: -12753, color: '#2563eb', accent: '#93c5fd', desc: 'Comet Trail biome in Steal An Egg.' },
    { id: 'astral_hall', name: 'Astral Hall', unlockLevel: 91, unlockSpeedLevel: 631, eggLevelMin: 92, eggLevelMax: 94, zMin: -13342, zMax: -13048, color: '#581c87', accent: '#e879f9', desc: 'Astral Hall biome in Steal An Egg.' },
    { id: 'galaxy_core', name: 'Galaxy Core', unlockLevel: 93, unlockSpeedLevel: 645, eggLevelMin: 94, eggLevelMax: 96, zMin: -13636, zMax: -13342, color: '#1d4ed8', accent: '#38bdf8', desc: 'Galaxy Core biome in Steal An Egg.' },
    { id: 'omega_vault', name: 'Omega Vault', unlockLevel: 95, unlockSpeedLevel: 659, eggLevelMin: 96, eggLevelMax: 98, zMin: -13931, zMax: -13636, color: '#0f766e', accent: '#2dd4bf', desc: 'Omega Vault biome in Steal An Egg.' },
    { id: 'divine_sanctum', name: 'Divine Sanctum', unlockLevel: 97, unlockSpeedLevel: 673, eggLevelMin: 98, eggLevelMax: 100, zMin: -14226, zMax: -13931, color: '#a16207', accent: '#fef08a', desc: 'Divine Sanctum biome in Steal An Egg.' },
    { id: 'eternal_apex', name: 'Eternal Apex', unlockLevel: 99, unlockSpeedLevel: 687, eggLevelMin: 100, eggLevelMax: 100, zMin: -14520, zMax: -14226, color: '#9f1239', accent: '#fde047', desc: 'Eternal Apex biome in Steal An Egg.' },
  ];


  // === 1000+ SPEED TRAINING & RUNNING PROGRESSION ===
  const SPEED_MAX_LEVEL = 1000;
  const SPEED_BASE = 14.5;
  const SPEED_CAP = 320.0;

  function getSpeedForLevel(lvl) {
    var L = Math.max(1, Math.min(SPEED_MAX_LEVEL, Math.floor(lvl || 1)));
    var t = (L - 1) / (SPEED_MAX_LEVEL - 1);
    // Responsive square-root curve: big noticeable jumps in Lv.1-100, smooth cap at 50!
    return Number((SPEED_BASE + (SPEED_CAP - SPEED_BASE) * Math.pow(t, 0.48)).toFixed(2));
  }

  function getSpeedXpForNextLevel(lvl) {
    var L = Math.max(1, Math.floor(lvl || 1));
    // Fast, satisfying level-ups while walking/running down the corridor!
    return Math.round(32 + (L - 1) * 11.0 + Math.pow(L - 1, 1.32) * 1.15);
  }

  const SPEED_TRAILS = [
    { minLevel: 1,    name: 'Fresh Breeze',       color: '#7dd3fc' },
    { minLevel: 10,   name: 'Sprint Spark',       color: '#38bdf8' },
    { minLevel: 25,   name: 'Wind Dash',          color: '#34d399' },
    { minLevel: 50,   name: 'Amber Blitz',        color: '#fbbf24' },
    { minLevel: 100,  name: 'Blaze Runner',       color: '#f97316' },
    { minLevel: 250,  name: 'Stormbreaker',       color: '#a855f7' },
    { minLevel: 500,  name: 'Prism Comet',        color: '#ec4899' },
    { minLevel: 1000, name: 'Astral Hyper-Nova',  color: '#2dd4bf' },
  ];

  function _displaySpeedBase(lv) {
    var L = Math.max(1, Number(lv) || 1);
    // Smooth, steady progression — no sudden jump to 1M+!
    return 15 * Math.pow(1.045, L - 1) + (L - 1) * 55;
  }

  function getDisplaySpeedNumber(speedLevel, speedXp) {
    var L = Math.max(1, Number(speedLevel) || 1);
    var xp = Math.max(0, Number(speedXp) || 0);
    var cur = _displaySpeedBase(L);
    var nxt = _displaySpeedBase(L + 1);
    var req = Math.max(1, getSpeedXpForNextLevel(L));
    var frac = Math.max(0, Math.min(0.999, xp / req));
    // Strictly monotonic interpolation: NEVER drops when leveling up!
    return Math.round(cur + (nxt - cur) * frac);
  }

  function formatDisplaySpeed(speedLevel, speedXp) {
    return formatCompact(getDisplaySpeedNumber(speedLevel, speedXp));
  }

  function getSpeedTrailForLevel(speedLevel) {
    var lv = Math.max(1, speedLevel || 1);
    var best = null;
    for (var i = 0; i < SPEED_TRAILS.length; i++) {
      if (lv >= SPEED_TRAILS[i].minLevel) best = SPEED_TRAILS[i];
    }
    return best;
  }

  // Dedicated Training Pads & Race Track
  const SPEED_TRACK = {
    radius: 46,
    width: 24,
    xpPerSecBase: 8,
    trackXpMult: 2.5,
    highwayHalfWidth: 13.5,
    routes: [
      { id: 'starter',    name: 'Safe Avenue Lane',   zMin: 205,   zMax: 360,   xpMult: 2.2, color: '#475569', minSpeedLevel: 1 },
      { id: 'highway',    name: 'Mid Biome Highway',  zMin: -2500, zMax: 205,   xpMult: 3.5, color: '#475569', minSpeedLevel: 10 },
      { id: 'expedition', name: 'Deep Apex Runway',   zMin: -13280, zMax: -2500, xpMult: 7.5, color: '#475569', minSpeedLevel: 35 },
    ],
    treadmillPos: [
      { x: 0, z: 278, mult: 2.5, label: 'EVENT TREADMILL 2.5x', isTimedEvent: true, onMs: 300000, offMs: 900000 },
    ],
  };

  function getZoneUnlockSpeed(zoneId) {
    var map = { meadow: 1, coral: 15, ember: 45, frost: 100, sky: 200, astral: 350 };
    return map[zoneId] || 1;
  }

  // Tag all 50 biomes into 2 Worlds (25 biomes each) for weak-device performance & clear progression!
  const WORLD2_BORDER_Z = ZONES[24] ? ZONES[24].zMin : -7158;
  const WORLD_LEVELS = [
    { id: 1, name: 'World 1', biomes: '1–25', zMax: 205, zMin: WORLD2_BORDER_Z, unlockDisplaySpeed: 0, maxMonsterDisplaySpeed: 5e14 },
    { id: 2, name: 'World 2', biomes: '26–50', zMax: WORLD2_BORDER_Z, zMin: -14520, unlockDisplaySpeed: 5e14, maxMonsterDisplaySpeed: 1e22 },
  ];
  ZONES.forEach(function (z, idx) {
    z.world = idx < 25 ? 1 : 2;
  });

    // Clean readable number formatter (never cluttered digits)
  function formatCompact(n) {
    var num = Number(n) || 0;
    var abs = Math.abs(num);
    if (abs >= 1e21) return (num / 1e21).toFixed(2).replace(/\.00$/, '') + 'Sx';
    if (abs >= 1e18) return (num / 1e18).toFixed(2).replace(/\.00$/, '') + 'Qi';
    if (abs >= 1e15) return (num / 1e15).toFixed(2).replace(/\.00$/, '') + 'Qa';
    if (abs >= 1e12) return (num / 1e12).toFixed(2).replace(/\.00$/, '') + 'T';
    if (abs >= 1e9) return (num / 1e9).toFixed(2).replace(/\.00$/, '') + 'B';
    if (abs >= 1e6) return (num / 1e6).toFixed(2).replace(/\.00$/, '') + 'M';
    if (abs >= 1e4) return (num / 1e3).toFixed(1).replace(/\.0$/, '') + 'K';
    return Math.round(num).toLocaleString();
  }

  // Player XP & Level system (100+ expandable levels)
  function getXpForNextLevel(level) {
    var lv = Math.max(1, Math.floor(level || 1));
    return Math.round(160 + Math.pow(lv, 1.62) * 55);
  }

  function getPlayerLevelReward(level) {
    var lv = Math.max(1, Math.floor(level || 1));
    var zoneUnlocked = ZONES.find(function (z) { return z.unlockLevel === lv; }) || null;
    var cashBonus = Math.round(50 + lv * lv * 18);
    return {
      level: lv,
      cashBonus: cashBonus,
      zoneUnlocked: zoneUnlocked ? zoneUnlocked.name : null,
      zoneId: zoneUnlocked ? zoneUnlocked.id : null,
    };
  }

  function getUnlockedZonesForLevel(playerLevel) {
    var lv = Math.max(1, playerLevel || 1);
    return ZONES.filter(function (z) { return lv >= z.unlockLevel; });
  }

  function getZoneAtZ(z) {
    if (z >= WORLD.safeLineZ) return { id: 'safe', name: 'Safe Zone', color: '#4ade80', icon: '🛡' };
    for (var i = 0; i < ZONES.length; i++) {
      if (z <= ZONES[i].zMax && z >= ZONES[i].zMin) return ZONES[i];
    }
    return ZONES[ZONES.length - 1] || ZONES[0];
  }

  function getZoneById(zoneId) {
    return ZONES.find(function (z) { return z.id === zoneId; }) || ZONES[0];
  }

  function getZoneForEggLevel(eggLevel) {
    for (var i = ZONES.length - 1; i >= 0; i--) {
      if (eggLevel >= ZONES[i].eggLevelMin) return ZONES[i];
    }
    return ZONES[0];
  }

  // 12 Distinct Stylized 3D Anatomical Families
  // Each family has unique head, body, snout/beak, legs/fins/wings, tail, texture, & animation rig!
  const FAMILIES = [
    'fox_canine',       // Long muzzle, fluffy big tail, tall pointed ears, slim agile legs
    'feline_panther',   // Sleek arched back, tufted ears, whiskers/fangs, curled whip tail
    'bird_raptor',      // Hooked beak, layered fanned wings, crest feathers, talons, fan tail
    'dragon_wyvern',    // Long neck, horned crest, bat wings, armored belly plates, spiked tail
    'turtle_beetle',    // Sculpted dome shell with hex plates, stout legs, horned snout
    'serpent_eel',      // S-curved multi-segment body, flared hood/fins, sleek horned head
    'golem_titan',      // Broad shoulder pauldrons, glowing rune core, heavy fists, floating shards
    'jelly_aqua',       // Translucent ribbed bell cap, glowing core, flowing ribbon tentacles
    'griffin_sphinx',   // Lion haunches, regal feathered mantle, avian/royal head, spread wings
    'deer_stag',        // Graceful tall legs, branching antlers, neck ruff, slender leaping body
    'moth_fairy',       // Plush segmented thorax, huge patterned twin wings, feathery antennae
    'celestial_seraph', // Haloed sovereign, layered floating prism wings, crowned mask, energy rings
  ];

  // 108 Genuinely Different Original 3D Creatures (12 families × 9 distinct species!)
  const SPECIES_TABLE = [
    // family, prefix, names[9], palettes[9], anims
    ['fox_canine', 'fx', [
      'Clover Pup', 'Copper Kit', 'Tide Hound', 'Moss Jackal', 'Ember Fox',
      'Frost Vixen', 'Sakura Kitsune', 'Solar Fenrir', 'Astral Nine-Tail'
    ], [
      ['#e2e8f0', '#94a3b8', '#4ade80'], ['#ea580c', '#fff7ed', '#fbbf24'], ['#0ea5e9', '#bae6fd', '#f8fafc'],
      ['#15803d', '#86efac', '#facc15'], ['#dc2626', '#fb923c', '#fef08a'], ['#7dd3fc', '#f0f9ff', '#0284c7'],
      ['#f472b6', '#fff1f2', '#fbbf24'], ['#f59e0b', '#fef3c7', '#ef4444'], ['#2dd4bf', '#312e81', '#fef08a']
    ], 'prowl'],

    ['feline_panther', 'fl', [
      'Pebble Lynx', 'Amber Ocelot', 'Reef Tiger', 'Fern Cougar', 'Magma Panther',
      'Glacier Leopard', 'Dusk Jaguar', 'Crown Lion', 'Void Saber'
    ], [
      ['#d6d3d1', '#78716c', '#fbbf24'], ['#f59e0b', '#78350f', '#fef08a'], ['#22d3ee', '#0e7490', '#fda4af'],
      ['#22c55e', '#14532d', '#fde047'], ['#7f1d1d', '#f97316', '#fde68a'], ['#bae6fd', '#0369a1', '#ffffff'],
      ['#6d28d9', '#1e1b4b', '#e879f9'], ['#fbbf24', '#b45309', '#fffbeb'], ['#0f172a', '#2dd4bf', '#f43f5e']
    ], 'prowl'],

    ['bird_raptor', 'br', [
      'Meadow Finch', 'Coral Macaw', 'Lagoon Heron', 'Bramble Owl', 'Cinder Hawk',
      'Boreal Falcon', 'Storm Thunderbird', 'Solaris Phoenix', 'Aether Roc'
    ], [
      ['#fde047', '#f59e0b', '#22c55e'], ['#fb7185', '#38bdf8', '#fef08a'], ['#06b6d4', '#e0f2fe', '#f43f5e'],
      ['#854d0e', '#a3e635', '#fef3c7'], ['#ef4444', '#7f1d1d', '#facc15'], ['#e0f2fe', '#0284c7', '#1e3a8a'],
      ['#3b82f6', '#1e1b4b', '#fde047'], ['#f97316', '#fbbf24', '#fff1f2'], ['#99f6e4', '#312e81', '#fbbf24']
    ], 'flap'],

    ['dragon_wyvern', 'dr', [
      'Sprout Drake', 'Tide Wyvern', 'Jade Scale', 'Iron Gargoyle', 'Pyre Wyrm',
      'Rime Dragon', 'Amethyst Wyvern', 'Chrono Drake', 'Infinity Wyrm'
    ], [
      ['#4ade80', '#166534', '#fef08a'], ['#0ea5e9', '#0369a1', '#67e8f9'], ['#10b981', '#064e3b', '#fde047'],
      ['#64748b', '#334155', '#fb923c'], ['#dc2626', '#7f1d1d', '#fde047'], ['#7dd3fc', '#075985', '#f0f9ff'],
      ['#9333ea', '#3b0764', '#f5d0fe'], ['#e2e8f0', '#b45309', '#38bdf8'], ['#f8fafc', '#14b8a6', '#ec4899']
    ], 'glide'],

    ['turtle_beetle', 'tb', [
      'Moss Shell', 'Sandy Tortoise', 'Kelp Snapper', 'Copper Scarab', 'Basalt Shell',
      'Crystal Terrapin', 'Rune Goliath', 'Obsidian Titan', 'Omega Shellback'
    ], [
      ['#84cc16', '#3f6212', '#fef08a'], ['#fcd34d', '#92400e', '#e7e5e4'], ['#2dd4bf', '#115e59', '#facc15'],
      ['#b45309', '#451a03', '#38bdf8'], ['#44403c', '#ea580c', '#fde047'], ['#38bdf8', '#0c4a6e', '#e0f2fe'],
      ['#6366f1', '#1e1b4b', '#67e8f9'], ['#1e293b', '#7e22ce', '#f472b6'], ['#14b8a6', '#0f172a', '#fde047']
    ], 'waddle'],

    ['serpent_eel', 'sr', [
      'Reed Cobra', 'Bamboo Coil', 'Pearl Eel', 'Coral Naga', 'Magma Viper',
      'Frost Basilisk', 'Aurora Serpent', 'Ouroboros Prime', 'Cosmos Naga'
    ], [
      ['#a3e635', '#365314', '#fef08a'], ['#22c55e', '#052e16', '#bbf7d0'], ['#67e8f9', '#0e7490', '#f8fafc'],
      ['#fb7185', '#881337', '#fde047'], ['#f97316', '#7c2d12', '#fef08a'], ['#7dd3fc', '#1e3a8a', '#f0f9ff'],
      ['#2dd4bf', '#6366f1', '#f472b6'], ['#fbbf24', '#78350f', '#2dd4bf'], ['#4f46e5', '#be185d', '#99f6e4']
    ], 'slither'],

    ['golem_titan', 'gl', [
      'Pebble Brute', 'Slate Crag', 'Reef Monolith', 'Amber Warden', 'Forge Colossus',
      'Glacier Sentinel', 'Prism Archon', 'Aegis Titan', 'Paradox Core'
    ], [
      ['#94a3b8', '#475569', '#fde047'], ['#64748b', '#1e293b', '#38bdf8'], ['#0e7490', '#164e63', '#fb7185'],
      ['#d97706', '#78350f', '#fef08a'], ['#57534e', '#dc2626', '#fbbf24'], ['#bae6fd', '#0284c7', '#e0f2fe'],
      ['#a855f7', '#38bdf8', '#fef08a'], ['#fbbf24', '#1e293b', '#2dd4bf'], ['#0f172a', '#2dd4bf', '#f43f5e']
    ], 'stomp'],

    ['jelly_aqua', 'jq', [
      'Dew Bell', 'Bubble Drifter', 'Lagoon Medus', 'Prism Jelly', 'Solar Flare',
      'Boreal Wisp', 'Nebula Drifter', 'Astral Kraken', 'Genesis Bell'
    ], [
      ['#bae6fd', '#38bdf8', '#ffffff'], ['#67e8f9', '#0284c7', '#e0f2fe'], ['#22d3ee', '#0e7490', '#fda4af'],
      ['#c084fc', '#38bdf8', '#f472b6'], ['#fb923c', '#facc15', '#fff7ed'], ['#a5f3fc', '#0369a1', '#fef9c3'],
      ['#818cf8', '#312e81', '#f472b6'], ['#2dd4bf', '#4c1d95', '#fde68a'], ['#14b8a6', '#f472b6', '#fef08a']
    ], 'hop'],

    ['griffin_sphinx', 'gs', [
      'Field Griffin', 'Bronze Sphinx', 'Tide Griffin', 'Cedar Guard', 'Pyre Lionbird',
      'Frost Sphinx', 'Royal Griffin', 'Nebula Sphinx', 'Sovereign Aegis'
    ], [
      ['#fde68a', '#b45309', '#4ade80'], ['#d97706', '#78350f', '#38bdf8'], ['#38bdf8', '#075985', '#fef08a'],
      ['#15803d', '#92400e', '#facc15'], ['#ef4444', '#b45309', '#fef08a'], ['#e0f2fe', '#0284c7', '#7dd3fc'],
      ['#facc15', '#4c1d95', '#fef9c3'], ['#6366f1', '#1e1b4b', '#f472b6'], ['#fef08a', '#0f172a', '#2dd4bf']
    ], 'prowl'],

    ['deer_stag', 'ds', [
      'Clover Fawn', 'Bark Buck', 'Coral Stag', 'Grove Elk', 'Ember Hart',
      'Glacier Caribou', 'Sakura Stag', 'Solaris Elk', 'Astral Monarch'
    ], [
      ['#d97706', '#fef3c7', '#4ade80'], ['#92400e', '#78350f', '#a3e635'], ['#fb7185', '#fff1f2', '#22d3ee'],
      ['#16a34a', '#14532d', '#fde047'], ['#ea580c', '#7c2d12', '#facc15'], ['#e0f2fe', '#38bdf8', '#0284c7'],
      ['#f9a8d4', '#fff1f2', '#fbbf24'], ['#fbbf24', '#fef3c7', '#f97316'], ['#99f6e4', '#312e81', '#fde047']
    ], 'hop'],

    ['moth_fairy', 'mf', [
      'Pollen Moth', 'Dew Pixie', 'Pearl Luna', 'Emerald Fairy', 'Ember Silk',
      'Frost Monarch', 'Dusk Mothra', 'Aurora Sylph', 'Hyperion Luna'
    ], [
      ['#fef08a', '#f59e0b', '#86efac'], ['#bae6fd', '#38bdf8', '#f472b6'], ['#f8fafc', '#22d3ee', '#fbbf24'],
      ['#4ade80', '#065f46', '#fde047'], ['#fb923c', '#991b1b', '#fef08a'], ['#e0f2fe', '#0ea5e9', '#a5b4fc'],
      ['#8b5cf6', '#312e81', '#f472b6'], ['#2dd4bf', '#a855f7', '#fef08a'], ['#fef08a', '#2dd4bf', '#ec4899']
    ], 'flap'],

    ['celestial_seraph', 'cs', [
      'Spark Cherub', 'Tide Halo', 'Dawn Sprite', 'Elder Sylph', 'Solar Archon',
      'Frost Seraph', 'Eclipse Angel', 'Genesis Zero', 'Omega Empress'
    ], [
      ['#fef9c3', '#38bdf8', '#facc15'], ['#67e8f9', '#0e7490', '#f8fafc'], ['#fda4af', '#fef3c7', '#f59e0b'],
      ['#34d399', '#065f46', '#fef08a'], ['#fbbf24', '#b45309', '#fff7ed'], ['#e0f2fe', '#38bdf8', '#6366f1'],
      ['#1e1b4b', '#ec4899', '#38bdf8'], ['#2dd4bf', '#0f172a', '#fde047'], ['#14b8a6', '#f472b6', '#fef08a']
    ], 'glide'],
  ];

  // Rarity tier progression across the 9 species in each family
  const INDEX_RARITIES = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'epic', 'legendary', 'mythical', 'secret'];
  const INDEX_BASE_LEVELS = [1, 6, 15, 24, 38, 54, 70, 86, 100];
  const INDEX_INCOMES = [15, 120, 1800, 25000, 450000, 15000000, 750000000, 45000000000, 5000000000000];
  const INDEX_VALUES = [250, 2200, 32000, 450000, 8500000, 300000000, 15000000000, 950000000000, 95000000000000];
  const TEXTURES = ['fur', 'scales', 'feathers', 'crystal', 'stone', 'nebula'];

  const CREATURES = [];
  SPECIES_TABLE.forEach(function (row, famIdx) {
    var family = row[0], prefix = row[1], names = row[2], pals = row[3], anim = row[4];
    for (var i = 0; i < 9; i++) {
      var rar = INDEX_RARITIES[i];
      var tex = (family === 'bird_raptor' || family === 'griffin_sphinx') ? 'feathers'
        : (family === 'dragon_wyvern' || family === 'serpent_eel' || family === 'turtle_beetle') ? 'scales'
        : (family === 'golem_titan') ? 'stone'
        : (family === 'celestial_seraph' || i >= 7) ? 'nebula'
        : (family === 'jelly_aqua' || i === 5) ? 'crystal'
        : 'fur';
      var zone = getZoneForEggLevel(INDEX_BASE_LEVELS[i]);
      CREATURES.push({
        id: prefix + '_' + (i + 1),
        name: names[i],
        rarity: rar,
        family: family,
        zoneId: zone.id,
        baseLevel: INDEX_BASE_LEVELS[i] + (famIdx % 4),
        income: Math.round(INDEX_INCOMES[i] * (1 + (famIdx % 4) * 0.12)),
        value: Math.round(INDEX_VALUES[i] * (1 + (famIdx % 4) * 0.1)),
        primary: pals[i][0],
        secondary: pals[i][1],
        accent: pals[i][2],
        texture: tex,
        scale: 0.92 + i * 0.085,
        anim: anim,
      });
    }
  });

  // 100 Unique Curated Egg Levels (Lv.1 → Lv.100) across 6 Zones!
  // Plus expandable formula beyond Level 100 (createInfiniteEgg(level))
  const EGG_ADJECTIVES = [
    'Meadow', 'Pebble', 'Clover', 'Dewdrop', 'Acorn', 'Sprout', 'Moss', 'Sunlit', 'Briar', 'Pollen',
    'Coral', 'Tide', 'Lagoon', 'Pearl', 'Kelp', 'Shell', 'Azure', 'Foam', 'Reef', 'Siren',
    'Cinder', 'Ember', 'Copper', 'Magma', 'Basalt', 'Forge', 'Pyre', 'Sulfur', 'Blaze', 'Obsidian',
    'Frost', 'Glacier', 'Rime', 'Boreal', 'Snow', 'Icicle', 'Tundra', 'Crystal', 'Hail', 'Permafrost',
    'Cloud', 'Zephyr', 'Nimbus', 'Storm', 'Thunder', 'Sky', 'Aether', 'Solaris', 'Dawn', 'Seraph',
    'Star', 'Nebula', 'Eclipse', 'Aurora', 'Chrono', 'Void', 'Galaxy', 'Paradox', 'Genesis', 'Omega',
  ];
  const EGG_PATTERNS = ['speckle', 'stripe', 'swirl', 'scales', 'rune', 'crystal', 'ring', 'crack', 'galaxy'];
  const EGG_SHAPES = ['classic', 'round', 'tall', 'sculpted', 'crystal', 'crown', 'relic'];

  function rarityForEggLevel(lv) {
    if (lv >= 95) return 'secret';
    if (lv >= 80) return 'mythical';
    if (lv >= 64) return 'legendary';
    if (lv >= 46) return 'epic';
    if (lv >= 28) return 'rare';
    if (lv >= 12) return 'uncommon';
    return 'common';
  }

  function visualTierForEggLevel(lv) {
    if (lv >= 90) return 6; // Multi-ring Cosmic Relic + Floating Crown + Orbiting Crystals
    if (lv >= 72) return 5; // Mythical Halo + Orbiting Shards + Tall Crown
    if (lv >= 52) return 4; // Legendary Pedestal Collar + Dual Rings + Sculpted Crest
    if (lv >= 32) return 3; // Epic Crystal Fins + Glowing Band
    if (lv >= 15) return 2; // Uncommon/Rare Sculpted Ridges + Sparkle Ring
    return 1;               // Starter Textured Patterned Egg
  }

  function buildDropsForLevel(lv) {
    var eligible = CREATURES.filter(function (c) {
      return c.baseLevel <= lv + 10 && c.baseLevel >= Math.max(1, lv - 26);
    });
    if (eligible.length < 4) {
      eligible = CREATURES.slice().sort(function (a, b) {
        return Math.abs(a.baseLevel - lv) - Math.abs(b.baseLevel - lv);
      }).slice(0, 6);
    }
    eligible.sort(function (a, b) { return a.baseLevel - b.baseLevel; });
    var picked = eligible.slice(-4);
    var weights = [38, 30, 21, 11];
    return picked.map(function (c, idx) {
      return { creatureId: c.id, weight: weights[idx] || 10 };
    });
  }

  const EGGS = [];
  for (var lv = 1; lv <= 100; lv++) {
    var zone = getZoneForEggLevel(lv);
    var rar = rarityForEggLevel(lv);
    var rarObj = RARITIES[rar];
    var vTier = visualTierForEggLevel(lv);
    var adj = EGG_ADJECTIVES[(lv - 1) % EGG_ADJECTIVES.length];
    var shape = EGG_SHAPES[(lv + vTier) % EGG_SHAPES.length];
    if (vTier >= 5) shape = lv % 2 === 0 ? 'relic' : 'crown';
    var pattern = EGG_PATTERNS[(lv * 3) % EGG_PATTERNS.length];
    var drops = buildDropsForLevel(lv);
    var totalW = drops.reduce(function (a, d) { return a + d.weight; }, 0) || 1;
    var avgVal = drops.reduce(function (a, d) {
      var cObj = CREATURES.find(function (cc) { return cc.id === d.creatureId; });
      return a + ((cObj ? cObj.value : 250) * (d.weight / totalW));
    }, 0);
    var price = Math.max(100, Math.round(avgVal * 0.65));
    var hatchSec = Math.min(60, Math.round(6 + lv * 0.54));
    var xpReward = Math.round(18 + lv * 6.5);
    var hue = (lv * 29 + (zone.unlockLevel * 3)) % 360;
    var colorHex = hslToHex(hue, 72, Math.max(36, 68 - vTier * 3));
    var accentHex = rarObj.color;
    EGGS.push({
      id: 'egg_lv_' + lv,
      level: lv,
      name: adj + ' Egg',
      zoneId: zone.id,
      unlockPlayerLevel: zone.unlockLevel,
      rarity: rar,
      visualTier: vTier,
      price: price,
      hatchSec: hatchSec,
      xpReward: xpReward,
      color: colorHex,
      accent: accentHex,
      pattern: pattern,
      shape: shape,
      fx: vTier >= 6 ? 'void' : vTier >= 5 ? 'prism' : vTier >= 4 ? 'orbit' : vTier >= 3 ? 'aura' : vTier >= 2 ? 'ring' : 'none',
      drops: drops,
    });
  }

  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    var k = function (n) { return (n + h / 30) % 12; };
    var a = s * Math.min(l, 1 - l);
    var f = function (n) { return l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1))); };
    function toHex(x) { return Math.round(255 * x).toString(16).padStart(2, '0'); }
    return '#' + toHex(f(0)) + toHex(f(8)) + toHex(f(4));
  }

  // Expandable beyond Level 100!
  function getEggById(id) {
    var found = EGGS.find(function (e) { return e.id === id; });
    if (found) return found;
    var m = /^egg_lv_(\d+)$/.exec(id || '');
    if (m) {
      var lv = Math.max(101, parseInt(m[1], 10));
      var zone = ZONES[ZONES.length - 1];
      return {
        id: 'egg_lv_' + lv,
        level: lv,
        name: 'Ascended Egg',
        zoneId: zone.id,
        unlockPlayerLevel: zone.unlockLevel,
        rarity: 'secret',
        visualTier: 6,
        price: Math.round(25000000000000 * Math.pow(1.12, Math.min(40, lv - 100))),
        hatchSec: 60,
        xpReward: Math.round(18 + lv * 6.5),
        color: '#0f172a',
        accent: '#2dd4bf',
        pattern: 'galaxy',
        shape: 'relic',
        fx: 'void',
        drops: buildDropsForLevel(100),
      };
    }
    return null;
  }

  function getCreatureById(id) {
    return CREATURES.find(function (c) { return c.id === id; }) || null;
  }

  function rollCreatureForEgg(eggId) {
    var egg = getEggById(eggId);
    if (!egg) return CREATURES[0];
    var total = egg.drops.reduce(function (acc, d) { return acc + d.weight; }, 0);
    var r = Math.random() * total;
    for (var i = 0; i < egg.drops.length; i++) {
      r -= egg.drops[i].weight;
      if (r <= 0) return getCreatureById(egg.drops[i].creatureId) || CREATURES[0];
    }
    return getCreatureById(egg.drops[0].creatureId) || CREATURES[0];
  }

  const UPGRADES = {
    slots:     { id: 'slots',     name: 'Base Expansion',      description: 'Expands your base (+2 pet slots per level: 8 → 20).', maxLevel: 6, baseCost: 50000000, costMult: 15, costs: [50000000, 750000000, 350000000000, 18000000000000, 350000000000000, 3500000000000000] },
    gate:      { id: 'gate',      name: 'Reinforced Gate',     description: 'Longer gate lock duration & shorter cooldown.',      maxLevel: 5, baseCost: 750, costMult: 3.8 },
    shield:    { id: 'shield',    name: 'Aegis Shield Core',   description: 'Extends shield dome duration & lowers cooldown.',    maxLevel: 5, baseCost: 1200, costMult: 4.0 },
    alarm:     { id: 'alarm',     name: 'Snare Alarm System',  description: 'Slows intruders inside your base.',                  maxLevel: 4, baseCost: 900, costMult: 3.8 },
    incubator: { id: 'incubator', name: 'Turbo Incubator',     description: 'Speeds up egg hatching by +15% per level.',          maxLevel: 5, baseCost: 1100, costMult: 4.2 },
    income:    { id: 'income',    name: 'Golden Habitat',      description: 'Boosts all creature passive income by +20%/level.',  maxLevel: 5, baseCost: 3500, costMult: 5.2 },
    treadmill: { id: 'treadmill', name: 'Base Treadmill',      description: 'Upgrades through 54 unique Roblox-style 3D Treadmills!', maxLevel: 53, baseCost: 10000, costMult: 2.2, postCostMult: 2.2, costs: [10000, 180000, 3500000, 85000000, 2000000000, 50000000000, 1400000000000, 35000000000000, 700000000000000, 10000000000000000] },
  };

  // === REAL ROBLOX STEAL-AN-EGG TRAILS SHOP (NO REBIRTH!) ===
  const SHOP_TRAILS = [
    { id: 'grey',      name: 'Grey Trail',      rarity: 'Common',    mult: 1.5,  cost: 100,                 color: '#94a3b8' },
    { id: 'green',     name: 'Green Trail',     rarity: 'Uncommon',  mult: 2.0,  cost: 5000,                color: '#22c55e' },
    { id: 'blue',      name: 'Blue Trail',      rarity: 'Rare',      mult: 2.5,  cost: 75000,               color: '#38bdf8' },
    { id: 'purple',    name: 'Purple Trail',    rarity: 'Epic',      mult: 3.0,  cost: 1500000,             color: '#a855f7' },
    { id: 'golden',    name: 'Golden Trail',    rarity: 'Legendary', mult: 3.5,  cost: 30000000,            color: '#facc15' },
    { id: 'red',       name: 'Red Trail',       rarity: 'Mythic',    mult: 4.0,  cost: 750000000,           color: '#ef4444' },
    { id: 'galaxy',    name: 'Galaxy Trail',    rarity: 'Cosmic',    mult: 5.0,  cost: 20000000000,         color: '#818cf8' },
    { id: 'secret',    name: 'Secret Trail',    rarity: 'Secret',    mult: 7.0,  cost: 500000000000,        color: '#f472b6' },
    { id: 'eternal',   name: 'Eternal Trail',   rarity: 'Eternal',   mult: 10.0, cost: 12500000000000,      color: '#fb923c' },
    { id: 'divine',    name: 'Divine Trail',    rarity: 'Divine',    mult: 14.0, cost: 300000000000000,     color: '#fef08a' },
    { id: 'moonbloom', name: 'Moonbloom Trail', rarity: 'Divine',    mult: 20.0, cost: 5000000000000000,    color: '#c084fc' },
    { id: 'alien',     name: 'Alien Trail',     rarity: 'Divine',    mult: 25.0, cost: 30000000000000000,   color: '#2dd4bf' },
  ];

  function getTrailById(id) {
    return SHOP_TRAILS.find(function (t) { return t.id === id; }) || null;
  }

  function getTrailMult(trailId) {
    var t = getTrailById(trailId);
    return t ? t.mult : 1.0;
  }

  function getEggWeightKg(eggDef, eggScale) {
    var lv = (eggDef && eggDef.level) || 1;
    var sc = Number(eggScale) || 1.0;
    return Number((Math.max(0.8, 1.0 + lv * 0.08) * Math.pow(sc, 2.1)).toFixed(1));
  }

  const SEASONS = [
    { id: 'spring', name: 'Spring Season', icon: '🌸', sky: '#93e5d8', fog: '#b8f0e4', bonusLabel: '+15% Cash', color: '#f472b6' },
    { id: 'summer', name: 'Summer Season', icon: '☀️', sky: '#60b6f5', fog: '#bae6fd', bonusLabel: '+25% Speed XP', color: '#facc15' },
    { id: 'autumn', name: 'Autumn Season', icon: '🍂', sky: '#f5b884', fog: '#fed7aa', bonusLabel: '+20% Hatch Speed', color: '#f97316' },
    { id: 'winter', name: 'Winter Season', icon: '❄️', sky: '#cfe8fc', fog: '#e0f2fe', bonusLabel: '+30% Secret Luck', color: '#38bdf8' },
  ];
  const SEASON_DURATION_MS = 10 * 60 * 1000; // Changes every 10 minutes automatically!
  function getCurrentSeason(nowMs) {
    var t = typeof nowMs === 'number' ? nowMs : Date.now();
    var idx = Math.floor(t / SEASON_DURATION_MS) % SEASONS.length;
    return SEASONS[idx] || SEASONS[0];
  }
  const EVENT_EGG_TYPES = [
    { id: 'spring_blossom', label: 'SPRING BLOSSOM EGG', badge: '🌸 SPRING',   color: '#f472b6', beam: '#fbcfe8' },
    { id: 'summer_sun',     label: 'SUMMER SOLAR EGG',   badge: '☀️ SUMMER',   color: '#facc15', beam: '#fef08a' },
    { id: 'autumn_amber',   label: 'AUTUMN HARVEST EGG', badge: '🍂 AUTUMN',   color: '#f97316', beam: '#fdba74' },
    { id: 'winter_frost',   label: 'WINTER FROST EGG',   badge: '❄️ WINTER',   color: '#38bdf8', beam: '#e0f2fe' },
    { id: 'secret',         label: 'SECRET EGG',         badge: '🌟 SECRET',   color: '#a855f7', beam: '#e879f9' },
    { id: 'eternal',        label: 'ETERNAL EGG',        badge: '🔥 ETERNAL',  color: '#ef4444', beam: '#fbbf24' },
    { id: 'divine',         label: 'DIVINE EGG',         badge: '👑 DIVINE',   color: '#fde047', beam: '#ffffff' },
  ];
  const SECRET_DROP_INTERVAL_MS = 5 * 60 * 1000; // Every 5 minutes

  const BASE_THEMES = {
    emerald:  { id: 'emerald',  name: 'Emerald Meadow',   floor: '#34d399', wall: '#065f46', trim: '#a7f3d0', accent: '#fbbf24' },
    azure:    { id: 'azure',    name: 'Azure Coast',      floor: '#38bdf8', wall: '#075985', trim: '#bae6fd', accent: '#f8fafc' },
    sakura:   { id: 'sakura',   name: 'Sakura Blossom',   floor: '#f9a8d4', wall: '#9d174d', trim: '#fce7f3', accent: '#fbbf24' },
    amber:    { id: 'amber',    name: 'Ember Citadel',    floor: '#fb923c', wall: '#7c2d12', trim: '#fef3c7', accent: '#fde047' },
    amethyst: { id: 'amethyst', name: 'Abyss Ocean',      floor: '#a855f7', wall: '#4c1d95', trim: '#e9d5ff', accent: '#2dd4bf' },
    obsidian: { id: 'obsidian', name: 'Astral Obsidian',  floor: '#334155', wall: '#0f172a', trim: '#2dd4bf', accent: '#f43f5e' },
  };

  const WORLD = {
    shape: 'rect',
    radius: 660, // legacy reference; actual bounds below
    bounds: { minX: -140, maxX: 140, minZ: -14520, maxZ: 480 },
    length: 2580,
    width: 190,
    safeLineZ: 205,
    baseCount: 8,
    baseRingRadius: 36,
    baseWidth: 20,
    baseDepth: 22,
    gateWidth: 6.5,
    eggShopPos: { x: -16, z: 344 },
    upgradeShopPos: { x: 16, z: 344 },
    leaderboardPos: { x: 0, z: 358 },
    fountainPos: { x: 0, z: 332 },
    playerSpeed: 13.8,
    carrySpeedMult: 0.82,
    jumpVelocity: 11.5,
    stealRange: 5.5,
    catchRange: 5.0,
    shopRange: 9.0,
    maxBaseSlots: 20,
    baseStartSlots: 8,
    baseUpgradeSignOffset: { x: -6.8, z: 13.6 }, // Right in front of the base gate!
    baseTreadmillOffset: { x: 8.2, z: 14.8 }, // Right OUTSIDE the front gate of your base!
    shieldCost: 150,
    slotOffsets: [
      { x: -5.5, z: -4.5 }, { x: -1.8, z: -4.5 }, { x: 1.8, z: -4.5 }, { x: 5.5, z: -4.5 },
      { x: -5.5, z: 1.5 },  { x: -1.8, z: 1.5 },  { x: 1.8, z: 1.5 },  { x: 5.5, z: 1.5 },
      { x: -6.6, z: -1.5 }, { x: 6.6, z: -1.5 },  { x: -5.5, z: 5.0 },  { x: -1.8, z: 5.0 },
      { x: 1.8, z: 5.0 },   { x: 5.5, z: 5.0 },   { x: -6.6, z: -7.5 }, { x: -2.2, z: -7.5 },
      { x: 2.2, z: -7.5 },  { x: 6.6, z: -7.5 },  { x: -3.6, z: 1.5 },  { x: 3.6, z: 1.5 },
    ],
    creatureOffsets: [
      { x: -6.2, z: -8.0 }, { x: -3.2, z: -8.3 }, { x: 0.0, z: -8.6 }, { x: 3.2, z: -8.3 },
      { x: 6.2, z: -8.0 },  { x: -5.2, z: -1.5 }, { x: 0.0, z: -1.8 }, { x: 5.2, z: -1.5 },
      { x: -7.2, z: -5.0 }, { x: 7.2, z: -5.0 },  { x: -4.5, z: 3.8 },  { x: -1.5, z: 4.1 },
      { x: 1.5, z: 4.1 },   { x: 4.5, z: 3.8 },   { x: -7.4, z: 1.0 },  { x: 7.4, z: 1.0 },
      { x: -3.0, z: -4.8 }, { x: 0.0, z: -5.1 },  { x: 3.0, z: -4.8 },  { x: 0.0, z: 1.2 },
    ],
  };

  function getBaseMaxSlots(slotsUpgradeLevel) {
    var lv = Math.max(0, Math.floor(Number(slotsUpgradeLevel) || 0));
    return Math.min(WORLD.maxBaseSlots || 20, (WORLD.baseStartSlots || 8) + lv * 2);
  }

  function getBaseTransform(index) {
    var row = Math.floor(index / 4); // 0 = left row (-X), 1 = right row (+X)
    var col = index % 4;
    var zSlots = [445, 382, 319, 256];
    var x = row === 0 ? -88 : 88;
    var z = zSlots[col] || 260;
    var rotY = row === 0 ? Math.PI / 2 : -Math.PI / 2; // Face inward toward the central avenue
    return { index: index, x: x, z: z, rotY: rotY, angle: row === 0 ? Math.PI : 0 };
  }

  function localToWorld(baseIndex, lx, lz) {
    var t = getBaseTransform(baseIndex);
    var cos = Math.cos(t.rotY), sin = Math.sin(t.rotY);
    return { x: t.x + lx * cos + lz * sin, z: t.z - lx * sin + lz * cos };
  }

  function worldToLocal(baseIndex, wx, wz) {
    var t = getBaseTransform(baseIndex);
    var dx = wx - t.x, dz = wz - t.z;
    var cos = Math.cos(-t.rotY), sin = Math.sin(-t.rotY);
    return { x: dx * cos + dz * sin, z: -dx * sin + dz * cos };
  }

  function getUpgradeCost(upgradeId, currentLevel) {
    var u = UPGRADES[upgradeId];
    if (!u || currentLevel >= u.maxLevel) return null;
    if (Array.isArray(u.costs) && u.costs.length > 0 && currentLevel >= 0) {
      if (currentLevel < u.costs.length) return u.costs[currentLevel];
      return Math.round(u.costs[u.costs.length - 1] * Math.pow(u.postCostMult || u.costMult || 2.2, currentLevel - u.costs.length + 1));
    }
    return Math.round(u.baseCost * Math.pow(u.costMult, currentLevel));
  }

  function getHatchDuration(eggId, incubatorLevel) {
    var egg = getEggById(eggId);
    if (!egg) return 15;
    return Math.min(60, Math.max(4, Math.round(egg.hatchSec / (1 + (incubatorLevel || 0) * 0.15))));
  }

  function getIncomeMultiplier(incomeLevel) {
    return 1 + (incomeLevel || 0) * 0.2;
  }

  function getGateStats(gateLevel) {
    var lvl = gateLevel || 0;
    return { lockDurationSec: 600 + lvl * 60, cooldownSec: 0 };
  }

  function getShieldStats(shieldLevel) {
    var lvl = shieldLevel || 0;
    return { durationSec: 300 + lvl * 30, cooldownSec: 0, cost: Math.max(80, WORLD.shieldCost - lvl * 10) };
  }


  // === 32 UNIQUE MONSTER GUARDIANS & DANGEROUS EGG NESTS ===
  const MONSTER_FAMILIES = [
    'ogre_brute', 'raptor_stalker', 'crab_crusher', 'drake_hound',
    'yeti_smasher', 'gargoyle_hunter', 'serpent_striker', 'astral_titan'
  ];

  // 50 COMPLETELY UNIQUE MONSTERS (1 unique monster per biome nest — ZERO duplicates!)
  // World 1 (m_1..m_25): scales smoothly up to 500T (5e14) display speed!
  // World 2 (m_26..m_50): requires 500T to enter, scales smoothly up to 10Sx (1e22) display speed!
  const MONSTER_ROSTER = [
    // === WORLD 1 (Biomes 1–25, max 500T) ===
    ['m_1',  'Chicken',           'forest',          'ogre_brute',      1,  7.2,  14, 14, 9.5,  'chase',      '#f8fafc', '#dc2626', '#facc15', 1.12],
    ['m_2',  'Swan',              'lake',            'crab_crusher',    3,  8.0,  15, 15, 10.0, 'chase',      '#f8fafc', '#0ea5e9', '#f97316', 1.15],
    ['m_3',  'Scorpion',          'desert',          'crab_crusher',    5,  8.8,  16, 16, 10.5, 'chase',      '#b45309', '#78350f', '#ef4444', 1.18],
    ['m_4',  'Tiger',             'jungle',          'raptor_stalker',  7,  9.6,  17, 17, 11.0, 'accelerate', '#f97316', '#1e293b', '#f8fafc', 1.20],
    ['m_5',  'Yeti',              'snow',            'yeti_smasher',    9,  10.4, 18, 17, 11.5, 'accelerate', '#e0f2fe', '#0284c7', '#38bdf8', 1.25],
    ['m_6',  'Cerberus',          'volcano',         'drake_hound',     11, 11.2, 18, 18, 11.8, 'intercept',  '#1e1b4b', '#dc2626', '#f97316', 1.26],
    ['m_7',  'Megalodon',         'abyss_ocean',     'crab_crusher',    13, 12.0, 19, 18, 12.0, 'chase',      '#0284c7', '#0f172a', '#e0f2fe', 1.28],
    ['m_8',  'T-Rex',             'prehistoric',     'raptor_stalker',  15, 12.8, 20, 19, 12.2, 'intercept',  '#15803d', '#a3e635', '#fef9c3', 1.32],
    ['m_9',  'Tempest Bull',      'stormlands',      'ogre_brute',      17, 13.5, 20, 20, 12.5, 'accelerate', '#4f46e5', '#1e1b4b', '#fde047', 1.30],
    ['m_10', 'Golden Dragon',     'cosmic',          'gargoyle_hunter', 19, 14.2, 21, 20, 12.8, 'intercept',  '#f59e0b', '#78350f', '#fef08a', 1.34],
    ['m_11', 'Oni Tiger',         'cherry_blossom',  'raptor_stalker',  21, 14.9, 21, 20, 13.0, 'intercept',  '#f472b6', '#831843', '#fde047', 1.30],
    ['m_12', 'Anubis Jackal',     'titan_temple',    'drake_hound',     23, 15.6, 22, 21, 13.2, 'intercept',  '#1e293b', '#b45309', '#facc15', 1.32],
    ['m_13', 'Phoenix',           'angels_demons',   'gargoyle_hunter', 25, 16.3, 22, 21, 13.4, 'intercept',  '#ef4444', '#9a3412', '#fde047', 1.35],
    ['m_14', 'Timber Wolf',       'enchanted_forest','drake_hound',     27, 17.0, 22, 21, 13.6, 'accelerate', '#10b981', '#064e3b', '#a7f3d0', 1.28],
    ['m_15', 'Snapping Turtle',   'alien_planet',    'crab_crusher',    29, 17.6, 23, 22, 13.8, 'chase',      '#14b8a6', '#134e4a', '#5eead4', 1.28],
    ['m_16', 'Giant Crab',        'coral_cove',      'crab_crusher',    31, 18.2, 23, 22, 14.0, 'accelerate', '#f43f5e', '#881337', '#fda4af', 1.30],
    ['m_17', 'Velociraptor',      'bamboo_vale',     'raptor_stalker',  33, 18.8, 24, 22, 14.2, 'intercept',  '#65a30d', '#365314', '#bef264', 1.26],
    ['m_18', 'King Cobra',        'amber_canyon',    'serpent_striker', 35, 19.4, 24, 23, 14.4, 'intercept',  '#d97706', '#78350f', '#fde047', 1.30],
    ['m_19', 'Polar Bear',        'frost_peaks',     'yeti_smasher',    37, 20.0, 25, 23, 14.6, 'accelerate', '#f8fafc', '#0284c7', '#7dd3fc', 1.34],
    ['m_20', 'Lava Crocodile',    'magma_core',      'crab_crusher',    39, 20.6, 25, 24, 14.8, 'intercept',  '#dc2626', '#1c1917', '#fb923c', 1.34],
    ['m_21', 'Beluga Whale',      'sunken_ruins',    'crab_crusher',    41, 21.2, 25, 24, 15.0, 'chase',      '#e0f2fe', '#0e7490', '#67e8f9', 1.36],
    ['m_22', 'Spinosaurus',       'dino_valley',     'raptor_stalker',  43, 21.8, 26, 24, 15.2, 'intercept',  '#3f6212', '#14532d', '#a3e635', 1.38],
    ['m_23', 'Thunder Wolf',      'thunder_ridge',   'drake_hound',     45, 22.4, 26, 25, 15.4, 'intercept',  '#3b82f6', '#1e1b4b', '#fde047', 1.34],
    ['m_24', 'Sabertooth',        'starlight_bay',   'raptor_stalker',  47, 23.0, 27, 25, 15.6, 'intercept',  '#8b5cf6', '#312e81', '#e0f2fe', 1.36],
    ['m_25', 'Gorilla King',      'sakura_shrine',   'yeti_smasher',    49, 23.6, 27, 26, 15.8, 'intercept',  '#1e293b', '#831843', '#facc15', 1.44],

    // === WORLD 2 (Biomes 26–50, requires 500T, max 10Sx) ===
    ['m_26', 'Desert Scorpion',   'golden_ruins',    'crab_crusher',    52, 24.4, 28, 26, 16.0, 'intercept',  '#ca8a04', '#713f12', '#fef08a', 1.36],
    ['m_27', 'Solar Phoenix',     'heaven_gate',     'gargoyle_hunter', 54, 25.0, 28, 26, 16.2, 'intercept',  '#f59e0b', '#fef3c7', '#fde047', 1.40],
    ['m_28', 'Inferno Bull',      'inferno_pit',     'ogre_brute',      56, 25.6, 28, 27, 16.4, 'intercept',  '#991b1b', '#1c1917', '#fb923c', 1.42],
    ['m_29', 'Jade Dragon',       'mystic_grove',    'gargoyle_hunter', 58, 26.2, 29, 27, 16.6, 'intercept',  '#059669', '#064e3b', '#6ee7b7', 1.42],
    ['m_30', 'Nebula Wolf',       'nebula_rift',     'drake_hound',     60, 26.8, 29, 27, 16.8, 'intercept',  '#9333ea', '#1e1b4b', '#e879f9', 1.38],
    ['m_31', 'Arctic Crab',       'crystal_caves',   'crab_crusher',    62, 27.4, 29, 28, 17.0, 'intercept',  '#0891b2', '#0f172a', '#a5f3fc', 1.38],
    ['m_32', 'Emerald Raptor',    'emerald_spire',   'raptor_stalker',  64, 28.0, 30, 28, 17.1, 'intercept',  '#047857', '#064e3b', '#34d399', 1.40],
    ['m_33', 'Crimson Cerberus',  'crimson_waste',   'drake_hound',     66, 28.6, 30, 28, 17.2, 'intercept',  '#881337', '#18181b', '#fb7185', 1.42],
    ['m_34', 'Silverback Yeti',   'aurora_ice',      'yeti_smasher',    68, 29.2, 30, 28, 17.3, 'intercept',  '#0d9488', '#f8fafc', '#99f6e4', 1.44],
    ['m_35', 'Obsidian Hydra',    'obsidian_gate',   'serpent_striker', 70, 29.8, 30, 29, 17.4, 'intercept',  '#334155', '#09090b', '#f97316', 1.46],
    ['m_36', 'Plasma Tiger',      'plasma_zone',     'raptor_stalker',  72, 30.4, 31, 29, 17.5, 'intercept',  '#7e22ce', '#0f172a', '#f0abfc', 1.42],
    ['m_37', 'Sunfire Lion',      'sunfire_oasis',   'ogre_brute',      74, 31.0, 31, 29, 17.6, 'intercept',  '#d97706', '#7c2d12', '#fef08a', 1.46],
    ['m_38', 'Glacial Whale',     'glacial_arch',    'crab_crusher',    76, 31.6, 31, 29, 17.7, 'intercept',  '#0369a1', '#e0f2fe', '#bae6fd', 1.48],
    ['m_39', 'Neon Cobra',        'neon_grid',       'serpent_striker', 78, 32.2, 31, 30, 17.8, 'intercept',  '#06b6d4', '#0f172a', '#67e8f9', 1.42],
    ['m_40', 'Prism Swan',        'prism_garden',    'crab_crusher',    80, 32.8, 32, 30, 17.9, 'intercept',  '#ec4899', '#fdf2f8', '#f9a8d4', 1.42],
    ['m_41', 'Shadow Jackal',     'shadow_realm',    'drake_hound',     82, 33.4, 32, 30, 18.0, 'intercept',  '#312e81', '#0f172a', '#818cf8', 1.44],
    ['m_42', 'Flare T-Rex',       'solar_flare',     'raptor_stalker',  84, 34.0, 32, 30, 18.2, 'intercept',  '#ea580c', '#450a0a', '#fde047', 1.50],
    ['m_43', 'Abyss Megalodon',   'void_edge',       'crab_crusher',    86, 34.6, 32, 31, 18.3, 'intercept',  '#1e1b4b', '#09090b', '#c084fc', 1.52],
    ['m_44', 'Lunar Polar Bear',  'lunar_crown',     'yeti_smasher',    88, 35.2, 33, 31, 18.4, 'intercept',  '#64748b', '#e2e8f0', '#f8fafc', 1.50],
    ['m_45', 'Comet Spinosaurus', 'comet_trail',     'raptor_stalker',  90, 35.8, 33, 31, 18.5, 'intercept',  '#2563eb', '#1e3a8a', '#93c5fd', 1.52],
    ['m_46', 'Astral Hydra',      'astral_hall',     'serpent_striker', 92, 36.4, 33, 31, 18.6, 'intercept',  '#581c87', '#1e1b4b', '#e879f9', 1.54],
    ['m_47', 'Galaxy Dragon',     'galaxy_core',     'gargoyle_hunter', 94, 37.0, 34, 32, 18.8, 'intercept',  '#1d4ed8', '#0f172a', '#38bdf8', 1.56],
    ['m_48', 'Omega Gorilla',     'omega_vault',     'yeti_smasher',    96, 37.6, 34, 32, 19.0, 'intercept',  '#0f766e', '#09090b', '#2dd4bf', 1.58],
    ['m_49', 'Emperor Dragon',    'divine_sanctum',  'gargoyle_hunter', 98, 38.2, 35, 33, 19.2, 'intercept',  '#a16207', '#451a03', '#fef08a', 1.62],
    ['m_50', 'Celestial Lion',    'eternal_apex',    'ogre_brute',     100, 39.0, 36, 34, 19.5, 'intercept',  '#9f1239', '#18181b', '#fde047', 1.68],
  ];

  const MONSTERS = MONSTER_ROSTER.map(function (r, idx) {
    var world = idx < 25 ? 1 : 2;
    // Exact display speed targets requested:
    // World 1 (idx 0..24): 75 -> 500T (5e14)
    // World 2 (idx 25..49): 650T (6.5e14) -> 10Sx (1e22)
    var dispSpd;
    if (world === 1) {
      var t1 = idx / 24;
      dispSpd = Math.round(75 * Math.pow(5e14 / 75, t1));
      if (idx === 24) dispSpd = 5e14; // Exact 500T cap for World 1!
    } else {
      var t2 = (idx - 25) / 24;
      dispSpd = Math.round(6.5e14 * Math.pow(1e22 / 6.5e14, t2));
      if (idx === 49) dispSpd = 1e22; // Exact 10Sx cap for World 2!
    }
    // Physical movement speed stays cleanly playable inside [20..265] u/s
    var frac = idx / 49;
    var targetLv = Math.round(2 + Math.pow(frac, 1.32) * 765);
    var balancedSpd = Number(((getSpeedForLevel(targetLv) * (WORLD.carrySpeedMult || 0.82)) / 1.02).toFixed(2));
    return {
      id: r[0], name: r[1], zoneId: r[2], world: world, family: r[3], level: r[4],
      speed: balancedSpd, displaySpeed: dispSpd,
      detectRange: r[6] + 10, knockback: r[7] + 38, launchY: Number((r[8] + 15.5).toFixed(1)),
      intelligence: r[9], primary: r[10], secondary: r[11], accent: r[12], scale: r[13],
    };
  });

  function getMonsterById(id) {
    return MONSTERS.find(function (m) { return m.id === id; }) || MONSTERS[0];
  }

  function getMinSpeedForMonster(monsterDef) {
    if (!monsterDef) return 15;
    if (monsterDef.displaySpeed && monsterDef.displaySpeed > 0) return monsterDef.displaySpeed;
    // Exact 1:1 match with player's REAL carry speed!
    // Finds the lowest speedLevel where (playerSpeed * carrySpeedMult) > monster.speed
    // so if your displayed speed > sign number, you genuinely outrun the monster while carrying an egg!
    var carryMult = (WORLD && WORLD.carrySpeedMult) ? WORLD.carrySpeedMult : 0.82;
    var targetPhys = (Number(monsterDef.speed) || 15) * 1.02;
    var reqLevel = SPEED_MAX_LEVEL;
    for (var lv = 1; lv <= SPEED_MAX_LEVEL; lv++) {
      if (getSpeedForLevel(lv) * carryMult >= targetPhys) {
        reqLevel = lv;
        break;
      }
    }
    return Math.max(15, Math.round(_displaySpeedBase(reqLevel)));
  }

  // 12 Live Guarded Wild Egg Nests stretched down the huge straight rectangular corridor!
  const WILD_NEST_RADIUS = 660;
  const WILD_NESTS = [
    { id: 'nest_1', zoneId: 'forest', monsterId: 'm_1', eggId: 'egg_lv_1', x: -66, z: 56 },
    { id: 'nest_2', zoneId: 'lake', monsterId: 'm_2', eggId: 'egg_lv_3', x:  50, z: -206 },
    { id: 'nest_3', zoneId: 'desert', monsterId: 'm_3', eggId: 'egg_lv_5', x:  22, z: -505 },
    { id: 'nest_4', zoneId: 'jungle', monsterId: 'm_4', eggId: 'egg_lv_7', x:  47, z: -822 },
    { id: 'nest_5', zoneId: 'snow', monsterId: 'm_5', eggId: 'egg_lv_9', x:  22, z: -1081 },
    { id: 'nest_6', zoneId: 'volcano', monsterId: 'm_6', eggId: 'egg_lv_11', x:  81, z: -1400 },
    { id: 'nest_7', zoneId: 'abyss_ocean', monsterId: 'm_7', eggId: 'egg_lv_13', x:  70, z: -1684 },
    { id: 'nest_8', zoneId: 'prehistoric', monsterId: 'm_8', eggId: 'egg_lv_15', x:  54, z: -1993 },
    { id: 'nest_9', zoneId: 'stormlands', monsterId: 'm_9', eggId: 'egg_lv_17', x:  75, z: -2266 },
    { id: 'nest_10', zoneId: 'cosmic', monsterId: 'm_10', eggId: 'egg_lv_19', x:  42, z: -2639 },
    { id: 'nest_11', zoneId: 'cherry_blossom', monsterId: 'm_11', eggId: 'egg_lv_21', x:  25, z: -2849 },
    { id: 'nest_12', zoneId: 'titan_temple', monsterId: 'm_12', eggId: 'egg_lv_23', x: -49, z: -3186 },
    { id: 'nest_13', zoneId: 'angels_demons', monsterId: 'm_13', eggId: 'egg_lv_25', x:  73, z: -3446 },
    { id: 'nest_14', zoneId: 'enchanted_forest', monsterId: 'm_14', eggId: 'egg_lv_27', x: -64, z: -3803 },
    { id: 'nest_15', zoneId: 'alien_planet', monsterId: 'm_15', eggId: 'egg_lv_29', x:  55, z: -4119 },
    { id: 'nest_16', zoneId: 'coral_cove', monsterId: 'm_16', eggId: 'egg_lv_31', x: -55, z: -4347 },
    { id: 'nest_17', zoneId: 'bamboo_vale', monsterId: 'm_17', eggId: 'egg_lv_33', x: -73, z: -4703 },
    { id: 'nest_18', zoneId: 'amber_canyon', monsterId: 'm_18', eggId: 'egg_lv_35', x:  75, z: -4946 },
    { id: 'nest_19', zoneId: 'frost_peaks', monsterId: 'm_19', eggId: 'egg_lv_37', x: -51, z: -5192 },
    { id: 'nest_20', zoneId: 'magma_core', monsterId: 'm_20', eggId: 'egg_lv_39', x:  38, z: -5542 },
    { id: 'nest_21', zoneId: 'sunken_ruins', monsterId: 'm_21', eggId: 'egg_lv_41', x: -66, z: -5795 },
    { id: 'nest_22', zoneId: 'dino_valley', monsterId: 'm_22', eggId: 'egg_lv_43', x: -18, z: -6143 },
    { id: 'nest_23', zoneId: 'thunder_ridge', monsterId: 'm_23', eggId: 'egg_lv_45', x:  59, z: -6399 },
    { id: 'nest_24', zoneId: 'starlight_bay', monsterId: 'm_24', eggId: 'egg_lv_47', x: -46, z: -6724 },
    { id: 'nest_25', zoneId: 'sakura_shrine', monsterId: 'm_25', eggId: 'egg_lv_49', x:  22, z: -7028 },
    { id: 'nest_26', zoneId: 'golden_ruins', monsterId: 'm_26', eggId: 'egg_lv_52', x:  14, z: -7349 },
    { id: 'nest_27', zoneId: 'heaven_gate', monsterId: 'm_27', eggId: 'egg_lv_54', x: -22, z: -7564 },
    { id: 'nest_28', zoneId: 'inferno_pit', monsterId: 'm_28', eggId: 'egg_lv_56', x: -75, z: -7906 },
    { id: 'nest_29', zoneId: 'mystic_grove', monsterId: 'm_29', eggId: 'egg_lv_58', x: -74, z: -8207 },
    { id: 'nest_30', zoneId: 'nebula_rift', monsterId: 'm_30', eggId: 'egg_lv_60', x: -35, z: -8494 },
    { id: 'nest_31', zoneId: 'crystal_caves', monsterId: 'm_31', eggId: 'egg_lv_62', x:  22, z: -8730 },
    { id: 'nest_32', zoneId: 'emerald_spire', monsterId: 'm_32', eggId: 'egg_lv_64', x: -77, z: -9066 },
    { id: 'nest_33', zoneId: 'crimson_waste', monsterId: 'm_33', eggId: 'egg_lv_66', x: -24, z: -9356 },
    { id: 'nest_34', zoneId: 'aurora_ice', monsterId: 'm_34', eggId: 'egg_lv_68', x:  41, z: -9661 },
    { id: 'nest_35', zoneId: 'obsidian_gate', monsterId: 'm_35', eggId: 'egg_lv_70', x: -78, z: -9943 },
    { id: 'nest_36', zoneId: 'plasma_zone', monsterId: 'm_36', eggId: 'egg_lv_72', x:  82, z: -10279 },
    { id: 'nest_37', zoneId: 'sunfire_oasis', monsterId: 'm_37', eggId: 'egg_lv_74', x: -75, z: -10589 },
    { id: 'nest_38', zoneId: 'glacial_arch', monsterId: 'm_38', eggId: 'egg_lv_76', x: -32, z: -10859 },
    { id: 'nest_39', zoneId: 'neon_grid', monsterId: 'm_39', eggId: 'egg_lv_78', x:  65, z: -11132 },
    { id: 'nest_40', zoneId: 'prism_garden', monsterId: 'm_40', eggId: 'egg_lv_80', x: -62, z: -11444 },
    { id: 'nest_41', zoneId: 'shadow_realm', monsterId: 'm_41', eggId: 'egg_lv_82', x:  22, z: -11712 },
    { id: 'nest_42', zoneId: 'solar_flare', monsterId: 'm_42', eggId: 'egg_lv_84', x: -35, z: -12019 },
    { id: 'nest_43', zoneId: 'void_edge', monsterId: 'm_43', eggId: 'egg_lv_86', x:  22, z: -12266 },
    { id: 'nest_44', zoneId: 'lunar_crown', monsterId: 'm_44', eggId: 'egg_lv_88', x: -22, z: -12658 },
    { id: 'nest_45', zoneId: 'comet_trail', monsterId: 'm_45', eggId: 'egg_lv_90', x:  38, z: -12847 },
    { id: 'nest_46', zoneId: 'astral_hall', monsterId: 'm_46', eggId: 'egg_lv_92', x:  23, z: -13221 },
    { id: 'nest_47', zoneId: 'galaxy_core', monsterId: 'm_47', eggId: 'egg_lv_94', x: -22, z: -13518 },
    { id: 'nest_48', zoneId: 'omega_vault', monsterId: 'm_48', eggId: 'egg_lv_96', x: -47, z: -13838 },
    { id: 'nest_49', zoneId: 'divine_sanctum', monsterId: 'm_49', eggId: 'egg_lv_98', x:  17, z: -14088 },
    { id: 'nest_50', zoneId: 'eternal_apex', monsterId: 'm_50', eggId: 'egg_lv_100', x: -74, z: -14346 },
  ];

  // === STEAL AN EGG FEATURES: SIZES, MUTATIONS & 3-PET FUSION ===
  const SIZES = [
    { id: 'tiny',   name: 'Tiny',   scale: 0.72, incomeMult: 0.90, weight: 14, color: '#94a3b8' },
    { id: 'normal', name: 'Normal', scale: 1.00, incomeMult: 1.00, weight: 52, color: '#e2e8f0' },
    { id: 'big',    name: 'Big',    scale: 1.42, incomeMult: 1.65, weight: 20, color: '#38bdf8' },
    { id: 'giant',  name: 'Giant',  scale: 1.92, incomeMult: 3.00, weight: 10, color: '#f59e0b' },
    { id: 'titan',  name: 'Titan',  scale: 2.55, incomeMult: 6.50, weight: 4,  color: '#f43f5e' },
  ];

  const MUTATIONS = [
    { id: 'none',     name: '',         incomeMult: 1.0, weight: 68, color: null,      emissive: null,      aura: false },
    { id: 'golden',   name: 'Golden',   incomeMult: 1.8, weight: 16, color: '#fbbf24', emissive: '#b45309', aura: true },
    { id: 'emerald',  name: 'Emerald',  incomeMult: 2.4, weight: 8,  color: '#10b981', emissive: '#047857', aura: true },
    { id: 'rainbow',  name: 'Rainbow',  incomeMult: 3.5, weight: 4.5,color: '#ec4899', emissive: '#be185d', aura: true },
    { id: 'void',     name: 'Void',     incomeMult: 5.0, weight: 2.5,color: '#7c3aed', emissive: '#4c1d95', aura: true },
    { id: 'glitched', name: 'Glitched', incomeMult: 8.0, weight: 1.0,color: '#22d3ee', emissive: '#0e7490', aura: true },
  ];

  const FUSE_REQUIRED_COUNT = 3;

  function _weightedPick(list) {
    var total = 0;
    for (var i = 0; i < list.length; i++) total += list[i].weight;
    var r = Math.random() * total;
    for (var j = 0; j < list.length; j++) {
      r -= list[j].weight;
      if (r <= 0) return list[j];
    }
    return list[0];
  }

  function getSizeById(id) {
    return SIZES.find(function (s) { return s.id === id; }) || SIZES[1];
  }

  function getMutationById(id) {
    return MUTATIONS.find(function (m) { return m.id === id; }) || MUTATIONS[0];
  }

  function rollCreatureSize() {
    return _weightedPick(SIZES);
  }

  function rollCreatureMutation() {
    return _weightedPick(MUTATIONS);
  }

  function upgradeSizeId(id) {
    var idx = SIZES.findIndex(function (s) { return s.id === id; });
    if (idx < 0) idx = 1;
    return SIZES[Math.min(SIZES.length - 1, idx + 1)].id;
  }

  function upgradeMutationId(id) {
    var idx = MUTATIONS.findIndex(function (m) { return m.id === id; });
    if (idx < 0) idx = 0;
    return MUTATIONS[Math.min(MUTATIONS.length - 1, idx + 1)].id;
  }

  function getCreatureIncome(creatureObj) {
    if (!creatureObj) return 0;
    var def = getCreatureById(creatureObj.creatureId);
    if (!def) return 0;
    var sz = getSizeById(creatureObj.sizeId);
    var mut = getMutationById(creatureObj.mutationId);
    var fusionMult = 1 + (creatureObj.fusionTier || 0) * 1.15;
    return Math.round(def.income * sz.incomeMult * mut.incomeMult * fusionMult);
  }

  function getBaseTreadmillMult(level) {
    return Number((2.0 + (level || 0) * 1.25).toFixed(2));
  }

  function isSafeZone(x, z, baseIndex) {
    // Entire South Safe Avenue & Spawn Plaza is safe!
    if (z >= WORLD.safeLineZ) return true;
    // Player's own base is safe!
    if (typeof baseIndex === 'number' && baseIndex >= 0) {
      var loc = worldToLocal(baseIndex, x, z);
      if (Math.abs(loc.x) < WORLD.baseWidth / 2 && Math.abs(loc.z) < WORLD.baseDepth / 2) return true;
    }
    return false;
  }

  return {
    RARITIES,
    ZONES,
    WORLD_LEVELS,
    WORLD2_BORDER_Z,
    FAMILIES,
    CREATURES,
    EGGS,
    UPGRADES,
    BASE_THEMES,
    WORLD,
    formatCompact,
    getXpForNextLevel,
    getPlayerLevelReward,
    getUnlockedZonesForLevel,
    getZoneById,
    getZoneAtZ,
    SECRET_DROP_INTERVAL_MS,
    EVENT_EGG_TYPES,
    SEASONS,
    getCurrentSeason,
    SHOP_TRAILS,
    getTrailById,
    getTrailMult,
    getEggWeightKg,
    getZoneForEggLevel,
    getBaseMaxSlots,
    getBaseTransform,
    localToWorld,
    worldToLocal,
    getUpgradeCost,
    getEggById,
    getCreatureById,
    rollCreatureForEgg,
    getHatchDuration,
    getIncomeMultiplier,
    getGateStats,
    getShieldStats,
    SPEED_MAX_LEVEL,
    SPEED_BASE,
    SPEED_CAP,
    SPEED_TRAILS,
    SPEED_TRACK,
    getSpeedForLevel,
    getSpeedXpForNextLevel,
    getSpeedTrailForLevel,
    getDisplaySpeedNumber,
    formatDisplaySpeed,
    getZoneUnlockSpeed,
    MONSTER_FAMILIES,
    MONSTERS,
    WILD_NESTS,
    WILD_NEST_RADIUS,
    getMonsterById,
    getMinSpeedForMonster,
    isSafeZone,
    SIZES,
    MUTATIONS,
    FUSE_REQUIRED_COUNT,
    getSizeById,
    getMutationById,
    rollCreatureSize,
    rollCreatureMutation,
    upgradeSizeId,
    upgradeMutationId,
    getCreatureIncome,
    getBaseTreadmillMult,
  };
});
