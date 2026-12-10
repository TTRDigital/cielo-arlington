/**
 * Launch checks on a running site (local build or a deployment):
 *
 *   npm run audit -- https://<deployment>        (default http://localhost:3000)
 *
 * For every page, the archives, a search and the 404 page: status, doctype, <html lang>,
 * <meta charset> first in <head>, title, and for indexable pages exactly one H1, a unique title, a unique
 * meta description (160 characters at most), canonical, a 1200x630 social image that loads,
 * valid JSON-LD with a Restaurant node (name, phone, address, geo, cuisine, menus, reservations),
 * no site search action and no dangling references. On every page: images with alt text, internal
 * links, stylesheets, scripts and images that answer 200 without a redirect hop, no element hidden
 * on every breakpoint, current copyright year. Also: favicons, manifest, robots.txt, sitemap, feed.
 */
import * as cheerio from "cheerio";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import sharp from "sharp";

const BASE = (process.argv[2] || "http://localhost:3000").replace(/\/$/, "");
const ROOT = new URL("..", import.meta.url).pathname;
const docs: { _type: string; path?: string }[] = JSON.parse(readFileSync(join(ROOT, "content/seed.json"), "utf8"));
const NOT_FOUND = "/this-page-does-not-exist-xyz/";
const paths = [...docs.filter((d) => d.path).map((d) => d.path!), "/?s=cielo", NOT_FOUND];
const pagePaths = docs.filter((d) => d._type === "page").map((d) => d.path!);
const problems: string[] = [];
const bad = (path: string, msg: string): void => void problems.push(`${path}: ${msg}`);

const get = (url: string, redirect: RequestRedirect = "follow") => fetch(url, { redirect, headers: { "User-Agent": "launch-audit" } });
const checked = new Map<string, Promise<number>>();
/** Status of a same-site URL, without following redirects. */
const status = (path: string) => {
  if (!checked.has(path)) checked.set(path, get(BASE + path, "manual").then((r) => (r.arrayBuffer(), r.status)));
  return checked.get(path)!;
};
/** Absolute site URLs point at the configured origin; check the same path on BASE. */
const local = (u: string) => u.replace(/^https?:\/\/[^/]+/, BASE);
const DECORATIVE = /\/(element-\d+\.svg|botton-svg-top-1\.svg|btn-svg-2\.svg|footer-divider\.svg|hero-divider\.svg|hero-element(-2)?\.png)$/;
const titles = new Map<string, string>();
const descriptions = new Map<string, string>();
const indexablePages: string[] = [];
let images = 0;

