import test from "node:test";
import assert from "node:assert/strict";
import { createHmac, timingSafeEqual } from "node:crypto";
import { deliverLead, type Lead } from "../lib/lead.ts";
import { ttrOsBody, ttrOsSettings, ttrOsSignature } from "../lib/ttr-os.ts";

// No message leaves the machine: fetch is replaced, and only these two addresses are known to it.
const SECRET = "a".repeat(64);
const OS = "http://os.test";
const MAIL = "http://mail.test/email";
const KEPT = () => Response.json({ ok: true, outcome: "lead", reason: null });

/** TTR OS's own check of a signed send: the whole body, and no more than 5 minutes old. */
function accepts(raw: string, sig: string, secret = SECRET, now = Date.now()) {
  const want = Buffer.from(createHmac("sha256", secret).update(raw, "utf8").digest("hex"), "hex");
  const got = Buffer.from(sig, "hex");
  return want.length === got.length && timingSafeEqual(want, got) && Math.abs(now - Number(new URLSearchParams(raw).get("ttr_ts"))) <= 5 * 60_000;
}

let os: () => Response | Promise<Response>;
let mail: () => Response;
let handed: { url: string; body: string; headers: Record<string, string> }[];
let emails: { From: string; To: string }[];
let log: string;

test.beforeEach(() => {
  for (const k of ["GHL_WEBHOOK_URL", "RESEND_API_KEY", "NEXT_PUBLIC_TTR_SITE_KEY", "LEAD_EMAIL_FROM"]) delete process.env[k];
  Object.assign(process.env, { TTR_SITE_KEY: "cielo-key", TTR_FORM_SECRET: SECRET, TTR_OS_URL: `${OS}/`, POSTMARK_SERVER_TOKEN: "fake", POSTMARK_API_URL: MAIL, LEAD_EMAIL_TO: "staff@example.com, owner@example.com" });
  os = KEPT;
  mail = () => new Response("{}");
  handed = [];
  emails = [];
  log = "";
  globalThis.fetch = async (url, init) => {
    if (url === MAIL) {
      emails.push(JSON.parse(String(init?.body)));
      return mail();
    }
    assert.equal(url, `${OS}/api/site/form`);
    handed.push({ url, body: String(init?.body), headers: init?.headers as Record<string, string> });
    return os();
  };
  console.error = console.warn = (...a: unknown[]) => void (log += `${a.join(" ")}\n`);
});

const guest = (over: Partial<Lead> = {}, fields: Record<string, string> = {}) =>
  deliverLead({
    form: "Contact Form",
    page: "https://cieloarlington.com/contact-us/?utm_source=google",
    ip: "203.0.113.7",
    userAgent: "Phone",
    fields: { "Full Name": "Dana Smith", Email: "dana@example.com", "Phone Number": "(571) 555-0123", Message: "Table for six?", ...fields },
    ...over,
  });

test("a guest's message is emailed and handed to TTR OS, signed so that TTR OS accepts it", async () => {
  const d = await guest();
  assert.deepEqual([d.ok, d.emailFailed], [true, false]);
  assert.equal(emails.length, 1);
  assert.equal(emails[0].To, "staff@example.com,owner@example.com");
  assert.equal(handed.length, 1);
  const { body, headers } = handed[0];
  assert.ok(accepts(body, headers["x-ttr-signature"]));
  assert.ok(!accepts(`${body}&f_x=1`, headers["x-ttr-signature"]), "a changed body fails");
  assert.ok(!accepts(body, headers["x-ttr-signature"], "b".repeat(64)), "another secret fails");
  const p = Object.fromEntries(new URLSearchParams(body));
  delete p.ttr_ts;
  assert.deepEqual(p, {
    k: "cielo-key", p: "/contact-us/", r: "", u: "https://cieloarlington.com/contact-us/?utm_source=google",
    f_form: "Contact Form", f_name: "Dana Smith", f_email: "dana@example.com", f_phone: "(571) 555-0123", f_message: "Table for six?",
    f_utm_source: "google", ttr_bot: "unknown", ttr_ip: "203.0.113.7",
  });
  assert.equal(headers["User-Agent"], "Phone");
  assert.equal(headers["X-Forwarded-For"], "203.0.113.7");
});

