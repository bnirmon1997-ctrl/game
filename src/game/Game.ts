import * as THREE from "three";
import { Arena } from "./arena";
import { AIController } from "./ai";
import { audio } from "./audio";
import { FightCamera } from "./camera";
import { ARENA_RADIUS, CHARACTERS, CharId, Difficulty, LINES, ROUNDS_TO_WIN, ROUND_TIME } from "./config";
import { Effects } from "./effects";
import { Fighter, FighterEvent, FighterInput, emptyInput } from "./fighter";
import { InputManager, KEYS } from "./input";
import { CharacterLoader } from "./models/loader";
import { PhysicsWorld } from "./physics";

export type Phase = "intro" | "fight" | "ko" | "roundEnd" | "matchEnd";

export interface HudState {
  hp: [number, number]; // 0..1
  time: number;
  round: number;
  wins: [number, number];
  phase: Phase;
}

export interface GameCallbacks {
  onHud(h: HudState): void;
  onAnnounce(main: string, sub: string, kind: "round" | "fight" | "ko" | "info"): void;
  onSubtitle(who: CharId | "announcer", text: string): void;
  onPopup(side: 0 | 1, text: string, color: string): void;
  onCombo(side: 0 | 1, count: number, damage: number): void;
  onMatchEnd(winner: 0 | 1, wins: [number, number]): void;
}

export interface GameConfig {
  player: CharId;
  difficulty: Difficulty;
}

const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

export class Game {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private cam: FightCamera;
  private arena: Arena;
  private effects: Effects;
  private input = new InputManager();
  fighters: [Fighter, Fighter];
  private ai: AIController;
  private markers: THREE.Mesh[] = [];
  private ro: ResizeObserver;

  phase: Phase = "intro";
  private phaseT = 0;
  round = 1;
  timeLeft = ROUND_TIME;
  paused = false;
  /** وضع الاختبار: يوقف التحديث التلقائي ليُقدَّم يدوياً عبر advance() */
  frozen = false;
  private hitStop = 0;
  private timeScale = 1;
  private acc = 0;
  private raf = 0;
  private last = performance.now();
  private disposed = false;
  private hudT = 0;
  private introFired = [false, false, false];
  private comboDmg = [0, 0];
  private matchWinner: 0 | 1 | null = null;
  private touchMove = { x: 0, y: 0 };
  private tmpR = new THREE.Vector3();
  private tmpF = new THREE.Vector3();

