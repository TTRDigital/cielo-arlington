/**
 * End-to-end test of the contact form in a real browser, at 1440px and 390px, against a LOCAL
 * webhook catcher (never the real lead destination).
 *
 *   # 1. start the site with the catcher as its destination
 *   SITE_CONTENT=local GHL_WEBHOOK_URL=http://127.0.0.1:4010/lead POSTMARK_SERVER_TOKEN=fake \
 *     TTR_OS_URL=http://127.0.0.1:4010 TTR_SITE_KEY=local-key TTR_FORM_SECRET=local-form-secret \
 *     POSTMARK_API_URL=http://127.0.0.1:4010/email LEAD_EMAIL_TO=staff@example.com \
 *     FORM_TOKEN_SECRET=local-test-secret npm run start
 *   # 2. run the test (it starts the catcher on port 4010 itself)
 *   NODE_PATH=/opt/node22/lib/node_modules node scripts/form-test.mjs [--server=http://localhost:3000]
 *
 * Checks: Fluent Forms' own validation errors appear; a real submission shows the success message,
 * hides the form and arrives at the catcher once, with labelled fields, page and form name;
 * a message that might be spam arrives, marked; a stopped one shows the sender that it was not sent, with
 * the phone number, and keeps their text; bots (honeypot, no token, too fast) are stopped, nothing is delivered;
 * a phone number arrives everywhere as it was typed;
 * a press on Send before the page's scripts are there is kept, says so, and arrives once; without JavaScript the
 * guest reads the phone number; a form post to a page is answered with a redirect to that page;
 * a failed delivery, a dropped connection and a crash show an error with the phone number; if only the
 * email failed, the sender hears that the message is there but may be seen late; every delivered message is
 * handed to TTR OS once, signed, and TTR OS failing changes nothing for the guest or the email; a [TEST] message
 * says what happened at each destination.
 * The browser can reach nothing but the site under test.
 */
import { createHmac } from "node:crypto";
import { createServer } from "node:http";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const SERVER = process.argv.find((a) => a.startsWith("--server="))?.slice(9) || "http://localhost:3000";
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Safari/537.36";

