import * as THREE from "three";
import { AIR_ATTACK, ATTACKS, AttackDef, Button, CharStats, FRESH_ATTACK } from "./config";
import { FighterRig } from "./models/humanoid";
import { BASE, POSES, Pose, blendPose, lerpPose } from "./models/poses";
import { FighterBody, PhysicsWorld } from "./physics";

export type FState = "idle" | "block" | "attack" | "dodge" | "hit" | "down" | "getup" | "taunt" | "win" | "dead" | "intro";

export interface FighterInput {
  mx: number; // اتجاه الحركة في عالم اللعبة (x)
  mz: number; // اتجاه الحركة في عالم اللعبة (z)
  block: boolean;
  P: boolean; K: boolean; H: boolean; // ضغطات هذا الإطار
  jump: boolean; dodge: boolean; taunt: boolean;
}

export const emptyInput = (): FighterInput => ({ mx: 0, mz: 0, block: false, P: false, K: false, H: false, jump: false, dodge: false, taunt: false });

export type FighterEvent =
  | { type: "attackStart"; fighter: Fighter; def: AttackDef }
  | { type: "hit"; attacker: Fighter; victim: Fighter; def: AttackDef; pos: THREE.Vector3; damage: number; combo: number; knockdown: boolean }
  | { type: "block"; attacker: Fighter; victim: Fighter; def: AttackDef; pos: THREE.Vector3; damage: number }
  | { type: "dodged"; attacker: Fighter; victim: Fighter }
  | { type: "jump" | "land" | "dodge" | "taunt" | "ko"; fighter: Fighter };

interface AttackState {
  def: AttackDef;
  t: number;
  hit: boolean;
  queued: Button | null;
  queuedT: number;
}

const tmpV = new THREE.Vector3();

export class Fighter {
  state: FState = "intro";
  stateT = 0;
  hp: number;
  facing = 0;
  pos = new THREE.Vector3();
  vel = new THREE.Vector3();
  grounded = true;
  wasGrounded = true;
  opponent!: Fighter;
  attack: AttackState | null = null;
  comboTaken = 0; // عدد الضربات التي تلقاها في الكومبو الحالي
  comboTimer = 0;
  comboDealt = 0; // آخر كومبو نفّذه هذا المقاتل
  comboDealtTimer = 0;
  roundWins = 0;
  onEvent?: (e: FighterEvent) => void;

  private fb: FighterBody;
  private kb = new THREE.Vector3();
  private hitstun = 0;
  private hitVariant = 0;
  private dodgeT = 0;
  private dodgeCD = 0;
  private dodgeDir = new THREE.Vector3();
  private walkPhase = 0;
  private flash = 0;
  private koFlag = false;
  private cur: Pose = { ...BASE };
  private tgt: Pose = { ...BASE };
  private animT = Math.random() * 10;
  private mouth = 0;
  private smile = 0;
  private squint = 0;
  lastInput: FighterInput = emptyInput();

  constructor(
    public index: number,
    public stats: CharStats,
    public rig: FighterRig,
    private phys: PhysicsWorld,
    public isPlayer: boolean,
  ) {
    this.hp = stats.maxHealth;
    this.fb = phys.createFighter(0, 0, stats.height, stats.radius, stats.density);
  }

  get colliderHandle() {
    return this.fb.collider.handle;
  }
  get fwd() {
    return tmpV.set(Math.sin(this.facing), 0, Math.cos(this.facing));
  }
  get invulnerable() {
    return this.state === "getup" || this.state === "down" || this.state === "dead" || (this.state === "dodge" && this.dodgeT < 0.27);
  }
  get busy() {
    return this.state !== "idle" && this.state !== "block";
  }
  get isAttackingActive() {
    return this.state === "attack" && !!this.attack && this.attack.t < this.attack.def.startup + this.attack.def.active;
  }
  get ko() {
    return this.hp <= 0;
  }

