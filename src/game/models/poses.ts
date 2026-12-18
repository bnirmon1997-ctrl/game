// مكتبة الوضعيات: كل وضعية هي مجموعة زوايا مفاصل (راديان).
// الشخصية تنظر نحو +Z. الجانب الأيسر = +X. القيم السالبة في x للذراع/الساق = حركة للأمام.
// z للكتف/الورك = إبعاد عن الجسم (يُعكس تلقائياً للجانب الأيمن).

export interface Pose {
  hipY: number;
  hrx: number; hry: number; hrz: number; // دوران الحوض
  sx: number; sy: number; sz: number; // العمود الفقري
  hx: number; hy: number; // الرأس
  lsx: number; lsz: number; lsy: number; lex: number; // الذراع اليسرى
  rsx: number; rsz: number; rsy: number; rex: number; // الذراع اليمنى
  llx: number; llz: number; lkx: number; // الساق اليسرى
  rlx: number; rlz: number; rkx: number; // الساق اليمنى
}

export type PoseKey = keyof Pose;
export const POSE_KEYS: PoseKey[] = [
  "hipY", "hrx", "hry", "hrz", "sx", "sy", "sz", "hx", "hy",
  "lsx", "lsz", "lsy", "lex", "rsx", "rsz", "rsy", "rex",
  "llx", "llz", "lkx", "rlx", "rlz", "rkx",
];

// وضعية القتال الأساسية (Guard)
export const BASE: Pose = {
  hipY: 0, hrx: 0, hry: 0, hrz: 0,
  sx: 0.1, sy: 0, sz: 0,
  hx: -0.05, hy: 0,
  lsx: -0.75, lsz: 0.14, lsy: 0, lex: -1.65,
  rsx: -0.7, rsz: 0.12, rsy: 0, rex: -1.75,
  llx: -0.35, llz: 0.12, lkx: 0.55,
  rlx: 0.3, rlz: 0.14, rkx: 0.65,
};

const P = (o: Partial<Pose>): Pose => ({ ...BASE, ...o });

