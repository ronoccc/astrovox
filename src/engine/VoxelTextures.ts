import * as THREE from 'three';

export interface VoxelTextureBundle {
  rockMap: THREE.CanvasTexture | null;
  rockBump: THREE.CanvasTexture | null;
  rockRoughness: THREE.CanvasTexture | null;
  crystalMap: THREE.CanvasTexture | null;
}

function hash2Periodic(x: number, y: number, period: number, seed: number): number {
  const px = ((x % period) + period) % period;
  const py = ((y % period) + period) % period;
  let h = Math.imul(px, 374761393) + Math.imul(py, 668265263) + Math.imul(seed, 1274126177);
  h = (h ^ (h >>> 13)) | 0;
  h = Math.imul(h, 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

function fade(t: number): number {
  return t * t * t * (t * (t * 6 - 15) + 10);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** 100% seamlessly tileable 2D periodic value noise on [0, period) */
function periodicNoise2D(u: number, v: number, period: number, seed: number): number {
  const x = u * period;
  const y = v * period;
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = fade(x - xi);
  const yf = fade(y - yi);

  const c00 = hash2Periodic(xi, yi, period, seed);
  const c10 = hash2Periodic(xi + 1, yi, period, seed);
  const c01 = hash2Periodic(xi, yi + 1, period, seed);
  const c11 = hash2Periodic(xi + 1, yi + 1, period, seed);

  return lerp(lerp(c00, c10, xf), lerp(c01, c11, xf), yf);
}

function periodicFbm(u: number, v: number, basePeriod: number, octaves: number, seed: number): number {
  let sum = 0;
  let amp = 0.5;
  let norm = 0;
  let period = basePeriod;
  for (let i = 0; i < octaves; i++) {
    sum += amp * periodicNoise2D(u, v, period, seed + i * 977);
    norm += amp;
    amp *= 0.5;
    period *= 2;
  }
  return sum / norm;
}

function configureTexture(tex: THREE.CanvasTexture, isSRGB: boolean): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.anisotropy = 4;
  if (isSRGB) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates seamless, borderless multi-voxel procedural textures (albedo, bump, roughness,
 * and continuous faceted crystal glow) so adjacent voxels of the same material read as
 * one cohesive geological or crystalline surface instead of repeating 1x1 squares.
 */
export function createVoxelTextures(): VoxelTextureBundle {
  if (typeof document === 'undefined') {
    return { rockMap: null, rockBump: null, rockRoughness: null, crystalMap: null };
  }

  const size = 256;

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = size;
  albedoCanvas.height = size;
  const aCtx = albedoCanvas.getContext('2d')!;
  const aImg = aCtx.createImageData(size, size);

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bCtx = bumpCanvas.getContext('2d')!;
  const bImg = bCtx.createImageData(size, size);

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rCtx = roughCanvas.getContext('2d')!;
  const rImg = rCtx.createImageData(size, size);

  const crystalCanvas = document.createElement('canvas');
  crystalCanvas.width = size;
  crystalCanvas.height = size;
  const cCtx = crystalCanvas.getContext('2d')!;
  const cImg = cCtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    const v = y / size;
    for (let x = 0; x < size; x++) {
      const u = x / size;
      const idx = (y * size + x) * 4;

      // Cohesive geological rock: broad strata + medium mineral clumps + fine grain
      const macro = periodicFbm(u, v, 4, 4, 101);
      const micro = periodicNoise2D(u, v, 32, 307);
      const ridge = 1 - Math.abs(periodicFbm(u * 1.0, v * 1.0, 6, 3, 521) * 2 - 1);

      const rockShade = Math.max(
        140,
        Math.min(255, Math.round(188 + (macro - 0.5) * 68 + (micro - 0.5) * 26 + (ridge - 0.5) * 18)),
      );
      aImg.data[idx] = rockShade;
      aImg.data[idx + 1] = rockShade;
      aImg.data[idx + 2] = rockShade;
      aImg.data[idx + 3] = 255;

      const bumpVal = Math.max(
        0,
        Math.min(255, Math.round(128 + (macro - 0.5) * 110 + (ridge - 0.5) * 70 + (micro - 0.5) * 40)),
      );
      bImg.data[idx] = bumpVal;
      bImg.data[idx + 1] = bumpVal;
      bImg.data[idx + 2] = bumpVal;
      bImg.data[idx + 3] = 255;

      const roughVal = Math.max(
        115,
        Math.min(245, Math.round(205 - (ridge - 0.5) * 55 + (micro - 0.5) * 25)),
      );
      rImg.data[idx] = roughVal;
      rImg.data[idx + 1] = roughVal;
      rImg.data[idx + 2] = roughVal;
      rImg.data[idx + 3] = 255;

      // Cohesive glowing crystal veins: continuous luminous ridges + subtle prismatic facets
      const cFlow = periodicFbm(u, v, 5, 3, 811);
      const cRidge = Math.pow(1 - Math.abs(periodicFbm(u, v, 4, 3, 947) * 2 - 1), 2.2);
      const cSparkle = periodicNoise2D(u, v, 24, 1201);
      const crystalVal = Math.max(
        175,
        Math.min(255, Math.round(202 + cFlow * 34 + cRidge * 38 + (cSparkle > 0.88 ? 22 : 0))),
      );
      cImg.data[idx] = crystalVal;
      cImg.data[idx + 1] = crystalVal;
      cImg.data[idx + 2] = crystalVal;
      cImg.data[idx + 3] = 255;
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  bCtx.putImageData(bImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);
  cCtx.putImageData(cImg, 0, 0);

  return {
    rockMap: configureTexture(new THREE.CanvasTexture(albedoCanvas), true),
    rockBump: configureTexture(new THREE.CanvasTexture(bumpCanvas), false),
    rockRoughness: configureTexture(new THREE.CanvasTexture(roughCanvas), false),
    crystalMap: configureTexture(new THREE.CanvasTexture(crystalCanvas), true),
  };
}
