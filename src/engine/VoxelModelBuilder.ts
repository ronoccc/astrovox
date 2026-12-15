import * as THREE from 'three';

/**
 * Canonical Voxel Scale System.
 * World planets use 1.0 × 1.0 × 1.0 voxels; all ships, props, beams,
 * shockwaves, meteors, and particles use clean powers-of-two subdivisions
 * of the world voxel so the entire game shares one cohesive tactile scale.
 */
export const VOXEL_UNIT = 1.0;
export const HALF_VOXEL = 0.5;
export const QUARTER_VOXEL = 0.25;
export const EIGHTH_VOXEL = 0.125;

export interface VoxelCell {
  x: number;
  y: number;
  z: number;
  color: number;
  emissive: boolean;
  hdrBoost: number;
}

export interface BuiltVoxelModel {
  solid: THREE.BufferGeometry | null;
  emissive: THREE.BufferGeometry | null;
}

interface Acc {
  positions: number[];
  normals: number[];
  colors: number[];
  indices: number[];
}

function createAcc(): Acc {
  return { positions: [], normals: [], colors: [], indices: [] };
}

function finalizeGeometry(acc: Acc): THREE.BufferGeometry | null {
  if (acc.indices.length === 0) return null;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(acc.positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(acc.normals, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(acc.colors, 3));
  geo.setIndex(acc.indices);
  geo.computeBoundingSphere();
  return geo;
}

const AO_CURVE = [0.46, 0.66, 0.84, 1.0];
const FACE_SHADE = [0.9, 0.9, 1.0, 0.76, 0.95, 0.84]; // +X, -X, +Y, -Y, +Z, -Z

const FACES: {
  dir: [number, number, number];
  corners: [number, number, number][];
  uAxis: [number, number, number];
  vAxis: [number, number, number];
}[] = [
  {
    // +X
    dir: [1, 0, 0],
    corners: [
      [0.5, -0.5, 0.5],
      [0.5, -0.5, -0.5],
      [0.5, 0.5, -0.5],
      [0.5, 0.5, 0.5],
    ],
    uAxis: [0, 0, -1],
    vAxis: [0, 1, 0],
  },
  {
    // -X
    dir: [-1, 0, 0],
    corners: [
      [-0.5, -0.5, -0.5],
      [-0.5, -0.5, 0.5],
      [-0.5, 0.5, 0.5],
      [-0.5, 0.5, -0.5],
    ],
    uAxis: [0, 0, 1],
    vAxis: [0, 1, 0],
  },
  {
    // +Y
    dir: [0, 1, 0],
    corners: [
      [-0.5, 0.5, 0.5],
      [0.5, 0.5, 0.5],
      [0.5, 0.5, -0.5],
      [-0.5, 0.5, -0.5],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, -1],
  },
  {
    // -Y
    dir: [0, -1, 0],
    corners: [
      [-0.5, -0.5, -0.5],
      [0.5, -0.5, -0.5],
      [0.5, -0.5, 0.5],
      [-0.5, -0.5, 0.5],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 0, 1],
  },
  {
    // +Z
    dir: [0, 0, 1],
    corners: [
      [-0.5, -0.5, 0.5],
      [0.5, -0.5, 0.5],
      [0.5, 0.5, 0.5],
      [-0.5, 0.5, 0.5],
    ],
    uAxis: [1, 0, 0],
    vAxis: [0, 1, 0],
  },
  {
    // -Z
    dir: [0, 0, -1],
    corners: [
      [0.5, -0.5, -0.5],
      [-0.5, -0.5, -0.5],
      [-0.5, 0.5, -0.5],
      [0.5, 0.5, -0.5],
    ],
    uAxis: [-1, 0, 0],
    vAxis: [0, 1, 0],
  },
];

// Corner signs in (u, v) for the 4 quad vertices: (-1,-1), (+1,-1), (+1,+1), (-1,+1)
const CORNER_UV_SIGNS: [number, number][] = [
  [-1, -1],
  [1, -1],
  [1, 1],
  [-1, 1],
];

function keyOf(x: number, y: number, z: number): string {
  return `${x},${y},${z}`;
}

/**
 * Integer-grid voxel model builder with automatic internal face culling,
 * per-vertex baked voxel AO, and solid/emissive geometry splitting.
 */
export class VoxelGrid {
  private readonly cells = new Map<string, VoxelCell>();

  set(
    x: number,
    y: number,
    z: number,
    color: number,
    emissive = false,
    hdrBoost = 1.35,
  ): this {
    const ix = Math.round(x);
    const iy = Math.round(y);
    const iz = Math.round(z);
    this.cells.set(keyOf(ix, iy, iz), { x: ix, y: iy, z: iz, color, emissive, hdrBoost });
    return this;
  }

  clear(x: number, y: number, z: number): this {
    this.cells.delete(keyOf(Math.round(x), Math.round(y), Math.round(z)));
    return this;
  }

  mirrorX(
    x: number,
    y: number,
    z: number,
    color: number,
    emissive = false,
    hdrBoost = 1.35,
  ): this {
    this.set(x, y, z, color, emissive, hdrBoost);
    if (x !== 0) this.set(-x, y, z, color, emissive, hdrBoost);
    return this;
  }

  fillBox(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: number,
    emissive = false,
    hdrBoost = 1.35,
  ): this {
    const minX = Math.min(x0, x1);
    const maxX = Math.max(x0, x1);
    const minY = Math.min(y0, y1);
    const maxY = Math.max(y0, y1);
    const minZ = Math.min(z0, z1);
    const maxZ = Math.max(z0, z1);
    for (let z = minZ; z <= maxZ; z++) {
      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          this.set(x, y, z, color, emissive, hdrBoost);
        }
      }
    }
    return this;
  }

  mirrorBoxX(
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    color: number,
    emissive = false,
    hdrBoost = 1.35,
  ): this {
    this.fillBox(x0, y0, z0, x1, y1, z1, color, emissive, hdrBoost);
    this.fillBox(-x1, y0, z0, -x0, y1, z1, color, emissive, hdrBoost);
    return this;
  }

  private hasCell(x: number, y: number, z: number): boolean {
    return this.cells.has(keyOf(x, y, z));
  }

  build(voxelSize = QUARTER_VOXEL): BuiltVoxelModel {
    const solidAcc = createAcc();
    const emissiveAcc = createAcc();
    const tmpColor = new THREE.Color();

    for (const cell of this.cells.values()) {
      const acc = cell.emissive ? emissiveAcc : solidAcc;
      tmpColor.setHex(cell.color);

      for (let f = 0; f < 6; f++) {
        const face = FACES[f];
        const nx = cell.x + face.dir[0];
        const ny = cell.y + face.dir[1];
        const nz = cell.z + face.dir[2];

        const neighbor = this.cells.get(keyOf(nx, ny, nz));
        if (neighbor && neighbor.emissive === cell.emissive) {
          continue;
        }
        // Solid faces hidden behind emissive blocks are also occluded
        if (!cell.emissive && neighbor) {
          continue;
        }

        const baseIdx = acc.positions.length / 3;
        const faceShade = cell.emissive ? 1.0 : FACE_SHADE[f];
        const aoLevels: number[] = [];

        for (let c = 0; c < 4; c++) {
          const corner = face.corners[c];
          acc.positions.push(
            (cell.x + corner[0]) * voxelSize,
            (cell.y + corner[1]) * voxelSize,
            (cell.z + corner[2]) * voxelSize,
          );
          acc.normals.push(face.dir[0], face.dir[1], face.dir[2]);

          let aoMult = 1.0;
          if (!cell.emissive) {
            const [su, sv] = CORNER_UV_SIGNS[c];
            const s1 = this.hasCell(
              nx + face.uAxis[0] * su,
              ny + face.uAxis[1] * su,
              nz + face.uAxis[2] * su,
            )
              ? 1
              : 0;
            const s2 = this.hasCell(
              nx + face.vAxis[0] * sv,
              ny + face.vAxis[1] * sv,
              nz + face.vAxis[2] * sv,
            )
              ? 1
              : 0;
            const cn = this.hasCell(
              nx + face.uAxis[0] * su + face.vAxis[0] * sv,
              ny + face.uAxis[1] * su + face.vAxis[1] * sv,
              nz + face.uAxis[2] * su + face.vAxis[2] * sv,
            )
              ? 1
              : 0;
            const ao = s1 && s2 ? 0 : 3 - (s1 + s2 + cn);
            aoLevels.push(ao);
            aoMult = AO_CURVE[ao];
          } else {
            aoLevels.push(3);
          }

          if (cell.emissive) {
            acc.colors.push(
              tmpColor.r * cell.hdrBoost,
              tmpColor.g * cell.hdrBoost,
              tmpColor.b * cell.hdrBoost,
            );
          } else {
            const aoR = faceShade * aoMult;
            const aoG = faceShade * (aoMult * 0.97 + 0.03);
            const aoB = faceShade * Math.min(1.0, aoMult * 0.89 + 0.12);
            acc.colors.push(tmpColor.r * aoR, tmpColor.g * aoG, tmpColor.b * aoB);
          }
        }

        // Flip quad diagonal when AO anisotropy prefers it
        if (aoLevels[0] + aoLevels[2] > aoLevels[1] + aoLevels[3]) {
          acc.indices.push(baseIdx, baseIdx + 1, baseIdx + 2, baseIdx, baseIdx + 2, baseIdx + 3);
        } else {
          acc.indices.push(baseIdx + 1, baseIdx + 2, baseIdx + 3, baseIdx + 1, baseIdx + 3, baseIdx);
        }
      }
    }

    return {
      solid: finalizeGeometry(solidAcc),
      emissive: finalizeGeometry(emissiveAcc),
    };
  }
}

