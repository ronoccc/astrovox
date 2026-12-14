export interface MilestoneContext {
  totalVoxelsMined: number;
  totalCreditsEarned: number;
  crackedCount: number;
  masteredCount: number;
  relicCount: number;
  blackHoleCount: number;
  supernovaCount: number;
  totalDrones: number;
  highestTierUnlocked: number;
}

export interface MilestoneDef {
  id: string;
  name: string;
  icon: string;
  description: string;
  rewardText: string;
  valueBonus: number; // additive multiplier (e.g. 0.1 = +10% credits)
  damageBonus: number; // additive multiplier (e.g. 0.1 = +10% damage)
  check: (ctx: MilestoneContext) => boolean;
}

export const MILESTONES: MilestoneDef[] = [
  {
    id: 'ms_first_100',
    name: 'First Fracture',
    icon: '⛏',
    description: 'Mine 100 total voxels.',
    rewardText: '+10% Beam & Drone Damage',
    valueBonus: 0,
    damageBonus: 0.1,
    check: (c) => c.totalVoxelsMined >= 100,
  },
  {
    id: 'ms_core_breaker',
    name: 'Core Breaker',
    icon: '◉',
    description: 'Shatter your first planetary Core.',
    rewardText: '+12% Ore Value & +10% Damage',
    valueBonus: 0.12,
    damageBonus: 0.1,
    check: (c) => c.crackedCount >= 1,
  },
  {
    id: 'ms_fleet_cmd',
    name: 'Swarm Commander',
    icon: '❖',
    description: 'Deploy 5 or more active orbital drones.',
    rewardText: '+15% Damage',
    valueBonus: 0,
    damageBonus: 0.15,
    check: (c) => c.totalDrones >= 5,
  },
  {
    id: 'ms_10k_vox',
    name: 'Strip Miner',
    icon: '⬡',
    description: 'Excavate 10,000 total 1×1×1 voxels.',
    rewardText: '+15% Ore Value',
    valueBonus: 0.15,
    damageBonus: 0,
    check: (c) => c.totalVoxelsMined >= 10_000,
  },
  {
    id: 'ms_mastery_1',
    name: 'Zero Trace',
    icon: '♛',
    description: '100% strip-mine any celestial body.',
    rewardText: '+20% Ore Value & +15% Damage',
    valueBonus: 0.2,
    damageBonus: 0.15,
    check: (c) => c.masteredCount >= 1,
  },
  {
    id: 'ms_black_hole',
    name: 'Singularity Architect',
    icon: '🌀',
    description: 'Trigger your first Black Hole Implosion.',
    rewardText: '+15% Damage & +15% Ore Value',
    valueBonus: 0.15,
    damageBonus: 0.15,
    check: (c) => c.blackHoleCount >= 1,
  },
  {
    id: 'ms_relic_3',
    name: 'Relic Archaeologist',
    icon: '💎',
    description: 'Collect 3 distinct Relic Modules.',
    rewardText: '+20% Ore Value',
    valueBonus: 0.2,
    damageBonus: 0,
    check: (c) => c.relicCount >= 3,
  },
  {
    id: 'ms_millionaire',
    name: 'Orbital Tycoon',
    icon: '◆',
    description: 'Earn 1,000,000 total Credits.',
    rewardText: '+25% Ore Value',
    valueBonus: 0.25,
    damageBonus: 0,
    check: (c) => c.totalCreditsEarned >= 1_000_000,
  },
  {
    id: 'ms_giant_slayer',
    name: 'Giant Slayer',
    icon: '★',
    description: 'Unlock Tier 5 (Terravox) or higher.',
    rewardText: '+25% Beam & Drone Damage',
    valueBonus: 0,
    damageBonus: 0.25,
    check: (c) => c.highestTierUnlocked >= 5,
  },
  {
    id: 'ms_100k_vox',
    name: 'World Eater',
    icon: '☢',
    description: 'Excavate 100,000 total 1×1×1 voxels.',
    rewardText: '+30% Damage & +25% Ore Value',
    valueBonus: 0.25,
    damageBonus: 0.3,
    check: (c) => c.totalVoxelsMined >= 100_000,
  },
  {
    id: 'ms_supernova',
    name: 'Supernova Reborn',
    icon: '☀',
    description: 'Complete your first Supernova Prestige.',
    rewardText: '+35% Global Damage & Value',
    valueBonus: 0.35,
    damageBonus: 0.35,
    check: (c) => c.supernovaCount >= 1,
  },
  {
    id: 'ms_billionaire',
    name: 'Galactic Syndicate',
    icon: '✦',
    description: 'Earn 1,000,000,000 total Credits.',
    rewardText: '+50% Global Damage & Value',
    valueBonus: 0.5,
    damageBonus: 0.5,
    check: (c) => c.totalCreditsEarned >= 1_000_000_000,
  },
];

export const MILESTONE_MAP: Record<string, MilestoneDef> = Object.fromEntries(
  MILESTONES.map((m) => [m.id, m]),
);
