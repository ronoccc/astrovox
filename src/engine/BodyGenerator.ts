import { CelestialBodyDef } from '../game/CelestialBodies';
import { fbm3D, noise3D } from './Noise';
import { MaterialId } from './VoxelConstants';

export interface GeneratedBodyStats {
  totalVoxels: number;
  coreVoxels: number;
  boundRadius: number;
}

export type VoxelSetter = (x: number, y: number, z: number, mat: MaterialId) => void;

/**
 * Procedurally populates a celestial body strictly using 1x1x1 base voxel coordinates
 * centered around (0, 0, 0).
 */
export function generateCelestialBody(
  body: CelestialBodyDef,
  rareVeinBoost: number,
  relicBoost: number,
  setVoxel: VoxelSetter,
): GeneratedBodyStats {
  const R = body.radius;
  const rInt = Math.ceil(R + 1);
  const coreR = body.coreRadius;
  const seed = body.seed;

  const veinThreshold = Math.max(0.66, 0.8 - rareVeinBoost * 0.015);
  const relicThreshold = Math.max(0.9, 0.962 - relicBoost * 0.008);

  let totalVoxels = 0;
  let coreVoxels = 0;
  const rMax = R + 1.8;
  const rMaxSq = rMax * rMax;
  const innerNoRelief = Math.max(0, R - 2.6);

  for (let y = -rInt; y <= rInt; y++) {
    const dy = y + 0.5;
    const dySq = dy * dy;
    if (dySq > rMaxSq) continue;
    for (let z = -rInt; z <= rInt; z++) {
      const dz = z + 0.5;
      const yzSq = dySq + dz * dz;
      if (yzSq > rMaxSq) continue;
      const xLim = Math.min(rInt, Math.ceil(Math.sqrt(rMaxSq - yzSq)));
      for (let x = -xLim; x <= xLim; x++) {
        const dx = x + 0.5;
        const distSq = dx * dx + yzSq;
        if (distSq > rMaxSq) continue;
        const dist = Math.sqrt(distSq);

        let effectiveR = R;
        // Special non-spherical geometric silhouettes for Apex megastructures!
        if (body.id === 'forge-prime') {
          // Brushed-steel Dyson Megacube (Chebyshev L-infinity norm blended with slight chamfer!)
          const cheb = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
          if (cheb > R * 0.84) continue;
        } else if (body.id === 'nyx-void') {
          // Sculpted geometric Void Octahedron Monolith (L1 norm!)
          const manhattan = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
          if (manhattan > R * 1.18) continue;
        } else if (dist > innerNoRelief) {
          if (body.id === 'pebble-7' || body.id === 'vesta-iv') {
            const n = fbm3D(dx * 0.24, dy * 0.24, dz * 0.24, seed, 2);
            effectiveR = R * (0.82 + n * 0.34);
          } else if (body.id === 'ceres-minor') {
            const n = fbm3D(dx * 0.16, dy * 0.16, dz * 0.16, seed, 3);
            effectiveR = R * (0.86 + n * 0.26);
          } else if (body.id === 'halley-x') {
            const n = fbm3D(dx * 0.14, dy * 0.14, dz * 0.14, seed, 3);
            effectiveR = R * (0.84 + n * 0.3);
          } else if (body.id === 'selene' || body.id === 'io-ignis') {
            const crater = noise3D(dx * 0.14, dy * 0.14, dz * 0.14, seed + 55);
            effectiveR = R + (crater < 0.24 ? -1.4 : crater > 0.78 ? 0.5 : 0);
          } else if (body.id === 'terravox' || body.id === 'aurelia') {
            const cont = fbm3D(dx * 0.08, dy * 0.08, dz * 0.08, seed, 3);
            effectiveR = R + (cont > 0.54 ? (cont - 0.54) * 3.5 : 0);
          } else if (body.id === 'sol-ignis' || body.id === 'rigel-blue') {
            const flare = noise3D(dx * 0.09, dy * 0.09, dz * 0.09, seed + 17);
            effectiveR = R + (flare - 0.5) * 2.2;
          } else if (body.id === 'aethelgard' || body.id === 'chronos-omega') {
            const rib =
              Math.abs(Math.sin(dx * 0.17)) < 0.12 ||
              Math.abs(Math.sin(dy * 0.17)) < 0.12 ||
              Math.abs(Math.sin(dz * 0.17)) < 0.12;
            effectiveR = R + (rib ? 0.9 : -0.35);
          }

          if (dist > effectiveR) continue;
        }

        let mat: MaterialId;

        if (dist <= coreR) {
          mat = MaterialId.CoreMatter;
          coreVoxels++;
        } else {
          const depthRatio = (dist - coreR) / Math.max(1, effectiveR - coreR);
          const veinNoise = noise3D(dx * 0.26, dy * 0.26, dz * 0.26, seed + 303);
          const relicNoise = noise3D(dx * 0.45, dy * 0.45, dz * 0.45, seed + 909);

          if (body.tier >= 2 && depthRatio < 0.68 && depthRatio > 0.14 && relicNoise > relicThreshold) {
            mat = MaterialId.AncientRelic;
          } else {
            mat = pickStratumMaterial(body.id, dx, dy, dz, depthRatio, veinNoise, veinThreshold, seed);
          }
        }

        setVoxel(x, y, z, mat);
        totalVoxels++;
      }
    }
  }

  let boundRadius = rInt + 1;

  // Special Feature 1: Halley-X 1x1x1 Crystal Comet Tail streaming along +X/+Z
  if (body.hasCometTail) {
    const tailLen = 28;
    boundRadius = Math.max(boundRadius, rInt + tailLen + 2);
    for (let s = Math.floor(R * 0.7); s <= rInt + tailLen; s++) {
      const progress = (s - R * 0.7) / (tailLen + R * 0.3);
      const coneR = Math.max(1.2, (1 - progress * 0.82) * (R * 0.62));
      const cInt = Math.ceil(coneR);
      for (let dy = -cInt; dy <= cInt; dy++) {
        for (let dz = -cInt; dz <= cInt; dz++) {
          const d2 = dy * dy + dz * dz;
          if (d2 > coneR * coneR) continue;
          const n = noise3D(s * 0.22, dy * 0.22, dz * 0.22, seed + 505);
          if (n < 0.36 + progress * 0.34) continue;
          const mat =
            n > 0.8 ? MaterialId.DiamondOre : n > 0.65 ? MaterialId.ExoticQuartz : MaterialId.CryoIce;
          setVoxel(s, dy, dz, mat);
          totalVoxels++;
        }
      }
    }
  }

  // Special Feature 2: Vela-09 Twin Polar Plasma Jets along +Y and -Y
  if (body.hasPolarJets) {
    const jetLen = 26;
    boundRadius = Math.max(boundRadius, rInt + jetLen + 2);
    for (const sign of [-1, 1]) {
      for (let h = Math.floor(R * 0.85); h <= rInt + jetLen; h++) {
        const progress = (h - R * 0.85) / (jetLen + R * 0.15);
        const jetR = 2.0 + progress * 4.2;
        const jInt = Math.ceil(jetR);
        const wy = sign * h;
        for (let dz = -jInt; dz <= jInt; dz++) {
          for (let dx = -jInt; dx <= jInt; dx++) {
            const distXZ = Math.sqrt(dx * dx + dz * dz);
            if (distXZ > jetR) continue;
            const swirl = noise3D(dx * 0.25, h * 0.18, dz * 0.25, seed + 888);
            if (swirl < 0.42 + progress * 0.25) continue;
            const mat =
              distXZ < jetR * 0.45
                ? MaterialId.Solarite
                : swirl > 0.72
                  ? MaterialId.ExoticQuartz
                  : MaterialId.DarkMatter;
            setVoxel(dx, wy, dz, mat);
            totalVoxels++;
          }
        }
      }
    }
  }

  // Special Feature 3: 1x1x1 Voxel Planetary Ring(s)
  if (body.hasRing && body.ringInnerRadius && body.ringOuterRadius) {
    const inner = body.ringInnerRadius;
    const outer = body.ringOuterRadius;
    const outerInt = Math.ceil(outer);
    boundRadius = Math.max(boundRadius, outerInt + 2);

    const buildRingPlane = (vertical: boolean) => {
      for (let a = -outerInt; a <= outerInt; a++) {
        for (let b = -outerInt; b <= outerInt; b++) {
          const dist2D = Math.sqrt((a + 0.5) * (a + 0.5) + (b + 0.5) * (b + 0.5));
          if (dist2D < inner || dist2D > outer) continue;

          const ringDensity = noise3D(a * 0.15, vertical ? 1.7 : 0.5, b * 0.15, seed + 707);
          const band = Math.sin(dist2D * 0.75);
          if (ringDensity < 0.45 || band < -0.52) continue;

          const wave = Math.round(Math.sin(a * 0.04) * 0.8);
          const mat =
            body.id === 'cryon-ix'
              ? ringDensity > 0.76
                ? MaterialId.ExoticQuartz
                : MaterialId.CryoIce
              : ringDensity > 0.74
                ? MaterialId.DarkMatter
                : MaterialId.DysonHull;

          if (vertical) {
            setVoxel(a, b, wave, mat);
          } else {
            setVoxel(a, wave, b, mat);
          }
          totalVoxels++;
        }
      }
    };

    buildRingPlane(false);
    if (body.hasDualRings) {
      buildRingPlane(true);
    }
  }

  return { totalVoxels, coreVoxels, boundRadius };
}

