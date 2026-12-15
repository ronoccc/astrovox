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
const HULL_GOLD = 0xfbbf24;
const HULL_PLATINUM = 0xdbeafe;
const GLOW_CYAN = 0x38bdf8;
const GLOW_AMBER = 0xfb923c;
const GLOW_EMERALD = 0x34d399;
const GLOW_VIOLET = 0xc084fc;
const GLOW_TEAL = 0x2dd4bf;
const GLOW_GOLD = 0xfde047;

export interface MothershipUpgradeVisuals {
  excavationTier: number; // 0..3
  refineryTier: number; // 0..3
  coreTier: number; // 0..2
  quantumTier: number; // 0..2
  supernovaTier: number; // 0..2
  relicSlotsLit: number; // 0..4
  hasXRayDish: boolean;
  hasPlanetCracker: boolean;
}

export const DEFAULT_MOTHERSHIP_VISUALS: MothershipUpgradeVisuals = {
  excavationTier: 0,
  refineryTier: 0,
  coreTier: 0,
  quantumTier: 0,
  supernovaTier: 0,
  relicSlotsLit: 0,
  hasXRayDish: false,
  hasPlanetCracker: false,
};

export function computeMothershipUpgrades(
  skills: Record<string, number>,
  options: {
    supernovaCount?: number;
    equippedRelicCount?: number;
    totalAlloys?: number;
  } = {},
): MothershipUpgradeVisuals {
  const lv = (id: string) => skills[id] ?? 0;

  const excScore =
    lv('genesis') +
    lv('exc_power') +
    lv('exc_rate') +
    lv('exc_radius') * 2 +
    lv('exc_crit') * 2 +
    lv('exc_penetration') * 2 +
    lv('exc_chain') * 2 +
    lv('exc_overcharge') * 2 +
    lv('exc_bore') * 3 +
    lv('exc_planetcracker') * 5 +
    lv('exc_stellar_beam') * 6;
  const hasPlanetCracker = lv('exc_planetcracker') > 0 || lv('exc_stellar_beam') > 0;
  const excavationTier =
    hasPlanetCracker || excScore >= 35 ? 3 : excScore >= 14 ? 2 : excScore >= 3 ? 1 : 0;

  const refScore =
    lv('ref_value') +
    lv('ref_lucky') * 2 +
    lv('ref_veins') * 2 +
    lv('ref_raw_yield') * 2 +
    lv('ref_combo') * 2 +
    lv('ref_relics') * 3 +
    lv('ref_bounty') * 3 +
    lv('ref_alchemist') * 5 +
    (options.totalAlloys ?? 0);
  const refineryTier = refScore >= 34 ? 3 : refScore >= 14 ? 2 : refScore >= 3 ? 1 : 0;

  const coreScore =
    lv('core_dmg') +
    lv('core_xray') * 3 +
    lv('core_seismic') * 3 +
    lv('core_mastery') * 3 +
    lv('core_singularity') * 4 +
    lv('core_nova_crack') * 5;
  const coreTier = lv('core_nova_crack') > 0 || coreScore >= 16 ? 2 : coreScore >= 3 ? 1 : 0;

  const qntScore =
    lv('qnt_overclock') +
    lv('qnt_prisma') * 2 +
    lv('qnt_vortex') * 2 +
    lv('qnt_echo') * 2 +
    lv('qnt_warp') * 2 +
    lv('qnt_collapse') * 3 +
    lv('qnt_void_siphon') * 4;
  const quantumTier = lv('qnt_void_siphon') > 0 || qntScore >= 12 ? 2 : qntScore >= 2 ? 1 : 0;

  const supSkillTotal =
    lv('sup_spark') +
    lv('sup_aperture') +
    lv('sup_fleet') +
    lv('sup_relic_slot') +
    lv('sup_fleet_warp') +
    lv('sup_nova');
  const snCount = options.supernovaCount ?? 0;
  const supernovaTier = snCount >= 3 || supSkillTotal >= 8 ? 2 : snCount >= 1 || supSkillTotal >= 1 ? 1 : 0;

  return {
    excavationTier,
    refineryTier,
    coreTier,
    quantumTier,
    supernovaTier,
    relicSlotsLit: Math.min(4, Math.max(0, options.equippedRelicCount ?? 0)),
    hasXRayDish: lv('core_xray') > 0,
    hasPlanetCracker,
  };
}

