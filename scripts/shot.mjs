// Screenshot helper for layout review (uses the installed Chrome, no browser download).
//
//   node scripts/shot.mjs <name> [--size 1280x720] [--url http://localhost:5199]
//                         [--steps "wait:800,click:320x180,key:Enter,wait:500"]
//
// Clicks use base coordinates (640x360); they are mapped onto the canvas box.
// Output: docs/previews/shots/<name>_<width>x<height>.png
import { chromium } from "@playwright/test";
import fs from "fs";

const args = process.argv.slice(2);
const name = args[0] ?? "shot";
const opt = (flag, fallback) => {
  const i = args.indexOf(flag);
  return i >= 0 ? args[i + 1] : fallback;
};
const [w, h] = opt("--size", "1280x720").split("x").map(Number);
const url = opt("--url", "http://localhost:5199");
const steps = opt("--steps", "wait:1500").split(",").filter(Boolean);

fs.mkdirSync("docs/previews/shots", { recursive: true });
const browser = await chromium.launch({ channel: "chrome", headless: true });
const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
const logs = [];
page.on("console", (m) => {
  if (m.type() === "error" || m.type() === "warning") logs.push(`[${m.type()}] ${m.text()}`);
});
page.on("pageerror", (e) => logs.push(`[pageerror] ${e.stack ?? e.message}`));
await page.goto(url);

for (const s of steps) {
  const [kind, val] = s.split(":");
  if (kind === "wait") await page.waitForTimeout(Number(val));
  else if (kind === "key") await page.keyboard.press(val);
  else if (kind === "case") {
    // Dev only: jump to patient N (0-based) via window.__clinic.
    const id = await page.evaluate((n) => window.__clinic?.jumpToCase(Number(n)), val);
    console.log(`case ${val}: ${id}`);
  } else if (kind === "scene") {
    // scene:Name or scene:Name.flag (flag becomes {flag:true}), dev only.
    const [name, flag] = val.split(".");
    await page.evaluate(([n, f]) => window.__clinic?.startScene(n, f ? { [f]: true } : undefined), [name, flag]);
  } else if (kind === "finish") {
    await page.evaluate((r) => window.__clinic?.finishCurrent(r), val);
  } else if (kind === "ending") {
    await page.evaluate((d) => window.__clinic?.jumpToEnding(d === "dawn"), val);
  } else if (kind === "report") {
    await page.evaluate(() => window.__clinic?.jumpToReport());
    console.log("report");
  } else if (kind === "drag") {
    // drag:x1xy1>x2xy2 in base coordinates, e.g. drag:360x86>480x150
    const [from, to] = val.split(">");
    const box = await page.locator("canvas").boundingBox();
    if (!box) throw new Error("no canvas");
    const pt = (s) => {
      const [bx, by] = s.split("x").map(Number);
      return [box.x + (bx / 640) * box.width, box.y + (by / 360) * box.height];
    };
    const [x1, y1] = pt(from);
    const [x2, y2] = pt(to);
    await page.mouse.move(x1, y1);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(x1 + ((x2 - x1) * i) / 8, y1 + ((y2 - y1) * i) / 8);
    await page.mouse.up();
  }
  else if (kind === "click") {
    const [bx, by] = val.split("x").map(Number);
    const box = await page.locator("canvas").boundingBox();
    if (!box) throw new Error("no canvas");
    await page.mouse.click(box.x + (bx / 640) * box.width, box.y + (by / 360) * box.height);
  }
}

const out = `docs/previews/shots/${name}_${w}x${h}.png`;
await page.screenshot({ path: out });
const box = await page.locator("canvas").boundingBox();
console.log(`wrote ${out}; canvas box ${JSON.stringify(box)}`);
for (const l of logs.slice(0, 12)) console.log(l);
await browser.close();
