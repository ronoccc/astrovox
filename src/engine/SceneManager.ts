import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { CelestialBodyDef } from '../game/CelestialBodies';
import { getUnlockedFeatures } from '../game/FeatureUnlocks';
import { audioManager } from '../game/AudioManager';
import { formatNumber, GameStore } from '../game/GameStore';
import { computeDroneUpgrades, DroneSystem } from './DroneSystem';
import { computeMothershipUpgrades, MothershipSystem } from './MothershipSystem';
import { ParticleSystem } from './ParticleSystem';
import { MATERIALS, MaterialId } from './VoxelConstants';
import {
  createVoxelRingGeometry,
  EIGHTH_VOXEL,
  HALF_VOXEL,
  QUARTER_VOXEL,
  VoxelGrid,
} from './VoxelModelBuilder';
import { VoxelHit } from './VoxelRaycaster';
import { VoxelWorld } from './VoxelWorld';

export interface FloatingPopup {
  id: number;
  x: number;
  y: number;
  text: string;
  color: string;
  isCrit: boolean;
}

export class SceneManager {
  private readonly container: HTMLElement;
  private readonly store: GameStore;
  private readonly onPopup: (popup: FloatingPopup) => void;

  private readonly renderer: THREE.WebGLRenderer;
  private readonly composer: EffectComposer;
  private readonly gtaoPass: GTAOPass;
  private readonly bloomPass: UnrealBloomPass;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly raycaster = new THREE.Raycaster();
  private readonly pointerNdc = new THREE.Vector2(-99, -99);

  readonly world = new VoxelWorld();
  private readonly isMobile: boolean;
  private readonly particles: ParticleSystem;
  private readonly drones = new DroneSystem();
  private readonly mothership = new MothershipSystem();
  private readonly beamDirTmp = new THREE.Vector3();
  private readonly beamUnitDirTmp = new THREE.Vector3();
  private readonly beamMidTmp = new THREE.Vector3();
  private readonly beamQuatTmp = new THREE.Quaternion();
  private readonly beamRingQuatTmp = new THREE.Quaternion();
  private readonly upAxisTmp = new THREE.Vector3(0, 1, 0);
  private readonly fwdAxisTmp = new THREE.Vector3(0, 0, 1);
  private adaptSampleFrames = 0;
  private adaptSampleAccum = 0;
  private lowFpsStreak = 0;
  private mobilePerfReduced = false;

  private readonly keyLight: THREE.DirectionalLight;
  private readonly fillLight: THREE.DirectionalLight;
  private readonly rimLight: THREE.DirectionalLight;
  private readonly coreLight: THREE.PointLight;
  private readonly impactLight: THREE.PointLight;
  private readonly ambientLight: THREE.HemisphereLight;
  private readonly keySunDir = new THREE.Vector3(0.58, 0.72, 0.56).normalize();
  private readonly skyDome: THREE.Mesh;
  private readonly skyUniforms = {
    uAccentColor: { value: new THREE.Color(0x6c8cff) },
  };
  private coreGlowSprite: THREE.Sprite;
  private coreHaloRing: THREE.Mesh;
  private scaleReferenceMesh: THREE.Mesh;
  private ambientDust: THREE.InstancedMesh | null = null;
  private starfield: THREE.Points;

  // Black hole implosion visuals & state
  private readonly blackHoleGroup = new THREE.Group();
  private readonly eventHorizon: THREE.Mesh;
  private readonly accretionDisk: THREE.Mesh;
  private readonly lensingRing: THREE.Mesh;
  private implosionActive = false;
  private implosionElapsed = 0;
  private implosionSnapped = false;
  private implosionPeakRadius = 4;

  // Mining beam & reticle visuals (100% voxel-scale prisms, pulse rings & nested cubes)
  private readonly beamGroup = new THREE.Group();
  private readonly beamCore: THREE.Mesh;
  private readonly beamGlow: THREE.Mesh;
  private readonly beamRings: THREE.Mesh[] = [];
  private readonly impactGlow: THREE.Mesh;
  private readonly impactCore: THREE.Mesh;
  private readonly reticleMesh: THREE.LineSegments;
  private readonly damageScorchMesh: THREE.Mesh;

  // On-planet Tectonic Weakpoint & Volatile Pocket mechanics (voxel corner-bracket cage + core cube)
  private readonly weakpointGroup = new THREE.Group();
  private readonly weakpointRing: THREE.Mesh;
  private readonly weakpointCore: THREE.Mesh;
  private weakpointPos: THREE.Vector3 | null = null;
  private weakpointLife = 0;
  private weakpointSpawnCooldown = 4.0;
  private weakpointChain = 0;
  private volatileCooldown = 0;
  private pulsarCycleTimer = 0;
  private weakpointIndicatorAccum = 0;
  private readonly wpProjTmp = new THREE.Vector3();
  private readonly wpCamDirTmp = new THREE.Vector3();
  private readonly wpPosDirTmp = new THREE.Vector3();

  // Game-feel Juice: Trauma² shake, Micro Hit-Stop, FOV punch, Planet Warp-In bounce
  private hitStopRemaining = 0;
  private shakeTime = 0;
  private fovPunch = 0;
  private planetSpawnElapsed = 1;
  private coreExposurePulse = 0;

