import { MaterialId } from '../engine/VoxelConstants';

export type BodyMorphology =
  | 'sphere'
  | 'oblate'
  | 'twin_lobe'
  | 'cratered'
  | 'spired'
  | 'fissured'
  | 'hollow_geode'
  | 'faceted';

export type BodyBiomeOverlay =
  | 'native'
  | 'obsidian_ember'
  | 'amethyst_geode'
  | 'emerald_spire'
  | 'cryo_glacier'
  | 'gilded_alloy';

export interface CelestialBodyDef {
  id: string;
  tier: number;
  galaxyIndex: 0 | 1 | 2 | 3;
  name: string;
  classification: string;
  subtitle: string;
  /** Exact diameter in 1x1x1 base voxel units */
  diameter: number;
  /** Radius in 1x1x1 base voxel units */
  radius: number;
  /** Core radius in 1x1x1 base voxel units */
  coreRadius: number;
  /** Procedural 3D silhouette morphology */
  morphology?: BodyMorphology;
  /** Procedural surface biome tint/strata remix */
  biomeOverlay?: BodyBiomeOverlay;
  /** Optional harvestable 1x1x1 voxel moonlets orbiting outside the main body */
  moonletCount?: number;
  /** Optional tilt angle (radians) for planetary rings */
  ringTilt?: number;
  /** Human-readable procedural trait tags shown in HUD */
  traits?: string[];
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
  // ===================== GALAXY I — SOL RIM (Tiers 1–4) =====================
  {
    id: 'pebble-7',
    tier: 1,
    galaxyIndex: 0,
    name: 'Pebble-7',
    classification: 'Iron Meteoroid',
    subtitle: 'A tumbling nickel-iron shard drifting in the outer belt.',
    diameter: 9,
    radius: 4.5,
    coreRadius: 1.65,
    seed: 104729,
    hardnessMultiplier: 1.8,
    valueMultiplier: 1.0,
    coreShardReward: 2,
    starlightReward: 0,
    masteryBonus: 0.25,
    atmosphereColor: 0x6c8cff,
    coreGlowColor: 0xff5a36,
    ambientTint: 0x1c2541,
    primaryMaterials: [MaterialId.Regolith, MaterialId.IronOre, MaterialId.CoreMatter],
  },
  {
    id: 'vesta-iv',
    tier: 2,
    galaxyIndex: 0,
    name: 'Vesta-IV',
    classification: 'Metallic Proto-Asteroid',
    subtitle: 'A shattered alloy-rich planetesimal exposing bright brushed-metal seams.',
    diameter: 13,
    radius: 6.5,
    coreRadius: 2.0,
    seed: 162451,
    hardnessMultiplier: 6.0,
    valueMultiplier: 2.0,
    coreShardReward: 3,
    starlightReward: 0,
    masteryBonus: 0.3,
    atmosphereColor: 0x94a3b8,
    coreGlowColor: 0xff7b29,
    ambientTint: 0x1e2430,
    primaryMaterials: [MaterialId.Regolith, MaterialId.Bedrock, MaterialId.IronOre, MaterialId.CoreMatter],
  },
  {
    id: 'ceres-minor',
    tier: 3,
    galaxyIndex: 0,
    name: 'Ceres Minor',
    classification: 'Chondrite Asteroid',
    subtitle: 'Cratered carbonaceous stone laced with glowing emerald veins.',
    diameter: 19,
    radius: 9.5,
    coreRadius: 2.5,
    seed: 229403,
    hardnessMultiplier: 22,
    valueMultiplier: 4.2,
    coreShardReward: 5,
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
    tier: 4,
    galaxyIndex: 0,
    name: 'Halley-X',
    classification: 'Crystal Comet (Anomaly)',
    subtitle: 'A hyper-velocity icy comet trailing a harvestable 1×1×1 crystal tail.',
    diameter: 25,
    radius: 12.5,
    coreRadius: 2.9,
    hasCometTail: true,
    isAnomaly: true,
    seed: 314159,
    hardnessMultiplier: 90,
    valueMultiplier: 9.5,
    coreShardReward: 9,
    starlightReward: 2,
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

  // ===================== GALAXY II — MOONS & WORLDS (Tiers 5–8) =====================
  {
    id: 'selene',
    tier: 5,
    galaxyIndex: 1,
    name: 'Selene',
    classification: 'Cratered Moon',
    subtitle: 'Ancient lunar satellite hiding cyan titanium seams beneath dark basalt.',
    diameter: 33,
    radius: 16.5,
    coreRadius: 3.6,
    seed: 381947,
    hardnessMultiplier: 380,
    valueMultiplier: 22,
    coreShardReward: 14,
    starlightReward: 4,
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
    id: 'io-ignis',
    tier: 6,
    galaxyIndex: 1,
    name: 'Io-Ignis',
    classification: 'Volcanic Magma Moon',
    subtitle: 'Tidally heated volcanic moon cracked with rivers of molten gold & magma.',
    diameter: 41,
    radius: 20.5,
    coreRadius: 4.3,
    seed: 448127,
    hardnessMultiplier: 1650,
    valueMultiplier: 50,
    coreShardReward: 22,
    starlightReward: 7,
    masteryBonus: 0.65,
    atmosphereColor: 0xff5a1f,
    coreGlowColor: 0xffb84d,
    ambientTint: 0x2b140d,
    primaryMaterials: [
      MaterialId.Basalt,
      MaterialId.MagmaRock,
      MaterialId.GoldOre,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'terravox',
    tier: 7,
    galaxyIndex: 1,
    name: 'Terravox',
    classification: 'Terrestrial World',
    subtitle: 'Verdant continents, crystallized oceans, and a roaring diamond-studded mantle.',
    diameter: 51,
    radius: 25.5,
    coreRadius: 5.0,
    seed: 512981,
    hardnessMultiplier: 7500,
    valueMultiplier: 115,
    coreShardReward: 34,
    starlightReward: 12,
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
    id: 'aurelia',
    tier: 8,
    galaxyIndex: 1,
    name: 'Aurelia',
    classification: 'Ringed Golden Super-Earth',
    subtitle: 'A colossal mineral-rich super-earth encircled by a shimmering golden voxel ring.',
    diameter: 63,
    radius: 31.5,
    coreRadius: 5.8,
    hasRing: true,
    ringInnerRadius: 38,
    ringOuterRadius: 47,
    seed: 571831,
    hardnessMultiplier: 36000,
    valueMultiplier: 270,
    coreShardReward: 52,
    starlightReward: 20,
    masteryBonus: 0.9,
    atmosphereColor: 0xf7c948,
    coreGlowColor: 0xffe45e,
    ambientTint: 0x261e0d,
    primaryMaterials: [
      MaterialId.Silicate,
      MaterialId.GoldOre,
      MaterialId.DiamondOre,
      MaterialId.Bedrock,
      MaterialId.CoreMatter,
    ],
  },

  // ===================== GALAXY III — STELLAR & CRYO CORE (Tiers 9–12) =====================
  {
    id: 'vela-09',
    tier: 9,
    galaxyIndex: 2,
    name: 'Vela-09',
    classification: 'Neutron Pulsar (Anomaly)',
    subtitle: 'A magnetized collapsed star blasting twin polar voxel plasma jets into space.',
    diameter: 75,
    radius: 37.5,
    coreRadius: 6.6,
    hasPolarJets: true,
    isAnomaly: true,
    seed: 609811,
    hardnessMultiplier: 180000,
    valueMultiplier: 650,
    coreShardReward: 80,
    starlightReward: 32,
    masteryBonus: 1.05,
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
    tier: 10,
    galaxyIndex: 2,
    name: 'Cryon-IX',
    classification: 'Ringed Ice Giant',
    subtitle: 'A towering cryogenic titan encircled by a harvestable voxel debris ring.',
    diameter: 91,
    radius: 45.5,
    coreRadius: 7.8,
    hasRing: true,
    ringInnerRadius: 54,
    ringOuterRadius: 66,
    seed: 774123,
    hardnessMultiplier: 950000,
    valueMultiplier: 1600,
    coreShardReward: 125,
    starlightReward: 52,
    masteryBonus: 1.25,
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
    tier: 11,
    galaxyIndex: 2,
    name: 'Sol-Ignis',
    classification: 'Crimson Dwarf Star',
    subtitle: 'Solidified stellar plasma radiating immense energy from a fusion heart.',
    diameter: 111,
    radius: 55.5,
    coreRadius: 9.2,
    seed: 918273,
    hardnessMultiplier: 5200000,
    valueMultiplier: 4000,
    coreShardReward: 195,
    starlightReward: 85,
    masteryBonus: 1.5,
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
    id: 'rigel-blue',
    tier: 12,
    galaxyIndex: 2,
    name: 'Rigel-Blue',
    classification: 'Blue Supergiant (Anomaly)',
    subtitle: 'Hyper-luminous blue star venting twin relativistic polar plasma jets.',
    diameter: 131,
    radius: 65.5,
    coreRadius: 10.6,
    hasPolarJets: true,
    isAnomaly: true,
    seed: 1092837,
    hardnessMultiplier: 30000000,
    valueMultiplier: 10000,
    coreShardReward: 300,
    starlightReward: 135,
    masteryBonus: 1.85,
    atmosphereColor: 0x38bdf8,
    coreGlowColor: 0x5cf2ff,
    ambientTint: 0x0a1c36,
    primaryMaterials: [
      MaterialId.CryoIce,
      MaterialId.DiamondOre,
      MaterialId.Solarite,
      MaterialId.ExoticQuartz,
      MaterialId.CoreMatter,
    ],
  },

  // ===================== GALAXY IV — VOID EXPANSE (Tiers 13–16) =====================
  {
    id: 'forge-prime',
    tier: 13,
    galaxyIndex: 3,
    name: 'Forge-Prime',
    classification: 'Dyson Alloy Megacube',
    subtitle: 'A colossal brushed-steel Type-II cubic citadel shielding a fusion core.',
    diameter: 149,
    radius: 74.5,
    coreRadius: 11.8,
    isAnomaly: true,
    seed: 1219483,
    hardnessMultiplier: 180000000,
    valueMultiplier: 26000,
    coreShardReward: 460,
    starlightReward: 220,
    masteryBonus: 2.2,
    atmosphereColor: 0x94a3b8,
    coreGlowColor: 0xffe45e,
    ambientTint: 0x131926,
    primaryMaterials: [
      MaterialId.DysonHull,
      MaterialId.Bedrock,
      MaterialId.Solarite,
      MaterialId.TitaniumOre,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'aethelgard',
    tier: 14,
    galaxyIndex: 3,
    name: 'Aethelgard',
    classification: 'Dyson Hypergiant',
    subtitle: 'A colossal Type-II megastructure ring-world encasing a dark-matter core.',
    diameter: 165,
    radius: 82.5,
    coreRadius: 12.8,
    hasRing: true,
    ringInnerRadius: 92,
    ringOuterRadius: 104,
    seed: 1337421,
    hardnessMultiplier: 1100000000,
    valueMultiplier: 68000,
    coreShardReward: 700,
    starlightReward: 350,
    masteryBonus: 2.6,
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
    id: 'nyx-void',
    tier: 15,
    galaxyIndex: 3,
    name: 'Nyx-Void',
    classification: 'Void Monolith (Anomaly)',
    subtitle: 'An impossible geometric dark-matter octahedron humming with ancient relics.',
    diameter: 181,
    radius: 90.5,
    coreRadius: 14.0,
    isAnomaly: true,
    seed: 4449123,
    hardnessMultiplier: 7200000000,
    valueMultiplier: 180000,
    coreShardReward: 1050,
    starlightReward: 560,
    masteryBonus: 3.2,
    atmosphereColor: 0x9d4edd,
    coreGlowColor: 0xff3d8b,
    ambientTint: 0x140824,
    primaryMaterials: [
      MaterialId.DarkMatter,
      MaterialId.ExoticQuartz,
      MaterialId.AncientRelic,
      MaterialId.Basalt,
      MaterialId.CoreMatter,
    ],
  },
  {
    id: 'chronos-omega',
    tier: 16,
    galaxyIndex: 3,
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
    hardnessMultiplier: 48000000000,
    valueMultiplier: 500000,
    coreShardReward: 1600,
    starlightReward: 900,
    masteryBonus: 4.5,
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
