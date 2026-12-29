import { test } from "node:test";
import assert from "node:assert/strict";
import { withA11y } from "../lib/site/a11y-html.ts";

test("accessibility attributes only, nothing on screen changes (TTR-5611)", () => {
  const page = `<body><a class="skip-link screen-reader-text" href="#content">Skip to content</a><header><a class="elementor-button" href="#elementor-action%3Aaction%3Doff_canvas%3Atoggle%26settings%3Dx">
<span class="elementor-button-content-wrapper"><span class="elementor-button-icon"><svg width="40"><rect width="39"></rect></svg></span></span></a></header>
<div data-elementor-type="wp-page" data-elementor-id="371" class="elementor elementor-371"><iframe src="https://x.tripleseat.com/dynamic_party_request/1" style="border:0;"></iframe></div>
<a href="#elementor-action%3Aaction%3Doff_canvas%3Atoggle%26settings%3Dy">Menu words</a></body>`;
  const out = withA11y(page);
  assert.match(out, /<div data-elementor-type="wp-page" data-elementor-id="371" class="elementor elementor-371" role="main" id="content">/);
  assert.match(out, /off_canvas%3Atoggle%26settings%3Dx" aria-label="Menu">/);
  assert.doesNotMatch(out, /settings%3Dy" aria-label/, "a link with words keeps them as its name");
  assert.match(out, /<iframe title="Event request form" src=/);
  assert.equal(withA11y(out), out, "running twice changes nothing");
  assert.equal(out.replace(/ role="main" id="content"| aria-label="Menu"| title="Event request form"/g, ""), page);
});
