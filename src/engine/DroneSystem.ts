import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VoxelWorld } from './VoxelWorld';

export type DroneArchetype = 'scout' | 'barge' | 'trench' | 'seeker';

interface DroneUnit {
  archetype: DroneArchetype;
  orbitAngle: number;
  orbitInclination: number;
  orbitSpeed: number;
  orbitRadiusOffset: number;
  cooldown: number;
  pos: THREE.Vector3;
  prevPos: THREE.Vector3;
  targetPos: THREE.Vector3 | null;
  beamTimer: number;
}

export interface DroneSwarmConfig {
  scoutCount: number;
  bargeCount: number;
  trenchCount: number;
  seekerCount: number;
  droneDamage: number;
  droneFireRate: number;
  droneAoE: number;
  frenzyActive?: boolean;
}

export interface DroneStrikeEvent {
  x: number;
  y: number;
  z: number;
  point: THREE.Vector3;
  damage: number;
  radius: number;
  archetype: DroneArchetype;
}

const MAX_DRONES = 120;
const ARCHETYPE_COLORS: Record<DroneArchetype, number> = {
  scout: 0x38bdf8,
  barge: 0xf59e0b,
  trench: 0xc084fc,
  seeker: 0x34d399,
};

function createVoxelDroneGeometry(): THREE.BufferGeometry {
  const hull = new THREE.BoxGeometry(0.55, 0.36, 0.95);
  const leftPod = new THREE.BoxGeometry(0.24, 0.24, 0.72);
  leftPod.translate(-0.42, -0.02, -0.06);
  const rightPod = new THREE.BoxGeometry(0.24, 0.24, 0.72);
  rightPod.translate(0.42, -0.02, -0.06);
  const nose = new THREE.BoxGeometry(0.22, 0.2, 0.34);
  nose.translate(0, 0, 0.56);
  const bridge = new THREE.BoxGeometry(0.32, 0.18, 0.38);
  bridge.translate(0, 0.24, -0.05);

  const merged = mergeGeometries([hull, leftPod, rightPod, nose, bridge], false);
  hull.dispose();
  leftPod.dispose();
  rightPod.dispose();
  nose.dispose();
  bridge.dispose();
  return merged ?? new THREE.BoxGeometry(0.6, 0.4, 0.9);
}

export class DroneSystem {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;

  // Mining laser beams
  private readonly beamGeometry: THREE.BufferGeometry;
  private readonly beamPositions: Float32Array;
  private readonly beamColors: Float32Array;
  private readonly beamLines: THREE.LineSegments;

  // Engine thruster trails
  private readonly trailGeometry: THREE.BufferGeometry;
  private readonly trailPositions: Float32Array;
  private readonly trailColors: Float32Array;
  private readonly trailLines: THREE.LineSegments;

