/**
 * One-off migration: turns the crawled WordPress site (Hello Elementor theme,
 * Elementor + Elementor Pro header/footer templates) into CMS documents.
 *
 *   npm run extract -- <crawl-dir>
 *
 * <crawl-dir> holds html/*.html (one file per URL, "home.html" for "/",
 * "a__b.html" for "/a/b/", "_404.html" for the error page), extra/search*.html
 * and wp/*.json (WordPress REST API dumps). See scripts/crawl.mjs.
 *
 * Writes content/seed.json (all documents), content/form-fields.json and
 * lib/generated/shells.json (the page skeletons: head, scripts, wrappers).
 */
import * as cheerio from "cheerio";
import type { Cheerio, CheerioAPI } from "cheerio";
import type { AnyNode, Element } from "domhandler";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { LEGACY_ORIGIN, relativeUrl } from "../lib/render/html.ts";
import type { Seo } from "../lib/render/seo.ts";
import type { Fields } from "../lib/render/template.ts";
import { convertChildren, convertElement, outer, relativizeTpl, resolveLazy, stats, type ConvertCtx } from "./lib/convert.ts";

const SRC = process.argv[2];
if (!SRC) throw new Error("Usage: npm run extract -- <crawl-dir>");
const ROOT = new URL("..", import.meta.url).pathname;
const CSS_OUT = join(ROOT, "public/assets/css");
mkdirSync(CSS_OUT, { recursive: true });

type WpItem = { id: number; link: string; parent?: number; title: { rendered: string }; slug: string; date: string; modified: string; template?: string; author?: number; excerpt?: { rendered: string } };
const wpPages: WpItem[] = JSON.parse(readFileSync(join(SRC, "wp/pages.json"), "utf8"));
const wpCats: { id: number; name: string; slug: string; link: string }[] = JSON.parse(readFileSync(join(SRC, "wp/categories.json"), "utf8"));
const wpUsers: { id: number; name: string; slug: string; link: string }[] = JSON.parse(readFileSync(join(SRC, "wp/users.json"), "utf8"));

const pathOf = (link: string) => relativeUrl(link);
const pagesByPath = new Map<string, number>();
for (const p of wpPages) pagesByPath.set(pathOf(p.link), p.id);
const wpById = new Map<number, WpItem>(wpPages.map((p) => [p.id, p]));

const docs = new Map<string, Record<string, unknown>>();
const shells = new Map<string, string>();
const templateIds = new Set<number>();

function hash(s: string, n = 10) {
  return createHash("sha1").update(s).digest("hex").slice(0, n);
}

function decode(html: string) {
  return cheerio.load(`<b>${html}</b>`, null, false)("b").text();
}

/* ---------------- head / shell ---------------- */

/** The site has no SEO plugin: WordPress prints the title, robots (noindex, nofollow) and, on pages, the canonical. */
function extractSeo($: CheerioAPI): Seo {
  const meta = (sel: string) => $(sel).attr("content") || undefined;
  return {
    title: $("head > title").text() || undefined,
    description: meta('meta[name="description"]'),
    robots: meta('meta[name="robots"]'),
    canonical: $('link[rel="canonical"]').attr("href") || undefined,
    ogLocale: meta('meta[property="og:locale"]'),
    ogType: meta('meta[property="og:type"]'),
    ogTitle: meta('meta[property="og:title"]'),
    ogDescription: meta('meta[property="og:description"]'),
    ogUrl: meta('meta[property="og:url"]'),
    ogSiteName: meta('meta[property="og:site_name"]'),
    ogImage: meta('meta[property="og:image"]'),
    twitterCard: meta('meta[name="twitter:card"]'),
    schema: $('script[type="application/ld+json"]').first().html() || undefined,
  };
}

const HOST_CSS = /(https?:)?\/\/(www\.)?cieloarlington\.com\//gi;

function writeInlineCss(css: string) {
  const body = css.replace(HOST_CSS, "/");
  const name = `i-${hash(body)}.css`;
  const file = join(CSS_OUT, name);
  if (!existsSync(file)) writeFileSync(file, body);
  return `/assets/css/${name}`;
}

