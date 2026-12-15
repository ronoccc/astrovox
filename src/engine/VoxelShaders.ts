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
uniform vec3 uRimColor;
uniform vec3 uShadowTint;
uniform vec3 uSunDir;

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
  float w = clamp(length(bevelObj), 0.0, 0.48);
  if (w < 0.001) return curNormal;
  vec3 bevelView = normalize((viewMatrix * vec4(bevelObj, 0.0)).xyz);
  return normalize(mix(curNormal, bevelView, w));
}

// Returns 0..1 proximity to a 1x1x1 voxel chamfer edge for subtle stylized edge catchlight
float calcVoxelEdgeFactor(vec3 worldPos, vec3 faceNormal, float width) {
  vec3 cell = fract(worldPos);
  vec3 edgeMask = 1.0 - abs(faceNormal);
  vec3 d = min(cell, 1.0 - cell);
  vec3 e = (1.0 - smoothstep(0.0, width, d)) * edgeMask;
  return clamp(max(e.x, max(e.y, e.z)), 0.0, 1.0);
}

// Stylized painterly Fresnel rim glow (soft grazing silhouette highlight, Pixar/Astroneer feel)
vec3 calcStylizedRim(vec3 viewNormal, vec3 viewDir, vec3 faceNormalWorld, float ao, float strength) {
  float ndv = clamp(dot(normalize(viewNormal), normalize(viewDir)), 0.0, 1.0);
  float rim = pow(1.0 - ndv, 3.1);
  // Modulate slightly by sky/back orientation so rim feels grounded in the scene lighting
  float skyBias = 0.55 + 0.45 * clamp(dot(faceNormalWorld, normalize(vec3(-uSunDir.x, 0.65, -uSunDir.z))) * 0.5 + 0.5, 0.0, 1.0);
  return uRimColor * (rim * skyBias * (0.45 + 0.55 * ao) * strength);
}
`;

export interface VoxelShaderUniforms {
  uRimColor: { value: THREE.Color };
  uShadowTint: { value: THREE.Color };
  uSunDir: { value: THREE.Vector3 };
}

export interface ProceduralVoxelMaterialBundle {
  materials: Record<VoxelShaderGroup, THREE.MeshStandardMaterial>;
  uniforms: VoxelShaderUniforms;
}

function injectBaseVertex(
  shader: THREE.WebGLProgramParametersWithUniforms,
  uniforms: VoxelShaderUniforms,
): void {
  shader.uniforms.uRimColor = uniforms.uRimColor;
  shader.uniforms.uShadowTint = uniforms.uShadowTint;
  shader.uniforms.uSunDir = uniforms.uSunDir;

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
 * Creates all 6 pure 3D procedural GLSL PBR materials with stylized cartoonish realism:
 * - Warm bevel catchlights & normal-bent chamfer edges
 * - Cool-tinted crevice AO & painterly macro shading
 * - Soft atmosphere-tinted Fresnel rim lighting
 * - 3D Voronoi corner-wrapping cracks/pockets & 4-step volumetric crystal raymarching
 */
export function createProceduralVoxelMaterials(): ProceduralVoxelMaterialBundle {
  const uniforms: VoxelShaderUniforms = {
    uRimColor: { value: new THREE.Color(0x6c8cff) },
    uShadowTint: { value: new THREE.Color(0x1c2541) },
    uSunDir: { value: new THREE.Vector3(0.58, 0.72, 0.56).normalize() },
  };

  // 1. STYLIZED TACTILE STONE (Painterly macro strata + bevel edge catch + soft Fresnel rim)
  const stone = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.78,
    metalness: 0.04,
    envMapIntensity: 0.58,
  });
  stone.onBeforeCompile = (shader) => {
    injectBaseVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          vec3 p = vVoxelPos;
          float nMacro = fbm3(p * 0.52);
          float nFine = noise3(p * 3.2);
          vec3 vChip = voronoi3(p * 1.25);
          float edgeChip = smoothstep(0.0, 0.18, vChip.y);
          float bevelEdge = calcVoxelEdgeFactor(p, vVoxelFaceNormal, 0.11);
          // Smooth painterly stone variation + subtle warm chamfer edge highlight
          float shade = 0.76 + nMacro * 0.30 + (nFine - 0.5) * 0.09 - (1.0 - edgeChip) * 0.12;
          // Lift convex bevel edges slightly (only on unoccluded edges so inner crevices stay crisp)
          float edgeLift = bevelEdge * smoothstep(0.62, 0.98, vVoxelAO) * 0.11;
          diffuseColor.rgb *= shade;
          diffuseColor.rgb += diffuseColor.rgb * edgeLift + vec3(0.024, 0.022, 0.018) * edgeLift;
          // Subtle cool twilight tint in deep voxel crevices (prevents muddy grey AO)
          float cavity = clamp(1.0 - vVoxelAO, 0.0, 1.0);
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 0.65 + uShadowTint * 0.22, cavity * 0.42);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float nR = fbm3(vVoxelPos * 0.7);
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.11);
          // Slightly smoother tactile clay/ceramic sheen along worn edges so sun/env glints pop
          roughnessFactor = clamp(0.84 - nR * 0.14 - bevelEdge * 0.16, 0.52, 0.90);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        {
          // Tactile chamfered rock bevel + gentle 3D stone surface relief
          float chipW = 0.10 + noise3(vVoxelPos * 3.8) * 0.04;
          normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, chipW, 0.38);
          vec3 g = vec3(
            noise3(vVoxelPos * 2.4 + vec3(0.08, 0.0, 0.0)) - noise3(vVoxelPos * 2.4 - vec3(0.08, 0.0, 0.0)),
            noise3(vVoxelPos * 2.4 + vec3(0.0, 0.08, 0.0)) - noise3(vVoxelPos * 2.4 - vec3(0.0, 0.08, 0.0)),
            noise3(vVoxelPos * 2.4 + vec3(0.0, 0.0, 0.08)) - noise3(vVoxelPos * 2.4 - vec3(0.0, 0.0, 0.08))
          );
          vec3 gView = (viewMatrix * vec4(g, 0.0)).xyz;
          normal = normalize(normal - gView * 0.28);
        }`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          // Soft stylized Fresnel rim glow + subtle cool indirect bounce in shadowed faces
          vec3 rimGlow = calcStylizedRim(normal, vViewPosition, vVoxelFaceNormal, vVoxelAO, 0.26);
          float backFace = clamp(-dot(vVoxelFaceNormal, uSunDir), 0.0, 1.0);
          totalEmissiveRadiance += rimGlow + uShadowTint * (backFace * vVoxelAO * 0.08);
        }`,
      );
  };
  stone.customProgramCacheKey = () => 'astrovox-stone-v2';

  // 2. BRUSHED AEROSPACE METAL (Stylized satin sheen + crisp chamfer highlights + rim)
  const metal = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.26,
    metalness: 0.84,
    envMapIntensity: 1.45,
  });
  metal.onBeforeCompile = (shader) => {
    injectBaseVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          float brush = noise3(vec3(vVoxelPos.x * 2.0, vVoxelPos.y * 16.0, vVoxelPos.z * 2.0));
          float panel = fbm3(vVoxelPos * 0.5);
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.10);
          diffuseColor.rgb *= 0.88 + brush * 0.16 + (panel - 0.5) * 0.08;
          diffuseColor.rgb += vec3(0.12, 0.13, 0.15) * bevelEdge * smoothstep(0.55, 0.95, vVoxelAO);
        }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `#include <roughnessmap_fragment>
        {
          float brushR = noise3(vec3(vVoxelPos.x * 2.0, vVoxelPos.y * 20.0, vVoxelPos.z * 2.0));
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.10);
          roughnessFactor = clamp(0.24 + brushR * 0.14 - bevelEdge * 0.08, 0.14, 0.40);
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.10, 0.44);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          totalEmissiveRadiance += calcStylizedRim(normal, vViewPosition, vVoxelFaceNormal, vVoxelAO, 0.22);
        }`,
      );
  };
  metal.customProgramCacheKey = () => 'astrovox-metal-v2';

  // 3. CRACKED MOLTEN MAGMA (3D Voronoi Lava Fissures Wrapping Around Corners + Ember Bleed)
  const magma = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.84,
    metalness: 0.05,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.28,
    envMapIntensity: 0.42,
    toneMapped: false,
  });
  magma.onBeforeCompile = (shader) => {
    injectBaseVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#if defined( USE_COLOR )
          // Dark charred volcanic crust plates with full voxel crevice AO + bevel catch
          float rockN = fbm3(vVoxelPos * 1.3);
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.09);
          diffuseColor.rgb = (vec3(0.10 + rockN * 0.09, 0.085 + rockN * 0.075, 0.095 + rockN * 0.08) + vec3(0.03) * bevelEdge) * vVoxelAO;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.09, 0.32);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          float viewDist = length(vWorldViewPos);
          // Smoothly blend from fine per-voxel cracks up close to broad continental lava rivers from orbit
          float farBlend = smoothstep(38.0, 145.0, viewDist);

          vec3 warp = vec3(fbm3(vVoxelPos * 1.4), fbm3(vVoxelPos * 1.4 + 7.3), fbm3(vVoxelPos * 1.4 + 13.7));
          vec3 vorFine = voronoi3(vVoxelPos * 0.95 + (warp - 0.5) * 0.35);
          float crackFine = 1.0 - smoothstep(0.03, 0.17, vorFine.y);
          float hotFine = 1.0 - smoothstep(0.0, 0.07, vorFine.y);
          float haloFine = 1.0 - smoothstep(0.12, 0.36, vorFine.y);

          vec3 warpMacro = vec3(fbm3(vVoxelPos * 0.16), fbm3(vVoxelPos * 0.16 + 5.1), fbm3(vVoxelPos * 0.16 + 9.4));
          vec3 vorMacro = voronoi3(vVoxelPos * 0.14 + (warpMacro - 0.5) * 0.45);
          float crackMacro = 1.0 - smoothstep(0.04, 0.22, vorMacro.y);
          float hotMacro = 1.0 - smoothstep(0.0, 0.09, vorMacro.y);
          float haloMacro = 1.0 - smoothstep(0.14, 0.38, vorMacro.y);

          float crack = mix(crackFine, crackMacro, farBlend);
          float hotCenter = mix(hotFine, hotMacro, farBlend);
          float emberHalo = mix(haloFine, haloMacro, farBlend);
          float plateGlow = fbm3(vVoxelPos * 0.09) * 0.28 * farBlend;

          vec3 lavaHue = mix(vColor.rgb, vec3(1.0, 0.94, 0.65), hotCenter * 0.72);
          vec3 rimGlow = calcStylizedRim(normal, vViewPosition, vVoxelFaceNormal, vVoxelAO, 0.14);
          totalEmissiveRadiance = totalEmissiveRadiance * lavaHue * (crack * 1.25 + hotCenter * 0.62 + emberHalo * 0.22 + plateGlow) + rimGlow;
        }`,
      );
  };
  magma.customProgramCacheKey = () => 'astrovox-magma-v2';

  // 4. ORE-IN-ROCK (Stylized Dark Slate Studded with Embedded Glowing Crystal Pockets!)
  const oreRock = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.82,
    metalness: 0.08,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.22,
    envMapIntensity: 0.48,
    toneMapped: false,
  });
  oreRock.onBeforeCompile = (shader) => {
    injectBaseVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#if defined( USE_COLOR )
          float rNoise = fbm3(vVoxelPos * 1.35);
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.09);
          vec3 hostRock = vec3(0.12 + rNoise * 0.11, 0.13 + rNoise * 0.11, 0.16 + rNoise * 0.12);
          hostRock += vec3(0.035, 0.038, 0.045) * bevelEdge * smoothstep(0.6, 0.95, vVoxelAO);
          diffuseColor.rgb = hostRock * vVoxelAO;
        #endif`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.09, 0.34);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 warp = vec3(noise3(vVoxelPos * 2.5), noise3(vVoxelPos * 2.5 + 5.1), noise3(vVoxelPos * 2.5 + 9.4));
          vec3 vor = voronoi3(vVoxelPos * 1.45 + (warp - 0.5) * 0.28);
          float hasOre = step(0.32, vor.z);
          float pocket = hasOre * (1.0 - smoothstep(0.16, 0.34, vor.x));
          float coreHot = hasOre * (1.0 - smoothstep(0.0, 0.16, vor.x));
          float rimBounce = hasOre * (1.0 - smoothstep(0.28, 0.52, vor.x)) * 0.22;
          vec3 oreGlow = mix(vColor.rgb, vec3(0.94, 1.0, 1.0), coreHot * 0.55);
          vec3 rim = calcStylizedRim(normal, vViewPosition, vVoxelFaceNormal, vVoxelAO, 0.20);
          totalEmissiveRadiance = totalEmissiveRadiance * oreGlow * (pocket * 1.25 + coreHot * 0.65 + rimBounce) + rim;
        }`,
      );
  };
  oreRock.customProgramCacheKey = () => 'astrovox-orerock-v2';

  // 5. VOLUMETRIC AMETHYST CRYSTAL (4-Step 3D Interior Raymarching + Crisp Candy Clearcoat!)
  const crystal = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.14,
    metalness: 0.04,
    clearcoat: 0.95,
    clearcoatRoughness: 0.12,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.95,
    envMapIntensity: 1.15,
    toneMapped: false,
  });
  crystal.onBeforeCompile = (shader) => {
    injectBaseVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          // Rich deep jewel surface tint so interior glowing planes stand out with high contrast
          diffuseColor.rgb *= 0.44;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.11, 0.42);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 rayDir = -normalize(vWorldViewPos);
          vec3 viewDir = normalize(vViewPosition);
          float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0), 2.3);
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.10);

          // 4-step 3D volumetric raymarch INSIDE the crystal block!
          float innerAccum = 0.0;
          float facetAccum = 0.0;
          for (int stepIdx = 1; stepIdx <= 4; stepIdx++) {
            float d = float(stepIdx) * 0.22;
            vec3 sp = vVoxelPos + rayDir * d;
            vec3 cv = voronoi3(sp * 1.55);
            float cloud = fbm3(sp * 1.4);
            float plane = 1.0 - smoothstep(0.0, 0.14, cv.y);
            float weight = 1.0 - float(stepIdx) * 0.17;
            innerAccum += pow(cloud, 1.6) * weight;
            facetAccum += plane * weight * 0.55;
          }

          vec3 deepHue = vColor.rgb;
          vec3 hotCore = mix(vColor.rgb, vec3(1.0, 0.96, 1.0), 0.65);
          vec3 volColor = deepHue * (0.28 + innerAccum * 0.72) + hotCore * (facetAccum * 0.55 + fresnel * 0.54 + bevelEdge * 0.18);
          totalEmissiveRadiance *= volColor;
        }`,
      );
  };
  crystal.customProgramCacheKey = () => 'astrovox-crystal-v2';

  // 6. VOLUMETRIC STARRY EMERALD GEM (4-Step 3D Interior Nebula + Suspended 3D Starlight!)
  const gem = new THREE.MeshPhysicalMaterial({
    vertexColors: true,
    roughness: 0.12,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.10,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 0.98,
    envMapIntensity: 1.2,
    toneMapped: false,
  });
  gem.onBeforeCompile = (shader) => {
    injectBaseVertex(shader, uniforms);
    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
        {
          diffuseColor.rgb *= 0.38;
        }`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
        normal = applyVoxelBevel(normal, vVoxelPos, vVoxelFaceNormal, 0.11, 0.42);`,
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
        {
          vec3 rayDir = -normalize(vWorldViewPos);
          vec3 viewDir = normalize(vViewPosition);
          float fresnel = pow(1.0 - clamp(abs(dot(normalize(vNormal), viewDir)), 0.0, 1.0), 2.4);
          float bevelEdge = calcVoxelEdgeFactor(vVoxelPos, vVoxelFaceNormal, 0.10);

          // 4-step 3D volumetric raymarch for cosmic emerald clouds + 3D suspended starlight dust
          float nebAccum = 0.0;
          float starAccum = 0.0;
          for (int stepIdx = 1; stepIdx <= 4; stepIdx++) {
            float d = float(stepIdx) * 0.24;
            vec3 sp = vVoxelPos + rayDir * d;
            float neb = fbm3(sp * 1.35);
            vec3 sv = voronoi3(sp * 5.2);
            float star = step(0.68, sv.z) * (1.0 - smoothstep(0.02, 0.14, sv.x));
            float weight = 1.0 - float(stepIdx) * 0.16;
            nebAccum += pow(neb, 1.8) * weight;
            starAccum += star * weight;
          }

          vec3 gemHue = vColor.rgb;
          vec3 mintCore = mix(vColor.rgb, vec3(0.88, 1.0, 0.95), 0.72);
          vec3 volColor = gemHue * (0.26 + nebAccum * 0.85) + mintCore * (starAccum * 0.95 + fresnel * 0.52 + bevelEdge * 0.18);
          totalEmissiveRadiance *= volColor;
        }`,
      );
  };
  gem.customProgramCacheKey = () => 'astrovox-gem-v2';

  return {
    materials: { stone, metal, magma, oreRock, crystal, gem },
    uniforms,
  };
}
