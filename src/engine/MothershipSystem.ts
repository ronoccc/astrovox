import * as THREE from 'three';
import {
  createVoxelRingGeometry,
  createVoxelShipMaterial,
  EIGHTH_VOXEL,
  HALF_VOXEL,
  QUARTER_VOXEL,
  VoxelGrid,
} from './VoxelModelBuilder';

const HULL_LIGHT = 0x7b8ea8;
const HULL_MID = 0x4b5b76;
const HULL_DARK = 0x263144;
const HULL_HAZARD = 0xf59e0b;
const GLOW_CYAN = 0x38bdf8;
const GLOW_AMBER = 0xfb923c;

function buildMothershipHull(): { solid: THREE.BufferGeometry | null; emissive: THREE.BufferGeometry | null } {
  const g = new VoxelGrid();

  // Central armored fuselage (1/4-voxel grid; +Z forward, +Y up)
  g.fillBox(-2, -1, -5, 2, 1, 3, HULL_MID);
  // Top deck light alloy plating
  g.fillBox(-1, 1, -4, 1, 1, 4, HULL_LIGHT);
  // Tapered forward prow & twin intake prongs
  g.fillBox(-1, -1, 4, 1, 0, 5, HULL_MID);
  g.mirrorBoxX(2, -1, 4, 2, 0, 6, HULL_LIGHT);
  g.mirrorX(2, 0, 6, GLOW_CYAN, true, 1.4);

  // Dark underbelly keel & structural ribs
  g.fillBox(-1, -2, -4, 1, -2, 2, HULL_DARK);
  g.mirrorBoxX(2, -1, -5, 2, -1, 3, HULL_DARK);

  // Dorsal command bridge + glowing cyan panoramic viewport
  g.fillBox(-1, 2, -3, 1, 2, 0, HULL_DARK);
  g.fillBox(-1, 3, -3, 1, 3, -1, HULL_LIGHT);
  g.fillBox(-1, 2, 0, 1, 2, 0, GLOW_CYAN, true, 1.45);
  // Sensor mast / comm spire on starboard bridge
  g.set(1, 4, -3, HULL_DARK);
  g.set(1, 5, -3, GLOW_AMBER, true, 1.5);

  // Swept twin refinery wings with industrial hazard trim
  g.mirrorBoxX(3, 0, -4, 5, 0, 1, HULL_MID);
  g.mirrorBoxX(3, 0, 1, 5, 0, 1, HULL_HAZARD);
  g.mirrorBoxX(3, -1, -3, 4, -1, 0, HULL_DARK);
  // Wingtip armored nacelles + amber nav beacons
  g.mirrorBoxX(6, -1, -4, 6, 1, 0, HULL_LIGHT);
  g.mirrorX(6, 0, 1, GLOW_AMBER, true, 1.45);
  g.mirrorX(6, 0, -5, GLOW_CYAN, true, 1.35);

  // Forward underslung mining beam emitter turret + glowing focusing coil
  g.fillBox(-1, -2, 3, 1, -2, 5, HULL_DARK);
  g.set(0, -2, 6, HULL_MID);
  g.set(0, -2, 7, GLOW_CYAN, true, 1.6);
  g.mirrorX(1, -2, 6, GLOW_CYAN, true, 1.35);

  // Twin recessed rear thruster nacelles
  g.mirrorBoxX(2, -1, -6, 3, 1, -5, HULL_DARK);
  g.mirrorX(3, 0, -6, GLOW_CYAN, true, 1.6);
  g.set(0, 0, -6, GLOW_CYAN, true, 1.45);

  // Leave a recessed bay at (0, 1..2, 2) for the animated reactor core cube
  g.clear(0, 1, 2);
  g.mirrorX(1, 2, 2, HULL_DARK);

  return g.build(QUARTER_VOXEL);
}

/**
 * Orbiting 3D Voxel Mining Mothership / Refinery Rig.
 * Built strictly on the 1/4-voxel (0.25) grid so every hull block, thruster plume,
 * reactor core, and magnetic collector ring shares the planet's exact voxel scale.
 */
export class MothershipSystem {
  readonly group = new THREE.Group();
  private readonly shipRoot = new THREE.Group();
  private readonly emitterLocal = new THREE.Vector3(0, -2 * QUARTER_VOXEL, 8 * QUARTER_VOXEL);
  private readonly collectorLocal = new THREE.Vector3(0, -3 * QUARTER_VOXEL, 0);
  private readonly collectorRing: THREE.Mesh;
  private readonly reactorCore: THREE.Mesh;
  private readonly reactorMat: THREE.MeshBasicMaterial;
  private readonly plumeMeshes: THREE.Mesh[] = [];
  private readonly plumeMat: THREE.MeshBasicMaterial;
  private readonly bodyVisual = new THREE.Group();

  private orbitAngle = 0.9;
  private bobPhase = 0;
  private recoil = 0;
  private collectorPulse = 0;

