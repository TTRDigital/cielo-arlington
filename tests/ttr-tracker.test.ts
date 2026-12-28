import test from "node:test";
import assert from "node:assert/strict";
import { trackerKey, withTtrTracker, TTR_SCRIPT } from "../lib/site/ttr-tracker-html.ts";

test("tracker: added once before </head>, nothing without a good key", () => {
  const html = "<html><head><title>x</title></head><body><form data-ttr-skip></form></body></html>";
  assert.equal(withTtrTracker(html, ""), html);
  assert.equal(withTtrTracker(html, "short"), html);
  assert.equal(withTtrTracker(html, 'abc"><script>'), html);
  const out = withTtrTracker(html, "abcdefghijklmnop1234");
  assert.equal(out.split(TTR_SCRIPT).length, 2);
  assert.ok(out.includes('data-site="abcdefghijklmnop1234" async></script>\n</head>'));
  assert.equal(withTtrTracker(out, "abcdefghijklmnop1234"), out, "running twice changes nothing");
});

test("tracker: the new design's layout asks for the key by the same rule", () => {
  assert.equal(trackerKey(" abcdefghijklmnop1234 "), "abcdefghijklmnop1234");
  for (const bad of ["", "short", 'abc"><script>']) assert.equal(trackerKey(bad), "");
});
