import * as THREE from 'three';
import { CelestialBodyDef } from '../game/CelestialBodies';
import { generateCelestialBody } from './BodyGenerator';
import { buildChunkMesh } from './GreedyMesher';
import {
  CHUNK_SIZE,
  MATERIALS,
  MaterialId,
  SHADER_GROUPS,
  VoxelShaderGroup,
} from './VoxelConstants';
import { chunkKey, VoxelChunk } from './VoxelChunk';
import { raycastVoxels, VoxelHit } from './VoxelRaycaster';
import { createProceduralVoxelMaterials, VoxelShaderUniforms } from './VoxelShaders';

export interface BrokenVoxel {
  x: number;
  y: number;
  z: number;
  material: MaterialId;
}

export interface ExcavateResult {
  broken: BrokenVoxel[];
  hitCore: boolean;
  coreShatteredNow: boolean;
  bodyCompletedNow: boolean;
}

type ChunkVisuals = Record<VoxelShaderGroup, THREE.Mesh | null>;

export class VoxelWorld {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<number, VoxelChunk>();
  private readonly visuals = new Map<number, ChunkVisuals>();
  private readonly dirtyQueue: VoxelChunk[] = [];
  private readonly dirtySet = new Set<number>();

  private readonly materials: Record<VoxelShaderGroup, THREE.MeshStandardMaterial>;
  private readonly shaderUniforms: VoxelShaderUniforms;
  private xrayActive = false;

  currentBody: CelestialBodyDef | null = null;
  totalInitialVoxels = 0;
  remainingVoxels = 0;
  totalInitialCoreVoxels = 0;
  remainingCoreVoxels = 0;
  coreShattered = false;
  boundRadius = 10;

  constructor() {
    const bundle = createProceduralVoxelMaterials();
    this.materials = bundle.materials;
    this.shaderUniforms = bundle.uniforms;
  }

  setBodyLighting(atmosphereHex: number, ambientTintHex: number, sunDir?: THREE.Vector3): void {
    this.shaderUniforms.uRimColor.value.setHex(atmosphereHex);
    this.shaderUniforms.uShadowTint.value.setHex(ambientTintHex);
    if (sunDir) {
      this.shaderUniforms.uSunDir.value.copy(sunDir).normalize();
    }
  }

  loadBody(body: CelestialBodyDef, rareVeinBoost = 0, relicBoost = 0): void {
    this.clear();
    this.currentBody = body;
    this.coreShattered = false;

    const stats = generateCelestialBody(body, rareVeinBoost, relicBoost, (x, y, z, mat) => {
      this.setVoxelRaw(x, y, z, mat);
    });

    this.totalInitialVoxels = stats.totalVoxels;
    this.remainingVoxels = stats.totalVoxels;
    this.totalInitialCoreVoxels = stats.coreVoxels;
    this.remainingCoreVoxels = stats.coreVoxels;
    this.boundRadius = stats.boundRadius;

    // Queue all chunks for meshing
    for (const chunk of this.chunks.values()) {
      this.enqueueDirty(chunk);
    }

    // Build initial outer shell immediately so the celestial body appears on frame 1
    this.flushDirtyChunks(512);
  }

  clear(): void {
    for (const vis of this.visuals.values()) {
      for (const g of SHADER_GROUPS) {
        const mesh = vis[g];
        if (mesh) {
          mesh.geometry.dispose();
          this.group.remove(mesh);
        }
      }
    }
    this.visuals.clear();
    this.chunks.clear();
    this.dirtyQueue.length = 0;
    this.dirtySet.clear();
  }

  setXRayMode(active: boolean): void {
    if (this.xrayActive === active) return;
    this.xrayActive = active;
    for (const g of ['stone', 'metal'] as VoxelShaderGroup[]) {
      const m = this.materials[g];
      m.transparent = active;
      m.opacity = active ? 0.2 : 1.0;
      m.depthWrite = !active;
      m.needsUpdate = true;
    }
  }

  private toChunkCoord(w: number): number {
    return Math.floor(w / CHUNK_SIZE);
  }