  private constructor(
    private container: HTMLElement,
    cfg: GameConfig,
    private cb: GameCallbacks,
    private phys: PhysicsWorld,
    fighters: [Fighter, Fighter],
  ) {
    this.fighters = fighters;
    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.domElement.style.cssText = "width:100%;height:100%;display:block;outline:none";
    container.appendChild(this.renderer.domElement);

    this.cam = new FightCamera(w / h);
    this.arena = new Arena(this.scene);
    this.effects = new Effects(this.scene);

    for (const f of fighters) {
      this.scene.add(f.rig.root);
      f.onEvent = (e) => this.onFighterEvent(e);
    }
    fighters[0].opponent = fighters[1];
    fighters[1].opponent = fighters[0];
    this.ai = new AIController(fighters[1], cfg.difficulty);

    // حلقات تحت المقاتلين لتمييزهم
    [0x35e0ff, 0xff4d4d].forEach((c, i) => {
      const r = fighters[i].stats.radius;
      const m = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.25, r * 1.55, 40),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }),
      );
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.025;
      this.scene.add(m);
      this.markers.push(m);
    });

    this.input.onPause = () => {
      if (this.phase !== "matchEnd") this.setPaused(!this.paused);
    };
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
  }

  static async create(container: HTMLElement, cfg: GameConfig, cb: GameCallbacks): Promise<Game> {
    const oppId: CharId = cfg.player === "habibo" ? "sanad" : "habibo";
    const [phys, rigs] = await Promise.all([PhysicsWorld.create(), CharacterLoader.loadAll([cfg.player, oppId])]);
    const f0 = new Fighter(0, CHARACTERS[cfg.player], rigs[0], phys, true);
    const f1 = new Fighter(1, CHARACTERS[oppId], rigs[1], phys, false);
    const g = new Game(container, cfg, cb, phys, [f0, f1]);
    g.startRound();
    g.last = performance.now();
    g.raf = requestAnimationFrame(g.frame);
    return g;
  }

  // ====================== التحكم بالجولات ======================
  private startRound() {
    const [a, b] = this.fighters;
    a.reset(-1.8, 0, Math.PI / 2);
    b.reset(1.8, 0, -Math.PI / 2);
    this.ai.reset();
    this.timeLeft = ROUND_TIME;
    this.phase = "intro";
    this.phaseT = 0;
    this.introFired = [false, false, false];
    this.timeScale = 1;
    this.comboDmg = [0, 0];
    this.cam.focus = null;
    this.cam.focusWeight = 0;
    this.cam.orbitSpeed = 0;
    this.cam.snap(a.pos, b.pos);
    audio.setMusicIntensity(0.3);
    this.emitHud(true);
  }

  private roundName() {
    return this.round === 1 ? "الجولة اللولة" : this.round === 2 ? "الجولة الثانية" : this.round === 3 ? "الجولة الثالثة" : "الجولة الحاسمة";
  }

  private updatePhase(real: number) {
    const [a, b] = this.fighters;
    this.phaseT += real;
    switch (this.phase) {
      case "intro": {
        const T = 2.6;
        const k = Math.min(1, this.phaseT / T);
        const e = 1 - Math.pow(1 - k, 3);
        this.cam.introOffset = 1.25 * (1 - e);
        this.cam.introDist = -1.2 + 3.2 * (1 - e) - 0.0;
        if (!this.introFired[0] && this.phaseT > 0.25) {
          this.introFired[0] = true;
          this.cb.onAnnounce(this.roundName(), `${a.stats.nameAr}  ضد  ${b.stats.nameAr}`, "round");
          audio.speak(this.roundName(), "announcer", true);
          const w = pick([a, b]);
          const t = pick(LINES[w.stats.id].intro);
          this.cb.onSubtitle(w.stats.id, t);
        }
        if (!this.introFired[1] && this.phaseT > 1.4) {
          this.introFired[1] = true;
          const other = this.fighters[this.fighters[0].stats.id === "habibo" ? 1 : 0];
          const t = pick(LINES[other.stats.id].intro);
          this.cb.onSubtitle(other.stats.id, t);
          audio.speak(t, other.stats.id, true);
        }
        if (!this.introFired[2] && this.phaseT > T) {
          this.introFired[2] = true;
          this.cam.introOffset = 0;
          this.cam.introDist = 0;
          a.enterFight();
          b.enterFight();
          this.phase = "fight";
          this.phaseT = 0;
          this.cb.onAnnounce("تقاتلو!", "", "fight");
          audio.sfx("bell");
          audio.speak("تقاتلو!", "announcer", true);
          audio.setMusicIntensity(0.7);
        }
        break;
      }
      case "fight": {
        if (a.ko || b.ko) {
          this.beginKo(a.ko ? a : b);
        } else if (this.timeLeft <= 0) {
          this.endRound(null);
        }
        break;
      }
      case "ko": {
        this.timeScale = this.phaseT < 1.6 ? 0.28 : 1;
        if (this.phaseT > 2.6) {
          this.timeScale = 1;
          const loser = a.ko ? a : b;
          this.endRound(loser === a ? b : a);
        }
        break;
      }
      case "roundEnd": {
        if (this.phaseT > 3.6) {
          if (this.matchWinner !== null) {
            this.phase = "matchEnd";
            this.cam.orbitSpeed = 0.25;
            this.cb.onMatchEnd(this.matchWinner, [a.roundWins, b.roundWins]);
            this.emitHud(true);
          } else {
            this.round++;
            this.startRound();
          }
        }
        break;
      }
      case "matchEnd":
        break;
    }
  }

  private beginKo(loser: Fighter) {
    this.phase = "ko";
    this.phaseT = 0;
    this.cam.focus = loser.pos;
    this.cam.focusWeight = 1;
    this.cam.kickFov(5);
    this.cam.addShake(0.25);
    this.cb.onAnnounce("ضربة قاضية!", "K.O.", "ko");
    audio.sfx("ko");
    audio.speak("ضربة قاضية!", "announcer", true);
    audio.sfx("cheer");
    this.arena.setExcite(1);
    const l = LINES[loser.stats.id].lose;
    const t = pick(l);
    window.setTimeout(() => {
      if (this.disposed) return;
      this.cb.onSubtitle(loser.stats.id, t);
    }, 800);
  }

  private endRound(winner: Fighter | null) {
    const [a, b] = this.fighters;
    this.cam.focus = null;
    this.cam.focusWeight = 0;
    this.phase = "roundEnd";
    this.phaseT = 0;
    let w = winner;
    if (!w) {
      const pa = a.hp / a.stats.maxHealth;
      const pb = b.hp / b.stats.maxHealth;
      this.cb.onAnnounce("سالا الوقت!", "TIME UP", "info");
      audio.speak("سالا الوقت", "announcer", true);
      if (Math.abs(pa - pb) > 1e-6) w = pa > pb ? a : b;
    }
    if (w) {
      w.roundWins++;
      w.celebrate();
      const line = pick(LINES[w.stats.id].win);
      this.cb.onSubtitle(w.stats.id, line);
      audio.speak(line, w.stats.id, true);
      this.cb.onAnnounce(`ربح ${w.stats.nameAr}!`, `\u200E${a.roundWins} - ${b.roundWins}`, "info");
      audio.sfx("cheer");
      this.arena.setExcite(1);
      this.cam.orbitSpeed = 0.18;
      if (w.roundWins >= ROUNDS_TO_WIN) this.matchWinner = w.index as 0 | 1;
    } else {
      this.cb.onAnnounce("تعادل!", "", "info");
    }
    this.emitHud(true);
  }

  // ====================== الأحداث ======================
  private say(f: Fighter, key: keyof (typeof LINES)["habibo"], chance: number, force = false) {
    if (Math.random() > chance && !force) return;
    const line = pick(LINES[f.stats.id][key]);
    if (audio.speak(line, f.stats.id, force)) this.cb.onSubtitle(f.stats.id, line);
  }

  private onFighterEvent(e: FighterEvent) {
    switch (e.type) {
      case "attackStart":
        audio.sfx("whoosh", e.def.sfx === "heavy" ? 1.4 : 0.9);
        this.say(e.fighter, "attack", e.def.sfx === "heavy" ? 0.5 : 0.1);
        break;
      case "hit": {
        const { attacker, victim, def, pos, damage } = e;
        const power = Math.min(1.5, 0.5 + damage / 10);
        audio.sfx(def.sfx, power);
        const color = def.sfx === "heavy" ? 0xff7a1a : def.sfx === "kick" ? 0xffc34a : 0xfff07a;
        this.effects.hit(pos, color, power, this.cam.camera.position);
        this.cam.addShake(0.03 + damage * 0.006);
        this.cam.kickFov(def.sfx === "heavy" ? 2.5 : 1);
        this.hitStop = e.knockdown ? 0.13 : 0.06;
        this.arena.setExcite(Math.min(1, 0.5 + e.combo * 0.12));
        if (e.combo === 1) this.comboDmg[attacker.index] = 0;
        this.comboDmg[attacker.index] += damage;
        if (e.combo >= 2) {
          this.cb.onCombo(attacker.index as 0 | 1, e.combo, Math.round(this.comboDmg[attacker.index]));
          if (e.combo === 3) this.cb.onPopup(attacker.index as 0 | 1, "واعر!", "#ffe14d");
          if (e.combo === 5) this.cb.onPopup(attacker.index as 0 | 1, "ناري!", "#ff7a3d");
          if (e.combo === 7) this.cb.onPopup(attacker.index as 0 | 1, "أسطوري!", "#ff3d8b");
        }
        this.say(victim, "hurt", 0.3);
        this.say(attacker, "attack", 0.12);
        break;
      }
      case "block":
        audio.sfx("block");
        this.effects.hit(e.pos, 0x6fd6ff, 0.5, this.cam.camera.position);
        this.cam.addShake(0.02);
        this.hitStop = 0.04;
        this.cb.onPopup(e.victim.index as 0 | 1, "صدّها!", "#6fd6ff");
        this.say(e.victim, "block", 0.3);
        break;
      case "dodged":
        audio.sfx("dodge");
        this.cb.onPopup(e.victim.index as 0 | 1, "تفاديتيها!", "#9dff8a");
        break;
      case "dodge":
        audio.sfx("dodge");
        break;
      case "jump":
        audio.sfx("jump");
        break;
      case "land":
        audio.sfx("land");
        this.effects.dust(new THREE.Vector3(e.fighter.pos.x, 0, e.fighter.pos.z), 6);
        break;
      case "taunt":
        this.say(e.fighter, "taunt", 1, true);
        break;
      case "ko":
        break;
    }
  }

  // ====================== المدخلات ======================
  private readPlayerInput(): FighterInput {
    const inp = emptyInput();
    const I = this.input;
    const ksX = (I.isHeld(...KEYS.right) ? 1 : 0) - (I.isHeld(...KEYS.left) ? 1 : 0);
    const ksY = (I.isHeld(...KEYS.up) ? 1 : 0) - (I.isHeld(...KEYS.down) ? 1 : 0);
    const sx = ksX !== 0 ? ksX : this.touchMove.x;
    const sy = ksY !== 0 ? ksY : this.touchMove.y;
    const r = this.cam.getRight(this.tmpR);
    const f = this.cam.getForward(this.tmpF);
    let mx = r.x * sx + f.x * sy;
    let mz = r.z * sx + f.z * sy;
    const m = Math.hypot(mx, mz);
    if (m > 1) {
      mx /= m;
      mz /= m;
    }
    inp.mx = mx;
    inp.mz = mz;
    inp.block = I.isHeld(...KEYS.block);
    inp.P = I.wasPressed(...KEYS.punch);
    inp.K = I.wasPressed(...KEYS.kick);
    inp.H = I.wasPressed(...KEYS.heavy);
    inp.jump = I.wasPressed(...KEYS.jump);
    inp.dodge = I.wasPressed(...KEYS.dodge);
    inp.taunt = I.wasPressed(...KEYS.taunt);
    return inp;
  }

  /** تحكم عصا اللمس للأندرويد والهواتف */
  setTouchMove(x: number, y: number) {
    this.touchMove.x = Math.max(-1, Math.min(1, x));
    this.touchMove.y = Math.max(-1, Math.min(1, y));
  }

  /** للاختبار الآلي وللأزرار على الشاشة */
  press(code: string, down = true) {
    this.input.simulate(code, down);
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.cbPause?.(p);
  }
  cbPause?: (p: boolean) => void;

  // ====================== الحلقة الرئيسية ======================
  private frame = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const real = Math.min(0.05, (now - this.last) / 1000);
    this.last = now;
    if (!this.paused && !this.frozen) this.update(real);
    this.render();
  };

  private update(real: number) {
    const [a, b] = this.fighters;
    let dt: number;
    if (this.hitStop > 0) {
      this.hitStop -= real;
      dt = 0;
    } else dt = real * this.timeScale;

    this.updatePhase(real);

    if (dt > 0) {
      const fighting = this.phase === "fight";
      const pin = fighting ? this.readPlayerInput() : emptyInput();
      const ain = fighting ? this.ai.update(dt) : emptyInput();
      a.update(dt, pin);
      b.update(dt, ain);
      this.input.endFrame();
      if (fighting) this.timeLeft = Math.max(0, this.timeLeft - dt);

      this.acc += dt;
      let n = 0;
      while (this.acc >= 1 / 60 && n < 4) {
        this.phys.step();
        this.acc -= 1 / 60;
        n++;
      }
      if (n === 4) this.acc = 0;
      a.sync();
      b.sync();
    }

    this.arena.update(real);
    this.effects.update(real);
    this.cam.update(real, a.pos, b.pos);
    this.markers.forEach((m, i) => {
      const f = this.fighters[i];
      m.position.x = f.pos.x;
      m.position.z = f.pos.z;
      m.visible = f.state !== "dead";
    });

    this.hudT -= real;
    if (this.hudT <= 0) {
      this.hudT = 1 / 30;
      this.emitHud();
    }
  }

  private emitHud(force = false) {
    void force;
    const [a, b] = this.fighters;
    this.cb.onHud({
      hp: [a.hp / a.stats.maxHealth, b.hp / b.stats.maxHealth],
      time: Math.ceil(this.timeLeft),
      round: this.round,
      wins: [a.roundWins, b.roundWins],
      phase: this.phase,
    });
  }

  private render() {
    this.renderer.render(this.scene, this.cam.camera);
  }

  private resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.cam.setAspect(w / h);
  }

  /** تقديم المحاكاة يدوياً (للاختبار الآلي) */
  advance(seconds: number, until?: () => boolean) {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) {
      this.update(1 / 60);
      if (until && until()) break;
    }
  }

  /** معلومات تشخيصية للاختبار */
  debug() {
    const [a, b] = this.fighters;
    const s = (f: Fighter) => ({ id: f.stats.id, state: f.state, hp: Math.round(f.hp), pos: [f.pos.x, f.pos.y, f.pos.z].map((v) => +v.toFixed(2)), grounded: f.grounded, combo: f.comboDealt });
    return { phase: this.phase, round: this.round, time: this.timeLeft, p1: s(a), p2: s(b), arena: ARENA_RADIUS };
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.ro.disconnect();
    this.input.dispose();
    this.fighters.forEach((f) => f.dispose());
    this.arena.dispose();
    this.effects.dispose();
    this.phys.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
  }
}
