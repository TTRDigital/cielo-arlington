// New pages TTR OS writes, in the current design (content/new-page-template.json, lib/site/new-page.ts): the page is built the way TTR OS's
// nodesPage builds it (a banner container with the H1, a body container with H2/H3 headings and text), and renders with the site's header,
// footer and /about-us/ styles. Body headings take About's section heading. Every page the site already has is printed exactly as before.
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { NEW_PAGE, isTtrNewPage, layOutNewPage } from "../lib/site/new-page.ts";
import { buildSiteData, type SeedDoc } from "../lib/site/local.ts";
import { renderDocument, type PageDoc } from "../lib/site/render.ts";

const seed = JSON.parse(readFileSync(new URL("../content/seed.json", import.meta.url), "utf8")) as SeedDoc[];
const h = (tpl: string, level: number) => tpl.replace(/<h1/gi, `<h${level}`).replace(/<\/h1>/gi, `</h${level}>`);
const span = (text: string) => ({ _type: "span", _key: "s", text, marks: [] });
const para = (key: string, text: string) => ({ _type: "block", _key: key, style: "normal", markDefs: [], children: [span(text)] });

/** The same shape TTR OS's nodesPage (lib/connectors/sanity.ts in TTR OS) writes from the template. */
function ttrPage(title: string) {
  const heading = (key: string, text: string, level: 1 | 2 | 3) => ({ _key: key, _type: "elHeading", elId: key.slice(0, 8), title: text, widget: "heading", tpl: level === 1 ? NEW_PAGE.heading : h(NEW_PAGE.heading, level) });
  const text = (key: string, body: unknown[]) => ({ _key: key, _type: "elText", elId: key.slice(0, 8), body, widget: "text-editor", tpl: NEW_PAGE.text });
  return {
    _id: "drafts.ttr-sample", _type: "page", title, path: "/private-dining-arlington/", shell: NEW_PAGE.shell, frameTpl: NEW_PAGE.frameTpl, seo: { title: `${title} | Cielo` },
    content: [
      { _key: "banner000000", _type: "elContainer", elId: "banner00", tpl: NEW_PAGE.banner, children: [heading("title0000000", title, 1)] },
      { _key: "body00000000", _type: "elContainer", elId: "body0000", tpl: NEW_PAGE.body, children: [
        text("t0000000000a", [para("a", "Plan a private dinner on the rooftop with a menu made for your group.")]),
        heading("h0000000000b", "Rooms and seating", 2),
        text("t0000000000c", [para("c", "The terrace seats small groups and the main room takes larger parties.")]),
        heading("h0000000000d", "Menus", 3),
      ] },
    ],
  };
}

test("a TTR OS new page renders in the current design: About's styles, banner H1, section headings, body text, header and footer", () => {
  const doc = ttrPage("Private Dining in Arlington");
  assert.ok(isTtrNewPage(doc.content));
  const data = buildSiteData(seed);
  const html = renderDocument({ kind: "page", doc: doc as unknown as PageDoc, ancestors: [] }, data, doc.path, { projectId: "wjmhffht", dataset: "production", origin: "https://cieloarlington.com" });
  assert.match(html, /post-162\.css/, "the shell loads About's styles");
  assert.match(html, /elementor-element-fbf6295[\s\S]*<h1 class="elementor-heading-title[^"]*">Private Dining in Arlington<\/h1>/);
  assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, "one H1");
  assert.match(html, /elementor-element-a921177[^>]*>\s*<h2 class="elementor-heading-title[^"]*">Rooms and seating\s*<\/h2>/);
  assert.match(html, /elementor-element-a921177[^>]*>\s*<h3 class="elementor-heading-title[^"]*">Menus\s*<\/h3>/);
  assert.doesNotMatch(html, /elementor-element-4af858f[^>]*>\s*<h[23]/, "no body heading in the 100px banner style");
  assert.match(html, /elementor-element-08843db[^>]*>[\s\S]*Plan a private dinner on the rooftop/);
  const about = seed.find((d) => d.path === "/about-us/")!;
  const aboutHtml = renderDocument({ kind: "page", doc: about as unknown as PageDoc, ancestors: [] }, data, "/about-us/", { projectId: "wjmhffht", dataset: "production", origin: "https://cieloarlington.com" });
  const chrome = (s: string) => [s.slice(0, s.indexOf("data-elementor-type=\"wp-page\"")).replace(/<title>[\s\S]*?<\/title>|<meta[^>]*>|<link rel="canonical"[^>]*>|<script type="application\/ld\+json"[\s\S]*?<\/script>/g, "").length > 0, /elementor-location-header/.test(s), /elementor-location-footer/.test(s)];
  assert.deepEqual(chrome(html), chrome(aboutHtml), "same header and footer as About");
});

test("every page the site already has is printed exactly as stored", () => {
  for (const d of seed) {
    if (!Array.isArray(d.content)) continue;
    assert.equal(isTtrNewPage(d.content), false, String(d.path ?? d._id));
    assert.equal(layOutNewPage(d.content), d.content);
  }
});

test("only the body's headings change; a heading TTR OS didn't make from the template stays", () => {
  const doc = ttrPage("Events");
  const out = layOutNewPage(doc.content) as typeof doc.content;
  assert.equal(out[0], doc.content[0], "the banner and its H1 stay");
  const kids = out[1].children as { tpl: string; title?: string }[];
  assert.equal(kids[1].tpl, NEW_PAGE.bodyHeading);
  assert.match(kids[3].tpl, /^<div class="elementor-element elementor-element-a921177[\s\S]*<h3 /);
  assert.equal(kids[0], doc.content[1].children[0], "text stays");
  const other = { ...doc, content: [doc.content[0], { ...doc.content[1], children: [{ _type: "elHeading", tpl: "<h2>own</h2>", title: "x" }] }] };
  const laid = layOutNewPage(other.content) as typeof other.content;
  assert.deepEqual(laid[1].children, other.content[1].children);
  assert.match(String(laid[1].tpl), /^<div class="elementor-element elementor-element-0216235[^>]*style="--padding-left:20px;--padding-right:20px;"/, "the body sits 20px in");
});
