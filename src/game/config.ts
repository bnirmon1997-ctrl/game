// الإعدادات المركزية للعبة: الشخصيات، الهجمات، وجدول الكومبو.

export type CharId = "habibo" | "sanad";
export type Button = "P" | "K" | "H";
export type Difficulty = "easy" | "normal" | "hard";

export const ARENA_RADIUS = 6.2;
export const GRAVITY = -24;
export const ROUND_TIME = 60;
export const ROUNDS_TO_WIN = 2;

export interface CharStats {
  id: CharId;
  nameAr: string;
  nameEn: string;
  titleAr: string;
  descAr: string;
  height: number; // الطول الكلي (م)
  radius: number; // نصف قطر كبسولة التصادم
  density: number;
  maxHealth: number;
  walkSpeed: number;
  jumpSpeed: number;
  damageMul: number;
  attackSpeed: number; // مضاعف سرعة الهجوم
  reachMul: number;
  sizeMul: number; // حجم كرة الإصابة
  knockResist: number;
  display: { power: number; speed: number; defense: number; range: number };
  voice: { pitch: number; rate: number };
  ai: { aggression: number; strafe: number; jumpiness: number };
}

export const CHARACTERS: Record<CharId, CharStats> = {
  habibo: {
    id: "habibo",
    nameAr: "حبيبو حكيم",
    nameEn: "HABIBO HAKIM",
    titleAr: "المقاتل المحترف",
    descAr: "رجل قوي وعضلي. ضرباته ثقيلة ومدى ذراعيه طويل، لكنه أبطأ في الحركة.",
    height: 1.95,
    radius: 0.36,
    density: 2.2,
    maxHealth: 130,
    walkSpeed: 3.7,
    jumpSpeed: 9,
    damageMul: 1.2,
    attackSpeed: 1.0,
    reachMul: 1.0,
    sizeMul: 1.0,
    knockResist: 1.6,
    display: { power: 9, speed: 4, defense: 8, range: 9 },
    voice: { pitch: 0.55, rate: 0.9 },
    ai: { aggression: 0.8, strafe: 0.25, jumpiness: 0.05 },
  },
  sanad: {
    id: "sanad",
    nameAr: "سند البقالي",
    nameEn: "SANAD AL BAQQALI",
    titleAr: "الصغير المشاكس",
    descAr: "طفل صغير سريع ومشاكس. يصعب إصابته ويراوغ ببراعة، لكن ضرباته أخف ومداه أقصر.",
    height: 1.12,
    radius: 0.27,
    density: 1.0,
    maxHealth: 95,
    walkSpeed: 5.6,
    jumpSpeed: 10,
    damageMul: 1.0,
    attackSpeed: 1.35,
    reachMul: 0.72,
    sizeMul: 0.75,
    knockResist: 0.8,
    display: { power: 5, speed: 10, defense: 4, range: 4 },
    voice: { pitch: 1.9, rate: 1.15 },
    ai: { aggression: 0.7, strafe: 0.6, jumpiness: 0.25 },
  },
};

export interface AttackDef {
  id: string;
  anim: string;
  button: Button;
  startup: number;
  active: number;
  recover: number;
  damage: number;
  reach: number;
  radius: number;
  height: number; // ارتفاع الإصابة كنسبة من طول المهاجم
  hitstun: number;
  blockstun: number;
  knockback: number;
  knockdown?: boolean;
  lunge?: number;
  air?: boolean;
  sfx: "punch" | "kick" | "heavy";
  chain: Partial<Record<Button, string>>;
}

const A = (d: AttackDef) => d;

