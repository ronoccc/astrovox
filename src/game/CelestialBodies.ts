import { MaterialId } from '../engine/VoxelConstants';

export interface CelestialBodyDef {
  id: string;
  tier: number;
  name: string;
  classification: string;
  subtitle: string;
  /** Exact diameter in 1x1x1 base voxel units */
  diameter: number;
  /** Radius in 1x1x1 base voxel units */
  radius: number;
  /** Core radius in 1x1x1 base voxel units */
  coreRadius: number;
  /** Special structural features built from exact 1x1x1 voxels */
  hasRing?: boolean;
  ringInnerRadius?: number;
  ringOuterRadius?: number;
  hasDualRings?: boolean;
  hasCometTail?: boolean;
  hasPolarJets?: boolean;
  isAnomaly?: boolean;
  seed: number;
  /** Multiplier applied to voxel HP on this body */
  hardnessMultiplier: number;
  /** Multiplier applied to voxel credit value on this body */
  valueMultiplier: number;
  /** Core Shards awarded when cracking the core */
  coreShardReward: number;
  /** Starlight awarded when cracking the core */
  starlightReward: number;
  /** Permanent credit multiplier gained for 100% strip-mining this body */
  masteryBonus: number;
  atmosphereColor: number;
  coreGlowColor: number;
  ambientTint: number;
  primaryMaterials: MaterialId[];
}

