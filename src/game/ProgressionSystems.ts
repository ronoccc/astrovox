import { RawOreKey } from './GalaxyProgression';

// ======================== 1. REFINERY & ALLOY SMELTING ========================
export interface AlloyRecipeDef {
  id: string;
  name: string;
  icon: string;
  color: string;
  description: string;
  effectPerLevel: string;
  maxLevel: number;
  baseOreCosts: Partial<Record<RawOreKey, number>>;
  costScale: number;
  bonus: {
    beamDamageMult?: number;
    dronePowerMult?: number;
    valueMult?: number;
    miningRadiusAdd?: number;
    coreDamageMult?: number;
    fleetCapAdd?: number;
    prestigeYieldMult?: number;
  };
}

export const ALLOY_RECIPES: AlloyRecipeDef[] = [
  {
    id: 'alloy_ferrium',
    name: 'Reinforced Ferrium',
    icon: '🔥',
    color: '#ff6d1f',
    description: 'Smelted Ember Iron plating reinforcing your Mothership plasma emitters.',
    effectPerLevel: '+22% Beam Damage',
    maxLevel: 25,
    baseOreCosts: { iron: 80 },
    costScale: 1.75,
    bonus: { beamDamageMult: 0.22 },
  },
  {
    id: 'alloy_aether',
    name: 'Aether Circuitry',
    icon: '💚',
    color: '#2ef28a',
    description: 'Emerald-laced superconducting cores for orbital drone swarms.',
    effectPerLevel: '+20% Drone Power & +12% Value',
    maxLevel: 25,
    baseOreCosts: { emerald: 120, iron: 90 },
    costScale: 1.8,
    bonus: { dronePowerMult: 0.2, valueMult: 0.12 },
  },
  {
    id: 'alloy_titanium',
    name: 'Titanium Hull Frame',
    icon: '🔷',
    color: '#45e3ff',
    description: 'Aerospace chassis allowing wider excavation apertures and fleet docks.',
    effectPerLevel: '+0.35 Voxel Radius & +1 Fleet Ship Capacity',
    maxLevel: 15,
    baseOreCosts: { titanium: 260, emerald: 180 },
    costScale: 1.9,
    bonus: { miningRadiusAdd: 0.35, fleetCapAdd: 1 },
  },
  {
    id: 'alloy_solarite',
    name: 'Solarite Refinery Matrix',
    icon: '✨',
    color: '#ffcf40',
    description: 'Gold-diamond catalytic lattice multiplying mineral purity.',
    effectPerLevel: '+32% All Ore Credit Value',
    maxLevel: 20,
    baseOreCosts: { gold: 450, diamond: 300 },
    costScale: 1.85,
    bonus: { valueMult: 0.32 },
  },
  {
    id: 'alloy_quartz',
    name: 'Resonant Core Lance',
    icon: '🔮',
    color: '#c973ff',
    description: 'Subspace quartz harmonic amplifier built to shatter deep planetary cores.',
    effectPerLevel: '+45% Core Damage & +25% Beam Damage',
    maxLevel: 15,
    baseOreCosts: { quartz: 900, diamond: 550 },
    costScale: 1.95,
    bonus: { coreDamageMult: 0.45, beamDamageMult: 0.25 },
  },
  {
    id: 'alloy_singularity',
    name: 'Singularity Fuel Rod',
    icon: '⚛',
    color: '#fde047',
    description: 'Hyper-compressed Dark Matter & Solarite fuel supercharging cosmic resets.',
    effectPerLevel: '+40% Global Damage, +40% Value & +25% Prestige Yields',
    maxLevel: 12,
    baseOreCosts: { solarite: 1800, darkMatter: 1200 },
    costScale: 2.1,
    bonus: { beamDamageMult: 0.4, dronePowerMult: 0.4, valueMult: 0.4, prestigeYieldMult: 0.25 },
  },
];

export function getAlloyCosts(
  recipe: AlloyRecipeDef,
  currentLevel: number,
): Partial<Record<RawOreKey, number>> {
  const result: Partial<Record<RawOreKey, number>> = {};
  for (const [k, base] of Object.entries(recipe.baseOreCosts)) {
    result[k as RawOreKey] = Math.floor((base ?? 0) * Math.pow(recipe.costScale, currentLevel));
  }
  return result;
}

// ======================== 2. RESEARCH LAB & AUTOMATION ========================
export interface ResearchProjectDef {
  id: string;
  name: string;
  icon: string;
  category: 'automation' | 'refinery' | 'fleet' | 'cosmic';
  description: string;
  effectText: string;
  durationSec: number;
  creditCost: number;
  shardCost: number;
  starlightCost?: number;
  singularityCost?: number;
}

