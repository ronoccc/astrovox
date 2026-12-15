import { CHUNK_SIZE, CHUNK_VOLUME, MaterialId } from './VoxelConstants';

export function chunkIndex(lx: number, ly: number, lz: number): number {
  return lx + (lz << 4) + (ly << 8);
}

export function chunkKey(cx: number, cy: number, cz: number): number {
  return ((cx + 512) & 0x3ff) | (((cy + 512) & 0x3ff) << 10) | (((cz + 512) & 0x3ff) << 20);
}

export class VoxelChunk {
  readonly cx: number;
  readonly cy: number;
  readonly cz: number;
  readonly key: number;
  readonly voxels: Uint8Array;
  readonly damage: Map<number, number>;
  solidCount = 0;
  dirty = true;

  constructor(cx: number, cy: number, cz: number) {
    this.cx = cx;
    this.cy = cy;
    this.cz = cz;
    this.key = chunkKey(cx, cy, cz);
    this.voxels = new Uint8Array(CHUNK_VOLUME);
    this.damage = new Map();
  }

  get(lx: number, ly: number, lz: number): MaterialId {
    return this.voxels[chunkIndex(lx, ly, lz)] as MaterialId;
  }

  set(lx: number, ly: number, lz: number, mat: MaterialId): void {
    const idx = chunkIndex(lx, ly, lz);
    const prev = this.voxels[idx];
    if (prev === mat) return;
    if (prev === MaterialId.Air && mat !== MaterialId.Air) {
      this.solidCount++;
    } else if (prev !== MaterialId.Air && mat === MaterialId.Air) {
      this.solidCount--;
      this.damage.delete(idx);
    }
    this.voxels[idx] = mat;
    this.dirty = true;
  }

  /**
   * Apply damage to a local voxel. Returns whether the voxel broke and its damage ratio.
   */
  applyDamage(
    lx: number,
    ly: number,
    lz: number,
    amount: number,
    maxHp: number,
  ): { broken: boolean; material: MaterialId; ratio: number } {
    const idx = chunkIndex(lx, ly, lz);
    const mat = this.voxels[idx] as MaterialId;
    if (mat === MaterialId.Air) {
      return { broken: false, material: MaterialId.Air, ratio: 0 };
    }

    const totalDamage = (this.damage.get(idx) ?? 0) + amount;
    if (totalDamage >= maxHp) {
      this.voxels[idx] = MaterialId.Air;
      this.damage.delete(idx);
      this.solidCount--;
      this.dirty = true;
      return { broken: true, material: mat, ratio: 1 };
    }

    this.damage.set(idx, totalDamage);
    return { broken: false, material: mat, ratio: totalDamage / maxHp };
  }

  getDamage(lx: number, ly: number, lz: number): number {
    return this.damage.get(chunkIndex(lx, ly, lz)) ?? 0;
  }
}
