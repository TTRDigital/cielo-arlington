/**
 * Tests every URL the live site was probed with (migration/crawl/probe.json) against a running
 * production build, and checks each answer against what WordPress gave.
 *
 *   npm run build && npm run start &
 *   node scripts/redirect-test.mjs [--server=http://localhost:3000] [--verbose]
 *
 * Rules:
 *  - live 301  → the build answers 301 (308 when only the slash differs) and the chain ends,
 *                with a 200, at the same final address the live chain ended at; rules from
 *                content/redirects.json must get there in ONE hop.
 *  - live 200  → 200, or a permanent redirect to the page itself for WordPress' duplicate
 *                addresses (/EVENTS/, /events/feed/, /events/page/2/, /events/embed/ …).
 *  - live 404  → 404, or a 301 to a real page by slug guessing (lib/site/guess.ts).
 *  - live 302/403 (WordPress admin, login, directory listings) → not served: 404, or 200 for a file that now exists.
 */
import { readFileSync } from "node:fs";

const arg = (n, d) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=").slice(1).join("=") ?? d;
const SERVER = arg("server", "http://localhost:3000");
const VERBOSE = process.argv.includes("--verbose");
const ORIGIN = "https://cieloarlington.com";
const probe = JSON.parse(readFileSync("migration/crawl/probe.json", "utf8"));
const rules = JSON.parse(readFileSync("content/redirects.json", "utf8"));
const ruleKey = (r) => (r.query ? `/?${new URLSearchParams(r.query)}` : r.source);
const ruleFor = new Map(rules.map((r) => [ruleKey(r), r]));

const NEW_FILES = new Set(["/apple-touch-icon.png", "/favicon.ico", "/sitemap.xml"]);
const liveFinal = (url) => {
  let at = url;
  for (let i = 0; i < 6; i++) {
    const r = probe[at];
    if (!r || r.status !== 301 || !r.location.startsWith(ORIGIN)) return at;
    at = r.location.slice(ORIGIN.length) || "/";
  }
  return at;
};
const strip = (p) => (p.length > 1 ? p.replace(/\/+$/, "") : p);
const local = (loc) => {
  const u = new URL(loc, SERVER);
  return u.origin === new URL(SERVER).origin ? u.pathname + u.search : loc;
};

async function ask(url) {
  const hops = [];
  let at = url;
  for (let i = 0; i < 6; i++) {
    let res;
    // A host's rate limiter (403/429 on a burst) is not the site's answer: wait and ask again.
    for (let attempt = 0; attempt < 6; attempt++) {
      res = await fetch(SERVER + at, { redirect: "manual", headers: { "user-agent": "redirect-test" } });
      await res.arrayBuffer();
      if (res.status !== 403 && res.status !== 429) break;
      await new Promise((r) => setTimeout(r, 3000 * (attempt + 1)));
    }
    const loc = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && loc) {
      hops.push({ status: res.status, to: local(loc) });
      at = local(loc);
      if (!at.startsWith("/")) return { hops, status: 0, final: at };
      continue;
    }
    return { hops, status: res.status, final: at };
  }
  return { hops, status: -1, final: at };
}

const out = { ok: 0, fail: [], rulesTested: 0, live301: 0, guessed: [], canonicalised: [], notServed: 0 };
const urls = Object.keys(probe);
let i = 0;
async function worker() {
  for (;;) {
    const url = urls[i++];
    if (!url) return;
    const live = probe[url];
    const got = await ask(url);
    const fail = (why) => out.fail.push({ url, live: `${live.status} ${live.location.replace(ORIGIN, "")}`.trim(), got: `${got.hops.map((h) => `${h.status}→${h.to}`).join(" ")} ${got.status}`.trim(), why });
    const permanent = got.hops.every((h) => h.status === 301 || h.status === 308);
    if (live.status === 301) {
      out.live301++;
      const want = liveFinal(url);
      const wantStatus = probe[want]?.status;
      if (wantStatus !== 200) {
        // The live chain ended on an error page: nothing to land on.
        if (got.status === 404 || got.status === 200) out.ok++;
        else fail("live chain ends on an error; expected 404");
        continue;
      }
      const rule = ruleFor.get(url);
      if (rule) out.rulesTested++;
      if (!got.hops.length) fail("no redirect");
      else if (!permanent) fail("redirect is not permanent");
      else if (got.status !== 200) fail(`chain ends with ${got.status}`);
      else if (strip(decodeURI(got.final)) !== strip(decodeURI(want)) && !(want === "/feed/atom/" && got.final === "/feed/")) fail(`ends at ${got.final}, live ends at ${want}`);
      else if (rule && got.hops.length !== 1) fail("rule takes more than one hop");
      else if (rule && got.hops[0].status !== 301) fail("rule is not a 301");
      else out.ok++;
    } else if (/^\/(wp-login\.php|wp-json\/|xmlrpc\.php)/.test(url)) {
      // WordPress itself: gone with WordPress.
      out.notServed++;
      if (got.status === 404) out.ok++;
      else fail(`build ${got.status}`);
    } else if (live.status === 200) {
      if (got.status !== 200) fail(`live 200, build ${got.status}`);
      else if (got.hops.length && !permanent) fail("redirect is not permanent");
      else {
        if (got.hops.length) out.canonicalised.push(`${url} → ${got.final}`);
        out.ok++;
      }
    } else if (live.status === 404) {
      if (got.status === 404 && !got.hops.length) out.ok++;
      else if (NEW_FILES.has(url) && got.status === 200 && !got.hops.length) out.ok++; // favicon set and sitemap added at the root
      else if (got.status === 200 && got.hops.length && permanent) {
        out.guessed.push(`${url} → ${got.final}`);
        out.ok++;
      } else fail(`live 404, build ${got.status}`);
    } else {
      out.notServed++;
      if (got.status === 404 || got.status === 200) out.ok++;
      else fail(`build ${got.status}`);
    }
  }
}
await Promise.all(Array.from({ length: Number(arg("workers", "8")) }, worker));

console.log(`URLs tested: ${urls.length}`);
console.log(`  identical outcome: ${out.ok}   failed: ${out.fail.length}`);
console.log(`  live 301s: ${out.live301}   redirect rules (content/redirects.json): ${rules.length}, tested ${out.rulesTested}`);
console.log(`  live 404 → helpful 301 by slug guessing: ${out.guessed.length}`);
console.log(`  live 200 duplicate address → permanent redirect to the page: ${out.canonicalised.length}`);
console.log(`  WordPress admin/login/listing URLs (302/403/no answer on live): ${out.notServed}`);
if (VERBOSE) {
  console.log("\nguessed:\n " + out.guessed.join("\n "));
  console.log("\ncanonicalised:\n " + out.canonicalised.join("\n "));
}
const untested = rules.filter((r) => !probe[ruleKey(r)]);
if (untested.length) console.log("rules without a probed URL:", untested.map(ruleKey).join(" "));
for (const f of out.fail.slice(0, 60)) console.log("FAIL", f.url, "| live:", f.live, "| build:", f.got, "|", f.why);
if (out.fail.length > 60) console.log(`… ${out.fail.length - 60} more`);
process.exit(out.fail.length ? 1 : 0);
