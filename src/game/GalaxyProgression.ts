import { BodyBiomeOverlay, BodyMorphology, CelestialBodyDef } from './CelestialBodies';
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
    subtitle: 'Iron meteoroids, metallic asteroids, and crystal comets.',
    accent: '#38bdf8',
    unlockRequirement: 'Unlocked from start',
    tierRange: [1, 4],
    hardnessMult: 1,
    valueMult: 1,
    shardMult: 1,
  },
  {
    id: 'moons-worlds',
    index: 1,
    name: 'Galaxy II — Moons & Worlds',
    subtitle: 'Lunar satellites, volcanic magma moons, terrestrial worlds, and ringed super-earths.',
    accent: '#34d399',
    unlockRequirement: 'Crack Halley-X (Tier 4)',
    tierRange: [5, 8],
    hardnessMult: 1.0,
    valueMult: 1.25,
    shardMult: 1.35,
  },
  {
    id: 'stellar-core',
    index: 2,
    name: 'Galaxy III — Stellar & Cryo Core',
    subtitle: 'Neutron pulsars, ringed ice giants, crimson dwarfs, and blue supergiants.',
    accent: '#fb923c',
    unlockRequirement: 'Crack Aurelia (Tier 8)',
    tierRange: [9, 12],
    hardnessMult: 1.0,
    valueMult: 1.6,
    shardMult: 1.8,
  },
  {
    id: 'void-expanse',
    index: 3,
    name: 'Galaxy IV — Void Expanse',
    subtitle: 'Dyson megacubes, hypergiant rings, void monoliths, and galactic singularities.',
    accent: '#c084fc',
    unlockRequirement: 'Crack Rigel-Blue (Tier 12)',
    tierRange: [13, 16],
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

const MORPHOLOGIES: { id: BodyMorphology; label: string }[] = [
  { id: 'sphere', label: 'Classic World' },
  { id: 'oblate', label: 'Fast-Spin Oblate' },
  { id: 'twin_lobe', label: 'Contact Binary' },
  { id: 'cratered', label: 'Scarred Crater' },
  { id: 'spired', label: 'Crystal Spires' },
  { id: 'fissured', label: 'Tectonic Rift' },
  { id: 'hollow_geode', label: 'Hollow Geode' },
  { id: 'faceted', label: 'Relic Polyhedron' },
];

const BIOME_OVERLAYS: { id: BodyBiomeOverlay; label: string }[] = [
  { id: 'native', label: 'Native Strata' },
  { id: 'obsidian_ember', label: 'Magma Veined' },
  { id: 'amethyst_geode', label: 'Amethyst Geode' },
  { id: 'emerald_spire', label: 'Emerald Crystal' },
  { id: 'cryo_glacier', label: 'Cryo Frosted' },
  { id: 'gilded_alloy', label: 'Gilded Alloy' },
];

/**
 * Procedurally generates a fresh, visually unique celestial body instance within its archetype's
 * 1x1x1 base voxel scale tier — combining 8 distinct 3D morphologies, 6 biome overlays,
 * tilted rings, orbiting harvestable voxel moonlets, and Planetary Mutators!
 */
export function instantiateProceduralArchetype(
  archetype: CelestialBodyDef,
  variantIndex: number,
): CelestialBodyDef {
  if (variantIndex <= 0) return archetype;

  // Deterministic LCG mix for rich variety per variantIndex
  const seed = (Math.imul(archetype.seed ^ variantIndex, 2654435761) + variantIndex * 7919) >>> 0;
  const h1 = (seed >>> 3) & 0xffff;
  const h2 = (seed >>> 11) & 0xffff;
  const h3 = (seed >>> 19) & 0xffff;

  const mutator = PLANETARY_MUTATORS[h1 % PLANETARY_MUTATORS.length];
  const morph = MORPHOLOGIES[h2 % MORPHOLOGIES.length];
  const biome = BIOME_OVERLAYS[h3 % BIOME_OVERLAYS.length];
  const letter = SUFFIX_LETTERS[variantIndex % SUFFIX_LETTERS.length];
  const num = (seed % 89) + 11;

  // Subtle +/- 2 voxel diameter variance while preserving archetype scale tier & 1x1x1 base unit
  const diamJitter = ((seed % 3) - 1) * 2;
  const diameter = Math.max(9, Math.min(195, archetype.diameter + diamJitter));
  const radius = diameter / 2;
  const coreRadius = Math.max(1.6, archetype.coreRadius * (diameter / archetype.diameter));

  const addRing = Boolean(mutator.extraRing && !archetype.hasRing && diameter >= 17);
  const ringTilt = (((seed % 11) - 5) / 5) * 0.42; // -24 deg to +24 deg
  const moonletCount = diameter >= 17 && (h3 % 3 === 0) ? (h1 % 2) + 1 : 0;

  const traits: string[] = [morph.label];
  if (biome.id !== 'native') traits.push(biome.label);
  traits.push(mutator.name);
  if (moonletCount > 0) traits.push(`${moonletCount} Moonlet${moonletCount > 1 ? 's' : ''}`);

  return {
    ...archetype,
    name: `${archetype.name.split(' ')[0]}-${num}${letter}`,
    subtitle: `${traits.join(' • ')} — ${mutator.description}`,
    diameter,
    radius,
    coreRadius,
    seed,
    morphology: morph.id,
    biomeOverlay: biome.id,
    moonletCount,
    ringTilt,
    traits,
    rareVeinBonus: mutator.rareVeinBonus ?? 0,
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
