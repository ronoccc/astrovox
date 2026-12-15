import { CELESTIAL_BODIES, CelestialBodyDef, getBodyById } from './CelestialBodies';
import { createEndlessBody } from './CustomBodyForge';
import {
  GALAXIES,
  instantiateProceduralArchetype,
  materialToRawOre,
  RawOreKey,
} from './GalaxyProgression';
import { MILESTONES } from './Milestones';
import {
  ALLOY_RECIPES,
  COSMIC_PERK_MAP,
  getAlloyCosts,
  getCosmicPerkCost,
  RESEARCH_MAP,
} from './ProgressionSystems';
import { getRelicLevelMultiplier, MAX_RELIC_LEVEL, rollRelicDrop } from './RelicSystem';
import { CurrencyType, getSkillCost, SKILL_MAP, SKILL_NODES } from './SkillTreeData';
import { computeEffectiveStats, EffectiveStats } from './StatsCalculator';
import { MATERIALS, MaterialId } from '../engine/VoxelConstants';

export type WeakpointIndicatorMode = 'auto' | 'always' | 'off';

export const WEAKPOINT_TUTORIAL_HITS = 3;

export interface GameSettings {
  bloomStrength: number;
  audioVolume: number;
  shakeStrength: number;
  showPerfHud: boolean;
  weakpointIndicatorMode: WeakpointIndicatorMode;
  enableShadows: boolean;
  enableAO: boolean;
  autoCollapse: boolean;
  autoOverdrive: boolean;
  autoSmelt: boolean;
  autoBuySkills: boolean;
  autoAdvanceBody: boolean;
}

export interface ActiveResearchState {
  projectId: string;
  startedAt: number;
  endsAt: number;
}

export interface CosmicEventState {
  kind: 'solar_flare' | 'meteor_shower';
  label: string;
  detail: string;
  remaining: number;
}

export interface PerfTelemetry {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  triangles: number;
}

export type CreditSource =
  | 'manualBeam'
  | 'clickCrit'
  | 'drones'
  | 'overdrive'
  | 'fleet'
  | 'offline'
  | 'meteors'
  | 'salvage';

export type VoxelBreakSource =
  | 'manualBeam'
  | 'clickCrit'
  | 'drones'
  | 'overdrive'
  | 'weakpoint'
  | 'volatile'
  | 'seismic'
  | 'vortex';

export interface RunTelemetry {
  startedAt: number;
  activePlaytimeSec: number;
  creditsBySource: Record<CreditSource, number>;
  voxelsBySource: Record<VoxelBreakSource, number>;
  overdriveUses: {
    solar_lance: number;
    antimatter_bomb: number;
    swarm_frenzy: number;
  };
  weakpointsHit: number;
  maxWeakpointChain: number;
  meteorsIntercepted: number;
  firstSkillUnlockSec: number | null;
  firstUpgradeSec: number | null;
  firstSupernovaSec: number | null;
  tierCrackedAtSec: Record<string, number>;
  tierMasteredAtSec: Record<string, number>;
  firstSkillsBought: { skillId: string; level: number; atSec: number }[];
}

export interface SaveState {
  version: number;
  credits: number;
  coreShards: number;
  starlight: number;
  astralEssence: number;
  singularityCores: number;
  ascensionShards: number;
  totalCreditsEarned: number;
  totalVoxelsMined: number;
  currentBodyId: string;
  bodyVariantCounters: Record<string, number>;
  unlockedBodyIds: string[];
  crackedBodyIds: string[];
  masteredBodyIds: string[];
  skills: Record<string, number>;
  discoveredMaterials: Record<number, number>; // MaterialId -> total count mined
  rawOres: Record<RawOreKey, number>;
  alloys: Record<string, number>;
  fleetAssignments: Record<string, number>; // bodyId -> assigned capital ships
  completedResearch: string[];
  activeResearch: ActiveResearchState | null;
  cosmicPerks: Record<string, number>;
  ownedRelicIds: string[];
  equippedRelicIds: string[];
  relicLevels: Record<string, number>;
  unlockedMilestoneIds: string[];
  blackHoleCount: number;
  endlessSectorLevel: number;
  supernovaCount: number;
  singularityCount: number;
  ascensionCount: number;
  runTelemetry: RunTelemetry;
  settings: GameSettings;
  lastSavedAt: number;
}

export interface WeakpointIndicatorState {
  active: boolean;
  offscreen: boolean;
  behindPlanet: boolean;
  screenX: number; // 0..1 normalized viewport
  screenY: number; // 0..1 normalized viewport
  angleDeg: number;
  chain: number;
}

export interface LiveBodyTelemetry {
  totalInitialVoxels: number;
  remainingVoxels: number;
  totalInitialCoreVoxels: number;
  remainingCoreVoxels: number;
  coreShattered: boolean;
  comboHeat: number; // 0..1
  xrayRemaining: number;
  xrayCooldown: number;
  overdriveCharge: number; // 0..100
  swarmFrenzyRemaining: number; // seconds
  creditsPerSec: number;
  voxelsPerSec: number;
  fleetCreditsPerSec: number;
  pulsarSurgeActive: boolean;
  weakpointIndicator: WeakpointIndicatorState | null;
}

export interface ToastMessage {
  id: number;
  title: string;
  detail: string;
  accent: string;
}

const SAVE_KEY = 'astrovox_save_v1';

function createDefaultRawOres(): Record<RawOreKey, number> {
  return {
    iron: 0,
    emerald: 0,
    titanium: 0,
    gold: 0,
    diamond: 0,
    quartz: 0,
    solarite: 0,
    darkMatter: 0,
  };
}

function createDefaultRunTelemetry(): RunTelemetry {
  return {
    startedAt: Date.now(),
    activePlaytimeSec: 0,
    creditsBySource: {
      manualBeam: 0,
      clickCrit: 0,
      drones: 0,
      overdrive: 0,
      fleet: 0,
      offline: 0,
      meteors: 0,
      salvage: 0,
    },
    voxelsBySource: {
      manualBeam: 0,
      clickCrit: 0,
      drones: 0,
      overdrive: 0,
      weakpoint: 0,
      volatile: 0,
      seismic: 0,
      vortex: 0,
    },
    overdriveUses: {
      solar_lance: 0,
      antimatter_bomb: 0,
      swarm_frenzy: 0,
    },
    weakpointsHit: 0,
    maxWeakpointChain: 0,
    meteorsIntercepted: 0,
    firstSkillUnlockSec: null,
    firstUpgradeSec: null,
    firstSupernovaSec: null,
    tierCrackedAtSec: {},
    tierMasteredAtSec: {},
    firstSkillsBought: [],
  };
}

function createDefaultSave(): SaveState {
  return {
    version: 3,
    credits: 0,
    coreShards: 0,
    starlight: 0,
    astralEssence: 0,
    singularityCores: 0,
    ascensionShards: 0,
    totalCreditsEarned: 0,
    totalVoxelsMined: 0,
    currentBodyId: CELESTIAL_BODIES[0].id,
    bodyVariantCounters: {},
    unlockedBodyIds: [CELESTIAL_BODIES[0].id],
    crackedBodyIds: [],
    masteredBodyIds: [],
    skills: {},
    discoveredMaterials: {},
    rawOres: createDefaultRawOres(),
    alloys: {},
    fleetAssignments: {},
    completedResearch: [],
    activeResearch: null,
    cosmicPerks: {},
    ownedRelicIds: [],
    equippedRelicIds: [],
    relicLevels: {},
    unlockedMilestoneIds: [],
    blackHoleCount: 0,
    endlessSectorLevel: 1,
    supernovaCount: 0,
    singularityCount: 0,
    ascensionCount: 0,
    runTelemetry: createDefaultRunTelemetry(),
    settings: {
      bloomStrength: 0.48,
      audioVolume: 0.35,
      shakeStrength: 0.85,
      showPerfHud: false,
      weakpointIndicatorMode: 'auto',
      enableShadows: true,
      enableAO: true,
      autoCollapse: false,
      autoOverdrive: false,
      autoSmelt: false,
      autoBuySkills: false,
      autoAdvanceBody: false,
    },
    lastSavedAt: Date.now(),
  };
}