test("whatever TTR OS does, the restaurant gets its email and the guest the usual answer", async () => {
  const cases: [string, () => Response | Promise<Response>, number, RegExp][] = [
    ["refuses it", () => Response.json({ ok: false, outcome: "refused", reason: "rate_limit" }), 1, /answered 200 \(refused, rate_limit\)/],
    ["has another secret", () => Response.json({ ok: false, outcome: "refused", reason: "signature" }, { status: 401 }), 1, /answered 401 \(refused, signature\)/],
    ["gives an empty answer", () => new Response(null, { status: 204 }), 1, /answered 204/],
    ["answers with a page", () => new Response("<html>dana@example.com</html>"), 1, /answered 200:/],
    ["is down", () => Response.json({ ok: false, outcome: "error" }, { status: 500 }), 2, /answered 500 \(error\)/],
    ["never answers", () => Promise.reject(new DOMException("timed out", "TimeoutError")), 1, /did not answer in time/],
    ["cannot be reached", () => Promise.reject(new TypeError("fetch failed for dana@example.com")), 2, /could not be reached \(TypeError\)/],
  ];
  for (const [what, answer, tries, reason] of cases) {
    os = answer;
    handed = [];
    emails = [];
    log = "";
    const d = await guest();
    assert.deepEqual([d.ok, d.emailFailed], [true, false], what);
    assert.equal(emails.length, 1, what);
    assert.equal(handed.length, tries, what);
    assert.match(log, reason, what);
    assert.match(log, /look whether the lead is there/, what);
    assert.doesNotMatch(log, /dana|555/i, `${what}: no guest details in the log`);
  }
});

test("the email fails: TTR OS having it is told apart from nobody having it", async () => {
  mail = () => new Response("{}", { status: 422 });
  let d = await guest();
  assert.deepEqual([d.ok, d.emailFailed], [true, true]);
  // Cut, or filed among the sales pitches: nobody would see the whole of it, so the guest must hear that.
  d = await guest({}, { Message: "Allergies: ".repeat(300) });
  assert.deepEqual([d.ok, d.emailFailed], [false, false]);
  os = () => Response.json({ ok: true, outcome: "not_customer" });
  d = await guest();
  assert.deepEqual([d.ok, d.emailFailed], [false, false]);
  mail = () => new Response("{}");
  d = await guest();
  assert.deepEqual([d.ok, d.emailFailed], [true, false], "the email went out");
  mail = () => new Response("{}", { status: 422 });
  os = () => Response.json({ ok: false, outcome: "refused", reason: "rate_limit" });
  d = await guest();
  assert.deepEqual([d.ok, d.emailFailed], [false, false]);
});

test("no recipients or no Postmark token: TTR OS has the message, but that is never a plain success", async () => {
  delete process.env.LEAD_EMAIL_TO;
  let d = await guest();
  assert.deepEqual([d.ok, d.emailFailed], [true, true]);
  assert.match(log, /nobody was emailed: no recipients/);
  d = await guest({ emailTo: ["staff@example.com"] });
  assert.deepEqual([d.ok, d.emailFailed], [true, false], "recipients from Site settings");
  delete process.env.POSTMARK_SERVER_TOKEN;
  d = await guest({ emailTo: ["staff@example.com"] });
  assert.deepEqual([d.ok, d.emailFailed], [true, true]);
});

test("without both settings nothing goes to TTR OS, the email still goes, and the log names what is missing", async () => {
  delete process.env.TTR_FORM_SECRET;
  assert.equal((await guest()).ok, true);
  assert.match(log, /not sent to TTR OS: TTR_FORM_SECRET missing/);
  delete process.env.TTR_SITE_KEY;
  // Another client's key, shared across the hosting account, is never used.
  process.env.NEXT_PUBLIC_TTR_SITE_KEY = "another-client";
  assert.equal((await guest()).ok, true);
  assert.match(log, /TTR_SITE_KEY and TTR_FORM_SECRET missing/);
  assert.equal(handed.length, 0);
  assert.equal(emails.length, 2);
  assert.deepEqual(ttrOsSettings({ TTR_SITE_KEY: ' "k" ', TTR_FORM_SECRET: " s " }).settings, { url: "https://portal.ttrdigitalmarketing.com", key: "k", secret: "s" });
});

const tester = (over: Partial<Lead> = {}) => guest(over, { Email: "sam@ttrdigitalmarketing.com", Message: "[TEST] hello" });

