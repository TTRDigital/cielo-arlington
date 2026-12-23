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
/** Guests in one office or on one phone network share an address, so this only stops a flood. */
export const RATE_LIMIT = 10;
export const RATE_WINDOW_MS = 3600 * 1000;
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
/** Never written by a guest: blocked on their own. */
const SPAM =
  /\b(?:back\s?links?|guest\s+post(?:s|ing)?|link\s+building|rank(?:ing)?\s+(?:higher|#\s?1)|first\s+page\s+of\s+google|google(?:'s)?\s+first\s+page|usdt|viagra|cialis|porn|adult\s+dating|(?:buy|cheap)\s+pills|replica\s+(?:watch|bag)\w*|payday\s+loans?|weight\s+loss\s+(?:pill|supplement)s?|no\s+prescription|investment\s+opportunit\w*|earn\s+\$\s?\d+|trading\s+(?:ro)?bot|forex\s+account|free\s+spins|pre-?approved\s+for|no\s+collateral|email\s+list\s+of|real\s+instagram\s+followers|sexy\s+girls|hacked\s+your\s+(?:web)?site)\b/i;
/** Words from sales pitches that guests use too ("our SEO team's dinner", "casino night"): blocked only next to an OFFER. */
const PITCH_WORDS =
  /\b(?:seo|crypto(?:currency)?|bitcoin|btc|forex|casino|(?:business|unsecured|quick)\s+(?:loans?|funding)|web\s?(?:site)?\s?(?:design|development|redesign)|(?:mobile\s+)?app\s+development|digital\s+marketing|lead\s+generation|google\s+rankings?|explainer\s+videos?|business\s+proposal|make\s+money|free\s+money|click\s+here)\b/i;
const OFFER =
  /\b(?:we\s+(?:offer|provide|speciali[sz]e)|our\s+services|(?:i|we)\s+(?:can|will|could)\s+(?:help\s+you|offer\s+you|improve|increase|boost)|(?:increase|improve|boost|grow|redesign)\s+your|sign\s+up\s+(?:now|today)|prices?\s+starts?\s+at|bonus|guaranteed|profits?|act\s+now|limited\s+time)\b/i;
export const EMAIL = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[A-Za-z]{2,}$/;
/** Markup and code that only programs send. */
const MARKUP = /<\/?(?:a\s|script|iframe|img|html|body)|\[(?:url|link)=|\[\/(?:url|link)\]|\bunion\s+select\b|\$\{|\{\{/i;

type Fields = Record<string, string>;
const find = (f: Fields, re: RegExp) => Object.keys(f).find((k) => re.test(k));

/** Content checks on the fields as the route labels them (Full Name, Email, Phone Number, Message ...). */
export function checkContent(f: Fields): Verdict {
  const text = Object.values(f).join("\n");
  const name = f[find(f, /^(full )?name$/i) ?? ""]?.trim();
  const email = f[find(f, /e-?mail/i) ?? ""]?.trim();
  const phone = f[find(f, /phone/i) ?? ""]?.trim();

  if (text.length > MAX_LENGTH) return block("message_too_long");
  if (email !== undefined && (email.length > 254 || !EMAIL.test(email))) return block("bad_email");
  if (MARKUP.test(text)) return block("bot_pattern");
  const pitch = PITCH_WORDS.test(text);
  if (SPAM.test(text) || (pitch && OFFER.test(text)) || LINK.test(name ?? "")) return block("spam_words");

  if (pitch) return mark("spam_words");
  if (LINK.test(text)) return mark("link_in_text");
  if (/([\p{L}\p{N}])\1{9,}/u.test(text)) return mark("bot_pattern");
  if (name !== undefined && (name.length > 100 || /[\d@<>\\{}[\]|=]/.test(name) || !/\p{L}/u.test(name))) return mark("bad_name");
  if (phone !== undefined) {
    const digits = phone.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15 || /^(\d)\1+$/.test(digits)) return mark("bad_phone");
  }
  return null;
}

// ---- Rate limit -----------------------------------------------------------------------------
// In memory: each Vercel instance counts for itself, so the real ceiling can be higher when traffic
// is spread over several instances. Good against a bot hammering the form; a shared store
// (Vercel KV / Upstash) would make it exact.

const hits = new Map<string, number[]>();

/** Records one submission for this key and says whether it is over the limit. */
export function rateLimited(key: string, now = Date.now(), limit = RATE_LIMIT) {
  if (hits.size > 5000) for (const [k, v] of hits) if (!v.some((t) => now - t < RATE_WINDOW_MS)) hits.delete(k);
  const recent = (hits.get(key) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= limit) {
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
    // A stale token is still ours: the page was left open, on a phone overnight for example.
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