  reset(x: number, z: number, facing: number) {
    this.hp = this.stats.maxHealth;
    this.facing = facing;
    this.fb.body.setTranslation({ x, y: this.stats.height / 2 + 0.02, z }, true);
    this.fb.body.setLinvel({ x: 0, y: 0, z: 0 }, true);
    this.pos.set(x, 0, z);
    this.attack = null;
    this.kb.set(0, 0, 0);
    this.comboTaken = this.comboDealt = 0;
    this.comboTimer = this.comboDealtTimer = 0;
    this.koFlag = false;
    this.dodgeCD = 0;
    this.flash = 0;
    this.setState("intro");
    this.sync();
  }

  setState(s: FState) {
    this.state = s;
    this.stateT = 0;
  }
  enterFight() {
    if (this.state === "intro") this.setState("idle");
  }
  celebrate() {
    this.attack = null;
    this.setState("win");
  }

  /** قراءة الحالة من الفيزياء بعد الخطوة */
  sync() {
    const t = this.fb.body.translation();
    const v = this.fb.body.linvel();
    this.pos.set(t.x, t.y - this.fb.halfHeight, t.z);
    this.vel.set(v.x, v.y, v.z);
    this.wasGrounded = this.grounded;
    this.grounded = this.pos.y < 0.06 && v.y < 0.6;
  }

  private emit(e: FighterEvent) {
    this.onEvent?.(e);
  }

  private setVel(hx: number, hy: number | null, hz: number) {
    const v = this.fb.body.linvel();
    this.fb.body.setLinvel({ x: hx, y: hy === null ? v.y : hy, z: hz }, true);
  }

  // ====================== التحديث ======================
  update(dt: number, input: FighterInput) {
    this.lastInput = input;
    this.stateT += dt;
    this.animT += dt;
    this.dodgeCD -= dt;
    this.flash = Math.max(0, this.flash - dt * 5);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.comboTaken = 0;
    }
    if (this.comboDealtTimer > 0) this.comboDealtTimer -= dt;
    this.kb.multiplyScalar(Math.exp(-7 * dt));

    // هبوط
    if (this.grounded && !this.wasGrounded && this.vel.y < -3) this.emit({ type: "land", fighter: this });

    const opp = this.opponent;
    // الاتجاه نحو الخصم
    const canTurn = this.state === "idle" || this.state === "block" || this.state === "taunt" || (this.state === "attack" && this.attack !== null && this.attack.t < this.attack.def.startup) || this.state === "win" || this.state === "intro";
    if (canTurn && opp) {
      const target = Math.atan2(opp.pos.x - this.pos.x, opp.pos.z - this.pos.z);
      let d = target - this.facing;
      d = Math.atan2(Math.sin(d), Math.cos(d));
      const maxStep = 14 * dt;
      this.facing += Math.abs(d) < maxStep ? d : Math.sign(d) * maxStep;
    }

    switch (this.state) {
      case "idle":
      case "block":
        this.freeState(dt, input);
        break;
      case "attack":
        this.attackState(dt, input);
        break;
      case "dodge":
        this.dodgeState(dt);
        break;
      case "hit":
        this.hitState(dt);
        break;
      case "down":
        this.downState();
        break;
      case "getup":
        this.setVelGrounded(0, 0);
        if (this.stateT >= 0.5) this.setState("idle");
        break;
      case "taunt":
        this.setVelGrounded(0, 0);
        if (this.stateT >= 1.3 || input.P || input.K || input.H || input.jump || input.dodge) this.setState("idle");
        break;
      case "dead":
      case "win":
      case "intro":
        this.setVelGrounded(0, 0);
        break;
    }

    // لا تقف فوق رأس الخصم
    if (!this.grounded && opp) {
      const dx = this.pos.x - opp.pos.x;
      const dz = this.pos.z - opp.pos.z;
      const dd = Math.hypot(dx, dz);
      if (dd < (this.stats.radius + opp.stats.radius) * 0.95 && this.pos.y > opp.stats.height * 0.45) {
        const v = this.fb.body.linvel();
        const nx = dd > 0.01 ? dx / dd : 1;
        const nz = dd > 0.01 ? dz / dd : 0;
        this.setVel(v.x + nx * 40 * dt, null, v.z + nz * 40 * dt);
      }
    }

