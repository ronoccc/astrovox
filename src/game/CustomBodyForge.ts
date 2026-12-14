import { CelestialBodyDef } from './CelestialBodies';
import { MaterialId } from '../engine/VoxelConstants';

export type CustomAnomalyKind = 'none' | 'ring' | 'dualRings' | 'cometTail' | 'polarJets';
export type CustomPaletteTheme = 'obsidian' | 'crystal' | 'terrestrial' | 'solar' | 'dyson';

export interface CustomForgeConfig {
  name: string;
  diameter: number; // 9..129 (exact 1x1x1 base voxel units)
  anomaly: CustomAnomalyKind;
  theme: CustomPaletteTheme;
  seed: number;
}

const THEME_META: Record<
  CustomPaletteTheme,
  {
    idHint: string;
    label: string;
    atmosphereColor: number;
    coreGlowColor: number;
    ambientTint: number;
    materials: MaterialId[];
  }
> = {
  obsidian: {
    idHint: 'pebble-7',
    label: 'Obsidian & Neon Ore',
    atmosphereColor: 0x6c8cff,
    coreGlowColor: 0xff5a36,
    ambientTint: 0x1c2541,
    materials: [MaterialId.Regolith, MaterialId.IronOre, MaterialId.CopperOre, MaterialId.AmethystOre],
  },
  crystal: {
    idHint: 'halley-x',
    label: 'Cryo-Crystal',
    atmosphereColor: 0x2dd4bf,
    coreGlowColor: 0x5cf2ff,
    ambientTint: 0x0d262b,
    materials: [MaterialId.CryoIce, MaterialId.DiamondOre, MaterialId.ExoticQuartz],
  },
  terrestrial: {
    idHint: 'terravox',
    label: 'Terrestrial Biosphere',
    atmosphereColor: 0x3db5ff,
    coreGlowColor: 0xff3d8b,
    ambientTint: 0x112536,
    materials: [MaterialId.VerdantCrust, MaterialId.OceanWater, MaterialId.GoldOre, MaterialId.DiamondOre],
  },
  solar: {
    idHint: 'sol-ignis',
    label: 'Crimson Solar',
    atmosphereColor: 0xff6b2b,
    coreGlowColor: 0xffe45e,
    ambientTint: 0x2e120a,
    materials: [MaterialId.SolarPlasma, MaterialId.MagmaRock, MaterialId.Solarite],
  },
  dyson: {
    idHint: 'chronos-omega',
    label: 'Dyson Singularity',
    atmosphereColor: 0xb16bff,
    coreGlowColor: 0x38f9b5,
    ambientTint: 0x160f2b,
    materials: [MaterialId.DysonHull, MaterialId.DarkMatter, MaterialId.Solarite],
  },
};

export function createCustomBody(cfg: CustomForgeConfig): CelestialBodyDef {
  const diameter = Math.max(9, Math.min(195, Math.round(cfg.diameter)));
  const radius = diameter / 2;
  const coreRadius = Math.max(1.6, radius * 0.2);
  const meta = THEME_META[cfg.theme];
  const scaleFactor = Math.max(1, diameter / 12);

  return {
    id: `custom-${meta.idHint}-${cfg.seed}`,
    tier: Math.max(1, Math.min(16, Math.round(diameter / 12))),
    galaxyIndex: 3,
    name: cfg.name.trim() || `Forge-${cfg.seed % 1000}`,
    classification: `Sandbox ${meta.label}`,
    subtitle: `Sandbox custom body (${diameter}³ vox scale, seed #${cfg.seed}) — no progression rewards.`,
    isSandbox: true,
    diameter,
    radius,
    coreRadius,
    hasRing: cfg.anomaly === 'ring' || cfg.anomaly === 'dualRings',
    hasDualRings: cfg.anomaly === 'dualRings',
    ringInnerRadius: Math.round(radius * 1.24),
    ringOuterRadius: Math.round(radius * 1.46),
    hasCometTail: cfg.anomaly === 'cometTail',
    hasPolarJets: cfg.anomaly === 'polarJets',
    isAnomaly: cfg.anomaly !== 'none',
    seed: cfg.seed,
    hardnessMultiplier: Number(Math.pow(scaleFactor, 1.35).toFixed(2)),
    valueMultiplier: 0,
    coreShardReward: 0,
    starlightReward: 0,
    masteryBonus: 0,
    atmosphereColor: meta.atmosphereColor,
    coreGlowColor: meta.coreGlowColor,
    ambientTint: meta.ambientTint,
    primaryMaterials: meta.materials,
  };
}

/**
 * Generates an infinite Deep-Space Endless Sector body scaling beyond Tier 16 (Chronos-Ω).
 */
export function createEndlessBody(sectorLevel: number): CelestialBodyDef {
  const lvl = Math.max(1, Math.floor(sectorLevel));
  const themes: CustomPaletteTheme[] = ['obsidian', 'crystal', 'solar', 'dyson', 'terrestrial'];
  const anomalies: CustomAnomalyKind[] = ['ring', 'polarJets', 'cometTail', 'dualRings'];
  const theme = themes[(lvl - 1) % themes.length];
  const anomaly = anomalies[(lvl - 1) % anomalies.length];

  // Scales diameter progressively up to 195 voxels while keeping exact 1x1x1 base unit
  const diameter = Math.min(195, 95 + ((lvl - 1) % 6) * 20);
  const body = createCustomBody({
    name: `Deep Sector Ω-${lvl}`,
    diameter,
    anomaly,
    theme,
    seed: 700000 + lvl * 7919,
  });

  return {
    ...body,
    id: `endless-${lvl}`,
    tier: 16 + lvl,
    galaxyIndex: 3,
    isSandbox: false,
    classification: `Endless Deep-Space Sector #${lvl}`,
    subtitle: `Uncharted anomaly beyond Tier 16 (Endless Sector #${lvl}). Scaling rewards & rare Relic drops.`,
    hardnessMultiplier: Number((45000 * Math.pow(1.9, lvl - 1)).toFixed(0)),
    valueMultiplier: Number((280000 * Math.pow(2.0, lvl - 1)).toFixed(0)),
    coreShardReward: Math.round(2400 * Math.pow(1.38, lvl - 1)),
    starlightReward: Math.round(1350 * Math.pow(1.4, lvl - 1)),
    masteryBonus: 0.35,
  };
}
