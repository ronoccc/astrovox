import { CELESTIAL_BODIES } from './CelestialBodies';
import { MILESTONE_MAP } from './Milestones';
import { ALLOY_RECIPES } from './ProgressionSystems';
import { getRelicLevelMultiplier, RELIC_MAP } from './RelicSystem';

export interface EffectiveStats {
  beamDamage: number;
  beamTickRate: number;
  miningRadius: number;
  critMultiplier: number;
  critRadiusBonus: number;
  hardnessPenetration: number;
  chainFractureChance: number;
  deepBoreDepth: number;

  scoutCount: number;
  bargeCount: number;
  trenchCount: number;
  seekerCount: number;
  droneDamage: number;
  droneFireRate: number;
  droneAoE: number;

  valueMultiplier: number;
  doubleYieldChance: number;
  rareVeinBoost: number;
  relicBoost: number;
  relicValueMultiplier: number;
  maxComboBonus: number;
  coreBountyMultiplier: number;

  coreDamageMultiplier: number;
  xrayUnlocked: boolean;
  xrayDuration: number;
  seismicUnlocked: boolean;
  seismicRadius: number;
  seismicPowerMult: number;
  gravitySiphonPerPercent: number;
  cosmicCurrencyMultiplier: number;

  // Quantum & Gravity Branch
  prismaticRicochets: number;
  vortexUnlocked: boolean;
  vortexInterval: number;
  vortexRadius: number;
  temporalEchoChance: number;
  offlineEfficiency: number;
  giantDamageMultiplier: number;
  overdriveGainMultiplier: number;

  // Deep Progression Systems
  rawOreYieldMultiplier: number;
  maxFleetShips: number;
  fleetOutputMultiplier: number;
  singularityYieldMultiplier: number;

  // Build-Defining Relic Mechanical Perks
  droneWeakpointHunter: boolean;
  volatileChanceBonus: number;
  volatileRadiusMult: number;
  weakpointCoreLance: boolean;
  overdriveRefundPct: number;
  cleanupSweepThreshold: number;
}

export interface ExtendedStatInputs {
  alloys?: Record<string, number>;
  completedResearch?: string[];
  cosmicPerks?: Record<string, number>;
  singularityCount?: number;
  ascensionCount?: number;
  relicLevels?: Record<string, number>;
}

