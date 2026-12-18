// إدخال لوحة المفاتيح (ويندوز): حالة الضغط المستمر + ضغطات الإطار الحالي.
export class InputManager {
  private held = new Set<string>();
  private pressedFrame = new Set<string>();
  onPause?: () => void;

  private down = (e: KeyboardEvent) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Tab"].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    this.held.add(e.code);
    this.pressedFrame.add(e.code);
    if (e.code === "Escape" || e.code === "KeyP") this.onPause?.();
  };
  private up = (e: KeyboardEvent) => {
    this.held.delete(e.code);
  };
  private blur = () => this.held.clear();

  constructor() {
    window.addEventListener("keydown", this.down);
    window.addEventListener("keyup", this.up);
    window.addEventListener("blur", this.blur);
  }

  isHeld(...codes: string[]) {
    return codes.some((c) => this.held.has(c));
  }
  wasPressed(...codes: string[]) {
    return codes.some((c) => this.pressedFrame.has(c));
  }
  endFrame() {
    this.pressedFrame.clear();
  }
  // للاختبار الآلي والأزرار على الشاشة
  simulate(code: string, down: boolean) {
    if (down) {
      this.held.add(code);
      this.pressedFrame.add(code);
    } else this.held.delete(code);
  }
  dispose() {
    window.removeEventListener("keydown", this.down);
    window.removeEventListener("keyup", this.up);
    window.removeEventListener("blur", this.blur);
  }
}

export const KEYS = {
  left: ["KeyA", "ArrowLeft"],
  right: ["KeyD", "ArrowRight"],
  up: ["KeyW", "ArrowUp"], // اقتراب نحو عمق الحلبة (بعيداً عن الكاميرا)
  down: ["KeyS", "ArrowDown"],
  punch: ["KeyJ"],
  kick: ["KeyK"],
  heavy: ["KeyU", "KeyI"],
  jump: ["Space"],
  block: ["ShiftLeft", "ShiftRight", "KeyO"],
  dodge: ["KeyL"],
  taunt: ["KeyT"],
};