function visualsKey(v: MothershipUpgradeVisuals): string {
  return `${v.excavationTier}:${v.refineryTier}:${v.coreTier}:${v.quantumTier}:${v.supernovaTier}:${v.relicSlotsLit}:${v.hasXRayDish ? 1 : 0}:${v.hasPlanetCracker ? 1 : 0}`;
}

function buildMothershipHull(
  upgrades: MothershipUpgradeVisuals = DEFAULT_MOTHERSHIP_VISUALS,
): { solid: THREE.BufferGeometry | null; emissive: THREE.BufferGeometry | null } {
  const g = new VoxelGrid();
  const trimColor = upgrades.supernovaTier >= 2 ? HULL_GOLD : upgrades.supernovaTier >= 1 ? HULL_HAZARD : HULL_LIGHT;
  const deckColor = upgrades.supernovaTier >= 2 ? HULL_PLATINUM : HULL_LIGHT;

  // Central armored fuselage (1/4-voxel grid; +Z forward, +Y up)
  g.fillBox(-2, -1, -5, 2, 1, 3, HULL_MID);
  // Top deck light alloy plating
  g.fillBox(-1, 1, -4, 1, 1, 4, deckColor);
  // Tapered forward prow & twin intake prongs
  g.fillBox(-1, -1, 4, 1, 0, 5, HULL_MID);
  g.mirrorBoxX(2, -1, 4, 2, 0, 6, trimColor);
  g.mirrorX(2, 0, 6, upgrades.excavationTier >= 2 ? GLOW_AMBER : GLOW_CYAN, true, 1.45);

  // Dark underbelly keel & structural ribs
  g.fillBox(-1, -2, -4, 1, -2, 2, HULL_DARK);
  g.mirrorBoxX(2, -1, -5, 2, -1, 3, HULL_DARK);

  // Dorsal command bridge + glowing cyan panoramic viewport
  g.fillBox(-1, 2, -3, 1, 2, 0, HULL_DARK);
  g.fillBox(-1, 3, -3, 1, 3, -1, trimColor);
  g.fillBox(-1, 2, 0, 1, 2, 0, upgrades.supernovaTier >= 2 ? GLOW_GOLD : GLOW_CYAN, true, 1.5);
  // Sensor mast / comm spire on starboard bridge
  g.set(1, 4, -3, HULL_DARK);
  g.set(1, 5, -3, GLOW_AMBER, true, 1.5);

  // Swept twin refinery wings with industrial hazard trim
  g.mirrorBoxX(3, 0, -4, 5, 0, 1, HULL_MID);
  g.mirrorBoxX(3, 0, 1, 5, 0, 1, upgrades.supernovaTier >= 1 ? HULL_GOLD : HULL_HAZARD);
  g.mirrorBoxX(3, -1, -3, 4, -1, 0, HULL_DARK);
  // Wingtip armored nacelles + amber nav beacons
  g.mirrorBoxX(6, -1, -4, 6, 1, 0, trimColor);
  g.mirrorX(6, 0, 1, GLOW_AMBER, true, 1.45);
  g.mirrorX(6, 0, -5, GLOW_CYAN, true, 1.35);

  // Forward underslung mining beam emitter turret + glowing focusing coil
  g.fillBox(-1, -2, 3, 1, -2, 5, HULL_DARK);
  g.set(0, -2, 6, HULL_MID);
  g.set(0, -2, 7, GLOW_CYAN, true, 1.6);
  g.mirrorX(1, -2, 6, GLOW_CYAN, true, 1.35);

  // Twin recessed rear thruster nacelles
  g.mirrorBoxX(2, -1, -6, 3, 1, -5, HULL_DARK);
  g.mirrorX(3, 0, -6, upgrades.quantumTier >= 1 ? GLOW_TEAL : GLOW_CYAN, true, 1.6);
  g.set(0, 0, -6, upgrades.quantumTier >= 1 ? GLOW_TEAL : GLOW_CYAN, true, 1.45);

  // ================= EXCAVATION UPGRADES (MINING CANNON & LANCES) =================
  if (upgrades.excavationTier >= 1) {
    // Extended focused plasma barrel + twin flanking emitter rails
    g.set(0, -2, 7, HULL_LIGHT);
    g.set(0, -2, 8, GLOW_CYAN, true, 1.7);
    g.mirrorBoxX(1, -2, 5, 1, -2, 7, HULL_MID);
    g.mirrorX(1, -2, 7, GLOW_CYAN, true, 1.45);
    // Reinforced forward prow armor
    g.mirrorX(1, 0, 5, HULL_LIGHT);
  }
  if (upgrades.excavationTier >= 2) {
    // Twin side-mounted auxiliary plasma cannons on the forward intake prongs
    g.mirrorBoxX(2, -1, 6, 2, -1, 8, HULL_DARK);
    g.mirrorX(2, -1, 9, GLOW_AMBER, true, 1.65);
    // Widened ventral cooling collar & dorsal radiator fins
    g.fillBox(-1, -3, 4, 1, -3, 6, HULL_DARK);
    g.set(0, -3, 7, GLOW_AMBER, true, 1.55);
    g.mirrorBoxX(2, 2, -2, 2, 2, 1, HULL_MID);
    g.mirrorX(2, 2, 1, GLOW_AMBER, true, 1.4);
  }
  if (upgrades.excavationTier >= 3) {
    // Planet Cracker / Stellar Annihilator tri-prong accelerator fork
    g.set(0, -2, 8, HULL_GOLD);
    g.set(0, -2, 9, HULL_DARK);
    g.set(0, -2, 10, GLOW_GOLD, true, 1.9);
    g.mirrorBoxX(1, -2, 8, 1, -2, 9, HULL_GOLD);
    g.mirrorX(2, -2, 7, GLOW_GOLD, true, 1.65);
    // Twin heavy under-wing siege lances
    g.mirrorBoxX(5, -1, 1, 5, -1, 4, HULL_DARK);
    g.mirrorX(5, -1, 5, HULL_GOLD);
    g.mirrorX(5, -1, 6, GLOW_GOLD, true, 1.75);
  }

  // ================= REFINERY UPGRADES (ORE HOPPERS & SMELTERS) =================
  if (upgrades.refineryTier >= 1) {
    // Twin dorsal emerald ore hoppers nestled on inner wings
    g.mirrorBoxX(3, 1, -3, 4, 1, -1, HULL_DARK);
    g.mirrorX(4, 1, -2, GLOW_EMERALD, true, 1.5);
    g.mirrorX(3, 1, -1, HULL_LIGHT);
  }
  if (upgrades.refineryTier >= 2) {
    // Armored ventral smelter pods with luminous emerald assay vents
    g.mirrorBoxX(3, -2, -3, 5, -2, 0, HULL_MID);
    g.mirrorX(4, -2, 0, GLOW_EMERALD, true, 1.6);
    g.mirrorX(3, 1, -3, GLOW_EMERALD, true, 1.45);
  }
  if (upgrades.refineryTier >= 3) {
    // Stellar Alchemist twin catalytic condenser towers behind the bridge
    g.mirrorBoxX(2, 2, -4, 2, 3, -3, HULL_GOLD);
    g.mirrorX(2, 3, -3, GLOW_EMERALD, true, 1.7);
    g.mirrorX(5, -2, -2, GLOW_GOLD, true, 1.55);
  }

  // ================= CORE & STRATA UPGRADES (X-RAY DISH & SEISMIC PODS) =================
  if (upgrades.hasXRayDish || upgrades.coreTier >= 1) {
    // Port-side dorsal X-Ray strata scanner dish & violet telemetry spire
    g.set(-1, 4, -2, HULL_DARK);
    g.set(-1, 5, -2, GLOW_VIOLET, true, 1.65);
    g.set(-2, 4, -2, HULL_LIGHT);
    g.set(0, 4, -2, GLOW_VIOLET, true, 1.45);
  }
  if (upgrades.coreTier >= 2) {
    // Heavy wingtip seismic resonator pods + bridge resonance crown
    g.mirrorBoxX(6, 2, -3, 6, 2, -1, HULL_DARK);
    g.mirrorX(6, 2, 0, GLOW_VIOLET, true, 1.75);
    g.mirrorX(6, 2, -4, GLOW_VIOLET, true, 1.5);
    g.set(0, 4, -3, GLOW_VIOLET, true, 1.65);
  }

  // ================= QUANTUM UPGRADES (TACHYON BOOSTERS & STABILIZERS) =================
  if (upgrades.quantumTier >= 1) {
    // Outboard swept quantum warp booster pods
    g.mirrorBoxX(7, 0, -5, 7, 0, -1, HULL_MID);
    g.mirrorX(7, 0, 0, GLOW_TEAL, true, 1.6);
    g.mirrorX(7, 0, -6, GLOW_TEAL, true, 1.7);
  }
  if (upgrades.quantumTier >= 2) {
    // Raised prismatic stabilizer winglets + reactor flank pylons
    g.mirrorBoxX(7, 1, -4, 7, 2, -2, HULL_DARK);
    g.mirrorX(7, 2, -1, GLOW_TEAL, true, 1.75);
    g.mirrorX(1, 2, 2, GLOW_TEAL, true, 1.6);
  }

  // ================= SUPERNOVA CROWN & EQUIPPED RELIC SOCKETS =================
  if (upgrades.supernovaTier >= 2) {
    // Radiant astral flagship crown fins
    g.mirrorX(1, 4, -1, HULL_GOLD);
    g.mirrorX(1, 5, -1, GLOW_GOLD, true, 1.85);
    g.set(0, 4, -1, GLOW_GOLD, true, 1.7);
  }
  if (upgrades.relicSlotsLit > 0) {
    const relicCoords: [number, number, number, number][] = [
      [0, 2, -4, GLOW_GOLD],
      [-2, 1, 2, GLOW_VIOLET],
      [2, 1, 2, GLOW_CYAN],
      [0, 3, -4, GLOW_EMERALD],
    ];
    for (let i = 0; i < Math.min(upgrades.relicSlotsLit, relicCoords.length); i++) {
      const [rx, ry, rz, col] = relicCoords[i];
      g.set(rx, ry, rz, col, true, 1.75);
    }
  }

  // Leave a recessed bay at (0, 1..2, 2) for the animated reactor core cube
  g.clear(0, 1, 2);
  if (upgrades.quantumTier < 2) {
    g.mirrorX(1, 2, 2, HULL_DARK);
  }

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
  private readonly hullMat: THREE.MeshStandardMaterial;
  private readonly emissiveMat: THREE.MeshBasicMaterial;
  private hullMesh: THREE.Mesh | null = null;
  private glowMesh: THREE.Mesh | null = null;
  private readonly collectorRing: THREE.Mesh;
  private readonly reactorCore: THREE.Mesh;
  private readonly reactorMat: THREE.MeshBasicMaterial;
  private readonly plumeMeshes: THREE.Mesh[] = [];
  private readonly outboardPlumes: THREE.Mesh[] = [];
  private readonly plumeMat: THREE.MeshBasicMaterial;
  private readonly bodyVisual = new THREE.Group();

  private currentVisuals: MothershipUpgradeVisuals = { ...DEFAULT_MOTHERSHIP_VISUALS };
  private currentVisualKey = visualsKey(DEFAULT_MOTHERSHIP_VISUALS);
  private orbitAngle = 0.9;
  private bobPhase = 0;
  private recoil = 0;
  private collectorPulse = 0;
  private upgradeFlash = 0;

  constructor() {
    this.hullMat = createVoxelShipMaterial(QUARTER_VOXEL);
    this.emissiveMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      toneMapped: false,
    });

    this.rebuildHullMeshes(this.currentVisuals);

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

    // Outboard Quantum Booster thruster plumes (revealed at quantumTier >= 1)
    const outboardOffsets: [number, number, number][] = [
      [-7 * QUARTER_VOXEL, 0, -7.25 * QUARTER_VOXEL],
      [7 * QUARTER_VOXEL, 0, -7.25 * QUARTER_VOXEL],
    ];
    for (const [px, py, pz] of outboardOffsets) {
      const plume = new THREE.Mesh(plumeGeo, this.plumeMat);
      plume.position.set(px, py, pz);
      plume.visible = false;
      this.outboardPlumes.push(plume);
      this.plumeMeshes.push(plume);
      this.bodyVisual.add(plume);
    }

    // Voxelized ventral magnetic ore collector ring (built from 1/8-voxel stepped blocks!)
    const ringGeo = this.buildCollectorRingGeometry(0);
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

  private buildCollectorRingGeometry(refineryTier: number): THREE.BufferGeometry {
    if (refineryTier >= 3) {
      return createVoxelRingGeometry(5.2, 6.8, EIGHTH_VOXEL, GLOW_GOLD, 1.65);
    }
    if (refineryTier >= 2) {
      return createVoxelRingGeometry(4.7, 6.1, EIGHTH_VOXEL, GLOW_EMERALD, 1.55);
    }
    if (refineryTier >= 1) {
      return createVoxelRingGeometry(4.4, 5.7, EIGHTH_VOXEL, GLOW_AMBER, 1.5);
    }
    return createVoxelRingGeometry(4.2, 5.4, EIGHTH_VOXEL, GLOW_AMBER, 1.45);
  }

  private rebuildHullMeshes(visuals: MothershipUpgradeVisuals): void {
    const { solid, emissive } = buildMothershipHull(visuals);

    if (this.hullMesh) {
      this.hullMesh.geometry.dispose();
      this.bodyVisual.remove(this.hullMesh);
      this.hullMesh = null;
    }
    if (this.glowMesh) {
      this.glowMesh.geometry.dispose();
      this.bodyVisual.remove(this.glowMesh);
      this.glowMesh = null;
    }

    if (solid) {
      this.hullMesh = new THREE.Mesh(solid, this.hullMat);
      this.hullMesh.castShadow = true;
      this.hullMesh.receiveShadow = true;
      this.bodyVisual.add(this.hullMesh);
    }
    if (emissive) {
      this.glowMesh = new THREE.Mesh(emissive, this.emissiveMat);
      this.bodyVisual.add(this.glowMesh);
    }

    // Align mining beam emitter muzzle with the upgraded forward barrel length
    const muzzleZ =
      visuals.excavationTier >= 3
        ? 10.75
        : visuals.excavationTier >= 2
          ? 9.25
          : visuals.excavationTier >= 1
            ? 8.75
            : 8.0;
    this.emitterLocal.set(0, -2 * QUARTER_VOXEL, muzzleZ * QUARTER_VOXEL);
  }

  syncUpgrades(visuals: MothershipUpgradeVisuals): void {
    const nextKey = visualsKey(visuals);
    if (nextKey === this.currentVisualKey) return;

    const prevTotal =
      this.currentVisuals.excavationTier +
      this.currentVisuals.refineryTier +
      this.currentVisuals.coreTier +
      this.currentVisuals.quantumTier +
      this.currentVisuals.supernovaTier +
      this.currentVisuals.relicSlotsLit;
    const nextTotal =
      visuals.excavationTier +
      visuals.refineryTier +
      visuals.coreTier +
      visuals.quantumTier +
      visuals.supernovaTier +
      visuals.relicSlotsLit;

    const prevRefinery = this.currentVisuals.refineryTier;
    this.currentVisuals = { ...visuals };
    this.currentVisualKey = nextKey;

    this.rebuildHullMeshes(this.currentVisuals);

    if (this.currentVisuals.refineryTier !== prevRefinery) {
      this.collectorRing.geometry.dispose();
      this.collectorRing.geometry = this.buildCollectorRingGeometry(this.currentVisuals.refineryTier);
    }

    const showOutboard = this.currentVisuals.quantumTier >= 1;
    for (const plume of this.outboardPlumes) {
      plume.visible = showOutboard;
    }

    if (nextTotal > prevTotal) {
      this.upgradeFlash = 1.0;
      this.collectorPulse = Math.max(this.collectorPulse, 0.85);
    }
  }

  getVisualState(): MothershipUpgradeVisuals {
    return { ...this.currentVisuals };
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

    this.upgradeFlash = Math.max(0, this.upgradeFlash - dt * 2.2);
    const flashScale = 1.0 + Math.sin(this.upgradeFlash * Math.PI) * 0.08;
    this.shipRoot.scale.setScalar(flashScale);
    this.shipRoot.lookAt(0, 0, 0);

    // Physical kick-back recoil & spring return
    this.recoil = Math.max(0, this.recoil - dt * 5.2);
    const kick = this.recoil * this.recoil;
    this.bodyVisual.position.z = -kick * 0.65;
    this.bodyVisual.rotation.x = -kick * 0.14;

    // Collector ring snaps with overshoot pulse when magnetic ore arrives
    this.collectorPulse = Math.max(0, this.collectorPulse - dt * 4.5);
    const ringSpin = 2.5 + this.currentVisuals.refineryTier * 0.65 + this.collectorPulse * 6.0;
    this.collectorRing.rotation.z += ringSpin * dt;
    this.collectorRing.scale.setScalar(1 + this.collectorPulse * 0.28);

    // Reactor core & thruster plumes glow hotter as Thermal Combo or ship upgrades climb
    const reactorBase = 0.9 + this.currentVisuals.supernovaTier * 0.08 + this.upgradeFlash * 0.28;
    const pulse = reactorBase + Math.sin(this.bobPhase * (2.2 + comboHeat * 4.0)) * 0.12 + comboHeat * 0.18;
    this.reactorCore.scale.setScalar(pulse);
    const baseCoreHex =
      this.currentVisuals.supernovaTier >= 2
        ? GLOW_GOLD
        : this.currentVisuals.quantumTier >= 2
          ? GLOW_TEAL
          : GLOW_CYAN;
    const heatColor = comboHeat > 0.55 ? GLOW_GOLD : comboHeat > 0.25 ? GLOW_VIOLET : baseCoreHex;
    this.reactorMat.color
      .setHex(heatColor)
      .multiplyScalar(1.4 + comboHeat * 0.65 + this.upgradeFlash * 0.9);

    const basePlumeHex = this.currentVisuals.quantumTier >= 1 ? GLOW_TEAL : GLOW_CYAN;
    this.plumeMat.color
      .setHex(comboHeat > 0.55 ? GLOW_GOLD : basePlumeHex)
      .multiplyScalar(1.45 + comboHeat * 0.5 + this.currentVisuals.quantumTier * 0.12);
    const plumeBoost = 1 + this.currentVisuals.quantumTier * 0.18;
    for (let i = 0; i < this.plumeMeshes.length; i++) {
      if (!this.plumeMeshes[i].visible) continue;
      const flicker =
        (0.8 + Math.sin(this.bobPhase * 11 + i * 2.1) * 0.25 + comboHeat * 0.45 + kick * 0.6) *
        plumeBoost;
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
