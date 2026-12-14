import * as THREE from 'three';
import { VoxelShaderGroup } from './VoxelConstants';

/**
 * Shared 3D procedural GLSL math library:
 * - Fast 3D hash, 3D value noise, 3D FBM
 * - True 3D Voronoi (f1 distance, f2-f1 fissure edge, cellId) so cracks & ore pockets wrap
 *   seamlessly around 90-degree voxel corners in 3D world space!
 * - Smooth normal-bent chamfer bevels along 1x1x1 voxel edges.
 */
const GLSL_NOISE_LIB = /* glsl */ `
varying vec3 vVoxelPos;
varying vec3 vVoxelFaceNormal;
varying vec3 vWorldViewPos;
varying float vVoxelAO;

vec3 hash33(vec3 p) {
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453123);
}

float hash31(vec3 p) {
  return fract(sin(dot(p, vec3(127.1, 311.7, 74.7))) * 43758.5453123);
}

float noise3(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);

  float n000 = hash31(i + vec3(0.0, 0.0, 0.0));
  float n100 = hash31(i + vec3(1.0, 0.0, 0.0));
  float n010 = hash31(i + vec3(0.0, 1.0, 0.0));
  float n110 = hash31(i + vec3(1.0, 1.0, 0.0));
  float n001 = hash31(i + vec3(0.0, 0.0, 1.0));
  float n101 = hash31(i + vec3(1.0, 0.0, 1.0));
  float n011 = hash31(i + vec3(0.0, 1.0, 1.0));
  float n111 = hash31(i + vec3(1.0, 1.0, 1.0));

  float nx00 = mix(n000, n100, f.x);
  float nx10 = mix(n010, n110, f.x);
  float nx01 = mix(n001, n101, f.x);
  float nx11 = mix(n011, n111, f.x);

  float nxy0 = mix(nx00, nx10, f.y);
  float nxy1 = mix(nx01, nx11, f.y);

  return mix(nxy0, nxy1, f.z);
}

float fbm3(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * noise3(p);
    p = p * 2.03 + vec3(17.1, 31.7, 11.3);
    a *= 0.5;
  }
  return v;
}

// Returns vec3(f1, edge = f2 - f1, cellId)
vec3 voronoi3(vec3 x) {
  vec3 n = floor(x);
  vec3 f = fract(x);
  float d1 = 8.0;
  float d2 = 8.0;
  float cid = 0.0;

  for (int k = -1; k <= 1; k++) {
    for (int j = -1; j <= 1; j++) {
      for (int i = -1; i <= 1; i++) {
        vec3 g = vec3(float(i), float(j), float(k));
        vec3 o = hash33(n + g);
        vec3 r = g + o - f;
        float d = dot(r, r);
        if (d < d1) {
          d2 = d1;
          d1 = d;
          cid = o.x;
        } else if (d < d2) {
          d2 = d;
        }
      }
    }
  }
  return vec3(sqrt(d1), sqrt(d2) - sqrt(d1), cid);
}

// Soft normal-bent chamfer bevel near 1x1x1 voxel edges (zero dark outlines)
vec3 applyVoxelBevel(vec3 curNormal, vec3 worldPos, vec3 faceNormal, float width, float strength) {
  vec3 cell = fract(worldPos);
  vec3 edgeMask = 1.0 - abs(faceNormal);
  vec3 lo = 1.0 - smoothstep(0.0, width, cell);
  vec3 hi = smoothstep(1.0 - width, 1.0, cell);
  vec3 bevelObj = (hi - lo) * edgeMask * strength;
  float w = clamp(length(bevelObj), 0.0, 0.42);
  if (w < 0.001) return curNormal;
  vec3 bevelView = normalize((viewMatrix * vec4(bevelObj, 0.0)).xyz);
  return normalize(mix(curNormal, bevelView, w));
}
`;