export const RESEARCH_PROJECTS: ResearchProjectDef[] = [
  {
    id: 'res_auto_overdrive',
    name: 'Auto-Overdrive Protocol',
    icon: '⚡',
    category: 'automation',
    description: 'Automatically unleashes Overdrive Super-Weapons when charge hits 100%.',
    effectText: 'Unlocks Auto-Overdrive toggle in Automation HUD',
    durationSec: 180,
    creditCost: 25000,
    shardCost: 18,
  },
  {
    id: 'res_auto_smelt',
    name: 'Automated Smeltery',
    icon: '🔥',
    category: 'refinery',
    description: 'Automatically smelts affordable Alloy Recipes as raw ore arrives.',
    effectText: 'Unlocks Auto-Smelt toggle & +20% Raw Ore Yield',
    durationSec: 360,
    creditCost: 110000,
    shardCost: 35,
  },
  {
    id: 'res_fleet_command',
    name: 'Multi-Planet Fleet Link',
    icon: '🚀',
    category: 'fleet',
    description: 'Establishes subspace relays to command mining ships across multiple worlds.',
    effectText: '+2 Capital Ship Capacity & +50% Background Fleet Yield',
    durationSec: 600,
    creditCost: 320000,
    shardCost: 60,
  },
  {
    id: 'res_auto_skills',
    name: 'Constellation Auto-Buyer',
    icon: '✦',
    category: 'automation',
    description: 'AI subsystem that automatically upgrades affordable Credit constellation nodes.',
    effectText: 'Unlocks Auto-Buy Credit Skills toggle',
    durationSec: 1080,
    creditCost: 1400000,
    shardCost: 120,
    starlightCost: 18,
  },
  {
    id: 'res_auto_warp',
    name: 'Auto-Advance Starmap',
    icon: '🧭',
    category: 'automation',
    description: 'Automatically warps to the highest unlocked celestial body after Black Hole Collapse.',
    effectText: 'Unlocks Auto-Advance Sector toggle',
    durationSec: 1800,
    creditCost: 6500000,
    shardCost: 240,
    starlightCost: 48,
  },
  {
    id: 'res_quantum_fleets',
    name: 'Quantum Fleet Overdrive',
    icon: '🌀',
    category: 'fleet',
    description: 'Equips background mining fleets with Core-Shattering drills.',
    effectText: '2.5× Background Fleet Credits, Raw Ores & Core Shard Generation',
    durationSec: 2700,
    creditCost: 32000000,
    shardCost: 520,
    starlightCost: 120,
  },
];

export const RESEARCH_MAP: Record<string, ResearchProjectDef> = Object.fromEntries(
  RESEARCH_PROJECTS.map((r) => [r.id, r]),
);

// ======================== 3. SINGULARITY & ASCENSION PERKS (LAYERS 2 & 3) ========================
export interface CosmicPerkDef {
  id: string;
  layer: 'singularity' | 'ascension';
  name: string;
  icon: string;
  description: string;
  effectPerLevel: string;
  maxLevel: number;
  baseCost: number;
  costScale: number;
}

export const COSMIC_PERKS: CosmicPerkDef[] = [
  // Layer 2: Galactic Singularity (Singularity Cores)
  {
    id: 'sing_power',
    layer: 'singularity',
    name: 'Event Horizon Engine',
    icon: '◉',
    description: 'Channels collapsed galaxy mass directly into all mining rigs.',
    effectPerLevel: '+250% Global Damage & +250% Credit Value',
    maxLevel: 15,
    baseCost: 1,
    costScale: 2.0,
  },
  {
    id: 'sing_fleet',
    layer: 'singularity',
    name: 'Armada Hyper-Docks',
    icon: '🛸',
    description: 'Expands your Multi-Planet Idle Fleet across every conquered galaxy.',
    effectPerLevel: '+3 Capital Fleet Ships & +100% Fleet Output',
    maxLevel: 10,
    baseCost: 2,
    costScale: 2.2,
  },
  {
    id: 'sing_astral',
    layer: 'singularity',
    name: 'Supernova Accelerator',
    icon: '☀',
    description: 'Multiplies Astral Essence, Starlight, and Core Shard income permanently.',
    effectPerLevel: '+150% Astral Essence & Cosmic Currency Yields',
    maxLevel: 10,
    baseCost: 2,
    costScale: 2.2,
  },
  {
    id: 'sing_retain',
    layer: 'singularity',
    name: 'Temporal Preservation',
    icon: '⏳',
    description: 'Retain completed Research Projects and start with massive base mining radius.',
    effectPerLevel: '+1.5 Base Mining Radius & Keep Research on Singularity',
    maxLevel: 5,
    baseCost: 4,
    costScale: 2.6,
  },

  // Layer 3: Cosmic Ascension (Ascension Shards)
  {
    id: 'asc_godmode',
    layer: 'ascension',
    name: 'Architect of Worlds',
    icon: '✦',
    description: 'Transcends mortal physics with exponential cosmic multipliers.',
    effectPerLevel: '×4 Global Damage, ×4 Credit Value & ×2 Singularity Cores',
    maxLevel: 10,
    baseCost: 1,
    costScale: 2.5,
  },
  {
    id: 'asc_prism',
    layer: 'ascension',
    name: 'Omnipresent Beam',
    icon: '◈',
    description: 'Every strike echoes across spacetime with extra radius and ricochets.',
    effectPerLevel: '+2.5 Base Radius, +2 Prismatic Ricochets & +15% Echo Chance',
    maxLevel: 6,
    baseCost: 2,
    costScale: 2.8,
  },
  {
    id: 'asc_refinery',
    layer: 'ascension',
    name: 'Infinite Transmuter',
    icon: '⚛',
    description: 'Supercharges Raw Ore drops and Multi-Planet Fleet harvesting.',
    effectPerLevel: '×3 Raw Ore Yield & ×3 Background Fleet Output',
    maxLevel: 8,
    baseCost: 2,
    costScale: 2.6,
  },
];

export const COSMIC_PERK_MAP: Record<string, CosmicPerkDef> = Object.fromEntries(
  COSMIC_PERKS.map((p) => [p.id, p]),
);

export function getCosmicPerkCost(perk: CosmicPerkDef, level: number): number {
  return Math.floor(perk.baseCost * Math.pow(perk.costScale, level));
}
