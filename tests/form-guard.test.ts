import test from "node:test";
import assert from "node:assert/strict";
import { checkContent, checkToken, guardSubmission, issueToken, resetRateLimit, MAX_LENGTH, MIN_SECONDS, HOUR_LIMIT, DAY_LIMIT, TOKEN_TTL_SECONDS } from "../lib/form-guard.ts";
type Env = Record<string, string | undefined>;
import { NO_ANSWER, withFormGuard } from "../lib/site/form-guard-html.ts";

const env = { FORM_TOKEN_SECRET: "test-secret-not-real" } as Env;
const T0 = 1_800_000_000_000;
const guest = {
  "Full Name": "Maria Gonzalez",
  Email: "maria.gonzalez@example.org",
  "Phone Number": "(703) 555-0142",
  Message: "A table for four on Friday at 8, please. It's my son's birthday. Thank you!",
};
const says = (Message: string) => ({ ...guest, Message });
const content = (f: Record<string, string>) => {
  const v = checkContent(f);
  return v ? `${v.action} ${v.reason}` : "deliver";
};
const submit = (over: Partial<Parameters<typeof guardSubmission>[0]> = {}) =>
  guardSubmission({ fields: guest, honeypot: "", token: issueToken(T0, env)!, ip: "203.0.113.7", form: "t", now: T0 + 10_000, env, ...over });

test.beforeEach(() => resetRateLimit());

test("ordinary messages from a restaurant's guests go through, unmarked", () => {
  for (const m of [
    guest.Message,
    "Please reply to my work email, dana@acme.com",
    "Reach me on WhatsApp please",
    "Does the birthday package come with a free gift?",
    "Dear Sir or Madam, I left my coat in the lounge on Saturday.",
    "I booked on opentable.com but got no confirmation.",
    "We'd like to select a few dishes from the menu in advance. Is the minimum < a dozen guests?",
    "Can someone escort my grandmother from the car? She uses a walker.",
    "We all work from home, so a weekday lunch is fine. Do you take Cash App?",
    "I take blood pressure pills, so please go easy on the salt.",
    "Êtes-vous spécialisé dans les mariages ?",
    "Can our credit union select a set menu for 30 people?",
    "Is the minimum <a dozen guests?",
    "Is the patio guaranteed if it rains?",
    "Can we buy out the restaurant for a wedding dinner in May? About 60 guests.",
    "Thank you so much!!!!!!!!!!!!\n--------------------\nDana Smith",
    "Yesterday.Thanks, I can come in Monday.",
    `A long story about our wedding. ${"We would love to celebrate with you. ".repeat(100)}`,
    "Quisiera reservar una mesa para doce personas, gracias.",
    "토요일 저녁에 네 명 예약하고 싶습니다. 감사합니다",
    "مرحبا، أريد حجز طاولة لأربعة أشخاص مساء الجمعة. شكرا",
    "您好，我想预订星期五晚上四个人的位子，谢谢。",
    "سلام، برای جمعه شب یک میز چهار نفره می‌خواهم. ممنون",
  ])
    assert.equal(content(says(m)), "deliver", m);
  for (const name of ["José Peña", "Li Wei", "Q", "Dana & Tom Smith", "김민준", "محمد العلي", "Mary O'Neil-Smith Jr.", "Minjun Seo", "Porn Suwan"]) assert.equal(content({ ...guest, "Full Name": name }), "deliver", name);
});

test("a guest's message that could be spam is delivered, marked", () => {
  for (const [m, reason] of [
    ["Our wedding page has the schedule: https://weddings.example/tessa-and-omar", "link_in_text"],
    ["Our digital marketing agency would like to book its holiday dinner, 28 guests. www.larkfield.example", "spam_words"],
    ["I'd like to host a casino night for my husband's 50th birthday.", "spam_words"],
    ["Our SEO team is in town. Do you have a table for eleven?", "spam_words"],
    ["We offer our digital marketing clients a yearly dinner. Do you have a private room?", "spam_words"],
    ["We'd like a casino theme for our office party, and we can help you set up the tables.", "spam_words"],
    ["Our budget is pre-approved for up to $4,000.", "spam_words"],
    ["Found you on the first page of Google! Your food is pure porn.", "spam_words"],
    ["Our casino night is a fundraiser, all profits go to charity.", "spam_words"],
    ["I think someone hacked your website, the menu link opens a strange page.", "spam_words"],
    ["We are soooooooooooo excited!", "bot_pattern"],
  ])
    assert.equal(content(says(m)), `mark ${reason}`, m);
  assert.equal(content({ ...guest, "Full Name": "Dana 2" }), "mark bad_name");
  assert.equal(content({ ...guest, "Phone Number": "(571) 555-____" }), "mark bad_phone");
  assert.equal(content({ ...guest, "Phone Number": "000-0000" }), "mark bad_phone");
});

test("typical spam is blocked", () => {
  for (const m of [
    "We offer SEO and digital marketing to local restaurants. Interested?",
    "I noticed your site is not on the first page of Google. Can I send you a free audit?",
    "Get 500 high DA backlinks for $49 https://links.example",
    "We offer search engine optimization to improve your site.",
    "I'm a web designer and I can improve your website.",
    "We can help you with web design at a low price.",
    "Best online casino, 300% welcome bonus! https://spins.example",
    "Our bitcoin trading robot does everything for you: https://robot.example",
    "Buy cheap pills now, no prescription",
    '<a href="https://slots.example">slots</a>',
    "[url=https://pharm.example]cheap meds[/url]",
  ])
    assert.match(content(says(m)), /^block (spam_words|bot_pattern)$/, m);
  assert.equal(content({ ...guest, "Full Name": "Win now https://spam.example" }), "block spam_words");
  assert.equal(content({ ...guest, Email: "not-an-email" }), "block bad_email");
  assert.equal(content(says("word ".repeat(MAX_LENGTH / 5))), "block message_too_long");
});

