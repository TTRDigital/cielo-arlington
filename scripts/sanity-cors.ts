/**
 * Adds the CORS origins the embedded editor (/cms) needs to Cielo's Sanity project.
 *
 *   SANITY_WRITE_TOKEN=... npm run sanity-cors -- [https://<project>.vercel.app ...]
 *
 * Needs a token that may manage the project (an Editor token cannot add origins; use a
 * token with the Administrator role, or add the origins in sanity.io/manage > API > CORS origins).
 * Origins that already exist are left alone. The token is never printed.
 */
import { projectConfigured, projectId } from "../sanity/env.ts";

const token = process.env.SANITY_WRITE_TOKEN;
if (!projectConfigured) throw new Error("Pin Cielo's Sanity project ID in sanity/env.ts first.");
if (!token) throw new Error("Set SANITY_WRITE_TOKEN.");
const wanted = ["http://localhost:3000", "https://cieloarlington.com", "https://www.cieloarlington.com", ...process.argv.slice(2).filter((a) => /^https?:\/\//.test(a))];
const api = `https://api.sanity.io/v2021-06-07/projects/${projectId}/cors`;
const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
const res = await fetch(api, { headers });
if (!res.ok) throw new Error(`Listing CORS origins failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
const existing = new Set(((await res.json()) as { origin: string }[]).map((o) => o.origin));
for (const origin of wanted) {
  if (existing.has(origin)) {
    console.log("already allowed:", origin);
    continue;
  }
  const r = await fetch(api, { method: "POST", headers, body: JSON.stringify({ origin, allowCredentials: true }) });
  console.log(r.ok ? "added:" : `FAILED (${r.status}):`, origin);
  if (!r.ok) process.exitCode = 1;
}
