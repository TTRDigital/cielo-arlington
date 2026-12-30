import "server-only";
import { sendToTtrOs, ttrOsSettings } from "./ttr-os.ts";

/**
 * Delivers a website form submission. Every destination gets it at the same time, so a slow or failing one
 * never keeps it from the others:
 * - TTR_SITE_KEY + TTR_FORM_SECRET: TTR OS, where the agency keeps every lead (lib/ttr-os.ts)
 * - GHL_WEBHOOK_URL: GoHighLevel inbound webhook (flat JSON)
 * - POSTMARK_SERVER_TOKEN + LEAD_EMAIL_TO + LEAD_EMAIL_FROM: email notification through Postmark
 * - RESEND_API_KEY + LEAD_EMAIL_TO (+ LEAD_EMAIL_FROM): email notification through Resend
 */

/**
 * Destinations come from the environment only (the repository may be public):
 * no webhook URL, key or address is ever written in the code.
 */

export type Lead = {
  form: string;
  fields: Record<string, string>;
  page: string;
  /** Where the visit came from (TTR-6106; lib/ttr-os.ts). */
  referrer?: string;
  landing?: string;
  tag?: string;
  /** The spam filter was not sure (lib/form-guard.ts): delivered as usual, but marked. */
  possibleSpam?: boolean;
  /** Who is emailed (Site settings > Forms > Send submissions to). LEAD_EMAIL_TO, when set, wins. */
  emailTo?: string[];
  /** Sender shown on the email (Site settings > Forms). LEAD_EMAIL_FROM, when set, wins. */
  emailFrom?: string;
  /** For TTR OS, which limits floods per visitor and drops known bots. */
  ip?: string;
  userAgent?: string;
};

/**
 * ok: a destination where a person will find it took it (a test: email and TTR OS both did). emailFailed: it is in
 * TTR OS or the CRM, but no email went out. detail: what happened at each destination, for the tester and the log.
 */
export type Delivery = { ok: boolean; emailFailed: boolean; test: boolean; detail: string };

function clean(v: string | undefined) {
  return v?.trim().replace(/^["']|["']$/g, "").trim() || "";
}

async function post(url: string, init: RequestInit) {
  let last: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(url, { ...init, signal: AbortSignal.timeout(8000), cache: "no-store" });
      if (res.ok) return;
      last = new Error(`${url} answered ${res.status}: ${(await res.text().catch(() => "")).slice(0, 300)}`);
      if (res.status !== 429 && res.status < 500) break;
    } catch (err) {
      last = err;
    }
    await new Promise((r) => setTimeout(r, 600));
  }
  throw last;
}

/** One short line for the subject: a script can send line breaks or pages of text as a name. */
function subjectName(name: string) {
  const line = [...name.replace(/[\s\p{Cc}]+/gu, " ").trim()];
  return line.length > 80 ? `${line.slice(0, 79).join("")}…` : line.join("");
}

/** A number that can only be American, as +15715550123. Any other (from abroad, with an extension, incomplete) stays as typed. */
function phoneE164(raw = "") {
  // Numbers copied from a phone's contacts can come with invisible marks.
  const typed = raw.replace(/\p{Cf}/gu, "").trim();
  const digits = typed.replace(/\D/g, "");
  return /^\+?[\d\s()./\p{Pd}]+$/u.test(typed) && (typed.startsWith("+") ? /^1[2-9]\d{9}$/ : /^1?[2-9]\d{9}$/).test(digits) ? `+1${digits.slice(-10)}` : typed;
}

/** First field whose label matches (and does not match `not`). */
function pick(fields: Record<string, string>, re: RegExp, not?: RegExp) {
  const key = Object.keys(fields).find((k) => re.test(k) && !not?.test(k));
  return key ? fields[key] : "";
}

/** The fields the copy doesn't already send as name, email, phone or message (the same tests as pick() below them). */
export function otherFields(f: Record<string, string>): Record<string, string> {
  return Object.fromEntries(Object.entries(f).filter(([k]) => !/^(full )?name$|^name$|phone|e-?mail|message|comment|question/i.test(k)));
}