const blocked = (reason: string) => ({ action: "block", reason });
test("a normal submission goes through", () => assert.equal(submit(), null));
test("honeypot filled is blocked", () => assert.deepEqual(submit({ honeypot: "http://x" }), blocked("honeypot")));
test("missing token is blocked", () => assert.deepEqual(submit({ token: "" }), blocked("no_token")));
test("forged token is blocked", () => assert.deepEqual(submit({ token: "1800000000.abc.forged" }), blocked("bad_token")));
test("token signed with another secret is blocked", () => assert.deepEqual(submit({ token: issueToken(T0, { FORM_TOKEN_SECRET: "other" } as Env)! }), blocked("bad_token")));
test("submit under 3 seconds is blocked", () => assert.deepEqual(submit({ now: T0 + (MIN_SECONDS - 1) * 1000 }), blocked("too_fast")));
test("submit at 3 seconds is allowed", () => assert.equal(submit({ now: T0 + MIN_SECONDS * 1000 }), null));
test("a page left open for hours: the message is delivered, marked, and spam is still blocked", () => {
  const now = T0 + (TOKEN_TTL_SECONDS + 5) * 1000;
  assert.equal(checkToken(issueToken(T0, env)!, now, env), "expired_token");
  assert.deepEqual(submit({ now }), { action: "mark", reason: "expired_token" });
  assert.deepEqual(submit({ now, fields: says("We offer SEO and backlinks") }), blocked("spam_words"));
});
test("without any secret the token checks are off but content checks still run", () => {
  const none = {} as Env;
  assert.equal(submit({ env: none, token: "" }), null);
  assert.deepEqual(submit({ env: none, token: "", fields: says("We offer SEO and backlinks") }), blocked("spam_words"));
});

test("guests who share a connection all get through; a flood from one address is blocked", () => {
  for (let i = 0; i < HOUR_LIMIT; i++) assert.equal(submit(), null);
  assert.deepEqual(submit(), blocked("rate_limit"));
  assert.equal(submit({ ip: "198.51.100.9" }), null);
  const later = T0 + 3600_000 + 60_000;
  assert.equal(submit({ now: later, token: issueToken(later - 10_000, env)! }), null);
});
test("one address has a daily limit too, and starts afresh after a day", () => {
  // One message every 10 minutes stays under the hour's limit.
  const at = (n: number) => submit({ now: T0 + n * 600_000, token: issueToken(T0 + n * 600_000 - 10_000, env)! });
  for (let i = 0; i < DAY_LIMIT; i++) assert.equal(at(i), null);
  assert.deepEqual(at(DAY_LIMIT), blocked("rate_limit"));
  assert.equal(at(6 * 24 + 1), null);
});

test("blocked and marked submissions are logged without personal details", () => {
  const lines: string[] = [];
  const orig = console.warn;
  console.warn = (m: string) => lines.push(m);
  try {
    submit({ honeypot: "x" });
    submit({ fields: says("See https://weddings.example/maria") });
  } finally {
    console.warn = orig;
  }
  assert.equal(lines.length, 2);
  assert.match(lines[0], /^\[form-guard\] blocked reason=honeypot/);
  assert.match(lines[1], /^\[form-guard\] marked reason=link_in_text/);
  assert.doesNotMatch(lines.join(), /203\.0\.113\.7|maria/i);
});

test("page markup gets the hidden fields and the token script, once per form", () => {
  const html = '<body><form data-form_id="3" id="fluentform_3" class="frm-fluent-form fluent_form_3 ff-el-form-top" method="POST"><input name="email"></form></body>';
  const out = withFormGuard(html);
  assert.match(out, /name="ttr_ft"/);
  assert.match(out, /name="website_url"[^>]*tabindex="-1"/);
  assert.match(out, /\/api\/form-token\//);
  assert.match(out, /<form [^>]* data-ttr-skip>/);
  assert.equal(withFormGuard("<body>no form</body>"), "<body>no form</body>");
});

test("no proper answer from the site: Fluent Forms gets a text with the phone number; its own errors stay", () => {
  const out = withFormGuard('<body><form class="frm-fluent-form"></form></body>');
  const script = out.match(/<script id="ttr-form-guard">(.*?)<\/script>/)![1];
  let failed: (e: unknown) => void = () => {};
  const document = { readyState: "complete", querySelectorAll: () => [], addEventListener: (_: string, f: typeof failed) => (failed = f) };
  new Function("document", "fetch", "setInterval", script)(document, () => Promise.resolve({ json: () => null }), () => {});
  const shown = (response: Record<string, unknown>) => {
    failed({ detail: { response } });
    return response.responseText;
  };
  assert.match(NO_ANSWER, /\(571\) 728-2444/);
  assert.equal(shown({ status: 0 }), NO_ANSWER);
  assert.equal(shown({ status: 500, responseText: "Internal Server Error" }), NO_ANSWER);
  assert.equal(shown({ status: 423, responseText: "{}", responseJSON: { errors: { email: {} } } }), "{}");
});
