import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

/**
 * Spam protection for the website form (TTR-2337). It adds nothing a visitor sees, unless a message is
 * stopped. Server side, in order: honeypot, signed form token (also gives the time from page load),
 * content checks, per-IP rate limit. Two outcomes besides letting a submission through:
 *
 * - blocked: clearly spam or a bot. It is not delivered, and the route tells the sender so and gives the
 *   phone number, because now and then the sender is a real guest.
 * - marked: it might be spam. It is delivered, with "possible spam" on it.
 *
 * Each is logged as one "[form-guard]" line (no message text, no email, no phone, no raw IP), so the
 * counts can be read from the Vercel logs.
 */

type Env = Record<string, string | undefined>;

export const MIN_SECONDS = 3;
export const TOKEN_TTL_SECONDS = 3 * 3600;
/** Guests in one office, hotel or phone network share an address, so these only stop a flood. */
export const HOUR_LIMIT = 10;
export const DAY_LIMIT = 30;
const HOUR_MS = 3600 * 1000;
const DAY_MS = 24 * HOUR_MS;
export const MAX_LENGTH = 10_000;

export type BlockReason = "honeypot" | "no_token" | "bad_token" | "too_fast" | "bad_email" | "message_too_long" | "spam_words" | "bot_pattern" | "rate_limit";
export type SuspectReason = "expired_token" | "bad_name" | "bad_phone" | "link_in_text" | "spam_words" | "bot_pattern";
export type Verdict = { action: "block"; reason: BlockReason } | { action: "mark"; reason: SuspectReason } | null;

const block = (reason: BlockReason): Verdict => ({ action: "block", reason });
const mark = (reason: SuspectReason): Verdict => ({ action: "mark", reason });

/**
 * Key for the token signature. FORM_TOKEN_SECRET is the one meant for this; until it is set, a key is
 * derived (domain-separated) from a secret the site already has. With none, the token and time checks
 * are skipped (and said so in the log) rather than turning real guests away.
 */
function secret(env: Env = process.env) {
  const base = [env.FORM_TOKEN_SECRET, env.SANITY_REVALIDATE_SECRET, env.PREVIEW_SECRET, env.RECAPTCHA_SECRET_KEY].map((v) => v?.trim()).find(Boolean);
  return base ? createHmac("sha256", base).update("ttr-form-token-v1").digest() : null;
}

export function tokenConfigured(env: Env = process.env) {
  return secret(env) !== null;
}

const sign = (key: Buffer, body: string) => createHmac("sha256", key).update(body).digest("base64url");

/** "<issued-at seconds>.<random>.<signature>" */
export function issueToken(now = Date.now(), env: Env = process.env): string | null {
  const key = secret(env);
  if (!key) return null;
  const body = `${Math.floor(now / 1000)}.${randomBytes(9).toString("base64url")}`;
  return `${body}.${sign(key, body)}`;
}

export function checkToken(token: string, now = Date.now(), env: Env = process.env): "ok" | "bad_token" | "expired_token" | "too_fast" {
  const key = secret(env);
  const parts = token.split(".");
  if (!key || parts.length !== 3 || !/^\d{9,11}$/.test(parts[0])) return "bad_token";
  const want = Buffer.from(sign(key, `${parts[0]}.${parts[1]}`));
  const got = Buffer.from(parts[2]);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return "bad_token";
  const age = now / 1000 - Number(parts[0]);
  if (age < MIN_SECONDS) return "too_fast"; // includes a token dated in the future
  if (age > TOKEN_TTL_SECONDS) return "expired_token";
  return "ok";
}

// ---- Content checks -------------------------------------------------------------------------

