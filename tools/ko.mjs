import { chromium } from "playwright";
import { pathToFileURL } from "url";
import path from "path";
const url = pathToFileURL(path.resolve("dist/index.html")).href;
const b = await chromium.launch({ args: ["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on("console", (m) => { if (["error","warning"].includes(m.type())) errors.push(`[${m.type()}] ${m.text()}`); });
p.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}`));
await p.goto(url);
await p.waitForTimeout(800);
await p.click('[data-testid="start-btn"]');
await p.click('[data-testid="pick-sanad"]');
await p.click('[data-testid="diff-easy"]');
await p.click('[data-testid="confirm-btn"]');
await p.waitForFunction(() => window.__game, null, { timeout: 30000 });
await p.evaluate(() => { window.__game.frozen = true; });
const adv = (s) => p.evaluate((s) => window.__game.advance(s), s);
const D = () => p.evaluate(() => window.__game.debug());
const press = (c, d) => p.evaluate(([c, d]) => window.__game.press(c, d), [c, d]);
const shot = async (n) => { await p.waitForTimeout(700); await p.screenshot({ path: `tools/out/${n}.png` }); };

async function winRound(tag) {
  await p.evaluate(() => window.__game.advance(4, () => window.__game.debug().phase === "fight"));
  await p.evaluate(() => { window.__game.fighters[1].hp = 3; });
  // اقترب واضرب حتى KO
  for (let i = 0; i < 60; i++) {
    await p.evaluate(() => { const f = window.__game.fighters[0]; if (f.hp > 0) f.hp = f.stats.maxHealth; });
    const d = await D();
    if (d.phase !== "fight") break;
    const dx = d.p2.pos[0] - d.p1.pos[0], dz = d.p2.pos[2] - d.p1.pos[2];
    // الحركة في فضاء الكاميرا: نقرّب بحسب اتجاه الكاميرا (نجرب كل الاتجاهات حتى يقل البعد)
    const dist = Math.hypot(dx, dz);
    if (dist > 0.95) {
      const keys = ["KeyD", "KeyA", "KeyW", "KeyS"];
      let best = null;
      for (const k of keys) {
        await press(k, true); await adv(0.1); await press(k, false);
        const e = await D();
        const nd = Math.hypot(e.p2.pos[0] - e.p1.pos[0], e.p2.pos[2] - e.p1.pos[2]);
        if (nd < dist - 0.05) { best = k; break; }
      }
      if (best) { await press(best, true); await adv(0.35); await press(best, false); }
    } else {
      await press("KeyJ", true); await adv(1/60); await press("KeyJ", false); await adv(0.3);
    }
  }
  console.log(tag, "after attack:", JSON.stringify(await D()));
}
for (let r = 0; r < 4; r++) {
  await winRound("R" + (r + 1));
  if (r === 0) { await adv(1.0); await shot("30-ko-slowmo"); await adv(1.5); await shot("31-round-end"); }
  await adv(4); await adv(4);
  const d = await D(); console.log("after round", r + 1, d.phase, "round", d.round);
  if (d.phase === "matchEnd") break;
}
await shot("32-match-end");
console.log("rematch btn visible:", await p.locator('[data-testid="rematch-btn"]').isVisible());
// اختبار انتهاء الوقت في جولة جديدة
await p.click('[data-testid="rematch-btn"]');
await p.waitForFunction(() => window.__game && window.__game.debug().phase === "intro", null, { timeout: 30000 });
await p.evaluate(() => { window.__game.frozen = true; });
await adv(4);
await p.evaluate(() => { window.__game.timeLeft = 0.5; window.__game.fighters[1].hp = 20; });
await adv(1.5);
console.log("time up", JSON.stringify(await D()));
await shot("33-timeup");
console.log("ERRORS:", errors.length ? "\n" + errors.join("\n") : "none");
await b.close();
