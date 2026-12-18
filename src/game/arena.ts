import * as THREE from "three";
import { ARENA_RADIUS } from "./config";

function textTexture(text: string, w: number, h: number, bg: string | null, fg: string, font: string, glow?: string): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  if (bg) {
    g.fillStyle = bg;
    g.fillRect(0, 0, w, h);
  }
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = font;
  if (glow) {
    g.shadowColor = glow;
    g.shadowBlur = 30;
  }
  g.fillStyle = fg;
  g.direction = "rtl";
  g.fillText(text, w / 2, h / 2);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export class Arena {
  group = new THREE.Group();
  private crowd!: THREE.InstancedMesh;
  private crowdHeads!: THREE.InstancedMesh;
  private crowdBase: { x: number; y: number; z: number; a: number; ph: number }[] = [];
  private lamps: THREE.PointLight[] = [];
  private neon: THREE.Mesh[] = [];
  private t = 0;
  private dummy = new THREE.Object3D();
  private disposables: { dispose(): void }[] = [];

  constructor(scene: THREE.Scene) {
    scene.background = new THREE.Color(0x0a0a1a);
    scene.fog = new THREE.FogExp2(0x120a24, 0.028);
    this.lights(scene);
    this.floor();
    this.pillars();
    this.backdrop();
    this.crowdBuild();
    this.sky();
    scene.add(this.group);
  }

  private track<T extends { dispose(): void }>(o: T): T {
    this.disposables.push(o);
    return o;
  }

  private lights(scene: THREE.Scene) {
    scene.add(new THREE.HemisphereLight(0x9fb0ff, 0x3a2040, 0.85));
    const key = new THREE.DirectionalLight(0xfff0dd, 2.4);
    key.position.set(4, 11, 7);
    key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048);
    key.shadow.camera.left = -9;
    key.shadow.camera.right = 9;
    key.shadow.camera.top = 9;
    key.shadow.camera.bottom = -9;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 30;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.03;
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x6a8cff, 1.1);
    rim.position.set(-6, 5, -8);
    scene.add(rim);
  }

  private floor() {
    const R = ARENA_RADIUS;
    // قاعدة حجرية
    const baseGeo = this.track(new THREE.CylinderGeometry(R + 1.2, R + 1.6, 0.6, 64));
    const base = new THREE.Mesh(baseGeo, new THREE.MeshStandardMaterial({ color: 0x2a2433, roughness: 0.8 }));
    base.position.y = -0.31;
    base.receiveShadow = true;
    this.group.add(base);

    // أرضية الحلبة بنقش
    const c = document.createElement("canvas");
    c.width = c.height = 1024;
    const g = c.getContext("2d")!;
    const grad = g.createRadialGradient(512, 512, 40, 512, 512, 512);
    grad.addColorStop(0, "#6d4a35");
    grad.addColorStop(1, "#3d2a22");
    g.fillStyle = grad;
    g.fillRect(0, 0, 1024, 1024);
    // ألواح خشبية
    for (let i = 0; i < 32; i++) {
      g.fillStyle = i % 2 ? "rgba(0,0,0,0.12)" : "rgba(255,200,150,0.05)";
      g.fillRect(i * 32, 0, 32, 1024);
      g.fillStyle = "rgba(0,0,0,0.35)";
      g.fillRect(i * 32, 0, 2, 1024);
    }
    g.lineWidth = 10;
    g.strokeStyle = "#ffcf5a";
    g.beginPath();
    g.arc(512, 512, 485, 0, Math.PI * 2);
    g.stroke();
    g.strokeStyle = "rgba(255,255,255,0.25)";
    g.lineWidth = 5;
    g.beginPath();
    g.arc(512, 512, 300, 0, Math.PI * 2);
    g.stroke();
    g.beginPath();
    g.moveTo(512 - 300, 512);
    g.lineTo(512 + 300, 512);
    g.stroke();
    g.fillStyle = "rgba(255,255,255,0.18)";
    g.font = "bold 90px Segoe UI, Tahoma, sans-serif";
    g.textAlign = "center";
    g.fillText("HABIBO", 512, 430);
    g.fillText("SANAD", 512, 640);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this.track(tex);
    const floorGeo = this.track(new THREE.CircleGeometry(R + 0.3, 72));
    const floor = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, metalness: 0.05 }));
    floor.rotation.x = -Math.PI / 2;
    floor.rotation.z = 0;
    floor.receiveShadow = true;
    this.group.add(floor);

    // حلقة نيون حول الحافة
    const ringGeo = this.track(new THREE.TorusGeometry(R + 0.35, 0.06, 10, 96));
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xff3d8b }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.06;
    this.group.add(ring);
    this.neon.push(ring);
    const ring2 = new THREE.Mesh(this.track(new THREE.TorusGeometry(R + 1.25, 0.05, 10, 96)), new THREE.MeshBasicMaterial({ color: 0x35e0ff }));
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.0;
    this.group.add(ring2);
    this.neon.push(ring2);
  }

  private pillars() {
    const R = ARENA_RADIUS + 0.9;
    const n = 12;
    const pillarGeo = this.track(new THREE.CylinderGeometry(0.22, 0.3, 3.2, 12));
    const capGeo = this.track(new THREE.SphereGeometry(0.3, 14, 10));
    const stone = new THREE.MeshStandardMaterial({ color: 0x3a3347, roughness: 0.7 });
    const colors = [0xff3d8b, 0x35e0ff, 0xffb02e];
    const ropeMat = new THREE.MeshStandardMaterial({ color: 0xe33, roughness: 0.5, emissive: 0x330000 });
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const p = new THREE.Mesh(pillarGeo, stone);
      p.position.set(Math.cos(a) * R, 1.5, Math.sin(a) * R);
      p.castShadow = true;
      this.group.add(p);
      const col = colors[i % 3];
      const cap = new THREE.Mesh(capGeo, new THREE.MeshBasicMaterial({ color: col }));
      cap.position.set(p.position.x, 3.25, p.position.z);
      this.group.add(cap);
      if (i % 2 === 0) {
        const l = new THREE.PointLight(col, 14, 11, 1.6);
        l.position.set(p.position.x * 0.85, 3.2, p.position.z * 0.85);
        this.group.add(l);
        this.lamps.push(l);
      }
      pts.push(new THREE.Vector3(p.position.x, 0, p.position.z));
    }
    // حبال خفيضة بين الأعمدة (زخرفية)
    for (const h of [0.55, 1.0]) {
      const curve = new THREE.CatmullRomCurve3(
        Array.from({ length: n }, (_, i) => new THREE.Vector3(pts[i].x, h, pts[i].z)),
        true,
      );
      const rope = new THREE.Mesh(this.track(new THREE.TubeGeometry(curve, 160, 0.035, 6, true)), ropeMat);
      this.group.add(rope);
    }
  }

  private backdrop() {
    // لافتات كبيرة حول الحلبة
    const mk = (text: string, w: number, h: number, angle: number, dist: number, y: number, fg: string, glow: string, font: string) => {
      const tex = this.track(textTexture(text, 1024, 256, "#0d0b18", fg, font, glow));
      const m = new THREE.Mesh(this.track(new THREE.PlaneGeometry(w, h)), new THREE.MeshBasicMaterial({ map: tex, fog: false }));
      m.position.set(Math.cos(angle) * dist, y, Math.sin(angle) * dist);
      m.lookAt(0, y, 0);
      this.group.add(m);
    };
    const F = "bold 120px 'Cairo','Segoe UI',Tahoma,sans-serif";
    mk("حبيبو حكيم ضد سند البقالي", 14, 3.5, Math.PI / 2 + 0.0, 17, 7.5, "#ffe066", "#ff3d8b", F);
    mk("بقالة سند", 9, 2.2, -Math.PI / 2, 17, 6.5, "#8dffb0", "#14b857", F);
    mk("نزال الأبطال", 9, 2.2, Math.PI, 17, 6.5, "#8fe8ff", "#2aa8ff", F);
    mk("نزال الأبطال", 9, 2.2, 0, 17, 6.5, "#ff9ad0", "#ff3d8b", F);

    // أسوار خلفية (مدرجات)
    const tierGeo = this.track(new THREE.CylinderGeometry(15.5, 15.5, 1.2, 64, 1, true));
    const tierMat = new THREE.MeshStandardMaterial({ color: 0x1c1830, roughness: 0.9, side: THREE.DoubleSide });
    const tier = new THREE.Mesh(tierGeo, tierMat);
    tier.position.y = 0.2;
    this.group.add(tier);
    const ground = new THREE.Mesh(this.track(new THREE.CircleGeometry(40, 48)), new THREE.MeshStandardMaterial({ color: 0x15111f, roughness: 1 }));
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = -0.62;
    this.group.add(ground);
  }

  private crowdBuild() {
    const N = 170;
    const bodyGeo = this.track(new THREE.CapsuleGeometry(0.28, 0.5, 4, 8));
    const headGeo = this.track(new THREE.SphereGeometry(0.2, 10, 8));
    const bm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 });
    const hm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8 });
    this.crowd = new THREE.InstancedMesh(bodyGeo, bm, N);
    this.crowdHeads = new THREE.InstancedMesh(headGeo, hm, N);
    const palette = [0xe63946, 0x457b9d, 0xf1c40f, 0x2ecc71, 0x9b59b6, 0xff8a1f, 0xecf0f1, 0x1abc9c];
    const skins = [0xf1b790, 0xc68a5c, 0x8d5a3b, 0xe0ac7e];
    const col = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const row = i % 3;
      const a = (i / N) * Math.PI * 2 + (Math.random() - 0.5) * 0.05;
      const r = 12 + row * 1.5;
      const y = 0.5 + row * 0.9;
      this.crowdBase.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, a, ph: Math.random() * 6 });
      this.crowd.setColorAt(i, col.setHex(palette[Math.floor(Math.random() * palette.length)]));
      this.crowdHeads.setColorAt(i, col.setHex(skins[Math.floor(Math.random() * skins.length)]));
    }
    this.crowd.castShadow = false;
    this.group.add(this.crowd, this.crowdHeads);
    this.updateCrowd(0, 0);
  }

  private updateCrowd(t: number, excite: number) {
    const d = this.dummy;
    for (let i = 0; i < this.crowdBase.length; i++) {
      const b = this.crowdBase[i];
      const jump = Math.max(0, Math.sin(t * (4 + excite * 4) + b.ph)) * (0.06 + excite * 0.22);
      d.position.set(b.x, b.y + jump, b.z);
      d.rotation.set(0, -b.a - Math.PI / 2, 0);
      d.updateMatrix();
      this.crowd.setMatrixAt(i, d.matrix);
      d.position.y += 0.62;
      d.updateMatrix();
      this.crowdHeads.setMatrixAt(i, d.matrix);
    }
    this.crowd.instanceMatrix.needsUpdate = true;
    this.crowdHeads.instanceMatrix.needsUpdate = true;
    if (this.crowd.instanceColor) this.crowd.instanceColor.needsUpdate = true;
    if (this.crowdHeads.instanceColor) this.crowdHeads.instanceColor.needsUpdate = true;
  }

  private sky() {
    const n = 500;
    const pos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const th = Math.random() * Math.PI * 2;
      const ph = Math.random() * 1.2 + 0.15;
      const r = 90;
      pos[i * 3] = Math.cos(th) * Math.sin(ph) * r;
      pos[i * 3 + 1] = Math.cos(ph) * r * 0.9 + 5;
      pos[i * 3 + 2] = Math.sin(th) * Math.sin(ph) * r;
    }
    const geo = this.track(new THREE.BufferGeometry());
    geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    this.group.add(new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.6, sizeAttenuation: true, fog: false })));
    const moon = new THREE.Mesh(this.track(new THREE.SphereGeometry(5, 24, 16)), new THREE.MeshBasicMaterial({ color: 0xfff3c4, fog: false }));
    moon.position.set(-40, 38, -55);
    this.group.add(moon);
  }

  private excite = 0;
  setExcite(v: number) {
    this.excite = v;
  }

  update(dt: number) {
    this.t += dt;
    this.updateCrowd(this.t, this.excite);
    this.lamps.forEach((l, i) => (l.intensity = 12 + Math.sin(this.t * 2 + i) * 3 + this.excite * 6));
    this.excite *= Math.max(0, 1 - dt * 0.6);
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
  }
}
