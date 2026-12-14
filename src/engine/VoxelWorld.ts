import * as THREE from 'three';
import { CelestialBodyDef } from '../game/CelestialBodies';
import { generateCelestialBody } from './BodyGenerator';
import { buildChunkMesh } from './GreedyMesher';
import { CHUNK_SIZE, MATERIALS, MaterialId } from './VoxelConstants';
import { chunkKey, VoxelChunk } from './VoxelChunk';
import { raycastVoxels, VoxelHit } from './VoxelRaycaster';
import { createVoxelTextures, VoxelTextureBundle } from './VoxelTextures';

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

interface ChunkVisuals {
  solidMesh: THREE.Mesh | null;
  emissiveMesh: THREE.Mesh | null;
}

export class VoxelWorld {
  readonly group = new THREE.Group();
  private readonly chunks = new Map<string, VoxelChunk>();
  private readonly visuals = new Map<string, ChunkVisuals>();
  private readonly dirtyQueue: VoxelChunk[] = [];
  private readonly dirtySet = new Set<string>();

  private readonly solidMaterial: THREE.MeshStandardMaterial;
  private readonly emissiveMaterial: THREE.MeshBasicMaterial;
  private readonly textures: VoxelTextureBundle;
  private xrayActive = false;

  currentBody: CelestialBodyDef | null = null;
  totalInitialVoxels = 0;
  remainingVoxels = 0;
  totalInitialCoreVoxels = 0;
  remainingCoreVoxels = 0;
  coreShattered = false;
  boundRadius = 10;

  constructor() {
    this.textures = createVoxelTextures();

    this.solidMaterial = new THREE.MeshStandardMaterial({
      vertexColors: true,
      map: this.textures.rockMap,
      bumpMap: this.textures.rockBump,
      bumpScale: 0.16,
      roughnessMap: this.textures.rockRoughness,
      roughness: 0.85,
      metalness: 0.18,
      flatShading: false,
    });

    this.emissiveMaterial = new THREE.MeshBasicMaterial({
      vertexColors: true,
      map: this.textures.crystalMap,
      toneMapped: false,
    });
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
      if (vis.solidMesh) {
        vis.solidMesh.geometry.dispose();
        this.group.remove(vis.solidMesh);
      }
      if (vis.emissiveMesh) {
        vis.emissiveMesh.geometry.dispose();
        this.group.remove(vis.emissiveMesh);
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
    this.solidMaterial.transparent = active;
    this.solidMaterial.opacity = active ? 0.22 : 1.0;
    this.solidMaterial.depthWrite = !active;
    this.solidMaterial.needsUpdate = true;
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
   * Rebuilds up to `budget` dirty chunks per frame to guarantee smooth 60 FPS even during huge AoE blasts.
   */
  flushDirtyChunks(budget = 8): number {
    let processed = 0;
    while (this.dirtyQueue.length > 0 && processed < budget) {
      const chunk = this.dirtyQueue.shift()!;
      this.dirtySet.delete(chunk.key);
      if (!chunk.dirty) continue;
      chunk.dirty = false;

      const result = buildChunkMesh(chunk, this.getVoxel);
      let vis = this.visuals.get(chunk.key);
      if (!vis) {
        vis = { solidMesh: null, emissiveMesh: null };
        this.visuals.set(chunk.key, vis);
      }

      if (vis.solidMesh) {
        vis.solidMesh.geometry.dispose();
        if (result.solid) {
          vis.solidMesh.geometry = result.solid;
        } else {
          this.group.remove(vis.solidMesh);
          vis.solidMesh = null;
        }
      } else if (result.solid) {
        const mesh = new THREE.Mesh(result.solid, this.solidMaterial);
        mesh.frustumCulled = true;
        this.group.add(mesh);
        vis.solidMesh = mesh;
      }

      if (vis.emissiveMesh) {
        vis.emissiveMesh.geometry.dispose();
        if (result.emissive) {
          vis.emissiveMesh.geometry = result.emissive;
        } else {
          this.group.remove(vis.emissiveMesh);
          vis.emissiveMesh = null;
        }
      } else if (result.emissive) {
        const mesh = new THREE.Mesh(result.emissive, this.emissiveMaterial);
        mesh.frustumCulled = true;
        this.group.add(mesh);
        vis.emissiveMesh = mesh;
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
    const pen = Math.min(0.75, options.hardnessPenetration ?? 0);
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
