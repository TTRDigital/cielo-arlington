/**
 * Migration check: renders every crawled URL from content/seed.json and
 * compares it with the WordPress HTML (canonical form, see lib/normalize).
 *
 *   npm run verify -- <crawl-dir> [file-filter] [--server=http://localhost:3000] [--fixed]
 *
 * Compared: the whole <body> tag by tag (classes, attributes, text), the body
 * class, and the head: stylesheets in order (inline <style> blocks are files
 * now, compared by content), scripts in order with the content of inline
 * scripts (nonces aside), title, robots, canonical and any other SEO tag.
 */
import * as cheerio from "cheerio";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { renderDocument } from "../lib/site/render.ts";
import { buildSiteData, resolvePath, resolveSearch, type SeedDoc } from "../lib/site/local.ts";
import { resolveLazy } from "./lib/convert.ts";
import { canonical, firstDiff, relHost } from "./lib/normalize.ts";

const SRC = process.argv[2];
const SERVER = process.argv.find((a) => a.startsWith("--server="))?.slice(9);
const FILTER = process.argv.slice(3).find((a) => !a.startsWith("--"));
/** --fixed: content has been through scripts/fixes.ts (SEO, favicons and headings intentionally differ); compare the body only. */
const FIXED = process.argv.includes("--fixed");
if (!SRC) throw new Error("Usage: npm run verify -- <crawl-dir> [filter]");
const ROOT = new URL("..", import.meta.url).pathname;
const docs: SeedDoc[] = JSON.parse(readFileSync(join(ROOT, "content/seed.json"), "utf8"));
const data = buildSiteData(docs);
const OPTS = { projectId: "verify", dataset: "production" };

function prep(html: string) {
  const $ = cheerio.load(html);
  resolveLazy($);
  // The route adds the invisible form protection (lib/site/form-guard-html.ts); it is not WordPress markup.
  $('input[name="ttr_ft"], input[name="website_url"]').each((_, el) => {
    const wrap = $(el).parent('div[aria-hidden="true"]');
    (wrap.length ? wrap : $(el)).remove();
  });
  $("script#ttr-form-guard, .ttr-form-note").remove();
  $("form[data-ttr-skip]").removeAttr("data-ttr-skip");
  // It takes the number pattern off the phone field, too.
  $("form.frm-fluent-form input[data-mask]").removeAttr("data-mask");
  // And it leaves the menu's open or closed state to its panel (lib/site/menu-html.ts).
  $("nav.elementor-nav-menu__container").removeAttr("aria-hidden").find("[tabindex]").removeAttr("tabindex");
  // It names the menu's two buttons, too, and adds a rule for reduced motion.
  $('a[href*="off_canvas%3A"]').removeAttr("aria-label");
  $("style#ttr-menu-motion").remove();
  return $;
}

