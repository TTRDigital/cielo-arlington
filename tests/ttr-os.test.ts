import test from "node:test";
import assert from "node:assert/strict";
import { osBody, osFields, sendToTtrOs, signBody } from "../lib/ttr-os.ts";
import { withTtrTracker, TTR_SCRIPT } from "../lib/site/ttr-tracker-html.ts";

const fields = { "Full Name": "Maria Gonzalez", Email: "maria@example.org", "Phone Number": "(703) 555-0142", Message: "Table for 6 on Friday?" };
const lead = { form: "Contact Form", fields, page: "https://cieloarlington.com/contact-us/", ip: "203.0.113.7", userAgent: "test" };

test("labelled fields become TTR OS lead fields", () => {
  assert.deepEqual(osFields("Contact Form", fields), [["name", "Maria Gonzalez"], ["email", "maria@example.org"], ["phone", "(703) 555-0142"], ["message", "Table for 6 on Friday?"], ["form", "Contact Form"]]);
  assert.deepEqual(osFields("F", { "Company Name": "Acme", "Your Name": "Al" }), [["name", "Al"], ["company_name", "Acme"], ["form", "F"]]);
});

test("the body carries the key, the page path and the fields", () => {
  const p = new URLSearchParams(osBody("abcdefghijklmnop1234", lead, 1_800_000_000_000));
  assert.equal(p.get("k"), "abcdefghijklmnop1234");
  assert.equal(p.get("p"), "/contact-us/");
  assert.equal(p.get("f_email"), "maria@example.org");
  assert.equal(p.get("f_form"), "Contact Form");
  assert.equal(p.get("ttr_ts"), "1800000000000");
  assert.equal(p.get("ttr_ip"), "203.0.113.7");
});

test("no site key: skipped, nothing sent", async () => {
  delete process.env.TTR_SITE_KEY; delete process.env.NEXT_PUBLIC_TTR_SITE_KEY;
  let called = false;
  const r = await sendToTtrOs(lead, (async () => { called = true; return new Response(null); }) as typeof fetch);
  assert.equal(r.ok, false); assert.equal(r.skipped, true); assert.equal(called, false);
});

test("signed send: header matches the body, TTR OS answer is read", async () => {
  process.env.TTR_SITE_KEY = "abcdefghijklmnop1234"; process.env.TTR_FORM_SECRET = "test-secret-not-real";
  let seen: { url: string; headers: Record<string, string>; body: string } | null = null;
  const ok = await sendToTtrOs(lead, (async (url: string, init: RequestInit) => {
    seen = { url, headers: init.headers as Record<string, string>, body: String(init.body) };
    return Response.json({ ok: true, outcome: "lead" });
  }) as unknown as typeof fetch);
  assert.equal(ok.ok, true);
  assert.equal(seen!.url, "https://portal.ttrdigitalmarketing.com/api/site/form");
  assert.equal(seen!.headers["x-ttr-signature"], signBody(seen!.body, "test-secret-not-real"));
  assert.equal(seen!.headers.origin, "https://cieloarlington.com");
  const spam = await sendToTtrOs(lead, (async () => Response.json({ ok: false, outcome: "refused", reason: "spam" })) as unknown as typeof fetch);
  assert.equal(spam.ok, true, "TTR OS received it and judged it spam");
  const bad = await sendToTtrOs(lead, (async () => Response.json({ ok: false, outcome: "refused", reason: "signature" }, { status: 401 })) as unknown as typeof fetch);
  assert.equal(bad.ok, false);
  const down = await sendToTtrOs(lead, (async () => { throw new Error("network"); }) as unknown as typeof fetch);
  assert.equal(down.ok, false);
  delete process.env.TTR_FORM_SECRET;
  const unsigned = await sendToTtrOs(lead, (async (_u: string, init: RequestInit) => {
    assert.equal((init.headers as Record<string, string>)["x-ttr-signature"], undefined);
    return new Response(null, { status: 204 });
  }) as unknown as typeof fetch);
  assert.equal(unsigned.ok, true);
  delete process.env.TTR_SITE_KEY;
});

test("tracker: added once before </head>, the form is skipped, nothing without a key", () => {
  const html = '<html><head><title>x</title></head><body><form data-form_id="3" id="fluentform_3" class="frm-fluent-form fluent_form_3" method="POST"></form><form class="search"></form></body></html>';
  assert.equal(withTtrTracker(html, ""), html);
  const out = withTtrTracker(html, "abcdefghijklmnop1234");
  assert.equal(out.split(TTR_SCRIPT).length, 2);
  assert.ok(out.includes(`data-site="abcdefghijklmnop1234" async></script>\n</head>`));
  assert.ok(out.includes('<form data-ttr-skip data-form_id="3"'));
  assert.ok(out.includes('<form class="search">'));
  assert.equal(withTtrTracker(out, "abcdefghijklmnop1234"), out, "running twice changes nothing");
});
