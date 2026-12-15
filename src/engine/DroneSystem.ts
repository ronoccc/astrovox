import * as THREE from 'three';
import {
  BuiltVoxelModel,
  createVoxelShipMaterial,
  EIGHTH_VOXEL,
  QUARTER_VOXEL,
  VoxelGrid,
} from './VoxelModelBuilder';
import { VoxelWorld } from './VoxelWorld';

export type DroneArchetype = 'scout' | 'barge' | 'trench' | 'seeker';

const ARCHETYPES: DroneArchetype[] = ['scout', 'barge', 'trench', 'seeker'];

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
const TRAIL_SEGMENTS = 3;
const ARCHETYPE_COLORS: Record<DroneArchetype, number> = {
  scout: 0x38bdf8,
  barge: 0xf59e0b,
  trench: 0xc084fc,
  seeker: 0x34d399,
};

const HULL_LIGHT = 0x8699b5;
const HULL_MID = 0x4b5b76;
const HULL_DARK = 0x243043;

function buildDroneArchetypeModel(archetype: DroneArchetype): BuiltVoxelModel {
  const g = new VoxelGrid();
  const accent = ARCHETYPE_COLORS[archetype];

  if (archetype === 'scout') {
    // Sleek twin-fin dart interceptor (5 x 3 x 6 sub-voxels)
    g.fillBox(0, 0, -2, 0, 0, 2, HULL_LIGHT);
    g.set(0, 1, 0, HULL_DARK);
    g.set(0, 1, 1, accent, true, 1.5); // cockpit visor
    g.set(0, 0, 3, accent, true, 1.6); // nose laser tip
    g.mirrorBoxX(1, 0, -2, 1, 0, 1, HULL_MID);
    g.mirrorBoxX(2, 0, -2, 2, 0, -1, accent); // swept wingtips
    g.set(0, 0, -3, accent, true, 1.6); // rear thruster
    g.mirrorX(1, 0, -2, HULL_DARK);
  } else if (archetype === 'barge') {
    // Heavy industrial ore hauler with twin cargo hoppers (7 x 4 x 7 sub-voxels)
    g.fillBox(-1, -1, -2, 1, 1, 2, HULL_MID);
    g.fillBox(-1, 1, -2, 1, 1, 1, HULL_LIGHT);
    g.fillBox(-1, 2, -2, 1, 2, -1, HULL_DARK);
    g.set(0, 2, 0, accent, true, 1.45); // bridge beacon
    // Twin armored cargo hoppers
    g.mirrorBoxX(2, -1, -2, 3, 0, 2, HULL_DARK);
    g.mirrorBoxX(2, 1, -1, 3, 1, 1, accent); // hazard stripes
    // Heavy prow & dual mining emitters
    g.fillBox(-1, 0, 3, 1, 0, 3, HULL_DARK);
    g.mirrorX(1, 0, 3, accent, true, 1.55);
    // Twin heavy rear thrusters
    g.mirrorX(2, 0, -3, accent, true, 1.6);
    g.set(0, 0, -3, accent, true, 1.4);
  } else if (archetype === 'trench') {
    // Wide twin-boom laser cutter (9 x 3 x 6 sub-voxels)
    g.fillBox(-3, 0, -1, 3, 0, 0, HULL_MID);
    g.fillBox(-1, 1, -1, 1, 1, 0, HULL_LIGHT);
    g.set(0, 0, 1, accent, true, 1.7); // central plasma cutter core
    g.set(0, 1, 1, accent, true, 1.5);
    // Twin forward catamaran booms
    g.mirrorBoxX(3, -1, -2, 4, 0, 2, HULL_DARK);
    g.mirrorBoxX(3, 1, -2, 3, 1, 1, HULL_LIGHT);
    g.mirrorX(4, 0, 2, accent, true, 1.6); // dual wingtip cutters
    g.mirrorX(3, 0, 3, accent, true, 1.55);
    // Dual rear drives
    g.mirrorX(3, 0, -3, accent, true, 1.6);
  } else {
    // Seeker: agile diamond-wing scanner (7 x 5 x 6 sub-voxels)
    g.fillBox(0, -1, -2, 0, 1, 2, HULL_MID);
    g.set(0, 2, -1, HULL_LIGHT);
    g.set(0, 2, 0, accent, true, 1.55); // dorsal scanner dish
    g.set(0, -2, -1, HULL_DARK);
    g.set(0, 0, 3, accent, true, 1.65); // forward ore sensor eye
    // Diamond-swept wings
    g.mirrorBoxX(1, 0, -1, 2, 0, 1, HULL_LIGHT);
    g.mirrorX(3, 0, 0, accent, true, 1.45);
    g.mirrorX(1, 1, -1, HULL_DARK);
    g.set(0, 0, -3, accent, true, 1.6);
  }

  return g.build(QUARTER_VOXEL);
}

