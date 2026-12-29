import { test } from "node:test";
import assert from "node:assert/strict";
import { withSpeed, speedFor, speed } from "../lib/site/speed-html.ts";

const PAGE = `<!DOCTYPE html><html lang="en-US"><head><meta charset="UTF-8">
<link rel="stylesheet" id="elementor-gf-forum-css" href="https://fonts.googleapis.com/css?family=Forum:400&amp;display=swap" media="all">
<link rel="stylesheet" id="elementor-post-371-css" href="/wp-content/uploads/elementor/css/post-371.css?ver=1" media="all">
<script src="/wp-includes/js/jquery/jquery.min.js?ver=3.7.1" id="jquery-core-js"></script>
<script src="/wp-includes/js/jquery/jquery-migrate.min.js?ver=3.6.0" id="jquery-migrate-js"></script>
<script type="application/ld+json">{"@type":"Restaurant"}</script>
</head><body><div data-elementor-type="wp-page"><img loading="lazy" decoding="async" class="attachment-large size-large wp-image-175" src="/hero-element.png" alt=""><img loading="lazy" class="wp-image-9" src="/b.png" alt=""></div>
<script>jQuery.uiBackCompat = true;</script><script src="/wp-includes/js/jquery/ui/core.min.js"></script></body></html>`;
const file = { version: 1, pages: { "/": { preload: ["/wp-content/uploads/2026/08/cielo_hero_clean-scaled.png"] }, "/contact-us/": { eager: ["wp-image-175"] } } };

test("phone speed: loading order only, nothing on screen changes and every script keeps its order (TTR-6047)", () => {
  const home = withSpeed(PAGE, "/", file), head = home.slice(0, home.indexOf("</head>"));
  // preconnect and the banner's preload first in <head>
  assert.match(head, /<head><!-- ttr-speed --><link rel="preconnect" href="https:\/\/fonts\.googleapis\.com"><link rel="preconnect" href="https:\/\/fonts\.gstatic\.com" crossorigin><link rel="preload" as="image" href="\/wp-content\/uploads\/2026\/08\/cielo_hero_clean-scaled\.png" fetchpriority="high">/);
  // Google Fonts no longer block the first paint, with a copy for browsers without scripts; other stylesheets stay as they were
  assert.match(head, /href="https:\/\/fonts\.googleapis\.com\/css\?family=Forum:400&amp;display=swap" media="print" onload="this\.media='all'"><noscript><link rel="stylesheet" id="elementor-gf-forum-css" href="https:\/\/fonts\.googleapis\.com[^>]*media="all"><\/noscript>/);
  assert.match(head, /post-371\.css\?ver=1" media="all">/);
  // jQuery out of <head>, just before the first script in <body>, so the inline jQuery line and jQuery UI still come after it
  assert.doesNotMatch(head, /jquery/);
  const order = [...home.matchAll(/<script\b([^>]*)>([^<]*)/g)].map((m) => /src="([^"]+)"/.exec(m[1])?.[1].split("/").pop()?.split("?")[0] ?? m[2].slice(0, 20));
  assert.deepEqual(order, ['{"@type":"Restaurant', "jquery.min.js", "jquery-migrate.min.js", "jQuery.uiBackCompat ", "core.min.js"]);
  // the home page's pictures are untouched (no eager entry for it)
  assert.match(home, /<img loading="lazy" decoding="async" class="attachment-large size-large wp-image-175"/);
  assert.equal(withSpeed(home, "/", file), home, "running twice changes nothing");
});

test("phone speed: a page's first picture loads at once with high priority; others stay lazy; no entry, no picture change", () => {
  const contact = withSpeed(PAGE, "/contact-us", file);
  assert.match(contact, /<img decoding="async" class="attachment-large size-large wp-image-175" src="\/hero-element\.png" alt="" fetchpriority="high">/);
  assert.match(contact, /<img loading="lazy" class="wp-image-9"/, "only the named picture");
  assert.doesNotMatch(contact, /rel="preload" as="image"/, "no preload on this page");
  const other = withSpeed(PAGE, "/events/", file);
  assert.equal((other.match(/loading="lazy"/g) || []).length, 2);
  assert.doesNotMatch(withSpeed(PAGE.replace(/<head>/, "<head data-x>"), "/", { version: 1, pages: {} }), /rel="preload"/);
  assert.equal(withSpeed("<p>no head</p>", "/", file), "<p>no head</p>");
});

test("seo/speed.json: the home banner and /contact-us/'s first picture", () => {
  assert.deepEqual(speedFor("/"), { preload: ["https://cieloarlington.com/wp-content/uploads/2026/08/cielo_hero_clean-scaled.png"] }, "the same address its Elementor stylesheet uses, so the browser reuses it");
  assert.deepEqual(speedFor("/contact-us"), { eager: ["wp-image-175"] });
  assert.deepEqual(speedFor("/about-us/"), {});
  for (const p of Object.values(speed.pages)) for (const c of p.eager ?? []) assert.match(c, /^wp-image-\d+$/);
});
