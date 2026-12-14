import { CelestialBodyDef } from './CelestialBodies';
import { MaterialId } from '../engine/VoxelConstants';

export interface GalaxyDef {
  id: string;
  index: number;
  name: string;
  subtitle: string;
  accent: string;
  unlockRequirement: string;
  tierRange: [number, number]; // inclusive tier numbers in CELESTIAL_BODIES or procedural archetypes
  hardnessMult: number;
  valueMult: number;
  shardMult: number;
}

export const GALAXIES: GalaxyDef[] = [
  {
    id: 'sol-rim',
    index: 0,
    name: 'Galaxy I — Sol Rim',
    subtitle: 'Outer meteoroid belts, crystal comets, moons, and terrestrial worlds.',
    accent: '#38bdf8',
    unlockRequirement: 'Unlocked from start',
    tierRange: [1, 5],
    hardnessMult: 1,
    valueMult: 1,
    shardMult: 1,
  },
  {
    id: 'cryo-nebula',
    index: 1,
    name: 'Galaxy II — Cryo Nebula',
    subtitle: 'Pulsars, ringed ice giants, and cryogenic anomalies.',
    accent: '#2dd4bf',
    unlockRequirement: 'Crack Terravox (Tier 5) or 1+ Supernova',
    tierRange: [6, 7],
    hardnessMult: 1.0,
    valueMult: 1.25,
    shardMult: 1.35,
  },
  {
    id: 'inferno-core',
    index: 2,
    name: 'Galaxy III — Inferno Core',
    subtitle: 'Crimson dwarf stars, Dyson hypergiants, and dark-matter singularities.',
    accent: '#fb923c',
    unlockRequirement: 'Crack Cryon-IX (Tier 7) or 1+ Galactic Singularity',
    tierRange: [8, 10],
    hardnessMult: 1.0,
    valueMult: 1.6,
    shardMult: 1.8,
  },
  {
    id: 'void-expanse',
    index: 3,
    name: 'Galaxy IV — Void Expanse',
    subtitle: 'Procedural eldritch anomalies, twin-ring singularities, and infinite deep sectors.',
    accent: '#c084fc',
    unlockRequirement: 'Trigger 1+ Galactic Singularity (Layer 2 Prestige)',
    tierRange: [11, 99],
    hardnessMult: 1.0,
    valueMult: 2.5,
    shardMult: 2.5,
  },
];

export interface PlanetaryMutator {
  id: string;
  name: string;
  badgeColor: string;
  description: string;
  valueMult?: number;
  hardnessMult?: number;
  shardMult?: number;
  rareVeinBonus?: number;
  extraRing?: boolean;
}

export const PLANETARY_MUTATORS: PlanetaryMutator[] = [
  {
    id: 'rich_veins',
    name: 'Rich Veins',
    badgeColor: '#34d399',
    description: '+40% Ore Value & +2 Rare Vein Density',
    valueMult: 1.4,
    rareVeinBonus: 2,
  },
  {
    id: 'radiant_core',
    name: 'Radiant Core',
    badgeColor: '#ff3d8b',
    description: '+65% Core Shards & Starlight on Core Shatter',
    shardMult: 1.65,
  },
  {
    id: 'brittle_crust',
    name: 'Fractured Crust',
    badgeColor: '#38bdf8',
    description: '-25% Voxel Hardness (fast strip-mine!)',
    hardnessMult: 0.75,
  },
  {
    id: 'ancient_hoard',
    name: 'Ancient Hoard',
    badgeColor: '#fde047',
    description: '+55% Value & +35% Core Shards',
    valueMult: 1.55,
    shardMult: 1.35,
  },
  {
    id: 'ringed_anomaly',
    name: 'Orbital Debris Ring',
    badgeColor: '#c084fc',
    description: 'Surrounded by a harvestable 1×1×1 voxel ring (+30% Value)',
    valueMult: 1.3,
    extraRing: true,
  },
];

const SUFFIX_LETTERS = ['α', 'β', 'γ', 'δ', 'ε', 'ζ', 'κ', 'λ', 'σ', 'Ω'];

/**
 * Procedurally generates a fresh celestial body instance that strictly fits within
 * its archetype's 1x1x1 base voxel unit ladder, with a unique designation, seed,
 * and optional Planetary Mutator for replayable variety.
 */
