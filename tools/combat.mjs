import { chromium } from "playwright";
import { pathToFileURL } from "url";
import path from "path";
import fs from "fs";
fs.mkdirSync("tools/out", { recursive: true });
const url = pathToFileURL(path.resolve("dist/index.html")).href;
const b = await chromium.launch({ args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on("console", (m) => { if (["error","warning"].includes(m.type())) errors.push(`[${m.type()}] ${m.text()}`); });
p.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`));
const player = process.argv[2] || "habibo";
await p.goto(url);
await p.waitForTimeout(800);
await p.click('[data-testid="start-btn"]');
await p.click(`[data-testid="pick-${player}"]`);
await p.click('[data-testid="diff-easy"]');
await p.click('[data-testid="confirm-btn"]');
await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
// أوقف الحلقة التلقائية وقدّم يدوياً
await p.evaluate(() => { window.__game.frozen = true; });
const R = async (fn, arg) => p.evaluate(fn, arg);
const adv = (s) => R((s) => window.__game.advance(s), s);
const D = () => R(() => window.__game.debug());
const press = (c, d) => R(([c, d]) => window.__game.press(c, d), [c, d]);
const tap = async (c, wait = 0.05) => { await press(c, true); await adv(1 / 60); await press(c, false); await adv(wait); };
const shot = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: `tools/out/${n}.png` }); };
const log = async (t) => console.log(t, JSON.stringify(await D()));

await adv(3);
await log("start fight:");
// اقترب من الخصم (نوقف الذكاء الاصطناعي الهجومي بمنع التحديث: نضبط hp الخصم فقط للمراقبة)
await press("KeyD", true);
await R(() => window.__game.advance(3, () => { const d = window.__game.debug(); return Math.abs(d.p2.pos[0]-d.p1.pos[0]) < 1.25; }));
await press("KeyD", false);
await log("approached:");
const hp0 = (await D()).p2.hp;
// كومبو: J J J K
await tap("KeyJ", 0.05); await adv(0.12);
await shot("20-jab");
await tap("KeyJ", 0.05); await adv(0.1);
await tap("KeyJ", 0.05); await adv(0.1);
await tap("KeyK", 0.0); await adv(0.2);
await shot("21-combo-kick");
await log("after combo J J J K:");
console.log("damage dealt to P2:", hp0 - (await D()).p2.hp);
await adv(2.5);
// الدفاع: ثبّت الدفاع ودع الذكاء الاصطناعي يهاجم
await press("ShiftLeft", true);
const hpb = (await D()).p1.hp;
await adv(4);
await shot("22-block");
await press("ShiftLeft", false);
await log("blocked 4s (hp before " + hpb + "):");
// قفز
await tap("Space", 0.0); await adv(0.3); await shot("23-jump");
await tap("KeyK", 0.0); await adv(0.15); await shot("24-jumpkick");
await adv(1);
await tap("KeyU", 0.0); await adv(0.3); await shot("25-heavy");
await adv(1);
await tap("KeyL", 0.0); await adv(0.12); await shot("26-dodge");
await adv(1);
await tap("KeyT", 0.0); await adv(0.5); await shot("27-taunt");
await log("end:");
console.log("ERRORS:", errors.length ? "\n" + errors.join("\n") : "none");
await b.close();