const leads = [];
const emails = [];
const handed = []; // what TTR OS kept
const catcher = createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.url === "/api/site/form") {
      const answer = (status, json) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(json));
      const p = Object.fromEntries(new URLSearchParams(body));
      const signed = req.headers["x-ttr-signature"] === createHmac("sha256", "local-form-secret").update(body, "utf8").digest("hex");
      if (!signed || p.k !== "local-key" || Math.abs(Date.now() - Number(p.ttr_ts)) > 300_000) return answer(401, { ok: false, outcome: "refused", reason: "signature" });
      if (/FAIL-(DELIVERY|TTR-OS)/.test(p.f_message)) return answer(200, { ok: false, outcome: "refused", reason: "rate_limit" });
      handed.push(p);
      return answer(200, { ok: true, outcome: "lead", reason: null });
    }
    const lead = JSON.parse(body || "{}");
    if (req.url === "/email") {
      emails.push(lead);
      res.writeHead(/FAIL-(DELIVERY|EMAIL)/.test(lead.TextBody) ? 422 : 200).end("{}");
      return;
    }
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
  await context.route((url) => url.hostname !== new URL(SERVER).hostname, (r) => r.abort());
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
  const inOs = handed.filter((l) => l.f_message.includes(stamp));
  check(
    inOs.length === 1 && inOs[0].f_name === "Test Visitor" && inOs[0].f_email === `test-${stamp}@example.com` && /571.*555.*0123/.test(inOs[0].f_phone) && inOs[0].p === "/contact-us/" && inOs[0].ttr_ip === `203.0.113.${10 + n}` && !inOs[0].f_test,
    `${width}px: handed to TTR OS exactly once, signed, with the guest's address`,
    JSON.stringify(inOs),
  );
  check(lead.form === "Contact Form" && /\/contact-us\/$/.test(lead.page_url || ""), `${width}px: form name and page`, `${lead.form} | ${lead.page_url}`);
  check(lead.phone === "+15715550123" && lead.first_name === "Test" && lead.last_name === "Visitor", `${width}px: name split and phone in E.164 for the CRM`, `${lead.phone}`);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/form-${width}.png` }).catch(() => {});

  // 2a. A phone number arrives as the guest wrote it: typed, corrected in the middle, pasted, or filled in by the browser.
  const phone = form.locator('input[name="input_mask"]');
  const at = (el, i) => el.setSelectionRange(i, i);
  const ways = {
    typed: async (v) => phone.pressSequentially(v, { delay: 15 }),
    corrected: async (v) => {
      await phone.pressSequentially(v.slice(0, 5) + "9" + v.slice(5), { delay: 15 });
      await phone.evaluate(at, 6);
      await phone.press("Backspace");
    },
    pasted: async (v) => phone.evaluate((el, text) => {
      if (el.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true }))) document.execCommand("insertText", false, text);
    }, v),
    "filled in": async (v) => phone.evaluate((el, text) => {
      el.value = text;
      for (const type of ["input", "change"]) el.dispatchEvent(new Event(type, { bubbles: true }));
    }, v),
  };
  const numbers = ["+1 571-555-0123", "1 571 555 0123", "15715550123", "5715550123", "(571) 555-0123", "571.555.0123", "571-555-0123 ext. 4567", "+44 20 7946 0958"];
  await page.goto(`${SERVER}/contact-us/`, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector(".ff-form-loaded input[name=ttr_ft]")?.value);
  for (const [way, enter] of Object.entries(ways)) {
    const shown = [];
    for (const number of numbers) {
      await phone.fill("");
      await phone.focus();
      await enter(number);
      if (way === "pasted") await wait(150);
      await phone.blur();
      shown.push(await phone.inputValue());
    }
    check(JSON.stringify(shown) === JSON.stringify(numbers), `${width}px: phone number, ${way}: stays as it is`, JSON.stringify(shown.filter((v, i) => v !== numbers[i])));
  }
  for (const number of width === 390 ? ["+1 571-555-0123", "571-555-0123 ext. 4567"] : ["+44 20 7946 0958"]) {
    await page.goto(`${SERVER}/contact-us/`, { waitUntil: "load" });
    await form.locator('input[name="names[first_name]"]').fill("Test Visitor");
    await form.locator('input[name="email"]').fill("test@example.com");
    await phone.pressSequentially(number, { delay: 15 });
    await form.locator('textarea[name="description"]').fill(`Phone ${number}`);
    await form.locator("button[type=submit]").click();
    await page.waitForSelector(".ff-message-success", { timeout: 20000 });
    await wait(300);
    const [mail, crm, os] = [emails.at(-1), leads.at(-1), handed.at(-1)];
    check(mail.TextBody.includes(`Phone Number: ${number}\n`) && !/Possible spam/.test(mail.Subject) && crm.message === `Phone ${number}` && crm.phone_raw === number && os.f_message === `Phone ${number}` && os.f_phone === number, `${width}px: phone number in the email, the CRM and TTR OS: ${number}`, `${crm.phone_raw} | ${crm.phone} | ${os.f_phone}`);
  }

  // 2b. A message the filter stops: the sender sees that it was not sent, and it is still in the form.
  const count = leads.length;
  const countOs = handed.length;
  const pitch = "We offer SEO and backlinks for restaurants";
  await page.goto(`${SERVER}/contact-us/`, { waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector("input[name=ttr_ft]")?.value);
  await form.locator('input[name="names[first_name]"]').fill("Test Visitor");
  await form.locator('input[name="email"]').fill("test@example.com");
  await form.locator('input[name="input_mask"]').click();
  await form.locator('input[name="input_mask"]').pressSequentially("5715550123", { delay: 30 });
  await form.locator('textarea[name="description"]').fill(pitch);
  await wait(3500);
  await form.locator("button[type=submit]").click();
  const notice = page.getByText(/your message was not sent/i);
  await notice.waitFor({ timeout: 20000 });
  check(/\(571\) 728-2444/.test(await notice.innerText()), `${width}px: stopped message: the sender is told, with the phone number`, JSON.stringify(await notice.innerText()));
  check((await form.locator('textarea[name="description"]').inputValue()) === pitch && !(await page.locator(".ff-message-success").count()), `${width}px: stopped message: text kept, no thank-you`);
  check(leads.length === count && handed.length === countOs, `${width}px: stopped message: nothing delivered`);

  // 2c. The site crashes, or the connection drops as they press Send: told, with the phone number.
  await form.locator('textarea[name="description"]').fill("Table for two?");
  const ajax = "**/wp-admin/admin-ajax.php*";
  for (const [what, answer] of [
    ["crash", (r) => r.fulfill({ status: 500, contentType: "text/plain", body: "Internal Server Error" })],
    ["dropped connection", (r) => r.abort("internetdisconnected")],
  ]) {
    await wait(1600); // Fluent Forms ignores a second press within 1.5 seconds
    await page.route(ajax, answer);
    const failed = page.waitForEvent(what === "crash" ? "requestfinished" : "requestfailed", (r) => r.url().includes("admin-ajax.php"));
    await form.locator("button[type=submit]").click();
    await failed;
    await page.getByText(/your message may not have been sent.*\(571\) 728-2444/i).waitFor({ timeout: 20000 });
    const shown = await page.locator(".ff-errors-in-stack").innerText();
    check(!/Internal Server Error/.test(shown) && (await form.locator('textarea[name="description"]').inputValue()) === "Table for two?", `${width}px: ${what}: told, with the phone number, text kept`, JSON.stringify(shown));
    await page.unroute(ajax);
  }
  check(leads.length === count, `${width}px: crash and dropped connection: nothing delivered`);
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/form-stopped-${width}.png` }).catch(() => {});

  // 2d. A weak signal: they fill in the form and press Send, twice, before the page's scripts are there.
  const early = `early-${stamp}`;
  let arrive;
  const scripts = new Promise((r) => (arrive = r));
  await page.route(/\/wp-content\/.*\.js(\?|$)/, async (r) => (await scripts, r.continue()));
  await page.goto(`${SERVER}/contact-us/`, { waitUntil: "commit" });
  const send = form.locator("button[type=submit]");
  await send.waitFor();
  await form.locator('input[name="names[first_name]"]').fill("Early Visitor");
  await form.locator('input[name="email"]').fill("early@example.com");
  await form.locator('input[name="input_mask"]').fill("+1 571-555-0123");
  await form.locator('textarea[name="description"]').fill(early);
  await send.click();
  await send.click();
  const line = page.locator("div.ttr-form-note");
  check(/sending your message/i.test(await line.innerText()) && !leads.some((l) => l.message === early), `${width}px: early press: kept, and the guest reads that it is on its way`, JSON.stringify(await line.innerText()));
  if (process.env.SHOT_DIR) await page.screenshot({ path: `${process.env.SHOT_DIR}/form-early-${width}.png` }).catch(() => {});
  arrive();
  await page.waitForSelector(".ff-message-success", { timeout: 20000 });
  await wait(500);
  const kept = [leads.filter((l) => l.message === early), emails.filter((e) => e.TextBody.includes(early)), handed.filter((l) => l.f_message === early)];
  check(kept.every((k) => k.length === 1) && kept[0][0].phone === "+15715550123" && kept[2][0].f_phone === "+1 571-555-0123" && kept[0][0].name === "Early Visitor", `${width}px: early press: arrives once at each destination, thanked`, JSON.stringify(kept.map((k) => k.length)));
  await context.close();

  // 2e. JavaScript switched off: the phone number instead of a button that sends nothing.
  const plain = await browser.newContext({ viewport: { width, height: 900 }, userAgent: UA, javaScriptEnabled: false });
  await plain.route((url) => url.hostname !== new URL(SERVER).hostname, (r) => r.abort());
  const still = await plain.newPage();
  await still.goto(`${SERVER}/contact-us/`);
  const told = still.locator("form.frm-fluent-form noscript p");
  check(/\(571\) 728-2444/.test(await told.innerText()) && (await told.isVisible()) && !(await still.locator("form.frm-fluent-form button[type=submit]").isVisible()), `${width}px: no JavaScript: the phone number, no button`, JSON.stringify(await told.innerText()));
  if (process.env.SHOT_DIR) await told.scrollIntoViewIfNeeded().then(() => still.screenshot({ path: `${process.env.SHOT_DIR}/form-no-js-${width}.png` }));
  await plain.close();
}

