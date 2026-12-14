import * as THREE from 'three';

interface DebrisParticle {
  active: boolean;
  implode: boolean;
  magnetic: boolean;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  rot: THREE.Euler;
  rotVel: THREE.Vector3;
  age: number;
  life: number;
  baseScale: number;
}

interface ShockwaveRing {
  mesh: THREE.Mesh;
  age: number;
  life: number;
  maxScale: number;
}

interface TransientBeam {
  line: THREE.Line;
  age: number;
  life: number;
}

const MAX_PARTICLES = 700;

export class ParticleSystem {
  readonly group = new THREE.Group();
  private readonly instanced: THREE.InstancedMesh;
  private readonly particles: DebrisParticle[] = [];
  private readonly dummy = new THREE.Object3D();
  private readonly colorTmp = new THREE.Color();
  private cursor = 0;

  private readonly rings: ShockwaveRing[] = [];
  private readonly transientBeams: TransientBeam[] = [];
  private readonly ringGeo: THREE.RingGeometry;

  constructor() {
    const geo = new THREE.BoxGeometry(0.42, 0.42, 0.42);
    const mat = new THREE.MeshBasicMaterial({
      toneMapped: false,
    });

    this.instanced = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.instanced.frustumCulled = false;

    const zeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        implode: false,
        magnetic: false,
        pos: new THREE.Vector3(),
        vel: new THREE.Vector3(),
        rot: new THREE.Euler(),
        rotVel: new THREE.Vector3(),
        age: 0,
        life: 1,
        baseScale: 1,
      });
      this.instanced.setMatrixAt(i, zeroMatrix);
      this.instanced.setColorAt(i, this.colorTmp.setHex(0xffffff));
    }
    this.instanced.instanceMatrix.needsUpdate = true;
    if (this.instanced.instanceColor) this.instanced.instanceColor.needsUpdate = true;
    this.group.add(this.instanced);

    this.ringGeo = new THREE.RingGeometry(0.78, 1.0, 32);
  }

  spawnVoxelBurst(x: number, y: number, z: number, colorHex: number, count = 3, speedScale = 1): void {
    this.colorTmp.setHex(colorHex);
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    const outX = x / len;
    const outY = y / len;
    const outZ = z / len;

    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];
      p.active = true;
      p.implode = false;
      p.magnetic = false;
      p.pos.set(x + 0.5, y + 0.5, z + 0.5);

      const spd = (3.5 + Math.random() * 6.5) * speedScale;
      p.vel.set(
        (outX + (Math.random() - 0.5) * 1.4) * spd,
        (outY + (Math.random() - 0.5) * 1.4) * spd,
        (outZ + (Math.random() - 0.5) * 1.4) * spd,
      );
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.rotVel.set(
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
        (Math.random() - 0.5) * 9,
      );
      p.age = 0;
      p.life = 0.45 + Math.random() * 0.45;
      p.baseScale = 0.65 + Math.random() * 0.65;

      this.instanced.setColorAt(idx, this.colorTmp);
    }
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  /** Spawns bright HDR fiery impact sparks (like laser-on-rock splatter) */
  spawnSparks(pos: THREE.Vector3, count = 6, colorHex = 0xffb84d): void {
    this.colorTmp.setHex(colorHex).multiplyScalar(1.85);
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];
      p.active = true;
      p.implode = false;
      p.magnetic = false;
      p.pos.copy(pos);

      const spd = 7 + Math.random() * 11;
      p.vel.set(
        (Math.random() - 0.5) * 2 * spd,
        (Math.random() - 0.5) * 2 * spd,
        (Math.random() - 0.5) * 2 * spd,
      );
      p.rot.set(0, 0, 0);
      p.rotVel.set(12, 12, 12);
      p.age = 0;
      p.life = 0.18 + Math.random() * 0.22;
      p.baseScale = 0.28 + Math.random() * 0.24;

      this.instanced.setColorAt(idx, this.colorTmp);
    }
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  /** Spawns glowing vortex particles spiraling INWARD into the black hole at (0,0,0) */
  spawnImplosionVortex(radius: number, count = 140, accentHex = 0xc084fc): void {
    const palette = [accentHex, 0xfde047, 0x38bdf8, 0xff3d8b];
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];
      p.active = true;
      p.implode = true;
      p.magnetic = false;

      // Spawn in a wide spherical shell around the body
      const r = radius * (0.7 + Math.random() * 1.15);
      const u = Math.random() * 2 - 1;
      const theta = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      p.pos.set(r * s * Math.cos(theta), r * u, r * s * Math.sin(theta));
      p.vel.set(0, 0, 0);
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.rotVel.set(8, 8, 8);
      p.age = 0;
      p.life = 1.35 + Math.random() * 0.55;
      p.baseScale = Math.max(0.4, Math.min(1.6, radius * 0.055)) * (0.65 + Math.random() * 0.7);

      this.colorTmp.setHex(palette[i % palette.length]).multiplyScalar(1.75);
      this.instanced.setColorAt(idx, this.colorTmp);
    }
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  /** Spawns glowing ore nuggets that arc magnetically into the orbiting Mothership collector */
  spawnMagneticLoot(x: number, y: number, z: number, colorHex: number, count = 2): void {
    this.colorTmp.setHex(colorHex).multiplyScalar(1.35);
    const len = Math.sqrt(x * x + y * y + z * z) || 1;
    for (let i = 0; i < count; i++) {
      const idx = this.cursor;
      this.cursor = (this.cursor + 1) % MAX_PARTICLES;
      const p = this.particles[idx];
      p.active = true;
      p.implode = false;
      p.magnetic = true;
      p.pos.set(x + 0.5, y + 0.5, z + 0.5);
      p.vel.set(
        (x / len + (Math.random() - 0.5) * 1.2) * 8,
        (y / len + (Math.random() - 0.5) * 1.2) * 8,
        (z / len + (Math.random() - 0.5) * 1.2) * 8,
      );
      p.rot.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
      p.rotVel.set(6, 6, 6);
      p.age = 0;
      p.life = 1.15;
      p.baseScale = 0.52;
      this.instanced.setColorAt(idx, this.colorTmp);
    }
    if (this.instanced.instanceColor) {
      this.instanced.instanceColor.needsUpdate = true;
    }
  }

  spawnShockwave(pos: THREE.Vector3, normal: THREE.Vector3, colorHex: number, maxScale: number): void {
    const mat = new THREE.MeshBasicMaterial({
      color: colorHex,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(this.ringGeo, mat);
    mesh.position.copy(pos);
    const target = pos.clone().add(normal.lengthSq() > 0.01 ? normal : new THREE.Vector3(0, 1, 0));
    mesh.lookAt(target);
    mesh.scale.setScalar(0.2);
    this.group.add(mesh);

    this.rings.push({
      mesh,
      age: 0,
      life: 0.42,
      maxScale,
    });
  }

  spawnTransientBeam(start: THREE.Vector3, end: THREE.Vector3, colorHex: number, life = 0.24): void {
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const line = new THREE.Line(geo, mat);
    this.group.add(line);
    this.transientBeams.push({ line, age: 0, life });
  }

  update(dt: number, collectorPos?: THREE.Vector3): void {
    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      anyActive = true;
      p.age += dt;
      if (p.age >= p.life) {
        p.active = false;
        this.dummy.scale.set(0, 0, 0);
        this.dummy.updateMatrix();
        this.instanced.setMatrixAt(i, this.dummy.matrix);
        continue;
      }

      if (p.magnetic && collectorPos) {
        // Curve magnetically into the Mothership's collector ring
        const toCollector = new THREE.Vector3().subVectors(collectorPos, p.pos);
        const dist = toCollector.length();
        if (dist < 0.9) {
          p.age = p.life;
          continue;
        }
        toCollector.normalize();
        const accel = (26 + p.age * 52) * dt;
        p.vel.addScaledVector(toCollector, accel);
        p.vel.multiplyScalar(Math.pow(0.18, dt));
        p.pos.addScaledVector(p.vel, dt);
      } else if (p.implode) {
        // Accelerating orbital swirl + inward gravitational pull toward (0,0,0)
        const dist = p.pos.length();
        if (dist > 0.15) {
          const pullSpeed = (10 + (p.age / p.life) * 38) * dt;
          const swirlAngle = (3.4 + (p.age / p.life) * 5.2) * dt;
          const cosS = Math.cos(swirlAngle);
          const sinS = Math.sin(swirlAngle);
          const nx = p.pos.x * cosS - p.pos.z * sinS;
          const nz = p.pos.x * sinS + p.pos.z * cosS;
          p.pos.x = nx;
          p.pos.z = nz;
          const shrink = Math.max(0, 1 - pullSpeed / dist);
          p.pos.multiplyScalar(shrink);
        } else {
          p.age = p.life;
        }
      } else {
        p.pos.addScaledVector(p.vel, dt);
        p.vel.multiplyScalar(Math.pow(0.22, dt));
      }
      p.rot.x += p.rotVel.x * dt;
      p.rot.y += p.rotVel.y * dt;
      p.rot.z += p.rotVel.z * dt;

      const t = 1 - p.age / p.life;
      const scale = p.baseScale * t;
      this.dummy.position.copy(p.pos);
      this.dummy.rotation.copy(p.rot);
      this.dummy.scale.setScalar(scale);
      this.dummy.updateMatrix();
      this.instanced.setMatrixAt(i, this.dummy.matrix);
    }
    if (anyActive) {
      this.instanced.instanceMatrix.needsUpdate = true;
    }

    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i];
      r.age += dt;
      if (r.age >= r.life) {
        this.group.remove(r.mesh);
        (r.mesh.material as THREE.Material).dispose();
        this.rings.splice(i, 1);
        continue;
      }
      const progress = r.age / r.life;
      const easeOut = 1 - Math.pow(1 - progress, 3);
      r.mesh.scale.setScalar(0.3 + easeOut * r.maxScale);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - progress) * 0.85;
    }

    for (let i = this.transientBeams.length - 1; i >= 0; i--) {
      const b = this.transientBeams[i];
      b.age += dt;
      if (b.age >= b.life) {
        this.group.remove(b.line);
        b.line.geometry.dispose();
        (b.line.material as THREE.Material).dispose();
        this.transientBeams.splice(i, 1);
        continue;
      }
      const alpha = 1 - b.age / b.life;
      (b.line.material as THREE.LineBasicMaterial).opacity = alpha;
    }
  }

  dispose(): void {
    this.instanced.geometry.dispose();
    (this.instanced.material as THREE.Material).dispose();
    this.ringGeo.dispose();
    for (const r of this.rings) {
      (r.mesh.material as THREE.Material).dispose();
    }
    for (const b of this.transientBeams) {
      b.line.geometry.dispose();
      (b.line.material as THREE.Material).dispose();
    }
  }
}
