import test from "node:test";
import assert from "node:assert/strict";
import { MIN_SECONDS } from "../lib/form-guard.ts";
import { ATTRIBUTION_SCRIPT, FORM_SCRIPT, HELD, LATE, NO_ANSWER, NO_SCRIPT, TOKEN_WAIT_MS, withFormGuard } from "../lib/site/form-guard-html.ts";

const PHONE = /\(571\) 728-2444/;

test("page markup: the script comes before the fields, once; every form gets the hidden fields and the notes", () => {
  const form = '<form data-form_id="3" id="fluentform_3" class="frm-fluent-form fluent_form_3 ff-el-form-top" method="POST"><input name="email"><button type="submit">Send $& it</button></form>';
  const out = withFormGuard(`<body>${form}${form}<form class="search"></form></body>`);
  assert.equal(out.split("ttr-form-guard").length, 2);
  assert.ok(out.indexOf("ttr-form-guard") < out.indexOf('name="email"'));
  for (const part of ['name="ttr_ft"', 'name="website_url" value="" tabindex="-1"', " data-ttr-skip>", '<div class="ttr-form-note" role="alert"></div>', "<noscript", "Send $& it</button>"]) assert.equal(out.split(part).length, 3, part);
  assert.match(out, /<form class="search"><\/form><\/body>$/);
  assert.equal(withFormGuard("<body>no form</body>"), "<body>no form</body>");
});

test("the phone field loses its number pattern, and nothing else", () => {
  const field = (mask: string) => `<input type="text" name="input_mask"${mask} data-name="input_mask" inputmode="tel">`;
  const out = withFormGuard(`<form class="frm-fluent-form">${field(' data-mask="(000) 000-0000"')}</form>`);
  assert.ok(out.includes(field("")));
});

test("whoever reads that a message is not sent also reads the phone number", () => {
  for (const text of [NO_ANSWER, LATE, NO_SCRIPT]) assert.match(text, PHONE);
});

/** The page's script with a page as small as it can be: one form, one button, one note. */
function page(t: test.TestContext, answer: () => Promise<{ json: () => unknown }> = async () => ({ json: () => ({ token: "signed" }) })) {
  t.mock.timers.enable({ apis: ["setTimeout", "setInterval", "Date"], now: 1_800_000_000_000 });
  const on: Record<string, (e: unknown) => void> = {};
  const listen = (name: string, f: (e: unknown) => void) => (on[name] = f);
  const classes = new Set(["frm-fluent-form", "ff-form-loading"]);
  const note = { textContent: "", scrollIntoView() {} };
  const token = { value: "" };
  const fields: (typeof token)[] = [];
  let sent = 0;
  const press = () => {
    let stopped = false;
    on.submit({ target: form, preventDefault: () => (stopped = true), stopImmediatePropagation() {} });
    if (!stopped) sent++; // on to Fluent Forms
  };
  const form = { classList: { contains: (c: string) => classes.has(c) }, querySelector: (q: string) => (q === ".ttr-form-note" ? note : { click: press }) };
  const document = { querySelectorAll: () => fields, addEventListener: listen };
  new Function("document", "fetch", "addEventListener", FORM_SCRIPT)(document, answer, listen);
  /** Lets this many seconds pass, one step at a time, so that answers arrive in between. */
  const pass = async (seconds: number) => {
    for (let i = 0; i < seconds * 10; i++) {
      await new Promise(setImmediate);
      t.mock.timers.tick(100);
    }
  };
  return { on, note, token, fields, press, pass, sent: () => sent, pluginStarts: () => classes.add("ff-form-loaded") };
}

test("a press before the plugin has started is kept, and sent once when it has", async (t) => {
  const p = page(t);
  p.press();
  p.press();
  assert.equal(p.note.textContent, HELD);
  await p.pass(10);
  assert.equal(p.sent(), 0);
  p.pluginStarts();
  await p.pass(1);
  assert.equal(p.sent(), 1);
  assert.equal(p.note.textContent, "");
  await p.pass(30);
  assert.equal(p.sent(), 1);
});