  private readonly drones: DroneUnit[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();
  private readonly tangentTmp = new THREE.Vector3();

  constructor() {
    const geo = createVoxelDroneGeometry();
    const mat = new THREE.MeshStandardMaterial({
      roughness: 0.32,
      metalness: 0.72,
      emissive: 0x16243b,
    });

    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_DRONES);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instanced.frustumCulled = false;
    this.instanced.count = 0;
    this.group.add(this.instanced);

    // Mining laser beam lines (HDR bright for bloom!)
    this.beamPositions = new Float32Array(MAX_DRONES * 6);
    this.beamColors = new Float32Array(MAX_DRONES * 6);
    this.beamGeometry = new THREE.BufferGeometry();
    this.beamGeometry.setAttribute('position', new THREE.BufferAttribute(this.beamPositions, 3));
    this.beamGeometry.setAttribute('color', new THREE.BufferAttribute(this.beamColors, 3));

    const beamMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.beamLines = new THREE.LineSegments(this.beamGeometry, beamMat);
    this.beamLines.frustumCulled = false;
    this.group.add(this.beamLines);

    // Glowing thruster trail lines streaming behind each ship
    this.trailPositions = new Float32Array(MAX_DRONES * 6);
    this.trailColors = new Float32Array(MAX_DRONES * 6);
    this.trailGeometry = new THREE.BufferGeometry();
    this.trailGeometry.setAttribute('position', new THREE.BufferAttribute(this.trailPositions, 3));
    this.trailGeometry.setAttribute('color', new THREE.BufferAttribute(this.trailColors, 3));

    const trailMat = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      blending: THREE.AdditiveBlending,
      toneMapped: false,
    });
    this.trailLines = new THREE.LineSegments(this.trailGeometry, trailMat);
    this.trailLines.frustumCulled = false;
    this.group.add(this.trailLines);
  }

  syncFleet(config: DroneSwarmConfig): void {
    const desired: DroneArchetype[] = [];
    const pushN = (type: DroneArchetype, n: number) => {
      for (let i = 0; i < n && desired.length < MAX_DRONES; i++) desired.push(type);
    };
    pushN('scout', config.scoutCount);
    pushN('barge', config.bargeCount);
    pushN('trench', config.trenchCount);
    pushN('seeker', config.seekerCount);

    while (this.drones.length < desired.length) {
      const idx = this.drones.length;
      const arch = desired[idx];
      this.drones.push({
        archetype: arch,
        orbitAngle: Math.random() * Math.PI * 2,
        orbitInclination:
          arch === 'trench' ? (Math.random() - 0.5) * 0.25 : (Math.random() - 0.5) * 2.4,
        orbitSpeed:
          arch === 'scout'
            ? 0.65 + Math.random() * 0.35
            : arch === 'barge'
              ? 0.25 + Math.random() * 0.12
              : arch === 'trench'
                ? 0.45 + Math.random() * 0.15
                : 0.8 + Math.random() * 0.3,
        orbitRadiusOffset:
          arch === 'barge' ? 5.5 + Math.random() * 3 : 3.5 + Math.random() * 4.5,
        cooldown: Math.random() * 0.6,
        pos: new THREE.Vector3(),
        prevPos: new THREE.Vector3(),
        targetPos: null,
        beamTimer: 0,
      });
    }

    if (this.drones.length > desired.length) {
      this.drones.length = desired.length;
    }

    for (let i = 0; i < this.drones.length; i++) {
      this.drones[i].archetype = desired[i];
      this.colorTmp.setHex(ARCHETYPE_COLORS[desired[i]]);
      this.instanced.setColorAt(i, this.colorTmp);
    }
    this.instanced.count = this.drones.length;
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  update(
    dt: number,
    world: VoxelWorld,
    config: DroneSwarmConfig,
    onStrike: (event: DroneStrikeEvent) => void,
  ): void {
    if (this.drones.length === 0) {
      this.beamGeometry.setDrawRange(0, 0);
      this.trailGeometry.setDrawRange(0, 0);
      return;
    }

    const bodyRadius = world.currentBody?.radius ?? 5;
    const baseOrbit = bodyRadius + 2.8;
    const speedBoost = config.frenzyActive ? 1.8 : 1.0;
    // Keep thruster tails slightly longer on giant worlds so the 1.0x-scale swarm stays readable as glowing fireflies
    const trailBoost = 1 + Math.min(1.4, bodyRadius * 0.015);
    let beamVerts = 0;
    let trailVerts = 0;

    for (let i = 0; i < this.drones.length; i++) {
      const d = this.drones[i];
      d.prevPos.copy(d.pos);
      d.orbitAngle += d.orbitSpeed * speedBoost * dt;

      const r = baseOrbit + d.orbitRadiusOffset * 0.65;
      const cosA = Math.cos(d.orbitAngle);
      const sinA = Math.sin(d.orbitAngle);
      const cosI = Math.cos(d.orbitInclination);
      const sinI = Math.sin(d.orbitInclination);

      d.pos.set(cosA * r, sinA * sinI * r, sinA * cosI * r);

      // Compute velocity tangent for sleek thruster tail
      this.tangentTmp.set(-sinA, cosA * sinI, cosA * cosI).normalize();
      const tailLen = (2.6 + d.orbitSpeed * 2.2) * trailBoost;
      const tBase = trailVerts * 3;
      this.trailPositions[tBase] = d.pos.x;
      this.trailPositions[tBase + 1] = d.pos.y;
      this.trailPositions[tBase + 2] = d.pos.z;
      this.trailPositions[tBase + 3] = d.pos.x - this.tangentTmp.x * tailLen;
      this.trailPositions[tBase + 4] = d.pos.y - this.tangentTmp.y * tailLen;
      this.trailPositions[tBase + 5] = d.pos.z - this.tangentTmp.z * tailLen;

      // Bright cyan-blue engine plume fading to dark tail
      this.trailColors[tBase] = config.frenzyActive ? 1.7 : 0.55;
      this.trailColors[tBase + 1] = config.frenzyActive ? 1.3 : 1.35;
      this.trailColors[tBase + 2] = config.frenzyActive ? 0.35 : 1.85;
      this.trailColors[tBase + 3] = 0.04;
      this.trailColors[tBase + 4] = 0.08;
      this.trailColors[tBase + 5] = 0.18;
      trailVerts += 2;

      // True constant 1.0x world-space hull scale relative to 1x1x1 voxels so giant bodies dwarf the fleet
      const unitScale = d.archetype === 'barge' ? 1.45 : d.archetype === 'trench' ? 1.25 : 0.92;
      this.dummy.position.copy(d.pos);
      this.dummy.lookAt(0, 0, 0);
      this.dummy.scale.setScalar(unitScale);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);

      d.cooldown -= dt;
      if (d.beamTimer > 0) d.beamTimer -= dt;

      if (d.cooldown <= 0 && world.remainingVoxels > 0) {
        const rateMult =
          d.archetype === 'barge' ? 0.55 : d.archetype === 'trench' ? 1.5 : 1.0;
        d.cooldown = 1 / Math.max(0.2, config.droneFireRate * rateMult);

        const toCenter = d.pos.clone().negate().normalize();
        let hit = world.raycast(d.pos, toCenter, r * 2.2);
        if (!hit || d.archetype === 'seeker') {
          const alt = world.findSurfaceTarget(d.archetype === 'seeker');
          if (alt) hit = alt;
        }

        if (hit) {
          d.targetPos = hit.point.clone();
          d.beamTimer = Math.min(0.26, d.cooldown * 0.78);

          const dmgMult =
            d.archetype === 'barge'
              ? 2.6
              : d.archetype === 'trench'
                ? 1.4
                : d.archetype === 'seeker'
                  ? 1.8
                  : 1.0;
          const aoeBonus =
            d.archetype === 'barge' ? Math.max(1.8, config.droneAoE * 1.65) : config.droneAoE;

          onStrike({
            x: hit.x,
            y: hit.y,
            z: hit.z,
            point: hit.point.clone(),
            damage: config.droneDamage * dmgMult,
            radius: aoeBonus,
            archetype: d.archetype,
          });
        }
      }

      if (d.beamTimer > 0 && d.targetPos) {
        const base = beamVerts * 3;
        this.beamPositions[base] = d.pos.x;
        this.beamPositions[base + 1] = d.pos.y;
        this.beamPositions[base + 2] = d.pos.z;
        this.beamPositions[base + 3] = d.targetPos.x;
        this.beamPositions[base + 4] = d.targetPos.y;
        this.beamPositions[base + 5] = d.targetPos.z;

        // Warm HDR amber-gold mining lasers (or blazing gold in Swarm Frenzy)
        this.colorTmp.setHex(
          config.frenzyActive
            ? 0xffe45e
            : d.archetype === 'scout'
              ? 0xffa94d
              : ARCHETYPE_COLORS[d.archetype],
        );
        this.beamColors[base] = this.colorTmp.r * 1.5;
        this.beamColors[base + 1] = this.colorTmp.g * 1.5;
        this.beamColors[base + 2] = this.colorTmp.b * 1.5;
        this.beamColors[base + 3] = 1.9;
        this.beamColors[base + 4] = 1.75;
        this.beamColors[base + 5] = 1.3;

        beamVerts += 2;
      }
    }

    this.instanced.instanceMatrix.needsUpdate = true;
    this.beamGeometry.setDrawRange(0, beamVerts);
    (this.beamGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.beamGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;

    this.trailGeometry.setDrawRange(0, trailVerts);
    (this.trailGeometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (this.trailGeometry.attributes.color as THREE.BufferAttribute).needsUpdate = true;
  }

  dispose(): void {
    this.instanced.geometry.dispose();
    (this.instanced.material as THREE.Material).dispose();
    this.beamGeometry.dispose();
    (this.beamLines.material as THREE.Material).dispose();
    this.trailGeometry.dispose();
    (this.trailLines.material as THREE.Material).dispose();
  }
}