function injectBaseVertex(shader: THREE.WebGLProgramParametersWithUniforms): void {
  shader.vertexShader = shader.vertexShader
    .replace(
      '#include <common>',
      `#include <common>
      attribute float aAO;
      varying vec3 vVoxelPos;
      varying vec3 vVoxelFaceNormal;
      varying vec3 vWorldViewPos;
      varying float vVoxelAO;`,
    )
    .replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vVoxelPos = position;
      vVoxelFaceNormal = normal;
      vVoxelAO = aAO;
      vec4 wp = modelMatrix * vec4(position, 1.0);
      vWorldViewPos = cameraPosition - wp.xyz;`,
    );

  shader.fragmentShader = shader.fragmentShader.replace(
    '#include <common>',
    `#include <common>
    ${GLSL_NOISE_LIB}`,
  );
}

/**
 * Creates all 6 pure 3D procedural GLSL PBR materials (zero external textures,
 * seamless 3D corner-wrapping cracks/pockets, and 4-step 3D volumetric crystal raymarching).
 */
export function createProceduralVoxelMaterials(): Record<VoxelShaderGroup, THREE.MeshStandardMaterial> {
  // 1. CHIPPED MATTE BASALT STONE
  const stone = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.94,
    metalness: 0.04,
    envMapIntensity: 0.25,
  });
  stone.onBeforeCompile = (shader) => {
    injectBaseVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 p = vVoxelPos;
          float nMacro = fbm3(p * 0.65);
          float nFine = noise3(p * 3.8);
          vec3 vChip = voronoi3(p * 1.45);
          float edgeChip = smoothstep(0.0, 0.16, vChip.y);
          // Subtle chipped stone shade variation wrapping continuously in 3D
          float shade = 0.68 + nMacro * 0.38 + (nFine - 0.5) * 0.14 - (1.0 - edgeChip) * 0.16;
          diffuseColor.rgb *= shade;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Chipped rock bevel + gentle 3D stone surface relief (calm, zero flicker)
          float chipW = 0.09 + noise3(vVoxelPos * 4.5) * 0.05;
          normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, chipW, 0.32);
          vec3 g = vec3(
            noise3(vVoxelPos * 2.8 + vec3(0.08, 0.0, 0.0)) - noise3(vVoxelPos * 2.8 - vec3(0.08, 0.0, 0.0)),
            noise3(vVoxelPos * 2.8 + vec3(0.0, 0.08, 0.0)) - noise3(vVoxelPos * 2.8 - vec3(0.0, 0.08, 0.0)),
            noise3(vVoxelPos * 2.8 + vec3(0.0, 0.0, 0.08)) - noise3(vVoxelPos * 2.8 - vec3(0.0, 0.0, 0.08))
          );
          vec3 gView = (viewMatrix * vec4(g, 0.0)).xyz;
          normal = normalize(normal - gView * 0.38);
        }`,
      );
  };

  // 2. BRUSHED AEROSPACE METAL
  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.28,
    metalness: 0.9,
    envMapIntensity: 1.25,
  });
  metal.onBeforeCompile = (shader) => {
    injectBaseVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Fine directional brushed metal streaks + subtle corner bevel brightening
          float brush = noise3(vec3(vVoxelPos.x * 2.0, vVoxelPos.y * 18.0, vVoxelPos.z * 2.0));
          float panel = fbm3(vVoxelPos * 0.5);
          diffuseColor.rgb *= 0.86 + brush * 0.18 + (panel - 0.5) * 0.1;
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float brushR = noise3(vec3(vVoxelPos.x * 2.0, vVoxelPos.y * 22.0, vVoxelPos.z * 2.0));
          roughnessFactor = clamp(0.22 + brushR * 0.16, 0.18, 0.42);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.095, 0.42);`,
      );
  };

  // 3. CRACKED MOLTEN MAGMA (3D Voronoi Lava Fissures Wrapping Around Corners!)
  const magma = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.05,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.25,
    envMapIntensity: 0.2,
    toneMapped: false,
  });
  magma.onBeforeCompile = (shader) => {
    injectBaseVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#if defined( USE_COLOR )
          // Dark charred volcanic crust plates with full voxel crevice AO
          float rockN = fbm3(vVoxelPos * 1.4);
          diffuseColor.rgb = vec3(0.09 + rockN * 0.08, 0.08 + rockN * 0.07, 0.085 + rockN * 0.07) * vVoxelAO;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.08, 0.26);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float viewDist = length(vWorldViewPos);
          // Smoothly blend from fine per-voxel cracks up close to broad continental lava rivers from orbit (eliminates TV-static aliasing!)
          float farBlend = smoothstep(38.0, 145.0, viewDist);

          vec3 warp = vec3(fbm3(vVoxelPos * 1.4), fbm3(vVoxelPos * 1.4 + 7.3), fbm3(vVoxelPos * 1.4 + 13.7));
          vec3 vorFine = voronoi3(vVoxelPos * 0.95 + (warp - 0.5) * 0.35);
          float crackFine = 1.0 - smoothstep(0.03, 0.17, vorFine.y);
          float hotFine = 1.0 - smoothstep(0.0, 0.07, vorFine.y);

          vec3 warpMacro = vec3(fbm3(vVoxelPos * 0.16), fbm3(vVoxelPos * 0.16 + 5.1), fbm3(vVoxelPos * 0.16 + 9.4));
          vec3 vorMacro = voronoi3(vVoxelPos * 0.14 + (warpMacro - 0.5) * 0.45);
          float crackMacro = 1.0 - smoothstep(0.04, 0.22, vorMacro.y);
          float hotMacro = 1.0 - smoothstep(0.0, 0.09, vorMacro.y);

          float crack = mix(crackFine, crackMacro, farBlend);
          float hotCenter = mix(hotFine, hotMacro, farBlend);
          // Subtle ambient magma glow on broad convective patches when viewed from far orbit
          float plateGlow = fbm3(vVoxelPos * 0.09) * 0.28 * farBlend;

          vec3 lavaHue = mix(vColor.rgb, vec3(1.0, 0.94, 0.65), hotCenter * 0.72);
          totalEmissiveRadiance *= lavaHue * (crack * 1.28 + hotCenter * 0.62 + plateGlow);
        }`,
      );
  };

  // 4. ORE-IN-ROCK (3D Dark Volcanic Stone Studded with Embedded Glowing Crystal Pockets!)
  const oreRock = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.92,
    metalness: 0.06,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.2,
    envMapIntensity: 0.22,
    toneMapped: false,
  });
  oreRock.onBeforeCompile = (shader) => {
    injectBaseVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#if defined( USE_COLOR )
          float rNoise = fbm3(vVoxelPos * 1.5);
          diffuseColor.rgb = vec3(0.11 + rNoise * 0.11, 0.12 + rNoise * 0.11, 0.14 + rNoise * 0.12) * vVoxelAO;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.08, 0.26);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 warp = vec3(noise3(vVoxelPos * 2.5), noise3(vVoxelPos * 2.5 + 5.1), noise3(vVoxelPos * 2.5 + 9.4));
          vec3 vor = voronoi3(vVoxelPos * 1.45 + (warp - 0.5) * 0.28);
          // Isolated glowing mineral pockets nestled inside dark stone cells
          float hasOre = step(0.32, vor.z);
          float pocket = hasOre * (1.0 - smoothstep(0.16, 0.34, vor.x));
          float coreHot = hasOre * (1.0 - smoothstep(0.0, 0.16, vor.x));
          vec3 oreGlow = mix(vColor.rgb, vec3(0.92, 1.0, 1.0), coreHot * 0.55);
          totalEmissiveRadiance *= oreGlow * (pocket * 1.25 + coreHot * 0.65);
        }`,
      );
  };

  // 5. VOLUMETRIC AMETHYST CRYSTAL (4-Step 3D Interior Raymarching + Glass Fresnel Rim!)
  const crystal = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.18,
    metalness: 0.04,
    clearcoat: 0.85,
    clearcoatRoughness: 0.16,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.92,
    envMapIntensity: 0.85,
    toneMapped: false,
  });
  crystal.onBeforeCompile = (shader) => {
    injectBaseVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Rich deep jewel surface tint so interior glowing planes stand out with high contrast
          diffuseColor.rgb *= 0.42;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.1, 0.38);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 rayDir = -normalize(vWorldViewPos);
          vec3 viewDir = normalize(vViewPosition);
          float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0), 2.4);

          // 4-step 3D volumetric raymarch INSIDE the crystal block!
          float innerAccum = 0.0;
          float facetAccum = 0.0;
          for (int stepIdx = 1; stepIdx <= 4; stepIdx++) {
            float d = float(stepIdx) * 0.22;
            vec3 sp = vVoxelPos + rayDir * d;
            vec3 cv = voronoi3(sp * 1.55);
            float cloud = fbm3(sp * 1.4);
            // Bright crystalline internal fracture planes + glowing nebula heart
            float plane = 1.0 - smoothstep(0.0, 0.14, cv.y);
            float weight = 1.0 - float(stepIdx) * 0.17;
            innerAccum += pow(cloud, 1.6) * weight;
            facetAccum += plane * weight * 0.55;
          }

          vec3 deepHue = vColor.rgb;
          vec3 hotCore = mix(vColor.rgb, vec3(1.0, 0.95, 1.0), 0.62);
          vec3 volColor = deepHue * (0.28 + innerAccum * 0.72) + hotCore * (facetAccum * 0.55 + fresnel * 0.48);
          totalEmissiveRadiance *= volColor;
        }`,
      );
  };

  // 6. VOLUMETRIC STARRY EMERALD GEM (4-Step 3D Interior Nebula + Suspended 3D Starlight!)
  const gem = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.16,
    metalness: 0.05,
    clearcoat: 0.9,
    clearcoatRoughness: 0.14,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.95,
    envMapIntensity: 0.85,
    toneMapped: false,
  });
  gem.onBeforeCompile = (shader) => {
    injectBaseVertex(shader);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          diffuseColor.rgb *= 0.36;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.1, 0.38);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 rayDir = -normalize(vWorldViewPos);
          vec3 viewDir = normalize(vViewPosition);
          float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0), 2.5);

          // 4-step 3D volumetric raymarch for cosmic emerald clouds + 3D suspended starlight dust
          float nebAccum = 0.0;
          float starAccum = 0.0;
          for (int stepIdx = 1; stepIdx <= 4; stepIdx++) {
            float d = float(stepIdx) * 0.24;
            vec3 sp = vVoxelPos + rayDir * d;
            float neb = fbm3(sp * 1.35);
            vec3 sv = voronoi3(sp * 5.2);
            // Crisp suspended 3D starlight specks deep inside the emerald
            float star = step(0.68, sv.z) * (1.0 - smoothstep(0.02, 0.14, sv.x));
            float weight = 1.0 - float(stepIdx) * 0.16;
            nebAccum += pow(neb, 1.8) * weight;
            starAccum += star * weight;
          }

          vec3 gemHue = vColor.rgb;
          vec3 mintCore = mix(vColor.rgb, vec3(0.88, 1.0, 0.95), 0.7);
          vec3 volColor = gemHue * (0.26 + nebAccum * 0.85) + mintCore * (starAccum * 0.95 + fresnel * 0.45);
          totalEmissiveRadiance *= volColor;
        }`,
      );
  };

  return { stone, metal, magma, oreRock, crystal, gem };
}
