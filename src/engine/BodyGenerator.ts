import { BodyBiomeOverlay, CelestialBodyDef } from '../game/CelestialBodies';
import { fbm3D, mulberry32, noise3D } from './Noise';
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

  const effectiveRareVeinBoost = rareVeinBoost + (body.rareVeinBonus ?? 0);
  const veinThreshold = Math.max(0.62, 0.8 - effectiveRareVeinBoost * 0.015);
  const relicThreshold = Math.max(0.9, 0.962 - relicBoost * 0.008);
  const morph = body.morphology ?? 'sphere';
  const biome: BodyBiomeOverlay = body.biomeOverlay ?? 'native';
  const rand = mulberry32(seed ^ 0x9e3779b9);

  // Pre-compute deterministic surface craters for 'cratered' morphology
  const craters: { cx: number; cy: number; cz: number; cr: number }[] = [];
  if (morph === 'cratered') {
    const numCraters = 5 + (seed % 4);
    for (let i = 0; i < numCraters; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      craters.push({
        cx: s * Math.cos(th) * R,
        cy: u * R,
        cz: s * Math.sin(th) * R,
        cr: R * (0.24 + rand() * 0.22),
      });
    }
  }

  let totalVoxels = 0;
  let coreVoxels = 0;
  const rMax = R + (morph === 'twin_lobe' || morph === 'oblate' ? R * 0.25 + 2 : 1.8);
  const rMaxSq = rMax * rMax;
  const rLoop = Math.ceil(rMax);
  const innerNoRelief = Math.max(0, R - 2.6);

  for (let y = -rLoop; y <= rLoop; y++) {
    const dy = y + 0.5;
    const dySq = dy * dy;
    if (dySq > rMaxSq) continue;
    for (let z = -rLoop; z <= rLoop; z++) {
      const dz = z + 0.5;
      const yzSq = dySq + dz * dz;
      if (yzSq > rMaxSq) continue;
      const xLim = Math.min(rLoop, Math.ceil(Math.sqrt(rMaxSq - yzSq)));
      for (let x = -xLim; x <= xLim; x++) {
        const dx = x + 0.5;
        const distSq = dx * dx + yzSq;
        if (distSq > rMaxSq) continue;
        const dist = Math.sqrt(distSq);

        // Always keep the glowing planetary core intact
        let isCore = dist <= coreR;
        let effectiveR = R;
        let isGeodeWall = false;

        if (!isCore) {
          // 1. Apply Procedural 3D Morphology Silhouette
          if (body.id === 'forge-prime') {
            const cheb = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
            if (cheb > R * 0.84) continue;
          } else if (body.id === 'nyx-void' || morph === 'faceted') {
            const manhattan = Math.abs(dx) + Math.abs(dy) + Math.abs(dz);
            if (manhattan > R * 1.24 || dist > R * 1.05) continue;
          } else if (morph === 'oblate') {
            const obDist = Math.sqrt(dx * dx * 0.8 + dy * dy * 1.65 + dz * dz * 0.8);
            if (obDist > R) continue;
          } else if (morph === 'twin_lobe') {
            const off = R * 0.44;
            const lobeR = R * 0.7;
            const dA = Math.sqrt((dx - off) * (dx - off) + dy * dy + dz * dz);
            const dB = Math.sqrt((dx + off) * (dx + off) + dy * dy + dz * dz);
            const neck = Math.sqrt(dy * dy + dz * dz);
            const inBridge = Math.abs(dx) <= off && neck <= R * 0.34;
            if (dA > lobeR && dB > lobeR && !inBridge) continue;
          } else if (morph === 'hollow_geode') {
            if (dist > R) continue;
            // Carve a hollow crystal-lined cavern between core and outer shell!
            const cavernOuter = R * 0.66;
            const cavernInner = coreR + 1.5;
            if (dist < cavernOuter && dist > cavernInner) {
              // Leave a couple natural stone pillars connecting core to shell
              const pillar = Math.abs(dx) < 1.2 && Math.abs(dz) < 1.2;
              if (!pillar) continue;
            }
            if (dist >= cavernOuter && dist <= cavernOuter + 1.8) {
              isGeodeWall = true;
            }
          } else if (morph === 'fissured') {
            if (dist > R) continue;
            // Deep winding equatorial/diagonal tectonic rift canyon!
            const riftWave = Math.sin(dx * 0.16 + seed) * (R * 0.16) + Math.cos(dz * 0.14) * (R * 0.12);
            const riftDist = Math.abs(dy - riftWave);
            if (dist > coreR + 1.6 && riftDist < Math.max(1.2, R * 0.12)) {
              continue;
            }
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

          // Scooped impact craters for 'cratered' morphology
          if (morph === 'cratered' && dist > coreR + 1.5) {
            let scooped = false;
            for (const c of craters) {
              const cd = Math.hypot(dx - c.cx, dy - c.cy, dz - c.cz);
              if (cd < c.cr) {
                scooped = true;
                break;
              }
            }
            if (scooped) continue;
          }
        }

        let mat: MaterialId;

        if (isCore) {
          mat = MaterialId.CoreMatter;
          coreVoxels++;
        } else if (isGeodeWall) {
          mat = biome === 'emerald_spire' ? MaterialId.CopperOre : MaterialId.AmethystOre;
        } else {
          const depthRatio = (dist - coreR) / Math.max(1, effectiveR - coreR);
          const veinNoise = noise3D(dx * 0.26, dy * 0.26, dz * 0.26, seed + 303);
          const relicNoise = noise3D(dx * 0.45, dy * 0.45, dz * 0.45, seed + 909);

          // Scale-normalized spherical macro-geography (continents, bands, tectonic rifts, polar caps)
          const invR = 1 / Math.max(1, R);
          const nx = dx * invR;
          const ny = dy * invR;
          const nz = dz * invR;
          const macro = fbm3D(nx * 2.3, ny * 2.3, nz * 2.3, seed + 17, 2);
          const rift = Math.abs(noise3D(nx * 4.0, ny * 4.0, nz * 4.0, seed + 73) - 0.5);

          if (body.tier >= 2 && depthRatio < 0.68 && depthRatio > 0.14 && relicNoise > relicThreshold) {
            mat = MaterialId.AncientRelic;
          } else {
            mat = pickStratumMaterial(
              body.id,
              dx,
              dy,
              dz,
              ny,
              macro,
              rift,
              depthRatio,
              veinNoise,
              veinThreshold,
              seed,
            );
            if (biome !== 'native') {
              mat = applyBiomeOverlay(mat, biome, macro, rift, veinNoise, depthRatio);
            }
          }
        }

        setVoxel(x, y, z, mat);
        totalVoxels++;
      }
    }
  }

  let boundRadius = rLoop + 1;

  // Crystal Spires protruding outward for 'spired' morphology!
  if (morph === 'spired') {
    const spireCount = 7 + (seed % 5);
    const spireLen = Math.max(3, Math.round(R * 0.42));
    boundRadius = Math.max(boundRadius, Math.ceil(R + spireLen + 2));
    const spireMat =
      biome === 'emerald_spire'
        ? MaterialId.CopperOre
        : biome === 'obsidian_ember'
          ? MaterialId.IronOre
          : biome === 'cryo_glacier'
            ? MaterialId.CryoIce
            : MaterialId.AmethystOre;

    for (let i = 0; i < spireCount; i++) {
      const u = rand() * 2 - 1;
      const th = rand() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const nx = s * Math.cos(th);
      const ny = u;
      const nz = s * Math.sin(th);

      for (let step = 0; step <= spireLen; step++) {
        const t = step / spireLen;
        const rad = Math.max(0.6, (1 - t) * Math.max(1.2, R * 0.16));
        const cx = nx * (R * 0.88 + step);
        const cy = ny * (R * 0.88 + step);
        const cz = nz * (R * 0.88 + step);
        const rC = Math.ceil(rad);
        for (let oy = -rC; oy <= rC; oy++) {
          for (let oz = -rC; oz <= rC; oz++) {
            for (let ox = -rC; ox <= rC; ox++) {
              if (ox * ox + oy * oy + oz * oz <= rad * rad) {
                setVoxel(Math.round(cx + ox), Math.round(cy + oy), Math.round(cz + oz), spireMat);
                totalVoxels++;
              }
            }
          }
        }
      }
    }
  }

  // Orbiting harvestable 1x1x1 Voxel Moonlets!
  if (body.moonletCount && body.moonletCount > 0) {
    const moonDist = R + Math.max(6, Math.round(R * 0.35));
    const moonR = Math.max(2.2, Math.min(4.8, R * 0.16));
    const mInt = Math.ceil(moonR);
    boundRadius = Math.max(boundRadius, Math.ceil(moonDist + moonR + 2));

    for (let m = 0; m < body.moonletCount; m++) {
      const angle = (seed % 6) + m * Math.PI * 1.15;
      const mx = Math.round(Math.cos(angle) * moonDist);
      const my = Math.round((m % 2 === 0 ? 1 : -1) * R * 0.25);
      const mz = Math.round(Math.sin(angle) * moonDist);

      for (let dy = -mInt; dy <= mInt; dy++) {
        for (let dz = -mInt; dz <= mInt; dz++) {
          for (let dx = -mInt; dx <= mInt; dx++) {
            const d = Math.hypot(dx, dy, dz);
            if (d > moonR) continue;
            const mat =
              d < moonR * 0.48
                ? MaterialId.AmethystOre
                : (dx + dy + dz) % 5 === 0
                  ? MaterialId.IronOre
                  : MaterialId.Basalt;
            setVoxel(mx + dx, my + dy, mz + dz, mat);
            totalVoxels++;
          }
        }
      }
    }
  }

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

          const tilt = body.ringTilt ?? 0;
          const wave = Math.round(Math.sin(a * 0.04) * 0.8 + b * Math.sin(tilt));
          const mat =
            body.tier <= 4
              ? ringDensity > 0.74
                ? MaterialId.CopperOre
                : MaterialId.Silicate
              : body.tier <= 8
                ? ringDensity > 0.74
                  ? MaterialId.GoldOre
                  : MaterialId.Silicate
                : body.tier <= 12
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

function applyBiomeOverlay(
  baseMat: MaterialId,
  biome: BodyBiomeOverlay,
  macro: number,
  rift: number,
  veinNoise: number,
  depthRatio: number,
): MaterialId {
  switch (biome) {
    case 'obsidian_ember':
      if (depthRatio > 0.82 && rift < 0.065) return MaterialId.MagmaRock;
      if (depthRatio > 0.8 && macro < 0.42) return MaterialId.Basalt;
      if (veinNoise > 0.72) return MaterialId.IronOre;
      return baseMat;
    case 'amethyst_geode':
      if (depthRatio > 0.82 && rift < 0.075) return MaterialId.AmethystOre;
      if (veinNoise > 0.7) return MaterialId.AmethystOre;
      return baseMat;
    case 'emerald_spire':
      if (depthRatio > 0.82 && rift < 0.075) return MaterialId.CopperOre;
      if (veinNoise > 0.71) return MaterialId.CopperOre;
      return baseMat;
    case 'cryo_glacier':
      if (depthRatio > 0.8 && macro > 0.54) return MaterialId.CryoIce;
      return baseMat;
    case 'gilded_alloy':
      if (depthRatio > 0.82 && rift < 0.06) return MaterialId.GoldOre;
      if (depthRatio > 0.76 && macro > 0.58) return MaterialId.Bedrock;
      return baseMat;
    default:
      return baseMat;
  }
}

function pickStratumMaterial(
  bodyId: string,
  dx: number,
  dy: number,
  dz: number,
  ny: number,
  macro: number,
  rift: number,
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

  const lat = Math.abs(ny);

  switch (normalizedId) {
    case 'pebble-7': {
      const crystalNoise = noise3D(dx * 0.34, dy * 0.34, dz * 0.34, seed + 511);
      if (crystalNoise > 0.75) return MaterialId.AmethystOre;
      if (veinNoise > veinThreshold + 0.01) return MaterialId.CopperOre;
      if (veinNoise > veinThreshold - 0.08) return MaterialId.IronOre;
      return macro < 0.35 ? MaterialId.Silicate : MaterialId.Regolith;
    }

    case 'vesta-iv':
      if (depthRatio > 0.84 && rift < 0.065) return MaterialId.IronOre;
      if (veinNoise > veinThreshold) return MaterialId.IronOre;
      if (depthRatio > 0.82) return macro < 0.46 ? MaterialId.Basalt : MaterialId.Regolith;
      if (depthRatio < 0.65 && veinNoise > veinThreshold - 0.14) return MaterialId.Bedrock;
      return MaterialId.Regolith;

    case 'io-ignis':
      // Dark volcanic basalt plates torn open by glowing magma rifts & sulfur-gold calderas
      if (depthRatio > 0.76) {
        if (rift < 0.085) return MaterialId.MagmaRock;
        if (macro > 0.64) return MaterialId.GoldOre;
        return macro < 0.38 ? MaterialId.Bedrock : MaterialId.Basalt;
      }
      if (veinNoise > veinThreshold) return MaterialId.GoldOre;
      return depthRatio < 0.58 ? MaterialId.MagmaRock : MaterialId.Basalt;

    case 'aurelia':
      // Gilded silicate dunes, dark bedrock canyons, and exposed gold/diamond rifts
      if (depthRatio > 0.82) {
        if (rift < 0.06) return MaterialId.GoldOre;
        if (macro < 0.42) return MaterialId.Bedrock;
        if (macro > 0.68) return MaterialId.DiamondOre;
        return MaterialId.Silicate;
      }
      if (veinNoise > veinThreshold + 0.01) return MaterialId.DiamondOre;
      if (veinNoise > veinThreshold - 0.09) return MaterialId.GoldOre;
      return depthRatio > 0.6 ? MaterialId.Silicate : MaterialId.Bedrock;

    case 'rigel-blue': {
      // Banded sapphire ice giant with equatorial diamond storm bands and solarite polar auroras
      const band = Math.sin(ny * 9.5 + macro * 3.2);
      if (depthRatio > 0.78) {
        if (lat > 0.82) return MaterialId.Solarite;
        if (rift < 0.055) return MaterialId.DiamondOre;
        if (band > 0.45) return MaterialId.CryoIce;
        if (band < -0.45) return MaterialId.Permafrost;
        return MaterialId.ExoticQuartz;
      }
      if (veinNoise > veinThreshold - 0.02) return MaterialId.DiamondOre;
      if (depthRatio < 0.5 && veinNoise > veinThreshold - 0.1) return MaterialId.Solarite;
      return depthRatio > 0.55 ? MaterialId.CryoIce : MaterialId.ExoticQuartz;
    }

    case 'forge-prime': {
      const seam = ((Math.floor(dx / 6) + Math.floor(dy / 6) + Math.floor(dz / 6)) & 1) === 0;
      const conduit = Math.abs(dx % 12) <= 1 || Math.abs(dy % 12) <= 1 || Math.abs(dz % 12) <= 1;
      if (depthRatio > 0.84 && conduit) return MaterialId.Solarite;
      if (veinNoise > veinThreshold - 0.02) return MaterialId.Solarite;
      if (depthRatio < 0.45 && veinNoise > veinThreshold - 0.12) return MaterialId.TitaniumOre;
      return seam ? MaterialId.DysonHull : MaterialId.Bedrock;
    }

    case 'nyx-void':
      if (depthRatio > 0.82) {
        if (rift < 0.075) return MaterialId.ExoticQuartz;
        return macro > 0.52 ? MaterialId.DarkMatter : MaterialId.Basalt;
      }
      if (veinNoise > veinThreshold - 0.03) return MaterialId.DarkMatter;
      if (depthRatio < 0.55 && veinNoise > veinThreshold - 0.12) return MaterialId.ExoticQuartz;
      return MaterialId.Basalt;

    case 'ceres-minor':
      if (depthRatio > 0.82) {
        if (rift < 0.06) return MaterialId.CopperOre;
        if (lat > 0.78) return MaterialId.CryoIce;
        return macro < 0.48 ? MaterialId.Basalt : MaterialId.Regolith;
      }
      if (veinNoise > veinThreshold - 0.02) return MaterialId.CopperOre;
      if (depthRatio < 0.48 && veinNoise > veinThreshold - 0.11) return MaterialId.IronOre;
      return depthRatio > 0.72 ? MaterialId.Regolith : MaterialId.Silicate;

    case 'halley-x':
      if (depthRatio > 0.8) {
        if (rift < 0.075) return MaterialId.DiamondOre;
        return macro > 0.48 ? MaterialId.CryoIce : MaterialId.Permafrost;
      }
      if (veinNoise > veinThreshold - 0.04) return MaterialId.DiamondOre;
      if (depthRatio < 0.5 && veinNoise > veinThreshold - 0.12) return MaterialId.ExoticQuartz;
      return depthRatio > 0.55 ? MaterialId.CryoIce : MaterialId.Permafrost;

    case 'selene':
      // Pale lunar highlands contrasting with huge dark basalt maria (seas) & titanium crater streaks
      if (depthRatio > 0.8) {
        if (rift < 0.05) return MaterialId.TitaniumOre;
        return macro < 0.45 ? MaterialId.Basalt : MaterialId.LunarDust;
      }
      if (depthRatio < 0.65 && veinNoise > veinThreshold - 0.02) return MaterialId.TitaniumOre;
      return MaterialId.Basalt;

    case 'terravox': {
      if (depthRatio > 0.86) {
        if (lat > 0.78 + (macro - 0.5) * 0.12) return MaterialId.CryoIce;
        if (macro > 0.64) return MaterialId.Basalt;
        return macro > 0.47 ? MaterialId.VerdantCrust : MaterialId.OceanWater;
      }
      if (depthRatio > 0.42) {
        if (veinNoise > veinThreshold) return MaterialId.GoldOre;
        return MaterialId.Bedrock;
      }
      if (veinNoise > veinThreshold) return MaterialId.DiamondOre;
      return MaterialId.MagmaRock;
    }

    case 'vela-09':
      if (depthRatio > 0.8) {
        if (lat > 0.84) return MaterialId.Solarite;
        if (rift < 0.08) return MaterialId.ExoticQuartz;
        return macro < 0.52 ? MaterialId.DarkMatter : MaterialId.Permafrost;
      }
      if (veinNoise > veinThreshold - 0.04) return MaterialId.DarkMatter;
      if (depthRatio > 0.6) return MaterialId.ExoticQuartz;
      return depthRatio > 0.3 ? MaterialId.Permafrost : MaterialId.Solarite;

    case 'cryon-ix': {
      // Sweeping Jupiter/Neptune-style latitude storm bands + swirling diamond storm eyes
      const band = Math.sin(ny * 12.0 + macro * 3.8);
      if (depthRatio > 0.78) {
        if (macro > 0.72) return MaterialId.DiamondOre;
        if (band > 0.35) return MaterialId.CryoIce;
        if (band < -0.35) return MaterialId.Permafrost;
        return MaterialId.ExoticQuartz;
      }
      if (depthRatio > 0.65) {
        if (veinNoise > veinThreshold + 0.02) return MaterialId.DiamondOre;
        return MaterialId.CryoIce;
      }
      if (veinNoise > veinThreshold - 0.03) return MaterialId.ExoticQuartz;
      return MaterialId.Permafrost;
    }

    case 'sol-ignis': {
      // Convective stellar photosphere: dark magnetic sunspots, sweeping golden coronal arcs, and molten magma belts
      const band = Math.sin(ny * 7.5 + macro * 4.2);
      if (depthRatio > 0.78) {
        if (macro < 0.34) return MaterialId.Basalt; // Dark magnetic sunspots!
        if (rift < 0.075 || macro > 0.68) return MaterialId.Solarite; // Blazing golden solar flares/arcs!
        return band > 0.15 ? MaterialId.SolarPlasma : MaterialId.MagmaRock;
      }
      if (depthRatio < 0.55 && veinNoise > veinThreshold - 0.04) return MaterialId.Solarite;
      if (depthRatio > 0.55) return MaterialId.SolarPlasma;
      return MaterialId.MagmaRock;
    }

    case 'aethelgard':
    case 'chronos-omega':
    default: {
      if (depthRatio > 0.85) {
        const panel = ((Math.floor(dx / 8) + Math.floor(dy / 8) + Math.floor(dz / 8)) & 1) === 0;
        if (rift < 0.065) return MaterialId.ExoticQuartz;
        if (lat > 0.82) return MaterialId.Solarite;
        return panel ? MaterialId.DysonHull : MaterialId.DarkMatter;
      }
      if (veinNoise > veinThreshold - 0.05) return MaterialId.DarkMatter;
      if (depthRatio > 0.42) return MaterialId.SolarPlasma;
      return MaterialId.DysonHull;
    }
  }
}
