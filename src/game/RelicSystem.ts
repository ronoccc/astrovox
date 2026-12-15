export type RelicRarity = 'common' | 'rare' | 'epic' | 'mythic' | 'cosmic';

export type RelicSpecialId =
  | 'drone_weakpoint_hunter'
  | 'volatile_boost'
  | 'weakpoint_core_lance'
  | 'overdrive_refund'
  | 'cleanup_magnet';

export const MAX_RELIC_LEVEL = 5;

export function getRelicLevelMultiplier(level: number): number {
  const clamped = Math.max(1, Math.min(MAX_RELIC_LEVEL, Math.floor(level)));
  return 1 + (clamped - 1) * 0.25;
}

export interface RelicBonus {
  beamDamageMult?: number;
  miningRadiusAdd?: number;
  critMultAdd?: number;
  droneDamageMult?: number;
  droneSpeedMult?: number;
  valueMult?: number;
  coreDamageMult?: number;
  overdriveGainMult?: number;
  prismaticAdd?: number;
  echoChanceAdd?: number;
}

export interface RelicModuleDef {
  id: string;
  name: string;
  rarity: RelicRarity;
  icon: string;
  description: string;
  effectText: string;
  special?: RelicSpecialId;
  specialText?: string;
  bonus: RelicBonus;
}

export const RARITY_COLORS: Record<RelicRarity, { border: string; text: string; bg: string }> = {
  common: { border: '#94a3b8', text: '#cbd5e1', bg: 'rgba(148, 163, 184, 0.14)' },
  rare: { border: '#38bdf8', text: '#7dd3fc', bg: 'rgba(56, 189, 248, 0.16)' },
  epic: { border: '#c084fc', text: '#e9d5ff', bg: 'rgba(192, 132, 252, 0.18)' },
  mythic: { border: '#fde047', text: '#fef08a', bg: 'rgba(253, 224, 71, 0.2)' },
  cosmic: { border: '#38f9b5', text: '#a7f3d0', bg: 'rgba(56, 249, 181, 0.22)' },
};