  private toLocalCoord(w: number): number {
    return ((w % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  }

  getVoxel = (wx: number, wy: number, wz: number): MaterialId => {
    const cx = this.toChunkCoord(wx);
    const cy = this.toChunkCoord(wy);
    const cz = this.toChunkCoord(wz);
    const chunk = this.chunks.get(chunkKey(cx, cy, cz));
    if (!chunk) return MaterialId.Air;
    return chunk.get(this.toLocalCoord(wx), this.toLocalCoord(wy), this.toLocalCoord(wz));
  };

  getVoxelDamageRatio(wx: number, wy: number, wz: number, hardnessPenetration = 0): number {
    const chunk = this.chunks.get(
      chunkKey(this.toChunkCoord(wx), this.toChunkCoord(wy), this.toChunkCoord(wz)),
    );
    if (!chunk) return 0;
    const lx = this.toLocalCoord(wx);
    const ly = this.toLocalCoord(wy);
    const lz = this.toLocalCoord(wz);
    const mat = chunk.get(lx, ly, lz);
    if (mat === MaterialId.Air) return 0;
    const dmg = chunk.getDamage(lx, ly, lz);
    if (dmg <= 0) return 0;
    const bodyHardness = this.currentBody?.hardnessMultiplier ?? 1;
    const maxHp = Math.max(1, MATERIALS[mat].hardness * bodyHardness * (1 - Math.min(0.78, hardnessPenetration)));
    return Math.min(1, dmg / maxHp);
  }

  private setVoxelRaw(wx: number, wy: number, wz: number, mat: MaterialId): void {
    const cx = this.toChunkCoord(wx);
    const cy = this.toChunkCoord(wy);
    const cz = this.toChunkCoord(wz);
    const key = chunkKey(cx, cy, cz);
    let chunk = this.chunks.get(key);
    if (!chunk) {
      chunk = new VoxelChunk(cx, cy, cz);
      this.chunks.set(key, chunk);
    }
    chunk.set(this.toLocalCoord(wx), this.toLocalCoord(wy), this.toLocalCoord(wz), mat);
  }

  private markVoxelAndNeighborsDirty(wx: number, wy: number, wz: number): void {
    const cx = this.toChunkCoord(wx);
    const cy = this.toChunkCoord(wy);
    const cz = this.toChunkCoord(wz);
    const lx = this.toLocalCoord(wx);
    const ly = this.toLocalCoord(wy);
    const lz = this.toLocalCoord(wz);

    const primary = this.chunks.get(chunkKey(cx, cy, cz));
    if (primary) this.enqueueDirty(primary);

    if (lx === 0) this.enqueueByCoord(cx - 1, cy, cz);
    else if (lx === CHUNK_SIZE - 1) this.enqueueByCoord(cx + 1, cy, cz);

    if (ly === 0) this.enqueueByCoord(cx, cy - 1, cz);
    else if (ly === CHUNK_SIZE - 1) this.enqueueByCoord(cx, cy + 1, cz);

    if (lz === 0) this.enqueueByCoord(cx, cy, cz - 1);
    else if (lz === CHUNK_SIZE - 1) this.enqueueByCoord(cx, cy, cz + 1);
  }

  private enqueueByCoord(cx: number, cy: number, cz: number): void {
    const c = this.chunks.get(chunkKey(cx, cy, cz));
    if (c) this.enqueueDirty(c);
  }

  private enqueueDirty(chunk: VoxelChunk): void {
    chunk.dirty = true;
    if (!this.dirtySet.has(chunk.key)) {
      this.dirtySet.add(chunk.key);
      this.dirtyQueue.push(chunk);
    }
  }

  /**
   * Rebuilds up to `budget` dirty chunks per frame (with an optional ms time cap)
   * to guarantee smooth FPS even during huge AoE blasts and Swarm Frenzy.
   */
  flushDirtyChunks(budget = 8, maxMs = Infinity): number {
    let processed = 0;
    const startMs = maxMs < Infinity ? performance.now() : 0;
    while (this.dirtyQueue.length > 0 && processed < budget) {
      if (processed > 0 && maxMs < Infinity && performance.now() - startMs >= maxMs) {
        break;
      }
      const chunk = this.dirtyQueue.shift()!;
      this.dirtySet.delete(chunk.key);
      if (!chunk.dirty) continue;
      chunk.dirty = false;

      const result = buildChunkMesh(chunk, this.getVoxel);
      let vis = this.visuals.get(chunk.key);
      if (!vis) {
        vis = { stone: null, metal: null, magma: null, oreRock: null, crystal: null, gem: null };
        this.visuals.set(chunk.key, vis);
      }

      for (const g of SHADER_GROUPS) {
        const existing = vis[g];
        const nextGeom = result[g];
        if (existing) {
          existing.geometry.dispose();
          if (nextGeom) {
            existing.geometry = nextGeom;
          } else {
            this.group.remove(existing);
            vis[g] = null;
          }
        } else if (nextGeom) {
          const mesh = new THREE.Mesh(nextGeom, this.materials[g]);
          mesh.frustumCulled = true;
          // Self-lit emissive groups (crystal, gem, magma) skip shadow passes to cut GPU draw calls
          const castsShadow = g === 'stone' || g === 'metal' || g === 'oreRock';
          mesh.castShadow = castsShadow;
          mesh.receiveShadow = castsShadow;
          this.group.add(mesh);
          vis[g] = mesh;
        }
      }

      processed++;
    }
    return processed;
  }

  raycast(origin: THREE.Vector3, direction: THREE.Vector3, maxDistance = 500): VoxelHit | null {
    return raycastVoxels(origin, direction, maxDistance, this.boundRadius, this.getVoxel);
  }

  /**
   * Applies spherical AoE damage around (cx, cy, cz) with optional chain-fracture across matching ores
   * and deep bore toward the core.
   */
  excavate(
    cx: number,
    cy: number,
    cz: number,
    radius: number,
    damage: number,
    options: {
      coreDamageMult?: number;
      hardnessPenetration?: number;
      chainChance?: number;
      deepBoreDepth?: number;
    } = {},
  ): ExcavateResult {
    const broken: BrokenVoxel[] = [];
    let hitCore = false;

    const bodyHardness = this.currentBody?.hardnessMultiplier ?? 1;
    const pen = Math.min(0.9, options.hardnessPenetration ?? 0);
    const coreMult = options.coreDamageMult ?? 1;
    const rCeil = Math.max(0, Math.ceil(radius - 0.5));
    const rSq = radius * radius;

    const applyAt = (vx: number, vy: number, vz: number, dmg: number) => {
      const chunk = this.chunks.get(
        chunkKey(this.toChunkCoord(vx), this.toChunkCoord(vy), this.toChunkCoord(vz)),
      );
      if (!chunk) return;
      const lx = this.toLocalCoord(vx);
      const ly = this.toLocalCoord(vy);
      const lz = this.toLocalCoord(vz);
      const mat = chunk.get(lx, ly, lz);
      if (mat === MaterialId.Air) return;

      const def = MATERIALS[mat];
      const maxHp = Math.max(1, def.hardness * bodyHardness * (1 - pen));
      const effectiveDmg = mat === MaterialId.CoreMatter ? dmg * coreMult : dmg;
      if (mat === MaterialId.CoreMatter) hitCore = true;

      const res = chunk.applyDamage(lx, ly, lz, effectiveDmg, maxHp);
      if (res.broken) {
        this.remainingVoxels = Math.max(0, this.remainingVoxels - 1);
        if (mat === MaterialId.CoreMatter) {
          this.remainingCoreVoxels = Math.max(0, this.remainingCoreVoxels - 1);
        }
        this.markVoxelAndNeighborsDirty(vx, vy, vz);
        broken.push({ x: vx, y: vy, z: vz, material: mat });
      }
    };

    if (radius <= 1.05) {
      applyAt(cx, cy, cz, damage);
    } else {
      for (let dy = -rCeil; dy <= rCeil; dy++) {
        for (let dz = -rCeil; dz <= rCeil; dz++) {
          for (let dx = -rCeil; dx <= rCeil; dx++) {
            const d2 = dx * dx + dy * dy + dz * dz;
            if (d2 <= rSq) {
              const falloff = 1 - Math.sqrt(d2) / (radius + 0.8) * 0.35;
              applyAt(cx + dx, cy + dy, cz + dz, damage * falloff);
            }
          }
        }
      }
    }

    // Optional Deep Core Bore: carves a narrow beam toward (0,0,0)
    if (options.deepBoreDepth && options.deepBoreDepth > 0) {
      const len = Math.sqrt(cx * cx + cy * cy + cz * cz);
      if (len > 1) {
        const dirX = -cx / len;
        const dirY = -cy / len;
        const dirZ = -cz / len;
        for (let step = 1; step <= options.deepBoreDepth; step++) {
          const bx = Math.round(cx + dirX * step);
          const by = Math.round(cy + dirY * step);
          const bz = Math.round(cz + dirZ * step);
          applyAt(bx, by, bz, damage * 0.7);
        }
      }
    }

    // Optional Chain Fracture across matching ore/exotic voxels
    const chainChance = options.chainChance ?? 0;
    if (chainChance > 0 && broken.length > 0) {
      const queue = broken.filter((b) => {
        const cat = MATERIALS[b.material].category;
        return cat === 'ore' || cat === 'exotic';
      });
      let hops = 0;
      const maxHops = 14;
      const dirs = [
        [1, 0, 0], [-1, 0, 0],
        [0, 1, 0], [0, -1, 0],
        [0, 0, 1], [0, 0, -1],
      ];
      while (queue.length > 0 && hops < maxHops) {
        const cur = queue.shift()!;
        for (const [dx, dy, dz] of dirs) {
          if (hops >= maxHops) break;
          const nx = cur.x + dx;
          const ny = cur.y + dy;
          const nz = cur.z + dz;
          if (this.getVoxel(nx, ny, nz) === cur.material && Math.random() < chainChance) {
            const before = broken.length;
            applyAt(nx, ny, nz, damage * 1.4);
            if (broken.length > before) {
              queue.push(broken[broken.length - 1]);
              hops++;
            }
          }
        }
      }
    }

    // Check if core just shattered (<= 20% core remaining -> dramatic shatter of remaining core)
    let coreShatteredNow = false;
    if (
      !this.coreShattered &&
      this.totalInitialCoreVoxels > 0 &&
      this.remainingCoreVoxels <= Math.floor(this.totalInitialCoreVoxels * 0.2)
    ) {
      this.coreShattered = true;
      coreShatteredNow = true;
    }

    const bodyCompletedNow = this.totalInitialVoxels > 0 && this.remainingVoxels === 0;

    return { broken, hitCore, coreShatteredNow, bodyCompletedNow };
  }

  /**
   * Finds a random exposed surface voxel for automated drones by casting a random ray inward.
   */
  findSurfaceTarget(preferHighValue = false): VoxelHit | null {
    if (this.remainingVoxels <= 0) return null;
    const attempts = preferHighValue ? 5 : 2;
    let bestHit: VoxelHit | null = null;
    let bestVal = -1;

    const origin = new THREE.Vector3();
    const dir = new THREE.Vector3();

    for (let i = 0; i < attempts; i++) {
      // Uniform point on outer sphere
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const rx = s * Math.cos(theta);
      const ry = u;
      const rz = s * Math.sin(theta);

      const dist = this.boundRadius + 4;
      origin.set(rx * dist, ry * dist, rz * dist);
      // Slight jitter off-center so drones also hit rings and craters
      dir.set(-rx + (Math.random() - 0.5) * 0.25, -ry + (Math.random() - 0.5) * 0.25, -rz + (Math.random() - 0.5) * 0.25).normalize();

      const hit = this.raycast(origin, dir, dist * 2.2);
      if (hit) {
        const val = MATERIALS[hit.material].value;
        if (!preferHighValue) return hit;
        if (val > bestVal) {
          bestVal = val;
          bestHit = hit;
        }
      }
    }

    return bestHit;
  }

  /**
   * Vaporizes all remaining voxels on the current body (used by the final-5% Strip-Mine Cleanup Sweep)
   * and returns every cleared MaterialId so full credits & raw ores are awarded.
   */
  sweepAllRemainingVoxels(): MaterialId[] {
    const swept: MaterialId[] = [];
    for (const chunk of this.chunks.values()) {
      let chunkTouched = false;
      for (let z = 0; z < CHUNK_SIZE; z++) {
        for (let y = 0; y < CHUNK_SIZE; y++) {
          for (let x = 0; x < CHUNK_SIZE; x++) {
            const mat = chunk.get(x, y, z);
            if (mat !== MaterialId.Air) {
              chunk.set(x, y, z, MaterialId.Air);
              swept.push(mat);
              chunkTouched = true;
            }
          }
        }
      }
      if (chunkTouched) {
        this.enqueueDirty(chunk);
      }
    }
    this.remainingVoxels = 0;
    this.remainingCoreVoxels = 0;
    this.coreShattered = true;
    return swept;
  }

  getCompletionRatio(): number {
    if (this.totalInitialVoxels <= 0) return 0;
    return 1 - this.remainingVoxels / this.totalInitialVoxels;
  }

  getCoreIntegrityRatio(): number {
    if (this.totalInitialCoreVoxels <= 0) return 0;
    return this.remainingCoreVoxels / this.totalInitialCoreVoxels;
  }

  getChunkCount(): number {
    return this.chunks.size;
  }
}
