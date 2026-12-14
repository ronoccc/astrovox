import { CELESTIAL_BODIES } from './CelestialBodies';
import { MILESTONE_MAP } from './Milestones';
import { ALLOY_RECIPES } from './ProgressionSystems';
import { RELIC_MAP } from './RelicSystem';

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
}

export interface ExtendedStatInputs {
  alloys?: Record<string, number>;
  completedResearch?: string[];
  cosmicPerks?: Record<string, number>;
  singularityCount?: number;
  ascensionCount?: number;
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

  // Layer 2 (Singularity) & Layer 3 (Ascension) Cosmic Multipliers
  const singCount = ext.singularityCount ?? 0;
  const ascCount = ext.ascensionCount ?? 0;
  const singGlobalMult = (1 + perk('sing_power') * 2.5) * (1 + singCount * 0.75);
  const ascGlobalMult = Math.pow(4, perk('asc_godmode')) * Math.pow(2.5, ascCount);
  const deepCosmicMult = singGlobalMult * ascGlobalMult;

  let msDmgBonus = 0;
  let msValBonus = 0;
  for (const mid of unlockedMilestoneIds) {
    const m = MILESTONE_MAP[mid];
    if (m) {
      msDmgBonus += m.damageBonus;
      msValBonus += m.valueBonus;
    }
  }

  // Aggregate equipped Relic Module bonuses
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
  for (const rid of equippedRelicIds) {
    const r = RELIC_MAP[rid];
    if (!r) continue;
    relBeamMult += r.bonus.beamDamageMult ?? 0;
    relRadiusAdd += r.bonus.miningRadiusAdd ?? 0;
    relCritAdd += r.bonus.critMultAdd ?? 0;
    relDroneDmg += r.bonus.droneDamageMult ?? 0;
    relDroneSpd += r.bonus.droneSpeedMult ?? 0;
    relValMult += r.bonus.valueMult ?? 0;
    relCoreDmg += r.bonus.coreDamageMult ?? 0;
    relOverdrive += r.bonus.overdriveGainMult ?? 0;
    relPrisma += r.bonus.prismaticAdd ?? 0;
    relEcho += r.bonus.echoChanceAdd ?? 0;
  }

  const genesis = lv('genesis');
  const supSpark = lv('sup_spark');
  const supAperture = lv('sup_aperture');
  const supFleet = lv('sup_fleet');
  const supNova = lv('sup_nova');
  const qntOverclock = lv('qnt_overclock');
  const qntWarp = lv('qnt_warp');

  const astralGlobalMult =
    (1 + supSpark * 0.65 + supernovaCount * 0.25) * (1 + lv('qnt_void_siphon') * 0.4);
  const overclockMult = 1 + qntOverclock * 0.06;

  // Mastery bonus from 100% strip-mined bodies
  const masteryMultAmp = 1 + lv('core_mastery') * 0.35;
  let masteryBonusSum = 0;
  for (const id of masteredBodyIds) {
    const def = CELESTIAL_BODIES.find((b) => b.id === id);
    if (def) masteryBonusSum += def.masteryBonus * masteryMultAmp;
  }

  // Excavation (smooth, earned early scaling — radius scales gently since volume is r^3!)
  const beamDamage =
    1.6 *
    (1 + genesis * 0.12) *
    (1 + lv('exc_power') * 0.18) *
    (1 + lv('exc_overcharge') * 0.16) *
    (1 + lv('exc_planetcracker') * 0.35) *
    (1 + lv('exc_stellar_beam') * 0.55) *
    (1 + relBeamMult) *
    (1 + alloyBeam) *
    (1 + msDmgBonus) *
    astralGlobalMult *
    deepCosmicMult;

  const beamTickRate = (4.2 + lv('exc_rate') * 0.65) * overclockMult;
  const miningRadius =
    1.0 +
    lv('exc_radius') * 0.32 +
    lv('exc_planetcracker') * 0.85 +
    lv('exc_stellar_beam') * 0.5 +
    supAperture * 0.45 +
    relRadiusAdd +
    alloyRad +
    perk('sing_retain') * 1.2 +
    perk('asc_prism') * 2.0;

  const critMultiplier = 2.2 + lv('exc_crit') * 0.45 + relCritAdd;
  const critRadiusBonus = 0.35 + lv('exc_crit') * 0.12;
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
  const droneAoE = 1.0 + lv('auto_aoe') * 0.25 + supAperture * 0.2;

  // Refinery & Economy
  const flareMult = solarFlareActive ? 2.0 : 1.0;
  const valueMultiplier =
    (1 + genesis * 0.1) *
    (1 + lv('ref_value') * 0.14) *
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
  const cosmicCurrencyMultiplier =
    (1 + supNova * 0.55 + alloyPrestige + perk('sing_astral') * 1.5) *
    Math.pow(2, perk('asc_godmode'));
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
  const prismaticRicochets = lv('qnt_prisma') + relPrisma + perk('asc_prism') * 2;
  const vortexLv = lv('qnt_vortex');
  const vortexUnlocked = vortexLv > 0;
  const vortexInterval = Math.max(2.5, 9.0 - vortexLv * 0.7);
  const vortexRadius = 1.8 + vortexLv * 0.45;
  const temporalEchoChance = Math.min(0.92, lv('qnt_echo') * 0.055 + relEcho + perk('asc_prism') * 0.15);
  const offlineEfficiency = 0.5 + qntWarp * 0.2;
  const giantDamageMultiplier = 1 + lv('qnt_collapse') * 0.45;
  const overdriveGainMultiplier =
    (1 + relOverdrive + lv('exc_overcharge') * 0.15 + lv('qnt_void_siphon') * 0.35) *
    (solarFlareActive ? 2.0 : 1.0);

  // Deep Progression Derived Stats
  const rawOreYieldMultiplier =
    (1 +
      lv('ref_raw_yield') * 0.2 +
      lv('ref_alchemist') * 0.35 +
      lv('sup_fleet_warp') * 0.4 +
      (hasResearch('res_auto_smelt') ? 0.2 : 0)) *
    Math.pow(3, perk('asc_refinery'));
  const maxFleetShips =
    2 +
    alloyFleetCap +
    lv('auto_fleet_docks') +
    lv('sup_fleet_warp') +
    (hasResearch('res_fleet_command') ? 2 : 0) +
    perk('sing_fleet') * 3;
  const fleetOutputMultiplier =
    (1 +
      lv('auto_fleet_docks') * 0.25 +
      lv('auto_hivemind') * 0.4 +
      (hasResearch('res_fleet_command') ? 0.5 : 0)) *
    (hasResearch('res_quantum_fleets') ? 2.5 : 1) *
    (1 + perk('sing_fleet') * 1.0) *
    Math.pow(3, perk('asc_refinery'));
  const singularityYieldMultiplier = Math.pow(2, perk('asc_godmode')) * (1 + alloyPrestige * 0.5);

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
  };
}
