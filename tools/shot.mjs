// اختبار آلي: يفتح dist/index.html في Chromium حقيقي، ويلتقط صوراً ويطبع الأخطاء.
import { chromium } from "playwright";
import { pathToFileURL } from "url";
import path from "path";

const url = pathToFileURL(path.resolve("dist/index.html")).href;
const out = (n) => `tools/out/${n}.png`;
import fs from "fs";
fs.mkdirSync("tools/out", { recursive: true });

const b = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist", "--allow-file-access-from-files"] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
p.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(`[${m.type()}] ${m.text()}`); });
p.on("pageerror", (e) => errors.push(`[pageerror] ${e.message}\n${e.stack}`));

const step = process.argv[2] || "all";
await p.goto(url);
await p.waitForTimeout(2500);
await p.screenshot({ path: out("1-menu") });
await p.click('[data-testid="start-btn"]');
await p.waitForTimeout(2000);
await p.screenshot({ path: out("2-select-habibo") });
await p.click('[data-testid="pick-sanad"]');
await p.waitForTimeout(1500);
await p.screenshot({ path: out("3-select-sanad") });
await p.click('[data-testid="pick-habibo"]');
await p.click('[data-testid="confirm-btn"]');
await p.waitForTimeout(1500);
await p.screenshot({ path: out("4-intro") });
await p.waitForTimeout(3000);
await p.screenshot({ path: out("5-fight") });
console.log("debug", JSON.stringify(await p.evaluate(() => window.__game?.debug())));
console.log("ERRORS:", errors.length ? "\n" + errors.join("\n") : "none");
await b.close();
