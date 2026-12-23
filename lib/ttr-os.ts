/**
 * Sends a website form submission to TTR OS, the agency's portal, where it becomes a lead for Cielo
 * (POST <TTR_OS_URL>/api/site/form, the TTR-4129 contract). The restaurant's own email (lib/lead.ts) is sent too:
 * this is a second destination, never a replacement.
 *
 * - TTR_SITE_KEY: Cielo's public TTR OS site key (also used by the tracker script on every page).
 * - TTR_FORM_SECRET: optional. When set, the send is signed (x-ttr-signature, HMAC-SHA256 of the body), so TTR OS
 *   knows it came from this site's own form route after its spam checks, and answers with what it did.
 * - TTR_OS_URL: optional, default https://portal.ttrdigitalmarketing.com
 *
 * Only submissions that passed lib/form-guard.ts reach this. Nothing secret is ever logged.
 */
import { createHmac } from "node:crypto";

const SITE_ORIGIN = "https://cieloarlington.com";

export type OsLead = {
  form: string;
  /** Labelled fields, as the email gets them (Full Name, Email, Phone Number, Message). */
  fields: Record<string, string>;
  /** The page the form was sent from (full address). */
  page: string;
  ip: string;
  userAgent: string;
};

export type OsDelivery = { ok: boolean; skipped: boolean; detail: string };

const clean = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, "").trim() || "";

/** Pure: the form's labelled fields as TTR OS's lead fields (f_name, f_email, f_phone, f_message, then the rest by label). */
export function osFields(form: string, fields: Record<string, string>): [string, string][] {
  const out: [string, string][] = [];
  const used = new Set<string>();
  const take = (key: string, re: RegExp, not?: RegExp) => {
    const label = Object.keys(fields).find((k) => !used.has(k) && re.test(k) && !not?.test(k));
    if (label && fields[label]) { out.push([key, fields[label]]); used.add(label); }
  };
  take("name", /name/i, /company|business/i);
  take("email", /e-?mail/i);
  take("phone", /phone|mobile|tel/i);
  take("message", /message|comment|question|details/i);
  for (const [label, value] of Object.entries(fields)) {
    if (used.has(label) || !value) continue;
    const key = label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 60);
    if (key) out.push([key, value]);
  }
  out.push(["form", form]);
  return out;
}

/** Pure: the request body TTR OS reads. */
export function osBody(key: string, lead: OsLead, now = Date.now()): string {
  let path = "/";
  try { path = new URL(lead.page || "/", SITE_ORIGIN).pathname || "/"; } catch { path = "/"; }
  const p = new URLSearchParams({ k: key, p: path, r: "", u: lead.page || "" });
  for (const [k, v] of osFields(lead.form, lead.fields)) p.set(`f_${k}`, v.slice(0, 2000));
  p.set("ttr_ts", String(now));
  p.set("ttr_ip", lead.ip || "");
  p.set("ttr_hp", "");
  return p.toString();
}

export const signBody = (raw: string, secret: string) => createHmac("sha256", secret).update(raw, "utf8").digest("hex");

export async function sendToTtrOs(lead: OsLead, fetchFn: typeof fetch = fetch): Promise<OsDelivery> {
  const key = clean(process.env.TTR_SITE_KEY || process.env.NEXT_PUBLIC_TTR_SITE_KEY);
  if (!key) return { ok: false, skipped: true, detail: "TTR OS: TTR_SITE_KEY is not set" };
  const secret = clean(process.env.TTR_FORM_SECRET);
  const url = `${(clean(process.env.TTR_OS_URL) || "https://portal.ttrdigitalmarketing.com").replace(/\/$/, "")}/api/site/form`;
  const raw = osBody(key, lead);
  const headers: Record<string, string> = {
    "content-type": "application/x-www-form-urlencoded",
    "user-agent": lead.userAgent || "Mozilla/5.0 (cieloarlington.com form)",
    origin: SITE_ORIGIN,
  };
  if (secret) headers["x-ttr-signature"] = signBody(raw, secret);
  try {
    const res = await fetchFn(url, { method: "POST", headers, body: raw, signal: AbortSignal.timeout(6000), cache: "no-store" });
    if (secret) {
      const j = (await res.json().catch(() => null)) as { ok?: boolean; outcome?: string; reason?: string | null } | null;
      // "refused" means TTR OS read it and judged it spam: it was received, so the send itself worked.
      const took = res.ok && !!j && (j.ok || j.outcome === "refused" || j.outcome === "not_customer");
      return { ok: took, skipped: false, detail: `TTR OS ${res.status} ${j?.outcome || ""}${j?.reason ? ` (${j.reason})` : ""}`.trim() };
    }
    return { ok: res.status < 500, skipped: false, detail: `TTR OS ${res.status}` };
  } catch (e) {
    return { ok: false, skipped: false, detail: `TTR OS: ${String((e as Error)?.message || e).slice(0, 120)}` };
  }
}