  constructor() {
    const { solid, emissive } = buildMothershipHull();
    const hullMat = createVoxelShipMaterial(QUARTER_VOXEL);
    const emissiveMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    });

    if (solid) {
      const hullMesh = new THREE.Mesh(solid, hullMat);
      hullMesh.castShadow = true;
      hullMesh.receiveShadow = true;
      this.bodyVisual.add(hullMesh);
    }
    if (emissive) {
      const glowMesh = new THREE.Mesh(emissive, emissiveMat);
      this.bodyVisual.add(glowMesh);
    }

    // Animated 1/2-voxel dorsal reactor core cube
    this.reactorMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(GLOW_CYAN).multiplyScalar(1.45),
      toneMapped: false,
    });
    this.reactorCore = new THREE.Mesh(
      new THREE.BoxGeometry(HALF_VOXEL, HALF_VOXEL, HALF_VOXEL),
      this.reactorMat,
    );
    this.reactorCore.position.set(0, 1.5 * QUARTER_VOXEL, 2 * QUARTER_VOXEL);
    this.bodyVisual.add(this.reactorCore);

    // Animated stepped voxel exhaust plumes behind the twin thrusters & center drive
    this.plumeMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(GLOW_CYAN).multiplyScalar(1.55),
      transparent: true,
      opacity: 0.88,
      toneMapped: false,
    });
    const plumeGeo = new THREE.BoxGeometry(QUARTER_VOXEL, QUARTER_VOXEL, HALF_VOXEL);
    const plumeOffsets: [number, number, number][] = [
      [-3 * QUARTER_VOXEL, 0, -7.25 * QUARTER_VOXEL],
      [3 * QUARTER_VOXEL, 0, -7.25 * QUARTER_VOXEL],
      [0, 0, -7 * QUARTER_VOXEL],
    ];
    for (const [px, py, pz] of plumeOffsets) {
      const plume = new THREE.Mesh(plumeGeo, this.plumeMat);
      plume.position.set(px, py, pz);
      this.plumeMeshes.push(plume);
      this.bodyVisual.add(plume);
    }

    // Voxelized ventral magnetic ore collector ring (built from 1/8-voxel stepped blocks!)
    const ringGeo = createVoxelRingGeometry(4.2, 5.4, EIGHTH_VOXEL, GLOW_AMBER, 1.45);
    const ringMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    });
    this.collectorRing = new THREE.Mesh(ringGeo, ringMat);
    this.collectorRing.rotation.x = Math.PI / 2;
    this.collectorRing.position.copy(this.collectorLocal);
    this.bodyVisual.add(this.collectorRing);

    this.shipRoot.add(this.bodyVisual);
    this.group.add(this.shipRoot);
  }

  triggerRecoil(strength = 0.45): void {
    this.recoil = Math.min(1.0, this.recoil + strength);
  }

  triggerCollectorPulse(): void {
    this.collectorPulse = 1.0;
  }

  update(dt: number, bodyRadius: number, cameraPos: THREE.Vector3, comboHeat = 0): void {
    this.bobPhase += dt * 1.8;
    // Keep the Mothership positioned gracefully in an upper-right flanking orbit relative to the camera
    const camAngle = Math.atan2(cameraPos.x, cameraPos.z);
    const targetAngle = camAngle + 0.48;
    const diff = Math.atan2(
      Math.sin(targetAngle - this.orbitAngle),
      Math.cos(targetAngle - this.orbitAngle),
    );
    this.orbitAngle += diff * Math.min(1, dt * 2.4);

    // Orbit tightly above the planet's surface at true 1.0x world scale so giant bodies dwarf the Mothership
    const orbitR = bodyRadius + Math.min(14, 4.8 + bodyRadius * 0.12);
    const elevation = Math.min(18, 2.2 + bodyRadius * 0.24) + Math.sin(this.bobPhase) * 0.45;
    this.shipRoot.position.set(
      Math.sin(this.orbitAngle) * orbitR,
      elevation,
      Math.cos(this.orbitAngle) * orbitR,
    );

    this.shipRoot.scale.setScalar(1.0);
    this.shipRoot.lookAt(0, 0, 0);

    // Physical kick-back recoil & spring return
    this.recoil = Math.max(0, this.recoil - dt * 5.2);
    const kick = this.recoil * this.recoil;
    this.bodyVisual.position.z = -kick * 0.65;
    this.bodyVisual.rotation.x = -kick * 0.14;

    // Collector ring snaps with overshoot pulse when magnetic ore arrives
    this.collectorPulse = Math.max(0, this.collectorPulse - dt * 4.5);
    this.collectorRing.rotation.z += (2.5 + this.collectorPulse * 6.0) * dt;
    this.collectorRing.scale.setScalar(1 + this.collectorPulse * 0.28);

    // Reactor core & thruster plumes glow hotter as Thermal Combo climbs
    const pulse = 0.9 + Math.sin(this.bobPhase * (2.2 + comboHeat * 4.0)) * 0.12 + comboHeat * 0.18;
    this.reactorCore.scale.setScalar(pulse);
    const heatColor = comboHeat > 0.55 ? 0xfde047 : comboHeat > 0.25 ? 0xc084fc : GLOW_CYAN;
    this.reactorMat.color.setHex(heatColor).multiplyScalar(1.4 + comboHeat * 0.65);

    this.plumeMat.color.setHex(comboHeat > 0.55 ? 0xfde047 : GLOW_CYAN).multiplyScalar(1.45 + comboHeat * 0.5);
    for (let i = 0; i < this.plumeMeshes.length; i++) {
      const flicker = 0.8 + Math.sin(this.bobPhase * 11 + i * 2.1) * 0.25 + comboHeat * 0.45 + kick * 0.6;
      this.plumeMeshes[i].scale.set(1, 1, flicker);
    }
  }

  getEmitterWorldPos(): THREE.Vector3 {
    this.shipRoot.updateMatrixWorld();
    return this.emitterLocal.clone().applyMatrix4(this.shipRoot.matrixWorld);
  }

  getCollectorWorldPos(): THREE.Vector3 {
    this.shipRoot.updateMatrixWorld();
    return this.collectorLocal.clone().applyMatrix4(this.shipRoot.matrixWorld);
  }

  dispose(): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    this.shipRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        if (!disposedGeos.has(obj.geometry)) {
          obj.geometry.dispose();
          disposedGeos.add(obj.geometry);
        }
        const mat = obj.material as THREE.Material;
        if (!disposedMats.has(mat)) {
          mat.dispose();
          disposedMats.add(mat);
        }
      }
    });
  }
}
