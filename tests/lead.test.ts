import test from "node:test";
import assert from "node:assert/strict";
import { deliverLead } from "../lib/lead.ts";

// No message leaves the machine: fetch is replaced, and only these two addresses are known to it.
const CRM = "http://crm.test/lead";
const MAIL = "http://mail.test/email";
const up = { [CRM]: true, [MAIL]: true };
let emails: { Subject: string }[] = [];

test.before(() => {
  Object.assign(process.env, { GHL_WEBHOOK_URL: CRM, POSTMARK_SERVER_TOKEN: "fake", POSTMARK_API_URL: MAIL, LEAD_EMAIL_TO: "staff@example.com" });
  globalThis.fetch = async (url, init) => {
    if (url === MAIL) emails.push(JSON.parse(String(init?.body)));
    return new Response("", { status: up[url as keyof typeof up] ? 200 : 422 });
  };
  console.error = () => {};
});
test.beforeEach(() => {
  emails = [];
  Object.assign(up, { [CRM]: true, [MAIL]: true });
});
const send = (name = "Dana Smith") => deliverLead({ form: "Contact Form", page: "", fields: { "Full Name": name, Email: "dana@example.com", Message: "Hi" } });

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
