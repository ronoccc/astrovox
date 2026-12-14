import * as THREE from 'three';

/**
 * Orbiting 3D Voxel Mining Mothership / Refinery Rig.
 * Serves as the visual emitter for the player's mining beam and the magnetic
 * collector hub that vacuums mined ore shards in curved arcs.
 */
export class MothershipSystem {
  readonly group = new THREE.Group();
  private readonly shipRoot = new THREE.Group();
  private readonly emitterLocal = new THREE.Vector3(0, -0.35, 1.55);
  private readonly collectorLocal = new THREE.Vector3(0, -0.65, 0.2);
  private readonly collectorRing: THREE.Mesh;
  private readonly reactorCore: THREE.Mesh;
  private readonly reactorMat: THREE.MeshBasicMaterial;
  private readonly bodyVisual = new THREE.Group();

  private orbitAngle = 0.9;
  private bobPhase = 0;
  private recoil = 0;
  private collectorPulse = 0;

  constructor() {
    const hullMat = new THREE.MeshStandardMaterial({
      color: 0x3b4860,
      roughness: 0.38,
      metalness: 0.78,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.5,
      metalness: 0.65,
    });
    const glowCyan = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0x38bdf8).multiplyScalar(1.35),
      toneMapped: false,
    });
    this.reactorMat = glowCyan.clone();
    const glowAmber = new THREE.MeshBasicMaterial({
      color: new THREE.Color(0xfb923c).multiplyScalar(1.35),
      toneMapped: false,
    });

    // Main central fuselage
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.68, 2.4), hullMat);
    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.42, 0.95), trimMat);
    bridge.position.set(0, 0.48, -0.25);

    // Twin refinery wings
    const leftWing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.15), hullMat);
    leftWing.position.set(-1.15, 0, -0.15);
    const rightWing = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.22, 1.15), hullMat);
    rightWing.position.set(1.15, 0, -0.15);

    // Forward beam emitter barrel
    const emitter = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.32, 0.8), trimMat);
    emitter.position.set(0, -0.25, 1.35);

    // Glowing reactor core & twin rear thrusters
    this.reactorCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), this.reactorMat);
    this.reactorCore.position.set(0, 0.22, 0.42);

    const thrusterL = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.2), glowCyan);
    thrusterL.position.set(-0.68, 0, -1.25);
    const thrusterR = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.28, 0.2), glowCyan);
    thrusterR.position.set(0.68, 0, -1.25);

    // Ventral magnetic ore collector ring
    this.collectorRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.55, 0.08, 8, 24),
      glowAmber,
    );
    this.collectorRing.rotation.x = Math.PI / 2;
    this.collectorRing.position.copy(this.collectorLocal);

    this.bodyVisual.add(
      hull,
      bridge,
      leftWing,
      rightWing,
      emitter,
      this.reactorCore,
      thrusterL,
      thrusterR,
      this.collectorRing,
    );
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
    const diff = Math.atan2(Math.sin(targetAngle - this.orbitAngle), Math.cos(targetAngle - this.orbitAngle));
    this.orbitAngle += diff * Math.min(1, dt * 2.4);

    // Orbit tightly above the planet's surface and lock hull to true 1.0x world scale so giant bodies dwarf the Mothership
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
    this.collectorRing.scale.setScalar(1 + this.collectorPulse * 0.32);

    // Reactor core glows hotter as Thermal Combo climbs
    const pulse = 0.9 + Math.sin(this.bobPhase * (2.2 + comboHeat * 4.0)) * 0.14 + comboHeat * 0.22;
    this.reactorCore.scale.setScalar(pulse);
    this.reactorMat.color
      .setHex(comboHeat > 0.55 ? 0xfde047 : comboHeat > 0.25 ? 0xc084fc : 0x38bdf8)
      .multiplyScalar(1.35 + comboHeat * 0.65);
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
    this.shipRoot.traverse((obj) => {
      if (obj instanceof THREE.Mesh) {
        obj.geometry.dispose();
        (obj.material as THREE.Material).dispose();
      }
    });
  }
}
