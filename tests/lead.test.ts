import test from "node:test";
import assert from "node:assert/strict";
import { deliverLead } from "../lib/lead.ts";

// No message leaves the machine: fetch is replaced, and only these two addresses are known to it.
const CRM = "http://crm.test/lead";
const MAIL = "http://mail.test/email";
const up = { [CRM]: true, [MAIL]: true };
let emails: { Subject: string; TextBody: string }[] = [];
let crm: { phone: string; phone_raw: string }[] = [];

test.before(() => {
  Object.assign(process.env, { GHL_WEBHOOK_URL: CRM, POSTMARK_SERVER_TOKEN: "fake", POSTMARK_API_URL: MAIL, LEAD_EMAIL_TO: "staff@example.com" });
  globalThis.fetch = async (url, init) => {
    (url === MAIL ? emails : crm).push(JSON.parse(String(init?.body)));
    return new Response("", { status: up[url as keyof typeof up] ? 200 : 422 });
  };
  console.error = () => {};
});
test.beforeEach(() => {
  emails = [];
  crm = [];
  Object.assign(up, { [CRM]: true, [MAIL]: true });
});
const send = (name = "Dana Smith", phone = "") => deliverLead({ form: "Contact Form", page: "", fields: { "Full Name": name, Email: "dana@example.com", "Phone Number": phone, Message: "Hi" } });

test("the name in the subject is one short line", async () => {
  const subject = async (name: string) => {
    await send(name);
    return emails.pop()!.Subject;
  };
  assert.equal(await subject("Dana Smith"), "New Contact Form submission from Dana Smith");
  assert.equal(await subject("Dana\r\nBcc: someone@example.com\u0000\u2028x"), "New Contact Form submission from Dana Bcc: someone@example.com x");
  assert.equal(await subject("김".repeat(4400)), `New Contact Form submission from ${"김".repeat(79)}…`);
});

test("the answer says if nobody was emailed although the CRM took the message", async () => {
  const outcome = async (crm: boolean, mail: boolean) => {
    Object.assign(up, { [CRM]: crm, [MAIL]: mail });
    const { ok, emailFailed } = await send();
    return { ok, emailFailed };
  };
  assert.deepEqual(await outcome(true, true), { ok: true, emailFailed: false });
  assert.deepEqual(await outcome(true, false), { ok: true, emailFailed: true });
  assert.deepEqual(await outcome(false, true), { ok: true, emailFailed: false });
  assert.deepEqual(await outcome(false, false), { ok: false, emailFailed: false });
});

test("a phone number is emailed as typed, and the CRM gets +1 only on a number that is surely American", async () => {
  for (const [typed, e164] of [
    ["+1 571-555-0123", "+15715550123"], ["1 571 555 0123", "+15715550123"], ["15715550123", "+15715550123"], ["5715550123", "+15715550123"],
    ["(571) 555-0123", "+15715550123"], ["571.555.0123", "+15715550123"], ["571\u2013555\u20130123", "+15715550123"], ["\u202d+1 (571) 555-0123\u202c", "+15715550123"],
    ["571-555-0123 ext. 45", "571-555-0123 ext. 45"], ["555-0123 x123", "555-0123 x123"], ["+44 20 7946 0958", "+44 20 7946 0958"], ["+45 20 12 34 56", "+45 20 12 34 56"],
    ["020 7946 0958", "020 7946 0958"], ["555-0123", "555-0123"], ["1571555012", "1571555012"],
  ]) {
    await send("Dana", typed);
    assert.ok(emails.pop()!.TextBody.includes(`Phone Number: ${typed}\n`), typed);
    const { phone, phone_raw } = crm.pop()!;
    assert.deepEqual([phone, phone_raw], [e164, typed]);
  }
});
