import * as THREE from 'three';
import { MaterialId } from './VoxelConstants';
import { VoxelGetter } from './GreedyMesher';

export interface VoxelHit {
  x: number;
  y: number;
  z: number;
  normal: THREE.Vector3;
  point: THREE.Vector3;
  distance: number;
  material: MaterialId;
}

/**
 * Exact 3D Amanatides & Woo DDA raycaster against the 1x1x1 voxel grid.
 * First clips the ray against the bounding box [-bound, bound] so distant cameras
 * step directly onto the celestial body boundary in O(1) time.
 */
export function raycastVoxels(
  origin: THREE.Vector3,
  direction: THREE.Vector3,
  maxDistance: number,
  boundRadius: number,
  getVoxel: VoxelGetter,
): VoxelHit | null {
  const dirX = direction.x;
  const dirY = direction.y;
  const dirZ = direction.z;

  const bMin = -boundRadius - 2;
  const bMax = boundRadius + 2;

  // Slab AABB intersection
  let tMin = 0;
  let tMax = maxDistance;

  const checkSlab = (o: number, d: number): boolean => {
    if (Math.abs(d) < 1e-8) {
      return o >= bMin && o <= bMax;
    }
    const inv = 1 / d;
    let t1 = (bMin - o) * inv;
    let t2 = (bMax - o) * inv;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    return tMin <= tMax;
  };

  if (!checkSlab(origin.x, dirX) || !checkSlab(origin.y, dirY) || !checkSlab(origin.z, dirZ)) {
    return null;
  }

  const startT = Math.max(0, tMin - 0.001);
  const startX = origin.x + dirX * startT;
  const startY = origin.y + dirY * startT;
  const startZ = origin.z + dirZ * startT;

  let vx = Math.floor(startX);
  let vy = Math.floor(startY);
  let vz = Math.floor(startZ);

  const stepX = dirX > 0 ? 1 : dirX < 0 ? -1 : 0;
  const stepY = dirY > 0 ? 1 : dirY < 0 ? -1 : 0;
  const stepZ = dirZ > 0 ? 1 : dirZ < 0 ? -1 : 0;

  const tDeltaX = stepX !== 0 ? Math.abs(1 / dirX) : Infinity;
  const tDeltaY = stepY !== 0 ? Math.abs(1 / dirY) : Infinity;
  const tDeltaZ = stepZ !== 0 ? Math.abs(1 / dirZ) : Infinity;

  let tMaxX =
    stepX > 0 ? (vx + 1 - startX) * tDeltaX : stepX < 0 ? (startX - vx) * tDeltaX : Infinity;
  let tMaxY =
    stepY > 0 ? (vy + 1 - startY) * tDeltaY : stepY < 0 ? (startY - vy) * tDeltaY : Infinity;
  let tMaxZ =
    stepZ > 0 ? (vz + 1 - startZ) * tDeltaZ : stepZ < 0 ? (startZ - vz) * tDeltaZ : Infinity;

  let t = 0;
  const maxStepT = tMax - startT + 1;
  let nx = 0;
  let ny = 0;
  let nz = 0;

  const maxSteps = Math.ceil((boundRadius * 2 + 8) * 3.5);
  for (let i = 0; i < maxSteps && t <= maxStepT; i++) {
    const mat = getVoxel(vx, vy, vz);
    if (mat !== MaterialId.Air) {
      const dist = startT + t;
      return {
        x: vx,
        y: vy,
        z: vz,
        normal: new THREE.Vector3(nx, ny, nz),
        point: new THREE.Vector3(
          origin.x + dirX * dist,
          origin.y + dirY * dist,
          origin.z + dirZ * dist,
        ),
        distance: dist,
        material: mat,
      };
    }

    if (tMaxX < tMaxY) {
      if (tMaxX < tMaxZ) {
        vx += stepX;
        t = tMaxX;
        tMaxX += tDeltaX;
        nx = -stepX;
        ny = 0;
        nz = 0;
      } else {
        vz += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    } else {
      if (tMaxY < tMaxZ) {
        vy += stepY;
        t = tMaxY;
        tMaxY += tDeltaY;
        nx = 0;
        ny = -stepY;
        nz = 0;
      } else {
        vz += stepZ;
        t = tMaxZ;
        tMaxZ += tDeltaZ;
        nx = 0;
        ny = 0;
        nz = -stepZ;
      }
    }
  }

  return null;
}