function pickStratumMaterial(
  bodyId: string,
  dx: number,
  dy: number,
  dz: number,
  depthRatio: number,
  veinNoise: number,
  veinThreshold: number,
  seed: number,
): MaterialId {
  // Support Custom Forged & Endless bodies by mapping their theme hint
  const normalizedId = bodyId.startsWith('custom-')
    ? bodyId.includes('halley-x')
      ? 'halley-x'
      : bodyId.includes('terravox')
        ? 'terravox'
        : bodyId.includes('sol-ignis')
          ? 'sol-ignis'
          : bodyId.includes('chronos-omega')
            ? 'chronos-omega'
            : 'pebble-7'
    : bodyId.startsWith('endless-')
      ? ['pebble-7', 'halley-x', 'sol-ignis', 'chronos-omega', 'terravox'][
          (parseInt(bodyId.replace('endless-', ''), 10) - 1) % 5
        ]
      : bodyId;

  switch (normalizedId) {
    case 'pebble-7': {
      const crystalNoise = noise3D(dx * 0.34, dy * 0.34, dz * 0.34, seed + 511);
      if (crystalNoise > 0.76) return MaterialId.AmethystOre;
      if (veinNoise > veinThreshold + 0.01) return MaterialId.CopperOre;
      if (veinNoise > veinThreshold - 0.08) return MaterialId.IronOre;
      return MaterialId.Regolith;
    }

    case 'vesta-iv':
      if (veinNoise > veinThreshold) return MaterialId.IronOre;
      if (depthRatio < 0.65 && veinNoise > veinThreshold - 0.14) return MaterialId.Bedrock;
      return MaterialId.Regolith;

    case 'io-ignis':
      if (veinNoise > veinThreshold) return MaterialId.GoldOre;
      if (depthRatio < 0.62 || veinNoise > veinThreshold - 0.14) return MaterialId.MagmaRock;
      return MaterialId.Basalt;

    case 'aurelia':
      if (veinNoise > veinThreshold + 0.01) return MaterialId.DiamondOre;
      if (veinNoise > veinThreshold - 0.09) return MaterialId.GoldOre;
      return depthRatio > 0.72 ? MaterialId.Silicate : MaterialId.Bedrock;

    case 'rigel-blue':
      if (veinNoise > veinThreshold - 0.02) return MaterialId.DiamondOre;
      if (depthRatio < 0.5 && veinNoise > veinThreshold - 0.1) return MaterialId.Solarite;
      return depthRatio > 0.55 ? MaterialId.CryoIce : MaterialId.ExoticQuartz;

    case 'forge-prime': {
      const seam = ((Math.floor(dx / 6) + Math.floor(dy / 6) + Math.floor(dz / 6)) & 1) === 0;
      if (veinNoise > veinThreshold - 0.02) return MaterialId.Solarite;
      if (depthRatio < 0.45 && veinNoise > veinThreshold - 0.12) return MaterialId.TitaniumOre;
      return seam ? MaterialId.DysonHull : MaterialId.Bedrock;
    }

    case 'nyx-void':
      if (veinNoise > veinThreshold - 0.03) return MaterialId.DarkMatter;
      if (depthRatio < 0.55 && veinNoise > veinThreshold - 0.12) return MaterialId.ExoticQuartz;
      return MaterialId.Basalt;

    case 'ceres-minor':
      if (veinNoise > veinThreshold - 0.02) return MaterialId.CopperOre;
      if (depthRatio < 0.48 && veinNoise > veinThreshold - 0.11) return MaterialId.IronOre;
      return depthRatio > 0.78 ? MaterialId.Regolith : MaterialId.Silicate;

    case 'halley-x':
      if (veinNoise > veinThreshold - 0.04) return MaterialId.DiamondOre;
      if (depthRatio < 0.5 && veinNoise > veinThreshold - 0.12) return MaterialId.ExoticQuartz;
      return depthRatio > 0.55 ? MaterialId.CryoIce : MaterialId.Permafrost;

    case 'selene':
      if (depthRatio < 0.65 && veinNoise > veinThreshold - 0.02) return MaterialId.TitaniumOre;
      if (depthRatio > 0.72) return MaterialId.LunarDust;
      return MaterialId.Basalt;

    case 'terravox': {
      if (depthRatio > 0.86) {
        const cont = fbm3D(dx * 0.08, dy * 0.08, dz * 0.08, seed, 3);
        return cont > 0.52 ? MaterialId.VerdantCrust : MaterialId.OceanWater;
      }
      if (depthRatio > 0.42) {
        if (veinNoise > veinThreshold) return MaterialId.GoldOre;
        return MaterialId.Bedrock;
      }
      if (veinNoise > veinThreshold) return MaterialId.DiamondOre;
      return MaterialId.MagmaRock;
    }

    case 'vela-09':
      if (veinNoise > veinThreshold - 0.04) return MaterialId.DarkMatter;
      if (depthRatio > 0.6) return MaterialId.ExoticQuartz;
      return depthRatio > 0.3 ? MaterialId.Permafrost : MaterialId.Solarite;

    case 'cryon-ix':
      if (depthRatio > 0.65) {
        if (veinNoise > veinThreshold + 0.02) return MaterialId.DiamondOre;
        return MaterialId.CryoIce;
      }
      if (veinNoise > veinThreshold - 0.03) return MaterialId.ExoticQuartz;
      return MaterialId.Permafrost;

    case 'sol-ignis':
      if (depthRatio < 0.55 && veinNoise > veinThreshold - 0.04) return MaterialId.Solarite;
      if (depthRatio > 0.55) return MaterialId.SolarPlasma;
      return MaterialId.MagmaRock;

    case 'aethelgard':
    case 'chronos-omega':
    default: {
      if (depthRatio > 0.85) {
        const panel = ((Math.floor(dx / 5) + Math.floor(dy / 5) + Math.floor(dz / 5)) & 1) === 0;
        return panel ? MaterialId.DysonHull : MaterialId.Solarite;
      }
      if (veinNoise > veinThreshold - 0.05) return MaterialId.DarkMatter;
      if (depthRatio > 0.42) return MaterialId.SolarPlasma;
      return MaterialId.DysonHull;
    }
  }
}