test("a press waits until the server accepts the form's token", async (t) => {
  assert.ok(TOKEN_WAIT_MS > MIN_SECONDS * 1000);
  const p = page(t);
  p.pluginStarts();
  await p.pass(1);
  // The answer came before the field was on the page.
  p.fields.push(p.token);
  p.on.DOMContentLoaded({});
  assert.equal(p.token.value, "signed");
  p.press();
  await p.pass(2);
  assert.equal(p.sent(), 0);
  await p.pass(1);
  assert.equal(p.sent(), 1);
  p.press();
  assert.equal(p.sent(), 2, "a press on a ready form goes straight on");
});

test("the plugin is very late: the phone number after 15 seconds, and the message still goes out", async (t) => {
  const p = page(t);
  p.press();
  await p.pass(16);
  assert.equal(p.note.textContent, LATE);
  p.pluginStarts();
  await p.pass(1);
  assert.equal(p.sent(), 1);
});

test("no token (none set up, or it can't be fetched): the message goes to the server all the same", async (t) => {
  for (const answer of [async () => ({ json: () => ({ token: null }) }), () => Promise.reject(new Error("offline"))]) {
    const p = page(t, answer);
    p.pluginStarts();
    p.press();
    await p.pass(25);
    assert.equal(p.sent(), 1);
    t.mock.timers.reset();
  }
});

test("no proper answer from the site: Fluent Forms gets a text with the phone number; its own errors stay", (t) => {
  const p = page(t);
  const shown = (response: Record<string, unknown>) => {
    p.on.fluentform_submission_failed({ detail: { response } });
    return response.responseText;
  };
  assert.equal(shown({ status: 0 }), NO_ANSWER);
  assert.equal(shown({ status: 500, responseText: "Internal Server Error" }), NO_ANSWER);
  assert.equal(shown({ status: 423, responseText: "{}", responseJSON: { errors: { email: {} } } }), "{}");
});

/** Runs ATTRIBUTION_SCRIPT on a page at `href`, with the tab's session storage `store`. */
function visit(href: string, referrer: string, store: Map<string, string> | null) {
  const inputs: Record<string, { value: string }> = { ttr_r: { value: "" }, ttr_u: { value: "" } };
  const document = { referrer, addEventListener() {}, querySelectorAll: (q: string) => [inputs[/name=(\w+)/.exec(q)![1]]] };
  const sessionStorage = store ? { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) } : { getItem() { throw new Error("blocked"); }, setItem() {} };
  new Function("document", "location", "sessionStorage", ATTRIBUTION_SCRIPT)(document, { href, search: new URL(href).search }, sessionStorage);
  return [inputs.ttr_r.value, inputs.ttr_u.value];
}

test("where the visit came from (TTR-6106): the first page's referrer and address stay for the visit; new campaign codes start again", () => {
  const html = withFormGuard('<html><head></head><body><form class="frm-fluent-form" id="f"><input name="a"></form></body></html>');
  assert.ok(html.includes('<input type="hidden" name="ttr_r" value=""><input type="hidden" name="ttr_u" value="">'));
  assert.equal(html.split('id="ttr-form-visit"').length, 2, "once, in the head");
  assert.ok(withFormGuard("<html><head></head><body><p>No form here</p></body></html>").includes('<script id="ttr-form-visit">'), "pages without a form note the visit too");
  const tab = new Map<string, string>();
  assert.deepEqual(visit("https://cieloarlington.com/?gclid=abc", "https://www.google.com/", tab), ["https://www.google.com/", "https://cieloarlington.com/?gclid=abc"]);
  assert.deepEqual(visit("https://cieloarlington.com/contact-us/", "https://cieloarlington.com/", tab), ["https://www.google.com/", "https://cieloarlington.com/?gclid=abc"], "a later page keeps the first one");
  assert.deepEqual(visit("https://cieloarlington.com/menu/?utm_source=fb", "https://l.facebook.com/", tab), ["https://l.facebook.com/", "https://cieloarlington.com/menu/?utm_source=fb"], "new codes start again");
  assert.deepEqual(visit("https://cieloarlington.com/contact-us/", "https://cieloarlington.com/menu/", null), ["https://cieloarlington.com/menu/", "https://cieloarlington.com/contact-us/"], "no storage: the page's own");
});
