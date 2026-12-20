// Visual bench: screenshot key pages at 4 viewports and flag layout problems.
// Usage: cd visualbench && bun install && BASE=http://127.0.0.1:8899 bun run.ts [filter]
// BASE defaults to the local dev server; point it at https://www.addictingwordgames.com for prod.
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://127.0.0.1:8899";
const OUT = join(import.meta.dir, "shots");
const ALL = [
  "/", "/games", "/blog",
  "/wordle", "/word-jumble", "/word-phzzle", "/typing-game", "/typing-tower-defense", "/word-search",
  "/gravity-words", "/typing-race", "/word-reactor", "/word-detective", "/speed-speller", "/word-duel",
  "/word-evolution", "/syllable-shuffle", "/word-ring", "/grid-blitz", "/cipher-break",
  "/lifeline-hangman", "/vowel-vault",
];
const filter = process.argv[2];
const PAGES = filter ? ALL.filter((p) => p.includes(filter)) : ALL;
const VIEWPORTS = [
  { name: "phone-se", width: 320, height: 568, mobile: true },
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "tablet", width: 820, height: 1180, mobile: true },
  { name: "desktop", width: 1366, height: 800, mobile: false },
];
const vpFilter = process.env.VP;

await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
const problems: string[] = [];

for (const vp of VIEWPORTS.filter((v) => !vpFilter || v.name === vpFilter)) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile, deviceScaleFactor: 1 });
  // keep third-party noise (analytics/ads) out of the bench
  await ctx.route(/twohelixes\.com|googlesyndication|googletagmanager|doubleclick/, (r) => r.abort());
  for (const path of PAGES) {
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => { if (r.status() >= 400 && r.url().startsWith(BASE)) errors.push(`${r.status()} ${r.url()}`); });
    const t0 = Date.now();
    try {
      await page.goto(BASE + path, { waitUntil: "load", timeout: 30000 });
    } catch (e) {
      problems.push(`${vp.name} ${path}: load failed ${e}`);
      await page.close();
      continue;
    }
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(600);
    const r = await page.evaluate((mobile) => {
      const de = document.documentElement;
      const small: string[] = [];
      if (mobile) {
        for (const el of document.querySelectorAll<HTMLElement>("a, button, input:not([type=checkbox]):not([type=radio]), select")) {
          const b = el.getBoundingClientRect();
          if (!b.width || !b.height || getComputedStyle(el).visibility === "hidden") continue;
          if (el.closest("p, li, footer, nav") && el.tagName === "A") continue;
          if (b.height < 32 || b.width < 32) small.push(`${el.tagName.toLowerCase()}:${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 20)} ${Math.round(b.width)}x${Math.round(b.height)}`);
        }
      }
      const broken = [...document.images].filter((i) => i.complete && !i.naturalWidth).map((i) => i.src);
      return { overflow: de.scrollWidth - de.clientWidth, small, broken, height: de.scrollHeight };
    }, vp.mobile);
    const tag = `${vp.name} ${path}`;
    if (r.overflow > 0) problems.push(`${tag}: horizontal overflow ${r.overflow}px`);
    if (r.broken.length) problems.push(`${tag}: broken images ${r.broken.join(",")}`);
    if (r.small.length) problems.push(`${tag}: small tap targets (${r.small.length}) ${r.small.slice(0, 4).join("; ")}`);
    if (errors.length) problems.push(`${tag}: errors ${errors.slice(0, 3).join(" | ")}`);
    console.log(`${tag} load=${loadMs}ms h=${r.height}`);
    await page.screenshot({ path: join(OUT, `${vp.name}${path === "/" ? "_home" : path.replace(/\//g, "_")}.png`), fullPage: false });
    await page.close();
  }
  await ctx.close();
}
await browser.close();
console.log(`\n${problems.length} problems`);
for (const p of problems) console.log(" - " + p);