  // Dynamic Cosmic Events (Solar Flare & Golden Meteor Shower)
  private nextEventCooldown = 48;
  private activeEventTimer = 0;
  private autoCollapseTimer = 0;
  private readonly bonusMeteors: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number }[] = [];

  // Camera spherical orbit state
  private theta = 0.65;
  private phi = 1.12;
  private targetTheta = 0.65;
  private targetPhi = 1.12;
  private distance = 19;
  private targetDistance = 19;
  private minDistance = 5;
  private maxDistance = 60;
  private autoRotate = true;
  private modalOpen = false;
  private shakeIntensity = 0;

  // Input state
  private isMiningHeld = false;
  private isOrbitDragging = false;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private activePointers = new Map<number, { x: number; y: number }>();
  private activeMiningPointerId: number | null = null;
  private pinchStartDist = 0;
  private pinchStartTargetDist = 0;
  private pinchPrevMidX = 0;
  private pinchPrevMidY = 0;
  private keysPressed = new Set<string>();
  private beamTickAccumulator = 0;
  private critCooldown = 0;
  private vortexTimer = 3.0;
  private manualBreakCounter = 0;
  private xrayRemaining = 0;
  private xrayCooldown = 0;
  private currentHover: VoxelHit | null = null;

  private rafId = 0;
  private lastTime = 0;
  private bgTickAccum = 0;
  private perfSampleFrames = 0;
  private perfSampleAccum = 0;
  private popupSeq = 1;
  private disposed = false;
  private unsubBody: () => void;
  private unsubStore: () => void;

  constructor(
    container: HTMLElement,
    store: GameStore,
    onPopup: (popup: FloatingPopup) => void,
  ) {
    this.container = container;
    this.store = store;
    this.onPopup = onPopup;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x050814);

    const w = Math.max(1, container.clientWidth);
    const h = Math.max(1, container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(48, w / h, 0.25, 3400);

    const isMobile =
      window.matchMedia('(pointer: coarse)').matches || window.innerWidth <= 900;
    this.isMobile = isMobile;
    this.particles = new ParticleSystem(isMobile ? 280 : 700);
    this.drones.setShadowsEnabled(!isMobile);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !isMobile,
      powerPreference: 'high-performance',
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.2 : 2));
    this.renderer.setSize(w, h);
    this.renderer.toneMapping = THREE.AgXToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = isMobile ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap;
    this.renderer.info.autoReset = false;
    container.appendChild(this.renderer.domElement);

    // Stylized Studio-Space Environment Map so beveled rock, brushed metal, crystals & ships catch lush glints
    this.scene.environment = this.createSpaceEnvMap();

    // Post-processing pipeline: Render -> Ground Truth Ambient Occlusion (GTAO) -> Soft Stylized Bloom -> Output
    this.composer = new EffectComposer(this.renderer);
    this.composer.addPass(new RenderPass(this.scene, this.camera));

    this.gtaoPass = new GTAOPass(this.scene, this.camera, w, h);
    this.gtaoPass.output = GTAOPass.OUTPUT.Default;
    this.gtaoPass.blendIntensity = 0.84;
    this.gtaoPass.updateGtaoMaterial({
      radius: 1.6,
      distanceExponent: 1.35,
      thickness: 1.85,
      scale: 1.28,
      samples: isMobile ? 6 : 16,
    });
    this.gtaoPass.updatePdMaterial({
      lumaPhi: 10,
      depthPhi: 2,
      normalPhi: 3,
      radius: 8,
      radiusExponent: 2,
      rings: 2,
      samples: isMobile ? 6 : 14,
    });
    this.composer.addPass(this.gtaoPass);

    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(isMobile ? Math.max(1, Math.floor(w * 0.5)) : w, isMobile ? Math.max(1, Math.floor(h * 0.5)) : h),
      0.24,
      0.42,
      0.96,
    );
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(new OutputPass());

    // Stylized Three-Point Cinematic Lighting Rig (Warm Sun Key + Cool Twilight Fill + Atmosphere Rim)
    this.ambientLight = new THREE.HemisphereLight(0x8ab8ff, 0x1a1f3d, 0.62);
    this.scene.add(this.ambientLight);

    this.keyLight = new THREE.DirectionalLight(0xfff2d6, 2.65);
    this.keyLight.position.copy(this.keySunDir).multiplyScalar(110);
    this.keyLight.castShadow = true;
    const shadowSize = isMobile ? 512 : 2048;
    this.keyLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.keyLight.shadow.bias = -0.00035;
    this.keyLight.shadow.normalBias = 0.045;
    this.scene.add(this.keyLight);

    this.fillLight = new THREE.DirectionalLight(0x4c7ef3, 0.65);
    this.fillLight.position.set(-90, -55, -70);
    this.scene.add(this.fillLight);

    this.rimLight = new THREE.DirectionalLight(0x6c8cff, 1.15);
    this.rimLight.position.set(-85, 68, -105);
    this.scene.add(this.rimLight);

    this.coreLight = new THREE.PointLight(0xff4d88, 7.5, 120, 1.35);
    this.coreLight.position.set(0, 0, 0);
    this.scene.add(this.coreLight);

    // Dynamic mining impact bounce light that illuminates carved voxel crevices in real time
    this.impactLight = new THREE.PointLight(0x38bdf8, 0, 16, 1.5);
    this.scene.add(this.impactLight);

    // Subtle stylized deep-space twilight sky dome behind the starfield
    this.skyDome = this.createSpaceSkyDome();
    this.scene.add(this.skyDome);

    // Procedural subtle core heartbeat glow + stepped voxel core energy halo
    this.coreGlowSprite = this.createCoreGlowSprite();
    this.scene.add(this.coreGlowSprite);
    this.coreHaloRing = new THREE.Mesh(
      createVoxelRingGeometry(4.2, 5.2, QUARTER_VOXEL, 0xffffff, 1.35),
      new THREE.MeshBasicMaterial({
        color: 0xff5a8a,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.scene.add(this.coreHaloRing);

    // True 1:1 Scale Reference Companion (exact 9-voxel diameter Tier 1 Pebble-7 floating beside larger bodies!)
    this.scaleReferenceMesh = this.createScaleReferenceMesh();
    this.scene.add(this.scaleReferenceMesh);

    // Pure-Voxel Black Hole: Stepped Voxel Event Horizon + Voxel Accretion Disk + Voxel Lensing Ring
    const bhParts = this.createVoxelBlackHole();
    this.eventHorizon = bhParts.horizon;
    this.accretionDisk = bhParts.disk;
    this.lensingRing = bhParts.ring;
    this.blackHoleGroup.add(this.eventHorizon, this.accretionDisk, this.lensingRing);
    this.blackHoleGroup.visible = false;
    this.scene.add(this.blackHoleGroup);

    // Starfield
    this.starfield = this.createStarfield();
    this.scene.add(this.starfield);

    // World, Particles, Drones, Mothership
    this.scene.add(this.world.group);
    this.scene.add(this.particles.group);
    this.scene.add(this.drones.group);
    this.scene.add(this.mothership.group);

    // Voxel-scale mining beam meshes (square prisms along +Y, oriented dynamically)
    const coreGeo = new THREE.BoxGeometry(EIGHTH_VOXEL, 1, EIGHTH_VOXEL);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.96,
      depthWrite: false,
      toneMapped: false,
    });
    this.beamCore = new THREE.Mesh(coreGeo, coreMat);

    const glowGeo = new THREE.BoxGeometry(QUARTER_VOXEL * 1.5, 1, QUARTER_VOXEL * 1.5);
    const glowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.beamGlow = new THREE.Mesh(glowGeo, glowMat);

    // 3 stepped voxel energy rings traveling from Mothership emitter to impact voxel
    const pulseRingGeo = createVoxelRingGeometry(1.6, 2.5, EIGHTH_VOXEL, 0xffffff, 1.45);
    const pulseRingMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      vertexColors: true,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(pulseRingGeo, pulseRingMat);
      this.beamRings.push(ring);
      this.beamGroup.add(ring);
    }

    // Nested rotating voxel impact cubes (1/2-voxel outer plasma + 1/4-voxel white-hot core)
    const impactGeo = new THREE.BoxGeometry(HALF_VOXEL, HALF_VOXEL, HALF_VOXEL);
    const impactMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.impactGlow = new THREE.Mesh(impactGeo, impactMat);

    const impactCoreGeo = new THREE.BoxGeometry(QUARTER_VOXEL, QUARTER_VOXEL, QUARTER_VOXEL);
    const impactCoreMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      toneMapped: false,
    });
    this.impactCore = new THREE.Mesh(impactCoreGeo, impactCoreMat);

    this.beamGroup.add(this.beamCore, this.beamGlow, this.impactGlow, this.impactCore);
    this.beamGroup.visible = false;
    this.scene.add(this.beamGroup);

    // 1x1x1 Voxel selection reticle
    const boxEdges = new THREE.EdgesGeometry(new THREE.BoxGeometry(1.06, 1.06, 1.06));
    const reticleMat = new THREE.LineBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.85,
    });
    this.reticleMesh = new THREE.LineSegments(boxEdges, reticleMat);
    this.reticleMesh.visible = false;
    this.scene.add(this.reticleMesh);

    // Glowing heat-scorch cube overlay for partially damaged voxels
    this.damageScorchMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.04, 1.04, 1.04),
      new THREE.MeshBasicMaterial({
        color: 0xff6b2b,
        transparent: true,
        opacity: 0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.damageScorchMesh.visible = false;
    this.scene.add(this.damageScorchMesh);

    // Tectonic Weakpoint marker (1/4-voxel corner-bracket framing cage + rotating 1/2-voxel HDR core)
    const wpGrid = new VoxelGrid();
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        for (const sz of [-1, 1]) {
          wpGrid.set(sx * 2, sy * 2, sz * 2, 0xfde047, true, 1.55);
          wpGrid.set(sx * 1, sy * 2, sz * 2, 0xfde047, true, 1.35);
          wpGrid.set(sx * 2, sy * 1, sz * 2, 0xfde047, true, 1.35);
          wpGrid.set(sx * 2, sy * 2, sz * 1, 0xfde047, true, 1.35);
        }
      }
    }
    const wpBracketGeo = wpGrid.build(QUARTER_VOXEL).emissive ?? new THREE.BoxGeometry(1, 1, 1);
    this.weakpointRing = new THREE.Mesh(
      wpBracketGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        opacity: 0.95,
        toneMapped: false,
      }),
    );
    this.weakpointCore = new THREE.Mesh(
      new THREE.BoxGeometry(HALF_VOXEL, HALF_VOXEL, HALF_VOXEL),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(0xff52b8).multiplyScalar(1.55),
        transparent: true,
        opacity: 0.92,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        toneMapped: false,
      }),
    );
    this.weakpointGroup.add(this.weakpointRing, this.weakpointCore);
    this.weakpointGroup.visible = false;
    this.scene.add(this.weakpointGroup);

    // Load initial celestial body
    this.loadCelestialBody(this.store.getCurrentBody());
    this.syncDroneFleet();
    this.syncVisualUpgrades();

    this.unsubBody = this.store.onBodyChange((body) => {
      this.loadCelestialBody(body);
    });
    this.unsubStore = this.store.subscribe(() => {
      this.syncDroneFleet();
      this.syncVisualUpgrades();
      const s = this.store.getState().settings;
      this.bloomPass.strength = this.mobilePerfReduced ? 0 : s.bloomStrength * 0.45;
      // Baked 4-corner stylized vertex AO in GreedyMesher handles crevices on mobile without a 2nd full-scene pass
      this.gtaoPass.enabled = !this.isMobile && s.enableAO;
      this.keyLight.castShadow = s.enableShadows;
      this.renderer.shadowMap.enabled = s.enableShadows;
      audioManager.setVolume(s.audioVolume);
    });
    // Apply initial persisted settings
    const initSettings = this.store.getState().settings;
    this.bloomPass.strength = initSettings.bloomStrength * 0.45;
    this.gtaoPass.enabled = !this.isMobile && initSettings.enableAO;
    this.keyLight.castShadow = initSettings.enableShadows;
    this.renderer.shadowMap.enabled = initSettings.enableShadows;
    audioManager.setVolume(initSettings.audioVolume);

    this.bindEvents();
    this.lastTime = performance.now();
    this.loop(this.lastTime);
  }

  private createScaleReferenceMesh(): THREE.Mesh {
    // Exact 9-voxel diameter (radius 4.5 in 1x1x1 world units) stepped pale voxel sphere
    // so Tier 1 Pebble-7 floats beside giant planets & stars for dramatic true-scale comparison!
    const boxes: THREE.BufferGeometry[] = [];
    for (let y = -4; y <= 4; y++) {
      for (let z = -4; z <= 4; z++) {
        for (let x = -4; x <= 4; x++) {
          const d = Math.sqrt((x + 0.5) * (x + 0.5) + (y + 0.5) * (y + 0.5) + (z + 0.5) * (z + 0.5));
          if (d <= 4.5 && d >= 3.2) {
            const b = new THREE.BoxGeometry(1, 1, 1);
            b.translate(x + 0.5, y + 0.5, z + 0.5);
            boxes.push(b);
          }
        }
      }
    }
    const geo = mergeGeometries(boxes, false) ?? new THREE.BoxGeometry(9, 9, 9);
    boxes.forEach((b) => b.dispose());
    const mat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      emissive: 0x334155,
      roughness: 0.75,
      metalness: 0.1,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.visible = false;
    return mesh;
  }

  private createVoxelBlackHole(): {
    horizon: THREE.Mesh;
    disk: THREE.Mesh;
    ring: THREE.Mesh;
  } {
    // 1. Stepped pitch-black voxel sphere built strictly on the 1/4-voxel (0.25) grid
    const unit = QUARTER_VOXEL;
    const horizonBoxes: THREE.BufferGeometry[] = [];
    for (let y = -4; y <= 4; y++) {
      for (let z = -4; z <= 4; z++) {
        for (let x = -4; x <= 4; x++) {
          const d = Math.sqrt(x * x + y * y + z * z);
          if (d <= 4.1 && d >= 2.7) {
            const b = new THREE.BoxGeometry(unit, unit, unit);
            b.translate(x * unit, y * unit, z * unit);
            horizonBoxes.push(b);
          }
        }
      }
    }
    const horizonGeo = mergeGeometries(horizonBoxes, false) ?? new THREE.BoxGeometry(1, 1, 1);
    horizonBoxes.forEach((b) => b.dispose());
    const horizon = new THREE.Mesh(horizonGeo, new THREE.MeshBasicMaterial({ color: 0x020308 }));

    // 2. Stepped glowing golden-amber voxel accretion disk on the exact 1/4-voxel grid
    const diskBoxes: THREE.BufferGeometry[] = [];
    const diskColors: number[] = [];
    const cInner = new THREE.Color(0xffe45e).multiplyScalar(1.35);
    const cOuter = new THREE.Color(0xff5a1f).multiplyScalar(1.18);
    const tmpC = new THREE.Color();
    const dUnit = QUARTER_VOXEL;
    for (let z = -10; z <= 10; z++) {
      for (let x = -10; x <= 10; x++) {
        const d = Math.sqrt(x * x + z * z);
        if (d < 5.0 || d > 10.2) continue;
        const angle = Math.atan2(z, x);
        const spiral = Math.sin(angle * 3.0 + d * 0.9);
        if (spiral < -0.45) continue;
        const b = new THREE.BoxGeometry(dUnit, dUnit * 0.5, dUnit);
        const yOff = Math.round(Math.sin(angle * 2.0 + d * 0.5)) * (dUnit * 0.5);
        b.translate(x * dUnit, yOff, z * dUnit);
        const t = (d - 5.0) / 5.2;
        tmpC.lerpColors(cInner, cOuter, t);
        const vCount = b.attributes.position.count;
        for (let k = 0; k < vCount; k++) diskColors.push(tmpC.r, tmpC.g, tmpC.b);
        diskBoxes.push(b);
      }
    }
    const diskGeo = mergeGeometries(diskBoxes, false) ?? new THREE.BoxGeometry(1, 0.25, 1);
    diskBoxes.forEach((b) => b.dispose());
    diskGeo.setAttribute('color', new THREE.Float32BufferAttribute(diskColors, 3));
    const disk = new THREE.Mesh(
      diskGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
      }),
    );
    disk.rotation.x = Math.PI * 0.14;

    // 3. Stepped glowing violet voxel photon lensing ring on the exact 1/4-voxel grid
    const ringGeo = createVoxelRingGeometry(4.6, 5.7, QUARTER_VOXEL, 0xc084fc, 1.35);
    const ring = new THREE.Mesh(
      ringGeo,
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        toneMapped: false,
      }),
    );

    return { horizon, disk, ring };
  }

  private createSpaceSkyDome(): THREE.Mesh {
    const geo = new THREE.SphereGeometry(2400, 32, 20);
    const mat = new THREE.ShaderMaterial({
      uniforms: this.skyUniforms,
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      vertexShader: /* glsl */ `
        varying vec3 vDir;
        void main() {
          vDir = normalize(position);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: /* glsl */ `
        uniform vec3 uAccentColor;
        varying vec3 vDir;
        void main() {
          vec3 d = normalize(vDir);
          float h = clamp(d.y * 0.5 + 0.5, 0.0, 1.0);
          // Linear-space deep cosmos values (sRGB ~ #03050d to #0a1024)
          vec3 nadir = vec3(0.0012, 0.0016, 0.0045);
          vec3 horizon = vec3(0.0045, 0.0068, 0.0165);
          vec3 zenith = vec3(0.0010, 0.0020, 0.0060);
          vec3 col = mix(nadir, horizon, smoothstep(0.0, 0.5, h));
          col = mix(col, zenith, smoothstep(0.5, 1.0, h));

          // Subtle deep-space nebula band tinted by the current celestial body
          float band = exp(-pow(d.y * 1.55 - d.x * 0.55 + d.z * 0.35, 2.0) * 5.8);
          float swirl = 0.5 + 0.5 * sin(d.x * 4.2 + d.z * 3.1) * cos(d.y * 3.6 - d.x * 2.4);
          vec3 nebulaTint = mix(vec3(0.014, 0.008, 0.032), uAccentColor * 0.032, 0.65);
          col += nebulaTint * band * (0.35 + 0.65 * swirl);

          // Faint warm solar scatter toward the key sun
          vec3 sunDir = normalize(vec3(0.58, 0.72, 0.56));
          float sunGlow = pow(max(dot(d, sunDir), 0.0), 18.0);
          col += vec3(0.032, 0.022, 0.012) * sunGlow;

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    return new THREE.Mesh(geo, mat);
  }

  private createSpaceEnvMap(): THREE.Texture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;

    // Rich twilight studio-space hemisphere gradient
    const bg = ctx.createLinearGradient(0, 0, 0, 256);
    bg.addColorStop(0, '#2a4178');
    bg.addColorStop(0.38, '#17254a');
    bg.addColorStop(0.55, '#0e162e');
    bg.addColorStop(0.78, '#1f1838');
    bg.addColorStop(1, '#2a1d3d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 256);

    const drawLight = (x: number, y: number, r: number, color: string) => {
      const g = ctx.createRadialGradient(x, y, 1, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(0.45, color.replace(/[\d.]+\)$/, '0.35)'));
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    };

    // Crisp warm solar key highlight (drives clean specular glints on beveled rock & metal)
    drawLight(126, 62, 72, 'rgba(255, 246, 224, 1.0)');
    drawLight(126, 62, 22, 'rgba(255, 255, 248, 1.0)');
    // Cool azure sky bounce lobe
    drawLight(385, 86, 86, 'rgba(118, 198, 255, 0.92)');
    // Soft violet-magenta cosmic rim accent
    drawLight(270, 178, 76, 'rgba(205, 132, 255, 0.72)');
    // Warm amber underside fill accent
    drawLight(95, 195, 58, 'rgba(255, 175, 110, 0.48)');

    const equirect = new THREE.CanvasTexture(canvas);
    equirect.mapping = THREE.EquirectangularReflectionMapping;
    equirect.colorSpace = THREE.SRGBColorSpace;

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envRT = pmrem.fromEquirectangular(equirect);
    equirect.dispose();
    pmrem.dispose();
    return envRT.texture;
  }

  private createCoreGlowSprite(): THREE.Sprite {
    const size = 128;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
      grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
      grad.addColorStop(0.28, 'rgba(255, 160, 220, 0.55)');
      grad.addColorStop(0.65, 'rgba(255, 90, 150, 0.16)');
      grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, size, size);
    }
    const tex = new THREE.CanvasTexture(canvas);
    const mat = new THREE.SpriteMaterial({
      map: tex,
      color: 0xff5a8a,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.set(0, 0, 0);
    return sprite;
  }

  private updateAmbientDust(body: CelestialBodyDef): void {
    if (this.ambientDust) {
      this.scene.remove(this.ambientDust);
      this.ambientDust.geometry.dispose();
      (this.ambientDust.material as THREE.Material).dispose();
      this.ambientDust = null;
    }

    // Crisp tumbling 1/4-voxel & 1/8-voxel space dust motes orbiting the body (zero blurry circles)
    const count = 260;
    const inner = body.radius * 1.28;
    const span = Math.max(8, body.radius * 1.15);
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshBasicMaterial({
      color: body.atmosphereColor,
      transparent: true,
      opacity: 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const inst = new THREE.InstancedMesh(geo, mat, count);
    const dummy = new THREE.Object3D();
    const tmpColor = new THREE.Color();
    const baseColor = new THREE.Color(body.atmosphereColor);
    const largeMote = body.radius >= 20 ? HALF_VOXEL : QUARTER_VOXEL;
    const smallMote = body.radius >= 20 ? QUARTER_VOXEL : EIGHTH_VOXEL;

    for (let i = 0; i < count; i++) {
      const r = inner + Math.random() * span;
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      dummy.position.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta));
      dummy.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      dummy.scale.setScalar(i % 4 === 0 ? largeMote : smallMote);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);

      const brightness = 0.55 + Math.random() * 0.7;
      tmpColor.copy(baseColor).multiplyScalar(brightness);
      inst.setColorAt(i, tmpColor);
    }
    inst.instanceMatrix.needsUpdate = true;
    if (inst.instanceColor) inst.instanceColor.needsUpdate = true;

    this.ambientDust = inst;
    this.scene.add(this.ambientDust);
  }

  private createStarfield(): THREE.Points {
    const count = 2600;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const palette = [0xffffff, 0xcbd5ff, 0xffe8c2, 0x93c5fd, 0xf5d0fe];
    const tmp = new THREE.Color();

    for (let i = 0; i < count; i++) {
      const r = 820 + Math.random() * 1100;
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      positions[i * 3] = r * s * Math.cos(theta);
      positions[i * 3 + 1] = r * u;
      positions[i * 3 + 2] = r * s * Math.sin(theta);

      tmp.setHex(palette[i % palette.length]);
      const dim = 0.5 + Math.random() * 0.5;
      colors[i * 3] = tmp.r * dim;
      colors[i * 3 + 1] = tmp.g * dim;
      colors[i * 3 + 2] = tmp.b * dim;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    const mat = new THREE.PointsMaterial({
      size: 2.1,
      vertexColors: true,
      transparent: true,
      opacity: 0.88,
      sizeAttenuation: true,
      depthWrite: false,
    });

    return new THREE.Points(geo, mat);
  }

  loadCelestialBody(body: CelestialBodyDef): void {
    this.implosionActive = false;
    this.blackHoleGroup.visible = false;
    this.world.group.scale.set(1, 1, 1);
    this.world.group.rotation.set(0, 0, 0);

    const stats = this.store.getStats();
    this.world.loadBody(body, stats.rareVeinBoost, stats.relicBoost);
    this.updateAmbientDust(body);

    this.coreLight.color.setHex(body.coreGlowColor);
    this.coreLight.distance = body.radius * 4.5;
    (this.coreGlowSprite.material as THREE.SpriteMaterial).color.setHex(body.coreGlowColor);
    (this.coreGlowSprite.material as THREE.SpriteMaterial).opacity = 0.36;
    this.coreGlowSprite.scale.setScalar(body.coreRadius * 2.6);
    (this.coreHaloRing.material as THREE.MeshBasicMaterial).color.setHex(body.coreGlowColor);
    this.coreHaloRing.scale.setScalar(Math.max(0.75, body.coreRadius * 0.85));
    this.ambientLight.groundColor.setHex(body.ambientTint);
    this.rimLight.color.setHex(body.atmosphereColor);
    this.skyUniforms.uAccentColor.value.setHex(body.atmosphereColor);
    this.world.setBodyLighting(body.atmosphereColor, body.ambientTint, this.keySunDir);

    // Position key sun dynamically outside the celestial body and fit a razor-tight PCF shadow frustum
    const shadowSpan = Math.max(8.5, this.world.boundRadius * 1.18);
    const lightDist = Math.max(55, this.world.boundRadius * 3.4);
    this.keyLight.position.copy(this.keySunDir).multiplyScalar(lightDist);
    this.keyLight.shadow.camera.left = -shadowSpan;
    this.keyLight.shadow.camera.right = shadowSpan;
    this.keyLight.shadow.camera.top = shadowSpan;
    this.keyLight.shadow.camera.bottom = -shadowSpan;
    this.keyLight.shadow.camera.near = Math.max(1, lightDist - shadowSpan * 1.45);
    this.keyLight.shadow.camera.far = lightDist + shadowSpan * 1.45;
    this.keyLight.shadow.normalBias = Math.max(0.035, Math.min(0.28, shadowSpan * 0.0022));
    this.keyLight.shadow.camera.updateProjectionMatrix();

    // Scale GTAO radius smoothly with celestial body size so voxel steps & carved craters have plush contact shadows
    this.gtaoPass.updateGtaoMaterial({
      radius: Math.max(1.25, Math.min(7.5, body.radius * 0.2)),
    });

    // Position true 1:1 Tier-1 Pebble-7 reference sphere beside Tier 2+ bodies so scale jumps feel monumental!
    if (body.diameter >= 15) {
      this.scaleReferenceMesh.visible = true;
      const offset = body.radius + Math.max(12, body.radius * 0.28);
      this.scaleReferenceMesh.position.set(-offset, -body.radius * 0.14, 0);
    } else {
      this.scaleReferenceMesh.visible = false;
    }

    // Smooth camera framing proportional to exact voxel radius (keeping 1x1x1 base unit constant!)
    this.minDistance = Math.max(4.5, body.radius * 0.42);
    this.maxDistance = Math.max(45, this.world.boundRadius * 4.2);
    this.targetDistance = this.getFramingDistance(body.radius);

    // Reset warp-in bounce & weakpoint state for the new celestial body
    this.planetSpawnElapsed = 0;
    this.world.group.scale.setScalar(0.02);
    this.weakpointPos = null;
    this.weakpointGroup.visible = false;
    this.weakpointSpawnCooldown = 3.2;
    this.weakpointChain = 0;
    this.coreExposurePulse = 0;
    this.pulsarCycleTimer = 0;
    this.store.telemetry.pulsarSurgeActive = false;
    this.store.telemetry.weakpointIndicator = null;
    this.syncTelemetry();
  }

  private addTrauma(amount: number): void {
    this.shakeIntensity = Math.min(1.0, this.shakeIntensity + amount);
  }

  private triggerHitStop(durationSec: number, fovBoost = 0): void {
    // Only extend if stronger than current hit-stop; never stack indefinitely
    if (durationSec > this.hitStopRemaining) {
      this.hitStopRemaining = durationSec;
    }
    if (fovBoost > this.fovPunch) {
      this.fovPunch = fovBoost;
    }
  }

  private spawnWeakpoint(nearPos?: THREE.Vector3): void {
    if (this.implosionActive || this.world.remainingVoxels <= 0) return;
    let bestHit: VoxelHit | null = null;
    let bestScore = Infinity;

    for (let attempt = 0; attempt < 8; attempt++) {
      const candidate = this.world.findSurfaceTarget(true);
      if (!candidate) continue;
      if (!nearPos) {
        bestHit = candidate;
        break;
      }
      const dist = candidate.point.distanceTo(nearPos);
      const bodyRadius = this.world.currentBody?.radius ?? 8;
      const minDist = Math.max(2.2, bodyRadius * 0.14);
      const idealDist = Math.max(6.5, bodyRadius * 0.34);
      // Scale chain hop distance with body size so chaining feels great on both pebbles & supergiants
      const score = Math.abs(dist - idealDist);
      if (dist > minDist && score < bestScore) {
        bestScore = score;
        bestHit = candidate;
      }
    }

    if (bestHit) {
      this.weakpointPos = new THREE.Vector3(bestHit.x + 0.5, bestHit.y + 0.5, bestHit.z + 0.5);
      // Offset visual indicator outward along surface normal so it sits clearly proud of the rock
      this.weakpointGroup.position
        .copy(this.weakpointPos)
        .addScaledVector(bestHit.normal, 0.85);
      this.weakpointGroup.visible = true;
      this.weakpointLife = 13.5;
      this.particles.spawnShockwave(this.weakpointGroup.position, bestHit.normal, 0xfde047, 2.6);
    }
  }

  private getFramingDistance(radius: number): number {
    const base = Math.max(16.5, radius * 3.15);
    // Pull back gently on portrait mobile viewports so the planet fits comfortably between HUD bars
    const portraitBoost =
      this.camera.aspect < 1 ? Math.min(1.85, 1.06 / Math.max(0.46, this.camera.aspect)) : 1;
    return base * portraitBoost;
  }

  private syncDroneFleet(): void {
    const s = this.store.getStats();
    this.drones.syncFleet({
      scoutCount: s.scoutCount,
      bargeCount: s.bargeCount,
      trenchCount: s.trenchCount,
      seekerCount: s.seekerCount,
      droneDamage: s.droneDamage,
      droneFireRate: s.droneFireRate,
      droneAoE: s.droneAoE,
    });
  }

  private syncVisualUpgrades(): void {
    const state = this.store.getState();
    const stats = this.store.getStats();
    let totalAlloys = 0;
    for (const count of Object.values(state.alloys)) {
      totalAlloys += count;
    }

    const shipVisuals = computeMothershipUpgrades(state.skills, {
      supernovaCount: state.supernovaCount,
      equippedRelicCount: state.equippedRelicIds.length,
      totalAlloys,
    });
    this.mothership.syncUpgrades(shipVisuals);

    const droneVisuals = computeDroneUpgrades(state.skills, {
      droneWeakpointHunter: stats.droneWeakpointHunter,
      totalAlloys,
    });
    this.drones.syncUpgrades(droneVisuals);
  }

  setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
  }

  setModalOpen(open: boolean): void {
    this.modalOpen = open;
    if (open) {
      this.isMiningHeld = false;
    }
  }

  resetCamera(): void {
    const body = this.store.getCurrentBody();
    this.targetTheta = 0.65;
    this.targetPhi = 1.12;
    this.targetDistance = this.getFramingDistance(body.radius);
  }

  triggerXRayPulse(): boolean {
    const stats = this.store.getStats();
    if (!stats.xrayUnlocked || this.xrayCooldown > 0) return false;
    this.xrayRemaining = stats.xrayDuration;
    this.xrayCooldown = stats.xrayDuration + 10;
    this.world.setXRayMode(true);
    audioManager.playUpgrade();
    this.syncTelemetry();
    return true;
  }

  triggerSuperWeapon(
    kind: 'solar_lance' | 'antimatter_bomb' | 'swarm_frenzy',
    isAuto = false,
  ): boolean {
    if (!getUnlockedFeatures(this.store.getState()).overdrive) return false;
    const costs = { solar_lance: 50, antimatter_bomb: 75, swarm_frenzy: 100 };

    const stats = this.store.getStats();
    const body = this.store.getCurrentBody();
    const giantMult = body.tier >= 7 ? stats.giantDamageMultiplier : 1;

    if (kind === 'swarm_frenzy') {
      if (!this.store.consumeOverdrive(costs[kind])) return false;
      if (stats.overdriveRefundPct > 0) {
        this.store.telemetry.overdriveCharge = Math.min(
          100,
          this.store.telemetry.overdriveCharge + costs[kind] * stats.overdriveRefundPct,
        );
      }
      this.store.recordOverdriveUse('swarm_frenzy');
      this.store.setSwarmFrenzyRemaining(10);
      if (!isAuto) {
        audioManager.playCoreShatter();
        this.store.pushToast(
          'SWARM FRENZY ACTIVATED!',
          '3× Drone Fire Rate & 2× Drone Damage for 10 seconds!',
          '#fde047',
        );
      }
      return true;
    }

    // Validate target hit BEFORE consuming Overdrive so missed activations never waste charge
    const hit = this.currentHover ?? this.world.findSurfaceTarget(true);
    if (!hit) return false;
    if (!this.store.consumeOverdrive(costs[kind])) return false;
    if (stats.overdriveRefundPct > 0) {
      this.store.telemetry.overdriveCharge = Math.min(
        100,
        this.store.telemetry.overdriveCharge + costs[kind] * stats.overdriveRefundPct,
      );
    }
    this.store.recordOverdriveUse(kind);
    this.mothership.triggerRecoil(0.75);
    this.addTrauma(0.55);
    this.triggerHitStop(0.055, -1.6);

    if (kind === 'solar_lance') {
      // Bore a deep core-piercing plasma trench toward the core without overlapping-sphere damage stacking
      const dir = new THREE.Vector3().subVectors(hit.point, this.camera.position).normalize();
      const pierceLen = Math.min(36, Math.ceil(body.diameter * 0.55));
      const lanceRadius = Math.max(1.6, Math.min(4.8, stats.miningRadius * 0.95));
      const lanceDmg = stats.beamDamage * 5.2 * giantMult;
      const stepSize = Math.max(1.8, lanceRadius * 1.25);

      let totalBroken = 0;
      let totalCred = 0;
      let coreHitNow = false;
      let completedNow = false;

      const endPoint = hit.point.clone().addScaledVector(dir, pierceLen);
      this.particles.spawnTransientBeam(this.camera.position.clone().addScaledVector(dir, 3), endPoint, 0xffe45e, 0.55);
      this.particles.spawnShockwave(hit.point, hit.normal, 0xffe45e, lanceRadius * 2.5);
      this.particles.spawnSparks(hit.point, 24, 0xffe45e);

      for (let step = 0; step <= pierceLen; step += stepSize) {
        const px = Math.round(hit.x + dir.x * step);
        const py = Math.round(hit.y + dir.y * step);
        const pz = Math.round(hit.z + dir.z * step);
        const res = this.world.excavate(px, py, pz, lanceRadius, lanceDmg, {
          coreDamageMult: stats.coreDamageMultiplier * 1.2,
          hardnessPenetration: Math.min(0.8, stats.hardnessPenetration + 0.1),
        });
        if (res.broken.length > 0) {
          totalBroken += res.broken.length;
          totalCred += this.store.recordBrokenVoxels(
            res.broken.map((b) => b.material),
            true,
            false,
            'overdrive',
            'overdrive',
          );
        }
        if (res.coreShatteredNow) coreHitNow = true;
        if (res.bodyCompletedNow) completedNow = true;
      }

      this.shakeIntensity = 0.95;
      if (!isAuto) audioManager.playCoreShatter();
      if (totalBroken > 0) {
        this.emitScreenPopup(hit.point, `SOLAR LANCE +${formatNumber(totalCred)}`, '#fde047', true);
      }
      if (coreHitNow) this.onCoreShatteredFX();
      if (completedNow) this.onBodyFinished();
      this.syncTelemetry();
      return true;
    }

    if (kind === 'antimatter_bomb') {
      const bombRadius = Math.max(3.2, Math.min(9.5, stats.miningRadius * 1.55 + 1.6));
      const bombDmg = stats.beamDamage * 6.5 * giantMult;
      const res = this.world.excavate(hit.x, hit.y, hit.z, bombRadius, bombDmg, {
        coreDamageMult: stats.coreDamageMultiplier * 1.1,
        hardnessPenetration: Math.min(0.82, stats.hardnessPenetration + 0.12),
      });

      this.particles.spawnShockwave(hit.point, hit.normal, 0xc084fc, bombRadius * 2.4);
      this.particles.spawnShockwave(hit.point, hit.normal, 0x38bdf8, bombRadius * 1.6);
      this.particles.spawnSparks(hit.point, 36, 0xc084fc);
      this.particles.spawnVoxelBurst(hit.x, hit.y, hit.z, 0x38bdf8, 28, 2.2);
      this.shakeIntensity = 1.25;
      if (!isAuto) audioManager.playCoreShatter();

      if (res.broken.length > 0) {
        const cred = this.store.recordBrokenVoxels(
          res.broken.map((b) => b.material),
          true,
          false,
          'overdrive',
          'overdrive',
        );
        this.emitScreenPopup(hit.point, `ANTIMATTER +${formatNumber(cred)}`, '#c084fc', true);
      }
      if (res.coreShatteredNow) this.onCoreShatteredFX();
      if (res.bodyCompletedNow) this.onBodyFinished();
      this.syncTelemetry();
      return true;
    }

    return false;
  }

  triggerCleanupSweep(): boolean {
    if (this.implosionActive || !this.world.coreShattered) return false;
    if (this.world.remainingVoxels <= 0 || this.world.totalInitialVoxels <= 0) return false;
    const stats = this.store.getStats();
    const remainingRatio = this.world.remainingVoxels / this.world.totalInitialVoxels;
    if (remainingRatio > stats.cleanupSweepThreshold) return false;

    const swept = this.world.sweepAllRemainingVoxels();
    if (swept.length === 0) return false;

    const body = this.store.getCurrentBody();
    const earned = this.store.recordBrokenVoxels(swept, true, false, 'manualBeam', 'manualBeam');
    const origin = new THREE.Vector3(0, 0, 0);
    const camDir = this.camera.position.clone().normalize();
    this.particles.spawnShockwave(origin, camDir, 0x34d399, body.radius * 2.1);
    this.particles.spawnSparks(origin, 36, 0x34d399);
    this.particles.spawnMagneticLoot(0, 0, 0, 0x34d399, 14);
    this.addTrauma(0.5);
    audioManager.playCoreShatter();
    this.emitScreenPopup(origin, `SWEEP 100% +${formatNumber(earned)}`, '#34d399', true);
    this.onBodyFinished();
    this.syncTelemetry();
    return true;
  }

  triggerBlackHoleCollapse(isAuto = false): boolean {
    if (this.implosionActive) return false;
    const body = this.store.getCurrentBody();
    const isFullClear = this.world.remainingVoxels === 0;
    if (!isFullClear && !this.world.coreShattered) return false;

    this.implosionActive = true;
    this.implosionElapsed = 0;
    this.implosionSnapped = false;
    this.implosionPeakRadius = Math.max(2.2, body.radius * 0.36);
    this.blackHoleGroup.visible = true;
    this.blackHoleGroup.scale.setScalar(0.01);

    // Salvage partial credits if collapsing leftover outer shell after cracking the core
    if (!isFullClear && this.world.remainingVoxels > 0 && !body.isSandbox) {
      const leftover = this.world.remainingVoxels;
      const salvage = Math.max(
        5,
        Math.round(leftover * body.valueMultiplier * this.store.getStats().valueMultiplier * 0.35),
      );
      const granted = this.store.grantDirectCredits(salvage);
      if (!isAuto) {
        this.store.pushToast(
          `BLACK HOLE COLLAPSE — ${body.name.toUpperCase()}`,
          `Singularity vacuumed ${formatNumber(leftover)} remaining voxels (+${formatNumber(granted)} salvage)!`,
          '#c084fc',
        );
      }
    }

    audioManager.playBlackHoleImplosion(isAuto);
    this.particles.spawnImplosionVortex(body.radius, 150, body.atmosphereColor);
    this.store.recordBlackHoleCollapse();
    this.shakeIntensity = isAuto ? 0.35 : 0.6;
    return true;
  }

  private onBodyFinished(): void {
    this.store.handleBodyCompleted();
    this.triggerBlackHoleCollapse(this.store.getState().settings.autoCollapse);
  }

  private updateBlackHoleImplosion(dt: number): void {
    if (!this.implosionActive) return;

    this.implosionElapsed += dt;
    const t = this.implosionElapsed;
    const body = this.store.getCurrentBody();

    // Always billboard the voxel photon lensing ring toward the camera & spin the voxel accretion disk
    this.lensingRing.lookAt(this.camera.position);
    this.accretionDisk.rotation.y += (4.2 + t * 5.8) * dt;
    this.eventHorizon.rotation.y -= (1.4 + t * 2.5) * dt;

    if (t < 1.75) {
      // Phase 1: Gravitational collapse & inward swirl (0 -> 1.75s)
      const p = t / 1.75;
      const easeOut = 1 - Math.pow(1 - p, 3);
      const bhScale = Math.max(0.05, easeOut * this.implosionPeakRadius);
      this.blackHoleGroup.scale.setScalar(bhScale);

      // Pull & twist any remaining voxel shell right into the event horizon
      const shellScale = Math.max(0.001, 1 - Math.pow(p, 1.8));
      this.world.group.scale.setScalar(shellScale);
      this.world.group.rotation.y += (1.5 + p * 8.5) * dt;
      this.world.group.rotation.x += p * 2.2 * dt;

      // Continuous subtle gravity rumble shake
      this.shakeIntensity = Math.max(this.shakeIntensity, 0.14 + p * 0.42);
    } else if (t < 2.2) {
      // Phase 2: Relativistic Singularity Snap & Flash (1.75s -> 2.2s)
      const snapP = (t - 1.75) / 0.45;
      const pinch = Math.max(0.001, (1 - snapP) * this.implosionPeakRadius);
      this.blackHoleGroup.scale.setScalar(pinch);
      this.world.group.scale.setScalar(0.001);

      if (!this.implosionSnapped && t >= 1.8) {
        this.implosionSnapped = true;
        this.addTrauma(0.95);
        this.triggerHitStop(0.11, -3.2);
        const origin = new THREE.Vector3(0, 0, 0);
        const camDir = this.camera.position.clone().normalize();
        this.particles.spawnShockwave(origin, camDir, 0xc084fc, body.radius * 2.4);
        this.particles.spawnShockwave(origin, camDir, 0xfde047, body.radius * 1.7);
        this.particles.spawnSparks(origin, 48, 0xfde047);
        this.particles.spawnSparks(origin, 36, 0xc084fc);
      }
    } else {
      // Phase 3: Seamless respawn of fresh celestial body (or next Endless Sector)
      this.implosionActive = false;
      this.blackHoleGroup.visible = false;
      this.world.group.scale.set(1, 1, 1);
      this.world.group.rotation.set(0, 0, 0);

      if (body.id.startsWith('endless-')) {
        this.store.launchEndlessSector(this.store.getState().endlessSectorLevel);
      } else if (body.id.startsWith('custom-')) {
        this.store.launchCustomBody(body);
      } else {
        const s = this.store.getState();
        const shouldAdvance = s.settings.autoAdvanceBody && this.store.hasAutoAdvanceUnlocked();
        const nextId = shouldAdvance ? this.store.getHighestUnlockedBodyId() : body.id;
        // Generate a fresh procedural variant within the archetype on every respawn!
        this.store.selectBody(nextId, true, nextId === body.id);
      }
    }
  }

  private bindEvents(): void {
    const dom = this.renderer.domElement;

    dom.addEventListener('pointerdown', this.handlePointerDown);
    window.addEventListener('pointermove', this.handlePointerMove);
    window.addEventListener('pointerup', this.handlePointerUp);
    window.addEventListener('pointercancel', this.handlePointerUp);
    dom.addEventListener('wheel', this.handleWheel, { passive: false });
    dom.addEventListener('contextmenu', this.handleContextMenu);
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('resize', this.handleResize);
  }

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private updatePointerNdc(clientX: number, clientY: number): void {
    const rect = this.renderer.domElement.getBoundingClientRect();
    this.pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    this.pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  }

  private handlePointerDown = (e: PointerEvent): void => {
    this.updatePointerNdc(e.clientX, e.clientY);
    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;

    if (e.pointerType === 'touch') {
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      // 2+ fingers: cancel mining and begin smooth pinch-zoom + 2-finger orbit
      if (this.activePointers.size >= 2) {
        this.isMiningHeld = false;
        this.isOrbitDragging = false;
        this.activeMiningPointerId = null;
        const pts = Array.from(this.activePointers.values());
        this.pinchStartDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        this.pinchStartTargetDist = this.targetDistance;
        this.pinchPrevMidX = (pts[0].x + pts[1].x) * 0.5;
        this.pinchPrevMidY = (pts[0].y + pts[1].y) * 0.5;
        return;
      }

      // 1-finger touch: tap a Golden Meteor, mine if touching the planet, or orbit if touching empty space!
      if (this.tryHitBonusMeteor()) {
        return;
      }
      const hit = this.raycastFromPointer();
      this.currentHover = hit;
      if (hit) {
        this.isMiningHeld = true;
        this.isOrbitDragging = false;
        this.activeMiningPointerId = e.pointerId;
        this.beamTickAccumulator = 0;
        if (this.critCooldown <= 0) {
          this.critCooldown = 0.34;
          this.performManualStrike(hit, true);
        }
      } else {
        this.isOrbitDragging = true;
        this.isMiningHeld = false;
        this.activeMiningPointerId = null;
      }
      return;
    }

    if (e.button === 2 || e.button === 1 || (e.button === 0 && e.shiftKey)) {
      this.isOrbitDragging = true;
      return;
    }

    if (e.button === 0) {
      this.isMiningHeld = true;
      this.beamTickAccumulator = 0;

      // Check if player clicked a passing Golden Meteor first!
      if (this.tryHitBonusMeteor()) {
        return;
      }

      // Focused crit burst strike on click when ready
      const hit = this.raycastFromPointer();
      this.currentHover = hit;
      if (hit && this.critCooldown <= 0) {
        this.critCooldown = 0.55;
        this.performManualStrike(hit, true);
      }
    }
  };

  private handlePointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      if (!this.activePointers.has(e.pointerId)) return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

      if (this.activePointers.size >= 2) {
        const pts = Array.from(this.activePointers.values());
        const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
        const midX = (pts[0].x + pts[1].x) * 0.5;
        const midY = (pts[0].y + pts[1].y) * 0.5;

        if (this.pinchStartDist > 8 && dist > 8) {
          const ratio = this.pinchStartDist / dist;
          this.targetDistance = Math.max(
            this.minDistance,
            Math.min(this.maxDistance, this.pinchStartTargetDist * ratio),
          );
        }

        const dx = midX - this.pinchPrevMidX;
        const dy = midY - this.pinchPrevMidY;
        this.targetTheta -= dx * 0.0065;
        this.targetPhi = Math.max(0.12, Math.min(Math.PI - 0.12, this.targetPhi - dy * 0.0065));
        this.pinchPrevMidX = midX;
        this.pinchPrevMidY = midY;
        return;
      }

      if (this.isOrbitDragging) {
        const dx = e.clientX - this.lastPointerX;
        const dy = e.clientY - this.lastPointerY;
        this.targetTheta -= dx * 0.0075;
        this.targetPhi = Math.max(0.12, Math.min(Math.PI - 0.12, this.targetPhi - dy * 0.0075));
      } else if (this.isMiningHeld && this.activeMiningPointerId === e.pointerId) {
        this.updatePointerNdc(e.clientX, e.clientY);
      }

      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      return;
    }

    this.updatePointerNdc(e.clientX, e.clientY);

    if (this.isOrbitDragging) {
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.targetTheta -= dx * 0.0065;
      this.targetPhi = Math.max(0.12, Math.min(Math.PI - 0.12, this.targetPhi - dy * 0.0065));
    }

    this.lastPointerX = e.clientX;
    this.lastPointerY = e.clientY;
  };

  private handlePointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'touch') {
      this.activePointers.delete(e.pointerId);
      if (e.pointerId === this.activeMiningPointerId) {
        this.isMiningHeld = false;
        this.activeMiningPointerId = null;
      }
      if (this.activePointers.size < 2) {
        this.pinchStartDist = 0;
      }
      if (this.activePointers.size === 0) {
        this.isOrbitDragging = false;
        this.isMiningHeld = false;
        this.pointerNdc.set(-99, -99);
      }
      return;
    }

    if (e.button === 0) {
      this.isMiningHeld = false;
    }
    if (e.button === 2 || e.button === 1 || e.button === 0) {
      this.isOrbitDragging = false;
    }
  };

  private handleWheel = (e: WheelEvent): void => {
    e.preventDefault();
    const zoomFactor = 1 + Math.sign(e.deltaY) * 0.12;
    this.targetDistance = Math.max(
      this.minDistance,
      Math.min(this.maxDistance, this.targetDistance * zoomFactor),
    );
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    const key = e.key.toLowerCase();
    this.keysPressed.add(key);
    if (key === 'r') this.resetCamera();
    if (key === 'x') this.triggerXRayPulse();
    if (key === '1') this.triggerSuperWeapon('solar_lance');
    if (key === '2') this.triggerSuperWeapon('antimatter_bomb');
    if (key === '3') this.triggerSuperWeapon('swarm_frenzy');
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    this.keysPressed.delete(e.key.toLowerCase());
  };

  private handleResize = (): void => {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.composer.setSize(w, h);
    this.gtaoPass.setSize(w, h);
    this.bloomPass.setSize(
      this.isMobile ? Math.max(1, Math.floor(w * 0.5)) : w,
      this.isMobile ? Math.max(1, Math.floor(h * 0.5)) : h,
    );
  };

  private raycastFromPointer(): VoxelHit | null {
    if (this.pointerNdc.x < -1 || this.pointerNdc.x > 1 || this.pointerNdc.y < -1 || this.pointerNdc.y > 1) {
      return null;
    }
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    return this.world.raycast(this.raycaster.ray.origin, this.raycaster.ray.direction, this.maxDistance * 2.5);
  }

  private performManualStrike(hit: VoxelHit, isCrit: boolean, isContinuous = false): void {
    const stats = this.store.getStats();
    const body = this.store.getCurrentBody();
    const giantMult = body.tier >= 7 ? stats.giantDamageMultiplier : 1;
    const siphonMult = 1 + this.world.getCompletionRatio() * 100 * stats.gravitySiphonPerPercent;
    const isEcho = stats.temporalEchoChance > 0 && Math.random() < stats.temporalEchoChance;
    const mech = body.anomalyMechanic;
    const isArmored = mech === 'armored_hull' || mech === 'singularity_flux';
    const anomalyDmgMult = isArmored ? (isCrit ? 2.2 : 0.65) : 1.0;
    const cryoRadiusMult = mech === 'cryo_shatter' && isCrit ? 1.35 : 1.0;
    const dmg =
      stats.beamDamage *
      giantMult *
      siphonMult *
      anomalyDmgMult *
      (isCrit ? stats.critMultiplier : 1) *
      (isEcho ? 2 : 1);
    const radius = (stats.miningRadius + (isCrit ? stats.critRadiusBonus : 0)) * cryoRadiusMult;

    const res = this.world.excavate(hit.x, hit.y, hit.z, radius, dmg, {
      coreDamageMult: stats.coreDamageMultiplier,
      hardnessPenetration: stats.hardnessPenetration,
      chainChance: stats.chainFractureChance,
      deepBoreDepth: stats.deepBoreDepth,
    });

    if (isCrit) {
      this.addTrauma(0.24);
      this.mothership.triggerRecoil(0.45);
      this.particles.spawnShockwave(hit.point, hit.normal, 0x38bdf8, Math.max(2.2, radius * 1.45));
      audioManager.playCritBurst();

      // Quantum Prismatic Ricochet beams on Crit Burst
      for (let r = 0; r < stats.prismaticRicochets; r++) {
        const alt = this.world.findSurfaceTarget(true);
        if (!alt) break;
        this.particles.spawnTransientBeam(hit.point, alt.point, 0x2dd4bf, 0.28);
        const ric = this.world.excavate(alt.x, alt.y, alt.z, Math.max(1.2, radius * 0.75), dmg * 0.75, {
          coreDamageMult: stats.coreDamageMultiplier,
          hardnessPenetration: stats.hardnessPenetration,
        });
        if (ric.broken.length > 0) {
          const rCred = this.store.recordBrokenVoxels(
            ric.broken.map((b) => b.material),
            true,
            true,
            'clickCrit',
            'clickCrit',
          );
          this.particles.spawnVoxelBurst(alt.x, alt.y, alt.z, 0x2dd4bf, 3, 1.2);
          this.emitScreenPopup(alt.point, `PRISM +${formatNumber(rCred)}`, '#2dd4bf', false);
        }
        if (ric.coreShatteredNow) this.onCoreShatteredFX();
        if (ric.bodyCompletedNow) this.onBodyFinished();
      }
    }

    if (res.broken.length === 0) {
      audioManager.playHitTick();
      if (isCrit) {
        this.emitScreenPopup(hit.point, 'CRIT!', '#fde047', true);
      }
    }

    if (res.broken.length > 0) {
      this.manualBreakCounter += res.broken.length;
      const credits = this.store.recordBrokenVoxels(
        res.broken.map((b) => b.material),
        true,
        true,
        isCrit ? 'clickCrit' : 'manualBeam',
        isCrit ? 'clickCrit' : 'manualBeam',
      );

      // Spawn instanced mini-voxel shatter debris + fiery impact sparks + magnetic ore nuggets
      this.particles.spawnSparks(hit.point, isCrit ? 10 : 4, isCrit ? 0xfde047 : 0xffb84d);
      const sampleStep = Math.max(1, Math.floor(res.broken.length / 8));
      let hasRare = false;
      for (let i = 0; i < res.broken.length; i += sampleStep) {
        const b = res.broken[i];
        const def = MATERIALS[b.material];
        if (def.category === 'ore' || def.category === 'exotic' || def.category === 'relic') {
          hasRare = true;
          this.particles.spawnMagneticLoot(b.x, b.y, b.z, def.color, 2);
        } else if (i === 0) {
          this.particles.spawnMagneticLoot(b.x, b.y, b.z, def.color, 1);
        }
        this.particles.spawnVoxelBurst(b.x, b.y, b.z, def.color, isCrit ? 4 : 2, isCrit ? 1.3 : 1);
      }

      // Pick the highest-priority broken material so rare gems/crystals/ores sing through stone AoE,
      // while also tracking the dominant common base material for smooth continuous digging between accents
      const groupPriority: Record<string, number> = {
        stone: 0,
        metal: 1,
        magma: 2,
        oreRock: 3,
        crystal: 4,
        gem: 5,
      };
      let featuredMat = res.broken[0].material;
      let featuredScore = -1;
      const baseCounts: Partial<Record<'stone' | 'metal' | 'magma', number>> = {};
      for (const b of res.broken) {
        const def = MATERIALS[b.material];
        const score = b.material === MaterialId.CoreMatter ? 10 : (groupPriority[def.shaderGroup] ?? 0);
        if (score > featuredScore) {
          featuredScore = score;
          featuredMat = b.material;
        }
        if (def.shaderGroup === 'stone' || def.shaderGroup === 'metal' || def.shaderGroup === 'magma') {
          baseCounts[def.shaderGroup] = (baseCounts[def.shaderGroup] ?? 0) + 1;
        }
      }
      const primaryGroup = MATERIALS[featuredMat].shaderGroup;
      let baseGroup = primaryGroup;
      let topBaseCount = 0;
      for (const grp of ['stone', 'metal', 'magma'] as const) {
        const c = baseCounts[grp] ?? 0;
        if (c > topBaseCount) {
          topBaseCount = c;
          baseGroup = grp;
        }
      }
      audioManager.playVoxelPop(hasRare, res.hitCore, primaryGroup, featuredMat, {
        isContinuous,
        isCrit,
        brokenCount: res.broken.length,
        baseGroup,
      });
      this.mothership.triggerCollectorPulse();

      // Track proximity to core for Core Exposure Escalation lighting!
      const hitDistToCenter = Math.hypot(hit.x, hit.y, hit.z);
      if (hitDistToCenter < body.coreRadius * 2.4) {
        this.coreExposurePulse = Math.min(1.0, this.coreExposurePulse + 0.25);
      }

      const label = isEcho
        ? `ECHO +${formatNumber(credits)}`
        : isCrit
          ? `CRIT +${formatNumber(credits)}`
          : `+${formatNumber(credits)}`;
      this.emitScreenPopup(
        hit.point,
        label,
        res.hitCore ? '#ff3d8b' : isEcho ? '#2dd4bf' : isCrit ? '#fde047' : hasRare ? '#38f9b5' : '#e2e8f0',
        isCrit || isEcho,
      );

      // 1. TECTONIC WEAKPOINT HIT & CHAIN!
      if (this.weakpointPos) {
        const wpDist = hit.point.distanceTo(this.weakpointPos);
        if (wpDist <= Math.max(2.4, radius + 1.35)) {
          this.detonateWeakpoint(hit.normal, dmg, radius, isCrit, false);
        }
      }

      // 2. VOLATILE CRYSTAL / MAGMA POCKET DETONATION!
      if (this.volatileCooldown <= 0) {
        const volatileVoxel = res.broken.find(
          (b) =>
            b.material === MaterialId.MagmaRock ||
            b.material === MaterialId.SolarPlasma ||
            b.material === MaterialId.AmethystOre ||
            b.material === MaterialId.DiamondOre ||
            b.material === MaterialId.ExoticQuartz ||
            b.material === MaterialId.Solarite,
        );
        if (volatileVoxel && Math.random() < 0.14 + stats.volatileChanceBonus) {
          this.volatileCooldown = 1.4;
          const vRad = Math.min(7.5, Math.max(3.0, radius + 1.4) * stats.volatileRadiusMult);
          const vPos = new THREE.Vector3(
            volatileVoxel.x + 0.5,
            volatileVoxel.y + 0.5,
            volatileVoxel.z + 0.5,
          );
          const vColor = MATERIALS[volatileVoxel.material].color;
          const vBlast = this.world.excavate(
            volatileVoxel.x,
            volatileVoxel.y,
            volatileVoxel.z,
            vRad,
            dmg * 4.5,
            {
              coreDamageMult: stats.coreDamageMultiplier,
              hardnessPenetration: stats.hardnessPenetration,
            },
          );
          this.addTrauma(0.45);
          this.triggerHitStop(0.045, -1.0);
          audioManager.playVolatileBlast();
          this.particles.spawnShockwave(vPos, hit.normal, vColor, vRad * 2.1);
          this.particles.spawnVoxelBurst(volatileVoxel.x, volatileVoxel.y, volatileVoxel.z, vColor, 14, 1.8);
          if (vBlast.broken.length > 0) {
            const vbCred = this.store.recordBrokenVoxels(
              vBlast.broken.map((b) => b.material),
              true,
              true,
              'manualBeam',
              'volatile',
            );
            this.emitScreenPopup(vPos, `VOLATILE +${formatNumber(vbCred)}`, '#ff7b29', true);
          }
          if (vBlast.coreShatteredNow) this.onCoreShatteredFX();
          if (vBlast.bodyCompletedNow) this.onBodyFinished();

          // Void Echo Anomaly: Volatile detonations ripple a 2nd void shockwave
          if (body.anomalyMechanic === 'void_echo') {
            const echoBlast = this.world.excavate(
              volatileVoxel.x,
              volatileVoxel.y,
              volatileVoxel.z,
              Math.min(8.5, vRad * 1.25),
              dmg * 2.6,
              {
                coreDamageMult: stats.coreDamageMultiplier,
                hardnessPenetration: stats.hardnessPenetration,
              },
            );
            this.particles.spawnShockwave(vPos, hit.normal, 0xa855f7, vRad * 2.6);
            if (echoBlast.broken.length > 0) {
              const eCred = this.store.recordBrokenVoxels(
                echoBlast.broken.map((b) => b.material),
                true,
                true,
                'manualBeam',
                'volatile',
              );
              this.emitScreenPopup(vPos, `VOID ECHO +${formatNumber(eCred)}`, '#c084fc', true);
            }
            if (echoBlast.coreShatteredNow) this.onCoreShatteredFX();
            if (echoBlast.bodyCompletedNow) this.onBodyFinished();
          }
        }
      }

      // Seismic Detonator every 20th manual voxel broken
      if (stats.seismicUnlocked && this.manualBreakCounter >= 20) {
        this.manualBreakCounter -= 20;
        const blast = this.world.excavate(
          hit.x,
          hit.y,
          hit.z,
          stats.seismicRadius,
          dmg * stats.seismicPowerMult,
          {
            coreDamageMult: stats.coreDamageMultiplier,
            hardnessPenetration: stats.hardnessPenetration,
          },
        );
        this.particles.spawnShockwave(hit.point, hit.normal, 0xc084fc, stats.seismicRadius * 1.6);
        this.addTrauma(0.38);
        this.triggerHitStop(0.04, -0.8);
        if (blast.broken.length > 0) {
          const bCred = this.store.recordBrokenVoxels(
            blast.broken.map((b) => b.material),
            true,
            true,
            'manualBeam',
            'seismic',
          );
          this.emitScreenPopup(hit.point, `SEISMIC +${formatNumber(bCred)}`, '#c084fc', true);
        }
        if (blast.coreShatteredNow) this.onCoreShatteredFX();
        if (blast.bodyCompletedNow) this.onBodyFinished();
      }
    }

    if (res.coreShatteredNow) this.onCoreShatteredFX();
    if (res.bodyCompletedNow) this.onBodyFinished();
    this.syncTelemetry();
  }

  private detonateWeakpoint(
    normal: THREE.Vector3,
    baseDmg: number,
    baseRadius: number,
    isCrit: boolean,
    byDrone: boolean,
  ): void {
    if (!this.weakpointPos) return;
    const stats = this.store.getStats();
    const body = this.store.getCurrentBody();
    const prevWp = this.weakpointPos.clone();
    this.weakpointChain++;
    this.store.recordWeakpointHit(this.weakpointChain);

    const isArmored =
      body.anomalyMechanic === 'armored_hull' || body.anomalyMechanic === 'singularity_flux';
    const wpAnomalyBonus = isArmored ? 2.2 : 1.0;
    const wpMult = (4.5 + Math.min(10, this.weakpointChain - 1) * 0.75) * wpAnomalyBonus;
    const wpRadius = Math.max(2.4, Math.min(8.5, baseRadius + 1.8));
    const wpRes = this.world.excavate(
      Math.floor(prevWp.x),
      Math.floor(prevWp.y),
      Math.floor(prevWp.z),
      wpRadius,
      baseDmg * wpMult,
      {
        coreDamageMult: stats.coreDamageMultiplier,
        hardnessPenetration: stats.hardnessPenetration,
      },
    );

    this.addTrauma(byDrone ? 0.22 : 0.42);
    if (!byDrone) {
      this.triggerHitStop(0.048, -1.2);
      this.mothership.triggerRecoil(0.6);
    }
    audioManager.playWeakpointHit(this.weakpointChain);
    this.particles.spawnShockwave(prevWp, normal, 0xfde047, wpRadius * 2.2);
    this.particles.spawnSparks(prevWp, 20, 0xfde047);

    const odGain = this.store.telemetry.pulsarSurgeActive ? 8 : 4;
    this.store.telemetry.overdriveCharge = Math.min(100, this.store.telemetry.overdriveCharge + odGain);

    const creditSource = byDrone ? 'drones' : isCrit ? 'clickCrit' : 'manualBeam';
    if (wpRes.broken.length > 0) {
      const wpCred = this.store.recordBrokenVoxels(
        wpRes.broken.map((b) => b.material),
        !byDrone,
        true,
        creditSource,
        'weakpoint',
      );
      const chainBonus = this.store.grantDirectCredits(
        wpCred * (0.35 + Math.min(10, this.weakpointChain) * 0.15),
        creditSource,
      );
      this.emitScreenPopup(
        prevWp,
        `${byDrone ? 'DRONE WP' : 'WEAKPOINT'} ×${this.weakpointChain} +${formatNumber(wpCred + chainBonus)}`,
        '#fde047',
        true,
      );
    } else {
      this.emitScreenPopup(prevWp, `WEAKPOINT ×${this.weakpointChain}!`, '#fde047', true);
    }
    if (wpRes.coreShatteredNow) this.onCoreShatteredFX();
    if (wpRes.bodyCompletedNow) this.onBodyFinished();

    // Relic Special: Weakpoint Core Lance pierces a glowing shaft straight toward the planetary core
    if (stats.weakpointCoreLance) {
      const toCore = prevWp.clone().negate().normalize();
      const lanceSteps = Math.min(10, Math.max(3, Math.round(body.radius * 0.35)));
      const lanceEnd = prevWp.clone().addScaledVector(toCore, lanceSteps);
      this.particles.spawnTransientBeam(prevWp, lanceEnd, 0x2dd4bf, 0.38);
      for (let s = 2; s <= lanceSteps; s += 2) {
        const lx = Math.round(prevWp.x + toCore.x * s);
        const ly = Math.round(prevWp.y + toCore.y * s);
        const lz = Math.round(prevWp.z + toCore.z * s);
        const lRes = this.world.excavate(lx, ly, lz, 1.8, baseDmg * 3.2, {
          coreDamageMult: stats.coreDamageMultiplier * 1.25,
          hardnessPenetration: stats.hardnessPenetration,
        });
        if (lRes.broken.length > 0) {
          this.store.recordBrokenVoxels(
            lRes.broken.map((b) => b.material),
            !byDrone,
            false,
            creditSource,
            'weakpoint',
          );
        }
        if (lRes.coreShatteredNow) this.onCoreShatteredFX();
        if (lRes.bodyCompletedNow) this.onBodyFinished();
      }
    }

    // Anomaly Mechanic: Void Echo detonates a 2nd shockwave on Weakpoints
    if (body.anomalyMechanic === 'void_echo') {
      const echoRes = this.world.excavate(
        Math.floor(prevWp.x),
        Math.floor(prevWp.y),
        Math.floor(prevWp.z),
        Math.min(9.0, wpRadius * 1.25),
        baseDmg * wpMult * 0.55,
        {
          coreDamageMult: stats.coreDamageMultiplier,
          hardnessPenetration: stats.hardnessPenetration,
        },
      );
      this.particles.spawnShockwave(prevWp, normal, 0xa855f7, wpRadius * 2.6);
      if (echoRes.broken.length > 0) {
        const eCred = this.store.recordBrokenVoxels(
          echoRes.broken.map((b) => b.material),
          !byDrone,
          true,
          creditSource,
          'weakpoint',
        );
        this.emitScreenPopup(prevWp, `VOID ECHO +${formatNumber(eCred)}`, '#c084fc', true);
      }
      if (echoRes.coreShatteredNow) this.onCoreShatteredFX();
      if (echoRes.bodyCompletedNow) this.onBodyFinished();
    }

    // Immediately chain to a nearby surface voxel!
    this.weakpointPos = null;
    this.weakpointGroup.visible = false;
    this.spawnWeakpoint(prevWp);
  }

  private onCoreShatteredFX(): void {
    const body = this.store.getCurrentBody();
    const isMilestoneMoment = this.store.handleCoreShattered();
    const quiet = this.store.getState().settings.autoCollapse && !isMilestoneMoment;
    audioManager.playCoreShatter(quiet);
    this.addTrauma(quiet ? 0.45 : 0.92);
    this.triggerHitStop(quiet ? 0.05 : 0.11, quiet ? -1.2 : -2.8);
    this.mothership.triggerRecoil(0.9);
    this.particles.spawnShockwave(
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 1, 0),
      body.coreGlowColor,
      body.radius * 1.9,
    );
    this.particles.spawnVoxelBurst(0, 0, 0, body.coreGlowColor, 48, 2.6);
  }

  private emitScreenPopup(worldPos: THREE.Vector3, text: string, color: string, isCrit: boolean): void {
    const projected = worldPos.clone().project(this.camera);
    if (projected.z > 1) return;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const x = (projected.x * 0.5 + 0.5) * rect.width + (Math.random() - 0.5) * 24;
    const y = (-projected.y * 0.5 + 0.5) * rect.height + (Math.random() - 0.5) * 16;

    this.onPopup({
      id: this.popupSeq++,
      x,
      y,
      text,
      color,
      isCrit,
    });
  }

  private updateMiningBeamVisual(hit: VoxelHit | null): void {
    const active = this.isMiningHeld && Boolean(hit);
    audioManager.setBeamActive(active);
    if (!active || !hit) {
      this.beamGroup.visible = false;
      this.impactLight.intensity = 0;
      return;
    }

    this.beamGroup.visible = true;
    // Physically fire the player's mining beam from the orbiting Voxel Mothership's emitter turret!
    const start = this.mothership.getEmitterWorldPos();
    const end = hit.point;
    const dir = this.beamDirTmp.subVectors(end, start);
    const len = dir.length();
    const mid = this.beamMidTmp.addVectors(start, end).multiplyScalar(0.5);

    const now = performance.now();
    const unitDir = this.beamUnitDirTmp.copy(dir).normalize();
    const quat = this.beamQuatTmp.setFromUnitVectors(this.upAxisTmp, unitDir);

    // Quantize beam thickness to clean voxel steps (1x = 1/8 core, 1.5x, 2x = 1/4 core)
    const beamStep = this.distance > 48 ? 2.0 : this.distance > 26 ? 1.5 : 1.0;

    this.beamCore.position.copy(mid);
    this.beamCore.quaternion.copy(quat);
    this.beamCore.scale.set(beamStep, len, beamStep);

    const pulse = 1 + Math.sin(now * 0.03) * 0.14;
    const heat = this.store.telemetry.comboHeat;
    const rad = this.store.getStats().miningRadius;
    const beamHex =
      heat > 0.72 || rad >= 6
        ? 0xfde047
        : heat > 0.35 || rad >= 3.5
          ? 0xc084fc
          : rad >= 2
            ? 0x2dd4bf
            : 0x38bdf8;
    (this.beamGlow.material as THREE.MeshBasicMaterial).color.setHex(beamHex);
    (this.impactGlow.material as THREE.MeshBasicMaterial).color.setHex(beamHex);
    if (this.beamRings.length > 0) {
      (this.beamRings[0].material as THREE.MeshBasicMaterial).color.setHex(beamHex);
    }

    this.beamGlow.position.copy(mid);
    this.beamGlow.quaternion.copy(quat);
    this.beamGlow.scale.set(beamStep * pulse, len, beamStep * pulse);

    // Animate 3 stepped voxel energy rings streaming from Mothership emitter to impact voxel
    const ringQuat = this.beamRingQuatTmp.setFromUnitVectors(this.fwdAxisTmp, unitDir);
    const phaseBase = (now * 0.0028) % 1;
    for (let i = 0; i < this.beamRings.length; i++) {
      const t = (phaseBase + i / this.beamRings.length) % 1;
      const ring = this.beamRings[i];
      ring.position.lerpVectors(start, end, t);
      ring.quaternion.copy(ringQuat);
      ring.rotateZ(now * 0.005 + i * 1.1);
      const ringScale = beamStep * (0.75 + Math.sin(t * Math.PI) * 0.55);
      ring.scale.setScalar(ringScale);
    }

    // Rotating nested voxel impact cubes
    this.impactGlow.position.copy(end);
    this.impactGlow.rotation.set(now * 0.006, now * 0.008, 0);
    this.impactGlow.scale.setScalar(beamStep * pulse);

    this.impactCore.position.copy(end);
    this.impactCore.rotation.set(-now * 0.009, now * 0.007, now * 0.004);
    this.impactCore.scale.setScalar(beamStep);

    // Dynamic mining impact bounce light illuminating nearby voxel faces & carved crevices
    this.impactLight.color.setHex(beamHex);
    this.impactLight.position.copy(end).addScaledVector(hit.normal, 0.75);
    this.impactLight.distance = Math.max(12, this.world.boundRadius * 0.65);
    this.impactLight.intensity = (4.5 + heat * 3.5) * pulse;
  }

  private syncTelemetry(): void {
    this.store.updateTelemetry({
      totalInitialVoxels: this.world.totalInitialVoxels,
      remainingVoxels: this.world.remainingVoxels,
      totalInitialCoreVoxels: this.world.totalInitialCoreVoxels,
      remainingCoreVoxels: this.world.remainingCoreVoxels,
      coreShattered: this.world.coreShattered,
      xrayRemaining: this.xrayRemaining,
      xrayCooldown: this.xrayCooldown,
    });
  }

  private tryHitBonusMeteor(): boolean {
    if (this.bonusMeteors.length === 0) return false;
    this.raycaster.setFromCamera(this.pointerNdc, this.camera);
    const meshes = this.bonusMeteors.map((m) => m.mesh);
    const hits = this.raycaster.intersectObjects(meshes, false);
    if (hits.length === 0) return false;

    const hitMesh = hits[0].object as THREE.Mesh;
    const idx = this.bonusMeteors.findIndex((m) => m.mesh === hitMesh);
    if (idx < 0) return false;

    const pos = hitMesh.position.clone();
    this.scene.remove(hitMesh);
    hitMesh.geometry.dispose();
    (hitMesh.material as THREE.Material).dispose();
    this.bonusMeteors.splice(idx, 1);

    const body = this.store.getCurrentBody();
    const shards = Math.max(2, Math.round(body.coreShardReward * 0.45));
    const credits = Math.max(80, Math.round(body.valueMultiplier * this.store.getStats().valueMultiplier * 95));
    this.store.grantMeteorBonus(shards, credits);
    this.particles.spawnSparks(pos, 26, 0xfde047);
    this.particles.spawnShockwave(pos, this.camera.position.clone().normalize(), 0xfde047, Math.max(3, body.radius * 0.5));
    this.emitScreenPopup(pos, `METEOR +${shards} SHARDS`, '#fde047', true);
    audioManager.playCoreShatter();
    return true;
  }

  private updateCosmicEvents(dt: number, body: CelestialBodyDef): void {
    if (this.modalOpen) return;
    // Update active event countdown
    if (this.activeEventTimer > 0) {
      this.activeEventTimer -= dt;
      if (this.activeEventTimer <= 0) {
        this.store.setActiveEvent(null);
        this.keyLight.color.setHex(0xfff2d6);
      } else if (this.store.activeEvent) {
        this.store.activeEvent.remaining = this.activeEventTimer;
      }
    } else {
      this.nextEventCooldown -= dt;
      if (this.nextEventCooldown <= 0 && !this.implosionActive) {
        this.nextEventCooldown = 58 + Math.random() * 26;
        const isFlare = Math.random() < 0.5;
        const quietAuto =
          this.store.getState().settings.autoCollapse || this.store.getState().settings.autoOverdrive;
        if (isFlare) {
          this.activeEventTimer = 20;
          this.keyLight.color.setHex(0xffd27d);
          this.store.setActiveEvent({
            kind: 'solar_flare',
            label: 'SOLAR FLARE',
            detail: '2× Ore Credits & 2× Overdrive Charge',
            remaining: 20,
          });
          if (!quietAuto) {
            this.store.pushToast('COSMIC EVENT: SOLAR FLARE', '2× Credits & 2× Overdrive for 20s!', '#fde047');
            audioManager.playUpgrade();
          }
        } else {
          this.activeEventTimer = 18;
          this.store.setActiveEvent({
            kind: 'meteor_shower',
            label: 'GOLDEN METEOR SHOWER',
            detail: 'Click passing Golden Meteors for Core Shards!',
            remaining: 18,
          });
          if (!quietAuto) {
            this.store.pushToast('GOLDEN METEOR SHOWER', 'Click glowing golden meteors flying past!', '#fde047');
            audioManager.playUpgrade();
          }
          const orbitDist = Math.max(10, body.radius * 1.65);
          // Voxel-cluster Golden Meteor built strictly on the 1/2-voxel grid
          const mUnit = body.radius >= 20 ? 1.0 : HALF_VOXEL;
          for (let i = 0; i < 4; i++) {
            const mGrid = new VoxelGrid();
            for (let mz = -1; mz <= 1; mz++) {
              for (let my = -1; my <= 1; my++) {
                for (let mx = -1; mx <= 1; mx++) {
                  const manhattan = Math.abs(mx) + Math.abs(my) + Math.abs(mz);
                  if (manhattan <= 2) {
                    const isCore = manhattan <= 1;
                    mGrid.set(
                      mx,
                      my,
                      mz,
                      isCore ? 0xfff3a1 : 0xfde047,
                      true,
                      isCore ? 1.65 : 1.35,
                    );
                  }
                }
              }
            }
            const mGeo = mGrid.build(mUnit).emissive ?? new THREE.BoxGeometry(mUnit, mUnit, mUnit);
            const mesh = new THREE.Mesh(
              mGeo,
              new THREE.MeshBasicMaterial({
                vertexColors: true,
                toneMapped: false,
              }),
            );
            const side = i % 2 === 0 ? -1 : 1;
            mesh.position.set(
              side * orbitDist * (1.4 + i * 0.25),
              (Math.random() - 0.5) * orbitDist * 0.9,
              (Math.random() - 0.5) * orbitDist * 0.8,
            );
            const vel = new THREE.Vector3(-side * (orbitDist * 0.22), (Math.random() - 0.5) * 1.4, (Math.random() - 0.5) * 1.4);
            this.scene.add(mesh);
            this.bonusMeteors.push({ mesh, vel, life: 16 });
          }
        }
      }
    }

    // Move & spin bonus meteors
    for (let i = this.bonusMeteors.length - 1; i >= 0; i--) {
      const m = this.bonusMeteors[i];
      m.life -= dt;
      m.mesh.position.addScaledVector(m.vel, dt);
      m.mesh.rotation.x += dt * 2.2;
      m.mesh.rotation.y += dt * 1.8;
      if (m.life <= 0) {
        this.scene.remove(m.mesh);
        m.mesh.geometry.dispose();
        (m.mesh.material as THREE.Material).dispose();
        this.bonusMeteors.splice(i, 1);
      }
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const realDt = Math.min(0.05, (now - this.lastTime) / 1000);
    this.lastTime = now;

    // Micro Hit-Stop: briefly dilate simulation dt while keeping camera shake & input crisp
    if (this.hitStopRemaining > 0) {
      this.hitStopRemaining = Math.max(0, this.hitStopRemaining - realDt);
    }
    const dt = this.hitStopRemaining > 0 ? realDt * 0.06 : realDt;

    // Planet Warp-In eased backOut bounce when a fresh celestial body spawns
    if (!this.implosionActive && this.planetSpawnElapsed < 0.55) {
      this.planetSpawnElapsed = Math.min(0.55, this.planetSpawnElapsed + realDt);
      const t = this.planetSpawnElapsed / 0.55;
      const c1 = 1.45;
      const c3 = c1 + 1;
      const eased = 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
      this.world.group.scale.setScalar(Math.max(0.02, eased));
    }

    // Keyboard orbit & zoom
    const orbitSpd = 1.65 * realDt;
    if (this.keysPressed.has('a') || this.keysPressed.has('arrowleft')) this.targetTheta -= orbitSpd;
    if (this.keysPressed.has('d') || this.keysPressed.has('arrowright')) this.targetTheta += orbitSpd;
    if (this.keysPressed.has('w') || this.keysPressed.has('arrowup')) {
      this.targetPhi = Math.max(0.12, this.targetPhi - orbitSpd);
    }
    if (this.keysPressed.has('s') || this.keysPressed.has('arrowdown')) {
      this.targetPhi = Math.min(Math.PI - 0.12, this.targetPhi + orbitSpd);
    }
    if (this.keysPressed.has('q')) {
      this.targetDistance = Math.min(this.maxDistance, this.targetDistance * (1 + 1.1 * realDt));
    }
    if (this.keysPressed.has('e')) {
      this.targetDistance = Math.max(this.minDistance, this.targetDistance * (1 - 1.1 * realDt));
    }

    if (this.autoRotate && !this.isOrbitDragging && !this.isMiningHeld) {
      this.targetTheta += 0.08 * dt;
    }

    // Smooth camera interpolation + FOV impact punch recovery
    const damp = 1 - Math.exp(-10 * realDt);
    this.theta += (this.targetTheta - this.theta) * damp;
    this.phi += (this.targetPhi - this.phi) * damp;
    this.distance += (this.targetDistance - this.distance) * damp;

    if (Math.abs(this.fovPunch) > 0.02) {
      this.fovPunch *= Math.exp(-8.5 * realDt);
      this.camera.fov = 48 + this.fovPunch;
      this.camera.updateProjectionMatrix();
    } else if (this.camera.fov !== 48) {
      this.fovPunch = 0;
      this.camera.fov = 48;
      this.camera.updateProjectionMatrix();
    }

    const sinPhi = Math.sin(this.phi);
    this.camera.position.set(
      this.distance * sinPhi * Math.sin(this.theta),
      this.distance * Math.cos(this.phi),
      this.distance * sinPhi * Math.cos(this.theta),
    );

    // Trauma² smooth summed-sine camera shake (decays in real time, respects Settings shakeStrength)
    const shakePref = this.store.getState().settings.shakeStrength ?? 0.85;
    if (this.shakeIntensity > 0.002) {
      this.shakeTime += realDt * 34.0;
      const shakeMag = this.shakeIntensity * this.shakeIntensity * shakePref * (this.distance * 0.024);
      this.camera.position.x += shakeMag * Math.sin(this.shakeTime * 1.73);
      this.camera.position.y += shakeMag * Math.sin(this.shakeTime * 2.31);
      this.camera.position.z += shakeMag * Math.sin(this.shakeTime * 1.27);
      this.shakeIntensity = Math.max(0, this.shakeIntensity - 1.55 * realDt);
    }

    this.camera.lookAt(0, 0, 0);

    // Core Exposure Escalation: faster, brighter heartbeat as you dig closer to the core
    const body = this.store.getCurrentBody();
    const coreRatio =
      this.world.totalInitialCoreVoxels > 0
        ? 1 - this.world.remainingCoreVoxels / this.world.totalInitialCoreVoxels
        : 0;
    this.coreExposurePulse = Math.max(0, this.coreExposurePulse - dt * 0.35);
    const urgency = Math.min(1, coreRatio * 0.8 + this.coreExposurePulse * 0.6);
    const heartPulse = Math.sin(now * (0.005 + urgency * 0.009));
    this.coreLight.intensity = 5.5 + urgency * 5.5 + heartPulse * (1.4 + urgency * 1.8);
    const coreAlive = !this.world.coreShattered;
    this.coreGlowSprite.visible = coreAlive;
    this.coreHaloRing.visible = coreAlive;
    if (coreAlive) {
      this.coreGlowSprite.scale.setScalar(body.coreRadius * (2.4 + urgency * 0.9 + heartPulse * 0.35));
      this.coreHaloRing.rotation.x += dt * (0.7 + urgency * 1.4);
      this.coreHaloRing.rotation.y -= dt * (1.1 + urgency * 1.8);
      this.coreHaloRing.scale.setScalar(
        Math.max(0.75, body.coreRadius * (0.85 + urgency * 0.2 + heartPulse * 0.06)),
      );
    }

    // Anomaly Pulsar Surge 12s cycle (4s active magnetic surge)
    const hasPulsar =
      body.anomalyMechanic === 'pulsar_surge' || body.anomalyMechanic === 'singularity_flux';
    if (hasPulsar && !this.implosionActive) {
      this.pulsarCycleTimer = (this.pulsarCycleTimer + dt) % 12;
      const surgeNow = this.pulsarCycleTimer < 4.0;
      if (surgeNow !== this.store.telemetry.pulsarSurgeActive) {
        this.store.updateTelemetry({ pulsarSurgeActive: surgeNow });
      }
    } else if (this.store.telemetry.pulsarSurgeActive) {
      this.store.updateTelemetry({ pulsarSurgeActive: false });
    }

    // Update Tectonic Weakpoint & Volatile Cooldown
    if (this.volatileCooldown > 0) this.volatileCooldown = Math.max(0, this.volatileCooldown - dt);
    if (this.weakpointPos && this.weakpointGroup.visible) {
      this.weakpointLife -= dt;
      const wpScale = Math.max(1.0, Math.min(2.8, this.distance * 0.042));
      const wpPulse = 1 + Math.sin(now * 0.011) * 0.16;
      this.weakpointGroup.scale.setScalar(wpScale * wpPulse);
      this.weakpointRing.rotation.y += dt * 2.4;
      this.weakpointRing.rotation.x += dt * 1.5;
      this.weakpointCore.rotation.y -= dt * 3.2;

      const wx = Math.floor(this.weakpointPos.x);
      const wy = Math.floor(this.weakpointPos.y);
      const wz = Math.floor(this.weakpointPos.z);
      if (this.weakpointLife <= 0 || this.world.getVoxel(wx, wy, wz) === MaterialId.Air) {
        if (this.weakpointChain >= 2) {
          this.emitScreenPopup(this.weakpointPos, `CHAIN ×${this.weakpointChain} ENDED`, '#94a3b8', false);
        }
        this.weakpointPos = null;
        this.weakpointGroup.visible = false;
        this.weakpointChain = 0;
        this.weakpointSpawnCooldown = this.store.telemetry.pulsarSurgeActive ? 2.8 : 6.5;
        this.store.updateTelemetry({ weakpointIndicator: null });
      } else if (!this.store.shouldShowWeakpointIndicator()) {
        if (this.store.telemetry.weakpointIndicator !== null) {
          this.store.updateTelemetry({ weakpointIndicator: null });
        }
      } else {
        // Project Weakpoint to screen space for off-screen / back-of-planet directional indicator
        this.weakpointIndicatorAccum += realDt;
        if (this.weakpointIndicatorAccum >= 0.08) {
          this.weakpointIndicatorAccum = 0;
          this.wpProjTmp.copy(this.weakpointGroup.position).project(this.camera);
          const behindCamera = this.wpProjTmp.z > 1;
          let sx = this.wpProjTmp.x * 0.5 + 0.5;
          let sy = -this.wpProjTmp.y * 0.5 + 0.5;
          if (behindCamera) {
            sx = 1 - sx;
            sy = 1 - sy;
          }
          const offscreen = behindCamera || sx < 0.06 || sx > 0.94 || sy < 0.08 || sy > 0.92;
          this.wpCamDirTmp.copy(this.camera.position).normalize();
          this.wpPosDirTmp.copy(this.weakpointPos).normalize();
          const behindPlanet = this.wpCamDirTmp.dot(this.wpPosDirTmp) < -0.12;

          if (offscreen || behindPlanet) {
            const dx = sx - 0.5;
            const dy = sy - 0.5;
            const angleRad = Math.atan2(dy, dx);
            const clampedX = Math.max(0.06, Math.min(0.94, 0.5 + Math.cos(angleRad) * 0.42));
            const clampedY = Math.max(0.14, Math.min(0.84, 0.5 + Math.sin(angleRad) * 0.36));
            this.store.updateTelemetry({
              weakpointIndicator: {
                active: true,
                offscreen,
                behindPlanet,
                screenX: offscreen ? clampedX : Math.max(0.08, Math.min(0.92, sx)),
                screenY: offscreen ? clampedY : Math.max(0.14, Math.min(0.84, sy)),
                angleDeg: (angleRad * 180) / Math.PI,
                chain: this.weakpointChain,
              },
            });
          } else if (this.store.telemetry.weakpointIndicator !== null) {
            this.store.updateTelemetry({ weakpointIndicator: null });
          }
        }
      }
    } else if (!this.implosionActive && this.world.remainingVoxels > 0) {
      this.weakpointSpawnCooldown -= dt * (this.store.telemetry.pulsarSurgeActive ? 2.0 : 1.0);
      if (this.weakpointSpawnCooldown <= 0) {
        this.spawnWeakpoint();
        this.weakpointSpawnCooldown = this.store.telemetry.pulsarSurgeActive ? 4.0 : 8.0;
      }
    }

    // Quantum Gravitational Vortex periodic orbital collapse
    const qStats = this.store.getStats();
    if (qStats.vortexUnlocked && this.world.remainingVoxels > 0) {
      this.vortexTimer -= dt;
      if (this.vortexTimer <= 0) {
        this.vortexTimer = qStats.vortexInterval;
        const target = this.world.findSurfaceTarget(true);
        if (target) {
          const giantMult = body.tier >= 7 ? qStats.giantDamageMultiplier : 1;
          const vRes = this.world.excavate(
            target.x,
            target.y,
            target.z,
            qStats.vortexRadius,
            qStats.beamDamage * 5.5 * giantMult,
            {
              coreDamageMult: qStats.coreDamageMultiplier,
              hardnessPenetration: qStats.hardnessPenetration,
            },
          );
          this.particles.spawnShockwave(target.point, target.normal, 0x2dd4bf, qStats.vortexRadius * 1.9);
          if (vRes.broken.length > 0) {
            const vCred = this.store.recordBrokenVoxels(
              vRes.broken.map((b) => b.material),
              false,
              true,
              'drones',
              'vortex',
            );
            this.particles.spawnVoxelBurst(target.x, target.y, target.z, 0x2dd4bf, 8, 1.5);
            this.emitScreenPopup(target.point, `VORTEX +${formatNumber(vCred)}`, '#2dd4bf', true);
            this.syncTelemetry();
          }
          if (vRes.coreShatteredNow) this.onCoreShatteredFX();
          if (vRes.bodyCompletedNow) this.onBodyFinished();
        }
      }
    }

    // Cooldowns & combo heat decay
    if (this.critCooldown > 0) this.critCooldown = Math.max(0, this.critCooldown - dt);
    if (!this.isMiningHeld && this.store.telemetry.comboHeat > 0) {
      this.store.telemetry.comboHeat = Math.max(0, this.store.telemetry.comboHeat - dt * 0.18);
    }

    if (this.xrayRemaining > 0) {
      this.xrayRemaining = Math.max(0, this.xrayRemaining - dt);
      if (this.xrayRemaining === 0) {
        this.world.setXRayMode(false);
        this.syncTelemetry();
      }
    }
    if (this.xrayCooldown > 0) {
      this.xrayCooldown = Math.max(0, this.xrayCooldown - dt);
    }
    if (this.store.telemetry.swarmFrenzyRemaining > 0) {
      this.store.setSwarmFrenzyRemaining(this.store.telemetry.swarmFrenzyRemaining - dt);
    }

    // Hover raycast, reticle & live voxel heat-scorch damage overlay
    this.currentHover = this.raycastFromPointer();
    if (this.currentHover) {
      this.reticleMesh.visible = true;
      this.reticleMesh.position.set(
        this.currentHover.x + 0.5,
        this.currentHover.y + 0.5,
        this.currentHover.z + 0.5,
      );
      const rScale = Math.max(1, Math.min(3.2, this.store.getStats().miningRadius * 0.85));
      this.reticleMesh.scale.setScalar(rScale);

      const dmgRatio = this.world.getVoxelDamageRatio(
        this.currentHover.x,
        this.currentHover.y,
        this.currentHover.z,
        this.store.getStats().hardnessPenetration,
      );
      if (dmgRatio > 0.05) {
        this.damageScorchMesh.visible = true;
        this.damageScorchMesh.position.set(
          this.currentHover.x + 0.5,
          this.currentHover.y + 0.5,
          this.currentHover.z + 0.5,
        );
        const scorchMat = this.damageScorchMesh.material as THREE.MeshBasicMaterial;
        scorchMat.opacity = 0.2 + dmgRatio * 0.65;
        scorchMat.color.setHex(dmgRatio > 0.65 ? 0xffe45e : 0xff5a1f);
      } else {
        this.damageScorchMesh.visible = false;
      }
    } else {
      this.reticleMesh.visible = false;
      this.damageScorchMesh.visible = false;
    }

    // Update orbiting Voxel Mothership (with combo heat glow) & Dynamic Cosmic Events
    this.mothership.update(dt, body.radius, this.camera.position, this.store.telemetry.comboHeat);
    this.updateCosmicEvents(dt, body);

    // 1-second Background Progression Tick (Multi-Planet Fleets, Research Lab, Auto-Smelt, Auto-Buy, Auto-Overdrive)
    this.bgTickAccum += dt;
    if (this.bgTickAccum >= 1.0) {
      const stepSec = this.bgTickAccum;
      this.bgTickAccum = 0;
      if (!this.modalOpen) {
        this.store.recordActivePlaytime(stepSec);
      }
      this.store.tickBackgroundSystems(stepSec);

      const st = this.store.getState();
      if (
        st.settings.autoOverdrive &&
        this.store.hasAutoOverdriveUnlocked() &&
        this.store.telemetry.overdriveCharge >= 100 &&
        !this.implosionActive
      ) {
        this.triggerSuperWeapon(
          this.store.getStats().scoutCount > 0 && this.store.telemetry.swarmFrenzyRemaining <= 0
            ? 'swarm_frenzy'
            : Math.random() < 0.4
              ? 'solar_lance'
              : 'antimatter_bomb',
          true,
        );
      }
    }

    // Idle Auto-Collapse when enabled and Core is shattered
    if (
      this.store.getState().settings.autoCollapse &&
      this.world.coreShattered &&
      !this.implosionActive
    ) {
      this.autoCollapseTimer += dt;
      if (this.autoCollapseTimer >= 2.2) {
        this.autoCollapseTimer = 0;
        this.triggerBlackHoleCollapse(true);
      }
    } else {
      this.autoCollapseTimer = 0;
    }

    // Hold/drag continuous mining beam ticks
    this.updateMiningBeamVisual(this.currentHover);
    if (this.isMiningHeld && this.currentHover) {
      const tickInterval = 1 / Math.max(1, this.store.getStats().beamTickRate);
      this.beamTickAccumulator += dt;
      while (this.beamTickAccumulator >= tickInterval) {
        this.beamTickAccumulator -= tickInterval;
        const freshHit = this.raycastFromPointer();
        if (!freshHit) break;
        this.currentHover = freshHit;
        this.performManualStrike(freshHit, false, true);
      }
    }

    // Automated orbital drone swarm (batch telemetry sync once per frame instead of per strike)
    const stats = this.store.getStats();
    let droneBrokeAny = false;
    this.drones.update(
      dt,
      this.world,
      {
        scoutCount: stats.scoutCount,
        bargeCount: stats.bargeCount,
        trenchCount: stats.trenchCount,
        seekerCount: stats.seekerCount,
        droneDamage: stats.droneDamage,
        droneFireRate: stats.droneFireRate,
        droneAoE: stats.droneAoE,
        frenzyActive: this.store.telemetry.swarmFrenzyRemaining > 0,
      },
      (strike) => {
        const droneGiantMult = body.tier >= 7 ? stats.giantDamageMultiplier : 1;
        const droneSiphonMult =
          1 + this.world.getCompletionRatio() * 100 * stats.gravitySiphonPerPercent;
        const effectiveDroneDmg = strike.damage * droneGiantMult * droneSiphonMult;
        this.particles.spawnSparks(strike.point, this.isMobile ? 1 : 3, 0xffa94d);
        const res = this.world.excavate(strike.x, strike.y, strike.z, strike.radius, effectiveDroneDmg, {
          coreDamageMult: stats.coreDamageMultiplier,
          hardnessPenetration: stats.hardnessPenetration,
        });
        if (res.broken.length > 0) {
          droneBrokeAny = true;
          this.store.recordBrokenVoxels(
            res.broken.map((b) => b.material),
            false,
            this.store.telemetry.swarmFrenzyRemaining <= 0,
          );
          if (!this.isMobile || Math.random() < 0.45) {
            const first = res.broken[0];
            this.particles.spawnVoxelBurst(
              first.x,
              first.y,
              first.z,
              MATERIALS[first.material].color,
              1,
              0.85,
            );
          }
        }
        if (res.coreShatteredNow) this.onCoreShatteredFX();
        if (res.bodyCompletedNow) this.onBodyFinished();

        // Relic Special: Swarm Sync / Sovereign Armada allows orbital drones to detonate Weakpoints!
        if (
          stats.droneWeakpointHunter &&
          this.weakpointPos &&
          strike.point.distanceTo(this.weakpointPos) <= Math.max(3.2, strike.radius + 1.8)
        ) {
          const wpNormal = strike.point.clone().normalize();
          this.detonateWeakpoint(wpNormal, effectiveDroneDmg, strike.radius, false, true);
        }
      },
    );
    if (droneBrokeAny) {
      this.syncTelemetry();
    }

    // Update Black Hole Implosion Finale if active
    this.updateBlackHoleImplosion(dt);

    // Time-budgeted greedy chunk remeshing & particles (with Mothership collector magnet!)
    this.world.flushDirtyChunks(this.isMobile ? 4 : 8, this.isMobile ? 3.5 : 6.0);
    this.particles.update(dt, this.mothership.getCollectorWorldPos());

    this.starfield.rotation.y += 0.004 * dt;
    if (this.scaleReferenceMesh.visible) {
      this.scaleReferenceMesh.rotation.y += 0.22 * dt;
    }
    if (this.ambientDust) {
      this.ambientDust.rotation.y -= 0.025 * dt;
      this.ambientDust.rotation.x += 0.008 * dt;
    }
    this.renderer.info.reset();
    if (!this.gtaoPass.enabled && this.bloomPass.strength <= 0.01) {
      this.renderer.render(this.scene, this.camera);
    } else {
      this.composer.render();
    }

    // Mobile adaptive quality guard: if sustained FPS < 32 on huge tiers, drop DPR & bypass bloom
    if (this.isMobile && !this.mobilePerfReduced) {
      this.adaptSampleFrames++;
      this.adaptSampleAccum += realDt;
      if (this.adaptSampleAccum >= 0.8) {
        const avgFps = this.adaptSampleFrames / Math.max(0.001, this.adaptSampleAccum);
        if (avgFps < 32) {
          this.lowFpsStreak++;
          if (this.lowFpsStreak >= 2) {
            this.mobilePerfReduced = true;
            this.bloomPass.strength = 0;
            this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 0.9));
            const rw = Math.max(1, this.container.clientWidth);
            const rh = Math.max(1, this.container.clientHeight);
            this.renderer.setSize(rw, rh);
            this.composer.setSize(rw, rh);
          }
        } else {
          this.lowFpsStreak = 0;
        }
        this.adaptSampleFrames = 0;
        this.adaptSampleAccum = 0;
      }
    }

    // Sample live performance telemetry every ~300ms ONLY when Perf HUD is visible
    if (this.store.getState().settings.showPerfHud) {
      this.perfSampleFrames++;
      this.perfSampleAccum += dt;
      if (this.perfSampleAccum >= 0.3) {
        const avgDt = this.perfSampleAccum / this.perfSampleFrames;
        this.store.updatePerfTelemetry({
          fps: Math.round(1 / Math.max(0.001, avgDt)),
          frameTimeMs: Number((avgDt * 1000).toFixed(1)),
          drawCalls: this.renderer.info.render.calls,
          triangles: this.renderer.info.render.triangles,
        });
        this.perfSampleFrames = 0;
        this.perfSampleAccum = 0;
      }
    }
  };

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.rafId);
    this.unsubBody();
    this.unsubStore();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.handlePointerDown);
    window.removeEventListener('pointermove', this.handlePointerMove);
    window.removeEventListener('pointerup', this.handlePointerUp);
    window.removeEventListener('pointercancel', this.handlePointerUp);
    dom.removeEventListener('wheel', this.handleWheel);
    dom.removeEventListener('contextmenu', this.handleContextMenu);
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('resize', this.handleResize);

    this.world.clear();
    this.particles.dispose();
    this.drones.dispose();
    this.mothership.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    this.gtaoPass.dispose();
    this.composer.dispose();
    this.renderer.dispose();
    if (dom.parentElement === this.container) {
      this.container.removeChild(dom);
    }
  }
}