interface ArchetypeMeshes {
  solid: THREE.InstancedMesh;
  emissive: THREE.InstancedMesh | null;
}

export class DroneSystem {
  readonly group = new THREE.Group();
  private readonly archetypeMeshes: Record<DroneArchetype, ArchetypeMeshes>;
  private readonly sharedHullMat: THREE.MeshStandardMaterial;
  private readonly sharedEmissiveMat: THREE.MeshBasicMaterial;

  // Voxelized square-prism mining laser beams (1/8-voxel cross-section)
  private readonly beamInstanced: THREE.InstancedMesh;

  // Voxelized stepped thruster exhaust trail blocks
  private readonly trailInstanced: THREE.InstancedMesh;

  private readonly drones: DroneUnit[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();
  private readonly tangentTmp = new THREE.Vector3();
  private readonly dirTmp = new THREE.Vector3();
  private readonly midTmp = new THREE.Vector3();
  private readonly upAxis = new THREE.Vector3(0, 1, 0);
  private readonly quatTmp = new THREE.Quaternion();

  constructor() {
    this.sharedHullMat = createVoxelShipMaterial(QUARTER_VOXEL);
    this.sharedEmissiveMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    });

    const meshes = {} as Record<DroneArchetype, ArchetypeMeshes>;
    for (const arch of ARCHETYPES) {
      const built = buildDroneArchetypeModel(arch);
      const solidGeo = built.solid ?? new THREE.BoxGeometry(QUARTER_VOXEL, QUARTER_VOXEL, QUARTER_VOXEL);
      const solid = new THREE.InstancedMesh(solidGeo, this.sharedHullMat, MAX_DRONES);
      solid.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      solid.frustumCulled = false;
      solid.castShadow = true;
      solid.receiveShadow = true;
      solid.count = 0;
      this.group.add(solid);

      let emissive: THREE.InstancedMesh | null = null;
      if (built.emissive) {
        emissive = new THREE.InstancedMesh(built.emissive, this.sharedEmissiveMat, MAX_DRONES);
        emissive.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        emissive.frustumCulled = false;
        emissive.count = 0;
        this.group.add(emissive);
      }

      meshes[arch] = { solid, emissive };
    }
    this.archetypeMeshes = meshes;

    // Voxelized mining laser beams: 1/8-voxel square prism oriented along +Y
    const beamGeo = new THREE.BoxGeometry(EIGHTH_VOXEL, 1, EIGHTH_VOXEL);
    const beamMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.beamInstanced = new THREE.InstancedMesh(beamGeo, beamMat, MAX_DRONES);
    this.beamInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.beamInstanced.frustumCulled = false;
    this.beamInstanced.count = 0;
    this.group.add(this.beamInstanced);

    // Voxelized thruster trails: stepped sub-voxel exhaust blocks behind each drone
    const trailGeo = new THREE.BoxGeometry(1, 1, 1);
    const trailMat = new THREE.MeshBasicMaterial({
      transparent: true,
      opacity: 0.82,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    this.trailInstanced = new THREE.InstancedMesh(trailGeo, trailMat, MAX_DRONES * TRAIL_SEGMENTS);
    this.trailInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.trailInstanced.frustumCulled = false;
    this.trailInstanced.count = 0;
    this.group.add(this.trailInstanced);
  }

  setShadowsEnabled(enabled: boolean): void {
    for (const arch of ARCHETYPES) {
      this.archetypeMeshes[arch].solid.castShadow = enabled;
      this.archetypeMeshes[arch].solid.receiveShadow = enabled;
    }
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
    }
  }

