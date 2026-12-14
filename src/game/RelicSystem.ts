export type RelicRarity = 'common' | 'rare' | 'epic' | 'mythic';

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
  bonus: RelicBonus;
}

export const RARITY_COLORS: Record<RelicRarity, { border: string; text: string; bg: string }> = {
  common: { border: '#94a3b8', text: '#cbd5e1', bg: 'rgba(148, 163, 184, 0.14)' },
  rare: { border: '#38bdf8', text: '#7dd3fc', bg: 'rgba(56, 189, 248, 0.16)' },
  epic: { border: '#c084fc', text: '#e9d5ff', bg: 'rgba(192, 132, 252, 0.18)' },
  mythic: { border: '#fde047', text: '#fef08a', bg: 'rgba(253, 224, 71, 0.2)' },
};

export const RELIC_MODULES: RelicModuleDef[] = [
  {
    id: 'rel_focus_lens',
    name: 'Aether Focus Lens',
    rarity: 'common',
    icon: '◎',
    description: 'Precision crystal lens recovered from ancient meteoric strata.',
    effectText: '+30% Beam Damage & +0.4 Voxel Radius',
    bonus: { beamDamageMult: 0.3, miningRadiusAdd: 0.4 },
  },
  {
    id: 'rel_assay_prism',
    name: 'Assay Multiplier Prism',
    rarity: 'common',
    icon: '◆',
    description: 'Refracts extracted mineral dust into pure high-grade ingots.',
    effectText: '+35% All Ore Credit Value',
    bonus: { valueMult: 0.35 },
  },
  {
    id: 'rel_drone_relay',
    name: 'Swarm Sync Relay',
    rarity: 'common',
    icon: '❖',
    description: 'Synchronizes orbital drone targeting matrices.',
    effectText: '+25% Drone Speed & +25% Drone Damage',
    bonus: { droneSpeedMult: 0.25, droneDamageMult: 0.25 },
  },
  {
    id: 'rel_core_magnet',
    name: 'Core Resonance Magnet',
    rarity: 'rare',
    icon: '◉',
    description: 'Locks beam harmonics directly onto planetary core frequencies.',
    effectText: '+80% Core Damage & +25% Overdrive Charge',
    bonus: { coreDamageMult: 0.8, overdriveGainMult: 0.25 },
  },
  {
    id: 'rel_crit_cascade',
    name: 'Crit Cascade Capacitor',
    rarity: 'rare',
    icon: '✸',
    description: 'Stores kinetic energy from clicks to amplify seismic bursts.',
    effectText: '+1.4x Crit Multiplier & +1 Prismatic Ricochet',
    bonus: { critMultAdd: 1.4, prismaticAdd: 1 },
  },
  {
    id: 'rel_overdrive_cell',
    name: 'Hyper-Flux Capacitor',
    rarity: 'rare',
    icon: '⚡',
    description: 'Dramatically accelerates Super-Weapon Overdrive charging.',
    effectText: '+60% Overdrive Charge Speed & +25% Beam Damage',
    bonus: { overdriveGainMult: 0.6, beamDamageMult: 0.25 },
  },
  {
    id: 'rel_chain_coil',
    name: 'Chrono-Echo Coil',
    rarity: 'epic',
    icon: '∬',
    description: 'Bends local time so strikes ripple twice through solid rock.',
    effectText: '+14% Temporal Echo Chance & +45% Drone Damage',
    bonus: { echoChanceAdd: 0.14, droneDamageMult: 0.45 },
  },
  {
    id: 'rel_singularity_lens',
    name: 'Singularity Aperture',
    rarity: 'epic',
    icon: '🌀',
    description: 'Expands your excavation beam with miniature gravity lensing.',
    effectText: '+1.2 Voxel Mining Radius & +55% Ore Value',
    bonus: { miningRadiusAdd: 1.2, valueMult: 0.55 },
  },
  {
    id: 'rel_stellar_heart',
    name: 'Heart of a Dying Star',
    rarity: 'mythic',
    icon: '☀',
    description: 'Radiant relic forged inside a collapsed crimson dwarf.',
    effectText: '+90% Beam & Drone Damage, +75% Ore Value, +2 Prismatic Ricochets',
    bonus: { beamDamageMult: 0.9, droneDamageMult: 0.9, valueMult: 0.75, prismaticAdd: 2 },
  },
  {
    id: 'rel_genesis_cube',
    name: 'The Genesis Voxel',
    rarity: 'mythic',
    icon: '✦',
    description: 'A perfect 1×1×1 primordial cube older than the galaxy itself.',
    effectText: '+1.6 Voxel Radius, +100% Core Damage, +18% Temporal Echo, +50% Overdrive',
    bonus: { miningRadiusAdd: 1.6, coreDamageMult: 1.0, echoChanceAdd: 0.18, overdriveGainMult: 0.5 },
  },
];

export const RELIC_MAP: Record<string, RelicModuleDef> = Object.fromEntries(
  RELIC_MODULES.map((r) => [r.id, r]),
);

/**
 * Rolls a random Relic Module weighted by celestial body tier.
 */
export function rollRelicDrop(bodyTier: number, ownedIds: string[]): RelicModuleDef {
  const r = Math.random();
  let rarity: RelicRarity = 'common';
  if (bodyTier >= 6 && r > 0.86) rarity = 'mythic';
  else if (bodyTier >= 4 && r > 0.65) rarity = 'epic';
  else if (bodyTier >= 2 && r > 0.38) rarity = 'rare';

  const pool = RELIC_MODULES.filter((m) => m.rarity === rarity);
  const unowned = pool.filter((m) => !ownedIds.includes(m.id));
  const pickFrom = unowned.length > 0 ? unowned : pool;
  return pickFrom[Math.floor(Math.random() * pickFrom.length)];
}