/**
 * Procedural PBR material for voxel ships & props.
 * Adds subtle sub-voxel edge chamfer bevels matching the planet voxel shaders
 * so ships feel crafted from the exact same physical material language.
 */
export function createVoxelShipMaterial(voxelSize = QUARTER_VOXEL): THREE.MeshStandardMaterial {
  const mat = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.30,
    metalness: 0.72,
    envMapIntensity: 1.35,
  });

  const invSize = (1 / voxelSize).toFixed(4);
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSubVoxelPos;
        varying vec3 vSubVoxelFaceNormal;
        varying vec3 vSubAxisX;
        varying vec3 vSubAxisY;
        varying vec3 vSubAxisZ;`,
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        vSubVoxelPos = position;
        vSubVoxelFaceNormal = normal;
        mat3 subMV = mat3(modelViewMatrix);
        #ifdef USE_INSTANCING
          subMV = subMV * mat3(instanceMatrix);
        #endif
        vSubAxisX = normalize(subMV[0]);
        vSubAxisY = normalize(subMV[1]);
        vSubAxisZ = normalize(subMV[2]);`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vSubVoxelPos;
        varying vec3 vSubVoxelFaceNormal;
        varying vec3 vSubAxisX;
        varying vec3 vSubAxisY;
        varying vec3 vSubAxisZ;`,
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Subtle stylized chamfer catchlight on sub-voxel ship panel edges
          vec3 cell = fract(vSubVoxelPos * ${invSize} + 0.5);
          vec3 edgeMask = 1.0 - abs(vSubVoxelFaceNormal);
          vec3 d = min(cell, 1.0 - cell);
          vec3 e = (1.0 - smoothstep(0.0, 0.12, d)) * edgeMask;
          float edgeF = clamp(max(e.x, max(e.y, e.z)), 0.0, 1.0);
          diffuseColor.rgb += vec3(0.08, 0.095, 0.12) * edgeF;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          vec3 cell = fract(vSubVoxelPos * ${invSize} + 0.5);
          vec3 edgeMask = 1.0 - abs(vSubVoxelFaceNormal);
          float w = 0.12;
          vec3 lo = 1.0 - smoothstep(0.0, w, cell);
          vec3 hi = smoothstep(1.0 - w, 1.0, cell);
          vec3 bevelObj = (hi - lo) * edgeMask * 0.42;
          float bw = clamp(length(bevelObj), 0.0, 0.42);
          if (bw > 0.001) {
            vec3 bevelView = normalize(vSubAxisX * bevelObj.x + vSubAxisY * bevelObj.y + vSubAxisZ * bevelObj.z);
            normal = normalize(mix(normal, bevelView, bw));
          }
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // Soft stylized aerospace Fresnel rim highlight
          float ndv = clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0);
          float rim = pow(1.0 - ndv, 3.0);
          totalEmissiveRadiance += vec3(0.32, 0.58, 0.95) * (rim * 0.24);
        }`,
      );
  };
  mat.customProgramCacheKey = () => `voxel-ship-mat-v2-${invSize}`;
  return mat;
}

/**
 * Builds a stepped voxel ring lying in the XY plane (Z=0), useful for
 * voxel shockwaves, collector rings, and photon rings without smooth circles.
 */
export function createVoxelRingGeometry(
  innerR: number,
  outerR: number,
  voxelSize: number,
  colorHex = 0xffffff,
  hdrBoost = 1.0,
): THREE.BufferGeometry {
  const grid = new VoxelGrid();
  const limit = Math.ceil(outerR);
  for (let y = -limit; y <= limit; y++) {
    for (let x = -limit; x <= limit; x++) {
      const d = Math.hypot(x, y);
      if (d >= innerR && d <= outerR) {
        grid.set(x, y, 0, colorHex, true, hdrBoost);
      }
    }
  }
  return grid.build(voxelSize).emissive ?? new THREE.BoxGeometry(voxelSize, voxelSize, voxelSize);
}
