// الصوت: مؤثرات مُولَّدة برمجياً (WebAudio) + موسيقى توليدية + أصوات عربية (Web Speech API).
export type SfxName = "punch" | "kick" | "heavy" | "whoosh" | "block" | "jump" | "land" | "ko" | "bell" | "ui" | "cheer" | "dodge";
export type Speaker = "habibo" | "sanad" | "announcer";

const VOICE_STYLE: Record<Speaker, { pitch: number; rate: number }> = {
  habibo: { pitch: 0.55, rate: 0.9 },
  sanad: { pitch: 1.9, rate: 1.15 },
  announcer: { pitch: 0.8, rate: 0.95 },
};

class AudioManager {
  private ctx: AudioContext | null = null;
  private master!: GainNode;
  private sfxGain!: GainNode;
  private musicGain!: GainNode;
  private noise!: AudioBuffer;
  private musicTimer: number | null = null;
  private nextNote = 0;
  private step = 0;
  private arVoice: SpeechSynthesisVoice | null = null;
  private lastSpeak = 0;
  private unlockBound = false;
  private androidTtsStatus: string | null = null;
  muted = false;
  voiceEnabled = true;
  hasArabicVoice = false;

  private nativeTts() {
    const cap = (
      window as unknown as {
        Capacitor?: {
          Plugins?: {
            NativeTTS?: {
              speak(opts: { text: string; pitch: number; rate: number }): Promise<void>;
              stop(): Promise<void>;
              getStatus(): Promise<{ status: string; ready: boolean }>;
              openTtsSettings(): Promise<void>;
            };
          };
        };
      }
    ).Capacitor;
    return cap?.Plugins?.NativeTTS;
  }

  getAndroidTtsStatus(): string | null {
    const n = this.nativeTts();
    if (n) {
      void n.getStatus().then((r) => {
        this.androidTtsStatus = r?.status ?? null;
      });
    }
    return this.androidTtsStatus;
  }

  openAndroidTtsSettings() {
    void this.nativeTts()?.openTtsSettings();
  }

  private bindUnlock() {
    if (this.unlockBound || typeof window === "undefined") return;
    this.unlockBound = true;
    const unlock = () => {
      if (!this.ctx) this.init();
      else if (this.ctx.state === "suspended") void this.ctx.resume();
    };
    window.addEventListener("pointerdown", unlock, { passive: true });
    window.addEventListener("touchstart", unlock, { passive: true });
    window.addEventListener("keydown", unlock, { passive: true });
  }

  /** يجب استدعاؤها بعد تفاعل المستخدم (نقرة) */
  init() {
    this.bindUnlock();
    if (this.ctx) {
      if (this.ctx.state === "suspended") void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AC();
    } catch {
      return;
    }
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.8;
    this.master.connect(c.destination);
    this.sfxGain = c.createGain();
    this.sfxGain.gain.value = 0.9;
    this.sfxGain.connect(this.master);
    this.musicGain = c.createGain();
    this.musicGain.gain.value = 0.22;
    this.musicGain.connect(this.master);
    this.noise = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.loadVoices();
  }

  private loadVoices() {
    if (!("speechSynthesis" in window)) return;
    const pick = () => {
      const vs = window.speechSynthesis.getVoices();
      this.arVoice =
        vs.find((v) => v.lang.toLowerCase() === "ar-ma") ||
        vs.find((v) => v.lang.toLowerCase().startsWith("ar")) ||
        null;
      this.hasArabicVoice = !!this.arVoice;
    };
    pick();
    window.speechSynthesis.onvoiceschanged = pick;
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.8;
    if (m) {
      void this.nativeTts()?.stop();
      if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    }
  }

