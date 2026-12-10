/**
 * Screenshot comparison: the live WordPress site against this site, every page at 1440px and 390px.
 *
 *   node scripts/shots.mjs <out-dir> [--clone=http://localhost:3000] [--live=https://cieloarlington.com] [--only=/gallery/]
 *
 * Both sides are shot the same way: the page is scrolled to the bottom so lazy images and lazy
 * backgrounds load, every image is waited for, animations and transitions are frozen, then a
 * full-page screenshot is taken. Third-party embeds draw differently on every load (Google map,
 * Tripleseat form, Elfsight reviews), so their iframes are hidden (their box stays) and the
 * Elfsight script is blocked on both sides. A page that differs is shot again (up to 3 times)
 * before the difference is reported, because a slow image or a dropped request is not a difference.
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const sharp = require("sharp");

const OUT = process.argv[2];
if (!OUT) throw new Error("Usage: node scripts/shots.mjs <out-dir>");
const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const CLONE = arg("clone", "http://localhost:3000");
const LIVE = arg("live", "https://cieloarlington.com");
const ONLY = arg("only", "");
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
mkdirSync(OUT, { recursive: true });

const ROOT = new URL("..", import.meta.url).pathname;
const seed = JSON.parse(readFileSync(join(ROOT, "content/seed.json"), "utf8"));
const paths = [...seed.filter((d) => (d._type === "page" || d._type === "archivePage") && d.path).map((d) => d.path), "/this-page-does-not-exist-xyz/"].filter((p) => !ONLY || p === ONLY);
const name = (p) => (p === "/" ? "home" : p.split("/").filter(Boolean).join("__"));

const FREEZE = `*,*::before,*::after{animation:none!important;transition:none!important;caret-color:transparent!important;scroll-behavior:auto!important}
iframe{visibility:hidden!important}
[class*="elfsight-app"]{display:none!important}`;

async function shoot(ctx, url) {
  const page = await ctx.newPage();
  await page.route(/elfsight|elfsightcdn/, (r) => r.abort());
  try {
    await page.goto(url, { waitUntil: "load", timeout: 90000 });
    await page.addStyleTag({ content: FREEZE });
    await page.evaluate(async () => {
      for (const img of document.querySelectorAll("img[loading=lazy]")) img.loading = "eager";
      for (let y = 0; y < document.documentElement.scrollHeight; y += 300) {
        window.scrollTo(0, y);
        await new Promise((r) => setTimeout(r, 100));
      }
      window.scrollTo(0, document.documentElement.scrollHeight);
      await new Promise((r) => setTimeout(r, 400));
    });
    await page.waitForLoadState("networkidle", { timeout: 30000 }).catch(() => {});
    const state = await page.evaluate(async () => {
      await Promise.all([...document.images].map((img) => (img.complete ? null : new Promise((r) => ((img.onload = r), (img.onerror = r), setTimeout(r, 15000))))));
      await document.fonts.ready;
      window.scrollTo(0, 0);
      await new Promise((r) => setTimeout(r, 500));
      const broken = [...document.images].filter((i) => i.currentSrc && !i.naturalWidth && !/\.svg/.test(i.currentSrc)).map((i) => i.currentSrc);
      // Gallery tiles are background images set by a script once they are in view.
      const tiles = [...document.querySelectorAll(".e-gallery-image")];
      return { broken, tiles: tiles.length, tilesLoaded: tiles.filter((t) => t.classList.contains("e-gallery-image-loaded")).length, height: document.documentElement.scrollHeight };
    });
    const png = await page.screenshot({ fullPage: true, animations: "disabled" });
    return { png, state };
  } finally {
    await page.close();
  }
}

/** Share of pixels that differ by more than a rounding step (anti-aliasing noise is under it). */
async function compare(a, b, diffFile) {
  const [ia, ib] = await Promise.all([sharp(a).ensureAlpha().raw().toBuffer({ resolveWithObject: true }), sharp(b).ensureAlpha().raw().toBuffer({ resolveWithObject: true })]);
  if (ia.info.width !== ib.info.width || ia.info.height !== ib.info.height) return { same: false, sizes: `${ia.info.width}x${ia.info.height} vs ${ib.info.width}x${ib.info.height}`, percent: 100 };
  const out = Buffer.alloc(ia.data.length);
  let diff = 0;
  for (let i = 0; i < ia.data.length; i += 4) {
    const d = Math.max(Math.abs(ia.data[i] - ib.data[i]), Math.abs(ia.data[i + 1] - ib.data[i + 1]), Math.abs(ia.data[i + 2] - ib.data[i + 2]));
    if (d > 8) {
      diff++;
      out[i] = 255;
      out[i + 3] = 255;
    } else {
      out[i] = out[i + 1] = out[i + 2] = ia.data[i] >> 2;
      out[i + 3] = 255;
    }
  }
  const total = ia.data.length / 4;
  if (diff && diffFile) await sharp(out, { raw: { width: ia.info.width, height: ia.info.height, channels: 4 } }).png().toFile(diffFile);
  return { same: diff === 0, pixels: diff, percent: (diff / total) * 100, sizes: `${ia.info.width}x${ia.info.height}` };
}

const browser = await chromium.launch();
const results = [];
for (const [width, height, mobile] of [[1440, 900, false], [390, 844, true]]) {
  const ctx = await browser.newContext({ userAgent: UA, viewport: { width, height }, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile });
  for (const p of paths) {
    let res, tries = 0, live, clone;
    for (; tries < 3; tries++) {
      try {
        live = await shoot(ctx, LIVE + p);
        clone = await shoot(ctx, CLONE + p);
      } catch (e) {
        res = { same: false, percent: 100, error: String(e).slice(0, 160) };
        continue;
      }
      const base = join(OUT, `${name(p)}-${width}`);
      res = await compare(live.png, clone.png, `${base}-diff.png`);
      const disturbed = live.state.broken.length || clone.state.broken.length || live.state.tilesLoaded !== live.state.tiles || clone.state.tilesLoaded !== clone.state.tiles;
      if (res.same && !disturbed) break;
      res.disturbed = disturbed ? { live: live.state, clone: clone.state } : undefined;
    }
    if (live && clone) {
      writeFileSync(join(OUT, `${name(p)}-${width}-live.png`), live.png);
      writeFileSync(join(OUT, `${name(p)}-${width}-clone.png`), clone.png);
    }
    const row = { path: p, width, shots: Math.min(tries + 1, 3), ...res };
    results.push(row);
    console.log(`${width}px ${p}: ${row.same ? "identical" : `${row.percent.toFixed(4)}% of pixels differ`} (${row.sizes || row.error}${row.shots > 1 ? `, shot ${row.shots} times` : ""})`);
  }
  await ctx.close();
}
await browser.close();
writeFileSync(join(OUT, "results.json"), JSON.stringify(results, null, 1));
const same = results.filter((r) => r.same).length;
console.log(`\n${same}/${results.length} screenshots identical`);
