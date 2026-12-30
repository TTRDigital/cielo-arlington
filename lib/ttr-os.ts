import { createHmac } from "node:crypto";

/**
 * The website's copy of a form message for TTR OS, where the agency keeps every lead (POST /api/site/form,
 * the same signed contract as the agency's other client sites: TTR-4129).
 *
 * The body is signed with the client's form secret, so TTR OS answers what it did with the message:
 * JSON { ok, outcome, reason }. Only 200 with ok=true means it was kept. (An unsigned message gets an empty
 * answer whether it was kept or not, so nothing is sent until both settings are there.)
 *
 * TTR_SITE_KEY says which client the lead belongs to. NEXT_PUBLIC_TTR_SITE_KEY, the tracker's name for it on
 * other sites, is not read on purpose: a value shared across the hosting account would file Cielo's guests
 * under another client.
 */

type Env = Record<string, string | undefined>;

export const TTR_OS_URL = "https://portal.ttrdigitalmarketing.com";
const ORIGIN = "https://cieloarlington.com";

const clean = (v: string | undefined) => v?.trim().replace(/^["']|["']$/g, "").trim() || "";

/** Both settings, or null with the name of what is missing. */
export function ttrOsSettings(env: Env = process.env): { settings: { url: string; key: string; secret: string } | null; missing: string[] } {
  const key = clean(env.TTR_SITE_KEY);
  const secret = clean(env.TTR_FORM_SECRET);
  const missing = [!key && "TTR_SITE_KEY", !secret && "TTR_FORM_SECRET"].filter((v) => v !== false);
  return { settings: key && secret ? { url: (clean(env.TTR_OS_URL) || TTR_OS_URL).replace(/\/$/, ""), key, secret } : null, missing };
}

export type TtrOsLead = {
  form: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  /** The form's other fields, by label (a date, a party size): each goes as f_<label>, like the other sites' copies. */
  fields?: Record<string, string>;
  /** The page's address, with any campaign codes. */
  page: string;
  /** Where the visit came from (TTR-6106): its first referrer and landing address (with any campaign codes), from the form's ttr_r and
   *  ttr_u. TTR OS works out the source from them; the codes also go as f_utm_*, f_gclid and f_fbclid. */
  referrer?: string;
  landing?: string;
  /** The spam filter was not sure. */
  possibleSpam?: boolean;
  /** TTR OS files it as a test and alerts nobody. */
  test?: boolean;
  ip?: string;
  userAgent?: string;
};

/** TTR OS keeps 2,000 characters of a field, and reads (and checks the signature on) the first 60,000 of the body. */
const MAX_MESSAGE = 2000;
const CUT = " [cut here: the email has the whole message]";

const cutMessage = (s: string) => (s.length > MAX_MESSAGE ? s.slice(0, MAX_MESSAGE - CUT.length) + CUT : s);

/** The campaign codes TTR OS reads from a form (f_<code>), the same list as the tracker's. */
export const ATTRIBUTION_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content", "gclid", "fbclid"] as const;

/** A web address, or "" (the form's hidden inputs are the guest's to change). */
const webAddress = (v: string | undefined) => {
  try {
    const u = new URL(String(v || "").trim());
    return /^https?:$/.test(u.protocol) ? u.href.slice(0, 1000) : "";
  } catch {
    return "";
  }
};

/** A field label as a form key: "Party Size" -> "party_size". */
const keyOf = (label: string) => label.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "field";
/** Keys the copy sets itself; a field with the same key never replaces them. */
const OWN = new Set(["form", "name", "email", "phone", "message", "spam_check", "test", ...ATTRIBUTION_KEYS]);

/** The exact text to send and sign. With these limits it stays under 60,000 characters in any script. */
export function ttrOsBody(lead: TtrOsLead, key: string, now = Date.now()): string {
  let path = "/";
  try {
    path = new URL(lead.page).pathname;
  } catch {}
  const landing = webAddress(lead.landing) || lead.page.slice(0, 1000);
  const codes: Record<string, string> = {};
  try {
    const q = new URL(landing).searchParams;
    for (const k of ATTRIBUTION_KEYS) {
      const v = (q.get(k) || "").trim();
      if (v) codes[`f_${k}`] = v.slice(0, 300);
    }
  } catch {}
  const extra: Record<string, string> = {};
  for (const [label, value] of Object.entries(lead.fields || {})) {
    const k = keyOf(label);
    if (OWN.has(k) || extra[`f_${k}`] !== undefined || !String(value).trim()) continue;
    if (Object.keys(extra).length >= 20) break;
    extra[`f_${k}`] = String(value).slice(0, MAX_MESSAGE);
  }
  return new URLSearchParams({
    k: key,
    p: path.slice(0, 300),
    r: webAddress(lead.referrer),
    u: landing,
    f_form: lead.form.slice(0, 100),
    f_name: lead.name.slice(0, 200),
    f_email: lead.email.slice(0, 254),
    f_phone: lead.phone.slice(0, 100),
    f_message: cutMessage(lead.message),
    ...extra,
    ...codes,
    ...(lead.possibleSpam ? { f_spam_check: "The website's filter was not sure about this message" } : {}),
    ...(lead.test ? { f_test: "1" } : {}),
    // This site runs no BotID check: "unknown" is kept, tagged unverified and screened as usual.
    ttr_bot: "unknown",
    // The guest's address, so that TTR OS's limits count the guest and not this server.
    ttr_ip: (lead.ip || "").slice(0, 64),
    // TTR OS refuses a message signed more than 5 minutes ago.
    ttr_ts: String(now),
  }).toString();
}

/** x-ttr-signature: lowercase hex HMAC-SHA256 of the body, keyed with the form secret. */
export const ttrOsSignature = (body: string, secret: string) => createHmac("sha256", secret).update(body, "utf8").digest("hex");

/** TTR OS's own short words only: an answer must never carry a guest's details into the log. */
const word = (v: unknown) => (typeof v === "string" && /^[a-z0-9_]{1,40}$/i.test(v) ? v : "");

/** What TTR OS did with a message it kept. whole: nothing was cut. "not_customer": it took it for a sales pitch and filed it apart. */
export type Kept = { outcome: string; whole: boolean };

/**
 * Hands the lead to TTR OS, with one more try when it is busy, down or out of reach. A silent TTR OS gets no second
 * try: it may have the lead, and the guest is waiting. Resolves when TTR OS says that it kept the lead; otherwise
 * rejects with a reason that is safe to log.
 */
export async function sendToTtrOs(lead: TtrOsLead, { url, key, secret }: { url: string; key: string; secret: string }): Promise<Kept> {
  let why = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    if (attempt) await new Promise((r) => setTimeout(r, 600));
    const body = ttrOsBody(lead, key);
    try {
      const res = await fetch(`${url}/api/site/form`, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          "User-Agent": lead.userAgent || "Mozilla/5.0 (cieloarlington.com form)",
          ...(lead.ip ? { "X-Forwarded-For": lead.ip } : {}),
          Origin: ORIGIN,
          "x-ttr-signature": ttrOsSignature(body, secret),
        },
        body,
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      });
      const answer = ((await res.json().catch(() => null)) || {}) as { ok?: unknown; outcome?: unknown; reason?: unknown };
      if (res.status === 200 && answer.ok === true) return { outcome: word(answer.outcome), whole: lead.message.length <= MAX_MESSAGE };
      const words = [word(answer.outcome), word(answer.reason)].filter(Boolean).join(", ");
      why = `answered ${res.status}${words ? ` (${words})` : ""}`;
      if (res.status !== 429 && res.status < 500) break;
    } catch (err) {
      const name = word((err as Error)?.name) || "error";
      why = name === "TimeoutError" ? "did not answer in time" : `could not be reached (${name})`;
      if (name === "TimeoutError") break;
    }
  }
  throw new Error(`TTR OS ${why}: look whether the lead is there`);
}