const sha = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 10);
const cssSha = (s: string) => sha(s.replace(/(https?:)?\/\/(www\.)?cieloarlington\.com\//gi, "/").trim());
/** Inline scripts: nonces (new on every request), the host name and JSON escaping aside. */
const jsSha = (s: string) =>
  sha(
    s
      .replace(/\\\//g, "/")
      .replace(/(https?:)?\/\/(www\.)?cieloarlington\.com(?=[/"'])/gi, "")
      .replace(/("[A-Za-z_]*[Nn]once"\s*:\s*")[a-f0-9]{10}"/g, '$1"')
      .replace(/"nonces"\s*:\s*\{[^}]*\}/g, (m) => m.replace(/:"[a-f0-9]{10}"/g, ':""'))
      .replace(/\s+/g, " ")
      .trim(),
  );

/**
 * Head check: same stylesheets in the same order (inline <style> blocks are
 * now files, compared by content), same scripts in the same order (inline
 * ones by content), same SEO tags. WordPress API links, oEmbed links and
 * generator tags are dropped on purpose (dead endpoints).
 */
function headSignature($: cheerio.CheerioAPI) {
  const out: string[] = [];
  $("head").find("link[rel=stylesheet], style, script").each((_, el) => {
    const $el = $(el);
    if (el.tagName === "style") out.push(`css:inline:${cssSha($el.html() || "")}`);
    else if (el.tagName === "script") out.push($el.attr("src") ? `js:${relHost($el.attr("src") || "")}` : `js:inline:${$el.attr("type") || ""}:${jsSha($el.html() || "")}`);
    else {
      const href = relHost($el.attr("href") || "");
      const local = /^\/assets\/css\/i-[a-f0-9]+\.css$/.test(href) ? join(ROOT, "public", href) : null;
      out.push(local && existsSync(local) ? `css:inline:${cssSha(readFileSync(local, "utf8"))}` : `css:${href}`);
    }
  });
  $("body script").each((_, el) => {
    const $el = $(el);
    if ($el.attr("type") === "application/ld+json") return;
    out.push($el.attr("src") ? `js:${relHost($el.attr("src") || "")}` : `js:inline:${$el.attr("type") || ""}:${jsSha($el.html() || "")}`);
  });
  const seo = ['meta[name="robots"]', 'meta[name="description"]', 'link[rel="canonical"]', 'meta[property^="og:"]', 'meta[property^="article:"]', 'meta[name^="twitter:"]', "title", 'link[rel="icon"]', 'link[rel="apple-touch-icon"]', 'meta[name="viewport"]', "meta[charset]"];
  for (const sel of seo) $(sel).each((_, el) => {
    out.push(`seo:${sel}:${relHost($(el).attr("content") || $(el).attr("href") || $(el).attr("charset") || $(el).text()).trim()}`);
  });
  out.push(`html:lang=${$("html").attr("lang") || ""}`);
  $('script[type="application/ld+json"]').each((_, el) => {
    out.push(`schema:${sha(JSON.stringify(JSON.parse($(el).html() || "null")))}`);
  });
  return out.join("\n");
}

/** --fixed: differences scripts/fixes.ts makes on purpose (alt text, image labels, heading levels, copyright year, the footer's Menu link) are ignored. */
function loosen($: cheerio.CheerioAPI) {
  $("[alt]").attr("alt", "");
  $("[role=img][aria-label]").attr("aria-label", "");
  $("h1, h2, h3, div.elementor-heading-title, p.elementor-heading-title").each((_, el) => {
    (el as { tagName: string }).tagName = "hx";
  });
  // Menu labels typed in lower case ("about us"), printed in capitals by the stylesheet; the copyright year.
  $(".elementor-nav-menu a, .elementor-icon-list-text, .entry-title a").each((_, el) => {
    $(el).text($(el).text().toLowerCase());
  });
  $(".elementor-location-footer .elementor-icon-list-item a").each((_, el) => {
    if ($(el).text().trim() === "menu") $(el).attr("href", "MENU");
  });
  $(".elementor-heading-title").each((_, el) => {
    if (/©\s*\d{4}/.test($(el).text())) $(el).text($(el).text().replace(/©\s*\d{4}/, "© YEAR"));
  });
}

type Case = { label: string; file: string; path: string; search?: string };
const cases: Case[] = [];
const htmlDir = join(SRC, "html");
for (const file of readdirSync(htmlDir).filter((f) => f.endsWith(".html")).sort()) {
  const base = file.replace(/\.html$/, "");
  const path = base === "home" ? "/" : base === "_404" ? "/this-page-does-not-exist-xyz/" : `/${base.replace(/__/g, "/")}/`;
  cases.push({ label: path, file: join(htmlDir, file), path });
}
/* Site search: the crawled live results pages (<crawl-dir>/extra/search*.html). */
const SEARCHES: Record<string, string> = { "search.html": "cielo", "search-empty.html": "qqzzxxqq" };
for (const [file, q] of Object.entries(SEARCHES)) {
  if (existsSync(join(SRC, "extra", file))) cases.push({ label: `/?s=${q}`, file: join(SRC, "extra", file), path: "/", search: q });
}

let ok = 0;
const failures: string[] = [];
for (const c of cases) {
  if (FILTER && !c.file.includes(FILTER)) continue;
  let html: string;
  if (SERVER) {
    // Full check of a running site (reads the CMS like production does).
    html = await (await fetch(SERVER + c.path + (c.search != null ? `?s=${encodeURIComponent(c.search)}` : ""))).text();
  } else {
    const resolved = c.search != null ? resolveSearch(docs, c.search) : resolvePath(docs, c.path);
    if (!resolved) {
      failures.push(`${c.label}: not resolved`);
      continue;
    }
    html = renderDocument(resolved, data, c.path, OPTS);
  }
  const a = prep(readFileSync(c.file, "utf8"));
  const b = prep(html);
  if (FIXED) for (const $ of [a, b]) loosen($);
  const ca = canonical(a("body").html() || "");
  const cb = canonical(b("body").html() || "");
  const bodyClassOk = a("body").attr("class") === b("body").attr("class");
  const d = firstDiff(ca, cb, 3) || (FIXED ? null : firstDiff(headSignature(a), headSignature(b), 2));
  if (!d && bodyClassOk) {
    ok++;
    continue;
  }
  failures.push(`${c.label}: ${!bodyClassOk ? "body class differs; " : ""}${d ? `line ${d.line}\n  expected:\n    ${d.expected.join("\n    ")}\n  actual:\n    ${d.actual.join("\n    ")}` : ""}`);
  if (FILTER) {
    writeFileSync(`${process.env.VERIFY_OUT || "/tmp"}/verify-expected.txt`, ca);
    writeFileSync(`${process.env.VERIFY_OUT || "/tmp"}/verify-actual.txt`, cb);
  }
}

console.log(failures.join("\n\n"));
console.log(`\n${ok} identical, ${failures.length} different`);
if (failures.length) process.exitCode = 1;