const LINK = /(?:https?:\/\/|ftp:|www\.|\bt\.me\/|\bbit\.ly)/i;
/** Whole words in any script: \b takes the é of "spécialisé" for the edge of a word. */
const words = (...w: string[]) => new RegExp(`(?<![\\p{L}\\p{N}])(?:${w.join("|")})(?![\\p{L}\\p{N}])`, "iu");
/** Blocked on their own. A phrase that a guest could write in any sentence belongs in PITCH. */
const SPAM = words(
  "back\\s?links?", "usdt", "viagra", "cialis", "(?:buy|cheap) pills", "no prescription needed", "replica watch(?:es)?", "weight loss (?:pill|supplement)s?",
  "adult dating", "sexy girls", "free spins", "forex account", "trading (?:ro)?bot", "real instagram followers",
);
/** Words of sales pitches and scams that guests use too ("our SEO team's dinner", "casino night"): marked, and blocked only next to an OFFER. */
const PITCH = words(
  "seo", "search engine optimi[sz]ation", "rank(?:ing)? (?:higher|#\\s?1)", "first page of google", "google rankings?", "guest post(?:s|ing)?", "link building",
  "web\\s?(?:site)?\\s?(?:design(?:er)?|develop(?:er|ment)|redesign)", "app development", "digital marketing", "social media (?:marketing|management)", "lead generation", "explainer videos?",
  "crypto(?:currency)?", "bitcoin", "btc", "forex", "casino", "porn", "(?:business|payday|unsecured|quick) (?:loans?|funding)", "working capital", "no collateral", "pre-?approved for",
  "investment opportunit(?:y|ies)", "business proposal", "email list of", "hacked your (?:web)?site", "(?:earn|make) (?:money|\\$\\s?\\d+)", "free money", "click here",
);
const OFFER = words(
  "we (?:offer|speciali[sz]e)", "our services", "(?:i|we) (?:can|will|could) (?:help you|offer you|improve your|increase your|boost your)", "(?:increase|improve|boost|grow|redesign) your",
  "sign up (?:now|today)", "welcome bonus", "free (?:audit|quote)", "act now",
);
/** A message about a visit is never blocked for a PITCH word. */
const VISIT = words("table for", "reserv(?:e|ation|ations)", "party", "dinner", "lunch", "brunch", "birthday", "wedding", "guests", "gift cards?", "refund");
export const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
/** Link markup and template code. */
const MARKUP = /<(?:a\s+href|\/a>|\/?(?:script|iframe|img|html|body)\b)|\[(?:url|link)=|\[\/(?:url|link)\]|\$\{|\{\{/i;

type Fields = Record<string, string>;
const find = (f: Fields, re: RegExp) => Object.keys(f).find((k) => re.test(k));

/** Content checks on the fields as the route labels them (Full Name, Email, Phone Number, Message ...). */
export function checkContent(f: Fields): Verdict {
  const text = Object.values(f).join("\n");
  const name = f[find(f, /^(full )?name$/i) ?? ""]?.trim();
  const email = f[find(f, /e-?mail/i) ?? ""]?.trim();
  const phone = f[find(f, /phone/i) ?? ""]?.trim();
  // Not the name or email: Seo is a Korean family name. One space, however it was typed.
  const message = Object.entries(f).filter(([k]) => !/^(full )?name$|e-?mail|phone/i.test(k)).map(([, v]) => v).join("\n").replace(/[^\S\n]+/g, " ");

  if (text.length > MAX_LENGTH) return block("message_too_long");
  if (email !== undefined && (email.length > 254 || !EMAIL.test(email))) return block("bad_email");
  if (MARKUP.test(text)) return block("bot_pattern");
  const pitch = PITCH.test(message);
  if (SPAM.test(message) || (pitch && OFFER.test(message) && !VISIT.test(message)) || LINK.test(name ?? "")) return block("spam_words");

  if (pitch) return mark("spam_words");
  if (LINK.test(text)) return mark("link_in_text");
  if (/([\p{L}\p{N}])\1{9,}/u.test(text)) return mark("bot_pattern");
  if (name !== undefined && (name.length > 100 || /[\d@<>\\{}[\]|=]/.test(name) || !/\p{L}/u.test(name))) return mark("bad_name");
  if (phone !== undefined) {
    // Without an extension after the number: "571-555-0123 ext. 4567".
    const digits = phone.replace(/(?<=(?:\d\D*){7})(?:ext|x|#).*$/i, "").replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15 || /^(\d)\1+$/.test(digits)) return mark("bad_phone");
  }
  return null;
}

// ---- Rate limit -----------------------------------------------------------------------------
// In memory: each Vercel instance counts for itself, so the real ceiling can be higher when traffic
// is spread over several instances. Good against a bot hammering the form; a shared store
// (Vercel KV / Upstash) would make it exact.

const hits = new Map<string, number[]>();

/** Records one submission for this key and says whether it is over the hour's or the day's limit. */
export function rateLimited(key: string, now = Date.now()) {
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < DAY_MS)) hits.delete(k);
  const recent = (hits.get(key) || []).filter((t) => now - t < DAY_MS);
  if (recent.length >= DAY_LIMIT || recent.filter((t) => now - t < HOUR_MS).length >= HOUR_LIMIT) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  return false;
}

export function resetRateLimit() {
  hits.clear();
}

export function clientIp(h: Headers) {
  return (h.get("x-vercel-forwarded-for") || h.get("x-real-ip") || h.get("x-forwarded-for")?.split(",")[0] || "").trim();
}

const ipHash = (ip: string) => (ip ? createHash("sha256").update(`ttr-ip:${ip}`).digest("hex").slice(0, 10) : "none");

// ---- Entry point ----------------------------------------------------------------------------

export type GuardInput = {
  fields: Fields;
  honeypot: string;
  token: string;
  ip: string;
  form: string;
  now?: number;
  env?: Env;
};

let warnedNoSecret = false;

/** Says what to do with a submission: block it, deliver it marked, or (null) let it through. Logs the first two. */
export function guardSubmission(i: GuardInput): Verdict {
  const now = i.now ?? Date.now();
  const env = i.env ?? process.env;
  let verdict: Verdict = null;
  if (i.honeypot.trim()) verdict = block("honeypot");
  else if (tokenConfigured(env)) {
    const t = i.token ? checkToken(i.token, now, env) : "no_token";
    // A stale token is still ours: the page slept, on a phone overnight for example, and missed the refresh.
    if (t !== "ok") verdict = t === "expired_token" ? mark(t) : block(t);
  } else if (!warnedNoSecret) {
    warnedNoSecret = true;
    console.warn("[form-guard] no FORM_TOKEN_SECRET (or other site secret) is set: token and minimum-time checks are off");
  }
  if (verdict?.action !== "block") {
    const content = checkContent(i.fields);
    if (content?.action === "block") verdict = content;
    else if (rateLimited(ipHash(i.ip), now)) verdict = block("rate_limit");
    else verdict ??= content;
  }
  if (verdict) console.warn(`[form-guard] ${verdict.action === "block" ? "blocked" : "marked"} reason=${verdict.reason} form=${JSON.stringify(i.form)} ip=${ipHash(i.ip)}`);
  return verdict;
}
