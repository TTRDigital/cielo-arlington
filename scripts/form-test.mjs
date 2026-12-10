/**
 * End-to-end test of the contact form in a real browser, at 1440px and 390px, against a LOCAL
 * webhook catcher (never the real lead destination).
 *
 *   # 1. start the site with the catcher as its destination
 *   GHL_WEBHOOK_URL=http://127.0.0.1:4010/lead FORM_TOKEN_SECRET=local-test-secret npm run start
 *   # 2. run the test (it starts the catcher on port 4010 itself)
 *   NODE_PATH=/opt/node22/lib/node_modules node scripts/form-test.mjs [--server=http://localhost:3000]
 *
 * Checks: Fluent Forms' own validation errors appear; a real submission shows the success message,
 * hides the form and arrives at the catcher once, with labelled fields, page and form name;
 * bots (honeypot, no token, too fast) get the normal answer but nothing is delivered;
 * a failed delivery shows the error with the phone number.
 */
import { createServer } from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const SERVER = process.argv.find((a) => a.startsWith("--server="))?.slice(9) || "http://localhost:3000";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

const leads = [];
const catcher = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    const lead = JSON.parse(body || "{}");
    if (/FAIL-DELIVERY/.test(lead.message || "")) {
      res.writeHead(400).end("refused");
      return;
    }
    leads.push(lead);
    res.writeHead(200, { "Content-Type": "application/json" }).end("{}");
  });
}).listen(4010, "127.0.0.1");