  // ---------- أدوات توليد ----------
  private env(g: GainNode, t: number, peak: number, dur: number, attack = 0.005) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  }
  private noiseBurst(t: number, dur: number, peak: number, type: BiquadFilterType, f0: number, f1: number, out: AudioNode = this.sfxGain) {
    const c = this.ctx!;
    const src = c.createBufferSource();
    src.buffer = this.noise;
    const flt = c.createBiquadFilter();
    flt.type = type;
    flt.frequency.setValueAtTime(f0, t);
    flt.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    flt.Q.value = 0.9;
    const g = c.createGain();
    this.env(g, t, peak, dur);
    src.connect(flt).connect(g).connect(out);
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }
  private tone(t: number, f0: number, f1: number, dur: number, peak: number, type: OscillatorType = "sine", out: AudioNode = this.sfxGain) {
    const c = this.ctx!;
    const o = c.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(Math.max(10, f1), t + dur);
    const g = c.createGain();
    this.env(g, t, peak, dur);
    o.connect(g).connect(out);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  sfx(name: SfxName, intensity = 1) {
    if (this.muted) return;
    if (!this.ctx) this.init();
    if (!this.ctx) return;
    if (this.ctx.state === "suspended") void this.ctx.resume();
    const t = this.ctx.currentTime;
    const v = Math.min(1.5, intensity);
    switch (name) {
      case "punch":
        this.noiseBurst(t, 0.09, 0.7 * v, "bandpass", 1800, 600);
        this.tone(t, 170, 60, 0.12, 0.9 * v);
        break;
      case "kick":
        this.noiseBurst(t, 0.12, 0.7 * v, "lowpass", 2200, 400);
        this.tone(t, 130, 45, 0.17, 1.0 * v);
        break;
      case "heavy":
        this.noiseBurst(t, 0.25, 0.9 * v, "lowpass", 2500, 200);
        this.tone(t, 100, 30, 0.35, 1.2 * v);
        this.tone(t, 420, 90, 0.12, 0.3 * v, "square");
        break;
      case "whoosh":
        this.noiseBurst(t, 0.16, 0.22 * v, "bandpass", 500, 2600);
        break;
      case "dodge":
        this.noiseBurst(t, 0.22, 0.25, "bandpass", 3000, 500);
        break;
      case "block":
        this.tone(t, 900, 500, 0.12, 0.35, "triangle");
        this.tone(t, 1350, 700, 0.1, 0.2, "square");
        this.noiseBurst(t, 0.06, 0.4, "highpass", 3000, 3000);
        break;
      case "jump":
        this.tone(t, 220, 520, 0.14, 0.25, "triangle");
        break;
      case "land":
        this.tone(t, 90, 40, 0.12, 0.5);
        this.noiseBurst(t, 0.08, 0.25, "lowpass", 800, 200);
        break;
      case "ko":
        this.tone(t, 70, 24, 1.0, 1.4);
        this.noiseBurst(t, 1.0, 0.8, "lowpass", 3500, 120);
        this.noiseBurst(t + 0.02, 0.9, 0.25, "highpass", 5000, 5000);
        break;
      case "bell":
        for (const [f, p] of [[880, 0.5], [1320, 0.3], [2210, 0.2]] as const) this.tone(t, f, f * 0.995, 1.1, p, "sine");
        break;
      case "ui":
        this.tone(t, 660, 880, 0.07, 0.25, "triangle");
        break;
      case "cheer":
        this.noiseBurst(t, 1.4, 0.35, "bandpass", 700, 1400);
        break;
    }
  }

  // ---------- الموسيقى (توليدية بمقام حجاز) ----------
  startMusic() {
    if (!this.ctx || this.musicTimer !== null) return;
    this.nextNote = this.ctx.currentTime + 0.1;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.scheduleMusic(), 50);
  }
  stopMusic() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
  setMusicIntensity(v: number) {
    if (this.musicGain) this.musicGain.gain.value = 0.12 + 0.14 * v;
  }
  private scheduleMusic() {
    const c = this.ctx;
    if (!c) return;
    const spb = 60 / 132 / 2; // ثُمن النوتة
    const scale = [146.83, 155.56, 185.0, 196.0, 220.0, 233.08, 261.63, 293.66];
    const bassPattern = [0, 0, 3, 0, 4, 0, 1, 2];
    while (this.nextNote < c.currentTime + 0.25) {
      const t = this.nextNote;
      const s = this.step % 16;
      if (s % 4 === 0) this.tone(t, 120, 38, 0.2, 0.9, "sine", this.musicGain);
      if (s % 8 === 4) this.noiseBurst(t, 0.14, 0.5, "bandpass", 1800, 1200, this.musicGain);
      if (s % 2 === 1) this.noiseBurst(t, 0.04, 0.18, "highpass", 7000, 7000, this.musicGain);
      const bn = scale[bassPattern[(s >> 1) % 8]] / 2;
      if (s % 2 === 0) this.tone(t, bn, bn, spb * 1.6, 0.35, "sawtooth", this.musicGain);
      const arp = scale[[0, 2, 4, 7, 4, 2, 5, 3][s % 8]] * (s >= 8 ? 2 : 1);
      this.tone(t, arp, arp, spb * 0.9, 0.12, "square", this.musicGain);
      this.nextNote += spb;
      this.step++;
    }
  }

  // ---------- الأصوات العربية ----------
  /** يعيد true إذا قُبل السطر (لعرض الترجمة). الصوت نفسه يعتمد على توفر صوت عربي في النظام. */
  speak(text: string, who: Speaker, force = false): boolean {
    const now = performance.now();
    if (!force && now - this.lastSpeak < 1500) return false;
    this.lastSpeak = now;
    if (this.muted || !this.voiceEnabled) return true;
    const st = VOICE_STYLE[who];
    const native = this.nativeTts();
    if (native) {
      void native.speak({ text, pitch: st.pitch, rate: st.rate }).catch(() => {});
      return true;
    }
    if (!("speechSynthesis" in window)) return true;
    try {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = this.arVoice?.lang || "ar-MA";
      if (this.arVoice) u.voice = this.arVoice;
      u.pitch = st.pitch;
      u.rate = st.rate;
      u.volume = 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
    } catch {
      /* لا شيء */
    }
    return true;
  }
}

export const audio = new AudioManager();
