import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSiteData, resolvePath, resolveSearch, type SeedDoc } from "../lib/site/local.ts";
import { CLOSE_LABEL, MOTION_STYLE, OPEN_LABEL, withMenuKeys } from "../lib/site/menu-html.ts";
import { renderDocument } from "../lib/site/render.ts";

const docs = JSON.parse(readFileSync(new URL("../content/seed.json", import.meta.url), "utf8")) as SeedDoc[];
const LABELS = new RegExp(` aria-label="(?:${OPEN_LABEL}|${CLOSE_LABEL})"`, "g");
const NAV = /<nav\b[^>]*elementor-nav-menu__container[\s\S]*?<\/nav>/g;

test("menu: Tab reaches every link and its buttons have a name, on every kind of page, and nothing else on the page changes", () => {
  const paths = docs.filter((d) => d._type === "page" || d._type === "archivePage").map((d) => String(d.path));
  const pages = [...paths, "/no-such-page/"].map((path) => ({ path, resolved: resolvePath(docs, path) }));
  for (const q of ["cielo", "qqzzxxqq"]) pages.push({ path: "/", resolved: resolveSearch(docs, q) });
  assert.ok(pages.length > 8);
  for (const { path, resolved } of pages) {
    const before = renderDocument(resolved!, buildSiteData(docs), path, { projectId: "test", dataset: "test" });
    const after = withMenuKeys(before);
    const menus = after.match(NAV) || [];
    assert.equal(menus.length, 1, path);
    const menu = menus[0]!;
    assert.equal(menu.match(/<a /g)?.length, 11, path);
    assert.doesNotMatch(menu, /tabindex|<nav[^>]*aria-hidden/, path);
    const buttons = [...after.matchAll(/<a\b[^>]*off_canvas%3A(\w+?)%[^>]*? aria-label="([^"]*)">/g)].map((m) => [m[1], m[2]]);
    assert.deepEqual(buttons, [["close", CLOSE_LABEL], ["toggle", OPEN_LABEL]], path);
    assert.equal(after.split(MOTION_STYLE).length, 2, path);
    const rest = after.replace(NAV, "").replace(LABELS, "").replace(`${MOTION_STYLE}\n`, "");
    assert.equal(rest, before.replace(NAV, ""), path);
    // Closed, the panel around the menu keeps its links out of reach.
    assert.match(after.slice(0, after.indexOf(menu)), /<div id="off-canvas-\w+" class="e-off-canvas"[^>]* inert=""(?![\s\S]*class="e-off-canvas")/, path);
    assert.equal(withMenuKeys(after), after, "running twice changes nothing");
  }
});

test("menu: a button with words or a name of its own keeps it, and a page without the panel stays as it is", () => {
  const href = 'href="#elementor-action%3Aaction%3Doff_canvas%3Atoggle%26settings%3Dx"';
  for (const html of [`<a ${href}><span>Menu</span></a>`, `<a ${href} aria-label="Menu"><svg></svg></a>`, '<head></head><a href="/x/"><svg></svg></a>'])
    assert.equal(withMenuKeys(html), html);
});