export function computeEffectiveStats(
  skills: Record<string, number>,
  masteredBodyIds: string[],
  supernovaCount: number,
  equippedRelicIds: string[] = [],
  swarmFrenzyActive = false,
  unlockedMilestoneIds: string[] = [],
  solarFlareActive = false,
  ext: ExtendedStatInputs = {},
): EffectiveStats {
  const lv = (id: string) => skills[id] ?? 0;
  const perk = (id: string) => ext.cosmicPerks?.[id] ?? 0;
  const hasResearch = (id: string) => ext.completedResearch?.includes(id) ?? false;

  // Aggregate Alloy Smelting bonuses
  let alloyBeam = 0;
  let alloyDrone = 0;
  let alloyVal = 0;
  let alloyRad = 0;
  let alloyCore = 0;
  let alloyFleetCap = 0;
  let alloyPrestige = 0;
  for (const r of ALLOY_RECIPES) {
    const count = ext.alloys?.[r.id] ?? 0;
    if (count <= 0) continue;
    alloyBeam += (r.bonus.beamDamageMult ?? 0) * count;
    alloyDrone += (r.bonus.dronePowerMult ?? 0) * count;
    alloyVal += (r.bonus.valueMult ?? 0) * count;
    alloyRad += (r.bonus.miningRadiusAdd ?? 0) * count;
    alloyCore += (r.bonus.coreDamageMult ?? 0) * count;
    alloyFleetCap += (r.bonus.fleetCapAdd ?? 0) * count;
    alloyPrestige += (r.bonus.prestigeYieldMult ?? 0) * count;
  }

  // Layer 1 Supernova Prestige is the sole prestige layer; keep deepCosmicMult = 1 for legacy save compatibility
  const deepCosmicMult = 1;

  let msDmgBonus = 0;
  let msValBonus = 0;
  for (const mid of unlockedMilestoneIds) {
    const m = MILESTONE_MAP[mid];
    if (m) {
      msDmgBonus += m.damageBonus;
      msValBonus += m.valueBonus;
    }
  }

  // Aggregate equipped Relic Module bonuses (scaled by Fusion Level + mechanical perks)
  let relBeamMult = 0;
  let relRadiusAdd = 0;
  let relCritAdd = 0;
  let relDroneDmg = 0;
  let relDroneSpd = 0;
  let relValMult = 0;
  let relCoreDmg = 0;
  let relOverdrive = 0;
  let relPrisma = 0;
  let relEcho = 0;
  let droneWeakpointHunter = false;
  let volatileChanceBonus = 0;
  let volatileRadiusMult = 1.0;
  let weakpointCoreLance = false;
  let overdriveRefundPct = 0;
  let cleanupSweepThreshold = 0.05;

  for (const rid of equippedRelicIds) {
    const r = RELIC_MAP[rid];
    if (!r) continue;
    const lvMult = getRelicLevelMultiplier(ext.relicLevels?.[rid] ?? 1);
    relBeamMult += (r.bonus.beamDamageMult ?? 0) * lvMult;
    relRadiusAdd += (r.bonus.miningRadiusAdd ?? 0) * lvMult;
    relCritAdd += (r.bonus.critMultAdd ?? 0) * lvMult;
    relDroneDmg += (r.bonus.droneDamageMult ?? 0) * lvMult;
    relDroneSpd += (r.bonus.droneSpeedMult ?? 0) * lvMult;
    relValMult += (r.bonus.valueMult ?? 0) * lvMult;
    relCoreDmg += (r.bonus.coreDamageMult ?? 0) * lvMult;
    relOverdrive += (r.bonus.overdriveGainMult ?? 0) * lvMult;
    relPrisma += Math.round((r.bonus.prismaticAdd ?? 0) * (1 + (lvMult - 1) * 0.5));
    relEcho += (r.bonus.echoChanceAdd ?? 0) * lvMult;

    if (r.special === 'drone_weakpoint_hunter') droneWeakpointHunter = true;
    if (r.special === 'volatile_boost') {
      volatileChanceBonus = Math.min(0.32, volatileChanceBonus + 0.16);
      volatileRadiusMult = Math.max(volatileRadiusMult, 1.4);
    }
    if (r.special === 'weakpoint_core_lance') weakpointCoreLance = true;
    if (r.special === 'overdrive_refund') {
      overdriveRefundPct = Math.min(0.3, overdriveRefundPct + 0.15);
    }
    if (r.special === 'cleanup_magnet') {
      cleanupSweepThreshold = Math.max(cleanupSweepThreshold, 0.08);
    }
  }

  const genesis = lv('genesis');
  const supSpark = lv('sup_spark');
  const supAperture = lv('sup_aperture');
  const supFleet = lv('sup_fleet');
  const supNova = lv('sup_nova');
  const qntOverclock = lv('qnt_overclock');
  const qntWarp = lv('qnt_warp');

  const astralGlobalMult =
    (1 + supSpark * 0.85 + supernovaCount * 0.4) * (1 + lv('qnt_void_siphon') * 0.45);
  const overclockMult = 1 + qntOverclock * 0.06;

  // Mastery bonus from 100% strip-mined bodies
  const masteryMultAmp = 1 + lv('core_mastery') * 0.35;
  let masteryBonusSum = 0;
  for (const id of masteredBodyIds) {
    const def = CELESTIAL_BODIES.find((b) => b.id === id);
    if (def) masteryBonusSum += def.masteryBonus * masteryMultAmp;
  }

  // Excavation (snappy hold-beam feel; soft-cap radius above 6.0 vox into bonus beam damage for perf & manual punch)
  const rawMiningRadius =
    1.0 +
    lv('exc_radius') * 0.32 +
    lv('exc_planetcracker') * 0.85 +
    lv('exc_stellar_beam') * 0.5 +
    supAperture * 0.45 +
    relRadiusAdd +
    alloyRad;
  const miningRadius =
    rawMiningRadius <= 6.0
      ? rawMiningRadius
      : 6.0 + 2.0 * (1 - Math.exp(-(rawMiningRadius - 6.0) / 3.5));
  const overflowRadiusDmgMult =
    rawMiningRadius > 6.0 ? 1 + (rawMiningRadius - 6.0) * 0.35 : 1.0;

  const beamDamage =
    2.0 *
    (1 + genesis * 0.15) *
    (1 + lv('exc_power') * 0.2) *
    (1 + lv('exc_overcharge') * 0.18) *
    (1 + lv('exc_planetcracker') * 0.4) *
    (1 + lv('exc_stellar_beam') * 0.6) *
    (1 + relBeamMult) *
    (1 + alloyBeam) *
    (1 + msDmgBonus) *
    overflowRadiusDmgMult *
    astralGlobalMult *
    deepCosmicMult;

  const beamTickRate = (5.0 + lv('exc_rate') * 0.65) * overclockMult;

  const critMultiplier = 2.0 + lv('exc_crit') * 0.45 + relCritAdd;
  const critRadiusBonus = 0.25 + lv('exc_crit') * 0.12;
  const hardnessPenetration = Math.min(0.75, lv('exc_penetration') * 0.035);
  const chainFractureChance = Math.min(0.88, lv('exc_chain') * 0.07);
  const deepBoreDepth = Math.floor(lv('exc_bore') * 1.0);

  // Automation
  const scoutCount = lv('auto_scouts') + supFleet;
  const bargeCount = lv('auto_barges');
  const trenchCount = lv('auto_trench');
  const seekerCount = lv('auto_seekers');

  const frenzyDmg = swarmFrenzyActive ? 2.0 : 1.0;
  const frenzySpd = swarmFrenzyActive ? 3.0 : 1.0;
  const droneDamage =
    1.5 *
    (1 + lv('auto_power') * 0.16) *
    (1 + supFleet * 0.35) *
    (1 + lv('auto_hivemind') * 0.45) *
    (1 + relDroneDmg) *
    (1 + alloyDrone) *
    (1 + msDmgBonus) *
    frenzyDmg *
    astralGlobalMult *
    deepCosmicMult;
  const droneFireRate =
    1.05 * (1 + lv('auto_speed') * 0.1) * (1 + relDroneSpd) * frenzySpd * overclockMult;
  const droneAoE = Math.min(5.0, 1.0 + lv('auto_aoe') * 0.25 + supAperture * 0.2);

  // Refinery & Economy
  const flareMult = solarFlareActive ? 2.0 : 1.0;
  const valueMultiplier =
    (1 + genesis * 0.12) *
    (1 + lv('ref_value') * 0.15) *
    (1 + lv('ref_alchemist') * 0.4) *
    (1 + masteryBonusSum) *
    (1 + relValMult) *
    (1 + alloyVal) *
    (1 + msValBonus) *
    flareMult *
    astralGlobalMult *
    deepCosmicMult;

  const doubleYieldChance = Math.min(1.0, lv('ref_lucky') * 0.05);
  const rareVeinBoost = lv('ref_veins');
  const relicBoost = lv('ref_relics');
  const relicValueMultiplier = 1 + lv('ref_relics') * 0.35;
  const maxComboBonus = lv('ref_combo') * 0.09;
  const cosmicCurrencyMultiplier = 1 + supNova * 0.55 + alloyPrestige;
  const coreBountyMultiplier =
    (1 + lv('ref_bounty') * 0.25 + qntWarp * 0.12) * cosmicCurrencyMultiplier;

  // Core & Strata
  const coreDamageMultiplier =
    1 + lv('core_dmg') * 0.22 + lv('core_nova_crack') * 0.55 + relCoreDmg + alloyCore;
  const xrayLevel = lv('core_xray');
  const xrayDuration = 4 + xrayLevel * 3;
  const xrayUnlocked = xrayLevel > 0;
  const seismicLevel = lv('core_seismic');
  const seismicUnlocked = seismicLevel > 0;
  const seismicRadius = 2.0 + seismicLevel * 0.4;
  const seismicPowerMult = 1.3 + seismicLevel * 0.22 + lv('core_nova_crack') * 0.3;
  const gravitySiphonPerPercent = lv('core_singularity') * 0.01;

  // Quantum & Gravity
  const prismaticRicochets = lv('qnt_prisma') + relPrisma;
  const vortexLv = lv('qnt_vortex');
  const vortexUnlocked = vortexLv > 0;
  const vortexInterval = Math.max(2.2, 7.5 - vortexLv * 0.75);
  const vortexRadius = Math.min(7.5, 2.4 + vortexLv * 0.65);
  const temporalEchoChance = Math.min(0.92, lv('qnt_echo') * 0.055 + relEcho);
  const offlineEfficiency = 0.5 + qntWarp * 0.2;
  const giantDamageMultiplier = 1 + lv('qnt_collapse') * 0.45;
  const overdriveGainMultiplier =
    (1 + relOverdrive + lv('exc_overcharge') * 0.15 + lv('qnt_void_siphon') * 0.35) *
    (solarFlareActive ? 2.0 : 1.0);

  // Derived Progression Stats
  const rawOreYieldMultiplier =
    1 + lv('ref_raw_yield') * 0.2 + lv('ref_alchemist') * 0.35 + lv('sup_fleet_warp') * 0.4;
  const maxFleetShips = 2 + alloyFleetCap + lv('auto_fleet_docks') + lv('sup_fleet_warp');
  const fleetOutputMultiplier =
    1 +
    lv('auto_fleet_docks') * 0.25 +
    lv('auto_hivemind') * 0.4 +
    lv('sup_fleet_warp') * 0.45 +
    (hasResearch('res_quantum_fleets') ? 1.5 : 0);
  const singularityYieldMultiplier = 1 + alloyPrestige * 0.5;
  void perk;

  return {
    beamDamage,
    beamTickRate,
    miningRadius,
    critMultiplier,
    critRadiusBonus,
    hardnessPenetration,
    chainFractureChance,
    deepBoreDepth,
    scoutCount,
    bargeCount,
    trenchCount,
    seekerCount,
    droneDamage,
    droneFireRate,
    droneAoE,
    valueMultiplier,
    doubleYieldChance,
    rareVeinBoost,
    relicBoost,
    relicValueMultiplier,
    maxComboBonus,
    coreBountyMultiplier,
    coreDamageMultiplier,
    xrayUnlocked,
    xrayDuration,
    seismicUnlocked,
    seismicRadius,
    seismicPowerMult,
    gravitySiphonPerPercent,
    cosmicCurrencyMultiplier,
    prismaticRicochets,
    vortexUnlocked,
    vortexInterval,
    vortexRadius,
    temporalEchoChance,
    offlineEfficiency,
    giantDamageMultiplier,
    overdriveGainMultiplier,
    rawOreYieldMultiplier,
    maxFleetShips,
    fleetOutputMultiplier,
    singularityYieldMultiplier,
    droneWeakpointHunter,
    volatileChanceBonus,
    volatileRadiusMult,
    weakpointCoreLance,
    overdriveRefundPct,
    cleanupSweepThreshold,
  };
}
