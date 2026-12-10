/**
 * Turns the live site's recorded answers (scripts/probe-redirects.mjs → <crawl-dir>/probe.json)
 * into content/redirects.json: one row per 301, pointing straight at the final address
 * (chains are resolved, so every old URL is one hop away).
 *
 *   node scripts/redirects-from-probe.mjs migration/crawl
 *
 * Rows with `query` are WordPress shortlinks (/?p=123 …), answered in proxy.ts.
 * Not written: slash-only redirects (proxy.ts adds the slash) and addresses whose last part
 * is (the start of) a page's slug, which lib/site/guess.ts redirects at request time.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ORIGIN = "https://cieloarlington.com";
const probe = JSON.parse(readFileSync(join(process.argv[2], "probe.json"), "utf8"));
const pages = JSON.parse(readFileSync(join(process.argv[2], "wp/pages.json"), "utf8")).map((p) => new URL(p.link).pathname);

/** Follows recorded 301s to the final address (path + query, root-relative). */
export function finalOf(url) {
  let at = url;
  for (let i = 0; i < 6; i++) {
    const r = probe[at];
    if (!r || r.status !== 301 || !r.location.startsWith(ORIGIN)) return at;
    at = r.location.slice(ORIGIN.length) || "/";
  }
  return at;
}

const strip = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const rows = [];
for (const [url, r] of Object.entries(probe)) {
  if (r.status !== 301) continue;
  const from = new URL(url, ORIGIN);
  const destination = finalOf(url);
  const to = new URL(destination, ORIGIN);
  if (probe[destination]?.status !== 200) continue; // a redirect to nowhere is not carried over
  if (from.search) {
    if (from.pathname !== "/") continue;
    const entries = [...from.searchParams.entries()];
    if (entries.length !== 1) continue;
    rows.push({ source: "/", query: { [entries[0][0]]: entries[0][1] }, destination });
    continue;
  }
  if (strip(from.pathname) === strip(to.pathname)) continue; // slash only
  // Guessed at request time: /anything/<slug or start of slug>/ → the page.
  const seg = from.pathname.split("/").filter(Boolean).pop() || "";
  const parent = `/${from.pathname.split("/").filter(Boolean).slice(0, -1).join("/")}/`;
  const slug = to.pathname.split("/").filter(Boolean).pop() || "";
  if (pages.includes(to.pathname) && to.pathname !== "/" && slug.startsWith(seg.toLowerCase()) && !pages.includes(parent)) continue;
  rows.push({ source: from.pathname, destination });
}
rows.sort((a, b) => (a.query ? 1 : 0) - (b.query ? 1 : 0) || a.source.localeCompare(b.source) || JSON.stringify(a.query || "").localeCompare(JSON.stringify(b.query || ""), "en", { numeric: true }));
writeFileSync("content/redirects.json", JSON.stringify(rows, null, 1) + "\n");
console.log("rows:", rows.length, "paths:", rows.filter((r) => !r.query).length, "shortlinks:", rows.filter((r) => r.query).length);
