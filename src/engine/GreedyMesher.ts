import * as THREE from 'three';
import { CHUNK_SIZE, MATERIALS, MaterialId } from './VoxelConstants';
import { VoxelChunk } from './VoxelChunk';

export type VoxelGetter = (wx: number, wy: number, wz: number) => MaterialId;

export interface ChunkMeshResult {
  solid: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
}

interface MeshAccumulator {
  positions: number[];
  normals: number[];
  uvs: number[];
  colors: number[];
  indices: number[];
}

function createAccumulator(): MeshAccumulator {
  return { positions: [], normals: [], uvs: [], colors: [], indices: [] };
}

function buildGeometry(acc: MeshAccumulator): THREE.BufferGeometry | null {
  if (acc.indices.length === 0) return null;
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  geom.setAttribute('normal', new THREE.Float32BufferAttribute(acc.normals, 3));
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(acc.uvs, 2));
  geom.setAttribute('color', new THREE.Float32BufferAttribute(acc.colors, 3));
  geom.setIndex(acc.indices);
  geom.computeBoundingSphere();
  return geom;
}

const AO_CURVE = [0.48, 0.68, 0.85, 1.0];
const FACE_SHADE = [0.88, 0.88, 1.0, 0.72, 0.94, 0.82]; // +X, -X, +Y, -Y, +Z, -Z

function vertexAO(side1: number, side2: number, corner: number): number {
  if (side1 && side2) return 0;
  return 3 - (side1 + side2 + corner);
}

/**
 * Greedy face-culled mesher with 4-corner voxel ambient occlusion.
 * Splits standard matte voxels and glowing emissive voxels (ores, magma, cores)
 * into two clean BufferGeometries per chunk.
 */