/** Per-request WordPress nonces: meaningless outside WordPress, and they would make every skeleton unique. */
export function stripNonces(js: string) {
  return js
    .replace(/("[A-Za-z_]*[Nn]once"\s*:\s*")[a-f0-9]{10}"/g, '$1"')
    .replace(/"nonces"\s*:\s*\{[^}]*\}/g, (m) => m.replace(/:"[a-f0-9]{10}"/g, ':""'));
}

/** Builds the page skeleton. Mutates $ (call last). */
function buildShell($: CheerioAPI): string {
  const head = $("head");
  // SEO tags are rendered from the CMS.
  const seoSel = [
    'meta[name="robots"]', 'meta[name="description"]', 'link[rel="canonical"]', 'meta[property^="og:"]', 'meta[property^="article:"]',
    'meta[name^="twitter:"]', 'meta[name="author"]', 'script[type="application/ld+json"]',
  ].join(",");
  head.find(seoSel).remove();
  head.find("title").replaceWith("[[@ctx:seo]]");
  // Dead WordPress endpoints (REST API, oEmbed, XML-RPC, shortlink, per-archive and comment feeds).
  head.find('link[rel="https://api.w.org/"], link[rel="EditURI"], link[rel="shortlink"], link[type="application/json+oembed"], link[type="text/xml+oembed"], link[rel="alternate"][type="application/json"], meta[name="generator"]').remove();
  head.find('link[rel="alternate"][type="application/rss+xml"]').filter((_, el) => relativeUrl($(el).attr("href") || "") !== "/feed/").remove();
  // Inline <style> blocks in the head become cacheable files, same order.
  head.find("style").each((_, el) => {
    const css = $(el).html() || "";
    const id = $(el).attr("id");
    $(el).replaceWith(`<link rel="stylesheet"${id ? ` id="${id}"` : ""} href="${writeInlineCss(css)}" media="all">`);
  });
  $("link[href]").each((_, el) => {
    $(el).attr("href", relativeUrl($(el).attr("href") || ""));
  });
  $('meta[name="msapplication-TileImage"]').each((_, el) => {
    $(el).attr("content", relativeUrl($(el).attr("content") || ""));
  });
  $("script[src]").each((_, el) => {
    $(el).attr("src", relativeUrl($(el).attr("src") || ""));
  });
  $("script:not([src])").each((_, el) => {
    let js = $(el).html() || "";
    // Elementor's description of the current document: {"id":371,"title":"...","excerpt":"","featuredImage":false} on pages, {"id":0,"title":"...","excerpt":""} elsewhere.
    js = js.replace(/,"post":\{"id":\d+,"title":"(?:[^"\\]|\\.)*","excerpt":"(?:[^"\\]|\\.)*"(?:,"featuredImage":(?:false|"(?:[^"\\]|\\.)*"))?\}/, ',"post":[[@ctx:elementorPost]]');
    js = stripNonces(js);
    js = js.replace(/https?:\\\/\\\/(www\.)?cieloarlington\.com\\\//gi, "\\/").replace(/https?:\/\/(www\.)?cieloarlington\.com\//gi, "/").replace(/https?:\\\/\\\/(www\.)?cieloarlington\.com(?=")/gi, "");
    $(el).html(js);
  });
  // Body regions
  $("body").attr("class", "[[@ctxattr:bodyClass]]");
  $('body > header[data-elementor-type="header"]').replaceWith("[[@ctx:header]]");
  $('body > footer[data-elementor-type="footer"]').replaceWith("[[@ctx:footer]]");
  $('body > main#content, body > [data-elementor-type="wp-page"]').first().replaceWith("[[@ctx:content]]");
  $('body > [data-elementor-type="popup"]').remove();
  $("body").append("[[@ctx:popups]]");
  let html = $.html();
  html = relativizeTpl(html);
  const k = hash(html);
  shells.set(k, html);
  return k;
}

/* ---------------- Elementor templates (header, footers, popups) ---------------- */

const TEMPLATE_TITLES: Record<string, string> = { header: "Header & menu", footer: "Footer", popup: "Popup" };

function extractTemplate($: CheerioAPI, root: Element, ctx: ConvertCtx, note = "") {
  const id = Number(root.attribs["data-elementor-id"]);
  if (templateIds.has(id)) return id;
  templateIds.add(id);
  const kind = root.attribs["data-elementor-type"];
  const clone = $(root).clone();
  const children = (clone[0] as Element).children as AnyNode[];
  const nodes: Fields[] = [];
  const firstEl = children.find((c) => c.type === "tag");
  for (const c of children) if (c.type === "tag") nodes.push(convertElement($, c as Element, ctx));
  if (firstEl) $(firstEl).before("[[@nodes:content]]");
  for (const c of children.slice()) if (c.type === "tag") $(c).remove();
  docs.set(`template-${id}`, {
    _id: `template-${id}`,
    _type: "elementorTemplate",
    title: `${TEMPLATE_TITLES[kind] || "Template"}${note}`,
    kind,
    wpId: id,
    tpl: relativizeTpl(outer($, clone)),
    content: nodes,
  });
  return id;
}

/* ---------------- main loop ---------------- */

const htmlDir = join(SRC, "html");
const files = readdirSync(htmlDir).filter((f) => f.endsWith(".html"));
const pathFromFile = (f: string) => {
  const base = f.replace(/\.html$/, "");
  if (base === "home") return "/";
  if (base === "_404") return null;
  return `/${base.replace(/__/g, "/")}/`;
};

/** The <main> of the theme's own templates (default page template, archives, 404, search): heading and message become fields. */
function themeFrame($: CheerioAPI, frame: Cheerio<Element>, doc: Record<string, unknown>, opts: { message?: boolean } = {}) {
  const h1 = frame.find(".page-header h1.entry-title").first();
  if (h1.length) {
    doc.headingHtml = (h1.html() || "").trim();
    h1.html("[[@html:headingHtml]]");
  }
  const pc = frame.find(".page-content").first();
  if (opts.message && pc.length && (pc.html() || "").trim()) {
    doc.messageHtml = relativizeTpl((pc.html() || "").trim());
    pc.html("[[@html:messageHtml]]");
  }
}

let headerId = 0;
const footerUse = new Map<number, string[]>();

for (const file of files.sort()) {
  const path = pathFromFile(file);
  const html = readFileSync(join(htmlDir, file), "utf8");
  const $ = cheerio.load(html);
  resolveLazy($);
  const bodyClass = $("body").attr("class") || "";
  const pageIdM = /\bpage-id-(\d+)\b/.exec(bodyClass);
  const wpId = pageIdM ? Number(pageIdM[1]) : undefined;
  const ctx: ConvertCtx = { pageId: wpId, pagesByPath };

  const header = $('body > header[data-elementor-type="header"]')[0] as Element | undefined;
  if (!header) throw new Error(`${file}: no Elementor header`);
  // Templates are converted from a page without a current menu item, so no "current" class sticks.
  headerId = extractTemplate($, header, ctx);
  const footer = $('body > footer[data-elementor-type="footer"]')[0] as Element | undefined;
  if (!footer) throw new Error(`${file}: no Elementor footer`);
  const footerId = extractTemplate($, footer, ctx);
  footerUse.set(footerId, [...(footerUse.get(footerId) || []), path || "404"]);
  const popups = $('body > [data-elementor-type="popup"]').toArray().map((p) => extractTemplate($, p as Element, ctx));
  const seo = extractSeo($);
  const wp = wpId ? wpById.get(wpId) : undefined;

  // Content frame: the Elementor document itself (full-width template) or the theme's <main>.
  const frame = $('body > main#content, body > [data-elementor-type="wp-page"]').first().clone() as Cheerio<Element>;
  if (!frame.length) throw new Error(`${file}: no content frame`);
  const doc: Record<string, unknown> = { seo, bodyClass, footer: { _type: "reference", _ref: `template-${footerId}` } };
  if (popups.length) doc.popups = popups.map((id) => ({ _type: "reference", _key: `p${id}`, _ref: `template-${id}` }));
  const cls = new Set(bodyClass.split(/\s+/));
  const isArchive = cls.has("archive");
  const is404 = cls.has("error404");

  const root = frame.is('[data-elementor-type="wp-page"]') ? frame : (frame.find('[data-elementor-type="wp-page"]').first() as Cheerio<Element>);
  if (root.length) {
    const kids = (root[0].children as AnyNode[]).filter((k) => k.type !== "comment");
    const firstTag = kids.findIndex((k) => k.type === "tag");
    const run = firstTag >= 0 ? kids.slice(firstTag) : [];
    doc.content = convertChildren($, run, ctx);
    if (run.length) $(run[0]).before("[[@nodes:content]]");
    for (const k of run) $(k).remove();
  }
  if (frame.is("main")) themeFrame($, frame, doc, { message: !root.length });

  // What Elementor's frontend config says about the document (see buildShell).
  const ep = /,"post":\{"id":(\d+),"title":"((?:[^"\\]|\\.)*)","excerpt":"(?:[^"\\]|\\.)*"(,"featuredImage":false)?\}/.exec(html);
  if (!ep) throw new Error(`${file}: no Elementor post config`);
  // Pages: the title tag, URL-encoded (computed when rendered). Other views: WordPress' escaped title, kept as printed.
  if (!ep[3]) doc.elementorTitle = JSON.parse(`"${ep[2]}"`);

  doc.frameTpl = relativizeTpl(outer($, frame));
  doc.shell = buildShell($);

  if (is404) {
    Object.assign(doc, { _id: "notFound", _type: "notFoundPage", title: "Page not found" });
    docs.set("notFound", doc);
    continue;
  }
  if (isArchive) {
    const kind = cls.has("author") ? "author" : "category";
    const slug = path!.split("/").filter(Boolean).pop()!;
    const name = kind === "author" ? wpUsers.find((u) => u.slug === slug)?.name : wpCats.find((c) => c.slug === slug)?.name;
    Object.assign(doc, { _id: `archive-${kind}-${slug}`, _type: "archivePage", title: `${kind === "author" ? "Author" : "Category"}: ${name || slug}`, kind, path });
    docs.set(String(doc._id), doc);
    continue;
  }
  if (!wpId) {
    console.warn("No WordPress id for", file);
    continue;
  }
  const parent = wp?.parent ? wpById.get(wp.parent) : undefined;
  Object.assign(doc, {
    _id: `page-${wpId}`,
    _type: "page",
    title: decode(wp?.title.rendered || seo.title || ""),
    path,
    wpId,
    parent: parent ? { _type: "reference", _ref: `page-${parent.id}`, _weak: true } : undefined,
    ancestorPaths: (() => {
      const out: string[] = [];
      for (let a = parent; a; a = a.parent ? wpById.get(a.parent) : undefined) out.push(pathOf(a.link));
      return out;
    })(),
    wpTemplate: wp?.template || "default",
    // Search results: publish date and WordPress' excerpt (as printed, with entities).
    published: wp?.date ? `${wp.date}Z` : undefined,
    modified: wp?.modified ? `${wp.modified}Z` : undefined,
    excerptHtml: wp?.excerpt ? wp.excerpt.rendered.trim().replace(/^<p>|<\/p>$/g, "") : undefined,
  });
  docs.set(`page-${wpId}`, doc);
}

// Name the footers after where they are used.
for (const [id, paths] of footerUse) {
  const d = docs.get(`template-${id}`)!;
  d.title = paths.length === 1 && paths[0] === "/" ? "Footer (home page)" : "Footer (all other pages)";
}
const mainFooter = [...footerUse.entries()].sort((a, b) => b[1].length - a[1].length)[0][0];

/* ---------------- search results (Hello Elementor) ---------------- */

// <crawl-dir>/extra: the live results page (search.html, ?s=cielo) and the no-results page (search-empty.html, ?s=qqzzxxqq).
const extra = join(SRC, "extra");
if (existsSync(join(extra, "search.html")) && existsSync(join(extra, "search-empty.html"))) {
  const load = (f: string) => {
    const $ = cheerio.load(readFileSync(join(extra, f), "utf8"));
    resolveLazy($);
    return $;
  };
  const build = ($: CheerioAPI, word: string) => {
    const frame = $("body > main#content").clone() as Cheerio<Element>;
    const h1 = frame.find("h1.entry-title span").first();
    h1.text("[[@ctx:searchWords]]");
    const pc = frame.find(".page-content").first();
    const article = pc.find("article.post").first();
    let cardTpl: string | undefined;
    if (article.length) {
      const a = article.find("h2.entry-title a").first();
      a.attr("href", "[[@attr:path]]").text("[[@text:title]]");
      article.find("p").first().html("[[@html:excerptHtml]]");
      cardTpl = relativizeTpl(outer($, article));
      pc.html("[[@ctx:cards]]");
    } else {
      pc.html(`\n\t\t\t[[@html:emptyHtml]]\n\t`);
    }
    const seo = JSON.parse(JSON.stringify(extractSeo($)).split(word).join("{q}")) as Seo;
    const bodyClass = $("body").attr("class") || "";
    const footerId = Number($('body > footer[data-elementor-type="footer"]').attr("data-elementor-id"));
    const frameTpl = relativizeTpl(outer($, frame));
    const shell = buildShell($);
    return { frameTpl, shell, bodyClass, seo, cardTpl, footerId };
  };
  const $e = load("search-empty.html");
  const emptyHtml = ($e("body > main#content .page-content").html() || "").trim();
  const found = build(load("search.html"), "cielo");
  const empty = build($e, "qqzzxxqq");
  docs.set("searchPage", {
    _id: "searchPage",
    _type: "searchPage",
    title: "Search results",
    perPage: 10,
    seo: found.seo,
    footer: { _type: "reference", _ref: `template-${found.footerId}` },
    frameTpl: found.frameTpl,
    shell: found.shell,
    bodyClass: found.bodyClass,
    cardTpl: found.cardTpl,
    emptyHtml,
    emptyFrameTpl: empty.frameTpl,
    emptyShell: empty.shell,
    emptyBodyClass: empty.bodyClass,
  });
}

/* ---------------- form field labels ---------------- */

// Fluent Forms posts fields by name (names[first_name], input_mask); leads are sent with the labels.
const formFields: Record<string, { name: string; fields: Record<string, string>; rules?: unknown }> = {};
for (const file of files) {
  const $ = cheerio.load(readFileSync(join(htmlDir, file), "utf8"));
  $("form.frm-fluent-form").each((_, f) => {
    const id = String($(f).attr("data-form_id") || "");
    const entry = (formFields[id] ||= { name: $(f).find("legend").first().text().trim() || `Form ${id}`, fields: {} });
    $(f).find("input[name], textarea[name], select[name]").each((_, el) => {
      const name = $(el).attr("name") || "";
      if ($(el).attr("type") === "hidden" || entry.fields[name]) return;
      const label = $(f).find(`label[for="${$(el).attr("id")}"]`).first().text().trim() || $(el).attr("placeholder") || name;
      entry.fields[name] = label.replace(/\s+/g, " ").replace(/\s*\*$/, "");
    });
  });
  // Validation rules Fluent Forms prints with the form (required, email).
  for (const m of $.html().matchAll(/window\.fluent_form_ff_form_instance_(\d+)_\d+ = (\{[\s\S]*?\});\s*<\/script>/g)) {
    if (formFields[m[1]]) formFields[m[1]].rules = (JSON.parse(m[2]) as { rules?: unknown }).rules;
  }
}
writeFileSync(join(ROOT, "content/form-fields.json"), JSON.stringify(formFields, null, 1));

/* ---------------- settings ---------------- */

docs.set("siteSettings", {
  _id: "siteSettings",
  _type: "siteSettings",
  title: "Cielo",
  siteUrl: LEGACY_ORIGIN,
  header: { _type: "reference", _ref: `template-${headerId}` },
  footer: { _type: "reference", _ref: `template-${mainFooter}` },
  // What each form answers after a successful submission (WordPress kept this in the Fluent Forms settings).
  forms: Object.entries(formFields).map(([formKey, f]) => ({
    _type: "formSetting",
    _key: `form${formKey}`,
    name: f.name,
    formKey,
    message: "Thank you for your message. We will get in touch with you shortly",
  })),
});

mkdirSync(join(ROOT, "content"), { recursive: true });
mkdirSync(join(ROOT, "lib/generated"), { recursive: true });
// Referenced documents first, so the seed can be written in order.
const ORDER = ["elementorTemplate", "page", "archivePage", "notFoundPage", "searchPage", "siteSettings"];
const sorted = [...docs.values()].sort((a, b) => ORDER.indexOf(String(a._type)) - ORDER.indexOf(String(b._type)));
writeFileSync(join(ROOT, "content/seed.json"), JSON.stringify(sorted, null, 1));
writeFileSync(join(ROOT, "lib/generated/shells.json"), JSON.stringify(Object.fromEntries(shells)));
console.log(`docs: ${docs.size}, shells: ${shells.size}, templates: ${templateIds.size}`);
console.log("widgets", stats.widgets, "rich", stats.rich, "rich fallback", stats.richFallback);
