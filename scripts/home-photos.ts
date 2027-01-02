/**
 * Lighter photos for the home page. Run after `npm run fixes`; running it twice changes nothing more.
 *
 *   npm run home-photos
 *
 * The same pictures as WebP files, and phones get a part cut to what they show. The first photo was a PNG of 3 MB
 * that the browser found only after the stylesheets; the page now names it early.
 *
 * On phones these sections are at least 700 (first photo) and 200 pixels high, so up to PHONE pixels wide a cut part
 * holds everything a section shows, at the same scale and in the same place. The first photo keeps its full height,
 * so it is as sharp as before; the other two have three pixels for each pixel of the layout.
 *
 * To change a photo, delete its new files in public/wp-content/uploads and run this again.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import sharp, { type Sharp } from "sharp";

const PHONE = 480;
const SITE = "https://cieloarlington.com";
const UPLOADS = "/wp-content/uploads";
const ROOT = new URL("..", import.meta.url).pathname;
const FIRST = {
  element: "07889e5",
  original: `${UPLOADS}/2026/08/cielo_hero_clean-scaled.png`,
  full: `${UPLOADS}/2026/08/cielo_hero_clean-scaled.webp`,
  phone: `${UPLOADS}/2026/08/cielo_hero_clean-phone.webp`,
};
const STRIPS = [
  { element: "4564ddc", original: `${UPLOADS}/2026/06/CMB_8764.webp`, phone: `${UPLOADS}/2026/06/CMB_8764-phone.webp` },
  { element: "7bc09ca", original: `${UPLOADS}/2026/06/CMB_8662.webp`, phone: `${UPLOADS}/2026/06/CMB_8662-phone.webp` },
];

async function photo(from: string, to: string, quality: number, cut: (s: Sharp) => Sharp) {
  const file = join(ROOT, "public", to);
  if (existsSync(file)) return;
  await cut(sharp(join(ROOT, "public", from)).removeAlpha()).webp({ quality, effort: 6, smartSubsample: true }).toFile(file);
  console.log(`photo ${to}`);
}
await photo(FIRST.original, FIRST.full, 88, (s) => s);
await photo(FIRST.original, FIRST.phone, 88, (s) => s.extract({ left: 824, top: 0, width: 912, height: 1312 }));
for (const s of STRIPS) await photo(s.original, s.phone, 70, (x) => x.resize(3 * PHONE, 1000, { fit: "cover" }));

/* The page's stylesheet */
const cssFile = join(ROOT, "public", UPLOADS, "elementor/css/post-371.css");
const MARK = "\n/* Phone photos: scripts/home-photos.ts */\n";
const rule = ({ element, phone }: { element: string; phone: string }) => {
  const el = `.elementor-371 .elementor-element.elementor-element-${element}`;
  return `${el}:not(.elementor-motion-effects-element-type-background), ${el} > .elementor-motion-effects-container > .elementor-motion-effects-layer{background-image:url("${phone}");}`;
};
const oldCss = readFileSync(cssFile, "utf8");
const css = `${oldCss.split(MARK)[0].replace(SITE + FIRST.original, FIRST.full)}${MARK}@media(max-width:${PHONE}px){${[FIRST, ...STRIPS].map(rule).join("")}}\n`;
if (!css.includes(`url("${FIRST.full}")`)) throw new Error("The first photo is not in post-371.css");
if (css !== oldCss) {
  writeFileSync(cssFile, css);
  console.log("stylesheet post-371.css");
}

/* The page's skeleton: the first photo named early, and a new address for the stylesheet, because browsers keep the old one for a month */
const shellsFile = join(ROOT, "lib/generated/shells.json");
const oldShells = readFileSync(shellsFile, "utf8");
const shells: Record<string, string> = JSON.parse(oldShells);
const version = createHash("sha1").update(css).digest("hex").slice(0, 10);
const STYLESHEET = /(\/css\/post-371\.css\?ver=)\w+/;
// After the viewport tag: before it, a phone takes itself for a wide screen and loads both files.
const VIEWPORT = /<meta name="viewport"[^>]*>/;
const preload = (href: string, media: string) => `\n\t<link rel="preload" as="image" href="${href}" media="${media}" fetchpriority="high">`;
const PRELOADS = preload(FIRST.phone, `(max-width:${PHONE}px)`) + preload(FIRST.full, `(min-width:${PHONE + 1}px)`);
let found = 0;
for (const [key, html] of Object.entries(shells)) {
  if (!STYLESHEET.test(html) || !VIEWPORT.test(html)) continue;
  found++;
  const next = html.replace(STYLESHEET, `$1${version}`);
  shells[key] = next.includes(PRELOADS) ? next : next.replace(VIEWPORT, (tag) => tag + PRELOADS);
}
if (found !== 1) throw new Error(`Expected one page skeleton with post-371.css, found ${found}`);
if (JSON.stringify(shells) !== oldShells) {
  writeFileSync(shellsFile, JSON.stringify(shells));
  console.log("home page skeleton");
}