export function buildChunkMesh(chunk: VoxelChunk, getVoxel: VoxelGetter): ChunkMeshResult {
  if (chunk.solidCount === 0) {
    return { solid: null, emissive: null };
  }

  const solidAcc = createAccumulator();
  const emissiveAcc = createAccumulator();

  const ox = chunk.cx * CHUNK_SIZE;
  const oy = chunk.cy * CHUNK_SIZE;
  const oz = chunk.cz * CHUNK_SIZE;

  const isSolid = (wx: number, wy: number, wz: number): number =>
    getVoxel(wx, wy, wz) !== MaterialId.Air ? 1 : 0;

  // Mask stores packed integer: materialId (8 bits) | ao0 (2) | ao1 (2) | ao2 (2) | ao3 (2)
  const mask = new Int32Array(CHUNK_SIZE * CHUNK_SIZE);
  const tmpColor = new THREE.Color();

  // Iterate over 3 axes (0=X, 1=Y, 2=Z) and 2 directions (+1, -1)
  for (let axis = 0; axis < 3; axis++) {
    const u = (axis + 1) % 3;
    const v = (axis + 2) % 3;

    for (let dir = 0; dir < 2; dir++) {
      const sign = dir === 0 ? 1 : -1;
      const faceIdx = axis * 2 + dir;
      const shade = FACE_SHADE[faceIdx];

      const normal = [0, 0, 0];
      normal[axis] = sign;

      const x = [0, 0, 0];

      for (let d = 0; d < CHUNK_SIZE; d++) {
        x[axis] = d;
        mask.fill(0);

        // Populate 2D slice mask
        let hasFace = false;
        for (let j = 0; j < CHUNK_SIZE; j++) {
          x[v] = j;
          for (let i = 0; i < CHUNK_SIZE; i++) {
            x[u] = i;
            const mat = chunk.get(x[0], x[1], x[2]);
            if (mat === MaterialId.Air) continue;

            const wx = ox + x[0];
            const wy = oy + x[1];
            const wz = oz + x[2];

            const nx = wx + normal[0];
            const ny = wy + normal[1];
            const nz = wz + normal[2];

            if (getVoxel(nx, ny, nz) !== MaterialId.Air) continue;

            // Compute 4-corner AO in the plane of the neighbor voxel
            const du = [0, 0, 0];
            const dv = [0, 0, 0];
            du[u] = 1;
            dv[v] = 1;

            const s00 = isSolid(nx - du[0], ny - du[1], nz - du[2]);
            const s10 = isSolid(nx + du[0], ny + du[1], nz + du[2]);
            const s01 = isSolid(nx - dv[0], ny - dv[1], nz - dv[2]);
            const s11 = isSolid(nx + dv[0], ny + dv[1], nz + dv[2]);

            const c00 = isSolid(nx - du[0] - dv[0], ny - du[1] - dv[1], nz - du[2] - dv[2]);
            const c10 = isSolid(nx + du[0] - dv[0], ny + du[1] - dv[1], nz + du[2] - dv[2]);
            const c01 = isSolid(nx - du[0] + dv[0], ny - du[1] + dv[1], nz - du[2] + dv[2]);
            const c11 = isSolid(nx + du[0] + dv[0], ny + du[1] + dv[1], nz + du[2] + dv[2]);

            const ao0 = vertexAO(s00, s01, c00); // (0,0)
            const ao1 = vertexAO(s10, s01, c10); // (1,0)
            const ao2 = vertexAO(s10, s11, c11); // (1,1)
            const ao3 = vertexAO(s00, s11, c01); // (0,1)

            mask[i + j * CHUNK_SIZE] =
              mat | (ao0 << 8) | (ao1 << 10) | (ao2 << 12) | (ao3 << 14);
            hasFace = true;
          }
        }

        if (!hasFace) continue;

        // Greedy merge rectangles in the 2D mask
        for (let j = 0; j < CHUNK_SIZE; j++) {
          for (let i = 0; i < CHUNK_SIZE; ) {
            const packed = mask[i + j * CHUNK_SIZE];
            if (packed === 0) {
              i++;
              continue;
            }

            // Expand width along u
            let w = 1;
            while (i + w < CHUNK_SIZE && mask[i + w + j * CHUNK_SIZE] === packed) {
              w++;
            }

            // Expand height along v
            let h = 1;
            outer: while (j + h < CHUNK_SIZE) {
              for (let k = 0; k < w; k++) {
                if (mask[i + k + (j + h) * CHUNK_SIZE] !== packed) {
                  break outer;
                }
              }
              h++;
            }

            // Clear merged region
            for (let dj = 0; dj < h; dj++) {
              for (let di = 0; di < w; di++) {
                mask[i + di + (j + dj) * CHUNK_SIZE] = 0;
              }
            }

            // Emit quad
            const matId = (packed & 0xff) as MaterialId;
            const def = MATERIALS[matId];
            const acc = def.emissive ? emissiveAcc : solidAcc;

            const ao0 = AO_CURVE[(packed >> 8) & 3];
            const ao1 = AO_CURVE[(packed >> 10) & 3];
            const ao2 = AO_CURVE[(packed >> 12) & 3];
            const ao3 = AO_CURVE[(packed >> 14) & 3];

            tmpColor.setHex(def.color);
            // Push emissive crystal/core voxels into HDR range (>1.0) so UnrealBloomPass makes them glow
            const hdrBoost = def.emissive
              ? matId === MaterialId.CoreMatter
                ? 1.85
                : 1.48
              : 1.0;
            const r = tmpColor.r * shade * hdrBoost;
            const g = tmpColor.g * shade * hdrBoost;
            const b = tmpColor.b * shade * hdrBoost;

            const basePos = [0, 0, 0];
            basePos[axis] = d + (sign > 0 ? 1 : 0);
            basePos[u] = i;
            basePos[v] = j;

            const duVec = [0, 0, 0];
            const dvVec = [0, 0, 0];
            duVec[u] = w;
            dvVec[v] = h;

            const v0 = [ox + basePos[0], oy + basePos[1], oz + basePos[2]];
            const v1 = [v0[0] + duVec[0], v0[1] + duVec[1], v0[2] + duVec[2]];
            const v2 = [v1[0] + dvVec[0], v1[1] + dvVec[1], v1[2] + dvVec[2]];
            const v3 = [v0[0] + dvVec[0], v0[1] + dvVec[1], v0[2] + dvVec[2]];

            const baseIndex = acc.positions.length / 3;
            acc.positions.push(
              v0[0], v0[1], v0[2],
              v1[0], v1[1], v1[2],
              v2[0], v2[1], v2[2],
              v3[0], v3[1], v3[2],
            );

            for (let k = 0; k < 4; k++) {
              acc.normals.push(normal[0], normal[1], normal[2]);
            }

            // World-space continuous UVs (1 seamless texture spans 6x6 voxels across chunks)
            const uvScale = 1 / 6;
            const u0 = v0[u] * uvScale;
            const v0Coord = v0[v] * uvScale;
            const u1 = u0 + w * uvScale;
            const v1Coord = v0Coord + h * uvScale;
            acc.uvs.push(u0, v0Coord, u1, v0Coord, u1, v1Coord, u0, v1Coord);

            const aos = def.emissive ? [1, 1, 1, 1] : [ao0, ao1, ao2, ao3];
            acc.colors.push(
              r * aos[0], g * aos[0], b * aos[0],
              r * aos[1], g * aos[1], b * aos[1],
              r * aos[2], g * aos[2], b * aos[2],
              r * aos[3], g * aos[3], b * aos[3],
            );

            // Flip diagonal for anisotropy-free AO interpolation
            const flip = ao0 + ao2 > ao1 + ao3;
            if (sign > 0) {
              if (flip) {
                acc.indices.push(
                  baseIndex, baseIndex + 1, baseIndex + 2,
                  baseIndex, baseIndex + 2, baseIndex + 3,
                );
              } else {
                acc.indices.push(
                  baseIndex + 1, baseIndex + 2, baseIndex + 3,
                  baseIndex + 1, baseIndex + 3, baseIndex,
                );
              }
            } else {
              if (flip) {
                acc.indices.push(
                  baseIndex, baseIndex + 2, baseIndex + 1,
                  baseIndex, baseIndex + 3, baseIndex + 2,
                );
              } else {
                acc.indices.push(
                  baseIndex + 1, baseIndex + 3, baseIndex + 2,
                  baseIndex + 1, baseIndex, baseIndex + 3,
                );
              }
            }

            i += w;
          }
        }
      }
    }
  }

  return {
    solid: buildGeometry(solidAcc),
    emissive: buildGeometry(emissiveAcc),
  };
}
