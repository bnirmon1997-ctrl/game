import * as THREE from "three";
import { Pose, POSE_KEYS } from "./poses";

/** واجهة موحدة لأي نموذج مقاتل (إجرائي أو GLB مستقبلاً). */
export interface FighterRig {
  root: THREE.Group;
  height: number;
  applyPose(p: Pose, grounded: boolean): void;
  setExpression(mouth: number, squint: number, smile: number): void;
  setFlash(v: number): void;
  dispose(): void;
}

export interface HumanoidSpec {
  style: "habibo" | "sanad";
  legUpper: number; legLower: number; footH: number; footL: number; footW: number;
  torso: number; neck: number; headR: number;
  shoulderW: number; hipW: number;
  armUpper: number; armLower: number;
  thighR: number; shinR: number; upperArmR: number; foreArmR: number; handR: number;
  waistR: number; chestW: number; chestH: number; chestD: number;
  skin: number; shirt: number; pants: number; shoes: number; hair: number; glove: number; accent: number;
}

interface Marker { obj: THREE.Object3D; r: number }

export class HumanoidRig implements FighterRig {
  root = new THREE.Group();
  height: number;
  private hipH: number;
  private pelvis = new THREE.Group();
  private spine = new THREE.Group();
  private head = new THREE.Group();
  private lSh = new THREE.Group(); private rSh = new THREE.Group();
  private lEl = new THREE.Group(); private rEl = new THREE.Group();
  private lHip = new THREE.Group(); private rHip = new THREE.Group();
  private lKn = new THREE.Group(); private rKn = new THREE.Group();
  private markers: Marker[] = [];
  private mouth!: THREE.Mesh;
  private eyes: THREE.Mesh[] = [];
  private mouthBase = new THREE.Vector3();
  private mats: THREE.MeshStandardMaterial[] = [];
  private geos: THREE.BufferGeometry[] = [];

  constructor(private s: HumanoidSpec) {
    this.hipH = s.legUpper + s.legLower + s.footH;
    this.height = this.hipH + s.torso + s.neck + s.headR * 2;
    this.build();
  }