export const ATTACKS: Record<string, AttackDef> = {
  jab: A({ id: "jab", anim: "jab", button: "P", startup: 0.07, active: 0.07, recover: 0.17, damage: 5, reach: 0.92, radius: 0.29, height: 0.66, hitstun: 0.42, blockstun: 0.2, knockback: 1.5, lunge: 1.3, sfx: "punch", chain: { P: "cross", K: "frontkick", H: "uppercut" } }),
  cross: A({ id: "cross", anim: "cross", button: "P", startup: 0.09, active: 0.07, recover: 0.21, damage: 7, reach: 1.02, radius: 0.3, height: 0.65, hitstun: 0.44, blockstun: 0.22, knockback: 2.4, lunge: 1.7, sfx: "punch", chain: { P: "hook", K: "highkick", H: "uppercut" } }),
  hook: A({ id: "hook", anim: "hook", button: "P", startup: 0.12, active: 0.08, recover: 0.27, damage: 9, reach: 1.08, radius: 0.33, height: 0.68, hitstun: 0.48, blockstun: 0.25, knockback: 3.4, lunge: 1.6, sfx: "punch", chain: { K: "roundhouse", H: "uppercut", P: "backfist" } }),
  backfist: A({ id: "backfist", anim: "backfist", button: "P", startup: 0.11, active: 0.08, recover: 0.26, damage: 10, reach: 1.12, radius: 0.32, height: 0.72, hitstun: 0.5, blockstun: 0.26, knockback: 4.5, lunge: 2.0, sfx: "punch", chain: { K: "spinkick" } }),
  uppercut: A({ id: "uppercut", anim: "uppercut", button: "H", startup: 0.15, active: 0.09, recover: 0.36, damage: 14, reach: 1.05, radius: 0.36, height: 0.76, hitstun: 0.62, blockstun: 0.3, knockback: 5.8, knockdown: true, lunge: 2.1, sfx: "heavy", chain: {} }),
  frontkick: A({ id: "frontkick", anim: "frontkick", button: "K", startup: 0.11, active: 0.08, recover: 0.24, damage: 8, reach: 1.25, radius: 0.29, height: 0.5, hitstun: 0.44, blockstun: 0.22, knockback: 3.0, lunge: 1.5, sfx: "kick", chain: { P: "knee", K: "highkick", H: "sweep" } }),
  knee: A({ id: "knee", anim: "knee", button: "P", startup: 0.09, active: 0.07, recover: 0.22, damage: 9, reach: 0.96, radius: 0.32, height: 0.55, hitstun: 0.46, blockstun: 0.24, knockback: 2.8, lunge: 2.2, sfx: "kick", chain: { P: "backfist", K: "spinkick", H: "uppercut" } }),
  highkick: A({ id: "highkick", anim: "highkick", button: "K", startup: 0.13, active: 0.09, recover: 0.3, damage: 10, reach: 1.32, radius: 0.31, height: 0.76, hitstun: 0.48, blockstun: 0.25, knockback: 4.0, lunge: 1.3, sfx: "kick", chain: { K: "roundhouse", P: "backfist", H: "sweep" } }),
  spinkick: A({ id: "spinkick", anim: "spinkick", button: "K", startup: 0.15, active: 0.1, recover: 0.38, damage: 13, reach: 1.38, radius: 0.35, height: 0.68, hitstun: 0.58, blockstun: 0.3, knockback: 6.2, knockdown: true, lunge: 2.2, sfx: "heavy", chain: {} }),
  sweep: A({ id: "sweep", anim: "sweep", button: "H", startup: 0.16, active: 0.1, recover: 0.38, damage: 12, reach: 1.32, radius: 0.35, height: 0.22, hitstun: 0.6, blockstun: 0.28, knockback: 4.2, knockdown: true, lunge: 1.8, sfx: "kick", chain: {} }),
  roundhouse: A({ id: "roundhouse", anim: "roundhouse", button: "K", startup: 0.16, active: 0.1, recover: 0.4, damage: 14, reach: 1.36, radius: 0.35, height: 0.7, hitstun: 0.6, blockstun: 0.3, knockback: 6.8, knockdown: true, lunge: 1.5, sfx: "heavy", chain: {} }),
  smash: A({ id: "smash", anim: "smash", button: "H", startup: 0.28, active: 0.1, recover: 0.44, damage: 16, reach: 1.18, radius: 0.42, height: 0.6, hitstun: 0.62, blockstun: 0.35, knockback: 7.2, knockdown: true, lunge: 3.1, sfx: "heavy", chain: {} }),
  jumpkick: A({ id: "jumpkick", anim: "jumpkick", button: "K", startup: 0.05, active: 0.42, recover: 0.12, damage: 9, reach: 1.18, radius: 0.31, height: 0.42, hitstun: 0.42, blockstun: 0.22, knockback: 3.6, air: true, sfx: "kick", chain: {} }),
  divepunch: A({ id: "divepunch", anim: "divepunch", button: "P", startup: 0.05, active: 0.42, recover: 0.12, damage: 7, reach: 1.04, radius: 0.31, height: 0.5, hitstun: 0.4, blockstun: 0.2, knockback: 2.6, air: true, sfx: "punch", chain: {} }),
  airslam: A({ id: "airslam", anim: "smash", button: "H", startup: 0.08, active: 0.42, recover: 0.18, damage: 13, reach: 1.15, radius: 0.38, height: 0.45, hitstun: 0.55, blockstun: 0.3, knockback: 5.5, knockdown: true, air: true, sfx: "heavy", chain: {} }),
};

