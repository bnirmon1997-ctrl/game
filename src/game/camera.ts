import * as THREE from "three";

/** كاميرا ديناميكية بأسلوب Tekken: عمودية على محور المقاتلين، تتبع نقطة المنتصف وتتراجع/تقترب حسب المسافة. */
export class FightCamera {
  camera: THREE.PerspectiveCamera;
  private angle = 0; // اتجاه الكاميرا حول المحور Y (atan2(x, z))
  private mid = new THREE.Vector3(0, 1, 0);
  private dist = 7;
  private midY = 0;
  private shake = 0;
  private fovKick = 0;
  private tmp = new THREE.Vector3();
  introOffset = 0; // دوران إضافي أثناء المقدمة
  introDist = 0;
  focus: THREE.Vector3 | null = null;
  focusWeight = 0;
  private focusSmooth = 0;
  orbitSpeed = 0;
  private orbit = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(42, aspect, 0.1, 300);
  }

  setAspect(a: number) {
    this.camera.aspect = a;
    this.camera.updateProjectionMatrix();
  }
  addShake(v: number) {
    this.shake = Math.min(0.5, this.shake + v);
  }
  kickFov(v: number) {
    this.fovKick = Math.min(10, this.fovKick + v);
  }

  /** متجه اليمين للكاميرا على المستوى XZ (للتحكم النسبي للكاميرا) */
  getRight(out: THREE.Vector3): THREE.Vector3 {
    // الكاميرا تنظر نحو -dir ، واليمين = (dir.z, 0, -dir.x) ... نحسبه من اتجاه النظر
    const fx = -Math.sin(this.angle);
    const fz = -Math.cos(this.angle);
    // right = forward × up
    return out.set(-fz, 0, fx).normalize();
  }
  /** متجه الأمام للكاميرا على XZ (بعيداً عن الكاميرا) */
  getForward(out: THREE.Vector3): THREE.Vector3 {
    return out.set(-Math.sin(this.angle), 0, -Math.cos(this.angle));
  }

  snap(a: THREE.Vector3, b: THREE.Vector3) {
    this.angle = this.targetAngle(a, b, 0);
    this.mid.set((a.x + b.x) / 2, 1, (a.z + b.z) / 2);
    this.dist = this.targetDist(a, b);
    this.focusSmooth = 0;
  }

  private targetAngle(a: THREE.Vector3, b: THREE.Vector3, current: number) {
    const ax = b.x - a.x;
    const az = b.z - a.z;
    const len = Math.hypot(ax, az) || 1;
    let px = -az / len;
    let pz = ax / len;
    const cx = Math.sin(current);
    const cz = Math.cos(current);
    if (px * cx + pz * cz < 0) {
      px = -px;
      pz = -pz;
    }
    return Math.atan2(px, pz);
  }
  private targetDist(a: THREE.Vector3, b: THREE.Vector3) {
    const sep = Math.hypot(a.x - b.x, a.z - b.z);
    const halfTan = Math.tan((this.camera.fov * Math.PI) / 360);
    const effAspect = Math.min(1.75, Math.max(1, this.camera.aspect));
    const need = (sep + 3.4) / (2 * halfTan * effAspect);
    return Math.min(13.5, Math.max(5.4, need));
  }

  update(dt: number, a: THREE.Vector3, b: THREE.Vector3) {
    // الاتجاه
    let ta: number;
    if (this.orbitSpeed !== 0) {
      this.orbit += this.orbitSpeed * dt;
      ta = this.angle; // لا نغيّر الزاوية الأساسية أثناء المدار
    } else {
      this.orbit *= Math.max(0, 1 - dt * 3);
      ta = this.targetAngle(a, b, this.angle);
    }
    let d = ta - this.angle;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    this.angle += d * (1 - Math.exp(-3.2 * dt));

    const k = 1 - Math.exp(-6 * dt);
    this.tmp.set((a.x + b.x) / 2, 0, (a.z + b.z) / 2);
    this.focusSmooth += (this.focusWeight - this.focusSmooth) * (1 - Math.exp(-3 * dt));
    if (this.focus && this.focusSmooth > 0.001) this.tmp.lerp(this.focus, this.focusSmooth * 0.8);
    this.mid.x += (this.tmp.x - this.mid.x) * k;
    this.mid.z += (this.tmp.z - this.mid.z) * k;
    this.midY += (Math.max(0, (a.y + b.y) / 2) * 0.7 - this.midY) * (1 - Math.exp(-5 * dt));

    let td = this.targetDist(a, b);
    td = td * (1 - this.focusSmooth * 0.38) + this.introDist;
    this.dist += (td - this.dist) * (1 - Math.exp(-4 * dt));

    const ang = this.angle + this.introOffset + this.orbit;
    const lookY = 0.95 - this.focusSmooth * 0.25 + this.midY;
    const camY = 1.2 + this.dist * 0.1 + this.introDist * 0.15 + this.midY;
    this.camera.position.set(this.mid.x + Math.sin(ang) * this.dist, camY, this.mid.z + Math.cos(ang) * this.dist);
    if (this.shake > 0.001) {
      this.camera.position.x += (Math.random() - 0.5) * this.shake;
      this.camera.position.y += (Math.random() - 0.5) * this.shake;
      this.camera.position.z += (Math.random() - 0.5) * this.shake;
      this.shake *= Math.max(0, 1 - dt * 9);
    }
    this.camera.lookAt(this.mid.x, lookY, this.mid.z);
    this.fovKick *= Math.max(0, 1 - dt * 8);
    const fov = 42 - this.fovKick;
    if (Math.abs(this.camera.fov - fov) > 0.01) {
      this.camera.fov = fov;
      this.camera.updateProjectionMatrix();
    }
  }
}