test("a [TEST] message goes to the tester and to TTR OS as a test, and passes only if a guest's would arrive", async () => {
  let d = await tester();
  assert.deepEqual([d.ok, d.test, emails.map((e) => e.To)], [true, true, ["sam@ttrdigitalmarketing.com"]]);
  assert.equal(new URLSearchParams(handed[0].body).get("f_test"), "1");
  assert.match(d.detail, /Email: sent .* TTR OS: kept, marked as a test\. Guests' messages would be emailed to 2 address/);
  assert.doesNotMatch(d.detail, /staff@|owner@/);

  os = () => Response.json({ ok: false, outcome: "refused", reason: "signature" }, { status: 401 });
  d = await tester();
  assert.equal(d.ok, false);
  assert.match(d.detail, /TTR OS: answered 401 \(refused, signature\)/);

  os = KEPT;
  delete process.env.LEAD_EMAIL_TO;
  d = await tester();
  assert.equal(d.ok, false);
  assert.match(d.detail, /emailed to nobody/);

  // The restaurant's sender is refused, and only the tester's own address works as one.
  process.env.LEAD_EMAIL_TO = "staff@example.com";
  mail = () => (/ttrdigital/.test(emails.at(-1)!.From) ? new Response("{}") : new Response("The 'From' address is not a Sender Signature", { status: 422 }));
  d = await tester();
  assert.equal(d.ok, false);
  assert.match(d.detail, /Postmark has not verified the sender Cielo Website <website@cieloarlington\.com>/);

  mail = () => new Response("{}");
  delete process.env.TTR_SITE_KEY;
  d = await tester();
  assert.equal(d.ok, false);
  assert.match(d.detail, /TTR OS: not connected, TTR_SITE_KEY missing/);
});

test("the longest message in any script fits what TTR OS reads, and says that it was cut", () => {
  const long = "漢".repeat(10_000);
  const raw = ttrOsBody({ form: long, name: long, email: long, phone: long, message: long, page: `https://cieloarlington.com/${long}`, ip: long, possibleSpam: true }, "k");
  assert.ok(raw.length < 60_000, String(raw.length));
  const p = new URLSearchParams(raw);
  assert.equal(p.get("f_message")?.length, 2000);
  assert.match(p.get("f_message") ?? "", /the email has the whole message\]$/);
  assert.match(p.get("f_spam_check") ?? "", /not sure/);
  assert.match(ttrOsSignature(raw, SECRET), /^[0-9a-f]{64}$/);
});

test("where the visit came from (TTR-6106): r is the first referrer, u the landing address, and its codes go as f_<code>", async () => {
  await guest({ page: "https://cieloarlington.com/contact-us/", referrer: "https://www.google.com/", landing: "https://cieloarlington.com/menu/?utm_source=google&utm_medium=cpc&utm_campaign=brunch&gclid=abc&fbclid=fb1&other=x" });
  const p = Object.fromEntries(new URLSearchParams(handed[0].body));
  assert.deepEqual([p.p, p.r, p.u], ["/contact-us/", "https://www.google.com/", "https://cieloarlington.com/menu/?utm_source=google&utm_medium=cpc&utm_campaign=brunch&gclid=abc&fbclid=fb1&other=x"]);
  assert.deepEqual([p.f_utm_source, p.f_utm_medium, p.f_utm_campaign, p.f_utm_term, p.f_gclid, p.f_fbclid, p.f_other], ["google", "cpc", "brunch", undefined, "abc", "fb1", undefined]);
  assert.equal(emails.length, 1, "the email is as before");
});

test("the hidden inputs are the guest's to change: only a web address is kept, else the page as before", async () => {
  await guest({ page: "https://cieloarlington.com/contact-us/", referrer: "javascript:alert(1)", landing: "not a url" });
  const p = Object.fromEntries(new URLSearchParams(handed[0].body));
  assert.deepEqual([p.r, p.u], ["", "https://cieloarlington.com/contact-us/"]);
});

test("the form's other fields go too, as f_<label>, like the other sites' copies; never in place of the copy's own", async () => {
  await guest({}, { "Party Size": "6", "Preferred Date": "2027-01-09", Address: "1 Main St", "utm source": "evil", Form: "x" });
  const p = Object.fromEntries(new URLSearchParams(handed[0].body));
  assert.deepEqual([p.f_party_size, p.f_preferred_date, p.f_address, p.f_form, p.f_name, p.f_email, p.f_phone, p.f_message, p.f_utm_source],
    ["6", "2027-01-09", "1 Main St", "Contact Form", "Dana Smith", "dana@example.com", "(571) 555-0123", "Table for six?", "google"]);
  assert.equal(p.f_full_name, undefined, "name, email, phone and message go once, as f_name and the rest");
  assert.equal(p.f_phone_number, undefined);
});
