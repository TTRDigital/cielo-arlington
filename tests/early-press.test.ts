import test from "node:test";
import assert from "node:assert/strict";
import { EARLY_PRESS_SCRIPT, FORM_READY, ripeToken } from "../app/new/_early-press.ts";
import { MIN_SECONDS } from "../lib/form-guard.ts";
import { HELD, LATE, LATE_MS } from "../lib/site/form-guard-html.ts";

/** The script with a page as small as it can be: one form, one button, one note. */
function page(t: test.TestContext, keeps = true) {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const on: Record<string, (e: unknown) => void> = {};
  const note = { textContent: "", scrollIntoView() {} };
  let sent = 0;
  const press = () => {
    let stopped = false;
    on.submit({ target: form, preventDefault: () => (stopped = true), stopImmediatePropagation() {} });
    if (!stopped) sent++; // on to ContactForm
  };
  const form = { hasAttribute: () => keeps, querySelector: (q: string) => (q === ".form-note" ? note : { click: press }) };
  new Function("addEventListener", EARLY_PRESS_SCRIPT)((name: string, f: (e: unknown) => void) => (on[name] = f));
  return { note, press, ready: () => on[FORM_READY]({}), sent: () => sent };
}

test("new design: a press before the form is ready is kept, and sent once when it is", (t) => {
  const p = page(t);
  p.press();
  p.press();
  assert.equal(p.note.textContent, HELD);
  assert.equal(p.sent(), 0);
  p.ready();
  p.ready();
  assert.equal(p.sent(), 1);
  t.mock.timers.tick(LATE_MS);
  assert.equal(p.note.textContent, "");
  p.press();
  assert.equal(p.sent(), 2);
});

test("new design: a guest who waits too long reads the phone number", (t) => {
  const p = page(t);
  p.press();
  t.mock.timers.tick(LATE_MS);
  assert.equal(p.note.textContent, LATE);
  p.ready();
  assert.equal(p.sent(), 1);
  assert.equal(p.note.textContent, "");
});

test("new design: without an early press nothing is sent", (t) => {
  const p = page(t);
  p.ready();
  assert.equal(p.sent(), 0);
});

test("new design: other forms are left alone", (t) => {
  const p = page(t, false);
  p.press();
  assert.equal(p.sent(), 1);
});

/** Lets time pass, one step at a time, so that answers arrive in between. */
async function pass(t: test.TestContext, seconds: number) {
  for (let i = 0; i < seconds * 10; i++) {
    await new Promise(setImmediate);
    t.mock.timers.tick(100);
  }
  await new Promise(setImmediate);
}

test("new design: the token is handed over once the server accepts it, also after a dropped connection", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  let calls = 0;
  t.mock.method(globalThis, "fetch", async () => {
    if (++calls === 1) throw new TypeError("offline");
    return Response.json({ token: "signed" });
  });
  let token: string | undefined;
  void ripeToken().then((v) => (token = v));
  await pass(t, 2 + MIN_SECONDS);
  assert.equal(token, undefined);
  await pass(t, 1);
  assert.equal(token, "signed");
  assert.equal(calls, 2);
});

test("new design: no token, or no connection at all: the press goes on, and the server answers", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const fetch = t.mock.method(globalThis, "fetch", async () => Response.json({ token: null }));
  assert.equal(await ripeToken(), "");
  fetch.mock.mockImplementation(async () => {
    throw new TypeError("offline");
  });
  let token: string | undefined;
  void ripeToken().then((v) => (token = v));
  await pass(t, 21);
  assert.equal(token, "");
});