export const FRESH_ATTACK: Record<Button, string> = { P: "jab", K: "frontkick", H: "smash" };
export const AIR_ATTACK: Record<Button, string> = { P: "divepunch", K: "jumpkick", H: "airslam" };

export const DIFFICULTY: Record<Difficulty, { react: number; block: number; dodge: number; aggression: number; think: number; labelAr: string }> = {
  easy: { react: 0.45, block: 0.2, dodge: 0.08, aggression: 0.5, think: 0.4, labelAr: "سهل" },
  normal: { react: 0.28, block: 0.42, dodge: 0.2, aggression: 0.75, think: 0.26, labelAr: "متوسط" },
  hard: { react: 0.14, block: 0.7, dodge: 0.32, aggression: 0.95, think: 0.15, labelAr: "صعب" },
};

// ===== الحوارات بالدارجة المغربية =====
export const LINES: Record<CharId, Record<string, string[]>> = {
  habibo: {
    intro: ["أنا هو حبيبو حكيم... اللي جا قدّامي يطير!", "يالله آ الصغير، ورّيني حنة يديك!", "اليوم غادي تشوف اللعب ديال بصح!"],
    attack: ["هاك هادي!", "شدّ عندك!", "غير التسخين هذا!", "طير من قدّامي!", "هاااا!"],
    hurt: ["أووه!", "واااع، ضربة زوينة!", "آي!", "يا لطيف!"],
    block: ["ما دوزش!", "ضعيفة بزاف!", "والو ما كاين!"],
    taunt: ["يالله، زيد ورّيني شنو عندك!", "واش هذا هو جهدك؟", "راك غير كاتلعب!"],
    win: ["قلت ليكم... حبيبو حكيم ما كيتقهرش!", "بصحتك، المرة الجاية تدرّب مزيان!"],
    lose: ["واش من نيتك... غلبني دري صغير؟!", "أويلي... هذا الشي ماشي معقول!"],
  },
  sanad: {
    intro: ["أنا سند البقالي... غادي نورّيك!", "هيهيهي، ما تقدرش تشدّني!", "سمّي الله، راه البقالي جاي!"],
    attack: ["هاك من عند سند!", "ضربة بقالية!", "سير على الله!", "ياااا!"],
    hurt: ["أويلي لا!", "آي آي آي!", "حشومة عليك، كاتقصح!"],
    block: ["ما قصتينيش!", "هههه، فاتت عليك!", "والو!"],
    taunt: ["ما تقدرش تشدّني!", "أنا خفّ من الريح!", "فين غادي آ عمّي حبيبو؟"],
    win: ["ربحت! الكريدي اليوم على حبيبو!", "البقالي ديما فالصدارة!"],
    lose: ["هذا ظلم! غادي نقولها لمّي!", "واخا عليك آ حبيبو، نتلاقاو!"],
  },
};