// 3. Bots, posting directly.
const token = async () => (await (await fetch(`${SERVER}/api/form-token/`)).json()).token;
const told = (r) => r.status === 423 && /not sent.*\(571\) 728-2444/.test(r.text);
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
// Everything that left the site, wherever it went.
const sent = () => leads.length + emails.length + handed.length;
let before = sent();
  // Fluent Forms checks required fields in the browser first; the server checks again, in the plugin's format.
  let r = await submit({ "names[first_name]": "", email: "not-an-email", input_mask: "", description: "" }, "203.0.113.49");
  const errs = JSON.parse(r.text).errors || {};
  check(r.status === 423 && errs["names[first_name]"]?.required && errs.email?.email && errs.input_mask?.required && errs.description?.required && sent() === before, "server-side validation: 423 with Fluent Forms' errors per field", r.text.slice(0, 200));
  const t = await token();
  await wait(3500);
  r = await submit({ ttr_ft: t, website_url: "https://spam.example", description: "honeypot-case" }, "203.0.113.50");
  check(told(r) && sent() === before, "bot filling the hidden field: told, nothing delivered", r.text.slice(0, 160));
  r = await submit({ description: "no-token-case" }, "203.0.113.51");
  check(told(r) && sent() === before, "submission without a token: told, nothing delivered");
  r = await submit({ ttr_ft: await token(), description: "too-fast-case" }, "203.0.113.52");
  check(told(r) && sent() === before, "submission within 3 seconds of opening the page: told, nothing delivered");
  r = await submit({ ttr_ft: t, description: "Great offer buy cheap pills http://a.example http://b.example http://c.example" }, "203.0.113.53");
  check(told(r) && sent() === before, "pill spam: told, nothing delivered");
  // Ordinary guests, and one the filter is not sure about.
  for (const [i, description] of ["Please reply to my work email, dana@acme.com", "Reach me on WhatsApp please", "Does the birthday package come with a free gift?"].entries()) {
    r = await submit({ ttr_ft: t, description }, `203.0.113.${60 + i}`);
    check(r.status === 200 && leads.at(-1)?.message === description && !leads.at(-1).tags.includes("possible-spam"), "guest message delivered, unmarked", description);
  }
  r = await submit({ ttr_ft: t, description: "Our wedding page: https://weddings.example/tessa" }, "203.0.113.63");
  check(r.status === 200 && /"success":true/.test(r.text) && /wedding page/.test(leads.at(-1)?.message) && leads.at(-1).tags.includes("possible-spam"), "message with a link: delivered, marked", JSON.stringify(leads.at(-1)?.tags));
  // Rate limit: the 11th submission from one address in an hour is stopped.
  before = leads.length;
  for (let i = 0; i < 11; i++) r = await submit({ ttr_ft: t, description: `rate-limit-case ${i}` }, "203.0.113.54");
  check(leads.length === before + 10 && told(r), "rate limit: 10 submissions per address per hour delivered, the 11th told", `(${leads.length - before})`);
  // Delivery failure: the visitor is told, with the phone number.
  r = await submit({ ttr_ft: t, description: "FAIL-DELIVERY" }, "203.0.113.55");
  check(r.status === 423 && /\(571\) 728-2444/.test(r.text), "failed delivery: error with the phone number", r.text.slice(0, 140));
  // Only the email fails: the CRM has the message, so no error, but no plain thank-you either.
  before = leads.length;
  r = await submit({ ttr_ft: t, description: "FAIL-EMAIL" }, "203.0.113.56");
  check(r.status === 200 && leads.length === before + 1 && /no need to send it again.*\(571\) 728-2444/.test(r.text) && !/thank you/i.test(r.text), "email failed, CRM has it: told not to send it again, with the phone number", r.text.slice(60, 330));
  // TTR OS refuses it: the email went out, so the guest gets the usual thank-you.
  const [mailed, kept] = [emails.length, handed.length];
  r = await submit({ ttr_ft: t, description: "FAIL-TTR-OS" }, "203.0.113.58");
  check(r.status === 200 && /thank you/i.test(r.text) && emails.length === mailed + 1 && handed.length === kept, "TTR OS refused it: emailed all the same, usual thank-you");
  // Test mode: only the tester is emailed, TTR OS files it as a test, the CRM gets nothing, and the answer says so.
  before = leads.length;
  r = await submit({ ttr_ft: t, email: "tester@ttrdigitalmarketing.com", description: "[TEST] all good" }, "203.0.113.59");
  check(r.status === 200 && /Test complete.*TTR OS: kept, marked as a test.*emailed to 1 address/.test(r.text) && emails.at(-1).To === "tester@ttrdigitalmarketing.com" && handed.at(-1).f_test === "1" && leads.length === before, "[TEST]: each destination reported, restaurant and CRM untouched", r.text.slice(60, 400));
  r = await submit({ ttr_ft: t, email: "tester@ttrdigitalmarketing.com", description: "[TEST] FAIL-TTR-OS" }, "203.0.113.59");
  check(r.status === 423 && /TTR OS: answered 200 \(refused, rate_limit\)/.test(r.text), "[TEST]: a refusal by TTR OS is shown to the tester", r.text.slice(0, 300));
  r = await submit({ ttr_ft: t, "names[first_name]": `Dana\r\nBcc: x@example.com ${"a ".repeat(2000)}`, description: "long name" }, "203.0.113.57");
  check(!/[\r\n]/.test(emails.at(-1)?.Subject) && emails.at(-1)?.Subject.length < 150, "a script's long name with a line break: one short subject", JSON.stringify(emails.at(-1)?.Subject));
  const bad = await fetch(`${SERVER}/wp-admin/admin-ajax.php`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "action=heartbeat" });
  check(bad.status === 400 && (await bad.text()) === "0", "unknown action: 400 and \"0\", like WordPress");
  const own = await fetch(`${SERVER}/contact-us/`, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "email=dana%40example.com", redirect: "manual" });
  check(own.status === 303 && new URL(own.headers.get("location"), SERVER).pathname === "/contact-us/", "form post to a page: a redirect to that page", `${own.status} ${own.headers.get("location")}`);
}

await browser.close();
catcher.close();
console.log(`\nleads received by the local catcher: ${leads.length}`);
console.log(failed ? `${failed} check(s) FAILED` : "all checks passed");
process.exit(failed ? 1 : 0);