export const POSES: Record<string, Pose> = {
  idle: BASE,

  block: P({
    sx: 0.32, hx: 0.12,
    lsx: -1.15, lsz: -0.08, lex: -2.45,
    rsx: -1.15, rsz: -0.08, rex: -2.45,
    llx: -0.4, lkx: 0.85, rlx: 0.35, rkx: 0.85,
  }),

  dodge: P({
    sx: -0.25, sz: 0.45, hx: 0.1,
    lsx: -0.5, lsz: 0.5, lex: -1.2, rsx: -0.5, rsz: 0.5, rex: -1.2,
    llx: -0.2, lkx: 1.1, llz: 0.35, rlx: 0.1, rkx: 1.1, rlz: 0.35,
  }),

  jump: P({
    sx: 0.05,
    lsx: -0.4, lsz: 0.7, lex: -1.0, rsx: -0.4, rsz: 0.7, rex: -1.0,
    llx: -0.9, lkx: 1.3, rlx: -0.35, rkx: 1.1,
  }),
  fall: P({
    sx: 0.08,
    lsx: -0.3, lsz: 0.9, lex: -0.6, rsx: -0.3, rsz: 0.9, rex: -0.6,
    llx: -0.35, lkx: 0.5, rlx: 0.1, rkx: 0.4,
  }),

  hit: P({
    sx: -0.5, hx: -0.45, sy: 0.15,
    lsx: -0.3, lsz: 0.6, lex: -0.5, rsx: -0.25, rsz: 0.6, rex: -0.5,
    llx: -0.2, lkx: 0.8, rlx: 0.2, rkx: 0.8,
  }),
  hit2: P({
    sx: 0.25, hx: 0.3, sy: -0.3, sz: 0.2,
    lsx: -0.2, lsz: 0.5, lex: -0.5, rsx: -0.4, rsz: 0.6, rex: -0.6,
    llx: -0.3, lkx: 0.9, rlx: 0.3, rkx: 0.9,
  }),

  down: P({
    hipY: 0, hrx: -1.5, sx: 0.05, hx: 0.25,
    lsx: -0.2, lsz: 0.55, lex: -0.2, rsx: -0.3, rsz: 0.6, rex: -0.3,
    llx: -0.15, llz: 0.25, lkx: 0.15, rlx: -0.1, rlz: 0.3, rkx: 0.2,
  }),
  getup: P({
    hrx: -0.55, sx: 0.5, hx: 0.1,
    lsx: -0.9, lsz: 0.3, lex: -1.0, rsx: -0.9, rsz: 0.3, rex: -1.0,
    llx: -1.0, lkx: 1.7, rlx: -0.2, rkx: 1.6,
  }),

  win: P({
    sx: -0.12, hx: -0.2,
    lsx: -3.0, lsz: 0.45, lex: -0.2, rsx: -0.6, rsz: 0.5, rex: -1.5,
    llx: -0.15, lkx: 0.25, rlx: 0.15, rkx: 0.25, llz: 0.15, rlz: 0.15,
  }),
  lose: P({
    sx: 0.7, hx: 0.5,
    lsx: 0.05, lsz: 0.15, lex: -0.15, rsx: 0.05, rsz: 0.15, rex: -0.15,
    llx: -0.1, lkx: 0.5, rlx: 0.1, rkx: 0.5, hipY: 0,
  }),

  taunt: P({
    sx: -0.12, hx: -0.15,
    lsx: -0.3, lsz: 0.75, lex: -1.9,
    rsx: -1.5, rsz: 0.05, rex: -1.3,
    llx: -0.25, lkx: 0.35, rlx: 0.25, rkx: 0.4,
  }),
  flex: P({
    sx: -0.08, hx: -0.12,
    lsx: -0.2, lsz: 1.5, lex: -2.35, rsx: -0.2, rsz: 1.5, rex: -2.35,
    llx: -0.1, llz: 0.45, lkx: 0.15, rlx: 0.1, rlz: 0.45, rkx: 0.15,
  }),

  // ===== الهجمات: windup (تحضير) و strike (ضربة) =====
  jab_w: P({ sy: 0.1, lsx: -0.95, lex: -2.1 }),
  jab_s: P({ sy: -0.28, sx: 0.2, lsx: -1.52, lsz: 0.03, lex: -0.12, hx: 0.05, llx: -0.5, rlx: 0.38 }),

  cross_w: P({ sy: 0.35, rsx: -0.5, rex: -2.3, rsz: 0.2, hry: -0.15 }),
  cross_s: P({ sy: 0.55, hry: 0.28, sx: 0.22, rsx: -1.52, rsz: 0.03, rex: -0.1, llx: -0.5, rlx: 0.5, rkx: 0.5, lsx: -0.8, lex: -1.9 }),

  hook_w: P({ sy: 0.55, lsx: -0.9, lsz: 1.25, lex: -1.5 }),
  hook_s: P({ sy: -0.75, sx: 0.2, lsx: -1.4, lsz: 0.45, lex: -1.7, hry: -0.25, llx: -0.5, rlx: 0.45 }),

  frontkick_w: P({ sx: 0.05, rlx: -0.35, rkx: 1.6, lkx: 0.7, lsx: -0.9, lsz: 0.3 }),
  frontkick_s: P({ sx: -0.3, rlx: -1.5, rkx: 0.08, llx: 0.0, lkx: 0.32, lsx: -0.5, lsz: 0.6, lex: -1.3, rsx: -0.4, rsz: 0.6, rex: -1.2, hipY: 0 }),

  highkick_w: P({ rlx: -0.8, rkx: 1.9, lkx: 0.6, sx: 0.0 }),
  highkick_s: P({ sx: -0.55, sz: -0.1, rlx: -1.85, rkx: 0.05, llx: 0.05, lkx: 0.25, lsx: -0.3, lsz: 0.9, lex: -0.9, rsx: -0.3, rsz: 0.9, rex: -0.9 }),

  roundhouse_w: P({ sx: 0.0, rlx: -0.5, rlz: 0.9, rkx: 1.7, lkx: 0.6, sz: 0.1, hry: -0.4 }),
  roundhouse_s: P({ sx: -0.15, sz: -0.4, hry: 0.75, rlx: -1.25, rlz: 0.5, rkx: 0.2, llx: 0.05, lkx: 0.3, lsx: -0.4, lsz: 1.1, lex: -0.8, rsx: -0.4, rsz: 1.0, rex: -0.9 }),

  smash_w: P({ sx: -0.5, hx: -0.2, lsx: -2.95, lsz: 0.25, lex: -0.35, rsx: -2.95, rsz: 0.25, rex: -0.35, llx: -0.3, lkx: 0.95, rlx: 0.3, rkx: 0.95 }),
  smash_s: P({ sx: 0.85, hx: 0.25, lsx: -1.05, lsz: 0.12, lex: -0.15, rsx: -1.05, rsz: 0.12, rex: -0.15, llx: -0.75, lkx: 1.0, rlx: 0.45, rkx: 1.0 }),

  jumpkick_w: P({ sx: 0.15, rlx: -0.6, rkx: 1.6, llx: -0.8, lkx: 1.4, lsx: -0.5, lsz: 0.6, lex: -1.2, rsx: -0.5, rsz: 0.6, rex: -1.2 }),
  jumpkick_s: P({ sx: -0.45, rlx: -1.55, rkx: 0.05, llx: -0.2, lkx: 1.3, lsx: -0.3, lsz: 1.0, lex: -0.6, rsx: -0.3, rsz: 1.0, rex: -0.6 }),

  divepunch_w: P({ sx: 0.2, lsx: -2.2, lex: -1.2, rsx: -2.2, rex: -1.2, llx: -0.6, lkx: 1.2, rlx: -0.2, rkx: 1.2 }),
  divepunch_s: P({ sx: 0.55, lsx: -1.6, lsz: 0.1, lex: -0.05, rsx: -1.6, rsz: 0.1, rex: -0.05, llx: -0.3, lkx: 0.6, rlx: 0.2, rkx: 0.6 }),

  backfist_w: P({ hry: -0.7, sy: -0.65, sx: 0.15, rsx: -0.9, rsz: -0.1, rex: -2.1, lsx: -0.7, lex: -1.7, llx: -0.35, rlx: 0.35 }),
  backfist_s: P({ hry: 0.85, sy: 0.75, sx: 0.18, rsx: -1.5, rsz: 0.85, rex: -0.1, lsx: -0.5, lsz: 0.4, lex: -1.4, llx: -0.5, rlx: 0.45 }),

  uppercut_w: P({ hipY: -0.06, sx: 0.42, sy: 0.4, hry: -0.25, rsx: 0.25, rsz: 0.15, rex: -1.85, llx: -0.5, lkx: 1.05, rlx: 0.45, rkx: 1.05 }),
  uppercut_s: P({ hipY: 0.04, sx: -0.25, sy: -0.45, hry: 0.3, hx: -0.2, rsx: -2.55, rsz: 0.08, rex: -0.35, lsx: -0.55, lex: -1.8, llx: -0.2, lkx: 0.3, rlx: 0.25, rkx: 0.3 }),

  knee_w: P({ sx: 0.2, rlx: 0.35, rkx: 0.7, lsx: -1.1, lex: -1.5, rsx: -1.1, rex: -1.5 }),
  knee_s: P({ sx: 0.28, rlx: -1.45, rkx: 2.05, llx: 0.05, lkx: 0.35, lsx: -0.8, lsz: 0.3, lex: -1.8, rsx: -0.8, rsz: 0.3, rex: -1.8 }),

  spinkick_w: P({ hry: -1.2, sy: -0.5, sx: 0.1, rlx: -0.35, rkx: 1.5, lkx: 0.65, lsx: -0.5, lsz: 0.8, rsx: -0.5, rsz: 0.8 }),
  spinkick_s: P({ hry: 1.15, sy: 0.55, sx: -0.22, sz: -0.35, rlx: -1.45, rlz: 0.45, rkx: 0.08, llx: 0.1, lkx: 0.25, lsx: -0.35, lsz: 1.1, lex: -0.6, rsx: -0.35, rsz: 1.1, rex: -0.6 }),

  sweep_w: P({ hipY: -0.05, sx: 0.35, hry: -0.5, rlx: -0.25, rkx: 1.5, llx: -0.5, lkx: 1.25 }),
  sweep_s: P({ hipY: -0.14, sx: 0.48, sz: -0.28, hry: 0.85, rlx: -1.25, rlz: 0.75, rkx: 0.1, llx: -0.55, lkx: 1.55, lsx: -0.9, lsz: 0.5, lex: -0.9, rsx: -0.2, rsz: 0.9, rex: -0.8 }),
};

export function lerpPose(out: Pose, target: Pose, k: number): void {
  for (const key of POSE_KEYS) out[key] += (target[key] - out[key]) * k;
}

export function blendPose(out: Pose, a: Pose, b: Pose, t: number): void {
  const k = Math.max(0, Math.min(1, t));
  for (const key of POSE_KEYS) out[key] = a[key] + (b[key] - a[key]) * k;
}
