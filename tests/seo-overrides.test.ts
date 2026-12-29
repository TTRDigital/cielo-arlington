// The SEO fields kept in seo/overrides.json (TTR-5955): which entry a page gets, what it changes in the page's <head>,
// when its structured data replaces the page's own, and which pictures get alt text from the file.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { altFor, overrideFor, overrideSchema, overrides, pageKey, pictureKey, type SeoOverrides } from "../lib/seo-overrides.ts";
import { renderSeo, seoWithOverride, type Seo } from "../lib/render/seo.ts";
import { renderImage } from "../lib/render/template.ts";

const BUSINESS = { "@context": "https://schema.org", "@type": "Restaurant", name: "A" };
const GRAPH = { "@context": "https://schema.org", "@graph": [{ "@type": "WebPage", name: "B" }] };
const file = (pages: SeoOverrides["pages"]): SeoOverrides => ({ version: 1, pages });
const OWN: Seo = {
  title: "About Us - Cielo",
  description: "Own words",
  canonical: "https://cieloarlington.com/about-us/",
  ogTitle: "About Us - Cielo",
  ogDescription: "Own words",
  ogUrl: "https://cieloarlington.com/about-us/",
  twitterTitle: "About Us - Cielo",
  schema: JSON.stringify({ "@context": "https://schema.org", "@graph": [{ "@type": "WebPage" }, { "@type": "Organization", "@id": "#org" }] }),
};
const BIZ = JSON.stringify({ "@type": "Restaurant", name: "Cielo Supper Club" });

test("the file in the repo is one the site can read: real page addresses and valid structured data", () => {
  assert.equal(overrides.version, 1);
  assert.equal(typeof overrides.pages, "object");
  for (const [path, entry] of Object.entries(overrides.pages)) {
    assert.match(path, /^\/([a-z0-9-]+\/)*[a-z0-9-]*$/, path);
    if (entry.jsonLd) assert.ok(overrideSchema(entry), `${path}: structured data`);
  }
});

test("a page gets its own entry, with or without the slash, and no other page's", () => {
  const f = file({ "/": { title: "Home" }, "/about-us/": { title: "About" }, "/new/menu": { title: "Menus" } });
  assert.equal(pageKey("/about-us/"), pageKey("/about-us"));
  assert.equal(overrideFor("/", f).title, "Home");
  assert.equal(overrideFor("/about-us", f).title, "About");
  assert.equal(overrideFor("/about-us/", f).title, "About");
  assert.equal(overrideFor("/new/menu/", f).title, "Menus");
  assert.deepEqual(overrideFor("/events/", f), {});
  assert.deepEqual(overrideFor("/anything/", file({})), {});
});

test("an empty entry changes nothing in the head", () => {
  assert.equal(seoWithOverride(OWN, {}), OWN);
  assert.equal(seoWithOverride(undefined, {}), undefined);
  assert.equal(renderSeo(seoWithOverride(OWN, {}), "https://cieloarlington.com", BIZ), renderSeo(OWN, "https://cieloarlington.com", BIZ));
});

test("title, description and canonical are printed exactly as the file has them, also for Open Graph and Twitter", () => {
  const html = renderSeo(seoWithOverride(OWN, { title: "New & better title", description: "New words", canonical: "/about-us/" }), "https://preview.example.com", BIZ);
  assert.ok(html.includes("<title>New &amp; better title</title>"));
  assert.ok(html.includes('<meta name="description" content="New words" />'));
  assert.ok(html.includes('<link rel="canonical" href="https://preview.example.com/about-us/" />'));
  assert.ok(html.includes('<meta property="og:title" content="New &amp; better title" />'));
  assert.ok(html.includes('<meta property="og:description" content="New words" />'));
  assert.ok(html.includes('<meta property="og:url" content="https://preview.example.com/about-us/" />'));
  assert.ok(html.includes('<meta name="twitter:title" content="New &amp; better title" />'));
  assert.ok(!html.includes("Own words") && !html.includes("About Us - Cielo"));
});

test("structured data: one block, a list, and a list with an @graph block", () => {
  for (const v of [BUSINESS, GRAPH, [BUSINESS, { "@type": "BreadcrumbList" }], [BUSINESS, GRAPH]]) assert.deepEqual(overrideSchema({ jsonLd: JSON.stringify(v) }), v);
});

