/**
 * Probes the live WordPress site with old and alternative URLs and records how it answers
 * (status and Location), so every redirect can be ported (content/redirects.json) and tested.
 *
 *   node scripts/probe-redirects.mjs <crawl-dir>          # writes <crawl-dir>/probe.json
 *
 * Uses curl (the host challenges Node's TLS fingerprint) and never follows redirects itself:
 * each hop is recorded, the chain is resolved afterwards.
 */
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const OUT = process.argv[2];
const ORIGIN = "https://cieloarlington.com";
const file = join(OUT, "probe.json");
const done = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};

const pages = JSON.parse(readFileSync(join(OUT, "wp/pages.json"), "utf8"));
const media = ["media-1", "media-2", "media-3"].flatMap((n) => (existsSync(join(OUT, `wp/${n}.json`)) ? JSON.parse(readFileSync(join(OUT, `wp/${n}.json`), "utf8")) : []));
const real = pages.map((p) => new URL(p.link).pathname).filter((p) => p !== "/");
const slugs = real.map((p) => p.replace(/\//g, ""));

const urls = new Set();
const add = (u) => urls.add(u);

// Restaurant pages people and old links expect.
const COMMON = `menu menus food-menu food drink-menu drinks cocktail-menu cocktails beverage-menu wine wine-list brunch brunch-menu dinner dinner-menu lunch dessert dessert-menu desserts
happy-hour happy-hour-menu late-night late-night-menu reservations reservation reserve book booking book-a-table book-now table contact contact-us contactus about about-us aboutus
our-story story team chef events event private-events private-dining private-event event-request event-inquiry events-request catering parties party gallery photos photo-gallery
images home home-2 homepage index location locations directions hours hours-location visit find-us careers jobs press news blog gift-cards giftcards gift-card shop order
order-online faq faqs privacy-policy privacy terms terms-of-service terms-and-conditions accessibility sitemap newsletter subscribe music djs dj nightlife vip bottle-service
supper-club cielo cielo-supper-club arlington clarendon sample-page hello-world thank-you thanks login admin dashboard cart checkout my-account search specials offers
whats-on calendar experience venue lounge bar restaurant dining kitchen reviews testimonials social instagram opentable`.split(/\s+/);
for (const s of COMMON) add(`/${s}/`);
// Existing slugs: without slash, upper case, file extensions, prefixes, under other parents.
const PARENTS = ["about-us", "contact-us", "events", "gallery", "menu", "pages", "home", "cielo", "restaurant", "en", "arlington", "page"];
for (const s of slugs) {
  add(`/${s}`);
  add(`/${s.toUpperCase()}/`);
  add(`/${s[0].toUpperCase()}${s.slice(1)}/`);
  add(`/${s}.html`);
  add(`/${s}.php`);
  add(`/${s}/index.html`);
  add(`/${s}/feed/`);
  add(`/${s}/page/2/`);
  add(`/${s}/amp/`);
  add(`/${s}/embed/`);
  add(`/${s}/${s}/`);
  add(`/${s}-2/`);
  add(`/${s.slice(0, Math.max(3, s.length - 2))}/`);
  add(`/${s.replace(/-/g, "")}/`);
  add(`/${s.replace(/-/g, "_")}/`);
  for (const p of PARENTS) if (p !== s) add(`/${p}/${s}/`);
}
for (const s of ["menu", "reservations", "contact", "about", "private-events", "brunch", "happy-hour"]) for (const p of PARENTS) add(`/${p}/${s}/`);
// WordPress system URLs.
for (const u of `/index.php /index.html /home.html /feed/ /rss/ /rss2/ /atom/ /feed/atom/ /comments/feed/ /sitemap.xml /sitemap_index.xml /wp-sitemap.xml /page-sitemap.xml /sitemap/ /robots.txt
/favicon.ico /wp-login.php /wp-admin/ /admin/ /login/ /xmlrpc.php /wp-json/ /category/uncategorized/ /category/uncategorized/feed/ /category/news/ /tag/cielo/ /author/cielo/ /author/cielo/feed/ /author/admin/
/page/2/ /page/1/ /2026/ /2026/06/ /2026/08/ /blog/page/2/ /?s=menu /search/menu/ /wp-content/ /wp-content/uploads/ /wp-content/uploads/2026/06/ /apple-touch-icon.png /.well-known/security.txt /ads.txt`.split(/\s+/)) add(u);
// Shortlinks: every ID WordPress has handed out (pages, templates, menu items, media).
for (let id = 1; id <= 880; id++) add(`/?p=${id}`);
for (const p of pages) add(`/?page_id=${p.id}`);
for (const id of [6, 27, 57, 283, 368, 855, 1, 2, 3, 100, 573, 838]) add(`/?page_id=${id}`);
for (let id = 1; id <= 6; id++) add(`/?author=${id}`);
for (let id = 1; id <= 4; id++) add(`/?cat=${id}`);
for (const m of media.slice(0, 12)) add(`/?attachment_id=${m.id}`);
// Media: attachment pages (/<file-name>/) and PDF variants.
for (const m of media) {
  const name = decodeURIComponent(new URL(m.source_url).pathname.split("/").pop());
  const slug = name.replace(/\.[a-z0-9]+$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  if (/\.pdf$/i.test(name) || media.indexOf(m) % 12 === 0) add(`/${slug}/`);
  if (/\.pdf$/i.test(name)) {
    add(`/${encodeURIComponent(name)}`);
    add(`/wp-content/uploads/${encodeURIComponent(name)}`);
    add(new URL(m.source_url).pathname.replace(/\.pdf$/i, ""));
    add(new URL(m.source_url).pathname.toLowerCase());
  }
}
for (const u of `/menu.pdf /food-menu.pdf /brunch-menu.pdf /cocktail-menu.pdf /dessert-menu.pdf /happy-hour-menu.pdf /wp-content/uploads/2026/06/Cielo-Cocktail-Menu.pdf /wp-content/uploads/2026/06/Cielo+Cocktail+Menu.pdf
/wp-content/uploads/2026/06/Cielo%20Cocktail%20Menu.pdf /wp-content/uploads/2026/06/Cielo-Food-Menu.pdf /wp-content/uploads/2026/08/Cielo-Food-Menu.pdf /wp-content/uploads/2026/06/Cielo-Food-Menu-UPDATED.pdf
/wp-content/uploads/2026/06/Cielo-Brunch-Menu.pdf /wp-content/uploads/2026/06/Cielo-Dessert-Menu.pdf /wp-content/uploads/2026/06/Cielo-Happy-Hour-Late-Night-Menu.pdf /wp-content/uploads/Cielo-Food-Menu.pdf
/cielo-food-menu/ /cielo-cocktail-menu/ /cielo-brunch-menu/ /cielo-dessert-menu/ /cielo-happy-hour-late-night-menu/ /cielo-food-menu-updated/ /food-menu-pdf/`.split(/\s+/)) add(u);

async function probe(path) {
  for (let i = 0; i < 4; i++) {
    try {
      const { stdout } = await run("curl", ["-sS", "-A", "curl/8.5", "-o", "/dev/null", "--max-time", "40", "-w", "%{http_code} %{redirect_url}", ORIGIN + path]);
      const [status, location = ""] = stdout.trim().split(" ");
      if (status === "202" || status === "000" || status === "429") {
        await new Promise((r) => setTimeout(r, 4000 * (i + 1)));
        continue;
      }
      return { status: Number(status), location };
    } catch {
      await new Promise((r) => setTimeout(r, 2000 * (i + 1)));
    }
  }
  return { status: 0, location: "" };
}

const todo = [...urls].filter((u) => !done[u] || !done[u].status);
console.log("urls:", urls.size, "to probe:", todo.length);
let n = 0;
async function worker() {
  for (;;) {
    const u = todo.shift();
    if (!u) return;
    done[u] = await probe(u);
    // Follow the chain within the site, one recorded hop at a time.
    const loc = done[u].location;
    if (loc && loc.startsWith(ORIGIN)) {
      const next = loc.slice(ORIGIN.length) || "/";
      if (!done[next] && !todo.includes(next)) todo.push(next);
    }
    if (++n % 50 === 0) {
      writeFileSync(file, JSON.stringify(done, null, 1));
      console.log(n, "probed,", todo.length, "left");
    }
    await new Promise((r) => setTimeout(r, 120));
  }
}
await Promise.all([worker(), worker(), worker()]);
writeFileSync(file, JSON.stringify(done, null, 1));
const count = {};
for (const r of Object.values(done)) count[r.status] = (count[r.status] || 0) + 1;
console.log("done", count);
