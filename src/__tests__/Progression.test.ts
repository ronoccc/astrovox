import { describe, expect, it } from 'vitest';
import { createCustomBody, createEndlessBody } from '../game/CustomBodyForge';
import { getUnlockedFeatures } from '../game/FeatureUnlocks';
import { GameStore } from '../game/GameStore';
import { computeEffectiveStats } from '../game/StatsCalculator';
import { MaterialId } from '../engine/VoxelConstants';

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

    expect(upgraded.beamDamage).toBeGreaterThan(base.beamDamage * 3);
    expect(upgraded.miningRadius).toBeCloseTo(1.0 + 3 * 0.9, 5);
    expect(upgraded.scoutCount).toBe(5);
    expect(upgraded.valueMultiplier).toBeGreaterThan(base.valueMultiplier * 2.5);
    expect(upgraded.prismaticRicochets).toBe(2);
    expect(upgraded.vortexUnlocked).toBe(true);
    expect(upgraded.temporalEchoChance).toBeCloseTo(0.24, 5);
    expect(upgraded.beamTickRate).toBeGreaterThan(base.beamTickRate * 1.25);
  });

  it('enforces parent dependencies when buying constellation skills and unlocks next body on core crack', () => {
    const store = new GameStore();

    expect(store.isSkillUnlocked('exc_power')).toBe(false);
    expect(store.buySkill('exc_power')).toBe(false);

    store.recordBrokenVoxels(Array(8).fill(MaterialId.IronOre), true);
    expect(store.getState().credits).toBeGreaterThanOrEqual(45);
    expect(store.buySkill('genesis')).toBe(true);
    expect(store.isSkillUnlocked('exc_power')).toBe(true);
    expect(store.isSkillUnlocked('qnt_overclock')).toBe(true);

    store.handleCoreShattered();
    expect(store.getState().unlockedBodyIds).toContain('ceres-minor');
    expect(store.getState().coreShards).toBeGreaterThan(0);
  });

  it('triggers Supernova prestige cleanly after cracking Terravox', () => {
    const store = new GameStore();
    expect(store.canPrestige()).toBe(false);

    // Progress through Pebble-7 -> Ceres Minor -> Halley-X -> Selene -> Terravox
    store.handleCoreShattered();
    store.selectBody('ceres-minor');
    store.handleCoreShattered();
    store.selectBody('halley-x');
    store.handleCoreShattered();
    store.selectBody('selene');
    store.handleCoreShattered();
    store.selectBody('terravox');
    store.handleCoreShattered();

    expect(store.canPrestige()).toBe(true);
    const pending = store.getPendingAstralEssence();
    expect(pending).toBeGreaterThan(0);

    expect(store.triggerSupernova()).toBe(true);
    expect(store.getState().supernovaCount).toBe(1);
    expect(store.getState().astralEssence).toBe(pending);
    expect(store.getState().currentBodyId).toBe('pebble-7');
    expect(store.getState().credits).toBe(0);
  });

  it('drops & equips Relic Modules, charges Overdrive, and launches Custom & Endless bodies', () => {
    const store = new GameStore();

    // Cracking Tier 2+ core grants a Relic drop
    store.handleCoreShattered();
    store.selectBody('ceres-minor');
    store.handleCoreShattered();
    expect(store.getState().ownedRelicIds.length).toBeGreaterThan(0);
    const relicId = store.getState().ownedRelicIds[0];
    expect(store.equipRelic(relicId)).toBe(true);
    expect(store.getState().equippedRelicIds).toContain(relicId);

    // Mining charges Overdrive and allows consuming it
    store.recordBrokenVoxels(Array(80).fill(MaterialId.IronOre), true);
    expect(store.telemetry.overdriveCharge).toBeGreaterThanOrEqual(50);
    expect(store.consumeOverdrive(50)).toBe(true);

    // Custom Forge & Endless Sector
    const custom = createCustomBody({
      name: 'Test Forge',
      diameter: 25,
      anomaly: 'ring',
      theme: 'crystal',
      seed: 12345,
    });
    store.launchCustomBody(custom);
    expect(store.getCurrentBody().name).toBe('Test Forge');
    expect(store.getCurrentBody().diameter).toBe(25);

    const endless = createEndlessBody(3);
    expect(endless.tier).toBe(13);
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

  it('supports Refinery Smelting, Multi-Planet Fleets, Procedural Variants & Layer 2/3 Prestige', () => {
    const store = new GameStore();

    // Mine Iron Ore to stock Raw Ore and smelt Reinforced Ferrium (80 Iron)
    store.recordBrokenVoxels(Array(85).fill(MaterialId.IronOre), true);
    expect(store.getState().rawOres.iron).toBeGreaterThanOrEqual(80);
    const dmgBefore = store.getStats().beamDamage;
    expect(store.smeltAlloy('alloy_ferrium')).toBe(true);
    expect(store.getStats().beamDamage).toBeGreaterThan(dmgBefore);

    // Multi-Planet Idle Fleet assignment & background harvest tick
    expect(store.assignFleetShip('pebble-7', 1)).toBe(true);
    const credBefore = store.getState().credits;
    store.tickBackgroundSystems(5);
    expect(store.getState().credits).toBeGreaterThan(credBefore);

    // Procedural variant generation within Pebble-7 archetype
    store.selectBody('pebble-7', true, true);
    const variantBody = store.getCurrentBody();
    expect(variantBody.name).not.toBe('Pebble-7');
    expect(variantBody.diameter).toBeGreaterThanOrEqual(7);

    // Layer 2 Singularity (3 Supernovas) & Layer 3 Ascension (3 Singularities)
    store.handleCoreShattered();
    store.selectBody('ceres-minor');
    store.handleCoreShattered();
    store.selectBody('halley-x');
    store.handleCoreShattered();
    store.selectBody('selene');
    store.handleCoreShattered();
    store.selectBody('terravox');
    store.handleCoreShattered();
    expect(store.triggerSupernova()).toBe(true);
    expect(store.triggerSupernova()).toBe(true);
    expect(store.triggerSupernova()).toBe(true);
    expect(store.canSingularity()).toBe(true);
    expect(store.triggerGalacticSingularity()).toBe(true);
    expect(store.getState().singularityCores).toBeGreaterThan(0);
    expect(store.buyCosmicPerk('sing_power')).toBe(true);

    // 3 Singularities unlock Layer 3 Cosmic Ascension
    expect(store.triggerGalacticSingularity()).toBe(true);
    expect(store.triggerGalacticSingularity()).toBe(true);
    expect(store.canAscend()).toBe(true);
    expect(store.triggerCosmicAscension()).toBe(true);
    expect(store.getState().ascensionShards).toBeGreaterThan(0);
  });

  it('progressively unlocks UI features from a clean minimal start', () => {
    const store = new GameStore();
    const start = getUnlockedFeatures(store.getState());
    expect(start.skillTree).toBe(false);
    expect(start.starmap).toBe(false);
    expect(start.overdrive).toBe(false);
    expect(start.refinery).toBe(false);
    expect(start.fleet).toBe(false);
    expect(start.research).toBe(false);
    expect(start.forge).toBe(false);

    // Mining 65+ credits unlocks Skill Tree first
    store.recordBrokenVoxels(Array(12).fill(MaterialId.IronOre), true);
    expect(getUnlockedFeatures(store.getState()).skillTree).toBe(true);
    expect(getUnlockedFeatures(store.getState()).starmap).toBe(false);

    // Cracking Pebble-7 unlocks Starmap (Overdrive & Relics wait for Tier 2!)
    store.handleCoreShattered();
    const afterCore1 = getUnlockedFeatures(store.getState());
    expect(afterCore1.starmap).toBe(true);
    expect(afterCore1.overdrive).toBe(false);

    // Cracking Ceres Minor unlocks Overdrive & Relics
    store.selectBody('ceres-minor');
    store.handleCoreShattered();
    const afterCore2 = getUnlockedFeatures(store.getState());
    expect(afterCore2.overdrive).toBe(true);
    expect(afterCore2.relics).toBe(true);
  });
});
