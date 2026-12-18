import * as THREE from "three";
import { CharId } from "./config";
import { FighterRig } from "./models/humanoid";
import { CharacterLoader } from "./models/loader";
import { BASE, POSES, Pose, lerpPose } from "./models/poses";

/** مشهد معاينة ثلاثي الأبعاد للقوائم: الشخصيتان واقفتان وتتحركان. */
export class Preview {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  private rigs: Partial<Record<CharId, { rig: FighterRig; cur: Pose; base: number; x: number }>> = {};
  private selected: CharId | null = null;
  private raf = 0;
  private t = 0;
  private last = performance.now();
  private disposed = false;
  private ro: ResizeObserver;
  private spot: THREE.SpotLight;
  private glow: THREE.Mesh;
  private hover = 0;

  constructor(private canvas: HTMLCanvasElement) {
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.setClearColor(0x000000, 0);
    this.scene.add(new THREE.HemisphereLight(0xaab8ff, 0x442244, 1.1));
    const key = new THREE.DirectionalLight(0xfff0dd, 2.6);
    key.position.set(2, 5, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -4;
    key.shadow.camera.right = 4;
    key.shadow.camera.top = 4;
    key.shadow.camera.bottom = -2;
    this.scene.add(key);
    const rim = new THREE.DirectionalLight(0xff4d9d, 1.6);
    rim.position.set(-4, 3, -4);
    this.scene.add(rim);
    const rim2 = new THREE.DirectionalLight(0x35e0ff, 1.4);
    rim2.position.set(4, 3, -4);
    this.scene.add(rim2);
    this.spot = new THREE.SpotLight(0xffffff, 40, 12, 0.35, 0.6, 1);
    this.spot.position.set(0, 6, 3);
    this.scene.add(this.spot, this.spot.target);

    const floor = new THREE.Mesh(new THREE.CircleGeometry(4.5, 48), new THREE.MeshStandardMaterial({ color: 0x1b1530, roughness: 0.5, metalness: 0.3 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.scene.add(floor);
    this.glow = new THREE.Mesh(new THREE.RingGeometry(0.75, 0.9, 48), new THREE.MeshBasicMaterial({ color: 0xffd34d, transparent: true, opacity: 0.9, side: THREE.DoubleSide }));
    this.glow.rotation.x = -Math.PI / 2;
    this.glow.position.y = 0.02;
    this.scene.add(this.glow);

    this.camera.position.set(0, 1.55, 7.4);
    this.camera.lookAt(0, 0.95, 0);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(canvas.parentElement || canvas);
    this.resize();
  }

  async init() {
    const ids: CharId[] = ["habibo", "sanad"];
    const rigs = await CharacterLoader.loadAll(ids);
    ids.forEach((id, i) => {
      const rig = rigs[i];
      const x = id === "habibo" ? -1.35 : 1.35;
      rig.root.position.set(x, 0, 0);
      rig.root.rotation.y = id === "habibo" ? 0.45 : -0.45;
      this.scene.add(rig.root);
      this.rigs[id] = { rig, cur: { ...BASE }, base: rig.root.rotation.y, x };
    });
    this.last = performance.now();
    this.raf = requestAnimationFrame(this.loop);
  }

  setSelected(id: CharId | null) {
    this.selected = id;
  }

  private resize() {
    const p = this.canvas.parentElement || this.canvas;
    const w = p.clientWidth || 800;
    const h = p.clientHeight || 500;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // مع الشاشات الضيقة ابتعد قليلاً
    this.camera.position.z = w / h < 1.3 ? 10 : 7.4;
    this.camera.updateProjectionMatrix();
  }

  private loop = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    this.t += dt;
    this.hover += ((this.selected ? 1 : 0) - this.hover) * Math.min(1, dt * 5);
    for (const id of ["habibo", "sanad"] as CharId[]) {
      const r = this.rigs[id];
      if (!r) continue;
      const sel = this.selected === id;
      const tgt: Pose = { ...(sel ? POSES.flex : BASE) };
      const br = Math.sin(this.t * 3 + (id === "sanad" ? 1 : 0));
      tgt.sx += br * 0.02;
      tgt.hipY += br * 0.006;
      if (sel) {
        tgt.lsz += Math.sin(this.t * 5) * 0.12;
        tgt.rsz += Math.sin(this.t * 5) * 0.12;
        tgt.hipY += Math.abs(Math.sin(this.t * 3)) * 0.03;
      }
      lerpPose(r.cur, tgt, 1 - Math.exp(-8 * dt));
      r.rig.applyPose(r.cur, true);
      r.rig.setExpression(0, 0, sel ? 1 : 0.1);
      const targetRot = sel ? r.base * 0.2 + Math.sin(this.t * 1.2) * 0.35 : r.base;
      r.rig.root.rotation.y += (targetRot - r.rig.root.rotation.y) * Math.min(1, dt * 5);
    }
    if (this.selected && this.rigs[this.selected]) {
      const x = this.rigs[this.selected]!.x;
      this.spot.target.position.set(x, 1, 0);
      this.spot.position.set(x, 6, 3);
      this.spot.intensity = 60 * this.hover;
      this.glow.position.x += (x - this.glow.position.x) * Math.min(1, dt * 8);
      this.glow.visible = true;
      this.glow.scale.setScalar(1 + Math.sin(this.t * 4) * 0.05);
    } else {
      this.glow.visible = false;
      this.spot.intensity = 0;
    }
    this.renderer.render(this.scene, this.camera);
  };

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    Object.values(this.rigs).forEach((r) => r?.rig.dispose());
    this.renderer.dispose();
  }
}
