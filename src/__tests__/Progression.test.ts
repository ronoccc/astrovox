import { describe, expect, it } from 'vitest';
import { createCustomBody, createEndlessBody } from '../game/CustomBodyForge';
import { getNextObjective, getUnlockedFeatures } from '../game/FeatureUnlocks';
import { GameStore } from '../game/GameStore';
import { computeEffectiveStats } from '../game/StatsCalculator';
import { MaterialId } from '../engine/VoxelConstants';
import { VoxelWorld } from '../engine/VoxelWorld';
import { CELESTIAL_BODIES } from '../game/CelestialBodies';

describe('Progression, Constellation Skill Tree & Prestige', () => {
  it('computes compounded stats from all branches including Quantum & mastery', () => {
    const base = computeEffectiveStats({}, [], 0);
    const upgraded = computeEffectiveStats(
      {
        genesis: 2,
        exc_power: 4,
        exc_radius: 3,
        auto_scouts: 5,
        ref_value: 4,
        qnt_overclock: 3,
        qnt_prisma: 2,
        qnt_vortex: 2,
        qnt_echo: 3,
      },
      ['pebble-7'],
      1,
    );

    expect(upgraded.beamDamage).toBeGreaterThan(base.beamDamage * 2.2);
    expect(upgraded.miningRadius).toBeCloseTo(1.0 + 3 * 0.32, 5);
    expect(upgraded.scoutCount).toBe(5);
    expect(upgraded.valueMultiplier).toBeGreaterThan(base.valueMultiplier * 2.0);
    expect(upgraded.prismaticRicochets).toBe(2);
    expect(upgraded.vortexUnlocked).toBe(true);
    expect(upgraded.temporalEchoChance).toBeCloseTo(0.165, 5);
    expect(upgraded.beamTickRate).toBeGreaterThan(base.beamTickRate * 1.15);
  });

  it('enforces parent dependencies when buying constellation skills and unlocks next body on core crack', () => {
    const store = new GameStore();

    expect(store.isSkillUnlocked('exc_power')).toBe(false);
    expect(store.buySkill('exc_power')).toBe(false);

    store.recordBrokenVoxels(Array(25).fill(MaterialId.IronOre), true);
    expect(store.getState().credits).toBeGreaterThanOrEqual(150);
    expect(store.buySkill('genesis')).toBe(true);
    expect(store.isSkillUnlocked('exc_power')).toBe(true);
    expect(store.isSkillUnlocked('qnt_overclock')).toBe(true);

    store.handleCoreShattered();
    expect(store.getState().unlockedBodyIds).toContain('vesta-iv');
    expect(store.getState().coreShards).toBeGreaterThan(0);
  });

  it('triggers Supernova prestige cleanly after cracking Selene (Tier 5)', () => {
    const store = new GameStore();
    expect(store.canPrestige()).toBe(false);

    // Progress through Galaxy I & Selene (Tier 5)
    for (const id of ['pebble-7', 'vesta-iv', 'ceres-minor', 'halley-x', 'selene']) {
      store.selectBody(id);
      store.handleCoreShattered();
    }

    expect(store.canPrestige()).toBe(true);
    const pending = store.getPendingAstralEssence();
    expect(pending).toBeGreaterThan(0);

    expect(store.triggerSupernova()).toBe(true);
    expect(store.getState().supernovaCount).toBe(1);
    expect(store.getState().astralEssence).toBe(pending);
    expect(store.getState().currentBodyId).toBe('pebble-7');
    expect(store.getState().credits).toBe(0);
    expect(store.hasAutoOverdriveUnlocked()).toBe(true);
    expect(store.hasAutoAdvanceUnlocked()).toBe(true);
  });

  it('drops & equips Relic Modules, charges Overdrive, and launches Custom & Endless bodies', () => {
    const store = new GameStore();

    // Cracking Tier 2+ core grants a Relic drop
    store.handleCoreShattered();
    store.selectBody('vesta-iv');
    store.handleCoreShattered();
    expect(store.getState().ownedRelicIds.length).toBeGreaterThan(0);
    const relicId = store.getState().ownedRelicIds[0];
    expect(store.equipRelic(relicId)).toBe(true);
    expect(store.getState().equippedRelicIds).toContain(relicId);

    // Mining charges Overdrive sublinearly per strike and allows consuming it; super-weapon hits do not self-refund
    for (let i = 0; i < 65; i++) {
      store.recordBrokenVoxels(Array(4).fill(MaterialId.IronOre), true, true);
    }
    expect(store.telemetry.overdriveCharge).toBeGreaterThanOrEqual(50);
    expect(store.consumeOverdrive(50)).toBe(true);
    const afterConsume = store.telemetry.overdriveCharge;
    store.recordBrokenVoxels(Array(50).fill(MaterialId.IronOre), true, false);
    expect(store.telemetry.overdriveCharge).toBeCloseTo(afterConsume, 5);

    // Custom Forge is sandbox-only (0 progression rewards) & Endless Sector scales beyond Tier 16
    const custom = createCustomBody({
      name: 'Test Forge',
      diameter: 25,
      anomaly: 'ring',
      theme: 'crystal',
      seed: 12345,
    });
    expect(custom.isSandbox).toBe(true);
    store.launchCustomBody(custom);
    expect(store.getCurrentBody().name).toBe('Test Forge');
    expect(store.getCurrentBody().diameter).toBe(25);
    const credBeforeSandbox = store.getState().credits;
    expect(store.recordBrokenVoxels(Array(10).fill(MaterialId.DiamondOre), true)).toBe(0);
    expect(store.getState().credits).toBe(credBeforeSandbox);

    const endless = createEndlessBody(3);
    expect(endless.tier).toBe(19);
    store.launchEndlessSector(3);
    expect(store.getCurrentBody().id).toBe('endless-3');

    // Milestones & Solar Flare bonus
    store.recordBrokenVoxels(Array(110).fill(MaterialId.Regolith), true);
    expect(store.getState().unlockedMilestoneIds).toContain('ms_first_100');
    const beforeFlare = store.getStats().valueMultiplier;
    store.setActiveEvent({
      kind: 'solar_flare',
      label: 'SOLAR FLARE',
      detail: '2x',
      remaining: 20,
    });
    expect(store.getStats().valueMultiplier).toBeCloseTo(beforeFlare * 2, 4);
  });

  it('supports Idle Fleets without Tier-1 Dark Matter exploit and Procedural Variants', () => {
    const store = new GameStore();

    // Multi-Planet Idle Fleet assignment & background harvest tick (excludes CoreMatter -> darkMatter!)
    expect(store.assignFleetShip('pebble-7', 1)).toBe(true);
    const credBefore = store.getState().credits;
    store.tickBackgroundSystems(5);
    expect(store.getState().credits).toBeGreaterThan(credBefore);
    expect(store.getState().rawOres.darkMatter).toBe(0);

    // Procedural variant generation within Pebble-7 archetype
    store.selectBody('pebble-7', true, true);
    const variantBody = store.getCurrentBody();
    expect(variantBody.name).not.toBe('Pebble-7');
    expect(variantBody.diameter).toBeGreaterThanOrEqual(7);
  });

  it('progressively unlocks streamlined UI features from a clean minimal start', () => {
    const store = new GameStore();
    const start = getUnlockedFeatures(store.getState());
    expect(start.skillTree).toBe(false);
    expect(start.starmap).toBe(false);
    expect(start.overdrive).toBe(false);
    expect(start.codex).toBe(false);
    expect(start.forge).toBe(false);

    // Mining 80+ credits unlocks Skill Tree immediately ready to afford Genesis Lv 1
    store.recordBrokenVoxels(Array(14).fill(MaterialId.IronOre), true);
    expect(getUnlockedFeatures(store.getState()).skillTree).toBe(true);
    expect(store.canAffordSkill('genesis')).toBe(true);
    expect(getUnlockedFeatures(store.getState()).starmap).toBe(false);

    // Cracking Pebble-7 unlocks Starmap (Overdrive & Relics wait for Tier 2!)
    store.handleCoreShattered();
    const afterCore1 = getUnlockedFeatures(store.getState());
    expect(afterCore1.starmap).toBe(true);
    expect(afterCore1.overdrive).toBe(false);

    // Cracking Vesta-IV (Tier 2) unlocks Overdrive & Relics
    store.selectBody('vesta-iv');
    store.handleCoreShattered();
    const afterCore2 = getUnlockedFeatures(store.getState());
    expect(afterCore2.overdrive).toBe(true);
    expect(afterCore2.relics).toBe(true);
  });

  it('tracks run telemetry by source, pacing timestamps, and exports balance JSON', () => {
    const store = new GameStore();
    store.recordActivePlaytime(35);
    store.recordBrokenVoxels(Array(15).fill(MaterialId.IronOre), true, true, 'manualBeam', 'manualBeam');
    store.recordBrokenVoxels(Array(5).fill(MaterialId.CopperOre), true, true, 'clickCrit', 'clickCrit');
    store.recordOverdriveUse('solar_lance');
    store.recordWeakpointHit(3);
    store.buySkill('genesis');
    store.handleCoreShattered();

    const rt = store.getState().runTelemetry;
    expect(rt.activePlaytimeSec).toBe(35);
    expect(rt.creditsBySource.manualBeam).toBeGreaterThan(0);
    expect(rt.creditsBySource.clickCrit).toBeGreaterThan(0);
    expect(rt.overdriveUses.solar_lance).toBe(1);
    expect(rt.maxWeakpointChain).toBe(3);
    expect(rt.firstSkillUnlockSec).toBe(35);
    expect(rt.firstUpgradeSec).toBe(35);
    expect(rt.tierCrackedAtSec['pebble-7']).toBe(35);
    expect(rt.firstSkillsBought[0]).toEqual({ skillId: 'genesis', level: 1, atSec: 35 });

    const parsed = JSON.parse(store.exportBalanceTelemetryJson());
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.runTelemetry.tierCrackedAtSec['pebble-7']).toBe(35);
    expect(parsed.effectiveStats.beamDamage).toBeGreaterThan(2);
  });

  it('unlocks Refinery smelting, fuses duplicate Relics with mechanical perks, and sweeps final voxels', () => {
    const store = new GameStore();

    // 1. Refinery unlocks & Alloy smelting boosts stats
    store.recordBrokenVoxels(Array(90).fill(MaterialId.IronOre), true);
    expect(getUnlockedFeatures(store.getState()).refinery).toBe(true);
    expect(store.getAffordableAlloyCount()).toBeGreaterThanOrEqual(1);
    const dmgBeforeSmelt = store.getStats().beamDamage;
    expect(store.smeltAlloy('alloy_ferrium')).toBe(true);
    expect(store.getStats().beamDamage).toBeGreaterThan(dmgBeforeSmelt);

    // 2. Relic mechanical perks & duplicate fusion level scaling
    const baseStats = computeEffectiveStats({}, [], 0, ['rel_drone_relay', 'rel_vein_compass', 'rel_overdrive_cell'], false, [], false, {
      relicLevels: { rel_drone_relay: 1, rel_vein_compass: 1, rel_overdrive_cell: 1 },
    });
    const fusedStats = computeEffectiveStats({}, [], 0, ['rel_drone_relay', 'rel_vein_compass', 'rel_overdrive_cell'], false, [], false, {
      relicLevels: { rel_drone_relay: 3, rel_vein_compass: 3, rel_overdrive_cell: 3 },
    });
    expect(baseStats.droneWeakpointHunter).toBe(true);
    expect(baseStats.cleanupSweepThreshold).toBeCloseTo(0.08, 5);
    expect(baseStats.overdriveRefundPct).toBeCloseTo(0.15, 5);
    expect(fusedStats.droneDamage).toBeGreaterThan(baseStats.droneDamage);

    // 3. Rolling Credits/sec telemetry & Next-Objective tracker
    store.tickBackgroundSystems(1);
    expect(store.telemetry.creditsPerSec).toBeGreaterThan(0);
    const obj = getNextObjective(store.getState(), store.telemetry, store.getCurrentBody());
    expect(obj.label).toContain('Pebble-7 Core');

    // 4. VoxelWorld cleanup sweep clears all remaining voxels cleanly
    const world = new VoxelWorld();
    world.loadBody(CELESTIAL_BODIES[0]);
    const initial = world.remainingVoxels;
    expect(initial).toBeGreaterThan(0);
    const swept = world.sweepAllRemainingVoxels();
    expect(swept.length).toBe(initial);
    expect(world.remainingVoxels).toBe(0);
    expect(world.coreShattered).toBe(true);
  });
});
