import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildSiteData, resolvePath, resolveSearch, type SeedDoc } from "../lib/site/local.ts";
import { withMenuKeys } from "../lib/site/menu-html.ts";
import { renderDocument } from "../lib/site/render.ts";

const docs = JSON.parse(readFileSync(new URL("../content/seed.json", import.meta.url), "utf8")) as SeedDoc[];
const NAV = /<nav\b[^>]*elementor-nav-menu__container[\s\S]*?<\/nav>/g;

test("menu: Tab reaches every link, on every kind of page, and nothing else on the page changes", () => {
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
    assert.equal(after.replace(NAV, ""), before.replace(NAV, ""), path);
    // Closed, the panel around the menu keeps its links out of reach.
    assert.match(after.slice(0, after.indexOf(menu)), /<div id="off-canvas-\w+" class="e-off-canvas"[^>]* inert=""(?![\s\S]*class="e-off-canvas")/, path);
    assert.equal(withMenuKeys(after), after, "running twice changes nothing");
  }
});