export function instantiateProceduralArchetype(
  archetype: CelestialBodyDef,
  variantIndex: number,
): CelestialBodyDef {
  if (variantIndex <= 0) return archetype;

  const seed = (archetype.seed + variantIndex * 7919) >>> 0;
  const mutator = PLANETARY_MUTATORS[seed % PLANETARY_MUTATORS.length];
  const letter = SUFFIX_LETTERS[variantIndex % SUFFIX_LETTERS.length];
  const num = (seed % 89) + 11;

  // Subtle +/- 2 voxel diameter variance while preserving archetype scale tier & 1x1x1 base unit
  const diamJitter = ((seed % 3) - 1) * 2;
  const diameter = Math.max(9, Math.min(129, archetype.diameter + diamJitter));
  const radius = diameter / 2;
  const coreRadius = Math.max(1.6, archetype.coreRadius * (diameter / archetype.diameter));

  const addRing = Boolean(mutator.extraRing && !archetype.hasRing && diameter >= 17);

  return {
    ...archetype,
    name: `${archetype.name.split(' ')[0]}-${num}${letter}`,
    subtitle: `[${mutator.name}] ${mutator.description} • ${archetype.subtitle}`,
    diameter,
    radius,
    coreRadius,
    seed,
    hasRing: archetype.hasRing || addRing,
    ringInnerRadius: archetype.ringInnerRadius ?? Math.round(radius * 1.28),
    ringOuterRadius: archetype.ringOuterRadius ?? Math.round(radius * 1.5),
    hardnessMultiplier: Number(
      (archetype.hardnessMultiplier * (mutator.hardnessMult ?? 1)).toFixed(2),
    ),
    valueMultiplier: Number(
      (archetype.valueMultiplier * (mutator.valueMult ?? 1)).toFixed(2),
    ),
    coreShardReward: Math.max(
      1,
      Math.round(archetype.coreShardReward * (mutator.shardMult ?? 1)),
    ),
    starlightReward: Math.round(archetype.starlightReward * (mutator.shardMult ?? 1)),
  };
}

/**
 * Maps a raw mined MaterialId into one of the 8 tracked Refinery Raw Ore buckets.
 */
export type RawOreKey =
  | 'iron'
  | 'emerald'
  | 'titanium'
  | 'gold'
  | 'diamond'
  | 'quartz'
  | 'solarite'
  | 'darkMatter';

export interface RawOreMeta {
  key: RawOreKey;
  name: string;
  color: string;
}

export const RAW_ORES: RawOreMeta[] = [
  { key: 'iron', name: 'Ember Iron', color: '#ff6d1f' },
  { key: 'emerald', name: 'Aether Emerald', color: '#2ef28a' },
  { key: 'titanium', name: 'Titanium', color: '#45e3ff' },
  { key: 'gold', name: 'Solar Gold', color: '#ffcf40' },
  { key: 'diamond', name: 'Core Diamond', color: '#5cf2ff' },
  { key: 'quartz', name: 'Exotic Quartz', color: '#c973ff' },
  { key: 'solarite', name: 'Solarite', color: '#ffe45e' },
  { key: 'darkMatter', name: 'Dark Matter', color: '#9d4edd' },
];

export function materialToRawOre(mat: MaterialId): RawOreKey | null {
  switch (mat) {
    case MaterialId.IronOre:
    case MaterialId.MagmaRock:
      return 'iron';
    case MaterialId.CopperOre:
    case MaterialId.AmethystOre:
      return 'emerald';
    case MaterialId.TitaniumOre:
    case MaterialId.Basalt:
      return 'titanium';
    case MaterialId.GoldOre:
      return 'gold';
    case MaterialId.DiamondOre:
      return 'diamond';
    case MaterialId.ExoticQuartz:
    case MaterialId.CryoIce:
      return 'quartz';
    case MaterialId.Solarite:
    case MaterialId.SolarPlasma:
    case MaterialId.DysonHull:
      return 'solarite';
    case MaterialId.DarkMatter:
    case MaterialId.AncientRelic:
    case MaterialId.CoreMatter:
      return 'darkMatter';
    default:
      return null;
  }
}
