import { CharId } from "../config";
import { FighterRig, HumanoidRig, HumanoidSpec } from "./humanoid";

/**
 * نظام تحميل الشخصيات.
 * - يعمل بشكل غير متزامن (async) ويخزّن النتائج مؤقتاً (cache) كي لا تُبنى المواصفات مرتين.
 * - لكل شخصية "مصنّع" (factory) مسجّل. حالياً المصنّعات تبني نماذج مؤقتة إجرائية بـ Three.js
 *   (لم تُستخدم نماذج GLB خارجية: لا يوجد نموذج متحرك مجاني بترخيص مناسب لكلا الشخصيتين).
 * - لاستبدالها لاحقاً بنموذج GLB مرخّص: سجّل مصنّعاً جديداً عبر CharacterLoader.register(id, factory)
 *   يعيد كائناً يحقق واجهة FighterRig.
 */
export type RigFactory = () => Promise<FighterRig> | FighterRig;

const SPECS: Record<CharId, HumanoidSpec> = {
  habibo: {
    style: "habibo",
    legUpper: 0.5, legLower: 0.46, footH: 0.09, footL: 0.3, footW: 0.1,
    torso: 0.58, neck: 0.07, headR: 0.125,
    shoulderW: 0.3, hipW: 0.12,
    armUpper: 0.34, armLower: 0.33,
    thighR: 0.095, shinR: 0.07, upperArmR: 0.087, foreArmR: 0.068, handR: 0.092,
    waistR: 0.2, chestW: 0.34, chestH: 0.22, chestD: 0.2,
    skin: 0xc68a5c, shirt: 0x1b1b1f, pants: 0x2d3b2a, shoes: 0x111111, hair: 0x120d0a, glove: 0xc81e1e, accent: 0xc81e1e,
  },
  sanad: {
    style: "sanad",
    legUpper: 0.19, legLower: 0.18, footH: 0.06, footL: 0.2, footW: 0.075,
    torso: 0.27, neck: 0.03, headR: 0.17,
    shoulderW: 0.14, hipW: 0.065,
    armUpper: 0.15, armLower: 0.15,
    thighR: 0.052, shinR: 0.037, upperArmR: 0.04, foreArmR: 0.034, handR: 0.06,
    waistR: 0.11, chestW: 0.15, chestH: 0.12, chestD: 0.105,
    skin: 0xf1b790, shirt: 0xf2f2f2, pants: 0x2f6fd1, shoes: 0xd93a2b, hair: 0x2a1a10, glove: 0x2d7de0, accent: 0xff8a1f,
  },
};

export class CharacterLoader {
  private static factories = new Map<CharId, RigFactory>();
  private static specCache = new Map<CharId, HumanoidSpec>();

  static register(id: CharId, factory: RigFactory) {
    this.factories.set(id, factory);
  }

  static async load(id: CharId): Promise<FighterRig> {
    const custom = this.factories.get(id);
    if (custom) return await custom();
    // مصنّع افتراضي: نموذج إجرائي مؤقت
    await Promise.resolve();
    let spec = this.specCache.get(id);
    if (!spec) {
      spec = SPECS[id];
      this.specCache.set(id, spec);
    }
    return new HumanoidRig(spec);
  }

  static async loadAll(ids: CharId[]): Promise<FighterRig[]> {
    return Promise.all(ids.map((i) => this.load(i)));
  }
}
