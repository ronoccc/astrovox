import { CELESTIAL_BODIES } from './CelestialBodies';
import { MILESTONE_MAP } from './Milestones';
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
}

export function computeEffectiveStats(
  skills: Record<string, number>,
  masteredBodyIds: string[],
  supernovaCount: number,
  equippedRelicIds: string[] = [],
  swarmFrenzyActive = false,
  unlockedMilestoneIds: string[] = [],
  solarFlareActive = false,
): EffectiveStats {
  const lv = (id: string) => skills[id] ?? 0;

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

  const astralGlobalMult = 1 + supSpark * 1.15 + supernovaCount * 0.35;
  const overclockMult = 1 + qntOverclock * 0.1;

  // Mastery bonus from 100% strip-mined bodies
  const masteryMultAmp = 1 + lv('core_mastery') * 0.5;
  let masteryBonusSum = 0;
  for (const id of masteredBodyIds) {
    const def = CELESTIAL_BODIES.find((b) => b.id === id);
    if (def) masteryBonusSum += def.masteryBonus * masteryMultAmp;
  }

  // Excavation
  const beamDamage =
    2.8 *
    (1 + genesis * 0.25) *
    (1 + lv('exc_power') * 0.38) *
    (1 + lv('exc_planetcracker') * 0.75) *
    (1 + relBeamMult) *
    (1 + msDmgBonus) *
    astralGlobalMult;

  const beamTickRate = (5.8 + lv('exc_rate') * 1.25) * overclockMult;
  const miningRadius =
    1.0 +
    lv('exc_radius') * 0.9 +
    lv('exc_planetcracker') * 1.9 +
    supAperture * 1.0 +
    relRadiusAdd;

  const critMultiplier = 2.8 + lv('exc_crit') * 0.85 + relCritAdd;
  const critRadiusBonus = 0.65 + lv('exc_crit') * 0.28;
  const hardnessPenetration = Math.min(0.78, lv('exc_penetration') * 0.055);
  const chainFractureChance = Math.min(0.92, lv('exc_chain') * 0.11);
  const deepBoreDepth = Math.floor(lv('exc_bore') * 1.5);

  // Automation
  const scoutCount = lv('auto_scouts') + supFleet * 2;
  const bargeCount = lv('auto_barges');
  const trenchCount = lv('auto_trench');
  const seekerCount = lv('auto_seekers');

  const frenzyDmg = swarmFrenzyActive ? 2.0 : 1.0;
  const frenzySpd = swarmFrenzyActive ? 3.0 : 1.0;
  const droneDamage =
    2.5 *
    (1 + lv('auto_power') * 0.34) *
    (1 + supFleet * 0.55) *
    (1 + relDroneDmg) *
    (1 + msDmgBonus) *
    frenzyDmg *
    astralGlobalMult;
  const droneFireRate =
    1.3 * (1 + lv('auto_speed') * 0.18) * (1 + relDroneSpd) * frenzySpd * overclockMult;
  const droneAoE = 1.0 + lv('auto_aoe') * 0.48 + supAperture * 0.35;

  // Refinery & Economy
  const flareMult = solarFlareActive ? 2.0 : 1.0;
  const valueMultiplier =
    (1 + genesis * 0.15) *
    (1 + lv('ref_value') * 0.28) *
    (1 + masteryBonusSum) *
    (1 + relValMult) *
    (1 + msValBonus) *
    flareMult *
    astralGlobalMult;

  const doubleYieldChance = Math.min(1.0, lv('ref_lucky') * 0.07);
  const rareVeinBoost = lv('ref_veins');
  const relicBoost = lv('ref_relics');
  const relicValueMultiplier = 1 + lv('ref_relics') * 0.55;
  const maxComboBonus = lv('ref_combo') * 0.15;
  const cosmicCurrencyMultiplier = 1 + supNova * 0.75;
  const coreBountyMultiplier =
    (1 + lv('ref_bounty') * 0.35 + qntWarp * 0.15) * cosmicCurrencyMultiplier;

  // Core & Strata
  const coreDamageMultiplier = 1 + lv('core_dmg') * 0.45 + relCoreDmg;
  const xrayLevel = lv('core_xray');
  const xrayDuration = 4 + xrayLevel * 3;
  const xrayUnlocked = xrayLevel > 0;
  const seismicLevel = lv('core_seismic');
  const seismicUnlocked = seismicLevel > 0;
  const seismicRadius = 2.5 + seismicLevel * 0.65;
  const seismicPowerMult = 1.6 + seismicLevel * 0.38;
  const gravitySiphonPerPercent = lv('core_singularity') * 0.015;

  // Quantum & Gravity
  const prismaticRicochets = lv('qnt_prisma') + relPrisma;
  const vortexLv = lv('qnt_vortex');
  const vortexUnlocked = vortexLv > 0;
  const vortexInterval = Math.max(2.2, 8.5 - vortexLv * 0.75);
  const vortexRadius = 2.2 + vortexLv * 0.7;
  const temporalEchoChance = Math.min(0.88, lv('qnt_echo') * 0.08 + relEcho);
  const offlineEfficiency = 0.5 + qntWarp * 0.25;
  const giantDamageMultiplier = 1 + lv('qnt_collapse') * 0.65;
  const overdriveGainMultiplier = (1 + relOverdrive) * (solarFlareActive ? 2.0 : 1.0);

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
  };
}
