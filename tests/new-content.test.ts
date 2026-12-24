import assert from "node:assert/strict";
import test from "node:test";
import { defaults } from "../app/new/_content.ts";
import { blank, merge } from "../app/new/_merge.ts";

test("with nothing in the CMS the built-in content is shown", () => {
  assert.deepEqual(merge(defaults.newHome, undefined), defaults.newHome);
  assert.deepEqual(merge(defaults.newHome, { _id: "newHome" }), defaults.newHome);
});

test("a CMS word replaces the built-in one; an emptied field falls back", () => {
  const out = merge(defaults.newHome, { hero: { line1: "Hello.", text: "  " } });
  assert.equal(out.hero.line1, "Hello.");
  assert.equal(out.hero.text, defaults.newHome.hero.text);
  assert.equal(out.hero.photo.file, "hero-dining");
});

test("a CMS list replaces the built-in list and new items start empty", () => {
  const out = merge(defaults.newShared, { questions: [{ q: "New?", a: "Yes." }, { q: "Only a question" }] });
  assert.deepEqual(out.questions, [{ q: "New?", a: "Yes." }, { q: "Only a question", a: "" }]);
  assert.equal(merge(defaults.newShared, { questions: [] }).questions.length, defaults.newShared.questions.length);
});

test("uploads are carried beside the built-in file", () => {
  const upload = { _type: "image", asset: { _ref: "image-abc-800x600-jpg" } };
  const out = merge(defaults.newHome, { hero: { photo: { upload, alt: "New" } } });
  assert.deepEqual(out.hero.photo, { file: "hero-dining", alt: "New", upload });
});

test("blank keeps the shape and drops the words", () => {
  assert.deepEqual(blank({ a: "x", b: { c: "y" }, d: ["z"] }), { a: "", b: { c: "" }, d: [] });
});
