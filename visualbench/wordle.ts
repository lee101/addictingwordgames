// Plays Infinite Wordle end to end at every viewport and screenshots each state.
// Usage: cd visualbench && BASE=http://127.0.0.1:8899 bun wordle.ts
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { chromium } from "playwright";

const BASE = process.env.BASE || "http://127.0.0.1:8899";
const OUT = join(import.meta.dir, "shots", "wordle");
const VIEWPORTS = [
  { name: "phone-se", width: 320, height: 568, mobile: true },
  { name: "phone", width: 390, height: 844, mobile: true },
  { name: "tablet", width: 820, height: 1180, mobile: true },
  { name: "desktop", width: 1366, height: 800, mobile: false },
];
await mkdir(OUT, { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
const fails: string[] = [];
const check = (ok: boolean, msg: string) => { if (!ok) fails.push(msg); };

for (const vp of VIEWPORTS) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, isMobile: vp.mobile, hasTouch: vp.mobile });
  await ctx.route(/twohelixes\.com|googlesyndication|googletagmanager/, (r) => r.abort());
  const page = await ctx.newPage();
  const errs: string[] = [];
  page.on("pageerror", (e) => errs.push(e.message));
  await page.goto(BASE + "/wordle", { waitUntil: "load" });
  await page.waitForSelector(".wd-row");
  const shot = (n: string) => page.screenshot({ path: join(OUT, `${vp.name}-${n}.png`) });
  await shot("1-start");

  // whole keyboard + board must be visible without scrolling on phones
  const fit = await page.evaluate(() => {
    const kb = document.getElementById("keyboard")!.getBoundingClientRect();
    const b = document.getElementById("board")!.getBoundingClientRect();
    const snd = document.querySelector(".kit-snd-btn")?.getBoundingClientRect();
    const keys = [...document.querySelectorAll(".wd-k")].map((k) => k.getBoundingClientRect());
    const overlap = snd ? keys.some((k) => !(k.right < snd.left || k.left > snd.right || k.bottom < snd.top || k.top > snd.bottom)) : false;
    return { kbBottom: kb.bottom, boardTop: b.top, vh: innerHeight, minKeyW: Math.min(...keys.map((k) => k.width)), keyH: keys[0].height, overflow: document.documentElement.scrollWidth - innerWidth, overlap };
  });
  check(fit.kbBottom <= fit.vh + 1, `${vp.name}: keyboard below the fold (${fit.kbBottom} > ${fit.vh})`);
  check(fit.overflow <= 0, `${vp.name}: horizontal overflow ${fit.overflow}`);
  check(!fit.overlap, `${vp.name}: sound button overlaps keyboard`);
  check(fit.minKeyW >= 24 && fit.keyH >= 44, `${vp.name}: keys too small ${fit.minKeyW}x${fit.keyH}`);

  // daily answer from the page so we can play a deterministic game
  const secret = await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem("awg:wordle:daily:" + Object.keys(localStorage).find((k) => k.startsWith("awg:wordle:daily:"))!.split(":").pop()) || "{}");
    return s.secret as string;
  });
  check(/^[a-z]{5}$/.test(secret || ""), `${vp.name}: no daily secret saved`);

  // invalid word -> shake, no row consumed
  for (const ch of "qzxjv") await page.click(`.wd-k[data-k="${ch}"]`);
  await page.click('.wd-k[data-k="Enter"]');
  await page.waitForTimeout(250);
  await shot("2-invalid");
  for (let i = 0; i < 5; i++) await page.click('.wd-k[data-k="Backspace"]');

  const guesses = ["crane", "light"].filter((g) => g !== secret);
  for (const g of guesses) {
    await page.keyboard.type(g);
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1900);
  }
  await shot("3-midgame");
  await page.keyboard.type(secret);
  await page.keyboard.press("Enter");
  await page.waitForTimeout(3600);
  await shot("4-won-dialog");
  const dlg = await page.$("dialog[open]");
  check(!!dlg, `${vp.name}: stats dialog did not open after win`);
  if (dlg) await page.click("dialog[open] .kit-dlg-x");
  await page.waitForTimeout(300);
  await shot("5-after");
  // reload keeps the finished daily
  await page.reload({ waitUntil: "load" });
  await page.waitForSelector(".wd-row");
  await page.waitForTimeout(300);
  const after = await page.evaluate(() => !document.getElementById("after")!.hidden);
  check(after, `${vp.name}: finished daily not restored after reload`);
  // unlimited
  await page.click("#tab-free");
  await page.waitForTimeout(200);
  await shot("6-unlimited");
  check(errs.length === 0, `${vp.name}: page errors ${errs.join(" | ")}`);
  await ctx.close();
}
await browser.close();
console.log(fails.length ? "FAIL\n - " + fails.join("\n - ") : "ALL OK");
process.exit(fails.length ? 1 : 0);