type Listener = () => void;

export class GameStore {
  private state: SaveState;
  private stats: EffectiveStats;
  private listeners = new Set<Listener>();
  private bodyChangeListeners = new Set<(body: CelestialBodyDef, regenerate: boolean) => void>();
  private toastId = 1;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private emitTimer: ReturnType<typeof setTimeout> | null = null;
  private lastMilestoneCheckMs = 0;

  private activeCustomBody: CelestialBodyDef | null = null;
  private recentCreditSamples: { dt: number; credits: number; voxels: number }[] = [];
  private pendingWindowCredits = 0;
  private pendingWindowVoxels = 0;

  telemetry: LiveBodyTelemetry = {
    totalInitialVoxels: 1,
    remainingVoxels: 1,
    totalInitialCoreVoxels: 1,
    remainingCoreVoxels: 1,
    coreShattered: false,
    comboHeat: 0,
    xrayRemaining: 0,
    xrayCooldown: 0,
    overdriveCharge: 0,
    swarmFrenzyRemaining: 0,
    creditsPerSec: 0,
    voxelsPerSec: 0,
    fleetCreditsPerSec: 0,
    pulsarSurgeActive: false,
    weakpointIndicator: null,
  };

  perfTelemetry: PerfTelemetry = {
    fps: 60,
    frameTimeMs: 16.7,
    drawCalls: 0,
    triangles: 0,
  };

  activeEvent: CosmicEventState | null = null;

  toasts: ToastMessage[] = [];

  constructor(initialSave?: SaveState) {
    this.state = initialSave ?? this.loadFromStorage();
    this.stats = computeEffectiveStats(
      this.state.skills,
      this.state.masteredBodyIds,
      this.state.supernovaCount,
      this.state.equippedRelicIds,
      false,
      this.state.unlockedMilestoneIds,
      false,
      {
        alloys: this.state.alloys,
        completedResearch: this.state.completedResearch,
        cosmicPerks: this.state.cosmicPerks,
        singularityCount: this.state.singularityCount,
        ascensionCount: this.state.ascensionCount,
        relicLevels: this.state.relicLevels,
      },
    );
    if (!initialSave) {
      this.applyOfflineProgress();
    }
  }

  private applyOfflineProgress(): void {
    const now = Date.now();
    const elapsedSec = Math.min(86400, Math.floor((now - this.state.lastSavedAt) / 1000));
    const totalDrones =
      this.stats.scoutCount +
      this.stats.bargeCount * 2 +
      this.stats.trenchCount * 2 +
      this.stats.seekerCount * 2;
    if (elapsedSec < 30 || totalDrones <= 0) return;

    const body = this.getCurrentBody();
    if (body.isSandbox) return;
    const galaxyValMult = GALAXIES[body.galaxyIndex]?.valueMult ?? 1;
    const powerFactor = Math.max(
      0.15,
      Math.min(2.5, (this.stats.droneDamage * 2.5) / Math.max(1, body.hardnessMultiplier)),
    );
    const estCreditsPerSec =
      totalDrones *
      this.stats.droneFireRate *
      body.valueMultiplier *
      galaxyValMult *
      this.stats.valueMultiplier *
      powerFactor *
      1.8 *
      this.stats.offlineEfficiency;

    const earned = Math.max(1, Math.round(estCreditsPerSec * elapsedSec));
    this.state.credits += earned;
    this.state.totalCreditsEarned += earned;
    this.state.runTelemetry.creditsBySource.offline += earned;
    this.pushToast(
      'OFFLINE DRONE HARVEST',
      `Your orbital fleet mined +${formatNumber(earned)} Credits while away (${Math.floor(elapsedSec / 60)}m)!`,
      '#2dd4bf',
    );
  }

  private loadFromStorage(): SaveState {
    if (typeof window === 'undefined' || !window.localStorage) {
      return createDefaultSave();
    }
    try {
      const raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return createDefaultSave();
      const parsed = JSON.parse(raw) as Partial<SaveState>;
      return {
        ...createDefaultSave(),
        ...parsed,
        skills: { ...(parsed.skills ?? {}) },
        discoveredMaterials: { ...(parsed.discoveredMaterials ?? {}) },
        unlockedBodyIds: parsed.unlockedBodyIds?.length
          ? parsed.unlockedBodyIds
          : [CELESTIAL_BODIES[0].id],
        crackedBodyIds: parsed.crackedBodyIds ?? [],
        masteredBodyIds: parsed.masteredBodyIds ?? [],
        ownedRelicIds: parsed.ownedRelicIds ?? [],
        equippedRelicIds: parsed.equippedRelicIds ?? [],
        relicLevels: { ...(parsed.relicLevels ?? {}) },
        unlockedMilestoneIds: parsed.unlockedMilestoneIds ?? [],
        blackHoleCount: parsed.blackHoleCount ?? 0,
        endlessSectorLevel: parsed.endlessSectorLevel ?? 1,
        bodyVariantCounters: { ...(parsed.bodyVariantCounters ?? {}) },
        rawOres: { ...createDefaultRawOres(), ...(parsed.rawOres ?? {}) },
        alloys: { ...(parsed.alloys ?? {}) },
        fleetAssignments: { ...(parsed.fleetAssignments ?? {}) },
        completedResearch: parsed.completedResearch ?? [],
        activeResearch: parsed.activeResearch ?? null,
        cosmicPerks: { ...(parsed.cosmicPerks ?? {}) },
        singularityCores: parsed.singularityCores ?? 0,
        ascensionShards: parsed.ascensionShards ?? 0,
        singularityCount: parsed.singularityCount ?? 0,
        ascensionCount: parsed.ascensionCount ?? 0,
        runTelemetry: {
          ...createDefaultRunTelemetry(),
          ...(parsed.runTelemetry ?? {}),
          creditsBySource: {
            ...createDefaultRunTelemetry().creditsBySource,
            ...(parsed.runTelemetry?.creditsBySource ?? {}),
          },
          voxelsBySource: {
            ...createDefaultRunTelemetry().voxelsBySource,
            ...(parsed.runTelemetry?.voxelsBySource ?? {}),
          },
          overdriveUses: {
            ...createDefaultRunTelemetry().overdriveUses,
            ...(parsed.runTelemetry?.overdriveUses ?? {}),
          },
          tierCrackedAtSec: { ...(parsed.runTelemetry?.tierCrackedAtSec ?? {}) },
          tierMasteredAtSec: { ...(parsed.runTelemetry?.tierMasteredAtSec ?? {}) },
          firstSkillsBought: [...(parsed.runTelemetry?.firstSkillsBought ?? [])],
        },
        settings: {
          bloomStrength: parsed.settings?.bloomStrength ?? 0.48,
          audioVolume: parsed.settings?.audioVolume ?? 0.35,
          shakeStrength: parsed.settings?.shakeStrength ?? 0.85,
          showPerfHud: parsed.settings?.showPerfHud ?? false,
          weakpointIndicatorMode: parsed.settings?.weakpointIndicatorMode ?? 'auto',
          enableShadows: parsed.settings?.enableShadows ?? true,
          enableAO: parsed.settings?.enableAO ?? true,
          autoCollapse: parsed.settings?.autoCollapse ?? false,
          autoOverdrive: parsed.settings?.autoOverdrive ?? false,
          autoSmelt: parsed.settings?.autoSmelt ?? false,
          autoBuySkills: parsed.settings?.autoBuySkills ?? false,
          autoAdvanceBody: parsed.settings?.autoAdvanceBody ?? false,
        },
      };
    } catch {
      return createDefaultSave();
    }
  }