export const CELESTIAL_BODIES: CelestialBodyDef[] = [
  {
    id: 'pebble-7',
    tier: 1,
    name: 'Pebble-7',
    classification: 'Iron Meteoroid',
    subtitle: 'A tumbling nickel-iron shard drifting in the outer belt.',
    diameter: 9,
    radius: 4.5,
    coreRadius: 1.65,
    seed: 104729,
    hardnessMultiplier: 1.5,
    valueMultiplier: 1.0,
    coreShardReward: 3,
    starlightReward: 0,
    masteryBonus: 0.25,
    atmosphereColor: 0x6c8cff,
    coreGlowColor: 0xff5a36,
    ambientTint: 0x1c2541,
    primaryMaterials: [MaterialId.Regolith, MaterialId.IronOre, MaterialId.CoreMatter],
  },
  {
    id: 'ceres-minor',
    tier: 2,
    name: 'Ceres Minor',
    classification: 'Chondrite Asteroid',
    subtitle: 'Cratered carbonaceous stone laced with conductive copper veins.',
    diameter: 17,
    radius: 8.5,
    coreRadius: 2.4,
    seed: 229403,
    hardnessMultiplier: 3.2,
    valueMultiplier: 2.6,
    coreShardReward: 8,
    starlightReward: 0,
    masteryBonus: 0.35,
    atmosphereColor: 0xd99b52,
    coreGlowColor: 0xff8c24,
    ambientTint: 0x261f1a,
    primaryMaterials: [
      MaterialId.Silicate,
      MaterialId.Regolith,
      MaterialId.CopperOre,
      MaterialId.IronOre,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'halley-x',
    tier: 3,
    name: 'Halley-X',
    classification: 'Crystal Comet (Anomaly)',
    subtitle: 'A hyper-velocity icy comet trailing a harvestable 1×1×1 crystal tail.',
    diameter: 25,
    radius: 12.5,
    coreRadius: 2.9,
    hasCometTail: true,
    isAnomaly: true,
    seed: 314159,
    hardnessMultiplier: 7.5,
    valueMultiplier: 6.5,
    coreShardReward: 14,
    starlightReward: 3,
    masteryBonus: 0.45,
    atmosphereColor: 0x2dd4bf,
    coreGlowColor: 0x5cf2ff,
    ambientTint: 0x0d262b,
    primaryMaterials: [
      MaterialId.CryoIce,
      MaterialId.DiamondOre,
      MaterialId.AncientRelic,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'selene',
    tier: 4,
    name: 'Selene',
    classification: 'Cratered Moon',
    subtitle: 'Ancient lunar satellite hiding titanium seams beneath dark basalt.',
    diameter: 35,
    radius: 17.5,
    coreRadius: 3.8,
    seed: 381947,
    hardnessMultiplier: 18,
    valueMultiplier: 16,
    coreShardReward: 24,
    starlightReward: 8,
    masteryBonus: 0.55,
    atmosphereColor: 0x9cb8e8,
    coreGlowColor: 0x5ce1e6,
    ambientTint: 0x162033,
    primaryMaterials: [
      MaterialId.LunarDust,
      MaterialId.Basalt,
      MaterialId.TitaniumOre,
      MaterialId.AncientRelic,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'terravox',
    tier: 5,
    name: 'Terravox',
    classification: 'Terrestrial World',
    subtitle: 'Verdant continents, crystallized oceans, and a roaring diamond-studded mantle.',
    diameter: 51,
    radius: 25.5,
    coreRadius: 5.0,
    seed: 512981,
    hardnessMultiplier: 48,
    valueMultiplier: 45,
    coreShardReward: 55,
    starlightReward: 22,
    masteryBonus: 0.75,
    atmosphereColor: 0x3db5ff,
    coreGlowColor: 0xff3d8b,
    ambientTint: 0x112536,
    primaryMaterials: [
      MaterialId.VerdantCrust,
      MaterialId.OceanWater,
      MaterialId.Bedrock,
      MaterialId.GoldOre,
      MaterialId.MagmaRock,
      MaterialId.DiamondOre,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'vela-09',
    tier: 6,
    name: 'Vela-09',
    classification: 'Neutron Pulsar (Anomaly)',
    subtitle: 'A magnetized collapsed star blasting twin polar voxel plasma jets into space.',
    diameter: 71,
    radius: 35.5,
    coreRadius: 6.4,
    hasPolarJets: true,
    isAnomaly: true,
    seed: 609811,
    hardnessMultiplier: 160,
    valueMultiplier: 140,
    coreShardReward: 110,
    starlightReward: 48,
    masteryBonus: 0.95,
    atmosphereColor: 0xc084fc,
    coreGlowColor: 0x38f9b5,
    ambientTint: 0x1d1136,
    primaryMaterials: [
      MaterialId.Permafrost,
      MaterialId.ExoticQuartz,
      MaterialId.Solarite,
      MaterialId.DarkMatter,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'cryon-ix',
    tier: 7,
    name: 'Cryon-IX',
    classification: 'Ringed Ice Giant',
    subtitle: 'A towering cryogenic titan encircled by a harvestable voxel debris ring.',
    diameter: 95,
    radius: 47.5,
    coreRadius: 8.0,
    hasRing: true,
    ringInnerRadius: 56,
    ringOuterRadius: 68,
    seed: 774123,
    hardnessMultiplier: 520,
    valueMultiplier: 420,
    coreShardReward: 180,
    starlightReward: 75,
    masteryBonus: 1.15,
    atmosphereColor: 0x70d6ff,
    coreGlowColor: 0xc973ff,
    ambientTint: 0x0f1f3d,
    primaryMaterials: [
      MaterialId.CryoIce,
      MaterialId.Permafrost,
      MaterialId.ExoticQuartz,
      MaterialId.DiamondOre,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'sol-ignis',
    tier: 8,
    name: 'Sol-Ignis',
    classification: 'Crimson Dwarf Star',
    subtitle: 'Solidified stellar plasma radiating immense energy from a fusion heart.',
    diameter: 129,
    radius: 64.5,
    coreRadius: 10.5,
    seed: 918273,
    hardnessMultiplier: 1900,
    valueMultiplier: 1400,
    coreShardReward: 380,
    starlightReward: 190,
    masteryBonus: 1.6,
    atmosphereColor: 0xff6b2b,
    coreGlowColor: 0xffe45e,
    ambientTint: 0x2e120a,
    primaryMaterials: [
      MaterialId.SolarPlasma,
      MaterialId.MagmaRock,
      MaterialId.Solarite,
      MaterialId.GoldOre,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'aethelgard',
    tier: 9,
    name: 'Aethelgard',
    classification: 'Dyson Hypergiant',
    subtitle: 'A colossal Type-II megastructure encasing a dark-matter genesis core.',
    diameter: 161,
    radius: 80.5,
    coreRadius: 12.5,
    hasRing: true,
    ringInnerRadius: 90,
    ringOuterRadius: 102,
    seed: 1337421,
    hardnessMultiplier: 7500,
    valueMultiplier: 5200,
    coreShardReward: 950,
    starlightReward: 520,
    masteryBonus: 2.5,
    atmosphereColor: 0xb16bff,
    coreGlowColor: 0x38f9b5,
    ambientTint: 0x160f2b,
    primaryMaterials: [
      MaterialId.DysonHull,
      MaterialId.Solarite,
      MaterialId.DarkMatter,
      MaterialId.AncientRelic,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'chronos-omega',
    tier: 10,
    name: 'Chronos-Ω',
    classification: 'Galactic Singularity (Apex)',
    subtitle: 'Twin orthogonal Dyson rings orbiting a 195-voxel dark-matter singularity.',
    diameter: 195,
    radius: 97.5,
    coreRadius: 15.0,
    hasRing: true,
    hasDualRings: true,
    ringInnerRadius: 108,
    ringOuterRadius: 118,
    isAnomaly: true,
    seed: 9999991,
    hardnessMultiplier: 35000,
    valueMultiplier: 22000,
    coreShardReward: 2600,
    starlightReward: 1500,
    masteryBonus: 4.0,
    atmosphereColor: 0x38f9b5,
    coreGlowColor: 0xfde047,
    ambientTint: 0x081c24,
    primaryMaterials: [
      MaterialId.DysonHull,
      MaterialId.DarkMatter,
      MaterialId.Solarite,
      MaterialId.ExoticQuartz,
      MaterialId.AncientRelic,
      MaterialId.CoreMatter,
    ],
  },
];

export function getBodyById(id: string): CelestialBodyDef {
  return CELESTIAL_BODIES.find((b) => b.id === id) ?? CELESTIAL_BODIES[0];
}