let failed = 0;
const check = (ok, what, detail = "") => {
  if (!ok) failed++;
  console.log(`${ok ? "ok  " : "FAIL"} ${what}${detail ? `  ${detail}` : ""}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await chromium.launch();
let n = 0;
for (const width of [1440, 390]) {
  n++;
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, userAgent: UA, extraHTTPHeaders: { "x-forwarded-for": `203.0.113.${10 + n}` } });
  await context.route(/elfsight|google\.com\/maps|googleapis|gstatic/, (r) => r.abort());
  const page = await context.newPage();
  const posts = [];
  page.on("response", async (r) => {
    if (r.url().includes("/wp-admin/admin-ajax.php")) posts.push({ status: r.status(), body: await r.text().catch(() => "") });
  });
  await page.goto(`${SERVER}/contact-us/`, { waitUntil: "load" });
  const form = page.locator("form.frm-fluent-form");
  await form.scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.querySelector("input[name=ttr_ft]")?.value);

  // 1. Empty submission: Fluent Forms' own errors, nothing delivered.
  const before = leads.length;
  await form.locator("button[type=submit]").click();
  await page.waitForSelector("form.frm-fluent-form .error, form.frm-fluent-form .text-danger", { timeout: 15000 });
  const errors = await form.locator(".error.text-danger, .text-danger").allInnerTexts();
  check(errors.filter((e) => /required/i.test(e)).length >= 4, `${width}px: empty form shows "This field is required" on the 4 fields`, JSON.stringify(errors));
  check(leads.length === before, `${width}px: nothing delivered for an invalid form`);

  // 2. A real submission.
  const stamp = `${width}-${Date.now()}`;
  await form.locator('input[name="names[first_name]"]').fill("Test Visitor");
  await form.locator('input[name="email"]').fill(`test-${stamp}@example.com`);
  await form.locator('input[name="input_mask"]').click();
  await form.locator('input[name="input_mask"]').pressSequentially("5715550123", { delay: 30 });
  await form.locator('textarea[name="description"]').fill(`Table for six on Friday? (${stamp})`);
  await wait(3500); // people take longer than 3 seconds
  await form.locator("button[type=submit]").click();
  await page.waitForSelector(".ff-message-success", { timeout: 20000 });
  const message = (await page.locator(".ff-message-success").innerText()).trim();
  check(/thank you/i.test(message), `${width}px: success message shown`, JSON.stringify(message));
  check(!(await form.isVisible()), `${width}px: form hidden after success`);
  check(posts.at(-1)?.status === 200 && JSON.parse(posts.at(-1).body).success === true, `${width}px: answer has Fluent Forms' success shape`, posts.at(-1)?.body.slice(0, 160));
  await wait(500);
  const mine = leads.filter((l) => (l.message || "").includes(stamp));
  check(mine.length === 1, `${width}px: lead delivered exactly once to the local catcher`, `(${mine.length})`);
  const lead = mine[0] || { fields: {} };
  check(
    lead.fields["Full Name"] === "Test Visitor" && lead.fields.Email === `test-${stamp}@example.com` && /571.*555.*0123/.test(lead.fields["Phone Number"] || "") && (lead.fields.Message || "").includes(stamp),
    `${width}px: labelled fields (Full Name, Email, Phone Number, Message)`,
    JSON.stringify(lead.fields),
  );
  check(lead.form === "Contact Form" && /\/contact-us\/$/.test(lead.page_url || ""), `${width}px: form name and page`, `${lead.form} | ${lead.page_url}`);
  check(lead.phone === "+15715550123" && lead.first_name === "Test" && lead.last_name === "Visitor", `${width}px: name split and phone in E.164 for the CRM`, `${lead.phone}`);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/form-${width}.png` }).catch(() => {});
  await context.close();
}

// 3. Bots, posting directly.
const token = async () => (await (await fetch(`${SERVER}/api/form-token/`)).json()).token;
const submit = async (fields, ip) => {
  const data = new URLSearchParams({ "names[first_name]": "Bot Test", email: "bot@example.com", input_mask: "(571) 555-0100", description: "hello there", _wp_http_referer: "/contact-us/", ...fields });
  const res = await fetch(`${SERVER}/wp-admin/admin-ajax.php?t=${Date.now()}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8", "x-forwarded-for": ip },
    body: new URLSearchParams({ action: "fluentform_submit", form_id: "3", data: data.toString() }),
  });
  return { status: res.status, text: await res.text() };
};
{
let before = leads.length;
  // Fluent Forms checks required fields in the browser first; the server checks again, in the plugin's format.
  let r = await submit({ "names[first_name]": "", email: "not-an-email", input_mask: "", description: "" }, "203.0.113.49");
  const errs = JSON.parse(r.text).errors || {};
  check(r.status === 423 && errs["names[first_name]"]?.required && errs.email?.email && errs.input_mask?.required && errs.description?.required && leads.length === before, "server-side validation: 423 with Fluent Forms' errors per field", r.text.slice(0, 200));
  const t = await token();
  await wait(3500);
  r = await submit({ ttr_ft: t, website_url: "https://spam.example", description: "honeypot-case" }, "203.0.113.50");
  check(r.status === 200 && /"success":true/.test(r.text) && leads.length === before, "bot filling the hidden field: normal answer, nothing delivered");
  r = await submit({ description: "no-token-case" }, "203.0.113.51");
  check(r.status === 200 && leads.length === before, "submission without a token: nothing delivered");
  r = await submit({ ttr_ft: await token(), description: "too-fast-case" }, "203.0.113.52");
  check(r.status === 200 && leads.length === before, "submission within 3 seconds of opening the page: nothing delivered");
  r = await submit({ ttr_ft: t, description: "Great offer buy cheap pills http://a.example http://b.example http://c.example" }, "203.0.113.53");
  check(r.status === 200 && leads.length === before, "link spam: nothing delivered");
  // Rate limit: the 4th real submission from one address in a day is dropped.
  before = leads.length;
  for (let i = 0; i < 4; i++) await submit({ ttr_ft: t, description: `rate-limit-case ${i}` }, "203.0.113.54");
  check(leads.length === before + 3, "rate limit: 3 submissions per address per day delivered, the 4th dropped", `(${leads.length - before})`);
  // Delivery failure: the visitor is told, with the phone number.
  r = await submit({ ttr_ft: t, description: "FAIL-DELIVERY" }, "203.0.113.55");
  check(r.status === 423 && /\(571\) 728-2444/.test(r.text), "failed delivery: error with the phone number", r.text.slice(0, 140));
  const bad = await fetch(`${SERVER}/wp-admin/admin-ajax.php`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "action=heartbeat" });
  check(bad.status === 400 && (await bad.text()) === "0", "unknown action: 400 and \"0\", like WordPress");
}

await browser.close();
catcher.close();
console.log(`\nleads received by the local catcher: ${leads.length}`);
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
