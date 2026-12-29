// Lighter copies of the WordPress upload photos (TTR-5611: PageSpeed "make the images smaller"; the home banner was a 2.4 MB PNG).
// For every PNG or JPEG (and every WebP over 200 KB) under public/wp-content/uploads/ this writes <file>.webp next to it: the same picture and crop, at most
// 2048 px wide, WebP quality 75. A copy is kept only when it is at least 10% lighter. proxy.ts serves it at the original address
// to a browser that says it takes WebP (Vary: Accept), so the page HTML, the Elementor CSS and the CMS content stay as they are.
// Runs before every build (package.json). The list of copies is written to lib/site/webp-copies.json for proxy.ts.
// If anything fails, the list is written with the copies that exist (an empty list serves every original, as before).
import { readdir, stat, writeFile, unlink } from "node:fs/promises";
import { join, relative, sep } from "node:path";

const ROOT = new URL("../public/", import.meta.url).pathname;
const DIR = join(ROOT, "wp-content/uploads");
const OUT = new URL("../lib/site/webp-copies.json", import.meta.url).pathname;
const MAX_WIDTH = 2048, QUALITY = 75, MIN_SAVING = 0.1, HEAVY_WEBP = 200_000;

async function* walk(dir) {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else if (/\.(png|jpe?g|webp)$/i.test(e.name) && !/\.(png|jpe?g|webp)\.webp$/i.test(e.name)) yield p;
  }
}

const list = [];
let sharp = null;
try { sharp = (await import("sharp")).default; } catch (e) { console.warn(`webp-copies: sharp is not available (${e.message}); originals are served`); }
if (sharp) {
  for await (const file of walk(DIR)) {
    const out = `${file}.webp`;
    try {
      const [src, done] = await Promise.all([stat(file), stat(out).catch(() => null)]);
      // A WebP that is already light is left alone (a second lossy pass would only cost detail).
      if (/\.webp$/i.test(file) && src.size < HEAVY_WEBP) { if (done) await unlink(out).catch(() => {}); continue; }
      if (!done || done.mtimeMs < src.mtimeMs) {
        await sharp(file).rotate().resize({ width: MAX_WIDTH, withoutEnlargement: true }).webp({ quality: QUALITY }).toFile(out);
      }
      const size = (await stat(out)).size;
      if (size <= src.size * (1 - MIN_SAVING)) list.push(`/${relative(ROOT, file).split(sep).join("/")}`);
      else await unlink(out).catch(() => {});
    } catch (e) {
      console.warn(`webp-copies: ${relative(ROOT, file)} kept as is (${e.message})`);
      await unlink(out).catch(() => {});
    }
  }
}
list.sort();
await writeFile(OUT, `${JSON.stringify(list, null, 1)}\n`);
console.log(`webp-copies: ${list.length} lighter copies listed`);
