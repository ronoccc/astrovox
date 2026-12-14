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
 * Computes which UI features are currently unlocked based on player progress.
 * Keeps the opening 60 seconds calm and focused, then reveals each system
 * right when it becomes meaningful. Once a player reaches Prestige, all core
 * systems remain permanently visible across resets.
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
      state.totalCreditsEarned >= 15 ||
      Object.keys(state.skills).length > 0,
    bloxicon: hasPrestiged || discoveredCount >= 3,
    starmap:
      hasPrestiged ||
      crackedCount >= 1 ||
      state.unlockedBodyIds.length > 1,
    overdrive:
      hasPrestiged ||
      state.totalVoxelsMined >= 150 ||
      crackedCount >= 1,
    relics:
      hasPrestiged ||
      state.ownedRelicIds.length > 0,
    refinery:
      hasPrestiged ||
      Object.keys(state.alloys).length > 0 ||
      (state.unlockedBodyIds.length >= 2 && totalRawOre >= 20),
    milestones:
      hasPrestiged ||
      state.unlockedMilestoneIds.length > 0,
    fleet:
      hasPrestiged ||
      state.unlockedBodyIds.length >= 3 ||
      crackedCount >= 2,
    research:
      hasPrestiged ||
      state.completedResearch.length > 0 ||
      state.activeResearch !== null ||
      state.unlockedBodyIds.length >= 4 ||
      state.coreShards >= 10,
    prestige:
      hasPrestiged ||
      state.crackedBodyIds.includes('selene') ||
      state.astralEssence > 0,
    forge:
      hasPrestiged ||
      state.crackedBodyIds.includes('terravox') ||
      state.unlockedBodyIds.length >= 6,
  };
}
