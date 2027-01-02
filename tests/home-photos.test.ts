import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import shells from "../lib/generated/shells.json" with { type: "json" };

const PUBLIC = new URL("../public", import.meta.url).pathname;
const css = readFileSync(`${PUBLIC}/wp-content/uploads/elementor/css/post-371.css`, "utf8");
const home = Object.values(shells).filter((html) => html.includes("/post-371.css"));

/** The first section's photo in a piece of the stylesheet. */
const firstPhoto = (part: string) => /element-07889e5 > \.elementor-motion-effects-container > \.elementor-motion-effects-layer\{background-image:url\("([^"]+)"\)/.exec(part)?.[1];

test("home page: the photo named early is the one the stylesheet shows, at every width", () => {
  assert.equal(home.length, 1);
  const named = [...home[0].matchAll(/<link rel="preload" as="image" href="([^"]+)" media="([^"]+)" fetchpriority="high">/g)].map((m) => [m[2], m[1]]);
  const [all, phone] = css.split("@media(max-width:480px)");
  assert.deepEqual(named, [
    ["(max-width:480px)", firstPhoto(phone)],
    ["(min-width:481px)", firstPhoto(all)],
  ]);
  for (const [, file] of named) assert.ok(existsSync(PUBLIC + file), file);
  // Before the viewport tag a phone would load both files.
  assert.ok(home[0].indexOf('name="viewport"') < home[0].indexOf('rel="preload"'));
});

test("home page: every phone photo exists", () => {
  const files = [...css.split("@media(max-width:480px)")[1].matchAll(/url\("([^"]+)"\)/g)].map((m) => m[1]);
  assert.equal(files.length, 3);
  for (const file of files) assert.ok(existsSync(PUBLIC + file), file);
});
