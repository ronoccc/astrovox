import { SaveState } from './GameStore';

export interface UnlockedFeatures {
  skillTree: boolean;
  bloxicon: boolean;
  starmap: boolean;
  overdrive: boolean;
  relics: boolean;
  refinery: boolean;
  milestones: boolean;
  fleet: boolean;
  research: boolean;
  prestige: boolean;
  forge: boolean;
}

/**
 * S-Curve Progressive Feature Unlock Schedule (modeled on DeCube, Nodebuster & Antimatter Dimensions):
 * - 0:00–1:00  : Pure voxel mining toy (no dock clutter)
 * - ~1:00      : Skill Tree unlocks (65 Credits / 45 Voxels) with Constellation Fog of War
 * - ~3:00–5:00 : Bloxicon (4 materials) & Starmap (crack Pebble-7 Core)
 * - ~10:00     : Overdrive Super-Weapons & Relics (Tier 2 Ceres Minor cracked / 1,200 voxels)
 * - ~15:00     : Milestones (2+ completed or 1,000 voxels)
 * - ~25:00     : Orbital Refinery (Tier 3 Halley-X unlocked + 150 raw ores)
 * - ~40:00     : Multi-Planet Idle Fleet (Tier 4 Selene unlocked)
 * - ~60:00     : Research Lab & Automation (Tier 5 Terravox unlocked)
 * - ~90:00+    : Layer 1 Supernova Prestige (crack Terravox Tier 5)
 * - ~2h+       : Celestial Forge & Endless Deep-Space (1+ Supernova or crack Cryon-IX)
 */
export function getUnlockedFeatures(state: Readonly<SaveState>): UnlockedFeatures {
  const hasPrestiged =
    state.supernovaCount > 0 || state.singularityCount > 0 || state.ascensionCount > 0;

  const discoveredCount = Object.values(state.discoveredMaterials).filter((n) => n > 0).length;
  const totalRawOre = Object.values(state.rawOres).reduce((s, n) => s + n, 0);
  const crackedCount = state.crackedBodyIds.length;

  return {
    skillTree:
      hasPrestiged ||
      state.totalCreditsEarned >= 120 ||
      state.totalVoxelsMined >= 65 ||
      Object.keys(state.skills).length > 0,
    bloxicon: hasPrestiged || discoveredCount >= 4,
    starmap:
      hasPrestiged ||
      crackedCount >= 1 ||
      state.unlockedBodyIds.length > 1,
    overdrive:
      hasPrestiged ||
      crackedCount >= 2 ||
      state.totalVoxelsMined >= 1200,
    relics:
      hasPrestiged ||
      state.ownedRelicIds.length > 0,
    milestones:
      hasPrestiged ||
      state.unlockedMilestoneIds.length >= 2 ||
      state.totalVoxelsMined >= 1000,
    refinery:
      hasPrestiged ||
      Object.keys(state.alloys).length > 0 ||
      (state.unlockedBodyIds.includes('halley-x') && totalRawOre >= 150),
    fleet:
      hasPrestiged ||
      state.unlockedBodyIds.includes('selene') ||
      crackedCount >= 3,
    research:
      hasPrestiged ||
      state.completedResearch.length > 0 ||
      state.activeResearch !== null ||
      state.unlockedBodyIds.includes('terravox') ||
      crackedCount >= 4,
    prestige:
      hasPrestiged ||
      state.crackedBodyIds.includes('terravox') ||
      state.astralEssence > 0,
    forge:
      hasPrestiged ||
      state.crackedBodyIds.includes('cryon-ix') ||
      state.unlockedBodyIds.length >= 8,
  };
}
