/**
 * Crawl of cieloarlington.com used for the migration (not needed to run the site).
 *
 *   node scripts/crawl.mjs <crawl-dir> [--html] [--assets] [--browser]
 *
 * Fetches <crawl-dir>/wp/{pages,posts,categories,users,media}.json (WordPress REST API)
 * when they are missing; the live site has no sitemap (it is set to noindex). Writes html/*.html (raw server HTML of
 * every URL plus the 404 page) and mirror/ (every /wp-content and /wp-includes
 * file referenced by the HTML, the CSS, or requested by a real browser at
 * 1440px and 390px). Copy mirror/* into public/ afterwards.
 */
import { mkdirSync, writeFileSync, readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";

const OUT = process.argv[2];
const ORIGIN = "https://cieloarlington.com";
const UA = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";
const want = (f) => process.argv.includes(f) || process.argv.length <= 3;
mkdirSync(join(OUT, "html"), { recursive: true });
mkdirSync(join(OUT, "mirror"), { recursive: true });
mkdirSync(join(OUT, "extra"), { recursive: true });
/** Other WordPress views, kept for reference (not routed as pages). */
const EXTRA = { search: "/?s=cielo", "search-empty": "/?s=qqzzxxqq", feed: "/feed/", blog: "/blog/" };

mkdirSync(join(OUT, "wp"), { recursive: true });
function rest(name, query) {
  const file = join(OUT, "wp", `${name}.json`);
  if (!existsSync(file)) {
    const out = execFileSync("curl", ["-sS", "-A", "curl/8.5", "--max-time", "60", `${ORIGIN}/wp-json/wp/v2/${query}`], { maxBuffer: 1 << 30 });
    JSON.parse(out.toString("utf8"));
    writeFileSync(file, out);
  }
  return JSON.parse(readFileSync(file, "utf8"));
}
const pages = rest("pages", "pages?per_page=100");
const posts = rest("posts", "posts?per_page=100");
const cats = rest("categories", "categories?per_page=100");
const users = rest("users", "users?per_page=100");
const media = [];
for (let n = 1; n < 20; n++) {
  const batch = rest(`media-${n}`, `media?per_page=100&page=${n}&_fields=id,source_url,mime_type,alt_text,title,media_details`);
  if (!Array.isArray(batch) || !batch.length) break;
  media.push(...batch);
  if (batch.length < 100) break;
}
const sitemap = "";

const rel = (u) => u.replace(/^https?:\/\/(www\.)?cieloarlington\.com/i, "") || "/";
const paths = new Set(["/"]);
for (const p of [...pages, ...posts]) paths.add(rel(p.link));
for (const m of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) if (!/\.(jpe?g|png|webp|gif|svg)$/i.test(m[1])) paths.add(rel(m[1]));
for (const c of cats) paths.add(rel(c.link));
for (const u of users) paths.add(rel(u.link));
const fileOf = (p) => (p === "/" ? "home" : p.split("/").filter(Boolean).join("__"));
const urls = [...paths].sort();

/** curl, not fetch: SiteGround challenges Node's TLS fingerprint (HTTP 202 sgcaptcha). */
async function get(url, tries = 4) {
  for (let i = 0; i < tries; i++) {
    try {
      const out = execFileSync("curl", ["-sS", "-A", "curl/8.5", "-D", "-", "--max-time", "60", url], { maxBuffer: 1 << 30 });
      // Split headers/body (skip the proxy's "200 Connection Established" block).
      let rest = out;
      let status = 0, headers = "";
      for (;;) {
        const idx = rest.indexOf("\r\n\r\n");
        headers = rest.subarray(0, idx).toString("latin1");
        rest = rest.subarray(idx + 4);
        status = Number(/^HTTP\/[\d.]+ (\d+)/.exec(headers)?.[1] || 0);
        if (!/Connection Established/i.test(headers)) break;
      }
      const loc = /^location:\s*(.+)$/im.exec(headers)?.[1]?.trim() || null;
      if (status === 202 && i < tries - 1) { await new Promise((r) => setTimeout(r, 5000 * (i + 1))); continue; }
      return { status, headers: { get: (h) => (h === "location" ? loc : null) }, text: async () => rest.toString("utf8"), arrayBuffer: async () => rest };
    } catch (e) {
      if (i === tries - 1) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** i));
    }
  }
}

if (want("--html")) {
  for (const p of urls) {
    const r = await get(ORIGIN + p);
    if (r.status !== 200) {
      console.log("skip", r.status, p, r.headers.get("location"));
      continue;
    }
    writeFileSync(join(OUT, "html", `${fileOf(p)}.html`), await r.text());
  }
  for (const [name, p] of Object.entries(EXTRA)) {
    const r = await get(ORIGIN + p);
    console.log("extra", r.status, p);
    if (r.status === 200) writeFileSync(join(OUT, "extra", `${name}.html`), await r.text());
  }
  const nf = await get(ORIGIN + "/this-page-does-not-exist-xyz/");
  writeFileSync(join(OUT, "html", "_404.html"), await nf.text());
  console.log("html:", urls.length + 1);
}