for (const path of paths) {
  const res = await get(BASE + path, "manual");
  const want = path === NOT_FOUND ? 404 : 200;
  if (res.status !== want) {
    bad(path, `status ${res.status}`);
    continue;
  }
  const html = await res.text();
  const $ = cheerio.load(html);
  if (!/^<!doctype html>/i.test(html.trim())) bad(path, "no doctype");
  if (!$("html").attr("lang")) bad(path, "no <html lang>");
  if ($("head").children().first().attr("charset")?.toUpperCase() !== "UTF-8") bad(path, "<meta charset=UTF-8> is not first in <head>");
  if (!$('meta[name="viewport"]').length) bad(path, "no viewport");
  const robots = $('meta[name="robots"]').attr("content") || "";
  const indexable = !/noindex/.test(robots) && want === 200;
  if (pagePaths.includes(path) !== indexable) bad(path, indexable ? "should not be indexable" : `page is not indexable (${robots})`);
  const title = $("title").text().trim();
  if (!title) bad(path, "no title");
  if (pagePaths.includes(path) && /^[a-z]/.test(title)) bad(path, `title starts in lower case: ${title}`);
  if ($("h1").length > 1) bad(path, `${$("h1").length} H1s`);
  if (indexable) {
    indexablePages.push(path);
    if ($("h1").length !== 1) bad(path, `${$("h1").length} H1s`);
    else if (!$("h1").text().trim()) bad(path, "empty H1");
    if (titles.has(title)) bad(path, `same title as ${titles.get(title)}`);
    titles.set(title, path);
    const desc = $('meta[name="description"]').attr("content") || "";
    if (!desc) bad(path, "no meta description");
    else if (desc.length > 160) bad(path, `meta description is ${desc.length} characters`);
    if (descriptions.has(desc)) bad(path, `same description as ${descriptions.get(desc)}`);
    descriptions.set(desc, path);
    const canonical = $('link[rel="canonical"]').attr("href") || "";
    if (!canonical) bad(path, "no canonical");
    else if (new URL(canonical).pathname !== path) bad(path, `canonical points to ${canonical}`);
    for (const p of ["og:title", "og:description", "og:url", "og:type", "og:site_name", "og:locale"]) if (!$(`meta[property="${p}"]`).attr("content")) bad(path, `no ${p}`);
    if ($('meta[name="twitter:card"]').attr("content") !== "summary_large_image") bad(path, "no twitter:card");
    const og = $('meta[property="og:image"]').attr("content");
    if (!og) bad(path, "no og:image");
    else {
      if ($('meta[property="og:image:width"]').attr("content") !== "1200" || $('meta[property="og:image:height"]').attr("content") !== "630") bad(path, "og:image is not declared 1200x630");
      const r = await get(local(og));
      if (!r.ok || !/image\//.test(r.headers.get("content-type") || "")) bad(path, `og:image ${og} answers ${r.status}`);
      else {
        const m = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
        if (m.width !== 1200 || m.height !== 630) bad(path, `og:image is ${m.width}x${m.height}`);
      }
    }
  }
  // Structured data
  const ld = $('script[type="application/ld+json"]');
  if (indexable && ld.length !== 1) bad(path, `${ld.length} JSON-LD blocks`);
  ld.each((_, el) => {
    try {
      const json = JSON.parse($(el).html() || "");
      if (json["@context"] !== "https://schema.org") bad(path, "JSON-LD without @context");
      const nodes: Record<string, unknown>[] = json["@graph"] || [json];
      const types = nodes.flatMap((n) => [n["@type"]].flat());
      const r = nodes.find((n) => [n["@type"]].flat().includes("Restaurant")) as { [k: string]: unknown; address?: Record<string, string>; geo?: Record<string, unknown> } | undefined;
      if (!r) bad(path, "no Restaurant node");
      else {
        for (const k of ["name", "telephone", "url", "logo", "image", "servesCuisine", "hasMenu", "acceptsReservations", "sameAs"]) if (!r[k] || (Array.isArray(r[k]) && !(r[k] as unknown[]).length)) bad(path, `Restaurant without ${k}`);
        if (!r.address?.streetAddress || !r.address?.postalCode || !r.address?.addressLocality) bad(path, "Restaurant without a full address");
        if (typeof r.geo?.latitude !== "number" || typeof r.geo?.longitude !== "number") bad(path, "Restaurant without geo");
        if (!/opentable\.com/.test(String(r.acceptsReservations))) bad(path, "acceptsReservations is not the OpenTable link");
      }
      if (types.includes("Organization")) bad(path, "plain Organization left");
      if (!types.includes("WebSite")) bad(path, "no WebSite node");
      if (/SearchAction/.test(JSON.stringify(json))) bad(path, "site search action present");
      const ids = new Set(nodes.map((n) => n["@id"]));
      const refs = (v: unknown): void => {
        if (Array.isArray(v)) v.forEach(refs);
        else if (v && typeof v === "object") {
          const o = v as Record<string, unknown>;
          if (typeof o["@id"] === "string" && Object.keys(o).length === 1 && !ids.has(o["@id"])) bad(path, `JSON-LD reference to missing node ${o["@id"]}`);
          Object.values(o).forEach(refs);
        }
      };
      nodes.forEach((n) => Object.values(n).forEach(refs));
      if (JSON.stringify(json).includes(BASE) === false && !/cieloarlington\.com/.test(BASE) && /cieloarlington\.com/.test(JSON.stringify(json)) && process.env.NEXT_PUBLIC_SITE_URL) bad(path, "JSON-LD uses another host");
    } catch (e) {
      bad(path, `invalid JSON-LD: ${String(e).slice(0, 80)}`);
    }
  });
  // Images: alt attribute everywhere (empty only on decorative graphics); logos say the name.
  for (const el of $("img").toArray()) {
    images++;
    const alt = $(el).attr("alt");
    const src = $(el).attr("src") || "";
    if (alt == null) bad(path, `img without alt: ${src}`);
    else if (!alt.trim() && !DECORATIVE.test(src) && !/gravatar/.test(src)) bad(path, `empty alt on a content image: ${src}`);
    else if (/ceilo-logo/.test(src) && alt !== "Cielo Supper Club") bad(path, `logo alt is "${alt}"`);
    else if (/\.(webp|png|jpe?g|svg)$/i.test(alt) || /^(CMB|DSC|IMG|ROY)_?\d+/.test(alt)) bad(path, `alt looks like a file name: ${alt}`);
  }
  // Links, stylesheets, scripts and images on this site: 200, no redirect hop.
  const urls = new Set<string>();
  $("a[href], link[rel=stylesheet][href], link[rel=icon][href], link[rel=manifest][href], script[src], img[src], source[src], iframe[src]").each((_, el) => {
    const u = $(el).attr("href") || $(el).attr("src") || "";
    if (u.startsWith("/") && !u.startsWith("//")) urls.add(u.split("#")[0]);
    else if (/^https?:\/\/(www\.)?cieloarlington\.com/i.test(u) && el.tagName !== "link") bad(path, `absolute link to the old address: ${u}`);
  });
  for (const u of urls) {
    const s = await status(u);
    if (s !== 200) bad(path, `${u} answers ${s}`);
  }
  // Nothing hidden on every breakpoint; the copyright shows this year.
  $(".elementor-hidden-desktop.elementor-hidden-tablet.elementor-hidden-mobile").each((_, el) => bad(path, `element ${$(el).attr("data-id")} is hidden on every breakpoint`));
  const copyright = /©\s*(\d{4})/.exec($("body").text());
  if (!copyright) bad(path, "no copyright line");
  else if (copyright[1] !== String(new Date().getUTCFullYear())) bad(path, `copyright year is ${copyright[1]}`);
  if (/\{year\}/.test(html)) bad(path, "{year} printed as is");
}

for (const f of ["/favicon.ico", "/icon-32.png", "/icon-192.png", "/icon-512.png", "/apple-touch-icon.png", "/site.webmanifest", "/robots.txt", "/sitemap.xml", "/feed/"]) {
  const r = await get(BASE + f, "manual");
  if (r.status !== 200) bad(f, `answers ${r.status}`);
}
for (const [f, size] of [["/icon-32.png", 32], ["/icon-192.png", 192], ["/icon-512.png", 512], ["/apple-touch-icon.png", 180]] as const) {
  const r = await get(BASE + f);
  if (r.ok) {
    const m = await sharp(Buffer.from(await r.arrayBuffer())).metadata();
    if (m.width !== size || m.height !== size) bad(f, `is ${m.width}x${m.height}`);
  }
}
{
  const manifest = await (await get(BASE + "/site.webmanifest")).json().catch(() => null);
  if (!manifest?.icons?.length) bad("/site.webmanifest", "no icons");
  for (const i of manifest?.icons || []) if ((await status(i.src)) !== 200) bad("/site.webmanifest", `${i.src} missing`);
  const robots = await (await get(BASE + "/robots.txt")).text();
  if (!/^Sitemap: \S+\/sitemap\.xml$/m.test(robots)) bad("/robots.txt", "no Sitemap line");
  if (/^Disallow: \/\s*$/m.test(robots)) bad("/robots.txt", "blocks the whole site");
}
const sitemap = await (await get(BASE + "/sitemap.xml")).text();
const inSitemap = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
for (const loc of inSitemap) {
  const r = await get(local(loc), "manual");
  if (r.status !== 200) bad(loc, `in sitemap but answers ${r.status}`);
  else if (/noindex/.test(cheerio.load(await r.text())('meta[name="robots"]').attr("content") || "")) bad(loc, "noindex page in sitemap");
}
for (const p of indexablePages) if (!inSitemap.some((loc) => new URL(loc).pathname === p)) bad(p, "indexable but not in the sitemap");

console.log(problems.join("\n") || "No problems found.");
console.log(`\nChecked ${paths.length} URLs (${indexablePages.length} indexable pages), ${images} images, ${checked.size} links and files, sitemap ${inSitemap.length} URLs, on ${BASE}.`);
process.exitCode = problems.length ? 1 : 0;
