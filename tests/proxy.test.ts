import test from "node:test";
import assert from "node:assert/strict";
import { registerHooks } from "node:module";

// Next.js finds "next/server" without the .js; plain Node.js doesn't.
registerHooks({ resolve: (name, context, next) => next(name === "next/server" ? "next/server.js" : name, context) });
const { NextRequest } = await import("next/server.js");
const { proxy } = await import("../proxy.ts");

const answer = (method: string, path: string) => {
  const res = proxy(new NextRequest(`https://cieloarlington.com${path}`, { method }));
  return { status: res.status, to: res.headers.get("location"), passed: res.headers.get("x-middleware-next") === "1" };
};

test("a form post to a page gets a redirect to that page", () => {
  for (const path of ["/", "/contact-us/", "/contact-us/?utm_source=x", "/robots.txt", "/no-such-page/", "/apis/", "/wp-content/uploads/a+b.pdf"]) {
    assert.deepEqual(answer("POST", path), { status: 303, to: `https://cieloarlington.com${path}`, passed: false }, path);
  }
  for (const method of ["PUT", "PATCH", "DELETE", "OPTIONS"]) assert.equal(answer(method, "/contact-us/").status, 303, method);
});

test("page views, the contact form, the publish webhook and the editor pass", () => {
  for (const [method, path] of [
    ["GET", "/contact-us/"], ["HEAD", "/contact-us/"], ["GET", "/api/form-token/"], ["GET", "/cms/"],
    ["POST", "/wp-admin/admin-ajax.php?t=1"], ["POST", "/api/revalidate/"], ["POST", "/cms/"], ["POST", "/cms/structure/"],
  ]) assert.deepEqual(answer(method, path), { status: 200, to: null, passed: true }, `${method} ${path}`);
});

test("upload photos: a browser that takes WebP gets the lighter copy at the same address (TTR-5611)", async () => {
  const { proxy } = await import("../proxy.ts");
  const { NextRequest } = await import("next/server");
  const list = (await import("../lib/site/webp-copies.json", { with: { type: "json" } })).default as string[];
  const photo = list.find((p) => p.endsWith("cielo_hero_clean-scaled.png")) ?? list[0];
  if (!photo) return; // no copies made (sharp missing): every original is served, nothing to check
  const ask = (accept: string) => proxy(new NextRequest(`https://cieloarlington.com${photo}`, { headers: { accept } }));
  const webp = ask("image/avif,image/webp,image/apng,image/*,*/*;q=0.8");
  assert.equal(webp.headers.get("x-middleware-rewrite"), `https://cieloarlington.com${photo}.webp`);
  assert.equal(webp.headers.get("vary"), "Accept");
  const old = ask("image/png,image/*");
  assert.equal(old.headers.get("x-middleware-rewrite"), null);
  assert.equal(old.headers.get("vary"), "Accept");
});
