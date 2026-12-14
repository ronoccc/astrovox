import { SaveState } from './GameStore';

export interface UnlockedFeatures {
  skillTree: boolean;
  codex: boolean;
  starmap: boolean;
  overdrive: boolean;
  relics: boolean;
  prestige: boolean;
  forge: boolean;
  fleetInStarmap: boolean;
}

/**
 * S-Curve Progressive Feature Unlock Schedule (streamlined 5-6 button dock):
 * - 0:00–0:45  : Pure voxel mining toy (bottom goal shows progress to 80 Credits)
 * - ~0:45      : Skill Tree unlocks (80 Credits / 45 Voxels) — immediately affords Genesis Lv 1
 * - ~2:00–4:00 : Codex (Bloxicon + Milestones) & Starmap (crack Pebble-7 Core)
 * - ~6:00      : Overdrive Super-Weapons & Relics (crack Vesta-IV Tier 2)
 * - ~12:00     : Idle Fleet controls inside Starmap cards (unlock Selene Tier 5)
 * - ~15:00–20m : Supernova Prestige (crack Selene Tier 5)
 * - Post-T16   : Sandbox Custom Body Forge & Endless Sectors (crack Chronos-Ω Tier 16)
 */
export function getUnlockedFeatures(state: Readonly<SaveState>): UnlockedFeatures {
  const hasPrestiged = state.supernovaCount > 0;

  const discoveredCount = Object.values(state.discoveredMaterials).filter((n) => n > 0).length;
  const crackedCount = state.crackedBodyIds.length;

  return {
    skillTree:
      hasPrestiged ||
      state.totalCreditsEarned >= 80 ||
      state.totalVoxelsMined >= 45 ||
      Object.keys(state.skills).length > 0,
    codex:
      hasPrestiged ||
      discoveredCount >= 4 ||
      state.unlockedMilestoneIds.length >= 1,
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
    fleetInStarmap:
      hasPrestiged ||
      state.unlockedBodyIds.includes('selene') ||
      crackedCount >= 4,
    prestige:
      hasPrestiged ||
      state.crackedBodyIds.includes('selene') ||
      state.astralEssence > 0,
    forge:
      state.crackedBodyIds.includes('chronos-omega') ||
      state.endlessSectorLevel > 1,
  };
}