test("structured data that isn't valid, has no @type or lists ratings is left out, so the page keeps its own", () => {
  const bad = ["", "not json", "{}", "[]", "null", "7", '"x"', '{"name":"no type"}', '[{"@type":"WebPage"},{"name":"x"}]', '{"@graph":[]}', '{"@graph":[{"name":"x"}]}', '{"@type":"Restaurant","aggregateRating":{"@type":"AggregateRating"}}', '{"@type":"Restaurant","review":[]}'];
  for (const b of bad) assert.equal(overrideSchema({ jsonLd: b }), null, b);
  assert.equal(overrideSchema({ title: "Only a title" }), null);
  assert.equal(seoWithOverride(OWN, { jsonLd: "not json" }), OWN);
});

test("structured data from the file replaces the page's whole graph, business block included, printed once", () => {
  const jsonLd = JSON.stringify([BUSINESS, GRAPH]);
  // The renderer leaves the business details out when the file has the page's structured data (lib/site/render.ts).
  const html = renderSeo(seoWithOverride(OWN, { jsonLd }), undefined, undefined);
  const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  assert.equal(blocks.length, 1);
  assert.deepEqual(JSON.parse(blocks[0]), [BUSINESS, GRAPH]);
  assert.ok(!html.includes("Cielo Supper Club") && !html.includes('"Organization"'));
  assert.ok(html.includes("<title>About Us - Cielo</title>"), "the title stays the page's own");
  const render = readFileSync(new URL("../lib/site/render.ts", import.meta.url), "utf8");
  assert.match(render, /renderSeo\(seoWithOverride\(seo, override\), opts\.origin, overrideSchema\(override\) \? undefined : data\.settings\.businessSchema\)/);
});

test("one picture has one key with or without the host or a query", () => {
  assert.equal(pictureKey("https://cieloarlington.com/wp-content/uploads/2024/06/a.jpg"), "/wp-content/uploads/2024/06/a.jpg");
  assert.equal(pictureKey("/wp-content/uploads/2024/06/a.jpg?w=800#x"), "/wp-content/uploads/2024/06/a.jpg");
  assert.equal(pictureKey("https://cdn.sanity.io/images/p/production/abc-800x600.jpg?w=640&auto=format"), "/images/p/production/abc-800x600.jpg");
  assert.notEqual(pictureKey("/wp-content/uploads/a.jpg"), pictureKey("/wp-content/uploads/a-2.jpg"));
});

test("alt text from the file, by any of the picture's addresses; none when the file has none", () => {
  const f = file({ "/": { alt: { "https://cieloarlington.com/wp-content/uploads/2024/06/bar.jpg": "The bar at night" } }, "/events/": { alt: { "/new/img/brunch-l.webp": "Brunch table" } } });
  assert.equal(altFor(["/wp-content/uploads/2024/06/bar.jpg"], f), "The bar at night");
  assert.equal(altFor([undefined, "https://preview.example.com/wp-content/uploads/2024/06/bar.jpg?x=1"], f), "The bar at night");
  assert.equal(altFor(["/new/img/brunch-s.webp", "/new/img/brunch-l.webp"], f), "Brunch table");
  assert.equal(altFor(["/wp-content/uploads/2024/06/other.jpg"], f), undefined);
  assert.equal(altFor([], f), undefined);
});

test("with the repo's file, pictures print exactly as before", () => {
  const ctx = { path: "/", values: {}, image: { projectId: "p", dataset: "production" } };
  assert.equal(renderImage({ src: "/wp-content/uploads/a.jpg", alt: "Own text", width: "10" }, ctx), '<img width="10" src="/wp-content/uploads/a.jpg" alt="Own text">');
  assert.equal(renderImage({ src: "/wp-content/uploads/a.jpg", alt: "" }, ctx), '<img src="/wp-content/uploads/a.jpg" alt="">');
  assert.equal(renderImage({ src: "/wp-content/uploads/a.jpg" }, ctx), '<img src="/wp-content/uploads/a.jpg">');
});

test("every redesign page takes its metadata and structured data from the file", () => {
  for (const p of ["", "menu/", "about-us/", "events/", "gallery/", "contact-us/"]) {
    const code = readFileSync(new URL(`../app/new/${p}page.tsx`, import.meta.url), "utf8");
    assert.ok(code.includes(`newMetadata("/new/${p}"`), `${p} metadata`);
    assert.ok(code.includes(`<NewJsonLd path="/new/${p}" />`), `${p} structured data`);
  }
});
