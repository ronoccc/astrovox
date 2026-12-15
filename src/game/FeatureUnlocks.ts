import { CelestialBodyDef } from './CelestialBodies';
import { formatNumber, LiveBodyTelemetry, SaveState } from './GameStore';

export interface UnlockedFeatures {
  skillTree: boolean;
  codex: boolean;
  starmap: boolean;
  overdrive: boolean;
  relics: boolean;
  refinery: boolean;
  prestige: boolean;
  forge: boolean;
  fleetInStarmap: boolean;
}

export interface NextObjective {
  label: string;
  progressText: string;
  accent: string;
}

/**
 * S-Curve Progressive Feature Unlock Schedule:
 * - 0:00–0:45  : Pure voxel mining toy (bottom goal shows progress to 80 Credits)
 * - ~0:45      : Skill Tree unlocks (80 Credits / 45 Voxels) — immediately affords Genesis Lv 1
 * - ~2:00–4:00 : Codex (Bloxicon + Milestones) & Starmap (crack Pebble-7 Core)
 * - ~6:00      : Overdrive Super-Weapons, Relics & Orbital Refinery (crack Vesta-IV Tier 2)
 * - ~12:00     : Idle Fleet controls inside Starmap cards (unlock Selene Tier 5)
 * - ~15:00–20m : Supernova Prestige (crack Selene Tier 5)
 * - Post-T16   : Sandbox Custom Body Forge & Endless Sectors (crack Chronos-Ω Tier 16)
 */
export function getUnlockedFeatures(state: Readonly<SaveState>): UnlockedFeatures {
  const hasPrestiged = state.supernovaCount > 0;

  const discoveredCount = Object.values(state.discoveredMaterials).filter((n) => n > 0).length;
  const crackedCount = state.crackedBodyIds.length;
  const totalRawOre = Object.values(state.rawOres).reduce((sum, n) => sum + n, 0);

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
    refinery:
      hasPrestiged ||
      crackedCount >= 2 ||
      totalRawOre >= 80 ||
      Object.values(state.alloys).some((lv) => lv > 0),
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

export function getNextObjective(
  state: Readonly<SaveState>,
  telemetry: Readonly<LiveBodyTelemetry>,
  body: CelestialBodyDef,
): NextObjective {
  const unlocked = getUnlockedFeatures(state);
  if (!unlocked.skillTree) {
    return {
      label: 'Mine ore veins to unlock Constellation Upgrades',
      progressText: `${formatNumber(state.totalCreditsEarned)} / 80 Cr`,
      accent: '#38bdf8',
    };
  }
  if (state.crackedBodyIds.length === 0) {
    const corePct =
      telemetry.totalInitialCoreVoxels > 0
        ? Math.round((telemetry.remainingCoreVoxels / telemetry.totalInitialCoreVoxels) * 100)
        : 100;
    return {
      label: 'Drill into Pebble-7 Core (≤20%) to unlock the Starmap',
      progressText: `Core ${corePct}%`,
      accent: '#ff3d8b',
    };
  }
  if (!unlocked.overdrive || !unlocked.relics) {
    return {
      label: 'Warp to Vesta-IV (Tier 2) & crack its Core to unlock Overdrive, Relics & Refinery',
      progressText: `${state.crackedBodyIds.length} / 2 Cracked`,
      accent: '#fb923c',
    };
  }
  if (!unlocked.prestige) {
    return {
      label: 'Crack Selene (Tier 5) to unlock Idle Fleet & Supernova Prestige',
      progressText: `${state.crackedBodyIds.length} / 5 Worlds`,
      accent: '#fde047',
    };
  }
  if (state.supernovaCount === 0) {
    return {
      label: 'Trigger your first Supernova for permanent Astral Essence & QoL Auto-Toggles',
      progressText: 'Ready in Supernova',
      accent: '#fde047',
    };
  }
  if (!unlocked.forge) {
    return {
      label: 'Conquer all 4 Galaxies & crack Chronos-Ω (Tier 16) to unlock Endless Sectors',
      progressText: `${state.crackedBodyIds.length} / 16 Cracked`,
      accent: '#c084fc',
    };
  }
  if (body.id.startsWith('endless-')) {
    return {
      label: `Shatter Endless Anomaly Ω-${state.endlessSectorLevel} for guaranteed Relic fusion`,
      progressText: `Sector Ω-${state.endlessSectorLevel}`,
      accent: '#2dd4bf',
    };
  }
  return {
    label: `Warp to Endless Deep-Space Sector Ω-${state.endlessSectorLevel} in Forge`,
    progressText: `${state.masteredBodyIds.length} / 16 Mastered`,
    accent: '#2dd4bf',
  };
}