export async function deliverLead(lead: Lead): Promise<Delivery> {
  const f = lead.fields;
  const name = pick(f, /^(full )?name$/i) || f.name || "";
  const phone = pick(f, /phone/i);
  const email = pick(f, /e-?mail/i);
  // "Email Address" is an email, not a street address.
  const address = pick(f, /address/i, /e-?mail/i);
  const zip = pick(f, /zip|postal/i);
  const service = pick(f, /service|treatment/i);
  const [first, ...rest] = name.trim().split(/\s+/);
  const message = pick(f, /message|comment|question/i);
  const tasks: Promise<unknown>[] = [];
  const emails: Promise<void>[] = [];

  // Test mode: a message starting with "[TEST]" from the agency's own address is emailed to that address
  // only (not to the restaurant, not to the CRM) and filed in TTR OS as a test, so both can be checked
  // without bothering anyone.
  const testDomains = (clean(process.env.LEAD_TEST_DOMAINS) || "ttrdigitalmarketing.com").toLowerCase().split(/[,\s]+/).filter(Boolean);
  const test = /^\s*\[TEST\]/i.test(message) && testDomains.includes(email.toLowerCase().split("@")[1] || "");

  const { settings: ttrOs, missing: ttrOsMissing } = ttrOsSettings();
  const handOver = ttrOs && sendToTtrOs({ form: lead.form, name, email, phone, message, fields: otherFields(f), page: lead.page, referrer: lead.referrer, landing: lead.landing, possibleSpam: lead.possibleSpam, test, ip: lead.ip, userAgent: lead.userAgent }, ttrOs);
  if (handOver) tasks.push(handOver);

  const webhook = clean(process.env.GHL_WEBHOOK_URL);
  if (!test && /^https?:\/\//.test(webhook)) {
    tasks.push(
      post(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "Website form",
          form: lead.form,
          tags: ["website-lead", ...(lead.tag ? [lead.tag] : []), ...(lead.possibleSpam ? ["possible-spam"] : [])],
          submitted_at: new Date().toISOString(),
          name,
          first_name: first || "",
          last_name: rest.join(" "),
          email,
          phone: phoneE164(phone),
          phone_raw: phone,
          address,
          postal_code: zip,
          service_needed: service,
          message,
          page_url: lead.page,
          fields: f,
        }),
      }),
    );
  }

  const recipients = (clean(process.env.LEAD_EMAIL_TO) || (lead.emailTo || []).join(",")).split(/[,;\s]+/).filter(Boolean);
  const to = test ? [email] : recipients;
  const from = clean(process.env.LEAD_EMAIL_FROM) || clean(lead.emailFrom) || "Cielo Website <website@cieloarlington.com>";
  const subject = `${test ? "[TEST] " : ""}${lead.possibleSpam ? "[Possible spam] " : ""}New ${lead.form || "website"} submission${name ? ` from ${subjectName(name)}` : ""}`;
  const rows = Object.entries(f)
    .map(([k, v]) => `<tr><td style="padding:4px 12px 4px 0;vertical-align:top"><b>${esc(k)}</b></td><td>${esc(v).replace(/\n/g, "<br>")}</td></tr>`)
    .join("");
  const note = lead.possibleSpam ? "The website's spam filter was not sure about this message. It may be from a real guest, so please read it." : "";
  const html = `${note && `<p><b>${note}</b></p>`}<p>New submission on <a href="${esc(lead.page)}">${esc(lead.page)}</a></p><table>${rows}</table>`;
  const text = `${note && `${note}\n\n`}New submission on ${lead.page}\n\n${Object.entries(f).map(([k, v]) => `${k}: ${v}`).join("\n")}`;

  // Postmark: the From address must be a verified sender signature or on a verified domain.
  // The token under the names people give it in their host's settings.
  const postmark = clean(process.env.POSTMARK_SERVER_TOKEN || process.env.POSTMARK_API_TOKEN || process.env.POSTMARK_API_KEY || process.env.POSTMARK_TOKEN || process.env.POSTMARK_SERVER_API_TOKEN);
  let sentFrom = from;
  if (postmark && to.length) {
    const send = (sender: string) =>
      post(clean(process.env.POSTMARK_API_URL) || "https://api.postmarkapp.com/email", {
        method: "POST",
        headers: { "X-Postmark-Server-Token": postmark, Accept: "application/json", "Content-Type": "application/json" },
        body: JSON.stringify({
          From: sender,
          To: to.join(","),
          ReplyTo: email || undefined,
          Subject: subject,
          HtmlBody: html,
          TextBody: text,
          MessageStream: clean(process.env.POSTMARK_MESSAGE_STREAM) || "outbound",
          Tag: "website-lead",
        }),
      });
    emails.push(
      send(from).catch(async (err) => {
        // Test mode only: if the configured sender is not verified with Postmark, try the tester's own
        // address as sender, to find out whether that domain is the verified one.
        if (!test || !/Sender Signature/i.test(String(err?.message))) throw err;
        sentFrom = `Cielo Website <${email}>`;
        await send(sentFrom).catch((second) => {
          throw new Error(`${err.message} | also tried ${email}: ${second?.message}`);
        });
      }),
    );
  }

  const resendKey = clean(process.env.RESEND_API_KEY);
  if (resendKey && to.length) {
    emails.push(
      post("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${resendKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: from || "Cielo Website <onboarding@resend.dev>", to, reply_to: email || undefined, subject, html }),
      }),
    );
  }

  const noEmail = [!postmark && !resendKey ? "no Postmark token (POSTMARK_SERVER_TOKEN) in the environment" : "", !to.length ? "no recipients" : ""].filter(Boolean).join(", ");
  const [results, mailed, handedOver] = await Promise.all([Promise.allSettled([...tasks, ...emails]), Promise.allSettled(emails), Promise.allSettled(handOver ? [handOver] : [])]);
  const failed = results.filter((r) => r.status === "rejected") as PromiseRejectedResult[];
  for (const r of failed) console.error("[lead] delivery failed", r.reason);
  if (!emails.length) console.error(`[lead] nobody was emailed: ${noEmail}`);
  if (!ttrOs) console.error(`[lead] not sent to TTR OS: ${ttrOsMissing.join(" and ")} missing in the environment`);

  const kept = handedOver[0]?.status === "fulfilled" ? handedOver[0].value : null;
  const pitch = kept?.outcome === "not_customer";
  // Without an email, TTR OS alone is enough only if it has the whole message, among the leads.
  const lostInTtrOs = kept && (pitch || !kept.whole) ? 1 : 0;
  const emailed = mailed.some((r) => r.status === "fulfilled");
  // A test passes only if a guest's message would arrive everywhere too.
  const guests = sentFrom !== from ? `refused, because Postmark has not verified the sender ${from}` : recipients.length ? `emailed to ${recipients.length} address(es)` : "emailed to nobody: no recipients are set";
  const ok = test ? emailed && Boolean(ttrOs) && !failed.length && recipients.length > 0 && sentFrom === from : emailed || failed.length + lostInTtrOs < results.length;
  if (!results.length) console.warn("[lead] No destination is set up. Lead:", JSON.stringify({ form: lead.form, fields: lead.fields, page: lead.page }));

  const why = (settled: PromiseSettledResult<unknown>[]) => settled.flatMap((r) => (r.status === "rejected" ? [String(r.reason?.message || r.reason)] : [])).join(" | ");
  const detail = [
    `Email: ${emails.length ? why(mailed) || `sent from ${sentFrom} to ${to.length} address(es)` : noEmail}.`,
    `TTR OS: ${ttrOs ? why(handedOver).replace(/^TTR OS /, "") || `kept${test ? ", marked as a test" : ""}${pitch ? ", but filed under Not a customer" : ""}` : `not connected, ${ttrOsMissing.join(" and ")} missing in the environment`}.`,
    ...(test ? [`Guests' messages would be ${guests}.`] : []),
  ].join(" ");
  return { ok, emailFailed: ok && !emailed, test, detail };
}

function esc(s: string) {
  return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
