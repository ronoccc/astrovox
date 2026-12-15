import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { VoxelWorld } from '../engine/VoxelWorld';
import { MaterialId } from '../engine/VoxelConstants';
import {
  createVoxelRingGeometry,
  EIGHTH_VOXEL,
  QUARTER_VOXEL,
  VoxelGrid,
} from '../engine/VoxelModelBuilder';
import { computeMothershipUpgrades, MothershipSystem } from '../engine/MothershipSystem';
import { computeDroneUpgrades, DroneSystem } from '../engine/DroneSystem';
import { CELESTIAL_BODIES, getBodyById } from '../game/CelestialBodies';

describe('VoxelWorld & 1x1x1 Base Unit Scale Engine', () => {
  it('generates Tier 1 meteoroid with solid surface, core voxels, and valid greedy meshes', () => {
    const world = new VoxelWorld();
    const pebble = CELESTIAL_BODIES[0];
    world.loadBody(pebble);

    expect(world.totalInitialVoxels).toBeGreaterThan(200);
    expect(world.totalInitialCoreVoxels).toBeGreaterThan(4);
    expect(world.getVoxel(0, 0, 0)).toBe(MaterialId.CoreMatter);
    expect(world.group.children.length).toBeGreaterThan(0);

    world.clear();
  });

  it('raycasts accurately onto surface voxels and skips excavated cavities', () => {
    const world = new VoxelWorld();
    world.loadBody(CELESTIAL_BODIES[0]);

    const origin = new THREE.Vector3(0, 0, 30);
    const dir = new THREE.Vector3(0, 0, -1);

    const firstHit = world.raycast(origin, dir, 100);
    expect(firstHit).not.toBeNull();
    expect(firstHit!.material).not.toBe(MaterialId.Air);

    const res = world.excavate(firstHit!.x, firstHit!.y, firstHit!.z, 1.0, 9999);
    expect(res.broken.length).toBe(1);
    expect(world.getVoxel(firstHit!.x, firstHit!.y, firstHit!.z)).toBe(MaterialId.Air);

    const secondHit = world.raycast(origin, dir, 100);
    expect(secondHit).not.toBeNull();
    expect(secondHit!.distance).toBeGreaterThan(firstHit!.distance);

    world.clear();
  });

  it('generates Halley-X crystal comet with a 1x1x1 voxel tail and Vela-09 with polar plasma jets', () => {
    const world = new VoxelWorld();
    world.loadBody(getBodyById('halley-x'));
    let foundTail = false;
    for (let x = 14; x <= 34; x++) {
      if (world.getVoxel(x, 0, 0) !== MaterialId.Air) {
        foundTail = true;
        break;
      }
    }
    expect(foundTail).toBe(true);

    world.loadBody(getBodyById('vela-09'));
    let foundJet = false;
    for (let y = 38; y <= 60; y++) {
      if (world.getVoxel(0, y, 0) !== MaterialId.Air) {
        foundJet = true;
        break;
      }
    }
    expect(foundJet).toBe(true);
    world.clear();
  });

  it('scales up smoothly to Cryon-IX Ringed Ice Giant (91-vox diameter + voxel ring) using 1x1x1 units', () => {
    const world = new VoxelWorld();
    const cryon = getBodyById('cryon-ix');
    const t0 = performance.now();
    world.loadBody(cryon);
    const elapsed = performance.now() - t0;

    expect(world.totalInitialVoxels).toBeGreaterThan(300_000);
    expect(world.getChunkCount()).toBeGreaterThan(32);
    expect(elapsed).toBeLessThan(4500);

    let foundRing = false;
    for (let x = 54; x <= 66; x++) {
      for (let y = -2; y <= 2; y++) {
        if (world.getVoxel(x, y, 0) !== MaterialId.Air) {
          foundRing = true;
          break;
        }
      }
      if (foundRing) break;
    }
    expect(foundRing).toBe(true);
    world.clear();
  });

  it('builds face-culled sub-voxel ship models and stepped voxel rings on exact voxel fractions', () => {
    const grid = new VoxelGrid();
    // 2 adjacent solid cells should share 1 internal face -> 10 exposed faces * 4 verts = 40 verts
    grid.set(0, 0, 0, 0x4b5b76);
    grid.set(1, 0, 0, 0x4b5b76);
    // 1 adjacent emissive thruster cell
    grid.set(-1, 0, 0, 0x38bdf8, true, 1.5);

    const built = grid.build(QUARTER_VOXEL);
    expect(built.solid).not.toBeNull();
    expect(built.emissive).not.toBeNull();
    // Solid cell (0,0,0) has 2 occluded faces (+X solid, -X emissive), (1,0,0) has 1 (-X solid) -> 9 faces * 4 = 36 verts
    expect(built.solid!.attributes.position.count).toBe(36);
    built.solid!.computeBoundingBox();
    const size = new THREE.Vector3();
    built.solid!.boundingBox!.getSize(size);
    expect(size.x).toBeCloseTo(2 * QUARTER_VOXEL, 5);
    expect(size.y).toBeCloseTo(QUARTER_VOXEL, 5);
    expect(size.z).toBeCloseTo(QUARTER_VOXEL, 5);

    const ring = createVoxelRingGeometry(2.0, 3.0, EIGHTH_VOXEL, 0xfb923c, 1.4);
    expect(ring.attributes.position.count).toBeGreaterThan(0);

    built.solid!.dispose();
    built.emissive!.dispose();
    ring.dispose();
  });

  it('upgrades Mothership voxel hull, emitter muzzle, and modules as miner skills progress', () => {
    const ship = new MothershipSystem();
    const countShipVerts = () => {
      let total = 0;
      ship.group.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          total += obj.geometry.attributes.position.count;
        }
      });
      return total;
    };

    const baseVerts = countShipVerts();
    const baseEmitter = ship.getEmitterWorldPos();

    const midVisuals = computeMothershipUpgrades(
      {
        genesis: 2,
        exc_power: 4,
        exc_radius: 3,
        ref_value: 4,
        core_xray: 1,
        qnt_overclock: 3,
      },
      { equippedRelicCount: 2 },
    );
    expect(midVisuals.excavationTier).toBeGreaterThanOrEqual(1);
    expect(midVisuals.refineryTier).toBeGreaterThanOrEqual(1);
    expect(midVisuals.hasXRayDish).toBe(true);
    expect(midVisuals.quantumTier).toBeGreaterThanOrEqual(1);
    expect(midVisuals.relicSlotsLit).toBe(2);

    ship.syncUpgrades(midVisuals);
    const midVerts = countShipVerts();
    expect(midVerts).toBeGreaterThan(baseVerts);

    const endVisuals = computeMothershipUpgrades(
      {
        exc_planetcracker: 1,
        ref_alchemist: 3,
        core_nova_crack: 2,
        qnt_void_siphon: 3,
        sup_spark: 8,
      },
      { supernovaCount: 3, equippedRelicCount: 4, totalAlloys: 20 },
    );
    expect(endVisuals.excavationTier).toBe(3);
    expect(endVisuals.refineryTier).toBe(3);
    expect(endVisuals.coreTier).toBe(2);
    expect(endVisuals.quantumTier).toBe(2);
    expect(endVisuals.supernovaTier).toBe(2);

    ship.syncUpgrades(endVisuals);
    const endVerts = countShipVerts();
    const endEmitter = ship.getEmitterWorldPos();
    expect(endVerts).toBeGreaterThan(midVerts);
    expect(endEmitter.z).toBeGreaterThan(baseEmitter.z);

    ship.dispose();
  });

  it('upgrades all 4 Drone archetype voxel models as automation skills progress', () => {
    const drones = new DroneSystem();
    const countDroneModelVerts = () => {
      let total = 0;
      drones.group.traverse((obj) => {
        if (obj instanceof THREE.InstancedMesh) {
          total += obj.geometry.attributes.position.count;
        }
      });
      return total;
    };

    const baseVerts = countDroneModelVerts();

    const mk2 = computeDroneUpgrades({ auto_power: 4, auto_speed: 2, auto_aoe: 1 });
    expect(mk2.tier).toBe(1);
    expect(mk2.hasSplashDiffusers).toBe(true);
    expect(mk2.hasOverclockFins).toBe(true);
    expect(mk2.hasHivemind).toBe(false);

    drones.syncUpgrades(mk2);
    const mk2Verts = countDroneModelVerts();
    expect(mk2Verts).toBeGreaterThan(baseVerts);

    const mk4 = computeDroneUpgrades(
      { auto_power: 20, auto_speed: 10, auto_aoe: 6, auto_hivemind: 3 },
      { droneWeakpointHunter: true },
    );
    expect(mk4.tier).toBe(3);
    expect(mk4.hasHivemind).toBe(true);

    drones.syncUpgrades(mk4);
    const mk4Verts = countDroneModelVerts();
    expect(mk4Verts).toBeGreaterThan(mk2Verts);

    drones.dispose();
  });
});
