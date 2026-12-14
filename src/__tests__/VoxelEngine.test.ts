import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { VoxelWorld } from '../engine/VoxelWorld';
import { MaterialId } from '../engine/VoxelConstants';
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
    for (let y = 30; y <= 48; y++) {
      if (world.getVoxel(0, y, 0) !== MaterialId.Air) {
        foundJet = true;
        break;
      }
    }
    expect(foundJet).toBe(true);
    world.clear();
  });

  it('scales up smoothly to Cryon-IX Ringed Ice Giant (65-vox diameter + voxel ring) using 1x1x1 units', () => {
    const world = new VoxelWorld();
    const cryon = getBodyById('cryon-ix');
    const t0 = performance.now();
    world.loadBody(cryon);
    const elapsed = performance.now() - t0;

    expect(world.totalInitialVoxels).toBeGreaterThan(100_000);
    expect(world.getChunkCount()).toBeGreaterThan(16);
    expect(elapsed).toBeLessThan(3500);

    let foundRing = false;
    for (let x = 40; x <= 49; x++) {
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
});