/* ---------------- assets ---------------- */
const seen = new Set();
const queue = [];
function enqueue(u, base = ORIGIN + "/") {
  if (!u || /^(data|blob|javascript|mailto|tel):/i.test(u) || u.startsWith("#")) return;
  let abs;
  try {
    abs = new URL(u.replace(/&amp;/g, "&").replace(/\\\//g, "/"), base);
  } catch {
    return;
  }
  if (!/^(www\.)?cieloarlington\.com$/i.test(abs.hostname)) return;
  if (!/^\/(wp-content|wp-includes)\//.test(abs.pathname) || /\/$/.test(abs.pathname) || !/\.[a-z0-9]+$/i.test(abs.pathname)) return;
  const key = decodeURIComponent(abs.pathname);
  if (seen.has(key)) return;
  seen.add(key);
  queue.push(abs.origin.replace("www.", "") + abs.pathname);
}

function scanText(text, base) {
  for (const m of text.matchAll(/(?:https?:)?(?:\\?\/){2}(?:www\.)?cieloarlington\.com((?:\\?\/)(?:wp-content|wp-includes)[^"'\s)<>,]+)/gi)) enqueue(m[1].replace(/\\\//g, "/"), base);
  for (const m of text.matchAll(/(?:src|href|data-src|data-srcset|srcset|data-thumbnail|poster)=["']([^"']+)["']/gi))
    for (const part of m[1].split(/,\s*/)) enqueue(part.trim().split(/\s+/)[0], base);
}
function scanCss(css, base) {
  for (const m of css.matchAll(/url\(\s*['"]?([^'")]+)['"]?\s*\)/g)) enqueue(m[1], base);
  for (const m of css.matchAll(/@import\s+['"]([^'"]+)['"]/g)) enqueue(m[1], base);
}

async function download(url) {
  const path = decodeURIComponent(new URL(url).pathname);
  const file = join(OUT, "mirror", path);
  if (existsSync(file)) return statSync(file).isFile() ? readFileSync(file) : null;
  const r = await get(url);
  if (r.status !== 200) {
    console.log("asset", r.status, url);
    return null;
  }
  const buf = Buffer.from(await r.arrayBuffer());
  await new Promise((r) => setTimeout(r, 30));
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, buf);
  return buf;
}

async function drain() {
  while (queue.length) {
    const batch = queue.splice(0, 12);
    await Promise.all(
      batch.map(async (url) => {
        const buf = await download(url);
        if (!buf) return;
        if (/\.css$/i.test(new URL(url).pathname)) scanCss(buf.toString("utf8"), url);
      }),
    );
  }
}

/**
 * Elementor loads its widget handlers on demand: every chunk named in the two webpack runtimes
 * (free and Pro) is mirrored, so a widget added later in the CMS still finds its script.
 */
async function chunks() {
  for (const [runtime, dir] of [
    ["/wp-content/plugins/elementor/assets/js/webpack.runtime.min.js", "/wp-content/plugins/elementor/assets/js/"],
    ["/wp-content/plugins/elementor-pro/assets/js/webpack-pro.runtime.min.js", "/wp-content/plugins/elementor-pro/assets/js/"],
  ]) {
    const buf = await download(ORIGIN + runtime);
    if (!buf) continue;
    const js = buf.toString("utf8");
    // e.u = chunkId => names[chunkId] + "." + hashes[chunkId] + ".bundle.min.js" (two object literals), or one literal of full names.
    const maps = [...js.matchAll(/\{((?:\d+:"[^"]+",?)+)\}/g)].map((m) => Object.fromEntries([...m[1].matchAll(/(\d+):"([^"]+)"/g)].map((x) => [x[1], x[2]])));
    const names = new Set();
    if (maps.length >= 2) for (const id of Object.keys(maps[1])) names.add(`${maps[0][id] || id}.${maps[1][id]}.bundle.min.js`);
    for (const m of js.matchAll(/"([\w.-]+\.bundle\.min\.js)"/g)) names.add(m[1]);
    for (const m of js.matchAll(/(\d+)===\w\?"([\w.-]+\.bundle\.min\.js)"/g)) names.add(m[2]);
    let n = 0;
    for (const name of names) {
      enqueue(dir + name);
      n++;
    }
    console.log("chunks named in", runtime.split("/").pop(), n);
  }
  await drain();
}

if (want("--assets")) {
  for (const f of readdirSync(join(OUT, "html"))) scanText(readFileSync(join(OUT, "html", f), "utf8"), ORIGIN + "/");
  // Every file of the media library (menus are PDFs linked from the header).
  for (const m of media) enqueue(m.source_url);
  await drain();
  await chunks();
  console.log("static assets:", seen.size);
}

if (want("--browser")) {
  const require = createRequire("/opt/node22/lib/node_modules/");
  const { chromium } = require("playwright");
  const browser = await chromium.launch();
  const net = new Set();
  for (const [w, h, mobile] of [[1440, 900, false], [390, 844, true]]) {
    const ctx = await browser.newContext({ userAgent: UA, viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile });
    const page = await ctx.newPage();
    page.on("request", (req) => net.add(req.url()));
    for (const p of [...urls, "/this-page-does-not-exist-xyz/"]) {
      try {
        await page.goto(ORIGIN + p, { waitUntil: "load", timeout: 60000 });
        await page.evaluate(async () => {
          for (let y = 0; y < document.body.scrollHeight; y += 400) {
            window.scrollTo(0, y);
            await new Promise((r) => setTimeout(r, 120));
          }
        });
        // Open menus / mobile panel so their assets load too.
        // Open the off-canvas menu (header) and its "Menu" dropdown so their assets load too.
        await page.evaluate(() => window.scrollTo(0, 0));
        await page.click('a[href*="off_canvas%3Aopen"]', { timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(600);
        await page.click(".e-off-canvas .menu-item-has-children > a", { timeout: 2000 }).catch(() => {});
        await page.waitForTimeout(800);
      } catch (e) {
        console.log("browser fail", p, String(e).slice(0, 120));
      }
    }
    await ctx.close();
  }
  await browser.close();
  writeFileSync(join(OUT, "network.json"), JSON.stringify([...net].sort(), null, 1));
  for (const u of net) enqueue(u);
  await drain();
  console.log("after browser:", seen.size, "external hosts:", [...new Set([...net].map((u) => new URL(u).host))].join(" "));
}