    this.updateVisual(dt);
  }

  private setVelGrounded(hx: number, hz: number) {
    if (this.grounded) this.setVel(hx + this.kb.x, null, hz + this.kb.z);
  }

  private freeState(dt: number, input: FighterInput) {
    const wantBlock = input.block && this.grounded;
    if (wantBlock && this.state !== "block") this.setState("block");
    else if (!wantBlock && this.state === "block") this.setState("idle");

    // مراوغة
    if (input.dodge && this.grounded && this.dodgeCD <= 0) {
      const m = tmpV.set(input.mx, 0, input.mz);
      if (m.lengthSq() < 0.04) {
        m.set(-Math.sin(this.facing), 0, -Math.cos(this.facing)); // خطوة للخلف
      } else m.normalize();
      this.dodgeDir.copy(m);
      this.dodgeT = 0;
      this.dodgeCD = 0.75;
      this.attack = null;
      this.setState("dodge");
      this.emit({ type: "dodge", fighter: this });
      return;
    }
    // قفز
    if (input.jump && this.grounded) {
      this.setVel(this.kb.x + input.mx * this.stats.walkSpeed * 0.8, this.stats.jumpSpeed, this.kb.z + input.mz * this.stats.walkSpeed * 0.8);
      this.emit({ type: "jump", fighter: this });
      return;
    }
    // هجوم
    const btn: Button | null = input.H ? "H" : input.K ? "K" : input.P ? "P" : null;
    if (btn) {
      const id = this.grounded ? FRESH_ATTACK[btn] : AIR_ATTACK[btn];
      this.startAttack(ATTACKS[id]);
      return;
    }
    if (input.taunt && this.grounded) {
      this.setState("taunt");
      this.emit({ type: "taunt", fighter: this });
      return;
    }

    // حركة سلسة مع تسارع طبيعي
    const mul = this.state === "block" ? 0.45 : 1;
    const sp = this.stats.walkSpeed * mul;
    if (this.grounded) {
      const v = this.fb.body.linvel();
      const tx = input.mx * sp + this.kb.x;
      const tz = input.mz * sp + this.kb.z;
      const k = 1 - Math.exp(-18 * dt);
      this.setVel(v.x + (tx - v.x) * k, null, v.z + (tz - v.z) * k);
    } else {
      const v = this.fb.body.linvel();
      const k = Math.min(1, dt * 2.4);
      this.setVel(v.x + (input.mx * this.stats.walkSpeed - v.x) * k, null, v.z + (input.mz * this.stats.walkSpeed - v.z) * k);
    }
  }

  private startAttack(def: AttackDef) {
    this.attack = { def, t: 0, hit: false, queued: null, queuedT: 0 };
    this.setState("attack");
    this.emit({ type: "attackStart", fighter: this, def });
  }

  private attackState(dt: number, input: FighterInput) {
    const a = this.attack!;
    const d = a.def;
    a.t += dt * this.stats.attackSpeed;
    a.queuedT -= dt;
    if (input.P) { a.queued = "P"; a.queuedT = 0.4; }
    if (input.K) { a.queued = "K"; a.queuedT = 0.4; }
    if (input.H) { a.queued = "H"; a.queuedT = 0.4; }

    // حركة الاندفاع
    if (this.grounded) {
      let hx = this.kb.x, hz = this.kb.z;
      if (d.lunge && a.t < d.startup + d.active) {
        const f = this.fwd;
        const dist = this.opponent ? Math.hypot(this.opponent.pos.x - this.pos.x, this.opponent.pos.z - this.pos.z) : 9;
        const near = this.stats.radius + (this.opponent?.stats.radius ?? 0.3) + 0.12;
        if (dist > near) {
          hx += f.x * d.lunge;
          hz += f.z * d.lunge;
        }
      }
      this.setVel(hx, null, hz);
    }

    // الهبوط أثناء هجوم جوي
    if (d.air && this.grounded && a.t > 0.12) {
      this.attack = null;
      this.setState("idle");
      return;
    }

    if (!a.hit && a.t >= d.startup && a.t < d.startup + d.active) this.tryHit(a);

    if (a.t >= d.startup + d.active) {
      // إلغاء التعافي بمراوغة سريعة لمرونة القتال
      if (input.dodge && this.grounded && this.dodgeCD <= 0) {
        const m = tmpV.set(input.mx, 0, input.mz);
        if (m.lengthSq() < 0.04) m.set(-Math.sin(this.facing), 0, -Math.cos(this.facing));
        else m.normalize();
        this.dodgeDir.copy(m);
        this.dodgeT = 0;
        this.dodgeCD = 0.7;
        this.attack = null;
        this.setState("dodge");
        this.emit({ type: "dodge", fighter: this });
        return;
      }
      // نافذة السلسلة (كومبو)
      if (a.queued && a.queuedT > 0) {
        const next = d.chain[a.queued];
        if (next) {
          this.startAttack(ATTACKS[next]);
          return;
        }
      }
    }
    if (a.t >= d.startup + d.active + d.recover) {
      const q = a.queued && a.queuedT > 0 ? a.queued : null;
      this.attack = null;
      this.setState("idle");
      if (q) {
        const id = this.grounded ? FRESH_ATTACK[q] : AIR_ATTACK[q];
        this.startAttack(ATTACKS[id]);
      }
    }
  }

  private tryHit(a: AttackState) {
    const opp = this.opponent;
    if (!opp) return;
    const d = a.def;
    const f = this.fwd;
    const reach = d.reach * this.stats.reachMul;
    const r = d.radius * this.stats.sizeMul;
    const cx = this.pos.x + f.x * reach;
    const cz = this.pos.z + f.z * reach;
    let cy = this.pos.y + d.height * this.stats.height;
    cy = Math.min(cy, opp.pos.y + opp.stats.height * 0.88);
    const hits = this.phys.overlapSphere(cx, cy, cz, r, this.fb.body);
    if (!hits.includes(opp.colliderHandle)) return;
    a.hit = true;
    this.resolveHit(opp, d, new THREE.Vector3(cx, cy, cz));
  }

  private resolveHit(victim: Fighter, def: AttackDef, at: THREE.Vector3) {
    if (victim.state === "dead" || victim.state === "win" || victim.state === "intro") return;
    // نقطة الاصطدام الفعلية أقرب لجسم الضحية
    const hp = at.clone();
    hp.x = (hp.x + victim.pos.x) / 2;
    hp.z = (hp.z + victim.pos.z) / 2;
    if (victim.invulnerable) {
      if (victim.state === "dodge") this.emit({ type: "dodged", attacker: this, victim });
      return;
    }
    const scale = Math.max(0.5, 1 - 0.06 * victim.comboTaken);
    let dmg = def.damage * this.stats.damageMul * scale;
    const dir = tmpV.set(Math.sin(this.facing), 0, Math.cos(this.facing)).clone();

    const blocked = victim.state === "block" && victim.grounded;
    if (blocked) {
      dmg *= def.sfx === "heavy" ? 0.3 : 0.1;
      victim.hp = Math.max(1, victim.hp - dmg);
      victim.kb.addScaledVector(dir, (def.knockback * 0.55) / victim.stats.knockResist);
      this.kb.addScaledVector(dir, -1.2);
      victim.flash = 0.3;
      this.emit({ type: "block", attacker: this, victim, def, pos: hp, damage: dmg });
      return;
    }

    victim.hp = Math.max(0, victim.hp - dmg);
    victim.comboTaken++;
    victim.comboTimer = def.hitstun + 0.55;
    this.comboDealt = victim.comboTaken;
    this.comboDealtTimer = victim.comboTimer;
    victim.attack = null;
    victim.flash = 1;
    victim.hitVariant = Math.random() < 0.5 ? 0 : 1;
    const kbMag = def.knockback / victim.stats.knockResist;
    const dead = victim.hp <= 0;
    const knockdown = !!def.knockdown || dead || !victim.grounded;
    if (knockdown) {
      victim.koFlag = dead;
      victim.setState("down");
      victim.setVel(dir.x * kbMag * 0.9, victim.grounded ? 4.2 + (dead ? 2 : 0) : 3, dir.z * kbMag * 0.9);
      victim.kb.set(0, 0, 0);
      if (dead) victim.emit({ type: "ko", fighter: victim });
    } else {
      victim.hitstun = def.hitstun;
      victim.setState("hit");
      victim.kb.addScaledVector(dir, kbMag);
    }
    this.emit({ type: "hit", attacker: this, victim, def, pos: hp, damage: dmg, combo: victim.comboTaken, knockdown });
  }

  private dodgeState(dt: number) {
    this.dodgeT += dt;
    const k = Math.max(0, 1 - this.dodgeT / 0.36);
    const sp = 9 * k;
    if (this.grounded) this.setVel(this.dodgeDir.x * sp, null, this.dodgeDir.z * sp);
    if (this.dodgeT >= 0.36) this.setState("idle");
  }

  private hitState(dt: number) {
    void dt;
    if (this.grounded) this.setVel(this.kb.x, null, this.kb.z);
    if (this.stateT >= this.hitstun) this.setState("idle");
  }

  private downState() {
    if (this.grounded && this.stateT > 0.15) this.setVel(this.kb.x * 0.5, null, this.kb.z * 0.5);
    if (this.stateT >= (this.koFlag ? 0.9 : 1.05) && this.grounded) {
      if (this.hp <= 0) this.setState("dead");
      else this.setState("getup");
    }
  }

  // ====================== المظهر / الحركة ======================
  private updateVisual(dt: number) {
    const tgt = this.tgt;
    Object.assign(tgt, BASE);
    let rate = 14;
    let src: Pose = POSES.idle;
    let mouth = 0, squint = 0, smile = 0;
    const speedH = Math.hypot(this.vel.x, this.vel.z);

    switch (this.state) {
      case "idle":
      case "block": {
        if (this.state === "block") {
          src = POSES.block;
          rate = 22;
        }
        Object.assign(tgt, src);
        if (!this.grounded) {
          Object.assign(tgt, this.vel.y > 0 ? POSES.jump : POSES.fall);
          rate = 18;
        } else {
          const a = Math.min(1, speedH / this.stats.walkSpeed);
          const fwd = this.fwd;
          const fc = this.vel.x * fwd.x + this.vel.z * fwd.z;
          const sc = this.vel.x * fwd.z - this.vel.z * fwd.x; // مركّبة جانبية
          this.walkPhase += dt * (4.2 + speedH * 1.75) * (fc < -0.3 ? -1 : 1);
          const s = Math.sin(this.walkPhase);
          const c = Math.cos(this.walkPhase);
          const amp = a * (Math.abs(fc) > Math.abs(sc) * 0.7 ? 0.62 : 0.36);
          // حركة الساقين والورك
          tgt.llx += s * amp;
          tgt.rlx -= s * amp;
          tgt.lkx += (1 - c) * 0.28 * a;
          tgt.rkx += (1 + c) * 0.28 * a;
          tgt.hry += s * 0.14 * a;
          tgt.hipY += Math.abs(c) * 0.018 * a;
          const side = Math.abs(sc) > Math.abs(fc) ? Math.abs(s) * 0.38 * a : 0;
          tgt.llz += side;
          tgt.rlz += side;
          // ميلان الجذع وتأرجح الذراعين بشكل طبيعي أثناء المشي
          if (this.state === "idle") {
            tgt.lsx -= s * 0.26 * a;
            tgt.rsx += s * 0.26 * a;
            tgt.lex += s * 0.18 * a;
            tgt.rex -= s * 0.18 * a;
            tgt.sy -= s * 0.1 * a;
          }
          const fcNorm = Math.max(-1, Math.min(1, fc / this.stats.walkSpeed));
          const scNorm = Math.max(-1, Math.min(1, sc / this.stats.walkSpeed));
          tgt.sx += fcNorm * 0.12;
          tgt.sz -= scNorm * 0.14;

          // تنفس ونبض استعداد قتالي مرن
          const br = Math.sin(this.animT * 4.5);
          const br2 = Math.cos(this.animT * 2.25);
          tgt.sx += br * 0.03 * (1 - a * 0.5);
          tgt.sy += br2 * 0.06 * (1 - a);
          tgt.lsx += br * 0.05 * (1 - a);
          tgt.rsx -= br * 0.05 * (1 - a);
          tgt.lex += br * 0.06 * (1 - a);
          tgt.rex -= br * 0.06 * (1 - a);
          tgt.hipY += br * 0.012 * (1 - a);
          tgt.lkx += (br * 0.5 + 0.5) * 0.1 * (1 - a);
          tgt.rkx += (br * 0.5 + 0.5) * 0.1 * (1 - a);
        }
        break;
      }
      case "attack": {
        const a = this.attack!;
        const d = a.def;
        const wpose = POSES[d.anim + "_w"] ?? POSES.jab_w;
        const spose = POSES[d.anim + "_s"] ?? POSES.jab_s;
        if (a.t < d.startup) {
          const u = d.startup > 0 ? Math.min(1, a.t / d.startup) : 1;
          const ease = u * u * (3 - 2 * u);
          blendPose(tgt, BASE, wpose, ease);
          rate = 38;
        } else if (a.t < d.startup + d.active) {
          const u = d.active > 0 ? Math.min(1, (a.t - d.startup) / (d.active * 0.65)) : 1;
          const ease = 1 - Math.pow(1 - u, 3);
          blendPose(tgt, wpose, spose, ease);
          rate = 62;
          mouth = 0.85;
        } else {
          const u = d.recover > 0 ? Math.min(1, (a.t - d.startup - d.active) / d.recover) : 1;
          const ease = 1 - Math.pow(1 - u, 2);
          blendPose(tgt, spose, BASE, ease);
          rate = 24;
        }
        mouth = Math.max(mouth, a.t < d.startup ? 0.2 : 0.85);
        break;
      }
      case "dodge": {
        Object.assign(tgt, POSES.dodge);
        const fwd = this.fwd;
        const fc = this.dodgeDir.x * fwd.x + this.dodgeDir.z * fwd.z;
        const sc = this.dodgeDir.x * fwd.z - this.dodgeDir.z * fwd.x;
        tgt.sx = fc * 0.35;
        tgt.sz = -sc * 0.48;
        tgt.hipY -= 0.08 * Math.sin(Math.min(1, this.dodgeT / 0.36) * Math.PI);
        rate = 32;
        break;
      }
      case "hit":
        Object.assign(tgt, this.hitVariant ? POSES.hit2 : POSES.hit);
        rate = 38;
        mouth = 0.9;
        squint = 1;
        break;
      case "down":
        Object.assign(tgt, this.stateT < 0.22 ? POSES.hit : POSES.down);
        rate = this.stateT < 0.22 ? 20 : 12;
        mouth = 0.6;
        squint = 1;
        break;
      case "dead":
        Object.assign(tgt, POSES.down);
        rate = 10;
        squint = 1;
        break;
      case "getup":
        Object.assign(tgt, POSES.getup);
        rate = 11;
        squint = 0.4;
        break;
      case "taunt": {
        Object.assign(tgt, POSES.taunt);
        const w = Math.sin(this.stateT * 14);
        tgt.rex += w * 0.35;
        tgt.sz += Math.sin(this.stateT * 7) * 0.08;
        smile = 1;
        mouth = 0.4;
        rate = 14;
        break;
      }
      case "win":
        Object.assign(tgt, POSES.win);
        tgt.lsz += Math.sin(this.stateT * 6) * 0.15;
        tgt.hipY += Math.abs(Math.sin(this.stateT * 4)) * 0.05;
        smile = 1;
        mouth = 0.5;
        rate = 10;
        break;
      case "intro":
        Object.assign(tgt, POSES.flex);
        tgt.hipY += Math.sin(this.animT * 3) * 0.01;
        smile = 0.6;
        rate = 10;
        break;
    }

    lerpPose(this.cur, tgt, 1 - Math.exp(-rate * dt));
    // تعابير الوجه
    this.mouth += (mouth - this.mouth) * Math.min(1, dt * 20);
    this.squint += (squint - this.squint) * Math.min(1, dt * 20);
    this.smile += (smile - this.smile) * Math.min(1, dt * 8);
    this.rig.setExpression(this.mouth, this.squint, this.smile);
    this.rig.setFlash(this.flash * 0.55);

    const root = this.rig.root;
    root.position.set(this.pos.x, Math.max(0, this.pos.y), this.pos.z);
    root.rotation.y = this.facing;
    this.rig.applyPose(this.cur, this.grounded || this.state === "down" || this.state === "dead");
  }

  dispose() {
    this.rig.dispose();
  }
}