  // ---------- أدوات ----------
  private mat(color: number, rough = 0.65, metal = 0): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    this.mats.push(m);
    return m;
  }
  private add<T extends THREE.BufferGeometry>(parent: THREE.Object3D, geo: T, mat: THREE.Material, pos: [number, number, number] = [0, 0, 0], scale: [number, number, number] = [1, 1, 1]): THREE.Mesh {
    this.geos.push(geo);
    const m = new THREE.Mesh(geo, mat);
    m.position.set(...pos);
    m.scale.set(...scale);
    m.castShadow = true;
    m.receiveShadow = false;
    parent.add(m);
    return m;
  }
  private sphere(parent: THREE.Object3D, r: number, mat: THREE.Material, pos: [number, number, number], scale: [number, number, number] = [1, 1, 1]) {
    return this.add(parent, new THREE.SphereGeometry(r, 20, 14), mat, pos, scale);
  }
  private limb(parent: THREE.Object3D, len: number, r: number, mat: THREE.Material, rEnd = r) {
    // كبسولة تمتد من المفصل نحو الأسفل بطول len
    const geo = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 14);
    const m = this.add(parent, geo, mat, [0, -len / 2, 0]);
    m.scale.set(1, 1, rEnd / r);
    return m;
  }
  private marker(obj: THREE.Object3D, r: number) {
    this.markers.push({ obj, r });
  }

  // ---------- البناء ----------
  private build() {
    const s = this.s;
    const skin = this.mat(s.skin, 0.6);
    const shirt = this.mat(s.shirt, 0.8);
    const pants = this.mat(s.pants, 0.85);
    const shoes = this.mat(s.shoes, 0.5);
    const hair = this.mat(s.hair, 0.9);
    const glove = this.mat(s.glove, 0.45);
    const accent = this.mat(s.accent, 0.6);
    const dark = this.mat(0x15110f, 0.8);
    const white = this.mat(0xffffff, 0.35);
    const habibo = s.style === "habibo";

    this.root.add(this.pelvis);
    this.pelvis.rotation.order = "YXZ";
    this.pelvis.position.y = this.hipH;
    this.pelvis.add(this.spine);
    this.spine.rotation.order = "YXZ";

    // الحوض
    this.sphere(this.pelvis, 1, pants, [0, 0.0, 0], [s.hipW * 1.25, s.torso * 0.17, s.chestD * 0.95]);
    this.marker(this.pelvis, s.torso * 0.16);
    if (habibo) {
      this.add(this.pelvis, new THREE.BoxGeometry(0.1, 0.07, 0.03), this.mat(0xd4a017, 0.3, 0.8), [0, 0.03, s.chestD * 0.9]);
      this.add(this.pelvis, new THREE.CylinderGeometry(s.waistR * 1.02, s.waistR * 1.02, 0.07, 18), this.mat(0x222222, 0.6), [0, 0.04, 0], [1, 1, 0.82]);
    }

    // الجذع
    this.add(this.spine, new THREE.CapsuleGeometry(s.waistR, Math.max(0.01, s.torso * 0.5 - 2 * s.waistR), 6, 16), shirt, [0, s.torso * 0.32, 0], [1, 1, 0.82]);
    const chest = this.sphere(this.spine, 1, shirt, [0, s.torso * 0.7, 0], [s.chestW, s.chestH, s.chestD]);
    this.marker(chest, s.chestD * 0.9);
    if (habibo) {
      // صدر عضلي
      for (const sx of [-1, 1]) this.sphere(this.spine, s.chestW * 0.42, shirt, [sx * s.chestW * 0.42, s.torso * 0.74, s.chestD * 0.5], [1, 0.75, 0.6]);
      // حواف قميص (فتحة الرقبة)
      this.sphere(this.spine, s.neck * 0.9, skin, [0, s.torso * 0.93, s.chestD * 0.45], [1.6, 0.9, 0.7]);
    } else {
      // مريول البقالة الأخضر
      this.add(this.spine, new THREE.BoxGeometry(s.waistR * 1.55, s.torso * 0.62, 0.025), this.mat(0x2e9e55, 0.8), [0, s.torso * 0.4, s.waistR * 0.82]);
      this.add(this.spine, new THREE.BoxGeometry(s.waistR * 0.9, s.torso * 0.16, 0.03), white, [0, s.torso * 0.3, s.waistR * 0.84]);
    }
    // رقبة
    this.add(this.spine, new THREE.CylinderGeometry(s.neck * 0.85 + s.headR * 0.22, s.neck * 0.85 + s.headR * 0.28, s.neck + 0.05, 14), skin, [0, s.torso + s.neck * 0.4, 0]);

    // الرأس
    this.spine.add(this.head);
    this.head.position.y = s.torso + s.neck + s.headR * 0.95;
    this.buildHead(skin, hair, accent, dark, white);
    this.marker(this.head, s.headR);

    // الأذرع
    for (const side of [1, -1]) {
      const sh = side === 1 ? this.lSh : this.rSh;
      const el = side === 1 ? this.lEl : this.rEl;
      this.spine.add(sh);
      sh.position.set(side * s.shoulderW, s.torso - s.torso * 0.09, 0);
      const sleeve = habibo ? skin : shirt;
      this.sphere(sh, s.upperArmR * 1.28, habibo ? skin : shirt, [0, 0, 0]);
      this.limb(sh, s.armUpper, s.upperArmR, habibo ? skin : sleeve);
      if (habibo) {
        // عضلة ذراع بارزة
        this.sphere(sh, s.upperArmR * 1.05, skin, [0, -s.armUpper * 0.4, s.upperArmR * 0.3], [1.05, 1.3, 1.0]);
      }
      sh.add(el);
      el.position.y = -s.armUpper;
      this.sphere(el, s.foreArmR * 1.05, skin, [0, 0, 0]);
      this.limb(el, s.armLower - s.handR * 0.4, s.foreArmR, skin, s.foreArmR * 0.95);
      if (habibo) {
        // لفافة معصم بيضاء
        this.add(el, new THREE.CylinderGeometry(s.foreArmR * 1.12, s.foreArmR * 1.1, s.armLower * 0.24, 14), white, [0, -s.armLower * 0.74, 0]);
      }
      const hand = new THREE.Group();
      el.add(hand);
      hand.position.y = -s.armLower;
      this.sphere(hand, s.handR, glove, [0, -s.handR * 0.2, 0], [1.05, 1.0, 1.1]);
      this.sphere(hand, s.handR * 0.45, glove, [0, 0, s.handR * 0.75], [1, 0.9, 0.9]); // إبهام
      this.marker(hand, s.handR);
    }

    // الأرجل
    for (const side of [1, -1]) {
      const hp = side === 1 ? this.lHip : this.rHip;
      const kn = side === 1 ? this.lKn : this.rKn;
      this.pelvis.add(hp);
      hp.position.set(side * s.hipW, -s.torso * 0.04, 0);
      const shortsKid = !habibo;
      this.sphere(hp, s.thighR * 1.12, pants, [0, 0, 0]);
      this.limb(hp, s.legUpper, s.thighR, pants, s.thighR * 1.05);
      hp.add(kn);
      kn.position.y = -s.legUpper;
      this.sphere(kn, s.shinR * 1.1, shortsKid ? skin : pants, [0, 0, 0]);
      this.limb(kn, s.legLower, s.shinR, shortsKid ? skin : pants, s.shinR * 0.9);
      if (shortsKid) {
        this.add(kn, new THREE.CylinderGeometry(s.shinR * 1.08, s.shinR * 1.05, s.legLower * 0.3, 14), white, [0, -s.legLower * 0.8, 0]); // جورب
      }
      const foot = new THREE.Group();
      kn.add(foot);
      foot.position.y = -s.legLower;
      this.sphere(foot, 1, shoes, [0, -s.footH * 0.5, s.footL * 0.22], [s.footW, s.footH * 0.62, s.footL * 0.62]);
      if (!habibo) this.sphere(foot, 1, white, [0, -s.footH * 0.8, s.footL * 0.3], [s.footW * 0.9, s.footH * 0.18, s.footL * 0.6]);
      const sole = new THREE.Object3D();
      foot.add(sole);
      sole.position.set(0, -s.footH * 1.02, s.footL * 0.2);
      this.marker(sole, 0);
    }

    this.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).castShadow = true;
    });
  }

  private buildHead(skin: THREE.Material, hair: THREE.Material, accent: THREE.Material, dark: THREE.Material, white: THREE.Material) {
    const s = this.s;
    const hr = s.headR;
    const h = this.head;
    const habibo = s.style === "habibo";
    this.sphere(h, hr, skin, [0, 0, 0], [habibo ? 0.92 : 1.0, habibo ? 1.1 : 1.0, 1.0]);
    // أذنان
    for (const sx of [-1, 1]) this.sphere(h, hr * 0.2, skin, [sx * hr * 0.95, 0, -hr * 0.05], [0.5, 1, 0.8]);
    // عينان
    const eyeR = hr * (habibo ? 0.15 : 0.24);
    const eyeX = hr * (habibo ? 0.34 : 0.38);
    for (const sx of [-1, 1]) {
      const eye = this.sphere(h, eyeR, white, [sx * eyeX, hr * 0.1, hr * (habibo ? 0.84 : 0.86)], [1, 1.1, 0.6]);
      this.eyes.push(eye);
      this.sphere(eye, eyeR * 0.58, this.mat(habibo ? 0x2a1a10 : 0x3b2412, 0.3), [0, 0, eyeR * 0.75], [1, 1, 0.6]);
      this.sphere(eye, eyeR * 0.2, white, [eyeR * 0.15, eyeR * 0.2, eyeR * 1.1]);
      // حاجب
      const brow = this.add(h, new THREE.BoxGeometry(hr * 0.42, hr * 0.09, hr * 0.1), habibo ? hair : this.mat(0x2a1a10, 0.9), [sx * eyeX, hr * (habibo ? 0.34 : 0.44), hr * 0.86]);
      brow.rotation.z = habibo ? sx * 0.35 : sx * (sx > 0 ? -0.15 : 0.35);
    }
    // أنف
    this.sphere(h, hr * 0.14, skin, [0, -hr * 0.1, hr * 0.98], [1, 1, 1.1]);
    // فم
    this.mouth = this.sphere(h, hr * 0.2, this.mat(0x5a1010, 0.5), [0, -hr * 0.42, hr * 0.86], [habibo ? 1.1 : 1.3, 0.35, 0.4]);
    this.mouthBase.copy(this.mouth.scale);

    if (habibo) {
      // شعر قصير أسود
      const cap = this.add(h, new THREE.SphereGeometry(hr * 1.05, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.48), hair, [0, hr * 0.08, -hr * 0.05], [0.95, 1.1, 1.02]);
      cap.rotation.x = -0.2;
      // لحية
      this.add(h, new THREE.SphereGeometry(hr * 1.04, 24, 12, 0, Math.PI, Math.PI * 0.55, Math.PI * 0.35), hair, [0, 0, 0.0], [0.93, 1.1, 1.02]);
      // شارب
      this.sphere(h, hr * 0.2, hair, [0, -hr * 0.27, hr * 0.9], [2.0, 0.35, 0.5]);
      // عصابة رأس حمراء
      const band = this.add(h, new THREE.TorusGeometry(hr * 0.98, hr * 0.07, 8, 28), accent, [0, hr * 0.5, 0], [0.93, 0.93, 1.05]);
      band.rotation.x = Math.PI / 2 - 0.1;
      for (const k of [-1, 1]) {
        const tail = this.add(h, new THREE.BoxGeometry(hr * 0.12, hr * 0.7, hr * 0.04), accent, [k * hr * 0.12, hr * 0.28, -hr * 1.1]);
        tail.rotation.z = k * 0.3;
      }
      // ندبة
      const scar = this.add(h, new THREE.BoxGeometry(hr * 0.04, hr * 0.32, hr * 0.03), this.mat(0x8a4a3a, 0.7), [hr * 0.36, hr * 0.28, hr * 0.9]);
      scar.rotation.z = 0.5;
    } else {
      // كاب برتقالي مقلوب للخلف
      const cap = this.add(h, new THREE.SphereGeometry(hr * 1.08, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.52), accent, [0, hr * 0.06, -hr * 0.04], [1, 1, 1.02]);
      cap.rotation.x = -0.12;
      this.sphere(h, hr * 0.1, accent, [0, hr * 1.1, -hr * 0.04]);
      const brim = this.add(h, new THREE.CylinderGeometry(hr * 0.62, hr * 0.62, 0.025, 20, 1, false, 0, Math.PI), accent, [0, hr * 0.42, -hr * 1.0], [1, 1, 1.0]);
      brim.rotation.set(-1.45, Math.PI, 0);
      brim.scale.set(1, 1, 1.0);
      // خصلات شعر أمام الكاب
      for (const k of [-1, 0, 1]) this.sphere(h, hr * 0.14, hair, [k * hr * 0.35, hr * 0.62, hr * 0.8], [1, 1.2, 0.7]);
      // نمش
      for (const sx of [-1, 1]) for (const dz of [0, 1]) this.sphere(h, hr * 0.03, this.mat(0xb06a45, 0.8), [sx * (hr * 0.5 + dz * hr * 0.08), -hr * 0.15 - dz * hr * 0.05, hr * 0.84], [1, 1, 0.4]);
      // خدود
      for (const sx of [-1, 1]) this.sphere(h, hr * 0.14, this.mat(0xf29a8a, 0.7), [sx * hr * 0.56, -hr * 0.28, hr * 0.75], [1, 0.7, 0.4]);
    }
    void dark;
  }

  // ---------- التحريك ----------
  applyPose(p: Pose, grounded: boolean) {
    this.pelvis.rotation.set(p.hrx, p.hry, p.hrz);
    this.spine.rotation.set(p.sx, p.sy, p.sz);
    this.head.rotation.set(p.hx, p.hy, 0);
    this.lSh.rotation.set(p.lsx, p.lsy, p.lsz);
    this.rSh.rotation.set(p.rsx, -p.rsy, -p.rsz);
    this.lEl.rotation.set(p.lex, 0, 0);
    this.rEl.rotation.set(p.rex, 0, 0);
    this.lHip.rotation.set(p.llx, 0, p.llz);
    this.rHip.rotation.set(p.rlx, 0, -p.rlz);
    this.lKn.rotation.set(p.lkx, 0, 0);
    this.rKn.rotation.set(p.rkx, 0, 0);

    this.pelvis.position.y = this.hipH + p.hipY;
    this.root.updateMatrixWorld(true);
    if (grounded) {
      // اجعل أخفض نقطة في الجسم ملامسة للأرض (يعمل للوقوف والسقوط على الأرض)
      const baseY = this.root.matrixWorld.elements[13];
      let lowest = Infinity;
      for (const m of this.markers) {
        const y = m.obj.matrixWorld.elements[13] - m.r;
        if (y < lowest) lowest = y;
      }
      this.pelvis.position.y -= lowest - baseY;
    }
  }

  setExpression(mouth: number, squint: number, smile: number) {
    this.mouth.scale.set(this.mouthBase.x * (1 + smile * 0.7), this.mouthBase.y * (1 + mouth * 5 + smile * 1.5), this.mouthBase.z);
    for (const e of this.eyes) e.scale.y = 1.1 * (1 - squint * 0.75);
  }

  setFlash(v: number) {
    for (const m of this.mats) {
      m.emissive.setRGB(v, v * 0.85, v * 0.7);
      m.emissiveIntensity = 1;
    }
  }

  dispose() {
    this.geos.forEach((g) => g.dispose());
    this.mats.forEach((m) => m.dispose());
  }
}

export { POSE_KEYS };