  saveNow(): void {
    if (typeof window === 'undefined' || !window.localStorage) return;
    this.state.lastSavedAt = Date.now();
    try {
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(this.state));
    } catch {
      // Ignore storage quota issues
    }
  }

  private scheduleSave(): void {
    if (this.saveTimer) return;
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      this.saveNow();
    }, 1500);
  }

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  onBodyChange(cb: (body: CelestialBodyDef, regenerate: boolean) => void): () => void {
    this.bodyChangeListeners.add(cb);
    return () => this.bodyChangeListeners.delete(cb);
  }

  private emit(): void {
    if (this.emitTimer) {
      clearTimeout(this.emitTimer);
      this.emitTimer = null;
    }
    for (const l of this.listeners) l();
  }

  /** Coalesces high-frequency gameplay updates (drone strikes, frenzy timer, telemetry) to ~12.5 Hz */
  private scheduleEmit(): void {
    if (typeof window === 'undefined') {
      this.emit();
      return;
    }
    if (this.emitTimer) return;
    this.emitTimer = setTimeout(() => {
      this.emitTimer = null;
      for (const l of this.listeners) l();
    }, 80);
  }

  getState(): Readonly<SaveState> {
    return this.state;
  }

  getStats(): Readonly<EffectiveStats> {
    return this.stats;
  }

  getCurrentBody(): CelestialBodyDef {
    if (this.activeCustomBody) return this.activeCustomBody;
    const base = getBodyById(this.state.currentBodyId);
    const variant = this.state.bodyVariantCounters[base.id] ?? 0;
    return instantiateProceduralArchetype(base, variant);
  }

  // ===================== REFINERY & ALLOY SMELTING =====================
  getAffordableAlloyCount(): number {
    let count = 0;
    for (const r of ALLOY_RECIPES) {
      if (this.canSmeltAlloy(r.id)) count++;
    }
    return count;
  }

  canSmeltAlloy(recipeId: string): boolean {
    const recipe = ALLOY_RECIPES.find((r) => r.id === recipeId);
    if (!recipe) return false;
    const lv = this.state.alloys[recipeId] ?? 0;
    if (lv >= recipe.maxLevel) return false;
    const costs = getAlloyCosts(recipe, lv);
    for (const [k, amt] of Object.entries(costs)) {
      if ((this.state.rawOres[k as RawOreKey] ?? 0) < (amt ?? 0)) return false;
    }
    return true;
  }

  smeltAlloy(recipeId: string): boolean {
    if (!this.canSmeltAlloy(recipeId)) return false;
    const recipe = ALLOY_RECIPES.find((r) => r.id === recipeId)!;
    const lv = this.state.alloys[recipeId] ?? 0;
    const costs = getAlloyCosts(recipe, lv);
    for (const [k, amt] of Object.entries(costs)) {
      this.state.rawOres[k as RawOreKey] -= amt ?? 0;
    }
    this.state.alloys = { ...this.state.alloys, [recipeId]: lv + 1 };
    this.recomputeStats();
    this.scheduleSave();
    this.emit();
    return true;
  }

  // ===================== MULTI-PLANET IDLE FLEET =====================
  getAssignedFleetCount(): number {
    return Object.values(this.state.fleetAssignments).reduce((s, n) => s + n, 0);
  }

  getFleetShipRateForBody(bodyId: string): number {
    const b = getBodyById(bodyId);
    const galaxyValMult = GALAXIES[b.galaxyIndex]?.valueMult ?? 1;
    const powerFactor = Math.max(
      0.15,
      Math.min(2.5, (this.stats.droneDamage * 2.5) / Math.max(1, b.hardnessMultiplier)),
    );
    return (
      b.valueMultiplier *
      galaxyValMult *
      this.stats.valueMultiplier *
      this.stats.fleetOutputMultiplier *
      powerFactor *
      2.2
    );
  }

  getTotalFleetCreditsPerSec(): number {
    let total = 0;
    for (const [bodyId, ships] of Object.entries(this.state.fleetAssignments)) {
      if (ships > 0) {
        total += ships * this.getFleetShipRateForBody(bodyId);
      }
    }
    return total;
  }

  assignFleetShip(bodyId: string, delta: number): boolean {
    if (!this.state.unlockedBodyIds.includes(bodyId)) return false;
    const cur = this.state.fleetAssignments[bodyId] ?? 0;
    const next = cur + delta;
    if (next < 0) return false;
    if (delta > 0 && this.getAssignedFleetCount() >= this.stats.maxFleetShips) return false;
    this.state.fleetAssignments = { ...this.state.fleetAssignments, [bodyId]: next };
    this.saveNow();
    this.emit();
    return true;
  }

  /**
   * 1-second background simulation tick:
   * - Runs Multi-Planet Idle Fleets (hardness-scaled credits & raw ores; no CoreMatter exploit)
   * - Runs unlocked QoL Automation (Auto-Smelt, Auto-Buy Credit Skills via Supernova/Mastery)
   */
  hasAutoOverdriveUnlocked(): boolean {
    return this.state.masteredBodyIds.length >= 1 || this.state.supernovaCount >= 1;
  }

  hasAutoSmeltUnlocked(): boolean {
    return this.state.supernovaCount >= 1 || (this.state.skills['sup_fleet_warp'] ?? 0) >= 1;
  }

  hasAutoBuySkillsUnlocked(): boolean {
    return this.state.supernovaCount >= 1 || (this.state.skills['sup_fleet_warp'] ?? 0) >= 1;
  }

  hasAutoAdvanceUnlocked(): boolean {
    return this.state.supernovaCount >= 1 || (this.state.skills['sup_fleet_warp'] ?? 0) >= 1;
  }

  tickBackgroundSystems(dtSec: number): void {
    let dirty = false;

    // 1. Multi-Planet Idle Fleet background mining (scaled by rig power vs. body hardness)
    const totalShips = this.getAssignedFleetCount();
    if (totalShips > 0) {
      let fleetCredits = 0;
      for (const [bodyId, ships] of Object.entries(this.state.fleetAssignments)) {
        if (ships <= 0) continue;
        const b = getBodyById(bodyId);
        const galaxyValMult = GALAXIES[b.galaxyIndex]?.valueMult ?? 1;
        const powerFactor = Math.max(
          0.15,
          Math.min(2.5, (this.stats.droneDamage * 2.5) / Math.max(1, b.hardnessMultiplier)),
        );
        const rate =
          ships *
          b.valueMultiplier *
          galaxyValMult *
          this.stats.valueMultiplier *
          this.stats.fleetOutputMultiplier *
          powerFactor *
          2.2 *
          dtSec;
        fleetCredits += rate;

        // Harvest raw ores from each assigned body's signature materials (exclude CoreMatter & AncientRelic!)
        const oreGain =
          ships *
          0.45 *
          this.stats.rawOreYieldMultiplier *
          this.stats.fleetOutputMultiplier *
          powerFactor *
          dtSec;
        for (const mat of b.primaryMaterials) {
          if (mat === MaterialId.CoreMatter || mat === MaterialId.AncientRelic) continue;
          const oreKey = materialToRawOre(mat);
          if (oreKey) {
            this.state.rawOres[oreKey] = (this.state.rawOres[oreKey] ?? 0) + oreGain;
          }
        }
      }
      if (fleetCredits >= 1) {
        const gained = Math.round(fleetCredits);
        this.state.credits += gained;
        this.state.totalCreditsEarned += gained;
        this.state.runTelemetry.creditsBySource.fleet += gained;
        this.pendingWindowCredits += gained;
        dirty = true;
      }
    }

    // Update rolling 5-second Credits/sec, Voxels/sec & Fleet Credits/sec telemetry
    this.recentCreditSamples.push({
      dt: Math.max(0.1, dtSec),
      credits: this.pendingWindowCredits,
      voxels: this.pendingWindowVoxels,
    });
    this.pendingWindowCredits = 0;
    this.pendingWindowVoxels = 0;
    let totalDt = 0;
    let totalCred = 0;
    let totalVox = 0;
    while (this.recentCreditSamples.length > 5) {
      this.recentCreditSamples.shift();
    }
    for (const sample of this.recentCreditSamples) {
      totalDt += sample.dt;
      totalCred += sample.credits;
      totalVox += sample.voxels;
    }
    const nextCps = totalDt > 0 ? totalCred / totalDt : 0;
    const nextVps = totalDt > 0 ? totalVox / totalDt : 0;
    const nextFleetCps = this.getTotalFleetCreditsPerSec();
    if (
      Math.abs(nextCps - this.telemetry.creditsPerSec) >= 0.5 ||
      Math.abs(nextVps - this.telemetry.voxelsPerSec) >= 0.5 ||
      Math.abs(nextFleetCps - this.telemetry.fleetCreditsPerSec) >= 0.5
    ) {
      this.telemetry.creditsPerSec = nextCps;
      this.telemetry.voxelsPerSec = nextVps;
      this.telemetry.fleetCreditsPerSec = nextFleetCps;
      dirty = true;
    }

    // 2. Automation: Auto-Smelt (unlocked via Supernova)
    if (this.state.settings.autoSmelt && this.hasAutoSmeltUnlocked()) {
      for (const r of ALLOY_RECIPES) {
        if (this.canSmeltAlloy(r.id)) {
          this.smeltAlloy(r.id);
          dirty = true;
        }
      }
    }

    // 3. Automation: Auto-Buy Credit Constellation Skills (unlocked via Supernova)
    if (this.state.settings.autoBuySkills && this.hasAutoBuySkillsUnlocked()) {
      for (const node of SKILL_NODES) {
        if (node.currency === 'credits' && this.canAffordSkill(node.id)) {
          this.buySkill(node.id, false);
          dirty = true;
          break;
        }
      }
    }

    // 4. Periodic milestone check (moved out of per-voxel-break hot path)
    this.checkMilestones();

    if (dirty) {
      this.scheduleSave();
      this.emit();
    }
  }

  // ===================== RESEARCH LAB =====================
  canStartResearch(projectId: string): boolean {
    if (this.state.activeResearch) return false;
    if (this.state.completedResearch.includes(projectId)) return false;
    const def = RESEARCH_MAP[projectId];
    if (!def) return false;
    if (this.state.credits < def.creditCost) return false;
    if (this.state.coreShards < def.shardCost) return false;
    if ((def.starlightCost ?? 0) > this.state.starlight) return false;
    if ((def.singularityCost ?? 0) > this.state.singularityCores) return false;
    return true;
  }

  startResearch(projectId: string): boolean {
    if (!this.canStartResearch(projectId)) return false;
    const def = RESEARCH_MAP[projectId]!;
    this.state.credits -= def.creditCost;
    this.state.coreShards -= def.shardCost;
    if (def.starlightCost) this.state.starlight -= def.starlightCost;
    if (def.singularityCost) this.state.singularityCores -= def.singularityCost;

    const now = Date.now();
    this.state.activeResearch = {
      projectId,
      startedAt: now,
      endsAt: now + def.durationSec * 1000,
    };
    this.saveNow();
    this.emit();
    return true;
  }

  // ===================== LAYERS 2 & 3 PRESTIGE (SINGULARITY & ASCENSION) =====================
  canSingularity(): boolean {
    return (
      this.state.supernovaCount >= 3 ||
      this.state.crackedBodyIds.includes('aethelgard') ||
      this.state.singularityCount > 0
    );
  }

  getPendingSingularityCores(): number {
    if (!this.canSingularity()) return 0;
    const raw =
      Math.max(1, Math.floor(this.state.astralEssence / 8) + this.state.supernovaCount) +
      Math.floor(this.state.crackedBodyIds.length / 2);
    return Math.max(1, Math.round(raw * this.stats.singularityYieldMultiplier));
  }

  triggerGalacticSingularity(): boolean {
    if (!this.canSingularity()) return false;
    const gain = this.getPendingSingularityCores();
    const keepResearch = (this.state.cosmicPerks['sing_retain'] ?? 0) > 0;

    this.state = {
      ...createDefaultSave(),
      singularityCores: this.state.singularityCores + gain,
      singularityCount: this.state.singularityCount + 1,
      ascensionShards: this.state.ascensionShards,
      ascensionCount: this.state.ascensionCount,
      cosmicPerks: { ...this.state.cosmicPerks },
      completedResearch: keepResearch ? [...this.state.completedResearch] : [],
      masteredBodyIds: [...this.state.masteredBodyIds],
      discoveredMaterials: { ...this.state.discoveredMaterials },
      ownedRelicIds: [...this.state.ownedRelicIds],
      equippedRelicIds: [...this.state.equippedRelicIds],
      relicLevels: { ...this.state.relicLevels },
      unlockedMilestoneIds: [...this.state.unlockedMilestoneIds],
      blackHoleCount: this.state.blackHoleCount,
      endlessSectorLevel: this.state.endlessSectorLevel,
      settings: { ...this.state.settings },
    };
    this.activeCustomBody = null;
    this.recomputeStats();
    const firstBody = CELESTIAL_BODIES[0];
    for (const cb of this.bodyChangeListeners) cb(firstBody, true);
    this.pushToast(
      'GALACTIC SINGULARITY COLLAPSE!',
      `Gained +${gain} Singularity Cores! Spend them in Cosmic Prestige.`,
      '#c084fc',
    );
    this.saveNow();
    this.emit();
    return true;
  }

  canAscend(): boolean {
    return this.state.singularityCount >= 3 || this.state.ascensionCount > 0;
  }

  getPendingAscensionShards(): number {
    if (!this.canAscend()) return 0;
    return Math.max(
      1,
      Math.floor(this.state.singularityCores / 5) + this.state.singularityCount,
    );
  }

  triggerCosmicAscension(): boolean {
    if (!this.canAscend()) return false;
    const gain = this.getPendingAscensionShards();
    const keptAscPerks: Record<string, number> = {};
    for (const [k, v] of Object.entries(this.state.cosmicPerks)) {
      if (COSMIC_PERK_MAP[k]?.layer === 'ascension') keptAscPerks[k] = v;
    }

    this.state = {
      ...createDefaultSave(),
      ascensionShards: this.state.ascensionShards + gain,
      ascensionCount: this.state.ascensionCount + 1,
      cosmicPerks: keptAscPerks,
      completedResearch: [...this.state.completedResearch],
      masteredBodyIds: [...this.state.masteredBodyIds],
      discoveredMaterials: { ...this.state.discoveredMaterials },
      ownedRelicIds: [...this.state.ownedRelicIds],
      equippedRelicIds: [...this.state.equippedRelicIds],
      relicLevels: { ...this.state.relicLevels },
      unlockedMilestoneIds: [...this.state.unlockedMilestoneIds],
      blackHoleCount: this.state.blackHoleCount,
      endlessSectorLevel: this.state.endlessSectorLevel,
      settings: { ...this.state.settings },
    };
    this.activeCustomBody = null;
    this.recomputeStats();
    const firstBody = CELESTIAL_BODIES[0];
    for (const cb of this.bodyChangeListeners) cb(firstBody, true);
    this.pushToast(
      'COSMIC ASCENSION ACHIEVED!',
      `Gained +${gain} Ascension Shards! Permanent universe-scale multipliers unlocked.`,
      '#38f9b5',
    );
    this.saveNow();
    this.emit();
    return true;
  }

  buyCosmicPerk(perkId: string): boolean {
    const def = COSMIC_PERK_MAP[perkId];
    if (!def) return false;
    const lv = this.state.cosmicPerks[perkId] ?? 0;
    if (lv >= def.maxLevel) return false;
    const cost = getCosmicPerkCost(def, lv);
    const bal =
      def.layer === 'singularity' ? this.state.singularityCores : this.state.ascensionShards;
    if (bal < cost) return false;

    if (def.layer === 'singularity') this.state.singularityCores -= cost;
    else this.state.ascensionShards -= cost;

    this.state.cosmicPerks = { ...this.state.cosmicPerks, [perkId]: lv + 1 };
    this.recomputeStats();
    this.saveNow();
    this.emit();
    return true;
  }

  advanceProceduralVariant(bodyId: string): void {
    const cur = this.state.bodyVariantCounters[bodyId] ?? 0;
    this.state.bodyVariantCounters = { ...this.state.bodyVariantCounters, [bodyId]: cur + 1 };
  }

  getHighestUnlockedBodyId(): string {
    let best = CELESTIAL_BODIES[0];
    for (const id of this.state.unlockedBodyIds) {
      const b = getBodyById(id);
      if (b.tier > best.tier) best = b;
    }
    return best.id;
  }

  getMaxRelicSlots(): number {
    return 3 + (this.state.supernovaCount > 0 ? 1 : 0) + (this.state.skills['sup_relic_slot'] ?? 0);
  }

  updateSettings(patch: Partial<GameSettings>): void {
    this.state.settings = { ...this.state.settings, ...patch };
    this.saveNow();
    this.emit();
  }

  updatePerfTelemetry(patch: PerfTelemetry): void {
    this.perfTelemetry = patch;
    this.emit();
  }

  equipRelic(relicId: string): boolean {
    if (!this.state.ownedRelicIds.includes(relicId)) return false;
    if (this.state.equippedRelicIds.includes(relicId)) return false;
    if (this.state.equippedRelicIds.length >= this.getMaxRelicSlots()) return false;
    this.state.equippedRelicIds = [...this.state.equippedRelicIds, relicId];
    this.recomputeStats();
    this.saveNow();
    this.emit();
    return true;
  }

  unequipRelic(relicId: string): boolean {
    if (!this.state.equippedRelicIds.includes(relicId)) return false;
    this.state.equippedRelicIds = this.state.equippedRelicIds.filter((id) => id !== relicId);
    this.recomputeStats();
    this.saveNow();
    this.emit();
    return true;
  }

  getRelicLevel(relicId: string): number {
    if (!this.state.ownedRelicIds.includes(relicId)) return 0;
    return Math.max(1, Math.min(MAX_RELIC_LEVEL, this.state.relicLevels[relicId] ?? 1));
  }

  grantRelicDrop(bodyTier: number): void {
    const drop = rollRelicDrop(bodyTier, this.state.ownedRelicIds);
    const accent =
      drop.rarity === 'cosmic'
        ? '#38f9b5'
        : drop.rarity === 'mythic'
          ? '#fde047'
          : drop.rarity === 'epic'
            ? '#c084fc'
            : drop.rarity === 'rare'
              ? '#38bdf8'
              : '#cbd5e1';

    if (!this.state.ownedRelicIds.includes(drop.id)) {
      this.state.ownedRelicIds = [...this.state.ownedRelicIds, drop.id];
      this.state.relicLevels = { ...this.state.relicLevels, [drop.id]: 1 };
      this.pushToast(
        `RELIC MODULE FOUND — ${drop.name.toUpperCase()}`,
        `${drop.rarity.toUpperCase()} • ${drop.specialText ?? drop.effectText}`,
        accent,
        'important',
      );
    } else {
      const curLv = this.getRelicLevel(drop.id);
      if (curLv < MAX_RELIC_LEVEL) {
        const nextLv = curLv + 1;
        this.state.relicLevels = { ...this.state.relicLevels, [drop.id]: nextLv };
        const pct = Math.round((getRelicLevelMultiplier(nextLv) - 1) * 100);
        this.recomputeStats();
        this.pushToast(
          `RELIC FUSED — ${drop.name.toUpperCase()} LV ${nextLv}!`,
          `Duplicate fused! Relic stats amplified to +${pct}% bonus power.`,
          accent,
          'important',
        );
      } else {
        const salvage = Math.max(5, Math.round(bodyTier * 6));
        this.state.coreShards += salvage;
        this.pushToast(
          `MAX RELIC SALVAGE — ${drop.name.toUpperCase()}`,
          `Already Lv ${MAX_RELIC_LEVEL} • Salvaged for +${salvage} Core Shards!`,
          '#ff3d8b',
        );
      }
    }
  }

  consumeOverdrive(cost: number): boolean {
    if (this.telemetry.overdriveCharge < cost) return false;
    this.telemetry.overdriveCharge = Math.max(0, this.telemetry.overdriveCharge - cost);
    this.emit();
    return true;
  }

  setSwarmFrenzyRemaining(sec: number): void {
    const wasActive = this.telemetry.swarmFrenzyRemaining > 0;
    const isActive = sec > 0;
    this.telemetry.swarmFrenzyRemaining = Math.max(0, sec);
    if (wasActive !== isActive) {
      this.recomputeStats();
      this.emit();
    } else {
      this.scheduleEmit();
    }
  }

  setActiveEvent(ev: CosmicEventState | null): void {
    const wasFlare = this.activeEvent?.kind === 'solar_flare';
    const isFlare = ev?.kind === 'solar_flare';
    this.activeEvent = ev;
    if (wasFlare !== isFlare) {
      this.recomputeStats();
    }
    this.emit();
  }

  recordBlackHoleCollapse(): void {
    this.state.blackHoleCount++;
    this.checkMilestones();
    this.saveNow();
    this.emit();
  }

  recordActivePlaytime(dtSec: number): void {
    if (dtSec <= 0 || !Number.isFinite(dtSec)) return;
    this.state.runTelemetry.activePlaytimeSec += dtSec;
    if (
      this.state.runTelemetry.firstSkillUnlockSec === null &&
      (this.state.totalCreditsEarned >= 80 || this.state.totalVoxelsMined >= 45)
    ) {
      this.state.runTelemetry.firstSkillUnlockSec = Math.round(
        this.state.runTelemetry.activePlaytimeSec,
      );
    }
  }

  recordOverdriveUse(kind: 'solar_lance' | 'antimatter_bomb' | 'swarm_frenzy'): void {
    this.state.runTelemetry.overdriveUses[kind] =
      (this.state.runTelemetry.overdriveUses[kind] ?? 0) + 1;
    this.scheduleSave();
  }

  recordWeakpointHit(chain: number): void {
    this.state.runTelemetry.weakpointsHit += 1;
    if (chain > this.state.runTelemetry.maxWeakpointChain) {
      this.state.runTelemetry.maxWeakpointChain = chain;
    }
    this.scheduleSave();
  }

  exportBalanceTelemetryJson(): string {
    const body = this.getCurrentBody();
    const report = {
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      progression: {
        currentBodyId: body.id,
        currentTier: body.tier,
        unlockedCount: this.state.unlockedBodyIds.length,
        crackedCount: this.state.crackedBodyIds.length,
        masteredCount: this.state.masteredBodyIds.length,
        supernovaCount: this.state.supernovaCount,
        totalCreditsEarned: this.state.totalCreditsEarned,
        totalVoxelsMined: this.state.totalVoxelsMined,
        credits: this.state.credits,
        coreShards: this.state.coreShards,
        starlight: this.state.starlight,
        astralEssence: this.state.astralEssence,
        equippedRelicIds: this.state.equippedRelicIds,
        skills: this.state.skills,
      },
      effectiveStats: {
        beamDamage: Number(this.stats.beamDamage.toFixed(2)),
        beamTickRate: Number(this.stats.beamTickRate.toFixed(2)),
        miningRadius: Number(this.stats.miningRadius.toFixed(2)),
        valueMultiplier: Number(this.stats.valueMultiplier.toFixed(2)),
        droneDamage: Number(this.stats.droneDamage.toFixed(2)),
        totalDrones:
          this.stats.scoutCount +
          this.stats.bargeCount +
          this.stats.trenchCount +
          this.stats.seekerCount,
      },
      runTelemetry: this.state.runTelemetry,
    };
    return JSON.stringify(report, null, 2);
  }

  grantMeteorBonus(shards: number, credits: number): void {
    this.state.coreShards += shards;
    this.state.credits += credits;
    this.state.totalCreditsEarned += credits;
    this.pendingWindowCredits += credits;
    this.state.runTelemetry.creditsBySource.meteors += credits;
    this.state.runTelemetry.meteorsIntercepted += 1;
    this.pushToast(
      'GOLDEN METEOR INTERCEPTED!',
      `+${shards} Core Shards & +${formatNumber(credits)} Credits!`,
      '#fde047',
    );
    this.checkMilestones();
    this.saveNow();
    this.emit();
  }

  checkMilestones(): void {
    const highestTier = this.state.unlockedBodyIds.reduce((max, id) => {
      const b = CELESTIAL_BODIES.find((c) => c.id === id);
      return b ? Math.max(max, b.tier) : max;
    }, 1);
    const totalDrones =
      this.stats.scoutCount +
      this.stats.bargeCount +
      this.stats.trenchCount +
      this.stats.seekerCount;

    const ctx = {
      totalVoxelsMined: this.state.totalVoxelsMined,
      totalCreditsEarned: this.state.totalCreditsEarned,
      crackedCount: this.state.crackedBodyIds.length,
      masteredCount: this.state.masteredBodyIds.length,
      relicCount: this.state.ownedRelicIds.length,
      blackHoleCount: this.state.blackHoleCount,
      supernovaCount: this.state.supernovaCount,
      totalDrones,
      highestTierUnlocked: highestTier,
    };

    let unlockedAny = false;
    for (const m of MILESTONES) {
      if (this.state.unlockedMilestoneIds.includes(m.id)) continue;
      if (m.check(ctx)) {
        this.state.unlockedMilestoneIds = [...this.state.unlockedMilestoneIds, m.id];
        this.pushToast(`MILESTONE: ${m.name.toUpperCase()}`, m.rewardText, '#fde047');
        unlockedAny = true;
      }
    }
    if (unlockedAny) {
      this.recomputeStats();
      this.scheduleSave();
    }
  }

  launchCustomBody(body: CelestialBodyDef): void {
    this.activeCustomBody = body;
    for (const cb of this.bodyChangeListeners) cb(body, true);
    this.emit();
  }

  launchEndlessSector(level?: number): void {
    const targetLevel = level ?? this.state.endlessSectorLevel;
    const body = createEndlessBody(targetLevel);
    this.activeCustomBody = body;
    for (const cb of this.bodyChangeListeners) cb(body, true);
    this.emit();
  }

  pushToast(
    title: string,
    detail: string,
    accent = '#38bdf8',
    priority: 'normal' | 'important' = 'normal',
  ): void {
    const id = this.toastId++;
    const deduped = this.toasts.filter((t) => t.title !== title);
    this.toasts = [...deduped.slice(-1), { id, title, detail, accent }];
    this.emit();
    if (typeof window !== 'undefined') {
      const durationMs = priority === 'important' ? 3400 : 2500;
      setTimeout(() => {
        this.toasts = this.toasts.filter((t) => t.id !== id);
        this.emit();
      }, durationMs);
    }
  }

  updateTelemetry(patch: Partial<LiveBodyTelemetry>): void {
    Object.assign(this.telemetry, patch);
    this.scheduleEmit();
  }

  getCurrency(type: CurrencyType): number {
    return this.state[type];
  }

  grantDirectCredits(amount: number, source: CreditSource = 'salvage'): number {
    const body = this.getCurrentBody();
    if (body.isSandbox) return 0;
    const rounded = Math.max(0, Math.round(amount));
    if (rounded <= 0) return 0;
    this.state.credits += rounded;
    this.state.totalCreditsEarned += rounded;
    this.pendingWindowCredits += rounded;
    this.state.runTelemetry.creditsBySource[source] =
      (this.state.runTelemetry.creditsBySource[source] ?? 0) + rounded;
    this.checkMilestones();
    this.scheduleSave();
    this.emit();
    return rounded;
  }

  recordBrokenVoxels(
    materials: MaterialId[],
    isManual: boolean,
    chargeOverdrive = true,
    creditSource?: CreditSource,
    voxelSource?: VoxelBreakSource,
  ): number {
    if (materials.length === 0) return 0;
    const body = this.getCurrentBody();
    if (body.isSandbox) return 0;
    const galaxyValMult = GALAXIES[body.galaxyIndex]?.valueMult ?? 1;
    const comboMult = 1 + this.telemetry.comboHeat * this.stats.maxComboBonus;

    let earnedCredits = 0;
    for (const mat of materials) {
      const def = MATERIALS[mat];
      let val =
        def.value * body.valueMultiplier * galaxyValMult * this.stats.valueMultiplier * comboMult;
      if (mat === MaterialId.AncientRelic) {
        val *= this.stats.relicValueMultiplier;
        if (Math.random() < 0.35) {
          this.grantRelicDrop(body.tier);
        }
      }
      if (Math.random() < this.stats.doubleYieldChance) {
        val *= 2;
      }
      earnedCredits += val;
      this.state.discoveredMaterials[mat] = (this.state.discoveredMaterials[mat] ?? 0) + 1;
      const oreKey = materialToRawOre(mat);
      if (oreKey) {
        this.state.rawOres[oreKey] =
          (this.state.rawOres[oreKey] ?? 0) + this.stats.rawOreYieldMultiplier;
      }
    }

    const rounded = Math.max(1, Math.round(earnedCredits));
    this.state.credits += rounded;
    this.state.totalCreditsEarned += rounded;
    this.state.totalVoxelsMined += materials.length;
    this.pendingWindowCredits += rounded;
    this.pendingWindowVoxels += materials.length;

    const cSrc: CreditSource = creditSource ?? (isManual ? 'manualBeam' : 'drones');
    const vSrc: VoxelBreakSource = voxelSource ?? (isManual ? 'manualBeam' : 'drones');
    this.state.runTelemetry.creditsBySource[cSrc] =
      (this.state.runTelemetry.creditsBySource[cSrc] ?? 0) + rounded;
    this.state.runTelemetry.voxelsBySource[vSrc] =
      (this.state.runTelemetry.voxelsBySource[vSrc] ?? 0) + materials.length;
    if (
      this.state.runTelemetry.firstSkillUnlockSec === null &&
      (this.state.totalCreditsEarned >= 80 || this.state.totalVoxelsMined >= 45)
    ) {
      this.state.runTelemetry.firstSkillUnlockSec = Math.round(
        this.state.runTelemetry.activePlaytimeSec,
      );
    }

    // Charge Super-Weapon Overdrive bar (disabled for Super-Weapon strikes to prevent infinite self-refund)
    // Sublinear sqrt scaling prevents AoE volume (r^3) from filling Overdrive instantaneously in mid/late game
    if (chargeOverdrive) {
      const chargePerStrike = isManual ? 0.42 : 0.08;
      const gain = Math.sqrt(materials.length) * chargePerStrike * this.stats.overdriveGainMultiplier;
      this.telemetry.overdriveCharge = Math.min(100, this.telemetry.overdriveCharge + gain);
    }

    if (isManual) {
      this.telemetry.comboHeat = Math.min(1, this.telemetry.comboHeat + 0.085);
    }

    const nowMs = Date.now();
    if (typeof window === 'undefined' || nowMs - this.lastMilestoneCheckMs >= 1000) {
      this.lastMilestoneCheckMs = nowMs;
      this.checkMilestones();
    }
    this.scheduleSave();
    this.scheduleEmit();
    return rounded;
  }

  handleCoreShattered(): boolean {
    const body = this.getCurrentBody();
    if (body.isSandbox) {
      this.pushToast(
        `SANDBOX CORE SHATTERED — ${body.name.toUpperCase()}`,
        'Custom Forge bodies are sandbox-only (no progression rewards).',
        '#94a3b8',
      );
      this.emit();
      return false;
    }
    const galaxyShardMult = GALAXIES[body.galaxyIndex]?.shardMult ?? 1;
    const shardGain = Math.max(
      1,
      Math.round(body.coreShardReward * galaxyShardMult * this.stats.coreBountyMultiplier),
    );
    const starGain = Math.round(
      body.starlightReward * galaxyShardMult * this.stats.coreBountyMultiplier,
    );

    this.state.coreShards += shardGain;
    this.state.starlight += starGain;

    let isFirstCrack = false;
    if (body.id.startsWith('endless-')) {
      this.state.endlessSectorLevel = Math.max(
        this.state.endlessSectorLevel,
        parseInt(body.id.replace('endless-', ''), 10) + 1,
      );
      this.grantRelicDrop(body.tier);
    } else if (!body.id.startsWith('custom-')) {
      if (!this.state.crackedBodyIds.includes(body.id)) {
        isFirstCrack = true;
        this.state.crackedBodyIds = [...this.state.crackedBodyIds, body.id];
        if (this.state.runTelemetry.tierCrackedAtSec[body.id] === undefined) {
          this.state.runTelemetry.tierCrackedAtSec[body.id] = Math.round(
            this.state.runTelemetry.activePlaytimeSec,
          );
        }
        // Relics begin dropping from Tier 2+ cores so Tier 1 stays focused
        if (body.tier >= 2) {
          this.grantRelicDrop(body.tier);
        }
      }
    }

    // Unlock next celestial body in ladder
    const idx = CELESTIAL_BODIES.findIndex((b) => b.id === body.id);
    let unlockedNext: CelestialBodyDef | null = null;
    if (idx >= 0 && idx + 1 < CELESTIAL_BODIES.length) {
      const next = CELESTIAL_BODIES[idx + 1];
      if (!this.state.unlockedBodyIds.includes(next.id)) {
        this.state.unlockedBodyIds = [...this.state.unlockedBodyIds, next.id];
        unlockedNext = next;
      }
    }

    const isMilestoneMoment = isFirstCrack || unlockedNext !== null;
    if (isMilestoneMoment || !this.state.settings.autoCollapse) {
      const rewardStr =
        starGain > 0 ? `+${shardGain} Core Shards & +${starGain} Starlight` : `+${shardGain} Core Shards`;
      this.pushToast(
        `CORE SHATTERED — ${body.name.toUpperCase()}`,
        unlockedNext
          ? `${rewardStr} • Unlocked ${unlockedNext.name} (${unlockedNext.diameter}³ scale)!`
          : rewardStr,
        '#ff3d8b',
        isMilestoneMoment ? 'important' : 'normal',
      );
    }

    this.saveNow();
    this.emit();
    return isMilestoneMoment;
  }

  handleBodyCompleted(): void {
    const body = this.getCurrentBody();
    if (body.isSandbox) return;
    if (!this.state.masteredBodyIds.includes(body.id)) {
      this.state.masteredBodyIds = [...this.state.masteredBodyIds, body.id];
      if (this.state.runTelemetry.tierMasteredAtSec[body.id] === undefined) {
        this.state.runTelemetry.tierMasteredAtSec[body.id] = Math.round(
          this.state.runTelemetry.activePlaytimeSec,
        );
      }
      this.recomputeStats();
      this.pushToast(
        `100% STRIP-MINED — ${body.name.toUpperCase()}`,
        `Permanent +${Math.round(body.masteryBonus * 100)}% Ore Value Mastery unlocked!`,
        '#34d399',
        'important',
      );
    } else {
      const galaxyShardMult = GALAXIES[body.galaxyIndex]?.shardMult ?? 1;
      const bonusShards = Math.max(
        1,
        Math.round(body.coreShardReward * 0.5 * galaxyShardMult * this.stats.coreBountyMultiplier),
      );
      this.state.coreShards += bonusShards;
      if (!this.state.settings.autoCollapse) {
        this.pushToast(
          `${body.name.toUpperCase()} CLEARED`,
          `Full excavation bonus: +${bonusShards} Core Shards`,
          '#34d399',
        );
      }
    }
    this.saveNow();
    this.emit();
  }

  selectBody(bodyId: string, forceRegenerate = true, newProceduralVariant = false): void {
    if (!this.state.unlockedBodyIds.includes(bodyId)) return;
    this.activeCustomBody = null;
    this.state.currentBodyId = bodyId;
    if (newProceduralVariant) {
      this.advanceProceduralVariant(bodyId);
    }
    const body = this.getCurrentBody();
    for (const cb of this.bodyChangeListeners) cb(body, forceRegenerate);
    this.saveNow();
    this.emit();
  }

  isSkillUnlocked(nodeId: string): boolean {
    const node = SKILL_MAP[nodeId];
    if (!node) return false;
    if (node.branch === 'supernova' && !this.canPrestige() && this.state.supernovaCount === 0 && this.state.astralEssence === 0) {
      return false;
    }
    if (node.parents.length === 0) return true;
    return node.parents.some((p) => (this.state.skills[p] ?? 0) > 0);
  }

  canAffordSkill(nodeId: string): boolean {
    const node = SKILL_MAP[nodeId];
    if (!node) return false;
    const cur = this.state.skills[nodeId] ?? 0;
    if (cur >= node.maxLevel) return false;
    if (!this.isSkillUnlocked(nodeId)) return false;
    return this.state[node.currency] >= getSkillCost(node, cur);
  }

  buySkill(nodeId: string, buyMax = false): boolean {
    const node = SKILL_MAP[nodeId];
    if (!node || !this.isSkillUnlocked(nodeId)) return false;

    let bought = false;
    while (true) {
      const cur = this.state.skills[nodeId] ?? 0;
      if (cur >= node.maxLevel) break;
      const cost = getSkillCost(node, cur);
      if (this.state[node.currency] < cost) break;
      this.state[node.currency] -= cost;
      this.state.skills = { ...this.state.skills, [nodeId]: cur + 1 };
      const nowSec = Math.round(this.state.runTelemetry.activePlaytimeSec);
      if (this.state.runTelemetry.firstUpgradeSec === null) {
        this.state.runTelemetry.firstUpgradeSec = nowSec;
      }
      if (this.state.runTelemetry.firstSkillsBought.length < 15) {
        this.state.runTelemetry.firstSkillsBought.push({
          skillId: nodeId,
          level: cur + 1,
          atSec: nowSec,
        });
      }
      bought = true;
      if (!buyMax) break;
    }

    if (bought) {
      this.recomputeStats();
      this.scheduleSave();
      this.emit();
    }
    return bought;
  }

  canPrestige(): boolean {
    // Supernova Prestige unlocks once Selene (Tier 5) core has been cracked
    return this.state.crackedBodyIds.includes('selene') || this.state.supernovaCount > 0;
  }

  getPendingAstralEssence(): number {
    if (!this.canPrestige()) return 0;
    const creditLog = Math.log10(Math.max(10, this.state.totalCreditsEarned / 1000));
    const raw =
      Math.floor(Math.pow(creditLog, 2.15) * 1.4) +
      this.state.crackedBodyIds.length * 3 +
      Math.floor(Math.sqrt(Math.max(0, this.state.starlight)) * 2);
    return Math.max(1, Math.round(raw * this.stats.cosmicCurrencyMultiplier));
  }

  triggerSupernova(): boolean {
    if (!this.canPrestige()) return false;
    const gain = this.getPendingAstralEssence();
    const keptSupernovaSkills: Record<string, number> = {};
    for (const node of SKILL_NODES) {
      if (node.branch === 'supernova' && this.state.skills[node.id]) {
        keptSupernovaSkills[node.id] = this.state.skills[node.id];
      }
    }

    const prevRunTelemetry = this.state.runTelemetry;
    if (prevRunTelemetry.firstSupernovaSec === null) {
      prevRunTelemetry.firstSupernovaSec = Math.round(prevRunTelemetry.activePlaytimeSec);
    }

    this.state = {
      ...createDefaultSave(),
      astralEssence: this.state.astralEssence + gain,
      supernovaCount: this.state.supernovaCount + 1,
      skills: keptSupernovaSkills,
      masteredBodyIds: [...this.state.masteredBodyIds],
      discoveredMaterials: { ...this.state.discoveredMaterials },
      singularityCores: this.state.singularityCores,
      singularityCount: this.state.singularityCount,
      ascensionShards: this.state.ascensionShards,
      ascensionCount: this.state.ascensionCount,
      cosmicPerks: { ...this.state.cosmicPerks },
      completedResearch: [...this.state.completedResearch],
      ownedRelicIds: [...this.state.ownedRelicIds],
      equippedRelicIds: [...this.state.equippedRelicIds],
      relicLevels: { ...this.state.relicLevels },
      unlockedMilestoneIds: [...this.state.unlockedMilestoneIds],
      blackHoleCount: this.state.blackHoleCount,
      endlessSectorLevel: this.state.endlessSectorLevel,
      runTelemetry: prevRunTelemetry,
      settings: { ...this.state.settings },
    };
    this.activeCustomBody = null;

    this.recomputeStats();
    this.checkMilestones();
    const firstBody = CELESTIAL_BODIES[0];
    for (const cb of this.bodyChangeListeners) cb(firstBody, true);
    this.pushToast(
      'SUPERNOVA COLLAPSE COMPLETE',
      `Gained +${gain} Astral Essence! Permanent cosmic multipliers increased.`,
      '#fde047',
    );
    this.saveNow();
    this.emit();
    return true;
  }

  shouldShowWeakpointIndicator(): boolean {
    return shouldShowWeakpointIndicator(this.state);
  }

  exportSaveString(): string {
    return btoa(unescape(encodeURIComponent(JSON.stringify(this.state))));
  }

  importSaveString(encoded: string): boolean {
    try {
      const json = decodeURIComponent(escape(atob(encoded.trim())));
      const parsed = JSON.parse(json) as Partial<SaveState>;
      if (!parsed || typeof parsed.credits !== 'number') return false;
      const defaults = createDefaultSave();
      this.state = {
        ...defaults,
        ...parsed,
        settings: { ...defaults.settings, ...(parsed.settings ?? {}) },
      };
      this.recomputeStats();
      const body = this.getCurrentBody();
      for (const cb of this.bodyChangeListeners) cb(body, true);
      this.saveNow();
      this.emit();
      return true;
    } catch {
      return false;
    }
  }

  resetSave(): void {
    this.state = createDefaultSave();
    this.recomputeStats();
    const body = this.getCurrentBody();
    for (const cb of this.bodyChangeListeners) cb(body, true);
    this.saveNow();
    this.emit();
  }

  private recomputeStats(): void {
    this.stats = computeEffectiveStats(
      this.state.skills,
      this.state.masteredBodyIds,
      this.state.supernovaCount,
      this.state.equippedRelicIds,
      this.telemetry.swarmFrenzyRemaining > 0,
      this.state.unlockedMilestoneIds,
      this.activeEvent?.kind === 'solar_flare',
      {
        alloys: this.state.alloys,
        completedResearch: this.state.completedResearch,
        cosmicPerks: this.state.cosmicPerks,
        singularityCount: this.state.singularityCount,
        ascensionCount: this.state.ascensionCount,
        relicLevels: this.state.relicLevels,
      },
    );
  }
}

export function shouldShowWeakpointIndicator(state: Readonly<SaveState>): boolean {
  const mode = state.settings.weakpointIndicatorMode ?? 'auto';
  if (mode === 'always') return true;
  if (mode === 'off') return false;
  return (
    state.runTelemetry.weakpointsHit < WEAKPOINT_TUTORIAL_HITS &&
    state.crackedBodyIds.length === 0 &&
    state.supernovaCount === 0 &&
    !state.settings.autoCollapse
  );
}

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const abs = Math.abs(n);
  if (abs < 1000) return Math.floor(n).toString();
  const units = ['K', 'M', 'B', 'T', 'Qa', 'Qi'];
  const tier = Math.min(units.length, Math.floor(Math.log10(abs) / 3));
  const scaled = n / Math.pow(1000, tier);
  return `${scaled >= 100 ? scaled.toFixed(0) : scaled >= 10 ? scaled.toFixed(1) : scaled.toFixed(2)}${units[tier - 1]}`;
}