  update(
    dt: number,
    world: VoxelWorld,
    config: DroneSwarmConfig,
    onStrike: (event: DroneStrikeEvent) => void,
  ): void {
    if (this.drones.length === 0) {
      for (const arch of ARCHETYPES) {
        this.archetypeMeshes[arch].solid.count = 0;
        if (this.archetypeMeshes[arch].emissive) {
          this.archetypeMeshes[arch].emissive!.count = 0;
        }
      }
      this.beamInstanced.count = 0;
      this.trailInstanced.count = 0;
      return;
    }

    const bodyRadius = world.currentBody?.radius ?? 5;
    const baseOrbit = bodyRadius + 2.8;
    const speedBoost = config.frenzyActive ? 1.8 : 1.0;
    const trailSpacing = 0.65 + Math.min(0.6, bodyRadius * 0.008);

    const archCounts: Record<DroneArchetype, number> = {
      scout: 0,
      barge: 0,
      trench: 0,
      seeker: 0,
    };
    let beamCount = 0;
    let trailCount = 0;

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

      // True constant 1.0x world-space scale — all 4 archetypes share the exact 1/4-voxel grid!
      this.dummy.position.copy(d.pos);
      this.dummy.lookAt(0, 0, 0);
      this.dummy.scale.setScalar(1.0);
      this.dummy.updateMatrix();

      const slot = archCounts[d.archetype]++;
      const bucket = this.archetypeMeshes[d.archetype];
      bucket.solid.setMatrixAt(slot, this.dummy.matrix);
      if (bucket.emissive) {
        bucket.emissive.setMatrixAt(slot, this.dummy.matrix);
      }

      // Stepped voxel thruster exhaust blocks trailing along the velocity tangent
      this.tangentTmp.set(-sinA, cosA * sinI, cosA * cosI).normalize();
      for (let s = 0; s < TRAIL_SEGMENTS; s++) {
        const distBack = (s + 1) * trailSpacing;
        const cubeSize = s === 0 ? QUARTER_VOXEL : EIGHTH_VOXEL;
        this.dummy.position.set(
          d.pos.x - this.tangentTmp.x * distBack,
          d.pos.y - this.tangentTmp.y * distBack,
          d.pos.z - this.tangentTmp.z * distBack,
        );
        this.dummy.rotation.set(0, d.orbitAngle, 0);
        this.dummy.scale.setScalar(cubeSize);
        this.dummy.updateMatrix();
        this.trailInstanced.setMatrixAt(trailCount, this.dummy.matrix);

        const fade = 1.0 - s * 0.34;
        if (config.frenzyActive) {
          this.colorTmp.setRGB(1.7 * fade, 1.35 * fade, 0.38 * fade);
        } else {
          this.colorTmp.setHex(ARCHETYPE_COLORS[d.archetype]).multiplyScalar(1.45 * fade);
        }
        this.trailInstanced.setColorAt(trailCount, this.colorTmp);
        trailCount++;
      }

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
        this.dirTmp.subVectors(d.targetPos, d.pos);
        const len = this.dirTmp.length();
        if (len > 0.01) {
          this.midTmp.addVectors(d.pos, d.targetPos).multiplyScalar(0.5);
          this.quatTmp.setFromUnitVectors(this.upAxis, this.dirTmp.normalize());
          const beamThickness = d.archetype === 'barge' ? 2.0 : 1.0; // 1/4 voxel for barge, 1/8 voxel for others

          this.dummy.position.copy(this.midTmp);
          this.dummy.quaternion.copy(this.quatTmp);
          this.dummy.scale.set(beamThickness, len, beamThickness);
          this.dummy.updateMatrix();
          this.beamInstanced.setMatrixAt(beamCount, this.dummy.matrix);

          this.colorTmp
            .setHex(
              config.frenzyActive
                ? 0xffe45e
                : d.archetype === 'scout'
                  ? 0xffa94d
                  : ARCHETYPE_COLORS[d.archetype],
            )
            .multiplyScalar(1.65);
          this.beamInstanced.setColorAt(beamCount, this.colorTmp);
          beamCount++;
        }
      }
    }

    for (const arch of ARCHETYPES) {
      const bucket = this.archetypeMeshes[arch];
      bucket.solid.count = archCounts[arch];
      bucket.solid.instanceMatrix.needsUpdate = true;
      if (bucket.emissive) {
        bucket.emissive.count = archCounts[arch];
        bucket.emissive.instanceMatrix.needsUpdate = true;
      }
    }

    this.beamInstanced.count = beamCount;
    this.beamInstanced.instanceMatrix.needsUpdate = true;
    if (this.beamInstanced.instanceColor) {
      this.beamInstanced.instanceColor.needsUpdate = true;
    }

    this.trailInstanced.count = trailCount;
    this.trailInstanced.instanceMatrix.needsUpdate = true;
    if (this.trailInstanced.instanceColor) {
      this.trailInstanced.instanceColor.needsUpdate = true;
    }
  }

  dispose(): void {
    for (const arch of ARCHETYPES) {
      const bucket = this.archetypeMeshes[arch];
      bucket.solid.geometry.dispose();
      if (bucket.emissive) {
        bucket.emissive.geometry.dispose();
      }
    }
    this.sharedHullMat.dispose();
    this.sharedEmissiveMat.dispose();
    this.beamInstanced.geometry.dispose();
    (this.beamInstanced.material as THREE.Material).dispose();
    this.trailInstanced.geometry.dispose();
    (this.trailInstanced.material as THREE.Material).dispose();
  }
}