export const RELIC_MODULES: RelicModuleDef[] = [
  // ===================== COMMON (5) =====================
  {
    id: 'rel_focus_lens',
    name: 'Aether Focus Lens',
    rarity: 'common',
    icon: '◎',
    description: 'Precision crystal lens recovered from ancient meteoric strata.',
    effectText: '+14% Beam Damage & +0.15 Voxel Radius',
    bonus: { beamDamageMult: 0.14, miningRadiusAdd: 0.15 },
  },
  {
    id: 'rel_assay_prism',
    name: 'Assay Multiplier Prism',
    rarity: 'common',
    icon: '◆',
    description: 'Refracts extracted mineral dust into higher-grade ingots.',
    effectText: '+16% All Ore Credit Value',
    bonus: { valueMult: 0.16 },
  },
  {
    id: 'rel_drone_relay',
    name: 'Swarm Sync Relay',
    rarity: 'common',
    icon: '❖',
    description: 'Synchronizes orbital drone targeting matrices.',
    effectText: '+12% Drone Speed & +12% Drone Damage',
    special: 'drone_weakpoint_hunter',
    specialText: 'Drones can detonate Tectonic Weakpoints',
    bonus: { droneSpeedMult: 0.12, droneDamageMult: 0.12 },
  },
  {
    id: 'rel_kinetic_chisel',
    name: 'Kinetic Impact Chisel',
    rarity: 'common',
    icon: '⛏',
    description: 'Reinforces manual click-burst shockwaves.',
    effectText: '+0.45x Crit Burst Multiplier & +10% Beam Damage',
    bonus: { critMultAdd: 0.45, beamDamageMult: 0.1 },
  },
  {
    id: 'rel_flux_shunt',
    name: 'Minor Flux Shunt',
    rarity: 'common',
    icon: '⚡',
    description: 'Recycles stray plasma heat into Overdrive charge.',
    effectText: '+18% Overdrive Charge Speed',
    bonus: { overdriveGainMult: 0.18 },
  },

  // ===================== RARE (5) =====================
  {
    id: 'rel_core_magnet',
    name: 'Core Resonance Magnet',
    rarity: 'rare',
    icon: '◉',
    description: 'Locks beam harmonics directly onto planetary core frequencies.',
    effectText: '+35% Core Damage & +15% Overdrive Charge',
    bonus: { coreDamageMult: 0.35, overdriveGainMult: 0.15 },
  },
  {
    id: 'rel_crit_cascade',
    name: 'Crit Cascade Capacitor',
    rarity: 'rare',
    icon: '✸',
    description: 'Stores kinetic energy from clicks to split beams on crit.',
    effectText: '+0.75x Crit Multiplier & +1 Prismatic Ricochet',
    special: 'weakpoint_core_lance',
    specialText: 'Weakpoint hits fire a bonus core-piercing lance',
    bonus: { critMultAdd: 0.75, prismaticAdd: 1 },
  },
  {
    id: 'rel_overdrive_cell',
    name: 'Hyper-Flux Capacitor',
    rarity: 'rare',
    icon: '🔋',
    description: 'Accelerates Super-Weapon Overdrive charging.',
    effectText: '+32% Overdrive Charge Speed & +15% Beam Damage',
    special: 'overdrive_refund',
    specialText: 'Super-Weapons refund 15% Overdrive charge',
    bonus: { overdriveGainMult: 0.32, beamDamageMult: 0.15 },
  },
  {
    id: 'rel_barge_gyro',
    name: 'Excavator Gyroscope',
    rarity: 'rare',
    icon: '⬡',
    description: 'Stabilizes heavy drone beams for sustained orbital volleys.',
    effectText: '+24% Drone Damage & +18% Drone Speed',
    bonus: { droneDamageMult: 0.24, droneSpeedMult: 0.18 },
  },
  {
    id: 'rel_vein_compass',
    name: 'Seismic Vein Compass',
    rarity: 'rare',
    icon: '🧭',
    description: 'Guides ore collectors straight to high-purity mineral seams.',
    effectText: '+26% Ore Value & +12% Core Damage',
    special: 'cleanup_magnet',
    specialText: 'Expands Strip-Mine Sweep threshold to 8%',
    bonus: { valueMult: 0.26, coreDamageMult: 0.12 },
  },

  // ===================== EPIC (5) =====================
  {
    id: 'rel_chain_coil',
    name: 'Chrono-Echo Coil',
    rarity: 'epic',
    icon: '∬',
    description: 'Bends local time so strikes ripple twice through solid rock.',
    effectText: '+9% Temporal Echo Chance & +26% Drone Damage',
    bonus: { echoChanceAdd: 0.09, droneDamageMult: 0.26 },
  },
  {
    id: 'rel_singularity_lens',
    name: 'Singularity Aperture',
    rarity: 'epic',
    icon: '🌀',
    description: 'Expands your excavation beam with miniature gravity lensing.',
    effectText: '+0.55 Voxel Mining Radius & +30% Ore Value',
    bonus: { miningRadiusAdd: 0.55, valueMult: 0.3 },
  },
  {
    id: 'rel_pulsar_core',
    name: 'Magnetar Coil',
    rarity: 'epic',
    icon: '🧲',
    description: 'Supercharges both manual plasma lances and drone micro-lasers.',
    effectText: '+32% Beam Damage, +28% Drone Speed & +25% Core Damage',
    bonus: { beamDamageMult: 0.32, droneSpeedMult: 0.28, coreDamageMult: 0.25 },
  },
  {
    id: 'rel_cryo_prism',
    name: 'Cryo-Refraction Matrix',
    rarity: 'epic',
    icon: '❄',
    description: 'Splits sub-zero beams across crystalline fractures.',
    effectText: '+1 Prismatic Ricochet, +1.1x Crit Multiplier & +22% Ore Value',
    bonus: { prismaticAdd: 1, critMultAdd: 1.1, valueMult: 0.22 },
  },
  {
    id: 'rel_tectonic_heart',
    name: 'Tectonic Resonator',
    rarity: 'epic',
    icon: '🌋',
    description: 'Amplifies planetary core cracking and Overdrive buildup.',
    effectText: '+55% Core Damage & +35% Overdrive Charge',
    special: 'volatile_boost',
    specialText: '+16% Volatile Pocket chance & +40% blast radius',
    bonus: { coreDamageMult: 0.55, overdriveGainMult: 0.35 },
  },

  // ===================== MYTHIC (4) =====================
  {
    id: 'rel_stellar_heart',
    name: 'Heart of a Dying Star',
    rarity: 'mythic',
    icon: '☀',
    description: 'Radiant relic forged inside a collapsed crimson dwarf.',
    effectText: '+50% Beam & Drone Damage, +42% Ore Value, +1 Prismatic Ricochet',
    special: 'volatile_boost',
    specialText: '+16% Volatile Pocket chance & +40% blast radius',
    bonus: { beamDamageMult: 0.5, droneDamageMult: 0.5, valueMult: 0.42, prismaticAdd: 1 },
  },
  {
    id: 'rel_genesis_cube',
    name: 'The Genesis Voxel',
    rarity: 'mythic',
    icon: '✦',
    description: 'A perfect 1×1×1 primordial cube older than the galaxy itself.',
    effectText: '+0.8 Voxel Radius, +65% Core Damage, +12% Echo, +35% Overdrive',
    special: 'cleanup_magnet',
    specialText: 'Expands Strip-Mine Sweep threshold to 8%',
    bonus: { miningRadiusAdd: 0.8, coreDamageMult: 0.65, echoChanceAdd: 0.12, overdriveGainMult: 0.35 },
  },
  {
    id: 'rel_dyson_key',
    name: 'Dyson Architect Key',
    rarity: 'mythic',
    icon: '🔑',
    description: 'Master override key recovered from a Type-II megastructure.',
    effectText: '+55% Drone Damage, +40% Drone Speed & +45% Ore Value',
    bonus: { droneDamageMult: 0.55, droneSpeedMult: 0.4, valueMult: 0.45 },
  },
  {
    id: 'rel_void_mirror',
    name: 'Obsidian Void Mirror',
    rarity: 'mythic',
    icon: '◈',
    description: 'Reflects strikes across parallel dark-matter strata.',
    effectText: '+2 Prismatic Ricochets, +14% Temporal Echo & +1.6x Crit Multiplier',
    special: 'weakpoint_core_lance',
    specialText: 'Weakpoint hits fire a bonus core-piercing lance',
    bonus: { prismaticAdd: 2, echoChanceAdd: 0.14, critMultAdd: 1.6 },
  },

  // ===================== COSMIC (3 — Galaxy IV Endgame) =====================
  {
    id: 'rel_omega_prism',
    name: 'Chronos-Ω Singularity Lens',
    rarity: 'cosmic',
    icon: '⚛',
    description: 'Warps local spacetime into an unstoppable excavation aperture.',
    effectText: '+1.2 Voxel Radius, +85% Beam Damage & +75% Ore Value',
    special: 'overdrive_refund',
    specialText: 'Super-Weapons refund 15% Overdrive charge',
    bonus: { miningRadiusAdd: 1.2, beamDamageMult: 0.85, valueMult: 0.75 },
  },
  {
    id: 'rel_eternal_fleet',
    name: 'Sovereign Armada Core',
    rarity: 'cosmic',
    icon: '👑',
    description: 'Quantum hive-mind orchestrating every orbital vessel in unison.',
    effectText: '+90% Drone Damage, +60% Drone Speed & +18% Temporal Echo',
    special: 'drone_weakpoint_hunter',
    specialText: 'Drones can detonate Tectonic Weakpoints',
    bonus: { droneDamageMult: 0.9, droneSpeedMult: 0.6, echoChanceAdd: 0.18 },
  },
  {
    id: 'rel_akashic_shard',
    name: 'Akashic Void Shard',
    rarity: 'cosmic',
    icon: '🌌',
    description: 'Contains the blueprint of every celestial body in the multiverse.',
    effectText: '+75% Beam/Drone/Value/Core Damage & +2 Prismatic Ricochets',
    bonus: {
      beamDamageMult: 0.75,
      droneDamageMult: 0.75,
      valueMult: 0.75,
      coreDamageMult: 0.75,
      prismaticAdd: 2,
    },
  },
];

export const RELIC_MAP: Record<string, RelicModuleDef> = Object.fromEntries(
  RELIC_MODULES.map((r) => [r.id, r]),
);

/**
 * Rolls a random Relic Module weighted cleanly by celestial body tier (1..16+).
 */
export function rollRelicDrop(bodyTier: number, ownedIds: string[]): RelicModuleDef {
  const r = Math.random();
  let rarity: RelicRarity = 'common';
  if (bodyTier >= 13 && r > 0.84) rarity = 'cosmic';
  else if (bodyTier >= 9 && r > 0.76) rarity = 'mythic';
  else if (bodyTier >= 6 && r > 0.58) rarity = 'epic';
  else if (bodyTier >= 3 && r > 0.36) rarity = 'rare';

  const pool = RELIC_MODULES.filter((m) => m.rarity === rarity);
  const unowned = pool.filter((m) => !ownedIds.includes(m.id));
  const pickFrom = unowned.length > 0 ? unowned : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}
