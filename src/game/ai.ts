import { ARENA_RADIUS, DIFFICULTY, Difficulty } from "./config";
import { Fighter, FighterInput, emptyInput } from "./fighter";

type Plan = "approach" | "strafe" | "retreat" | "attack" | "guard" | "wait";

/** ذكاء اصطناعي للخصم: يقرر كل فترة قصيرة (حسب الصعوبة) ثم ينفذ الخطة بمدخلات مثل اللاعب. */
export class AIController {
  private plan: Plan = "approach";
  private planT = 0;
  private thinkT = 0;
  private combo: ("P" | "K" | "H")[] = [];
  private comboT = 0;
  private strafeDir = 1;
  private guardT = 0;
  private reactT = 0;
  private seenThreat = false;
  private cfg;
  enabled = true;

  constructor(private me: Fighter, difficulty: Difficulty) {
    this.cfg = DIFFICULTY[difficulty];
  }

  reset() {
    this.plan = "wait";
    this.planT = 0.6;
    this.combo = [];
    this.guardT = 0;
    this.seenThreat = false;
  }

  update(dt: number): FighterInput {
    const inp = emptyInput();
    const me = this.me;
    const opp = me.opponent;
    if (!this.enabled || !opp) return inp;

    const dx = opp.pos.x - me.pos.x;
    const dz = opp.pos.z - me.pos.z;
    const dist = Math.hypot(dx, dz) || 0.001;
    const nx = dx / dist, nz = dz / dist; // نحو الخصم
    const px = -nz, pz = nx; // عمودي
    const st = me.stats;
    const touch = st.radius + opp.stats.radius;
    const range = touch + 0.55 + st.reachMul * 0.5; // مدى الهجوم المناسب

    this.planT -= dt;
    this.thinkT -= dt;
    this.guardT -= dt;

    // ---- ردّ الفعل على هجوم الخصم ----
    const threat = opp.state === "attack" && opp.isAttackingActive && dist < touch + 1.9;
    if (threat && !this.seenThreat) {
      this.seenThreat = true;
      this.reactT = this.cfg.react * (0.7 + Math.random() * 0.6);
    }
    if (!threat) this.seenThreat = false;
    if (this.seenThreat) {
      this.reactT -= dt;
      if (this.reactT <= 0 && me.state !== "attack" && me.grounded) {
        this.seenThreat = false;
        const r = Math.random();
        if (r < this.cfg.block) this.guardT = 0.45 + Math.random() * 0.3;
        else if (r < this.cfg.block + this.cfg.dodge) {
          inp.dodge = true;
          inp.mx = px * this.strafeDir;
          inp.mz = pz * this.strafeDir;
        }
      }
    }

    // ---- اتخاذ قرار جديد ----
    if (this.thinkT <= 0 && this.planT <= 0 && this.combo.length === 0 && !me.busy) {
      this.thinkT = this.cfg.think * (0.7 + Math.random() * 0.6);
      this.strafeDir = Math.random() < 0.5 ? 1 : -1;
      const r = Math.random();
      if (dist > range + 0.2) {
        if (r < st.ai.strafe * 0.35) {
          this.plan = "strafe";
          this.planT = 0.4 + Math.random() * 0.5;
        } else {
          this.plan = "approach";
          this.planT = 0.3 + Math.random() * 0.4;
        }
      } else {
        if (r < this.cfg.aggression) {
          this.plan = "attack";
          this.planT = 0.2;
          const k = Math.random();
          const cat =
            st.id === "habibo"
              ? k < 0.22
                ? ["H"]
                : k < 0.48
                  ? ["P", "P", "H"]
                  : k < 0.74
                    ? ["K", "P", "K"]
                    : ["P", "P", "P", "K"]
              : k < 0.18
                ? ["H"]
                : k < 0.45
                  ? ["K", "H"]
                  : k < 0.72
                    ? ["P", "K", "P"]
                    : ["P", "P", "K"];
          this.combo = cat.map((c) => c as "P" | "K" | "H");
          this.comboT = 0;
        } else if (r < this.cfg.aggression + 0.12) {
          this.plan = "retreat";
          this.planT = 0.35 + Math.random() * 0.3;
        } else {
          this.plan = "strafe";
          this.planT = 0.3 + Math.random() * 0.4;
        }
      }
      if (Math.random() < st.ai.jumpiness * 0.4 && dist > touch + 0.8 && me.grounded) inp.jump = true;
      if (Math.random() < 0.015 && dist > 3.5) {
        inp.taunt = true;
      }
    }

    // ---- تنفيذ الخطة ----
    if (this.guardT > 0 && me.state !== "attack") {
      inp.block = true;
    } else if (this.combo.length > 0) {
      // نتحرك نحو الخصم ثم نضغط الأزرار بتتابع
      if (dist > range * 0.85 && me.state !== "attack") {
        inp.mx = nx;
        inp.mz = nz;
        this.comboT = 0;
      } else {
        this.comboT -= dt;
        if (this.comboT <= 0) {
          const b = this.combo.shift()!;
          inp[b] = true;
          this.comboT = 0.17 + Math.random() * 0.12 + (this.cfg.react > 0.3 ? 0.08 : 0);
          if (this.combo.length === 0) {
            this.planT = 0.25;
            this.thinkT = 0.35;
            if (Math.random() < 0.5) {
              this.plan = "retreat";
              this.planT = 0.45;
            }
          }
        }
      }
      if (me.state === "dead" || me.state === "hit" || me.state === "down") this.combo = [];
    } else {
      switch (this.plan) {
        case "approach":
          inp.mx = nx;
          inp.mz = nz;
          break;
        case "retreat":
          inp.mx = -nx * 0.9 + px * this.strafeDir * 0.2;
          inp.mz = -nz * 0.9 + pz * this.strafeDir * 0.2;
          break;
        case "strafe":
          inp.mx = px * this.strafeDir + nx * (dist > range ? 0.4 : -0.1);
          inp.mz = pz * this.strafeDir + nz * (dist > range ? 0.4 : -0.1);
          break;
        default:
          break;
      }
    }

    // ابتعد عن حافة الحلبة
    const cr = Math.hypot(me.pos.x, me.pos.z);
    if (cr > ARENA_RADIUS - 0.9 && (inp.mx || inp.mz)) {
      const ix = -me.pos.x / cr, iz = -me.pos.z / cr;
      if (inp.mx * ix + inp.mz * iz < 0.2) {
        inp.mx += ix * 1.2;
        inp.mz += iz * 1.2;
      }
    }
    const m = Math.hypot(inp.mx, inp.mz);
    if (m > 1) {
      inp.mx /= m;
      inp.mz /= m;
    }
    return inp;
  }
}
