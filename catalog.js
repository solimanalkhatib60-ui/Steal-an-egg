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
    {
      id: 'meadow',
      name: 'Forest',
      unlockLevel: 1,
      eggLevelMin: 1,
      eggLevelMax: 16,
      color: '#4ade80',
      accent: '#fde047',
      bgTint: '#065f46',
      portalAngle: 0,
      desc: 'Lush starter valley with gentle woodland eggs.',
      incomeMult: 1.0,
    },
    {
      id: 'coral',
      name: 'Lake',
      unlockLevel: 10,
      eggLevelMin: 17,
      eggLevelMax: 33,
      color: '#22d3ee',
      accent: '#fb7185',
      bgTint: '#0e7490',
      portalAngle: Math.PI / 3,
      desc: 'Sunlit tidepools hiding reef & ocean creatures.',
      incomeMult: 1.25,
    },
    {
      id: 'ember',
      name: 'Volcano',
      unlockLevel: 25,
      eggLevelMin: 34,
      eggLevelMax: 50,
      color: '#fb923c',
      accent: '#facc15',
      bgTint: '#9a3412',
      portalAngle: (2 * Math.PI) / 3,
      desc: 'Volcanic ridges filled with forged & draconic eggs.',
      incomeMult: 1.6,
    },
    {
      id: 'frost',
      name: 'Snow',
      unlockLevel: 45,
      eggLevelMin: 51,
      eggLevelMax: 67,
      color: '#7dd3fc',
      accent: '#e0f2fe',
      bgTint: '#1e3a8a',
      portalAngle: Math.PI,
      desc: 'Crystal glaciers guarding ancient frost beasts.',
      incomeMult: 2.1,
    },
    {
      id: 'sky',
      name: 'Abyss Ocean',
      unlockLevel: 70,
      eggLevelMin: 68,
      eggLevelMax: 84,
      color: '#c084fc',
      accent: '#fde68a',
      bgTint: '#581c87',
      portalAngle: (4 * Math.PI) / 3,
      desc: 'Floating golden temples of winged legends.',
      incomeMult: 2.8,
    },
    {
      id: 'astral',
      name: 'Stormlands',
      unlockLevel: 95,
      eggLevelMin: 85,
      eggLevelMax: 120,
      color: '#2dd4bf',
      accent: '#f472b6',
      bgTint: '#115e59',
      portalAngle: (5 * Math.PI) / 3,
      desc: 'Cosmic frontier where Mythical & Secret eggs evolve beyond Lv.100.',
      incomeMult: 4.0,
    },
    { id: 'abyss',  name: 'Cosmic',     eggLevelMin: 92, eggLevelMax: 100, unlockLevel: 60, color: '#1e1b4b', accent: '#22d3ee', floorColor: '#0c1328' },
    { id: 'desert', name: 'Desert',    eggLevelMin: 20, eggLevelMax: 35, unlockLevel: 6,  color: '#d97706', accent: '#fde047', floorColor: '#b45309' },
    { id: 'jungle', name: 'Jungle',   eggLevelMin: 30, eggLevelMax: 45, unlockLevel: 10, color: '#15803d', accent: '#86efac', floorColor: '#14532d' },
    { id: 'storm',  name: 'Prehistoric',   eggLevelMin: 70, eggLevelMax: 88, unlockLevel: 38, color: '#3730a3', accent: '#facc15', floorColor: '#1e1b4b' },
    { id: 'cyber',  name: 'Cherry Blossom',    eggLevelMin: 92, eggLevelMax: 100, unlockLevel: 64, color: '#0e7490', accent: '#e879f9', floorColor: '#0f172a' },
    { id: 'nova',   name: 'Titan Temple',     eggLevelMin: 96, eggLevelMax: 100, unlockLevel: 72, color: '#7f1d1d', accent: '#fbbf24', floorColor: '#3b0a0a' },
    {
      id: 'shadow', name: 'Shadow Canyon', unlockLevel: 65, eggLevelMin: 85, eggLevelMax: 92,
      color: '#6d28d9', accent: '#c084fc', bgTint: '#1e1b4b', portalAngle: 0,
      desc: 'Dark obsidian canyon echoing with shadow guardians.', incomeMult: 6.5,
    },
    {
      id: 'glacier', name: 'Crystal Glacier', unlockLevel: 72, eggLevelMin: 90, eggLevelMax: 96,
      color: '#67e8f9', accent: '#e0f2fe', bgTint: '#0c4a6e', portalAngle: 0,
      desc: 'Frozen crystal peaks lit by neon aurora skies.', incomeMult: 8.5,
    },
    {
      id: 'dragon_peak', name: 'Dragon Summit', unlockLevel: 80, eggLevelMin: 94, eggLevelMax: 99,
      color: '#f59e0b', accent: '#fef08a', bgTint: '#451a03', portalAngle: 0,
      desc: 'Golden volcanic summit ruled by ancient dragons.', incomeMult: 11.0,
    },
    {
      id: 'infinity', name: 'Infinity Void', unlockLevel: 90, eggLevelMin: 98, eggLevelMax: 100,
      color: '#f43f5e', accent: '#fde047', bgTint: '#09090b', portalAngle: 0,
      desc: 'The farthest mythical void at the edge of the world.', incomeMult: 15.0,
    },
    {
      id: 'neon_lab', name: 'Neon Labyrinth', unlockLevel: 92, eggLevelMin: 98, eggLevelMax: 100,
      color: '#ec4899', accent: '#22d3ee', bgTint: '#2e1065', portalAngle: 0,
      desc: 'Electric neon pathways glowing in perpetual twilight.', incomeMult: 18.0,
    },
    {
      id: 'celestial', name: 'Celestial Gardens', unlockLevel: 94, eggLevelMin: 99, eggLevelMax: 100,
      color: '#34d399', accent: '#fef08a', bgTint: '#064e3b', portalAngle: 0,
      desc: 'Floating golden clouds and radiant celestial sanctuaries.', incomeMult: 22.0,
    },
    {
      id: 'solar_core', name: 'Solar Core', unlockLevel: 97, eggLevelMin: 99, eggLevelMax: 100,
      color: '#fb923c', accent: '#fde047', bgTint: '#7c2d12', portalAngle: 0,
      desc: 'Superheated starlight plains blazing with solar power.', incomeMult: 28.0,
    },
    {
      id: 'omega_horizon', name: 'Omega Horizon', unlockLevel: 100, eggLevelMin: 100, eggLevelMax: 100,
      color: '#facc15', accent: '#f43f5e', bgTint: '#09090b', portalAngle: 0,
      desc: 'The ultimate 20th realm beyond space and time.', incomeMult: 35.0,
    },
  ];


  // === 1000+ SPEED TRAINING & RUNNING PROGRESSION ===
  const SPEED_MAX_LEVEL = 1000;
  const SPEED_BASE = 14.5;
  const SPEED_CAP = 168.0;

  function getSpeedForLevel(lvl) {
    var L = Math.max(1, Math.min(SPEED_MAX_LEVEL, Math.floor(lvl || 1)));
    var t = (L - 1) / (SPEED_MAX_LEVEL - 1);
    // Responsive square-root curve: big noticeable jumps in Lv.1-100, smooth cap at 50!
    return Number((SPEED_BASE + (SPEED_CAP - SPEED_BASE) * Math.pow(t, 0.42)).toFixed(2));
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
    var raw = 15 * Math.pow(1.07, L - 1) + (L - 1) * 55;
    if (L >= 120) raw *= Math.pow(1.03, L - 120);
    return raw;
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
      { id: 'starter',    name: 'Safe Avenue Lane',   zMin: 205,   zMax: 360,  xpMult: 2.2, color: '#0ea5e9', minSpeedLevel: 1 },
      { id: 'highway',    name: 'Mid Biome Highway',  zMin: -4715, zMax: 205,  xpMult: 3.5, color: '#f59e0b', minSpeedLevel: 10 },
      { id: 'expedition', name: 'Deep Apex Runway',   zMin: -8780, zMax: -2500, xpMult: 7.5, color: '#a855f7', minSpeedLevel: 35 },
    ],
    treadmillPos: [
      { x: 0, z: 278, mult: 2.5, label: 'EVENT TREADMILL 2.5x', isTimedEvent: true, onMs: 300000, offMs: 900000 },
    ],
  };

  function getZoneUnlockSpeed(zoneId) {
    var map = { meadow: 1, coral: 15, ember: 45, frost: 100, sky: 200, astral: 350 };
    return map[zoneId] || 1;
  }

  const BIOME_Z_BANDS = {
    meadow        : { zMax: 205, zMin: -245 },
    coral         : { zMax: -245, zMin: -695 },
    desert        : { zMax: -695, zMin: -1145 },
    jungle        : { zMax: -1145, zMin: -1595 },
    ember         : { zMax: -1595, zMin: -2045 },
    frost         : { zMax: -2045, zMin: -2495 },
    sky           : { zMax: -2495, zMin: -2945 },
    storm         : { zMax: -2945, zMin: -3395 },
    astral        : { zMax: -3395, zMin: -3845 },
    abyss         : { zMax: -3845, zMin: -4295 },
    cyber         : { zMax: -4295, zMin: -4745 },
    nova          : { zMax: -4745, zMin: -5195 },
    shadow        : { zMax: -5195, zMin: -5645 },
    glacier       : { zMax: -5645, zMin: -6095 },
    dragon_peak   : { zMax: -6095, zMin: -6545 },
    infinity      : { zMax: -6545, zMin: -6995 },
    neon_lab      : { zMax: -6995, zMin: -7445 },
    celestial     : { zMax: -7445, zMin: -7895 },
    solar_core    : { zMax: -7895, zMin: -8345 },
    omega_horizon : { zMax: -8345, zMin: -8795 },
  };
  ZONES.forEach(function (z) {
    var b = BIOME_Z_BANDS[z.id] || { zMax: 205, zMin: -60 };
    z.zMax = b.zMax;
    z.zMin = b.zMin;
    z.unlockSpeedLevel = getZoneUnlockSpeed(z.id);
  });

    // Clean readable number formatter (never cluttered digits)
  function formatCompact(n) {
    var num = Number(n) || 0;
    var abs = Math.abs(num);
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
    ], 'stomp'],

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
    ], 'float'],

    ['griffin_sphinx', 'gs', [
      'Field Griffin', 'Bronze Sphinx', 'Tide Griffin', 'Cedar Guard', 'Pyre Lionbird',
      'Frost Sphinx', 'Royal Griffin', 'Nebula Sphinx', 'Sovereign Aegis'
    ], [
      ['#fde68a', '#b45309', '#4ade80'], ['#d97706', '#78350f', '#38bdf8'], ['#38bdf8', '#075985', '#fef08a'],
      ['#15803d', '#92400e', '#facc15'], ['#ef4444', '#b45309', '#fef08a'], ['#e0f2fe', '#0284c7', '#7dd3fc'],
      ['#facc15', '#4c1d95', '#fef9c3'], ['#6366f1', '#1e1b4b', '#f472b6'], ['#fef08a', '#0f172a', '#2dd4bf']
    ], 'glide'],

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
      ['#4ade80', '#065f46', '#fde047'], ['#fb923845 },
    abyss         : { zMax: -3845, zMin: -4295 },
    cyber         : { zMax: -4295, zMin: -4745 },
    nova          : { zMax: -4745, zMin: -5195 },
    shadow        : { zMax: -5195, zMin: -5645 },
    glacier       : { zMax: -5645, zMin: -6095 },
    dragon_peak   : { zMax: -6095, zMin: -6545 },
    infinity      : { zMax: -6545, zMin: -6995 },
    neon_lab      : { zMax: -6995, zMin: -7445 },
    celestial     : { zMax: -7445, zMin: -7895 },
    solar_core    : { zMax: -7895, zMin: -8345 },
    omega_horizon : { zMax: -8345, zMin: -8795 },
  };
  ZONES.forEach(function (z) {
    var b = BIOME_Z_BANDS[z.id] || { zMax: 205, zMin: -60 };
    z.zMax = b.zMax;
    z.zMin = b.zMin;
    z.unlockSpeedLevel = getZoneUnlockSpeed(z.id);
  });

    // Clean readable number formatter (never cluttered digits)
  function formatCompact(n) {
    var num = Number(n) || 0;
    var abs = Math.abs(num);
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
    ], 'stomp'],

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
    ], 'float'],

    ['griffin_sphinx', 'gs', [
      'Field Griffin', 'Bronze Sphinx', 'Tide Griffin', 'Cedar Guard', 'Pyre Lionbird',
      'Frost Sphinx', 'Royal Griffin', 'Nebula Sphinx', 'Sovereign Aegis'
    ], [
      ['#fde68a', '#b45309', '#4ade80'], ['#d97706', '#78350f', '#38bdf8'], ['#38bdf8', '#075985', '#fef08a'],
      ['#15803d', '#92400e', '#facc15'], ['#ef4444', '#b45309', '#fef08a'], ['#e0f2fe', '#0284c7', '#7dd3fc'],
      ['#facc15', '#4c1d95', '#fef9c3'], ['#6366f1', '#1e1b4b', '#f472b6'], ['#fef08a', '#0f172a', '#2dd4bf']
    ], 'glide'],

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
      ['#4ade80', '#065f46', '#fde047'], ['#fb92/ Player XP & Level system (100+ expandable levels)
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
    ], 'stomp'],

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
    ], 'float'],

    ['griffin_sphinx', 'gs', [
      'Field Griffin', 'Bronze Sphinx', 'Tide Griffin', 'Cedar Guard', 'Pyre Lionbird',
      'Frost Sphinx', 'Royal Griffin', 'Nebula Sphinx', 'Sovereign Aegis'
    ], [
      ['#fde68a', '#b45309', '#4ade80'], ['#d97706', '#78350f', '#38bdf8'], ['#38bdf8', '#075985', '#fef08a'],
      ['#15803d', '#92400e', '#facc15'], ['#ef4444', '#b45309', '#fef08a'], ['#e0f2fe', '#0284c7', '#7dd3fc'],
      ['#facc15', '#4c1d95', '#fef9c3'], ['#6366f1', '#1e1b4b', '#f472b6'], ['#fef08a', '#0f172a', '#2dd4bf']
    ], 'glide'],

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
    ], 'float'],
  ];

  // Rarity tier progression across the 9 species in each family
  const INDEX_RARITIES = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'epic', 'legendary', 'mythical', 'secret'];
  const INDEX_BASE_LEVELS = [1, 6, 15, 24, 38, 54, 70, 86, 100];
  const INDEX_INCOMES = [15, 120, 1800, 25000, 450000, 12000000, 450000000, 25000000000, 2500000000000];
  const INDEX_VALUES = [250, 2200, 32000, 450000, 8500000, 240000000, 9500000000, 550000000000, 50000000000000];
  const TEXTURES = ['fur', 'scales', 'feathers', 'crystal', 'stone', 'nebula'];

  const CREATURES = [];
  SPECIES_TABLE.forEach(function (row, fa) return ZONES[i];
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
    ], 'stomp'],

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
    ], 'float'],

    ['griffin_sphinx', 'gs', [
      'Field Griffin', 'Bronze Sphinx', 'Tide Griffin', 'Cedar Guard', 'Pyre Lionbird',
      'Frost Sphinx', 'Royal Griffin', 'Nebula Sphinx', 'Sovereign Aegis'
    ], [
      ['#fde68a', '#b45309', '#4ade80'], ['#d97706', '#78350f', '#38bdf8'], ['#38bdf8', '#075985', '#fef08a'],
      ['#15803d', '#92400e', '#facc15'], ['#ef4444', '#b45309', '#fef08a'], ['#e0f2fe', '#0284c7', '#7dd3fc'],
      ['#facc15', '#4c1d95', '#fef9c3'], ['#6366f1', '#1e1b4b', '#f472b6'], ['#fef08a', '#0f172a', '#2dd4bf']
    ], 'glide'],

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
    ], 'float'],
  ];

  // Rarity tier progression across the 9 species in each family
  const INDEX_RARITIES = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'epic', 'legendary', 'mythical', 'secret'];
  const INDEX_BASE_LEVELS = [1, 6, 15, 24, 38, 54, 70, 86, 100];
  const INDEX_INCOMES = [15, 120, 1800, 25000, 450000, 12000000, 450000000, 25000000000, 2500000000000];
  const INDEX_VALUES = [250, 2200, 32000, 450000, 8500000, 240000000, 9500000000, 550000000000, 50000000000000];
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
    'Meadow', 'Pebble', 'return ZONES[i];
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
    ], 'stomp'],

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
    ], 'float'],

    ['griffin_sphinx', 'gs', [
      'Field Griffin', 'Bronze Sphinx', 'Tide Griffin', 'Cedar Guard', 'Pyre Lionbird',
      'Frost Sphinx', 'Royal Griffin', 'Nebula Sphinx', 'Sovereign Aegis'
    ], [
      ['#fde68a', '#b45309', '#4ade80'], ['#d97706', '#78350f', '#38bdf8'], ['#38bdf8', '#075985', '#fef08a'],
      ['#15803d', '#92400e', '#facc15'], ['#ef4444', '#b45309', '#fef08a'], ['#e0f2fe', '#0284c7', '#7dd3fc'],
      ['#facc15', '#4c1d95', '#fef9c3'], ['#6366f1', '#1e1b4b', '#f472b6'], ['#fef08a', '#0f172a', '#2dd4bf']
    ], 'glide'],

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
    ], 'float'],
  ];

  // Rarity tier progression across the 9 species in each family
  const INDEX_RARITIES = ['common', 'common', 'uncommon', 'uncommon', 'rare', 'epic', 'legendary', 'mythical', 'secret'];
  const INDEX_BASE_LEVELS = [1, 6, 15, 24, 38, 54, 70, 86, 100];
  const INDEX_INCOMES = [15, 120, 1800, 25000, 450000, 12000000, 450000000, 25000000000, 2500000000000];
  const INDEX_VALUES = [250, 2200, 32000, 450000, 8500000, 240000000, 9500000000, 550000000000, 50000000000000];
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
    var price = Math.round(25 * Math.pow(1.098, lv - 1));
    var hatchSec = Math.min(480, Math.round(10 + lv * 3.1));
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
      drops: buildDropsForLevel(lv),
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
        price: Math.round(25 * Math.pow(1.098, Math.min(180, lv - 1))),
        hatchSec: 480,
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
    slots:     { id: 'slots',     name: 'Base Expansion',      description: 'Adds egg pedestals & creature slots (4 → 8).',       maxLevel: 4, baseCost: 1000, costMult: 4.5 },
    gate:      { id: 'gate',      name: 'Reinforced Gate',     description: 'Longer gate lock duration & shorter cooldown.',      maxLevel: 5, baseCost: 750, costMult: 3.8 },
    shield:    { id: 'shield',    name: 'Aegis Shield Core',   description: 'Extends shield dome duration & lowers cooldown.',    maxLevel: 5, baseCost: 1200, costMult: 4.0 },
    alarm:     { id: 'alarm',     name: 'Snare Alarm System',  description: 'Slows intruders inside your base.',                  maxLevel: 4, baseCost: 900, costMult: 3.8 },
    incubator: { id: 'incubator', name: 'Turbo Incubator',     description: 'Speeds up egg hatching by +15% per level.',          maxLevel: 5, baseCost: 1100, costMult: 4.2 },
    income:    { id: 'income',    name: 'Golden Habitat',      description: 'Boosts all creature passive income by +20%/level.',  maxLevel: 5, baseCost: 2000, costMult: 5.0 },
    treadmill: { id: 'treadmill', name: 'Base Treadmill',      description: 'Upgrades through 54 unique Roblox-style 3D Treadmills!', maxLevel: 53, baseCost: 500, costMult: 1.92 },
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

  const EVENT_EGG_TYPES = [
    { id: 'divine_halloween', label: 'DIVINE HALLOWEEN EGG', badge: '🎃 DIVINE HALLOWEEN', color: '#f97316', beam: '#a855f7' },
    { id: 'secret',           label: 'SECRET EGG',           badge: '🌟 SECRET',           color: '#f472b6', beam: '#f472b6' },
    { id: 'eternal',          label: 'ETERNAL EGG',          badge: '🔥 ETERNAL',          color: '#ef4444', beam: '#fbbf24' },
    { id: 'divine',           label: 'DIVINE EGG',           badge: '👑 DIVINE',           color: '#fde047', beam: '#fef08a' },
  ];
  const SECRET_DROP_INTERVAL_MS = 10 * 60 * 1000; // Every 10 minutes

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
    bounds: { minX: -95, maxX: 95, minZ: -2210, maxZ: 370 },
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
    maxBaseSlots: 8,
    baseStartSlots: 4,
    baseTreadmillOffset: { x: 8.2, z: 14.8 }, // Right OUTSIDE the front gate of your base!
    shieldCost: 150,
    slotOffsets: [
      { x: -5.5, z: -4.5 }, { x: -1.8, z: -4.5 }, { x: 1.8, z: -4.5 }, { x: 5.5, z: -4.5 },
      { x: -5.5, z: 1.5 },  { x: -1.8, z: 1.5 },  { x: 1.8, z: 1.5 },  { x: 5.5, z: 1.5 },
    ],
    creatureOffsets: [
      { x: -6.2, z: -8.0 }, { x: -3.2, z: -8.3 }, { x: 0.0, z: -8.6 }, { x: 3.2, z: -8.3 },
      { x: 6.2, z: -8.0 },  { x: -5.2, z: -1.5 }, { x: 0.0, z: -1.8 }, { x: 5.2, z: -1.5 },
    ],
  };

  function getBaseTransform(index) {
    var row = Math.floor(index / 4); // 0 = left row (-X), 1 = right row (+X)
    var col = index % 4;
    var zSlots = [342, 300, 258, 216];
    var x = row === 0 ? -62 : 62;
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
    return Math.round(u.baseCost * Math.pow(u.costMult, currentLevel));
  }

  function getHatchDuration(eggId, incubatorLevel) {
    var egg = getEggById(eggId);
    if (!egg) return 15;
    return Math.max(4, Math.round(egg.hatchSec / (1 + (incubatorLevel || 0) * 0.15)));
  }

  function getIncomeMultiplier(incomeLevel) {
    return 1 + (incomeLevel || 0) * 0.2;
  }

  function getGateStats(gateLevel) {
    var lvl = gateLevel || 0;
    return { lockDurationSec: 20 + lvl * 8, cooldownSec: Math.max(8, 22 - lvl * 3) };
  }

  function getShieldStats(shieldLevel) {
    var lvl = shieldLevel || 0;
    return { durationSec: 18 + lvl * 7, cooldownSec: Math.max(20, 55 - lvl * 6), cost: Math.max(80, WORLD.shieldCost - lvl * 10) };
  }


  // === 32 UNIQUE MONSTER GUARDIANS & DANGEROUS EGG NESTS ===
  const MONSTER_FAMILIES = [
    'ogre_brute', 'raptor_stalker', 'crab_crusher', 'drake_hound',
    'yeti_smasher', 'gargoyle_hunter', 'serpent_striker', 'astral_titan'
  ];

  const MONSTER_ROSTER = [
    // MEADOW VALLEY (Lv.1-16, slow beginner monsters)
    ['m_1',  'Chicken',      'meadow', 'ogre_brute',      1,  7.2,  14, 14, 9.5,  'chase',      '#4ade80', '#166534', '#fde047', 1.15],
    ['m_2',  'Clover Snapper',    'meadow', 'crab_crusher',    4,  8.0,  15, 15, 10.0, 'chase',      '#84cc16', '#365314', '#fb923c', 1.1],
    ['m_3',  'Meadow Stalker',    'meadow', 'raptor_stalker',  8,  8.8,  16, 16, 10.5, 'chase',      '#22c55e', '#14532d', '#fef08a', 1.08],
    ['m_4',  'Mossback Hound',    'meadow', 'drake_hound',     12, 9.6,  17, 17, 11.0, 'accelerate', '#10b981', '#064e3b', '#facc15', 1.18],
    ['m_5',  'Briar Viper',       'meadow', 'serpent_striker', 16, 10.5, 18, 17, 11.5, 'accelerate', '#65a30d', '#3f6212', '#fda4af', 1.2],

    // CORAL COAST (Lv.17-33, faster coastal guardians)
    ['m_6',  'Swan',    'coral',  'crab_crusher',    18, 11.5, 19, 18, 12.0, 'chase',      '#22d3ee', '#0e7490', '#fb7185', 1.25],
    ['m_7',  'Lagoon Ripjaw',     'coral',  'serpent_striker', 21, 12.4, 20, 19, 12.2, 'accelerate', '#06b6d4', '#164e63', '#f8fafc', 1.22],
    ['m_8',  'Scorpion',       'coral',  'raptor_stalker',  25, 13.2, 21, 19, 12.5, 'intercept',  '#0ea5e9', '#0c4a6e', '#fde047', 1.24],
    ['m_9',  'Coral Bruiser',     'coral',  'ogre_brute',      29, 14.0, 21, 21, 13.2, 'accelerate', '#fb7185', '#9f1239', '#67e8f9', 1.32],
    ['m_10', 'Tiger',        'coral',  'drake_hound',     33, 14.8, 22, 20, 13.0, 'intercept',  '#38bdf8', '#1e3a8a', '#f472b6', 1.3],

    // EMBER PEAKS (Lv.34-50, aggressive volcanic hunters)
    ['m_11', 'Yeti',     'ember',  'ogre_brute',      35, 15.8, 22, 22, 13.8, 'accelerate', '#f97316', '#7c2d12', '#fef08a', 1.4],
    ['m_12', 'Magma Hound',       'ember',  'drake_hound',     39, 16.8, 23, 22, 14.0, 'intercept',  '#ef4444', '#7f1d1d', '#fde047', 1.36],
    ['m_13', 'Obsidian Raptor',   'ember',  'raptor_stalker',  42, 17.6, 24, 21, 14.2, 'intercept',  '#44403c', '#dc2626', '#fbbf24', 1.35],
    ['m_14', 'Cerberus',      'ember',  'gargoyle_hunter', 46, 18.5, 25, 23, 14.8, 'intercept',  '#57534e', '#9a3412', '#facc15', 1.44],
    ['m_15', 'Pyre Leviathan',    'ember',  'serpent_striker', 50, 19.5, 25, 24, 15.0, 'intercept',  '#dc2626', '#450a0a', '#fb923c', 1.5],

    // FROST CITADEL (Lv.51-67, giant cold-blooded interceptors)
    ['m_16', 'Beluga Whale',      'frost',  'yeti_smasher',    52, 20.5, 25, 25, 15.5, 'accelerate', '#e0f2fe', '#0284c7', '#38bdf8', 1.52],
    ['m_17', 'Rime Fang',         'frost',  'drake_hound',     55, 21.4, 26, 24, 15.4, 'intercept',  '#7dd3fc', '#075985', '#f0f9ff', 1.46],
    ['m_18', 'Icicle Claw',       'frost',  'crab_crusher',    59, 22.2, 26, 26, 16.0, 'accelerate', '#bae6fd', '#1e3a8a', '#67e8f9', 1.48],
    ['m_19', 'Blizzard Stalker',  'frost',  'raptor_stalker',  63, 23.0, 27, 24, 15.8, 'intercept',  '#38bdf8', '#0f172a', '#e0f2fe', 1.44],
    ['m_20', 'T-Rex',    'frost',  'gargoyle_hunter', 67, 23.8, 27, 26, 16.2, 'intercept',  '#a5f3fc', '#1e40af', '#ffffff', 1.56],

    // SKY SANCTUM (Lv.68-84, elite winged & armored titans)
    ['m_21', 'Tempest Bull',    'sky',    'gargoyle_hunter', 69, 24.8, 28, 26, 16.5, 'intercept',  '#c084fc', '#4c1d95', '#fde68a', 1.58],
    ['m_22', 'Storm Yeti',        'sky',    'yeti_smasher',    72, 25.6, 28, 27, 16.8, 'intercept',  '#818cf8', '#312e81', '#38bdf8', 1.62],
    ['m_23', 'Aether Serpent',    'sky',    'serpent_striker', 76, 26.5, 29, 26, 17.0, 'intercept',  '#a855f7', '#1e1b4b', '#f472b6', 1.6],
    ['m_24', 'Cosmic Skeleton Boss',     'sky',    'drake_hound',     80, 27.4, 29, 27, 17.2, 'intercept',  '#fbbf24', '#78350f', '#fef9c3', 1.6],
    ['m_25', 'Oni Tiger',    'sky',    'astral_titan',    84, 28.4, 30, 28, 17.5, 'intercept',  '#e879f9', '#3b0764', '#fef08a', 1.72],

    // ASTRAL RIFT (Lv.85-100+, supreme cosmic apex guardians)
    ['m_26', 'Void Pincer',       'astral', 'crab_crusher',    86, 29.4, 30, 28, 17.6, 'intercept',  '#14b8a6', '#0f172a', '#f43f5e', 1.66],
    ['m_27', 'Eclipse Raptor',    'astral', 'raptor_stalker',  89, 30.4, 30, 27, 17.8, 'intercept',  '#1e1b4b', '#2dd4bf', '#ec4899', 1.62],
    ['m_28', 'Nebula Yeti',       'astral', 'yeti_smasher',    92, 31.5, 31, 29, 18.0, 'intercept',  '#4f46e5', '#0f172a', '#99f6e4', 1.7],
    ['m_29', 'Gorilla King', 'astral', 'gargoyle_hunter', 95, 32.6, 31, 29, 18.2, 'intercept',  '#0ea5e9', '#1e1b4b', '#fde047', 1.74],
    ['m_30', 'Paradox Viper',     'astral', 'serpent_striker', 97, 33.8, 31, 28, 18.4, 'intercept',  '#2dd4bf', '#881337', '#fef08a', 1.76],
    ['m_31', 'Genesis Dread',     'astral', 'astral_titan',    99, 35.0, 32, 30, 18.8, 'intercept',  '#0f172a', '#2dd4bf', '#fde047', 1.85],
    ['m_32', 'Omega Sovereign',   'astral', 'astral_titan',   100, 36.2, 32, 31, 19.0, 'intercept',  '#134e4a', '#f472b6', '#fef08a', 1.92],
  ];

  const MONSTERS = MONSTER_ROSTER.map(function (r) {
    var zoneSpdMult = { meadow: 2.35, coral: 2.80, ember: 3.20, frost: 3.60, sky: 4.00, astral: 4.45, abyss: 4.90, nova: 5.40 }[r[2]] || 2.80;
    return {
      id: r[0], name: r[1], zoneId: r[2], family: r[3], level: r[4],
      speed: Number((r[5] * zoneSpdMult).toFixed(2)), detectRange: r[6] + 5, knockback: r[7] + 38, launchY: Number((r[8] + 15.5).toFixed(1)),
      intelligence: r[9], primary: r[10], secondary: r[11], accent: r[12], scale: r[13],
    };
  });

  function getMonsterById(id) {
    return MONSTERS.find(function (m) { return m.id === id; }) || MONSTERS[0];
  }

  function getMinSpeedForMonster(monsterDef) {
    if (!monsterDef) return 15;
    var reqPhys = (Number(monsterDef.speed) || 15) * 1.05;
    var exp = 1.17 + Math.max(0, (reqPhys - 14.5) / 9.8);
    return Math.max(15, Math.round(Math.pow(10, Math.min(exp, 15))));
  }

  // 12 Live Guarded Wild Egg Nests stretched down the huge straight rectangular corridor!
  const WILD_NEST_RADIUS = 660;
  const WILD_NESTS = [
    { id: 'nest_1',  zoneId: 'meadow', monsterId: 'm_1',  eggId: 'egg_lv_1',   x: -26, z: 105 },
    { id: 'nest_2',  zoneId: 'coral',  monsterId: 'm_6',  eggId: 'egg_lv_12',  x:  28, z: -90 },
    { id: 'nest_3',  zoneId: 'desert', monsterId: 'm_8',  eggId: 'egg_lv_20',  x: -30, z: -290 },
    { id: 'nest_4',  zoneId: 'jungle', monsterId: 'm_10', eggId: 'egg_lv_30',  x:  30, z: -490 },
    { id: 'nest_5',  zoneId: 'ember',  monsterId: 'm_11', eggId: 'egg_lv_38',  x: -32, z: -690 },
    { id: 'nest_6',  zoneId: 'ember',  monsterId: 'm_14', eggId: 'egg_lv_46',  x:  32, z: -760 },
    { id: 'nest_7',  zoneId: 'frost',  monsterId: 'm_16', eggId: 'egg_lv_55',  x: -34, z: -890 },
    { id: 'nest_8',  zoneId: 'frost',  monsterId: 'm_20', eggId: 'egg_lv_63',  x:  34, z: -955 },
    { id: 'nest_9',  zoneId: 'sky',    monsterId: 'm_21', eggId: 'egg_lv_70',  x: -34, z: -1090 },
    { id: 'nest_10', zoneId: 'storm',  monsterId: 'm_24', eggId: 'egg_lv_78',  x:  34, z: -1290 },
    { id: 'nest_11', zoneId: 'astral', monsterId: 'm_25', eggId: 'egg_lv_84',  x: -36, z: -1455 },
    { id: 'nest_12', zoneId: 'astral', monsterId: 'm_29', eggId: 'egg_lv_90',  x:  36, z: -1545 },
    { id: 'nest_13', zoneId: 'abyss',  monsterId: 'm_28', eggId: 'egg_lv_94',  x: -38, z: -1690 },
    { id: 'nest_14', zoneId: 'cyber',  monsterId: 'm_30', eggId: 'egg_lv_96',  x:  38, z: -1890 },
    { id: 'nest_15', zoneId: 'nova',   monsterId: 'm_31', eggId: 'egg_lv_99',  x: -40, z: -2060 },
    { id: 'nest_16', zoneId: 'nova',   monsterId: 'm_32', eggId: 'egg_lv_100', x:  40, z: -2155 },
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
    SHOP_TRAILS,
    getTrailById,
    getTrailMult,
    getEggWeightKg,
    getZoneForEggLevel,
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
