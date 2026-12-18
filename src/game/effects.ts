import * as THREE from "three";

interface Particle {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  life: number;
  max: number;
  grav: number;
  scale: number;
}
interface Flash {
  mesh: THREE.Mesh;
  life: number;
  max: number;
  size: number;
}

/** مؤثرات الإصابة: شرر، وميض، غبار، موجة صدمة. */
export class Effects {
  private group = new THREE.Group();
  private parts: Particle[] = [];
  private flashes: Flash[] = [];
  private geo = new THREE.IcosahedronGeometry(1, 0);
  private ringGeo = new THREE.RingGeometry(0.6, 1, 32);
  private sphGeo = new THREE.SphereGeometry(1, 14, 10);

  constructor(private scene: THREE.Scene) {
    scene.add(this.group);
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(this.geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true }));
      m.visible = false;
      this.group.add(m);
      this.parts.push({ mesh: m, vel: new THREE.Vector3(), life: 0, max: 1, grav: 0, scale: 0.05 });
    }
    for (let i = 0; i < 10; i++) {
      const isRing = i >= 6;
      const m = new THREE.Mesh(isRing ? this.ringGeo : this.sphGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
      m.visible = false;
      this.group.add(m);
      this.flashes.push({ mesh: m, life: 0, max: 1, size: 1 });
    }
  }

  private spawn(pos: THREE.Vector3, vel: THREE.Vector3, color: number, life: number, scale: number, grav: number) {
    const p = this.parts.find((q) => q.life <= 0);
    if (!p) return;
    p.life = p.max = life;
    p.scale = scale;
    p.grav = grav;
    p.vel.copy(vel);
    p.mesh.position.copy(pos);
    (p.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
    p.mesh.visible = true;
  }

  private flash(pos: THREE.Vector3, color: number, size: number, life: number, ring: boolean, flat = false) {
    const from = ring ? 6 : 0;
    const to = ring ? 10 : 6;
    for (let i = from; i < to; i++) {
      const f = this.flashes[i];
      if (f.life > 0) continue;
      f.life = f.max = life;
      f.size = size;
      f.mesh.position.copy(pos);
      (f.mesh.material as THREE.MeshBasicMaterial).color.setHex(color);
      f.mesh.visible = true;
      if (ring) {
        f.mesh.rotation.set(flat ? -Math.PI / 2 : 0, 0, 0);
        f.mesh.userData.flat = flat;
      }
      return;
    }
  }

  hit(pos: THREE.Vector3, color: number, power: number, camPos: THREE.Vector3) {
    const n = Math.round(8 + power * 10);
    const v = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      v.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).normalize().multiplyScalar(2 + Math.random() * 5 * power);
      this.spawn(pos, v, i % 3 === 0 ? 0xffffff : color, 0.25 + Math.random() * 0.25, 0.03 + Math.random() * 0.04, 9);
    }
    this.flash(pos, 0xffffff, 0.1 + power * 0.1, 0.12, false);
    const ringPos = pos.clone();
    this.flash(ringPos, color, 0.22 + power * 0.22, 0.22, true, false);
    // اجعل الحلقة تواجه الكاميرا
    const f = this.flashes.slice(6).find((q) => q.life === q.max);
    if (f) f.mesh.lookAt(camPos);
  }

  dust(pos: THREE.Vector3, amount = 8) {
    const v = new THREE.Vector3();
    for (let i = 0; i < amount; i++) {
      const a = Math.random() * Math.PI * 2;
      v.set(Math.cos(a) * 1.6, 0.6 + Math.random(), Math.sin(a) * 1.6);
      this.spawn(pos, v, 0xbfae9a, 0.5, 0.06 + Math.random() * 0.05, -0.5);
    }
    this.flash(new THREE.Vector3(pos.x, 0.03, pos.z), 0xffe9c0, 0.9, 0.4, true, true);
  }

  update(dt: number) {
    for (const p of this.parts) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.mesh.visible = false;
        continue;
      }
      p.vel.y -= p.grav * dt;
      p.mesh.position.addScaledVector(p.vel, dt);
      const k = p.life / p.max;
      p.mesh.scale.setScalar(p.scale * (0.4 + k));
      (p.mesh.material as THREE.MeshBasicMaterial).opacity = Math.min(1, k * 2);
    }
    for (const f of this.flashes) {
      if (f.life <= 0) continue;
      f.life -= dt;
      if (f.life <= 0) {
        f.mesh.visible = false;
        continue;
      }
      const k = 1 - f.life / f.max;
      f.mesh.scale.setScalar(f.size * (0.4 + k * 1.4));
      (f.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - k) * (f.mesh.geometry === this.sphGeo ? 0.7 : 0.9);
    }
  }

  dispose() {
    this.scene.remove(this.group);
    this.geo.dispose();
    this.ringGeo.dispose();
    this.sphGeo.dispose();
    for (const p of this.parts) (p.mesh.material as THREE.Material).dispose();
    for (const f of this.flashes) (f.mesh.material as THREE.Material).dispose();
  }
}
